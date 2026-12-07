// Home menu (dashboard): one hero (the featured game), a row of game cards and a row of app pills. Everything focusable
// carries data-focus: the D-pad moves between them by position (spatial navigation), the pointer focuses what it hovers,
// A opens the focused item (main.js decides what A does). The art of a card is its picture in assets/home/<id>.jpg.

const HERO = 'turbo-karts';
const APP_ORDER = ['photos', 'music', 'present', 'video', 'settings'];
const GAME_ORDER = ['party-mode', 'bowling', 'juicy-slash', 'air-hockey', 'tank-combat', 'pool', 'mini-golf', 'blastman'];
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
let gsap = null; // loaded on the side: the menu must work even if the animation library doesn't
import('gsap').then((m) => { gsap = m.gsap; }).catch(() => {});

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rank = (list, id) => (list.indexOf(id) < 0 ? list.length : list.indexOf(id));

export function createMenu({ hero, games, appsRow, clock, date, apps, icons = [], art = [], taglines = {}, bestOf = () => '', lastPlayed = () => null, stats = () => ({ played: 0, seconds: 0 }), onFocusChange }) {
  const byId = (id) => apps.find((a) => a.id === id);
  const have = new Set(icons), pics = new Set(art);
  const root = hero.closest('.menu');
  let focusEl = null;

  const mark = (el, it, key) => {
    el.dataset.focus = key;
    el.dataset.tile = '';
    el._entry = it;
    el.style.setProperty('--tile', it.color);
    return el;
  };
  const el = (html, className) => Object.assign(document.createElement('div'), { className, innerHTML: html });
  const players = (n) => (n > 1 ? `1–${n} players` : '1 player');

  // The hero: the featured game, big title, one line, a Play button and the best result
  function heroCard(app) {
    const best = bestOf(app.id);
    return mark(el(`<img class="hero-art" src="/assets/home/${app.id}.jpg" alt="" draggable="false">
        <div class="hero-text"><p class="hero-chips"><span>Featured</span><span>${players(app.maxPlayers || 4)}</span></p>
        <h1 class="hero-title">${esc(app.title)}</h1>
        <p class="hero-tag">${esc(taglines[app.id] || '')}</p>
        <div class="hero-actions"><span class="hero-play"><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg>Play</span>
        <span class="hero-best">${esc(best || 'No record yet')}</span></div></div>`, 'hero-card ui-focus'), app, app.id);
  }
  // A game card: its picture with the name and the number of players on a dark strip
  const gameCard = (a, key) => mark(el(`${pics.has(a.id) ? `<img src="/assets/home/${a.id}.jpg" alt="" draggable="false" loading="lazy">` : ''}
    <div class="meta"><b>${esc(a.title)}</b><span>${players(a.maxPlayers || 1)}</span></div>`, 'gcard ui-focus'), a, key);
  // An app pill: a round icon and the name
  const appPill = (a) => mark(el(`<span class="pill-icon">${have.has(a.id) ? `<img src="/assets/icons/${a.id}.png" alt="" draggable="false">` : /^(\/|https?:)/.test(a.icon || '') ? `<img src="${a.icon}" alt="">` : a.icon || ''}</span><b>${esc(a.title)}</b>`, 'pill ui-focus'), a, a.id);

  function renderHome() {
    const h = byId(HERO);
    hero.replaceChildren(...(h ? [heroCard(h)] : []));
    const list = apps.filter((a) => a.id !== HERO && !APP_ORDER.includes(a.id)).sort((a, b) => rank(GAME_ORDER, a.id) - rank(GAME_ORDER, b.id));
    const last = lastPlayed();
    if (last && last !== HERO) list.sort((a, b) => (a.id === last ? -1 : b.id === last ? 1 : 0)); // the last game played comes first
    games.replaceChildren(...list.map((a) => {
      const c = gameCard(a, a.id);
      if (a.id === last) c.insertAdjacentHTML('afterbegin', '<span class="badge">Continue</span>');
      return c;
    }));
    appsRow.replaceChildren(...apps.filter((a) => APP_ORDER.includes(a.id)).sort((a, b) => rank(APP_ORDER, a.id) - rank(APP_ORDER, b.id)).map(appPill));
  }
  const render = renderHome;

  // ---- focus ----
  const containers = () => [hero, games, appsRow];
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

  function renderStats() {
    const s = stats(), m = Math.floor(s.seconds / 60);
    $id('stat-time').textContent = m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m} min`;
    $id('stat-played').textContent = s.played;
    $id('stat-best').textContent = bestOf(HERO) || '—';
  }
  const $id = (id) => document.getElementById(id);
  render();
  renderStats();
  setFocus(hero.querySelector('[data-focus]') || visible()[0], true);

  // ---- clock ----
  function tickClock() {
    const now = new Date();
    const h = now.getHours(), part = h < 5 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
    const who = document.querySelector('.bar-players .pawn.on b')?.textContent;
    $id('greeting').textContent = `Good ${part}${who ? `, ${who}` : ''}`;
    clock.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    date.textContent = now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
  }
  tickClock();
  setInterval(tickClock, 1000);

  function animateIn(nodes) {
    if (!gsap || REDUCED || !nodes.length) return;
    gsap.fromTo(nodes, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.38, ease: 'power3.out', stagger: 0.03, clearProps: 'transform,opacity', overwrite: true });
  }
  const firstFocus = () => hero.querySelector('[data-focus]') || visible()[0];

  return {
    hover(el) {
      const t = el?.closest?.('[data-focus]');
      if (t && root.contains(t)) setFocus(t);
    },
    move(dir) { const next = nearest(dir); if (next) setFocus(next); },
    // A: a game, or { isFolder }
    focusedApp: () => focusEl?._entry,
    focusedTile: () => focusEl,
    inFolder: () => false,
    back: () => false,
    // Rebuild the home after a game (Continue and the best result change)
    refresh() {
      const key = focusEl?.dataset.focus;
      render(); renderStats();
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
