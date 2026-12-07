// An adapter that lets one of the older full-screen games (the camera games) run as a Party Mode round.
// The old game is mounted in the round's TV element with a small stand-in for its `api` (the real one belongs to Party Mode itself):
//   - the game's input handlers are fed from Party Mode's own (and removed again at the end of the round, so nothing leaks into the next game)
//   - `exit()` ends the round, `reportWin(playerId)` records the winner and ends the round a few seconds later (so its result screen is seen)
//   - Party Mode presses the game's A button for it (the phones are busy being party pads), until the game has started
// Result: the winner scores 100, everybody else 50 (or everybody 50 when nobody won or time ran out). The round is capped at meta.seconds.
// These games need the laptop's webcam, so they are `optional` (the lobby has a "Camera rounds" switch, off by default) and `needsBrowser`.

const FORWARD = ['onButton', 'onPointer', 'onSwing', 'onWheel', 'onText', 'onBooth'];
const hubs = new WeakMap(); // real api -> { onButton: [fn], ... } (one forwarder per input kind for the whole evening)

function hubOf(api) {
  if (hubs.has(api)) return hubs.get(api);
  const hub = Object.fromEntries(FORWARD.map((k) => [k, []]));
  for (const k of FORWARD) api[k]?.((m) => hub[k].forEach((fn) => fn(m)));
  hubs.set(api, hub);
  return hub;
}

export function createLegacy({ meta, load, startsWithA = true }) {
  let host, players, app, container, over, winner, t, endAt, mounted, pressedAt, failed;
  const mine = { subs: [] };

  return {
    meta,
    init(list, h) {
      host = h; players = list; over = false; winner = null; t = 0; endAt = null; mounted = false; pressedAt = 0; failed = '';
      if (!host.root || !host.api) { failed = 'needs the TV page'; return; }
      host.root.innerHTML = '';
      container = document.createElement('div'); container.className = 'pm-legacy'; container.style.cssText = 'position:absolute;inset:0';
      host.root.append(container);
      const hub = hubOf(host.api);
      const reg = (kind) => (fn) => { hub[kind].push(fn); mine.subs.push([kind, fn]); };
      const real = host.api;
      const api2 = {
        mode: 'free', get players() { return real.players.filter((p) => players.some((q) => q.id === p.playerId)); },
        ...Object.fromEntries(FORWARD.map((k) => [k, reg(k)])),
        onParty: () => {}, partySend: () => {}, clock: real.clock, emitBooth: () => {}, setController: () => {}, setCursor: () => {},
        pointer: real.pointer, rumble: real.rumble, sound: real.sound, actions: () => {}, viewerHub: real.viewerHub,
        reportWin: (id) => { if (winner == null) { winner = id; endAt = t + 4; } },
        exit: () => { over = true; },
      };
      load().then((m) => {
        if (over) return;
        app = m.default; app.mount(container, api2); mounted = true; pressedAt = t;
      }).catch((err) => { failed = String(err?.message || err); over = true; });
    },
    update(dt) {
      if (over) return;
      t += dt;
      // press A for the game until it is running (a few tries: it may not see anybody yet)
      if (mounted && startsWithA && t - pressedAt > 1.2 && t < 14) {
        pressedAt = t;
        const hub = hubOf(host.api);
        for (const fn of hub.onButton) fn({ playerId: players[0].id, button: 'A', state: 'down' });
      }
      if (endAt !== null && t >= endAt) over = true;
      if (t >= meta.seconds) over = true;
    },
    render() {},
    onInput() {},
    isOver: () => over,
    result() {
      const scores = Object.fromEntries(players.map((p) => [p.id, winner == null ? 50 : p.id === winner ? 100 : 50]));
      return { scores, stats: { won: winner == null ? {} : { [winner]: 1 } } };
    },
    destroy() {
      try { app?.unmount?.(); } catch { /* ignore */ }
      app = null;
      const hub = host?.api ? hubOf(host.api) : null;
      if (hub) for (const [kind, fn] of mine.subs) { const i = hub[kind].indexOf(fn); if (i >= 0) hub[kind].splice(i, 1); }
      mine.subs.length = 0;
      container?.remove();
    },
    get error() { return failed; },
  };
}
