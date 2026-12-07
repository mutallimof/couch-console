// Juicy Slash (1 to 4 players): fruit flies up from the floor. Swipe across it on your phone to slice it. Do not touch the bombs!
// Slice three or more in one swipe for a bonus. A party-sized version of the old Juicy Slash. Phone: 'pad' (your finger is your blade).
import { clamp, makeCanvas, setHud } from './util.js';

export const meta = {
  id: 'juicy-slash', title: 'Juicy Slash', how: 'Swipe to slice the fruit. Never slice a bomb!',
  minPlayers: 1, maxPlayers: 4, seconds: 60, awards: [{ id: 'sliced', title: 'Slice master', stat: 'sliced' }],
};

export const W = 16, H = 9, GRAVITY = 9.5, BOMB_PENALTY = 3, FRUITS = ['🍉', '🍊', '🍎', '🍋', '🍇', '🍓'];
let host, players, blades, fruits, t, over, canvas, spawnAt, nextId, pops, stats, rng;

export function init(list, h) {
  host = h; players = list; t = 0; over = false; rng = h.rng || Math.random; nextId = 1; pops = [];
  blades = list.map((p) => ({ id: p.id, color: p.color, name: p.name, x: 0, y: 0, px: null, py: null, down: false, score: 0, trail: [], combo: 0, comboAt: 0, sliced: 0 }));
  stats = { sliced: Object.fromEntries(list.map((p) => [p.id, 0])) };
  fruits = []; spawnAt = 0.8;
  canvas = makeCanvas(host.root);
  for (const p of list) host.send(p.id, { kind: 'pad', hint: 'Swipe to slice' });
}

export function onInput(id, msg) {
  const b = blades?.find((x) => x.id === id);
  if (!b || msg.t !== 'pos') return;
  const x = clamp(Number(msg.x) || 0, 0, 1) * W, y = clamp(Number(msg.y) || 0, 0, 1) * H;
  if (msg.d) {
    if (!b.down) { b.px = x; b.py = y; b.combo = 0; }
    b.down = true; slice(b, b.px, b.py, x, y); b.px = x; b.py = y; b.x = x; b.y = y;
    b.trail.push({ x, y, life: 0.25 }); if (b.trail.length > 14) b.trail.shift();
  } else { b.down = false; b.px = null; flushCombo(b); }
}

// Does the swipe segment (x0,y0)-(x1,y1) cut through a fruit?
export function hits(f, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy;
  const k = len2 > 1e-9 ? clamp(((f.x - x0) * dx + (f.y - y0) * dy) / len2, 0, 1) : 0;
  return Math.hypot(f.x - (x0 + k * dx), f.y - (y0 + k * dy)) <= f.r + 0.12;
}

function slice(b, x0, y0, x1, y1) {
  if (Math.hypot(x1 - x0, y1 - y0) < 0.05) return;
  for (const f of fruits) {
    if (f.cut || !hits(f, x0, y0, x1, y1)) continue;
    f.cut = true;
    if (f.bomb) { b.score = Math.max(0, b.score - BOMB_PENALTY); pops.push({ x: f.x, y: f.y, text: `−${BOMB_PENALTY}`, color: '#C23B2E', life: 1 }); host.sound?.play?.('bomb'); b.combo = 0; }
    else { b.score += 1; b.sliced += 1; stats.sliced[b.id] += 1; b.combo += 1; b.comboAt = t; pops.push({ x: f.x, y: f.y, text: '+1', color: b.color, life: 0.8 }); host.sound?.play?.('pop'); }
  }
}
function flushCombo(b) {
  if (b.combo >= 3) { b.score += b.combo - 2; pops.push({ x: b.x, y: b.y, text: `COMBO +${b.combo - 2}`, color: '#FFC93C', life: 1.2 }); host.sound?.play?.('golden'); }
  b.combo = 0;
}

export function update(dt) {
  if (over) return;
  t += dt;
  spawnAt -= dt;
  const rate = clamp(1.1 - t * 0.008, 0.45, 1.1) / Math.sqrt(players.length);
  if (spawnAt <= 0) {
    const n = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) fruits.push({ id: nextId++, x: 2 + rng() * (W - 4), y: H + 0.6, vx: (W / 2 - 0) * (rng() - 0.5) * 0.18, vy: -(8.6 + rng() * 2.8), r: 0.55, bomb: rng() < 0.14, face: FRUITS[Math.floor(rng() * FRUITS.length)], cut: false, spin: rng() * 6 });
    spawnAt = rate;
  }
  for (const f of fruits) { f.vy += GRAVITY * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.spin += dt * 3; }
  fruits = fruits.filter((f) => !f.cut && f.y < H + 1.5);
  for (const b of blades) { for (const q of b.trail) q.life -= dt; b.trail = b.trail.filter((q) => q.life > 0); if (b.down && t - b.comboAt > 0.5 && b.combo) flushCombo(b); }
  pops = pops.filter((p) => (p.life -= dt) > 0);
  if (t >= meta.seconds) over = true;
}

export function isOver() { return over; }
export function result() {
  const raw = Object.fromEntries(blades.map((b) => [b.id, b.score]));
  const best = Math.max(0, ...Object.values(raw));
  return { scores: Object.fromEntries(blades.map((b) => [b.id, best > 0 ? Math.round((raw[b.id] / best) * 100) : 0])), stats };
}

export function render() {
  if (!canvas) return;
  const { ctx, w, h } = canvas, k = Math.min(w / W, h / H);
  const X = (x) => x * k + (w - W * k) / 2, Y = (y) => y * k + (h - H * k) / 2;
  ctx.fillStyle = '#D9A066'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 2 ? 'rgba(90,50,20,.07)' : 'rgba(255,255,255,.05)'; ctx.fillRect(0, (h / 9) * i, w, h / 9); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of fruits) {
    ctx.save(); ctx.translate(X(f.x), Y(f.y)); ctx.rotate(f.spin);
    ctx.font = `${f.r * 2.1 * k}px sans-serif`; ctx.fillText(f.bomb ? '💣' : f.face, 0, 0); ctx.restore();
  }
  for (const b of blades) {
    ctx.strokeStyle = b.color; ctx.lineWidth = 12; ctx.lineCap = 'round';
    for (let i = 1; i < b.trail.length; i++) { ctx.globalAlpha = Math.max(0, b.trail[i].life * 3); ctx.beginPath(); ctx.moveTo(X(b.trail[i - 1].x), Y(b.trail[i - 1].y)); ctx.lineTo(X(b.trail[i].x), Y(b.trail[i].y)); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  for (const p of pops) { ctx.globalAlpha = Math.min(1, p.life * 2); ctx.font = '700 44px Fredoka, sans-serif'; ctx.fillStyle = p.color; ctx.fillText(p.text, X(p.x), Y(p.y - (1 - p.life) * 0.6)); ctx.globalAlpha = 1; }
  setHud(host.root, players, meta.seconds - t, (p) => ` ${blades.find((b) => b.id === p.id)?.score ?? 0}`);
}
