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

export interface DayNightState {
  phase: number;          // 0..1 (0.25 = morning, 0.5 = noon, 0.75 = sunset, 0/1 = midnight)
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

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Evaluates cozy day-night cycle lighting parameters from normalized time of day (0..1).
 * 0.00 = Midnight, 0.25 = Dawn/Morning, 0.50 = Noon, 0.75 = Sunset, 1.00 = Midnight.
 */
export function evaluateDayNightCycle(phaseInput: number): DayNightState {
  const phase = ((phaseInput % 1) + 1) % 1;
  // Angle where 0.25 -> 0 (horizon rise), 0.5 -> PI/2 (zenith), 0.75 -> PI (horizon set)
  const sunAngle = (phase - 0.25) * Math.PI * 2;
  const sunElevation = Math.sin(sunAngle);
  const sunAzimuth = Math.cos(sunAngle);

  const daylightFactor = smoothstep(-0.18, 0.32, sunElevation);
  const twilightFactor = Math.max(0, 1 - Math.abs(sunElevation - 0.04) / 0.32);
  const starOpacity = smoothstep(0.12, -0.25, sunElevation);
  const headlightFactor = clamp01(smoothstep(0.28, -0.08, sunElevation));

  // Choose warm coral dusk vs crisp noon vs deep cozy indigo night tint
  let skyTopTint = '#2e6fa8';
  let skyBottomTint = '#d4e8f5';
  let sunLightColor = '#fff4dc';

  if (sunElevation < -0.05) {
    skyTopTint = '#0d152a';
    skyBottomTint = '#1f2d4f';
    sunLightColor = '#9bb2e8'; // soft moonlight tint
  } else if (twilightFactor > 0.35) {
    skyTopTint = phase < 0.5 ? '#3d5891' : '#353e73';
    skyBottomTint = phase < 0.5 ? '#f5b890' : '#eb946a';
    sunLightColor = '#ffab73';
  }

  return {
    phase,
    sunElevation,
    sunAzimuth,
    daylightFactor,
    twilightFactor,
    starOpacity,
    headlightFactor,
    skyTopTint,
    skyBottomTint,
    sunLightColor,
  };
}
