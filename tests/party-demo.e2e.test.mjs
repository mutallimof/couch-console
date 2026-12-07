// Demo mode: one person at the keyboard (the fourth seat), two virtual phones (?demo=2) that play by themselves. The keyboard player opens Play, starts the
// night, and a whole round runs: vote, intro, a mini-game with pretend phones, the scoreboard with all three players, the next vote.
import test from 'node:test';
import assert from 'node:assert/strict';
import { findPlaywright, startServer } from './helpers-e2e.mjs';

const pw = findPlaywright();
const PORT = 8300 + Math.floor(Math.random() * 90);

test('demo mode: virtual phones join and play a round of game night with one person on the keyboard', { skip: !pw && 'Playwright is not installed', timeout: 240000 }, async () => {
  const server = await startServer(PORT);
  const browser = await pw.chromium.launch();
  try {
    const errors = [];
    const tv = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    tv.on('pageerror', (e) => errors.push(String(e)));
    await tv.goto(`http://localhost:${PORT}/console.html?noboot=1&fx=off&demo=2&pmspeed=6&pmgames=quiz-rush,odd-one-out,bumper-blobs`);
    await tv.waitForFunction(() => /^[A-Z]{4}$/.test(document.getElementById('room-code').textContent));
    await tv.click('#use-mouse'); // (the keyboard player is P1)
    await tv.waitForSelector('.menu .hero-card');
    await tv.waitForFunction(() => document.querySelectorAll('.bar-players .pawn.on').length === 3, null, { timeout: 20000 }); // two virtual phones + the keyboard player
    const names = await tv.locator('.bar-players .pawn.on b').allTextContents();
    assert.ok(names.includes('Pixel') && names.includes('Robo'), `who is here: ${names}`);
    await tv.waitForTimeout(600);
    await tv.hover('.menu [data-focus="party-mode"]'); // (the pointer focuses the Game Night tile)
    await tv.keyboard.press('Enter'); // open Game Night
    await tv.waitForSelector('.pm-lobby');
    await tv.waitForFunction(() => document.querySelectorAll('.pm-pawn').length === 3);
    await tv.keyboard.press('Enter'); // start the night
    await tv.waitForSelector('.pm-vote');
    await tv.waitForSelector('.pm-points', { timeout: 120000 }); // the virtual phones vote, play, and the scoreboard shows
    assert.equal(await tv.locator('.pm-board li').count(), 3);
    await tv.waitForSelector('.pm-vote', { timeout: 30000 }); // and the next game comes up
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.kill();
  }
});
