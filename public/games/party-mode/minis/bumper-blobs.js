// Bumper Blobs (2 to 4 players): tilt your phone to push your blob. The ring on the table shrinks; push the others off, stay on.
// Phone: 'tilt' (x, y -1..1). Score: how long you survived (the last blob standing gets 100).
import { clamp, makeCanvas, setHud } from './util.js';

export const meta = {
  id: 'bumper-blobs', title: 'Bumper Blobs', how: 'Tilt to push. Bump the others off the shrinking ring!',
  minPlayers: 2, maxPlayers: 4, seconds: 60, awards: [{ id: 'bumps', title: 'Biggest bumper', stat: 'bumps' }],
};

const R = 1, BLOB = 0.085, ACC = 3.3, DRAG = 1.5, SHRINK_START = 7;
let host, players, blobs, t, over, canvas, hit;

export function init(list, h) {
  host = h; players = list; t = 0; over = false; hit = [];
  const n = list.length;
  blobs = list.map((p, i) => {
    const a = (i / n) * Math.PI * 2 + 0.6;
    return { id: p.id, color: p.color, name: p.name, x: Math.cos(a) * 0.55, y: Math.sin(a) * 0.55, vx: 0, vy: 0, ix: 0, iy: 0, alive: true, out: 0, bumps: 0, squash: 0 };
  });
  canvas = makeCanvas(host.root);
  for (const p of list) host.send(p.id, { kind: 'tilt', hint: 'Tilt to push' });
}

// The ring radius: full size at first, then it shrinks to a third by the end of the round
export const ringAt = (time) => (time < SHRINK_START ? R : R * clamp(1 - ((time - SHRINK_START) / (meta.seconds - SHRINK_START)) * 0.68, 0.32, 1));

export function onInput(id, msg) {
  const b = blobs?.find((x) => x.id === id);
  if (!b || msg.t !== 'move') return;
  b.ix = clamp(Number(msg.x) || 0, -1, 1); b.iy = clamp(Number(msg.y) || 0, -1, 1);
}

export function update(dt) {
  if (over) return;
  t += dt;
  const ring = ringAt(t);
  for (const b of blobs) {
    if (!b.alive) continue;
    const m = Math.hypot(b.ix, b.iy), k = m > 1 ? 1 / m : 1;
    b.vx += b.ix * k * ACC * dt; b.vy += b.iy * k * ACC * dt;
    b.vx -= b.vx * DRAG * dt; b.vy -= b.vy * DRAG * dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.squash = Math.max(0, b.squash - dt * 4);
  }
  // blob against blob: equal masses bounce, a moving blob pushes harder (a little extra bounce)
  for (let i = 0; i < blobs.length; i++) for (let j = i + 1; j < blobs.length; j++) {
    const a = blobs[i], c = blobs[j];
    if (!a.alive || !c.alive) continue;
    const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy) || 1e-6;
    if (d >= BLOB * 2) continue;
    const nx = dx / d, ny = dy / d, overlap = BLOB * 2 - d;
    a.x -= nx * overlap / 2; a.y -= ny * overlap / 2; c.x += nx * overlap / 2; c.y += ny * overlap / 2;
    const rel = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
    if (rel > 0) {
      const j2 = rel * 1.35;
      a.vx -= j2 * nx; a.vy -= j2 * ny; c.vx += j2 * nx; c.vy += j2 * ny;
      a.squash = c.squash = 1;
      // who pushed? the one whose phone was tilted harder toward the other gets the bump
      const pa = Math.max(0, a.ix * nx + a.iy * ny), pc = Math.max(0, -(c.ix * nx + c.iy * ny));
      if (pa >= pc) a.bumps += 1; else c.bumps += 1;
      host.sound?.play?.('hit');
      hit.push({ x: (a.x + c.x) / 2, y: (a.y + c.y) / 2, life: 0.35 });
    }
  }
  // off the ring: out (the later you fall, the better)
  for (const b of blobs) if (b.alive && Math.hypot(b.x, b.y) > ring + BLOB * 0.35) { b.alive = false; b.out = t; host.sound?.play?.('wall'); }
  const alive = blobs.filter((b) => b.alive);
  if (alive.length <= 1 || t >= meta.seconds) { over = true; for (const b of alive) b.out = Math.max(b.out, t + (alive.length === 1 ? 5 : 0)); }
  hit = hit.filter((h) => (h.life -= dt) > 0);
}

export function isOver() { return over; }

export function result() {
  const ring = ringAt(t);
  // survival time; if the clock ran out with several alive, the one closest to the middle ranks higher
  const raw = Object.fromEntries(blobs.map((b) => [b.id, b.alive ? t + 5 - Math.hypot(b.x, b.y) / ring : b.out]));
  const max = Math.max(...Object.values(raw), 1);
  const scores = Object.fromEntries(blobs.map((b) => [b.id, Math.round(clamp(raw[b.id] / max, 0, 1) * 100)]));
  return { scores, stats: { bumps: Object.fromEntries(blobs.map((b) => [b.id, b.bumps])) } };
}

export function render() {
  if (!canvas) return;
  const { ctx, w, h } = canvas, cx = w / 2, cy = h / 2 + 24, S = h * 0.42;
  ctx.clearRect(0, 0, w, h);
  // the table (felt) and the ring
  ctx.fillStyle = '#EAD7B8'; ctx.fillRect(0, 0, w, h);
  const ring = ringAt(t);
  ctx.save(); ctx.shadowColor = 'rgba(90,60,30,.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#7DBE5A'; ctx.beginPath(); ctx.arc(cx, cy, ring * S, 0, 7); ctx.fill(); ctx.restore();
  ctx.strokeStyle = '#FFF6E8'; ctx.lineWidth = 10; ctx.setLineDash([22, 16]); ctx.beginPath(); ctx.arc(cx, cy, ring * S - 8, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  for (const b of blobs) {
    const px = cx + b.x * S, py = cy + b.y * S, r = BLOB * S;
    if (!b.alive) continue;
    const sq = 1 + b.squash * 0.18;
    ctx.fillStyle = 'rgba(40,30,20,.25)'; ctx.beginPath(); ctx.ellipse(px, py + r * 0.9, r * 1.05, r * 0.4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = b.color; ctx.strokeStyle = '#2A2437'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(px, py, r * sq, r / sq, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px - r * 0.3, py - r * 0.15, r * 0.22, 0, 7); ctx.arc(px + r * 0.3, py - r * 0.15, r * 0.22, 0, 7); ctx.fill();
    ctx.fillStyle = '#2A2437'; ctx.beginPath(); ctx.arc(px - r * 0.3 + b.vx * 4, py - r * 0.15 + b.vy * 4, r * 0.1, 0, 7); ctx.arc(px + r * 0.3 + b.vx * 4, py - r * 0.15 + b.vy * 4, r * 0.1, 0, 7); ctx.fill();
    ctx.font = '600 28px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#2A2437'; ctx.fillText(b.name, px, py - r * 1.35);
  }
  for (const k of hit) { ctx.strokeStyle = `rgba(255,201,60,${k.life / 0.35})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx + k.x * S, cy + k.y * S, (0.35 - k.life) * 140 + 14, 0, 7); ctx.stroke(); }
  setHud(host.root, players, meta.seconds - t, (p) => (blobs.find((b) => b.id === p.id)?.alive ? '' : ' ✕'));
}
