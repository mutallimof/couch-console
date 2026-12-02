// Timer channel: a big clock, a countdown timer and a stopwatch, readable from the couch.
// Works offline. Handy for turn timers, board games, cooking or a break between races.
//   D-pad moves over the buttons (the top row switches Clock / Timer / Stopwatch), A presses, B goes back.
//   Timer: presets 1 / 3 / 5 / 10 min or Custom (▲ ▼ minutes, ◀ ▶ seconds), Start / Pause, Reset. + / − still change seconds.
// When the timer runs out, the screen flashes, it chimes and every phone buzzes.
import { formatTime, createCountdown, createStopwatch } from './timer-logic.js';

const MODES = ['Clock', 'Timer', 'Stopwatch'];
const KEY = 'couch.timer';
const RING = 2 * Math.PI * 180; // the progress ring's length (radius 180)

const ICON = `<svg viewBox="0 0 48 48" width="64" height="64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round">
  <path d="M19 4h10M24 4v5"/><circle cx="24" cy="27" r="16"/><path d="M24 27l7-7"/>
</svg>`;

let api, root, mode, timer, watch, frame, alarm, alarmEnd;
let row = 1, col = 0, editing = false; // the D-pad focus: which row of buttons and which one in it; editing = the Custom time is being set
const now = () => performance.now();
const started = () => timer.running || timer.remaining() < timer.length; // running, paused or done
const PRESETS = [1, 3, 5, 10]; // minutes

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ mode, length: timer.length })); } catch { /* ignore */ }
}

// The rows of buttons on this screen. Row 0 is always the three modes; the others depend on the mode.
function rows() {
  const tabs = MODES.map((m, i) => ({ id: `mode${i}`, label: m, on: i === mode }));
  if (mode === 0) return [tabs];
  if (mode === 1) {
    const presets = [...PRESETS.map((m) => ({ id: `p${m}`, label: `${m} min`, on: timer.length === m * 60000 && !editing })), { id: 'custom', label: editing ? `Custom ${formatTime(timer.length)}` : 'Custom', on: editing }];
    const go = timer.done ? 'Stop' : timer.running ? 'Pause' : started() ? 'Resume' : 'Start';
    return [tabs, presets, [{ id: 'go', label: go, primary: true }, { id: 'reset', label: 'Reset' }]];
  }
  return [tabs, [{ id: 'go', label: watch.running ? 'Pause' : 'Start', primary: true }, { id: 'lap', label: 'Lap' }, { id: 'reset', label: 'Reset' }]];
}

function hint() {
  if (editing) return '<span><kbd>▲</kbd><kbd>▼</kbd> Minutes</span><span><kbd>◀</kbd><kbd>▶</kbd> Seconds</span><span><kbd>A</kbd> Done</span>';
  return '<span><kbd>◀</kbd><kbd>▶</kbd><kbd>▲</kbd><kbd>▼</kbd> Choose</span><span><kbd>A</kbd> Press</span><span><kbd>B</kbd> Back</span>';
}

// The screen is built again when a mode or a button label changes; draw() only updates the numbers every frame
let shape = '';
function build() {
  root.dataset.mode = MODES[mode].toLowerCase();
  const rs = rows();
  row = Math.min(row, rs.length - 1); col = Math.min(col, rs[row].length - 1);
  let body = '';
  if (mode === 0) body = '<div class="tm-big tm-clock"></div><div class="tm-date"></div>';
  else if (mode === 1) {
    body = `<div class="tm-dial"><svg viewBox="0 0 400 400" aria-hidden="true">
        <circle cx="200" cy="200" r="178" class="tm-track"/><circle cx="200" cy="200" r="178" class="tm-ring" stroke-dasharray="${RING}" transform="rotate(-90 200 200)"/></svg>
      <div class="tm-center"><div class="tm-big tm-left"></div><div class="tm-state"></div></div></div>`;
  } else body = '<div class="tm-big tm-watch"></div><ol class="tm-laps"></ol>';
  const btns = rs.slice(1).map((r, ri) => `<div class="tm-row">${r.map((b, ci) => `<button type="button" class="tm-btn ui-focus${b.primary ? ' primary' : ''}${b.on ? ' on' : ''}" data-act data-r="${ri + 1}" data-c="${ci}">${b.label}</button>`).join('')}</div>`).join('');
  root.innerHTML = `<header class="app-head"><h1>Timer</h1><div class="app-chips tm-tabs">${rs[0].map((b, ci) => `<button type="button" class="chip${b.on ? ' on' : ''} ui-focus" data-act data-r="0" data-c="${ci}">${b.label}</button>`).join('')}</div><p class="app-hints tm-hint"></p></header>
    <div class="tm-body">${body}</div><div class="tm-controls">${btns}</div>`;
  shape = JSON.stringify(rs);
  draw();
}

function draw() {
  if (!root) return;
  if (JSON.stringify(rows()) !== shape) return build();
  root.querySelector('.tm-hint').innerHTML = hint();
  root.querySelectorAll('[data-r]').forEach((el) => el.classList.toggle('focused', Number(el.dataset.r) === row && Number(el.dataset.c) === col));
  if (mode === 0) {
    const d = new Date();
    root.querySelector('.tm-clock').textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    root.querySelector('.tm-date').textContent = d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  } else if (mode === 1) {
    const left = timer.remaining();
    root.querySelector('.tm-left').textContent = formatTime(left);
    root.querySelector('.tm-ring').style.strokeDashoffset = String(RING * (1 - left / timer.length));
    root.querySelector('.tm-state').textContent = timer.done ? "Time's up!" : timer.running ? 'Running' : left < timer.length ? 'Paused' : 'Ready';
    root.classList.toggle('tm-done', timer.done);
  } else {
    root.querySelector('.tm-watch').textContent = formatTime(watch.elapsed(), { tenths: true });
    const laps = root.querySelector('.tm-laps');
    const html = watch.laps.map((t, i) => `<li><span>Lap ${watch.laps.length - i}</span>${formatTime(t, { tenths: true })}</li>`).join('');
    if (laps.innerHTML !== html) laps.innerHTML = html;
  }
}

function tick() {
  frame = requestAnimationFrame(tick);
  if (timer.done && alarm == null && alarmEnd !== timer.length) ring();
  draw();
}

// Time's up: chime every 1.5 s for 12 s (or until A or −), buzz every phone, flash the screen
function ring() {
  alarmEnd = timer.length;
  let n = 0;
  const once = () => {
    api.sound.play('end');
    for (const p of api.players) api.rumble(p.playerId, 400);
    if (++n >= 8) stopAlarm();
  };
  once();
  alarm = setInterval(once, 1500);
}
function stopAlarm() { clearInterval(alarm); alarm = null; }

// Press the focused button (or a pointer click on it)
function press(r, c) {
  const b = rows()[r]?.[c];
  if (!b) return;
  api.sound.play('select');
  if (b.id.startsWith('mode')) { mode = Number(b.id.slice(4)); editing = false; row = 0; col = mode; save(); return build(); }
  if (mode === 1) {
    if (b.id === 'go') {
      if (timer.done) { stopAlarm(); timer.reset(); alarmEnd = null; }
      else if (timer.running) timer.pause();
      else timer.start();
    } else if (b.id === 'reset') { stopAlarm(); timer.reset(); alarmEnd = null; }
    else if (b.id === 'custom') editing = !editing;
    else if (b.id.startsWith('p')) { stopAlarm(); timer.reset(); alarmEnd = null; editing = false; timer.add(Number(b.id.slice(1)) * 60000 - timer.length); save(); }
  } else if (mode === 2) {
    if (b.id === 'go') { if (watch.running) watch.pause(); else watch.start(); }
    else if (b.id === 'lap') watch.lap();
    else if (b.id === 'reset') watch.reset();
  }
  draw();
}

function onButton({ button, state }) {
  if (state !== 'down') return;
  if (button === 'B') { if (editing) { editing = false; return draw(); } return api.exit(); }
  // Setting a Custom time: ▲ ▼ minutes, ◀ ▶ seconds (10 s steps)
  if (editing && mode === 1) {
    const step = { UP: 60000, DOWN: -60000, RIGHT: 10000, LEFT: -10000, PLUS: 10000, MINUS: -10000 }[button];
    if (step) { timer.add(step); api.sound.play('tick'); save(); return draw(); }
    if (button === 'A') return press(row, col);
    return;
  }
  const rs = rows();
  if (button === 'LEFT' || button === 'RIGHT') {
    col = (col + (button === 'RIGHT' ? 1 : rs[row].length - 1)) % rs[row].length; api.sound.play('hover');
    if (row === 0) { mode = col; editing = false; save(); return build(); } // the mode tabs switch as you move over them
  } else if (button === 'UP' || button === 'DOWN') {
    const next = Math.max(0, Math.min(rs.length - 1, row + (button === 'DOWN' ? 1 : -1)));
    if (next !== row) { row = next; col = Math.min(col, rs[row].length - 1); if (row === 0) col = mode; else if (rs[row][0].primary) col = 0; // (the action row lands on Start)
      api.sound.play('hover'); }
  } else if (button === 'A') return press(row, col);
  else if (mode === 1 && started() && button === 'MINUS') { stopAlarm(); timer.reset(); alarmEnd = null; api.sound.play('back'); }
  else if (mode === 1 && !started() && (button === 'PLUS' || button === 'MINUS')) { timer.add(button === 'PLUS' ? 10000 : -10000); api.sound.play('tick'); save(); }
  else if (mode === 2 && button === 'PLUS' && watch.running) { watch.lap(); api.sound.play('tick'); }
  else if (mode === 2 && button === 'MINUS') { watch.reset(); api.sound.play('back'); }
  draw();
}

export default {
  id: 'timer',
  title: 'Timer',
  color: '#E8590C',
  icon: ICON,
  minPlayers: 1,
  maxPlayers: 1,
  mount(container, gameApi) {
    api = gameApi;
    const saved = load();
    mode = Number.isInteger(saved.mode) && MODES[saved.mode] ? saved.mode : 1;
    // (the timer and stopwatch keep running while you're on the menu)
    timer ??= createCountdown(now, Number(saved.length) || 5 * 60 * 1000);
    watch ??= createStopwatch(now);
    root = document.createElement('div');
    root.className = 'channel timer';
    container.append(root);
    api.onButton(onButton);
    root.addEventListener('click', (e) => { const el = e.target.closest('[data-r]'); if (el) { row = Number(el.dataset.r); col = Number(el.dataset.c); press(row, col); } });
    row = mode === 1 ? 2 : 1; col = 0; editing = false;
    api.actions([{ key: 'B', label: '‹ Back' }, { key: 'LEFT', label: '◀' }, { key: 'RIGHT', label: '▶' }, { key: 'UP', label: '▲' }, { key: 'DOWN', label: '▼' }, { key: 'A', label: 'Press' }]); // (on-screen keys, so the pointer can do everything the D-pad can)
    build();
    tick();
  },
  unmount() {
    cancelAnimationFrame(frame);
    stopAlarm();
    root?.remove();
    api = root = null;
  },
};
