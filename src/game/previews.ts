import { RoadDef, SeasonDef, TerrainDef, WeatherDef } from './types';

const cache = new Map<string, string>();

function makeCanvas(w = 240, h = 126): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function drawTreeIcon(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, kind: TerrainDef['propKind'], c1: string, c2: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (kind === 'pine' || kind === 'snowpine') {
    ctx.fillStyle = '#5a4332';
    ctx.fillRect(-2, -10, 4, 12);
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(-11, -12);
    ctx.lineTo(11, -12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c2;
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.lineTo(-8, -22);
    ctx.lineTo(8, -22);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'cactus') {
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.roundRect(-3.5, -28, 7, 30, 3);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-10, -20, 7, 4, 2);
    ctx.roundRect(-10, -26, 4, 10, 2);
    ctx.roundRect(3, -17, 7, 4, 2);
    ctx.roundRect(6, -24, 4, 11, 2);
    ctx.fill();
  } else if (kind === 'palm') {
    ctx.strokeStyle = '#7e6243';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(5, -16, 2, -30);
    ctx.stroke();
    ctx.fillStyle = c1;
    for (let a = -2.3; a <= 0.6; a += 0.65) {
      ctx.beginPath();
      ctx.ellipse(2 + Math.cos(a) * 10, -30 + Math.sin(a) * 4, 9, 2.5, a, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'canyonrock' || kind === 'basalt' || kind === 'rock') {
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.moveTo(-12, 2);
    ctx.lineTo(-8, -24);
    ctx.lineTo(7, -26);
    ctx.lineTo(13, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c2;
    ctx.fillRect(-7, -18, 13, 4);
  } else if (kind === 'bamboo') {
    ctx.strokeStyle = c1;
    ctx.lineWidth = 2.6;
    for (const bx of [-4, 0, 4]) {
      ctx.beginPath();
      ctx.moveTo(bx, 2);
      ctx.lineTo(bx + (bx === 0 ? 0.5 : -0.6), -36);
      ctx.stroke();
    }
    ctx.fillStyle = c2;
    ctx.beginPath();
    ctx.ellipse(0, -33, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'lavender' || kind === 'terrace' || kind === 'coral') {
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.ellipse(0, -6, 13, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c2;
    ctx.beginPath();
    ctx.ellipse(-4, -9, 6, 4.5, 0, 0, Math.PI * 2);
    ctx.ellipse(5, -8, 5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = kind === 'birch' ? '#e5e0d4' : '#5e4636';
    ctx.fillRect(-2.5, -18, 5, 20);
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.arc(0, -24, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c2;
    ctx.beginPath();
    ctx.arc(-4, -27, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function getTerrainPreviewUrl(t: TerrainDef): string {
  const key = `terrain:${t.id}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas();
  const w = c.width;
  const h = c.height;

  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  sky.addColorStop(0, t.skyTop);
  sky.addColorStop(1, t.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft sun & drifting cloud puffs
  ctx.fillStyle = 'rgba(255,244,210,0.85)';
  ctx.beginPath();
  ctx.arc(w * 0.72, h * 0.25, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.ellipse(w * 0.28, h * 0.22, 26, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.44, h * 0.28, 20, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Distant rolling hills silhouette
  ctx.fillStyle = t.hillColor;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.66);
  ctx.quadraticCurveTo(w * 0.22, h * 0.38, w * 0.48, h * 0.56);
  ctx.quadraticCurveTo(w * 0.78, h * 0.34, w, h * 0.58);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Ground plane
  const gGrad = ctx.createLinearGradient(0, h * 0.56, 0, h);
  gGrad.addColorStop(0, t.groundColor);
  gGrad.addColorStop(1, t.groundAltColor);
  ctx.fillStyle = gGrad;
  ctx.fillRect(0, h * 0.58, w, h * 0.42);

  // Optional coastal turquoise water band
  if (t.ambientWater) {
    ctx.fillStyle = t.ambientWater;
    ctx.beginPath();
    ctx.moveTo(w * 0.58, h * 0.6);
    ctx.lineTo(w, h * 0.6);
    ctx.lineTo(w, h);
    ctx.lineTo(w * 0.68, h);
    ctx.closePath();
    ctx.fill();
  }

  // Perspective winding road ribbon
  ctx.fillStyle = '#4e5459';
  ctx.beginPath();
  ctx.moveTo(w * 0.46, h * 0.58);
  ctx.lineTo(w * 0.54, h * 0.58);
  ctx.lineTo(w * 0.74, h);
  ctx.lineTo(w * 0.26, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,240,230,0.8)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.6);
  ctx.lineTo(w * 0.5, h);
  ctx.stroke();
  ctx.setLineDash([]);

  // Biome signature trees/props flanking the road
  drawTreeIcon(ctx, w * 0.14, h * 0.85, 0.95, t.propKind, t.propPrimary, t.propSecondary);
  drawTreeIcon(ctx, w * 0.27, h * 0.73, 0.68, t.propKind, t.propSecondary, t.propPrimary);
  drawTreeIcon(ctx, w * 0.82, h * 0.82, 0.86, t.propKind, t.propPrimary, t.propSecondary);
  drawTreeIcon(ctx, w * 0.69, h * 0.72, 0.62, t.propKind, t.propSecondary, t.propPrimary);

  const url = c.toDataURL('image/jpeg', 0.86);
  cache.set(key, url);
  return url;
}

export function getRoadPreviewUrl(r: RoadDef): string {
  const key = `road:${r.id}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas();
  const w = c.width;
  const h = c.height;

  // Shoulder grass backdrop
  ctx.fillStyle = '#526b4b';
  ctx.fillRect(0, 0, w, h);

  // Full textured road close-up
  ctx.fillStyle = r.shoulderColor;
  ctx.fillRect(w * 0.08, 0, w * 0.84, h);
  ctx.fillStyle = r.baseColor;
  ctx.fillRect(w * 0.14, 0, w * 0.72, h);

  if (r.pattern === 'cobble' || r.pattern === 'flagstone') {
    const rows = r.pattern === 'cobble' ? 8 : 5;
    const cols = r.pattern === 'cobble' ? 8 : 4;
    const cw = (w * 0.72) / cols;
    const ch = h / rows;
    for (let ry = 0; ry < rows; ry++) {
      const off = (ry % 2) * (cw * 0.5);
      for (let cx = -1; cx <= cols; cx++) {
        const px = w * 0.14 + cx * cw + off;
        const py = ry * ch;
        ctx.fillStyle = (rxHash(cx * 3 + ry * 11) > 0.45) ? r.baseColor : r.secondaryColor;
        ctx.beginPath();
        ctx.roundRect(px + 2, py + 2, cw - 4, ch - 4, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.34)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  } else if (r.pattern === 'boardwalk') {
    const ph = h / 9;
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 2 === 0 ? r.baseColor : r.secondaryColor;
      ctx.fillRect(w * 0.12, i * ph + 1, w * 0.76, ph - 2);
      ctx.fillStyle = 'rgba(30,18,10,0.45)';
      ctx.fillRect(w * 0.12, i * ph, w * 0.76, 1.5);
    }
  } else if (r.pattern === 'concrete') {
    const sh = h / 3;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i % 2 === 0 ? r.baseColor : r.secondaryColor;
      ctx.fillRect(w * 0.14, i * sh + 1, w * 0.72, sh - 2);
      ctx.fillStyle = 'rgba(50,50,48,0.45)';
      ctx.fillRect(w * 0.14, i * sh, w * 0.72, 2);
    }
  } else {
    // Grain dots for asphalt / clay / gravel / snowpack
    for (let i = 0; i < 480; i++) {
      const gx = w * 0.14 + rxHash(i * 1.7) * w * 0.72;
      const gy = rxHash(i * 2.9 + 5) * h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.14)';
      ctx.fillRect(gx, gy, r.pattern === 'gravel' ? 3.5 : 2, r.pattern === 'gravel' ? 3.5 : 2);
    }
    if (r.pattern === 'snowpack' || r.pattern === 'clay') {
      ctx.fillStyle = 'rgba(40,40,40,0.14)';
      ctx.fillRect(w * 0.3, 0, 18, h);
      ctx.fillRect(w * 0.62, 0, 18, h);
    }
  }

  // Painted edge & center dashes
  ctx.fillStyle = r.lineColor;
  ctx.fillRect(w * 0.17, 0, 4, h);
  ctx.fillRect(w * 0.81, 0, 4, h);
  ctx.fillRect(w * 0.5 - 3, 12, 6, 36);
  ctx.fillRect(w * 0.5 - 3, 74, 6, 36);

  const url = c.toDataURL('image/jpeg', 0.88);
  cache.set(key, url);
  return url;
}

export function getSeasonPreviewUrl(s: SeasonDef): string {
  const key = `season:${s.id}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas();
  const w = c.width;
  const h = c.height;

  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
  sky.addColorStop(0, s.hemiSky);
  sky.addColorStop(1, s.skyTint);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Sun disk glow
  const sx = w * 0.66;
  const sy = h * (0.22 + (1 - Math.max(0.2, s.sunElevation)) * 0.32);
  const sunGrad = ctx.createRadialGradient(sx, sy, 4, sx, sy, 38);
  sunGrad.addColorStop(0, s.sunColor);
  sunGrad.addColorStop(1, 'rgba(255,220,160,0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = s.sunColor;
  ctx.beginPath();
  ctx.arc(sx, sy, 10, 0, Math.PI * 2);
  ctx.fill();

  // Rolling terrain tinted by season
  ctx.fillStyle = s.hemiGround;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);

  // Foliage clusters in seasonal tint
  for (const [fx, fy, rad] of [[34, 82, 22], [74, 86, 17], [164, 84, 24], [208, 80, 20]]) {
    ctx.fillStyle = s.foliageTint;
    ctx.beginPath();
    ctx.arc(fx, fy - 12, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(fx - 3, fy + 6, 6, 18);
  }

  // Headlight cue on dusk/monsoon/winter
  if (s.lightsOn) {
    ctx.fillStyle = 'rgba(255,230,150,0.34)';
    ctx.beginPath();
    ctx.moveTo(w * 0.45, h);
    ctx.lineTo(w * 0.55, h);
    ctx.lineTo(w * 0.72, h * 0.62);
    ctx.lineTo(w * 0.28, h * 0.62);
    ctx.closePath();
    ctx.fill();
  }

  const url = c.toDataURL('image/jpeg', 0.86);
  cache.set(key, url);
  return url;
}

export function getWeatherPreviewUrl(wt: WeatherDef): string {
  const key = `weather:${wt.id}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas();
  const w = c.width;
  const h = c.height;

  const top = wt.id === 'clear' ? '#2e72b5' : wt.id === 'rain' ? '#435361' : wt.id === 'snow' ? '#7a90a6' : '#85969c';
  const bot = wt.id === 'clear' ? '#cde5f5' : wt.id === 'rain' ? '#8c9ba6' : wt.id === 'snow' ? '#dde6ed' : '#cad5d6';
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
  sky.addColorStop(0, top);
  sky.addColorStop(1, bot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = wt.id === 'snow' ? '#c8d6e2' : '#4a6448';
  ctx.fillRect(0, h * 0.65, w, h * 0.35);

  // Road
  ctx.fillStyle = wt.id === 'rain' ? '#2d353c' : wt.id === 'snow' ? '#aebbc7' : '#565c61';
  ctx.beginPath();
  ctx.moveTo(w * 0.44, h * 0.65);
  ctx.lineTo(w * 0.56, h * 0.65);
  ctx.lineTo(w * 0.8, h);
  ctx.lineTo(w * 0.2, h);
  ctx.closePath();
  ctx.fill();

  if (wt.id === 'clear') {
    ctx.fillStyle = '#fff1b8';
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.26, 13, 0, Math.PI * 2);
    ctx.fill();
  } else if (wt.id === 'rain') {
    // Reflective puddle oval + falling rain streaks
    ctx.fillStyle = 'rgba(180,210,230,0.58)';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.84, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,238,255,0.68)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 42; i++) {
      const rx = rxHash(i * 3.1) * w;
      const ry = rxHash(i * 5.7) * h;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 13);
      ctx.stroke();
    }
  } else if (wt.id === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    for (let i = 0; i < 48; i++) {
      ctx.beginPath();
      ctx.arc(rxHash(i * 4.3) * w, rxHash(i * 6.9) * h, 1.5 + rxHash(i) * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Soft rolling fog bands
    for (const fy of [58, 72, 86]) {
      ctx.fillStyle = 'rgba(232,240,242,0.42)';
      ctx.fillRect(0, fy, w, 14);
    }
  }

  const url = c.toDataURL('image/jpeg', 0.86);
  cache.set(key, url);
  return url;
}

function rxHash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}
