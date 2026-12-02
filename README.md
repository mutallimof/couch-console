# Couch Console

A game console that runs in your web browser, and your **phone is the controller**.
Your laptop (or a TV connected to it) shows the home menu and the games; everybody joins by scanning one QR code. No app, no account, no cloud: it all stays on your own Wi-Fi.

| Home (light) | Home (dark) |
|---|---|
| ![Home, light theme](docs/screenshots/home-light.jpg) | ![Home, dark theme](docs/screenshots/home-dark.jpg) |

| Turbo Karts | Party Games | The phone |
|---|---|---|
| ![Turbo Karts race](docs/screenshots/kart-race.jpg) | ![Quick Draw lobby](docs/screenshots/party-lobby.jpg) | ![Phone remote](docs/screenshots/phone-remote.jpg) |

## What is in it

- **Play (game night):** five to eight one-minute mini-games behind one lobby, one vote screen and one scoreboard. Vote for each game on your phone; the last player gets a one-round **Double Dip** comeback bonus; the end screen gives every player an award. Games: *Bumper Blobs*, *Paint Rush*, *Quick Draw*, *Hot Potato*, *Beat Tap*, *Air Hockey*, *Juicy Slash*, *Bowling*, *Odd One Out*, *Sketch & Bluff*, *Quiz Rush* (add your own questions in `public/games/party-mode/my-questions.json`), co-op *Kitchen Panic*, and two optional **camera rounds** (*Mirror Match*, *Party Workout*). Your phone becomes a stick, a tilt pad, a tap pad, a drawing canvas, answer buttons or a private word card, whatever the current game needs.
- **Race:** *Turbo Karts*, six original tracks with one gimmick each (*Felt Meadow*, *Biscuit Bay*, *Lantern Hollow*, *Cardboard City*, *Marble Mill*, *Cloud Kitchen*), 8 helmeted pilots, toy karts, three-tier drift boosts, six items that each have a counter (*Boost Berry*, *Spark Rocket*, *Oil Slick*, *Bubble Shield*, *Magnet Hook*, *Comet Warning*), slipstreaming, cups and a split screen for up to 4 players. The look is **Toybox**: a handmade toy diorama made from code, with toon lighting, outlines, tilt-shift and film grain.
- **Party (single games):** every game on its own, with the old Party Games (*Quick Draw*, *Hot Potato*), the arcade (*Air Hockey*, *Bowling*, *Juicy Slash* with Easy / Normal / Hard) and the camera games (*Mirror Match*, *Party Workout*).
- **Apps in the dock:** Photos (a shared album; guests add photos by QR), Music (a fair YouTube queue), Present (slides from your phone), Photo Booth, News, Weather, Video and the Party Timer.
- One look everywhere, in two moods: **Toybox Day** (warm light) and **Movie Night** (the same look, dimmed). 1 to 4 players plus unlimited guests. Every screen works with the phone's D-pad **and** with the pointer, and with a keyboard and mouse if you have no phone.

**Try it in 60 seconds, no phone needed:** `npm install`, then `npm run demo`, open the link it prints, click **No phone? Use mouse & keyboard**, press Enter on the big **Play** card and Enter again. Three virtual phones join and play a game night by themselves.

All the details (controls for every game, settings, debug tools) are in [docs/GUIDE.md](docs/GUIDE.md).

## Requirements

- A laptop or desktop with **Windows, macOS or Linux** and a modern browser (Chrome, Edge or Firefox; Chrome gives the best 3D speed).
- **[Node.js](https://nodejs.org) 20 or newer** (the "LTS" download). Check with `node -v`.
- Phones on the **same Wi-Fi** (or any phone, if you use the tunnel). No app, no account.
- Optional: [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) for the https tunnel (`npm run tunnel` tells you how to install it).

## Quick start

```
git clone <this repository>
cd couch-console
npm install
npm start
```

Then open **http://localhost:3000** on the laptop, press **F11** for full screen and click the page once so the browser may play sound. A QR code shows on the screen; to use it with phones, read the next part.

## Joining with phones

1. Scan the **QR code** on the screen with the phone camera (or open `/remote.html` on the phone and type the 4-letter room code).
2. Type a name and press **Play** (you get a controller, P1 to P4) or **Just join** (a guest: Photos, Music and Present, no controller). Making your own look is optional.
3. Tap **Tap to start**. On an iPhone, allow motion access when it asks.

Phones only give out their motion sensors, the camera and the laser pointer on **secure (`https://`) pages**, so the QR code must point to an https address. Pick one:

- **The tunnel (easiest, works anywhere):** `npm run tunnel`. It starts the console and a free cloudflared tunnel together, and the QR code then sends phones to the `https://…trycloudflare.com` link. If cloudflared is not installed it prints the install step for your system.
- **Your own Wi-Fi (faster, one-time setup):** `npm run certs` makes a local certificate (needs [mkcert](https://github.com/FiloSottile/mkcert)), install it on each phone once, then use the `https://` address `npm start` prints. Step by step in [docs/GUIDE.md](docs/GUIDE.md).

No phone? On the QR screen choose **No phone? Use mouse & keyboard** (arrow keys, Enter = A, Esc = B, H = Home, mouse = pointer).

## Optional config (.env)

Everything works without any setting. To change something, copy `.env.example` to `.env` (in the project folder; it is never committed to git) and fill in what you want:

| Setting | What it does |
|---|---|
| `YOUTUBE_API_KEY` | Turns on **YouTube search** in the Video and Music channels. Without it you can still paste YouTube links; only the search box is off (with a friendly hint). |
| `PORT`, `HTTPS_PORT` | The ports (default 3000 and 3443). |
| `LAN_IP` | The Wi-Fi address for the QR code, if the wrong one is picked. |
| `PUBLIC_URL` | A public https link that reaches the console (`npm run tunnel` sets it for you). |
| `DATA_DIR` | Where photos, slides and party settings are saved (default `data/`). |

## How it works (architecture)

- **Rooms.** `server/index.js` (Express + Socket.IO) keeps one *room* per console: the TV page creates it and gets a 4-letter code and a QR; phones join with `remote:join`. The server relays small messages (`input:*`, `pg:up`, `pg:down`); it keeps **no game state**, so any game can be added without touching it. Phones send inputs, never state, at a low rate (about 20 per second), which keeps Wi-Fi lag small. A phone that drops rejoins its seat on reconnect.
- **The mini-game contract.** A Party Mode game is a small ES module (`public/games/party-mode/minis/<id>.js`): `meta`, `init(players, host)`, `update(dt)`, `render()`, `onInput(player, msg)`, `result()`, `isOver()`. `result()` returns a 0 to 100 score per player; `session.js` (a plain state machine) turns scores into points, comeback bonuses and awards. `tests/party-mode.test.mjs` runs **every** registered game with pretend phones until it ends and checks the contract, so adding a game is one file and one line in `registry.js`.
- **One phone shell.** `public/phone/pm-pad.js` becomes whatever the TV's current game asks for (`stick`, `tilt`, `tap`, `pad`, `buttons`, `text`, `draw`, `card`...).
- **Everything is made in code.** Toon materials, outlines, canvas-drawn felt, wood and cardboard textures, tilt-shift and grain (`public/shared/toybox.js`), the tracks (splines swept into road meshes, scenery scattered by biome rules), karts and pilots, the sound effects and the music loops (a Web Audio step sequencer, `public/shared/synth.js`). Nothing is downloaded except a few CC0 props, all listed in [CREDITS.md](CREDITS.md).
- **Quality and speed.** The racer starts at High quality and steps down by itself (effects first, resolution last) when the laptop cannot hold 50 fps; press F3 on the TV for the live readout (the numbers from a headless browser are software-rendered and mean nothing: measure on your laptop).
- **Tests.** `npm test` runs about 300 checks in a few minutes: physics and item rules, scoring and the whole mini-game contract, a static check that no file imports a name another file stopped exporting, and Playwright runs of the home screen, the phones, a whole game night (also with virtual phones) and the guest page.

## Project structure

```
server/        the Node server (index.js) and its features: people, photos, music, slides, news, saved data, .env reading
public/
  console.html, remote.html   the laptop (TV) page and the phone page
  console/     laptop code: menu, settings, pointer layer, sound, party, slides
  phone/       phone code: remote pad, kart pad, haptics, photo booth, party games
  games/       one file per game (+ a .game.json); turbo-karts/ is the racer, party-mode/ the game night and its mini-games
  apps/        the apps in the dock: News, Photos, Music, Present, Weather, Video, Party Timer
  shared/      what both sides use: socket events, theme, the picture viewer, avatars
  css/         design tokens (theme.css), shared components, one file per area
  assets/      models, icons, sounds
scripts/       tunnel, make-certs, run-tests, render-icons, screenshot and speed-check tools
tests/         automatic tests (npm test)
docs/          the guide, screenshots, and a test checklist
```

A game is a `<name>.js` plus a `<name>.game.json` in `public/games/` (or `public/apps/`); the menu finds it by itself. `npm test` runs the unit tests and, if [Playwright](https://playwright.dev) is installed (`npm install` adds it), the end-to-end tests that drive a real browser with two fake phones.

## Troubleshooting

- **The phone cannot connect / the page does not open.** The phone must be on the **same Wi-Fi** as the laptop (guest or "client isolation" networks block it), or use `npm run tunnel`. Check the address under the QR code: `localhost` only works on the laptop itself. On Windows the firewall may ask to allow Node.js: choose **Allow** (private networks).
- **The wrong address is in the QR code** (a virtual adapter, a VPN). Set `LAN_IP=192.168.x.y` in `.env` (the real Wi-Fi address; `npm start` lists every network it sees).
- **"Motion needs a secure page" / the tilt does nothing.** You opened an `http://` address. Use the tunnel or the local certificate (see above). On iPhone: Settings → Apps → Safari → Clear History and Website Data, then reload, to be asked for motion access again.
- **Camera (Photo Booth) does not start.** The browser must be allowed to use the camera: click the camera icon in the address bar and choose **Allow**. It needs `http://localhost` or an https address. The camera is only on while the Photo Booth is open.
- **No sound.** Click the laptop page once (browsers block sound until you do) and check Settings → Sound.
- **Turbo Karts is slow or stutters.** Press F3 for the speed readout. Turn **Cartoon look** and **Soft shadows** off in Settings. The game lowers its own picture quality when it cannot keep up; split screen with 3 to 4 players uses a smaller picture on purpose. Make sure the browser uses your graphics card (Chrome: Settings → System → "Use graphics acceleration").
- **`npm install` fails.** Check `node -v` (20 or newer). Delete the `node_modules` folder and run it again.

## Credits

Free assets and libraries: Kenney (car and racing kits, sounds), Quaternius (pirate kit), KayKit (one knight, for the home icon), Poly Haven (a road texture), Google MediaPipe (face tracking), three.js, GSAP, PixiJS, Howler, pdf.js, socket.io and Express. News headlines and photos come from the free public feeds of BBC News, DW and Tagesschau (headline, summary and link only); Today in History is from Wikipedia (CC BY-SA). The kart rules are a port of [OpenWii](https://github.com/pattssun/OpenWii) (MIT). Pilots, karts and everything else are original, and nothing here uses Nintendo assets.
Full list with licenses: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
