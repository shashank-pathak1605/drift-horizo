import { AiRacerState, GhostSample, RoadHazard } from './types';

export const TUNNEL_INTERVAL = 520; // meters between tunnels/arches
export const TUNNEL_LENGTH = 76;    // meters long
export const TUNNEL_FIRST_START = 340; // first tunnel appears nicely early after launch

export function getTunnelRangeForIndex(index: number): { start: number; end: number } {
  const start = TUNNEL_FIRST_START + index * TUNNEL_INTERVAL;
  return { start, end: start + TUNNEL_LENGTH };
}

/** Smooth 0..1 factor indicating whether a distance is inside a tunnel/arch. */
export function computeTunnelFactor(distanceMeters: number, targetDistance = 0): number {
  if (distanceMeters < TUNNEL_FIRST_START - 20) return 0;
  const idx = Math.max(0, Math.round((distanceMeters - TUNNEL_FIRST_START - TUNNEL_LENGTH * 0.5) / TUNNEL_INTERVAL));
  const range = getTunnelRangeForIndex(idx);
  // Keep start/finish lines clear
  if (targetDistance > 0 && range.end > targetDistance - 90) return 0;
  const blend = 10;
  if (distanceMeters <= range.start - blend || distanceMeters >= range.end + blend) return 0;
  if (distanceMeters >= range.start && distanceMeters <= range.end) return 1;
  if (distanceMeters < range.start) return (distanceMeters - (range.start - blend)) / blend;
  return 1 - (distanceMeters - range.end) / blend;
}

/**
 * Pure wheelie / stoppie pitch target in radians.
 * Positive = nose rises (acceleration/nitro/crest).
 * Negative = nose dives (hard braking).
 */
export function computeWheeliePitch(params: {
  accelRate: number;
  nitroActive: boolean;
  braking: boolean;
  speed: number;
  crestCurvature: number; // positive over hilltop crest
}): number {
  const speedNorm = Math.min(1, Math.max(0, params.speed / 30));
  if (params.braking && params.speed > 4) {
    return -0.145 * speedNorm;
  }
  let pitch = 0;
  if (params.nitroActive && params.speed > 6) {
    pitch += 0.135 * speedNorm;
  } else if (params.accelRate > 2.5) {
    pitch += Math.min(0.085, (params.accelRate - 2.5) * 0.0085) * speedNorm;
  }
  // Crest lift adds lively front-wheel float
  if (params.crestCurvature > 0.001) {
    pitch += Math.min(0.11, params.crestCurvature * 11) * speedNorm;
  }
  return Math.max(-0.18, Math.min(0.24, pitch));
}

/**
 * Slipstream drafting factor (0..1) behind an AI rival.
 */
export function computeSlipstreamFactor(
  playerDistance: number,
  playerLane: number,
  rivals: Pick<AiRacerState, 'distance' | 'laneOffset'>[],
  minGap = 3.2,
  maxGap = 28,
  maxLateral = 1.9,
): number {
  let best = 0;
  for (const r of rivals) {
    const gap = r.distance - playerDistance;
    if (gap < minGap || gap > maxGap) continue;
    const lat = Math.abs(r.laneOffset - playerLane);
    if (lat > maxLateral) continue;
    const longStrength = 1 - Math.abs(gap - (minGap + 6)) / (maxGap - minGap);
    const latStrength = 1 - lat / maxLateral;
    const score = Math.max(0, Math.min(1, (0.45 + 0.55 * longStrength) * latStrength));
    if (score > best) best = score;
  }
  return best;
}

/**
 * Detect newly passed near-misses with rivals or road hazards.
 * Returns IDs of hazards/rivals that qualified this frame.
 */
export function detectHazardNearMisses(
  prevDistance: number,
  currDistance: number,
  playerLane: number,
  hazards: RoadHazard[],
  passedIds: Set<number>,
): number[] {
  const hits: number[] = [];
  for (const h of hazards) {
    if (h.triggered || passedIds.has(h.id)) continue;
    if (prevDistance <= h.distance && currDistance > h.distance) {
      passedIds.add(h.id);
      const latGap = Math.abs(playerLane - h.laneOffset);
      if (latGap > h.radiusX && latGap <= h.radiusX + 1.55) {
        hits.push(h.id);
      }
    }
  }
  return hits;
}

export function detectRivalNearMisses(
  prevDistance: number,
  currDistance: number,
  playerLane: number,
  rivals: Pick<AiRacerState, 'id' | 'distance' | 'laneOffset'>[],
  cooldownMap: Map<string, number>,
  elapsedSec: number,
): string[] {
  const hits: string[] = [];
  for (const r of rivals) {
    const last = cooldownMap.get(r.id) ?? -99;
    if (elapsedSec - last < 4.0) continue;
    if (prevDistance <= r.distance && currDistance > r.distance) {
      const latGap = Math.abs(playerLane - r.laneOffset);
      if (latGap >= 0.72 && latGap <= 2.35) {
        cooldownMap.set(r.id, elapsedSec);
        hits.push(r.id);
      }
    }
  }
  return hits;
}

/**
 * Checkpoint fractions (25%, 50%, 75%) and sector split delta.
 */
export const CHECKPOINT_FRACTIONS = [0.25, 0.5, 0.75] as const;

export function getCheckpointSectorReached(
  distanceMeters: number,
  targetDistanceMeters: number,
  alreadyTriggeredCount: number,
): number | null {
  if (targetDistanceMeters <= 0) return null;
  if (alreadyTriggeredCount >= CHECKPOINT_FRACTIONS.length) return null;
  const nextDist = targetDistanceMeters * CHECKPOINT_FRACTIONS[alreadyTriggeredCount];
  if (distanceMeters >= nextDist) {
    return alreadyTriggeredCount + 1; // 1..3
  }
  return null;
}

export function sampleGhostAtTime(samples: GhostSample[], elapsedSec: number): GhostSample | null {
  if (!samples || samples.length === 0) return null;
  if (elapsedSec <= samples[0].t) return samples[0];
  const last = samples[samples.length - 1];
  if (elapsedSec >= last.t) return last;

  let lo = 0;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].t <= elapsedSec) lo = mid;
    else hi = mid;
  }
  const a = samples[lo];
  const b = samples[hi];
  const span = Math.max(0.0001, b.t - a.t);
  const f = (elapsedSec - a.t) / span;
  return {
    t: elapsedSec,
    d: a.d + (b.d - a.d) * f,
    x: a.x + (b.x - a.x) * f,
    l: a.l + (b.l - a.l) * f,
  };
}

export function computeGhostDeltaSec(
  playerDistance: number,
  ghostDistance: number,
  currentSpeed: number,
): number {
  const safeSpeed = Math.max(12, currentSpeed);
  // Negative means player is ahead of ghost (faster)
  return (ghostDistance - playerDistance) / safeSpeed;
}

export function getTimePresetPhase(preset: 'dawn' | 'day' | 'dusk' | 'night'): number {
  // Cycle: 0..30 dawn (0..0.167), 30..90 day (0.167..0.5), 90..120 dusk (0.5..0.667), 120..180 night (0.667..1.0)
  if (preset === 'dawn') return 15 / 180;
  if (preset === 'day') return 60 / 180;
  if (preset === 'dusk') return 105 / 180;
  return 150 / 180;
}
