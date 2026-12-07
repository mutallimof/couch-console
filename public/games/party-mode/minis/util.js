// Small helpers the mini-games share. No DOM at import time (the tests load these in Node).
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;

export function shuffle(rng, list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const pick = (rng, list) => list[Math.floor(rng() * list.length)];

// A small seeded random generator (so a test can replay a round exactly)
export function seeded(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Normalise raw numbers to scores 0..100 (the best gets 100; all zero = all zero)
export function toScores(raw, ids) {
  const best = Math.max(0, ...ids.map((i) => raw[i] || 0));
  return Object.fromEntries(ids.map((i) => [i, best > 0 ? Math.round(clamp((raw[i] || 0) / best, 0, 1) * 100) : 0]));
}

// A canvas that fills the TV element (Toybox look: cream paper, soft shadows). Returns null in Node (no DOM).
export function makeCanvas(root, w = 1280, h = 720) {
  if (!root || typeof document === 'undefined') return null;
  root.innerHTML = '';
  const c = document.createElement('canvas');
  c.width = w; c.height = h; c.className = 'pm-canvas';
  root.append(c);
  return { canvas: c, ctx: c.getContext('2d'), w, h };
}

// Rounded rectangle path (older browsers lack ctx.roundRect)
export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// The HUD strip every action mini-game shows: the time left and the players' colours/names
export function hudHtml(players, left, extra = (p) => '') {
  return `<div class="pm-hud"><b class="pm-time">${Math.max(0, Math.ceil(left))}</b>${players.map((p) => `<span class="pm-chip" style="--player:${p.color}"><i></i>${esc(p.name)}${extra(p)}</span>`).join('')}</div>`;
}

// Draw (or update) the HUD inside the TV element; the markup is only replaced when it changed
export function setHud(root, players, left, extra) {
  if (!root) return;
  let el = root.querySelector('.pm-hud-slot');
  if (!el) { el = document.createElement('div'); el.className = 'pm-hud-slot'; root.append(el); }
  const html = hudHtml(players, left, extra);
  if (el._html !== html) { el._html = html; el.innerHTML = html; }
}
