import test from 'node:test';
import assert from 'node:assert/strict';
import { BIKES, CHAMPIONSHIP_POINTS, MAX_LATERAL_OFFSET, ROADS, WEATHERS } from './catalog';
import {
  computeStandings,
  createInitialPlayerState,
  formatDistanceKm,
  formatTimeClock,
  roadCenterX,
  roadElevationY,
  stepAiRacers,
  stepPlayerPhysics,
} from './physics';
import { addLeaderboardScore } from './storage';

const neutralInput = { left: false, right: false, nitro: false, brake: false };

test('steering left tilts bike left and steering right tilts bike right', () => {
  const stats = BIKES[0].maxStats;
  const road = ROADS[0];
  const weather = WEATHERS[0];

  const leftState = createInitialPlayerState(stats);
  for (let i = 0; i < 20; i++) {
    stepPlayerPhysics({
      state: leftState,
      input: { ...neutralInput, left: true },
      stats,
      road,
      weather,
      curveScale: 0,
      unlimitedNitro: false,
      dt: 0.03,
    });
  }
  assert.ok(leftState.leanAngle < -0.25, `expected left lean < -0.25, got ${leftState.leanAngle}`);
  assert.ok(leftState.laneOffset < -1.0);

  const rightState = createInitialPlayerState(stats);
  for (let i = 0; i < 20; i++) {
    stepPlayerPhysics({
      state: rightState,
      input: { ...neutralInput, right: true },
      stats,
      road,
      weather,
      curveScale: 0,
      unlimitedNitro: false,
      dt: 0.03,
    });
  }
  assert.ok(rightState.leanAngle > 0.25, `expected right lean > 0.25, got ${rightState.leanAngle}`);
  assert.ok(rightState.laneOffset > 1.0);
});

test('unlimited nitro keeps energy full and increases speed', () => {
  const stats = BIKES[0].maxStats;
  const state = createInitialPlayerState(stats);
  const startSpeed = state.speed;

  for (let i = 0; i < 60; i++) {
    stepPlayerPhysics({
      state,
      input: { ...neutralInput, nitro: true },
      stats,
      road: ROADS[0],
      weather: WEATHERS[0],
      curveScale: 0.2,
      unlimitedNitro: true,
      dt: 0.03,
    });
  }
  assert.equal(state.nitroEnergy, stats.nitroCapacity);
  assert.equal(state.nitroActive, true);
  assert.ok(state.speed > startSpeed * 2.5);
  assert.ok(state.distance > 10);
});

test('finite nitro drains when held and regenerates when released', () => {
  const stats = BIKES[0].baseStats;
  const state = createInitialPlayerState(stats);
  for (let i = 0; i < 30; i++) {
    stepPlayerPhysics({
      state,
      input: { ...neutralInput, nitro: true },
      stats,
      road: ROADS[0],
      weather: WEATHERS[0],
      curveScale: 0,
      unlimitedNitro: false,
      dt: 0.03,
    });
  }
  const drained = state.nitroEnergy;
  assert.ok(drained < stats.nitroCapacity - 0.5);

  for (let i = 0; i < 30; i++) {
    stepPlayerPhysics({
      state,
      input: neutralInput,
      stats,
      road: ROADS[0],
      weather: WEATHERS[0],
      curveScale: 0,
      unlimitedNitro: false,
      dt: 0.03,
    });
  }
  assert.ok(state.nitroEnergy > drained);
});

test('soft shoulder cushions lateral position inside bounds', () => {
  const stats = BIKES[0].maxStats;
  const state = createInitialPlayerState(stats);
  for (let i = 0; i < 120; i++) {
    stepPlayerPhysics({
      state,
      input: { ...neutralInput, right: true },
      stats,
      road: ROADS[0],
      weather: WEATHERS[0],
      curveScale: 0,
      unlimitedNitro: true,
      dt: 0.03,
    });
  }
  assert.ok(Math.abs(state.laneOffset) <= MAX_LATERAL_OFFSET + 0.001);
});

test('competitive lane guardrail clamps rider inside the playable road and reports impact', () => {
  const stats = BIKES[0].maxStats;
  const state = createInitialPlayerState(stats);
  let hitCount = 0;
  const strictLimit = 4.8;
  for (let i = 0; i < 80; i++) {
    const res = stepPlayerPhysics({
      state,
      input: { ...neutralInput, left: true },
      stats,
      road: ROADS[0],
      weather: WEATHERS[0],
      curveScale: 0,
      unlimitedNitro: true,
      dt: 0.03,
      maxLateralOffset: strictLimit,
    });
    if (res.hitBoundary) hitCount++;
  }
  assert.ok(Math.abs(state.laneOffset) <= strictLimit + 0.001);
  assert.ok(hitCount > 0, 'expected boundary impact when steering hard into guardrail');
});

test('road profile is continuous and finite', () => {
  const x1 = roadCenterX(100, 1);
  const x2 = roadCenterX(100.1, 1);
  const y1 = roadElevationY(100);
  const y2 = roadElevationY(100.1);
  assert.ok(Number.isFinite(x1) && Number.isFinite(y1));
  assert.ok(Math.abs(x2 - x1) < 1);
  assert.ok(Math.abs(y2 - y1) < 0.5);
});

test('AI racers advance and compute standings correctly', () => {
  const rivals = [
    {
      id: 'r1',
      name: 'Rival A',
      bikeId: 'horizon-650',
      primaryColor: '#fff',
      accentColor: '#000',
      helmetColor: '#111',
      scarfColor: '#f00',
      distance: 10,
      laneOffset: -2,
      targetLane: 2,
      speed: 20,
      leanAngle: 0,
      paceFactor: 0,
      laneTimer: 1,
    },
  ];
  stepAiRacers(rivals, 50, 0.9, 55, 0.04, () => 0.5);
  assert.ok(rivals[0].distance > 10);

  const standings = computeStandings('Player', '#d96b43', 120, 15.2, rivals, { r1: null }, CHAMPIONSHIP_POINTS);
  assert.equal(standings[0].isPlayer, true);
  assert.equal(standings[0].position, 1);
  assert.equal(standings[0].points, CHAMPIONSHIP_POINTS[0]);
});

test('leaderboard sorting and formatters behave predictably', () => {
  const { entries, isNewBest } = addLeaderboardScore(
    [
      {
        id: 'old',
        riderName: 'A',
        bikeId: 'horizon-650',
        bikeName: 'Horizon 650',
        distanceMeters: 5000,
        durationSec: 100,
        topSpeedKmh: 280,
        terrainsVisited: 3,
        date: '2026-12-01',
      },
    ],
    {
      riderName: 'B',
      bikeId: 'solstice-1000',
      bikeName: 'Solstice 1000',
      distanceMeters: 8500,
      durationSec: 120,
      topSpeedKmh: 360,
      terrainsVisited: 5,
    },
  );
  assert.equal(isNewBest, true);
  assert.equal(entries[0].riderName, 'B');
  assert.equal(formatTimeClock(65.4), '1:05.4');
  assert.equal(formatDistanceKm(2340), '2.34 km');
  assert.equal(formatDistanceKm(420), '420 m');
});
