// Screenshots of the TV home screen (1280x720) and the phone remote (390x844), in one theme, for design review.
//   node scripts/home-shots.mjs [outDir=out/home] [theme=light] [focusKey ...]   (focus keys are optional: e.g. folder:arcade photos)
// SEED='{"couch.lastPlayed":"\"bowling\""}' pre-fills localStorage (to see the Continue tile and a best result)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { focusOn } from '../tests/helpers-home.mjs';

const require = createRequire(import.meta.url);
let pw;
for (const where of [process.env.PLAYWRIGHT_PATH, 'playwright', '/opt/node22/lib/node_modules/playwright'].filter(Boolean)) { try { pw = require(where); break; } catch { /* next */ } }
if (!pw) { console.error('Playwright is needed (npm i -D playwright).'); process.exit(1); }
const [outDir = 'out/home', theme = 'light', ...keys] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const root = fileURLToPath(new URL('..', import.meta.url));
const PORT = 9700 + Math.floor(Math.random() * 200);
const server = spawn(process.execPath, ['server/index.js'], { cwd: root, env: { ...process.env, PORT: String(PORT), HTTPS_PORT: String(PORT + 1), DATA_DIR: `${tmpdir()}/couch-home-${PORT}` }, stdio: 'pipe' });
await new Promise((resolve) => server.stdout.on('data', (d) => { if (String(d).includes('running at')) resolve(); }));
const browser = await pw.chromium.launch();
try {
  const B = `http://localhost:${PORT}`;
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, colorScheme: theme === 'dark' ? 'dark' : 'light' });
  if (process.env.SEED) await ctx.addInitScript((seed) => { for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v); }, JSON.parse(process.env.SEED));
  const tv = await ctx.newPage();
  tv.on('pageerror', (e) => console.log('TV page error:', String(e).slice(0, 200)));
  await tv.goto(`${B}/console.html?noboot=1&theme=${theme}`);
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
  }, b).then(() => tv.waitForTimeout(500));
  const snap = async (s) => { await tv.waitForTimeout(1200); await tv.screenshot({ path: `${outDir}/${theme}-${s}-tv.png` }); if (s === 'home') await ph.screenshot({ path: `${outDir}/${theme}-phone.png` }); console.log('shot', s); };
  await snap('home');
  for (const k of keys) { await focusOn(tv, press, k); await snap(k.replace(/\W+/g, '_')); }
} finally {
  await browser.close();
  server.kill();
}
