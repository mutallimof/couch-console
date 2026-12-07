// The home screen: a status strip, the featured game as a hero, one row of games and one row of apps; folders open as their own
// screen; keyboard focus by position; the background follows the focus. Skipped without Playwright. npm test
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

test('home: hero + games row + apps row, folders open as screens, nothing is reachable two ways', { skip: !pw && 'Playwright is not installed', timeout: 240000 }, async () => {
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
    const titles = (sel) => tv.$$eval(`${sel} .name`, (t) => t.map((x) => x.textContent));

    // The top strip: clock and date, the four player chips, the small QR with the room code
    assert.match(await tv.textContent('#clock'), /\d/);
    assert.equal(await tv.locator('.bar-players .ui-chip').count(), 4);
    assert.equal(await tv.isVisible('#mini-join'), true);

    // The hero is Turbo Karts and has the focus; then one row of games and one row of apps, each item once
    assert.equal(await tv.textContent('.hero-title'), 'Turbo Karts');
    assert.equal(await tv.isVisible('.hero-play'), true);
    assert.equal(await focused(), 'turbo-karts');
    assert.deepEqual(await titles('#row-games'), ['Game Night', 'Arcade', 'Party Games', 'Camera']);
    assert.deepEqual(await titles('#row-apps'), ['Weather', 'Party Timer', 'News', 'Music', 'Photos', 'Present', 'Video', 'Settings']);
    const [games, apps] = await tv.evaluate(() => ['#row-games', '#row-apps'].map((r) => document.querySelector(`${r} .tile`).getBoundingClientRect().width));
    assert.ok(games > apps, 'the games are larger than the apps');

    // The background follows the focus: a picture layer is switched on
    await tv.waitForFunction(() => [...document.querySelectorAll('.bg-layer')].some((l) => l.classList.contains('on') && l.style.backgroundImage));

    // All text on the home screen is at least 24 px at 1080p (1.5rem)
    const small = await tv.evaluate(() => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), minPx = 1.5 * rem - 0.5, bad = [];
      for (const el of document.querySelectorAll('.menu *:not(script):not(style)')) {
        if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || el.offsetParent === null) continue;
        if (parseFloat(getComputedStyle(el).fontSize) < minPx) bad.push(el.className || el.tagName);
      }
      return bad;
    });
    assert.deepEqual(small, [], 'no small text on the home screen');

    // Keyboard focus by position; exactly one focused tile
    await key('ArrowRight');
    assert.notEqual(await focused(), 'turbo-karts');
    assert.equal(await tv.locator('.menu .focused').count(), 1);

    // A folder opens as its own screen; B comes back to the home grid with the folder tile focused
    for (let i = 0; i < 6 && (await focused()) !== 'folder:arcade'; i++) await key('ArrowLeft');
    assert.equal(await focused(), 'folder:arcade');
    await key('Enter');
    assert.equal(await tv.textContent('#crumb'), 'Arcade');
    assert.ok((await titles('#tiles')).includes('Bowling') && !(await titles('#tiles')).includes('Turbo Karts'));
    await key('Escape');
    assert.equal(await tv.isHidden('#crumb'), true);
    assert.equal(await focused(), 'folder:arcade');

    // Continue: the last game played comes first in the games row, and the hero shows the best result
    await tv.evaluate(() => { localStorage.setItem('couch.lastPlayed', '"bowling"'); localStorage.setItem('couch.best.turbo-karts', JSON.stringify({ value: 1, text: 'Best race 1:00.00 · Sunny Park' })); });
    await tv.reload();
    await tv.waitForSelector('#row-games .tile');
    assert.equal(await tv.getAttribute('#row-games .tile', 'data-focus'), 'continue:bowling');
    assert.match(await tv.textContent('.hero-best'), /Best race 1:00\.00/);

    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.kill();
  }
});
