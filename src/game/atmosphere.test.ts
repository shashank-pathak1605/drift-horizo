import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createIndependentWorldTimers,
  evaluateDayNightCycle,
  stepIndependentWorldTimers,
} from './atmosphere';
import { DEFAULT_WORLD } from './catalog';

test('independent timers only shift the attribute whose own duration expired', () => {
  const timers = { terrain: 10, road: 1.5, season: 25, weather: 18 };
  const result = stepIndependentWorldTimers(timers, DEFAULT_WORLD, 2.0, () => 0.4);

  assert.equal(result.changed.road, true);
  assert.notEqual(result.world.roadId, DEFAULT_WORLD.roadId);

  assert.equal(result.changed.terrain, false);
  assert.equal(result.changed.season, false);
  assert.equal(result.changed.weather, false);
  assert.equal(result.world.terrainId, DEFAULT_WORLD.terrainId);
  assert.equal(result.world.seasonId, DEFAULT_WORLD.seasonId);
  assert.equal(result.world.weatherId, DEFAULT_WORLD.weatherId);
  assert.ok(timers.road >= 14);
});

test('createIndependentWorldTimers yields staggered non-identical durations', () => {
  let i = 0;
  const seq = [0.1, 0.7, 0.4, 0.9];
  const timers = createIndependentWorldTimers(() => seq[i++ % seq.length]);
  assert.ok(timers.terrain > 0 && timers.road > 0 && timers.season > 0 && timers.weather > 0);
  const unique = new Set([timers.terrain, timers.road, timers.season, timers.weather]);
  assert.ok(unique.size >= 3);
});

test('day-night cycle transitions smoothly from bright day to dusk to starlit night', () => {
  const noon = evaluateDayNightCycle(0.5);
  const dusk = evaluateDayNightCycle(0.75);
  const midnight = evaluateDayNightCycle(0.0);

  assert.ok(noon.daylightFactor > 0.95);
  assert.equal(noon.starOpacity, 0);
  assert.ok(noon.headlightFactor < 0.05);

  assert.ok(dusk.twilightFactor > 0.5);
  assert.ok(dusk.headlightFactor > 0.3);

  assert.ok(midnight.daylightFactor < 0.05);
  assert.ok(midnight.starOpacity > 0.9);
  assert.ok(midnight.headlightFactor > 0.95);
});
