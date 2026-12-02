// Home design v2: character cutouts on every tile, the greeting banner, and the side panel with real stats that the D-pad
// and the pointer can both focus. Skipped without Playwright. npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { findPlaywright, startServer } from './helpers-e2e.mjs';

const pw = findPlaywright();
const PORT = 9500 + Math.floor(Math.random() * 200);

test('home v2: cutouts, greeting, side panel with real stats, D-pad and pointer focus', { skip: !pw && 'Playwright is not installed', timeout: 240000 }, async () => {
  const server = await startServer(PORT);
  const browser = await pw.chromium.launch();
  try {
    const errors = [];
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
    await ctx.addInitScript(() => localStorage.setItem('couch.stats.v1', JSON.stringify({ played: 7, days: {}, byGame: { 'turbo-karts': 5, bowling: 2 }, laps: [95000, 91000, 88200], best: { ms: 88200, track: 'Sunny Park' } })));
    const tv = await ctx.newPage();
    tv.on('pageerror', (e) => errors.push(e.message));
    await tv.goto(`http://localhost:${PORT}/console.html?noboot=1&fx=off`);
    await tv.waitForFunction(() => /^[A-Z]{4}$/.test(document.getElementById('room-code').textContent));
    await tv.click('#use-mouse');
    await tv.waitForSelector('.menu .tile');
    await tv.waitForTimeout(800);
    const focused = () => tv.evaluate(() => document.querySelector('.menu .focused')?.dataset.focus);
    const key = async (k) => { await tv.keyboard.press(k); await tv.waitForTimeout(250); };

    // Every tile has its pre-rendered cutout, and the pictures really loaded
    const cuts = await tv.$$eval('#tiles .tile .cut img', (imgs) => imgs.map((i) => i.complete && i.naturalWidth > 0));
    assert.equal(cuts.length, 9);
    assert.ok(cuts.every(Boolean), 'all cutouts loaded');
    assert.equal(await tv.locator('#tiles canvas').count(), 0, 'no live 3D canvas on the home screen (render budget)');

    // Greeting banner and the real stats
    assert.match(await tv.textContent('#greeting h1'), /^Good|^Still/);
    const panel = await tv.textContent('#profile-panel');
    assert.match(panel, /Games played\s*7/);
    assert.match(panel, /Best lap · Sunny Park\s*1:28\.20/);
    assert.match(panel, /Most played\s*Turbo Karts/);
    assert.equal(await tv.locator('#profile-panel svg.spark').count(), 2, 'sparklines for games and laps');

    // D-pad: from the right-hand tiles RIGHT reaches the panel, DOWN goes to the lap card, LEFT comes back to a tile
    for (let i = 0; i < 8 && (await focused()) !== 'panel:profile'; i++) await key('ArrowRight');
    assert.equal(await focused(), 'panel:profile');
    await key('ArrowDown');
    assert.equal(await focused(), 'panel:lap');
    assert.equal(await tv.locator('.menu .focused').count(), 1);
    await key('ArrowLeft');
    assert.ok(!(await focused()).startsWith('panel:'));

    // Pointer: hovering a panel card focuses it, hovering a tile focuses that tile
    const box = await tv.locator('[data-focus="panel:lap"]').boundingBox();
    await tv.mouse.move(box.x + box.width / 2 - 6, box.y + box.height / 2 - 6);
    await tv.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
    await tv.waitForTimeout(400);
    assert.equal(await focused(), 'panel:lap', 'the pointer focuses the lap card');
    const tile = await tv.locator('[data-focus="photos"]').boundingBox();
    await tv.mouse.move(tile.x + tile.width / 2 - 6, tile.y + tile.height / 2 - 6);
    await tv.mouse.move(tile.x + tile.width / 2, tile.y + tile.height / 2, { steps: 4 });
    await tv.waitForTimeout(400);
    assert.equal(await focused(), 'photos', 'and a tile again');

    // A folder hides the panel and the greeting; B brings them back
    for (let i = 0; i < 12 && (await focused()) !== 'folder:arcade'; i++) await key(['ArrowLeft', 'ArrowUp'][i % 2]);
    if ((await focused()) === 'folder:arcade') {
      await key('Enter');
      assert.equal(await tv.isVisible('#profile-panel'), false);
      assert.equal(await tv.isVisible('#greeting'), false);
      await key('Escape');
      assert.equal(await tv.isVisible('#profile-panel'), true);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.kill();
  }
});
