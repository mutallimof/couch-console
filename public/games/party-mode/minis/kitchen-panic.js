// Kitchen Panic (2 to 4 players, co-op): you are a team of chefs. Orders pile up, the clock runs, and everyone shares one score.
// Phone: 'stick' + an action button ({ t: 'move', x, y } and { t: 'act' }). Fetch ingredients from the crates, chop cheese and tomato on the board,
// toast bread on the grill, put ready food on the plate, carry the plate to the window. Burnt toast goes in the bin.
import { clamp, makeCanvas, setHud, esc } from './util.js';

export const meta = {
  id: 'kitchen-panic', title: 'Kitchen Panic', how: 'Team up! Fetch, chop, toast, plate and serve the orders in time.',
  minPlayers: 2, maxPlayers: 4, seconds: 70, awards: [{ id: 'chef', title: 'Head chef', stat: 'served' }],
};

export const W = 11, H = 6, REACH = 1.35, SPEED = 3.2;
export const RECIPES = [
  { name: 'Toast', items: ['toast'] }, { name: 'Cheese toast', items: ['toast', 'cheese'] },
  { name: 'Salad', items: ['tomato', 'cheese'] }, { name: 'Big toast', items: ['toast', 'cheese', 'tomato'] },
];
export const STATIONS = {
  bread: { x: 1.8, y: 0.6, label: 'Bread', icon: '🍞', kind: 'crate', item: 'bread' }, cheese: { x: 4.4, y: 0.6, label: 'Cheese', icon: '🧀', kind: 'crate', item: 'cheese' },
  tomato: { x: 7.0, y: 0.6, label: 'Tomato', icon: '🍅', kind: 'crate', item: 'tomato' }, board: { x: 0.7, y: 3.0, label: 'Board', icon: '🔪', kind: 'board' },
  grill: { x: 10.2, y: 3.0, label: 'Grill', icon: '🔥', kind: 'grill' }, plate: { x: 4.2, y: 5.3, label: 'Plate', icon: '🍽️', kind: 'plate' },
  window: { x: 8.4, y: 5.3, label: 'Window', icon: '🛎️', kind: 'window' }, bin: { x: 0.8, y: 5.3, label: 'Bin', icon: '🗑️', kind: 'bin' },
};
const CHOP = 2.6, TOAST = 3.4, BURN = 9;
let host, players, chefs, orders, board, grill, plate, t, over, score, served, spawnAt, nextId, canvas, popups, expired;

export function init(list, h) {
  host = h; players = list; t = 0; over = false; score = 0; served = Object.fromEntries(list.map((p) => [p.id, 0])); expired = 0; popups = [];
  const spots = [[5.2, 2.6], [6.4, 2.6], [5.8, 3.4], [4.8, 3.4]];
  chefs = list.map((p, i) => ({ id: p.id, color: p.color, name: p.name, x: spots[i % 4][0], y: spots[i % 4][1], ix: 0, iy: 0, hold: null, face: 1 }));
  orders = []; board = null; grill = null; plate = []; spawnAt = 1.5; nextId = 1;
  for (const p of list) host.send(p.id, { kind: 'stick', hint: 'Move', action: 'Grab / drop' });
  canvas = makeCanvas(host.root);
}

export function onInput(id, msg) {
  const c = chefs?.find((x) => x.id === id);
  if (!c || over) return;
  if (msg.t === 'move') { c.ix = clamp(Number(msg.x) || 0, -1, 1); c.iy = clamp(Number(msg.y) || 0, -1, 1); }
  else if (msg.t === 'act') act(c);
}

const near = (c) => {
  let best = null, bd = REACH;
  for (const [key, s] of Object.entries(STATIONS)) { const d = Math.hypot(s.x - c.x, s.y - c.y); if (d < bd) { bd = d; best = key; } }
  return best;
};

const sameSet = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

function act(c) {
  const key = near(c);
  if (!key) return;
  const s = STATIONS[key], held = c.hold;
  if (s.kind === 'crate') { if (!held) c.hold = { item: s.item, state: 'raw' }; }
  else if (s.kind === 'board') {
    if (held?.item && held.state === 'raw' && held.item !== 'bread' && !board) { board = { item: held.item, t: 0 }; c.hold = null; }
    else if (!held && board?.done) { c.hold = { item: board.item, state: 'ready' }; board = null; }
  } else if (s.kind === 'grill') {
    if (held?.item === 'bread' && held.state === 'raw' && !grill) { grill = { t: 0 }; c.hold = null; }
    else if (!held && grill && grill.t >= TOAST) { c.hold = { item: grill.t >= BURN ? 'burnt' : 'toast', state: grill.t >= BURN ? 'burnt' : 'ready' }; grill = null; }
  } else if (s.kind === 'plate') {
    if (held?.state === 'ready' && plate.length < 3 && !plate.includes(held.item)) { plate.push(held.item); c.hold = null; }
    else if (!held && plate.length) { c.hold = { plate: [...plate] }; plate = []; }
  } else if (s.kind === 'window') {
    if (held?.plate) deliver(c);
  } else if (s.kind === 'bin') {
    if (held) { c.hold = null; if (held.plate || held.state === 'burnt') host.sound?.play?.('wall'); }
  }
}

function deliver(c) {
  const items = c.hold.plate;
  const i = orders.findIndex((o) => sameSet(o.items, items));
  c.hold = null;
  if (i < 0) { score -= 5; popups.push({ x: STATIONS.window.x, y: STATIONS.window.y - 0.6, text: 'Wrong order! −5', life: 1.4 }); host.sound?.play?.('wall'); return; }
  const o = orders[i];
  orders.splice(i, 1);
  const bonus = Math.round((o.left / o.patience) * 10);
  score += 20 + bonus; served[c.id] += 1;
  popups.push({ x: STATIONS.window.x, y: STATIONS.window.y - 0.6, text: `+${20 + bonus}`, life: 1.4 });
  host.sound?.play?.('point');
}

export function update(dt) {
  if (over) return;
  t += dt;
  for (const c of chefs) {
    const m = Math.hypot(c.ix, c.iy), k = m > 1 ? 1 / m : 1;
    c.x = clamp(c.x + c.ix * k * SPEED * dt, 0.4, W - 0.4); c.y = clamp(c.y + c.iy * k * SPEED * dt, 0.5, H - 0.4);
    if (Math.abs(c.ix) > 0.2) c.face = Math.sign(c.ix);
  }
  // chefs don't stand on top of each other
  for (let i = 0; i < chefs.length; i++) for (let j = i + 1; j < chefs.length; j++) {
    const a = chefs[i], b = chefs[j], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (d < 0.7 && d > 1e-6) { const push = (0.7 - d) / 2; a.x -= ((b.x - a.x) / d) * push; a.y -= ((b.y - a.y) / d) * push; b.x += ((b.x - a.x) / d) * push; b.y += ((b.y - a.y) / d) * push; }
  }
  if (board && !board.done) { board.t += dt; if (board.t >= CHOP) board.done = true; }
  if (grill) grill.t += dt;
  // orders: faster and faster, never more than four open (chaos grows slowly)
  spawnAt -= dt;
  if (spawnAt <= 0 && orders.length < 4) {
    const r = RECIPES[Math.floor((host.rng || Math.random)() * RECIPES.length)];
    const patience = clamp(34 - t * 0.12, 22, 34) + (players.length - 2) * 3;
    orders.push({ id: nextId++, name: r.name, items: r.items, left: patience, patience });
    spawnAt = clamp(9 - (t / meta.seconds) * 3.5, 5, 9);
  } else if (spawnAt <= 0) spawnAt = 1;
  for (const o of orders) o.left -= dt;
  const late = orders.filter((o) => o.left <= 0);
  if (late.length) { expired += late.length; score -= 5 * late.length; for (const o of late) popups.push({ x: 5.5, y: 0.2, text: `${o.name} ran out of time −5`, life: 1.6 }); orders = orders.filter((o) => o.left > 0); host.sound?.play?.('wall'); }
  popups = popups.filter((p) => (p.life -= dt) > 0);
  if (t >= meta.seconds) over = true;
}

export function isOver() { return over; }

// A great round (8 orders served, about 200 points) is 100. Everyone on the team gets the same score.
export const TARGET = 160;
export function result() {
  const s = Math.round(clamp(score / TARGET, 0, 1) * 100);
  return { scores: Object.fromEntries(players.map((p) => [p.id, s])), stats: { served: { ...served } } };
}

const ITEM_ICON = { bread: '🍞', cheese: '🧀', tomato: '🍅', toast: '🥪', burnt: '⬛' };
const itemIcon = (h) => (h ? (h.plate ? `🍽️${h.plate.map((i) => ITEM_ICON[i] || '').join('')}` : `${ITEM_ICON[h.item] || '?'}${h.state === 'ready' && h.item !== 'toast' ? '✨' : ''}`) : '');

export function render() {
  if (!canvas) return;
  const { ctx, w, h } = canvas, cell = Math.min((w - 60) / W, (h - 150) / H), ox = (w - cell * W) / 2, oy = 110;
  const px = (x) => ox + x * cell, py = (y) => oy + y * cell;
  ctx.fillStyle = '#EAD7B8'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#FFF6E8'; ctx.fillRect(ox - 8, oy - 8, cell * W + 16, cell * H + 16);
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { ctx.fillStyle = (r + c) % 2 ? '#F3E3C6' : '#F8EBD3'; ctx.fillRect(ox + c * cell, oy + r * cell, cell, cell); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [key, s] of Object.entries(STATIONS)) {
    ctx.fillStyle = s.kind === 'crate' ? '#D9A066' : s.kind === 'window' ? '#7DBE5A' : s.kind === 'bin' ? '#9AA0AE' : s.kind === 'grill' ? '#E8590C' : s.kind === 'board' ? '#C9A57A' : '#FFFDF8';
    ctx.strokeStyle = '#2A2437'; ctx.lineWidth = 4; const bw = cell * 1.5, bh = cell * 0.95;
    ctx.beginPath(); ctx.roundRect?.(px(s.x) - bw / 2, py(s.y) - bh / 2, bw, bh, 14); if (!ctx.roundRect) ctx.rect(px(s.x) - bw / 2, py(s.y) - bh / 2, bw, bh); ctx.fill(); ctx.stroke();
    ctx.font = `${cell * 0.5}px sans-serif`; ctx.fillStyle = '#000'; ctx.fillText(s.icon, px(s.x), py(s.y) - cell * 0.05);
    ctx.font = `600 ${Math.max(16, cell * 0.2)}px Fredoka, sans-serif`; ctx.fillStyle = '#2A2437'; ctx.fillText(s.label, px(s.x), py(s.y) + bh / 2 + cell * 0.14);
    void key;
  }
  // what is on the board, the grill and the counter plate
  ctx.font = `${cell * 0.4}px sans-serif`;
  if (board) { ctx.fillText(board.done ? `${ITEM_ICON[board.item]}✨` : `${ITEM_ICON[board.item]}`, px(STATIONS.board.x), py(STATIONS.board.y) + cell * 0.55); if (!board.done) { ctx.fillStyle = '#7DBE5A'; ctx.fillRect(px(STATIONS.board.x) - cell * 0.6, py(STATIONS.board.y) + cell * 0.75, cell * 1.2 * (board.t / CHOP), 8); } }
  if (grill) { const burn = grill.t >= BURN; ctx.fillText(burn ? '⬛' : grill.t >= TOAST ? '🥪' : '🍞', px(STATIONS.grill.x), py(STATIONS.grill.y) + cell * 0.55); ctx.fillStyle = burn ? '#C23B2E' : grill.t >= TOAST ? '#FFC93C' : '#7DBE5A'; ctx.fillRect(px(STATIONS.grill.x) - cell * 0.6, py(STATIONS.grill.y) + cell * 0.75, cell * 1.2 * clamp(grill.t / (grill.t >= TOAST ? BURN : TOAST), 0, 1), 8); }
  if (plate.length) ctx.fillText(plate.map((i) => ITEM_ICON[i]).join(''), px(STATIONS.plate.x), py(STATIONS.plate.y) - cell * 0.6);
  // chefs
  for (const c of chefs) {
    ctx.fillStyle = 'rgba(40,30,20,.25)'; ctx.beginPath(); ctx.ellipse(px(c.x), py(c.y) + cell * 0.32, cell * 0.32, cell * 0.12, 0, 0, 7); ctx.fill();
    ctx.fillStyle = c.color; ctx.strokeStyle = '#2A2437'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(px(c.x), py(c.y), cell * 0.3, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(px(c.x) - cell * 0.2, py(c.y) - cell * 0.5, cell * 0.4, cell * 0.2);
    ctx.font = `${cell * 0.38}px sans-serif`; ctx.fillStyle = '#000'; if (c.hold) ctx.fillText(itemIcon(c.hold), px(c.x) + c.face * cell * 0.1, py(c.y) - cell * 0.62);
    ctx.font = `600 ${Math.max(16, cell * 0.2)}px Fredoka, sans-serif`; ctx.fillStyle = '#2A2437'; ctx.fillText(c.name, px(c.x), py(c.y) + cell * 0.5);
  }
  // order tickets along the top
  orders.forEach((o, i) => {
    const x = 40 + i * 300, y = 14, wid = 280, hh = 78, frac = clamp(o.left / o.patience, 0, 1);
    ctx.fillStyle = '#FFFDF8'; ctx.strokeStyle = frac < 0.3 ? '#C23B2E' : '#2A2437'; ctx.lineWidth = 4; ctx.beginPath(); ctx.rect(x, y, wid, hh); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'left'; ctx.font = '600 24px Fredoka, sans-serif'; ctx.fillStyle = '#2A2437'; ctx.fillText(o.name, x + 12, y + 22);
    ctx.font = '26px sans-serif'; ctx.fillText(o.items.map((it) => ITEM_ICON[it]).join(' '), x + 12, y + 52);
    ctx.fillStyle = frac < 0.3 ? '#C23B2E' : frac < 0.6 ? '#FFC93C' : '#7DBE5A'; ctx.fillRect(x, y + hh - 8, wid * frac, 8); ctx.textAlign = 'center';
  });
  for (const p of popups) { ctx.font = '600 34px Fredoka, sans-serif'; ctx.fillStyle = p.text.includes('−') ? '#C23B2E' : '#1E9E6A'; ctx.fillText(p.text, px(p.x), py(p.y - (1.6 - p.life) * 0.4)); }
  setHud(host.root, players, meta.seconds - t, (p) => ` ${served[p.id]}🍽️`);
  void esc;
}

export const _state = () => ({ score, orders: [...orders], plate: [...plate], chefs, served: { ...served } });
