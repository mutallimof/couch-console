// Quiz Rush (2 to 8 players): ten quick questions, four answers on your phone. The faster you answer correctly, the more you score.
// Phone: 'buttons' (A to D). Questions: the built-in list in ../questions.js plus your own from my-questions.json (host.extra.questions).
import { esc, clamp } from './util.js';
import { buildQuestions } from '../questions.js';

export const meta = {
  id: 'quiz-rush', title: 'Quiz Rush', how: 'Answer fast! Right answers score more the quicker you tap.',
  minPlayers: 2, maxPlayers: 8, seconds: 65, awards: [{ id: 'speed', title: 'Quickest brain', stat: 'fastest' }, { id: 'smart', title: 'Know-it-all', stat: 'correct' }],
};

export const QUESTIONS_PER_ROUND = 10, ANSWER_TIME = 5, REVEAL_TIME = 1.2;
const LETTERS = ['A', 'B', 'C', 'D'];
let host, players, qs, qi, phaseT, phase, answers, pts, correct, fastest, over, totalT;

export function init(list, h) {
  host = h; players = list; over = false; totalT = 0;
  qs = buildQuestions(h.rng || Math.random, h.extra?.questions || [], QUESTIONS_PER_ROUND);
  pts = Object.fromEntries(list.map((p) => [p.id, 0])); correct = { ...pts }; fastest = { ...pts };
  qi = -1; next();
}

function next() {
  qi += 1;
  if (qi >= qs.length) { over = true; for (const p of players) host.send(p.id, { kind: 'wait', text: 'Quiz over. Look at the TV!' }); return; }
  phase = 'ask'; phaseT = ANSWER_TIME; answers = {};
  for (const p of players) host.send(p.id, phoneView(p.id));
}

export function phoneView(id) {
  if (phase === 'ask') return { kind: 'buttons', prompt: `Question ${qi + 1}`, layout: 'grid', options: qs[qi].answers.map((a, i) => ({ id: i, label: `${LETTERS[i]}  ${a}` })), done: answers[id] != null, round: qi };
  return { kind: 'wait', text: qs[qi] ? (answers[id]?.i === qs[qi].correct ? 'Correct!' : 'Not this time') : 'Look at the TV!' };
}

export function onInput(id, msg) {
  if (over || phase !== 'ask' || msg.t !== 'pick' || answers[id] != null) return;
  const i = Number(msg.id);
  if (!(i >= 0 && i < 4)) return;
  answers[id] = { i, at: ANSWER_TIME - phaseT };
  host.send(id, { kind: 'wait', text: 'Locked in…' });
  if (players.every((p) => answers[p.id])) phaseT = Math.min(phaseT, 0.05);
}

function reveal() {
  const q = qs[qi];
  const rightOnes = players.filter((p) => answers[p.id]?.i === q.correct).sort((a, b) => answers[a.id].at - answers[b.id].at);
  for (const p of rightOnes) {
    pts[p.id] += Math.round(100 - 60 * clamp(answers[p.id].at / ANSWER_TIME, 0, 1)); // 100 for instant, 40 for the last second
    correct[p.id] += 1;
  }
  if (rightOnes[0]) fastest[rightOnes[0].id] += 1;
  phase = 'reveal'; phaseT = REVEAL_TIME;
  for (const p of players) host.send(p.id, phoneView(p.id));
}

export function update(dt) {
  if (over) return;
  totalT += dt; phaseT -= dt;
  if (phaseT > 0) return;
  if (phase === 'ask') reveal(); else next();
}

export function isOver() { return over; }
export function result() {
  const max = Math.max(1, ...Object.values(pts)); // (nobody scored: everyone has 0)
  return { scores: Object.fromEntries(players.map((p) => [p.id, Math.round((pts[p.id] / max) * 100)])), stats: { fastest: { ...fastest }, correct: { ...correct } } };
}

export function render() {
  const root = host?.root;
  if (!root) return;
  const q = qs[Math.min(qi, qs.length - 1)];
  const reveal = phase === 'reveal';
  const html = `<div class="pm-social pm-quiz"><p class="pm-kicker">Question ${Math.min(qi + 1, qs.length)} of ${qs.length} · ${Math.max(0, Math.ceil(phaseT))}s</p><h1>${esc(q.q)}</h1>
    <ol class="pm-answers">${q.answers.map((a, i) => `<li class="${reveal ? (i === q.correct ? 'right' : 'dim') : ''}"><kbd>${LETTERS[i]}</kbd><b>${esc(a)}</b></li>`).join('')}</ol>
    <ul class="pm-dots">${players.map((p) => `<li style="--player:${p.color}" class="${answers[p.id] ? 'in' : ''} ${reveal && answers[p.id]?.i === q.correct ? 'ok' : ''}"><i></i>${esc(p.name)}<em>${pts[p.id]}</em></li>`).join('')}</ul></div>`;
  if (root._html !== html) { root._html = html; root.innerHTML = html; }
}
