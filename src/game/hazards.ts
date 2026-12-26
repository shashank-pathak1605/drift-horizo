import { ROAD_HALF_WIDTH } from './catalog';
import { DifficultyDef, HazardKind, RoadHazard } from './types';

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function generateRaceHazards(
  raceDistanceMeters: number,
  difficulty: DifficultyDef,
  seed: number,
): RoadHazard[] {
  const hazards: RoadHazard[] = [];
  if (raceDistanceMeters <= 120) return hazards;

  const rng = createRng(seed * 7919 + Math.round(difficulty.hazardDensityMult * 1000));
  const safeStart = 42;
  const safeEnd = Math.max(safeStart + 20, raceDistanceMeters - 55);
  // Generous readable spacing that scales cleanly without overwhelming Unfair difficulty
  const baseSpacing = 52 / Math.max(0.45, difficulty.hazardDensityMult);

  let s = safeStart + rng() * 14;
  let id = 1;
  while (s < safeEnd) {
    const roll = rng();
    const kind: HazardKind = roll < 0.38 ? 'pothole' : roll < 0.7 ? 'oil' : 'puddle';
    const radiusX = kind === 'pothole' ? 1.12 : kind === 'oil' ? 1.42 : 1.58;
    const radiusZ = kind === 'pothole' ? 1.3 : kind === 'oil' ? 2.45 : 2.65;
    // Spread hazards across the full rideable lane (including outer edges) so riders must weave inside the lane
    const maxOffset = Math.max(1.0, ROAD_HALF_WIDTH - radiusX * 0.62 - 0.35);
    const laneOffset = (rng() * 2 - 1) * maxOffset;

    hazards.push({
      id: id++,
      kind,
      distance: s,
      laneOffset,
      radiusX,
      radiusZ,
      triggered: false,
    });

    // Occasional staggered follow-up on harder difficulties — kept well spaced & always dodgeable inside the lane
    let nextMinS = s + baseSpacing * (0.82 + rng() * 0.56);
    if (difficulty.hazardDensityMult >= 1.25 && rng() < 0.2 && s + 26 < safeEnd) {
      const oppSide = laneOffset >= 0 ? -1 : 1;
      const altKind: HazardKind = rng() < 0.5 ? 'oil' : 'pothole';
      const altRx = altKind === 'pothole' ? 1.05 : 1.28;
      const altDist = s + 20 + rng() * 7;
      const altOffset = oppSide * Math.min(maxOffset, 1.45 + rng() * (maxOffset * 0.45));
      hazards.push({
        id: id++,
        kind: altKind,
        distance: altDist,
        laneOffset: altOffset,
        radiusX: altRx,
        radiusZ: altKind === 'pothole' ? 1.25 : 2.2,
        triggered: false,
      });
      nextMinS = Math.max(nextMinS, altDist + 18 + rng() * 6);
    }

    s = nextMinS;
  }

  return hazards;
}

export interface HazardImpact {
  kind: HazardKind;
  speedMultiplier: number; // e.g., 0.48 slashes speed sharply
  lateralImpulse: number;  // sudden skid/deflection m/s
  joltPitch: number;       // suspension kick radians
  joltRoll: number;        // steering wobble radians
  shakeAmount: number;     // 0..1 cockpit shake
}

export function computeHazardImpact(
  hazard: RoadHazard,
  currentLaneOffset: number,
  difficulty: DifficultyDef,
  rng: () => number = Math.random,
): HazardImpact {
  const pen = difficulty.hazardPenaltyMult;
  const sideDir = currentLaneOffset >= hazard.laneOffset ? 1 : -1;

  if (hazard.kind === 'pothole') {
    const drop = Math.min(0.66, 0.44 * pen);
    return {
      kind: 'pothole',
      speedMultiplier: Math.max(0.28, 1 - drop),
      lateralImpulse: sideDir * (2.6 + rng() * 1.4) * Math.min(1.5, pen),
      joltPitch: -0.14 * Math.min(1.4, pen),
      joltRoll: (rng() > 0.5 ? 1 : -1) * 0.16,
      shakeAmount: Math.min(1, 0.78 * Math.min(1.3, pen)),
    };
  }

  if (hazard.kind === 'oil') {
    const drop = Math.min(0.72, 0.52 * pen);
    return {
      kind: 'oil',
      speedMultiplier: Math.max(0.22, 1 - drop),
      lateralImpulse: sideDir * (5.2 + rng() * 1.8) * Math.min(1.45, pen),
      joltPitch: 0.04,
      joltRoll: sideDir * 0.24,
      shakeAmount: Math.min(1, 0.65 * Math.min(1.3, pen)),
    };
  }

  // Deep standing water puddle
  const drop = Math.min(0.58, 0.38 * pen);
  return {
    kind: 'puddle',
    speedMultiplier: Math.max(0.35, 1 - drop),
    lateralImpulse: sideDir * (2.1 + rng() * 1.2) * Math.min(1.35, pen),
    joltPitch: -0.075,
    joltRoll: sideDir * 0.1,
    shakeAmount: Math.min(1, 0.45 * Math.min(1.3, pen)),
  };
}

/**
 * Checks if player hits any un-triggered hazard in their current longitudinal/lateral envelope.
 * Marks triggered = true so each hazard fires once cleanly.
 */
export function checkHazardCollision(
  hazards: RoadHazard[],
  playerDistance: number,
  playerLaneOffset: number,
  difficulty: DifficultyDef,
  rng: () => number = Math.random,
): HazardImpact | null {
  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    if (h.triggered) continue;
    const dz = Math.abs(playerDistance - h.distance);
    if (dz > h.radiusZ + 0.55) continue;
    const dx = Math.abs(playerLaneOffset - h.laneOffset);
    if (dx <= h.radiusX + 0.35) {
      h.triggered = true;
      return computeHazardImpact(h, playerLaneOffset, difficulty, rng);
    }
  }
  return null;
}
