// A Party Mode evening as a plain state machine (no DOM, no clock of its own: the TV calls update(dt)), so it is fully testable.
//   lobby -> vote -> intro -> play -> points -> (vote -> intro -> play -> points)... -> final
// The TV app (public/games/party-mode.js) draws each phase and runs the mini-game during `play`; the session decides what comes next:
// which three games are on the vote, who gets the Double Dip comeback power-up, and the awards at the end.
import { roundPoints, comebackPlayers, finalBoard, computeAwards } from './scoring.js';

export const TIMES = { vote: 12, intro: 3.5, points: 7 };
export const MIN_ROUNDS = 5, MAX_ROUNDS = 8;
export const clampRounds = (n) => Math.max(MIN_ROUNDS, Math.min(MAX_ROUNDS, Math.round(Number(n)) || MIN_ROUNDS));

export function createSession({ players, games, rng = Math.random, rounds = MIN_ROUNDS }) {
  const roster = new Map(players.map((p) => [p.id, p]));
  const totals = Object.fromEntries(players.map((p) => [p.id, 0]));
  const wins = Object.fromEntries(players.map((p) => [p.id, 0]));
  const stats = {};              // { statName: { id: n } } collected from every game
  const gameAwards = [];         // [{ id, title, stat }] from the games that were played
  const history = [];
  const played = [];             // game ids, in order
  const s = { phase: 'lobby', round: 0, rounds: clampRounds(rounds), timer: 0, candidates: [], votes: {}, current: null, powerUps: [], last: null, final: null };
  const events = [];
  const emit = (e) => events.push(e);
  const ids = () => [...roster.keys()];
  const fits = (g) => ids().length >= g.minPlayers && ids().length <= g.maxPlayers;

  function setPhase(phase, timer = 0) { s.phase = phase; s.timer = timer; emit({ type: 'phase', phase }); }

  // Three games that fit this many players and have not been played yet (the pool refills once everything fit has been played)
  function pickCandidates() {
    let pool = games.filter((g) => fits(g) && !played.includes(g.id));
    if (!pool.length) pool = games.filter((g) => fits(g) && g.id !== played.at(-1));
    if (!pool.length) pool = games.filter(fits);
    const bag = [...pool], out = [];
    while (bag.length && out.length < 3) out.push(bag.splice(Math.floor(rng() * bag.length), 1)[0]);
    return out;
  }

  function openVote() {
    s.round += 1;
    s.candidates = pickCandidates();
    s.votes = {};
    if (s.candidates.length <= 1) return pick(s.candidates[0]);
    setPhase('vote', TIMES.vote);
  }

  function pick(game) {
    if (!game) { emit({ type: 'error', message: 'No game fits this many players' }); return endNight(); }
    s.current = game;
    played.push(game.id);
    if (game.awards) for (const a of game.awards) if (!gameAwards.some((x) => x.id === a.id)) gameAwards.push(a);
    setPhase('intro', TIMES.intro);
  }

  function resolveVote() {
    const count = {};
    for (const gid of Object.values(s.votes)) count[gid] = (count[gid] || 0) + 1;
    const best = Math.max(0, ...Object.values(count));
    const top = s.candidates.filter((g) => (count[g.id] || 0) === best);
    pick(top[Math.floor(rng() * top.length)]);
  }

  function endNight() {
    const board = finalBoard(totals, wins);
    s.final = { board, awards: computeAwards({ ids: ids(), history, stats, gameAwards, totals }), totals: { ...totals } };
    setPhase('final');
  }

  const api = {
    get state() { return s; },
    get players() { return [...roster.values()]; },
    get totals() { return { ...totals }; },
    get played() { return [...played]; },
    drain() { return events.splice(0); },

    start() { if (s.phase === 'lobby' && roster.size >= 1) openVote(); },
    // A phone votes (or changes its vote) while the vote is open; it closes at once when everyone has voted
    vote(id, gameId) {
      if (s.phase !== 'vote' || !roster.has(id) || !s.candidates.some((g) => g.id === gameId)) return false;
      s.votes[id] = gameId;
      if (ids().every((i) => s.votes[i])) resolveVote();
      return true;
    },
    // The host skips a waiting screen (vote, intro, points)
    skip() {
      if (s.phase === 'vote') resolveVote();
      else if (s.phase === 'intro') setPhase('play');
      else if (s.phase === 'points') api.next();
    },
    // A player arrives or leaves mid-evening (their points stay on the board)
    setPlayers(list) {
      roster.clear();
      for (const p of list) { roster.set(p.id, p); if (!(p.id in totals)) { totals[p.id] = 0; wins[p.id] = 0; } }
    },
    // The TV calls this when the mini-game says it is over: result = { scores: { id: 0..100 }, stats?: { statName: { id: n } } }
    roundDone(result) {
      if (s.phase !== 'play') return null;
      const scores = {};
      for (const i of ids()) scores[i] = Math.max(0, Math.min(100, Number(result?.scores?.[i]) || 0));
      const pts = roundPoints(scores, s.powerUps);
      for (const i of ids()) totals[i] += pts[i].points;
      const tied = new Set(ids().map((x) => scores[x])).size === 1; // (a round everyone drew is nobody's win)
      for (const i of ids()) if (pts[i].place === 1 && !tied) wins[i] += 1;
      for (const [name, byId] of Object.entries(result?.stats || {})) {
        stats[name] ||= {};
        for (const [i, n] of Object.entries(byId)) stats[name][i] = (stats[name][i] || 0) + (Number(n) || 0);
      }
      const places = Object.fromEntries(ids().map((i) => [i, pts[i].place]));
      const standing = Object.fromEntries(finalBoard(totals, wins).map((r) => [r.id, r.place]));
      history.push({ gameId: s.current.id, scores, places, standingsAfter: standing });
      const used = [...s.powerUps];
      s.powerUps = s.round < s.rounds ? comebackPlayers(totals) : [];
      s.last = { gameId: s.current.id, title: s.current.title, round: s.round, rows: ids().map((i) => ({ id: i, ...pts[i], total: totals[i] })).sort((a, b) => a.place - b.place || a.id - b.id), used, comeback: [...s.powerUps] };
      emit({ type: 'round', last: s.last });
      setPhase('points', TIMES.points);
      return s.last;
    },
    // After the points screen: the next vote, or the end of the night
    next() {
      if (s.phase !== 'points') return;
      if (s.round >= s.rounds) endNight(); else openVote();
    },
    restart() {
      for (const i of Object.keys(totals)) { totals[i] = 0; wins[i] = 0; }
      for (const k of Object.keys(stats)) delete stats[k];
      history.length = 0; played.length = 0; gameAwards.length = 0;
      Object.assign(s, { phase: 'lobby', round: 0, timer: 0, candidates: [], votes: {}, current: null, powerUps: [], last: null, final: null });
      emit({ type: 'phase', phase: 'lobby' });
    },
    update(dt) {
      if (s.timer > 0 && (s.phase === 'vote' || s.phase === 'intro' || s.phase === 'points')) {
        s.timer = Math.max(0, s.timer - dt);
        if (s.timer === 0) api.skip();
      }
      return api.drain();
    },
  };
  return api;
}
