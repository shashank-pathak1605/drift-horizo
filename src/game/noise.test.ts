import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computePuddleBasin,
  heightFieldToAoBytes,
  heightFieldToNormalBytes,
  tileableFbm2D,
  tileableRidged2D,
  valueNoise2D,
} from './noise';

test('valueNoise2D and tileableFbm2D stay deterministic and bounded in [0, 1]', () => {
  for (let i = 0; i < 40; i++) {
    const x = i * 0.37;
    const y = i * 0.53;
    const v = valueNoise2D(x, y, 11);
    assert.ok(v >= 0 && v <= 1, `valueNoise2D out of range: ${v}`);
    assert.equal(v, valueNoise2D(x, y, 11));

    const u = (i * 0.19) % 1;
    const w = (i * 0.29) % 1;
    const f = tileableFbm2D(u, w, 4, 4, 23);
    assert.ok(f >= 0 && f <= 1, `tileableFbm2D out of range: ${f}`);

    const r = tileableRidged2D(u, w, 4, 3, 41);
    assert.ok(r >= 0 && r <= 1, `tileableRidged2D out of range: ${r}`);
  }
});

test('tileableFbm2D wraps seamlessly across tile boundaries', () => {
  for (let i = 0; i < 16; i++) {
    const t = i / 16;
    assert.ok(Math.abs(tileableFbm2D(0, t, 4, 4, 17) - tileableFbm2D(1, t, 4, 4, 17)) < 1e-6);
    assert.ok(Math.abs(tileableFbm2D(t, 0, 4, 4, 17) - tileableFbm2D(t, 1, 4, 4, 17)) < 1e-6);
  }
});

test('heightFieldToNormalBytes outputs flat upward normal for constant plane', () => {
  const size = 8;
  const flat = new Float32Array(size * size).fill(0.5);
  const bytes = heightFieldToNormalBytes(flat, size, 2.5);
  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    assert.ok(Math.abs(bytes[idx] - 128) <= 1);
    assert.ok(Math.abs(bytes[idx + 1] - 128) <= 1);
    assert.equal(bytes[idx + 2], 255);
    assert.equal(bytes[idx + 3], 255);
  }
});

test('heightFieldToAoBytes darkens recessed pit relative to flat surround', () => {
  const size = 16;
  const heights = new Float32Array(size * size).fill(0.9);
  heights[8 * size + 8] = 0.0;
  const ao = heightFieldToAoBytes(heights, size, 2.2, 0.25);
  const pitAo = ao[(8 * size + 8) * 4];
  const flatAo = ao[(2 * size + 2) * 4];
  assert.ok(pitAo < flatAo, `expected pitAo (${pitAo}) < flatAo (${flatAo})`);
  assert.ok(flatAo >= 250);
});

test('computePuddleBasin is smooth, bounded, and lower along extreme road edges', () => {
  let centerSum = 0;
  let edgeSum = 0;
  for (let i = 0; i < 20; i++) {
    const v = i / 20;
    const c = computePuddleBasin(0.5, v, 91);
    const e = computePuddleBasin(0.0, v, 91);
    assert.ok(c >= 0 && c <= 1);
    assert.ok(e >= 0 && e <= 1);
    centerSum += c;
    edgeSum += e;
  }
  assert.ok(centerSum > edgeSum);
});
