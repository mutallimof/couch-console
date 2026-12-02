// Bowling (1 to 4 players): take turns. A marker slides across the lane: tap to lock your AIM. Then a power bar fills: tap again for POWER.
// Hit the middle with just enough power and it is a strike. Three throws each (two with 3 or 4 players). A party-sized version of the old Bowling.
// Phone: 'tap' for the player whose turn it is, 'wait' for the others.
import { clamp, esc, makeCanvas, setHud, toScores } from './util.js';

export const meta = {
  id: 'bowling', title: 'Bowling', how: 'Tap to lock your aim, tap again for power. Knock down all ten!',
  minPlayers: 1, maxPlayers: 4, seconds: 65, awards: [{ id: 'strikes', title: 'Strike master', stat: 'strikes' }],
};

export const PINS = 10, AIM_PERIOD = 1.5, POWER_PERIOD = 1.1, ROLL_TIME = 1.3, RESULT_TIME = 1.6;
// How many pins fall: aim in -1..1 (0 = dead centre), power in 0..1 (0.78 = just right), plus a little luck. Pure, so it can be tested.
export function pinsDown(aim, power, luck = 0.5, standing = PINS) {
  const accuracy = 1 - clamp(Math.abs(aim), 0, 1);           // 1 at the middle, 0 at the gutter
  const force = 1 - clamp(Math.abs(power - 0.78) / 0.78, 0, 1); // 1 at the sweet spot
  const quality = accuracy ** 1.6 * (0.72 + force * 0.28); // (no aim, no pins: a gutter ball is a gutter ball however hard)
  const jitter = (luck - 0.5) * 0.16;
  return clamp(Math.round(standing * clamp(quality + jitter + (accuracy > 0.93 && force > 0.85 ? 0.12 : 0), 0, 1)), 0, standing);
}
export const throwsFor = (n) => (n <= 2 ? 3 : 2);

let host, players, rng, turn, phase, phaseT, aimV, powerV, scoreboard, t, over, canvas, rollPins, standing, strikes, last, order;

export function init(list, h) {
  host = h; players = list; rng = h.rng || Math.random; t = 0; over = false;
  scoreboard = Object.fromEntries(list.map((p) => [p.id, []]));
  strikes = Object.fromEntries(list.map((p) => [p.id, 0]));
  // players take turns, one throw each in turn: p1, p2, p1, p2 ... (a strike or not, each throw is a turn)
  order = []; for (let k = 0; k < throwsFor(list.length); k++) for (const p of list) order.push(p.id);
  turn = -1; canvas = makeCanvas(host.root);
  next();
}

function who() { return players.find((p) => p.id === order[turn]); }
function next() {
  turn += 1;
  if (turn >= order.length) { over = true; for (const p of players) host.send(p.id, { kind: 'wait', text: 'All done. Look at the TV!' }); return; }
  standing = PINS; phase = 'aim'; phaseT = 0; aimV = 0; powerV = 0; last = null;
  for (const p of players) host.send(p.id, p.id === order[turn] ? { kind: 'tap', label: 'LOCK AIM', big: true, hint: 'Tap when the marker is in the middle' } : { kind: 'wait', text: `${who().name} is bowling…` });
}

export function onInput(id, msg) {
  if (over || msg.t !== 'tap' || id !== order[turn]) return;
  if (phase === 'aim') { phase = 'power'; phaseT = 0; host.send(id, { kind: 'tap', label: 'THROW!', big: true, hint: 'Tap for power: not too soft, not too hard' }); host.sound?.play?.('hover'); }
  else if (phase === 'power') {
    phase = 'roll'; phaseT = 0;
    rollPins = pinsDown(aimV, powerV, rng(), standing);
    host.send(id, { kind: 'wait', text: 'Rolling…' }); host.sound?.play?.('roll');
  }
}

export function update(dt) {
  if (over) return;
  t += dt; phaseT += dt;
  if (phase === 'aim') aimV = Math.sin((phaseT / AIM_PERIOD) * Math.PI * 2);
  else if (phase === 'power') powerV = 0.5 - 0.5 * Math.cos((phaseT / POWER_PERIOD) * Math.PI * 2);
  else if (phase === 'roll' && phaseT >= ROLL_TIME) {
    scoreboard[order[turn]].push(rollPins); standing -= rollPins;
    if (rollPins === PINS) strikes[order[turn]] += 1;
    last = rollPins; phase = 'result'; phaseT = 0; host.sound?.play?.(rollPins === PINS ? 'strike' : 'pins');
  } else if (phase === 'result' && phaseT >= RESULT_TIME) next();
  // a sleepy player: the lock and the throw happen by themselves after 3.5 s each
  if ((phase === 'aim' || phase === 'power') && phaseT > 3.5) onInput(order[turn], { t: 'tap' });
}

export function isOver() { return over; }
const total = (id) => scoreboard[id].reduce((a, b) => a + b, 0);
export function result() {
  const ids = players.map((p) => p.id);
  return { scores: toScores(Object.fromEntries(ids.map((i) => [i, total(i)])), ids), stats: { strikes: { ...strikes } } };
}

export function render() {
  if (!canvas) return;
  const { ctx, w, h } = canvas, p = who();
  ctx.fillStyle = '#EAD7B8'; ctx.fillRect(0, 0, w, h);
  // the lane
  const lx = w * 0.33, lw = w * 0.34, ly = 120, lh = h - 190;
  ctx.fillStyle = '#E8B97A'; ctx.fillRect(lx, ly, lw, lh); ctx.strokeStyle = '#B98A5A'; ctx.lineWidth = 6; ctx.strokeRect(lx, ly, lw, lh);
  ctx.fillStyle = '#5A6479'; ctx.fillRect(lx - 40, ly, 40, lh); ctx.fillRect(lx + lw, ly, 40, lh);
  // pins (a triangle at the far end); the ones that fell lie tipped over and faded after the roll
  const down = phase === 'result' ? PINS - standing : 0; let n = 0;
  [1, 2, 3, 4].forEach((cnt, r) => { for (let c = 0; c < cnt; c++) {
    const x = lx + lw / 2 + (c - (cnt - 1) / 2) * 52, y = ly + 60 + r * 46; n += 1;
    ctx.globalAlpha = n <= down ? 0.35 : 1;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2A2437'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(x, y, n <= down ? 22 : 14, n <= down ? 12 : 22, n <= down ? 0.9 : 0, 0, 7); ctx.fill(); ctx.stroke();
    if (n > down) { ctx.fillStyle = '#EB5757'; ctx.fillRect(x - 11, y - 6, 22, 5); }
    ctx.globalAlpha = 1;
  } });
  if (phase === 'result' && last !== null) { ctx.font = '700 120px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = last === PINS ? '#FFC93C' : '#2A2437'; ctx.fillText(last === PINS ? 'STRIKE!' : `${last} down`, w / 2, h / 2); }
  if (phase === 'aim' || phase === 'power') {
    const mx = lx + lw / 2 + aimV * (lw / 2 - 20);
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.moveTo(mx, ly + lh - 10); ctx.lineTo(mx - 24, ly + lh + 36); ctx.lineTo(mx + 24, ly + lh + 36); ctx.fill();
    if (phase === 'power') { ctx.fillStyle = '#fff'; ctx.fillRect(lx + lw + 80, ly, 46, lh); ctx.fillStyle = '#7DBE5A'; ctx.fillRect(lx + lw + 80, ly + lh * (1 - 0.78) - 7, 46, 14); ctx.fillStyle = p.color; ctx.fillRect(lx + lw + 80, ly + lh * (1 - powerV), 46, lh * powerV); }
  }
  if (phase === 'roll') { const k = phaseT / ROLL_TIME, bx = lx + lw / 2 + aimV * (lw / 2 - 20) * (1 - k * 0.3), by = ly + lh - (lh - 60) * k; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(bx, by, 26, 0, 7); ctx.fill(); ctx.strokeStyle = '#2A2437'; ctx.lineWidth = 5; ctx.stroke(); }
  // scoreboard on the left
  ctx.textAlign = 'left'; ctx.font = '600 34px Fredoka, sans-serif';
  players.forEach((pl, i) => { ctx.fillStyle = pl.id === p.id ? pl.color : '#2A2437'; ctx.fillText(`${esc(pl.name)}: ${scoreboard[pl.id].map((x) => (x === PINS ? 'X' : x)).join(' ')}  (${total(pl.id)})`, 40, 150 + i * 56); });
  ctx.fillStyle = '#2A2437'; ctx.font = '600 38px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(phase === 'aim' ? `${p.name}: tap to lock your aim` : phase === 'power' ? `${p.name}: tap for power!` : '', w / 2, 100);
  setHud(host.root, players, Math.max(0, meta.seconds - t));
}
