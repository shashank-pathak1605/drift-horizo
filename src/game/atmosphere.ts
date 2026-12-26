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

export const DAY_CYCLE_SECONDS = 180; // 30s dawn + 60s day + 30s dusk + 60s night

export interface DayNightState {
  phase: number;          // 0..1 (0 = midnight, 0.25 = dawn, 0.5 = noon, 0.75 = dusk)
  phaseLabel: 'Dawn' | 'Day' | 'Dusk' | 'Night';
  sunElevation: number;   // -1..1
  sunAzimuth: number;     // radians
  daylightFactor: number; // 0 = full night, 1 = full bright day
  twilightFactor: number; // 0..1 peak at dawn & dusk
  dawnFactor: number;     // 0..1 peak at morning horizon
  duskFactor: number;     // 0..1 peak at sunset horizon
  starOpacity: number;    // 0..1 visible at dusk/night
  headlightFactor: number;// 0..1 turns headlights & instrument backlight up smoothly
  skyTopTint: string;
  skyBottomTint: string;
  sunLightColor: string;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toH = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toH(r)}${toH(g)}${toH(b)}`;
}

function lerpHex(a: string, b: string, t: number): string {
  const k = clamp01(t);
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return rgbToHex(ar + (br - ar) * k, ag + (bg - ag) * k, ab + (bb - ab) * k);
}

/**
 * Evaluates cozy day-night cycle lighting parameters from normalized time of day (0..1).
 * Timing with DAY_CYCLE_SECONDS = 180:
 *   0.0000 - 0.1667 & 0.8333 - 1.0000 : Night (60s total, midnight at 0.0)
 *   0.1667 - 0.3333                   : Dawn  (30s, horizon rise at 0.25)
 *   0.3333 - 0.6667                   : Day   (60s, zenith noon at 0.50)
 *   0.6667 - 0.8333                   : Dusk  (30s, sunset at 0.75)
 *
 * All colors transition continuously (C1 smoothstep blending) with zero step jumps.
 */
export function evaluateDayNightCycle(phaseInput: number): DayNightState {
  const phase = ((phaseInput % 1) + 1) % 1;
  // Angle where 0.25 -> 0 (horizon rise), 0.5 -> PI/2 (zenith), 0.75 -> PI (horizon set)
  const sunAngle = (phase - 0.25) * Math.PI * 2;
  const sunElevation = Math.sin(sunAngle);
  const sunAzimuth = Math.cos(sunAngle);

  const daylightFactor = smoothstep(-0.32, 0.42, sunElevation);
  const twilightFactor = Math.max(0, 1 - Math.pow(Math.abs(sunElevation - 0.02) / 0.52, 1.4));
  const isMorning = phase < 0.5;
  const dawnFactor = isMorning ? twilightFactor : 0;
  const duskFactor = isMorning ? 0 : twilightFactor;
  const starOpacity = smoothstep(0.18, -0.34, sunElevation);
  const headlightFactor = clamp01(smoothstep(0.32, -0.18, sunElevation));

  // Smooth multi-stop atmospheric color blending: Night -> Dawn/Dusk -> Day
  const dayTop = '#296ba8';
  const dayBot = '#cde4f5';
  const daySun = '#fff5dd';

  const nightTop = '#081024';
  const nightBot = '#192746';
  const nightSun = '#9cb6f0';

  const dawnTop = '#36508a';
  const dawnBot = '#f5ba93';
  const dawnSun = '#ffb57d';

  const duskTop = '#2c3468';
  const duskBot = '#e98a5f';
  const duskSun = '#ff985c';

  const baseTop = lerpHex(nightTop, dayTop, daylightFactor);
  const baseBot = lerpHex(nightBot, dayBot, daylightFactor);
  const baseSun = lerpHex(nightSun, daySun, daylightFactor);

  // Blend smoothly from dawn palette to dusk palette across noon so there is no snap at phase=0.5
  const mdMix = smoothstep(0.38, 0.62, phase);
  const twiTop = lerpHex(dawnTop, duskTop, mdMix);
  const twiBot = lerpHex(dawnBot, duskBot, mdMix);
  const twiSun = lerpHex(dawnSun, duskSun, mdMix);

  const twiAmt = twilightFactor * 0.88;
  const skyTopTint = lerpHex(baseTop, twiTop, twiAmt);
  const skyBottomTint = lerpHex(baseBot, twiBot, twiAmt);
  const sunLightColor = lerpHex(baseSun, twiSun, twiAmt);

  let phaseLabel: 'Dawn' | 'Day' | 'Dusk' | 'Night';
  if (phase >= 1 / 6 && phase < 1 / 3) {
    phaseLabel = 'Dawn';
  } else if (phase >= 1 / 3 && phase < 2 / 3) {
    phaseLabel = 'Day';
  } else if (phase >= 2 / 3 && phase < 5 / 6) {
    phaseLabel = 'Dusk';
  } else {
    phaseLabel = 'Night';
  }

  return {
    phase,
    phaseLabel,
    sunElevation,
    sunAzimuth,
    daylightFactor,
    twilightFactor,
    dawnFactor,
    duskFactor,
    starOpacity,
    headlightFactor,
    skyTopTint,
    skyBottomTint,
    sunLightColor,
  };
}
