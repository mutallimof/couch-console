// Air Hockey (2 players): slide your finger on your phone to move your mallet and knock the puck into the other goal.
// First to 5 goals or the most goals when the minute is up. A new, party-sized version of the old Air Hockey (the long first-to-7 game stays in Party).
// Phone: 'pad' (absolute finger position). Left player's phone controls the left half of the table, the right player's the right half.
import { clamp, makeCanvas, setHud, toScores } from './util.js';

export const meta = {
  id: 'air-hockey', title: 'Air Hockey', how: 'Slide your finger to move your mallet. First to 5 goals!',
  minPlayers: 2, maxPlayers: 2, seconds: 60, awards: [{ id: 'goals', title: 'Top scorer', stat: 'goals' }],
};

export const W = 2, H = 1, R_PUCK = 0.045, R_MALLET = 0.075, GOAL = 0.36, WIN = 5, MAX_SPEED = 2.3, MALLET_SPEED = 3.4;
let host, players, sides, puck, t, over, canvas, goals, flash, serveAt;

export function init(list, h) {
  host = h; players = list; t = 0; over = false; flash = 0;
  goals = Object.fromEntries(list.map((p) => [p.id, 0]));
  sides = list.slice(0, 2).map((p, i) => ({ id: p.id, color: p.color, name: p.name, side: i === 0 ? -1 : 1, x: i === 0 ? 0.25 : W - 0.25, y: H / 2, tx: i === 0 ? 0.25 : W - 0.25, ty: H / 2, vx: 0, vy: 0, down: false }));
  canvas = makeCanvas(host.root);
  for (const p of list) host.send(p.id, { kind: 'pad', hint: 'Slide to move your mallet' });
  serve(Math.random() < 0.5 ? -1 : 1, 0.6);
}

function serve(dir, delay = 1) {
  puck = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
  serveAt = t + delay;
  puck.dir = dir;
}

export function onInput(id, msg) {
  const s = sides?.find((x) => x.id === id);
  if (!s || msg.t !== 'pos') return;
  const nx = clamp(Number(msg.x) || 0, 0, 1), ny = clamp(Number(msg.y) || 0, 0, 1);
  s.down = !!msg.d;
  // x across the phone = distance from your own goal (0 = goal line, 1 = the centre line); y = across the table
  s.tx = s.side < 0 ? R_MALLET + nx * (W / 2 - 2 * R_MALLET) : W - R_MALLET - nx * (W / 2 - 2 * R_MALLET);
  s.ty = R_MALLET + ny * (H - 2 * R_MALLET);
}

export function update(dt) {
  if (over) return;
  t += dt; flash = Math.max(0, flash - dt);
  for (const s of sides) {
    const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy), step = Math.min(d, MALLET_SPEED * dt);
    const nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : 0;
    s.vx = (nx * step) / dt; s.vy = (ny * step) / dt;
    s.x += nx * step; s.y += ny * step;
  }
  if (puck.dir && t >= serveAt) { puck.vx = puck.dir * 0.7; puck.vy = (Math.random() - 0.5) * 0.4; puck.dir = 0; }
  if (!puck.dir) {
    puck.x += puck.vx * dt; puck.y += puck.vy * dt;
    puck.vx *= 1 - 0.18 * dt; puck.vy *= 1 - 0.18 * dt;
    // mallets
    for (const s of sides) {
      const dx = puck.x - s.x, dy = puck.y - s.y, d = Math.hypot(dx, dy), min = R_PUCK + R_MALLET;
      if (d < min && d > 1e-6) {
        const nx = dx / d, ny = dy / d;
        puck.x = s.x + nx * min; puck.y = s.y + ny * min;
        const rel = (puck.vx - s.vx) * nx + (puck.vy - s.vy) * ny;
        if (rel < 0) { puck.vx -= 1.9 * rel * nx; puck.vy -= 1.9 * rel * ny; host.sound?.play?.('hit'); }
      }
    }
    // walls (with the two goal mouths in the short ends)
    if (puck.y < R_PUCK) { puck.y = R_PUCK; puck.vy = Math.abs(puck.vy); host.sound?.play?.('wall'); }
    if (puck.y > H - R_PUCK) { puck.y = H - R_PUCK; puck.vy = -Math.abs(puck.vy); host.sound?.play?.('wall'); }
    const inGoal = Math.abs(puck.y - H / 2) < GOAL / 2;
    if (puck.x < R_PUCK && !inGoal) { puck.x = R_PUCK; puck.vx = Math.abs(puck.vx); host.sound?.play?.('wall'); }
    if (puck.x > W - R_PUCK && !inGoal) { puck.x = W - R_PUCK; puck.vx = -Math.abs(puck.vx); host.sound?.play?.('wall'); }
    const sp = Math.hypot(puck.vx, puck.vy);
    if (sp > MAX_SPEED) { puck.vx *= MAX_SPEED / sp; puck.vy *= MAX_SPEED / sp; }
    if (puck.x < -R_PUCK * 1.5) scored(sides[1]); else if (puck.x > W + R_PUCK * 1.5) scored(sides[0]);
  }
  if (t >= meta.seconds) over = true;
}

function scored(s) {
  goals[s.id] += 1; flash = 0.6; host.sound?.play?.('strike');
  if (goals[s.id] >= WIN) over = true; else serve(-s.side, 1);
}

export function isOver() { return over; }
export function result() {
  const ids = players.map((p) => p.id);
  return { scores: toScores(goals, ids), stats: { goals: { ...goals } } };
}

export function render() {
  if (!canvas) return;
  const { ctx, w, h } = canvas, pad = 90, k = Math.min((w - pad * 2) / W, (h - pad * 2) / H), ox = (w - W * k) / 2, oy = (h - H * k) / 2 + 24;
  ctx.fillStyle = '#EAD7B8'; ctx.fillRect(0, 0, w, h);
  ctx.save(); ctx.shadowColor = 'rgba(90,60,30,.4)'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 12; ctx.fillStyle = flash > 0 ? '#9ADFFF' : '#CFEFFF'; ctx.beginPath(); ctx.roundRect?.(ox, oy, W * k, H * k, 40); if (!ctx.roundRect) ctx.rect(ox, oy, W * k, H * k); ctx.fill(); ctx.restore();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(ox + (W * k) / 2, oy); ctx.lineTo(ox + (W * k) / 2, oy + H * k); ctx.stroke();
  ctx.beginPath(); ctx.arc(ox + (W * k) / 2, oy + (H * k) / 2, 0.16 * k, 0, 7); ctx.stroke();
  for (const [x, s] of [[ox, sides[0]], [ox + W * k, sides[1]]]) { ctx.fillStyle = s.color; ctx.fillRect(x - 8, oy + (H / 2 - GOAL / 2) * k, 16, GOAL * k); }
  for (const s of sides) {
    ctx.fillStyle = 'rgba(40,30,20,.25)'; ctx.beginPath(); ctx.ellipse(ox + s.x * k, oy + s.y * k + 8, R_MALLET * k, R_MALLET * k * 0.8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = s.color; ctx.strokeStyle = '#2A2437'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(ox + s.x * k, oy + s.y * k, R_MALLET * k, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(ox + s.x * k, oy + s.y * k, R_MALLET * k * 0.4, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#2A2437'; ctx.beginPath(); ctx.arc(ox + puck.x * k, oy + puck.y * k, R_PUCK * k, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '700 80px Fredoka, sans-serif'; ctx.textAlign = 'center';
  ctx.globalAlpha = 0.9; ctx.fillStyle = sides[0].color; ctx.fillText(goals[sides[0].id], w / 2 - 70, 90); ctx.fillStyle = sides[1].color; ctx.fillText(goals[sides[1].id], w / 2 + 70, 90); ctx.globalAlpha = 1;
  setHud(host.root, players, meta.seconds - t);
}
