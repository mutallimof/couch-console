# HANDOFF (read this first; keep under 80 lines, edit lines, don't rewrite)

## What it is
A phone-controlled couch console in the browser. The laptop/TV shows a home screen with
tiles and games; phones join by QR code and act as remotes (D-pad, tilt pointer, kart pad, camera).
Everything must be original: no third-party brand names, art, sounds or logos.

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

## Current state (Couch Console v2 built; waiting for the owner's real phone and TV test, group by group)
- Home (dashboard, branch polish-round3): wine background, hero card (Turbo Karts) + game cards row + app pills + side panel (players, play stats); `console/menu.js`, `css/home.css`, art in `public/assets/home/`, logo `assets/brand/logo.png` (3D render, `npm`-free: `node scripts/render-icons.mjs logo`). No folders, no News/Timer/Weather/Photo Booth. New MIT games via `games/lj-frame.js` (Tank Combat, Pool, Mini Golf; Blastman hidden). Juicy Slash chooser (hearts per level) and a Bowling start card are redone; the kart select showroom is bigger. Owner still to check all of it on the phone.
Plan: `docs/dev/PLAN-V2.md` (V0 to V8). Decisions made without asking: `.claude/docs/DECISIONS.md`, last section.
- **V0 + V1 done:** 8 games cut, one look (Toybox Day, Movie Night = same look dimmed), new home (Play card, Race and Party doors, app dock, pawns), `shared/toybox.js` (toon ramp, outline, canvas textures, tilt-shift, grain), `CREDITS.md`, `tests/imports.test.mjs`.
- **V5 to V7 done (Party Mode):** `public/games/party-mode.js` (TV app), `party-mode/session.js` + `scoring.js` + `contract.js` + `registry.js`, 14 mini-games in `party-mode/minis/`, phone shell `phone/pm-pad.js`, `shared/synth.js` (Web Audio loops), `?demo=N` virtual phones (`console/demo.js`, `npm run demo`).
- **V2 to V4 done (racer v2):** the plan's six items and counters, slipstream, off-road 40%, 6% catch-up (`ow-kart/rules.js`: ITEM_INFO, RULES, FEEL), six tracks (`ROSTER` in `kart-path.js`: park=Felt Meadow, pirate=Biscuit Bay, hollow, city=Cardboard City, mill, sky=Cloud Kitchen), synth engine and music per track, Toybox tilt-shift + grain at High quality, `?debug=1` tuning panel.
- **V8 partly:** README (architecture, 60-second demo), GUIDE. Not done: hosted demo, 30-second video (need a host and a real GPU), real-device numbers (fps, latency): run with F3 on the laptop.
- three 0.186.1 (exact pin) + postprocessing 6.39.5 + three.quarks 0.17.1. Don't bump three without checking postprocessing's peer range (< 0.187).
- Retired but still in the code: tracks desert, snow, avenue, stadium (see DECISIONS).

## Known issues
- Grand Stadium keeps its original dark tower skyline (the upstream MIT project world code).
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
- Part 6 News channel: removed later (News and Timer apps were cut)
- Part 7 runs anywhere (.env, npm run tunnel, engines, run-tests.mjs, README, fresh-clone check): done
- Part 8 camera games (Mirror Match + Party Workout, MediaPipe pose, up to 4 people, ?posetest=1): done
- Part 9 final QA (60 screens x light/dark, no page errors), secret check (clean), docs, TEST-TOMORROW: done
- Guest add (photos + songs): TV corner QR in Photos, QR in Music, upload-only guest.html (phone/guest.js, /qr?for=photos|music), tests/guest.e2e: done

## Phases (v2 plan, in test groups: do the owner's phone test, report, then fix)
| Group | What | Status |
|---|---|---|
| V0 + V1 | Cleanup and Toybox foundation | built, owner to test (home looks right on the TV? join by QR?) |
| V2 + V3 + V4 | Kart feel, look, items, six tracks | built, owner to test (a lap on each track, a race with items) |
| V5 + V6 + V7 | Game night: core, secret-phone games, co-op, ports | built, owner to test with 3 phones |
| V8 | Apps, demo, README | partly (see above) |
| later | Whose Photo?, drift replay, guests as players (8 seats), hosted demo, video | todo |

## Where things are
- Plans (local only, git-ignored): `docs/dev/` (PLAN-V2, PLAN, PLAN-PARTY, STYLE); decisions: `.claude/docs/DECISIONS.md`. Polish log: `.claude/docs/CLEANUP-LOG.md`.
- Audit screenshots: `docs/screenshots/audit-before/`, `audit-assets/`, `audit-three-trial/`, `after-upgrade/`.
- Workflow: phases in test groups; commit `Phase N: <name>`; docs updated once per phase (this file only by default).
