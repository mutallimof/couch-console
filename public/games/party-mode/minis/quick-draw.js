// Quick Draw (2 to 4 players): wait for DRAW!, then tap as fast as you can. Too early and you're out of that round. Best of 5.
// A port of the old Party Games duel (its rules live in games/party/duel-rules.js); reaction times are measured on each phone.
// Phone: 'reflex' ({ phase: 'wait' | 'draw' | 'result', drawAt }) and it sends { t: 'fire', ms } or { t: 'early' }.
import { createDuel } from '../../party/duel-rules.js';
import { clamp, esc } from './util.js';

export const meta = {
  id: 'quick-draw', title: 'Quick Draw', how: 'Wait for DRAW! then tap. Too early and you are out of the round.',
  minPlayers: 2, maxPlayers: 4, seconds: 60, awards: [{ id: 'fast', title: 'Fastest finger', stat: 'roundWins' }],
};

let host, players, duel, now, over, lastView, flash, board;

export function init(list, h) {
  host = h; players = list; now = 0; over = false; flash = 0; lastView = '';
  duel = createDuel({ players: list, rng: h.rng });
  board = null;
  for (const p of list) duel.holster(p.id, now); // (no holstering in game night: everyone starts ready)
  push();
}

function push() {
  const st = duel.state;
  const view = { kind: 'reflex', phase: st.phase === 'holster' ? 'wait' : st.phase, round: st.round, drawAt: st.phase === 'wait' || st.phase === 'draw' ? host.clock.toServer?.(st.drawAt * 1000) ?? st.drawAt * 1000 : 0, early: st.early, shots: st.shots, winner: st.last?.winner || null };
  const key = JSON.stringify(view);
  if (key !== lastView) { lastView = key; host.send(null, view); }
}

export function onInput(id, msg) {
  if (over) return;
  const events = msg.t === 'fire' ? duel.fire(id, Number(msg.ms) || 0, now) : msg.t === 'early' ? duel.tooEarly(id, now) : [];
  handle(events);
}

function handle(events) {
  for (const e of events) {
    if (e.type === 'draw') { flash = 0.5; host.sound?.play?.('shot'); }
    if (e.type === 'result' && e.winner) host.sound?.play?.('strike');
    if (e.type === 'next') for (const p of players) duel.holster(p.id, now);
    if (e.type === 'over') over = true;
  }
  push();
}

export function update(dt) {
  if (over) return;
  now += dt; flash = Math.max(0, flash - dt);
  handle(duel.update(now));
  if (!over && now > meta.seconds + 20) over = true; // (a safety net: a round never hangs forever)
}
export function isOver() { return over; }

export function result() {
  const st = duel.state, need = 3;
  const best = {};
  for (const h of duel.history) for (const [id, ms] of Object.entries(h.times || {})) if (!h.early.includes(Number(id))) best[id] = Math.min(best[id] ?? 1e9, ms);
  const scores = {};
  for (const p of players) {
    const w = st.wins[p.id] || 0, fast = best[p.id] ? clamp((350 - best[p.id]) / 350, 0, 1) * 15 : 0;
    scores[p.id] = Math.round(clamp((w / need) * 85 + fast, 0, 100));
  }
  return { scores, stats: { roundWins: { ...st.wins } } };
}

export function render() {
  const root = host?.root;
  if (!root) return;
  const st = duel.state;
  const call = st.phase === 'draw' ? 'DRAW!' : st.phase === 'result' ? (st.last?.winner ? `${esc(players.find((p) => p.id === st.last.winner)?.name || '')} is quickest!` : 'Nobody fired in time') : 'Steady…';
  const html = `<div class="pm-qd ${st.phase === 'draw' ? 'is-draw' : ''}"><p class="pm-kicker">Round ${st.round} of ${st.rounds}</p><h1>${call}</h1>
    <ul class="pm-qd-who">${players.map((p) => `<li style="--player:${p.color}" class="${st.last?.winner === p.id ? 'won' : ''}"><i></i><b>${esc(p.name)}</b><em>${'★'.repeat(st.wins[p.id] || 0) || '·'}</em><span>${st.shots[p.id] ? `${st.shots[p.id]} ms` : st.early.includes(p.id) ? 'too early' : ''}</span></li>`).join('')}</ul></div>`;
  if (root._qd !== html) { root._qd = html; root.innerHTML = html; }
}
