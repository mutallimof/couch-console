# Cleanup log

## Polish pass, Step 3: home backgrounds
- New `scripts/home-art-demo.mjs`: renders the real Photos, Music, Present and Settings screens with demo data only (canvas-drawn pictures, fake decks and tracks) at 1920x1080 into `public/assets/home/`.
- Regenerated `photos.jpg`, `music.jpg`, `present.jpg`, `settings.jpg` and `index.json`. Draw has no tile or art (removed in Step 1). Nothing else removed.

## Polish pass, Step 1: removed with `git rm` (recoverable from history)
- Draw game: `public/games/draw.js`, `draw.game.json`, `public/assets/icons/draw.png`, its icon scene (`public/tools/icon-scenes.js`) and id, its CSS block, tagline, and README / GUIDE lines.
- `public/assets/icons/folder-channels.png` and its icon scene and id (the Channels folder is gone).
- 28 unreferenced screenshots in `docs/screenshots/` (old arcade/party/kart-select/phone pictures, `kart-menus/`, `tracks/`, two pilot pictures). Kept: home-light/dark, kart-race, phone-remote, pilots-roster/podium.
- `docs/dev/TEST-TOMORROW.md` (stale one-off checklist) and `docs/dev/style-board.html` (pointed at deleted pictures).
- npm devDependencies `@gltf-transform/core`, `/extensions`, `/functions` and `meshoptimizer` (no script used them).
- The git-ignored `_to_delete/` folder (rdf.rdf, home-live.js, 5 blank home pictures) was emptied; it matched the report exactly.
- Kept on purpose: `public/console/pixi-layer.js` (Balloon Pop uses it). There is no `archive/` folder in this repo.

## Cleanup pass 2026-12 (portfolio polish): inventory (Step 1)
Baseline: full `npm test` = 252 pass, 0 fail. Working tree was clean (no half-done visual-upgrade changes found).
"Chaos Karts" does not exist in this repo, so the hero game is **Turbo Karts**.

| Path | Verdict | Note |
|---|---|---|
| `server/` | used | Express + Socket.IO relay, news, photos, music, party |
| `public/` | used | `console/` TV shell, `phone/` remote, `games/`, `apps/`, `shared/`, `css/`, `assets/` |
| `public/console/pixi-layer.js` | used | only by `games/balloon-pop.js` (not dead, keep) |
| `tests/` | used | 38 files, node:test; e2e files need Playwright |
| `scripts/` | used | run-tests, certs, tunnel, fresh-clone check; the others are dev tools (screenshots, icon and pilot renders) |
| `docs/GUIDE.md`, `docs/screenshots/` | used | guide and README pictures |
| `docs/TEST-TOMORROW.md` | stale | one-off phone checklist, moved to `docs/dev/` |
| `.claude/docs/` PLAN*, REBUILD-PLAN, NEXT, KARTS-V2, REFERENCE-AUDIT, STYLE, kart-art-options, style-board.html, v2-compare.png | internal planning | moved to `docs/dev/` |
| `.claude/skills/` (9 third-party design skills, 3.5 MB) + `skills-lock.json` | tooling, not part of the product | left in place, **your call** (see report) |
| `public/assets/pirate-kit/rdf.rdf` | junk | license metadata from the asset download, moved to `_to_delete/` |
| `package.json` devDependencies `@gltf-transform/*`, `meshoptimizer` | unused | only the deleted `build-cast.mjs` used them (report only, not removed) |
| `photos/`, `videos.example.txt`, `config.example.json`, `.env.example`, `.nvmrc` | used | examples / placeholders, no private data |

No old screenshots, test output, backups, empty files or committed secrets were found at the top level.

### Structure (Step 2)
Moved with `git mv` to `docs/dev/`: PLAN, PLAN-PARTY, REBUILD-PLAN, KARTS-V2, REFERENCE-AUDIT, STYLE, kart-art-options, style-board.html, v2-compare.png, TEST-TOMORROW.
Kept in `.claude/docs/`: HANDOFF, DECISIONS, this log. Moved to `_to_delete/`: `assets/rdf.rdf`. Every path reference was rewritten.

## Polish pass, Step 2: Chaos Karts
Not found anywhere this session can reach: no local or remote branch `claude/sweet-ramanujan-idolg9` (the remote has 12 branches, all fetched; none contains `chaos`, `KART-STUDY.md` or those tracks), no commit mentioning chaos, no `public/games/chaos-karts/`. Nothing was ported or removed; Turbo Karts stays the only kart game and the home hero. If that branch exists only on the owner's computer, push it and ask again.

## Earlier cleanup (Part 9 of the overnight run)

Every deletion, with the proof that it was unused. Nothing here is needed by the running app, the tests or the scripts
(checked by an import-graph scan of every JS module, a name search for every asset, and the full test suite).

## Deleted
| What | Why it was safe |
|---|---|
| `public/assets/quaternius-characters/` (14 models, License.txt, 27 MB) | The 14 Quaternius racers were replaced by the 8 KayKit characters in Part 3; no code loads these files. |
| `public/assets/polyhaven/hdri/` (5 sky pictures, 32 MB) | The photographic skies were replaced by code-built skies in Part 2 (`skyFor` / `skyDome` had no caller). |
| `public/assets/polyhaven/textures/asphalt`, `grass`, `snow`, `concrete/pavement_02*`, and the `.gltf` / `.bin` wrappers | Only `concrete_pavement_03` (the Grand Stadium road) is loaded; every other road and ground is generated. |
| `public/assets/sounds/kenney/`: 348 sound files + the whole `ui/` pack + `.url` shortcuts | `sound-map.js` uses 20 sounds; the rest were never referenced. The three packs still used keep their `License.txt`. |
| `public/assets/car-kit/Models/GLB format/vehicle-{monster-truck,racer-low,suv,truck}.glb` | No kart or prop names them. |
| `public/assets/lotties/` (`Confetti.json`, `Trophy.json`) and the `lottie-web` script / route / npm package | Nothing ever loaded them (confetti is drawn with GSAP). |
| `public/assets/logo-flat.svg` | Unreferenced. |
| `docs/screenshots/*` (old audit, before/after, p44-p46, style board, phone gallery shots, ... 78 files) | Progress and comparison pictures from earlier phases; replaced by 11 final pictures + `tracks/`. |
| `docs/kart-compare/` (9 files) | Before/after pictures of kart effects from an earlier phase. |
| `public/js/` (now empty) | Everything moved (see below). |

## Trimmed (not deleted)
- `public/games/turbo-karts/karts-polyhaven.js`: only the stadium concrete loader is left (sky / road / ground helpers had no caller).
- `/api/polyhaven` in `server/index.js`: lists textures only.

## Moved (history kept with `git mv`)
- `server.js` -> `server/index.js` (paths are now found from the repo root).
- `public/js/console/*` -> `public/console/`, `.../games/` -> `public/games/`, `.../channels/` -> `public/apps/`,
  `public/js/remote/` -> `public/phone/`, `public/js/shared/` -> `public/shared/`, `public/js/tools/` -> `public/tools/`.
- `CLAUDE.md` -> `.claude/CLAUDE.md`; HANDOFF, PLAN, PLAN-PARTY, REBUILD-PLAN, REFERENCE-AUDIT, DECISIONS, STYLE,
  kart-art-options, style-board -> `.claude/docs/`.

## Added
`docs/GUIDE.md` (the old README, updated), `docs/TEST-TOMORROW.md`, new `README.md`, final `docs/screenshots/`.


## Part 5 of the fix-and-finish run (Turbo Karts pilots and toy karts)
Deleted (the racers and karts are modelled in code now; each name was searched in `public/`, `scripts/`, `tests/` and `server/`: no reference left, full suite green):
- `public/assets/cast/{barbarian,mage,rogue,rogue-hooded,skeleton-mage,skeleton-rogue,skeleton-warrior}.glb` (only `knight.glb` stays: the home hero icon)
- `public/assets/car-kit/Models/GLB format/vehicle-{speedster,vintage-racer,drag-racer,racer}.glb`
- `scripts/build-cast.mjs` (it only built the cast files above)

## Part 6 of the fix-and-finish run (News replaces On This Day)
Deleted: `public/apps/on-this-day.game.json` (the old tile; the code lives on as the "Today in History" tab inside News) and `public/assets/icons/on-this-day.png` (the old tile icon, replaced by `news.png`). Nothing else referenced either.

## Polish pass, Step 4: public-repo hygiene
- Untracked with `git rm --cached` (still on disk, now in .gitignore): `.claude/skills/`, `skills-lock.json`, `docs/dev/`.
- Brand and product names replaced by generic wording in CLAUDE.md, DECISIONS.md, HANDOFF.md, README, GUIDE, code comments and one test title. The the upstream MIT project credit stays in THIRD_PARTY_NOTICES.md (MIT).
- Leftover grep hits in tracked files: only 3D model files under `public/assets/pirate-kit/` (random letters inside base64 data, not names).
- Old commits still contain the old text (history is not rewritten).

## Merge: Racer v2 and Party Mode (owner chose option A)
- Merged `claude/elegant-franklin-f3en8l` into `main`. Home screen = my polish version; games, racer v2, Party Mode and their docs = that branch.
- That branch had cut 8 games; their files stay deleted (Alien Strike, Balloon Pop, Gem Dungeon, Paddle Duel, Steady Hands, Table Tennis, Target Range). Their home pictures were removed with `git rm` (`public/assets/home/*.jpg`).
- `PLAN-V2.md` moved to `docs/dev/` (local only). Party Mode appears as the "Game Night" tile first in the games row.

## Polish round 2: News and Timer removed (owner's request)
`git rm`: `public/apps/news*`, `timer*`, `server/news.js`, `public/console/news-prefs.js`, `public/css/news.css`, their icons and home pictures, `tests/news*.mjs`, `tests/channels.test.mjs`. Removed the News page from Settings and the `/api/news*` and `/api/qr.svg` routes.
