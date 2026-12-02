// Music: the party's queue on the TV (Phase 45). Friends add YouTube songs from their phones; they play in a fair
// order (everybody gets a turn). The player itself lives in music-player.js and keeps playing when you leave this screen.
//   A = pause / play · PLUS = skip · UP / DOWN = choose a waiting song · MINUS = remove it · LEFT / RIGHT = move it up / down · B = back
// Layout: a big cover (the player), the song, a progress bar and a little equaliser; the queue as cards beside it.
import { party } from '../console/party.js';
import { musicPlayer } from '../console/music-hub.js';
import { guestQrNow, loadGuestQr } from '../console/guest-qr.js';

const ICON = `<svg viewBox="0 0 48 48" width="64" height="64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
  <path d="M18 34V10l22-4v24"/><circle cx="12" cy="34" r="6" fill="#fff"/><circle cx="34" cy="30" r="6" fill="#fff"/>
</svg>`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let api, root, sel = 0, off, note = '', tickId = 0;
const BARS = 28; // the little equaliser: moves while a song plays (a decoration: the audio itself can't be read from the YouTube player)
const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

function render() {
  if (!root) return;
  const { now, queue, paused, skips, skipNeeded } = musicPlayer.state;
  sel = Math.max(0, Math.min(sel, queue.length - 1));
  const qr = guestQrNow('music');
  root.dataset.state = !now ? 'idle' : paused ? 'paused' : 'playing';
  root.querySelector('.mu-chips').innerHTML = `<span class="chip on">${!now ? 'Nothing playing' : paused ? 'Paused' : 'Now playing'}</span><span class="chip">${queue.length} up next</span>`;
  root.querySelector('.mu-meta').innerHTML = now ? `
      <div class="mu-eq" aria-hidden="true">${Array.from({ length: BARS }, (_, i) => `<i style="--d:${(i * 0.137 % 1).toFixed(2)}s;--h:${30 + (i * 37 % 70)}%"></i>`).join('')}</div>
      <h2>${esc(now.title)}</h2>
      <p class="mu-by"><span style="background:${now.byColor}">${esc(now.byEmoji)} ${esc(now.byName)}</span> added this${skips ? ` · skip ${skips}/${skipNeeded}` : ''}</p>
      <div class="mu-progress"><span class="mu-t0">0:00</span><div class="mu-bar"><i></i></div><span class="mu-t1">–:––</span></div>`
    : '<h2>Add the first song from your phone</h2><p class="mu-by">Scan the code, pick a YouTube song, and it plays here.</p>';
  root.querySelector('.mu-side').innerHTML = `
    <p class="mu-label">Up next</p>
    <ol class="mu-queue">${queue.length ? queue.slice(0, 5).map((q, i) => `<li class="ui-focus${i === sel ? ' focused' : ''}" data-ui data-i="${i}">
        ${q.thumb ? `<img src="${esc(q.thumb)}" alt="">` : '<span class="mu-nothumb">♪</span>'}<span class="mu-q"><span class="mu-t">${esc(q.title)}</span>
        <span class="mu-who" style="background:${q.byColor}">${esc(q.byEmoji)} ${esc(q.byName)}</span></span>${q.votes.length ? `<span class="mu-votes">👍 ${q.votes.length}</span>` : ''}</li>`).join('')
      : '<li class="mu-none">The queue is empty</li>'}</ol>
    ${queue.length > 5 ? `<p class="mu-more">…and ${queue.length - 5} more</p>` : ''}
    ${esc(note) ? `<p class="mu-help">${esc(note)}</p>` : `<p class="mu-help"><span><kbd>▲</kbd><kbd>▼</kbd> Choose</span><span><kbd>−</kbd> Remove</span><span><kbd>◀</kbd><kbd>▶</kbd> Reorder</span></p>`}
    <div class="mu-join">${qr ? `<img src="${qr}" alt="">` : ''}<span>Scan to add a song<br><small>No controller needed. Already joined? Open the Music tab on your phone.</small></span></div>`;
  tick();
}

// The progress bar moves every half second without redrawing the screen
function tick() {
  if (!root) return;
  const p = musicPlayer.progress(), bar = root.querySelector('.mu-bar i');
  if (!bar) return;
  if (p) { bar.style.transform = `scaleX(${Math.min(1, p.t / p.d)})`; root.querySelector('.mu-t0').textContent = clock(p.t); root.querySelector('.mu-t1').textContent = clock(p.d); }
}

async function call(path, body) {
  try { await party.call('POST', path, body); note = ''; } catch { note = 'That did not work. Is the laptop online?'; }
  render();
}

function onButton({ button, state }) {
  if (state !== 'down') return;
  const { queue, paused } = musicPlayer.state;
  if (button === 'B') return api.exit();
  if (button === 'A') { api.sound.play('select'); return call('/music/pause', { paused: !paused }); }
  if (button === 'PLUS') { api.sound.play('select'); return call('/music/skip', {}); }
  if (button === 'UP') { sel = Math.max(0, sel - 1); api.sound.play('hover'); return render(); }
  if (button === 'DOWN') { sel = Math.min(queue.length - 1, sel + 1); api.sound.play('hover'); return render(); }
  const q = queue[sel];
  if (!q) return;
  if (button === 'MINUS') return call('/music/remove', { id: q.id });
  if (button === 'LEFT') { sel = Math.max(0, sel - 1); return call('/music/move', { id: q.id, dir: 'up' }); }
  if (button === 'RIGHT') { sel = Math.min(queue.length - 1, sel + 1); return call('/music/move', { id: q.id, dir: 'down' }); }
}

export default {
  id: 'music',
  title: 'Music',
  color: '#E8590C',
  icon: ICON,
  minPlayers: 1,
  maxPlayers: 1,
  mount(container, gameApi) {
    api = gameApi;
    root = document.createElement('div');
    root.className = 'channel music';
    root.innerHTML = `<header class="app-head"><h1>Music</h1><div class="app-chips mu-chips"></div>
      <p class="app-hints"><span><kbd>A</kbd> Play / Pause</span><span><kbd>+</kbd> Skip</span><span><kbd>B</kbd> Back</span></p></header>
      <div class="mu-body"><div class="mu-stage"><div class="mu-player"></div><div class="mu-meta"></div></div><div class="mu-side"></div></div>`;
    container.append(root);
    sel = 0; note = '';
    root.addEventListener('ui-hover', (ev) => { const li = ev.target.closest?.('[data-i]'); if (li && Number(li.dataset.i) !== sel) { sel = Number(li.dataset.i); render(); } });
    off = musicPlayer.onChange(render);
    tickId = setInterval(tick, 500);
    api.onButton(onButton);
    api.actions([{ key: 'B', label: '‹ Back' }, { key: 'A', label: 'Play / Pause' }, { key: 'PLUS', label: 'Skip' }, { key: 'MINUS', label: 'Remove' }, { key: 'LEFT', label: 'Move up' }, { key: 'RIGHT', label: 'Move down' }]); // (on-screen keys, so the pointer can do everything the D-pad can)
    render();
    loadGuestQr('music').then((u) => { if (u && root) render(); });
    requestAnimationFrame(() => musicPlayer.setFull(root.querySelector('.mu-player'))); // the player card moves onto this screen
  },
  unmount() {
    off?.(); clearInterval(tickId);
    musicPlayer.setFull(null);
    root?.remove();
    api = root = null;
  },
};
