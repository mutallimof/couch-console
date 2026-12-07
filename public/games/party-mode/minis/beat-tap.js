// Beat Tap (1 to 4 players): every player has a lane. Notes slide toward the line to the beat of a little tune; tap your big pad when a
// note is on the line. Perfect, Good, Miss. Phone: 'tap' pad (sends { t: 'tap' }). Score: your accuracy.
import { clamp, makeCanvas, setHud } from './util.js';

export const meta = {
  id: 'beat-tap', title: 'Beat Tap', how: 'Tap your pad exactly when the notes reach the line!',
  minPlayers: 1, maxPlayers: 4, seconds: 50, awards: [{ id: 'rhythm', title: 'Rhythm master', stat: 'perfect' }],
};

export const BPM = 112, LEAD = 2.0, PERFECT = 0.07, GOOD = 0.16, INPUT_DELAY = 0.04;
const BEAT = 60 / BPM;
let host, players, lanes, t, over, canvas, total, notes, musicOn;

// A short pattern (in beats; 1 = a note on every beat), repeated, a bit busier as it goes
const PATTERNS = [[0, 1, 2, 3], [0, 1.5, 2, 3], [0, 1, 2, 2.5, 3], [0, 0.5, 1, 2, 3], [0, 1, 1.5, 2, 3, 3.5]];

export function makeNotes(rng, seconds) {
  const out = [];
  let beat = 4; // four beats of count-in
  const bars = Math.floor((seconds - 6) / (BEAT * 4));
  for (let b = 0; b < bars; b++) {
    const pat = PATTERNS[Math.min(PATTERNS.length - 1, Math.floor((b / bars) * PATTERNS.length + rng() * 0.8))];
    for (const x of pat) out.push((beat + x) * BEAT);
    beat += 4;
  }
  return out;
}

export function init(list, h) {
  host = h; players = list; t = -1; over = false; musicOn = false;
  const rng = h.rng || Math.random;
  const base = makeNotes(rng, meta.seconds);
  total = base.length;
  lanes = list.map((p) => ({ id: p.id, color: p.color, name: p.name, notes: base.map((at) => ({ at, state: 'wait' })), perfect: 0, good: 0, miss: 0, flash: 0, combo: 0 }));
  notes = base;
  canvas = makeCanvas(host.root);
  for (const p of list) host.send(p.id, { kind: 'tap', label: 'TAP', big: true, hint: 'Tap on the beat' });
}

export function onInput(id, msg) {
  const l = lanes?.find((x) => x.id === id);
  if (!l || over || msg.t !== 'tap') return;
  const now = t - INPUT_DELAY;
  let best = null, bd = GOOD;
  for (const n of l.notes) if (n.state === 'wait' && Math.abs(n.at - now) < bd) { bd = Math.abs(n.at - now); best = n; }
  if (!best) { l.combo = 0; l.flash = -0.2; return; }
  if (bd <= PERFECT) { best.state = 'perfect'; l.perfect += 1; } else { best.state = 'good'; l.good += 1; }
  l.combo += 1; l.flash = 0.25;
  host.music?.sfx(bd <= PERFECT ? 'perfect' : 'good');
}

export function update(dt) {
  if (over) return;
  t += dt;
  if (t >= 0 && !musicOn) { musicOn = true; host.music?.start('party', 0.02); } // (the beat starts exactly when the clock reaches 0)
  for (const l of lanes) for (const n of l.notes) if (n.state === 'wait' && n.at < t - GOOD) { n.state = 'miss'; l.miss += 1; l.combo = 0; }
  for (const l of lanes) l.flash += l.flash > 0 ? -dt : l.flash < 0 ? dt : 0;
  if (t >= meta.seconds - 1) over = true;
}
export function isOver() { return over; }
export function destroy() { host?.music?.stop(); }

export function result() {
  const pts = (l) => (l.perfect * 100 + l.good * 60) / Math.max(1, total);
  return { scores: Object.fromEntries(lanes.map((l) => [l.id, Math.round(clamp(pts(l), 0, 100))])), stats: { perfect: Object.fromEntries(lanes.map((l) => [l.id, l.perfect])) } };
}

export function render() {
  if (!canvas) return;
  const { ctx, w, h } = canvas, n = lanes.length, laneW = Math.min(300, (w - 80) / n), x0 = (w - laneW * n) / 2, line = h - 150, px = (h - 220) / LEAD;
  ctx.fillStyle = '#2A2437'; ctx.fillRect(0, 0, w, h);
  const pulse = Math.max(0, 1 - ((t % BEAT) / BEAT) * 2.2);
  ctx.fillStyle = `rgba(255,201,60,${0.05 + pulse * 0.1})`; ctx.fillRect(0, 0, w, h);
  lanes.forEach((l, i) => {
    const x = x0 + i * laneW;
    ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillRect(x + 8, 0, laneW - 16, h);
    ctx.fillStyle = l.color; ctx.globalAlpha = 0.35 + Math.max(0, l.flash) * 2; ctx.fillRect(x + 8, line - 8, laneW - 16, 16); ctx.globalAlpha = 1;
    for (const note of l.notes) {
      const y = line - (note.at - t) * px;
      if (y < -40 || y > h + 40 || note.state === 'miss') continue;
      ctx.globalAlpha = note.state === 'wait' ? 1 : 0.25; ctx.fillStyle = l.color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(x + laneW / 2, y, 28, 0, 7); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '600 30px Fredoka, sans-serif'; ctx.fillText(l.name, x + laneW / 2, h - 90);
    ctx.font = '600 24px Fredoka, sans-serif'; ctx.fillStyle = '#FFC93C'; ctx.fillText(`${l.perfect} perfect · ${l.good} good${l.combo > 3 ? ` · ${l.combo} combo` : ''}`, x + laneW / 2, h - 50);
  });
  setHud(host.root, players, meta.seconds - Math.max(0, t));
}

export const _notes = () => notes;
