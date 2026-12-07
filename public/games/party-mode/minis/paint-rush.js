// Paint Rush (2 to 4 players): steer your paint roller with the thumb stick and claim the most floor tiles in 60 seconds.
// Phone: 'stick' (x, y -1..1). Score: your tiles compared with the best player's (the leader gets 100).
import { clamp, makeCanvas, setHud } from './util.js';

export const meta = {
  id: 'paint-rush', title: 'Paint Rush', how: 'Roll over tiles to paint them. Most tiles in 60 seconds wins!',
  minPlayers: 2, maxPlayers: 4, seconds: 60, awards: [{ id: 'tiles', title: 'Top painter', stat: 'painted' }],
};

export const COLS = 16, ROWS = 9, SPEED = 3.4; // tiles per second at full stick
let host, players, rollers, grid, t, over, canvas, painted;

export function init(list, h) {
  host = h; players = list; t = 0; over = false;
  grid = new Array(COLS * ROWS).fill(0);
  painted = Object.fromEntries(list.map((p) => [p.id, 0]));
  const corners = [[1.5, 1.5], [COLS - 1.5, ROWS - 1.5], [COLS - 1.5, 1.5], [1.5, ROWS - 1.5]];
  rollers = list.map((p, i) => ({ id: p.id, color: p.color, name: p.name, x: corners[i % 4][0], y: corners[i % 4][1], ix: 0, iy: 0, face: 0 }));
  canvas = makeCanvas(host.root);
  for (const p of list) host.send(p.id, { kind: 'stick', hint: 'Steer the roller' });
  for (const r of rollers) paint(r);
}

function paint(r) {
  const c = clamp(Math.floor(r.x), 0, COLS - 1), row = clamp(Math.floor(r.y), 0, ROWS - 1), i = row * COLS + c;
  if (grid[i] === r.id) return;
  if (grid[i]) painted[grid[i]] -= 1;
  grid[i] = r.id; painted[r.id] += 1;
}

export function onInput(id, msg) {
  const r = rollers?.find((x) => x.id === id);
  if (!r || msg.t !== 'move') return;
  r.ix = clamp(Number(msg.x) || 0, -1, 1); r.iy = clamp(Number(msg.y) || 0, -1, 1);
}

export function update(dt) {
  if (over) return;
  t += dt;
  for (const r of rollers) {
    const m = Math.hypot(r.ix, r.iy), k = m > 1 ? 1 / m : 1;
    r.x = clamp(r.x + r.ix * k * SPEED * dt, 0.3, COLS - 0.3); r.y = clamp(r.y + r.iy * k * SPEED * dt, 0.3, ROWS - 0.3);
    if (m > 0.1) r.face = Math.atan2(r.iy, r.ix);
    paint(r);
  }
  if (t >= meta.seconds) over = true;
}
export function isOver() { return over; }

export function result() {
  const best = Math.max(0, ...Object.values(painted));
  const scores = Object.fromEntries(players.map((p) => [p.id, best > 0 ? Math.round((painted[p.id] / best) * 100) : 0]));
  return { scores, stats: { painted: { ...painted } } };
}

export function render() {
  if (!canvas) return;
  const { ctx, w, h } = canvas, pad = 70, cell = Math.min((w - pad * 2) / COLS, (h - pad * 2) / ROWS), ox = (w - cell * COLS) / 2, oy = (h - cell * ROWS) / 2 + 20;
  ctx.fillStyle = '#EAD7B8'; ctx.fillRect(0, 0, w, h);
  ctx.save(); ctx.shadowColor = 'rgba(90,60,30,.35)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10; ctx.fillStyle = '#FFF9EE'; ctx.fillRect(ox - 10, oy - 10, cell * COLS + 20, cell * ROWS + 20); ctx.restore();
  const colorOf = Object.fromEntries(players.map((p) => [p.id, p.color]));
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const id = grid[r * COLS + c];
    ctx.fillStyle = id ? colorOf[id] : ((r + c) % 2 ? '#F6E9D0' : '#FBF1DE');
    ctx.fillRect(ox + c * cell + 1, oy + r * cell + 1, cell - 2, cell - 2);
  }
  for (const r of rollers) {
    const px = ox + r.x * cell, py = oy + r.y * cell;
    ctx.save(); ctx.translate(px, py); ctx.rotate(r.face);
    ctx.fillStyle = 'rgba(40,30,20,.25)'; ctx.beginPath(); ctx.ellipse(0, cell * 0.28, cell * 0.4, cell * 0.16, 0, 0, 7); ctx.fill();
    ctx.fillStyle = r.color; ctx.strokeStyle = '#2A2437'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, cell * 0.36, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(cell * 0.06, -cell * 0.2, cell * 0.2, cell * 0.4); ctx.restore();
    ctx.font = '600 24px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#2A2437'; ctx.fillText(r.name, px, py - cell * 0.5);
  }
  setHud(host.root, players, meta.seconds - t, (p) => ` ${painted[p.id]}`);
}
