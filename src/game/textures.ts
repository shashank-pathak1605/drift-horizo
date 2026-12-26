import * as THREE from 'three';
import {
  computePuddleBasin,
  heightFieldToAoBytes,
  heightFieldToNormalBytes,
  tileableFbm2D,
  tileableRidged2D,
} from './noise';
import { HazardKind, RoadDef } from './types';

function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeDataTexture(
  bytes: Uint8ClampedArray,
  size: number,
  wrapS: THREE.Wrapping,
  wrapT: THREE.Wrapping,
  maxAnisotropy: number,
  channel = 0,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(bytes, size, size, THREE.RGBAFormat);
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = maxAnisotropy;
  tex.channel = channel;
  tex.needsUpdate = true;
  return tex;
}

export interface RoadTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
  puddleMaskMap: THREE.DataTexture;
}

export interface PbrSurfaceMaps {
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
}

export function createRoadTextures(road: RoadDef, maxAnisotropy: number): RoadTextureSet {
  const colorSize = 512;
  const pbrSize = 256;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = colorSize;
  colorCanvas.height = colorSize;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = pbrSize;
  bumpCanvas.height = pbrSize;
  const bctx = bumpCanvas.getContext('2d')!;

  const seed = road.id.length * 919 + road.pattern.charCodeAt(0) * 73;
  const rng = createSeededRandom(seed);

  // Base fill
  ctx.fillStyle = road.baseColor;
  ctx.fillRect(0, 0, colorSize, colorSize);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, pbrSize, pbrSize);

  // Subtle shoulders along edges
  const shoulderW = 34;
  const shoulderWPbr = Math.round((shoulderW / colorSize) * pbrSize);
  ctx.fillStyle = road.shoulderColor;
  ctx.fillRect(0, 0, shoulderW, colorSize);
  ctx.fillRect(colorSize - shoulderW, 0, shoulderW, colorSize);

  if (road.pattern === 'asphalt' || road.pattern === 'snowpack') {
    for (let i = 0; i < 4200; i++) {
      const x = shoulderW + rng() * (colorSize - shoulderW * 2);
      const y = rng() * colorSize;
      const r = 1 + rng() * 2.2;
      const bright = rng() > 0.5;
      ctx.fillStyle = bright ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, r, r);
      const bVal = bright ? 156 : 100;
      bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bctx.fillRect((x / colorSize) * pbrSize, (y / colorSize) * pbrSize, Math.max(1, r * 0.5), Math.max(1, r * 0.5));
    }
    if (road.pattern === 'snowpack') {
      ctx.fillStyle = 'rgba(130,150,170,0.28)';
      ctx.fillRect(colorSize * 0.27, 0, 26, colorSize);
      ctx.fillRect(colorSize * 0.68, 0, 26, colorSize);
      bctx.fillStyle = '#525252';
      bctx.fillRect(pbrSize * 0.27, 0, 13, pbrSize);
      bctx.fillRect(pbrSize * 0.68, 0, 13, pbrSize);
    }
  } else if (road.pattern === 'cobble' || road.pattern === 'flagstone') {
    const rows = road.pattern === 'cobble' ? 14 : 7;
    const cols = road.pattern === 'cobble' ? 9 : 5;
    const cellW = (colorSize - shoulderW * 2) / cols;
    const cellH = colorSize / rows;
    bctx.fillStyle = '#202020';
    bctx.fillRect(shoulderWPbr, 0, pbrSize - shoulderWPbr * 2, pbrSize);
    for (let ry = 0; ry < rows; ry++) {
      const offset = (ry % 2) * (cellW * 0.5);
      for (let cx = -1; cx <= cols; cx++) {
        const px = shoulderW + cx * cellW + offset;
        const py = ry * cellH;
        const pad = road.pattern === 'cobble' ? 3.5 : 5;
        ctx.fillStyle = rng() > 0.45 ? road.baseColor : road.secondaryColor;
        ctx.beginPath();
        ctx.roundRect(px + pad, py + pad, cellW - pad * 2, cellH - pad * 2, road.pattern === 'cobble' ? 6 : 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(20,24,20,0.44)';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        const bShade = 172 + Math.floor(rng() * 58);
        bctx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
        bctx.beginPath();
        bctx.roundRect(
          (px + pad) * 0.5,
          (py + pad) * 0.5,
          (cellW - pad * 2) * 0.5,
          (cellH - pad * 2) * 0.5,
          3.5,
        );
        bctx.fill();
      }
    }
    if (road.pattern === 'flagstone') {
      for (let i = 0; i < 180; i++) {
        ctx.fillStyle = 'rgba(84,128,72,0.34)';
        ctx.beginPath();
        ctx.arc(shoulderW + rng() * (colorSize - shoulderW * 2), rng() * colorSize, 2 + rng() * 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (road.pattern === 'boardwalk') {
    const planks = 16;
    const ph = colorSize / planks;
    for (let i = 0; i < planks; i++) {
      const py = i * ph;
      ctx.fillStyle = i % 2 === 0 ? road.baseColor : road.secondaryColor;
      ctx.fillRect(shoulderW - 6, py + 2, colorSize - (shoulderW - 6) * 2, ph - 4);
      for (let g = 0; g < 6; g++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,240,210,0.09)' : 'rgba(60,38,18,0.14)';
        ctx.fillRect(shoulderW, py + 4 + g * (ph / 7), colorSize - shoulderW * 2, 1.5);
      }
      ctx.fillStyle = 'rgba(34,22,14,0.52)';
      ctx.fillRect(shoulderW - 6, py, colorSize - (shoulderW - 6) * 2, 3);

      const bpY = py * 0.5;
      const bpH = ph * 0.5;
      bctx.fillStyle = '#cfcfcf';
      bctx.fillRect(shoulderWPbr - 3, bpY + 1.5, pbrSize - (shoulderWPbr - 3) * 2, bpH - 2.5);
      bctx.fillStyle = '#262626';
      bctx.fillRect(shoulderWPbr - 3, bpY, pbrSize - (shoulderWPbr - 3) * 2, 2);
    }
  } else if (road.pattern === 'clay' || road.pattern === 'gravel') {
    for (let i = 0; i < 3600; i++) {
      const x = shoulderW * 0.5 + rng() * (colorSize - shoulderW);
      const y = rng() * colorSize;
      const s = road.pattern === 'gravel' ? 2 + rng() * 3.8 : 1.5 + rng() * 4;
      ctx.fillStyle = rng() > 0.5 ? road.secondaryColor : 'rgba(255,235,205,0.14)';
      ctx.fillRect(x, y, s, s);
      const bVal = Math.floor(80 + rng() * 130);
      bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bctx.fillRect(x * 0.5, y * 0.5, Math.max(1, s * 0.5), Math.max(1, s * 0.5));
    }
    ctx.fillStyle = 'rgba(50,30,18,0.16)';
    ctx.fillRect(colorSize * 0.3, 0, 32, colorSize);
    ctx.fillRect(colorSize * 0.64, 0, 32, colorSize);
  } else if (road.pattern === 'concrete') {
    const slabs = 4;
    const sh = colorSize / slabs;
    for (let i = 0; i < slabs; i++) {
      const py = i * sh;
      ctx.fillStyle = i % 2 === 0 ? road.baseColor : road.secondaryColor;
      ctx.fillRect(shoulderW, py + 2, colorSize - shoulderW * 2, sh - 3);
      ctx.fillStyle = 'rgba(60,60,56,0.42)';
      ctx.fillRect(shoulderW, py, colorSize - shoulderW * 2, 3.5);

      bctx.fillStyle = '#c8c8c8';
      bctx.fillRect(shoulderWPbr, py * 0.5 + 1.5, pbrSize - shoulderWPbr * 2, sh * 0.5 - 2);
      bctx.fillStyle = '#303030';
      bctx.fillRect(shoulderWPbr, py * 0.5, pbrSize - shoulderWPbr * 2, 2);
    }
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(shoulderW + rng() * (colorSize - shoulderW * 2), rng() * colorSize, 2, 2);
    }
  }

  // Layer macro procedural noise weathering onto albedo color canvas so tiles never look repetitive
  const img = ctx.getImageData(0, 0, colorSize, colorSize);
  const px = img.data;
  for (let y = 0; y < colorSize; y += 2) {
    const v = y / colorSize;
    for (let x = 0; x < colorSize; x += 2) {
      const u = x / colorSize;
      const n = tileableFbm2D(u, v, 4, 3, seed + 13, 0.52);
      const trackL = Math.exp(-Math.pow((u - 0.31) / 0.08, 2));
      const trackR = Math.exp(-Math.pow((u - 0.69) / 0.08, 2));
      const tireWear = 1 - (trackL + trackR) * 0.095;
      const shade = (0.88 + n * 0.24) * tireWear;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const i = ((y + dy) * colorSize + (x + dx)) * 4;
          px[i] = Math.min(255, Math.max(0, px[i] * shade));
          px[i + 1] = Math.min(255, Math.max(0, px[i + 1] * shade));
          px[i + 2] = Math.min(255, Math.max(0, px[i + 2] * shade));
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  // Crisp edge lines & cozy dashed centerline
  ctx.fillStyle = road.lineColor;
  ctx.globalAlpha = 0.88;
  ctx.fillRect(shoulderW + 8, 0, 8, colorSize);
  ctx.fillRect(colorSize - shoulderW - 16, 0, 8, colorSize);
  ctx.fillRect(colorSize * 0.5 - 5, 36, 10, 148);
  ctx.fillRect(colorSize * 0.5 - 5, 292, 10, 148);
  ctx.globalAlpha = 1;

  // Build unified procedural PBR height field (256x256) combining canvas patterns + tileable fBM
  const bData = bctx.getImageData(0, 0, pbrSize, pbrSize).data;
  const heights = new Float32Array(pbrSize * pbrSize);
  const roughBytes = new Uint8ClampedArray(pbrSize * pbrSize * 4);
  const puddleBytes = new Uint8ClampedArray(pbrSize * pbrSize * 4);

  const baseRough = Math.max(0.28, Math.min(0.98, road.roughness));
  const normalStrength =
    road.pattern === 'cobble' || road.pattern === 'flagstone'
      ? 4.0
      : road.pattern === 'boardwalk' || road.pattern === 'concrete'
        ? 3.1
        : road.pattern === 'gravel'
          ? 3.4
          : 2.2;

  for (let y = 0; y < pbrSize; y++) {
    const v = y / pbrSize;
    for (let x = 0; x < pbrSize; x++) {
      const u = x / pbrSize;
      const idx = y * pbrSize + x;
      const canvasH = bData[idx * 4] / 255;
      const fbm = tileableFbm2D(u, v, 6, 4, seed + 29, 0.55);
      const fine = tileableRidged2D(u, v, 10, 2, seed + 71);
      const h = Math.max(0, Math.min(1, canvasH * 0.62 + fbm * 0.28 + fine * 0.1));
      heights[idx] = h;

      // Per-texel roughness map: recessed joints/crevices & shoulder dirt are rougher;
      // worn tire tracks and stone crowns catch smoother sheen.
      const edgeDist = Math.min(u, 1 - u);
      const shoulderFactor = edgeDist < 0.08 ? 1 - edgeDist / 0.08 : 0;
      const trackPolish =
        Math.exp(-Math.pow((u - 0.31) / 0.075, 2)) + Math.exp(-Math.pow((u - 0.69) / 0.075, 2));
      const creviceRough = (1 - h) * 0.24;
      const rVal = Math.max(
        0.16,
        Math.min(1.0, baseRough + (fbm - 0.5) * 0.26 + creviceRough + shoulderFactor * 0.22 - trackPolish * 0.14),
      );
      const rByte = Math.round(rVal * 255);
      roughBytes[idx * 4] = rByte;
      roughBytes[idx * 4 + 1] = rByte;
      roughBytes[idx * 4 + 2] = rByte;
      roughBytes[idx * 4 + 3] = 255;

      // Organic puddle basin height mask (1 = deep standing water)
      const puddle = computePuddleBasin(u, v, seed + 137);
      const pByte = Math.round(puddle * 255);
      puddleBytes[idx * 4] = pByte;
      puddleBytes[idx * 4 + 1] = pByte;
      puddleBytes[idx * 4 + 2] = pByte;
      puddleBytes[idx * 4 + 3] = 255;
    }
  }

  const normalBytes = heightFieldToNormalBytes(heights, pbrSize, normalStrength);
  const aoBytes = heightFieldToAoBytes(heights, pbrSize, 2.35, 0.32);

  // Darken AO softly near both curb shoulders for grounded road edges
  for (let y = 0; y < pbrSize; y++) {
    for (let x = 0; x < pbrSize; x++) {
      const u = x / pbrSize;
      const edgeDist = Math.min(u, 1 - u);
      if (edgeDist < 0.09) {
        const idx = (y * pbrSize + x) * 4;
        const shoulderAo = 0.72 + (edgeDist / 0.09) * 0.28;
        const val = Math.round(aoBytes[idx] * shoulderAo);
        aoBytes[idx] = val;
        aoBytes[idx + 1] = val;
        aoBytes[idx + 2] = val;
      }
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const normalMap = makeDataTexture(normalBytes, pbrSize, THREE.ClampToEdgeWrapping, THREE.RepeatWrapping, maxAnisotropy, 0);
  const roughnessMap = makeDataTexture(roughBytes, pbrSize, THREE.ClampToEdgeWrapping, THREE.RepeatWrapping, maxAnisotropy, 0);
  const aoMap = makeDataTexture(aoBytes, pbrSize, THREE.ClampToEdgeWrapping, THREE.RepeatWrapping, maxAnisotropy, 1);
  const puddleMaskMap = makeDataTexture(puddleBytes, pbrSize, THREE.ClampToEdgeWrapping, THREE.RepeatWrapping, maxAnisotropy, 0);

  return { map, normalMap, roughnessMap, aoMap, puddleMaskMap };
}

/**
 * Generates seamless tileable normal, roughness, and cavity AO maps for terrain slopes.
 */
export function createTerrainPbrTextures(maxAnisotropy: number): PbrSurfaceMaps {
  const size = 256;
  const heights = new Float32Array(size * size);
  const roughBytes = new Uint8ClampedArray(size * size * 4);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const macro = tileableFbm2D(u, v, 4, 4, 307, 0.54);
      const ridge = tileableRidged2D(u, v, 7, 3, 521);
      const h = Math.max(0, Math.min(1, macro * 0.68 + ridge * 0.32));
      heights[y * size + x] = h;

      // Ground roughness ranges 0.72..0.98 for believable matte grass/soil with subtle damp patches
      const rVal = 0.72 + (1 - h) * 0.14 + macro * 0.12;
      const rByte = Math.round(Math.max(0, Math.min(1, rVal)) * 255);
      const i = (y * size + x) * 4;
      roughBytes[i] = rByte;
      roughBytes[i + 1] = rByte;
      roughBytes[i + 2] = rByte;
      roughBytes[i + 3] = 255;
    }
  }

  const normalBytes = heightFieldToNormalBytes(heights, size, 2.8);
  const aoBytes = heightFieldToAoBytes(heights, size, 2.1, 0.42);

  return {
    normalMap: makeDataTexture(normalBytes, size, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy, 0),
    roughnessMap: makeDataTexture(roughBytes, size, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy, 0),
    aoMap: makeDataTexture(aoBytes, size, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy, 1),
  };
}

/**
 * Generates bark/foliage procedural PBR micro-relief maps for instanced biome props.
 */
export function createFoliagePbrTextures(maxAnisotropy: number, isBark: boolean): PbrSurfaceMaps {
  const size = 128;
  const heights = new Float32Array(size * size);
  const roughBytes = new Uint8ClampedArray(size * size * 4);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Bark stretches ridges vertically along trunks; foliage clusters clump organically
      const h = isBark
        ? tileableRidged2D(u * 2.0, v * 0.65, 5, 3, 701) * 0.7 + tileableFbm2D(u, v, 4, 3, 733) * 0.3
        : tileableFbm2D(u, v, 5, 4, 829, 0.56);
      const clamped = Math.max(0, Math.min(1, h));
      heights[y * size + x] = clamped;

      const rVal = isBark ? 0.78 + (1 - clamped) * 0.18 : 0.66 + (1 - clamped) * 0.24;
      const rByte = Math.round(Math.max(0, Math.min(1, rVal)) * 255);
      const i = (y * size + x) * 4;
      roughBytes[i] = rByte;
      roughBytes[i + 1] = rByte;
      roughBytes[i + 2] = rByte;
      roughBytes[i + 3] = 255;
    }
  }

  const normalBytes = heightFieldToNormalBytes(heights, size, isBark ? 3.2 : 2.3);
  const aoBytes = heightFieldToAoBytes(heights, size, isBark ? 2.4 : 1.9, 0.38);

  return {
    normalMap: makeDataTexture(normalBytes, size, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy, 0),
    roughnessMap: makeDataTexture(roughBytes, size, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy, 0),
    aoMap: makeDataTexture(aoBytes, size, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy, 0),
  };
}

/**
 * Generates a tileable tangent-space normal map of overlapping concentric raindrop ripples
 * used to animate shimmering rainwater rings across planar puddle reflections.
 */
export function createRainRippleNormalMap(size = 128, maxAnisotropy = 4): THREE.DataTexture {
  const heights = new Float32Array(size * size);
  const rng = createSeededRandom(4409);
  const drops: { cx: number; cy: number; radius: number; amp: number }[] = [];
  for (let i = 0; i < 16; i++) {
    drops.push({
      cx: rng(),
      cy: rng(),
      radius: 0.05 + rng() * 0.14,
      amp: 0.45 + rng() * 0.55,
    });
  }

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let h = 0.5;
      for (let d = 0; d < drops.length; d++) {
        const drop = drops[d];
        // Toroidal wrapped distance for seamless tiling
        let dx = Math.abs(u - drop.cx);
        let dy = Math.abs(v - drop.cy);
        if (dx > 0.5) dx = 1 - dx;
        if (dy > 0.5) dy = 1 - dy;
        const dist = Math.hypot(dx, dy);
        const delta = dist - drop.radius;
        const envelope = Math.exp(-(delta * delta) / 0.00055);
        h += Math.sin(delta * 135) * envelope * drop.amp * 0.28;
      }
      heights[y * size + x] = Math.max(0, Math.min(1, h));
    }
  }

  const normalBytes = heightFieldToNormalBytes(heights, size, 3.8);
  return makeDataTexture(normalBytes, size, THREE.RepeatWrapping, THREE.RepeatWrapping, maxAnisotropy, 0);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(10, 14, 12, 0.78)');
  grad.addColorStop(0.5, 'rgba(10, 14, 12, 0.36)');
  grad.addColorStop(1, 'rgba(10, 14, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCheckerBannerTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const sq = 24;
  for (let y = 0; y < Math.ceil(h / sq); y++) {
    for (let x = 0; x < Math.ceil(w / sq); x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#f5f0e6' : '#1f2824';
      ctx.fillRect(x * sq, y * sq, sq, sq);
    }
  }
  ctx.fillStyle = 'rgba(224,122,63,0.92)';
  ctx.fillRect(0, h - 10, w, 10);
  ctx.fillRect(0, 0, w, 8);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates high-contrast transparent decal textures for road hazards
 * (cracked pothole crater, iridescent oil slick, rippled deep standing puddle).
 */
export function createHazardTexture(kind: HazardKind): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const rng = createSeededRandom(kind === 'pothole' ? 1021 : kind === 'oil' ? 2039 : 3067);

  ctx.clearRect(0, 0, size, size);

  if (kind === 'pothole') {
    // Cracked pale asphalt fracture apron with strong sunlit rim so craters read sharply from FPV
    const drawJagged = (rx: number, ry: number, jitter: number, fill: string | CanvasGradient, stroke?: string, lw = 0) => {
      ctx.beginPath();
      const pts = 22;
      for (let i = 0; i <= pts; i++) {
        const a = (i / pts) * Math.PI * 2;
        const n = 1 + (Math.sin(a * 5 + 0.4) * 0.08 + (rng() - 0.5) * jitter);
        const px = cx + Math.cos(a) * rx * n;
        const py = cy + Math.sin(a) * ry * n;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke && lw > 0) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
    };

    // Soft outer dark halo & dusty rubble apron
    const outerGrad = ctx.createRadialGradient(cx, cy, size * 0.18, cx, cy, size * 0.49);
    outerGrad.addColorStop(0, 'rgba(18,16,14,0.96)');
    outerGrad.addColorStop(0.68, 'rgba(148,136,118,0.78)');
    outerGrad.addColorStop(1, 'rgba(120,110,96,0)');
    ctx.fillStyle = outerGrad;
    ctx.fillRect(0, 0, size, size);

    // High-contrast broken concrete lip
    drawJagged(size * 0.4, size * 0.37, 0.14, '#aca18f', 'rgba(22,18,14,0.94)', 5);
    // Deep recessed asphalt cavity with dark core + sunlit inner lip
    const holeGrad = ctx.createRadialGradient(cx - 8, cy - 10, 6, cx, cy, size * 0.34);
    holeGrad.addColorStop(0, '#040404');
    holeGrad.addColorStop(0.65, '#12100e');
    holeGrad.addColorStop(1, '#2b251f');
    drawJagged(size * 0.32, size * 0.29, 0.15, holeGrad, 'rgba(232,218,190,0.85)', 3.5);

    // Radial fracture cracks + loose rubble stones
    ctx.strokeStyle = 'rgba(14,12,10,0.88)';
    ctx.lineWidth = 3;
    for (let c = 0; c < 10; c++) {
      const a = (c / 10) * Math.PI * 2 + (rng() - 0.5) * 0.35;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * size * 0.28, cy + Math.sin(a) * size * 0.25);
      const midA = a + (rng() - 0.5) * 0.25;
      ctx.lineTo(cx + Math.cos(midA) * size * 0.39, cy + Math.sin(midA) * size * 0.36);
      ctx.lineTo(cx + Math.cos(a + (rng() - 0.5) * 0.3) * size * 0.47, cy + Math.sin(a) * size * 0.44);
      ctx.stroke();
    }
    for (let r = 0; r < 26; r++) {
      const a = rng() * Math.PI * 2;
      const dist = size * (0.08 + rng() * 0.34);
      ctx.fillStyle = r % 2 === 0 ? 'rgba(202,190,170,0.92)' : 'rgba(28,24,20,0.95)';
      ctx.fillRect(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, 4 + rng() * 5, 3 + rng() * 4);
    }
  } else if (kind === 'oil') {
    // Organic lobed glossy petroleum slick with vivid rainbow iridescence
    ctx.save();
    ctx.beginPath();
    const pts = 32;
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const r =
        size * 0.36 +
        Math.sin(a * 3 + 0.5) * 14 +
        Math.cos(a * 5 - 1.1) * 9 +
        Math.sin(a * 2 + 2.2) * 10;
      const px = cx + Math.cos(a) * r * 1.1;
      const py = cy + Math.sin(a) * r * 0.96;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    const baseGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.46);
    baseGrad.addColorStop(0, 'rgba(6, 5, 10, 0.98)');
    baseGrad.addColorStop(0.58, 'rgba(14, 10, 22, 0.95)');
    baseGrad.addColorStop(0.86, 'rgba(42, 28, 58, 0.72)');
    baseGrad.addColorStop(1, 'rgba(20, 16, 28, 0)');
    ctx.fillStyle = baseGrad;
    ctx.fill();

    // Iridescent rainbow sheen bands clipped to slick silhouette
    ctx.clip();
    const sheen = ctx.createLinearGradient(cx - 88, cy - 60, cx + 92, cy + 72);
    sheen.addColorStop(0.0, 'rgba(110, 62, 220, 0.05)');
    sheen.addColorStop(0.22, 'rgba(56, 224, 248, 0.58)');
    sheen.addColorStop(0.45, 'rgba(196, 86, 248, 0.62)');
    sheen.addColorStop(0.66, 'rgba(250, 208, 76, 0.54)');
    sheen.addColorStop(0.84, 'rgba(56, 232, 162, 0.48)');
    sheen.addColorStop(1.0, 'rgba(110, 62, 220, 0.05)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size);

    // Glossy wet-tar specular streaks
    ctx.fillStyle = 'rgba(244, 250, 255, 0.48)';
    ctx.beginPath();
    ctx.ellipse(cx - 24, cy - 20, 42, 10, -0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + 30, cy + 18, 28, 7, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // Deep standing sky-reflective rain puddle with crisp concentric ripples
    ctx.save();
    ctx.beginPath();
    const pts = 30;
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const r = size * 0.38 + Math.sin(a * 4 + 0.8) * 11 + Math.cos(a * 3 - 0.6) * 13;
      const px = cx + Math.cos(a) * r * 1.12;
      const py = cy + Math.sin(a) * r * 0.9;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    const pGrad = ctx.createRadialGradient(cx, cy - 8, 8, cx, cy, size * 0.46);
    pGrad.addColorStop(0, 'rgba(72, 152, 204, 0.94)');
    pGrad.addColorStop(0.55, 'rgba(38, 96, 140, 0.88)');
    pGrad.addColorStop(0.88, 'rgba(22, 54, 78, 0.62)');
    pGrad.addColorStop(1, 'rgba(24, 52, 74, 0)');
    ctx.fillStyle = pGrad;
    ctx.fill();

    ctx.clip();
    // Bright sky reflection wash
    const skyWash = ctx.createLinearGradient(0, cy - 72, 0, cy + 72);
    skyWash.addColorStop(0, 'rgba(226, 244, 255, 0.62)');
    skyWash.addColorStop(0.5, 'rgba(136, 198, 238, 0.22)');
    skyWash.addColorStop(1, 'rgba(18, 44, 68, 0.32)');
    ctx.fillStyle = skyWash;
    ctx.fillRect(0, 0, size, size);

    // Crisp concentric water rings
    ctx.strokeStyle = 'rgba(238, 250, 255, 0.68)';
    ctx.lineWidth = 2.6;
    for (const [rx, ry, rad] of [
      [cx - 18, cy - 6, 26],
      [cx - 18, cy - 6, 44],
      [cx + 26, cy + 10, 20],
      [cx + 26, cy + 10, 36],
    ]) {
      ctx.beginPath();
      ctx.ellipse(rx, ry, rad * 1.15, rad * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  return tex;
}
