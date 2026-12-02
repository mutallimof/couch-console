// Renders the home-menu character cutouts: one transparent PNG per pilot (and one pilot in a kart for the hero tile)
// to public/assets/cutouts/<name>.png. Pre-rendered so the home screen never runs a 3D scene for them.
//   node scripts/render-cutouts.mjs            all cutouts
//   node scripts/render-cutouts.mjs dash zap   just these
import { mkdirSync, writeFileSync } from 'node:fs';
import { findPlaywright, startServer } from '../tests/helpers-e2e.mjs';

const pw = findPlaywright();
if (!pw) { console.error('Playwright is needed to render the cutouts.'); process.exit(1); }
const out = new URL('../public/assets/cutouts/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const PORT = 9700 + Math.floor(Math.random() * 200);
const server = await startServer(PORT);
const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const W = 440, H = 560;
try {
  const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
  page.on('pageerror', (e) => console.log('page error:', String(e).slice(0, 300)));
  await page.goto(`http://localhost:${PORT}/console.html?noboot=1&fx=off`);
  await page.evaluate(async ([W, H]) => {
    const THREE = await import('three');
    const models = await import('/games/turbo-karts/karts-models.js');
    const { GP_CHARACTERS } = await import('/games/turbo-karts/ow-kart/characters.js');
    const { KARTS } = await import('/games/turbo-karts/karts-data.js');
    models.setThree(THREE);
    document.body.innerHTML = '';
    document.documentElement.style.background = 'transparent'; document.body.style.cssText = 'margin:0;background:transparent';
    const canvas = document.createElement('canvas'); canvas.id = 'c'; canvas.width = W; canvas.height = H;
    canvas.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px`;
    document.body.append(canvas);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true });
    renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.NeutralToneMapping;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#aab4d8', 2.2));
    const key = new THREE.DirectionalLight('#fff3dd', 2.8); key.position.set(3, 6, 5); scene.add(key);
    const rim = new THREE.DirectionalLight('#9fd0ff', 1.6); rim.position.set(-4, 3, -3); scene.add(rim); // a cool rim light so the cutout lifts off a dark tile
    const cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 60);
    const POSES = { dash: 'cheer', bruno: 'idle', finn: 'idle', mimi: 'wave', hopper: 'cheer', blaze: 'idle', rex: 'cheer', zap: 'idle' };
    window.__shoot = (name) => {
      let obj, look = 1.3, dist = 6.2, y = 2.4;
      if (name === 'hero-kart') {
        const r = models.makeRacer(GP_CHARACTERS[0], KARTS[1], '#2F80ED', null);
        r.flame.visible = false; r.shield.visible = false; r.marker.visible = false; r.glider.visible = false; r.sparks.forEach((s) => { s.visible = false; });
        r.shadow.visible = false;
        for (let n = 0; n < 40; n++) r.anim.mixer.update(1 / 30);
        obj = r.root; obj.rotation.y = Math.PI - 0.62; look = 0.8; dist = 14; y = 5.2; // front three-quarter
      } else {
        const c = GP_CHARACTERS.find((x) => x.id === name);
        const p = models.makeStandingCharacter(c, null, c.accent);
        p.anim.play(POSES[name] || 'idle');
        for (let k = 0; k < 24; k++) p.anim.mixer.update(1 / 30);
        obj = p.object; obj.rotation.y = -0.4;
      }
      scene.add(obj);
      cam.position.set(0, y, dist); cam.lookAt(0, look, 0);
      renderer.render(scene, cam);
      scene.remove(obj);
      // the picture without its empty margins (so the CSS can place it against a tile edge)
      const c2 = document.createElement('canvas'); c2.width = W; c2.height = H;
      const g = c2.getContext('2d'); g.drawImage(canvas, 0, 0);
      const d = g.getImageData(0, 0, W, H).data;
      let x0 = W, y0 = H, x1 = 0, y1 = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      return { x: Math.max(0, x0 - 2), y: Math.max(0, y0 - 2), width: Math.min(W, x1 + 3) - Math.max(0, x0 - 2), height: Math.min(H, y1 + 3) - Math.max(0, y0 - 2) };
    };
  }, [W, H]);
  const ids = process.argv.length > 2 ? process.argv.slice(2) : ['hero-kart', 'dash', 'bruno', 'finn', 'mimi', 'hopper', 'blaze', 'rex', 'zap'];
  for (const id of ids) {
    const clip = await page.evaluate((n) => window.__shoot(n), id);
    writeFileSync(`${out}${id}.png`, await page.screenshot({ omitBackground: true, clip }));
    console.log('cutout', id);
  }
} finally { await browser.close(); server.kill(); }
