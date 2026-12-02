// Party Mode scoring: round points, comeback power-ups and the end-of-night awards. Pure functions (no DOM), tested in tests/party-mode.test.mjs.
//
// A round gives each player a 0..100 score. Points by place: 1st 5, 2nd 3, 3rd 2, everyone else 1.
// Ties share the better place (two players tied for 1st both get 5, the next player is 3rd and gets 2).
// Comeback: the player who is last on the board (and at least COMEBACK_GAP points behind the leader) gets a one-round power-up:
// "Double Dip", their next round's points count twice. Nothing else changes, so the lead is never taken away, only the gap is made smaller.

export const ROUND_POINTS = [5, 3, 2, 1];
export const COMEBACK_GAP = 4;

export const pointsForPlace = (place) => ROUND_POINTS[Math.min(place, ROUND_POINTS.length) - 1];

// scores: { id: number }. Returns [{ id, score, place }] best first, ties sharing a place (1, 1, 3, 4 ...)
export function rankScores(scores) {
  const rows = Object.entries(scores).map(([id, score]) => ({ id: Number(id), score: Number.isFinite(score) ? score : 0 })).sort((a, b) => b.score - a.score || a.id - b.id);
  let place = 0;
  return rows.map((r, i) => {
    if (i === 0 || r.score !== rows[i - 1].score) place = i + 1;
    return { ...r, place };
  });
}

// One round: { id: { place, base, bonus, points } } where `powerUps` is the set of ids that hold Double Dip this round.
export function roundPoints(scores, powerUps = []) {
  const held = new Set(powerUps.map(Number));
  const out = {};
  for (const r of rankScores(scores)) {
    const base = pointsForPlace(r.place);
    const bonus = held.has(r.id) ? base : 0;
    out[r.id] = { place: r.place, score: r.score, base, bonus, points: base + bonus };
  }
  return out;
}

// totals: { id: points }. Who gets Double Dip for the next round? (nobody when there are fewer than 3 players or the board is close)
export function comebackPlayers(totals) {
  const ids = Object.keys(totals).map(Number);
  if (ids.length < 3) return [];
  const best = Math.max(...ids.map((i) => totals[i])), worst = Math.min(...ids.map((i) => totals[i]));
  if (best - worst < COMEBACK_GAP) return [];
  const last = ids.filter((i) => totals[i] === worst);
  return last.length === ids.length ? [] : last;
}

// The final board: [{ id, total, place }], ties share a place
export function finalBoard(totals, tieBreak = {}) {
  const rows = Object.entries(totals).map(([id, total]) => ({ id: Number(id), total, wins: tieBreak[id] || 0 })).sort((a, b) => b.total - a.total || b.wins - a.wins || a.id - b.id);
  let place = 0;
  return rows.map((r, i) => {
    if (i === 0 || r.total !== rows[i - 1].total || r.wins !== rows[i - 1].wins) place = i + 1;
    return { ...r, place };
  });
}

// Awards. `history` = [{ gameId, scores, places: { id: place }, standingsAfter: { id: place } }], `stats` = { statName: { id: n } },
// `gameAwards` = [{ id, title, stat }] collected from the games that were played. Everyone ends up with at least one award.
const PARTICIPATION = ['Crowd favourite', 'Good sport', 'Plucky underdog', 'Cheer captain', 'Couch legend', 'Snack champion', 'Never gave up', 'Team spirit'];

export function computeAwards({ ids, history, stats = {}, gameAwards = [], totals = {} }) {
  const awards = [];
  const give = (id, title, detail = '') => { if (!awards.some((a) => a.id === id && a.title === title)) awards.push({ id, title, detail }); };
  const top = (counts, min = 1) => {
    const best = Math.max(0, ...Object.values(counts));
    if (best < min) return [];
    return Object.keys(counts).map(Number).filter((i) => counts[i] === best);
  };
  if (ids.length > 1 && history.length) {
    const wins = Object.fromEntries(ids.map((i) => [i, history.filter((h) => h.places[i] === 1).length]));
    for (const i of top(wins, 2)) give(i, 'Round king', `${wins[i]} round wins`);
    if (history.length >= 3 && ids.length >= 3) {
      // Never last: not in the bottom place in any round (needs a full table, so "last" means something)
      const lastCount = Object.fromEntries(ids.map((i) => [i, history.filter((h) => h.places[i] === Math.max(...Object.values(h.places))).length]));
      for (const i of ids.filter((x) => lastCount[x] === 0)) give(i, 'Never last');
    }
    // Comeback kid: the biggest climb on the board from the lowest place they held to the final place
    if (history.length >= 2) {
      const final = history.at(-1).standingsAfter;
      const climb = Object.fromEntries(ids.map((i) => [i, Math.max(...history.map((h) => h.standingsAfter[i])) - final[i]]));
      for (const i of top(climb, 2)) give(i, 'Comeback kid', `up ${climb[i]} places`);
    }
  }
  for (const a of gameAwards) {
    const counts = stats[a.stat];
    if (!counts) continue;
    for (const i of top(Object.fromEntries(ids.map((x) => [x, counts[x] || 0])), 1)) give(i, a.title);
  }
  // Everyone wins something
  let k = 0;
  for (const i of ids) {
    if (awards.some((a) => a.id === i)) continue;
    give(i, PARTICIPATION[(k++ + i) % PARTICIPATION.length]);
  }
  void totals;
  return awards;
}
