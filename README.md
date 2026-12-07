# Couch Console

**A game console that runs in your web browser, and your phone is the controller.**
Open one page on a laptop or TV, scan a QR code with your phone, and play: 3D kart racing, party games, camera games, a shared photo album, a music queue and more. No app to install, no account, no cloud; everything stays on your own Wi-Fi.

| Home | Home (dark theme, a different focus) |
|---|---|
| ![Home screen, light theme](docs/screenshots/home-light.jpg) | ![Home screen, dark theme](docs/screenshots/home-dark.jpg) |
| ![Turbo Karts race](docs/screenshots/kart-race.jpg) | ![The phone as a remote](docs/screenshots/phone-remote.jpg) |

## Features

- **Phones as controllers.** Scan the QR code: your phone becomes a D-pad, a pointer (tilt it to aim), a kart pad with a tilt wheel and haptics, a camera or a keyboard, depending on the game. 1 to 4 players plus unlimited guests.
- **Home screen.** The picture behind everything follows the focused item; a featured game, a row of games, a row of apps, a Continue tile. Light, Dark or Auto theme (the phones follow). Everything also works with a keyboard and mouse.
- **Party tools.** A shared photo album (guests add photos by QR code), a fair music queue, slides from your phone (PDF or pictures), news headlines, weather, timer.
- **Runs anywhere.** One `npm start`. An optional free tunnel gives phones the secure `https` link they need for motion sensors and the camera.

## Games

- **Play (game night):** five to eight one-minute mini-games behind one lobby, one vote screen and one scoreboard. Vote for each game on your phone; the last player gets a one-round **Double Dip** comeback bonus; the end screen gives every player an award. Games: *Bumper Blobs*, *Paint Rush*, *Quick Draw*, *Hot Potato*, *Beat Tap*, *Air Hockey*, *Juicy Slash*, *Bowling*, *Odd One Out*, *Sketch & Bluff*, *Quiz Rush* (add your own questions in `public/games/party-mode/my-questions.json`), co-op *Kitchen Panic*, and two optional **camera rounds** (*Mirror Match*, *Party Workout*). Your phone becomes a stick, a tilt pad, a tap pad, a drawing canvas, answer buttons or a private word card, whatever the current game needs.
- **Race:** *Turbo Karts*, six original tracks with one gimmick each (*Felt Meadow*, *Biscuit Bay*, *Lantern Hollow*, *Cardboard City*, *Marble Mill*, *Cloud Kitchen*), 8 helmeted pilots, toy karts, three-tier drift boosts, six items that each have a counter (*Boost Berry*, *Spark Rocket*, *Oil Slick*, *Bubble Shield*, *Magnet Hook*, *Comet Warning*), slipstreaming, cups and a split screen for up to 4 players. The look is **Toybox**: a handmade toy diorama made from code, with toon lighting, outlines, tilt-shift and film grain.
- **Party (single games):** every game on its own, with the old Party Games (*Quick Draw*, *Hot Potato*), the arcade (*Air Hockey*, *Bowling*, *Juicy Slash* with Easy / Normal / Hard) and the camera games (*Mirror Match*, *Party Workout*).
- **Apps in the dock:** Photos (a shared album; guests add photos by QR), Music (a fair YouTube queue), Present (slides from your phone), Photo Booth, News, Weather, Video and the Party Timer.
- One look everywhere, in two moods: **Toybox Day** (warm light) and **Movie Night** (the same look, dimmed). 1 to 4 players plus unlimited guests. Every screen works with the phone's D-pad **and** with the pointer, and with a keyboard and mouse if you have no phone.

**Try it in 60 seconds, no phone needed:** `npm install`, then `npm run demo`, open the link it prints, click **No phone? Use mouse & keyboard**, press Enter on the big **Play** card and Enter again. Three virtual phones join and play a game night by themselves.

| Group | Games |
|---|---|
| Featured | **Turbo Karts**: 8 tracks, 8 pilots, drift boosts, items, cups, CPU drivers, split screen for up to 4 players |
| Party Games | Quick Draw, Hot Potato, Steady Hands (every phone is a controller) |
| Camera | Photo Booth (frames and face stickers), Mirror Match and Party Workout (body tracking, up to 4 people) |
| Arcade | Table Tennis, Air Hockey, Bowling, Target Range, Paddle Duel, Balloon Pop, Juicy Slash, Alien Strike, Gem Dungeon |
| Apps | Weather, Timer, News, Music, Photos, Present, Video, Settings |

Controls for every game, settings, debug tools and troubleshooting: [docs/GUIDE.md](docs/GUIDE.md).

## Run it (Windows, step by step)

1. Install **Node.js 20 or newer** (the "LTS" version) from <https://nodejs.org>. Open a new PowerShell window and check with `node -v`.
2. Get the code: click **Code → Download ZIP** on GitHub and unzip it (or run `git clone <this repository>`).
3. In PowerShell go into the folder (`cd couch-console`) and run:
   ```
   npm install
   npm start
   ```
   If Windows asks whether Node.js may use the network, choose **Allow** (private networks).
4. Open **http://localhost:3000** in Chrome or Edge, press **F11** for full screen and click the page once so the browser may play sound.
5. A QR code appears. Scan it with a phone on the **same Wi-Fi**, type a name, press **Play**, then **Tap to start**.

macOS and Linux work the same way (`node -v`, `npm install`, `npm start`).

**Secure link for the phone sensors.** Tilt, haptics and the camera only work on `https` pages. Easiest: `npm run tunnel` starts the console plus a free [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) tunnel (it prints how to install cloudflared if you lack it). For your own Wi-Fi without a tunnel, `npm run certs` (needs [mkcert](https://github.com/FiloSottile/mkcert)); both are explained in [docs/GUIDE.md](docs/GUIDE.md). No phone at all? Press **No phone? Use mouse & keyboard** on the QR screen.

## Optional config (.env)

Everything works without any setting. To change something, copy `.env.example` to `.env` (in the project folder; it is never committed to git) and fill in what you want:

| Setting | What it does |
|---|---|
| `YOUTUBE_API_KEY` | Turns on **YouTube search** in the Video and Music channels. Without it you can still paste YouTube links; only the search box is off (with a friendly hint). |
| `PORT`, `HTTPS_PORT` | The ports (default 3000 and 3443). |
| `LAN_IP` | The Wi-Fi address for the QR code, if the wrong one is picked. |
| `PUBLIC_URL` | A public https link that reaches the console (`npm run tunnel` sets it for you). |
| `DATA_DIR` | Where photos, slides and party settings are saved (default `data/`). |

## How it works

```mermaid
flowchart LR
  subgraph Phone["Phone (remote.html)"]
    P1["D-pad · pointer · tilt · kart pad · camera"]
  end
  subgraph Server["Node server (Express + Socket.IO)"]
    R["Rooms and players<br/>relays input, no game logic"]
    F["Photos · music · slides · news · QR codes"]
  end
  subgraph TV["Laptop / TV (console.html)"]
    M["Home menu and pointer layer"]
    G["Games and apps<br/>(ES modules, three.js, GSAP, PixiJS)"]
  end
  P1 -- "Socket.IO events" --> R
  R -- "input, one room per console" --> M
  M --> G
  F <--> G
  F <--> P1
```

The server only pairs phones with a console and relays input; every game runs in the browser on the TV page. A game is a `<name>.js` module plus a `<name>.game.json` in `public/games/` or `public/apps/`, and the menu finds it by itself. There is no framework and no build step: plain HTML, CSS and JavaScript ES modules, with the libraries served from `node_modules`.

### Architecture notes

- **Rooms.** `server/index.js` (Express + Socket.IO) keeps one *room* per console: the TV page creates it and gets a 4-letter code and a QR; phones join with `remote:join`. The server relays small messages (`input:*`, `pg:up`, `pg:down`); it keeps **no game state**, so any game can be added without touching it. Phones send inputs, never state, at a low rate (about 20 per second), which keeps Wi-Fi lag small. A phone that drops rejoins its seat on reconnect.
- **The mini-game contract.** A Party Mode game is a small ES module (`public/games/party-mode/minis/<id>.js`): `meta`, `init(players, host)`, `update(dt)`, `render()`, `onInput(player, msg)`, `result()`, `isOver()`. `result()` returns a 0 to 100 score per player; `session.js` (a plain state machine) turns scores into points, comeback bonuses and awards. `tests/party-mode.test.mjs` runs **every** registered game with pretend phones until it ends and checks the contract, so adding a game is one file and one line in `registry.js`.
- **One phone shell.** `public/phone/pm-pad.js` becomes whatever the TV's current game asks for (`stick`, `tilt`, `tap`, `pad`, `buttons`, `text`, `draw`, `card`...).
- **Everything is made in code.** Toon materials, outlines, canvas-drawn felt, wood and cardboard textures, tilt-shift and grain (`public/shared/toybox.js`), the tracks (splines swept into road meshes, scenery scattered by biome rules), karts and pilots, the sound effects and the music loops (a Web Audio step sequencer, `public/shared/synth.js`). Nothing is downloaded except a few CC0 props, all listed in [CREDITS.md](CREDITS.md).
- **Quality and speed.** The racer starts at High quality and steps down by itself (effects first, resolution last) when the laptop cannot hold 50 fps; press F3 on the TV for the live readout (the numbers from a headless browser are software-rendered and mean nothing: measure on your laptop).
- **Tests.** `npm test` runs about 300 checks in a few minutes: physics and item rules, scoring and the whole mini-game contract, a static check that no file imports a name another file stopped exporting, and Playwright runs of the home screen, the phones, a whole game night (also with virtual phones) and the guest page.

## Project structure

**Tech stack:** Node.js 20, Express 5, Socket.IO 4 · three.js, postprocessing, three.quarks (3D) · GSAP, PixiJS (motion, 2D effects) · Howler (sound) · MediaPipe (camera games, runs in the browser) · pdf.js (slides) · `node:test` and Playwright (tests).

## Tests

```
npm test
```

Runs about 250 tests: rules and logic as unit tests, plus end-to-end tests that drive a real browser with fake phones (home screen, pairing, party games, camera games, kart pad, theme, pointer sweep). The end-to-end tests are skipped if Playwright's browser is not installed (`npx playwright install chromium`).

## Project layout

```
server/        the Node server (index.js) and its features: people, photos, music, slides, news, saved data, .env reading
public/
  console.html, remote.html   the laptop (TV) page and the phone page
  console/     laptop code: home menu and background, settings, pointer layer, sound, party, slides
  phone/       phone code: remote pad, kart pad, haptics, photo booth, party games
  games/       one file per game (+ a .game.json); turbo-karts/ is the racer, party-mode/ the game night and its mini-games
  apps/        the apps in the dock: News, Photos, Music, Present, Weather, Video, Party Timer
  shared/      what both sides use: socket events, theme, the picture viewer, avatars
  css/         design tokens (theme.css), shared components, one file per area
  assets/      models, icons, sounds, and home/ (the home screen's background pictures)
scripts/       tunnel, make-certs, run-tests, and the screenshot, art and speed-check tools
tests/         automatic tests (npm test)
docs/          GUIDE.md (every game and setting), screenshots/, dev/ (design notes and plans)
```

## Honest limits

- It is a home project, not a product: no accounts, no internet play, and the server trusts everyone on the same Wi-Fi.
- Phone motion, haptics and the camera need an `https` link (tunnel or local certificate). Haptics work on Android only.
- 3D speed depends on the laptop's graphics card. Turbo Karts lowers its own picture quality when it cannot keep up (F3 shows the numbers); split screen with 4 players is the heaviest.
- News and weather need internet. They were tested with sample data; the live feeds may change.
- The camera games and Photo Booth run entirely in the browser; nothing is recorded or sent.

## Credits and license

Code: MIT, see [LICENSE](LICENSE). Free assets and libraries: Kenney (car and racing kits, sounds), Quaternius (pirate kit), KayKit (one model), Poly Haven (a road texture), Google MediaPipe, three.js, GSAP, PixiJS, Howler, pdf.js, Socket.IO and Express. The kart rules are a port of [the upstream MIT project](https://github.com/pattssun/the upstream MIT project) (MIT). News headlines come from the free public feeds of BBC News, DW and Tagesschau (headline, summary and link only); Today in History is from Wikipedia (CC BY-SA). All names, pilots, karts and art are original or CC0.
Full list with licenses: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
