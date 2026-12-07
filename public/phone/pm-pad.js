// Party Mode on the phone: ONE controller shell that becomes whatever the current mini-game needs.
// The TV sends { kind, ... } (see public/games/party-mode/minis/*.js and party-mode.js); each kind below draws a screen and reports back with
// say({ t: 'pm', op: 'in', msg }). Inputs are sent (not state), at most ~20 per second, so Wi-Fi lag stays small.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const COLORS = ['#2A2437', '#EB5757', '#2F80ED', '#27AE60', '#F2994A', '#9B51E0'];

export function createPmPad({ body, say, clock, haptics }) {
  const up = (msg) => say({ t: 'pm', op: 'in', msg });
  const op = (o, extra = {}) => say({ t: 'pm', op: o, ...extra });
  let cleanup = [];
  let lastKey = '';
  const on = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); cleanup.push(() => target.removeEventListener(type, fn, opts)); };
  const every = (fn, ms) => { const id = setInterval(fn, ms); cleanup.push(() => clearInterval(id)); };
  const later = (fn, ms) => { const id = setTimeout(fn, Math.max(0, ms)); cleanup.push(() => clearTimeout(id)); };
  const stop = () => { cleanup.forEach((fn) => fn()); cleanup = []; };

  // ---- a virtual thumb stick: drag anywhere in the area; reports x, y in -1..1 ----
  function stick(area, onMove) {
    const knob = area.querySelector('.pm-knob'), base = area.querySelector('.pm-base');
    let id = null, cx = 0, cy = 0, r = 60;
    const set = (x, y) => { knob.style.transform = `translate(${x * r}px, ${y * r}px)`; onMove(x, y); };
    on(area, 'pointerdown', (e) => {
      if (id !== null) return;
      id = e.pointerId; area.setPointerCapture?.(id);
      const box = base.getBoundingClientRect(); cx = box.left + box.width / 2; cy = box.top + box.height / 2; r = box.width * 0.36;
      move(e);
    });
    const move = (e) => {
      if (e.pointerId !== id) return;
      let x = (e.clientX - cx) / r, y = (e.clientY - cy) / r; const m = Math.hypot(x, y);
      if (m > 1) { x /= m; y /= m; }
      set(x, y);
    };
    on(area, 'pointermove', move);
    const end = (e) => { if (e.pointerId !== id) return; id = null; set(0, 0); };
    on(area, 'pointerup', end); on(area, 'pointercancel', end);
  }

  const views = {
    lobby(v) {
      body.innerHTML = `<p class="pg-big">Game night</p><p class="pg-note">${v.host ? (v.ready ? 'Everybody here? Start when you are ready.' : 'Waiting for another player to join…') : 'Waiting for the host to start…'}</p>
        ${v.host ? `<div class="pm-rounds"><button type="button" class="join-btn ghost pm-r" data-d="-1">−</button><b>${v.rounds} games</b><button type="button" class="join-btn ghost pm-r" data-d="1">+</button></div>
        <div class="pm-rounds"><button type="button" class="join-btn ghost pm-camera">📷 Camera rounds: ${v.camera ? 'On' : 'Off'}</button></div>
        <button type="button" class="join-btn pm-start" ${v.ready ? '' : 'disabled'}>Start the night</button>` : ''}`;
      body.querySelector('.pm-start')?.addEventListener('click', () => { op('start'); haptics?.play('tap'); });
      body.querySelectorAll('.pm-r').forEach((b) => b.addEventListener('click', () => op('rounds', { d: Number(b.dataset.d) })));
      body.querySelector('.pm-camera')?.addEventListener('click', () => op('camera'));
    },
    vote(v) {
      body.innerHTML = `<p class="pg-big">Vote!</p><p class="pg-note">Which game next?</p><div class="pm-options">${v.options.map((o) => `<button type="button" class="pm-opt ${v.voted === o.id ? 'on' : ''}" data-id="${esc(o.id)}"><b>${esc(o.title)}</b><small>${esc(o.how)}</small></button>`).join('')}</div>`;
      body.querySelectorAll('.pm-opt').forEach((b) => b.addEventListener('click', () => { op('vote', { game: b.dataset.id }); haptics?.play('tap'); body.querySelectorAll('.pm-opt').forEach((x) => x.classList.toggle('on', x === b)); }));
    },
    card(v) {
      body.innerHTML = `<div class="pm-card-phone"><p class="pg-note">${esc(v.title || '')}</p><p class="pg-big pm-secret">${esc(v.secret || v.text || '')}</p>${v.secret ? `<p class="pg-note">${esc(v.prompt || '')}</p>` : ''}</div>`;
      if (!v.secret && v.text && v.title) body.innerHTML = `<p class="pg-big">${esc(v.title)}</p><p class="pg-note">${esc(v.text)}</p>`;
    },
    wait(v) { body.innerHTML = `<p class="pg-big">…</p><p class="pg-note">${esc(v.text || 'Look at the TV!')}</p>`; },

    stick(v) {
      body.innerHTML = `<div class="pm-pad"><div class="pm-stick"><div class="pm-base"><div class="pm-knob"></div></div></div>${v.action ? `<button type="button" class="pm-act">${esc(v.action)}</button>` : ''}</div><p class="pm-hint">${esc(v.hint || '')}</p>`;
      let sx = 0, sy = 0, sent = 0;
      stick(body.querySelector('.pm-stick'), (x, y) => { sx = x; sy = y; });
      every(() => { if (sx !== sent.x || sy !== sent.y) { sent = { x: sx, y: sy }; up({ t: 'move', x: +sx.toFixed(2), y: +sy.toFixed(2) }); } }, 50);
      const act = body.querySelector('.pm-act');
      if (act) on(act, 'pointerdown', (e) => { e.preventDefault(); up({ t: 'act' }); haptics?.play('tap'); });
    },

    // Tilt the phone: gamma (left/right) and beta (forward/back), around the angle you hold it at when the round starts.
    tilt(v) {
      body.innerHTML = `<div class="pm-tilt"><div class="pm-bubble"><i></i></div><p class="pg-note">${esc(v.hint || 'Tilt to move')}</p><button type="button" class="join-btn ghost pm-calib">Re-centre</button><div class="pm-stick pm-fallback" hidden><div class="pm-base"><div class="pm-knob"></div></div></div></div>`;
      let neutral = null, cur = null, got = false, sx = 0, sy = 0, sent = {};
      const dot = body.querySelector('.pm-bubble i');
      on(window, 'deviceorientation', (e) => {
        if (e.gamma == null || e.beta == null) return;
        got = true; cur = { g: e.gamma, b: e.beta };
        if (!neutral) neutral = { ...cur };
      });
      on(body.querySelector('.pm-calib'), 'click', () => { if (cur) neutral = { g: cur.g, b: cur.b }; });
      const fallback = body.querySelector('.pm-fallback');
      stick(fallback, (x, y) => { if (!got) { sx = x; sy = y; } });
      later(() => { if (!got) { fallback.hidden = false; body.querySelector('.pg-note').textContent = 'No motion sensor: use the stick'; } }, 1500);
      every(() => {
        if (got && neutral && cur) { sx = clamp((cur.g - neutral.g) / 28, -1, 1); sy = clamp((cur.b - neutral.b) / 28, -1, 1); }
        dot.style.transform = `translate(${sx * 46}px, ${sy * 46}px)`;
        if (sx !== sent.x || sy !== sent.y) { sent = { x: sx, y: sy }; up({ t: 'move', x: +sx.toFixed(2), y: +sy.toFixed(2) }); }
      }, 50);
    },

    // A touch surface: the finger's position (0..1, 0..1) goes up while it is down (Air Hockey mallet, Juicy Slash blade)
    pad(v) {
      body.innerHTML = `<div class="pm-touch"><p class="pm-hint">${esc(v.hint || 'Slide your finger here')}</p></div>`;
      const area = body.querySelector('.pm-touch');
      let id = null, last = 0, pos = null;
      const at = (e) => { const r = area.getBoundingClientRect(); return { x: clamp((e.clientX - r.left) / r.width, 0, 1), y: clamp((e.clientY - r.top) / r.height, 0, 1) }; };
      const send = (d) => { if (pos) up({ t: 'pos', x: +pos.x.toFixed(3), y: +pos.y.toFixed(3), d }); };
      on(area, 'pointerdown', (e) => { e.preventDefault(); if (id !== null) return; id = e.pointerId; area.setPointerCapture?.(id); pos = at(e); send(1); last = performance.now(); area.classList.add('down'); });
      on(area, 'pointermove', (e) => { if (e.pointerId !== id) return; pos = at(e); if (performance.now() - last > 28) { last = performance.now(); send(1); } });
      const end = (e) => { if (e.pointerId !== id) return; id = null; send(0); area.classList.remove('down'); };
      on(area, 'pointerup', end); on(area, 'pointercancel', end);
    },

    tap(v) {
      body.innerHTML = `<button type="button" class="pm-bigtap" aria-label="${esc(v.label || 'Tap')}">${esc(v.label || 'TAP')}</button><p class="pm-hint">${esc(v.hint || '')}</p>`;
      const b = body.querySelector('.pm-bigtap');
      on(b, 'pointerdown', (e) => { e.preventDefault(); up({ t: 'tap' }); haptics?.play('tap'); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 90); });
    },

    // Quick Draw: wait for DRAW!, tap. The reaction time is measured here, on the phone.
    reflex(v) {
      const key = `${v.round}:${v.drawAt}`;
      if (v.phase === 'result') {
        const early = v.early?.includes(window.__pmMe), t = v.shots?.[window.__pmMe];
        body.innerHTML = `<p class="pg-big ${v.winner === window.__pmMe ? 'good' : ''}">${early ? 'Too early!' : t ? `${t} ms` : 'Too slow'}</p><p class="pg-note">${v.winner === window.__pmMe ? 'You won the round!' : v.winner ? 'Not this time.' : 'Nobody scored.'}</p>`;
        return;
      }
      let done = false;
      const msUntil = () => clock.toLocal(v.drawAt) - performance.now();
      const showDraw = () => { if (done) return; body.innerHTML = '<p class="pg-big is-draw">DRAW!</p><p class="pg-note">Tap!</p>'; haptics?.play('boost'); };
      if (v.phase === 'draw' || msUntil() <= 0) showDraw(); else { body.innerHTML = '<p class="pg-big">Steady…</p><p class="pg-note">Wait for DRAW!</p>'; later(showDraw, msUntil()); }
      on(body, 'pointerdown', () => {
        if (done || window.__pmFired === key) return;
        done = true; window.__pmFired = key;
        if (msUntil() > 0) { up({ t: 'early' }); body.innerHTML = '<p class="pg-big bad">Too early!</p>'; haptics?.play('hit'); return; }
        const ms = Math.round(clock.now() - v.drawAt);
        up({ t: 'fire', ms }); body.innerHTML = `<p class="pg-big">${ms} ms</p>`; haptics?.play('hit');
      });
    },

    // Hot Potato: only the holder has a button; tap the red one to throw
    potato(v) {
      const me = window.__pmMe, mine = v.holder === me && v.phase !== 'boom';
      const hearts = '♥'.repeat(Math.max(0, v.hearts?.[me] ?? 0)) || '✕';
      if (v.phase === 'boom') { body.innerHTML = `<p class="pg-big bad">💥 BOOM</p><p class="pg-note">${v.holder === me ? 'It blew up on you!' : 'Phew.'}</p><p class="pg-hearts">${hearts}</p>`; if (v.holder === me) haptics?.play('hit'); return; }
      if (!mine) { body.innerHTML = `<p class="pg-big">Not you!</p><p class="pg-note">Someone else has the bomb.</p><p class="pg-hearts">${hearts}</p>`; return; }
      const red = Math.floor(Math.random() * 4);
      body.innerHTML = `<p class="pg-big">💣 Throw it!</p><p class="pg-note">Tap the red one!</p><div class="pg-colors">${[0, 1, 2, 3].map((i) => `<button type="button" data-i="${i}" class="c${i === red ? ' red' : ''}"></button>`).join('')}</div>`;
      haptics?.play('boost');
      body.querySelectorAll('.pg-colors button').forEach((b) => b.addEventListener('click', () => { if (Number(b.dataset.i) === red) { up({ t: 'throw' }); haptics?.play('tap'); } else haptics?.play('wall'); }));
    },

    text(v) {
      body.innerHTML = `${v.secret ? `<p class="pg-note">${esc(v.title || 'Your secret')}</p><p class="pg-big pm-secret">${esc(v.secret)}</p>` : `<p class="pg-big">${esc(v.title || '')}</p>`}<p class="pg-note">${esc(v.prompt || '')}</p>
        ${v.done ? '<p class="pg-note">✓ Sent. Wait for the others…</p>' : `<input class="room-input pm-text" maxlength="${v.max || 30}" autocomplete="off" autocapitalize="sentences" placeholder="Type here"><button type="button" class="join-btn pm-send">Send</button>`}`;
      const input = body.querySelector('.pm-text'), btn = body.querySelector('.pm-send');
      const send = () => { const text = input.value.trim(); if (!text) return; up({ t: 'text', text }); body.querySelector('.pm-send').disabled = true; haptics?.play('tap'); };
      btn?.addEventListener('click', send);
      input?.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
    },

    buttons(v) {
      body.innerHTML = `<p class="pg-big">${esc(v.prompt || '')}</p>${v.done ? '<p class="pg-note">✓ Locked in. Wait for the others…</p>' : ''}<div class="pm-options ${v.layout === 'grid' ? 'grid' : ''}">${v.options.map((o) => `<button type="button" class="pm-opt" data-id="${esc(o.id)}" ${v.done || o.disabled ? 'disabled' : ''} ${o.color ? `style="--player:${esc(o.color)}"` : ''}><b>${esc(o.label)}</b></button>`).join('')}</div>`;
      body.querySelectorAll('.pm-opt').forEach((b) => b.addEventListener('click', () => {
        body.querySelectorAll('.pm-opt').forEach((x) => { x.disabled = true; x.classList.toggle('on', x === b); });
        up({ t: 'pick', id: Number.isNaN(Number(b.dataset.id)) ? b.dataset.id : Number(b.dataset.id) }); haptics?.play('tap');
      }));
    },

    // Sketch & Bluff: a drawing canvas. Strokes go up as normalised points when the finger lifts.
    draw(v) {
      if (v.done) { body.innerHTML = '<p class="pg-big">✓ Done</p><p class="pg-note">Waiting for the others…</p>'; return; }
      body.innerHTML = `<p class="pg-note">Draw this (secretly):</p><p class="pm-prompt">${esc(v.prompt)}</p><canvas class="pm-canvas-phone" width="400" height="300"></canvas>
        <div class="pm-colors">${COLORS.map((c, i) => `<button type="button" class="pm-col ${i === 0 ? 'on' : ''}" style="background:${c}" data-c="${c}" aria-label="colour ${i + 1}"></button>`).join('')}<button type="button" class="join-btn pm-done">Done</button></div>`;
      const cv = body.querySelector('canvas'), ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 400, 300); ctx.lineWidth = 6; ctx.lineCap = ctx.lineJoin = 'round';
      let color = COLORS[0], pts = null;
      body.querySelectorAll('.pm-col').forEach((b) => b.addEventListener('click', () => { color = b.dataset.c; body.querySelectorAll('.pm-col').forEach((x) => x.classList.toggle('on', x === b)); }));
      const at = (e) => { const r = cv.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)]; };
      const flush = () => { if (pts?.length) up({ t: 'stroke', c: color, pts: pts.map((q) => [+q[0].toFixed(3), +q[1].toFixed(3)]) }); pts = null; };
      on(cv, 'pointerdown', (e) => { e.preventDefault(); cv.setPointerCapture?.(e.pointerId); pts = [at(e)]; ctx.strokeStyle = color; ctx.beginPath(); ctx.moveTo(pts[0][0] * 400, pts[0][1] * 300); ctx.lineTo(pts[0][0] * 400 + 0.1, pts[0][1] * 300); ctx.stroke(); });
      on(cv, 'pointermove', (e) => { if (!pts) return; const q = at(e); pts.push(q); ctx.lineTo(q[0] * 400, q[1] * 300); ctx.stroke(); if (pts.length >= 60) { flush(); pts = [q]; ctx.beginPath(); ctx.moveTo(q[0] * 400, q[1] * 300); } });
      on(cv, 'pointerup', flush); on(cv, 'pointercancel', flush);
      body.querySelector('.pm-done').addEventListener('click', () => { flush(); up({ t: 'done' }); body.innerHTML = '<p class="pg-big">✓ Done</p><p class="pg-note">Waiting for the others…</p>'; });
    },
  };

  return {
    // pm = the view the TV sent. A repeat of the same view (the TV resends every 1.5 s) changes nothing on screen.
    show(pm, me) {
      window.__pmMe = me;
      const key = JSON.stringify(pm);
      if (key === lastKey) return;
      lastKey = key;
      stop();
      (views[pm.kind] || views.wait)(pm);
    },
    reset() { stop(); lastKey = ''; body.innerHTML = ''; },
  };
}
