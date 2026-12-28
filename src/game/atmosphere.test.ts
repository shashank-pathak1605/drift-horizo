import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAY_CYCLE_SECONDS,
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

test('day-night cycle lasts 180s (60s day, 60s night, 30s dawn, 30s dusk) with continuous smooth transitions', () => {
  assert.equal(DAY_CYCLE_SECONDS, 180);

  const counts = { dawn: 0, day: 0, dusk: 0, night: 0 };
  const samples = 1800;
  let prev = evaluateDayNightCycle(0);
  const hexDist = (a: string, b: string) => {
    const pa = parseInt(a.slice(1), 16);
    const pb = parseInt(b.slice(1), 16);
    return (
      Math.abs(((pa >> 16) & 255) - ((pb >> 16) & 255)) +
      Math.abs(((pa >> 8) & 255) - ((pb >> 8) & 255)) +
      Math.abs((pa & 255) - (pb & 255))
    );
  };

  for (let i = 0; i < samples; i++) {
    const cur = evaluateDayNightCycle((i + 0.5) / samples);
    counts[cur.phaseLabel]++;
    assert.ok(Math.abs(cur.sunElevation - prev.sunElevation) < 0.02, 'elevation must vary smoothly');
    assert.ok(hexDist(cur.skyTopTint, prev.skyTopTint) < 12, `abrupt skyTop jump from ${prev.skyTopTint} to ${cur.skyTopTint}`);
    assert.ok(hexDist(cur.skyBottomTint, prev.skyBottomTint) < 18, `abrupt skyBottom jump from ${prev.skyBottomTint} to ${cur.skyBottomTint}`);
    prev = cur;
  }

  // Exact durations: 30s dawn (1/6), 60s day (2/6), 30s dusk (1/6), 60s night (2/6)
  assert.equal(counts.dawn, 300);
  assert.equal(counts.day, 600);
  assert.equal(counts.dusk, 300);
  assert.equal(counts.night, 600);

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
