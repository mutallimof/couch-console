// Party Mode ("Play" on the home screen): a game night of 5 to 8 one-minute mini-games behind one lobby, one vote screen and one scoreboard.
// The evening itself is session.js (a plain state machine); each mini-game follows contract.js and lives in party-mode/minis/.
// This file is only the TV's screens and the wiring to the phones (phone side: public/phone/pm-pad.js).
import { party } from '../console/party.js';
import { createSession, clampRounds, MIN_ROUNDS, MAX_ROUNDS } from './party-mode/session.js';
import { loadMinis } from './party-mode/registry.js';
import { createSynth } from '../shared/synth.js';
import { esc } from './party-mode/minis/util.js';

const ICON = `<svg viewBox="0 0 48 48" width="64" height="64" aria-hidden="true" fill="#fff"><path d="M24 5l4.2 9.4 10.2 1.1-7.6 6.9 2.2 10-9-5.2-9 5.2 2.2-10-7.6-6.9 10.2-1.1z"/><circle cx="10" cy="36" r="4.5"/><circle cx="24" cy="38" r="4.5"/><circle cx="38" cy="36" r="4.5"/></svg>`;
const NIGHT_KEY = 'couch.partyRounds', CAMERA_KEY = 'couch.partyCamera';
// Link options for demos and tests: ?pmspeed=4 runs the evening 4x faster, ?pmgames=quiz-rush,paint-rush plays only those games
const Q = new URLSearchParams(location.search);
const SPEED = Math.max(1, Math.min(10, Number(Q.get('pmspeed')) || 1));
const ONLY = (Q.get('pmgames') || '').split(',').map((x) => x.trim()).filter(Boolean);

let api, root, sess, minis = {}, metas = [], mini = null, raf = 0, last = 0, alive = false, paused = false, rounds = MIN_ROUNDS;
let music = null, screenKey = '', views = new Map(), repeat = 0, extra = { questions: [] }, quitAt = 0, loadError = '', cameraRounds = false;

const roster = () => api.players.map((p) => ({ id: p.playerId, color: p.color, name: party.personOfPlayer(p.playerId)?.name || `Player ${p.playerId}`, emoji: party.personOfPlayer(p.playerId)?.emoji || '' }));
const byId = (id) => roster().find((p) => p.id === id) || sess?.players.find((p) => p.id === id);
const pawn = (p) => `<span class="pm-pawn" style="--player:${p.color}"><i></i><b>${esc(p.name)}</b></span>`;

// ---------- talking to the phones ----------
// A view goes to one phone (or all when `to` is null). The last view per phone is repeated every 1.5 s so a phone that wakes up or reconnects catches up.
function send(to, pm) {
  const targets = to == null ? roster().map((p) => p.id) : [to];
  for (const id of targets) { views.set(id, pm); api.partySend({ view: 'pm', title: 'Game night', to: id, pm }); }
}

function phoneViewFor(id) {
  const st = sess.state;
  if (st.phase === 'lobby') return { kind: 'lobby', host: id === Math.min(...roster().map((p) => p.id)), ready: roster().length >= 2, rounds, camera: cameraRounds };
  if (st.phase === 'vote') return { kind: 'vote', options: st.candidates.map((g) => ({ id: g.id, title: g.title, how: g.how })), voted: st.votes[id] || null, seconds: Math.ceil(st.timer) };
  if (st.phase === 'intro') return { kind: 'card', title: st.current.title, text: st.current.how };
  if (st.phase === 'points') {
    const row = st.last?.rows.find((r) => r.id === id);
    return { kind: 'wait', text: row ? `${ordinal(row.place)} this round · +${row.points} pts${st.powerUps.includes(id) ? ' · Double Dip next round!' : ''}` : 'Look at the TV!' };
  }
  if (st.phase === 'final') return { kind: 'wait', text: 'What a night! Look at the TV.' };
  return null; // (during play the mini-game sends its own views)
}
const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 >> 3) ^ 1 && n % 10 < 4 ? n % 10 : 0]}`;

function pushSessionViews() { if (sess.state.phase === 'play') return; for (const p of roster()) { const v = phoneViewFor(p.id); if (v) send(p.id, v); } }

// ---------- screens ----------
function setScreen(html, key) {
  if (key === screenKey) return false;
  screenKey = key;
  root.querySelector('.pm-screen').innerHTML = html;
  root.classList.toggle('playing', false);
  return true;
}

function drawLobby() {
  const ps = roster(), need = ps.length < 2;
  setScreen(`<div class="pm-lobby"><p class="pm-kicker">Couch Console</p><h1>Game night</h1>
    <p class="pm-lede">${rounds} short games. Vote for each one. Most points wins!</p>
    <div class="pm-pawns">${ps.map(pawn).join('') || '<em>Scan the QR code to join</em>'}</div>
    <p class="pm-rounds"><kbd>◀</kbd> <b>${rounds} games</b> <kbd>▶</kbd></p>
    <p class="pm-camera"><button type="button" class="ui-chip ${cameraRounds ? 'on' : ''}" data-camera style="--player:var(--c-accent)">📷 Camera rounds: ${cameraRounds ? 'On' : 'Off'}</button> <kbd>▲▼</kbd></p>
    <p class="pm-wait">${need ? 'Needs 2 players: join with your phones' : 'Ready when you are!'}</p>
    <div class="ui-cta"><button type="button" class="ui-btn primary ${need ? 'disabled' : ''}" data-key="A">Start the night</button><button type="button" class="ui-btn ghost" data-key="B">‹ Back</button></div>
    ${loadError ? `<p class="pm-error">${esc(loadError)}</p>` : ''}</div>`, `lobby:${ps.map((p) => p.id + p.name).join()}:${rounds}:${need}:${cameraRounds}`);
}

function drawVote() {
  const st = sess.state, count = {};
  for (const g of Object.values(st.votes)) count[g] = (count[g] || 0) + 1;
  setScreen(`<div class="pm-vote"><p class="pm-kicker">Game ${st.round} of ${st.rounds}</p><h1>Vote for the next game</h1>
    <ul class="pm-cards">${st.candidates.map((g) => `<li class="pm-card" data-vote="${g.id}"><h2>${esc(g.title)}</h2><p>${esc(g.how)}</p><div class="pm-votes">${roster().filter((p) => st.votes[p.id] === g.id).map(pawn).join('')}</div></li>`).join('')}</ul>
    <p class="pm-wait">Vote on your phone · <b>${Math.ceil(st.timer)}</b></p></div>`, `vote:${st.round}:${JSON.stringify(st.votes)}:${Math.ceil(st.timer)}`);
}

function drawIntro() {
  const st = sess.state, g = st.current, n = Math.max(1, Math.ceil(st.timer - 0.5));
  setScreen(`<div class="pm-intro"><p class="pm-kicker">Game ${st.round} of ${st.rounds}</p><h1>${esc(g.title)}</h1><p class="pm-how">${esc(g.how)}</p>
    <div class="pm-count">${st.timer > 0.6 ? n : 'Go!'}</div>${st.powerUps.length ? `<p class="pm-dip">Double Dip: ${st.powerUps.map((id) => esc(byId(id)?.name || '')).join(', ')} score double this round!</p>` : ''}</div>`, `intro:${st.round}:${st.timer > 0.6 ? n : 'go'}`);
}

function drawPoints() {
  const st = sess.state, L = st.last;
  const before = (id) => L.rows.find((r) => r.id === id).total - L.rows.find((r) => r.id === id).points;
  const top = Math.max(1, ...L.rows.map((r) => r.total));
  const html = `<div class="pm-points"><p class="pm-kicker">${esc(L.title)} · game ${L.round} of ${st.rounds}</p><h1>Scoreboard</h1>
    <ol class="pm-board">${[...L.rows].sort((a, b) => b.total - a.total || a.place - b.place).map((r) => { const p = byId(r.id); return `<li style="--player:${p?.color}"><b>${esc(p?.name || '')}</b>
      <span class="pm-bar"><i data-from="${(before(r.id) / top) * 100}" data-to="${(r.total / top) * 100}" style="width:${(before(r.id) / top) * 100}%"></i></span>
      <em class="pm-gain ${r.bonus ? 'dip' : ''}">+${r.points}${r.bonus ? ' ×2' : ''}</em><strong>${r.total}</strong></li>`; }).join('')}</ol>
    ${L.comeback.length ? `<p class="pm-dip">Comeback bonus: ${L.comeback.map((id) => esc(byId(id)?.name || '')).join(', ')} get Double Dip next round!</p>` : ''}
    <p class="pm-wait">${st.round >= st.rounds ? 'Final results next…' : 'Next game soon…'} <kbd>A</kbd> Skip</p></div>`;
  if (!setScreen(html, `points:${L.round}`)) return;
  // the bars grow from the old total to the new one
  requestAnimationFrame(() => requestAnimationFrame(() => root?.querySelectorAll('.pm-bar i').forEach((i) => { i.style.width = `${i.dataset.to}%`; })));
}

function drawFinal() {
  const f = sess.state.final, board = f.board;
  const medal = ['🥇', '🥈', '🥉'];
  const awardsOf = (id) => f.awards.filter((a) => a.id === id);
  setScreen(`<div class="pm-final"><p class="pm-kicker">What a night</p><h1>${esc(byId(board[0].id)?.name || '')} wins!</h1>
    <ol class="pm-podium">${board.map((r) => { const p = byId(r.id); return `<li style="--player:${p?.color}" class="place-${Math.min(r.place, 4)}"><span class="pm-medal">${medal[r.place - 1] || ''}</span><b>${esc(p?.name || '')}</b><strong>${r.total} pts</strong>
      <ul>${awardsOf(r.id).map((a) => `<li>🏅 ${esc(a.title)}${a.detail ? ` <small>${esc(a.detail)}</small>` : ''}</li>`).join('')}</ul></li>`; }).join('')}</ol>
    <div class="ui-cta"><button type="button" class="ui-btn primary" data-key="A">Play again</button><button type="button" class="ui-btn ghost" data-key="B">‹ Back to home</button></div></div>`, 'final');
}

function draw() {
  const st = sess.state;
  if (st.phase === 'lobby') drawLobby();
  else if (st.phase === 'vote') drawVote();
  else if (st.phase === 'intro') drawIntro();
  else if (st.phase === 'points') drawPoints();
  else if (st.phase === 'final') drawFinal();
}

// ---------- the evening ----------
function startMini() {
  const g = sess.state.current;
  mini = minis[g.id];
  screenKey = 'play';
  root.querySelector('.pm-screen').innerHTML = '<div class="pm-game"></div>';
  root.classList.add('playing');
  const host = { root: root.querySelector('.pm-game'), send, sound: api.sound, rng: Math.random, clock: api.clock, music, extra, api };
  api.sound.play('start');
  mini.init(roster(), host);
}

function endMini() {
  try { mini.destroy?.(); } catch { /* ignore */ }
  const result = mini.result();
  mini = null;
  root.classList.remove('playing');
  sess.roundDone(result);
  api.sound.play('end');
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'phase') {
      screenKey = '';
      if (e.phase === 'play') startMini();
      else pushSessionViews();
      if (e.phase === 'points') api.sound.play('point');
      if (e.phase === 'final') { api.sound.play('end'); const w = sess.state.final.board[0]; if (w) api.reportWin(w.id); import('../console/results.js').then((m) => m.confetti?.(root)).catch(() => {}); }
      if (e.phase === 'vote') api.sound.play('hover');
    }
  }
}

function frame(ts) {
  if (!alive) return;
  raf = requestAnimationFrame(frame);
  const dt = Math.min(0.1, (ts - last) / 1000 || 0) * SPEED;
  last = ts;
  if (paused) return;
  const ps = roster();
  if (sess.state.phase !== 'play') {
    // someone joined or left while nothing is running: keep the roster up to date
    if (ps.length && ps.map((p) => p.id).join() !== sess.players.map((p) => p.id).join()) { sess.setPlayers(ps); pushSessionViews(); screenKey = ''; }
    handleEvents(sess.update(dt));
    if (alive) draw();
  } else if (mini) {
    mini.update(dt);
    mini.render();
    if (mini.isOver()) { endMini(); handleEvents(sess.drain()); if (alive) draw(); }
  }
}

function newSession() {
  const ps = roster();
  sess = createSession({ players: ps, games: metas.filter((m) => !m.optional || cameraRounds), rounds });
  screenKey = '';
  pushSessionViews();
}

function startNight() {
  if (roster().length < 2) { api.sound.play('wall'); return; }
  sess.setPlayers(roster());
  sess.start();
  handleEvents(sess.drain());
}

// ---------- input ----------
function onParty(m) {
  if (m.t !== 'pm' || !sess) return;
  const id = m.playerId;
  if (m.op === 'in') { if (mini && sess.state.phase === 'play') mini.onInput(id, m.msg || {}); return; }
  if (m.op === 'start' && sess.state.phase === 'lobby' && id === Math.min(...roster().map((p) => p.id))) startNight();
  else if (m.op === 'rounds' && sess.state.phase === 'lobby' && id === Math.min(...roster().map((p) => p.id))) setRounds(rounds + (m.d > 0 ? 1 : -1));
  else if (m.op === 'camera' && sess.state.phase === 'lobby' && id === Math.min(...roster().map((p) => p.id))) setCamera(!cameraRounds);
  else if (m.op === 'vote') { if (sess.vote(id, m.game)) { handleEvents(sess.drain()); screenKey = ''; pushSessionViews(); } }
  else if (m.op === 'skip') { if (sess.state.phase === 'points' || sess.state.phase === 'intro') { sess.skip(); handleEvents(sess.drain()); } }
  else if (m.op === 'again' && sess.state.phase === 'final') playAgain();
}

function setRounds(n) {
  rounds = clampRounds(n);
  try { localStorage.setItem(NIGHT_KEY, String(rounds)); } catch { /* ignore */ }
  newSession();
}
function setCamera(on) {
  cameraRounds = !!on;
  try { localStorage.setItem(CAMERA_KEY, cameraRounds ? '1' : '0'); } catch { /* ignore */ }
  newSession();
}
function playAgain() { sess.restart(); sess.setPlayers(roster()); handleEvents(sess.drain()); pushSessionViews(); screenKey = ''; }

function onButton(b) {
  if (b.state !== 'down' || !sess) return;
  const phase = sess.state.phase;
  if (b.button === 'B') {
    if (phase === 'lobby' || phase === 'final') return api.exit();
    if (performance.now() - quitAt < 2000) return api.exit();
    quitAt = performance.now(); api.sound.play('hover'); flash('Press B again to leave the game night');
    return;
  }
  if (phase === 'lobby') {
    if (b.button === 'A') startNight();
    else if (b.button === 'LEFT') setRounds(rounds - 1);
    else if (b.button === 'RIGHT') setRounds(rounds + 1);
    else if (b.button === 'UP' || b.button === 'DOWN') setCamera(!cameraRounds);
  } else if (phase === 'vote') {
    const i = { LEFT: 0, UP: 0, DOWN: 1, RIGHT: 2 }[b.button];
    const g = sess.state.candidates[i];
    const p1 = Math.min(...roster().map((p) => p.id));
    if (g && b.playerId != null) { sess.vote(b.playerId ?? p1, g.id); handleEvents(sess.drain()); screenKey = ''; pushSessionViews(); }
  } else if (b.button === 'A' && (phase === 'points' || phase === 'intro')) { sess.skip(); handleEvents(sess.drain()); }
  else if (b.button === 'A' && phase === 'final') playAgain();
}

function flash(text) { party.toast(text); }

export default {
  id: 'party-mode', title: 'Game Night', color: '#F2701F', icon: ICON, minPlayers: 1, maxPlayers: 4,
  mount(container, gameApi) {
    api = gameApi; alive = true; paused = false; screenKey = ''; views = new Map(); mini = null; loadError = '';
    try { rounds = clampRounds(Number(localStorage.getItem(NIGHT_KEY)) || MIN_ROUNDS); cameraRounds = localStorage.getItem(CAMERA_KEY) === '1'; } catch { rounds = MIN_ROUNDS; cameraRounds = false; }
    root = document.createElement('div');
    root.className = 'pm';
    root.innerHTML = '<div class="pm-screen"></div>';
    container.append(root);
    music = createSynth();
    api.setController('party');
    api.onParty(onParty);
    api.onButton(onButton);
    // click / pointer support for the on-screen buttons and the vote cards
    root.addEventListener('click', (ev) => {
      if (ev.target.closest('[data-camera]') && sess.state.phase === 'lobby') return setCamera(!cameraRounds);
      const key = ev.target.closest('[data-key]')?.dataset.key;
      if (key) return onButton({ state: 'down', button: key });
      const v = ev.target.closest('[data-vote]');
      if (v && sess.state.phase === 'vote') { const pid = Math.min(...roster().map((p) => p.id)); sess.vote(pid, v.dataset.vote); handleEvents(sess.drain()); screenKey = ''; pushSessionViews(); }
    });
    sess = createSession({ players: roster(), games: [], rounds });
    Promise.all([
      loadMinis(),
      fetch('/games/party-mode/my-questions.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
    ]).then(([loaded, questions]) => {
      if (!alive) return;
      minis = loaded.minis; metas = Object.values(minis).map((m) => m.meta).filter((m) => !ONLY.length || ONLY.includes(m.id));
      extra = { questions: Array.isArray(questions) ? questions : [] };
      if (loaded.failed.length) loadError = `Skipped: ${loaded.failed.map((f) => f.id).join(', ')}`;
      newSession();
    });
    last = performance.now();
    raf = requestAnimationFrame(frame);
    repeat = setInterval(() => { if (alive && sess) for (const [id, pm] of views) api.partySend({ view: 'pm', title: 'Game night', to: id, pm }); }, 1500);
    draw();
  },
  pause() { paused = true; },
  resume() { paused = false; last = performance.now(); },
  unmount() {
    alive = false; cancelAnimationFrame(raf); clearInterval(repeat);
    try { mini?.destroy?.(); } catch { /* ignore */ }
    music?.destroy(); music = null;
    root?.remove(); root = sess = mini = api = null; views = new Map();
  },
};
