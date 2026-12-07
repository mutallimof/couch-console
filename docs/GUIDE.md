# Couch Console: the full guide

Everything the README leaves out: every game, party mode, settings, the local HTTPS setup and YouTube search. For a quick start see the [README](../README.md).

## What you need (one-time setup)

1. **Node.js 20 or newer.** Download the "LTS" version from <https://nodejs.org>.
   Check it in a terminal:
   ```
   node -v
   ```
   You should see something like `v20.x.x` or higher.

2. **cloudflared.** This creates a temporary public `https://` link to your laptop.
   Phones only allow motion sensors on `https://` pages, so you need this.
   - **macOS** (with [Homebrew](https://brew.sh)): `brew install cloudflared`
   - **Windows**: `winget install --id Cloudflare.cloudflared`
   - **Linux**: see <https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/>

   Then **close your terminal and open a new one**, because a terminal that was already open won't find the newly installed command. Check it:
   ```
   cloudflared --version
   ```

3. **Install the project's packages.** In a terminal, inside the `couch-console` folder, run:
   ```
   npm install
   ```
   This downloads the libraries listed in `package.json` into a `node_modules` folder. You only need to do this once (and again if `package.json` changes).

---


## Party mode (everyone joins with one QR code)

Scan the QR code on the TV with any phone. The first time, the phone asks for your **name** and an **emoji**, then you choose:

- **🎮 Play**: you get a player slot (P1-P4, with a controller) and the **Remote** tab, plus **Photos**, **Music** and **Present**.
- **👀 Just join**: you are a **guest** (no limit, 200 at most): you get Photos, Music and Present but no controller. Later, tap your name at the top → **Join as player** if a slot is free, or **Leave my player slot**. The same sheet has **Invite someone**, which shows a QR code on your phone so the next person can scan it.

The TV shows who joins ("🦊 Ana joined") and keeps a small QR code in the top strip of the home screen. **The home screen:** the picture behind everything follows the focused item. The big featured game (Turbo Karts, with your best race time) is the hero; below it one row of **Games** (a **Continue** tile for the last game you played, then the **Arcade**, **Party Games** and **Camera** folders) and a smaller row of **Apps** (Weather, Timer, News, Music, Photos, Present, Video, Settings). Open a folder with A, go back with B, HOME or the Back tile. Folders are made from each game's `.game.json` (`"folder": "arcade"`) and `public/console/folders.json`. The pictures are screenshots of the real games, made by `scripts/home-art.mjs` (listed in `public/assets/home/index.json`).

**Settings → Party:** name the party, start a new one, ask for approval before photos appear, set the photo storage limit, or **End party & delete data** (asks three times). Everything is saved on this laptop in the `data/` folder (not uploaded anywhere, and not in git).

## How to run it

You need **two terminal windows**, both opened in the `couch-console` folder.

**Terminal 1: start the server**
```
npm start
```
Leave it running. (While developing, `npm run dev` restarts the server automatically whenever you save a file.)

**Terminal 2: start the https tunnel** (skip this if you did the *Local setup* below). The easy way, which starts the console and the tunnel together (use it *instead of* Terminal 1):
```
npm run tunnel
```
After a few seconds it prints a link like `https://something-random.trycloudflare.com`, and the QR code on the console screen sends phones there. (By hand it is `cloudflared tunnel --url http://localhost:3000`.)

**Then:**
1. Open that `https://…trycloudflare.com` link **on your laptop**.
2. Scan the QR code on the laptop screen with your phone's camera.
3. The phone shows a big **P1** badge, and the laptop shows **P1 Connected**.
4. On the phone, tap **Tap to start**. On iPhone, tap **Allow** when it asks about motion.
5. Point the phone at the laptop screen and turn and tilt it to move your cursor. Hold it however feels natural (flat, upright like a TV remote, or sideways): there's no calibration, the console learns how your phone's sensors work during the first few seconds of moving it.
6. Press **Recenter** any time to put the cursor back in the middle. Small drift fixes itself whenever you hold the phone still for a moment.

7. **Click the laptop page once** with your mouse or touchpad. Browsers block sound until you do. Press **F11** for full screen.

### Playing with 2 to 4 phones
- Every phone scans the **same QR code**. The first phone is **P1 (blue)**, then **P2 (red)**, **P3 (green)** and **P4 (yellow)**.
- While you're in the menu, a small QR code in the bottom-right corner lets more phones join.
- **P1 controls the menu** (the ring around the selected tile is in P1's color). Other players' cursors show, but only P1 can open and close things.
- **Play (game night)** takes 2 to 4 phones; Air Hockey takes 2, the other single games up to 4. The others can watch.
- **Phone sounds:** when something happens to you in a game (a hit, a pop, a crash), your own phone plays a little sound, and vibrates on Android. Turn it off in Settings.
- If a phone disconnects during a game, the game pauses. Scan the QR code again within 30 seconds to get the same player number back, or press **B** to quit.
- No second phone? Open the `…/remote.html` link in another browser window on the laptop and type the room code. It shows a touchpad you can drag with your mouse.

### Using the console
| Phone button | What it does |
|---|---|
| Point + **A** | open the tile you're pointing at |
| **D-pad** | move between tiles |
| **B** | go back |
| **HOME** | return to the menu from anywhere |

- **Play (game night):** the big card on the home screen. 2 to 4 phones; P1 (or any phone with Start) starts. **◀ ▶** (or − / + on the phone) sets 5 to 8 games, **▲ ▼** switches the *Camera rounds* (off by default: they need the laptop's webcam). Each round: the three games to vote on appear on the TV and on every phone (D-pad on the TV also votes for P1); a 3-second explanation with a countdown; the game (about a minute); an animated scoreboard. **Points:** 1st 5, 2nd 3, 3rd 2, the rest 1. The player in last place (4 or more points behind) gets **Double Dip**: their next round's points count twice. At the end everybody gets at least one award (*Round king*, *Comeback kid*, *Best bluffer*...). **A** = skip a waiting screen, **B** twice = leave.
  - **Bumper Blobs** (tilt to push, last blob on the shrinking ring) · **Paint Rush** (thumb stick, most floor tiles) · **Quick Draw** (wait for DRAW!, tap) · **Hot Potato** (tap the red button to throw the bomb) · **Beat Tap** (tap to the beat of the synthesised music) · **Air Hockey** (slide a finger, first to 5) · **Juicy Slash** (swipe on your phone to slice fruit, not bombs) · **Bowling** (tap to lock the aim, tap again for power) · **Odd One Out** (secret word, type a clue, vote for the odd one) · **Sketch & Bluff** (draw a secret prompt, invent fake titles, find the real one) · **Quiz Rush** (ten questions; your own go in `public/games/party-mode/my-questions.json` as `{ "q": "...", "a": "right", "wrong": ["x", "y", "z"] }`) · **Kitchen Panic** (co-op: fetch, chop, toast, plate and serve; one shared score) · **Mirror Match** and **Party Workout** (camera rounds).
  - **No phone, or want to watch?** `npm run demo` (or add `?demo=3` to the console link) makes 3 virtual phones join and play by themselves.
- **Turbo Karts:** a bright toy-box kart race (3 laps, 8 racers) on a close port of the upstream project's kart engine (MIT): tight handling, **three drift boost levels**, a rocket start, item boxes, coins and computer drivers. The first menu offers a **Single Race** or a **cup** (Toy Cup: Felt Meadow, Biscuit Bay, Lantern Hollow; Playroom Cup: Cardboard City, Marble Mill, Cloud Kitchen; three races each, points for every place, a trophy at the end). Each of the six **tracks** has one gimmick: Felt Meadow a wide road and a shortcut, Biscuit Bay ramps and a chain of boost pads over the water, Lantern Hollow tight bends lit by lanterns, Cardboard City a bridge shortcut and a rolling box, Marble Mill a marble that rolls across the track on a timer, Cloud Kitchen long boosts and a sideways wind. Then each player picks one of 8 **helmeted pilots** and one of 4 **toy karts** (D-pad or pointer, A = confirm, B = back) in a little 3D showroom, and P1 picks a **track**. Kart stats (speed, acceleration, handling) change the driving a little. **2, 3 or 4 players** play on a **split screen** (each on their own phone; the picture gets a little smaller with more players to keep it smooth). **Items** (all have a counter): *Boost Berry* (a speed burst), *Spark Rocket* (a straight shot; hop over it with a drift-hop), *Oil Slick* (dropped behind you; hop over it), *Bubble Shield* (absorbs one hit; pops if you ram a wall), *Magnet Hook* (pulls you toward the kart ahead; tap BRAKE to let go) and *Comet Warning* (hits the leader after a 1.5 s warning; a shield or a boost at the moment of impact saves you). Last place gets stronger items. **Slipstream:** drive right behind a rival for a moment and you get a small boost. Off-road costs 40% of your speed. **Coins** raise your top speed. Your phone turns into a **kart controller**: hold it sideways, ◀ LEFT / ▶ RIGHT to steer (or tilt), GAS, DRIFT, ITEM, BRAKE. If the game stutters: F3 shows the speed; Settings → Cartoon look / Soft shadows off; `?debug=1` on the console link opens the tuning panel (grip, drift pull, boost length, camera, effects; F4 toggles it); the game also lowers its own quality step by step when it cannot keep up.
  - **Left thumb, ◀ LEFT and ▶ RIGHT:** two big buttons. Hold one and the kart turns, smoothly building up to a full turn; a quick tap is a small correction. Let go and it drives straight. You can slide your thumb from one to the other without lifting it.
  - **Rotation lock on?** No problem: if the page stays upright while you hold the phone sideways, the pad turns itself sideways. If it's upside down for you, press **Flip ↻**.
  - **Right thumb, four buttons:** **GAS** (bottom right), **DRIFT** next to it, **ITEM** and **BRAKE** above. Slide your thumb from one to the next without lifting it. Holding **DRIFT** or **ITEM** keeps accelerating, so you can move off GAS.
  - **Drift:** hold DRIFT while turning at speed (the kart does a little hop), then let go for a **mini-turbo** (blue sparks = small boost, orange = big boost). Braking ends a drift with no turbo.
  - **Switches at the top:** **Tilt steering** (turn the phone like a wheel instead of using the LEFT / RIGHT buttons, with a Recenter button) and **Auto-gas** (always accelerating). The phone remembers them.
  - **Glide ramps:** a blue pad with white chevrons across the road, between two glowing posts. Drive over it at speed and a glider opens: you float down slowly, steering freely, and the glider follows the road's bends.
  - **Shortcuts (Cloud Kitchen):** some glide ramps are narrow and sit on one side of the road, with orange posts. Steer onto one and you glide straight across a gap (follow the glowing hoops) and land further along the lap, skipping a long loop of road. The minimap shows shortcuts as dashed lines. Some computer racers dare to take them too.
  - **Drifting:** sparks fly from the rear wheels and change color as the drift charges: **blue**, then **orange**, then **purple**. Let go of DRIFT for a mini-turbo; purple gives the longest one.
  - **Tricks:** tap **DRIFT** while in the air (off a glide ramp or any jump) for a barrel roll. Land it for a short boost ("Trick!").
  - Orange arrows on the road are boost pads. With 2 phones choose **Versus** (split screen), **Co-op** (your team's points vs the 2 best computer karts) or **Solo**. Keyboard mode: arrows steer, Enter/Space = gas, R or Shift = drift, U = item, Esc = brake.
- **Air Hockey:** your mallet follows your pointer on your half of a 3D table. Knock the puck into the other goal; first to 7 wins. **Versus** (P1 left, P2 right) or **Solo** against the computer.
- **Bowling:** point left/right to aim, then **hold B and swing your phone** like you're bowling. A harder swing throws faster, and tilting the phone sideways curves the ball. Can't get swings to work? Press **A** for a medium, straight throw. 10 frames with real bowling scoring (strikes and spares); with 2 phones you take turns.
- **Juicy Slash** (ported from the upstream project's fruit game): fruit flies up a wooden wall; point your phone and **swing** to slice it, up to 4 blades at once with different colors. Slice 3+ in one swing for a combo; **bombs end the run**, and missing three fruit does too. A = start / play again, B = menu.
- **Photo Booth (Camera folder):** the laptop's webcam as a big mirror with original frames and face stickers (hats, glasses, crowns) that follow up to 4 faces. **◀ ▶** frame, **▲ ▼** sticker, **A** takes a photo after a 3-2-1; the photo goes to the Photos wall as "Photo Booth". Phones get a shutter button and a frame / sticker picker. Everything stays on this laptop and the camera is switched off the moment you leave. If there is no camera, the screen says so.
- **Party (folder):** every single game; two of them are phone games where **every phone is the controller** (the phone buzzes, flashes and measures its own moves).
  - **Quick Draw:** 2-4 players, best of 5. Point your phone at the floor (the holster). When the TV says **DRAW!**, raise the phone and tap. Each phone measures its own reaction time. Fire early and you are out for the round.
  - **Hot Potato:** the bomb sits on one phone with a hidden fuse. Solve the little task (swipe, tap the dots, tap the red one) in about 1.5 seconds, then swing the phone to throw it. Holding it at the bang costs a heart; 3 hearts each. Or choose **One phone is the bomb**: pass a real phone around the room and the TV tallies who is out.
  In every lobby the rules are three lines, each phone presses **I'm ready** (or P1 presses **A**), and the results screen offers **A = play again**.
- **Photos (the party album):** everybody adds photos from their phone (**Photos** tab → **＋ Add photos**). Photos are made smaller and their location data is removed on the phone before they are sent. They show up live on the TV. The TV starts as a calm **wall** (a new photo jumps the queue); **PLUS** shows all photos in a grid, **A** opens one full screen, **MINUS** hides one for everyone (it asks first). On a phone: tap a photo to see it, swipe, pinch to zoom, **Save** (on an iPhone choose "Save Image"), **Select → Save selected**, or **Download all photos (ZIP)**. In Settings → Party you can ask for approval before photos appear. Pictures you put in the `photos` folder on the laptop also appear (marked Laptop). Everything stays on your laptop in `data/`, never on GitHub.
- **Music (the party queue):** on a phone open **Music → ＋ Add** and paste a YouTube link (in the YouTube app: Share → Copy link). The songs play on the TV in a **fair order**: everyone gets a turn (round-robin), each person can have 3 songs waiting, 👍 moves a song up inside its round, and enough **skip votes** (2, or 40% of the people there) skip the current song. A video that YouTube does not allow on other sites is refused with a clear message. The music keeps playing in a small card in the corner of the TV (YouTube requires it to stay visible) and pauses while a game is open (Settings → Party → Pause music in games). On the TV Music screen, P1 can pause (A), skip (PLUS), remove (MINUS) and re-order (◀ ▶). The first time, click the TV page once so the browser may play sound. You need the internet for this (the video comes from YouTube).
- **Present (slides from your phone):** on a phone open **Present → ＋ Upload slides** and choose a **PDF** (or several pictures, which you can put in order and name). PowerPoint, Keynote and Google Slides files cannot be shown by a browser: the phone tells you the export steps (PowerPoint: File → Export → PDF · Keynote: File → Export To → PDF · Google Slides: File → Download → PDF). You can also drop a PDF onto the TV's Present screen. Tap **▶** on a deck and your phone becomes the remote: big **Prev / Next** buttons (or swipe), the current and next slide, a timer, **Hold for laser** (a red dot on the TV that follows your phone; the first time it asks for motion access), **Black screen**, and notes for each slide. Only one person presents at a time (the host can take over). On the laptop, the arrow keys, PageUp/PageDown, Space and a USB clicker turn pages, **B** blanks the screen and **Esc** or **HOME** ends the show. Slides are drawn in the browser with pdf.js, so a PDF with unusual fonts may look slightly different from your computer.
- **Weather:** today's weather and the next days (needs internet). ◀ ▶ changes the city. "My location" asks the laptop's browser for permission once. + / − switches between °C and °F, and A refreshes.
- **Video:** plays YouTube videos (needs internet). The list comes from `videos.txt` in the `couch-console` folder. Copy `videos.example.txt` to `videos.txt` and put one `Title | YouTube link` per line. While watching: A = play/pause, ◀ ▶ = back/forward 10 s, + / − = volume, ▲ ▼ = previous/next video, B = back to the list. If a video doesn't start, click the laptop page once (browsers block autoplay with sound) and press A.
- **Party Timer:** works without internet. Preset chips (30 s, 1, 2, 5, 10 min) for turn timers. ◀ ▶ switches between a big **Clock**, a **Timer** and a **Stopwatch**. Timer: ▲ ▼ = ±1 minute, + / − = ±10 seconds, A = start/pause, − = reset once started. When time is up the screen flashes, it chimes and every phone buzzes (A stops it). Stopwatch: A = start/pause, + = lap, − = reset. The timer keeps running if you go back to the menu.
- **News:** a little TV news channel with live headlines and photos from free public feeds (BBC News, DW, Tagesschau; needs internet, no account). The big photo, headline and a short summary change every few seconds, a ticker runs along the bottom, and a **QR code** opens the full story on your phone. ◀ ▶ = previous / next story, ▲ = the tabs (Top, World, Business, Tech, Science, Health, Sport, Culture, Today in History; then ◀ ▶ change the tab), A = pause. **Settings → News** chooses the sources and the language (English / Deutsch). Offline it says so calmly and shows the last headlines it kept. **Today in History** (the last tab) is what happened on today's date, from Wikipedia: ▲ ▼ = browse, ◀ ▶ = previous / next day, + / − = Highlights / Events / Born today / Holidays, A = a random one.
- **Mirror Match and Party Workout** (Camera folder): the laptop's webcam sees up to 4 people (body tracking runs in the browser; nothing is recorded or sent; the camera is off when you leave). *Mirror Match*: the TV shows a pose, everybody copies it, 5 rounds, a score each and a leaderboard. *Party Workout*: squats, jumping jacks, arm circles and high knees, 25 seconds each; the camera counts every person's moves. Stand back so the camera sees you from the head to the knees. A = start, B = back.
- **Settings:** theme (Toybox Day or Movie Night, the same look dimmed; the phones follow), pointer speed (1 to 10), sound on/off, phone sounds on/off, **Steady cursor** (turn it On if the cursor wanders or shakes: it then follows only the phone's own orientation and ignores the gyro. You can also press **G** on the laptop to flip it while testing), and **Show QR code** to connect a phone again.

If the phone can't use motion sensors, or you tapped "Don't Allow", it shows a **touchpad** instead. Drag on it to move the cursor.
On iPhone, to get the motion question again: Settings → Apps → Safari → Clear History and Website Data, then reload the page.

No camera handy? Open `https://…trycloudflare.com/remote.html` on the phone and type the 4-letter room code shown on the laptop.

**No phone at all?** Click **No phone? Use mouse & keyboard** on the QR screen. You play as P1:

| Mouse / key | Does |
|---|---|
| Move the mouse | pointer |
| Left click, Enter or Space | **A** |
| Right click, Esc or Backspace | **B** |
| Arrow keys | D-pad (in Turbo Karts ◀ ▶ steer) |
| H | HOME (back to the menu) |
| + / − | PLUS / MINUS |
| U | ITEM in Turbo Karts |

When a phone joins, it takes over as P1.

**Boot animation:** a short intro (about 3 seconds) plays when the console page opens: the Couch Console logo, a TV with a couch inside whose four cushions are the player colors, draws itself and lights up. Click, press any key or press any phone button to skip it. To turn it off completely, add `?noboot=1` to the laptop link.

**Debug mode:** on the laptop press **F3**, or turn on **Settings → Debug readout**. (A `?debug` in the laptop link no longer turns it on.) On the phone, add `&debug=1` to the end of its link (it is not remembered: a refresh or a new scan turns it off). You'll see live sensor numbers, messages per second and ping times.
On the laptop, the debug box shows how many frames per second the laptop draws (below about 50 means it's struggling), each phone's motion messages per second and what the pointer has learned about the phone (`learning…` at first, then a line like `x←x+1.00 y←y+1.00 z←z+1.00` once it trusts the gyroscope). Press **L** on the laptop keyboard to switch the cursor prediction off and on, to compare how it feels.

**Turbo Karts looks:** every track is a stylized world built in code (sky, clouds, hills, props), with kart dust, skid marks, a speed-based camera and a glow on bright things (boost flames, drift sparks, neon). If your laptop can't keep up, the glow effects switch themselves off. To force them, add `?fx=on` or `?fx=off` to the laptop link, for example `…/console.html?fx=off`. Press **F4** in a race for the tuning panel.

**Cartoon look and soft shadows (Settings):** Turbo Karts has a *cartoon look* (dark outlines, stepped light, bolder colors, a glowing rim on karts) and *soft shadows* (ambient occlusion). Both are **On** by default; turn them **Off** in Settings if it runs slowly.

**Phone says "Motion needs a secure page"?** The phone opened a plain `http://` link, and browsers only allow motion sensors on secure (`https://`) pages. The message on the phone says what to do; tap it to close it. Meanwhile you can use the touchpad on the phone.

**Good to know**
- Refreshing the phone page keeps you as P1.
- If you close the phone page, the laptop shows P1 as "Waiting…". For 30 seconds that slot is saved for the same phone, so another phone can't take it until then.
- Refreshing the laptop page makes a new room and QR code. Scan the new one with your phone.

To stop everything, press `Ctrl + C` in each terminal.

---

## YouTube search (optional)

The **Video** channel always plays the links in `videos.txt`. To also **search YouTube** from the console, you need a free *YouTube Data API key* (one-time setup, about 5 minutes):

1. Go to <https://console.cloud.google.com/> and sign in with your Google account.
2. At the top, click the project picker → **New Project** → name it `couch-console` → **Create**, then make sure it's selected.
3. Open the menu ☰ → **APIs & Services** → **Library**, search for **YouTube Data API v3**, open it and click **Enable**.
4. Go to **APIs & Services** → **Credentials** → **+ Create credentials** → **API key**, and copy the key.
5. (Recommended) Click the key → under **API restrictions** choose **Restrict key** → tick **YouTube Data API v3** → **Save**.
6. In the `couch-console` folder, copy `.env.example` to a new file `.env`, open it in a text editor and paste your key after `YOUTUBE_API_KEY=`. Save, then restart `npm start`. (The older `config.json` with `youtubeApiKey` still works too.)

Now open **Video** → **Search YouTube**: your phone shows a text box. Type, press **Send**, and pick a result.
`.env` (and `config.json`) are **never** uploaded to GitHub (they are in `.gitignore`). Keep your key private. Without a key everything still works; only the search box is off (pasting links works).
The free key allows about 100 searches per day.

---

## Local setup (faster, no tunnel)

Instead of the cloudflared tunnel, phones on the **same Wi-Fi** as your laptop can connect directly, which means less delay. You set this up **once**.

**On the laptop (Windows):**
1. Install mkcert: `winget install FiloSottile.mkcert`, then **close and reopen** your terminal.
2. In the `couch-console` folder run: `npm run certs`. Click **Yes** if Windows asks about installing a certificate.
3. Run `npm start`. It prints a line like `Open this on the laptop: https://192.168.1.23:3443`. Open that address on the laptop.
4. If Windows Firewall asks about Node.js, allow it on **Private networks**. Your Wi-Fi should be set to *Private* in Windows network settings.

**On each phone (once):** the phone must trust your laptop's certificate. The server prints the link, which looks like `http://192.168.1.23:3000/rootCA.crt`.
- **iPhone:** open the link in **Safari** and tap **Allow**. Then go to Settings → General → VPN & Device Management → tap the *mkcert* profile → **Install**. Then go to Settings → General → About → Certificate Trust Settings and **switch on** *mkcert*.
- **Android:** open the link in **Chrome** to download it. Then go to Settings, search for **"CA certificate"** (often under Security → Encryption & credentials → Install a certificate), choose it and pick the downloaded `rootCA.crt`.

After that, just scan the QR code as usual. It points straight to your laptop.
If your laptop's Wi-Fi address changes (another network), run `npm run certs` again.

**Phone can't open the QR link?** Look at the link printed under the QR code:
- It starts with `http://localhost`: the local setup isn't on (no `certs` folder). Do the steps above, or use the cloudflared tunnel.
- It has an address like `https://172.x.x.x:3443` that isn't your Wi-Fi: `npm start` lists every network address and marks the one it used. Pick your Wi-Fi one and start with it, e.g. in PowerShell: `$env:LAN_IP="192.168.1.23"; npm start`
- The address looks right but nothing loads: make sure the phone is on the **same Wi-Fi** (not mobile data or a guest network), the Wi-Fi is set to **Private** in Windows, and Node.js is allowed in Windows Firewall.
The `certs` folder holds a private key: it is **never** uploaded to GitHub (it's in `.gitignore`).

---

## Troubleshooting

- **The phone cannot connect / the page does not open.** The phone must be on the **same Wi-Fi** as the laptop (guest or "client isolation" networks block it), or use `npm run tunnel`. Check the address under the QR code: `localhost` only works on the laptop itself. On Windows the firewall may ask to allow Node.js: choose **Allow** (private networks).
- **The wrong address is in the QR code** (a virtual adapter, a VPN). Set `LAN_IP=192.168.x.y` in `.env` (the real Wi-Fi address; `npm start` lists every network it sees).
- **"Motion needs a secure page" / the tilt does nothing.** You opened an `http://` address. Use the tunnel or the local certificate (see above). On iPhone: Settings → Apps → Safari → Clear History and Website Data, then reload, to be asked for motion access again.
- **Camera (Photo Booth) does not start.** The browser must be allowed to use the camera: click the camera icon in the address bar and choose **Allow**. It needs `http://localhost` or an https address. The camera is only on while the Photo Booth is open.
- **No sound.** Click the laptop page once (browsers block sound until you do) and check Settings → Sound.
- **Turbo Karts is slow or stutters.** Press F3 for the speed readout. Turn **Cartoon look** and **Soft shadows** off in Settings. The game lowers its own picture quality when it cannot keep up; split screen with 3 to 4 players uses a smaller picture on purpose. Make sure the browser uses your graphics card (Chrome: Settings → System → "Use graphics acceleration").
- **`npm install` fails.** Check `node -v` (20 or newer). Delete the `node_modules` folder and run it again.

