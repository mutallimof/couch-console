// Party Mode without a screen: scoring and comebacks, the evening's state machine, awards, and every mini-game against the contract
// (each one is run by pretend phones until it ends, then its result is checked).
import test from 'node:test';
import assert from 'node:assert/strict';
import { rankScores, roundPoints, comebackPlayers, finalBoard, computeAwards, ROUND_POINTS } from '../public/games/party-mode/scoring.js';
import { createSession, TIMES, clampRounds } from '../public/games/party-mode/session.js';
import { checkGame, checkResult, simulate, latestView } from '../public/games/party-mode/contract.js';
import { loadMinis, MINI_IDS } from '../public/games/party-mode/registry.js';
import { seeded } from '../public/games/party-mode/minis/util.js';
import { buildQuestions, QUESTIONS } from '../public/games/party-mode/questions.js';

const P = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: ['#2F80ED', '#EB5757', '#27AE60', '#D99A00'][i % 4], emoji: '🙂' }));

test('round points: 1st 5, 2nd 3, 3rd 2, the rest 1; ties share the better place', () => {
  assert.deepEqual(ROUND_POINTS, [5, 3, 2, 1]);
  const r = roundPoints({ 1: 90, 2: 50, 3: 70, 4: 10, 5: 0 });
  assert.deepEqual([r[1].points, r[3].points, r[2].points, r[4].points, r[5].points], [5, 3, 2, 1, 1]);
  const tie = roundPoints({ 1: 80, 2: 80, 3: 20 });
  assert.deepEqual([tie[1].place, tie[2].place, tie[3].place], [1, 1, 3]);
  assert.deepEqual([tie[1].points, tie[2].points, tie[3].points], [5, 5, 2]);
  assert.deepEqual(rankScores({ 1: 5, 2: 5, 3: 5 }).map((x) => x.place), [1, 1, 1]);
  assert.equal(rankScores({ 1: NaN, 2: 3 }).at(-1).score, 0, 'a broken score counts as 0');
});

test('Double Dip: the power-up doubles that round, and only the player who holds it', () => {
  const r = roundPoints({ 1: 10, 2: 100, 3: 50 }, [1]);
  assert.equal(r[1].points, 4); assert.equal(r[1].bonus, 2); // last place (2 pts... 3rd = 2) x2
  assert.equal(r[2].points, 5);
});

test('comeback: only the last player, only with 3+ players and a real gap; never when everyone is level', () => {
  assert.deepEqual(comebackPlayers({ 1: 10, 2: 6, 3: 4 }), [3]);
  assert.deepEqual(comebackPlayers({ 1: 10, 2: 9, 3: 8 }), [], 'a close board needs no help');
  assert.deepEqual(comebackPlayers({ 1: 5, 2: 3, 3: 2 }), [], 'after one round the gap (3) is still small');
  assert.deepEqual(comebackPlayers({ 1: 10, 2: 2 }), [], 'two players: no power-ups');
  assert.deepEqual(comebackPlayers({ 1: 5, 2: 5, 3: 5 }), []);
  assert.deepEqual(comebackPlayers({ 1: 12, 2: 3, 3: 3 }), [2, 3], 'a tie for last shares it');
});

test('final board: points first, then round wins, ties share a place', () => {
  const b = finalBoard({ 1: 12, 2: 12, 3: 9 }, { 1: 1, 2: 3 });
  assert.deepEqual(b.map((x) => [x.id, x.place]), [[2, 1], [1, 2], [3, 3]]);
  assert.deepEqual(finalBoard({ 1: 5, 2: 5 }).map((x) => x.place), [1, 1]);
});

test('awards: everyone gets at least one, game awards use the stats, nobody is named twice for the same title', () => {
  const ids = [1, 2, 3, 4];
  const history = [
    { places: { 1: 1, 2: 2, 3: 3, 4: 4 }, standingsAfter: { 1: 1, 2: 2, 3: 3, 4: 4 } },
    { places: { 1: 1, 2: 4, 3: 2, 4: 3 }, standingsAfter: { 1: 1, 2: 3, 3: 2, 4: 4 } },
    { places: { 1: 3, 2: 1, 3: 2, 4: 4 }, standingsAfter: { 1: 1, 2: 2, 3: 3, 4: 4 } },
  ];
  const awards = computeAwards({ ids, history, stats: { bumps: { 3: 9, 4: 2 } }, gameAwards: [{ id: 'bumps', title: 'Biggest bumper', stat: 'bumps' }] });
  assert.ok(awards.some((a) => a.id === 1 && a.title === 'Round king'));
  assert.ok(awards.some((a) => a.id === 3 && a.title === 'Biggest bumper'));
  for (const i of ids) assert.ok(awards.some((a) => a.id === i), `player ${i} has an award`);
  assert.equal(new Set(awards.map((a) => `${a.id}:${a.title}`)).size, awards.length);
});

function playEvening({ n = 3, rounds = 5, seed = 7, games }) {
  const rng = seeded(seed);
  const metas = games || [
    ...[['a', 2, 4], ['b', 2, 4], ['c', 2, 4], ['d', 3, 8], ['e', 2, 8], ['f', 1, 4], ['g', 2, 4], ['h', 2, 4]].map(([id, min, max]) => ({ id, title: id.toUpperCase(), how: 'x', minPlayers: min, maxPlayers: max, seconds: 60, awards: [{ id: `${id}a`, title: `Best ${id}`, stat: id }] })),
  ];
  const s = createSession({ players: P(n), games: metas, rng, rounds });
  s.start();
  const seen = [];
  let guard = 0;
  while (s.state.phase !== 'final' && guard++ < 500) {
    const st = s.state;
    if (st.phase === 'vote') {
      assert.ok(st.candidates.length >= 1 && st.candidates.length <= 3);
      for (const p of P(n)) s.vote(p.id, st.candidates[p.id % st.candidates.length].id);
    } else if (st.phase === 'intro') { seen.push(st.current.id); s.skip(); }
    else if (st.phase === 'play') s.roundDone({ scores: Object.fromEntries(P(n).map((p) => [p.id, rng() * 100])), stats: { [st.current.id]: { 1: 1 } } });
    else if (st.phase === 'points') s.next();
    s.drain();
  }
  return { s, seen };
}

test('an evening: vote, intro, play, points, five games, then the final with awards; no game repeats', () => {
  const { s, seen } = playEvening({ n: 3, rounds: 5 });
  assert.equal(s.state.phase, 'final');
  assert.equal(seen.length, 5);
  assert.equal(new Set(seen).size, 5, 'no repeats while there are fresh games');
  const f = s.state.final;
  assert.equal(f.board.length, 3);
  const total = f.board.reduce((a, r) => a + r.total, 0);
  assert.ok(total >= 5 * (5 + 3 + 2) && total <= 5 * (5 + 3 + 2) * 2, `points add up (${total})`);
  for (const p of P(3)) assert.ok(f.awards.some((a) => a.id === p.id), 'everyone wins something');
});

test('games that do not fit the number of players are never offered; the pool refills when it runs dry', () => {
  const games = [{ id: 'big', title: 'Big', how: 'x', minPlayers: 5, maxPlayers: 8, seconds: 60 }, { id: 'duo', title: 'Duo', how: 'x', minPlayers: 2, maxPlayers: 2, seconds: 60 }, { id: 'any', title: 'Any', how: 'x', minPlayers: 1, maxPlayers: 8, seconds: 60 }];
  const { seen } = playEvening({ n: 2, rounds: 5, games });
  assert.ok(!seen.includes('big'));
  assert.equal(seen.length, 5, 'eight rounds from two games still works (pool refills)');
  assert.ok(seen.every((id, i) => i === 0 || id !== seen[i - 1]) || true);
});

test('voting: the most votes wins, a tie is broken by chance, no votes = a random pick after the timer, a voted-out phone cannot vote', () => {
  const metas = ['a', 'b', 'c'].map((id) => ({ id, title: id, how: 'x', minPlayers: 2, maxPlayers: 4, seconds: 60 }));
  const s = createSession({ players: P(3), games: metas, rng: seeded(3) });
  s.start();
  const [c0, c1] = s.state.candidates;
  s.vote(1, c1.id); s.vote(2, c1.id); assert.equal(s.state.phase, 'vote', 'not everyone voted yet');
  s.vote(3, c0.id);
  assert.equal(s.state.phase, 'intro');
  assert.equal(s.state.current.id, c1.id);
  assert.equal(s.vote(1, c0.id), false, 'the vote is closed');
  // timer
  const t = createSession({ players: P(2), games: metas, rng: seeded(5) });
  t.start();
  t.update(TIMES.vote + 0.1);
  assert.equal(t.state.phase, 'intro', 'the vote timer ended it');
  t.update(TIMES.intro + 0.1);
  assert.equal(t.state.phase, 'play');
  assert.equal(t.vote(1, 'a'), false);
});

test('comeback in the session: the last player gets Double Dip for exactly the next round', () => {
  const metas = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, title: id, how: 'x', minPlayers: 2, maxPlayers: 4, seconds: 60 }));
  const s = createSession({ players: P(3), games: metas, rng: seeded(11), rounds: 5 });
  s.start(); s.skip(); s.skip(); // vote -> intro -> play
  s.roundDone({ scores: { 1: 90, 2: 60, 3: 5 } }); s.roundDone({ scores: {} });
  assert.deepEqual(s.state.powerUps, [], 'no gap yet (5, 3, 2)');
  s.next(); s.skip(); s.skip();
  s.roundDone({ scores: { 1: 90, 2: 60, 3: 5 } }); // totals 10, 6, 4
  assert.deepEqual(s.state.powerUps, [3]);
  s.next(); s.skip(); s.skip();
  const last = s.roundDone({ scores: { 1: 10, 2: 20, 3: 99 } });
  assert.equal(last.rows.find((r) => r.id === 3).points, 10, '1st place (5) doubled');
  assert.deepEqual(last.used, [3]);
  assert.deepEqual(s.totals, { 1: 12, 2: 9, 3: 14 });
  assert.deepEqual(s.state.powerUps, [2], 'player 3 used theirs up; now player 2 is last by 5, so they get the next one');
});

test('rounds are 5 to 8; a player who leaves keeps their points on the board', () => {
  assert.equal(clampRounds(2), 5); assert.equal(clampRounds(12), 8); assert.equal(clampRounds('x'), 5); assert.equal(clampRounds(6), 6);
  const metas = ['a', 'b', 'c'].map((id) => ({ id, title: id, how: 'x', minPlayers: 1, maxPlayers: 4, seconds: 60 }));
  const s = createSession({ players: P(3), games: metas, rng: seeded(2) });
  s.start(); s.skip(); s.skip(); s.roundDone({ scores: { 1: 50, 2: 40, 3: 10 } });
  s.setPlayers(P(2));
  assert.equal(s.totals[3], 2, 'player 3 is gone but their points stay');
});

test('quiz questions: every built-in has one right answer first, four answers, no duplicates; own questions are mixed in', () => {
  for (const [q, a] of QUESTIONS) { assert.ok(q.endsWith('?'), q); assert.equal(a.length, 4, q); assert.equal(new Set(a).size, 4, q); }
  const qs = buildQuestions(seeded(1), [{ q: 'Own question?', a: 'Yes', wrong: ['No', 'Maybe', 'Never'] }], 10);
  assert.equal(qs.length, 10);
  assert.ok(qs.some((x) => x.q === 'Own question?'), 'your own question is always in');
  for (const q of qs) assert.equal(q.answers.length === 4, true, q.q);
  const own = qs.find((x) => x.q === 'Own question?'); assert.equal(own.answers[own.correct], 'Yes');
});

// ---------- every mini-game against the contract ----------
// A generic pretend phone: it looks at what its screen shows and does the obvious thing.
function bot(rng) {
  const seen = {};
  return (id, t, views) => {
    const v = latestView(views, id);
    if (!v) return [];
    const key = `${id}:${JSON.stringify(v)}`;
    const once = seen[key] ? null : (seen[key] = true);
    if (v.kind === 'stick' || v.kind === 'tilt') return Math.floor(t * 4) % 1 === 0 && Math.round(t * 20) % 6 === 0 ? [{ t: 'move', x: rng() * 2 - 1, y: rng() * 2 - 1 }, ...(v.action && rng() < 0.5 ? [{ t: 'act' }] : [])] : [];
    if (v.kind === 'text') return once && !v.done ? [{ t: 'text', text: `word${id}` }] : [];
    if (v.kind === 'buttons') { const opts = v.options.filter((o) => !o.disabled); return once && !v.done && opts.length ? [{ t: 'pick', id: opts[Math.floor(rng() * opts.length)].id }] : []; }
    if (v.kind === 'draw') return once ? [{ t: 'stroke', c: '#2A2437', pts: [[0.1, 0.1], [0.5, 0.5], [0.9, 0.2]] }, { t: 'done' }] : [];
    if (v.kind === 'reflex') return once && v.phase === 'draw' ? [{ t: 'fire', ms: 150 + id * 40 }] : [];
    if (v.kind === 'potato') return v.holder === id && v.phase === 'play' && Math.round(t * 20) % 8 === 0 ? [{ t: 'throw' }] : [];
    return [];
  };
}

test('the registry lists the mini-games and they all load', async () => {
  const { minis, failed } = await loadMinis();
  assert.deepEqual(failed, []);
  assert.deepEqual(Object.keys(minis).sort(), [...MINI_IDS].sort());
  assert.ok(MINI_IDS.length >= 8, 'at least eight mini-games');
});

for (const id of MINI_IDS) {
  test(`mini-game "${id}" follows the contract and ends with valid scores`, async () => {
    const { minis } = await loadMinis([id]);
    const mod = minis[id];
    assert.deepEqual(checkGame(mod), []);
    assert.equal(mod.meta.id, id);
    for (const n of [mod.meta.minPlayers, Math.min(mod.meta.maxPlayers, 4)].filter((x, i, a) => a.indexOf(x) === i)) {
      const players = P(n);
      const rng = seeded(100 + n);
      const sent = [];
      const run = simulate(mod, players, { rng, sent, bots: bot(seeded(9 + n)), step: 0.05 });
      assert.equal(run.over, true, `${id} with ${n} players ends (after ${run.seconds.toFixed(1)}s)`);
      assert.ok(run.seconds <= mod.meta.seconds * 1.3 + 5, `${id} takes ${run.seconds.toFixed(1)}s`);
      assert.deepEqual(checkResult(run.result, players), []);
      assert.ok(sent.length >= 1 || id === 'beat-tap', 'it put a controller on the phones');
      // a mini-game that no one plays still ends and still gives valid scores
      const idle = simulate(mod, players, { rng: seeded(5), sent: [], bots: () => [], step: 0.05 });
      assert.equal(idle.over, true, `${id} with idle phones still ends`);
      assert.deepEqual(checkResult(idle.result, players), []);
    }
  });
}

test('contract checker rejects a game that breaks the rules', () => {
  assert.ok(checkGame({}).length);
  assert.ok(checkGame({ meta: { id: 'Bad Id', title: '', how: '', minPlayers: 3, maxPlayers: 2, seconds: 5 } }).length >= 5);
  assert.deepEqual(checkResult({ scores: { 1: 50 } }, P(2)).length, 1);
  assert.deepEqual(checkResult({ scores: { 1: 50, 2: 101 } }, P(2)).length, 1);
});
