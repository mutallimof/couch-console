// The Toybox kit: the handmade look of Couch Console v2, built from code (nothing downloaded).
//   - toon lighting: a 3 to 4 step ramp (toonRamp / toonMaterial)
//   - a thin inverted-hull outline for karts and characters only (addOutline)
//   - textures drawn on a canvas at start-up: felt, wood, cardboard, paper, with stitching (canvasTexture)
//   - the post pass that makes plain geometry read as a toy diorama: tilt-shift blur + warm grain (toyboxEffects)
// three.js and postprocessing are passed in by the caller (each game loads them itself), so this file imports nothing and the
// palette part can be tested in Node.

// One fixed palette: the style guide's five hues, the three materials, and one accent per track (see karts-tokens.js TRACK_ACCENTS).
export const PALETTE = {
  cloud: '#FFF6E9', ink: '#2A2437',
  cushion: '#FF8A3D', sky: '#3FA9FF', pop: '#FF5C8A', mint: '#2FD6A4', butter: '#FFC93C',
  felt: '#7DBE5A', wood: '#D9A066', cardboard: '#C9A57A', paper: '#FFF9EE',
};
export const TRACK_ACCENTS = { meadow: 'pop', bay: 'sky', hollow: 'butter', city: 'cushion', mill: 'mint', kitchen: 'pop' };

// ---- toon ramp ----
export const RAMP_STEPS = [0.38, 0.62, 0.84, 1]; // light levels of the 4 steps (never fully dark: toys are never black)
export function toonRamp(THREE, steps = RAMP_STEPS) {
  const data = new Uint8Array(steps.length * 4);
  steps.forEach((v, i) => { const c = Math.round(v * 255); data.set([c, c, c, 255], i * 4); });
  const tex = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  return tex;
}
let rampCache = null;
export function toonMaterial(THREE, color, extra = {}) {
  rampCache ||= toonRamp(THREE);
  return new THREE.MeshToonMaterial({ color, gradientMap: rampCache, ...extra });
}

// ---- outline (inverted hull): a slightly fattened copy drawn inside-out in ink, behind the real surface ----
export function outlineMaterial(THREE, thickness = 0.035, color = PALETTE.ink) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  transformed += normalize(objectNormal) * ${thickness.toFixed(4)};`);
  };
  m.customProgramCacheKey = () => `toybox-outline-${thickness}`;
  return m;
}
export function addOutline(THREE, mesh, thickness = 0.035, color = PALETTE.ink) {
  if (mesh.userData.outlined || !mesh.isMesh) return mesh;
  mesh.userData.outlined = true;
  const hull = new THREE.Mesh(mesh.geometry, outlineMaterial(THREE, thickness, color));
  hull.name = 'toybox-outline'; hull.renderOrder = -1; hull.castShadow = false;
  mesh.add(hull);
  return mesh;
}
export function outlineAll(THREE, root, thickness, color) {
  const meshes = []; root.traverse((o) => { if (o.isMesh && o.name !== 'toybox-outline') meshes.push(o); });
  for (const m of meshes) addOutline(THREE, m, thickness, color);
  return root;
}

// ---- textures drawn by code ----
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// kind: 'felt' | 'wood' | 'cardboard' | 'paper'. Returns a THREE.CanvasTexture (repeating), or null when there is no DOM (Node).
export function canvasTexture(THREE, kind, { size = 256, seed = 7, color } = {}) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), r = rng(seed);
  const base = color || PALETTE[kind] || PALETTE.paper;
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  if (kind === 'felt') {
    for (let i = 0; i < size * size * 0.35; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.07)'; g.fillRect(r() * size, r() * size, 1 + r() * 2, 1 + r() * 2); }
    for (let i = 0; i < 260; i++) { g.strokeStyle = 'rgba(255,255,255,.06)'; g.beginPath(); const x = r() * size, y = r() * size, a = r() * 6.28; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6); g.stroke(); }
  } else if (kind === 'wood') {
    for (let y = 0; y < size; y += 2) { g.strokeStyle = `rgba(90,50,20,${0.05 + r() * 0.1})`; g.lineWidth = 1 + r() * 1.5; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= size; x += 16) g.lineTo(x, y + Math.sin(x * 0.04 + y * 0.3) * 2.5); g.stroke(); }
    g.strokeStyle = 'rgba(70,40,15,.35)'; g.lineWidth = 3; g.strokeRect(0, 0, size, size); // plank edges
  } else if (kind === 'cardboard') {
    for (let x = 0; x < size; x += 6) { g.fillStyle = 'rgba(80,50,20,.10)'; g.fillRect(x, 0, 3, size); } // corrugation
    for (let i = 0; i < size * 10; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(60,35,10,.08)'; g.fillRect(r() * size, r() * size, 2, 1); }
  } else {
    for (let i = 0; i < size * size * 0.2; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.025)' : 'rgba(255,255,255,.35)'; g.fillRect(r() * size, r() * size, 1, 1); }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

// A stitched seam along the edge of a canvas (dashed line): for felt mats and paper cards
export function stitch(ctx, w, h, inset = 10, color = 'rgba(42,36,55,.4)') {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2); ctx.restore();
}

// ---- the post pass: tilt-shift + warm grain (postprocessing's effects) ----
// Returns { tilt, grain } (each null when the library lacks it). Put the tilt-shift in its OWN EffectPass after the pass that draws the picture
// (it blurs the pass's input, so it cannot share a pass with an effect that draws its own texture); the grain can go in any pass.
export function toyboxEffects(PP, { tilt = 1, grain = 0.3 } = {}) {
  const out = { tilt: null, grain: null };
  try {
    if (tilt > 0 && PP.TiltShiftEffect) out.tilt = new PP.TiltShiftEffect({ offset: 0.14, rotation: 0, focusArea: 0.78, feather: 0.4, kernelSize: PP.KernelSize?.SMALL, resolutionScale: 0.5 });
    if (grain > 0 && PP.NoiseEffect) { out.grain = new PP.NoiseEffect({ blendFunction: PP.BlendFunction.OVERLAY, premultiply: true }); out.grain.blendMode.opacity.value = grain; }
  } catch { /* an older build without these effects: no post pass */ }
  return out;
}
