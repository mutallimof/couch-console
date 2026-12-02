// Real play stats for the home screen's side panel, kept on this console (localStorage, nothing leaves the device):
// games played (today, per day for the last week) and lap times from Turbo Karts (best ever, and the recent ones).
// createStats(storage) takes any { getItem, setItem } so the tests can use a plain object.
const KEY = 'couch.stats.v1';
const DAYS = 7, LAPS_KEPT = 12;

const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function createStats(storage, now = () => new Date()) {
  const listeners = new Set();
  let data = { played: 0, days: {}, byGame: {}, laps: [], best: null };
  try {
    const saved = JSON.parse(storage.getItem(KEY) || 'null');
    if (saved && typeof saved === 'object') data = { ...data, ...saved };
  } catch { /* first run, or the saved value is unreadable: start fresh */ }

  const save = () => {
    // keep only what the panel shows (last two weeks of days)
    const keep = Object.keys(data.days).sort().slice(-14);
    data.days = Object.fromEntries(keep.map((k) => [k, data.days[k]]));
    try { storage.setItem(KEY, JSON.stringify(data)); } catch { /* storage full or blocked: stats just stay in memory */ }
    listeners.forEach((fn) => fn());
  };

  return {
    // A game was opened (hubs and Settings are not games: the caller decides)
    recordPlay(id) {
      data.played++;
      data.byGame[id] = (data.byGame[id] || 0) + 1;
      const k = dayKey(now());
      data.days[k] = (data.days[k] || 0) + 1;
      save();
    },
    // A human finished a lap (ms > 0); returns true if it is a new best
    recordLap(ms, track = '') {
      if (!(ms > 0) || !Number.isFinite(ms)) return false;
      ms = Math.round(ms);
      data.laps.push(ms);
      data.laps = data.laps.slice(-LAPS_KEPT);
      const isBest = !data.best || ms < data.best.ms;
      if (isBest) data.best = { ms, track };
      save();
      return isBest;
    },
    // Everything the panel needs: week = games per day, oldest first, ending today
    summary() {
      const week = [];
      for (let i = DAYS - 1; i >= 0; i--) {
        const d = now(); d.setDate(d.getDate() - i);
        week.push(data.days[dayKey(d)] || 0);
      }
      const top = Object.entries(data.byGame).sort((a, b) => b[1] - a[1])[0];
      return { played: data.played, today: week[DAYS - 1], week, bestLap: data.best, laps: [...data.laps], favorite: top ? top[0] : null, favoriteCount: top ? top[1] : 0 };
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}

// 83450 -> "1:23.45"
export function formatLap(ms) {
  const s = ms / 1000, m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(2).padStart(5, '0')}`;
}

// A series of numbers as the points of an SVG polyline in a 100 x 28 box (a flat dashed line when there is nothing yet)
export function sparkPoints(values, w = 100, h = 28, pad = 3) {
  if (!values.length) return '';
  const lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1;
  const step = values.length > 1 ? (w - pad * 2) / (values.length - 1) : 0;
  return values.map((v, i) => `${(pad + i * step).toFixed(1)},${(h - pad - ((v - lo) / span) * (h - pad * 2)).toFixed(1)}`).join(' ');
}
