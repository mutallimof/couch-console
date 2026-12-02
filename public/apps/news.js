// News: a card feed. A lead story (big photo, big headline) and a list of cards beside it, each with a photo, a headline and chips
// for the source and how long ago. Category chips on top. The server fetches the free public feeds (BBC News, DW, Tagesschau; set the
// sources and the language in Settings -> News); this screen only shows the headline, a teaser and the link, never a full article.
//   ▲ ▼ ◀ ▶ = move over the stories (▲ from the first one goes to the category chips, then ◀ ▶ change the category)
//   A = open the story (big picture, summary and a QR code to read it on your phone; ◀ ▶ = other stories) · B = back
import { getNewsPrefs } from '../console/news-prefs.js';
import { smartCover } from '../shared/smart-crop.js';

const ICON = `<svg viewBox="0 0 48 48" width="64" height="64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
  <rect x="6" y="8" width="30" height="32" rx="4"/><path d="M36 16h6v20a4 4 0 0 1-4 4H12M13 16h16M13 23h16M13 30h9"/></svg>`;
const REFRESH_MS = 5 * 60 * 1000; // the screen asks the server again (the server itself asks the sources every 10 minutes)
const MAX_CARDS = 20;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ago = (at) => {
  if (!at) return '';
  const m = Math.max(0, Math.round((Date.now() - at) / 60000));
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};
const img = (u) => (u ? `/api/news/image?u=${encodeURIComponent(u)}` : '');

let api, root, tab = 'top', cats = [], items = [], sel = 0, area = 'feed', errors = [], loaded = false;
let refresh = 0, fetchToken = 0;
let lastCard = 1; // the card you were on when you went left to the lead story

const allTabs = () => cats.map((c) => [c.id, c.label]);

async function load() {
  const my = ++fetchToken, p = getNewsPrefs();
  try {
    const res = await fetch(`/api/news?sources=${p.sources.join(',')}&lang=${p.lang}&category=${tab}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (my !== fetchToken || !root) return;
    cats = data.categories?.length ? data.categories : cats;
    const keep = items[sel]?.id;
    items = (data.items || []).slice(0, MAX_CARDS + 1); errors = data.errors || [];
    sel = Math.max(0, items.findIndex((i) => i.id === keep));
  } catch {
    if (my !== fetchToken || !root) return;
    errors = [{ error: 'offline' }];
  }
  loaded = true;
  render();
}

function setTab(id, silent = false) {
  if (id === tab) return;
  tab = id; sel = 0; items = []; loaded = false; errors = [];
  if (!silent) api.sound.play('hover');
  render();
  load();
}

const photo = (it) => (it.image ? `<img src="${esc(img(it.image))}" alt="" data-smart>` : '<span class="nw-nophoto" aria-hidden="true">📰</span>');
const chips = (it, withCat = false) => `<span class="nw-chips"><span class="nw-chip src">${esc(it.sourceName)}</span><span class="nw-chip">${esc(ago(it.at))}</span>${withCat ? `<span class="nw-chip cat">${esc(allTabs().find(([id]) => id === it.category)?.[1] || '')}</span>` : ''}</span>`;

function render() {
  if (!root) return;
  const tabs = allTabs().map(([id, label]) => `<button type="button" class="nw-tab ui-focus${id === tab ? ' on' : ''}" data-ui data-tab="${esc(id)}">${esc(label)}</button>`).join('');
  let body;
  if (!loaded) body = '<div class="nw-empty"><div class="nw-spinner"></div><p>Getting the latest news…</p></div>';
  else if (!items.length) body = `<div class="nw-empty"><div class="nw-big">📡</div><h2>${errors.length ? 'No news right now' : 'Nothing here yet'}</h2><p>${errors.length ? 'The internet seems to be away. We keep trying: the headlines come back by themselves.' : 'There are no stories in this category. Try another tab.'}</p></div>`;
  else {
    const [lead, ...rest] = items;
    body = `<div class="nw-feed">
      <article class="nw-lead ui-focus" data-story="0" data-ui><div class="nw-lead-photo">${photo(lead)}</div>
        <div class="nw-lead-text">${chips(lead, true)}<h2>${esc(lead.title)}</h2></div></article>
      <div class="nw-list">${rest.map((it, i) => `<article class="nw-card ui-focus" data-story="${i + 1}" data-ui><div class="nw-thumb">${photo(it)}</div>
        <div class="nw-card-text"><h3>${esc(it.title)}</h3>${chips(it)}</div></article>`).join('')}</div></div>`;
  }
  root.innerHTML = `<header class="app-head nw-head"><h1>News</h1>${errors.some((e) => e.stale) ? '<span class="chip nw-offline">Offline: older stories</span>' : ''}
      <p class="app-hints"><span><kbd>◀</kbd><kbd>▶</kbd><kbd>▲</kbd><kbd>▼</kbd> Choose</span><span><kbd>A</kbd> Open</span><span><kbd>B</kbd> Back</span></p>
      <nav class="nw-tabs" aria-label="News categories">${tabs}</nav></header>${body}`;
  smartCover(root);
  focusUpdate();
}

function focusUpdate() {
  if (!root) return;
  root.querySelectorAll('.nw-tab').forEach((t) => t.classList.toggle('focused', area === 'tabs' && t.dataset.tab === tab));
  root.querySelectorAll('[data-story]').forEach((c) => c.classList.toggle('focused', area === 'feed' && Number(c.dataset.story) === sel));
  root.querySelector('.nw-card.focused')?.scrollIntoView?.({ block: 'nearest', behavior: 'instant' });
  root.querySelector('.nw-tab.on')?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
}

// The reader: one story big. ◀ ▶ = the previous / next story, A or B = close
function openReader() {
  const it = items[sel];
  if (!it) return;
  area = 'reader';
  let r = root.querySelector('.nw-reader');
  if (!r) { r = document.createElement('section'); r.className = 'nw-reader'; root.append(r); }
  r.innerHTML = `<figure class="nw-reader-photo">${photo(it)}</figure>
    <div class="nw-reader-text">${chips(it, true)}<h2>${esc(it.title)}</h2>${it.summary ? `<p>${esc(it.summary)}</p>` : ''}
      <div class="nw-qr"><img src="/api/qr.svg?text=${encodeURIComponent(it.url)}" alt="QR code for the full story"><span><b>Read it on your phone</b>Scan the code to open the full story.</span></div>
      <p class="app-hints"><span><kbd>◀</kbd><kbd>▶</kbd> Other stories</span><span><kbd>A</kbd><kbd>B</kbd> Close</span></p></div>`;
  smartCover(r);
}
function closeReader() { root.querySelector('.nw-reader')?.remove(); area = 'feed'; focusUpdate(); }

function move(button) {
  const n = items.length;
  if (!n) return;
  const first = sel === 0;
  if (button === 'DOWN') { if (first) sel = Math.min(1, n - 1); else sel = Math.min(n - 1, sel + 1); }
  else if (button === 'UP') { if (first || sel === 1) { area = 'tabs'; return focusUpdate(); } sel -= 1; }
  else if (button === 'LEFT') { if (!first) { lastCard = sel; sel = 0; } }
  else if (button === 'RIGHT') { if (first && n > 1) sel = Math.min(lastCard, n - 1); }
  api.sound.play('hover');
  focusUpdate();
}

function onButton({ button, state }) {
  if (state !== 'down') return;
  if (area === 'reader') {
    if (button === 'A' || button === 'B') return closeReader();
    if (button === 'LEFT' || button === 'RIGHT') { sel = (sel + (button === 'RIGHT' ? 1 : items.length - 1)) % items.length; api.sound.play('hover'); openReader(); }
    return;
  }
  if (button === 'B') return api.exit();
  const tabs = allTabs(), at = Math.max(0, tabs.findIndex(([id]) => id === tab));
  if (button === 'PLUS') return setTab(tabs[(at + 1) % tabs.length][0]);
  if (button === 'MINUS') return setTab(tabs[(at + tabs.length - 1) % tabs.length][0]);
  if (area === 'tabs') {
    if (button === 'LEFT' || button === 'RIGHT') setTab(tabs[(at + (button === 'RIGHT' ? 1 : tabs.length - 1)) % tabs.length][0]);
    else if (button === 'DOWN' || button === 'A') { area = 'feed'; focusUpdate(); }
    return;
  }
  if (button === 'A') { if (items.length) { api.sound.play('select'); openReader(); } return; }
  move(button);
}

export default {
  id: 'news',
  title: 'News',
  color: '#C92A2A',
  icon: ICON,
  minPlayers: 1,
  maxPlayers: 1,
  mount(container, gameApi) {
    api = gameApi;
    tab = 'top'; sel = 0; items = []; cats = [{ id: 'top', label: 'Top' }]; area = 'feed'; errors = []; loaded = false; lastCard = 1;
    root = document.createElement('div');
    root.className = 'channel news';
    container.append(root);
    root.addEventListener('click', (ev) => {
      const t = ev.target.closest?.('[data-tab]'), c = ev.target.closest?.('[data-story]');
      if (t) { area = 'feed'; setTab(t.dataset.tab); } else if (c && area === 'feed') { sel = Number(c.dataset.story); openReader(); }
    });
    api.onButton(onButton);
    api.actions([{ key: 'B', label: '‹ Back' }, { key: 'LEFT', label: '◀' }, { key: 'RIGHT', label: '▶' }, { key: 'UP', label: '▲' }, { key: 'DOWN', label: '▼' }, { key: 'A', label: 'Open' }]);
    render();
    load();
    refresh = setInterval(load, REFRESH_MS);
  },
  unmount() {
    clearInterval(refresh); fetchToken++;
    root?.remove();
    api = root = null;
  },
};
