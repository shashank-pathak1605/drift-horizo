import assert from 'node:assert/strict';
import test from 'node:test';
import { getDifficulty } from './catalog';
import { checkHazardCollision, generateRaceHazards } from './hazards';

test('generateRaceHazards keeps launch and finish safe and scales reasonably with difficulty', () => {
  const easy = generateRaceHazards(1200, getDifficulty('easy'), 7);
  const unfair = generateRaceHazards(1200, getDifficulty('unfair'), 7);
  const fullUnfair = generateRaceHazards(2400, getDifficulty('unfair'), 7);

  assert.ok(easy.length > 0);
  assert.ok(unfair.length > easy.length, 'unfair should spawn more hazards than easy');
  assert.ok(fullUnfair.length <= 95, `unfair hazard count should be reduced and readable, got ${fullUnfair.length}`);
  for (const h of unfair) {
    assert.ok(h.distance >= 36 && h.distance <= 1155);
  }
});

test('checkHazardCollision triggers once per hazard and slashes speed sharply', () => {
  const diff = getDifficulty('normal');
  const hazards = [
    {
      id: 1,
      kind: 'pothole' as const,
      distance: 100,
      laneOffset: 0.5,
      radiusX: 1.05,
      radiusZ: 1.25,
      triggered: false,
    },
    {
      id: 2,
      kind: 'oil' as const,
      distance: 150,
      laneOffset: -1.0,
      radiusX: 1.35,
      radiusZ: 2.4,
      triggered: false,
    },
  ];

  // Misses when far off lane
  assert.equal(checkHazardCollision(hazards, 100, -3.5, diff, () => 0.5), null);

  // Direct hit on pothole reduces speed significantly
  const hit = checkHazardCollision(hazards, 100.2, 0.7, diff, () => 0.5);
  assert.ok(hit !== null);
  assert.equal(hit.kind, 'pothole');
  assert.ok(hit.speedMultiplier <= 0.65, `expected sharp slowdown, got ${hit.speedMultiplier}`);

  // Already triggered hazard does not double-trigger
  assert.equal(checkHazardCollision(hazards, 100.2, 0.7, diff, () => 0.5), null);

  // Direct hit on oil slick causes severe slowdown and strong lateral slide
  const oilHit = checkHazardCollision(hazards, 150, -0.8, diff, () => 0.5);
  assert.ok(oilHit !== null);
  assert.equal(oilHit.kind, 'oil');
  assert.ok(oilHit.speedMultiplier <= 0.55);
  assert.ok(Math.abs(oilHit.lateralImpulse) >= 4.0);
});
