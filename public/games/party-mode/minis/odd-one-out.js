// Odd One Out (3 to 8 players): everyone gets a secret word on their phone, except one player who gets a different (but related) one.
// Type a one-word clue, read everyone's clues on the TV, talk it over, then vote for who you think has the other word.
// The odd one wins by blending in. Phone: 'text' (clue), then 'buttons' (vote). Score: caught = detectives 100 / odd 0, escaped = odd 100.
import { esc, pick, clamp } from './util.js';

export const meta = {
  id: 'odd-one-out', title: 'Odd One Out', how: 'Everyone has the same secret word but one. Give a clue, then find the odd one!',
  minPlayers: 3, maxPlayers: 8, seconds: 60,
  awards: [{ id: 'bluffer', title: 'Best bluffer', stat: 'escaped' }, { id: 'sleuth', title: 'Sharpest detective', stat: 'caught' }],
};

// [the word most people get, the word the odd one gets]
export const PAIRS = [
  ['Pizza', 'Pasta'], ['Beach', 'Desert'], ['Guitar', 'Violin'], ['Cat', 'Fox'], ['Coffee', 'Tea'], ['Rain', 'Snow'], ['Football', 'Rugby'], ['Castle', 'Palace'],
  ['Moon', 'Sun'], ['Bicycle', 'Scooter'], ['Pirate', 'Viking'], ['Burger', 'Hot dog'], ['Piano', 'Organ'], ['Train', 'Tram'], ['Ice cream', 'Frozen yogurt'],
  ['Wizard', 'Witch'], ['Robot', 'Alien'], ['Sofa', 'Armchair'], ['Pancake', 'Waffle'], ['Dolphin', 'Shark'], ['Library', 'Bookshop'], ['Tent', 'Cabin'],
  ['Lemon', 'Lime'], ['Whale', 'Seal'], ['Jungle', 'Forest'], ['Chess', 'Draughts'], ['Pillow', 'Cushion'], ['Dragon', 'Dinosaur'], ['Camera', 'Binoculars'], ['Popcorn', 'Crisps'],
];

const T = { clue: 24, talk: 10, vote: 16, reveal: 9 };
let host, players, rng, phase, timer, word, odd, clues, votes, over, scores, caught, tally, pair;

export function init(list, h) {
  host = h; players = list; rng = h.rng || Math.random; over = false;
  pair = pick(rng, PAIRS);
  const flip = rng() < 0.5; // which word is the "main" one is random too
  word = flip ? [pair[1], pair[0]] : pair;
  odd = pick(rng, list).id;
  clues = {}; votes = {}; scores = {}; caught = null; tally = {};
  setPhase('clue');
}

function setPhase(p) {
  phase = p; timer = T[p];
  for (const pl of players) host.send(pl.id, phoneView(pl.id));
}

export function phoneView(id) {
  if (phase === 'clue') return { kind: 'text', title: 'Your secret word', secret: id === odd ? word[1] : word[0], prompt: 'Type ONE word that hints at it', max: 18, done: !!clues[id] };
  if (phase === 'talk') return { kind: 'card', title: id === odd ? word[1] : word[0], text: 'Talk it over! Who has a different word?' };
  if (phase === 'vote') return { kind: 'buttons', prompt: 'Who is the odd one out?', options: players.filter((p) => p.id !== id).map((p) => ({ id: p.id, label: p.name, color: p.color })), done: votes[id] != null };
  return { kind: 'wait', text: phase === 'reveal' ? 'Look at the TV!' : '' };
}

export function onInput(id, msg) {
  if (over) return;
  if (phase === 'clue' && msg.t === 'text' && !clues[id]) {
    const text = String(msg.text || '').trim().slice(0, 18);
    if (text) { clues[id] = text; host.send(id, phoneView(id)); if (players.every((p) => clues[p.id])) timer = Math.min(timer, 0.4); }
  } else if (phase === 'vote' && msg.t === 'pick' && votes[id] == null && players.some((p) => p.id === msg.id && p.id !== id)) {
    votes[id] = msg.id; host.send(id, phoneView(id));
    if (players.every((p) => votes[p.id] != null)) timer = Math.min(timer, 0.4);
  }
}

export function update(dt) {
  if (over) return;
  timer -= dt;
  if (timer > 0) return;
  if (phase === 'clue') { for (const p of players) clues[p.id] ||= '…'; setPhase('talk'); }
  else if (phase === 'talk') setPhase('vote');
  else if (phase === 'vote') { settle(); setPhase('reveal'); }
  else if (phase === 'reveal') over = true;
}

// Who got the most votes? A clear winner of the vote who is the odd one = caught. Anything else = the odd one escaped.
function settle() {
  tally = {};
  for (const v of Object.values(votes)) tally[v] = (tally[v] || 0) + 1;
  const top = Math.max(0, ...Object.values(tally));
  const leaders = Object.keys(tally).filter((k) => tally[k] === top).map(Number);
  caught = leaders.length === 1 && leaders[0] === odd;
  scores = {};
  for (const p of players) {
    if (p.id === odd) scores[p.id] = caught ? 0 : 100;
    else scores[p.id] = votes[p.id] === odd ? 100 : caught ? 45 : 15; // a right vote is best; being right with the group still counts a little
  }
}

export function isOver() { return over; }

export function result() {
  const s = Object.keys(scores).length ? scores : Object.fromEntries(players.map((p) => [p.id, 0]));
  return {
    scores: Object.fromEntries(players.map((p) => [p.id, clamp(s[p.id] ?? 0, 0, 100)])),
    stats: { escaped: { [odd]: caught === false ? 1 : 0 }, caught: Object.fromEntries(players.filter((p) => votes[p.id] === odd).map((p) => [p.id, 1])) },
  };
}

export function render() {
  const root = host?.root;
  if (!root) return;
  const left = Math.max(0, Math.ceil(timer));
  const who = (p) => `<li style="--player:${p.color}"><i></i><b>${esc(p.name)}</b><span class="pm-clue">${phase === 'clue' ? (clues[p.id] ? '✓ ready' : '…') : esc(clues[p.id] || '')}</span>${phase === 'vote' ? `<em>${votes[p.id] != null ? 'voted' : ''}</em>` : ''}${phase === 'reveal' ? `<em>${tally[p.id] || 0} votes</em>` : ''}</li>`;
  const head = { clue: 'Type a clue on your phone', talk: 'Talk it over!', vote: 'Vote on your phone', reveal: caught ? 'Caught!' : 'The odd one got away!' }[phase];
  const reveal = phase === 'reveal' ? `<p class="pm-reveal"><b style="color:${players.find((p) => p.id === odd)?.color}">${esc(players.find((p) => p.id === odd)?.name)}</b> had “${esc(word[1])}”. Everyone else had “${esc(word[0])}”.</p>` : '';
  const html = `<div class="pm-social"><p class="pm-kicker">Odd One Out · ${left}s</p><h1>${head}</h1>${reveal}<ul class="pm-list">${players.map(who).join('')}</ul></div>`;
  if (root._html !== html) { root._html = html; root.innerHTML = html; }
}
