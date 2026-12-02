// Home menu: ONE grid of big tiles: Turbo Karts as the large hero, then the folders that
// have games (Arcade, Channels...), the hubs (Photos, Music, Present) and Settings. A folder opens as its own
// screen (B = back). Every item is reachable exactly one way.
// Everything focusable carries data-focus; the D-pad moves between them by position (spatial navigation),
// the pointer focuses what it hovers, A opens the focused tile (main.js decides what A does).
// Games sit in folders: a game's .game.json says `"folder": "arcade"`, folders.json says how the folder looks.
// A folder with no games yet is not shown.

import { avatarSvg } from '../shared/avatar.js';
import { formatLap, sparkPoints } from './stats.js';

const HERO = 'turbo-karts';                       // the large tile
const ORDER = ['arcade', 'party', 'camera', 'channels', 'photos', 'music', 'present', 'settings'];
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
let gsap = null; // loaded on the side: the menu must work even if the animation library doesn't
import('gsap').then((m) => { gsap = m.gsap; }).catch(() => {});

// Character cutouts (pre-rendered by scripts/render-cutouts.mjs): the tile's own pilot stands on its bottom right and rises past its top edge.
// Folders and hubs have a fixed one; games inside a folder get one by a stable hash of their id, so a game always keeps its pilot.
const CAST = ['dash', 'bruno', 'finn', 'mimi', 'hopper', 'blaze', 'rex', 'zap'];
const CUTS = { 'turbo-karts': 'hero-kart', 'folder:arcade': 'zap', 'folder:party': 'mimi', 'folder:camera': 'finn', 'folder:channels': 'hopper', photos: 'blaze', music: 'bruno', present: 'rex', settings: 'dash' };
const cutOf = (it) => CUTS[it.isFolder ? `folder:${it.id}` : it.id] || CAST[[...String(it.id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % CAST.length];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function createMenu({ grid, clock, date, crumb, apps, folders = {}, icons = [], onFocusChange, stats = null, party = null, greeting = null, panel = null }) {
  const area = grid.closest('.home') || grid; // everything the D-pad and the pointer can focus on the home screen: the tiles and the side panel
  const byId = (id) => apps.find((a) => a.id === id);
  const inFolder = (id) => apps.filter((a) => a.folder === id);
  const liveFolders = () => Object.keys(folders).filter((id) => inFolder(id).length);
  const have = new Set(icons);
  let view = null;     // null = home, or the id of the open folder
  let focusEl = null;
  const homeFocus = {}; // where the focus was on the home screen (restored by B)

  // A game's icon: its rendered diorama if there is one (public/assets/icons), else its own little SVG
  const iconOf = (it) => {
    const id = it.isFolder ? `folder-${it.id}` : it.id;
    if (have.has(id)) return `<img src="/assets/icons/${id}.png" alt="" draggable="false">`;
    return /^(\/|https?:)/.test(it.icon || '') ? `<img src="${it.icon}" alt="">` : it.icon || '';
  };
  const tile = (it, key, cls = '') => {
    const el = document.createElement('div');
    el.className = `tile ui-tile ui-focus ${cls}`;
    el.dataset.focus = key;
    el.dataset.tile = '';
    el._entry = it;
    el.style.setProperty('--tile', it.color);
    el.innerHTML = `<div class="plate">${iconOf(it)}</div><div class="cut"><img src="/assets/cutouts/${cutOf(it)}.png" alt="" draggable="false" decoding="async"></div><div class="name">${esc(it.title)}</div>`;
    el.classList.add('has-cut');
    el.querySelector('.cut img').addEventListener('error', () => { el.classList.remove('has-cut'); el.querySelector('.cut')?.remove(); }); // (a missing picture: the tile just looks like a plain one)
    return el;
  };
  const folderEntry = (id) => ({ isFolder: true, id, title: folders[id].title, color: folders[id].color, icon: folders[id].icon });

  // The home grid: hero first, then everything else in a fixed order (unknown folders and games after)
  function homeEntries() {
    const items = [];
    const hero = byId(HERO);
    if (hero) items.push({ it: hero, cls: 'hero', key: hero.id });
    const rest = [];
    for (const id of liveFolders()) rest.push({ it: folderEntry(id), key: `folder:${id}`, rank: ORDER.indexOf(id) < 0 ? 50 : ORDER.indexOf(id) });
    for (const a of apps) if (a.id !== HERO && !a.folder) rest.push({ it: a, key: a.id, rank: ORDER.indexOf(a.id) < 0 ? 60 : ORDER.indexOf(a.id) });
    rest.sort((a, b) => a.rank - b.rank);
    return [...items, ...rest];
  }

  function render() {
    grid.classList.toggle('in-folder', !!view);
    const list = view ? inFolder(view).map((a) => ({ it: a, key: a.id })) : homeEntries();
    grid.replaceChildren(...list.map(({ it, key, cls }) => tile(it, view ? `${view}:${key}` : key, cls || '')));
    crumb.hidden = !view;
    crumb.textContent = view ? folders[view].title : '';
    document.querySelector('.menu')?.classList.toggle('in-folder', !!view);
  }

  // ---- focus ----
  const visible = () => [...area.querySelectorAll('[data-focus]')].filter((el) => el.offsetParent !== null);
  function setFocus(el, silent = false) {
    if (!el || el === focusEl) return;
    focusEl?.classList.remove('focused', 'is-focus');
    focusEl = el;
    el.classList.add('focused', 'is-focus');
    el.scrollIntoView?.({ block: 'nearest', behavior: 'instant' }); // (a long folder scrolls to the focused tile)
    onFocusChange?.(Math.max(0, visible().indexOf(el)) % 4, el._entry, el, silent); // the column: each one sounds a bit different; the entry for the dock and the live preview
  }
  const center = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  function nearest(dir) {
    if (!focusEl) return null;
    const from = focusEl.getBoundingClientRect(), c = center(from);
    let best = null, bestScore = Infinity;
    for (const el of visible()) {
      if (el === focusEl) continue;
      const r = el.getBoundingClientRect(), p = center(r);
      const dx = p.x - c.x, dy = p.y - c.y;
      const ahead = { LEFT: -dx, RIGHT: dx, UP: -dy, DOWN: dy }[dir];
      if (ahead < 8) continue;
      const horizontal = dir === 'LEFT' || dir === 'RIGHT';
      const across = horizontal ? Math.abs(dy) : Math.abs(dx);
      const overlap = horizontal ? Math.min(from.bottom, r.bottom) - Math.max(from.top, r.top) : Math.min(from.right, r.right) - Math.max(from.left, r.left);
      const score = ahead + (overlap > 0 ? across * 0.5 : across * 3);
      if (score < bestScore) { bestScore = score; best = el; }
    }
    return best;
  }


  // ---- greeting banner and the side panel (the profile and real stats) ----
  const hello = () => { const h = new Date().getHours(); return h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
  const person = () => party && (party.personOfPlayer(1) || party.people.find((p) => p.online) || null);
  const faceOf = (p) => (p?.avatar ? avatarSvg(p.avatar, 64) : `<span class="pp-emoji">${esc(p?.emoji || '🙂')}</span>`);
  const spark = (values, flip = false) => {
    if (!values.length) return '<svg class="spark empty" viewBox="0 0 100 28" aria-hidden="true"><line x1="3" y1="14" x2="97" y2="14"/></svg>';
    const pts = sparkPoints(flip ? values.map((v) => -v) : values), last = pts.split(' ').pop().split(',');
    return `<svg class="spark" viewBox="0 0 100 28" aria-hidden="true"><polyline points="${pts}"/><circle class="dot" cx="${last[0]}" cy="${last[1]}" r="3.2"/></svg>`;
  };
  function renderPanel() {
    if (!greeting && !panel) return;
    const fav = byId(stats?.summary().favorite);
    const p = person(), name = p?.name || '', sum = stats?.summary() || { played: 0, today: 0, week: [], bestLap: null, laps: [] };
    if (greeting) {
      greeting.innerHTML = `<div class="gr-text"><h1>${hello()}${name ? `, <b>${esc(name)}</b>` : ''}</h1><p>${sum.today ? `${sum.today} game${sum.today === 1 ? '' : 's'} played today` : p ? 'Ready when you are: pick something to play' : 'Scan the code with your phone to join'}</p></div>`;
    }
    if (panel) {
      const best = sum.bestLap;
      panel.innerHTML = `
        <div class="pp-profile ui-focus ui-glass" data-focus="panel:profile" style="--tile:var(--c-focus)">
          <span class="pp-avatar">${faceOf(p)}</span>
          <span class="pp-who"><b>${esc(name || 'Guest')}</b><small>${p ? (p.online === false ? 'Offline' : p.playerId ? `Player ${p.playerId}` : 'Watching') : 'Nobody here yet'}</small></span>
        </div>
        <div class="pp-stat ui-stat" style="--spark:var(--p3)">
          <span class="label">Games played</span>
          <span class="value">${sum.played}<small>${sum.today ? `${sum.today} today` : 'all time'}</small></span>${spark(sum.played ? sum.week : [])}
        </div>
        <div class="pp-stat ui-stat ui-focus" data-focus="panel:lap" style="--spark:var(--p4);--tile:var(--p4)">
          <span class="label">Best lap${best?.track ? ` · ${esc(best.track)}` : ''}</span>
          <span class="value">${best ? formatLap(best.ms) : '–'}<small>${best ? '' : 'race to set one'}</small></span>${spark(sum.laps, true)}
        </div>
        <div class="pp-stat ui-stat">
          <span class="label">Most played</span>
          <span class="value" style="font-size:1.5rem">${fav ? esc(fav.title) : '–'}<small>${fav ? `${sum.favoriteCount}×` : 'nothing yet'}</small></span>
        </div>
        <p class="pp-note">${p ? 'Change your name and face on your phone' : 'Join with your phone to see your name here'}</p>`;
      const lapApp = byId(HERO), profApp = byId('settings');
      const prof = panel.querySelector('[data-focus="panel:profile"]'), lap = panel.querySelector('[data-focus="panel:lap"]');
      if (prof) prof._entry = profApp || { title: name || 'Guest' };
      if (lap) lap._entry = lapApp || { title: 'Best lap' };
      const keep = focusEl?.dataset?.focus;
      if (keep?.startsWith('panel:')) { const again = panel.querySelector(`[data-focus="${keep}"]`); if (again) { focusEl = again; again.classList.add('focused', 'is-focus'); } }
    }
  }
  stats?.onChange(renderPanel);
  party?.onChange(renderPanel);

  render();
  renderPanel();
  setFocus(grid.querySelector('[data-focus]'), true);

  // ---- clock ----
  function tickClock() {
    const now = new Date();
    clock.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    date.textContent = now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
  }
  tickClock();
  setInterval(tickClock, 1000);

  function animateIn(nodes) {
    if (!gsap || REDUCED || !nodes.length) return;
    gsap.fromTo(nodes, { opacity: 0, y: 18, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.38, ease: 'power3.out', stagger: 0.03, clearProps: 'transform,opacity', overwrite: true });
  }

  return {
    hover(el) {
      const t = el?.closest?.('[data-focus]');
      if (t && area.contains(t)) setFocus(t);
    },
    move(dir) { const next = nearest(dir); if (next) setFocus(next); },
    // A: a game, or { isFolder }
    focusedApp: () => focusEl?._entry,
    focusedTile: () => focusEl,
    inFolder: () => !!view,
    // A on a folder: it opens as its own screen
    openFolder(id) {
      homeFocus.key = focusEl?.dataset.focus;
      view = id;
      render();
      setFocus(grid.querySelector('[data-focus]'), true);
      animateIn([...grid.children]);
    },
    // B: close the open folder (true = it was open)
    back() {
      if (!view) return false;
      const left = view;
      view = null;
      render();
      setFocus(grid.querySelector(`[data-focus="${CSS.escape(homeFocus.key || `folder:${left}`)}"]`) || grid.querySelector('[data-focus]'), true);
      animateIn([...grid.children]);
      return true;
    },
    // A landed: the tile squashes briefly (the game then zooms out of it)
    press() {
      if (!focusEl) return;
      if (gsap && !REDUCED) gsap.fromTo(focusEl, { scale: 1.03 }, { scale: 0.96, duration: 0.09, yoyo: true, repeat: 1, ease: 'power2.out', clearProps: 'transform' });
      else { const el = focusEl; el.classList.add('pressed'); setTimeout(() => el.classList.remove('pressed'), 110); }
    },
    // The menu appears (after pairing / coming back): the tiles rise in
    enter() { animateIn(visible()); },
  };
}
