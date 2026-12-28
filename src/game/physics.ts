import { MAX_LATERAL_OFFSET, ROAD_HALF_WIDTH } from './catalog';
import { AiRacerState, BikeStats, InputState, RaceStanding, RoadDef, WeatherDef } from './types';

export interface PlayerPhysicsState {
  distance: number;     // longitudinal meters traveled
  laneOffset: number;   // -MAX_LATERAL_OFFSET..+MAX_LATERAL_OFFSET
  lateralVel: number;   // m/s across road
  speed: number;        // m/s forward
  leanAngle: number;    // radians, negative = leaning left, positive = leaning right
  steerAngle: number;   // handlebar angle radians
  pitchAngle: number;   // slight nose lift on nitro, dip on brake
  nitroEnergy: number;  // 0..nitroCapacity
  nitroActive: boolean;
  topSpeedReached: number;
  offRoad: boolean;
}

export function createInitialPlayerState(stats: BikeStats): PlayerPhysicsState {
  return {
    distance: 0,
    laneOffset: 0,
    lateralVel: 0,
    speed: 14, // gentle rolling launch so the ride starts fluidly
    leanAngle: 0,
    steerAngle: 0,
    pitchAngle: 0,
    nitroEnergy: stats.nitroCapacity,
    nitroActive: false,
    topSpeedReached: 14,
    offRoad: false,
  };
}

/** Deterministic scenic road horizontal curvature (radians/m equivalent offset) at distance s */
export function roadCenterX(s: number, curveScale = 1.0): number {
  return (
    Math.sin(s * 0.0085) * 26 * curveScale +
    Math.sin(s * 0.0031 + 1.2) * 18 * curveScale +
    Math.cos(s * 0.0155 + 0.5) * 8 * curveScale
  );
}

/** Derivative dX/ds for tangent orientation and centrifugal lean feedback */
export function roadTangentX(s: number, curveScale = 1.0): number {
  const eps = 0.5;
  return (roadCenterX(s + eps, curveScale) - roadCenterX(s - eps, curveScale)) / (2 * eps);
}

/** Curvature ddX/ds^2 for subtle centrifugal pull on curves */
export function roadCurvature(s: number, curveScale = 1.0): number {
  const eps = 1.5;
  return (
    roadCenterX(s + eps, curveScale) -
    2 * roadCenterX(s, curveScale) +
    roadCenterX(s - eps, curveScale)
  ) / (eps * eps);
}

/** Gentle scenic elevation profile (meters) */
export function roadElevationY(s: number): number {
  return Math.sin(s * 0.0062) * 6.5 + Math.sin(s * 0.0138 + 0.9) * 2.4;
}

export function roadSlopeY(s: number): number {
  const eps = 0.5;
  return (roadElevationY(s + eps) - roadElevationY(s - eps)) / (2 * eps);
}

function dampValue(current: number, target: number, lambda: number, dt: number): number {
  return target + (current - target) * Math.exp(-lambda * dt);
}

export interface StepPhysicsParams {
  state: PlayerPhysicsState;
  input: InputState;
  stats: BikeStats;
  road: RoadDef;
  weather: WeatherDef;
  curveScale: number;
  unlimitedNitro: boolean;
  dt: number;
  /** Optional tighter lateral boundary (e.g. guardrail inside road lanes in race/time-trial modes). */
  maxLateralOffset?: number;
}

export interface StepPhysicsResult {
  hitBoundary: boolean;
  boundaryDir: number; // -1 left, +1 right, 0 none
  onCurb: boolean;
}

export function stepPlayerPhysics({
  state,
  input,
  stats,
  road,
  weather,
  curveScale,
  unlimitedNitro,
  dt,
  maxLateralOffset,
}: StepPhysicsParams): StepPhysicsResult {
  const result: StepPhysicsResult = { hitBoundary: false, boundaryDir: 0, onCurb: false };
  const safeDt = Math.min(Math.max(dt, 0), 0.05);
  if (safeDt <= 0) return result;

  const limitOffset = Math.max(1.8, maxLateralOffset ?? MAX_LATERAL_OFFSET);
  const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);

  // Nitro state
  if (unlimitedNitro) {
    state.nitroEnergy = stats.nitroCapacity;
    state.nitroActive = input.nitro;
  } else {
    const canFire = input.nitro && (state.nitroActive ? state.nitroEnergy > 0.02 : state.nitroEnergy > 0.15);
    state.nitroActive = canFire;
    if (state.nitroActive) {
      state.nitroEnergy = Math.max(0, state.nitroEnergy - safeDt);
    } else {
      state.nitroEnergy = Math.min(stats.nitroCapacity, state.nitroEnergy + stats.nitroRegen * safeDt);
    }
  }

  // Grip combines bike tires, road surface, and weather condition
  const offRoad = Math.abs(state.laneOffset) > ROAD_HALF_WIDTH - 0.35;
  state.offRoad = offRoad;
  const curbZone = Math.abs(state.laneOffset) > Math.max(1.2, limitOffset - 0.45);
  result.onCurb = curbZone;

  const combinedGrip = Math.min(
    1.25,
    Math.max(0.55, stats.grip * road.grip * weather.gripMult * (offRoad ? 0.78 : 1.0)),
  );

  // Longitudinal speed (auto-throttle keeps simple Left/Right + Space controls exhilarating)
  const offRoadSpeedPenalty = offRoad ? 0.78 : 1.0;
  const curbSpeedPenalty = curbZone ? 0.94 : 1.0;
  const curveDrag = 1 - Math.min(0.14, Math.abs(roadCurvature(state.distance, curveScale)) * 3.5);
  const targetMaxSpeed =
    stats.topSpeed *
    road.speedMult *
    offRoadSpeedPenalty *
    curbSpeedPenalty *
    curveDrag *
    (state.nitroActive ? stats.nitroPower : 1.0);

  if (input.brake) {
    state.speed = Math.max(8, state.speed - 28 * safeDt);
  } else if (state.speed < targetMaxSpeed) {
    const accelBoost = state.nitroActive ? 1.85 : 1.0;
    const speedRatio = state.speed / Math.max(1, targetMaxSpeed);
    const torqueCurve = 0.35 + (1 - speedRatio * 0.65);
    state.speed = Math.min(targetMaxSpeed, state.speed + stats.accel * accelBoost * torqueCurve * safeDt);
  } else {
    // Gentle coast down after nitro ends
    state.speed = dampValue(state.speed, targetMaxSpeed, 2.2, safeDt);
  }

  if (state.speed > state.topSpeedReached) {
    state.topSpeedReached = state.speed;
  }

  // Lateral steering with smooth lean & subtle road centrifugal pull
  const maxLateralSpeed = 9.4 * stats.handling * (0.72 + combinedGrip * 0.3);
  const steerSpeedScale = 0.62 + 0.38 * Math.min(1, state.speed / 35);
  const targetLatVel = steerInput * maxLateralSpeed * steerSpeedScale;
  const latResponse = 4.6 + combinedGrip * 4.2;

  const curveForce = -roadCurvature(state.distance, curveScale) * state.speed * state.speed * 0.085;
  state.lateralVel = dampValue(state.lateralVel, targetLatVel + curveForce * 0.3, latResponse, safeDt);
  state.laneOffset += state.lateralVel * safeDt;

  // Hard lane guardrail / curb containment in competitive modes, soft shoulder cushion in endless
  if (Math.abs(state.laneOffset) > limitOffset) {
    const dir = Math.sign(state.laneOffset);
    const impactingOutward = state.lateralVel * dir > 0.8;
    state.laneOffset = dir * limitOffset;
    state.lateralVel = -dir * Math.min(3.2, Math.abs(state.lateralVel) * 0.36);
    if (impactingOutward) {
      state.speed = Math.max(10, state.speed * 0.94);
      result.hitBoundary = true;
      result.boundaryDir = dir;
    }
  }

  // Forward travel
  state.distance += state.speed * safeDt;

  // Expressive bike tilting physics: lean proportional to steering & lateral acceleration + gentle curve lean
  const targetLean = Math.max(
    -0.62,
    Math.min(0.62, steerInput * 0.46 + (state.lateralVel / 14) * 0.24 - curveForce * 0.025),
  );
  state.leanAngle = dampValue(state.leanAngle, targetLean, 9.5, safeDt);

  // Subtle counter-steering handlebar angle
  const targetSteer = steerInput * 0.24 - state.leanAngle * 0.14;
  state.steerAngle = dampValue(state.steerAngle, targetSteer, 11, safeDt);

  // Pitch tilt: nose lifts slightly on nitro boost, dips gently on brake
  const targetPitch = state.nitroActive ? 0.085 : input.brake ? -0.065 : 0.012;
  state.pitchAngle = dampValue(state.pitchAngle, targetPitch, 8, safeDt);

  return result;
}

export function stepAiRacers(
  racers: AiRacerState[],
  playerDistance: number,
  stagePace: number,
  baseTargetSpeed: number,
  dt: number,
  rng: () => number = Math.random,
): void {
  const safeDt = Math.min(Math.max(dt, 0), 0.05);
  for (const r of racers) {
    r.laneTimer -= safeDt;
    if (r.laneTimer <= 0) {
      r.laneTimer = 2.0 + rng() * 2.8;
      r.targetLane = (rng() - 0.5) * (ROAD_HALF_WIDTH * 1.45);
    }

    // Gentle pack racing feel so races stay exciting without unfair teleporting
    const gap = playerDistance - r.distance;
    const catchup = Math.max(-0.07, Math.min(0.09, gap * 0.00055));
    const desiredSpeed = baseTargetSpeed * (stagePace + r.paceFactor + catchup);
    r.speed = dampValue(r.speed, desiredSpeed, 2.5, safeDt);
    r.distance += r.speed * safeDt;

    const prevLane = r.laneOffset;
    r.laneOffset = dampValue(r.laneOffset, r.targetLane, 2.2, safeDt);
    const latVel = safeDt > 0 ? (r.laneOffset - prevLane) / safeDt : 0;
    const targetLean = Math.max(-0.48, Math.min(0.48, latVel * 0.11));
    r.leanAngle = dampValue(r.leanAngle, targetLean, 7.5, safeDt);
  }
}

export function computeStandings(
  playerName: string,
  playerColor: string,
  playerDistance: number,
  playerFinishTime: number | null,
  rivals: AiRacerState[],
  rivalFinishTimes: Record<string, number | null>,
  pointsTable: number[],
): RaceStanding[] {
  const entries: Omit<RaceStanding, 'position' | 'points'>[] = [
    {
      id: 'player',
      name: playerName,
      isPlayer: true,
      distance: playerDistance,
      finishTimeSec: playerFinishTime,
      color: playerColor,
    },
    ...rivals.map((r) => ({
      id: r.id,
      name: r.name,
      isPlayer: false,
      distance: r.distance,
      finishTimeSec: rivalFinishTimes[r.id] ?? null,
      color: r.primaryColor,
    })),
  ];

  entries.sort((a, b) => {
    if (a.finishTimeSec !== null && b.finishTimeSec !== null) {
      return a.finishTimeSec - b.finishTimeSec;
    }
    if (a.finishTimeSec !== null) return -1;
    if (b.finishTimeSec !== null) return 1;
    return b.distance - a.distance;
  });

  return entries.map((e, idx) => ({
    ...e,
    position: idx + 1,
    points: pointsTable[idx] ?? 0,
  }));
}

export function formatTimeClock(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped - Math.floor(clamped)) * 10);
  return `${mins}:${secs.toString().padStart(2, '0')}.${tenths}`;
}

export function formatDistanceKm(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`;
  }
  return `${Math.round(meters)} m`;
}
