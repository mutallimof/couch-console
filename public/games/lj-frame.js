// Shows a LittleJS Arcade game (public/ext/littlejs, MIT) full screen in a same-origin frame and plays it for the phones:
//   pointer (aim) -> mouse moves, A -> left mouse button + Space, D-pad -> arrow keys, B -> back to the menu.
// The games read `event.code` and `event.x/y`, so synthetic events from this page are enough.
import { colorFor } from '../shared/protocol.js';

const KEYS = { UP: 'ArrowUp', DOWN: 'ArrowDown', LEFT: 'ArrowLeft', RIGHT: 'ArrowRight', A: 'Space' };

export function frameGame({ id, title, color, page, maxPlayers = 2, how = '' }) {
  let api, frame, raf, active = 1, paused = false, offs = [];

  const win = () => frame?.contentWindow;
  const key = (type, code) => {
    const w = win(); if (!w) return;
    w.document.dispatchEvent(new w.KeyboardEvent(type, { code, key: code === 'Space' ? ' ' : code, bubbles: true, cancelable: true }));
  };
  const mouse = (type, button = 0) => {
    const w = win(); if (!w || !api) return;
    const p = api.pointer(active) || { x: innerWidth / 2, y: innerHeight / 2 };
    w.document.dispatchEvent(new w.MouseEvent(type, { clientX: p.x, clientY: p.y, screenX: p.x, screenY: p.y, button, bubbles: true, cancelable: true }));
  };
  const tick = () => { raf = requestAnimationFrame(tick); if (!paused) mouse('mousemove'); };

  return {
    id, title, color, minPlayers: 1, maxPlayers,
    icon: `<svg viewBox="0 0 48 48" width="64" height="64" aria-hidden="true" fill="#fff"><circle cx="24" cy="24" r="14"/></svg>`,
    mount(container, gameApi) {
      api = gameApi;
      api.setCursor?.('crosshair');
      frame = Object.assign(document.createElement('iframe'), { src: `/ext/littlejs/games/${page}.html`, title });
      frame.className = 'lj-frame';
      frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;background:#000';
      container.append(frame);
      frame.addEventListener('load', () => win()?.focus());
      active = api.players[0]?.playerId || 1;
      api.onPointer(({ playerId }) => { active = playerId; });
      api.onButton(({ playerId, button, state }) => {
        const down = state === 'down';
        if (button === 'B') { if (down) api.exit(); return; }
        active = playerId;
        win()?.focus();
        if (button === 'A') { mouse(down ? 'mousedown' : 'mouseup'); key(down ? 'keydown' : 'keyup', 'Space'); return; }
        if (KEYS[button]) key(down ? 'keydown' : 'keyup', KEYS[button]);
      });
      raf = requestAnimationFrame(tick);
    },
    pause() { paused = true; win()?.setPaused?.(true); },
    resume() { paused = false; win()?.setPaused?.(false); win()?.focus(); },
    unmount() {
      cancelAnimationFrame(raf);
      frame?.remove();
      api = frame = null;
    },
  };
}
