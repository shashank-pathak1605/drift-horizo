import assert from 'node:assert/strict';
import test from 'node:test';
import { TERRAINS } from './catalog';
import {
  SCENIC_TOUR_STOPS,
  TERRAIN_LANDMARKS,
  decodeShareCode,
  encodeShareCode,
  evaluateNewRouteStamps,
  getLandmarkForTerrain,
  pickRandomRivalOffset,
} from './landmarks';

test('every terrain in catalog maps to a unique bespoke landmark', () => {
  const seenKinds = new Set<string>();
  for (const t of TERRAINS) {
    const meta = getLandmarkForTerrain(t.id);
    assert.equal(meta.terrainId, t.id);
    assert.ok(meta.name.length > 0);
    assert.ok(!seenKinds.has(meta.kind), `duplicate landmark kind ${meta.kind}`);
    seenKinds.add(meta.kind);
  }
  assert.equal(Object.keys(TERRAIN_LANDMARKS).length, 16);
});

test('scenic tour stops progress smoothly from dawn through night', () => {
  assert.ok(SCENIC_TOUR_STOPS.length >= 5);
  for (let i = 1; i < SCENIC_TOUR_STOPS.length; i++) {
    assert.ok(SCENIC_TOUR_STOPS[i].timePhase > SCENIC_TOUR_STOPS[i - 1].timePhase);
  }
});

test('evaluateNewRouteStamps awards weather, night, discovery, and clean stamps once', () => {
  const first = evaluateNewRouteStamps({
    existingStamps: [],
    weatherId: 'rain',
    nightFactor: 0.9,
    discoveredLandmarksCount: 6,
    discoveredTerrainsCount: 8,
    cleanRaceFinish: true,
  });
  assert.ok(first.includes('rain-rider'));
  assert.ok(first.includes('night-owl'));
  assert.ok(first.includes('landmark-hunter'));
  assert.ok(first.includes('world-explorer'));
  assert.ok(first.includes('clean-sweeper'));

  const second = evaluateNewRouteStamps({
    existingStamps: first,
    weatherId: 'rain',
    nightFactor: 0.9,
    discoveredLandmarksCount: 6,
    discoveredTerrainsCount: 8,
    cleanRaceFinish: true,
  });
  assert.equal(second.length, 0);
});

test('share code encodes and decodes record + ghost samples cleanly', () => {
  const code = encodeShareCode({
    v: 1,
    riderName: 'Elena',
    terrainId: 'red-canyon',
    timeSec: 39.42,
    bikeName: 'Solstice 1000',
    ghost: [
      { t: 0, d: 0, x: 0, l: 0 },
      { t: 1.5, d: 75, x: 1.2, l: -0.22 },
    ],
  });
  const decoded = decodeShareCode(code);
  assert.ok(decoded);
  assert.equal(decoded.riderName, 'Elena');
  assert.equal(decoded.terrainId, 'red-canyon');
  assert.equal(decoded.timeSec, 39.42);
  assert.equal(decoded.ghost?.length, 2);
  assert.equal(decodeShareCode('not-a-valid-code!!'), null);
});

test('rival personality steering shades lane appropriately and respects bounds', () => {
  const block = pickRandomRivalOffset(-2, 2.5, 'blocker', 20, 4);
  assert.ok(block > 0, 'blocker should shade toward player lane');
  const charge = pickRandomRivalOffset(0, 2.2, 'charger', 8, 4);
  assert.ok(charge < 0, 'charger should step to open opposite lane');
  assert.ok(Math.abs(pickRandomRivalOffset(10, 10, 'blocker', 15, 3.6)) <= 3.6);
});
