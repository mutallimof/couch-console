# Third-party notices

Couch Console itself is MIT-licensed (see LICENSE).

Couch Console includes assets and code adapted from the projects below. This list covers only what is
still in the project (unused files were removed in the final cleanup).

## Kenney: Toy Car Kit and Racing Kit

- Source: https://kenney.nl (Kenney)
- Used in: `public/assets/car-kit/` (the item box, the coin, two trees: 4 models and their
  colour texture; the karts themselves are modelled in code now) and `public/assets/racing-kit/` (11 trackside models: grandstand, tents, flags, banners,
  light post, pylon, billboard). Each kit's `License.txt` is kept next to its models.
- License: CC0 1.0 Universal (public domain dedication). Credit is not required but given with thanks.

## Quaternius: Ultimate Pirate Kit

- Source: https://quaternius.com (Quaternius)
- Used in: `public/assets/pirate-kit/glTF/` (16 models: palms, rocks, cliffs, houses, ships, a dock, barrels,
  a chest and the sea monster of the Pirate Cove track). The license marker file was moved out of the project.
- License: CC0 1.0 Universal (public domain dedication). Credit is not required but given with thanks.

## Libraries and services the pages load

- **three.js** (MIT, https://threejs.org): served from `node_modules` (3D games).
- **pdf.js** (Apache-2.0, https://mozilla.github.io/pdf.js/, `pdfjs-dist`): served from `node_modules` (PDF slides).
- **Fredoka** and **Nunito** fonts (SIL Open Font License, Google Fonts): loaded from Google Fonts by the pages.
- **Open-Meteo** (https://open-meteo.com, free, no key): the weather in the Weather app and the home screen's top strip.
- **YouTube** (Music and Video): played with YouTube's own embedded player under YouTube's terms of service; nothing is downloaded or stored.

## OpenWii

- Source: https://github.com/pattssun/OpenWii
- Used in:
  - `public/console/pointer/gyro-pointer.js` (from `core/pointer.js`)
  - `public/console/pointer/orientation.js` (from `core/orientation.js`)
  - `tests/gyro-pointer.test.mjs` (from `core/core.test.mjs`)
  - `public/games/turbo-karts/karts-fx.js` (drift sparks, smoke, sparkle bursts and the boost
    flame, adapted from `race-effects.js` and `boost-effect.js` of OpenWii's kart game)
  - `public/games/turbo-karts/karts-materials.js` (procedural asphalt with normal/roughness maps
    and tyre-wear shader, adapted from `materials.js` of OpenWii's kart game)
  - Techniques (no code copied verbatim) in `karts-look.js` (PBR Neutral tone mapping,
    multisampled half-float effect chain) and `turbo-karts.js` (fill light, tight follow-shadow)
  - `public/games/juicy-slash.js`, `juicy-slash-rules.js`, `tests/juicy-slash.test.mjs`
    (from OpenWii's slicing game: `game.js`, `logic.js`, `logic.test.mjs`, and `core/trail.js`)
  - `public/games/alien-strike.js`, `alien-strike-rules.js`, `tests/alien-strike.test.mjs`
    (from `games/alien-attack/game.js`, `logic.js`, `logic.test.mjs`)
  - `public/games/ow-audio.js` (from `core/audio.js`, the synthesized sound effects engine)
  - `public/games/turbo-karts/ow-kart/` and `turbo-karts.js` (Turbo Karts): `rules.js`, `frame.js`,
    `contact.js` and `track-model.js` follow the kart game's `logic.js`, `visual-frame.js`,
    `contact.js` and `track.js` in OpenWii (physics, handling, drifting, items, computer drivers, camera pose);
    `turbo-karts.js` follows `game.js` (camera smoothing, HUD, race flow); `tests/ow-kart-rules.test.mjs`
    is adapted from `logic.test.mjs`
  - `public/games/turbo-karts/ow-kart/stadium/` (the Grand Stadium scenery, from `world.js`,
    `atmosphere.js`, `materials.js`, `stadium-*.js`) and its turf texture `art/turf-v1.png`.
    Signs, sponsors, lettering and the tower statue were replaced with original ones, and the
    course layout (`stadium/stadium-def.js`) is our own original shape, not OpenWii's.
- Only OpenWii's MIT-licensed code and its own generated turf texture were used. None of its
  branded models, character art, item art, names or sounds are included or imitated.
- License: MIT

```
MIT License

Copyright (c) 2026 Patrick Sun

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Poly Haven (CC0)
Texture: concrete_pavement_03 (the Grand Stadium's road), `public/assets/polyhaven/`. https://polyhaven.com, CC0.

## Kenney sound effects (CC0)
20 short sounds from Kenney's Interface, Impact and Jingles packs, in `public/assets/sounds/kenney/` (each pack's `License.txt` kept). https://kenney.nl

## Other npm libraries
Run time: gsap (GreenSock "no charge" Standard License), howler (MIT), pixi.js and pixi-filters (MIT), postprocessing (Zlib), three.quarks (MIT), express, socket.io, multer, archiver and qrcode (MIT). The browser ones are served from node_modules under /vendor.

## KayKit character packs (CC0)
Only one model is left from the KayKit "Adventurers Character Pack 1.0" by Kay Lousberg (https://kaylousberg.com, CC0; source: https://github.com/KayKit-Game-Assets): the Knight in `public/assets/cast/knight.glb`, used to draw the home screen's hero icon (`public/tools/icon-scenes.js`). The pack's license text is in `public/assets/cast/LICENSE.txt`.

## The racers and karts of Turbo Karts
The eight helmeted pilots and the four toy karts are original: modelled in code (`public/games/turbo-karts/karts-pilot.js`, `karts-toykart.js`), no outside assets.

## Home screen pictures
`public/assets/home/*.jpg` are screenshots of this project's own games and apps (made by `scripts/home-art.mjs`), so they carry the licenses of the assets in them (listed above).

## News channel (online feeds, nothing bundled)
Headlines, short summaries, links and photos come from the free public feeds of BBC News (feeds.bbci.co.uk), Deutsche Welle (rss.dw.com) and Tagesschau (tagesschau.de/api2u). The server fetches and keeps them for 10 minutes; only the headline, a short teaser, the photo and the link are shown (never the full article), and every story names its source and links to it. "Today in History" uses Wikipedia's "On this day" feed (CC BY-SA 4.0).

## Developer tools (npm devDependencies, not shipped to players)
playwright (Apache-2.0: headless screenshots and the end-to-end tests), @gltf-transform/core, /functions and /extensions (MIT) and meshoptimizer (MIT): kept for optimizing 3D models when needed (nothing in the app uses them at run time). lil-gui (MIT) comes inside three (`three/addons/libs/lil-gui.module.min.js`) and powers the F4 tuning panel.

## MediaPipe (Apache-2.0)
Photo Booth's face stickers use @mediapipe/tasks-vision (Google, Apache-2.0; served from node_modules under /vendor/mediapipe) and the Face Landmarker model `public/assets/models/face_landmarker.task` (Google, Apache-2.0, from https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task). Everything runs in the browser on the laptop; no picture is sent anywhere.

Mirror Match and Party Workout use the same library with the Pose Landmarker (lite) model `public/assets/models/pose_landmarker_lite.task` (Google, Apache-2.0, from https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task). Same rules: it runs in the browser on the laptop, the camera is off when you leave, nothing is recorded or sent.
