// The mini-game contract. A mini-game is a small ES module (public/games/party-mode/minis/<id>.js) with these exports:
//
//   meta      { id, title, how, minPlayers, maxPlayers, seconds, awards? }
//               `how` is ONE short line shown for 3 seconds before the round (explained in 5 seconds or it is cut);
//               `seconds` is the round length, 45 to 75; `awards` = [{ id, title, stat }] lets the end screen name a best player.
//   init(players, host)   start a round. players = [{ id, name, color, emoji }]. host = { root, send(to, view), sound, rng, clock }:
//                         `root` is the TV element to draw in (null in tests), send(playerId | null, view) puts a screen on a phone.
//   update(dt)            advance the rules by dt seconds (called ~60 times a second; never touches the DOM)
//   render()              draw the TV picture into host.root (must do nothing when root is null)
//   onInput(playerId, msg) a message from that player's phone
//   result()              { scores: { id: 0..100 }, stats?: { name: { id: n } } }  (callable at any time; final once isOver())
//   isOver()              true when the round has ended
//   destroy?()            optional clean-up
//
// Games keep their state in module variables: only one runs at a time.

export const SECONDS_MIN = 45, SECONDS_MAX = 75;
const FUNCTIONS = ['init', 'update', 'render', 'onInput', 'result', 'isOver'];

// Returns a list of problems (empty = the module follows the contract)
export function checkGame(mod) {
  const bad = [];
  const m = mod?.meta;
  if (!m) return ['no meta export'];
  if (!/^[a-z][a-z0-9-]*$/.test(m.id || '')) bad.push('meta.id must be a lowercase slug');
  if (!m.title || m.title.length > 24) bad.push('meta.title is required (24 characters at most)');
  if (!m.how || m.how.length > 90) bad.push('meta.how is required and must be one short line (90 characters at most)');
  if (!(m.minPlayers >= 1 && m.maxPlayers >= m.minPlayers && m.maxPlayers <= 8)) bad.push('meta.minPlayers / maxPlayers are wrong (1 to 8)');
  if (!(m.seconds >= SECONDS_MIN && m.seconds <= SECONDS_MAX)) bad.push(`meta.seconds must be ${SECONDS_MIN} to ${SECONDS_MAX}`);
  for (const f of FUNCTIONS) if (typeof mod[f] !== 'function') bad.push(`missing function ${f}()`);
  return bad;
}

// Run a mini-game with no screen, as the tests do: `bots(playerId, t, views)` returns the messages that phone would send at second t
// (`views` = everything the game has put on phones so far, [{ to, view }], so a bot can react to what its phone shows).
export function simulate(mod, players, { rng = Math.random, bots = () => [], step = 0.05, sent = [] } = {}) {
  const host = { root: null, send: (to, view) => sent.push({ to, view }), sound: { play() {} }, rng, clock: { now: () => 0 } };
  mod.init(players, host);
  const limit = mod.meta.seconds * 1.3 + 5;
  let t = 0;
  while (!mod.isOver() && t < limit) {
    for (const p of players) for (const msg of bots(p.id, t, sent) || []) mod.onInput(p.id, msg);
    mod.update(step);
    mod.render();
    t += step;
  }
  const out = { over: mod.isOver(), seconds: t, result: mod.result() };
  mod.destroy?.();
  return out;
}

// Is a result valid? (every player has a finite score 0..100)
export function checkResult(result, players) {
  const bad = [];
  if (!result || typeof result.scores !== 'object') return ['result() must return { scores }'];
  for (const p of players) {
    const v = result.scores[p.id];
    if (!Number.isFinite(v) || v < 0 || v > 100) bad.push(`score for player ${p.id} is ${v}`);
  }
  return bad;
}

// The screen a phone shows now: the last view sent to it (or to everybody)
export const latestView = (sent, id) => { for (let i = sent.length - 1; i >= 0; i--) if (sent[i].to === id || sent[i].to == null) return sent[i].view; return null; };
