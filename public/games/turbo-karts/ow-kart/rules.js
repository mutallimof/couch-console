// The kart race rules: handling, drifting with three turbo levels, boosts, coins, item boxes and
// the items themselves, glide ramps, kart-to-kart bumping, the computer drivers and laps.
// No graphics or DOM: fixed 120 Hz steps, seeded, tested in Node (tests/ow-kart-*.test.mjs).
// Ported from the upstream project's kart game, logic.js (MIT, Copyright (c) 2026 Patrick Sun; see
// THIRD_PARTY_NOTICES.md). Physics numbers and formulas are unchanged. Changes:
//   - the track is an object passed in (this.track), not module globals;
//   - several human players (split screen), not exactly one;
//   - our own item and character names. v2 (the plan's section 5): the six items are Boost Berry, Spark Rocket, Oil Slick, Bubble Shield,
//     Magnet Hook and Comet Warning, each with a counter (see ITEM_INFO); off-road, slipstream and catch-up numbers are in RULES;
//   - the imported-course, anti-gravity and ramp-jump branches are removed.
import { contactResponse, kartContact } from './contact.js';
import { roadFrame } from './frame.js';
import { wrap, clamp, angle } from './track-model.js';

// The six items. The ids are old, the names and behavior are the plan's:
//   slick = Oil Slick (dropped behind you, spins what hits it) · orb = Spark Rocket (a straight shot forward)
//   seeker = Magnet Hook (pulls you toward the kart ahead) · turbo = Boost Berry (a speed burst)
//   star = Bubble Shield (absorbs one hit) · comet = Comet Warning (hits the leader after a 1.5 s warning)
export const ITEMS = ['slick', 'orb', 'seeker', 'turbo', 'star', 'comet'];
export const ITEM_INFO = {
  turbo: { name: 'Boost Berry', effect: 'A speed burst', counter: 'None, it is the reward' },
  orb: { name: 'Spark Rocket', effect: 'A straight shot forward', counter: 'Jump or drift-hop over it' },
  slick: { name: 'Oil Slick', effect: 'Dropped behind you, spins what it hits', counter: 'Hop over it' },
  star: { name: 'Bubble Shield', effect: 'Absorbs one hit', counter: 'Pops if you ram a wall' },
  seeker: { name: 'Magnet Hook', effect: 'Pulls you toward the kart ahead', counter: 'Brake-tap to break the pull' },
  comet: { name: 'Comet Warning', effect: 'Targets the leader after a 1.5 s warning', counter: 'A shield, or a boost timed to the impact' },
};
// The numbers of the v2 feel (the debug tuning panel can change them while you play: ?debug=1)
// Live handling tuning (the ?debug=1 panel, see karts-tuning.js): grip scales the steering, drift the sideways pull of a drift, boost the length of drift boosts
export const FEEL = { grip: 1, drift: 1, boost: 1 };
export const RULES = {
  offRoad: 0.6,          // off-road keeps 60% of the top speed (it slows you by 40%)
  catchUp: 0.06,         // the computer drivers' catch-up is capped at 6%
  cometWarning: 1.5,     // seconds between the warning and the comet's impact
  hookTime: 2.4, hookPull: 26, hookMax: 47, // Magnet Hook: how long it holds, how hard it pulls (m/s^2), the speed it can reach
  slipstreamGap: 16, slipstreamLane: 2.6, slipstreamTime: 0.7, slipstreamMax: 3, // behind a rival for 0.7 s: up to +3 m/s
  hopSafe: 0.05,        // a kart this deep into a hop (seconds left) is in the air: it jumps Spark Rockets and Oil Slicks
  shieldWallAngle: 0.25, shieldWallSpeed: 14, // ramming a wall faster than this, at more than this angle (radians), pops the bubble
};
export const FIXED_DT = 1 / 120;
// Computer drivers' skill: how close they get to the top speed (the human players ignore it)
export const SKILLS = [0.96, 0.94, 0.93, 0.99, 0.92, 1.0, 0.97, 0.91]; // (none above 1: the computer never out-drives a human's top speed)
export const EVENT_TYPES = [
  'countdown', 'go', 'rocket', 'burnout', 'hop', 'drift', 'turbo', 'boost', 'coin', 'box', 'itemReady',
  'useItem', 'hit', 'wall', 'glider', 'land', 'lap', 'finalLap', 'finish', 'results', 'bump', 'contact', 'hazard',
  'warning', 'dodge', 'shieldPop', 'hookBreak', 'slipstream',
];

export function seeded(seed = 381) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function topSpeed(coins = 0) { return 36 + clamp(coins, 0, 10) * 0.55; }
export function turboTier(charge) { return charge >= 3.4 ? 3 : charge >= 2 ? 2 : charge >= 0.8 ? 1 : 0; }

export function rollItem(position, rng = Math.random) {
  const rear = clamp((position - 1) / 7, 0, 1);
  // order: slick, orb, seeker, turbo, star, comet (more helpful items the further back you are)
  const weights = [0.42 * (1 - rear) + 0.04, 0.36 * (1 - rear) + 0.07, 0.16, 0.04 + 0.29 * rear, 0.01 + 0.26 * rear, 0.01 + 0.16 * rear];
  let n = clamp(rng(), 0, 0.999999) * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) {
    n -= weights[i];
    if (n < 0) return ITEMS[i];
  }
  return 'turbo';
}

// A kart's 1..5 stats nudge the handling a little (3 = exactly the upstream project's numbers)
const kitOf = (kart) => kart ? { top: 1 + (kart.speed - 3) * 0.015, accel: 1 + (kart.accel - 3) * 0.06, turn: 1 + (kart.handling - 3) * 0.04 } : { top: 1, accel: 1, turn: 1 };

function makeRacer(T, character, i, humans, kart) {
  // Grid: two columns behind the line, the human players at the back
  const grid = i < humans ? 7 - i : i - humans;
  const progress = -8 - Math.floor(grid / 2) * 6 - (grid % 2) * 0.5, side = grid % 2 ? 3 : -3;
  const p = T.surfaceAt(progress, side);
  return {
    id: i, character, kit: kitOf(kart), skill: character.skill ?? SKILLS[i % SKILLS.length], progress, s: wrap(progress, T.length),
    x: p.x, z: p.z, y: p.y, heading: p.heading, lateral: side,
    speed: 0, sideVelocity: 0, contactCooldown: 0, contactAnimation: 0, steer: 0, coins: 0, lap: 1,
    nextCheckpoint: T.length / 8, checkpoints: 0, finishTime: null,
    drift: 0, charge: 0, tier: 0, hop: 0, boost: 0, star: 0, spin: 0, invulnerable: 0,
    gliding: false, flight: 0, flightY: 0, flightV: 0, item: null, roulette: 0, gasDownAt: null,
    lastInput: {}, itemDelay: 3 + i * 0.37, wallCooldown: 0, bumpCooldown: 0, hazardCooldown: 0,
    shield: false, hook: null, slip: 0, slipping: false,
  };
}

export class Race {
  /**
   * track: a track model (track-model.js). characters: the 8 racers' characters, the human players
   * first (humans = how many). laps: 1 or 3.
   */
  constructor({ track, characters, karts = [], humans = 1, seed = 381, laps = 3, burnout = true, onEvent = () => {} }) {
    this.track = track;
    this.burnout = burnout; // holding GAS far too early at the start spins you out (the upstream MIT project). Off in our game: Auto-gas holds GAS.
    this.laps = laps === 1 ? 1 : 3;
    this.finishedAt = null;
    this.seed = seed;
    this.rng = seeded(seed);
    this.onEvent = onEvent;
    this.state = 'ready';
    this.time = 0;
    this.raceTime = 0;
    this.accumulator = 0;
    this.racers = characters.slice(0, 8).map((c, i) => makeRacer(track, c, i, humans, karts[i]));
    this.humans = this.racers.slice(0, humans);
    this.player = this.racers[0];
    this.objects = [];
    this.nextId = 1;
    this.finishOrder = [];
    this.boxes = track.itemRows.map((p, id) => ({ ...p, id, respawn: 0 }));
    this.coins = track.coinSpots.map((p, id) => ({ ...p, id, respawn: 0 }));
    // Track hazards (ours): fixed places from the track model; movers are a pure function of the race time, so a race replays the same
    this.hazards = (track.hazards || []).map((h) => ({ ...h, hitAt: null }));
    this.count = 3;
    this.pendingItem = this.humans.map(() => false);
  }
  emit(type, racer = this.player, extra = {}) {
    this.onEvent({ type, racer: racer.id, time: this.time, ...extra });
  }
  start() {
    if (this.state !== 'ready') return;
    this.state = 'countdown';
    this.time = 0;
    this.emit('countdown', this.player, { count: 3 });
  }
  get standings() {
    return [...this.racers].sort((a, b) => (a.finishTime !== null
      ? (b.finishTime !== null ? a.finishTime - b.finishTime : -1)
      : (b.finishTime !== null ? 1 : b.progress - a.progress)));
  }
  position(r) { return this.standings.indexOf(r) + 1; }
  /** Where a mover is across the road (metres from the center line) at race time t */
  hazardLateral(h, t = this.raceTime) {
    return h.lateral + (h.span ? h.span * Math.sin((t / h.period + h.phase) * Math.PI * 2) : 0);
  }
  /** The wind's side push (m/s, + = to the right) in a gust zone at race time t */
  gustPush(h, t = this.raceTime) { return h.force * Math.sin((t / h.period + h.phase) * Math.PI * 2); }

  /** inputs: one { gas, brake, drift, item, steer } per human player (an array), or a single object for one player */
  update(dt, inputs = []) {
    if (!Number.isFinite(dt) || dt <= 0 || this.state === 'ready') return;
    const list = Array.isArray(inputs) ? inputs : [inputs];
    // A long background stall pauses instead of running a race without the drivers.
    this.accumulator += Math.min(dt, 0.25);
    list.forEach((inp, i) => { if (inp?.item) this.pendingItem[i] = true; });
    while (this.accumulator + 1e-10 >= FIXED_DT) {
      this.step(FIXED_DT, this.humans.map((_, i) => ({ ...(list[i] || {}), item: this.pendingItem[i] })));
      this.pendingItem = this.humans.map(() => false);
      this.accumulator -= FIXED_DT;
    }
  }

  step(dt, inputs) {
    this.time += dt;
    if (this.state === 'countdown') {
      this.humans.forEach((h, i) => {
        const input = inputs[i] || {};
        if (input.gas && !h.lastInput.gas) h.gasDownAt = this.time;
        if (!input.gas) h.gasDownAt = null;
        h.lastInput = { ...input };
      });
      const n = Math.max(0, 3 - Math.floor(this.time));
      if (n !== this.count) {
        this.count = n;
        if (n) this.emit('countdown', this.player, { count: n });
      }
      if (this.time + 1e-9 < 3) return;
      this.state = 'racing';
      this.count = 0;
      this.emit('go');
      for (const h of this.humans) {
        // Rocket start: press GAS in the second-light window; hold it too early and the tyres burn out
        const held = h.gasDownAt === null ? 0 : 3 - h.gasDownAt;
        if (held >= 0.7 && held <= 1.5) { h.boost = 1.8; h.speed = 24; this.emit('rocket', h); }
        else if (held > 1.8 && this.burnout) { h.spin = 1.05; this.emit('burnout', h); }
      }
    }
    this.raceTime += dt;
    for (const p of [...this.boxes, ...this.coins]) p.respawn = Math.max(0, p.respawn - dt);
    const oldProgress = new Map(this.racers.map((r) => [r.id, r.progress]));
    for (const r of this.racers) {
      const hi = this.humans.indexOf(r), auto = hi < 0 || r.finishTime !== null;
      this.move(r, auto ? this.cpuInput(r) : inputs[hi], dt, auto);
    }
    this.collisions(dt);
    this.updateObjects(dt, oldProgress);
    // Same-step finishes are ordered by their interpolated line-crossing time, not array order
    this.finishOrder = this.racers.filter((r) => r.finishTime !== null).sort((a, b) => a.finishTime - b.finishTime).map((r) => r.id);
    for (const h of this.humans) {
      if (h.finishTime !== null && !h.finishAnnounced) { h.finishAnnounced = true; this.emit('finish', h); }
    }
    if (this.state === 'racing' && this.humans.every((h) => h.finishTime !== null)) {
      this.state = 'finishing';
      this.finishedAt = this.time;
    }
    if (this.state === 'finishing' && this.finishOrder.length === this.racers.length) this.showResults();
  }
  showResults() {
    if (this.state !== 'finishing') return;
    this.state = 'results';
    this.emit('results');
  }

  cpuInput(r) {
    // Pure pursuit: aim at a point ahead on the road, in a lane that wanders a little
    const T = this.track;
    const lead = clamp(9 + Math.abs(r.speed) * 0.32, 9, 23), lane = Math.sin(this.raceTime * 0.19 + r.id * 2.1) * 3.5;
    const aim = this.avoidLane(r, lane);
    const p = T.surfaceAt(r.s + lead, aim), desired = Math.atan2(p.x - r.x, -(p.z - r.z));
    const steer = clamp(angle(desired - r.heading) * 2.8, -1, 1);
    r.itemDelay -= FIXED_DT;
    return { gas: true, steer, drift: Math.abs(steer) > 0.22 && r.speed > 22 && !r.gliding, item: !!r.item && r.itemDelay < 0 };
  }

  // Computer drivers look a little ahead and pick a lane beside a mover instead of driving into it
  avoidLane(r, lane) {
    const L = this.track.length, half = this.track.roadHalf - 2;
    for (const h of this.hazards) {
      if (h.type !== 'mover') continue;
      const ahead = wrap(h.s - r.s, L);
      if (ahead > 34) continue;
      const there = this.hazardLateral(h, this.raceTime + ahead / Math.max(12, r.speed)), gap = h.radius + 3;
      if (Math.abs(there - lane) > gap) continue;
      const side = lane >= there ? 1 : -1;
      lane = Math.abs(there + side * gap) <= half ? there + side * gap : there - side * gap;
    }
    return clamp(lane, -half, half);
  }

  move(r, raw, dt, auto = false) {
    const T = this.track, L = T.length;
    const input = {
      gas: !!raw.gas, brake: !!raw.brake, drift: !!raw.drift, item: !!raw.item,
      steer: Number.isFinite(raw.steer) ? clamp(raw.steer, -1, 1) : 0,
    };
    for (const k of ['hop', 'boost', 'spin', 'invulnerable', 'wallCooldown', 'bumpCooldown', 'contactCooldown', 'contactAnimation', 'hazardCooldown']) {
      r[k] = Math.max(0, (r[k] || 0) - dt);
    }
    r.sideVelocity = (r.sideVelocity || 0) * Math.exp(-dt * 2.5);
    if (r.itemUse) r.itemUse.age += dt;
    if (r.roulette > 0) {
      r.roulette -= dt;
      if (r.roulette <= 0) {
        r.item = rollItem(this.position(r), this.rng);
        this.emit('itemReady', r, { item: r.item });
      }
    }
    if (input.item && !r.lastInput.item) this.useItem(r);
    const spinning = r.spin > 0;
    const steer = spinning ? 0 : input.steer;
    r.steer += (steer - r.steer) * (1 - Math.exp(-dt * 20));
    if (input.drift && !r.lastInput.drift && r.speed > 8 && !r.gliding && !spinning) {
      r.hop = 0.36;
      this.emit('hop', r);
    }
    if (input.drift && !r.drift && Math.abs(steer) > 0.14 && r.speed > 12 && !r.gliding && !spinning) {
      r.drift = Math.sign(steer);
      r.charge = 0;
    }
    if (r.drift && (!input.drift || r.speed < 8 || spinning || r.gliding)) {
      const tier = turboTier(r.charge);
      if (tier && !spinning) {
        r.boost = Math.max(r.boost, [0, 0.65, 1.35, 2.15][tier] * FEEL.boost);
        this.emit('turbo', r, { tier });
      }
      r.drift = 0; r.charge = 0; r.tier = 0;
    }
    if (r.drift) {
      r.charge += dt * (0.7 + 0.7 * Math.abs(steer));
      const tier = turboTier(r.charge);
      if (tier > r.tier) { r.tier = tier; this.emit('drift', r, { tier }); }
    }
    const offroad = !r.gliding && Math.abs(r.lateral) > T.roadHalf + 0.2;
    // Zones on the road: a patch (ice) dulls the steering or caps the speed, a gust pushes sideways. Not in the air, not with a star.
    let grip = 1, cap = 1, push = 0;
    r.patch = null;
    if (!r.gliding) {
      for (const h of this.hazards) {
        if (h.type === 'mover' || Math.abs(wrap(r.s - h.s + L / 2, L) - L / 2) > h.length / 2) continue;
        if (h.type === 'gust') push += this.gustPush(h);
        else if (Math.abs(r.lateral - h.lateral) < h.width / 2) { grip = Math.min(grip, h.turn); cap = Math.min(cap, h.top); r.patch = h.look; }
      }
    }
    r.gust = push;
    let max = topSpeed(r.coins) * r.kit.top * cap;
    if (auto) {
      // computer drivers: a skill factor and a gentle rubber band toward the leading human
      const lead = Math.max(...this.humans.map((h) => h.progress));
      max *= Math.min(1, r.skill) * clamp(1 + (lead - r.progress) / 1400, 1 - RULES.catchUp, 1 + RULES.catchUp);
    }
    // Slipstream: a short time right behind a rival (and not beside it) tucks you into its air for a small, growing boost
    let ahead = null;
    if (!r.gliding && !spinning) {
      for (const k of this.racers) {
        if (k === r || k.finishTime !== null) continue;
        const gap = wrap(k.s - r.s + L / 2, L) - L / 2;
        if (gap > 1.5 && gap < RULES.slipstreamGap && Math.abs(k.lateral - r.lateral) < RULES.slipstreamLane && k.speed > 12 && (!ahead || gap < ahead.gap)) ahead = { k, gap };
      }
    }
    r.slip = ahead && r.speed > 15 ? Math.min(r.slip + dt, RULES.slipstreamTime * 2) : Math.max(0, r.slip - dt * 2);
    const tow = clamp((r.slip - RULES.slipstreamTime) / RULES.slipstreamTime, 0, 1) * RULES.slipstreamMax;
    if (tow > 0.01 && !r.slipping) { r.slipping = true; this.emit('slipstream', r); } else if (tow <= 0.01) r.slipping = false;
    max += tow;
    // Magnet Hook: it pulls you toward the kart ahead; a brake tap, a spin, or reaching it ends the pull
    if (r.hook) {
      const tg = this.racers.find((k) => k.id === r.hook.target && k.finishTime === null);
      const gap = tg ? wrap(tg.s - r.s + L / 2, L) - L / 2 : -1;
      r.hook.t -= dt;
      if (input.brake && tg) { this.emit('hookBreak', r); r.hook = null; }
      else if (!tg || gap < 2 || gap > 95 || r.hook.t <= 0 || spinning) r.hook = null;
      else { r.speed += RULES.hookPull * dt; r.sideVelocity += clamp(tg.lateral - r.lateral, -4, 4) * 5 * dt; max = Math.max(max, RULES.hookMax); }
    }
    if (r.boost > 0) max = 55;
    if (offroad && r.boost <= 0) max *= RULES.offRoad;
    if (spinning) r.speed *= Math.exp(-5 * dt);
    else if (input.brake) r.speed = Math.max(-10, r.speed - 28 * dt);
    else if (input.gas) {
      r.speed += (r.boost > 0 ? 35 : 15 * r.kit.accel) * dt;
      r.speed = Math.min(r.speed, max);
    } else r.speed = Math.sign(r.speed) * Math.max(0, Math.abs(r.speed) - 5.5 * dt);
    if (r.speed > max) r.speed = Math.max(max, r.speed - 36 * dt);
    // No yaw momentum or centrifugal term: zero wheel means exactly straight. Turn rate is bounded at every speed.
    const turn = (r.drift ? r.drift * 0.12 * FEEL.drift + r.steer * 0.92 : r.steer) * 1.48 * r.kit.turn * grip * FEEL.grip;
    const turnAngle = turn * clamp(r.speed / 20, -0.5, 1) * dt * (r.gliding ? 0.52 : 1);
    const previousS = r.s, previousProgress = r.progress;
    r.heading = angle(r.heading + turnAngle);
    r.x += (Math.sin(r.heading) * r.speed + (!r.gliding ? Math.cos(r.heading) * r.sideVelocity : 0)) * dt;
    r.z += (-Math.cos(r.heading) * r.speed + (!r.gliding ? Math.sin(r.heading) * r.sideVelocity : 0)) * dt;
    if (push) { const f = T.trackAt(r.s); r.x += f.rx * push * dt; r.z += f.rz * push * dt; }
    const near = T.project(r.x, r.z, r.s);
    r.s = near.s;
    r.lateral = near.lateral;
    const wall = T.wallHalf;
    if (r.lateral < -wall || r.lateral > wall) {
      const side = r.lateral < -wall ? -1 : 1, edge = clamp(r.lateral, -wall, wall), p = T.surfaceAt(r.s, edge);
      r.x = p.x;
      r.z = p.z;
      r.lateral = edge;
      // Wall glancing is a slide, never a forced 180-degree bounce
      const tangent = T.trackAt(r.s).heading, error = angle(r.heading - tangent);
      if (r.shield && Math.sign(error) === side && Math.abs(error) > RULES.shieldWallAngle && r.speed > RULES.shieldWallSpeed) { r.shield = false; this.emit('shieldPop', r, { cause: 'wall' }); }
      if (Math.sign(error) === side && Math.abs(error) > 0.01) {
        r.heading = angle(tangent + error * 0.6);
        r.speed *= 0.86;
      }
      if (r.wallCooldown <= 0) { this.emit('wall', r); r.wallCooldown = 0.5; }
    }
    let advance = wrap(r.s - previousS + L / 2, L) - L / 2;
    advance = clamp(advance, -Math.abs(r.speed) * dt * 2 - 1, Math.abs(r.speed) * dt * 2 + 1);
    r.progress += advance;
    // Sequential eighth-lap gates: line oscillation, reversing or a crossing between overlapping roads can't award a lap
    while (r.finishTime === null && r.progress >= r.nextCheckpoint && previousProgress < r.nextCheckpoint) {
      r.checkpoints++;
      r.nextCheckpoint += L / 8;
      if (r.checkpoints % 8 === 0) {
        if (r.checkpoints === this.laps * 8 && r.finishTime === null) {
          const f = clamp((this.laps * L - previousProgress) / Math.max(1e-9, r.progress - previousProgress), 0, 1);
          r.finishTime = this.raceTime - dt + f * dt;
        } else if (r.checkpoints < this.laps * 8) {
          r.lap = r.checkpoints / 8 + 1;
          this.emit(r.lap === this.laps ? 'finalLap' : 'lap', r);
        }
      }
    }
    // Glide ramps: crossing a ramp's start at speed launches the glider
    for (const g of T.glides) {
      if (!r.gliding && wrap(previousS - g.start + L / 2, L) - L / 2 < 0 && wrap(r.s - g.start + L / 2, L) - L / 2 >= 0 && advance > 0 && r.speed > 0) {
        r.speed = Math.max(r.speed, 26);
        r.boost = Math.max(r.boost, 0.5);
        r.gliding = true;
        r.glide = g;
        r.flight = 0;
        r.flightY = T.surfaceAt(g.start, r.lateral).y + 1;
        r.flightV = 6;
        this.emit('glider', r);
      }
    }
    if (r.gliding) {
      r.flight += dt;
      r.flightV -= 9 * dt;
      r.flightY += r.flightV * dt;
      const ground = T.surfaceAt(r.s, r.lateral);
      r.flightY = Math.max(r.flightY, ground.y + 0.2);
      r.y = r.flightY;
      const past = wrap(r.s - r.glide.start, L) >= r.glide.end - r.glide.start && wrap(r.s - r.glide.start, L) < L / 2;
      if ((past && r.flightY <= ground.y + 1) || r.flight > 6) {
        r.gliding = false;
        r.y = ground.y;
        r.boost = Math.max(r.boost, 0.3);
        this.emit('land', r);
      }
    } else r.y = T.surfaceAt(r.s, r.lateral).y;
    for (const pad of T.boostPads) {
      if (Math.abs(wrap(r.s - pad.s + L / 2, L) - L / 2) < pad.length / 2 && Math.abs(r.lateral - pad.lateral) < pad.width / 2 && !r.gliding) {
        if (r.boost < 0.2) this.emit('boost', r);
        r.boost = Math.max(r.boost, 0.65);
      }
    }
    // Movers: touching one spins the kart (a lighter hit than an item) or just knocks its speed off ('bump': cones, tyres)
    if (r.finishTime === null && !r.gliding && r.hazardCooldown <= 0) {
      for (const h of this.hazards) {
        if (h.type !== 'mover') continue;
        if (Math.abs(wrap(r.s - h.s + L / 2, L) - L / 2) > h.radius + 1.2 || Math.abs(r.lateral - this.hazardLateral(h)) > h.radius + 0.9) continue;
        r.hazardCooldown = 1.2;
        h.hitAt = this.raceTime;
        if (h.effect === 'bump') {
          r.speed *= 0.55; r.boost = 0; r.drift = 0; r.charge = 0; r.tier = 0;
        } else this.hit(r, 'hazard');
        this.emit('hazard', r, { hazard: h.id, look: h.look, effect: h.effect });
        break;
      }
    }
    if (r.finishTime === null && !spinning) {
      for (const c of this.coins) {
        if (!c.respawn && this.touches(r, c, 2.1)) {
          r.coins = Math.min(10, r.coins + 1);
          c.respawn = 5;
          this.emit('coin', r);
        }
      }
      for (const b of this.boxes) {
        if (!b.respawn && !r.item && r.roulette <= 0 && this.touches(r, b, 2.5)) {
          b.respawn = 1;
          r.roulette = 1.65;
          this.emit('box', r, { box: this.boxes.indexOf(b) });
        }
      }
    }
    r.lastInput = input;
  }
  touches(r, p, radius) {
    const L = this.track.length;
    return Math.abs(wrap(r.s - p.s + L / 2, L) - L / 2) < radius && Math.abs(r.lateral - p.lateral) < radius;
  }

  useItem(r = this.player) {
    if (!r.item || r.roulette > 0 || r.finishTime !== null || r.spin > 0) return false;
    const T = this.track, L = T.length;
    const type = r.item;
    r.item = null;
    r.itemUse = { type, age: 0 };
    r.itemDelay = 2 + this.rng() * 3;
    this.emit('useItem', r, { item: type, projectile: ['orb', 'comet'].includes(type) ? this.nextId : null });
    if (type === 'turbo') r.boost = Math.max(r.boost, 2.3);
    else if (type === 'star') { r.shield = true; r.spin = 0; }
    else if (type === 'seeker') {
      // Magnet Hook: the nearest kart ahead (within 70 m). Nobody there: it turns into a small boost instead of being wasted.
      let near = null;
      for (const k of this.racers) {
        if (k.id === r.id || k.finishTime !== null) continue;
        const gap = wrap(k.s - r.s + L / 2, L) - L / 2;
        if (gap > 2 && gap < 70 && (!near || gap < near.gap)) near = { k, gap };
      }
      if (near) r.hook = { target: near.k.id, t: RULES.hookTime }; else r.boost = Math.max(r.boost, 1.1);
    } else {
      const ordered = this.standings.filter((k) => k.id !== r.id && k.finishTime === null);
      const target = type === 'comet' ? ordered[0] : undefined;
      const direction = type === 'slick' ? -1 : 1;
      this.objects.push({
        id: this.nextId++, type, owner: r.id, s: wrap(r.s + direction * 3.5, L), lateral: r.lateral,
        speed: type === 'slick' ? 0 : type === 'comet' ? 77 : 58,
        age: 0, life: type === 'slick' ? 40 : 12, target: target?.id, lateralVelocity: 0,
      });
    }
    return true;
  }
  hit(r, cause = 'orb', attacker = null) {
    if (r.invulnerable > 0 || r.finishTime !== null) return false;
    if (r.shield) { r.shield = false; r.invulnerable = 1; this.emit('shieldPop', r, { cause, attacker }); return false; } // Bubble Shield: one hit, absorbed
    r.hook = null;
    r.spin = cause === 'comet' ? 1.65 : cause === 'hazard' ? 0.85 : 1.1;
    r.invulnerable = 2.3;
    r.speed *= 0.35;
    r.coins = Math.max(0, r.coins - (cause === 'hazard' ? 1 : 3));
    r.drift = 0; r.charge = 0; r.tier = 0; r.boost = 0;
    this.emit('hit', r, { cause, attacker });
    return true;
  }

  collisions(dt) {
    const T = this.track;
    const touched = new Set();
    // Several passes resolve a pack together: a later pair must not leave an earlier pair interpenetrating
    for (let pass = 0; pass < 6; pass++) {
      let contacts = 0;
      for (let i = 0; i < this.racers.length; i++) {
        for (let j = i + 1; j < this.racers.length; j++) {
          const a = this.racers[i], b = this.racers[j];
          if (a.finishTime !== null || b.finishTime !== null) continue;
          const contact = kartContact(T, a, b, this.time);
          if (!contact) continue;
          contacts++;
          for (const [r, sign] of [[a, -1], [b, 1]]) {
            r.x += sign * contact.x * 0.5;
            r.z += sign * contact.z * 0.5;
            const near = T.project(r.x, r.z, r.s);
            const lateral = clamp(near.lateral, -T.wallHalf, T.wallHalf), p = T.surfaceAt(near.s, lateral);
            if (lateral !== near.lateral) { r.x = p.x; r.z = p.z; }
            r.lateral = lateral;
            if (!r.gliding) r.y = p.y;
          }
          const pair = i * this.racers.length + j;
          if (touched.has(pair)) continue;
          touched.add(pair);
          if (!a.gliding && !b.gliding) {
            const frame = (r) => roadFrame(T, r.s, r.lateral, r.heading);
            const impact = contactResponse(a, b, frame(a), frame(b), contact);
            if (impact > 1.5) {
              for (const r of [a, b]) {
                if (r.contactCooldown <= 0) {
                  r.contactAnimation = 0.42;
                  r.contactCooldown = 0.3;
                  this.emit('contact', r, { impact, other: r === a ? b.id : a.id });
                }
              }
            }
          }
        }
      }
      if (!contacts) break;
    }
  }

  updateObjects(dt, oldProgress) {
    const T = this.track, L = T.length;
    for (const o of this.objects) {
      o.age += dt;
      o.life -= dt;
      const oldS = o.s;
      const target = this.racers.find((r) => r.id === o.target && r.finishTime === null);
      if (o.type === 'comet' && o.attack != null) {
        if (!target) { o.life = 0; continue; }
        o.attack += dt; o.s = target.s; o.lateral = target.lateral;
        if (o.attack >= RULES.cometWarning) {
          // the impact: a boost at this very moment dodges it, a shield absorbs it (hit() pops the bubble)
          for (const k of this.racers) if (Math.abs(wrap(k.s - target.s + L / 2, L) - L / 2) < 7) { if (k.boost > 0 && k.finishTime === null) this.emit('dodge', k, { cause: 'comet' }); else this.hit(k, 'comet', o.owner); }
          o.life = 0;
        }
        continue;
      }
      if (target && o.type === 'comet') o.lateral += (target.lateral - o.lateral) * (1 - Math.exp(-dt * 7));
      o.s = wrap(o.s + o.speed * dt, L);
      o.lateral += o.lateralVelocity * dt;
      if (o.lateral < -T.wallHalf + 1 || o.lateral > T.wallHalf - 1) {
        o.lateral = clamp(o.lateral, -T.wallHalf + 1, T.wallHalf - 1);
        o.lateralVelocity *= -1;
      }
      for (const r of this.racers) {
        if ((r.id === o.owner && o.age < 0.75) || r.finishTime !== null) continue;
        if (o.type === 'comet' && r.id !== o.target) continue;
        // Swept relative segment, tested independently so fast projectiles can't tunnel through a kart
        const a = wrap(oldS - wrap(oldProgress.get(r.id), L) + L / 2, L) - L / 2;
        const b = a + o.speed * dt - (r.progress - oldProgress.get(r.id));
        const along = Math.min(Math.abs(a), Math.abs(b)) < 2 || a * b <= 0;
        if (along && Math.abs(o.lateral - r.lateral) < 2.3 && (!r.gliding || o.type === 'comet') && (o.type === 'comet' || r.hop <= RULES.hopSafe)) {
          if (o.type === 'comet') { o.attack = 0; o.s = r.s; o.lateral = r.lateral; this.emit('warning', r, { cause: 'comet' }); } else { this.hit(r, o.type, o.owner); o.life = 0; } // (a kart in the air from a drift-hop jumps over rockets and slicks)
          break;
        }
      }
    }
    this.objects = this.objects.filter((o) => o.life > 0);
  }
}
export function ordinal(n) { return `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`; }
export function formatTime(s) { return Number.isFinite(s) ? `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}` : '—'; }
