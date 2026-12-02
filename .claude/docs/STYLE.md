# Couch Console: style guide (Design language v2)

One identity for the TV, the phone remote, the games' menus and HUD. The references are the clean, glossy look of living-room console menus and bright toy-diorama icons; STYLE references only (no artwork, logos, characters or names are copied). Everything on screen is original.
All tokens are in `public/css/theme.css`, all components in `public/css/components.css`. Screens only compose them.

## Idea: a dark navy room, glass cards, and one color glow per thing
Deep navy base, translucent glass cards with a light edge and a soft shadow, and a glow in each tile's own color. The bright toy characters and dioramas are the only loud color, so they pop. Light theme is the same system on a pale blue-white base. **Light / Dark / Auto** (Settings → Theme; Auto follows the device) swap tokens only: no component has a theme-specific rule except the tile plate tint.

## Color (dark / light)
| Token | Dark | Light | Use |
|---|---|---|---|
| `--c-bg` / `--c-bg-2` | `#0B1226` / `#060A18` | `#F3F4F8` / `#E8EBF2` | the room (`.theme-bg`: base gradient + two faint glows) |
| `--c-surface` 1/2/3 | `#131C38` `#1A2547` `#25335E` | white, `#EEF0F6`, `#E1E5EE` | plates, rows, chips |
| `--c-text` / `--c-muted` | `#F0F4FF` / `#9CA9CC` | `#1C2333` / `#566075` | text |
| `--c-accent` | `#FF8A3D` | `#F2701F` | primary buttons, the greeting's name, the tab underline |
| `--c-focus` | `#7FB0FF` | `#2B6BFF` | focus ring, links, the profile glow |
| `--p1..p4` | sky `#3FA9FF`, pop `#FF5C8A`, mint `#2FD6A4`, butter `#FFC93C` | same | **players, never change** (cursor, chip, kart marker, results) |
| `--t-*` | orange, violet, teal, green, blue, slate, pink | brighter in dark | a tile's own color = its glow (`--tile`) |
White text only on saturated fills; no pure black; shadows are blue-black (dark) or blue-grey (light).

## Radius: ONE scale
`--r-xs .5` chips, bars · `--r-sm .75` small buttons · `--r-md 1.125` rows, plates, inputs · `--r-lg 1.75` tiles and cards · `--r-xl 2.25` hero, side panel, dialogs, greeting · `--r-pill` buttons, chips, dock, tabs. No other radii (round things are 50%).

## Typography
Fredoka (display: titles, tile names, numbers, 600/700) and Nunito (text: 400/700/900). TV scale at 1080p: 72 / 48 / 32 / 24, smallest 22 px; phone 32 / 24 / 18 / 16. Sentence case, never all caps. Tabular figures for changing numbers (clock, lap time, stats).

## Components (`components.css`)
- **Glass card** `.ui-glass`: `--glass-bg` fill, 1.5 px `--glass-line` edge, a light top highlight, `--sh-2`. `.blur` adds `backdrop-filter` and is only for the few big static panels (side panel); never over a 3D view or a list of tiles.
- **Tile** `.ui-tile` (home, folders): glass card tinted by `--tile`; a plate with the toy diorama; a **character cutout** `.cut` standing bottom-right that rises past the top edge and over the right edge; the glow sits behind the character (a radial gradient on the plate, a second layer that fades in on focus, plus a soft halo). Focus: lift 2 px, scale 1.03, ring in the driver's color, glow up, cutout rises 3 %.
- **Buttons** `.ui-btn`: pills. Default = glass; `.primary` = gradient (`--grad-accent`) with a colored glow; `.player` = the player's color; `.ghost` = outline.
- **Chips** `.ui-chip` (player on = player color + glow). **Tabs** `.ui-tabs` / `.ui-tab`: text tabs, a 3 px gradient underline that scales in under the active one. **Dock** `.ui-dock`: a slim glass pill of round icon buttons; the active one is the gradient (phone tabs use it too).
- **Stat card** `.ui-stat`: label, a big tabular value, a small sparkline (`<svg class="spark">`, one polyline + end dot, no axes). Data comes only from `console/stats.js` (real numbers; empty = a dashed flat line and "–").
- Others unchanged: `.ui-row`, `.ui-dialog` (glass, `--r-xl`), `.ui-toast` (pill), `.ui-hints`, `kbd`.

## Home screen
Top: brand + button hints. Greeting banner (time-aware hello + the profile's name in the accent gradient + one real line, e.g. games today). Body: the tile grid (Turbo Karts as a 2×2 hero, then folders and hubs) and a side panel: profile card (focusable, A opens Settings), Games played (7-day sparkline), Best lap (recent-laps sparkline; focusable, A opens Turbo Karts), Most played. Dock at the bottom: clock, what is focused, player chips, join QR. A folder opens as its own screen and hides the greeting and the panel. D-pad moves by position across tiles and panel; the pointer focuses what it hovers.
**Tile art is pre-rendered**: diorama icons `public/assets/icons/*.png` (`scripts/render-icons.mjs`) and character cutouts `public/assets/cutouts/*.png` (`scripts/render-cutouts.mjs`: pilots drawn from the real code-built models, transparent, trimmed). The live 3D hero preview is off (`?live=1` brings it back). Games inside a folder get their cutout by a stable hash of their id.

## Kart screens and HUD
Select, track select and the first menu use the same navy room, glass seats with the player's color glow, pill chips, gradient bars, and Racer / Kart tabs per seat. The race HUD is glass pills with an inner light edge on a dark gradient (no backdrop blur over the 3D view); the gold italic position numeral is the one loud thing. Results are a glass dialog with the winner's color on the banner.

## Phone remote
Same tokens: glass keys, a round A button with the player's glow, pill chips, the tabs as a slim glass dock (active tab = gradient in the player's color), kart pad keys keep their colors with a lit top edge. Light and dark follow the TV.

## Motion
Springy and short: tiles and cutouts ease with `--ease-out` over 200-320 ms; presses squash to 0.96-0.97; only transform and opacity animate (glows fade, they never resize). Reduced motion: fades only. One big moment per screen.

## Render budget (TV)
Home: no WebGL, no looping blobs; static images, gradients, a few box-shadows. Blur only on the side panel. Measured with F3 on software GL at 1080p: the old home (live 3D scene + blurred drifting glows) 5 fps, v2 home 58 fps. Games own the frame budget: HUD pills never use backdrop-filter.

## 3D and sound (unchanged)
Bright, saturated plastic toys (`roughness 0.45-0.6`, strong key light, soft fill, bloom on emissives only); lighting presets Day / Dusk / Night / Studio. Sound: soft and bubbly (Kenney CC0 UI clicks, short major jingles, howler); menu moves quiet, choices medium, wins loud.

## Logo
A wordmark in Fredoka 700, "couch console", with a glossy sofa glyph and a play triangle floating above it (in `--c-focus`).

## Don'ts
No Nintendo, Disney or other franchise names, characters, tracks, sounds or logos (no "Wii"/"Mii"); no copied artwork or fonts. No grey boxes, no thin light fonts, no all-caps labels, no radius outside the scale, no backdrop blur on lists or over 3D, no made-up numbers in stat cards.
