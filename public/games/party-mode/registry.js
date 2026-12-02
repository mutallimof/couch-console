// The mini-games in Party Mode. To add one: write a module that follows contract.js, put it in ./minis/ and add its id here.
// (The contract test in tests/party-mode.test.mjs then checks it automatically.)
export const MINI_IDS = [
  'bumper-blobs', 'paint-rush', 'quick-draw', 'hot-potato', 'beat-tap', // action and reflex
  'air-hockey', 'juicy-slash', 'bowling', // the old arcade games, party-sized (a finger on the phone is the mallet, the blade, the throw)
  'odd-one-out', 'sketch-bluff', 'quiz-rush', // secret-phone games (no 3D needed)
  'kitchen-panic', // co-op
  'mirror-match', 'party-workout', // camera rounds (optional: they need the laptop's webcam, so the lobby has a switch for them)
];

// Load every mini-game module (a broken one is skipped and reported, so one bad game never blocks the evening)
export async function loadMinis(ids = MINI_IDS, base = new URL('./minis/', import.meta.url)) {
  const out = {}, failed = [];
  await Promise.all(ids.map(async (id) => {
    try { out[id] = await import(new URL(`${id}.js`, base).href); } catch (err) { failed.push({ id, error: String(err?.message || err) }); }
  }));
  return { minis: out, failed };
}
