// Party Mode ("Play") end to end with three phones: the home screen's Play card opens the lobby, the host starts the night, everyone votes,
// the intro counts down, a mini-game runs on phones that become its controllers, and the scoreboard animates the points.
// The evening runs 6x faster (?pmspeed=6) and only plays three games (?pmgames=...). Skipped without Playwright.
import { focusOn } from './helpers-home.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { findPlaywright, startServer, PHONES } from './helpers-e2e.mjs';

const pw = findPlaywright();
const PORT = 8100 + Math.floor(Math.random() * 90);
const SHOTS = process.env.PARTY_SHOTS;

test('party mode: join, lobby, start, vote, play a game on the phones, scoreboard, next vote', { skip: !pw && 'Playwright is not installed', timeout: 240000 }, async () => {
  const server = await startServer(PORT);
  const browser = await pw.chromium.launch();
  try {
    const B = `http://localhost:${PORT}`;
    const errors = [];
    const tv = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    tv.on('pageerror', (e) => errors.push(`tv: ${e}`));
    await tv.goto(`${B}/console.html?noboot=1&fx=off&pmspeed=6&pmgames=quiz-rush,odd-one-out,paint-rush`);
    await tv.waitForFunction(() => /^[A-Z]{4}$/.test(document.getElementById('room-code').textContent));
    const room = await tv.textContent('#room-code');

    const phones = [];
    for (const [i, name] of ['Ana', 'Ben', 'Cy'].entries()) {
      const pctx = await browser.newContext({ viewport: { width: PHONES[i][0], height: PHONES[i][1] }, hasTouch: true, isMobile: true });
      await pctx.addInitScript((n) => localStorage.setItem('couch.profile', JSON.stringify({ name: n, emoji: '🦊', role: 'player' })), name);
      const ph = await pctx.newPage();
      ph.on('pageerror', (e) => errors.push(`phone ${i + 1}: ${e}`));
      await ph.goto(`${B}/remote.html?room=${room}`);
      await ph.waitForFunction(() => document.getElementById('badge').textContent.startsWith('P'));
      await ph.locator('#start-btn').tap();
      await ph.evaluate(() => { document.getElementById('motion-msg').hidden = true; });
      phones.push(ph);
    }
    const [p1] = phones;
    const press = (ph, b) => ph.evaluate((bt) => {
      const el = document.querySelector(`#controller [data-button="${bt}"]`);
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    }, b).then(() => tv.waitForTimeout(350));
    const shot = async (name) => { if (SHOTS) { await tv.screenshot({ path: `${SHOTS}/${name}-tv.png` }); await p1.screenshot({ path: `${SHOTS}/${name}-phone.png` }); } };

    // The home screen: Game Night is the first tile of the games row; walk the D-pad to it, A opens it
    await tv.waitForSelector('.menu .hero-card');
    await focusOn(tv, (b) => press(p1, b), 'party-mode');
    assert.equal(await tv.textContent('.menu .focused .meta b'), 'Game Night');
    await tv.waitForTimeout(500);
    await press(p1, 'A');

    // Lobby: three pawns, P1 is the host and has the Start button
    await tv.waitForSelector('.pm-lobby');
    await tv.waitForFunction(() => document.querySelectorAll('.pm-pawn').length === 3);
    assert.deepEqual(await tv.$$eval('.pm-pawn b', (b) => b.map((x) => x.textContent).sort()), ['Ana', 'Ben', 'Cy']);
    await p1.waitForSelector('.pm-start:not([disabled])');
    assert.equal(await phones[1].locator('.pm-start').count(), 0, 'only the host can start');
    await shot('lobby');
    await p1.tap('.pm-start');

    // Vote: three cards on the TV, one button each on every phone
    await tv.waitForSelector('.pm-vote');
    await shot('vote');
    assert.ok((await tv.$$('.pm-card')).length >= 2);
    for (const ph of phones) { await ph.waitForSelector('.pm-opt'); await ph.tap('.pm-opt >> nth=0'); }

    // Intro, then the game: keep every phone busy like a player would, until the scoreboard shows
    await tv.waitForSelector('.pm-intro');
    const drive = async () => {
      for (const ph of phones) {
        await ph.evaluate(() => {
          const body = document.getElementById('pg-body');
          const opt = body.querySelector('.pm-opt:not([disabled])'); if (opt) opt.click();
          const txt = body.querySelector('.pm-text'), send = body.querySelector('.pm-send:not([disabled])');
          if (txt && send) { txt.value = 'banana'; send.click(); }
          const done = body.querySelector('.pm-done'); if (done) done.click();
        }).catch(() => {});
      }
    };
    let shotGame = false;
    for (let i = 0; i < 160 && !(await tv.$('.pm-points')); i++) {
      await drive();
      if (!shotGame && (await tv.$('.pm-game, .pm-social')) && !(await tv.$('.pm-intro'))) { shotGame = true; await shot('game'); }
      await tv.waitForTimeout(250);
    }
    await tv.waitForSelector('.pm-points', { timeout: 5000 });
    assert.equal((await tv.$$('.pm-board li')).length, 3, 'a row for every player');
    assert.ok(shotGame, 'the game itself was on screen');
    const gains = await tv.$$eval('.pm-gain', (g) => g.map((x) => Number(x.textContent.replace(/[^0-9]/g, '')[0])).sort());
    assert.ok(gains.every((n) => n >= 1 && n <= 5), `round points are 1 to 5: ${gains}`);
    await shot('points');
    assert.match(await phones[0].textContent('#pg-body'), /pts/, 'the phone shows its own result');

    // The next vote opens by itself (game 2 of 5)
    await tv.waitForSelector('.pm-vote', { timeout: 20000 });
    assert.match(await tv.textContent('.pm-vote .pm-kicker'), /Game 2 of 5/);

    // B twice leaves the night (B once only warns)
    await press(p1, 'B'); await press(p1, 'B');
    await tv.waitForSelector('.menu .hero-card', { state: 'visible', timeout: 10000 });
    assert.deepEqual(errors, [], 'no page errors');
  } finally {
    await browser.close();
    server.kill();
  }
});
