// Makes the home screen's background pictures from the REAL apps: opens each game and app in a headless browser and saves a
// 1920x1080 screenshot to public/assets/home/<id>.jpg (and lists them in index.json). Turbo Karts is made by `scripts/kart-shots.mjs`:
//   KS_SIZE=1920x1080 KS_NOHUD=1 node scripts/kart-shots.mjs out/kart pirate   (then save the picture as turbo-karts.jpg)
// Photos, Music, Present and Settings are empty on a fresh install: `scripts/home-art-demo.mjs` fills them with demo data.
// Weather and News are fed with sample data so the shots look right without internet.
//   node scripts/home-art.mjs [outDir=public/assets/home] [only=id,id]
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
const server = spawn(process.execPath, ['server/index.js'], { cwd: root, env: { ...process.env, PORT: String(PORT), HTTPS_PORT: String(PORT + 1), PING_TIMEOUT_MS: '300000', DATA_DIR: `${tmpdir()}/couch-art-${PORT}` }, stdio: 'pipe' });
await new Promise((resolve) => server.stdout.on('data', (d) => { if (String(d).includes('running at')) resolve(); }));
const browser = await pw.chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });

// Sample data for the two apps that need internet
const WEATHER = () => {
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  return { current: { temperature_2m: 21, apparent_temperature: 20, relative_humidity_2m: 52, wind_speed_10m: 11, weather_code: 1, is_day: 1 },
    daily: { time: [0, 1, 2, 3, 4, 5].map(day), weather_code: [1, 2, 3, 61, 2, 0], temperature_2m_max: [22, 21, 19, 17, 20, 23], temperature_2m_min: [12, 11, 10, 9, 11, 13], precipitation_probability_max: [5, 10, 40, 80, 20, 0] } };
};
// Games that wait on a start card: press A once so the picture shows real play
const START = new Set(['balloon-pop', 'juicy-slash', 'alien-strike', 'target-range', 'bowling', 'dungeon', 'paddle-duel', 'table-tennis']);
const story = (n) => ({ id: `s${n}`, title: ['A new bridge opens for walkers and cyclists', 'Local team wins the city quiz night', 'Sunny weekend ahead for most regions'][n % 3], summary: 'A short summary of the story shown on the big screen.', source: 'Sample News', url: 'https://example.invalid', published: new Date().toISOString(), image: null });

try {
  const B = `http://localhost:${PORT}`;
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, permissions: ['camera'], colorScheme: 'light' });
  await ctx.addInitScript(() => localStorage.setItem('couch.weather', JSON.stringify({ city: 2, unit: 'C' }))); // a named city: no location prompt
  await ctx.route('https://api.open-meteo.com/**', (r) => r.fulfill({ json: WEATHER() }));
  await ctx.route('**/api/news?**', (r) => r.fulfill({ json: { items: [1, 2, 3, 4, 5, 6].map(story), errors: [], categories: ['top'], sources: ['sample'], lang: 'en' } }));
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
  const keys = () => tv.$$eval('.menu [data-focus]', (els) => els.filter((e) => e.offsetParent).map((e) => e.dataset.focus));
  const atHome = () => tv.evaluate(() => !!document.querySelector('.menu [data-focus]') && document.getElementById('stage').hidden && !document.querySelector('.menu.in-folder'));
  const home = async () => { for (let i = 0; i < 4 && !(await atHome()); i++) { await press('HOME'); await tv.waitForTimeout(900); } };
  const targets = [];
  const top = await keys();
  for (const k of top) if (!k.startsWith('folder:') && k !== 'turbo-karts') targets.push([k, null]);
  for (const f of top.filter((k) => k.startsWith('folder:'))) {
    await focusOn(tv, press, f); await press('A'); await tv.waitForTimeout(800);
    for (const k of (await keys()).filter((k) => k.includes(':'))) targets.push([k, f]);
    await press('B'); await tv.waitForTimeout(500);
  }
  for (const [k, folder] of targets) {
    const id = k.split(':').pop();
    if (only && !only.includes(id)) continue;
    try {
      await home(); if (folder) { await focusOn(tv, press, folder); await press('A'); await tv.waitForTimeout(700); }
      await focusOn(tv, press, k); await press('A'); await tv.waitForTimeout(2200);
      if (await tv.$('.picker:not([hidden])')) { await press('A'); await tv.waitForTimeout(6000); }
      if (START.has(id)) { await press('A'); await tv.waitForTimeout(4500); }
      await tv.waitForTimeout(2500);
      await tv.evaluate(() => { for (const e of [document.documentElement, document.body, ...document.querySelectorAll('.stage, .stage-content, #stage-content *')]) { e.scrollLeft = 0; } }); // (a focused tile may have scrolled the layer sideways)
      await tv.mouse.move(1900, 1070); // (the cursor out of the way)
      await tv.screenshot({ path: `${outDir}/${id}.jpg`, type: 'jpeg', quality: 78, timeout: 90000 });
      console.log('art', id);
    } catch (e) { console.log('skip', k, String(e).slice(0, 100)); }
  }
} finally {
  // The home screen reads this list, so an app without a picture simply gets a color wash
  writeFileSync(`${outDir}/index.json`, `${JSON.stringify(readdirSync(outDir).filter((f) => f.endsWith('.jpg')).map((f) => f.slice(0, -4)).sort())}\n`);
  await browser.close();
  server.kill();
}
