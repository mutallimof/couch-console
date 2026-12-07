// Home screen pictures for the screens that are empty on a fresh install: Photos, Music, Present and Settings.
// The real screens are opened in a headless browser and filled with DEMO data (pictures drawn in code, made-up names and songs;
// nothing from anybody's real photos or files), then saved as 1920x1080 pictures in public/assets/home/.
//   node scripts/home-art-demo.mjs [outDir=public/assets/home] [only=photos,music,present,settings]
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { focusOn } from '../tests/helpers-home.mjs';

const require = createRequire(import.meta.url);
let pw;
for (const where of [process.env.PLAYWRIGHT_PATH, 'playwright', '/opt/node22/lib/node_modules/playwright'].filter(Boolean)) { try { pw = require(where); break; } catch { /* next */ } }
if (!pw) { console.error('Playwright is needed (npm i -D playwright).'); process.exit(1); }
const [outDir = 'public/assets/home', onlyArg] = process.argv.slice(2);
const only = onlyArg?.split(',');
mkdirSync(outDir, { recursive: true });
const root = fileURLToPath(new URL('..', import.meta.url));
const PORT = 9300 + Math.floor(Math.random() * 300);
const server = spawn(process.execPath, ['server/index.js'], { cwd: root, env: { ...process.env, PORT: String(PORT), HTTPS_PORT: String(PORT + 1), DATA_DIR: `${tmpdir()}/couch-demo-${PORT}` }, stdio: 'pipe' });
await new Promise((resolve) => server.stdout.on('data', (d) => { if (String(d).includes('running at')) resolve(); }));
const browser = await pw.chromium.launch();

// ---- demo pictures, drawn in code (landscapes, abstract shapes, slides, album covers) ----
function drawers() {
  const PALETTES = [['#FFB38A', '#FF6B8B', '#6C5CE7'], ['#9BE7FF', '#4FA3FF', '#2B3A8C'], ['#FFE29A', '#FF9F6B', '#B23A6B'], ['#B9F6CA', '#3DBE8B', '#146356'], ['#E3D4FF', '#9B7BFF', '#3B2A7A'], ['#FFD3A5', '#FD6585', '#5B2A86']];
  const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const sky = (g, w, h, p) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, p[0]); s.addColorStop(1, p[1]); g.fillStyle = s; g.fillRect(0, 0, w, h); };
  return {
    landscape(w, h, i) {
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d'), r = rng(i * 97 + 13), p = PALETTES[i % PALETTES.length];
      sky(g, w, h, p);
      g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(w * (0.2 + r() * 0.6), h * (0.2 + r() * 0.15), h * 0.09, 0, 7); g.fill();
      for (let k = 0; k < 3; k++) {
        g.fillStyle = `rgba(${40 - k * 10},${60 + k * 30},${90 + k * 20},${0.55 + k * 0.2})`;
        g.beginPath(); g.moveTo(0, h);
        const base = h * (0.55 + k * 0.13), amp = h * (0.1 - k * 0.02), f = 2 + r() * 3, ph = r() * 6;
        for (let x = 0; x <= w; x += 8) g.lineTo(x, base + Math.sin(x / w * f * 3.14 + ph) * amp);
        g.lineTo(w, h); g.fill();
      }
      return c;
    },
    abstract(w, h, i) {
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d'), r = rng(i * 53 + 7), p = PALETTES[(i + 2) % PALETTES.length];
      const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, p[0]); bg.addColorStop(1, p[2]); g.fillStyle = bg; g.fillRect(0, 0, w, h);
      for (let k = 0; k < 9; k++) { g.fillStyle = `hsla(${r() * 360},80%,70%,${0.25 + r() * 0.4})`; g.beginPath(); g.arc(r() * w, r() * h, h * (0.08 + r() * 0.25), 0, 7); g.fill(); }
      return c;
    },
    slide(w, h, i, title, sub) {
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d'), p = PALETTES[i % PALETTES.length];
      g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h);
      g.fillStyle = p[2]; g.fillRect(0, 0, w * 0.035, h);
      g.fillStyle = '#1C2333'; g.font = `700 ${h * 0.11}px Fredoka, Nunito, sans-serif`; g.fillText(title, w * 0.5, h * 0.3);
      g.fillStyle = '#566075'; g.font = `600 ${h * 0.05}px Nunito, sans-serif`; g.fillText(sub, w * 0.5, h * 0.4);
      [0.42, 0.62, 0.5, 0.82].forEach((v, k) => { g.fillStyle = [p[0], p[1], p[2], p[1]][k]; g.beginPath(); g.roundRect(w * (0.52 + k * 0.1), h * (0.9 - v * 0.38), w * 0.075, h * v * 0.38, 12); g.fill(); });
      g.fillStyle = p[1]; g.beginPath(); g.arc(w * 0.2, h * 0.55, h * 0.24, 0, 7); g.fill();
      g.fillStyle = p[0]; g.beginPath(); g.arc(w * 0.3, h * 0.4, h * 0.12, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(w * 0.2, h * 0.55, h * 0.1, 0, 7); g.fill();
      return c;
    },
    cover(s, i) {
      const c = Object.assign(document.createElement('canvas'), { width: s, height: s }), g = c.getContext('2d'), p = PALETTES[i % PALETTES.length];
      const bg = g.createLinearGradient(0, 0, s, s); bg.addColorStop(0, p[1]); bg.addColorStop(1, p[2]); g.fillStyle = bg; g.fillRect(0, 0, s, s);
      g.fillStyle = p[0]; g.beginPath(); g.arc(s * 0.5, s * 0.46, s * 0.3, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.85)'; for (let k = 0; k < 4; k++) g.fillRect(s * 0.15, s * (0.74 + k * 0.05), s * (0.7 - k * 0.12), s * 0.025);
      return c;
    },
  };
}
const page0 = await (await browser.newContext()).newPage();
await page0.addInitScript(`window.__d = (${drawers.toString()})();`);
await page0.goto('about:blank');
const jpeg = async (kind, ...args) => Buffer.from(await page0.evaluate(([k, a]) => window.__d[k](...a).toDataURL('image/jpeg', 0.85).split(',')[1], [kind, args]), 'base64');
const dataUrl = (kind, ...args) => page0.evaluate(([k, a]) => window.__d[k](...a).toDataURL('image/jpeg', 0.8), [kind, args]);

const PHOTOS = await Promise.all(Array.from({ length: 14 }, (_, i) => jpeg(i % 3 === 2 ? 'abstract' : 'landscape', 1200, i % 4 === 1 ? 1500 : 800, i)));
const SLIDES = ['Team update', 'Results', 'Roadmap', 'Thank you'];
const SLIDE_IMG = await Promise.all(SLIDES.map((t, i) => jpeg('slide', 1600, 900, i, t, ['Sample slides drawn in code', 'Three things went well', 'What comes next', 'Questions?'][i])));

try {
  const B = `http://localhost:${PORT}`;
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, colorScheme: 'light' });
  // The demo party: the album, the slide decks and their pictures come from here instead of the server
  const people = [['Ana', '🦊', '#2F80ED'], ['Ben', '🐙', '#EB5757'], ['Cleo', '🦄', '#27AE60']];
  await ctx.route('**/api/party/photos', (r) => r.fulfill({ json: { photos: PHOTOS.map((_, i) => ({ id: `demo${i}`, byName: people[i % 3][0], byEmoji: people[i % 3][1], byColor: people[i % 3][2], at: Date.now() - i * 60000, hidden: false, pending: false })) } }));
  await ctx.route('**/api/party/photos/demo*/**', (r) => r.fulfill({ contentType: 'image/jpeg', body: PHOTOS[Number(/demo(\d+)/.exec(r.request().url())[1])] }));
  const DECKS = ['Team update', 'Holiday plans', 'Demo day', 'Pitch'].map((name, i) => ({ id: `deck${i}`, name, kind: 'images', pages: 4, by: 'p', byName: people[i % 3][0], createdAt: Date.now() - i * 1e5, thumbs: 4, lastPage: 1 }));
  await ctx.route('**/api/party/decks', (r) => r.fulfill({ json: DECKS }));
  await ctx.route('**/api/party/decks/deck*/**', (r) => r.fulfill({ contentType: 'image/jpeg', body: SLIDE_IMG[(Number(/\/(?:thumb|page)\/(\d+)/.exec(r.request().url())?.[1] || 1) - 1) % 4] }));
  await ctx.route('**/api/party/present/**', (r) => r.fulfill({ json: { ok: true } }));
  const tv = await ctx.newPage();
  tv.on('pageerror', (e) => console.log('TV page error:', String(e).slice(0, 200)));
  await tv.goto(`${B}/console.html?noboot=1&fx=off&theme=light`);
  await tv.waitForFunction(() => /^[A-Z]{4}$/.test(document.getElementById('room-code').textContent));
  const room = await tv.textContent('#room-code');
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await pctx.addInitScript(() => localStorage.setItem('couch.profile', JSON.stringify({ name: 'Ana', emoji: '🦊', role: 'player' })));
  const ph = await pctx.newPage();
  await ph.goto(`${B}/remote.html?room=${room}`);
  await ph.waitForFunction(() => document.getElementById('badge').textContent.startsWith('P'));
  await ph.locator('#start-btn').tap();
  await ph.evaluate(() => { document.getElementById('motion-msg').hidden = true; });
  const press = (b) => ph.evaluate((bt) => {
    const el = document.querySelector(`#controller [data-button="${bt}"]`) || document.querySelector(`[data-button="${bt}"]`);
    el?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); el?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  }, b).then(() => tv.waitForTimeout(400));
  const home = async () => { for (let i = 0; i < 4 && !(await tv.evaluate(() => document.getElementById('stage').hidden && document.getElementById('slides')?.hidden !== false)); i++) { await press('HOME'); await tv.waitForTimeout(900); } };
  const shot = async (id) => { await tv.mouse.move(1900, 1070); await tv.waitForTimeout(900); await tv.screenshot({ path: `${outDir}/${id}.jpg`, type: 'jpeg', quality: 80, timeout: 90000 }); console.log('art', id); };
  const open = async (id) => { await home(); await focusOn(tv, press, id); await press('A'); await tv.waitForTimeout(2500); };
  const push = (event, payload) => tv.evaluate(async ([e, p]) => { const { socket } = await import('/console/socket.js'); socket.listeners(e).forEach((fn) => fn(p)); }, [event, payload]);

  if (!only || only.includes('photos')) { await open('photos'); await press('PLUS'); await tv.waitForTimeout(1500); await shot('photos'); }

  if (!only || only.includes('music')) {
    await open('music');
    const covers = await Promise.all([0, 1, 2, 3, 4, 5].map((i) => dataUrl('cover', 300, i)));
    const song = (i, title, who) => ({ id: `s${i}`, videoId: `v${i}`, title, thumb: covers[i], byName: who[0], byEmoji: who[1], byColor: who[2], votes: i % 2 ? [{}] : [] });
    await push('music:state', { now: { ...song(0, 'Sunrise Drive – Demo Band', people[0]), channel: 'Demo' }, queue: [song(1, 'Lazy Afternoon – Sample Quartet', people[1]), song(2, 'Neon Roads – Fictional Duo', people[2]), song(3, 'Paper Boats – Demo Band', people[0]), song(4, 'Hello Summer – Made-up Choir', people[1]), song(5, 'Night Train – Sample Quartet', people[2])], paused: false, skips: 0, skipNeeded: 2 });
    await tv.waitForTimeout(800);
    // The YouTube player cannot load here: the player card shows a generated cover, a progress bar and an equaliser instead
    await tv.evaluate((cover) => {
      const dock = document.getElementById('music-dock'); if (!dock) return;
      dock.querySelector('.md-unlock')?.setAttribute('hidden', '');
      dock.querySelector('.md-title').textContent = '♪ Sunrise Drive – Demo Band';
      const slot = dock.querySelector('.md-slot');
      slot.innerHTML = `<div style="position:absolute;inset:0;display:grid;grid-template-rows:1fr auto;background:#1b1830;color:#fff;font:700 24px Nunito,sans-serif">
        <div style="display:flex;align-items:center;gap:32px;padding:32px"><img src="${cover}" style="height:100%;max-height:340px;aspect-ratio:1;border-radius:18px;box-shadow:0 12px 40px rgba(0,0,0,.5)">
        <div style="display:flex;align-items:flex-end;gap:10px;height:140px">${Array.from({ length: 12 }, (_, i) => `<i style="width:16px;border-radius:6px;background:linear-gradient(#FFB38A,#FF6B8B);height:${30 + ((i * 37) % 100)}px"></i>`).join('')}</div></div>
        <div style="padding:0 32px 28px"><div style="height:10px;border-radius:5px;background:rgba(255,255,255,.25)"><div style="width:42%;height:100%;border-radius:5px;background:#FF8A3D"></div></div></div></div>`;
    }, covers[0]);
    await shot('music');
    await push('music:state', { now: null, queue: [], paused: false, skips: 0, skipNeeded: 2 });
  }

  if (!only || only.includes('present')) {
    await open('present');
    await tv.waitForSelector('.deck-tile');
    await press('A'); await tv.waitForTimeout(500);
    await push('present:state', { active: true, deck: DECKS[0], page: 1, black: false, presenter: null, laser: null, notes: '' });
    await tv.waitForTimeout(2500);
    await shot('present');
    await push('present:state', { active: false });
  }

  if (!only || only.includes('settings')) {
    await home(); await tv.waitForTimeout(500);
    await open('settings');
    await press('DOWN'); await press('DOWN'); await press('DOWN');
    await tv.addStyleTag({ content: '#stage-content > * { transform: translate(22%, 12%) scale(0.88); transform-origin: top right; }' }); // (the real screen, moved right so the home screen's text sits on the empty side)
    await shot('settings');
  }
} finally {
  writeFileSync(`${outDir}/index.json`, `${JSON.stringify(readdirSync(outDir).filter((f) => f.endsWith('.jpg')).map((f) => f.slice(0, -4)).sort())}\n`);
  await browser.close();
  server.kill();
}
