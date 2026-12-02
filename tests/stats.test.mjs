// The home screen's play stats (public/console/stats.js): games per day, best lap, saved and reloaded. npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStats, formatLap, sparkPoints } from '../public/console/stats.js';

const memory = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); }, m }; };

test('stats: games played count per day and survive a reload', () => {
  const store = memory();
  let day = new Date(2026, 5, 10, 12);
  const s = createStats(store, () => new Date(day));
  assert.deepEqual(s.summary().week, [0, 0, 0, 0, 0, 0, 0]);
  s.recordPlay('bowling'); s.recordPlay('bowling'); s.recordPlay('turbo-karts');
  day = new Date(2026, 5, 11, 9);
  s.recordPlay('bowling');
  const sum = s.summary();
  assert.equal(sum.played, 4);
  assert.equal(sum.today, 1);
  assert.deepEqual(sum.week.slice(-2), [3, 1]);
  assert.equal(sum.favorite, 'bowling');
  const again = createStats(store, () => new Date(day)).summary();
  assert.equal(again.played, 4);
});

test('stats: best lap only ever improves, bad values are ignored, recent laps are capped', () => {
  const s = createStats(memory());
  assert.equal(s.summary().bestLap, null);
  assert.equal(s.recordLap(90000, 'Sunny Park'), true);
  assert.equal(s.recordLap(95000, 'Sunny Park'), false);
  assert.equal(s.recordLap(81234, 'Dune Canyon'), true);
  assert.equal(s.recordLap(-5), false);
  assert.equal(s.recordLap(NaN), false);
  assert.deepEqual(s.summary().bestLap, { ms: 81234, track: 'Dune Canyon' });
  for (let i = 0; i < 20; i++) s.recordLap(100000 + i);
  assert.equal(s.summary().laps.length, 12);
});

test('stats: broken saved data or blocked storage never throws', () => {
  const bad = { getItem: () => '{nope', setItem: () => { throw new Error('full'); } };
  const s = createStats(bad);
  s.recordPlay('draw');
  assert.equal(s.summary().played, 1);
});

test('stats: lap time and sparkline formatting', () => {
  assert.equal(formatLap(83450), '1:23.45');
  assert.equal(formatLap(9050), '0:09.05');
  assert.equal(sparkPoints([]), '');
  assert.equal(sparkPoints([3, 3, 3]).split(' ').length, 3);
  const pts = sparkPoints([0, 10]).split(' ').map((p) => p.split(',').map(Number));
  assert.ok(pts[1][1] < pts[0][1], 'a higher value is drawn higher (smaller y)');
});
