// Hot Potato (3 to 4 players): the bomb sits on one phone with a hidden fuse. The holder solves a tiny task ("tap the red one") and
// throws it on to someone else. Whoever holds it at the bang loses a heart; two hearts each, last one standing wins.
// A port of the old Party Games game (rules in games/party/potato-rules.js). Phone: 'potato'.
import { createPotato, tickInterval } from '../../party/potato-rules.js';
import { esc, clamp } from './util.js';

export const meta = {
  id: 'hot-potato', title: 'Hot Potato', how: 'Pass the bomb before it pops! Tap the red button to throw it.',
  minPlayers: 3, maxPlayers: 4, seconds: 60, awards: [{ id: 'cool', title: 'Cool hands', stat: 'throws' }],
};

let host, players, game, now, over, throws, outAt, lastBeat, lastKey;

export function init(list, h) {
  host = h; players = list; now = 0; over = false; lastBeat = 0; lastKey = '';
  throws = Object.fromEntries(list.map((p) => [p.id, 0])); outAt = {};
  game = createPotato({ players: list, hearts: 2, now: 0, fuse: [3.5, 6.5], rng: h.rng || Math.random });
  push(true);
}

function push(force = false) {
  const st = game.state;
  const view = { kind: 'potato', holder: st.holder, hearts: st.hearts, phase: st.phase };
  const key = JSON.stringify(view);
  if (force || key !== lastKey) { lastKey = key; host.send(null, view); }
}

export function onInput(id, msg) {
  if (over || msg.t !== 'throw') return;
  const e = game.throwBomb(id);
  if (e) { throws[id] += 1; host.sound?.play?.('hit'); push(); }
}

export function update(dt) {
  if (over) return;
  now += dt;
  for (const e of game.update(now)) {
    if (e.type === 'boom') { host.sound?.play?.('bomb'); if (e.hearts <= 0) outAt[e.id] = now; }
    if (e.type === 'over') over = true;
    push();
  }
  const st = game.state;
  if (st.phase === 'play' && now - lastBeat > tickInterval(st.remaining)) { lastBeat = now; host.sound?.play?.('tick'); }
  if (now >= meta.seconds) over = true;
}
export function isOver() { return over; }

export function result() {
  const st = game.state;
  // alive: ranked by hearts left (everyone alive when time runs out shares the top); knocked out: the later the better
  const raw = Object.fromEntries(players.map((p) => [p.id, st.hearts[p.id] > 0 ? 100 + st.hearts[p.id] * 10 : (outAt[p.id] || 0)]));
  const best = Math.max(1, ...Object.values(raw));
  return { scores: Object.fromEntries(players.map((p) => [p.id, Math.round(clamp(raw[p.id] / best, 0, 1) * 100)])), stats: { throws: { ...throws } } };
}

export function render() {
  const root = host?.root;
  if (!root) return;
  const st = game.state;
  const html = `<div class="pm-social pm-potato"><p class="pm-kicker">${st.phase === 'boom' ? '💥 BOOM!' : 'Pass it on!'}</p><h1>${esc(players.find((p) => p.id === st.holder)?.name || '')} has the bomb</h1>
    <ul class="pm-list">${players.map((p) => `<li style="--player:${p.color}" class="${p.id === st.holder && st.phase !== 'over' ? 'has' : ''} ${st.hearts[p.id] <= 0 ? 'out' : ''}"><i></i><b>${esc(p.name)}</b><span class="pm-clue">${p.id === st.holder ? '💣' : ''}</span><em>${'♥'.repeat(Math.max(0, st.hearts[p.id])) || '✕'}</em></li>`).join('')}</ul></div>`;
  if (root._html !== html) { root._html = html; root.innerHTML = html; }
}
