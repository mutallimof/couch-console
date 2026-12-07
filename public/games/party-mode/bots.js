// Pretend phones for Party Mode: given what a phone's screen shows now (the view the TV sent), do the obvious thing a player would.
// Used by the tests (a whole evening without people) and by the demo mode (?demo=3 on the console link: virtual phones join the room).
// makeBot(id, rng) returns react(view, t) -> the messages to send now ([] = nothing). Call it a few times a second; it remembers what it did.
export function makeBot(id, rng = Math.random) {
  const done = new Set();
  let last = '';
  return function react(view, t = 0) {
    if (!view || typeof view !== 'object') return [];
    const key = JSON.stringify(view);
    if (key !== last) { last = key; done.delete('once'); }
    const once = !done.has('once') && (done.add('once'), true);
    const tick = (ms) => Math.round(t * 1000 / ms) !== Math.round((t - 0.05) * 1000 / ms); // true about once every `ms`
    switch (view.kind) {
      case 'vote': return once ? [{ op: 'vote', game: view.options[Math.floor(rng() * view.options.length)].id }] : [];
      case 'text': return once && !view.done ? [{ t: 'text', text: ['banana', 'cloud', 'rocket', 'sofa', 'jelly'][Math.floor(rng() * 5)] }] : [];
      case 'buttons': { const opts = view.options.filter((o) => !o.disabled); return once && !view.done && opts.length ? [{ t: 'pick', id: opts[Math.floor(rng() * opts.length)].id }] : []; }
      case 'draw': return once ? [{ t: 'stroke', c: '#2A2437', pts: [[0.15, 0.2], [0.5, 0.8], [0.85, 0.25]] }, { t: 'stroke', c: '#EB5757', pts: [[0.3, 0.5], [0.7, 0.5]] }, { t: 'done' }] : [];
      case 'stick': case 'tilt': return tick(250) ? [{ t: 'move', x: rng() * 2 - 1, y: rng() * 2 - 1 }, ...(view.action && rng() < 0.5 ? [{ t: 'act' }] : [])] : [];
      case 'pad': return tick(60) ? [{ t: 'pos', x: rng(), y: rng(), d: 1 }] : [];
      case 'tap': return once || (view.big && tick(900)) ? [{ t: 'tap' }] : [];
      case 'reflex': return once && view.phase === 'draw' ? [{ t: 'fire', ms: 160 + Math.floor(rng() * 200) }] : [];
      case 'potato': return view.holder === id && view.phase === 'play' && tick(700) ? [{ t: 'throw' }] : [];
      default: return [];
    }
  };
}
