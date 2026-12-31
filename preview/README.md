# Rathayuga review preview (browser)

A small web page to **see and walk the real pipeline outputs**: the world tiles made by
`pipeline/tile_build.py` and the characters made by `pipeline/char_build.py`.
It is a review tool for the owner and testers. **It is not the game** (the game is made in Unity,
see `docs/design/14-engine-plan.md`), and the page says so on screen.

## What you see

- Every built tile near the start, at its true world place (1 km tiles, floating origin as in doc 14 B3).
  Tiles next to you load by themselves as you walk (only tiles that have been built).
- The ground mesh exactly as exported (`<id>_terrain.glb`), coloured by the ground kinds of `tile_build.py`.
- Walls, gates, palace, houses, huts, roads, river surface and fields. `tile_build.py` builds these in Blender
  but only exports the bare ground (doc 14 B4.1, request P1), so `build_assets.py` runs **the same layout code
  with the same seeds** (`tile_build.settlement_plan`, `city.py` builders) without Blender and writes
  `<id>_static.glb`. The colours are the `city.py` palettes, with the photo textures of `real.py`
  (plaster, timber, straw, sand) projected from the position.
- Trees from `<id>_placements.json`: the real tree models of `pipeline/tree/` near you (up to 140 m),
  simple shapes further away.
- The hero (the Sainik if built, else the first character) and up to 6 other built characters standing
  near the start with their names. The characters have no animations yet; the page swings the legs and arms
  in code so the hero can walk.
- Sky, sun with shadows, haze; HUD with tile id, position in km, speed, FPS; a small map from the tile renders.
- The look of a modern open-world game, as far as a browser allows (see "Look and quality tiers" below): a strong warm
  sun with cascaded soft shadows and a sky-coloured fill, sky reflections on everything, ambient occlusion, height haze,
  dust in the air, bloom, filmic tone mapping with a warm colour grade, grass, pebbles and leaves on open ground,
  dust from running feet, an over-the-shoulder camera on a spring, and people who stand about in groups and talk, go on
  errands round the town and react to what the hero does (town life, below).

## Run it on your computer

Needs Python 3 with `numpy` and `Pillow`, and Node.js 18 or newer. From the repository root:

```bash
# 1. build some tiles and characters (Blender as a Python module, see pipeline/), for example:
cd pipeline
GRID_M=10 SPP=8 python tile_build.py t_08_09
GRID_M=10 SPP=8 python tile_build.py t_09_09
BODY_BACKEND=mpfb CLOTH_SIM=0 python char_build.py p_sainik
cd ..

# 2. collect them for the page (writes preview/site/assets/)
python3 preview/build_assets.py              # all built tiles, or name some: ... t_08_09 t_09_09

# 3. bundle the page and serve it
cd preview
npm ci
npm run build
npm run serve                                # then open http://127.0.0.1:8765/
```

Use the same `GRID_M` for neighbouring tiles, or their edges will not meet exactly.

## Controls

| | keyboard / mouse | gamepad | phone |
|---|---|---|---|
| walk / jog / sprint | `W A S D`; hold `Shift` jog, tap it twice and hold: sprint (bala bar; it fills half as fast when prana is under 30) | left stick, `A` | the floating stick; past its ring: sprint |
| sneak | `Ctrl` or a tap of `C` | `L3` | Sneak |
| jump, vault, climb | `Space` (vaults low walls and the school's rope fences, climbs low ledges) | `X` | Jump (shows Vault / Climb) |
| talk, mount, pick up | `F` or `E` (the talk menu: talk, namaskara, the way, news, alms, help, intimidate, a practice bout) | `Y` | the context button |
| sit, pray, drink | `F` by a cot, a stool or a tree platform (move to stand up), at a shrine (dhyana), at a well or the river (prana, bala, the water bag) | `Y` | the context button |
| gestures | tap `B`: namaskara, hold `B`: the wheel (namaskara, salute, slap the arms, wave, sit, meditate, yield) | d-pad down, hold | the context button while standing still |
| shove | `G`, or walk into someone | `B`, or walk into someone | walk into someone |
| takedown | sneak up behind a man: `F` chokes him out (wakes in 2 min); a blade drawn: left mouse is a silent kill | `Y` / `RB` | the context button / Silent kill |
| strike / heavy / block / dodge / kick / lock | left mouse / hold it / right mouse / `Space` / `F` / `Q` | `RB` / `RT` / `LB` / `B` / `Y` / `R3` | Strike / hold Strike / Block / swipe or Roll / Kick / Target (locks by itself) |
| weapon / wheel | `R` draw or put away, hold `Tab`: the wheel (time at 20%) | d-pad left, hold | the weapon button, hold |
| bow, dhyana | hold right mouse aim, hold left mouse draw, let go shoot; `E` dhyana | `LT` / `RT` / `R3` | hold Draw, lift to shoot; Dhyana, tap targets |
| horse, chariot | `H` whistle, hold `H` chariot; `W` / `S` gait up / down, `A D` steer, `F` off | d-pad up; `A` / `B` | Whistle (hold: chariot); Faster / Slower |
| satchel | `1`-`4` quick use, hold `C` the satchel | d-pad right, hold | the quick slot; hold Satchel |
| drop / throw | `G` / left mouse | `B` / `RT` | Drop / Throw |
| fast review travel | `` ` `` with the debug view on (`I`) (56 km/h, flies over walls) | — | — |
| look | drag with the mouse, wheel to zoom (riding: the camera swings back behind the mount by itself) | right stick | drag on the right side |
| first-person view | `V` | View | the view button (top bar) |
| views | with the debug view on (`I`): `O` overview, `Shift+V` low flight, `N` next person; `Esc` back | — | — |
| other | `T` time of day, `L` names on/off, `H` in a scene: Hindi | — | — |

All of it is in the pause menu's Controls page (English and Hindi). The hero's controls are `src/game/player/`
(`hero.js` joins them; `moves.js`, `acts.js` (sit, pray, drink, gestures, shove, takedown), `view.js`, `melee.js`, `bow.js`, `weapons.js`, `mount.js`, `satchel.js`, `social.js`,
`body.js` the procedural motion over the clips, `input.js`, `words.js`) and `src/ui/controls.js` (the touch layout,
wheels, menus, bars); `?controls=0` keeps the plain walker. The touch buttons follow the Settings' touch button size and
opacity.

**HUD modes** (Settings, Display, HUD; `src/ui/hudmode.js`, doc 18 HUD1): *Fade* (the default) keeps the screen for the
world: the bars show when they change and fade 4 s later (they stay in a fight, while badly hurt or wanted), the weapon
line and the Dharma wheel show for 4 s when they change, the radar shows while riding, in a mission, while wanted, with a
way mark, or for 6 s after a tap on its corner. *Always on* shows everything. *Compass* puts a thin strip at the top in
place of the radar (the four quarters, the sun, the gold mark of the way, the story's places near). In first person the
info steps aside but for a dot in the middle.

**Touch sets and the layout editor** (`src/ui/touch_layout.js`, `touch_editor.js`, doc 18 HUD3-HUD5): the right thumb's
buttons are a set for each state (on foot, fight, bow, sneak, horse, chariot; a new set comes in with a 150 ms fade);
Strike and the context button are 72 px, the others 56 px, 8 px apart at the least. The context button shows a sign of
what it will do (talk, mount, pick up, sit, pray, drink, trade, a mission) and one word. Settings, Controls, Touch layout,
Edit opens the editor: drag a button, tap it for its size (80-140 %) and opacity (30-100 %), switch the set with the
arrows, Reset puts the set back. A drop where the button does not fit (off the safe area, on the top row, the radar's
column, the info at the top left, another button) goes back. The layout is kept for each player (profiles). Every
control stays 12 px inside the phone's safe area (`env(safe-area-inset-*)`, the page has `viewport-fit=cover`); the
HUD's Hindi text is a size bigger with line height 1.4. Tests: `node test_hudmode.mjs` (the modes' timing, the editor, a
faked notch, Hindi, four phone sizes; `HM_PARTS=fade,classic,compass,editor,notch,hindi,sizes`) and `node test_hud.mjs`
(no overlap in every context, in the Always on mode, and with a notch and in the Compass mode).

Menus (`src/ui/`): `Esc` or `P` pause (phone: the round pause button top left; gamepad: Menu), `M` map, `J` journal;
in the menus arrows / `W S` move, `A D` or left / right change a setting, `Enter` chooses, `Esc` goes back, `Q` / `E`
switch the pause tabs; on the map drag or arrows pan, the wheel, pinch or `+ -` zoom, `C` centres, a click sets a way mark.
A gamepad (Gamepad API) works everywhere: sticks and d-pad, A choose, B back, LB / RB tabs, Start pause.

The page starts on the title screen (the world circling behind it), then the main menu: New game (the opening across
Hastinapura, hold to skip, then ch01), Continue (the newest save), Chapters, Load, Settings, Credits. `?skipintro=1`,
`?mission=...`, `?title=0` or a browser driven by a test (`navigator.webdriver`) go straight into play as before;
`?title=1` always shows the title. Settings and saves are kept in the browser (`localStorage`), for each player (below: player profiles).
Sound starts with the first key press, click or touch (browsers and the phone's WebView allow no sound before one).
On a touch screen every control (buttons, menu rows, the action prompt, the subtitle) lights up as it is pressed and
acts when the finger lifts, also while the other thumb is on the walk stick (`src/ui/tap.js`: the browser itself makes
no click for such a second touch, so before the change those taps did nothing); RUN and DRAW act on the press.

Page options: `?q=phone|low|medium|high` (quality tier, below; without it the page picks one), `?shadows=0`,
`?fps=60` (lift the phone tier's 30 FPS cap; `?fps=0` none), `?dynres=0|1` (the phone tier's dynamic resolution,
off under a test driver unless 1), `?hd=1` (the phone tier's real drawing sizes also with software WebGL, which gets the
old small ones: `render/quality.js` WIDTHS.software), `?aa=1` (anti-aliasing there too),
`?ao=0`, `?bloom=0`, `?smaa=0`, `?dof=0` (single effects off), `?hero=bhima`, `?tiles=t_08_09,t_09_09`,
`?mission=0` (walker only, no mission), `?campaign=0` (the first mission without the campaign), `?events=1` (random
events under a test driver), `?lang=hi` (mission text in Hindi), `?dress=0` (no school dressing),
`?gdetail=0` (ground photos without the added detail), `?clouds=0` (sky without clouds), `?step=0|1|2` (the phone tier's
step, below), `?stream=0|1` (load the rest after the title, below), `?perf=1` (the performance readout),
`?meshworkers=0`, `?synthworker=0` (unpack the models and make the sounds on the page's main thread).

**Loading** (`src/main.js` boot / loadRest): the title comes up as soon as the start area is in: the tile the start is
on (the school of arms), the hero and the mission, their shaders and pictures. The rest comes in behind the title in
small pieces between frames (at most about 12 ms at a time): the tiles round the start one by one, the real trees,
props and animals, the walker's people, the grass round the hero, each part's shaders made and its pictures uploaded
before it is put into the world. Shaders are made one object at a time (`src/render/warmup.js`): an object whose
material needs a new shader has it made against a small stand-in of the scene (copies of its lights, its fog and sky
light), waited for (with `KHR_parallel_shader_compile` polled without blocking, a few side by side), then the page gets
a frame; before, the whole start area's shaders went off at once and the first question about any of them waited for
all (one task of 27 s in the Android emulator). The picture files the tiles share (`tiles/textures/`) are read and
uploaded once for all tiles (`src/gltf.js`), not once per tile. Play (New game, Continue, a chapter) waits under the
loading screen until the rest is in. Work that would hold the page up is done in workers made from Blobs inside
`app.js` (`src/workers/`, bundled by `npm run build` into `*.gen.txt` and read in as text): unpacking the phone pack's
meshopt models, the BVH of every tile's ground and collider (`src/render/bvh.js`) and making the sounds
(`src/audio/audio.js`); where a worker cannot be made the work is done on the main thread as before. A browser driven
by a test that goes straight into play (`?title=0`, `?mission=...`) loads everything before play as before.
`window.__preview.perf.marks` has the times (ms since the page started) of the steps: `start_tiles`, `hero`,
`mission`, `compiled`, `booted` (the menus set up), `title` (its first frame), `play`, `tiles`, `life`, `people`, `grass`, `all`; `perf.long` the
main thread's long tasks, `perf.spans` the time spent in kinds of work (shaders, texture uploads, tile pieces, the school dressing, the far bodies of people, tree LODs); `api.live` is true from the title on, `api.ready` once everything is in.

**Show performance** (Settings, Display; `src/ui/perf.js`): a small box in the top right corner over every screen with
the frame rate and the time between frames (average and worst), the main thread's JS a frame, the tier and the phone
step, the drawing size, draws and triangles a frame, shaders and textures, the GPU's name, the device's memory and
cores, and the load times (title, play, everything) and long tasks. Made to be screenshot and sent back.

## The story campaign (`src/game/campaign.js`, `src/ui/story.js`)

Without `?mission=`, the page is the whole story: the 18 chapters of `game/missions/` played one mission after the
other in the open world, the way the files chain them (each story mission waits for the `<id>.done` flag of the one
before; the last of a chapter sets `chNN.done`). `?mission=<id>` still plays one mission alone (the tests of one
mission, `test_all_missions.mjs`); `?campaign=0` the first mission without the campaign.

- **New game** opens cold (GTA style, in medias res): Kurukshetra, the eighteenth night, a gate in the dark, Kripa
  waiting, a man running out of the burning camp with no bow, asking for his life, the hero with a spear, and a
  question; then "Years earlier…" and the opening across Hastinapura into chapter 1. It is the night raid of chapter
  17 (`ch17_deed_night_raid`), whose answer decides the ending. Staged with the built west gate of Hastinapura in the
  evening light, two built characters and glow sprites (no new download, no new light). Hold to skip as before.
- **The map** shows what is open now: every story mission whose `availability.requires` holds (gold letter, a person
  standing at it when it is near), side work that is open at this hour (jobs, activities, wanderers: blue letter), and
  random events when they come up (red or blue, pulsing). After a mission the next one gets a **teaser** card (its
  first lines) and a **"Next" line** with the distance. A far mission, or one off the built land, offers
  **"Go there (skip the journey)"** on `E` (doc 02 B11); missions off the built tiles play on flat stand-in ground,
  which the hero may walk on. A story mission outside its hours starts at the start of them (time passes). Free roam
  has a clock: an hour of game time every 90 s.
- **Chapters** open through play. A new chapter shows its card (number, name, book of the epic, what happens) and is
  saved twice: an autosave, and the chapter's own save (`chapter_NN`, not in the Load list). The Chapters menu plays
  chapter 1 from the start, and any chapter this device has reached from its save; it says how many endings were found.
- **Dharma** (doc 02 B7): a wheel under the minimap, five bands (Cruel, Crooked, Ordinary, Upright, Righteous), the
  needle turned with a CSS transform. Every change shows at once in a feed under it, with its reason: the answer that
  caused it (quoted), the mission, or the event walked past (`+5 Dharma — "Stand in front of him…"`); standing with an
  organisation too; a new band is announced.
- **Great choices** (the side in ch10, the night in ch17, a `cannot_skip` / `great_choice` answer, any answer worth 8
  Dharma or more): letterbox, the camera close on the hero's face and slowly in, the world at a quarter speed, the
  answers large, "This choice will be remembered", and "This will be remembered." after.
- **Your path** (pause menu, also a tab): the Dharma wheel and band, the chapter, the side served, every weighty answer
  (with its Dharma and standing), how missions ended, chance meetings helped and walked past, an omen of the ending in
  view (not its name: the four outcomes of the last mission tried in their order), and "Endings found".
- **Random events** (doc 02 B4.2): in free roam, after a 75 s cooldown (45 s at the start), every 4 s an open event
  (`requires`, hours, not passed) whose place is within about 300 m may come up (its `spawn_chance`): a cue line and a
  red or blue marker. Walking up to it starts it (`ask_to_start: false`); its answers and rewards move Dharma as its file
  says; a blue one walked past (out of reach again, or 3 minutes) costs 1 Dharma [DESIGN] and comes back after 5
  minutes. 12 can come in chapters 1-3 round Hastinapura (seven added with this change:
  `design/gen_random_events.py`). Off under a test driver unless `?events=1`.
- **The four endings** (`ch18_the_caravan_from_dwaraka` outcomes, tried in this order): **The Man at the Gate**
  (`shadow`) when the night's choice was blood or Dharma is -21 or lower; **The Master of Arms** (`dharma`) when Dharma
  is 21 or higher and the night's choice was mercy; **The Last Kuru Spear** (`kuru`) when the side in ch10 was the Kuru
  court; **The Potter's Wheel** (`soldier`) otherwise. Each has its sequence: a slow flight over its place at its hour,
  four cards (the hero, then people he met: Shanku, Kshema, Gauri, Kripa, Bhanu, Ashvatthama, Ruru, the sons of Pandu;
  Kshema's card follows his fate flags), the credits with "Endings found n / 4" (kept on this device), then Keep
  playing (free roam) or the title.

Test: `node test_campaign.mjs` (about 25 minutes with software WebGL): the cold open, a pass and the next mission's
blip and teaser, a random event that comes up, starts and moves Dharma (and one walked past), then four times the
three missions that decide the ending (the story skipped to the chapter 10, 17 and 18 checkpoints, the side, the
night's answer and the Dharma band chosen), checking the ending each gives, its sequence and "Endings found" up to
4 / 4; then a phone (915 x 412, touch) for the cold open, the HUD, a great choice, "Your path" and an ending.
Pictures and a contact sheet: `out/campaign/`.

## Player profiles and the Journey (`src/ui/profiles.js`, `profile_ui.js`, `journey.js`)

- **Who is playing?** The first time the game starts on a device it asks for a name (filled in: "Player 1") and a
  crest (sun, lotus, bow, wheel, conch, mace; each has its own colour): one screen, two taps. A chip with the
  player's crest and name sits on the title and the main menu; it opens **Players**: switch (tap a card), a new player
  (up to six), Edit (rename, a new crest, Delete with a question first: the player's saves go too).
- **Each player has their own** saves (Continue, Load, the chapter saves), settings (language, sound, sizes, quality)
  and progress (endings found, chapters reached). One store, `localStorage`, guarded like the saves; every key of the
  game is read through `scopeKey()` (`profiles.js`): the player's keys live under `rathayuga.p.<id>.`, and the first
  player made on a device keeps the plain keys, so saves from before there were profiles belong to it. A save also
  names its player (`body.profile`).
- **Journey** (main menu and pause): the totals (story %, medals, play time, Dharma band, purse), the 18 chapters as a
  path of nodes (done, now with a ring that fills, locked), the chosen chapter's story missions with their medals as
  stars, the next goal with one line about it, side jobs done and the best records of the side activities. It reads
  the running game in the pause and the newest save on the title; the chapters and missions come from
  `ui_data.json` (the mission files) in story order, the missions only one side plays are left out once the side is
  chosen. Nothing in it is a written list.
- **Mission complete**: after each mission a short card takes the place of the pass screen: the medals as stars,
  what was earned (nishka, Dharma, XP, things), the chapter's bar moving up with its mission dots, the story %, then
  the next mission and one line about it. Continue (or Enter) goes on as before (`data-action="continue"`).
- A browser driven by a test (`navigator.webdriver`), or a link straight into play (`?skipintro`, `?mission=`,
  `?title=0`), gets a player "Player 1" at once, so the older tests start from the title as before; `?who=1` asks
  anyway.

**Signing in later (Google or phone), the plan.** Nothing here talks to a server and there are no keys. The record
is made so a cloud account can be joined to it without changing anything else:
`{ id, name, crest, color, ns, created_at, last_played_at, summary, cloud: null }`.

1. A small backend (for example Firebase Auth or a game server with OAuth 2 and phone OTP) gives a stable user id.
   The Android app signs in with the platform's account picker (Credential Manager / Google Sign-In) or an SMS code
   and hands the page a short-lived token through the WebView bridge; the page never holds a password or a key.
2. "Link account" on a player card writes `cloud = { provider: 'google' | 'phone', uid, linked_at, synced_at: null }`
   into that profile only; other players on the same phone stay local.
3. Sync is by save file: every save is already a self-checked JSON document (`format`, `header`, `checksum`, `body`,
   doc 11 C11.5) and names its player (`body.profile`). Upload the newest autosave and the manual slots of a linked
   player, newest `saved_at` wins, keep both on a conflict (the second as a manual slot). Settings follow the same
   way; the summary line of the card is made again from the newest save.
4. On a new device, "Sign in" lists the cloud players of that account; picking one makes a local profile with the
   same `id` and `cloud`, and downloads its saves into its own key space.
5. Privacy: only the name, crest and saves are sent; no contacts, no location. Unlinking clears `cloud` and keeps the
   local copy.

Test: `node test_profile.mjs` (about 8 minutes with software WebGL; `PROFILE_ONLY=desktop|phone`): the first launch
asks the name (typed on the desktop, two taps on the phone), a mission finished by the test hook shows the card and
its Journey node turns done (pause), a second player starts from nothing (in Hindi, its own setting), switching back
brings the first player's saves, language and progress, rename and delete (its keys gone), a reload goes straight to
the title. Pictures: `out/profile/`.

## Short sessions: Continue, the suspend save, offline, the start and fail cards

- **Continue first** (`src/ui/session_ui.js`): when the player playing has a save (each player has their own), the
  title is darker and shows **Continue** first and focused, with where and when ("Last time Chapter 1 · School of arms
  of Drona · 12 min ago"), and **Menu** under it. Enter or a tap continues; any other key or a tap elsewhere opens the
  menu as before.
- **The suspend save** (`src/ui/resume.js`, doc 11 C11.4): when the page is hidden, closed or frozen, and when the
  Android app pauses (`MainActivity.onPause` calls `window.__rathayugaSuspend()`), the game writes the `suspend` slot
  at once (a few ms: no picture, an FNV-1a checksum): the place, the mission and its checkpoint, the time of day,
  money, things, the wanted level. Continue offers the newest save, so it comes back right there.
- **Autosaves**: at checkpoints, after a mission or a side job, at a chapter start, and right after every big choice.
- **Offline** (`src/ui/offline.js`, `src/ui/make_sw.mjs`): `npm run build` writes `site/sw.js`, a service worker with
  a cache of the page, code, fonts and game data (named by a hash of them) and a cache of every model, texture and
  tile the game reads (named by the asset list); a new build drops the old caches. After one load the page plays with
  no network. Not used in the Android app (its files are in the APK) nor in a test browser unless `?sw=1`; `?sw=0`
  turns it off.
- **Mission start card** (`src/game/mission_card.js`): the title, one line and "About 7 min" (`est_minutes` of the
  mission, else an estimate from its objectives; tap to close).
- **Fail card**: why in a few words, one tip (`fail_tips` of the mission, written for chapters 1-3; else a plain tip),
  **Retry** (the checkpoint), **Restart** (the start; when the checkpoint is a later one), **Skip** after 2 fails at
  the same checkpoint (`retry.skip_after_fails`), Quit.

Test: `node test_session.mjs` (about 4 minutes with software WebGL; `SESSION_ONLY=desktop|phone`): no Continue before a
save; the start card with its minutes; the fail card (why, tip, Retry, Restart back to the start place, Skip after two
fails, in Hindi on the phone); hiding the page (the phone: the app's hook) writes the suspend save in under 150 ms; a
reload shows Continue first and focused and puts the hero back at the same spot with the same money, things, time and
wanted level; then (desktop) the server stopped and the network cut, a reload still plays. Pictures: `out/session/`.

## Money and the market (`src/game/economy.js`, `src/ui/shop.js`)

- **The purse**: `g.purse.earn(n, why)`, `spend(n, why)` (false when the purse is too light), `can(n)`; `g.money` stays the
  store (nishka, gold by weight; 0.01 = 1 krishnala). Each change shows a toast ("+2 krishnala") and emits
  `MoneyChanged { amount, reason, total }`. The alms of the talk menu are paid through it.
- **The market lane** of Hastinapura (`loc_market_lane`, a balance sign on the map and the minimap, in the legend):
  four stalls (food, healer, smith, horse trader), their keepers the roster's ambient types shown by built characters
  as stand-ins, there while the hero is within about 120 m. At a stall `F` / the context button / `Y` opens the
  panel: Buy and Sell (70 %, used weapons 50 %), the purse, Haggle once a keeper a day (won: -10 %, lost: +5 % and a
  cross keeper; the chance follows the Dharma band, the standing with him and the king's men). Prices are those of
  `game/items/items.json`, times the Dharma band (doc 02 B7), +10 % at Raja-danda 1, no trade from 2. Keys: `W S`
  choose, `Enter` buy / sell, `A D` the tab, `H` haggle, `Esc` / `F` close; gamepad d-pad, A, LB RB, X, B; touch: tap a
  row, tap it again. `E` on a keeper: the talk menu with Trade first.
- **Theft**: hold the context button a second at a stall. While the keeper looks away (he turns to his goods now and
  then; the prompt says so) nobody may see it; if he sees, he shouts "Thief!" and trades no more today. Both are a
  `Crime { kind: 'theft' }` (witnessed when he saw it), Dharma -5.
- What is bought goes into the satchel (food and medicine to the stack of the first bag; horse fodder is fed to the
  horse from the satchel) or onto the hero (a better sword, the spear and mace on the horse, a shield, 20 arrows). The
  weapons owned are kept in the flag `econ.kit`, so saves, checkpoints and New game keep or reset them.

Test: `node test_economy.mjs` (`ECON_ONLY=desktop|phone`): the purse, the prices against items.json, buying, refused
without the money, selling, haggling won and lost, weapons sold and bought, theft unseen and seen, a save and its load,
and the panel on a phone by touch. Pictures: `out/economy/`.

## Curiosities: star stones, animals that lead, high places (`src/game/curio.js`, doc 18 CU4, CU5, CU8)

- **27 star stones** (one for each nakshatra, Ashvini to Revati), small carved stones with a gold star, at fair places of
  the built towns: by the horses' trough and the shrine at Hastinapura's west gate, at the wells, shrines and tree
  platforms of the market squares, under the arches of the west, east and south gates and of Varanavata's east gate, on
  the wall walks and on the galleries of the corner towers, before the palace, at the roots of the old fig of the
  cremation grove, at the river's edge below the steps, by the herders' tents and the ferry hamlet. They glint at dusk
  (faint at night, none by day). The context button takes one (`F` / the button: "Take"; a toast "Rohini · 1/27").
  Each nine gives a small gift (honey and salves; calm draughts; gold and meals) and all 27 draw a rough circle round
  **the Moon's stone** on the bank of the Ganga: "Read" tells its lore (the stars are Daksha's daughters, the Moon's
  wives; the Kurus are the Moon's children; Adi and Shalya Parva) and gives 10 nishka and Dharma.
- **Animals that lead** (RDR2 / Ghost of Tsushima style): a stray dog by the school of arms, a white crow on the south wall,
  a kingfisher on the river bank. Near one it shows itself ("A white crow watches you") and leads, point by point; it
  waits when the hero falls behind, goes back to its place when he leaves it. At the end something is hidden ("Open"):
  gold and a meal and a rumour of the town (the dog), old gold (the crow), a bronze bowl and the circles of the star
  stones near the river (the kingfisher). The dog is the town's built dog (its walk and trot clips).
- **High places**: a bamboo ladder up Hastinapura's west wall by the gate, up the north-east (river) and south-west
  (herders') corner towers, and up Varanavata's east wall ("Climb", "Go down"; the wall walks go round the towns). At the
  top the camera pans slowly over the land and up to three rough circles appear (star stones, animals not followed yet),
  the town's nearest rumour (echoes.js), and the other high places on the map (a new kind of blip). No full reveal.
  The period has no temple towers (`pipeline/city.py`), so the high places are the walls and towers.
- Kept in the save as the flag `curio` (every save, the suspend save; a new game clears it). The Chronicle shows a
  Secrets card (stones, animals followed, high places, the Moon's stone). Cheap: one instanced mesh for the stones and
  a points cloud for the glint (only within 160 m), three small animals at most, a ladder mesh near the hero.

Every spot is in `src/game/curio_spots.js` (km on the built tiles). Test: `node test_curio.mjs`
(`CURIO_PARTS=audit,stone,climb,animals,all,save,phone`): every spot on its floor and not floating, not inside a wall,
a prop or a tree, not under the river (raycasts), the ladders clear; a stone taken with `F` at dusk, a nine's gift; a
high place climbed with `F`, the pan, the circles, down again; the three animals followed to their finds; all 27 and
the Moon's stone, the Chronicle; the suspend save and a reload with Continue; a phone taking a stone and climbing by
touch. Pictures: `out/curio/`.

## The first mission: ch01 "The School of Arms"

The page also plays the first story mission, `game/missions/ch01_school_of_arms.json`, read as it is.
`npm run build` copies `game/missions/*.json`, `game/world/locations.json` and `game/items/items.json`
to `site/assets/game/` (`src/game/copy_data.mjs`; that folder is not in git). `src/game/mission.js` is a
JavaScript port of the C# mission core in `game/` (runner states, stages, action queue, objectives,
conditions, fail checks with warnings, checkpoints and retry, timers, counters, medals, outcomes, rewards,
subtitle dialogue with choices); it keeps the C# rules, so what plays here is what the data says.

Walk to the yellow beam near the start and press `E`. Then: carry the bows to the range with the armoury
master walking at your side, place the wooden bird in the tree without the princes seeing you, watch Drona's
test, shoot five arrows at the straw targets in Kripa's lesson, talk to the armoury master (he stayed at the
range) and answer the retainer. Failing (dropping the bows, being seen, out of arrows) shows "Mission failed"
with the reason and Retry from the last checkpoint. At the end: "Mission passed", medals, rewards and the
outcome; then the master lends his old mare (`src/game/opening.js`): take it, a quiet "Hastinapura" card, and
the town opens (a crier's rumour on the map, side work named, the first chance meeting sooner).

### The first minutes (doc 18 OB1, OB3, OB5)

New game plays the cold open (the last night of the war): two shots, then the player holds the camp gate with a
spear for about ninety seconds (`src/ui/coldfight.js`: three small waves of men from the burning camp, the real
melee controls, one hint at a time, the prana never under 20%, hold Skip at the top right), then the unarmed man,
the question, the RATHAYUGA title card, "Years earlier…" and chapter 1. Test: `node test_opening.mjs`
(`OPENING_PARTS=time,cold,phone,roam`): the clock from New game to free roam (the test autopilot's honest mode
plays ch01 as a player would: about 6 minutes), the fight with real clicks and with taps on a phone, and the
horse and the town after ch01. Pictures: `out/opening/`.

| mission keys | keyboard / mouse | phone |
|---|---|---|
| start / talk / pick up | `E` | tap the prompt |
| next subtitle line / retry | `Enter` | tap the subtitle |
| skip a cutscene | `Space` | — |
| aim the bow | hold right mouse, or `Q` to toggle | `AIM` |
| draw and shoot | hold left mouse to draw, let go to shoot | hold `DRAW`, let go |
| drop what you carry | `G` | — |
| answer | `1`–`9` or click | tap |
| English / Hindi | `H` | — |
| mission debug panel | `I` | — |

Arrows fly with gravity and a little wind (fixed 1/120 s steps).

**Who plays whom** (`src/game/cast.js`): every person of `game/characters/roster.json` a mission names is played by his
own built character. Everybody else (a guard, a groom, a potter's wife, a boy) is played by one of the 43 ordinary
bodies of `game/characters/bodies.json`: by the words in the spawn's `model` and ids (`suits`), his sex and his age, a
king only by the two royal ones, never by a named person's body, and never by the body that stands beside him already
(or in other dyes). Which characters and tiles are built is counted from the game's data by `pipeline/cast_plan.py`
(run it for the list with its reasons); `.github/workflows/page.yml` builds them and keeps what has not changed
(`pipeline/page_build.py`). A character is read once and every person who wears it is a copy with his own bones and
dyes (`src/people.js`); `test_cast.mjs` checks all of it.

The people walk with collision: against the houses, walls and other solid parts of the town (the same tile collider
the hero walks against), tree trunks, the target tree, each other and the hero; they slide along a wall or step
round an obstacle. Places stand on the spot `game/world/locations.json` designs (POI + `offset_m`, as the engine's
LocationDb). The world layout keeps the ground round the school of arms free of houses (`clear_m` of the POI in
`manifest.json`, from `tile_build.CLEAR_M`); a place whose designed spot still lies under a house is moved to the
nearest open ground and listed in the mission test report (`places`). During the mission the walker's labels (names
of the standing people, place names) are hidden; only the objective's place shows its name over the waypoint.
The Hindi text is a preview translation (`src/game/text.js`), not reviewed.

## Automatic test

```bash
cd preview && npm run build && node test_preview.mjs
```

It starts a small web server, opens the page in headless Chromium (Playwright), waits for the world,
takes screenshots (`out/aerial.png`, `overview.png`, `hero.png`, `npc.png`, `walking.png`, `walk_side.png`,
`seam.png`), holds `W` for 3 s and checks that the hero moved and is still on the ground, that the people
stand on the ground, that the two tiles meet at x = 9 km, that the sound runs and footsteps play while walking,
that a market street has the town ambience, and that there are no console errors.
Results: `out/report.json` (FPS, errors, positions). It exits with 1 when a check fails.
The test runs the page at the high tier (`PREVIEW_Q=low|medium|high`, default `high`), so the screenshots show the
full look; it also takes `morning.png` and `evening.png` (time of day), and its waits count rendered frames.
With software WebGL (no GPU) expect about 0.3 FPS at high and about 1 FPS at low; the checks allow for that.

```bash
cd preview && npm run build && npm run test:mission      # node test_mission.mjs
```

The mission test plays ch01 from start to end with keys and the mouse: start blip and prompt, the start
card, dialogue (also in Hindi), carrying (and a deliberate drop: fail and retry), the stealth part, the
test cutscene (the bird's head must come off), the arrow timer (a deliberate timeout: fail and retry),
picking up the arrows, five shots in the archery lesson, the report and the choice. It also checks that the
places on the school's clear ground stand on their designed spots, that the people are their own built characters
(a stand-in only where the `.glb` is missing), that the walker's labels are hidden, and that people walking at each
other, at the hero and at a house stop or go round (`walkTest`). It fails unless the
mission ends "passed" with the honest outcome, the rewards, two medals or more, and no page errors. It also checks the
sound: the context runs after the first key, the start, failed and passed stingers, footsteps, the music stepping back
in the cutscene, and the bow's creak, twang and whoosh on every shot with thunks in the straw.
To keep the run short with software WebGL it uses test hooks in `window.__preview.game`: `teleport`
(walk distances), `aimAt` (the mouse aim at a target; drawing and letting go still use the mouse) and
`tick` (fast-forward a timer). Screenshots `out/mission/m01_start_blip.png` … and `out/mission/report.json`.
It runs at the low tier (`MISSION_Q=medium` or `high` for more of the look; much slower with software WebGL).

```bash
cd preview && npm run build && node test_all_missions.mjs           # every mission; MISSIONS=a,b or SHARD=3/12
node report_missions.mjs out/missions out/missions_report            # one README.md with a table per chapter
```

`test_all_missions.mjs` plays every mission of `game/missions/` from start to end with the test autopilot
(`src/game/autopilot.js`, on with `?autopilot=1`): a bot that only goes through the mission rules (walks or skips long
roads, talks, picks answer `CHOICE`, skips cutscenes, fights through the health model, shoots real arrows, plays the
minigames, drives and races). Per mission: passed / failed (stage, fail id, reason) / softlock / timeout / page error,
the stand-ins it needed (places not built get flat ground, people not built a built body of the same sex, props a box:
`src/game/systems.js`), the time and 2-4 screenshots (`out/missions/`). Only page errors give exit code 1. The workflow
`missions.yml` runs it in 12 shards on a "Review preview" run's page and pushes the report to the branch
`results-missions`.

```bash
cd preview && npm run build && node test_speed.mjs      # SITE_DIR=<phone pack> for the APK's page; SPEED_UPDATE=1 new baseline
```

The speed test loads the page as a phone sees it (`?q=phone&title=1&stream=1`, a Pixel 7 held sideways, SwiftShader):
it prints the boot marks (`window.__preview.perf.marks`), every long task of the main thread with the step it fell
in, the shaders, textures, draws and triangles (one frame broken down by kind of object), and the frame times of 30 s
of walking (`WALK_S`); `SPEED_PROBE=1` adds what each kind of thing costs a frame (the frame time with it hidden),
`SPEED_SHOT=high` a desktop picture at that tier to compare the look (`out/speed/`). It fails when the time to the
title or the worst long task is worse than `test_speed_baseline.json` by more than 25 % (`SPEED_SLACK`).

```bash
cd preview && npm run build && node test_screens.mjs     # SCREENS_ONLY=desktop|phone for one run, SCREENS_SERIAL=1 one after the other
```

The screens test walks title, the opening (skipped), main menu, chapters, settings (Hindi and the quality tier applied
at once; the sound sliders and the music switch applied and kept), credits, new game, pause (the world frozen and its
sound muffled), the pause map (zoom, a way mark), the journal, save, quit to
title and Continue (position and mission put back), once in a 1280 x 720 window with keyboard and mouse and once as a
Pixel 7 held sideways with touch; then Continue a second time (no mission start card either time). The two runs go
side by side in one browser, and the page runs with `?draw=demand`: the world is drawn only for the pictures (and a
save picture or a menu opened over it), as software WebGL takes seconds a frame; about 3 minutes on a 4-core machine
(19 before). Any request to a host other than the local server fails the test (the phone app has no internet).
The desktop runs at `?q=low`; the phone runs with no `?q=` and checks the page picked the phone tier itself (no image
chain, the 30 FPS cap; about 1100 px across, as software WebGL draws: `test_sharp.mjs` checks the real sizes), its budget in the play view (at most 200 draws a frame; with the phone
pack, `SITE_DIR=` of `mobile_pack.mjs`, also at most 600k triangles), that the pause button answers a tap made while
another finger is held on the walk stick, and that Auto in the settings goes back to the phone tier.
Pictures and `report.json` go to `out/screens/` (the phone's to `out/screens/phone/`).

```bash
cd preview && npm run build && node test_controls.mjs    # CONTROLS_ONLY=desktop|phone, SHEET=<picture sheet .jpg>
```

The controls test drives every action of the hero with real input, once with keyboard and mouse (1280 x 720) and once
as a Pixel 7 held sideways with touch (the stick and the look area by CDP touch events, the buttons by taps and holds):
sprint and bala, sneaking (the mission's stealth meter of a guard 25 m away), jump and vaulting the school's rope fence,
swimming in the Ganga, melee (strike, heavy, block, dodge-roll, kick, lock-on), the weapon wheel, the bow with dhyana,
the horse (whistle, mount, gaits, dismount, the spear it carries), the chariot (called, driven, the mission's vehicle),
the talk menu (namaskara, the way, alms, intimidate: Dharma), eating from the satchel and the quick slot, picking up,
throwing and dropping, the Controls page in English and Hindi, and the JS time of the controls. Pictures and
`report.json` go to `out/controls/`, with a picture sheet of the phone layout.

### Town life

The walker's people (`src/game/townlife.js`, lines in `townlife_words.js`) live a small day like a GTA street: now and
then one leaves his group, walks to the well, a market stall, a shrine, a doorway, the shade platform of a tree or
another group, stands, sits or talks there and walks back; at night most go home (in at a door of a hut or shed of the
school, or a house front) and one or two men at arms stay out; in the morning they come out again. Paths are straight
lines checked when the walk is planned (walls, tree trunks, solid pieces, the rope fences, no house under the feet),
with a turn round one side point; on the way they wait for or step round the hero, each other and the mission's people.
They react to `Commotion` and `Crime` events on `game.bus` and to a weapon drawn and pointed at them (a `Crime`
`brandish`): the people near scream (a line over the head and a toast, English or Hindi), run away, cower, or, the men
at arms, step up and shout; 20-40 s after the last trouble they walk back. The hero's melee blows that land make a
`Commotion` (not those of a practice bout). Running into someone makes him stumble and complain; pushing into him at a
walk makes him step aside. A person the hero talks to stops. The phone tier lets fewer go on errands at once.
`?townlife=0` keeps them standing in their groups.

```bash
cd preview && npm run build && node test_crowd.mjs       # CROWD_ONLY=desktop|perf, CROWD_BASE_SITE=<the page before>
```

The town life test: errands (people move, stay on the ground, nobody inside a wall or a house), the talk menu stops a
person under way, a Commotion (the near ones react and run away, then calm down and come back), a melee blow makes a
Commotion, a pointed weapon makes a Crime `brandish`, running into a person, night and morning; then the phone tier's
JS time and frame time before (`CROWD_BASE_SITE`, or `?townlife=0`) and with town life. Pictures and `report.json` go
to `out/crowd/`.

Hindi text uses two fonts that come with the page (no internet needed, also in the phone app): Noto Sans Devanagari
(menus, HUD) and Tiro Devanagari Hindi (titles, map names), Devanagari letters only, from the npm packages
`@fontsource-variable/noto-sans-devanagari` and `@fontsource/tiro-devanagari-hindi`. `npm run build`
(`src/ui/copy_fonts.mjs`) copies them to `site/fonts/` with their SIL Open Font License files.

## Phone pack (the Android app)

The Android app (`android/`, `.github/workflows/android.yml`) carries the page inside its APK (since MO4 only the first
pack, the rest is downloaded once: below). The desktop page's
models are about 415 MB (each character about 12 MB: some 200k triangles, float geometry, PNG textures), which made
an APK of about 300 MB. `mobile_pack.mjs` makes a phone copy of a built page; the workflow packs that copy, the
desktop page keeps the full models:

```bash
cd preview && npm ci && npm run build
node mobile_pack.mjs site /tmp/site_phone --report /tmp/pack_report.json   # about 75 s on 4 cores
SITE_DIR=/tmp/site_phone node serve.mjs                                    # the tests take SITE_DIR too
SITE_DIR=/tmp/site_phone MISSION_Q=low node test_mission.mjs
```

- characters: simplified with meshoptimizer to about 32k triangles a person (31-44k: hair cards, lashes, brows and
  eyes are kept as they are). The skin mesh (face, hands) has its own small error limit (0.8 mm); one error limit for
  the clothes is found to fit the rest of the budget (at least 10k triangles; tight parts such as blouses, straps and
  jewellery at half that error, so the skin does not poke through). Strand beards, moustaches and long hair (thin
  tubes) keep their tubes: each strand loses the rings a straight piece follows within 2 mm, and past 12k triangles a
  mesh keeps fewer, thicker strands. Animation keys that change nothing are dropped, textures are WebP at most
  1024 px (hair cards and brows 512 px), and the extra vertex colour layers three.js never reads are dropped;
- every `.glb`: `EXT_meshopt_compression` (UVs, colours, skin weights quantized; normals and animation keys packed by
  meshopt's filters; the town's repeating UVs as 16 bit with `KHR_texture_transform`). Positions stay float32, and the
  tiles' (ground, town) stay bit for bit: the game reads ground heights, colliders and the ground grid from them; the
  tiles are not simplified;
- animals and props: WebP textures at 512 px, meshopt; the tree models: meshopt;
- every node, mesh, material, skin joint and animation name, the hierarchy and the extras are checked to be the same
  after packing, for every file (people.js finds bones, sockets and parts by name);
- JSON minified, JPEG / PNG re-compressed (same names and sizes), the sourcemap and the files the page never loads left
  out (character portraits, tile review renders, `<id>_static.glb` where the tile has `<id>_static_pbr.glb`).

The page's GLTFLoaders carry the meshopt decoder (`src/gltf.js`); WebP is native in Android's WebView and in desktop
browsers, and the unpacked desktop models load as before. In the APK the `.glb` files are zipped (about a third
smaller again); images and fonts are stored as they are (`android/app/build.gradle`). The app hands each file to the WebView as a stream
(`MainActivity.serve`, on one of the WebView's own threads, never the UI thread; read front to back with
`ACCESS_STREAMING`; a file stored as it is gets its size as Content-Length), and Safe Browsing is off (every page is
the app's own).

### Small first download, the rest streamed once (doc 18 MO4)

The phone pack made an APK of about 29 MB. `pack_split.mjs` splits it: what the first minutes need stays in the APK,
the rest is downloaded once, in the background, on first play, and kept by the app:

```bash
node pack_split.mjs /tmp/site_phone /tmp/split --url-base https://github.com/OWNER/REPO/releases/download/android-preview/
# -> /tmp/split/base (the page for the APK) and /tmp/split/packs/rathayuga-<pack>-<hash>.zip (release assets)
PHONE_SITE=/tmp/site_phone node test_download.mjs      # the whole plan played in a desktop browser (about 15 min)
```

- **First pack (in the APK)**: the page, the code, the fonts, every game data file; the shared ground and wall pictures;
  the tile under the start (`t_08_09`: the school of arms and the west gate, where the cold open is played) and every
  tile beside it whose two models are under 0.45 MB zipped; the
  placements and ground colours of every tile (the map and the radar show the whole world from the start);
  the hero and every person of the cold open and chapter 1 (`PEOPLE` in `src/game/game.js`, read by the script) and
  three ordinary bodies (a soldier, a woman, an old man) who stand in for whoever is still to come; the beasts chapters 1 and 2 tell of (the horse,
  the bullock, the dog, the calf and the doe: `test_first_beasts.mjs`); the school's archery targets and weapon racks; the
  bark and leaf pictures of the far trees. Measured on the current models: **about 17 MB as an APK** (estimated by
  the script from each file's zipped size, budget 19 MB; the workflow prints the real APK size, about 1 MB more).
- **Downloaded once**, in this order: `world` (the other tiles, the near tree models, the other village props and the
  animals: the places the goals name come first), `town` (the other ordinary bodies: the crowd), `people1` (the persons who first appear in chapters 1 to 4),
  `people2` (5 to 10), `people3` (11 to 18). A person whose own body is not in yet is shown by an ordinary body of his
  age and sex and changes to his own while the player does not see him (`src/game/swap.js`). Measured with 151 people, 8 tiles
  and 17 animals: `world` 17.2 MB, `town` 16.3 MB, `people1` 25.0 MB, `people2` 10.9 MB, `people3` 25.2 MB, together 94.6 MB.
  Each zip is the same bytes for the same files (fixed times, sorted
  names), so its name, a hash, changes only when its files do. `assets/content.json` (for the page: which file is in
  which pack) and `assets/content.txt` (for the app: each pack's address, size and SHA-256) are written into the APK;
  `manifest.json` names the list (`content`), so the desktop page, which has none, never asks for it.
- **The app** (`android/`: `ContentPacks.java`, `ContentBridge.java`): from the first launch a low-priority thread
  fetches the packs from the release `android-preview` of this public repository (the INTERNET permission is used by
  this downloader only; the page itself still cannot reach any other host). A pack is downloaded to a `.part` file and
  resumed with an HTTP Range request after a dropped connection; checked (size and SHA-256 must be the APK's), then
  unpacked into a temporary folder (names with `..` refused) and renamed into place in one step, so it is used whole
  or not at all. Offline it waits and tries again every 5 s; after a failure 5 s, doubling to 2 min, while the app is
  open. `MainActivity.serve` reads the APK's files first and then the packs that are in, on the same private https
  address, so the page sees one site. After both packs are in, the game never needs a network again. Folders of packs
  an older APK used are deleted. The service worker of the web page (`src/ui/offline.js`) is not used in the app: a
  release file has no CORS headers for the page's private address, and the app's own files survive a cleared WebView
  cache.
- **The page** (`src/ui/content.js`) knows which files are still to come and plays without them; it never asks for one
  before its pack is in: a tile still to come is not loaded (`World.load`, `stream()`; the far land covers its
  square, and the hero stops at its edge, as at the edge of the built world); a person whose body is still to come is
  played by a body that is here, of the same sex (not the hero's), in their own clothes colours (`bodyUrl`, main.js
  `loadCharacter`); a model still to come (props, animals, the near trees, the carts' bullocks, an encounter's animal)
  waits for its pack (`src/gltf.js`), and the lists the loading screen waits for only hold what is here (`life.js`,
  `world.js`). When a pack comes in mid-play, the big tiles stream in as the hero comes near (within a second when he
  is next to them), the tree, prop and animal models are put into the world at the next update; a person already
  standing keeps the borrowed body until they come again. The app answers `window.RathayugaContent.state()`
  (`{ online, packs: [{ id, state, got, bytes }] }`, read once a second until every pack is in).
- **The chip** (`src/ui/content_chip.js`): a small pill at the bottom left of the title, the menus and the pause
  screen: "Downloading world 42% of 94 MB" with a thin bar, "More world when online" or "No space on the phone"; "World ready" for a few seconds when
  it is done, and once as a toast in play. Nothing in play while it downloads; it never blocks anything.
- **CI** (`.github/workflows/android.yml`): the APK job splits the phone pack after packing it and uploads the packs
  as the artifact `rathayuga-content`; the phone job turns the emulator's network off (the first run is played
  offline: the first pack must be enough; `phone_check.mjs` checks the page knows the rest and asks the app about
  it). When the test passed, and only on the branch `game-pipeline`, the job `publish` uploads the packs to the
  release and then the APK that names them; on other branches the APK stays an artifact of the run. Each published build
  uploads its packs again (which dates them); packs no build has used for 14 days are deleted.
- **`test_download.mjs`**: splits the phone pack with this commit's code, then plays the app in Chromium: one local
  server is the app's address (the first pack, then the packs that are in), the app's own `ContentPacks.java` runs on
  the desktop JVM (compiled with javac), a second server is the release (Range, a connection dropped half way, offline
  on demand). (A) First run with no network: the title's chip; New game, the cold open, chapter 1 played to its end by
  the autopilot, its people in their own bodies, no request for a file still to come. (B) The network comes: both
  packs come in while the hero walks on (one connection dropped and resumed), the pause screen's chip shows how far,
  then the big tiles, every prop and animal model and the near trees come into the world. (C) A new launch offline:
  everything is there from the start, the release is never asked. Pictures and report in `out/download/`.

Limits: the download only runs while the app is open (no background service), on any network (17 MB, no Wi-Fi-only
choice yet); a first run that stays offline plays without the palace quarter, the fields west of the gate, the near
tree models, most props and animals, and with borrowed bodies for people outside chapter 1 (their names and colours
stay theirs); an APK older than two weeks whose packs were deleted from the release plays its first pack only (a new
build fixes it). The desktop and web page are unchanged.

## Look and quality tiers

`src/render/` makes the picture (`look.js`, `groundlife.js`, `quality.js`):

- **Light**: a sun of about 5 (relative units) and a sky dome of about a sixth of that, coloured by the time of day
  (`T`): morning gold and low from the east, noon white and harsh, afternoon warm, evening orange and long shadows.
  The sky is the three.js `Sky` shader; the same sky (with a warm ground under it) is made into an environment map
  (PMREM), so every material gets sky light from above, warm bounce from below and sky reflections (gold shines).
- **Shadows**: cascaded shadow maps (three.js `CSM`, soft PCF, fading between cascades, fitted to the view and snapped
  to texels so they do not shimmer). People also have a soft contact shadow under their feet.
- **Image chain** (`postprocessing` + `n8ao`, exact versions in `package.json`): ambient occlusion (N8AO), depth of field
  in cutscenes (focused on the one the shot looks at), exponential height haze coloured like the horizon and glowing
  toward the sun, exposure, bloom on the sky and the brightest highlights, ACES filmic tone mapping, a colour grade
  per time of day (`phone.js` GRADE_CORE, the same on the phone: saturation with vibrance, so dull dust and leaves gain
  colour while skin and red cloth do not glow; cool shadows and warm highlights; contrast as a filmic S-curve that rolls
  off deep shade and the bright sky instead of clipping them), vignette and fine grain, SMAA anti-aliasing.
- **Ground life**: instanced tufts of dry and green grass in patches, small weeds, pebbles, and dry leaves under the
  trees, on open ground only (the tile's roads, yards, fields, water and house footprints are drawn into a 1 m mask),
  swaying in the wind and growing out of the ground with distance; dust puffs from running feet; floating dust
  motes that light up toward a low sun. Small wild flowers grow in the thickest grass; none on paths or the ring.
- **Ground detail** (`terrain.js`): every ground photo gets lighter dust and darker earth over tens of metres, some
  redder or greyer earth, dry grass cover in patches and damp spots, all from one small tiling noise texture, and is
  kept matte. The base photo is read a second time, larger and turned, so it does not repeat. A painted map of the
  school of arms adds the footpaths, worn and damp patches and the packed clay of the wrestling ring. The fine grain of
  dry earth the soft ground photos lack (clods, crumbs and small pale stones a few decimetres across, from the same
  noise read at 6 m) is on the base layer in every tier, and the dust is kept pale and greyish rather than orange. The
  low tier reads less: one slow noise size, the photo once; the layers blended over the base get the slow patches only
  (the phone's low step: nothing).
- **Clouds** (`clouds.js`): a dome with soft drifting clouds from the same noise, lit by the sun of the hour, fading
  into the haze at the horizon.
- **School of arms** (`src/school.js`, models in `kit.js`): the ch01 ground is dressed from the mission data. Huts,
  sheds, a well, a wrestling ring with straw dummies, archery butts on side lanes, weapon racks, rope fences, pots, a
  banyan with the teacher's seat, a peepal, date palms and groves of the tree models. Every piece keeps clear of the
  mission's places, the paths between them, the shooting lane and the bird tree; what does not fit is left out
  (`world.dress.skipped`). All of it is made in code from wood, thatch, straw, rope, clay, cloth and stone and merged
  into a few meshes per material. Nothing is a true circle or a clean colour: the round huts' walls and thatch cones
  waver, lean and sag a little, the eaves hang raggedly, and the weathering is in the vertex colours (mud walls darker
  in the splash zone near the ground and in the shade of the eaves, thatch grey and dark toward the eaves, paler where
  it was patched higher up).
- **Far trees** (`world.js`): clumps of leaves with a pattern of lit sprays and dark gaps, darker underneath; toward the
  outline of each clump the gaps are cut away, so a crown is ragged against the sky, not a smooth ball. Their greens
  are the dusty olive of the dry season, a few yellower or browner.
- **Camera**: over the right shoulder, a critically damped spring on the hero's head (softer up and down), pulls in
  in front of walls and eases back out, a wider view when running, a small step bob and sway.
- **Characters**: skin with wrap lighting that turns red at the edge of the light (roughness 0.6, the sky's reflection
  at three quarters: a soft sheen, not a plastic gloss), cloth (sky reflection at 0.8) and hair as physical materials
  with sheen, jewellery and weapons as real metal (metalness 1) reflecting the sky.
- **People in the walker** stand in small groups, take turns talking (the `talk` clip), shift their weight (the idle
  clip at different speeds), look at whoever talks and now and then at the player, and turn to him when he comes close;
  one sits (`sit_cross`).

| tier | shadows | AO | bloom, SMAA, depth of field | grass radius | for |
|---|---|---|---|---|---|
| `high` | 3 cascades, 2048, 260 m | full resolution | yes | 42 m | computers with a GPU (default) |
| `medium` | 2 cascades, 1024, 140 m | half resolution | yes | 30 m | laptops |
| `low` | 1 cascade, 1024, 70 m | no | no | 18 m | software WebGL (default there), the mission test |
| `phone` | 1 map, 1024, 26 m round the hero, every other frame | no | no image chain at all | 13 m | phones, tablets, the Android app (default there) |

Without `?q=` the page starts at high (phone on phones and tablets, the Android emulator included; low with software
WebGL such as SwiftShader) and steps down a tier while the frame rate stays under 24 FPS (`window.__preview.quality()`
shows the tier, why, the drawing size, the frame cap, the main thread's ms a frame and the draws and triangles).
Haze, tone mapping and the colour grade are on in every tier, so low and phone still have the same colours.

The **phone tier** (`src/render/quality.js`, `phone.js`, `crowd.js`) is made for a mid-range phone (Snapdragon 6xx/7xx,
Mali-G57 class, 1080 x 2400): about 200 draws and 600k triangles a frame at the school of arms, a steady 30 FPS.
- The picture is drawn straight to the screen with every point of the screen its own (2400 across on the usual phone; a
  finer screen 2400 in Auto, all of them in "Clear picture"; `quality.js` WIDTHS; 1920 stretched over 2400 was soft, the
  first APK's 1116 a blur). The browser says how many points the canvas really covers (`look.js` watchView: 2400 / 2.625
  is 914.29 CSS pixels, and 914 of them made 2399). The GPU's own anti-aliasing, also for the cut-out edges of leaves,
  grass and hair (alpha to coverage). At most 30 frames a second (every 2nd refresh on 60 Hz; the Android app asks for a
  60 Hz screen and the sustained performance mode).
- **The phone's strength decides, and the sharpness goes last**: a good phone starts at all its points; when frames come
  late, the shadow, the view distance, the grass and the far people go first (step 1), then a little of the width (1920),
  the rest (1440) only on the lightest step. A weak GPU (step 1) begins at 1680 and goes up while it keeps up; one of the
  weakest, or a phone with little memory (step 2), is smooth first: 1280, at most 1600. One frame in ten late for 6 s
  counts as slow. A step up that fails is tried again after a longer and longer wait, and when a smaller picture is no
  faster (the processor is what is slow) the sharp one comes back. `test_sharp.mjs` plays phones of every speed through
  these rules.
- **Near the eye** the pictures have a point every 5 to 12 mm and the screen one every 2: `grit.js` lays sand, crumbs,
  small stones and straw over the earth and a fine grit over walls (`phone.js` grain), `gear_picture.js` gives weapons,
  shields and the chariot their hide, leather, wood, metal and cane. Both are made in code, nothing to download: 1.4 and
  2.8 MB on the graphics card (step 1: 0.35 and 0.7; step 2: none and 0.2).
- **People from near**: `skin_picture.js` makes one more small picture (1.4 MB; step 1: 0.35; step 2: 0.09): pores and
  fine lines of skin, the weave of cloth, the grain of leather. `people_look.js` reads it once a point, on skin to 5 m.
  A woman's and a child's skin have 0.4 of it (`people.js` softSkin). `test_skin.mjs` measures it and that no colour changes.
- Pictures seen at a slant are read 8 times (4 and 2 on the weaker steps), a little sharper than usual while the picture
  is stretched to the screen (`PH.hazeSharp`), and near walls and earth get a fine grain of their own (`phone.js` grain).
- No image chain: the height haze is laid on in every material's own shader, and the exposure, ACES tone mapping,
  colour grade and vignette are three.js's custom tone mapping at the end of every material (`phone.js`, the values
  of the time of day shared by all materials); the sky and clouds get the haze over the horizon in their shaders.
- One 1024 sun shadow map 26 m each way round the hero (snapped to its texels, drawn every other frame); only the
  hero, the near trees, the props and the dressed school throw shadows; the other people keep their contact shadow.
- A short view: everything fades into the haze from 310 to 520 m and nothing farther is drawn (tiles, far trees);
  the town's big meshes are drawn in pieces of 250 m (100 m for the fine timber beams, pots and gold work, drawn only
  within 140-160 m), so the pieces behind the camera or far off cost nothing; far trees are a simple model of three
  clumps and the trunk in one draw; the props within 70 m (their full model within 14 m), the real trees within 46 m.
- People: the parts of a character that share a material are one mesh (every tier: about half the draws); off screen a
  person is not drawn and is animated every 8th frame, past 14 / 32 m every 2nd / 4th frame; past 11 m a person is one
  simplified mesh with the colours of its materials (one draw instead of 10 to 20). Animals likewise. Cloth and hair
  are standard materials (no sheen).
- The shaders of the start area, its textures and one whole frame with the sun's shadow map are made under the
  loading screen, a shader at a time (`src/render/warmup.js`); the rest streams in after the title (Loading, above).
  Fewer shaders to make: the characters' physical materials (glTF specular, sheen) are standard ones, see-through
  two-sided parts (hair cards, brows, the eyes, the water) are drawn in one pass (one shader, one draw, not two), and
  the town's photo materials share one shader (their picture and repeat are uniforms).
- Fewer triangles: the real trees' trunks with about a quarter of their triangles (meshoptimizer, 12k to 3k), their
  leaf cards halved and each kept card made larger (the low step: 40 % of them); a fine-detail town material of 6000
  triangles or fewer is one draw, not six pieces; people's contact shadows are not drawn past 26 m.
- A phone starts at the phone tier and steps up to low only once, if a probe without the cap a few seconds into play
  shows 57+ frames a second; it comes back down (and stays) if low then runs under 24.
- **Low step** (`phone-low`, `quality.js` PHONE_STEPS) for weak GPUs: no sun shadow map (the soft patch under people's
  feet stays), the view fades out by 340 m, the ground's photos without relief (no normal or roughness maps) and no
  painted detail on the layers blended over the base, grass within 10 m on a wider grid, real trees within 32 m and
  props within 48 m, three animals, no dust in the air, people animated less often (every frame within 9 m, every 2nd
  / 4th past 9 / 22 m, every 12th out of view, the far mesh from 8 m) and the far people's mesh about an eighth of
  their triangles, 1680 px across. A phone starts there when the GPU's name says it is weak
  (Mali-T, Mali-G31 to G68, Mali-4xx, Adreno under 620, PowerVR, software graphics; 3 GB of memory or less), and comes
  down to it in play when frames stay slower than 25 a second for 6 s at the lowest drawing size; it does not go back
  up in that run (unless the frames keep up for 90 s at the lower step: thermal.js tries the step above again, at
  most three times, waiting twice as long after each failed try). The step changes no shader but the ground's few
  (the shadow map is cleared once and not drawn again).
- **Lite step** (`phone-lite`, doc 18 MO6) for 3 GB phones: no grass, the view closes at 250 m, 1280 px across for a
  phone that starts there,
  16 real trees, 24 props and one animal round the hero, past 20 m only the 12 nearest people in view drawn, far people
  animated less often again; a phone that starts there (the browser says 2 GB of memory or less; Mali-T, Mali-4xx,
  Mali-G31/G51/G52, Adreno under 510, PowerVR GE8xxx) also sends every picture to the GPU at 512 px at most.
- **Heat** (`src/render/thermal.js`, doc 18 MO3): in Auto the step goes down as the phone heats up and back up after
  it cooled. The Android app tells the page its thermal headroom and status and whether the battery saver is on
  (`window.RathayugaDevice.state()`, `android/.../DeviceBridge.java`); in a browser the frame time and the Battery
  Status API do the work. Headroom 0.7 for 2 s: step 1; 0.85: step 2; 0.9: 24 frames a second and a quiet "Phone warm"
  note once. Back up one step after 20 s under 0.55 / 0.75 (40 s, 80 s ... when it heats again within a minute).
  The battery saver lays the Battery overlay on in Auto.
- **Graphics** (Settings > Display): Auto / Clear picture / Smooth play / Save battery (saved as `auto`, `high`,
  `balanced`, `battery`, as before). On a phone: Auto as above; Clear picture: up to 2400 px across, not under 1680; Smooth
  play: 1440 px across at 60 frames a second where the phone keeps up with them, else 30; Save battery: the
  Battery overlay (30 fps, 1280 px across, no shadow, less grass, fewer trees, props, animals, people animated less
  often, the minimap drawn 4 times a second); on a computer: the high and medium tiers, and the low tier with the
  overlay (no shadows, 0.75 pixel ratio, 30 fps). `node test_thermal.mjs` checks all of it.
- Mid-sized town meshes (6k to 30k triangles) are drawn in quarters of the tile, the fine-detail ones with few
  triangles in 250 m pieces (fewer draws).

## Sound

`src/audio/` makes every sound in code with the Web Audio API: no sound files, nothing from the internet, so it also
works in the offline phone app. `synth.js` holds the recipes (filtered noise, additive tones with moving formants,
plucked strings, struck modes) that fill small buffers; `audio.js` plays them; `ambience.js` and `music.js` decide
what plays where and when.

- **Ambience by place and hour**: loops of wind in the grass, leaves (near trees), a river (near water), a town far
  off (talk, a smith's hammer, a cart, near a settlement), crickets (evening) and cicadas (noon heat), mixed by what
  is round the camera twice a second and crossfaded slowly. Birds call from the tree crowns near you: koel, mynah,
  crows, sparrows, a peacock now and then; an owl in the evening. Fewer birds in town, more in the morning.
- **Animals and props** (positional, they move with their source): cows, calves and bullocks low, their bells ring
  as they walk, goats bleat, dogs bark, hens cluck, a cock crows in the morning, horses snort; a well's rope and
  pot, a grindstone, a mortar, a winnowing tray, a cart creaking; a hearth crackles and a stall has its talk.
- **Footsteps** on the heel strikes of the walk and run clips (or the walk cycle made in code), by the ground under
  the foot: grass, sand, dirt, packed earth, stone (a floor above the ground), water; louder when running, softer
  for the people near you.
- **Archery**: the bow creaks as it is drawn, twangs on release with the arrow's whoosh, and the arrow thunks into
  straw, wood, the ground or a person; a short draw just lets the string back.
- **Menus and missions**: move, change, choose, back, pause and resume; mission start, objective done, pick-up, the
  MISSION PASSED and failed stingers. Under the pause menu the world is muffled (low-pass) and quieter.
- **Music** in an Indian classical feel, made while it plays: a tanpura drone on Sa (C#), now and then a short
  bansuri phrase in the raga of the hour (Bhairav in the morning, Brindavani Sarang at noon, Bhimpalasi in the
  afternoon, Yaman in the evening) with slides and grace notes, and a soft keherwa on the tabla while you are in
  action (archery, stealth, a timer, a fight or a race). It steps back under dialogue, cutscenes and stingers.
- **Settings**: master, music on/off, music, effects and ambience volume (kept with the other settings). The sound
  stops when the page is hidden or the phone app goes to the background, and comes back with it.
- **Cost**: one shared reverb (a made impulse response), at most 22 voices at once (the least important one gives
  way), pooled panner chains, no work per frame beyond setting a few gains. The long loops (about 1.4 s of work in
  all) are made in small pieces between frames over the first seconds; the music starts once its drone is made.
  `window.__preview.audio.state()` shows the context, voices, the ambience bed and levels, the music, the volumes,
  what played (`counts`) and the cost per frame.

## Files

- `build_assets.py` — collects tiles and characters from `pipeline/out/` into `site/assets/` + `manifest.json`
- `src/main.js` — page start, walking, camera, the walker's people, HUD, minimap, test hooks
- `src/render/look.js` — sky, sun, cascaded shadows, environment map, haze, dust motes, image chain, time of day
- `src/render/groundlife.js` — grass, flowers, pebbles, leaves on open ground; dust from feet
- `src/render/terrain.js` — ground detail (noise, painted paths and patches); `clouds.js` — the cloud dome
- `src/render/kit.js` — period models made in code (huts, sheds, well, dummies, fences, banyan, peepal, palms)
- `src/school.js` — dresses the school of arms (ch01) from the mission and location data
- `src/render/quality.js` — the quality tiers, the frame-rate watch and the phone's dynamic resolution;
  `phone.js` — the phone tier's haze, tone mapping and grade in the materials; `crowd.js` — the phone's people and
  animals out of view and far (culling, animation rate, the far mesh)
- `src/ui/tap.js` — taps on a touch screen answered at once
- `src/world.js` — tiles: ground, static town mesh, trees (near and far), floating origin, ground height
- `src/people.js` — characters: colours, skin / cloth / metal shading, contact shadow, arm pose, rigid clothes hung on
  bones, clips and walk cycle, head turns, name tags
- `src/materials.js` — town and ground materials (box-projected photo textures)
- `src/audio/` — the sound: `audio.js` (context, buses, voices, footsteps, game calls), `synth.js` (every sound made
  in code), `ambience.js` (beds, birds, animals, props by place and hour), `music.js` (tanpura, bansuri, tabla)
- `site/index.html` — the page; `serve.mjs` — tiny static server; `test_preview.mjs` — the automatic test
- `mobile_pack.mjs` — the phone copy of the page for the Android app; `src/gltf.js` — the GLTFLoader with the meshopt
  decoder (in workers)
- `pack_split.mjs` — the APK's first pack and the packs the app downloads once; `src/ui/content.js` — what is still to
  come, and playing without it; `src/ui/content_chip.js` — the download chip; `test_download.mjs` — the test
  (`android/app/.../ContentPacks.java` is the app's downloader)
- `src/workers/` — the workers (meshopt unpacking, tile BVH, sound making), bundled by `npm run build` into
  `*.gen.txt` (not in git) that `app.js` carries as text; `src/render/bvh.js` — the tile BVHs in the worker;
  `src/render/perf.js` — load marks and long tasks; `src/ui/perf.js` — the performance readout
- `src/game/mission.js` — mission runner (port of the C# core), `game.js` — places, people, props, stealth,
  archery, cutscene cameras, blips; `hud.js` — objective, subtitles, timers, start card, fail and pass screens;
  `archery.js` — bow, arrows, straw target, wooden bird; `text.js` — names and the Hindi text;
  `copy_data.mjs` — copies the game data for the page; `test_mission.mjs` — the mission test;
  `systems.js` — the generic mission systems (health, fights, escort, races, minigames, stand-ins); `autopilot.js` —
  the test bot; `test_all_missions.mjs` / `report_missions.mjs` — every mission, and its report
- `src/game/campaign.js` — the story campaign (blips, chapters, random events, Dharma and choices, endings);
  `src/ui/story.js` — the cold open, "Your path", the ending sequence; `src/ui/coldfight.js` — the cold open's
  fight; `src/game/opening.js` — the horse and the town after ch01; `test_campaign.mjs` — the campaign test;
  `test_opening.mjs` — the first minutes; `test_roamqa.mjs` — the bugs found by playing New game to a long free roam as
  a player does, on a phone and a desktop (E by the horse, prompts over cutscenes, the crier's quotes, build words on
  name tags, no Trade from the saddle, a flight on horseback from the watch, names out of the HUD's top band;
  `ROAMQA_PARTS=mount,banner,echo,market,flee,labels`, about 15 minutes with software WebGL)
- `src/ui/` — the screens round the world: `ui.js` (title, opening, main menu, chapters, loading, pause, journal,
  settings, saves, credits; keyboard, mouse, touch, gamepad), `map.js` (pause map), `cine.js` (title and opening
  cameras), `session.js` (new game, save and restore of the running game), `saves.js` (save slots, doc 11 C11),
  `settings.js`, `strings.js` (English and Hindi words, opening narration, tips), `make_data.mjs` (chapters, missions
  and map data for the menus, `site/assets/game/ui_data.json`), `copy_fonts.mjs` (the Hindi fonts to `site/fonts/`);
  `test_screens.mjs` — the screens test
- `src/ui/profiles.js` (the player profiles' store, `scopeKey`), `profile_ui.js` (who is playing, the player chip,
  Players, the mission complete card), `journey.js` (the progress model and the Journey screen), `profile_words.js`
  (their words in English and Hindi, the crests); `test_profile.mjs` — their test
- `src/game/player/` — the hero's controls (above); `src/ui/controls.js`, `controls_page.js` — the touch layout and the
  Controls page; `test_controls.mjs` — the controls test
- `src/game/townlife.js`, `townlife_words.js` — town life: errands, night and day, reactions; `test_crowd.mjs` — its test
