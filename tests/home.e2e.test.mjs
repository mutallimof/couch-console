// The home screen (Phase 55): a top bar and ONE grid of big tiles; folders open as their own screen; keyboard focus
// by position; every item reachable one way. Skipped without Playwright. npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
function findPlaywright() {
  for (const where of [process.env.PLAYWRIGHT_PATH, 'playwright', '/opt/node22/lib/node_modules/playwright'].filter(Boolean)) {
    try { return require(where); } catch { /* next */ }
  }
  return null;
}
const pw = findPlaywright();
const PORT = 8800 + Math.floor(Math.random() * 300);

test('home: one grid, hero tile, folders open as screens, nothing is reachable two ways', { skip: !pw && 'Playwright is not installed', timeout: 240000 }, async () => {
  const server = spawn(process.execPath, ['server/index.js'], {
    cwd: new URL('..', import.meta.url), env: { ...process.env, PORT: String(PORT), HTTPS_PORT: String(PORT + 1), DATA_DIR: `${tmpdir()}/couch-test-${PORT}` }, stdio: 'pipe',
  });
  await new Promise((resolve) => server.stdout.on('data', (d) => { if (String(d).includes('running at')) resolve(); }));
  const browser = await pw.chromium.launch();
  try {
    const errors = [];
    const tv = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    tv.on('pageerror', (e) => errors.push(e.message));
    await tv.goto(`http://localhost:${PORT}/console.html?noboot=1&fx=off`);
    await tv.waitForFunction(() => /^[A-Z]{4}$/.test(document.getElementById('room-code').textContent));
    await tv.click('#use-mouse');
    await tv.waitForSelector('.menu .tile');
    await tv.waitForTimeout(800);
    const focused = () => tv.evaluate(() => document.querySelector('.menu .focused')?.dataset.focus);
    const key = async (k) => { await tv.keyboard.press(k); await tv.waitForTimeout(250); };
    const titles = () => tv.$$eval('#tiles .name', (t) => t.map((x) => x.textContent));

    // The dock: clock and date, what is focused, the four player chips, the small QR with the room code; nothing else
    assert.match(await tv.textContent('#clock'), /\d/);
    assert.equal(await tv.locator('.bar-players .ui-chip').count(), 4);
    assert.equal(await tv.isVisible('#mini-join'), true);
    assert.equal(await tv.locator('.side, #hero, #who, #phones').count(), 0, 'no sidebar, recently played, Guest chip');

    // One grid, in order, each item once: the huge Play card, the Race and Party doors, then the small dock of apps
    const all = await titles();
    assert.deepEqual(all.slice(0, 3), ['Play', 'Race', 'Party']);
    assert.deepEqual(all.slice(3), ['Photos', 'Music', 'Present', 'Booth', 'News', 'Weather', 'Timer', 'Video', 'Settings']);
    assert.equal(await tv.locator('#tiles .tile.hero').count(), 1);
    assert.equal(await tv.locator('#tiles .tile.door').count(), 2);
    const [hero, door, small] = await tv.evaluate(() => ['.hero', '.door', '.dock-tile'].map((s) => { const r = document.querySelector(`#tiles ${s}`).getBoundingClientRect(); return r.width * r.height; }));
    assert.ok(hero > door * 1.8 && door > small * 2, 'Play is the biggest card, the doors are big, the dock is small');
    // the smallest text on the home screen is 28 px at 1080p (the page is 1600x900 here, so 28 * 900/1080 = 23.3 px)
    const minText = await tv.evaluate(() => Math.min(...[...document.querySelectorAll('#tiles .name')].map((n) => parseFloat(getComputedStyle(n).fontSize))));
    assert.ok(minText >= 23, `tile names are big enough for a TV: ${minText}px`);
    assert.equal(await focused(), 'party-mode');

    // Keyboard focus by position; exactly one focused tile
    await key('ArrowRight');
    assert.notEqual(await focused(), 'party-mode');
    assert.equal(await tv.locator('.menu .focused').count(), 1);

    // A folder opens as its own screen; B comes back to the home grid with the folder tile focused
    for (let i = 0; i < 10 && (await focused()) !== 'folder:party'; i++) await key(['ArrowUp', 'ArrowRight', 'ArrowLeft', 'ArrowDown'][i % 2 ? 1 : 0]);
    assert.equal(await focused(), 'folder:party');
    await key('Enter');
    assert.equal(await tv.textContent('#crumb'), 'Party');
    assert.ok((await titles()).includes('Bowling') && !(await titles()).includes('Race'));
    await key('Escape');
    assert.equal(await tv.isHidden('#crumb'), true);
    assert.equal(await focused(), 'folder:party');

    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.kill();
  }
});
