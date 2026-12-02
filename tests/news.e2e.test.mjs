// The News channel in a real (headless) browser, with pretend headlines (no internet needed): the first story, auto-advance,
// the lead story and cards, the D-pad, the reader with its QR code, tabs, the offline state and the settings. npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { findPlaywright, startServer } from './helpers-e2e.mjs';

const pw = findPlaywright();
const PORT = 5500 + Math.floor(Math.random() * 150);
const cats = [['top', 'Top'], ['world', 'World'], ['tech', 'Tech']].map(([id, label]) => ({ id, label }));
const story = (n, category = 'top') => ({ id: `bbc:${category}${n}`, source: 'bbc', sourceName: 'BBC News', category, title: `Headline number ${n} in ${category}`, summary: `A short summary of story ${n}.`, url: `https://www.bbc.com/news/articles/c${n}`, image: `https://ichef.bbci.co.uk/news/976/p${n}.jpg`, at: Date.now() - n * 60000 });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

test('News: lead story, cards, reader, tabs, offline and settings', { skip: !pw && 'Playwright is not installed', timeout: 240000 }, async () => {
  const server = await startServer(PORT);
  const browser = await pw.chromium.launch();
  try {
    const B = `http://localhost:${PORT}`, errors = [], asked = [];
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    let online = true;
    await ctx.route('**/api/news?**', async (route) => {
      const u = new URL(route.request().url()); asked.push(u.searchParams.toString());
      const category = u.searchParams.get('category') || 'top';
      await route.fulfill({ json: online ? { items: [1, 2, 3].map((n) => story(n, category)), errors: [], categories: cats, sources: ['bbc'], lang: u.searchParams.get('lang') } : { items: [], errors: [{ source: 'bbc', error: 'offline' }], categories: cats } });
    });
    await ctx.route('**/api/news/image**', (route) => route.fulfill({ contentType: 'image/png', body: PNG }));
    await ctx.route('**/models/**', (route) => route.abort());
    const tv = await ctx.newPage();
    tv.on('pageerror', (e) => errors.push(e.message));
    await tv.goto(`${B}/console.html?noboot=1&fx=off`);
    await tv.waitForFunction(() => /^[A-Z]{4}$/.test(document.getElementById('room-code').textContent));
    await tv.click('#use-mouse');
    await tv.waitForFunction(() => document.querySelector('.menu [data-focus="folder:channels"]'));
    const click = async (sel) => { const p = await tv.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel); await tv.mouse.move(p.x - 5, p.y - 5); await tv.mouse.move(p.x, p.y, { steps: 3 }); await tv.mouse.click(p.x, p.y); await tv.waitForTimeout(700); };
    await click('.menu [data-focus="folder:channels"]');
    await tv.waitForSelector('.menu [data-focus="channels:news"]');
    await click('.menu [data-focus="channels:news"]');

    // the feed: a lead story and cards beside it, with source and time chips
    await tv.waitForSelector('.nw-lead h2', { timeout: 20000 });
    assert.equal(await tv.textContent('.nw-lead h2'), 'Headline number 1 in top');
    assert.equal(await tv.locator('.nw-card').count(), 2);
    assert.match(await tv.textContent('.nw-lead .nw-chip.src'), /BBC News/);
    assert.match(await tv.textContent('.nw-card h3'), /Headline number 2/);
    assert.ok(await tv.$('.nw-tab.on'), 'the current tab is marked');
    assert.ok(!(await tv.$('.nw-history, .nw-ticker')), 'no ticker and no Today in History any more');
    // the D-pad: DOWN / UP walk the cards, LEFT goes back to the lead, exactly one is focused
    await tv.keyboard.press('ArrowDown'); await tv.waitForSelector('.nw-card.focused');
    assert.match(await tv.textContent('.nw-card.focused h3'), /number 2/);
    await tv.keyboard.press('ArrowDown'); await tv.waitForFunction(() => /number 3/.test(document.querySelector('.nw-card.focused h3')?.textContent || ''));
    await tv.keyboard.press('ArrowLeft'); await tv.waitForSelector('.nw-lead.focused');
    assert.equal(await tv.locator('.news .focused').count(), 1);
    // A opens the reader: big story, summary, a QR code for the article; ◀ ▶ = other stories; B closes
    await tv.keyboard.press('Enter'); await tv.waitForSelector('.nw-reader h2');
    assert.equal(await tv.textContent('.nw-reader h2'), 'Headline number 1 in top');
    assert.match(await tv.textContent('.nw-reader p'), /short summary of story 1/);
    assert.match(await tv.getAttribute('.nw-reader .nw-qr img', 'src'), /^\/api\/qr\.svg\?text=https%3A%2F%2Fwww\.bbc\.com%2Fnews%2Farticles%2Fc1$/);
    await tv.keyboard.press('ArrowRight'); await tv.waitForFunction(() => /number 2/.test(document.querySelector('.nw-reader h2')?.textContent || ''));
    await tv.keyboard.press('Escape'); await tv.waitForFunction(() => !document.querySelector('.nw-reader'));
    // a tab (pointer): the other category is asked for
    await click('.nw-tab[data-tab="world"]');
    await tv.waitForFunction(() => /in world/.test(document.querySelector('.nw-lead h2')?.textContent || ''));
    assert.ok(asked.some((q) => /category=world/.test(q)), 'the world feed was asked for');
    // UP goes to the tabs, LEFT / RIGHT change the tab there
    await tv.keyboard.press('ArrowUp'); await tv.keyboard.press('ArrowRight');
    await tv.waitForFunction(() => /in tech/.test(document.querySelector('.nw-lead h2')?.textContent || ''), null, { timeout: 15000 });
    // offline: the channel says so calmly
    online = false;
    await click('.nw-tab[data-tab="top"]');
    await tv.waitForSelector('.nw-empty h2');
    assert.match(await tv.textContent('.nw-empty h2'), /No news right now/);
    // the settings (language and sources) are what the channel asks for
    await tv.evaluate(() => localStorage.setItem('couch.news', JSON.stringify({ lang: 'de', sources: ['dw', 'tagesschau'] })));
    online = true; asked.length = 0;
    await click('.nw-tab[data-tab="world"]');
    await tv.waitForFunction(() => document.querySelector('.nw-lead h2'));
    assert.ok(asked.some((q) => /lang=de/.test(q) && /sources=dw%2Ctagesschau/.test(q)), `asked with the settings (${asked})`);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.kill(); }
});
