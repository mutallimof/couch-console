// Racer v2 rules (the plan's section 5), without a browser: the six items and their counters, off-road, slipstream, the capped catch-up
// and honest computer drivers. npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { Race as BaseRace, topSpeed, rollItem, seeded, ITEMS, ITEM_INFO, SKILLS, RULES, FIXED_DT } from '../public/games/turbo-karts/ow-kart/rules.js';
import { createTrackModel, wrap } from '../public/games/turbo-karts/ow-kart/track-model.js';
import { TRACKS } from '../public/games/turbo-karts/kart-path.js';
import { GP_CHARACTERS as CHARACTERS } from '../public/games/turbo-karts/ow-kart/characters.js';

const T = createTrackModel(TRACKS[0]);
const L = T.length;
class Race extends BaseRace { constructor(o = {}) { super({ track: T, characters: CHARACTERS.slice(0, 8), ...o }); } }
const step = (race, t, input = {}) => { for (let i = 0; i < Math.round(t * 120); i++) race.update(FIXED_DT, input); };
function place(r, s, l = 0) {
  const p = T.surfaceAt(s, l);
  Object.assign(r, { s: wrap(s, L), progress: s, x: p.x, y: p.y, z: p.z, heading: p.heading, lateral: l });
}
// one human at `s`, everyone else parked far away and finished (so they cannot interfere), no boxes or coins
function solo(s = 60) {
  const race = new Race({ seed: 5 });
  race.start(); step(race, 3.1);
  race.coins = []; race.boxes = [];
  place(race.player, s);
  for (const r of race.racers.slice(1)) { place(r, 700 + r.id * 20); r.finishTime = 1000 + r.id; }
  return race;
}
// (the computer drivers drift-hop by themselves; `lastInput.drift` stops them starting a new hop, so a test decides who hops)
const live = (race, id, s, lateral = 0) => { const r = race.racers[id]; r.finishTime = null; place(r, s, lateral); r.lastInput = { drift: true }; r.hop = 0; return r; };

test('the six items are the plan\'s: Boost Berry, Spark Rocket, Oil Slick, Bubble Shield, Magnet Hook, Comet Warning, each with a counter', () => {
  assert.deepEqual([...ITEMS].sort(), ['comet', 'orb', 'seeker', 'slick', 'star', 'turbo']);
  assert.deepEqual(Object.fromEntries(ITEMS.map((i) => [i, ITEM_INFO[i].name])), { slick: 'Oil Slick', orb: 'Spark Rocket', seeker: 'Magnet Hook', turbo: 'Boost Berry', star: 'Bubble Shield', comet: 'Comet Warning' });
  for (const i of ITEMS) assert.ok(ITEM_INFO[i].counter && ITEM_INFO[i].effect, `${i} has an effect and a counter written down`);
  assert.equal(ITEM_INFO.turbo.counter, 'None, it is the reward');
});

test('Boost Berry: a speed burst', () => {
  const race = solo(); race.player.item = 'turbo';
  assert.equal(race.useItem(), true);
  assert.ok(race.player.boost > 2);
});

test('Spark Rocket flies straight ahead (no ricochet) and a drift-hop jumps over it', () => {
  const race = solo(100), r = race.player;
  r.item = 'orb'; race.useItem();
  const o = race.objects[0];
  assert.equal(o.type, 'orb'); assert.equal(o.lateralVelocity, 0, 'straight along the road');
  // a victim in its path who does NOT hop is spun; one who hops is not
  for (const [hop, spun] of [[0, true], [0.36, false]]) {
    const rr = solo(100), victim = live(rr, 1, 108);
    rr.player.item = 'orb'; rr.useItem();
    victim.speed = 20; victim.hop = hop;
    step(rr, 0.25);
    assert.equal(victim.spin > 0, spun, `hop ${hop}`);
  }
});

test('Oil Slick drops behind you and spins what drives onto it; a hop clears it', () => {
  for (const [hop, spun] of [[0, true], [0.3, false]]) {
    const race = solo(100); race.player.item = 'slick'; race.useItem();
    const o = race.objects[0]; assert.ok(o.s < race.player.s); assert.equal(o.speed, 0);
    const victim = live(race, 1, o.s - 1); victim.speed = 25; victim.hop = hop;
    step(race, 0.1);
    assert.equal(victim.spin > 0, spun, `hop ${hop}`);
  }
});

test('Bubble Shield absorbs exactly one hit, then it is gone; ramming a wall pops it', () => {
  const race = solo(), r = race.player;
  r.item = 'star'; race.useItem();
  assert.equal(r.shield, true);
  assert.equal(race.hit(r), false, 'the first hit is absorbed');
  assert.equal(r.shield, false, 'and the bubble pops');
  step(race, 2.5); // (the hit's grace time passes)
  assert.equal(race.hit(r), true, 'the second hit lands');
  // wall
  const w = solo(), q = w.player; q.shield = true;
  place(q, 200, T.wallHalf + 3); q.speed = 30; q.heading = T.surfaceAt(200, 0).heading + 0.6;
  step(w, 0.1);
  assert.equal(q.shield, false, 'the wall popped it');
});

test('Magnet Hook pulls you toward the kart ahead, and one brake tap breaks the pull', () => {
  const race = solo(100), r = race.player;
  live(race, 1, 135); // a kart 35 m ahead
  r.speed = 30; r.item = 'seeker';
  assert.equal(race.useItem(), true);
  assert.ok(r.hook && r.hook.target === 1, 'hooked onto the kart ahead');
  const before = r.speed;
  step(race, 0.5, { gas: true });
  assert.ok(r.speed > before + 4 && r.hook, `pulled: ${before} -> ${r.speed}`);
  step(race, 0.05, { gas: true, brake: true });
  assert.equal(r.hook, null, 'a brake tap breaks it');
  // nobody ahead: the hook fizzles into a small boost instead of being wasted
  const alone = solo(100); alone.player.item = 'seeker'; alone.useItem();
  assert.equal(alone.player.hook, null); assert.ok(alone.player.boost > 0.5);
});

test('Comet Warning: 1.5 s of warning on the leader, then the impact; a shield or a boost at that moment saves you', () => {
  const run = (setup, during) => {
    const race = solo(100);
    const leader = live(race, 1, 190); // the leader, ahead
    race.player.item = 'comet'; race.useItem();
    const events = []; race.onEvent = (e) => events.push(e);
    setup(leader);
    // the comet flies to the leader; then the warning runs
    let t = 0;
    while (t < 9 && !events.some((e) => e.type === 'hit' || e.type === 'dodge' || e.type === 'shieldPop')) {
      step(race, 0.05); t += 0.05;
      if (during && events.some((e) => e.type === 'warning')) during(leader);
    }
    return { race, leader, events, t };
  };
  const plain = run(() => {});
  assert.ok(plain.events.some((e) => e.type === 'warning' && e.racer === 1), 'the leader is warned');
  const w = plain.events.findIndex((e) => e.type === 'warning'), h = plain.events.findIndex((e) => e.type === 'hit');
  assert.ok(w >= 0 && h > w, 'warning first, hit after');
  assert.ok(Math.abs(plain.events[h].time - plain.events[w].time - RULES.cometWarning) < 0.1, 'about 1.5 s later');
  assert.ok(plain.leader.spin > 0);
  const shielded = run((l) => { l.shield = true; });
  assert.ok(shielded.events.some((e) => e.type === 'shieldPop') && shielded.leader.spin === 0, 'a shield absorbs it');
  // a boost timed to the impact: the leader keeps pressing a boost pad / berry through the warning
  const boosted = run(() => {}, (l) => { l.boost = Math.max(l.boost, 0.6); });
  assert.ok(boosted.events.some((e) => e.type === 'dodge') && boosted.leader.spin === 0, 'a boost at the moment of impact dodges it');
});

test('item odds depend on position: last place gets stronger items', () => {
  const a = seeded(1), b = seeded(1), front = {}, back = {};
  for (let i = 0; i < 9000; i++) { const x = rollItem(1, a), y = rollItem(8, b); front[x] = (front[x] || 0) + 1; back[y] = (back[y] || 0) + 1; }
  for (const k of ['turbo', 'star', 'comet']) assert.ok((back[k] || 0) > (front[k] || 0) * 2, k);
  assert.ok((front.slick || 0) > (back.slick || 0) * 3);
});

test('off-road costs 40% of the top speed (not more)', () => {
  assert.equal(RULES.offRoad, 0.6);
  const top = topSpeed(0);
  const run = (lateral) => { const race = solo(30), r = race.player; place(r, 30, lateral); r.speed = 34; step(race, 1.2, { gas: true }); return r.speed; };
  const off = run(T.roadHalf + 2.5), on = run(0);
  assert.ok(off <= top * 0.6 + 0.6 && off >= top * 0.6 - 2, `off-road ${off.toFixed(1)} of ${top}`);
  assert.ok(on > top * 0.9, `on the road ${on.toFixed(1)}`);
});

test('slipstream: a short time right behind a rival gives a small boost; beside it or far behind gives none', () => {
  // two human karts side by side in the rules: the rival ahead drives straight at 30 m/s, we follow at the same pace
  const run = (gap, lateral) => {
    const race = new Race({ seed: 5, humans: 2 });
    race.start(); step(race, 3.1, [{}, {}]);
    race.coins = []; race.boxes = [];
    const [me, rival] = race.humans;
    for (const r of race.racers.slice(2)) { place(r, 700 + r.id * 20); r.finishTime = 1000 + r.id; }
    place(me, 8); place(rival, 8 + gap, lateral); me.speed = rival.speed = 30;
    let top = 0;
    for (let i = 0; i < 300; i++) {
      race.update(FIXED_DT, [{ gas: true }, { gas: true }]);
      rival.speed = Math.min(rival.speed, 30); // (the rival cruises; we are free to go faster)
      top = Math.max(top, me.speed);
    }
    return { top, slip: me.slip };
  };
  const behind = run(9, 0), side = run(9, 6), far = run(40, 0);
  assert.ok(behind.slip > RULES.slipstreamTime, `slip ${behind.slip}`);
  assert.ok(behind.top > far.top + 1, `behind ${behind.top.toFixed(1)} vs far ${far.top.toFixed(1)}`);
  assert.ok(side.top <= far.top + 0.3 && side.slip === 0, 'beside a rival is not a slipstream');
  assert.ok(behind.top - far.top <= RULES.slipstreamMax + 0.8, 'and it stays small');
});

test('catch-up is capped at 6% and computer drivers never beat the top speed a human can reach', () => {
  assert.equal(RULES.catchUp, 0.06);
  for (const s of SKILLS) assert.ok(s <= 1, `skill ${s}`);
  for (const c of CHARACTERS.slice(0, 8)) assert.ok((c.skill ?? 1) <= 1, `${c.id} skill`);
  const race = solo(); const cpu = live(race, 1, 50); cpu.speed = 0;
  race.humans[0].progress = 900; // far ahead: the computer driver is as far behind as it can be
  step(race, 12);
  race.humans[0].progress = 900;
  assert.ok(cpu.speed <= topSpeed(0) * (1 + RULES.catchUp) + 0.1, `cpu speed ${cpu.speed.toFixed(1)}`);
});
