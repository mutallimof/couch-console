// Turbo Karts: the kart race on the ported the upstream MIT project engine (ow-kart/rules.js: handling, three
// drift turbo levels, items, bumping, computer drivers) with its chase camera (ow-kart/frame.js).
// What you see is ours: the select screen, models, tracks, effects, HUD and results.
// Phones become the kart pad (remote/kart-pad.js, held sideways): ◀ LEFT / ▶ RIGHT (or tilt),
//   GAS (A) · DRIFT (R) · ITEM (UP) · BRAKE (B). DRIFT and ITEM keep accelerating.
// Flow: pick characters & karts → P1 picks a track → 3 laps with items and coins → results.
// Modes: solo (you + 7 CPU) · versus (2-4 players, split screen) · co-op (team points vs the best 2 CPUs)
// Race rules adapted from the upstream project's its kart game (MIT, Copyright (c) 2026 Patrick Sun; see
// THIRD_PARTY_NOTICES.md).
import { colorFor } from '../shared/protocol.js';
import { party } from '../console/party.js';
import { avatarSvg } from '../shared/avatar.js';
import { graphics } from '../console/graphics-prefs.js';
import { stadiumRoadTextures } from './turbo-karts/karts-polyhaven.js';
import { buildSky } from './turbo-karts/karts-sky.js';
import { setStadiumPavement } from './turbo-karts/ow-kart/stadium/materials.js';
import { buildTrack, TRACKS, SUN_DIR } from './turbo-karts/kart-track.js';
import { ROSTER } from './turbo-karts/kart-path.js';
import { STADIUM } from './turbo-karts/ow-kart/stadium/stadium-def.js';
import * as stadiumTrack from './turbo-karts/ow-kart/stadium/track.js';

const ALL_TRACKS = ROSTER.map((id) => [...TRACKS, STADIUM].find((t) => t.id === id)); // the six courses of the game (see ROSTER in kart-path.js)
import { createLook } from './turbo-karts/karts-look.js';
import { KARTS, ITEM_ICONS } from './turbo-karts/karts-data.js';
import { GP_CHARACTERS as CHARACTERS, finishClip } from './turbo-karts/ow-kart/characters.js';
import { setThree, makeRacer, makeItemMesh, makePortraits } from './turbo-karts/karts-models.js';
import { createSelect } from './turbo-karts/karts-select.js';
import { createKartMenu } from './turbo-karts/karts-menu.js';
import { CUPS, CUP_POINTS, addRace } from './turbo-karts/karts-cups.js';
import { viewRects, fovFor, hudZoom } from './turbo-karts/karts-layout.js';
import { createShowroom, setShowroomThree } from './turbo-karts/karts-showroom.js';
import { kartInput } from './turbo-karts/ow-kart/input.js';
import { createRaceFx, makeExhaust, updateExhaust, TIER_COLORS } from './turbo-karts/karts-fx.js';
import { createQuarks } from './turbo-karts/karts-quarks.js';
import { confetti } from '../console/results.js';
import { createPodium } from './turbo-karts/karts-podium.js';
import { CAR, loadAll } from './turbo-karts/karts-assets.js';
import { THEME_MODELS } from './turbo-karts/karts-decor.js';
import { Race, ITEMS, ITEM_INFO, RULES, FEEL, ordinal, formatTime } from './turbo-karts/ow-kart/rules.js';
import { createSynth } from '../shared/synth.js';
import { createTrackModel } from './turbo-karts/ow-kart/track-model.js';
import { renderPath } from './turbo-karts/ow-kart/render-path.js';
import { chasePose } from './turbo-karts/ow-kart/frame.js';
import { TUNE, toggleTuningPanel, closeTuningPanel } from './turbo-karts/karts-tuning.js';
import { createSkids } from './turbo-karts/karts-skids.js';
import { makeGem } from './turbo-karts/karts-items.js';
import { recordBest } from '../console/records.js';
import { lightOf } from './turbo-karts/karts-tokens.js';
import { createHazards } from './turbo-karts/karts-hazards.js';
import { pixelRatioFor, LABELS as QUALITY_LABELS } from './turbo-karts/karts-quality.js';

const RACERS = 8;
const MAX_HUMANS = 4; // up to four phones, split screen
const POINTS = [15, 12, 10, 8, 6, 4, 2, 1]; // co-op points by finishing place
const LAPS = 3;

const ICON = `<svg viewBox="0 0 48 48" width="64" height="64" aria-hidden="true" fill="#fff">
  <path d="M10 30h28l-3-9H19l-4-5h-4z"/><circle cx="15" cy="33" r="5"/><circle cx="34" cy="33" r="5"/>
  <circle cx="15" cy="33" r="2" fill="#E8590C"/><circle cx="34" cy="33" r="2" fill="#E8590C"/>
</svg>`;

let THREE = null;
let api, root, renderer, scene, sun, frame, lastT, resizeObserver, minimap, mctx, mapBox;
let track = null;      // { group, model, pts... } the drawn track
let race = null;       // the ported rules (ow-kart/rules.js)
let views = [];        // one per racer: { racer, mesh, kart, char, color, playerId, ... }
let humans = [];       // the views of the human players
let objectMeshes = new Map(); // item projectiles/slicks on the road: race object id -> mesh
const itemPool = new Map();   // item kind -> unused meshes (made once, reused: no geometry or material is built mid-race)
let boxMeshes = [], coinMeshes = [];
let hazardFx = null;          // the track's hazards as meshes (karts-hazards.js), rebuilt for every race
let stopGraphics = null;
let state, shown, overAt, paused = false, alive = 0, lastCount = 0;
let menu = null, cup = null; // the first menu; the running cup: { def, index, table: Map, roster }
let portraits, select, selection, look, fx, qfx, skids, podium = null; // qfx: the three.quarks particles (null if the library can't load)
const showrooms = new Map(); // playerId -> 3D preview on the select screen (karts-showroom.js)
const assets = new Map();    // loaded 3D models: path -> glTF (missing = use the code-built ones)
const input = new Map();     // playerId -> { steer, gas, brake, left, right, drift, item }

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
// Our models face +z; the rules' heading has forward = (sin h, -cos h)
const yawOf = (heading) => Math.PI - heading;

// ---------- First menu: Single Race or a cup ----------

function showMenu() {
  state = 'menu'; overAt = null; cup = null;
  api.setController('pointer');
  clearRace();
  select?.destroy(); select = null; menu?.destroy();
  root.querySelectorAll('.kart-hud, .kart-results').forEach((e) => e.remove());
  root.className = 'kart views-1 selecting';
  minimap.hidden = true;
  menu = createKartMenu({
    root, sound: api.sound,
    onPick: (id) => {
      cup = id === 'race' ? null : { def: CUPS.find((c) => c.id === id), index: 0, table: new Map(), roster: null };
      menu.destroy(); menu = null;
      showSelect();
    },
    onExit: () => api.exit(),
  });
}

// ---------- Select screen ----------

function showSelect() {
  state = 'select';
  overAt = null;
  api.setController('pointer'); // D-pad and buttons for menus
  clearRace();
  root.querySelectorAll('.kart-hud, .kart-results').forEach((e) => e.remove());
  minimap.hidden = true;
  const ids = api.players.map((p) => p.playerId).slice(0, api.mode === 'solo' ? 1 : MAX_HUMANS);
  root.className = 'kart views-1 selecting';
  select = createSelect({
    root, portraits, previous: selection, sound: api.sound, tracks: ALL_TRACKS, characters: CHARACTERS,
    players: ids.map((id) => ({ playerId: id, color: colorFor(id) })),
    trackFixed: cup ? ALL_TRACKS.findIndex((t) => t.id === cup.def.tracks[0]) : null, // (a cup has its own tracks)
    onDone: (sel) => { selection = sel; select = null; root.classList.remove('selecting'); startRace(); },
    onExit: () => showMenu(),
    onCelebrate: (playerId, kind) => showrooms.get(playerId)?.celebrate(kind),
  });
}

// ---------- Race setup ----------

const ITEM_KINDS = ['slick', 'seeker', 'comet']; // (things that exist on the road: Oil Slick, Spark Rocket (drawn with the 'seeker' rocket model), Comet; the Magnet Hook is a rope, the Bubble Shield a bubble)
const takeItem = (kind) => itemPool.get(kind)?.pop() || makeItemMesh(kind);
function giveItem(kind, m) { scene.remove(m); if (!itemPool.has(kind)) itemPool.set(kind, []); itemPool.get(kind).push(m); }


// Sounds made by code (shared/synth.js): the engine of the first human's kart, a music loop for each track, drift tiers and whooshes
const MUSIC = { park: 'meadow', pirate: 'bay', hollow: 'hollow', city: 'city', mill: 'mill', sky: 'clouds' };
let synth = null, engineVoice = null, musicOn = false;
function startMusic() {
  if (musicOn || !synth?.available) return;
  musicOn = true;
  synth.setVolume(0.55);
  synth.start(MUSIC[ALL_TRACKS[selection.track]?.id] || 'party');
  engineVoice = synth.engine();
}
function stopMusic() { musicOn = false; synth?.stop(); engineVoice?.stop(); engineVoice = null; }

// Magnet Hook ropes: one thin red cylinder per hooked kart, stretched between it and the kart it is pulled toward
const ropes = new Map();
const ROPE_UP = { x: 0, y: 1, z: 0 };
function updateRopes() {
  for (const r of race.racers) {
    const tg = r.hook ? race.racers.find((k) => k.id === r.hook.target) : null;
    let m = ropes.get(r.id);
    if (!tg) { if (m) m.visible = false; continue; }
    if (!m) { m = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 6), new THREE.MeshBasicMaterial({ color: '#F03E3E' })); scene.add(m); ropes.set(r.id, m); }
    const a = new THREE.Vector3(r.x, r.y + 0.9, r.z), b = new THREE.Vector3(tg.x, tg.y + 0.9, tg.z);
    m.visible = true;
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.scale.set(1, Math.max(0.01, a.distanceTo(b)), 1);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(ROPE_UP.x, ROPE_UP.y, ROPE_UP.z), b.sub(a).normalize());
  }
}

function clearRace() {
  stopMusic();
  podium?.dispose(); podium = null;
  for (const m of ropes.values()) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
  ropes.clear();
  for (const v of views) { scene.remove(v.mesh.root, v.mesh.shadow); if (v.mesh.q) qfx?.detach(v.mesh.q); }
  for (const m of objectMeshes.values()) giveItem(m.userData.kind, m);
  objectMeshes.clear();
  for (const m of [...boxMeshes, ...coinMeshes]) scene.remove(m);
  boxMeshes = []; coinMeshes = [];
  hazardFx?.dispose(); hazardFx = null;
  fx?.clear();
  skids?.clear();
  humans.forEach((h) => h.engine?.stop());
  views = []; humans = []; race = null;
}

// Load models with a progress bar. Resolves false if the game was closed meanwhile.
async function loadModels(paths) {
  const token = alive, todo = paths.filter((p) => !assets.has(p));
  if (!todo.length) return true;
  const el = document.createElement('div');
  el.className = 'kart-loading';
  el.innerHTML = '<div><div>Loading…</div><div class="kart-progress"><i></i></div></div>';
  root.append(el);
  const bar = el.querySelector('i');
  const models = await loadAll(todo, (f) => { bar.style.setProperty('--p', f); });
  if (token !== alive) return false;
  todo.forEach((p, i) => { if (models[i]) assets.set(p, models[i]); });
  el.remove();
  return true;
}

// The light rig for a track: a preset from the art tokens (Day, Dusk, Night); the stadium brings its own numbers
function applyLighting(def) {
  const L = def.lighting, P = lightOf(def), hemi = scene.userData.hemi, fill = scene.userData.fill;
  sun.color.set(L?.keyColor || P.keyColor);
  sun.intensity = L ? L.key : P.key;
  hemi.color.set(L?.hemiSky || P.hemiSky); hemi.groundColor.set(L?.hemiGround || P.hemiGround);
  hemi.intensity = L ? L.hemi : P.hemi;
  fill.color.set(P.fillColor);
  fill.intensity = L ? L.fill : P.fill;
}

async function startRace() {
  const token = alive;
  clearRace();
  const def = ALL_TRACKS[selection.track];
  if (track?.def !== def) {
    if (track) {
      track.floodlights?.remove();
      scene.remove(track.group);
      track.group.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); }); });
      track = null;
    }
    state = 'loading';
    if (!(await loadModels([...THEME_MODELS.common, ...(THEME_MODELS[def.theme] || [])]))) return;
    setStadiumPavement(await stadiumRoadTextures(THREE)); // (the stadium's concrete; every other road is generated)
    if (def.stadium) {
      // The Grand Stadium: the upstream project's procedural world, collected in one group so it can be removed again
      const model = stadiumTrack.model, before = new Set(scene.children);
      const [{ buildWorld }, { addAtmosphere }] = await Promise.all([import('./turbo-karts/ow-kart/stadium/world.js'), import('./turbo-karts/ow-kart/stadium/atmosphere.js')]);
      const world = buildWorld(scene);
      if (def.night) addAtmosphere(scene); // (the night dome and searchlights; the day tracks use the stylized sky)
      const group = new THREE.Group();
      for (const c of [...scene.children]) if (!before.has(c)) group.add(c);
      scene.add(group);
      track = { def, group, model, world, mixers: [], pts: model.samples };
      scene.fog = new THREE.FogExp2(...def.lighting.fog);
      if (def.night) track.floodlights = (await import('./turbo-karts/ow-kart/stadium/lighting.js')).createStadiumLights(THREE, scene); // (five spot lights: only for a night race)
      track.sky = buildSky(THREE, def, track.group, { sunDir: SUN_DIR });
    } else {
      const model = createTrackModel(def);
      const path = renderPath(THREE, model);
      track = buildTrack(THREE, def, assets, { path, noPickups: true });
      track.model = model;
      scene.add(track.group);
      scene.fog = new THREE.Fog(def.sky[1], def.fog[0] * 1.3, def.fog[1] * 1.3);
    }
    look.setTrack(def);
    dustTint = dustFor(def.theme);
    applyLighting(def);
    scene.background = null;
    mapBox = null;
  }
  const T = track.model;
  // Humans use their picks; the computer drivers take other characters and random karts
  const taken = new Set(selection.picks.map((p) => p.char));
  // (in a cup the same computer drivers race all four races, so the table makes sense)
  const cpu = cup?.roster || shuffle(CHARACTERS.map((_, i) => i).filter((i) => !taken.has(i))).slice(0, RACERS - selection.picks.length).map((ci) => ({ ci, ki: Math.floor(Math.random() * KARTS.length) }));
  if (cup) cup.roster = cpu;
  const list = [
    ...selection.picks.map((p) => ({ playerId: p.playerId, char: CHARACTERS[p.char], kart: KARTS[p.kart], color: colorFor(p.playerId) })),
    ...cpu.map(({ ci, ki }) => ({ playerId: null, char: CHARACTERS[ci], kart: KARTS[ki] })),
  ];
  race = new Race({ track: T, characters: list.map((k) => k.char), karts: list.map((k) => k.kart), humans: selection.picks.length, laps: LAPS, burnout: false, seed: (Math.random() * 1e9) | 0, onEvent: onRaceEvent });
  views = race.racers.map((racer, i) => {
    const k = list[i], color = k.color || (k.char.accent === '#FFFFFF' ? k.char.color : k.char.accent);
    const mesh = makeRacer(k.char, k.kart, k.playerId ? k.color : color, assets);
    mesh.marker.visible = !!k.playerId;
    mesh.flame.visible = false; mesh.sparks.forEach((sp) => { sp.visible = false; });
    mesh.exhaust = makeExhaust(THREE);
    mesh.body.add(mesh.exhaust);
    mesh.q = qfx?.attach(mesh.body, { lite: !k.playerId }) || null;
    scene.add(mesh.root, mesh.shadow);
    mesh.anim?.play('idle'); // (waiting on the grid)
    return { racer, mesh, kart: k.kart, char: k.char, playerId: k.playerId, color: k.color || color, fxKart: {}, bounce: null };
  });
  humans = views.filter((v) => v.playerId);
  views.forEach((v) => v.mesh.setDetail?.(humans.length >= 3)); // (3-4 views: no outlines on the pilots, the views are small)
  humans.forEach((h) => {
    h.camera = new THREE.PerspectiveCamera(57, 1, 0.1, 1800);
    h.cam = null;
    h.engine = api.sound.loop('sawtooth');
  });
  // Item boxes and coins: drawn here, collected by the rules (race.boxes / race.coins)
  const boxModel = () => makeGem(THREE), coinModel = () => makeCoinMesh();
  race.boxes.forEach((b) => { const m = boxModel(); placeOnRoad(m, T, b.s, b.lateral, 1.4); m.userData.y0 = m.position.y; scene.add(m); boxMeshes.push(m); });
  race.coins.forEach((c) => { const m = coinModel(); placeOnRoad(m, T, c.s, c.lateral, 1.1); scene.add(m); coinMeshes.push(m); });
  hazardFx = createHazards(THREE, T, race.hazards);
  scene.add(hazardFx.group);
  input.clear();
  api.setController('wheel');
  buildHud();
  minimap.hidden = humans.length === 2 || humans.length === 4; // (those layouts have a small map in every view)
  resize();
  applyViewQuality(humans.length);
  resize();
  state = 'loading'; overAt = null;
  await warmUp(token); // (every shader, particle and item is used once before the countdown, so nothing hitches mid-race)
  if (token !== alive) return;
  state = 'countdown'; shown = 0; lastCount = 4;
  race.start();
}

// The picture is drawn at the screen's real pixels however many views there are (together they fill the same screen);
// a split screen saves on effects and on the shadow map instead.
function applyViewQuality(n) {
  look.configure({ views: n, pixelRatio: pixelRatioFor(window.devicePixelRatio, root.clientWidth, root.clientHeight) });
  const size = n <= 1 ? 2048 : n === 2 ? 1536 : 1024, half = n <= 2 ? 32 : 26;
  if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half }); sun.shadow.camera.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
}

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
// Use everything once, out of the way, while "Getting the track ready" is showing: the effect chains, the particle systems, the item
// meshes, the confetti. Compiling shaders and allocating buffers in the middle of a race is what makes a race stutter.
async function warmUp(token) {
  const el = document.createElement('div');
  el.className = 'kart-loading';
  el.innerHTML = '<div><div>Getting the track ready…</div><div class="kart-progress"><i style="--p:0.6"></i></div></div>';
  root.append(el);
  await nextFrame();
  const h = humans[0];
  const spots = [];
  for (const kind of ITEM_KINDS) { const m = takeItem(kind); m.position.set(h.racer.x, h.racer.y + 1.5, h.racer.z); scene.add(m); spots.push([kind, m]); }
  for (const v of views) {
    if (!v.mesh.q) continue;
    qfx.state(v.mesh.q, { speed: 30, boost: 1, drift: 2, air: false, offroad: true, color: tierColor, dustColor: dustTint, dustScale: 1, sparkScale: 1 }, 0);
  }
  qfx?.confetti(h.racer.x, h.racer.y - 400, h.racer.z);
  fx.burst(h.racer.x, h.racer.y - 400, h.racer.z);
  for (let i = 0; i < 4; i++) {
    qfx?.update(0.03);
    syncMeshes(performance.now(), 0.016);
    humans.forEach((hu) => moveCamera(hu, 0.05));
    render();
    await nextFrame();
    if (token !== alive) return;
  }
  for (const [kind, m] of spots) giveItem(kind, m);
  for (const v of views) if (v.mesh.q) qfx.state(v.mesh.q, { speed: 0, boost: 0, drift: -1, air: false, offroad: false, color: tierColor, dustColor: dustTint, dustScale: 1, sparkScale: 1 }, 0);
  qfx?.update(0.5);
  el.remove();
}

function placeOnRoad(mesh, T, s, lateral, lift) {
  const p = T.surfaceAt(s, lateral);
  mesh.position.set(p.x, p.y + lift, p.z);
}
// Item boxes and coins use the Toy Car Kit models when loaded (as the classic game does)
function modelMesh(file, size, fallback) {
  const loaded = assets.get(file);
  if (!loaded) return fallback();
  const g = loaded.scene.clone(true);
  const box = new THREE.Box3().setFromObject(g), s = box.getSize(new THREE.Vector3()), k = size / Math.max(s.x, s.y, s.z);
  const holder = new THREE.Group();
  g.scale.setScalar(k);
  const b2 = new THREE.Box3().setFromObject(g);
  g.position.y -= (b2.min.y + b2.max.y) / 2;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  holder.add(g);
  return holder;
}
const makeBoxMesh = () => modelMesh(CAR('item-box'), 1.6, () => makeItemMesh('orb'));
const makeCoinMesh = () => modelMesh(CAR('item-coin-gold'), 1.1, () => makeItemMesh('orb'));

// ---------- Rule events: sounds, rumble, effects ----------

const viewOf = (id) => views[id];
function onRaceEvent(e) {
  const v = viewOf(e.racer);
  if (!v) return;
  const mine = !!v.playerId;
  const sfx = (name) => { if (mine) api.sound.play(name); };
  const rumble = (ms, kind) => { if (mine) api.rumble(v.playerId, ms, kind); }; // (kind: the phone picks its own haptic pattern)
  switch (e.type) {
    case 'box': {
      const b = race.boxes[e.box];
      fx.burst(b.x ?? track.model.surfaceAt(b.s, b.lateral).x, track.model.surfaceAt(b.s, b.lateral).y + 1.4, track.model.surfaceAt(b.s, b.lateral).z);
      sfx('pop'); break;
    }
    case 'coin': sfx('clink'); break;
    case 'turbo': case 'boost': v.kick = 0; sfx('golden'); rumble(80, 'boost'); if (mine) shakeAt(v, TUNE.camera.shakeBoost + 0.2); break;
    case 'rocket': v.kick = 0; sfx('golden'); rumble(150); break;
    case 'burnout': sfx('bomb'); rumble(300); break;
    case 'drift': if (mine && e.tier) { api.sound.play('tick'); synth?.sfx(`tier${Math.min(3, e.tier)}`); rumble(30, `tier${Math.min(3, e.tier)}`); } break;
    case 'hop': if (mine) synth?.sfx('screech'); break;
    case 'hit': v.mesh.anim?.play('HitReact'); sfx('bomb'); rumble(300, 'hit'); if (mine) shakeAt(v, TUNE.camera.shakeHit);
      fx.burst(v.racer.x, v.racer.y + 1.1, v.racer.z, ['#FFE066', '#FFD43B', '#FFF3BF', '#FFA94D']); break; // gold stars, like the upstream MIT project
    case 'wall': sfx('wall'); rumble(120, 'wall'); if (mine) shakeAt(v, TUNE.camera.shakeWall); if (v.mesh.q) qfx.puffDust(v.mesh.q, performance.now() / 1000, 0.2); break;
    case 'land': v.bounce = 0; sfx('wall'); rumble(60, 'land'); if (mine) shakeAt(v, TUNE.camera.shakeLand); if (v.mesh.q) qfx.puffDust(v.mesh.q, performance.now() / 1000, 0.4); break;
    case 'glider': sfx('clear'); rumble(60); break;
    case 'go': views.forEach((k) => k.mesh.anim?.play('drive')); startMusic(); break; // (on the grid the pilots idle; now they lean in)
    case 'hazard': if (e.effect === 'bump') { v.mesh.anim?.play('hit'); sfx('wall'); rumble(140, 'wall'); if (mine) shakeAt(v, TUNE.camera.shakeWall + 0.15); if (v.mesh.q) qfx.puffDust(v.mesh.q, performance.now() / 1000, 0.3); } break; // (a spin comes with its own 'hit')
    case 'contact': rumble(40); break;
    case 'useItem': if (mine) synth?.sfx('whoosh'); sfx(e.item === 'turbo' || e.item === 'star' || e.item === 'seeker' ? 'select' : 'shot'); rumble(30, 'item'); break;
    case 'itemReady': break;
    case 'warning': sfx('bomb'); if (mine) { rumble(200, 'hit'); shakeAt(v, 0.25); } break; // the comet found its target: 1.5 s to react
    case 'shieldPop': sfx('clink'); rumble(60, 'wall'); if (v.mesh.q) qfx.puffDust(v.mesh.q, performance.now() / 1000, 0.5); break;
    case 'dodge': sfx('golden'); rumble(60, 'boost'); break;
    case 'hookBreak': sfx('wall'); break;
    case 'slipstream': if (mine) { sfx('clear'); rumble(20, 'tier1'); } break;
    case 'finalLap': v.finalLapAt = race.raceTime; sfx('start'); break;
    case 'finish':
      v.mesh.anim?.play(finishClip(race.position(v.racer)));
      sfx(race.position(v.racer) === 1 ? 'strike' : 'end'); rumble(250);
      if (mine && qfx) qfx.confetti(v.racer.x, v.racer.y + 1.2, v.racer.z); // confetti where a human crosses the line
      break;
    default: break;
  }
}

// ---------- Driving input ----------

function controls(h) {
  if (window.__kart?.auto) { const a = race.cpuInput(h.racer); return { gas: a.gas, brake: a.brake, drift: a.drift, item: !!a.item, steer: a.steer }; }
  const c = input.get(h.playerId) || {};
  const digital = (c.right ? 1 : 0) - (c.left ? 1 : 0);
  const held = kartInput({ ...c, steer: digital || c.steer || 0 });
  c.tapped = false;
  return { gas: held.gas, brake: held.brake, drift: held.drift, item: !!c.item, steer: held.steer };
}

// ---------- Update ----------

function update(dt) {
  if (state === 'select' || state === 'menu' || state === 'loading' || !race) return;
  race.update(dt, humans.map((h) => controls(h))); // (ITEM is used on the press: the rules look for the edge)
  shown += dt;
  if (state === 'countdown') {
    const n = race.count;
    if (n !== lastCount) { lastCount = n; api.sound.play(n > 0 ? 'tick' : 'start'); }
    if (race.state === 'racing') { state = 'race'; shown = 0; }
  }
  if (state === 'race' && race.state === 'finishing') { state = 'done'; shown = 0; }
  // The results card comes 4 s after the humans finish (or when everyone has); the karts keep racing behind it
  if ((state === 'done' && shown > 4) || race.state === 'results') { if (!overAt) showResults(); }
}

// ---------- Drawing ----------

function syncMeshes(t, dt) {
  const T = track.model;
  if (!paused) track.mixers.forEach((mx) => mx.update(dt));
  const camPos = humans[0]?.camera.position;
  if (track.update) track.update(performance.now() / 1000, camPos); // (the sky, props, Neon Avenue's chaser lights)
  else track.sky?.update(performance.now() / 1000, camPos);
  for (const [vi, v] of views.entries()) {
    const r = v.racer, m = v.mesh, B = TUNE.body;
    if (!paused) m.anim?.mixer.update(dt);
    m.anim?.lean(r.steer, r.speed);
    m.root.position.set(r.x, r.y, r.z);
    // a hit makes a kart spin; otherwise it faces along the road, turned into a drift. The slide angle and the body roll
    // follow springs, so the kart overshoots a little and settles (instead of snapping).
    const spinAngle = r.spin > 0 ? (1.1 - r.spin) * 12 : 0;
    const vis = v.vis || (v.vis = { slip: 0, slipV: 0, roll: 0, rollV: 0 }), speedK = clamp(r.speed / 30, 0, 1);
    spring(vis, 'slip', r.drift ? -r.drift * B.slipAmount : -r.steer * 0.07 * speedK, B.slipSpring, B.slipDamp, dt);
    spring(vis, 'roll', -r.steer * B.rollAmount * speedK - (r.drift ? r.drift * 0.07 : 0), B.rollSpring, B.rollDamp, dt);
    m.root.rotation.set(0, yawOf(r.heading) + vis.slip + spinAngle, 0);
    m.root.visible = !(r.invulnerable > 0 && r.spin <= 0 && Math.floor(t / 90) % 2 === 0 && r.star <= 0);
    // tilt with the road slope, lean into turns, bob when airborne
    const slope = r.gliding ? 0 : Math.atan2(T.surfaceAt(r.s + 3, r.lateral).y - T.surfaceAt(r.s - 3, r.lateral).y, 6);
    m.body.rotation.x = r.gliding ? -clamp(r.flightV * 0.03, -0.3, 0.3) : -slope;
    m.body.position.y = r.hop > 0 ? Math.sin((r.hop / 0.36) * Math.PI) * 0.45 : 0;
    m.body.rotation.z = vis.roll;
    // Bouncy: a landing squashes the kart and it springs back; a turbo lifts the nose for a moment
    if (v.bounce != null) {
      v.bounce += dt;
      const sq = Math.exp(-v.bounce * 7) * Math.cos(v.bounce * 22) * 0.2;
      m.body.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);
      if (v.bounce > 1) { v.bounce = null; m.body.scale.set(1, 1, 1); }
    }
    if (v.kick != null) {
      v.kick += dt;
      m.body.rotation.x -= Math.sin(Math.min(1, v.kick / 0.35) * Math.PI) * B.pitchBoost;
      if (v.kick > 0.35) v.kick = null;
    }
    const open = r.gliding ? 1 : 0;
    m.glider.userData.open = (m.glider.userData.open ?? 0) + (open - (m.glider.userData.open ?? 0)) * Math.min(1, dt * 8);
    m.glider.visible = m.glider.userData.open > 0.02;
    m.glider.scale.set(m.glider.userData.open, 1, 0.4 + 0.6 * m.glider.userData.open);
    m.wheels.forEach((w) => { w.rotation.x += (m.flipWheels ? -1 : 1) * r.speed * 0.016; });
    m.marker.position.y = 3.1 + Math.sin(t * 0.005) * 0.15;
    m.driver.rotation.y = -r.steer * 0.08;
    // Drift sparks from the rear wheels (blue → orange → purple) and the boost flame (karts-fx.js)
    if (!paused) {
      Object.assign(v.fxKart, { x: r.x, y: r.y, z: r.z, heading: yawOf(r.heading), drifting: !!r.drift, air: r.gliding, v: r.speed });
      if (m.q) {
        const qs = v.qs || (v.qs = { color: tierColor }); // (one object per kart, refilled every frame: no garbage)
        qs.speed = r.speed; qs.boost = r.boost; qs.drift = r.drift ? r.tier : -1; qs.air = r.gliding; qs.offroad = !r.gliding && Math.abs(r.lateral) > T.roadHalf + 0.2;
        qs.dustColor = dustTint; qs.dustScale = TUNE.effects.dust; qs.sparkScale = TUNE.effects.sparks;
        qfx.state(m.q, qs, t / 1000);
      }
      else fx.drift(v.fxKart, r.drift ? r.tier : 0, dt);
    }
    updateExhaust(m.exhaust, r.boost, t / 1000);
    m.shield.visible = !!r.shield;
    if (r.shield) m.shield.scale.setScalar(1 + Math.sin(t * 0.008) * 0.04);
    // Tyre marks while drifting on the road
    if (skids) {
      const yaw = m.root.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const on = TUNE.effects.skidMarks > 0 && !paused && !!r.drift && !r.gliding && r.speed > 10;
      for (const side of [-1, 1]) skids.wheel(`${vi}:${side}`, r.x - fx * 1.15 + rx * side * 0.82, r.y, r.z - fz * 1.15 + rz * side * 0.82, on);
    }
    m.shadow.position.set(r.x, r.y + 0.07, r.z);
    m.shadow.rotation.z = -yawOf(r.heading);
    m.shadow.material.opacity = 0.28 * clamp(1 - (r.gliding ? (r.flightY - T.surfaceAt(r.s, r.lateral).y) / 8 : 0), 0.2, 1);
  }
  hazardFx?.update(race, t / 1000);
  updateRopes();
  // item boxes and coins: spin, and vanish while they're waiting to come back
  race.boxes.forEach((b, i) => { const m = boxMeshes[i]; m.visible = b.respawn <= 0; m.userData.spin?.(t / 1000); m.position.y = m.userData.y0 + Math.sin(t * 0.003 + i) * 0.18; });
  race.coins.forEach((c, i) => { const m = coinMeshes[i]; m.visible = c.respawn <= 0; m.rotation.y = t * 0.003; });
  // thrown items and goo on the road
  const live = new Set();
  for (const o of race.objects) {
    live.add(o.id);
    let m = objectMeshes.get(o.id);
    if (!m) { const kind = o.type === 'orb' ? 'seeker' : ITEM_KINDS.includes(o.type) ? o.type : 'seeker'; m = takeItem(kind); m.userData.kind = kind; scene.add(m); objectMeshes.set(o.id, m); }
    const p = T.surfaceAt(o.s, o.lateral);
    const striking = o.type === 'comet' && o.attack != null; // the meteor falls from the sky onto its target
    m.position.set(p.x, p.y + (o.type === 'slick' ? 0.08 : striking ? 1.2 + 38 * (1 - Math.min(1, o.attack / RULES.cometWarning)) ** 2 : 1), p.z);
    if (m.userData.faces) { m.rotation.order = 'YXZ'; m.rotation.set(striking ? Math.PI / 2 : 0, yawOf(T.trackAt(o.s).heading), 0); }
    m.userData.spin?.(t / 1000);
  }
  for (const [id, m] of objectMeshes) if (!live.has(id)) { giveItem(m.userData.kind, m); objectMeshes.delete(id); }
}

// A spring that settles with a little overshoot: o[key] chases target, o[key + 'V'] is its speed
function spring(o, key, target, k, c, dt) {
  const vk = `${key}V`;
  o[vk] += ((target - o[key]) * k - o[vk] * c) * dt;
  o[key] += o[vk] * dt;
}

// the upstream project's camera smoothing (eye and aim follow quickly, the "up" direction a little slower), plus camera juice:
// the field of view widens with speed and boosts, the camera slides sideways in a drift and drops back on a boost,
// and it shakes a little on hits, landings and wall bumps. Every number is in TUNE.camera (F4 panel).
const tmpEye = [], tmpAim = [], tmpUp = [], tmpRight = [];
const V3 = (o, slot) => { const v = slot[0] || (slot[0] = new THREE.Vector3()); return v.set(o.x, o.y, o.z); }; // (reused: the camera runs every frame)
const shakeAt = (h, amount) => { if (h?.cs) h.cs.trauma = Math.min(1, Math.max(h.cs.trauma, amount)); };
function moveCamera(h, dt) {
  const r = h.racer, C = TUNE.camera;
  const cs = h.cs || (h.cs = { drift: 0, pull: 0, trauma: 0, t: 0 });
  const boostK = clamp(r.boost / 0.12, 0, 1), speedK = clamp(Math.abs(r.speed) / 45, 0, 1.2);
  cs.drift += ((r.drift && !r.gliding ? Math.sign(r.drift) : 0) - cs.drift) * (1 - Math.exp(-dt * 3.2));
  cs.pull += (boostK - cs.pull) * (1 - Math.exp(-dt * (boostK > cs.pull ? 7 : 2.2)));
  const d = chasePose(track.model, r, { back: C.back + C.boostPull * cs.pull + speedK * 0.6, height: C.height });
  const eye = V3(d.eye, tmpEye), aim = V3(d.aim, tmpAim), up = V3(d.up, tmpUp);
  const right = tmpRight[0] || (tmpRight[0] = new THREE.Vector3());
  right.set(Math.cos(r.heading), 0, Math.sin(r.heading));
  eye.addScaledVector(right, -cs.drift * C.driftOffset);        // slide away from the turn: you see the way into it
  aim.addScaledVector(right, -cs.drift * C.driftOffset * 0.3);
  if (!h.cam) h.cam = { eye: eye.clone(), aim: aim.clone(), up: up.clone() };
  h.cam.eye.lerp(eye, 1 - Math.exp(-dt * C.follow));
  h.cam.aim.lerp(aim, 1 - Math.exp(-dt * C.follow));
  h.cam.up.lerp(up, 1 - Math.exp(-dt * 7)).normalize();
  h.camera.position.copy(h.cam.eye);
  h.camera.up.copy(h.cam.up);
  h.camera.lookAt(h.cam.aim);
  const free = window.__kart?.freeCam?.(r);
  if (free) { h.camera.position.set(...free.eye); h.camera.lookAt(...free.aim); }
  // shake: "trauma" decays; the shake grows with its square (small bumps stay subtle)
  cs.t += dt;
  if (boostK > 0) shakeAt(h, C.shakeBoost * boostK);
  cs.trauma = Math.max(0, cs.trauma - dt * 2.3);
  const sh = cs.trauma * cs.trauma;
  if (sh > 0.0005) {
    h.camera.position.x += (Math.sin(cs.t * 61) + Math.sin(cs.t * 37 + 1.3)) * 0.18 * sh;
    h.camera.position.y += (Math.sin(cs.t * 53 + 0.4) + Math.sin(cs.t * 29)) * 0.14 * sh;
    h.camera.rotateZ(Math.sin(cs.t * 47) * 0.05 * sh);
  }
  const fov = fovFor(C.fov, h.camera.aspect) + speedK * C.fovSpeed + cs.pull * C.fovBoost + (r.gliding ? 3 : 0);
  h.camera.fov += (fov - h.camera.fov) * (1 - Math.exp(-dt * 6));
  h.camera.updateProjectionMatrix();
  h.hud?.style.setProperty('--speed', speedK.toFixed(2));
  h.engine?.set(55 + Math.abs(r.speed) * 4.5, state === 'countdown' ? 0.02 : 0.035);
}

function render() {
  const W = root.clientWidth, H = root.clientHeight;
  if (state === 'select' || !humans.length) {
    // The select screen never touches the big canvas (a full-window multisampled canvas cost most of the frame):
    // each preview has its own small canvas (see renderShowrooms). Hidden here, so it isn't even composited.
    renderer.domElement.style.visibility = 'hidden';
    if (state === 'select' && select) renderShowrooms();
    return;
  }
  renderer.domElement.style.visibility = '';
  closePreviews();
  renderer.setClearColor(0x000000, 1);
  const rects = viewRects(humans.length, W, H);
  renderer.info.reset(); // (counted over the whole frame, for the F3 readout)
  humans.forEach((h, i) => {
    const r = h.racer, v = rects[i];
    const off = track.def.lighting?.keyOffset || SUN_DIR.map((d) => d * 80);
    sun.position.set(r.x + off[0], r.y + off[1], r.z + off[2]);
    track.floodlights?.update(r.s);
    sun.target.position.set(r.x, r.y, r.z);
    sun.target.updateMatrixWorld();
    h.camera.aspect = v.w / v.h;
    fx.setViewport(v.h * renderer.getPixelRatio());
    look.render(i, h.camera, v.x, H - v.y - v.h, v.w, v.h);
  });
  perView.calls = renderer.info.render.calls; perView.tris = renderer.info.render.triangles;
}

const perView = { calls: 0, tris: 0 }; // (for the F3 readout: what the last frame drew)

// One small canvas + renderer per player preview (the cost follows the pixels drawn, so a
// preview box is far cheaper than the full-window canvas). Antialiased: it is small.
const previewGL = new Map(); // playerId -> { gl, canvas }
function previewFor(playerId, stage) {
  let p = previewGL.get(playerId);
  if (p && p.canvas.parentNode !== stage) { p.gl.dispose(); p.canvas.remove(); p = null; }
  if (!p) {
    const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // (real pixels: the previews are small)
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = 1.05;
    gl.domElement.className = 'ks-canvas';
    stage.append(gl.domElement);
    previewGL.set(playerId, (p = { gl, canvas: gl.domElement }));
  }
  return p;
}
function closePreviews() {
  for (const p of previewGL.values()) { p.gl.dispose(); p.canvas.remove(); }
  previewGL.clear();
}

let previewFrame = 0;
function renderShowrooms() {
  previewFrame++;
  for (const s of select.seats()) {
    if (!s.stage) continue;
    let room = showrooms.get(s.playerId);
    if (!room) showrooms.set(s.playerId, (room = createShowroom(assets)));
    room.set(s.character, s.kartDef, s.color);
    const w = s.stage.clientWidth, h = s.stage.clientHeight;
    if (w < 10 || h < 10) continue;
    const { gl, canvas } = previewFor(s.playerId, s.stage);
    const pr = gl.getPixelRatio(), resized = canvas.width !== Math.floor(w * pr) || canvas.height !== Math.floor(h * pr);
    if (resized) gl.setSize(w, h, false);
    // The previews turn slowly, so every second frame is enough (half the work); the canvas keeps the last picture
    if (!resized && previewFrame % 2) continue;
    room.fit(w / h);
    gl.render(room.scene, room.camera);
  }
}

// The minimap: the road is drawn once into a picture; every frame only the dots move. One map for the whole screen, or (2 or 4 views)
// a small one in the corner of each view; with 3 players the fourth quarter of the screen is the map.
let mapBg = null; // { size, canvas } the road, drawn once per track and size
function mapBackground(size) {
  if (mapBg && mapBg.size === size && mapBg.track === track) return mapBg;
  if (!mapBox) {
    const xs = track.pts.map((p) => p.x), zs = track.pts.map((p) => p.z);
    mapBox = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  }
  const b = mapBox, pad = size * 0.065, sc = (size - pad * 2) / Math.max(b.maxX - b.minX, b.maxZ - b.minZ);
  const ox = (size - (b.maxX - b.minX) * sc) / 2, oz = (size - (b.maxZ - b.minZ) * sc) / 2;
  const map = (x, z) => [ox + (x - b.minX) * sc, oz + (z - b.minZ) * sc];
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  const trace = () => { g.beginPath(); track.pts.forEach((p, i) => { const [x, y] = map(p.x, p.z); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.stroke(); };
  g.strokeStyle = 'rgba(8, 12, 28, 0.7)'; g.lineWidth = size * 0.06; trace();   // the road: a dark edge...
  g.strokeStyle = '#E9EEFA'; g.lineWidth = size * 0.036; trace();               // ...a light middle
  const [sx, sy] = map(track.pts[0].x, track.pts[0].z); // the start line
  g.fillStyle = '#fff'; g.fillRect(sx - size * 0.04, sy - size * 0.011, size * 0.08, size * 0.022);
  return (mapBg = { size, track, canvas: c, map });
}
function drawMinimap() {
  if (!track || !race) return;
  const maps = humans.length >= 2 && humans.length !== 3 ? humans.map((h) => h.mini).filter(Boolean) : [minimap];
  for (const cv of maps) {
    if (cv.hidden) continue;
    const size = cv.width, bg = mapBackground(size), g = cv.getContext('2d');
    g.clearRect(0, 0, size, size);
    g.drawImage(bg.canvas, 0, 0);
    for (const v of [...views].reverse()) {
      const [x, y] = bg.map(v.racer.x, v.racer.z);
      g.fillStyle = v.color;
      g.beginPath(); g.arc(x, y, size * (v.playerId ? 0.04 : 0.024), 0, Math.PI * 2); g.fill();
      if (v.playerId) { g.strokeStyle = '#fff'; g.lineWidth = size * 0.014; g.stroke(); }
    }
  }
}

// ---------- HUD (HTML on top of the 3D view) ----------

function buildHud() {
  root.querySelectorAll('.kart-hud, .kart-results').forEach((e) => e.remove());
  root.className = `kart views-${humans.length}`;
  const rects = viewRects(humans.length, 1000, 1000); // (as shares of the screen)
  humans.forEach((h, i) => {
    const el = document.createElement('div'), v = rects[i];
    el.className = 'kart-hud';
    Object.assign(el.style, { left: `${v.x / 10}%`, top: `${v.y / 10}%`, width: `${v.w / 10}%`, height: `${v.h / 10}%` });
    el.style.setProperty('--player', h.color);
    el.style.setProperty('--hud-zoom', String(hudZoom(humans.length)));
    el.innerHTML = `<div class="kart-lap kh-pill"></div><div class="kart-time kh-pill"></div><div class="kart-cup kh-pill"></div>
      <div class="kart-itembox"><div class="kart-item"></div><div class="kart-itemname"></div></div><div class="kart-coins kh-pill"></div><div class="kart-speed kh-pill"></div>
      <div class="kart-place-wrap"><img class="kart-face" src="${portraits[h.char.id]}" alt=""><div class="kart-place"></div></div>
      <div class="kart-drift"></div><div class="kart-msg"></div>${humans.length === 2 || humans.length === 4 ? '<canvas class="kart-minimap sm" width="112" height="112"></canvas>' : ''}`;
    root.append(el);
    h.hud = el;
    h.mini = el.querySelector('.kart-minimap');
  });
}

const TIER_TEXT = ['Drift…', 'Boost ready', 'Super boost!', 'ULTRA TURBO!'];
function updateHud() {
  if (state === 'select' || !race) return;
  const names = ITEMS;
  for (const h of humans) {
    const r = h.racer;
    const q = (s) => h.hud.querySelector(s);
    const set = (s, v) => { const e = q(s); if (e.innerHTML !== v) e.innerHTML = v; };
    set('.kart-place', ordinal(race.position(r)).replace(/(\D+)$/, '<small>$1</small>'));
    set('.kart-lap', `<small>LAP</small><b>${clamp(r.lap, 1, LAPS)}/${LAPS}</b>`);
    set('.kart-time', formatTime(race.state === 'countdown' ? 0 : r.finishTime ?? race.raceTime));
    set('.kart-cup', cup ? `${cup.def.name} · race ${cup.index + 1}/${cup.def.tracks.length}` : '');
    set('.kart-speed', `${Math.round(Math.abs(r.speed) * 3.4)}<small>km/h</small>`);
    set('.kart-coins', `<span class="coin"></span>${r.coins}`);
    const icon = r.roulette > 0 ? ITEM_ICONS[names[Math.floor(performance.now() / 90) % names.length]] : r.item ? ITEM_ICONS[r.item] : '';
    set('.kart-item', icon || '');
    set('.kart-itemname', r.roulette > 0 ? '' : r.item ? ITEM_INFO[r.item].name : '');
    q('.kart-itembox').classList.toggle('ready', !!r.item && r.roulette <= 0);
    q('.kart-itembox').classList.toggle('rolling', r.roulette > 0);
    h.hud.classList.toggle('boosting', r.boost > 0);
    set('.kart-drift', race.state === 'countdown' ? (race.count === 2 ? 'Press GAS now: rocket start!' : 'Get ready…') : r.spin > 0 ? 'Spin out!' : r.gliding ? 'Gliding!' : r.patch === 'ice' ? 'Ice! Steer early' : Math.abs(r.gust || 0) > 2.5 ? (r.gust > 0 ? 'Wind ›››' : '‹‹‹ Wind') : r.drift ? TIER_TEXT[r.tier] : r.hook ? 'Magnet! Brake to let go' : r.slipping ? 'Slipstream!' : r.shield ? 'Bubble shield!' : '');
    let msg = '';
    if (race.state === 'countdown') msg = race.count > 0 ? String(race.count) : '';
    else if (race.state === 'racing' && race.raceTime < 1) msg = 'GO!';
    else if (r.finishTime !== null) msg = `Finished ${ordinal(race.position(r))}!`;
    else if (h.finalLapAt != null && race.raceTime - h.finalLapAt < 2) msg = 'Final lap!';
    else if (race.objects.some((o) => o.type === 'comet' && o.attack != null && o.target === r.id)) msg = 'Comet! Shield or boost!';
    set('.kart-msg', msg);
  }
}

function showResults() {
  stopMusic(); // (the podium has its own fanfare)
  overAt = performance.now();
  humans.forEach((h) => h.engine?.set(0, 0));
  const order = race.standings.map((r) => views[r.id]);
  const lastRace = cup && cup.index >= cup.def.tracks.length - 1;
  const totals = cup ? addRace(cup.table, order) : null; // (the cup table with this race added)
  // Keep the fastest finish on each track; the home screen shows the latest record
  const here = ALL_TRACKS[selection.track], fastest = Math.min(...humans.map((h) => h.racer.finishTime).filter(Number.isFinite));
  if (here && Number.isFinite(fastest) && recordBest(`turbo-karts:${here.id}`, fastest, '', true)) recordBest('turbo-karts', 0, `Best race ${formatTime(fastest)} · ${here.name}`, false, true);
  let banner, color = '#5B6577';
  if (cup && lastRace) {
    const w = totals[0];
    banner = `🏆 ${w.playerId ? `P${w.playerId}` : w.name} wins the ${cup.def.name}!`;
    color = cup.def.color;
    if (w.playerId) api.reportWin?.(w.playerId);
  } else if (api.mode === 'coop') {
    const pts = (v) => POINTS[order.indexOf(v)];
    const team = humans.reduce((s, h) => s + pts(h), 0);
    const rivals = order.filter((v) => !v.playerId).slice(0, humans.length).reduce((s, v) => s + pts(v), 0); // (as many rival drivers as there are humans)
    banner = team > rivals ? `Team wins! ${team} – ${rivals}` : team === rivals ? `Tie! ${team} – ${rivals}` : `Rivals win ${rivals} – ${team}`;
    if (team > rivals) color = '#27AE60';
  } else {
    const w = order[0];
    banner = `${w.playerId ? `P${w.playerId}` : w.char.name} wins!`;
    if (w.playerId) { color = w.color; if (!cup) api.reportWin?.(w.playerId); }
  }
  const cupPts = (v) => totals?.find((t) => t.charId === v.char.id && t.playerId === v.playerId)?.points ?? 0;
  const rows = (lastRace ? totals.map((t) => order.find((v) => v.char.id === t.charId && v.playerId === t.playerId)) : order).map((v, i) => `<tr><td>${ordinal(i + 1)}</td><td><img src="${portraits[v.char.id]}" alt="">${v.playerId ? `<b style="color:${v.color}">P${v.playerId}</b> ${personFace(v.playerId)}` : ''}${v.char.name}</td>
    <td>${v.kart.name}</td><td>${lastRace ? '' : formatTime(v.racer.finishTime)}</td>${cup ? `<td>${lastRace ? '' : `+${CUP_POINTS[order.indexOf(v)]} · `}<b>${cupPts(v)} pts</b></td>` : api.mode === 'coop' ? `<td>${POINTS[i]} pts</td>` : ''}</tr>`).join('');
  const el = document.createElement('div');
  el.className = 'kart-results';
  const top = lastRace ? totals.slice(0, 3).map((t) => order.find((v) => v.char.id === t.charId && v.playerId === t.playerId)) : order.slice(0, 3);
  const names = top.map((v) => ({ name: v.playerId ? `P${v.playerId} ${party.personOfPlayer(v.playerId)?.name || ''}`.trim() : v.char.name, sub: lastRace ? `${cupPts(v)} pts` : formatTime(v.racer.finishTime), color: v.playerId ? v.color : v.char.color }));
  const stage = [1, 0, 2].filter((i) => names[i]).map((i) => `<div class="kp-name" style="--c:${names[i].color}"><b>${names[i].name}</b><small>${names[i].sub}</small></div>`).join('');
  const buttons = cup && !lastRace
    ? '<button type="button" class="ui-btn primary" data-key="A">Next race ›</button><button type="button" class="ui-btn ghost" data-key="B">Quit the cup</button>'
    : cup ? '<button type="button" class="ui-btn primary" data-key="A">Back to the menu</button>'
    : '<button type="button" class="ui-btn primary" data-key="A">Race again</button><button type="button" class="ui-btn ghost" data-key="B">Change racers / track</button><button type="button" class="ui-btn ghost" data-key="HOME">Menu</button>';
  el.innerHTML = `<div class="kart-card"><h1 style="background:${color}">${banner}</h1><div class="kart-podium"><div class="kp-stage"></div><div class="kp-names">${stage}</div></div><table>${rows}</table>
    <div class="ui-cta">${buttons}</div></div>`;
  root.append(el);
  podium?.dispose();
  podium = createPodium(THREE, assets, top.map((v) => ({ character: v.char, color: v.playerId ? v.color : v.char.color })));
  el.querySelector('.kp-stage').append(podium.canvas);
  podium.names = [...el.querySelectorAll('.kp-name')];
  setTimeout(() => { if (el.isConnected) confetti(el); }, 1400); // confetti falls over the card (GSAP)
}

// The color of kicked-up dust for a track (grass, sand, snow...), for three.quarks
const DUST = { park: '#CDE3B2', desert: '#E6C48F', snow: '#FFFFFF', pirate: '#EAD7A2', sky: '#F4E4FF', city: '#8E92B5', avenue: '#8E92B5', stadium: '#B7BCCB' };
let dustTint = null;
const dustFor = (theme) => { const c = new THREE.Color(DUST[theme] || '#D8D2C0'); return new THREE.Vector4(c.r, c.g, c.b, 0.5); };

// A drift tier's spark color for three.quarks (above 1 so it glows)
const tierColor = (tier) => { const c = new THREE.Color(TIER_COLORS[tier]); return new THREE.Vector4(c.r * 2.6, c.g * 2.6, c.b * 2.6, 1); };

// A player's little face (their avatar) for the results table
function personFace(playerId) {
  const p = party.personOfPlayer(playerId);
  return p?.avatar ? `<span class="res-face">${avatarSvg(p.avatar, 30)}</span>` : '';
}

// ---------- Loop & input ----------

// ?perf=1 records how long each part of every frame takes (window.__kartPerf), for finding lag: see scripts/kart-perf.mjs
const PERF = new URLSearchParams(location.search).get('perf') === '1';
const perf = PERF ? (window.__kartPerf = { raf: [], upd: [], sync: [], render: [], hud: [], programs: [], states: [], geometries: [], textures: [] }) : null;

function loop(t) {
  const dt = Math.min(0.05, (t - (lastT ?? t)) / 1000);
  const raf = t - (lastT ?? t);
  lastT = t;
  const p0 = PERF ? performance.now() : 0;
  podium?.update(dt);
  if (!paused) { update(dt); fx?.update(dt); qfx?.update(dt); skids?.update(performance.now() / 1000, TUNE.effects.skidOpacity); }
  if (state === 'select') showrooms.forEach((room) => room.update(dt));
  const p1 = PERF ? performance.now() : 0;
  if (race && views.length) {
    syncMeshes(t, dt);
    humans.forEach((h) => moveCamera(h, dt));
  }
  const p2 = PERF ? performance.now() : 0;
  render();
  const p3 = PERF ? performance.now() : 0;
  if (state === 'race' || state === 'countdown') look.tick(dt);
  if (engineVoice && humans[0] && !paused) { const r0 = humans[0].racer; engineVoice.set(Math.abs(r0.speed) / 48, r0.boost > 0, !r0.gliding && Math.abs(r0.lateral) > track.roadHalf + 0.2); } // (the engine follows the first player's kart)
  else if (engineVoice && paused) engineVoice.set(0);
  updateHud();
  drawMinimap();
  if (PERF && (state === 'race' || state === 'countdown')) {
    perf.raf.push(raf); perf.upd.push(p1 - p0); perf.sync.push(p2 - p1); perf.render.push(p3 - p2); perf.hud.push(performance.now() - p3);
    perf.programs.push(renderer.info.programs?.length || 0); perf.states.push(state);
    perf.geometries.push(renderer.info.memory.geometries); perf.textures.push(renderer.info.memory.textures);
  }
  frame = requestAnimationFrame(loop);
}

function inputFor(playerId) {
  if (!input.has(playerId)) input.set(playerId, { steer: 0 });
  return input.get(playerId);
}

function onButton(e) {
  const { playerId, button, state: s } = e;
  if (state === 'menu') return menu?.onButton(e);
  if (state === 'select') return select?.onButton(e);
  const c = inputFor(playerId), down = s === 'down';
  if (button === 'A') c.gas = down;
  if (button === 'B') c.brake = down;
  if (button === 'R') { c.drift = down; if (down) c.tapped = true; }
  if (button === 'UP') c.item = down;
  if (button === 'LEFT') c.left = down;
  if (button === 'RIGHT') c.right = down;
  if (!down || !overAt || performance.now() - overAt < 1500) return;
  if (button === 'A') {
    root.querySelector('.kart-results')?.remove(); api.sound.play('select');
    if (!cup) return startRace();
    if (cup.index >= cup.def.tracks.length - 1) return showMenu(); // the cup is over
    cup.index += 1; selection.track = ALL_TRACKS.findIndex((t) => t.id === cup.def.tracks[cup.index]); // next race of the cup
    startRace();
  } else if (button === 'B' && playerId === humans[0]?.playerId) { root.querySelector('.kart-results')?.remove(); if (cup) showMenu(); else showSelect(); }
  else if (button === 'HOME') api.exit();
}

function resize() {
  if (renderer) renderer.setSize(root.clientWidth, root.clientHeight, false);
}

async function init(token) {
  try {
    THREE ??= await import('three');
  } catch (err) {
    root.querySelector('.kart-loading').textContent = 'Could not load the 3D engine. Did you run `npm install`?';
    console.error(err);
    return;
  }
  if (token !== alive) return;
  setThree(THREE);
  setShowroomThree(THREE);
  root.querySelector('.kart-loading').remove();
  const ok = await loadModels([...KARTS.map((k) => k.model && CAR(k.model)), ...CHARACTERS.map((c) => c.path),
    CAR('item-box'), CAR('item-coin-gold')].filter(Boolean));
  if (!ok) return;
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(pixelRatioFor(window.devicePixelRatio, root.clientWidth, root.clientHeight));
  renderer.setScissorTest(true);
  renderer.info.autoReset = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.className = 'game-canvas';
  root.prepend(renderer.domElement);
  scene = new THREE.Scene();
  scene.userData.hemi = new THREE.HemisphereLight('#CFE6FF', '#5A6A4A', 1.1);
  scene.add(scene.userData.hemi);
  const fill = new THREE.DirectionalLight('#77BAFF', 0.35);
  fill.position.set(-80, 70, -20);
  scene.add(fill);
  scene.userData.fill = fill;
  sun = new THREE.DirectionalLight('#fff4e0', 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 160 });
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.025;
  sun.shadow.camera.far = 220;
  scene.add(sun, sun.target);
  look = await createLook(THREE, renderer, scene, new URLSearchParams(location.search).get('fx'));
  // Settings: the cartoon look and ambient occlusion (?ao=off / ?cartoon=off in the link win, for testing)
  const q = new URLSearchParams(location.search);
  const applyGraphics = () => {
    look.setAO(q.get('ao') ? q.get('ao') !== 'off' : graphics.ao);
    look.setCartoon(q.get('cartoon') ? q.get('cartoon') !== 'off' : graphics.cartoon);
    if (look.mode !== (q.get('quality') || graphics.quality)) look.setLevel(q.get('quality') || graphics.quality); // (?quality=medium in the link wins, for testing)
  };
  applyGraphics();
  stopGraphics = graphics.onChange(applyGraphics);
  fx = createRaceFx(THREE, scene);
  skids = createSkids(THREE, scene);
  qfx = new URLSearchParams(location.search).get('quarks') === 'off' ? null : await createQuarks(THREE, scene);
  if (token !== alive) return;
  portraits = makePortraits(renderer, CHARACTERS, assets);
  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(root);
  resize();
  api.onButton(onButton);
  api.onWheel(({ playerId, steer }) => { inputFor(playerId).steer = steer; });
  // F3 readout: what the race costs to draw (the budget: about 150 draw calls and 300k triangles per view at 60 fps)
  window.__couchDebugExtra = () => {
    if (!renderer || !race || !humans.length) return '';
    const i = renderer.info.render, n = humans.length;
    return `karts: quality ${QUALITY_LABELS[look.level]}${look.mode === 'auto' ? ' (auto)' : ''} · ${renderer.domElement.width}×${renderer.domElement.height} px (×${renderer.getPixelRatio().toFixed(2)}) · ${Math.round(perView.calls / n)} draw calls · ${Math.round(perView.tris / n / 1000)}k triangles per view\n`;
  };
  showMenu();
  // Test hooks for screenshots and checks: ?track=<id> skips the select screen; ?kartdebug=1 adds window.__kart
  const qs = new URLSearchParams(location.search);
  if (qs.get('kartdebug')) {
    window.__kart = {
      get race() { return race; }, get views() { return views; }, get humans() { return humans; }, get track() { return track; }, get scene() { return scene; }, get fx() { return qfx; },
      // drive the human karts like computer drivers for a while (fixed steps, no rendering)
      freeCam: null, // (screenshots) a function racer -> { eye: [x, y, z], aim: [x, y, z] } that replaces the chase camera
      get podium() { return podium; }, get perView() { return perView; }, // (draw calls and triangles of the last frame)
      auto: false, // (perf test) the human karts drive themselves like computer drivers
      skip(seconds) { for (let t = 0; t < seconds; t += 1 / 60) race.update(1 / 60, humans.map((h) => race.cpuInput(h.racer))); },
    };
  }
  const want = ALL_TRACKS.findIndex((t) => t.id === qs.get('track'));
  if (want >= 0) {
    const ids = api.players.map((p) => p.playerId).slice(0, api.mode === 'solo' ? 1 : MAX_HUMANS);
    selection = { track: want, picks: ids.map((id, n) => ({ playerId: id, char: (n * 3) % CHARACTERS.length, kart: 1 })) };
    menu?.destroy(); menu = null; select?.destroy(); select = null; root.classList.remove('selecting');
    startRace();
  }
  lastT = null;
  frame = requestAnimationFrame(loop);
}

// The tuning panel (F4, or open from the start with ?debug=1 on the console link): camera, body, effects and the handling feel
// (grip, drift pull, boost length). Handling values go straight into the rules (rules.js FEEL), for every race from now on.
const applyFeel = () => Object.assign(FEEL, TUNE.feel);
const openTuning = () => toggleTuningPanel((group) => { if (track?.roadMat && (group === 'road' || group === 'all')) track.roadMat.roughness = TUNE.road.gloss; if (group === 'feel' || group === 'all') applyFeel(); });
const onTuneKey = (e) => { if (e.key === 'F4') { e.preventDefault(); openTuning(); } };

export default {
  id: 'turbo-karts',
  title: 'Turbo Karts',
  color: '#E8590C',
  icon: ICON,
  minPlayers: 1,
  maxPlayers: MAX_HUMANS,
  modes: ['versus', 'coop', 'solo'],
  mount(container, gameApi) {
    api = gameApi;
    root = document.createElement('div');
    root.className = 'kart views-1';
    root.innerHTML = '<div class="kart-loading">Loading…</div><canvas class="kart-minimap" width="180" height="180" hidden></canvas>';
    container.append(root);
    minimap = root.querySelector('.kart-minimap');
    mctx = minimap.getContext('2d');
    paused = false; state = 'loading'; selection = null; track = null; race = null;
    synth = createSynth();
    applyFeel();
    if (new URLSearchParams(location.search).get('debug') === '1') openTuning();
    window.addEventListener('keydown', onTuneKey);
    init(++alive);
  },
  pause() { paused = true; },
  resume() { paused = false; lastT = null; },
  unmount() {
    alive++;
    stopMusic(); synth?.destroy(); synth = null; closeTuningPanel();
    window.removeEventListener('keydown', onTuneKey);
    cancelAnimationFrame(frame);
    resizeObserver?.disconnect();
    if (scene) {
      clearRace();
      scene.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); }); });
    }
    select?.destroy(); menu?.destroy(); menu = null; cup = null;
    closePreviews();
    showrooms.forEach((room) => room.dispose());
    showrooms.clear();
    stopGraphics?.(); stopGraphics = null;
    window.__couchDebugExtra = null;
    look?.dispose();
    fx?.dispose();
    skids?.dispose(); skids = null;
    qfx?.dispose(); qfx = null;
    renderer?.dispose();
    root?.remove();
    api = root = renderer = look = scene = track = resizeObserver = select = fx = race = null;
    views = []; humans = [];
  },
};
