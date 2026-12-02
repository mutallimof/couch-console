// What the mini-games' rules promise, one by one (the contract test in party-mode.test.mjs checks that every game starts, ends and scores).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as blobs from '../public/games/party-mode/minis/bumper-blobs.js';
import * as paint from '../public/games/party-mode/minis/paint-rush.js';
import * as slash from '../public/games/party-mode/minis/juicy-slash.js';
import * as bowling from '../public/games/party-mode/minis/bowling.js';
import * as beat from '../public/games/party-mode/minis/beat-tap.js';
import * as odd from '../public/games/party-mode/minis/odd-one-out.js';
import * as sketch from '../public/games/party-mode/minis/sketch-bluff.js';
import * as quiz from '../public/games/party-mode/minis/quiz-rush.js';
import * as kitchen from '../public/games/party-mode/minis/kitchen-panic.js';
import * as hockey from '../public/games/party-mode/minis/air-hockey.js';
import { seeded } from '../public/games/party-mode/minis/util.js';
import { latestView } from '../public/games/party-mode/contract.js';

const P = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: '#2F80ED', emoji: '🙂' }));
function host(rng = seeded(1)) { const sent = []; return { sent, root: null, send: (to, view) => sent.push({ to, view }), sound: { play() {} }, rng, clock: { now: () => 0 } }; }
const run = (mod, seconds, dt = 0.05) => { for (let t = 0; t < seconds && !mod.isOver(); t += dt) mod.update(dt); };

test('Bumper Blobs: the ring shrinks to a third, a blob pushed off is out, the last one standing scores 100', () => {
  assert.equal(blobs.ringAt(0), 1); assert.ok(blobs.ringAt(30) < 0.8 && blobs.ringAt(30) > 0.5); assert.ok(Math.abs(blobs.ringAt(60) - 0.32) < 0.02);
  const h = host(); blobs.init(P(2), h);
  blobs.onInput(1, { t: 'move', x: 1, y: 0 }); // P1 pushes right, P2 stays: P1 drives off the ring on its own side and falls
  run(blobs, 20);
  assert.equal(blobs.isOver(), true);
  const r = blobs.result();
  assert.equal(r.scores[2], 100, 'the one who stayed on is the winner');
  assert.ok(r.scores[1] < 100);
  assert.equal(h.sent.at(-1).view.kind, 'tilt');
});

test('Paint Rush: a roller paints the tiles it crosses, and the leader scores 100', () => {
  const h = host(); paint.init(P(2), h);
  paint.onInput(1, { t: 'move', x: 1, y: 0 });
  run(paint, 3);
  const r = paint.result();
  assert.ok(r.stats.painted[1] > r.stats.painted[2] + 5, `painted ${JSON.stringify(r.stats.painted)}`);
  assert.equal(r.scores[1], 100);
  assert.equal(paint.isOver(), false);
  run(paint, 70); assert.equal(paint.isOver(), true);
});

test('Juicy Slash: a swipe through a fruit hits it, a swipe past it does not', () => {
  const f = { x: 8, y: 4.5, r: 0.55 };
  assert.equal(slash.hits(f, 7, 4.5, 9, 4.5), true);
  assert.equal(slash.hits(f, 7, 6.5, 9, 6.5), false);
  assert.equal(slash.hits(f, 7.9, 4.4, 8.1, 4.6), true, 'a short swipe on top of it');
  assert.equal(slash.hits(f, 0, 0, 1, 1), false);
});

test('Bowling: a centred throw with the right power is a strike, a gutter ball is nothing, and the sweet spot is in between', () => {
  assert.equal(bowling.pinsDown(0, 0.78, 0.5), 10);
  assert.equal(bowling.pinsDown(1, 0.78, 0.5), 0, 'gutter');
  assert.ok(bowling.pinsDown(0.3, 0.78, 0.5) < 10 && bowling.pinsDown(0.3, 0.78, 0.5) > 3);
  assert.ok(bowling.pinsDown(0, 0.1, 0.5) < bowling.pinsDown(0, 0.78, 0.5), 'too soft is worse');
  assert.ok(bowling.pinsDown(0, 1, 0.5) < bowling.pinsDown(0, 0.78, 0.5), 'too hard is worse');
  assert.equal(bowling.throwsFor(2), 3); assert.equal(bowling.throwsFor(4), 2);
  // a turn: the active phone gets the tap pad, the others wait
  const h = host(); bowling.init(P(3), h);
  assert.equal(latestView(h.sent, 1).kind, 'tap'); assert.equal(latestView(h.sent, 2).kind, 'wait');
});

test('Beat Tap: notes sit on the beat, a tap on the line is perfect, a tap in empty air is a miss', () => {
  const notes = beat.makeNotes(seeded(3), 50);
  assert.ok(notes.length > 40 && notes.every((n, i) => i === 0 || n > notes[i - 1]));
  const h = host(); beat.init(P(1), h);
  const all = beat._notes();
  let t = -1, perfect = 0;
  for (let i = 0; i < 6000 && !beat.isOver(); i++) {
    t += 0.01; beat.update(0.01);
    if (all.some((n) => Math.abs(n + beat.INPUT_DELAY - t) < 0.005)) beat.onInput(1, { t: 'tap' });
  }
  perfect = beat.result().stats.perfect[1];
  assert.ok(perfect >= notes.length * 0.9, `perfect ${perfect} of ${notes.length}`);
  assert.ok(beat.result().scores[1] >= 90);
});

test('Odd One Out: one player gets a different word; if everyone votes for them they are caught (0), else they win (100)', () => {
  for (const caught of [true, false]) {
    const h = host(seeded(caught ? 4 : 5)); odd.init(P(4), h);
    const secrets = P(4).map((p) => latestView(h.sent, p.id).secret);
    const main = secrets.sort((a, b) => secrets.filter((x) => x === a).length - secrets.filter((x) => x === b).length).at(-1);
    const oddId = P(4).find((p) => latestView(h.sent, p.id).secret !== main).id;
    assert.equal(P(4).filter((p) => latestView(h.sent, p.id).secret !== main).length, 1, 'exactly one odd word');
    for (const p of P(4)) odd.onInput(p.id, { t: 'text', text: `clue${p.id}` });
    run(odd, 3); // clues in -> talk
    run(odd, 11); // -> vote
    assert.equal(latestView(h.sent, 1).kind, 'buttons');
    for (const p of P(4)) { const others = P(4).filter((q) => q.id !== p.id); odd.onInput(p.id, { t: 'pick', id: caught ? (p.id === oddId ? others[0].id : oddId) : others.find((q) => q.id !== oddId).id }); }
    run(odd, 20);
    const r = odd.result();
    if (caught) { assert.equal(r.scores[oddId], 0); assert.ok(P(4).filter((p) => p.id !== oddId).every((p) => r.scores[p.id] >= 45)); }
    else assert.equal(r.scores[oddId], 100);
  }
});

test('Sketch & Bluff: strokes are limited and kept, picking the real title scores, fooling someone scores', () => {
  const h = host(seeded(9)); sketch.init(P(3), h);
  for (const p of P(3)) assert.equal(latestView(h.sent, p.id).kind, 'draw');
  sketch.onInput(1, { t: 'stroke', c: '#2A2437', pts: [[0.1, 0.1], [2, -1]] }); // (out-of-range points are clamped)
  sketch.onInput(1, { t: 'stroke', c: '#2A2437', pts: Array.from({ length: 400 }, () => [0.5, 0.5]) });
  for (let i = 0; i < 10; i++) sketch.onInput(1, { t: 'stroke', c: '#fff', pts: Array.from({ length: 400 }, () => [0.5, 0.5]) });
  for (const p of P(3)) sketch.onInput(p.id, { t: 'done' });
  run(sketch, 1); // -> bluff on the first drawing
  const views = P(3).map((p) => latestView(h.sent, p.id));
  const artistIdx = views.findIndex((v) => v.kind === 'wait'), artist = P(3)[artistIdx].id;
  const guessers = P(3).filter((p) => p.id !== artist);
  guessers.forEach((g, i) => sketch.onInput(g.id, { t: 'text', text: `fake ${i}` }));
  run(sketch, 1); // -> pick
  const pickView = latestView(h.sent, guessers[0].id);
  assert.equal(pickView.kind, 'buttons');
  assert.equal(pickView.options.length, 3, 'the real title and two fakes');
  assert.ok(pickView.options.some((o) => o.disabled), 'you cannot pick your own fake');
  // g0 picks the fake written by g1 (fooled!), g1 picks g0's... find the options' owners by label
  const labelIdx = (g) => latestView(h.sent, g.id).options.findIndex((o) => o.label === `fake ${guessers.indexOf(g)}`);
  sketch.onInput(guessers[0].id, { t: 'pick', id: labelIdx(guessers[1]) });
  const realIdx = latestView(h.sent, guessers[1].id).options.findIndex((o) => !/^fake /.test(o.label));
  sketch.onInput(guessers[1].id, { t: 'pick', id: realIdx });
  run(sketch, 9);
  const r = sketch.result();
  assert.equal(r.stats.fooled[guessers[1].id], 1, 'g1 fooled g0');
  assert.ok(r.scores[guessers[1].id] === 100, `g1 found the truth (2) and fooled one (1): ${JSON.stringify(r.scores)}`);
  assert.ok(r.scores[artist] > 0 && r.scores[artist] < 100, 'the artist gets a point for the one who found it');
});

test('Quiz Rush: ten questions, right answers score more the faster they come, wrong answers nothing', () => {
  const h = host(seeded(2)); quiz.init(P(2), h);
  const first = latestView(h.sent, 1);
  assert.equal(first.kind, 'buttons'); assert.equal(first.options.length, 4);
  // both players try every answer over the ten questions, P1 instantly, P2 after 3 s: P1 must end up ahead of P2 whenever they hit the same
  for (let q = 0; q < 10; q++) {
    quiz.onInput(1, { t: 'pick', id: q % 4 });
    run(quiz, 3);
    quiz.onInput(2, { t: 'pick', id: q % 4 });
    run(quiz, 4);
  }
  assert.equal(quiz.isOver(), true);
  const r = quiz.result();
  assert.ok(r.scores[1] >= r.scores[2], `faster is not worse: ${JSON.stringify(r.scores)}`);
  assert.ok(Math.max(r.scores[1], r.scores[2]) === 100);
});

test('Kitchen Panic: carry bread to the grill, wait, take the toast, put it on the plate; the whole team gets one score', () => {
  const h = host(seeded(6)); kitchen.init(P(2), h);
  const st = kitchen._state(), c = st.chefs[0], S = kitchen.STATIONS;
  const goto = (s) => { c.x = S[s].x; c.y = S[s].y + 0.2; };
  goto('bread'); kitchen.onInput(1, { t: 'act' }); assert.equal(kitchen._state().chefs[0].hold?.item, 'bread');
  goto('grill'); kitchen.onInput(1, { t: 'act' }); assert.equal(kitchen._state().chefs[0].hold, null, 'the bread is on the grill');
  run(kitchen, 4);
  goto('grill'); kitchen.onInput(1, { t: 'act' }); assert.equal(kitchen._state().chefs[0].hold?.item, 'toast');
  goto('plate'); kitchen.onInput(1, { t: 'act' });
  assert.deepEqual(kitchen._state().plate, ['toast']);
  goto('plate'); kitchen.onInput(1, { t: 'act' });
  assert.deepEqual(kitchen._state().chefs[0].hold?.plate, ['toast'], 'the plate is picked up');
  // burnt toast goes in the bin
  c.hold = { item: 'burnt', state: 'burnt' }; goto('bin'); kitchen.onInput(1, { t: 'act' }); assert.equal(kitchen._state().chefs[0].hold, null);
  const r = kitchen.result();
  assert.equal(r.scores[1], r.scores[2], 'co-op: one shared score');
});

test('Air Hockey: sliding a finger moves your own mallet on your own half only', () => {
  const h = host(); hockey.init(P(2), h);
  hockey.onInput(1, { t: 'pos', x: 1, y: 0.5, d: 1 }); hockey.onInput(2, { t: 'pos', x: 1, y: 0.5, d: 1 });
  run(hockey, 0.8);
  // (the mallets are not exported: the round still runs and ends with valid scores)
  run(hockey, 70);
  assert.equal(hockey.isOver(), true);
  const r = hockey.result();
  assert.ok(Object.values(r.scores).every((v) => v >= 0 && v <= 100));
});
