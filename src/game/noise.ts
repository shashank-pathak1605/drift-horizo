/**
 * Pure deterministic procedural noise utilities for seamless PBR texture generation
 * (albedo variation, normal maps, roughness maps, ambient occlusion, and rain puddles).
 */

function hash2D(ix: number, iy: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function modPos(n: number, period: number): number {
  return ((n % period) + period) % period;
}

/** Smooth 2D value noise in [0, 1]. */
export function valueNoise2D(x: number, y: number, seed = 0): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = fade(x - ix);
  const fy = fade(y - iy);

  const v00 = hash2D(ix, iy, seed);
  const v10 = hash2D(ix + 1, iy, seed);
  const v01 = hash2D(ix, iy + 1, seed);
  const v11 = hash2D(ix + 1, iy + 1, seed);

  return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fy);
}

/** Tileable periodic 2D value noise over [0, period) × [0, period). */
export function tileableValueNoise2D(
  x: number,
  y: number,
  periodX: number,
  periodY: number,
  seed = 0,
): number {
  const px = Math.max(1, Math.round(periodX));
  const py = Math.max(1, Math.round(periodY));
  const ix0 = modPos(Math.floor(x), px);
  const iy0 = modPos(Math.floor(y), py);
  const ix1 = (ix0 + 1) % px;
  const iy1 = (iy0 + 1) % py;
  const fx = fade(x - Math.floor(x));
  const fy = fade(y - Math.floor(y));

  const v00 = hash2D(ix0, iy0, seed);
  const v10 = hash2D(ix1, iy0, seed);
  const v01 = hash2D(ix0, iy1, seed);
  const v11 = hash2D(ix1, iy1, seed);

  return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fy);
}

/**
 * Tileable multi-octave fractal Brownian motion (fBM) over normalized UV in [0, 1].
 * Returns a normalized value in [0, 1] that wraps seamlessly on both U and V axes.
 */
export function tileableFbm2D(
  u: number,
  v: number,
  basePeriod: number,
  octaves = 4,
  seed = 17,
  persistence = 0.5,
): number {
  let sum = 0;
  let amp = 1;
  let maxAmp = 0;
  let freq = Math.max(1, Math.round(basePeriod));

  for (let o = 0; o < octaves; o++) {
    sum += tileableValueNoise2D(u * freq, v * freq, freq, freq, seed + o * 101) * amp;
    maxAmp += amp;
    amp *= persistence;
    freq *= 2;
  }

  return maxAmp > 0 ? sum / maxAmp : 0.5;
}

/** Tileable ridged noise in [0, 1], ideal for crisp stone facets, cracks, and bark grooves. */
export function tileableRidged2D(
  u: number,
  v: number,
  basePeriod: number,
  octaves = 3,
  seed = 43,
): number {
  let sum = 0;
  let amp = 1;
  let maxAmp = 0;
  let freq = Math.max(1, Math.round(basePeriod));

  for (let o = 0; o < octaves; o++) {
    const n = tileableValueNoise2D(u * freq, v * freq, freq, freq, seed + o * 131);
    const ridge = 1 - Math.abs(n * 2 - 1);
    sum += ridge * ridge * amp;
    maxAmp += amp;
    amp *= 0.5;
    freq *= 2;
  }

  return maxAmp > 0 ? sum / maxAmp : 0;
}

/**
 * Converts a periodic height field (0..1 floats, length size*size) into RGBA
 * tangent-space normal map bytes using a wrapped Sobel filter.
 */
export function heightFieldToNormalBytes(
  heights: Float32Array,
  size: number,
  strength = 2.4,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(size * size * 4);
  const sample = (x: number, y: number): number => {
    const wx = modPos(x, size);
    const wy = modPos(y, size);
    return heights[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;

      const invLen = 1 / Math.hypot(dx, dy, dz);
      const nx = -dx * invLen;
      const ny = dy * invLen; // flipped Y for standard OpenGL/Three.js tangent normals
      const nz = dz * invLen;

      const idx = (y * size + x) * 4;
      out[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }

  return out;
}

/**
 * Estimates local ambient occlusion in [0, 1] from a height field by comparing each texel
 * to the smoothed neighborhood average around it (recessed seams & crevices darken).
 */
export function heightFieldToAoBytes(
  heights: Float32Array,
  size: number,
  intensity = 1.8,
  floorVal = 0.28,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(size * size * 4);
  const sample = (x: number, y: number): number => {
    const wx = modPos(x, size);
    const wy = modPos(y, size);
    return heights[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const h = sample(x, y);
      // Multi-radius cavity occlusion sample
      const nearAvg =
        (sample(x - 1, y) + sample(x + 1, y) + sample(x, y - 1) + sample(x, y + 1)) * 0.25;
      const farAvg =
        (sample(x - 3, y - 3) +
          sample(x + 3, y - 3) +
          sample(x - 3, y + 3) +
          sample(x + 3, y + 3) +
          sample(x - 4, y) +
          sample(x + 4, y) +
          sample(x, y - 4) +
          sample(x, y + 4)) *
        0.125;

      const cavity = Math.max(0, nearAvg - h) * 0.55 + Math.max(0, farAvg - h) * 0.45;
      const ao = Math.max(floorVal, Math.min(1, 1 - cavity * intensity));
      const byte = Math.round(ao * 255);

      const idx = (y * size + x) * 4;
      out[idx] = byte;
      out[idx + 1] = byte;
      out[idx + 2] = byte;
      out[idx + 3] = 255;
    }
  }

  return out;
}

/**
 * Generates a natural tileable rain puddle basin mask value in [0, 1]
 * (1 = deepest standing water basin, 0 = elevated dry crown).
 */
export function computePuddleBasin(u: number, v: number, seed = 91): number {
  const macro = tileableFbm2D(u, v, 3, 4, seed, 0.52);
  const micro = tileableFbm2D(u, v, 8, 2, seed + 57, 0.5);
  // Subtle road camber favors puddles along natural wheel tracks and mid-lane depressions
  const edgeFade = Math.max(0, Math.min(1, 1 - Math.pow(Math.abs(u * 2 - 1), 2.4)));
  const raw = (1 - (macro * 0.78 + micro * 0.22)) * (0.35 + edgeFade * 0.65);
  return Math.max(0, Math.min(1, raw));
}
