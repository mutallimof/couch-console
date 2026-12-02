# HANDOFF (read this first; keep under 60 lines, edit lines, don't rewrite)

## What it is
A phone-controlled, Wii-style couch console in the browser. The laptop/TV shows a home screen with
tiles and games; phones join by QR code and act as remotes (D-pad, tilt pointer, kart pad, camera).
Everything must be original: no Nintendo names, art, sounds or logos.

## Stack
- Node 20+ / Express 5 / Socket.IO 4 (`server/index.js`, `server/*.js`): serves pages, relays phone input.
- Plain HTML/CSS/JS ES modules, no framework, no build step (`public/`: console/ phone/ games/ apps/ shared/ css/ assets/). Games run in the TV browser.
- three.js (3D games), postprocessing, three.quarks (particles), GSAP, Pixi (2D layer), howler (sound).
- Libraries are served from `node_modules` via `/vendor/*` routes and the import map in `public/console.html`.
- Tests: `npm test` (node:test; e2e files use Playwright and skip without it).

## How the owner runs it
`npm install` (after every pull), `npm start`, open the printed link on the laptop, scan the QR with a
phone. Local https setup: `npm run certs`. Remote link: `cloudflared tunnel --url http://localhost:3000`.
Debug readout on the TV: F3 or Settings → Debug readout (a `?debug` link does not turn it on; phone: `&debug=1`, not remembered). Full guide: `docs/GUIDE.md` (README is the short version).

## Current state (fix-and-finish run done; waiting for the owner's real phone/TV test)
- Home screen, profiles, party hub (photos, music, present), 11 arcade/camera games, theme switch (Light/Dark/Auto).
- Turbo Karts: 8 tracks (Sunny Park, Dune Canyon, Frosty Peaks, Block City, Sunset Avenue, Pirate Cove, Cloud Gardens,
  Grand Stadium), 8 code-built pilots, 6 items, 3-tier drift turbo, CPU drivers, 1-4 players. Rules: `ow-kart/rules.js`.
- **Karts v2** (design: `.claude/docs/KARTS-V2.md`, four stages). **Stage A (Look) is done, waiting for the owner's test:**
  art tokens (`karts-tokens.js`: palette, plastic / rubber / glow, Day / Dusk / Night), quality levels Auto/High/Medium/Low
  (`karts-quality.js`, Settings → Picture quality; real pixels, effects dropped before resolution; F3 shows the render budget),
  hazards in the rules (`hazards` on a track: patch / mover / gust; visuals `karts-hazards.js`), one landmark per track
  (`karts-landmarks.js`), pilot clips on springs. Next: Stage B (kart feel 5-6, sound loops 7, music 16).
- three 0.186.1 (exact pin) + postprocessing 6.39.5 + three.quarks 0.17.1; `/vendor/three.core.js` and `quarks.core` routes in `server/index.js`. Don't bump three without checking postprocessing's peer range (< 0.187).
- Select screen draws its 3D previews in small canvases (no full-window multisampled canvas).
- Grand Stadium rebranded (Couch Console sofa emblem, TURBO KARTS, COUCH lettering); racer Daisy is now Clover.
- Reference audit done: `.claude/docs/REFERENCE-AUDIT.md` (licenses, comparison, top-10, risks).

## App redesign run (8 items, one commit each; waiting for the owner's phone/TV test)
- 1 TV home: wide hero card + one rail of 8 tiles (`menu.js`, `home.css`); D-pad: hero is alone in its row, DOWN goes to the rail, RIGHT/LEFT stay in a row.
- 2 Phone pairing screen (`#start` in remote.html: colour badge, room code, one button); A/B captioned, hint line under the pad.
- 3-8 Weather, Timer (D-pad button rows, presets), News (lead + cards + reader; Today in History and `on-this-day.js` removed), Music, Photos (grid, lightbox slideshow, Ken Burns), Present/Video/Settings.
- Shared look for all apps: `public/css/apps.css` (`.app-head` header + chips + hints, type floors body 24px / hint 20px on TV, focus ring from components.css).
- Screenshot helper (not in repo): fixtures via Playwright routes for open-meteo, `/api/news`, `/api/photos` (no internet here).

## Known issues
- Grand Stadium keeps its original dark tower skyline (OpenWii world code). News feeds were only tested with fixtures (no internet in the build sandbox).
- The 2-player kart select layout was not visually reviewed. Haptics are Android-only (iOS skips them).
- Software-GL (headless) numbers are not real fps: check on the real laptop (F3). Grand Stadium is the heaviest scene.
- Tests that run a kart race need a long socket timeout on software GL (`PING_TIMEOUT_MS`, set by the test).

## Progress (fix-and-finish run, 9 parts; one commit per part, on main)
- Earlier overnight run (design system, kart look, KayKit cast, home, remote v2, booth, party games, QA, cleanup): done
- Part 1 phone screens fit (scrolling forms, sticky Join, dot amber/green, tap = click): done
- Part 2 pointer + D-pad everywhere (console/ui-pointer.js, api.actions, data-ui/data-key, sweep test): done
- Part 3 shared viewer (shared/viewer.js, viewer-hub, phone zoom keys, smart-crop, viewer.e2e test): done
- Part 4 Juicy Slash Easy/Normal/Hard, hearts, grace; Alien Strike softer: done
- Part 5 Turbo Karts (warm-up before the countdown, lighter split screen, bright toy tracks, helmeted pilots + toy karts, cups, 2-4 players): done
- Part 6 News channel (server/news.js feeds + cache, apps/news.js, Settings -> News, Today in History tab): done
- Part 7 runs anywhere (.env, npm run tunnel, engines, run-tests.mjs, README, fresh-clone check): done
- Part 8 camera games (Mirror Match + Party Workout, MediaPipe pose, up to 4 people, ?posetest=1): done
- Part 9 final QA (60 screens x light/dark, no page errors), secret check (clean), docs, TEST-TOMORROW: done
- Guest add (photos + songs): TV corner QR in Photos, QR in Music, upload-only guest.html (phone/guest.js, /qr?for=photos|music), tests/guest.e2e: done

## Phases (from `.claude/docs/REBUILD-PLAN.md`)
| # | What | Status |
|---|---|---|
| 0 | Reference audit | done |
| 1 | Foundation: main merge, HANDOFF, three 0.186.1 upgrade, select fps, debug overlay, stadium rebrand | done (owner to test) |
| 1b | Test on real phone and TV, theme switch (the theme switch already exists) | owner |
| 2 | Kart feel v2 on top of `rules.js`: camera juice, skid marks, slip angle, tuning panel (lil-gui) | todo |
| 3 | Kart look v2: sky/ground/fog/road art pass per track, HUD, track-select previews | todo |
| 4 | Phone remote v2: tilt smoothing, haptic roles | todo |
| 5 | Items (original) | todo |
| 6 | Home menu next-gen (channel grid, curved dock) | todo |
| 7 | New cast (KayKit CC0) and karts | todo |
| 8 | Party games, then camera games (`PLAN-PARTY.md`) | todo |
| 9 | 4-player split screen | todo |

## Where things are
- Plans: `.claude/docs/PLAN.md`, `.claude/docs/PLAN-PARTY.md`, `.claude/docs/REBUILD-PLAN.md`; decisions: `.claude/docs/DECISIONS.md`; style: `.claude/docs/STYLE.md`.
- Audit screenshots: `docs/screenshots/audit-before/`, `audit-assets/`, `audit-three-trial/`, `after-upgrade/`.
- Workflow: phases in test groups; commit `Phase N: <name>`; docs updated once per phase (this file only by default).
