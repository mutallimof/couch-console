// Small records kept on this laptop (localStorage): the last app played and the best result of a game.
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage may be off: the records are optional */ } };

export const lastPlayed = () => read('couch.lastPlayed');
export const setLastPlayed = (id) => write('couch.lastPlayed', id);
// A best result: { value, text }; `lowerIsBetter` for times; `force` overwrites whatever is stored
export const bestOf = (id) => read(`couch.best.${id}`)?.text || '';
export function recordBest(id, value, text, lowerIsBetter = false, force = false) {
  const old = read(`couch.best.${id}`);
  if (old && !force && (lowerIsBetter ? old.value <= value : old.value >= value)) return false;
  write(`couch.best.${id}`, { value, text });
  return true;
}
// Numbers for the home screen's side panel: games opened and the minutes spent in them
export const playStats = () => read('couch.stats') || { played: 0, seconds: 0 };
export function addPlay(seconds = 0) { const s = playStats(); write('couch.stats', { played: s.played + 1, seconds: s.seconds + Math.max(0, Math.round(seconds)) }); }
