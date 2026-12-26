import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIKES,
  CHAMPIONSHIP_STAGES,
  MAX_UPGRADE_LEVEL,
  ROADS,
  SEASONS,
  TERRAINS,
  WEATHERS,
  computeEffectiveStats,
  getDefaultUpgrades,
  getTimeTrialMedal,
  getTimeTrialTargets,
  getUpgradeCost,
  pickRandomWorld,
} from './catalog';

test('catalog contains exact requested world variety counts', () => {
  assert.equal(TERRAINS.length, 16);
  assert.equal(ROADS.length, 8);
  assert.equal(SEASONS.length, 6);
  assert.equal(WEATHERS.length, 4);
  assert.equal(BIKES.length, 4);
  assert.equal(CHAMPIONSHIP_STAGES.length, 4);

  assert.equal(new Set(TERRAINS.map((t) => t.id)).size, 16);
  assert.equal(new Set(ROADS.map((r) => r.id)).size, 8);
  assert.equal(new Set(SEASONS.map((s) => s.id)).size, 6);
  assert.equal(new Set(WEATHERS.map((w) => w.id)).size, 4);
});

test('endless mode forces max stats regardless of upgrade level', () => {
  const bike = BIKES[0];
  const base = computeEffectiveStats(bike, getDefaultUpgrades(), false);
  const endlessMax = computeEffectiveStats(bike, getDefaultUpgrades(), true);

  assert.equal(endlessMax.topSpeed, bike.maxStats.topSpeed);
  assert.equal(endlessMax.nitroCapacity, bike.maxStats.nitroCapacity);
  assert.ok(endlessMax.topSpeed > base.topSpeed);
  assert.ok(endlessMax.handling > base.handling);
});

test('upgrade levels scale stats linearly and stop costing at max', () => {
  const bike = BIKES[1];
  const lv0 = computeEffectiveStats(bike, { engine: 0, tires: 0, nitro: 0, aero: 0 }, false);
  const lv2 = computeEffectiveStats(bike, { engine: 2, tires: 2, nitro: 2, aero: 2 }, false);
  const lv4 = computeEffectiveStats(bike, { engine: 4, tires: 4, nitro: 4, aero: 4 }, false);

  assert.ok(lv2.topSpeed > lv0.topSpeed && lv2.topSpeed < lv4.topSpeed);
  assert.equal(lv4.topSpeed, bike.maxStats.topSpeed);
  assert.ok(getUpgradeCost('engine', 0) > 0);
  assert.equal(getUpgradeCost('engine', MAX_UPGRADE_LEVEL), 0);
});

test('pickRandomWorld rotates all four world attributes', () => {
  const current = {
    terrainId: TERRAINS[0].id,
    roadId: ROADS[0].id,
    seasonId: SEASONS[0].id,
    weatherId: WEATHERS[0].id,
  };
  const next = pickRandomWorld(current, () => 0.3);
  assert.notEqual(next.terrainId, current.terrainId);
  assert.notEqual(next.roadId, current.roadId);
  assert.notEqual(next.seasonId, current.seasonId);
  assert.notEqual(next.weatherId, current.weatherId);
});

test('time trial medals classify accurately', () => {
  const targets = getTimeTrialTargets(2400, ROADS[0], WEATHERS[0]);
  assert.ok(targets.gold < targets.silver && targets.silver < targets.bronze);
  assert.equal(getTimeTrialMedal(targets.gold - 1, targets), 'gold');
  assert.equal(getTimeTrialMedal(targets.silver, targets), 'silver');
  assert.equal(getTimeTrialMedal(targets.bronze, targets), 'bronze');
  assert.equal(getTimeTrialMedal(targets.bronze + 5, targets), 'none');
});
