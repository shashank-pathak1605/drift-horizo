import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeGhostDeltaSec,
  computeSlipstreamFactor,
  computeTunnelFactor,
  computeWheeliePitch,
  detectHazardNearMisses,
  getCheckpointSectorReached,
  getTunnelRangeForIndex,
  sampleGhostAtTime,
} from './gameplay.ts';

test('computeTunnelFactor returns 1 inside tunnel and 0 far outside', () => {
  const r0 = getTunnelRangeForIndex(0);
  assert.equal(computeTunnelFactor(50), 0);
  assert.equal(computeTunnelFactor((r0.start + r0.end) * 0.5), 1);
  assert.equal(computeTunnelFactor(r0.start - 5), 0.5);
  assert.equal(computeTunnelFactor(r0.end + 30), 0);
});

test('computeWheeliePitch lifts nose on nitro/crest and dives on brake', () => {
  const nitroPitch = computeWheeliePitch({ accelRate: 6, nitroActive: true, braking: false, speed: 35, crestCurvature: 0 });
  const crestPitch = computeWheeliePitch({ accelRate: 1, nitroActive: false, braking: false, speed: 30, crestCurvature: 0.008 });
  const brakePitch = computeWheeliePitch({ accelRate: -10, nitroActive: false, braking: true, speed: 30, crestCurvature: 0 });
  assert.ok(nitroPitch > 0.1, `expected positive nitro pitch, got ${nitroPitch}`);
  assert.ok(crestPitch > 0.04, `expected positive crest pitch, got ${crestPitch}`);
  assert.ok(brakePitch < -0.1, `expected negative brake pitch, got ${brakePitch}`);
});

test('computeSlipstreamFactor activates behind rival in lane', () => {
  const rivals = [{ distance: 112, laneOffset: 0.4 }];
  const inDraft = computeSlipstreamFactor(100, 0.2, rivals);
  const offLane = computeSlipstreamFactor(100, 3.0, rivals);
  const tooFar = computeSlipstreamFactor(50, 0.4, rivals);
  assert.ok(inDraft > 0.65);
  assert.equal(offLane, 0);
  assert.equal(tooFar, 0);
});

test('detectHazardNearMisses registers close untriggered passes once', () => {
  const passed = new Set<number>();
  const hazards = [
    { id: 1, kind: 'pothole' as const, distance: 100, laneOffset: 0, radiusX: 0.85, radiusZ: 1.0, triggered: false },
    { id: 2, kind: 'oil' as const, distance: 100, laneOffset: 4.0, radiusX: 0.9, radiusZ: 1.4, triggered: false },
  ];
  const hits = detectHazardNearMisses(95, 105, 1.5, hazards, passed);
  assert.deepEqual(hits, [1]);
  assert.deepEqual(detectHazardNearMisses(104, 110, 1.5, hazards, passed), []);
});

test('sampleGhostAtTime interpolates smoothly and computes delta', () => {
  const samples = [
    { t: 0, d: 0, x: 0, l: 0 },
    { t: 2, d: 100, x: 1, l: 0.2 },
    { t: 4, d: 220, x: -1, l: -0.2 },
  ];
  const mid = sampleGhostAtTime(samples, 1);
  assert.ok(mid);
  assert.equal(mid.d, 50);
  assert.equal(mid.x, 0.5);
  assert.ok(computeGhostDeltaSec(120, 100, 40) < 0); // player ahead
  assert.ok(computeGhostDeltaSec(80, 100, 40) > 0); // player behind
});

test('getCheckpointSectorReached fires sequentially at 25/50/75%', () => {
  assert.equal(getCheckpointSectorReached(400, 2000, 0), null);
  assert.equal(getCheckpointSectorReached(520, 2000, 0), 1);
  assert.equal(getCheckpointSectorReached(1010, 2000, 1), 2);
  assert.equal(getCheckpointSectorReached(1550, 2000, 2), 3);
  assert.equal(getCheckpointSectorReached(1990, 2000, 3), null);
});
