// Demo mode: ?demo=3 on the console link makes 3 virtual phones join the room by themselves (they play like a distracted friend would),
// so one person with a keyboard can start a game night and watch it run. They are real socket clients: the server and the TV page cannot tell
// them from phones. Only Party Mode has pretend players (a kart race needs real thumbs). Virtual phones stop when the page closes.
import { EV } from '../shared/protocol.js';
import { makeBot } from '../games/party-mode/bots.js';

const NAMES = ['Robo', 'Pixel', 'Nova', 'Pepper'], EMOJIS = ['🤖', '🐙', '🦄', '🐸'];

export function startDemo({ room, count }) {
  const phones = [];
  for (let i = 0; i < Math.min(3, count); i++) {
    const socket = window.io({ forceNew: true });
    const bot = makeBot(i + 2);
    let view = null, myId = 0, t0 = performance.now();
    const clientId = `demo-bot-${room}-${i}`;
    const join = () => socket.emit(EV.REMOTE_JOIN, { room, clientId, name: NAMES[i], emoji: EMOJIS[i], role: 'player' }, (res) => { if (res?.ok) myId = res.playerId; });
    socket.on('connect', join);
    socket.on(EV.PG_DOWN, (m) => { if (m?.view === 'pm' && (!m.to || m.to === myId)) view = m.pm; });
    const timer = setInterval(() => {
      if (!view) return;
      for (const msg of bot(view, (performance.now() - t0) / 1000)) {
        if (msg.op) socket.emit(EV.PG_UP, { t: 'pm', ...msg });
        else socket.emit(EV.PG_UP, { t: 'pm', op: 'in', msg });
      }
    }, 50);
    phones.push({ socket, timer });
  }
  return () => phones.forEach((p) => { clearInterval(p.timer); p.socket.close(); });
}
