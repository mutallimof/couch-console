// A tiny Web Audio kit: a step sequencer for original music loops, and small synthesised sound effects. Nothing is downloaded.
// Used by Party Mode (Beat Tap) and the racer's per-track music. Everything is inert when there is no AudioContext (Node tests, old browsers).

const midiToHz = (m) => 440 * 2 ** ((m - 69) / 12);

// Chord progressions (MIDI root notes, minor/major triads), one "mood" per loop. Each bar plays one chord.
export const LOOPS = {
  meadow:  { bpm: 112, root: 60, bars: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]], wave: 'triangle', swing: 0 },
  bay:     { bpm: 124, root: 62, bars: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], wave: 'square', swing: 0.1 },
  hollow:  { bpm: 100, root: 57, bars: [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 10, 14]], wave: 'sine', swing: 0 },
  city:    { bpm: 132, root: 60, bars: [[0, 4, 7], [10, 14, 17], [5, 9, 12], [7, 11, 14]], wave: 'sawtooth', swing: 0 },
  mill:    { bpm: 116, root: 55, bars: [[0, 4, 7], [0, 4, 7], [5, 9, 12], [7, 11, 14]], wave: 'triangle', swing: 0.15 },
  clouds:  { bpm: 96, root: 64, bars: [[0, 4, 7, 11], [5, 9, 12, 16], [9, 12, 16, 19], [7, 11, 14, 17]], wave: 'sine', swing: 0 },
  party:   { bpm: 112, root: 60, bars: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], wave: 'triangle', swing: 0 },
};

export function createSynth() {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  let ctx = null, master = null, noise = null, timer = null, loop = null, step = 0, nextTime = 0, volume = 0.5, started = 0;

  function ensure() {
    if (!AC) return null;
    if (!ctx) {
      // On the TV page howler's audio context is reused: it is the one the first click unlocks, and its master gain is what Settings -> mute turns down
      const H = globalThis.Howler;
      ctx = H?.ctx || new AC();
      master = ctx.createGain(); master.gain.value = volume; master.connect(H?.masterGain || ctx.destination);
      const len = ctx.sampleRate; const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      noise = buf;
    }
    if (ctx.state === 'suspended') ctx.resume?.();
    return ctx;
  }

  function tone(freq, at, dur, { type = 'triangle', gain = 0.2, slide = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, at);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), at + dur);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g); g.connect(master); o.start(at); o.stop(at + dur + 0.05);
  }
  function hiss(at, dur, { gain = 0.1, freq = 6000, q = 0.7, type = 'highpass' } = {}) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(at); s.stop(at + dur + 0.02);
  }

  // One 16th step of the loop: kick on beats, hat on offbeats, bass on the chord root, an arpeggio over the chord
  function playStep(l, s, at) {
    const bar = Math.floor(s / 16) % l.bars.length, i = s % 16, chord = l.bars[bar];
    if (i % 4 === 0) { tone(110, at, 0.14, { type: 'sine', gain: 0.35, slide: -70 }); }
    if (i % 4 === 2) hiss(at, 0.05, { gain: 0.07 });
    if (i % 8 === 4) hiss(at, 0.12, { gain: 0.09, freq: 1800, type: 'bandpass' }); // snare-ish
    if (i % 8 === 0) tone(midiToHz(l.root - 24 + chord[0]), at, 0.38, { type: 'triangle', gain: 0.28 });
    if (i % 2 === 0) tone(midiToHz(l.root + chord[(i / 2) % chord.length] + (i % 8 >= 4 ? 12 : 0)), at, 0.16, { type: l.wave, gain: 0.07 });
  }

  function tick() {
    if (!ctx || !loop) return;
    const sixteenth = 60 / loop.bpm / 4;
    while (nextTime < ctx.currentTime + 0.18) {
      playStep(loop, step, nextTime + (step % 2 ? sixteenth * loop.swing : 0));
      nextTime += sixteenth; step += 1;
    }
  }

  return {
    get available() { return !!AC; },
    setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (master) master.gain.value = volume; },
    // Start a loop (a key of LOOPS). `delay` seconds before the first beat.
    start(name = 'party', delay = 0.05) {
      if (!ensure()) return false;
      this.stop();
      loop = LOOPS[name] || LOOPS.party; step = 0; nextTime = ctx.currentTime + delay; started = nextTime;
      timer = setInterval(tick, 25); tick();
      return true;
    },
    stop() { clearInterval(timer); timer = null; loop = null; },
    // The audio clock (seconds) at which the first beat plays, so a game can line its visuals up with the music
    get startedAt() { return started; },
    get now() { return ctx ? ctx.currentTime : 0; },
    // ---- sound effects ----
    sfx(name) {
      if (!ensure()) return;
      const at = ctx.currentTime + 0.005;
      if (name === 'click') tone(880, at, 0.05, { type: 'square', gain: 0.1 });
      else if (name === 'good') { tone(660, at, 0.08, { gain: 0.2 }); tone(990, at + 0.07, 0.12, { gain: 0.2 }); }
      else if (name === 'perfect') { tone(784, at, 0.08, { gain: 0.22 }); tone(1175, at + 0.06, 0.1, { gain: 0.22 }); tone(1568, at + 0.12, 0.16, { gain: 0.2 }); }
      else if (name === 'miss') tone(180, at, 0.18, { type: 'sawtooth', gain: 0.12, slide: -60 });
      else if (name === 'whoosh') hiss(at, 0.35, { gain: 0.22, freq: 900, type: 'bandpass', q: 0.9 });
      else if (name === 'boost') { tone(300, at, 0.4, { type: 'sawtooth', gain: 0.15, slide: 600 }); hiss(at, 0.4, { gain: 0.12, freq: 2500 }); }
      else if (name === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, at + i * 0.1, 0.25, { gain: 0.2 }));
      else if (name === 'screech') hiss(at, 0.3, { gain: 0.12, freq: 3200, q: 3, type: 'bandpass' });
      else if (name === 'tier1') tone(520, at, 0.12, { gain: 0.16 });
      else if (name === 'tier2') { tone(700, at, 0.12, { gain: 0.17 }); tone(880, at + 0.08, 0.1, { gain: 0.14 }); }
      else if (name === 'tier3') { tone(930, at, 0.12, { gain: 0.18 }); tone(1245, at + 0.08, 0.14, { gain: 0.16 }); tone(1570, at + 0.16, 0.18, { gain: 0.14 }); }
    },
    // The engine of a kart: two oscillators and filtered noise. set(speed 0..1, boosting, offroad) every frame; stop() when the race ends.
    engine() {
      if (!ensure()) return { set() {}, stop() {} };
      const a = ctx.createOscillator(), b = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      a.type = 'sawtooth'; b.type = 'square'; lp.type = 'lowpass'; lp.frequency.value = 500; g.gain.value = 0;
      a.connect(lp); b.connect(lp); lp.connect(g); g.connect(master); a.start(); b.start();
      const n = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain();
      n.buffer = noise; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 900; nf.Q.value = 0.6; ng.gain.value = 0;
      n.connect(nf); nf.connect(ng); ng.connect(master); n.start();
      return {
        set(speed = 0, boost = false, offroad = false) {
          const t = ctx.currentTime, v = Math.max(0, Math.min(1.2, speed));
          const f = 48 + v * 120 + (boost ? 40 : 0);
          a.frequency.setTargetAtTime(f, t, 0.05); b.frequency.setTargetAtTime(f * 1.01 + 1.5, t, 0.05);
          lp.frequency.setTargetAtTime(380 + v * 1500, t, 0.08);
          g.gain.setTargetAtTime(0.025 + v * 0.05, t, 0.08);
          nf.frequency.setTargetAtTime(offroad ? 500 : 800 + v * 1800, t, 0.1);
          ng.gain.setTargetAtTime((offroad ? 0.05 : 0.01) + v * 0.03, t, 0.1);
        },
        stop() { try { a.stop(); b.stop(); n.stop(); } catch { /* already stopped */ } g.disconnect(); ng.disconnect(); },
      };
    },
    destroy() { this.stop(); if (!globalThis.Howler?.ctx) ctx?.close?.(); ctx = null; },
  };
}
