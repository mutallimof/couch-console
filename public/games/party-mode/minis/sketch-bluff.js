// Sketch & Bluff (3 to 8 players): everyone secretly draws a prompt on their phone. Then two drawings are shown on the TV:
// the others invent a fake title, then everybody picks which title is the real one. Fool your friends, spot the truth.
// Phone: 'draw' (strokes), 'text' (fake title), 'buttons' (pick). Score: truth-finding and fooling points, best player = 100.
import { esc, shuffle, toScores } from './util.js';

export const meta = {
  id: 'sketch-bluff', title: 'Sketch & Bluff', how: 'Draw your secret prompt. Then invent fake titles and spot the real one!',
  minPlayers: 3, maxPlayers: 8, seconds: 70, awards: [{ id: 'fooled', title: 'Best bluffer', stat: 'fooled' }, { id: 'artist', title: 'Crowd-pleasing artist', stat: 'artistPts' }],
};

export const PROMPTS = [
  'A cat riding a bicycle', 'A giant snail on a skateboard', 'A pirate eating spaghetti', 'A robot taking a bath', 'A dragon at a birthday party', 'A penguin on the beach',
  'A sleepy volcano', 'A ghost doing the dishes', 'A cow in a spaceship', 'A shark with a tiny hat', 'A wizard stuck in traffic', 'A dinosaur at the dentist',
  'A snowman on holiday', 'A frog playing the drums', 'A pizza with legs', 'A tree house in a storm', 'A monster hiding under the sofa', 'A giraffe in a lift',
  'A knight afraid of a mouse', 'A tiny elephant in a teacup', 'A fish riding a bus', 'A bear baking a cake', 'The moon eating cheese', 'A turtle in a race car',
];

const T = { draw: 24, bluff: 9, pick: 8, reveal: 4 };
export const MAX_POINTS = 2400;
let host, players, rng, phase, timer, over, drawings, prompts, shown, idx, fakes, picks, options, raw, stats;

export function init(list, h) {
  host = h; players = list; rng = h.rng || Math.random; over = false;
  const bag = shuffle(rng, PROMPTS);
  prompts = Object.fromEntries(list.map((p, i) => [p.id, bag[i % bag.length]]));
  drawings = Object.fromEntries(list.map((p) => [p.id, { strokes: [], n: 0, done: false }]));
  shown = shuffle(rng, list.map((p) => p.id)).slice(0, 2); idx = 0;
  fakes = {}; picks = {}; options = []; raw = Object.fromEntries(list.map((p) => [p.id, 0]));
  stats = { fooled: {}, artistPts: {} };
  setPhase('draw');
}

const artist = () => shown[idx];
const guessers = () => players.filter((p) => p.id !== artist());

function setPhase(p) {
  phase = p; timer = T[p];
  if (p === 'pick') {
    const real = prompts[artist()];
    const seen = new Set([real.toLowerCase()]);
    options = [{ text: real, real: true, by: null }];
    for (const g of guessers()) {
      const t = fakes[g.id];
      if (t && !seen.has(t.toLowerCase())) { seen.add(t.toLowerCase()); options.push({ text: t, real: false, by: g.id }); }
    }
    options = shuffle(rng, options);
    picks = {};
  }
  if (p === 'bluff') { fakes = {}; picks = {}; }
  if (p === 'reveal') score();
  for (const pl of players) host.send(pl.id, phoneView(pl.id));
}

export function phoneView(id) {
  if (phase === 'draw') return { kind: 'draw', prompt: prompts[id], done: drawings[id].done };
  if (phase === 'bluff') return id === artist() ? { kind: 'wait', text: 'Your drawing is on the TV. Keep a straight face!' } : { kind: 'text', title: 'Fake title', prompt: 'What could this drawing be called? Make it believable.', max: 40, done: !!fakes[id] };
  if (phase === 'pick') {
    if (id === artist()) return { kind: 'wait', text: 'Everyone is guessing your title…' };
    return { kind: 'buttons', prompt: 'Which title is the real one?', options: options.map((o, i) => ({ id: i, label: o.text, disabled: o.by === id })), done: picks[id] != null };
  }
  if (phase === 'reveal') return { kind: 'wait', text: 'Look at the TV!' };
  return { kind: 'wait', text: 'Look at the TV!' };
}

export function onInput(id, msg) {
  if (over) return;
  if (phase === 'draw') {
    const d = drawings[id];
    if (!d || d.done) return;
    if (msg.t === 'stroke' && Array.isArray(msg.pts)) {
      const pts = msg.pts.slice(0, 400).map((q) => [Math.max(0, Math.min(1, +q[0] || 0)), Math.max(0, Math.min(1, +q[1] || 0))]);
      if (pts.length && d.n + pts.length <= MAX_POINTS) { d.strokes.push({ c: String(msg.c || '#2A2437').slice(0, 9), pts }); d.n += pts.length; }
    } else if (msg.t === 'done') { d.done = true; host.send(id, phoneView(id)); if (players.every((p) => drawings[p.id].done)) timer = Math.min(timer, 0.3); }
  } else if (phase === 'bluff' && msg.t === 'text' && id !== artist() && !fakes[id]) {
    const t = String(msg.text || '').trim().slice(0, 40);
    if (t) { fakes[id] = t; host.send(id, phoneView(id)); if (guessers().every((g) => fakes[g.id])) timer = Math.min(timer, 0.3); }
  } else if (phase === 'pick' && msg.t === 'pick' && id !== artist() && picks[id] == null) {
    const o = options[msg.id];
    if (!o || o.by === id) return;
    picks[id] = msg.id; host.send(id, phoneView(id));
    if (guessers().every((g) => picks[g.id] != null)) timer = Math.min(timer, 0.3);
  }
}

function score() {
  const a = artist();
  for (const g of guessers()) {
    const o = options[picks[g.id]];
    if (!o) continue;
    if (o.real) { raw[g.id] += 2; raw[a] += 1; stats.artistPts[a] = (stats.artistPts[a] || 0) + 1; }
    else if (o.by != null) { raw[o.by] += 1; stats.fooled[o.by] = (stats.fooled[o.by] || 0) + 1; }
  }
}

export function update(dt) {
  if (over) return;
  timer -= dt;
  if (timer > 0) return;
  if (phase === 'draw') { for (const p of players) drawings[p.id].done = true; idx = 0; setPhase('bluff'); }
  else if (phase === 'bluff') setPhase('pick');
  else if (phase === 'pick') setPhase('reveal');
  else if (phase === 'reveal') { idx += 1; if (idx >= shown.length) over = true; else setPhase('bluff'); }
}

export function isOver() { return over; }
export function result() { return { scores: toScores(raw, players.map((p) => p.id)), stats }; }

function drawSvg(d) {
  const paths = d.strokes.map((s) => `<polyline fill="none" stroke="${/^#[0-9a-f]{3,8}$/i.test(s.c) ? s.c : '#2A2437'}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" points="${s.pts.map((q) => `${(q[0] * 400).toFixed(1)},${(q[1] * 300).toFixed(1)}`).join(' ')}"/>`).join('');
  return `<svg viewBox="0 0 400 300" class="pm-sketch">${paths}</svg>`;
}

export function render() {
  const root = host?.root;
  if (!root) return;
  const left = Math.max(0, Math.ceil(timer));
  let body;
  if (phase === 'draw') {
    body = `<h1>Draw your secret prompt</h1><ul class="pm-list">${players.map((p) => `<li style="--player:${p.color}"><i></i><b>${esc(p.name)}</b><span class="pm-clue">${drawings[p.id].done ? '✓ done' : `${drawings[p.id].strokes.length} strokes…`}</span></li>`).join('')}</ul>`;
  } else {
    const a = players.find((p) => p.id === artist());
    const real = phase === 'reveal';
    const opt = phase === 'pick' || real ? `<ol class="pm-options">${options.map((o, i) => `<li class="${real && o.real ? 'real' : ''}"><b>${esc(o.text)}</b>${real ? `<small>${o.real ? 'the real title' : `by ${esc(players.find((p) => p.id === o.by)?.name || '?')}`} · ${guessers().filter((g) => picks[g.id] === i).map((g) => esc(g.name)).join(', ') || 'no votes'}</small>` : ''}</li>`).join('')}</ol>` : `<p class="pm-note">${[...guessers()].filter((g) => fakes[g.id]).length} of ${guessers().length} fake titles in…</p>`;
    body = `<h1>${esc(a?.name || '')}'s drawing</h1><div class="pm-stage">${drawSvg(drawings[artist()])}${opt}</div>`;
  }
  const html = `<div class="pm-social"><p class="pm-kicker">Sketch &amp; Bluff · ${left}s</p>${body}</div>`;
  if (root._html !== html) { root._html = html; root.innerHTML = html; }
}
