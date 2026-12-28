import { pickRandomWorld } from './catalog';
import { EndlessCustomPool, WeatherKind, WorldSelection } from './types';

function pickFromPool<T extends string>(pool: T[] | undefined, current: T, rng: () => number): T | null {
  if (!pool || pool.length === 0) return null;
  if (pool.length === 1) return pool[0];
  const others = pool.filter((item) => item !== current);
  if (others.length === 0) return pool[0];
  return others[Math.floor(rng() * others.length) % others.length];
}

export interface IndependentWorldTimers {
  terrain: number;
  road: number;
  season: number;
  weather: number;
}

export function createIndependentWorldTimers(rng: () => number = Math.random): IndependentWorldTimers {
  return {
    terrain: 20 + rng() * 16,
    road: 15 + rng() * 15,
    season: 28 + rng() * 18,
    weather: 13 + rng() * 15,
  };
}

export interface TimerAdvanceResult {
  world: WorldSelection;
  changed: {
    terrain: boolean;
    road: boolean;
    season: boolean;
    weather: boolean;
  };
}

/**
 * Steps all four environmental timers independently so only one attribute shifts
 * when its own hidden random duration expires (never all four at once).
 * Honors optional user-selected EndlessCustomPool subsets.
 */
export function stepIndependentWorldTimers(
  timers: IndependentWorldTimers,
  current: WorldSelection,
  dt: number,
  rng: () => number = Math.random,
  pool?: EndlessCustomPool,
): TimerAdvanceResult {
  const changed = { terrain: false, road: false, season: false, weather: false };
  const next: WorldSelection = { ...current };

  timers.terrain -= dt;
  if (timers.terrain <= 0) {
    const picked =
      pickFromPool(pool?.terrainIds, next.terrainId, rng) ??
      pickRandomWorld(next, rng).terrainId;
    if (picked !== next.terrainId) {
      next.terrainId = picked;
      changed.terrain = true;
    }
    timers.terrain = 18 + rng() * 18;
  }

  timers.road -= dt;
  if (timers.road <= 0) {
    const picked =
      pickFromPool(pool?.roadIds, next.roadId, rng) ??
      pickRandomWorld(next, rng).roadId;
    if (picked !== next.roadId) {
      next.roadId = picked;
      changed.road = true;
    }
    timers.road = 14 + rng() * 16;
  }

  timers.season -= dt;
  if (timers.season <= 0) {
    const picked =
      pickFromPool(pool?.seasonIds, next.seasonId, rng) ??
      pickRandomWorld(next, rng).seasonId;
    if (picked !== next.seasonId) {
      next.seasonId = picked;
      changed.season = true;
    }
    timers.season = 26 + rng() * 20;
  }

  timers.weather -= dt;
  if (timers.weather <= 0) {
    const picked =
      pickFromPool<WeatherKind>(pool?.weatherIds, next.weatherId, rng) ??
      pickRandomWorld(next, rng).weatherId;
    if (picked !== next.weatherId) {
      next.weatherId = picked;
      changed.weather = true;
    }
    timers.weather = 12 + rng() * 16;
  }

  return { world: next, changed };
}

export const DAY_CYCLE_SECONDS = 180; // 60s day, 60s night, 30s dawn, 30s dusk

export type DayPhaseLabel = 'dawn' | 'day' | 'dusk' | 'night';

export interface DayNightState {
  phase: number;          // 0..1 (0 = midnight, 0.25 = dawn, 0.5 = noon, 0.75 = dusk)
  phaseLabel: DayPhaseLabel;
  sunElevation: number;   // -1..1
  sunAzimuth: number;     // radians
  daylightFactor: number; // 0 = full night, 1 = full bright day
  twilightFactor: number; // 0..1 peak at dawn & dusk
  starOpacity: number;    // 0..1 visible at dusk/night
  headlightFactor: number;// 0..1 turns headlights & instrument backlight up smoothly
  skyTopTint: string;
  skyBottomTint: string;
  sunLightColor: string;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

type Rgb = [number, number, number];

function parseHex(hex: string): Rgb {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpHex(a: string, b: string, t: number): string {
  const k = clamp01(t);
  const ca = parseHex(a);
  const cb = parseHex(b);
  const r = Math.round(lerp(ca[0], cb[0], k));
  const g = Math.round(lerp(ca[1], cb[1], k));
  const bl = Math.round(lerp(ca[2], cb[2], k));
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

interface ColorStop {
  p: number;
  skyTop: string;
  skyBottom: string;
  sunColor: string;
}

const DAY_COLOR_STOPS: ColorStop[] = [
  { p: 0.0, skyTop: '#091021', skyBottom: '#162442', sunColor: '#8ea8e0' },    // Midnight
  { p: 0.14, skyTop: '#0c152b', skyBottom: '#1d2d52', sunColor: '#98b0e2' },   // Late night
  { p: 0.21, skyTop: '#263868', skyBottom: '#8c6978', sunColor: '#d49d90' },   // Pre-dawn blue-violet
  { p: 0.26, skyTop: '#3e5e96', skyBottom: '#f2b58b', sunColor: '#ffba82' },   // Dawn peach gold
  { p: 0.34, skyTop: '#346ea8', skyBottom: '#e8e0cf', sunColor: '#ffe7be' },   // Early morning
  { p: 0.5, skyTop: '#286ba8', skyBottom: '#d2e7f5', sunColor: '#fff6e3' },    // High noon
  { p: 0.66, skyTop: '#3069a3', skyBottom: '#e9dec8', sunColor: '#ffe6b8' },   // Late afternoon
  { p: 0.74, skyTop: '#353e75', skyBottom: '#eb9063', sunColor: '#ffa86b' },   // Golden dusk
  { p: 0.8, skyTop: '#222b57', skyBottom: '#8f5a6b', sunColor: '#c78c8c' },    // Civil twilight
  { p: 0.86, skyTop: '#0c152b', skyBottom: '#1c2b4f', sunColor: '#95aee2' },   // Early night
  { p: 1.0, skyTop: '#091021', skyBottom: '#162442', sunColor: '#8ea8e0' },    // Midnight wrap
];

function sampleColorStops(phase: number): { skyTop: string; skyBottom: string; sunColor: string } {
  for (let i = 0; i < DAY_COLOR_STOPS.length - 1; i++) {
    const a = DAY_COLOR_STOPS[i];
    const b = DAY_COLOR_STOPS[i + 1];
    if (phase >= a.p && phase <= b.p) {
      const span = Math.max(0.0001, b.p - a.p);
      const raw = (phase - a.p) / span;
      const t = raw * raw * (3 - 2 * raw); // smoothstep easing between stops
      return {
        skyTop: lerpHex(a.skyTop, b.skyTop, t),
        skyBottom: lerpHex(a.skyBottom, b.skyBottom, t),
        sunColor: lerpHex(a.sunColor, b.sunColor, t),
      };
    }
  }
  const last = DAY_COLOR_STOPS[0];
  return { skyTop: last.skyTop, skyBottom: last.skyBottom, sunColor: last.sunColor };
}

/**
 * Evaluates smooth continuous day-night lighting over a 180-second cycle:
 * - Night: 60s total (0.0000..0.1667 & 0.8333..1.0000)
 * - Dawn:  30s total (0.1667..0.3333)
 * - Day:   60s total (0.3333..0.6667, noon at 0.5000)
 * - Dusk:  30s total (0.6667..0.8333)
 */
export function evaluateDayNightCycle(phaseInput: number): DayNightState {
  const phase = ((phaseInput % 1) + 1) % 1;

  // Piecewise continuous elevation matching exact 60s/30s/60s/30s durations
  let sunElevation: number;
  let phaseLabel: DayPhaseLabel;
  if (phase < 1 / 6) {
    // Late night (0 -> 1/6): elevation rises gently from -1.0 to -0.22
    const t = phase / (1 / 6);
    sunElevation = lerp(-1.0, -0.22, t * t * (3 - 2 * t));
    phaseLabel = 'night';
  } else if (phase < 2 / 6) {
    // Dawn (1/6 -> 2/6, 30s): sun crosses horizon smoothly (-0.22 -> +0.34)
    const t = (phase - 1 / 6) / (1 / 6);
    sunElevation = lerp(-0.22, 0.34, t * 0.65 + (t * t * (3 - 2 * t)) * 0.35);
    phaseLabel = 'dawn';
  } else if (phase < 4 / 6) {
    // Day (2/6 -> 4/6, 60s): lush arc peaking at noon (phase 0.5 -> +1.0)
    const t = (phase - 2 / 6) / (2 / 6);
    sunElevation = 0.34 + 0.66 * Math.sin(t * Math.PI);
    phaseLabel = 'day';
  } else if (phase < 5 / 6) {
    // Dusk (4/6 -> 5/6, 30s): sun descends smoothly (+0.34 -> -0.22)
    const t = (phase - 4 / 6) / (1 / 6);
    sunElevation = lerp(0.34, -0.22, t * 0.65 + (t * t * (3 - 2 * t)) * 0.35);
    phaseLabel = 'dusk';
  } else {
    // Early night (5/6 -> 1.0): elevation settles gently from -0.22 to -1.0
    const t = (phase - 5 / 6) / (1 / 6);
    sunElevation = lerp(-0.22, -1.0, t * t * (3 - 2 * t));
    phaseLabel = 'night';
  }

  const sunAzimuth = Math.cos((phase - 0.25) * Math.PI * 2);

  const daylightFactor = smoothstep(-0.2, 0.34, sunElevation);
  const twilightFactor = Math.max(0, 1 - Math.abs(sunElevation - 0.05) / 0.34);
  const starOpacity = smoothstep(0.14, -0.22, sunElevation);
  const headlightFactor = clamp01(smoothstep(0.3, -0.1, sunElevation));

  const colors = sampleColorStops(phase);

  return {
    phase,
    phaseLabel,
    sunElevation,
    sunAzimuth,
    daylightFactor,
    twilightFactor,
    starOpacity,
    headlightFactor,
    skyTopTint: colors.skyTop,
    skyBottomTint: colors.skyBottom,
    sunLightColor: colors.sunColor,
  };
}
