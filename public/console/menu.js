// Home menu: one hero (the featured game), one row of games and one smaller row of apps.
// Games sit in folders (Arcade, Party Games, Camera): a game's .game.json says `"folder": "arcade"`, folders.json says how the
// folder looks, and a folder opens as its own screen (B = back). "Continue" is the last game played.
// Everything focusable carries data-focus: the D-pad moves between them by position (spatial navigation), the pointer
// focuses what it hovers, A opens the focused tile (main.js decides what A does).

const HERO = 'turbo-karts';
const APP_ORDER = ['weather', 'timer', 'news', 'music', 'photos', 'present', 'video', 'settings'];
const FOLDER_ORDER = ['arcade', 'party', 'camera'];
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
let gsap = null; // loaded on the side: the menu must work even if the animation library doesn't
import('gsap').then((m) => { gsap = m.gsap; }).catch(() => {});

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rank = (list, id) => (list.indexOf(id) < 0 ? list.length : list.indexOf(id));

export function createMenu({ hero, games, appsRow, grid, clock, date, crumb, apps, folders = {}, icons = [], taglines = {}, bestOf = () => '', lastPlayed = () => null, onFocusChange }) {
  const byId = (id) => apps.find((a) => a.id === id);
  const inFolder = (id) => apps.filter((a) => a.folder === id);
  const liveFolders = () => Object.keys(folders).filter((id) => inFolder(id).length);
  const have = new Set(icons);
  const root = hero.closest('.menu');
  let view = null;      // null = home, or the id of the open folder
  let focusEl = null;
  const homeFocus = {}; // where the focus was on the home screen (restored by B)

  // An icon: its rendered diorama if there is one (public/assets/icons), else the app's own little SVG
  const iconOf = (it) => {
    const id = it.isFolder ? `folder-${it.id}` : it.id;
    if (have.has(id)) return `<img src="/assets/icons/${id}.png" alt="" draggable="false">`;
    return /^(\/|https?:)/.test(it.icon || '') ? `<img src="${it.icon}" alt="">` : it.icon || '';
  };
  const mark = (el, it, key) => {
    el.dataset.focus = key;
    el.dataset.tile = '';
    el._entry = it;
    el.style.setProperty('--tile', it.color);
    return el;
  };
  const tile = (it, key, cls = '', label = it.title) => mark(Object.assign(document.createElement('div'), {
    className: `tile ui-tile ui-focus ${cls}`,
    innerHTML: `<div class="plate">${iconOf(it)}</div><div class="name">${esc(label)}</div>`,
  }), it, key);
  const folderEntry = (id) => ({ isFolder: true, id, title: folders[id].title, color: folders[id].color, icon: folders[id].icon });

  // The hero: the featured game, big title, one line, a Play button and the best result
  function heroCard(app) {
    const best = bestOf(app.id);
    return mark(Object.assign(document.createElement('div'), {
      className: 'hero-card ui-focus',
      innerHTML: `<p class="hero-eyebrow">Featured game</p><h1 class="hero-title">${esc(app.title)}</h1>
        <p class="hero-tag">${esc(taglines[app.id] || '')}</p>
        <div class="hero-actions"><span class="hero-play"><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg>Play</span>
        <span class="hero-best">${esc(best || 'No record yet: set the first one')}</span></div>`,
    }), app, app.id);
  }

  function renderHome() {
    const h = byId(HERO);
    hero.replaceChildren(...(h ? [heroCard(h)] : []));
    const row = [];
    const last = lastPlayed();
    const lastApp = last && last !== HERO && byId(last);
    if (lastApp && lastApp.id !== 'settings') {
      const t = tile(lastApp, `continue:${lastApp.id}`, 'wide continue');
      t.querySelector('.plate').insertAdjacentHTML('beforeend', '<span class="badge">Continue</span>');
      row.push(t);
    }
    // loose games that are neither the hero nor an app still come first (Game Night) in the games row
    for (const a of apps) if (a.id !== HERO && !a.folder && !APP_ORDER.includes(a.id)) row.push(tile(a, a.id, 'wide'));
    const sorted = liveFolders().sort((a, b) => rank(FOLDER_ORDER, a) - rank(FOLDER_ORDER, b));
    for (const id of sorted) row.push(tile(folderEntry(id), `folder:${id}`, 'wide'));
    games.replaceChildren(...row);
    const small = apps.filter((a) => APP_ORDER.includes(a.id) && !a.folder).sort((a, b) => rank(APP_ORDER, a.id) - rank(APP_ORDER, b.id));
    appsRow.replaceChildren(...small.map((a) => tile(a, a.id, 'small')));
  }
  function render() {
    root.classList.toggle('in-folder', !!view);
    crumb.hidden = !view;
    crumb.textContent = view ? folders[view].title : '';
    if (view) {
      for (const c of [hero, games, appsRow]) c.replaceChildren();
      grid.replaceChildren(...inFolder(view).map((a) => tile(a, `${view}:${a.id}`)));
    }
    else { grid.replaceChildren(); renderHome(); }
  }

  // ---- focus ----
  const containers = () => (view ? [grid] : [hero, games, appsRow]);
  const visible = () => containers().flatMap((c) => [...c.querySelectorAll('[data-focus]')]).filter((el) => el.offsetParent !== null);
  function setFocus(el, silent = false) {
    if (!el || el === focusEl) return;
    focusEl?.classList.remove('focused', 'is-focus');
    focusEl = el;
    el.classList.add('focused', 'is-focus');
    el.scrollIntoView?.({ block: 'nearest', behavior: 'instant' }); // (a long folder scrolls to the focused tile)
    onFocusChange?.(Math.max(0, visible().indexOf(el)) % 4, el._entry, el, silent); // the column: each one sounds a bit different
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
  setFocus(hero.querySelector('[data-focus]') || visible()[0], true);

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
    gsap.fromTo(nodes, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.38, ease: 'power3.out', stagger: 0.03, clearProps: 'transform,opacity', overwrite: true });
  }
  const firstFocus = () => (view ? grid : hero).querySelector('[data-focus]') || visible()[0];

  return {
    hover(el) {
      const t = el?.closest?.('[data-focus]');
      if (t && root.contains(t)) setFocus(t);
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
      setFocus(firstFocus(), true);
      animateIn([...grid.children]);
    },
    // B: close the open folder (true = it was open)
    back() {
      if (!view) return false;
      const left = view;
      view = null;
      render();
      setFocus(root.querySelector(`[data-focus="${CSS.escape(homeFocus.key || `folder:${left}`)}"]`) || firstFocus(), true);
      animateIn(visible());
      return true;
    },
    // Rebuild the home after a game (Continue and the best result change)
    refresh() {
      if (view) return;
      const key = focusEl?.dataset.focus;
      render();
      focusEl = null;
      setFocus(root.querySelector(`[data-focus="${CSS.escape(key || '')}"]`) || firstFocus(), true);
    },
    // A landed: the tile squashes briefly (the game then zooms out of it)
    press() {
      if (!focusEl) return;
      if (gsap && !REDUCED) gsap.fromTo(focusEl, { scale: 1.03 }, { scale: 0.96, duration: 0.09, yoyo: true, repeat: 1, ease: 'power2.out', clearProps: 'transform' });
      else { const el = focusEl; el.classList.add('pressed'); setTimeout(() => el.classList.remove('pressed'), 110); }
    },
    // The menu appears (after pairing / coming back): the rows rise in
    enter() { animateIn(visible()); },
  };
}
