// Home menu (Toybox): ONE huge "Play" card (game night = Party Mode), two big doors (Race = Turbo Karts, Party = every single
// game, as a folder) and a small dock of apps below. A folder opens as its own screen (B = back). Every item is reachable exactly one way.
// Everything focusable carries data-focus; the D-pad moves between them by position (spatial navigation),
// the pointer focuses what it hovers, A opens the focused tile (main.js decides what A does).
// Games sit in folders: a game's .game.json says `"folder": "party"`, folders.json says how the folder looks.
// A folder with no games yet is not shown.

const HERO = 'party-mode';                        // the huge card ("Play"); without it, Race is the big card
const DOORS = ['turbo-karts', 'folder:party'];    // the two big doors
const LABELS = { 'party-mode': 'Play', 'turbo-karts': 'Race', 'folder:party': 'Party', 'photo-booth': 'Booth', timer: 'Timer' }; // what the home cards say (the game keeps its own title)
const DOCK = ['photos', 'music', 'present', 'photo-booth', 'news', 'weather', 'timer', 'video', 'settings']; // the small dock, in this order
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
let gsap = null; // loaded on the side: the menu must work even if the animation library doesn't
import('gsap').then((m) => { gsap = m.gsap; }).catch(() => {});

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function createMenu({ grid, clock, date, crumb, apps, folders = {}, icons = [], onFocusChange }) {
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
    if (have.has(`${id}.svg`)) return `<img src="/assets/icons/${id}.svg" alt="" draggable="false">`; // (a drawn icon: an SVG file next to the rendered PNGs)
    return /^(\/|https?:)/.test(it.icon || '') ? `<img src="${it.icon}" alt="">` : it.icon || '';
  };
  const tile = (it, key, cls = '', label = '') => {
    const el = document.createElement('div');
    el.className = `tile ui-tile ui-focus ${cls}`;
    el.dataset.focus = key;
    el.dataset.tile = '';
    el._entry = it;
    el.style.setProperty('--tile', it.color);
    el.innerHTML = `<div class="plate">${iconOf(it)}</div><div class="name">${esc(label || it.title)}</div>`;
    return el;
  };
  const folderEntry = (id) => ({ isFolder: true, id, title: folders[id].title, color: folders[id].color, icon: folders[id].icon });

  // The home screen: the big card, the two doors, then the dock (anything unknown goes last)
  function homeEntries() {
    const out = [];
    const hero = byId(HERO) || byId('turbo-karts');
    const entryFor = (key) => (key.startsWith('folder:') ? (liveFolders().includes(key.slice(7)) ? folderEntry(key.slice(7)) : null) : byId(key) || null);
    if (hero) out.push({ it: hero, cls: 'hero', key: hero.id, label: hero.id === 'turbo-karts' ? LABELS['turbo-karts'] : LABELS[HERO] });
    for (const key of DOORS) {
      const it = entryFor(key);
      if (it && it !== hero) out.push({ it, cls: 'door', key, label: LABELS[key] });
    }
    const used = new Set(out.map((o) => o.key));
    const dock = [];
    for (const id of liveFolders()) if (!used.has(`folder:${id}`)) dock.push({ it: folderEntry(id), cls: 'dock-tile', key: `folder:${id}`, rank: 40 });
    for (const a of apps) if (!used.has(a.id) && !a.folder) dock.push({ it: a, cls: 'dock-tile', key: a.id, label: LABELS[a.id], rank: DOCK.indexOf(a.id) < 0 ? 30 : DOCK.indexOf(a.id) });
    dock.sort((x, y) => x.rank - y.rank);
    return [...out, ...dock];
  }

  function render() {
    grid.classList.toggle('in-folder', !!view);
    const list = view ? inFolder(view).map((a) => ({ it: a, key: a.id })) : homeEntries();
    grid.replaceChildren(...list.map(({ it, key, cls, label }) => tile(it, view ? `${view}:${key}` : key, cls || '', label)));
    crumb.hidden = !view;
    crumb.textContent = view ? folders[view].title : '';
    document.querySelector('.menu')?.classList.toggle('in-folder', !!view);
  }

  // ---- focus ----
  const visible = () => [...grid.querySelectorAll('[data-focus]')].filter((el) => el.offsetParent !== null);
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

  render();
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
      if (t && grid.contains(t)) setFocus(t);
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
