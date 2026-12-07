// Screenshots of Turbo Karts for design review: every track at the start and mid-race, or the split-screen views.
//   node scripts/kart-shots.mjs <outDir> [tracks=all|park,city] [players=1] [fx=auto]
// Env: KS_SIZE=1920x1080 (picture size), KS_NOHUD=1 (hide the HUD), KS_SECONDS (how far into the race), KS_EXTRA=1 (landmark and hazard views)
// (headless browsers draw in software: each picture can take a few seconds)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let pw;
for (const where of [process.env.PLAYWRIGHT_PATH, 'playwright', '/opt/node22/lib/node_modules/playwright'].filter(Boolean)) { try { pw = require(where); break; } catch { /* next */ } }
if (!pw) { console.error('Playwright is needed (npm i -D playwright).'); process.exit(1); }
const [outDir = 'out/kart', which = 'all', players = '1', fx = 'auto'] = process.argv.slice(2);
const ALL = ['park', 'desert', 'snow', 'city', 'avenue', 'pirate', 'sky', 'stadium'];
const tracks = which === 'all' ? ALL : which.split(',');
mkdirSync(outDir, { recursive: true });
const root = fileURLToPath(new URL('..', import.meta.url));
const PORT = 9400 + Math.floor(Math.random() * 200);
const server = spawn(process.execPath, ['server/index.js'], { cwd: root, env: { ...process.env, PORT: String(PORT), HTTPS_PORT: String(PORT + 1), PING_TIMEOUT_MS: '600000', DATA_DIR: `${tmpdir()}/couch-shots-${PORT}` }, stdio: 'pipe' });
await new Promise((resolve) => server.stdout.on('data', (d) => { if (String(d).includes('running at')) resolve(); }));
const browser = await pw.chromium.launch();
try {
  const B = `http://localhost:${PORT}`;
  for (const track of tracks) {
    const ctx = await browser.newContext({ viewport: (([w, h]) => ({ width: w, height: h }))((process.env.KS_SIZE || '1280x720').split('x').map(Number)) });
    const tv = await ctx.newPage();
    tv.on('pageerror', (e) => console.log('page error:', String(e).slice(0, 200)));
    await tv.goto(`${B}/console.html?noboot=1&fx=${fx}&kartdebug=1&track=${track}`);
    await tv.waitForFunction(() => /^[A-Z]{4}$/.test(document.getElementById('room-code').textContent));
    const multi = Number(players) > 1;
    if (!multi) await tv.click('#use-mouse'); // (one player: the mouse stands in for a phone; more players use real phones)
    const room = await tv.textContent('#room-code');
    const phones = [];
    for (let i = multi ? 0 : 1; i < Number(players); i++) {
      const p = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
      await p.addInitScript((n) => localStorage.setItem('couch.profile', JSON.stringify({ name: `Player ${n}`, emoji: '🦊', role: 'player' })), i + 1);
      await p.goto(`${B}/remote.html?room=${room}`);
      await p.waitForFunction(() => document.getElementById('badge').textContent.startsWith('P'));
      phones.push(p);
    }
    await tv.waitForFunction(() => document.querySelector('.menu [data-focus="turbo-karts"]'));
    const press = (b) => phones[0].evaluate((bt) => { const el = document.querySelector(`[data-button="${bt}"]`); el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); }, b);
    if (multi) { await phones[0].locator('#start-btn').tap().catch(() => {}); await phones[0].evaluate(() => { document.getElementById('motion-msg').hidden = true; }); await press('A'); await tv.waitForTimeout(1500); if (await tv.waitForSelector('.picker:not([hidden])', { timeout: 8000 }).then(() => true, () => false)) await press('A'); } else {
    const hero = await tv.evaluate(() => { const r = document.querySelector('.menu [data-focus="turbo-karts"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await tv.mouse.move(hero.x - 4, hero.y - 4); await tv.mouse.move(hero.x, hero.y, { steps: 3 }); await tv.mouse.click(hero.x, hero.y);
    if (await tv.waitForSelector('.picker:not([hidden])', { timeout: 5000 }).then(() => true, () => false)) {
      const m = await tv.evaluate((i) => { const r = document.querySelectorAll('.picker [data-mode]')[i].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, Number(players) > 1 ? 0 : 2);
      await tv.mouse.move(m.x, m.y); await tv.mouse.click(m.x, m.y);
    }
    }
    await tv.waitForFunction(() => window.__kart?.race?.state === 'countdown' || window.__kart?.race?.state === 'racing', null, { timeout: 240000 });
    await tv.mouse.move(5, 5); // (the cursor out of the corner)
    await tv.waitForTimeout(2500);
    await tv.screenshot({ path: `${outDir}/${track}-${players}p-start.jpg`, type: 'jpeg', quality: 85, timeout: 120000 });
    await tv.evaluate((n) => { window.__KS_SECONDS = n; window.__kart.skip(9); window.__kart.skip(0); }, process.env.KS_SECONDS || 24);
    await tv.waitForFunction(() => window.__kart.race.state === 'racing', null, { timeout: 60000 });
    await tv.evaluate(() => { window.__kart.skip(Number(window.__KS_SECONDS || 24)); window.__kart.humans.forEach((h) => { h.cam = null; }); }); // (the camera snaps to the new place)
    if (process.env.KS_ITEM) await tv.evaluate((i) => { window.__kart.race.player.item = i; }, process.env.KS_ITEM); // (KS_ITEM=seeker: hold that item in the shot)
    await tv.waitForTimeout(3500);
    if (process.env.KS_NOHUD) await tv.addStyleTag({ content: '.kart-hud, .kart-msg { display: none !important; }' }); // (clean pictures, e.g. for the home screen)
    await tv.screenshot({ path: `${outDir}/${track}-${players}p-mid.jpg`, type: 'jpeg', quality: 85, timeout: 120000 });
    if (process.env.KS_BUDGET) console.log(await tv.evaluate((t) => { const v = window.__kart.perView; return `budget ${t}: ${v.calls} draw calls, ${v.tris} triangles (plan: under 250 and 300000)`; }, track)); // (KS_BUDGET=1: what the track costs to draw, per view)
    if (process.env.KS_BREAKDOWN) console.log(await tv.evaluate(() => { // (KS_BREAKDOWN=1: which objects cost the most to draw, and how many cast shadows)
      const rows = [], tally = { meshes: 0, shadowMeshes: 0, tris: 0, shadowTris: 0, instanced: 0 };
      window.__kart.scene.traverse((o) => {
        if (!o.isMesh || !o.visible) return;
        let vis = true; for (let p = o.parent; p; p = p.parent) if (!p.visible) { vis = false; break; }
        if (!vis) return;
        const g = o.geometry, idx = g.index ? g.index.count : g.attributes.position.count, n = o.isInstancedMesh ? o.count : 1, tris = (idx / 3) * n;
        tally.meshes += 1; tally.tris += tris; if (o.isInstancedMesh) tally.instanced += 1; if (o.castShadow) { tally.shadowMeshes += 1; tally.shadowTris += tris; }
        rows.push([Math.round(tris), o.isInstancedMesh ? `inst x${o.count}` : 'mesh', o.castShadow ? 'shadow' : '-', o.name || o.parent?.name || g.type]);
      });
      rows.sort((a, b) => b[0] - a[0]);
      return JSON.stringify(tally) + '\n' + rows.slice(0, 14).map((r) => r.join(' · ')).join('\n');
    }));
    if (process.env.KS_DEBUG) console.log(await tv.evaluate(() => { const e = document.querySelector('.kart-itemname'); const r = e?.getBoundingClientRect(); return e ? `item name: "${e.textContent}" at ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)} display ${getComputedStyle(e).display}` : 'no item name element'; }));
    if (process.env.KS_EXTRA) { // also: the track's landmark and its first hazards, from a fixed camera (KS_EXTRA=1)
      const views = await tv.evaluate(() => {
        const k = window.__kart, T = k.track.model, out = [];
        const at = (s, lat, up) => { const p = T.surfaceAt(s, lat); return [p.x, p.y + up, p.z]; };
        const lm = k.track.landmark?.group.position, lf = k.track.def.landmark?.at;
        if (lm) out.push({ name: 'landmark', eye: at((lf - 0.07) * T.length, 0, 7), aim: [lm.x, lm.y + 13, lm.z] });
        k.race.hazards.filter((h, i, all) => all.findIndex((o) => o.look === h.look) === i).forEach((h) => out.push({ name: `hazard-${h.look}`, eye: at(h.s - 30, 0, 6), aim: at(h.s, 0, 1) }));
        return out;
      });
      for (const v of views) {
        await tv.evaluate((cam) => { window.__kart.freeCam = () => cam; }, v);
        await tv.waitForTimeout(2500);
        await tv.screenshot({ path: `${outDir}/${track}-${v.name}.jpg`, type: 'jpeg', quality: 85, timeout: 120000 });
      }
    }
    console.log('shot', track);
    await ctx.close(); for (const p of phones) await p.context().close();
  }
} finally { await browser.close(); server.kill(); }
