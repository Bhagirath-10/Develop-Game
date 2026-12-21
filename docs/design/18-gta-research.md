# 18 · What the best open-world games do, and what RATHAYUGA should build next

Game: **RATHAYUGA — Rise of a Maharathi**. Build today: three.js browser game (`preview/`) and the Android app
(`android/`). Unreal is planned (doc 17).

The owner wants: **GTA feel** — curiosity, freedom, choices that change the ending, a clean UI, clear progress.

This document studies GTA V, GTA VI, Red Dead Redemption 2 (RDR2), Ghost of Tsushima (GoT) and Ghost of Yōtei,
Assassin's Creed (AC) Origins / Odyssey / Mirage / Shadows, Kingdom Come: Deliverance II (KCD2),
Black Myth: Wukong, mobile hits (GTA San Andreas / Vice City mobile, Genshin Impact, Free Fire, BGMI),
and 2025-2026 player trends. Every pattern ends in a buildable task for our game.

Written 2026-12-13, three and a half weeks after the GTA VI launch (19 Nov 2026).
Companion docs: 02 (missions), 11 (HUD, save, controls), 12 (living world), 16 (player feedback).

---

## How to read this

| mark | meaning |
|---|---|
| **P0** | do next. Biggest gain in "feels like GTA", clarity or mobile comfort. Before the next public build. |
| **P1** | before a public beta. |
| **P2** | later polish. |
| **S / M / L** | effort for one developer: **S** ≤ 2 days, **M** ≤ 2 weeks, **L** > 2 weeks. |
| **[src]** | backed by a source in the table (search extract). |
| **(mem)** | from memory, not checked this session. Check before quoting to anyone. |
| **[EPIC]** | from the Mahabharata. **[EPIC?]** = check the text in `docs/research/` before using. |
| **Have** | what the current build already has (read from `preview/src`). |

Note on priorities: doc 16 uses P1/P2/P3. Here **P0 = doc 16's P1** (blocker), P1 = P2, P2 = P3.

**How sure is this?** Web search worked; **opening pages did not** (the session's network blocks most hosts).
So every claim comes from **search-result extracts**. Quotes are approximate. GTA VI facts come from launch
reviews and guides written in its first weeks; guides disagree on some details (marked).

Pattern ids: **OB** onboarding · **HUD** screen and touch · **MS** missions and progress · **CU** curiosity ·
**CE** consequences and endings · **MO** mobile performance and sessions.

---

## Part 0 — The P0 list at a glance

| # | id | build this | effort |
|---|---|---|---|
| 1 | OB1 | Make the cold open **playable** (90 s, cannot die), then the title card | M |
| 2 | OB3 | **Free roam by minute 8.** Shorten "School of Arms" chores; first freedom beat = take a horse | M |
| 3 | OB4 | Teach by doing: one verb at a time, one-line prompts, no tutorial pages | S |
| 4 | OB7 | Title screen: **Continue** first, dark launch, back in play in < 10 s | S |
| 5 | HUD1 | Contextual HUD: three modes (Classic / Fade / Compass); only what changed is shown | M |
| 6 | HUD3 | Touch sets per state (foot / horse / chariot / bow / stealth), 48 dp minimum, layout editor | M |
| 7 | HUD4 | One context button ("Kriya") whose icon says what it will do; ≤ 6 buttons on foot | S |
| 8 | HUD5 | Safe areas, Devanagari text size, thumb zones | S |
| 9 | MS1 | Mission start card with **minutes**, goal, giver, hero | S |
| 10 | MS2 | Pass screen: copper / silver / gold medals, stacking, **Replay** from the journal | M |
| 11 | MS3 | Fail screen: **why** you failed + one tip + Retry / Skip checkpoint | S |
| 12 | MS4 | Mission length audit: story ≤ 12 min, checkpoints ≤ 3 min apart | M |
| 13 | MS5 | Progress map: the **18 Parvas** scroll with nodes, branches, % | M |
| 14 | CU1 | Rumours mark a **rough circle** on the map, not a pin | S |
| 15 | CU2 | Random encounters with **no icon**, found by sound; 12 period-true scenes | M |
| 16 | CE1 | Endings from **systems across the whole game** + the last choice; no "obviously best" ending | M |
| 17 | CE2 | Remind the player: "Drona will remember this." (rare) and pay it off later by name | S |
| 18 | CE3 | Show the consequence where it bites: price, greeting, closed gate — with the reason | S |
| 19 | CE7 | Rule: never limit saves; autosave right after every big choice | S |
| 20 | MO1 | Save on suspend; resume to the exact spot | S |
| 21 | MO2 | Session-shaped play: "Next" card with three choices and their minutes | M |
| 22 | MO3 | Thermal-aware quality and a 30 fps battery mode | M |
| 23 | MO5 | Offline: service worker + IndexedDB saves + persistent storage | S |

---

# Part 1 — The first 10 minutes: onboarding and the hook

### What the reference games do

| game | opening | what players say | source |
|---|---|---|---|
| GTA V | Prologue: a bank robbery in North Yankton, 9 years earlier. It **is** the tutorial: messages teach the radar and walking during the heist. | Sets up the heroes and the central lie of the story. Critics: some early missions are too complex for an opening. | https://gtaintel.com/news/gta-5-north-yankton-prologue-explained · https://www.grandtheftwiki.com/Prologue_(GTA_V) · https://www.escapistmagazine.com/?p=58312 |
| GTA VI | One-mission prologue, then 5 chapters. | **Most common complaint: slow opening.** One reviewer: it became "the GTA she expected" around Chapter 3, ~25 h in. Early work: drop, clear, deliver, return. | https://www.martincid.com/technology-sv/gta-6-reviews-metacritic-99-slow-start-frame-rate/ · https://www.thenationalnews.com/arts-culture/pop-culture/2026/11/18/gta-6-reviews-metacritic/ · https://spawningpoint.com/article/gta-6-chapters-mission-list-and-endings-guide-2026 |
| RDR2 | Chapter 1 in the snow (Colter): slow, linear, teaches hunting. | "About five minutes of real gameplay in the first mission." Others defend the slow tempo. | https://segmentnext.com/red-dead-redemption-2-review · https://screenrant.com/red-dead-redemption-rdr2-slow-boring-rockstar-games |
| KCD2 | Long prologue; estimates 2 to 10 hours. | "I hated my first 10 hours" (Game Informer). Heavy dialogue, sparse play. | https://gameinformer.com/review/kingdom-come-deliverance-ii/a-medieval-day-epic · https://kotaku.com/kingdom-come-deliverance-2-preview-medieval-rpg-1851626849 |
| Black Myth: Wukong | Bombastic prologue: a boss fight (Erlang) you **cannot lose**, used to practise controls. Then the real story. | "Fast and to the point"; best action opening in years. | https://www.pcgamer.com/games/action/black-myth-wukong-has-the-most-bombastic-action-game-opening-since-2010s-greats-god-of-war-3-and-asuras-wrath · https://game8.co/games/Black-Myth-Wukong/archives/468231 |
| Ghost of Tsushima | Opens on Komoda Beach: a hopeless battle that is also the combat tutorial. A famous **title drop** comes later, riding into a field of flowers. | One of the best-remembered openings and title cards. | https://www.ludo.guide/guide/ghost-of-tsushima/walkthrough-story/main-walkthrough/prologue/komoda-beach-battle · https://whatculture.com/gaming/10-most-epic-title-card-drops-in-video-games?page=2 |
| Genshin Impact (mobile) | Bright white launch screen. | Players complain of being "flashbanged" on start; Star Rail's dark launch is a relief. | https://www.gamesradar.com/genshin-impact-players-in-shambles-as-honkai-star-rail-beats-them-to-features-theyve-wanted-for-years |

**Lesson.** Open on action you control, teach inside it, then give freedom fast. Slow openings are the
number-one complaint about GTA VI, RDR2 and KCD2 — and those games have huge marketing to carry players
through. We do not.

**Have:** a non-interactive cold open (`preview/src/ui/story.js`: the night raid of chapter 17 at a camp gate,
Kripa and a fleeing man, shown as a question). The first mission, `ch01_school_of_arms`, has the stages
`intro → carry_bows → set_target → the_test → collect_arrows → practice → report` — mostly chores.
There is no playable prologue (`prologue.done` is set true at start).

### Patterns

#### OB1 · Playable cold open, cannot die — **P0 · M**
- **Reference:** GTA V prologue heist; Black Myth's unlosable Erlang fight; GoT Komoda Beach. [src above]
- **Why players like it:** the first minute shows the game's promise (war, chariots, choice) and the hands learn by playing.
- **Our build:** keep the existing night-raid scene, but give control after the first shot.
  - 0:00–0:20 cutscene (have). 0:20–1:40 the hero holds the camp gate with a spear: **move, strike, dodge, one takedown**.
  - Health never drops below 1 (like Erlang). Enemies come in 3 small waves.
  - End on the **question** (have) and a hard cut to the **RATHAYUGA** title card, then "Eighteen years earlier…".
  - Period-true: night raid on the sleeping camp after the 18th day (Sauptika Parva) [EPIC]. Kripa at the gate [EPIC].
- **Test:** a new player presses attack within 30 s of New Game.

#### OB2 · Title card at the first moment of freedom — **P1 · S**
- **Reference:** GoT title drop while riding into open country. [src]
- **Why:** marks "the game starts now"; a free trailer moment for sharing.
- **Our build:** a second, quiet title card when the Sainik first rides out of Hastinapura's gate (end of chapter 1 tutorial),
  music swell, sunrise, the river. Name + subtitle in Devanagari and Latin.

#### OB3 · Free roam by minute 8 — **P0 · M**
- **Reference:** the slow-opening complaints above (GTA VI, RDR2, KCD2). [src]
- **Why:** players decide in the first session whether to come back (D1 retention, Part 7).
- **Our build:**
  - Cut `carry_bows` and `collect_arrows` to a 20-s montage or make them optional "jobs for coin".
  - Keep `the_test` (the prince's archery test) as the heart of mission 1 — it is the drama.
  - Budget: cold open 2 min → mission 1 ≤ 5 min → free roam with a horse by **minute 8**.
  - In the first 10 min the player must see: a fight, a crowd, a rumour, a horse, the radar route, one choice.
- **Test:** median time to first free roam in playtests ≤ 8 min.

#### OB4 · Teach by doing, one verb at a time — **P0 · S**
- **Reference:** GTA V prologue messages teach radar and walking during the robbery. [src]
- **Why:** no reading walls; every lesson has an immediate use.
- **Our build:** one-line prompt (≤ 8 words, EN + HI), shown on first need, gone after first success.
  Never two prompts at once. No tutorial pages; the "Help" page only collects prompts already seen.

#### OB5 · First freedom beat: take a horse — **P0 · S**
- **Reference:** in GTA the first big freedom is taking a vehicle (mem: GTA V's Franklin opens with a car repossession chase).
- **Why:** speed = freedom; the map opens up.
- **Our build:** end of mission 1: the stable master "lends" a horse — or the player can just take one (wanted +1).
  The radar draws the route home; on the way a **crier** shouts the first rumour (CU1). Have: horses, carts, criers.

#### OB6 · Tease the endings from the start — **P1 · S**
- **Reference:** GTA VI endings depend on systems built up over the whole game (Criminal Profile, savings, relationship). [src Part 5]
- **Why:** players play differently when they know choices count.
- **Our build:** the cold open asks "Who were you on that night?"; the Dharma wheel appears at the first real choice in
  chapter 1 (Ekalavya). A one-line card: "Your deeds will decide how this story ends."

#### OB7 · Continue first, dark launch, back in play in < 10 s — **P0 · S**
- **Reference:** Genshin "flashbang" launch complaints. [src]
- **Why:** mobile players open the game for 5 minutes; menus eat that time.
- **Our build:** dark title (night sky, lamp). Top button **Continue** (last autosave), then New Game, Load, Settings.
  Show "Last time: chapter 4 · *Ashes of Varanavata* · 12 min ago". Skip logos after the first launch.

---

# Part 2 — HUD and mobile touch UI

### What the reference games do

| game | HUD idea | source |
|---|---|---|
| GTA VI | Mini-map has **three modes**: fades with the HUD, stays (Classic), or a **compass**. Map acts more like a phone navigation app; heat colours. Phone is a **physical object** in hand. | https://www.gtaboom.com/gta-6-minimap-c6d7 · https://allthings.how/gta-6-hud-icons-and-meters-explained-extended-look/ · https://gtaintel.com/news/gta-6-phone-social-media-system |
| GTA VI | Wanted: 6 stars, police track **face, clothes, car**; needs a **witness or alarm**; crime scene stays a **hot area**. | https://www.gamesradar.com/games/grand-theft-auto/gta-6-wanted-system-goes-up-to-6-stars-and-lets-police-track-your-face-your-clothes-and-your-car/ · https://beebom.com/gta-6-wanted-system-explained/ |
| Ghost of Tsushima | No waypoints: **Guiding Wind**, foxes to shrines, birds to secrets, smoke columns. "All HUD serves a purpose." Light HUD, not none; an expert mode removes more. | https://www.androidcentral.com/ghost-tsushima-creative-director-interview · https://www.usgamer.net/articles/ghost-of-tsushima-interview-guiding-wind-sie-japan-studio · https://www.espn.com/esports/story/_/id/29524519/how-made-world-ghost-tsushima |
| Ghost of Yōtei (2025) | "Never overwhelms you with cluttered mini-maps or endless icons." | https://www.gamesradar.com/games/open-world/i-had-more-fun-exploring-ghost-of-yotei-than-i-have-in-any-other-open-world-game-not-just-this-year-but-ever |
| AC Odyssey | **Guided** vs **Exploration** mode: exploration gives clues (region, landmark) instead of a marker; switchable any time. | https://www.pcgamer.com/assassins-creed-odysseys-exploration-mode-culls-the-map-markers · https://www.gamepressure.com/assassins-creed-odyssey/exploration-guided-mode-difference/z1b57c |
| Black Myth | No map at all → most common complaint ("biggest annoyance"); some like it. | https://gamingbolt.com/black-myth-wukong-10-things-that-need-to-be-fixed · https://www.videogamer.com/guides/black-myth-wukong-is-it-open-world |
| AC Mirage (iPhone) | Touch controls praised: buttons **movable and resizable per control set** (swim, base…). Faults: a few tiny touch targets, unstable 30 fps. | https://toucharcade.com/?p=325158 · https://www.gsmarena.com/assassins_creed_mirage_for_iphone_review-news-63311.php |
| GTA SA (Netflix mobile) | Controls "not very intuitive": joystick plus many tapped buttons; the main drag on the port. | https://www.pocketgamer.com/netfix-san-andreas/review |
| BGMI / Free Fire | Left thumb: joystick low-left. Right thumb: fire at the resting spot. Frequent buttons big, rare ones small at the edges. Players tune size and opacity. | https://www.talkesport.com/guides/bgmi-control-layout-guide/ · https://www.sportskeeda.com/free-fire/best-free-fire-custom-hud-2023 |
| Android / iOS rules | Touch target ≥ **48 × 48 dp** (Android), ≥ **44 × 44 pt** (iOS); ~8 dp between targets. | https://support.google.com/accessibility/android/answer/7101858 |

**Lesson.** The clean games show little and guide with the world; but a map must exist (Black Myth).
On phones, fewer and bigger buttons that change with context beat many small ones.

**Have:** radar with GPS route (`ui/radar.js`), pause map (`ui/map.js`), objective line, hints, warnings, timers,
Dharma wheel, gesture wheel, patra (palm-leaf letters, opens with U), hero colours + shapes (`game/ui/ui.json`),
touch controls (`ui/controls.js`), pause on `visibilitychange`.

### Patterns

#### HUD1 · Contextual HUD with three modes — **P0 · M**
- **Reference:** GTA VI mini-map modes; GoT/Yōtei minimal HUD. [src]
- **Why:** the world is the show; numbers only when they matter.
- **Our build:** setting `hud_mode` = **Classic** (always on) / **Fade** (default) / **Compass**.
  - **Always:** nothing in free roam on Fade, except a 1-line objective while a mission runs.
  - **On change (4 s, then fade):** health (prana), stamina (bala), money, wanted drums, radar.
  - **Radar returns** when: riding, a mission is active, wanted > 0, or the player touches the radar corner.
  - **Compass mode:** a thin strip at the top with the sun's position, the tracked target and rumours (period: direction by the sun).
  - Hidden in cutscenes, letters, the map; hidden in first person except a centre dot.

| element | where (landscape phone) | size | when |
|---|---|---|---|
| radar | top-left (the left thumb never covers it) | 22% of screen height | Fade rules above |
| objective | top-centre, one line | 16 sp | mission active |
| prana / bala bars | top-left under radar | 4 dp tall | on change / in combat |
| wanted drums | top-right | 24 dp icons | wanted > 0 |
| money (nishka) | top-right under drums | 14 sp | on change, in shops |
| prompts | centre-low, above the right thumb cluster | 15 sp | on need |
| patra badge | top-right corner icon | 40 dp + 48 dp hit area | unread letters |

#### HUD2 · Guide with the world, keep the GPS as an option — **P1 · M**
- **Reference:** GoT Guiding Wind, foxes, birds; AC Odyssey Exploration mode. [src]
- **Why:** players look at the world, not the corner; discovery feels earned.
- **Our build:** setting `guidance` = **Path** (GPS line on radar, have) / **Wind** / **Clues**.
  - **Wind (Vayu):** swipe up on the right half → a gust bends grass, dust and banners toward the target; leaves blow that way.
  - **Birds:** a myna or a pair of parakeets lifts off toward a hidden shrine when you are within 80 m.
  - **Smoke:** a column of smoke marks a random encounter (CU2) or a burning village.
  - **Clues:** quest-givers say "north of the ford, past the banyan with the shrine"; the map shows a circle, not a pin.

#### HUD3 · Touch sets per state, big targets, an editor — **P0 · M**
- **Reference:** AC Mirage iPhone (movable, resizable per control set); BGMI/Free Fire thumb zones; 48 dp rule. [src]
- **Why:** clunky touch controls are the top complaint about GTA mobile ports.
- **Our build:**
  - **Left thumb:** floating joystick in the lower-left 40% × 50% zone (appears where the thumb lands).
  - **Right thumb:** camera drag anywhere free on the right half; a cluster of ≤ 5 buttons around the resting spot.
  - **Sizes:** primary (attack, Kriya) 72 dp; secondary 56 dp; rare 48 dp at the edges; gap ≥ 8 dp; opacity 60%.
  - **Sets:** `foot`, `mount` (horse), `chariot`, `bow` (aim held), `stealth` (crouched), `swim`. Swap with a 150 ms fade.
  - **Editor:** drag, size 80–140%, opacity 30–100%, per set; "Reset"; 3 presets (Two thumbs / Claw / Left-handed).
  - **Have:** touch buttons and wheels; this adds sets, sizes and the editor.

| set | right-thumb buttons (≤ 5) | other |
|---|---|---|
| foot | Strike · Kriya · Dodge · Bow (hold) · Sprint | gesture wheel by long-press on Kriya |
| mount | Gallop · Kriya (dismount) · Strike · Bow | brake = pull joystick back |
| chariot | Whip · Kriya · Bow · Turn hard | charioteer AI option drives |
| bow | Loose · Zoom · Dhyana (slow time) · Cancel | aim with drag; aim assist (MO8) |
| stealth | Takedown · Kriya · Stand · Whistle | |

#### HUD4 · One context button ("Kriya") — **P0 · S**
- **Reference:** the "too many buttons" complaint on GTA SA mobile; Genshin still needs taps for pick-ups. [src]
- **Why:** one big button that does the right thing is faster than hunting for icons.
- **Our build:** the Kriya button shows the icon of the action it will do now: mount, talk, take, open, sit, pray, pick up,
  read the letter. Priority list when several are near: story NPC > mount > item > sit. A small label under it (EN/HI).

#### HUD5 · Safe areas, readable Devanagari, thumbs off the info — **P0 · S**
- **Reference:** platform guidance on safe areas (mem: CSS `env(safe-area-inset-*)`, Android display cutouts). No source found this session.
- **Why:** notches and rounded corners hide buttons; Hindi glyphs with matras are taller.
- **Our build:** keep all controls inside safe-area insets + 12 dp; body text ≥ 14 sp EN and ≥ 16 sp HI;
  line height 1.4 for Devanagari; nothing important in the bottom 35% where thumbs rest.

#### HUD6 · Wanted, period-true: drums, descriptions, hot places — **P1 · M**
- **Reference:** GTA VI: witnesses, description (face, clothes, vehicle), hot area that stays. [src]
- **Why:** escape becomes a plan (change clothes, hide the horse), not a timer.
- **Our build:**
  - Icon = **war drums** (1–5), not stars. Colour: grey = searching, red = they see you.
  - A chip under the drums: "Seen: red shawl · grey horse". Change the shawl (uttariya) or leave the horse → chip clears.
  - The market where it happened stays **hot** (tinted on the radar) until next dawn.
  - Period-true: town watch and gate guards (have); an alarm = a conch or drum at the watch-post.

#### HUD7 · The patra as a real object — **P2 · S**
- **Reference:** GTA VI phone in the hand, not a flat overlay. [src]
- **Our build:** have the patra. Add: the hero lifts a palm-leaf bundle; time slows (not stops) while reading on mobile;
  an unread badge on the corner icon only — no pop-ups during fights.

#### HUD8 · Accessibility basics — **P1 · S**
- **Have:** hero colours + shapes for colour-blind players. **Add:** HUD scale 80–130%, subtitle size and background,
  hold-to-toggle options, aim assist strength, vibration on/off.

---

# Part 3 — Missions, start and pass screens, progress map, profile

### What the reference games do

| game | idea | source |
|---|---|---|
| GTA V | **Medals**: bronze = pass, silver = some objectives, gold = all. Objectives **stack across replays**. Replay any mission from the pause menu. | https://www.powerpyx.com/gta-v-gold-medals-walkthrough-all-missions/ · https://www.sportskeeda.com/gta/gta-5-gold-medal-guide |
| GTA VI | **No mission replay**, one rolling autosave + 15 manual slots → a widely reported complaint. Fail screen: Retry checkpoint / Restart / Quit; **Skip checkpoint** only after a fail. | https://www.engadget.com/2321965/you-wont-find-this-fan-favorite-feature-in-gta-6/ · https://www.gtaboom.com/gta-6-has-a-new-save-system-and-will-not-let-you-replay-story-missions-fa48 · https://dotesports.com/gta/guides/gta-6-pause-retry-cancel-mission |
| GTA VI | Story in a prologue + **5 chapters**. | https://spawningpoint.com/article/gta-6-chapters-mission-list-and-endings-guide-2026 |
| RDR2 | **Compendium** with counted goals ("50 of 178 animals"); Arthur's **journal** with sketches is a narrative record of progress; camp morale as visible state. | https://gtabase.com/red-dead-redemption-2/guides/red-dead-redemption-2-100-completion-guide-checklist · https://www.thegamer.com/red-dead-redemption-2-journal/ · https://goombastomp.com/celebrating-arthur-morgans-journal |
| Black Myth | 6 chapters, **chapter-select screen** between them; hidden side areas per chapter. | https://www.videogamer.com/guides/black-myth-wukong-is-it-open-world · https://shacknews.com/article/141068/how-many-chapters-in-black-myth-wukong |
| AC Mirage / Shadows | **Investigation board** (Mirage) and **Objective board** (Shadows) instead of a long list; **contract boards** at bureaus give faction tokens. | https://www.gfinityesports.com/guides/assassins-creed-mirage-investigation-system · https://www.ubisoft.com/en-us/game/assassins-creed/news/4GKS1MvpHS3f7ebKWfxHmt/assassins-creed-shadows-exploration-gameplay-overview · https://gameinformer.com/exclusive/2023/09/06/contracts-are-optional-in-assassins-creed-mirage-but-im-not-skipping-them |
| Genshin Impact | Four **daily commissions** = a 10–15 min session; players hate the long talk-and-deliver ones. | https://www.gamedeveloper.com/business/a-study-on-modern-mobile-design · https://www.gamesradar.com/genshin-impact-players-in-shambles-as-honkai-star-rail-beats-them-to-features-theyve-wanted-for-years |

**Have:** 196 mission files; checkpoints; `retry.skip_after_fails`; a pass screen with medals, rewards, time, outcome,
unlocks (`game/hud.js passedScreen`); a fail screen; journal memory; "Your path" page; "Endings found".

### Patterns

#### MS1 · Mission start card — **P0 · S**
- **Reference:** GTA shows the mission title on screen at the start (mem); mobile games show time cost up front (Genshin commissions are sized to a session [src]).
- **Why:** the player knows what and how long before committing a short session.
- **Our build:** a palm-leaf card for 3 s (tap to dismiss), then play:
  - Title (Devanagari + Latin) · chapter as **Parva** · hero portrait in hero colour/shape · giver.
  - One-line goal. **"About 8 min · 3 checkpoints"** (from data: add `est_minutes` to the mission schema).
  - For side jobs: the reward in coin. For story: no spoilers.

#### MS2 · Pass screen: metal medals, stacking, replay — **P0 · M**
- **Reference:** GTA V medals and replay; GTA VI's missing replay is a top complaint. [src]
- **Why:** mastery gives a reason to replay; replay lets players revisit favourite scenes.
- **Our build:** **Have** medals on the pass screen. Change:
  - Tiers named by metal — **Tamra (copper) / Rajata (silver) / Suvarna (gold)**: copper = pass, silver = ≥ half, gold = all.
  - Each medal line says what it was ("Unseen by the princes"); medals **stack** across replays.
  - **Replay** button on story missions in the journal (does not change the save's story; rewards: medals only).
  - Order on screen: title → medals (animated, one by one) → rewards → **what changed** (standing, rumours started) → Continue.

#### MS3 · Fail screen that teaches — **P0 · S**
- **Reference:** GTA VI fail panel (Retry / Restart / Quit, Skip after a fail). [src]
- **Why:** players forgive failing when they know why and can try again at once.
- **Our build:** big reason line ("Bhima's chariot reached the gate first"), one tip from data (`fail_tips`),
  buttons **Retry checkpoint** (default, 72 dp) · Restart · Quit; **Skip checkpoint** after `skip_after_fails` (have: 2 since wave 3; `fail_tips` for chapters 1-3).
  Doc 16 M1: cut missions with ≥ 4 `global_fail` entries.

#### MS4 · Missions shaped for phones — **P0 · M**
- **Reference:** median mobile session 5–6 min, top 25% 8–9 min (GameAnalytics). [src Part 6]
- **Why:** a mission that cannot be finished on a bus ride is abandoned.
- **Our build:** audit `game/missions/*.json`:
  - Story missions ≤ 12 min; side jobs 3–6 min; checkpoints ≤ 3 min apart.
  - Long missions split in two with a natural stop ("night falls; the march goes on at dawn").
  - Add `est_minutes` to each file; a test fails when a story mission's estimate > 12.
- **Built (wave 4):** the estimate (`preview/src/game/mission_card.js` estMinutes, the same rules in
  `tests/test_game_data.py`) follows the way a player plays: one branch of every fork, no optional objectives, a defend
  or survive beside other objectives runs alongside them. The data test fails a story mission over 12 minutes or with
  more than about 3 minutes (rounded) between two retry points. Long missions lost their errands (walks before a talk,
  second drives, wheel-check and yoking minigames, water and lamp chores); long stages were split with a checkpoint;
  six two-part missions were split at their natural stop (the second part keeps the old id and waits for the first).

#### MS5 · The progress map: the 18 Parvas scroll — **P0 · M**
- **Reference:** Black Myth chapter select; GTA VI 5 chapters; Shadows objective board. [src]
- **Why:** "clear progress" — the owner's own wish. Players see how far they are and what branches remain.
- **Our build:** a vertical painted-cloth scroll (pause menu → "Path"), 18 panels = chapters, named as **parvas** of the epic [EPIC].
  - Each panel: story missions as nodes in hero colour/shape; done = filled; next = glowing; locked = outline.
  - Branch points drawn as a fork; the branch not taken greyed with "?" (no spoiler).
  - Panel footer: "Chapter 4 · 7/9 missions · 2 side tales found".
  - Top: total **Kirti** % (MS6) and the Dharma band (have).
  - Period: painted cloth scrolls used by travelling storytellers are an old Indian form (style only; not claimed as Vedic).

#### MS6 · Completion % and a compendium ("Kirti") — **P1 · M**
- **Reference:** RDR2 Compendium with counted goals. [src]
- **Why:** completionists need numbers; everyone likes "3 of 27".
- **Our build:** categories with counts: story · side jobs · side tales · shrines · nakshatra stones (CU4) · horses ridden ·
  weapons · people met · rumours followed · gold medals. Total = Kirti % (fame). Each entry has one line of lore.

#### MS7 · The Chronicle: profile and stats — **P1 · M**
- **Reference:** RDR2 journal (Arthur's sketches, entries that change with time and choices). [src]
- **Why:** players love seeing their own story told back to them.
- **Our build:** pause → "Chronicle", written as a scribe's account (Ganesha as the scribe of the epic is a well-known legend [EPIC?]).
  - Story so far (auto-written per mission, from the deed log — **have** the deed log).
  - Stats: days passed, km walked / ridden / by chariot, arrows loosed and hit %, takedowns, times wanted, coins earned,
    gifts given, Dharma over time (a line, last 20 deeds).
  - Per hero (three heroes): portrait, grade (padati → … → maharathi), standing with houses.

#### MS8 · A job post for side work, with faction tokens — **P1 · M**
- **Reference:** AC Mirage contract boards at bureaus, faction favour tokens. [src]
- **Why:** one place to find short repeatable work; faction tokens make jobs matter.
- **Our build:** a herald's post at the market well and at the sabha gate: palm leaves tied to a post (have side jobs).
  Each job pays coin + a token of a house (Kuru court, charioteers' guild, merchants, temple).
  Tokens buy favours: a gate opened, a fine forgiven, a chariot lent. Doc 16 M4: make jobs repeatable.

#### MS9 · Choose an approach before big missions — **P2 · L**
- **Reference:** AC Mirage investigations; doc 16 M11 (heists need approaches).
- **Our build:** a plan card for raids and rescues: **open battle / stealth by night / disguise**; prep side jobs unlock options
  (have prep missions in chapter 4: tools, guards, boat).
- **Built (wave 7):** the plan card (`preview/src/game/approach.js`, words in `approach_words.js`) opens for every choose
  objective with `params.from: "approaches"`, after the briefing: 2–3 ways side by side, each with its name, one line of what
  it changes (`change`, ≤10 words, EN + HI), its Dharma lean (`dharma`, added by the runner when chosen, journaled for
  Retry, C# `ChooseObjective` and `mission.js` alike) and its prep (`prep_missions`): a way whose `requires` do not hold is
  locked with "Do first: …", and "Prep first" leaves the mission (the prep's white P is on the map). Three story missions:
  **The Hill Fort** (ch08: by night as before · storm the gate at dawn with Nakula's riders, its own fight and "left the
  charge" fail · talk them down through the Abhira elder with salt, no fight, "struck a hill man" fail, an oath to give;
  prep `ch08_prep_salt_for_the_hill_lord`), **The Gandharva Grove** (ch11, Pandava side: beside Arjuna as before · cut the
  ropes unseen while Arjuna talks · go alone with Arjuna's name to Chitrasena, his teacher; no prep, the mission follows
  the last one) and **Warn the Naga Village** (ch06: the forest paths as before · down the river in dugouts, a shorter fire
  ring and a "left the boats" fail; prep `ch06_prep_dugouts_for_the_nagas`). A prep closes once its mission is passed and
  sorts after it, so "Next" still points at the story. The deeds' ways got short change lines; the Herds of Matsya deed now
  really asks for its plan (its stampede way was never reached). The C# robot plays every way of every mission
  (`engine-tests/Robot/ApproachRobotTests.cs`; a reply that sets the flag "approach" is taken for its way);
  `tests/test_game_data.py` checks the ways and preps; browser test `preview/test_approach.mjs`.

---

# Part 4 — Curiosity: rumours, map secrets, side stories, collectibles, encounters

### What the reference games do

| game | idea | source |
|---|---|---|
| GTA VI | **1,000+ dynamic encounters**; random events have **no map icon**; you find them by shouting, sirens, noise. Reviews: "connections to random people", not marker quests. | https://www.redbull.com/mea-en/how-gta-6-revolutionises-the-open-world-genre · https://gamertagmythras.com/blog/gta-6/gta-6-random-events-guide · https://www.creativebloq.com/reviews/gta-6-review-holy-sh-t-its-good |
| RDR2 | Stranger encounters can be **genuine or a trap** — the ambiguity is the draw. Grey dots mark them only close up. | https://segmentnext.com/rdr2-random-encounters-guide · https://www.rdr2.org/guides/red-dead-redemption-2-chance-encounters-guide |
| RDR2 | Newspapers **report the player's crimes**. | https://reddead.fandom.com/wiki/Newspapers |
| RDR2 | **Unsolved mysteries** (Strange Man, ghost train) with no reward → a community that hunts for years. | https://www.gameinformer.com/2019/07/23/10-unsolved-mysteries-in-red-dead-redemption-2 · https://kotaku.com/red-dead-redemption-2-players-are-still-unraveling-all-1832303583 |
| Ghost of Tsushima | **Mythic Tales** from a wandering biwa musician; each gives a unique weapon or skill; called the best side content. Foxes lead to shrines. Fog lifts as you walk; "?" marks appear near things. | https://www.gamesradar.com/ghost-of-tsushima-mythic-tales-list-rewards · https://www.redbull.com/in-en/ghost-of-tsushima-mythical-tales-tips-guide · https://www.powerpyx.com/ghost-of-tsushima-full-world-map-revealed/ |
| Ghost of Yōtei | Places seen through the **spyglass** are **scribbled on the map like rumours**, not confirmed. Critique: when markers pile up they feel like chores. | https://pushsquare.com/reviews/ps5/ghost-of-yotei · https://www.gamesradar.com/games/action-rpg/ghost-of-yotei-review/ |
| AC Origins | 12 **stone circles**: a constellation puzzle each; a rough map hidden in the Sphinx; set completion → side quest. | https://gameinformer.com/b/features/archive/2017/10/27/all-12-stone-circle-locations-assassins-creed-origins |
| Black Myth | Hidden side paths and optional bosses per chapter; **NPC lines hint** at a hidden fork. | https://rpgsite.net/review/16157-black-myth-wukong-review |
| Ex-GTA VI designer | "Players don't explore": open-world fatigue; shorter, denser worlds appeal more. | https://pcgamer.com/games/action/players-dont-explore-former-grand-theft-auto-6-and-red-dead-online-designer-lays-out-the-perils-of-open-world-fatigue · https://tech4gamers.com/players-dont-explore-open-world-games-gta-6-designer |

**Lesson.** Curiosity comes from **half-information**: a sound, a smoke column, a rumour circle, a stranger who may lie.
Full icons kill it. Every secret should pay off in story, a unique item or a good tale.

**Have:** criers and gossip about the hero, rumours that mark places, helped people return with gifts and warnings,
wanderer side missions in their hours, town life (errands, homes at night, fleeing).

### Patterns

#### CU1 · Rumours draw a rough circle, not a pin — **P0 · S**
- **Reference:** Yōtei rumour scribbles; GoT "?" marks; Odyssey clues. [src]
- **Why:** the player must look; finding it feels like their own discovery.
- **Our build:** a rumour adds a hand-drawn **circle (150–250 m)** with a 3-word note ("a burned chariot?").
  The exact spot is revealed only when the hero sees it (line of sight ≤ 40 m) → the ink turns solid. Rumours fade after
  3 in-game days if ignored (the crier moves on). Max 3 open rumours on the map at once.

#### CU2 · Random encounters: no icon, found by sound — **P0 · M**
- **Reference:** GTA VI (no icon, heard first); RDR2 (may be a trap). [src]
- **Why:** the world feels alive and unpredictable; each ride can bring a story.
- **Our build:** one encounter per 3–5 min of free roam, never during missions or when wanted. A sound or sight comes first
  (a shout, a conch, smoke, a bell). Each has 2 outcomes that feed the deed log and Dharma. Twelve to start:

| # | encounter (period-true) | the twist | source note |
|---|---|---|---|
| 1 | Thieves drive off a Brahmin's cows; he begs for help | Arjuna broke his exile vow to recover a Brahmin's cows [EPIC?] | ties to Dharma vs vow |
| 2 | A ragged old man asks for your armour / horse as a gift | a test, like Indra asking Karna for his armour [EPIC]; giving pays later | ambiguity |
| 3 | Pilgrims ask for escort through the forest | half of them are dacoits (trap, RDR2 style) | |
| 4 | Merchant caravan (sartha) under attack at a ford | defend → merchant prices drop for you | |
| 5 | A wild elephant in musth loose near the fields | calm, drive off, or kill (Dharma −) | |
| 6 | Snake-bitten farmer; a healer is 2 km away | carry him on your horse in time | timer |
| 7 | A wrestler challenges passers-by (malla-yuddha) | win coin and a crowd; Bhima's wrestling fame [EPIC] | |
| 8 | A wedding procession blocks the road | join the dance (gesture) or push through (standing −) | gestures have |
| 9 | Horse thief rides past with a royal horse | chase; return it or keep it (wanted) | |
| 10 | Ferryman wants double fare at night | pay, bargain, or swim | |
| 11 | A wandering bard sings of your last deed, wrongly | correct him (fame +) or let the lie spread | ties to CU7 |
| 12 | A lost child at a fair looks for her mother | 3-min search in the crowd | |

#### CU3 · Side tales from a wandering suta — **P1 · L**
- **Reference:** GoT Mythic Tales (biwa musician; unique rewards). [src]
- **Why:** the best-loved side content in GoT; a story-teller fits the epic perfectly.
- **Our build:** a wandering **suta** (bard) with a veena appears at fixed hours in 5 towns. Each tale: three places,
  a duel or trial at the end, and a **unique, grounded reward** (a master bowyer's bow, a famous horse's foal, a hermit's
  breathing technique that refills Dhyana faster). Bhanu is a suta himself: his version of each tale differs.
  The epic itself is told by sutas (Ugrashravas, Sanjaya) [EPIC].

#### CU4 · A collectible set with a puzzle payoff: 27 nakshatra stones — **P1 · M**
- **Reference:** AC Origins stone circles (constellation puzzle; rough map in a landmark). [src]
- **Why:** collectibles are fun when each one is a small puzzle and the set pays off.
- **Our build:** 27 carved stones for the 27 nakshatras (lunar mansions of Vedic astronomy [EPIC?]). At night, turn the
  stone until its star pattern matches the sky. A rough chart is painted in the Hastinapura observatory hall.
  Set rewards at 9 / 18 / 27: a horse, a bow, the "astrologer's" ending card variant.

#### CU5 · Animals that lead to secrets — **P1 · M**
- **Reference:** GoT foxes to Inari shrines; birds to secrets. [src]
- **Our build:** a **peacock** or a pair of **parakeets** leads to a forest shrine (a yaksha or naga stone under a tree);
  pray (have: pray gesture) → a charm slot or +max prana. 20 shrines. Follow = walk behind it; it waits if you stop.

#### CU6 · Mysteries with no reward — **P2 · S each**
- **Reference:** RDR2 Strange Man, ghost train. [src]
- **Why:** talk-worthy; players share theories (free marketing).
- **Our build (realistic, never explained):** a lamp drifting on the river at midnight on the new moon; a hermit who calls
  the hero by his birth name; a war drum heard from an empty field near Kurukshetra before the war; a chariot track that
  ends in the middle of a field. Each seen once per save.

#### CU7 · The world talks about you — **P1 · S**
- **Reference:** RDR2 newspapers report crimes; GTA VI social feeds matter to wanted. [src]
- **Our build:** **have** criers and gossip. Add: each in-game morning a crier gives "the news" — 1 world event, 1 deed of
  the hero, 1 rumour (opens CU1). Bards at inns sing a short verse that changes with Dharma band.

#### CU8 · Look out from high places — **P1 · S**
- **Reference:** Yōtei spyglass scribbles; AC viewpoints (mem).
- **Our build:** climb a gate tower, temple top or a hill shrine → slow pan → up to 3 rough circles appear in view
  (smoke, a ruin, a camp). No full map reveal (avoid the "Ubisoft tower" fatigue).

#### CU9 · Guided vs Clues mode — **P2 · S**
- **Reference:** AC Odyssey modes, switchable any time. [src]
- **Our build:** the `guidance` setting from HUD2; Clues mode turns story pins into circles too.

---

# Part 5 — Consequences and multiple endings

### What the reference games do

| game | idea | source |
|---|---|---|
| GTA V | Final choice A / B / C. Players treat C ("Deathwish", all live) as the best; critics say an obvious best ending weakens the choice. Other endings can be **replayed** after the credits. | https://www.sportskeeda.com/gta/what-happens-players-choose-deathwish-gta-5 · https://godisageek.com/2013/10/opinion-grand-theft-auto-vs-rockstar-laziest/ · https://www.shamusyoung.com/twentysidedtale/?p=43521 |
| GTA VI | Guides count **5–6 endings**; a finale choice ("Swim for it" / "No surrender") **plus systems built up all game**: Criminal Profile, family savings, the couple's relationship. Guides disagree on the count. | https://www.gtabase.com/gta-6/articles/gta-6-endings-explained · https://beebom.com/gta-6-endings/ |
| RDR2 | Honour changes Arthur's death scene, the **animal in his last vision** (buck vs coyote), how others remember him, the grave. Honour also changes shop discounts and greetings. | https://www.thegamer.com/red-dead-redemption-2-honor-changes-story/ · https://collider.com/red-dead-2-honor-system/ |
| Ghost of Tsushima | Final duel: **spare or kill** Shimura — no right answer; reward only cosmetic, but players call it agonising. | https://inverse.com/gaming/toughest-video-game-decision-2020-ghost-of-tsushima-ending · https://techradar.com/how-to/get-ghost-of-tsushima-good-bad-ending-choice-explained |
| AC Odyssey | Choices from chapters 2–3 decide which family members survive; ~9 family outcomes. | https://screenrant.com/assassins-creed-odyssey-get-best-ending/ · https://www.rpgsite.net/feature/7846-assassin-s-creed-odyssey-choices-guide-how-to-get-the-best-ending |
| KCD2 | Towns **remember crimes**; being branded a criminal → shunned for hours; broken promises lower trust. | https://www.pcgamer.com/games/rpg/i-messed-up-so-bad-in-kingdom-come-deliverance-2-that-i-was-literally-branded-a-criminal-and-hours-later-im-still-shunned-by-society/ · https://sportskeeda.com/esports/how-increase-reputation-kingdom-come-deliverance-2 |
| KCD2 | Saving needs a potion (anti save-scum). Devs keep it; players **modded it out within hours**. | https://www.gamesradar.com/games/action-rpg/kingdom-come-deliverance-2-devs-insist-its-limited-save-feature-will-forever-stay-but-thats-not-stopped-players-from-modding-it-out-hours-after-launch |
| Telltale | "X will remember that." Liked and mocked. Choice design needs **awareness, consequence, permanence, reminder**. | https://www.destructoid.com/do-choices-matter-in-video-games/ · https://gamedeveloper.com/design/meaningful-choice-in-games-practical-guide-case-studies |

**Have:** Dharma wheel (5 bands), big choices, four endings of chapter 18 with "why" cards, deed log, "the wronged refuse",
"Endings found" kept on the device, an omen on the "Your path" page.

### Patterns

#### CE1 · Endings from the whole game + the last choice — **P0 · M**
- **Reference:** GTA VI systems + finale; RDR2 honour variants; GTA V's "obvious best" problem. [src]
- **Why:** players feel the whole journey mattered, and no ending is a "wrong answer".
- **Our build:** the ending = **final choice × Dharma band × 2 bonds** (e.g., with Karna's camp and with the court).
  - 4 main endings (have) × small **variants** (RDR2-style): the bird in the last vision (a swan at high Dharma, a vulture
    at low), who lights the pyre, what the bard sings.
  - Each ending must cost something; none saves everyone. Playtest: no ending chosen by > 60% of testers.
  - The "why" cards (have) name 3 deeds from the deed log.

#### CE2 · Remind, then pay off by name — **P0 · S**
- **Reference:** Telltale notifications; the four components of a meaningful choice. [src]
- **Why:** a consequence the player does not connect to the choice is wasted.
- **Our build:** after big choices only (≤ 1 per mission), a palm-leaf toast: "Drona will remember this." (EN/HI).
  When the payoff comes, the line names it: "You spared the archer at the river. He has not forgotten." Track pairs in
  data (`choice_id → payoff_ids`) and test that every big choice has ≥ 1 payoff.

#### CE3 · Show the consequence where it bites, with the reason — **P0 · S**
- **Reference:** KCD2 town memory; RDR2 honour discounts and greetings. [src]
- **Our build:** **have** "the wronged refuse" and town mood greetings. Add the reason in the UI:
  shop price line "+20% — they saw you at the ghat"; a gate guard: "Not you. Not after the market."; a discount for helpers.
  Recovery path always exists (a gift to the temple, a fine paid, a good deed).

#### CE4 · Crime needs a witness — **P1 · M**
- **Reference:** GTA VI: witness or alarm required; hot area. [src]
- **Why:** stealth and choice of place matter; no "all-knowing police".
- **Our build:** a townsperson who sees a crime runs to the watch-post (visible, can be stopped or bribed); a guard can blow
  the conch (instant alarm). The place stays hot until dawn (HUD6). The deed still counts for Dharma (like RDR2:
  hiding the face does not stop honour loss).

#### CE5 · After the end: replay endings, keep playing — **P1 · S**
- **Reference:** GTA V replay other endings; Black Myth chapter select. [src]
- **Our build:** after the credits, a save "The eve of the last day" to try other choices; "Endings found 1/4" (have);
  free roam continues in the post-war world (Shanti Parva mood: quiet, ruined, mourning).

#### CE6 · Early choices that seed late outcomes — **P1 · M**
- **Reference:** AC Odyssey family outcomes decided in chapters 2–3. [src]
- **Our build:** pick 3 early choices (chapter 1 Ekalavya, chapter 2 the dice hall, chapter 4 Varanavata) that decide
  which side characters live and stand with you at the end. List them on the "Your path" page as sealed leaves
  ("A choice in chapter 2 will return").

#### CE7 · Never limit saves; autosave after big choices — **P0 · S (rule)**
- **Reference:** KCD2 limited saving and the instant mod; GTA V choice irreversible per save. [src]
- **Why:** on phones, the OS kills the app; limited saves = lost progress = uninstall.
- **Our build:** manual save anywhere outside missions (have homes as save places — keep, but also allow a field save);
  autosave right after each big choice so the choice is "sealed" without blocking reloads of older saves.

---

# Part 6 — Mobile performance and session length

### What the sources say

| topic | finding | source |
|---|---|---|
| session length | Median mobile game session **5–6 min**; top 25% **8–9 min** (2024 data). App-level data puts action apps at ~44 min — a different measure. | https://gamedevreports.substack.com/p/gameanalytics-mobile-gaming-benchmarks · https://gamedevreports.substack.com/p/adjust-gaming-app-insights-report |
| D1 retention | ~**27%** across genres in 2025; top games 40–50%. | https://gamedevreports.substack.com/p/adjust-gaming-app-insights-report · https://segwise.ai/blog/mobile-gaming-app-user-retention-strategies.md |
| Genshin | Designed for console-like sessions, but **10–15 min** daily loops; resin time-gating disliked. | https://www.gamedeveloper.com/business/a-study-on-modern-mobile-design · https://www.gamesradar.com/au/games/open-world/genshin-impact-mobile-review-quite-simply-some-of-the-most-and-purest-fun-you-can-have-on-a-phone-in-2024/ |
| thermals | Lineage W on a Pixel 6: **60 → 32 fps in 30 min**; Google's ADPF Thermal API gives headroom 0–1; lower fps / fidelity before throttling. | https://developer.android.com/games/optimize/adpf/thermal · https://developer.android.com/games/optimize/adpf/best-practices-adpf |
| low-end | Free Fire: ~700 MB download, plays on 1–2 GB RAM by plain visuals. | https://sportskeeda.com/free-fire/can-play-free-fire-2-gb-ram-phones · https://sportskeeda.com/bgmi/bgmi-vs-free-fire-which-game-better-2gb-ram-android-devices-latest-updates |
| AAA on phone | AC Mirage iPhone: 30 fps lock it can't hold, quarter resolution, blurry textures → "performance holds it back". | https://www.gsmarena.com/assassins_creed_mirage_for_iphone_review-news-63311.php |
| web offline | Assets in Cache Storage via a service worker; saves in IndexedDB; installed PWAs more likely to get **persistent storage**; show the menu first, load the rest after. | https://web.dev/learn/pwa/offline-data · https://hacks.mozilla.org/2018/05/progressive-web-games/ |
| cloud save | GTA SA mobile: cloud saves through the Rockstar account. | https://apps.apple.com/us/app/id763692274 |

**Have:** pause on `visibilitychange`; autosave at chapter start, checkpoints and after a pass (`ui/ui.js`); a phone
speed tier and speed test baseline (Pixel 7); fewer shader variants and draws.

### Patterns

#### MO1 · Save on suspend, resume to the exact spot — **P0 · S**
- **Reference:** the 5–6 min session reality; KCD2/GTA VI save complaints. [src]
- **Our build:** on `visibilitychange` (hidden) and `pagehide` → write a **suspend save** (position, time, mission stage,
  wanted level) to IndexedDB; Android app also on `onPause`. On next launch: "Continue" restores it in < 10 s.
  Note: the wanted level is not saved today (`session.js`) — save it in the suspend save so players cannot escape the watch by closing the app.

#### MO2 · Session-shaped play: the "Next" card — **P0 · M**
- **Reference:** Genshin daily loop sized to a session; median 5–6 min. [src]
- **Our build:** on Continue and after each pass, a card with **three choices + minutes**:
  "Story · *The Dice Hall* · 10 min" · "Job · Carry fodder to Kampilya · 4 min" · "Rumour · A burned chariot? · 3 min".
  Tap = route on the radar. No timers or energy gates (resin is disliked).

#### MO3 · Thermal-aware quality and a battery mode — **P0 · M**
- **Reference:** ADPF thermal headroom; Lineage W case; AC Mirage unstable fps. [src]
- **Our build:**
  - Browser: dynamic resolution from frame time (keep 30 fps steady on "Phone" tier; 60 on desktop).
  - Android app: read thermal headroom via the WebView bridge (Thermal API, Android 11+ (mem)); at > 0.7 lower render scale,
    shadows, crowd count; at > 0.9 cap 24 fps and show a small "device is warm" note once.
  - Setting **Battery mode**: 30 fps cap, 0.75 render scale, no shadows.
  - Test: 30-min soak on a mid-range phone; fps never below 25.

#### MO4 · Small first download, stream the rest — **P1 · M**
- **Reference:** Free Fire's small size; Mozilla "menu first, then load". [src]
- **Our build:** first-play bundle = title + Hastinapura region + chapter 1 (target ≤ 150 MB; Play's AAB base module limit is
  200 MB (mem)). Other regions download in the background on Wi-Fi; show a slim progress bar in the pause menu only.

#### MO5 · Fully offline — **P0 · S**
- **Reference:** web.dev offline data; Mozilla progressive web games. [src]
- **Our build:** service worker with a versioned cache for code, textures, models, audio; saves in IndexedDB;
  call `navigator.storage.persist()` after the first save; an "Export save" button (a file) as a backup.
  Android app: assets inside the app or Play Asset Delivery; never require a network to play.

#### MO6 · A real low tier for 3 GB phones — **P1 · M**
- **Reference:** Free Fire / BGMI low-end success in India. [src]
- **Our build:** a "Low" tier: crowd ≤ 12 townsfolk, draw distance 250 m, no real-time shadows, 0.6 render scale,
  half-rate distant animation. Auto-pick by RAM and a 5-s benchmark at first launch.

#### MO7 · Controller support on phones — **P2 · S**
- **Reference:** AC Mirage plays "perfectly with a Backbone"; Genshin added it late. [src]
- **Our build:** Gamepad API in the browser build; hide touch buttons when a pad is used.

#### MO8 · Aim and lock assist on touch — **P1 · S**
- **Reference:** GTA mobile ports rely on auto-target (mem); touch aiming is the top port complaint. [src Part 2]
- **Our build:** bow: soft snap to the nearest enemy in a 6° cone; melee: lock-on by tapping an enemy; strength in settings.

---

# Part 7 — 2025-2026 player-demand trends

| trend | evidence | what it means for us |
|---|---|---|
| Players are **more selective**, not playing more | Total PC/console playtime −1% in 2025; titles outside the top 20 grew. | Win on a sharp identity (the Mahabharata, three heroes) and a fast hook, not size. https://gamedevreports.substack.com/p/newzoo-pc-and-console-market-in-2026 |
| Interest in a new single-player game lasts **1–2 weeks** | ~−60% engagement by week 5. | Give reasons to return: rumours, encounters, repeatable jobs, festivals, medals. https://gamedevreports.substack.com/p/newzoo-pc-and-console-market-in-2026 |
| Old games eat time | 67% of PC hours on games ≥ 6 years old (2024). | GTA V and RDR2 are our real competitors for attention. https://www.videogameschronicle.com/news/two-thirds-of-total-pc-playtime-last-year-was-on-games-that-are-at-least-six-years-old-report-says/ |
| **Sandbox** fastest-growing by playtime | +36% in 2025; battle royale −27%. | Freedom systems (take a horse, choose a path) matter more than more missions. https://insider-gaming.com/battle-royale-games-collapse-sandbox-titles-grow/ |
| **Open-world fatigue** | Ex-GTA VI designer: players don't explore; shorter, denser worlds appeal more. | Dense towns, few icons, secrets every 200 m on roads. https://pcgamer.com/games/action/players-dont-explore-former-grand-theft-auto-6-and-red-dead-online-designer-lays-out-the-perils-of-open-world-fatigue |
| GTA VI: critics 99, users split | Complaints: **30 fps**, **slow start**, bugs. | Our edge: steady fps on phones, a fast start. https://pixeltwelve.com/articles/gta-6-metacritic-critic-user-score-gap |
| India's players | ~45% women; young; mostly mobile (> 99% smartphone); casual and mid-core lead; play 2–3 games at once. | Short sessions, Hindi first-class, female hero (Vasanti) in marketing, no aggressive monetisation. https://respawn.outlookindia.com/gaming/gaming-news/lumikai-women-now-make-up-45-of-indias-gamers · https://gamesbeat.com/indian-game-market-grows-as-indian-consumers-spend-more-lumikai/ |
| AAA on phones | Touch controls can be great; performance is what reviewers punish. | MO3 is P0. https://toucharcade.com/?p=325158 |

---

# Part 8 — Anti-patterns: do not do these

| don't | seen in | instead |
|---|---|---|
| A slow, chore-heavy opening | GTA VI, RDR2, KCD2 | OB1, OB3 |
| No map | Black Myth | keep map + radar; offer Wind/Clues as options |
| An icon for everything; a tower that reveals all | Yōtei critique, open-world fatigue | CU1 circles, CU8 limited reveal |
| No mission replay | GTA VI | MS2 Replay |
| Limited saves | KCD2 | CE7, MO1 |
| Many small touch buttons | GTA SA Netflix, AC Mirage tiny targets | HUD3, HUD4 |
| Unstable frame rate | AC Mirage iPhone, GTA VI 30 fps | MO3 |
| Long talk-and-deliver dailies | Genshin commissions | MS8 jobs 3–6 min with action |
| One obviously "best" ending | GTA V Deathwish | CE1 cost in every ending |
| Choice reminders after every line | Telltale parody | CE2 ≤ 1 per mission |
| Energy / resin timers | Genshin | MO2 with no gates |

---

# Part 9 — Build order for the P0 items

| step | items | why this order |
|---|---|---|
| 1 | OB7, MO1, MO5, CE7 | never lose progress; fast re-entry — the base of short sessions |
| 2 | HUD3, HUD4, HUD5 | hands first: if touch is clunky nothing else is felt |
| 3 | OB1, OB3, OB4 | the hook: first 10 minutes |
| 4 | MS1, MS3, MS4 | missions readable and phone-sized |
| 5 | HUD1, MS2, MS5 | clean screen; clear progress |
| 6 | CU1, CU2, MO2 | curiosity loop between missions |
| 7 | CE1, CE2, CE3 | choices visible and paid off |
| 8 | MO3 | soak-test everything above on a mid-range phone |

Data changes this implies (for the owners of `game/schema/`): `est_minutes` and `fail_tips` on missions; `payoff_ids`
on big choices; an `encounters` list; `hud_mode` and `guidance` settings; touch control sets in `game/ui/ui.json`.

---

## Sources (search extracts; pages could not be opened)

**GTA V** —
https://gtaintel.com/news/gta-5-north-yankton-prologue-explained ·
https://www.grandtheftwiki.com/Prologue_(GTA_V) ·
https://www.escapistmagazine.com/?p=58312 ·
https://www.powerpyx.com/gta-v-gold-medals-walkthrough-all-missions/ ·
https://www.sportskeeda.com/gta/gta-5-gold-medal-guide ·
https://www.sportskeeda.com/gta/what-happens-players-choose-deathwish-gta-5 ·
https://godisageek.com/2013/10/opinion-grand-theft-auto-vs-rockstar-laziest/ ·
https://www.shamusyoung.com/twentysidedtale/?p=43521

**GTA VI** —
https://www.thenationalnews.com/arts-culture/pop-culture/2026/11/18/gta-6-reviews-metacritic/ ·
https://www.martincid.com/technology-sv/gta-6-reviews-metacritic-99-slow-start-frame-rate/ ·
https://pixeltwelve.com/articles/gta-6-metacritic-critic-user-score-gap ·
https://www.gtaboom.com/gta-6-minimap-c6d7 ·
https://allthings.how/gta-6-hud-icons-and-meters-explained-extended-look/ ·
https://gtaintel.com/news/gta-6-phone-social-media-system ·
https://www.ibtimes.co.uk/gta-6-social-media-features-explained-working-feeds-vice-city-vanity-viral-npcs-1822649 ·
https://www.gamesradar.com/games/grand-theft-auto/gta-6-wanted-system-goes-up-to-6-stars-and-lets-police-track-your-face-your-clothes-and-your-car/ ·
https://beebom.com/gta-6-wanted-system-explained/ ·
https://www.ibtimes.co.uk/gta-6-revolutionary-police-system-crime-evasion-1818769 ·
https://www.redbull.com/mea-en/how-gta-6-revolutionises-the-open-world-genre ·
https://gamertagmythras.com/blog/gta-6/gta-6-random-events-guide ·
https://www.creativebloq.com/reviews/gta-6-review-holy-sh-t-its-good ·
https://digitaltrends.com/gaming/gta-6-review ·
https://www.engadget.com/2321965/you-wont-find-this-fan-favorite-feature-in-gta-6/ ·
https://www.gtaboom.com/gta-6-has-a-new-save-system-and-will-not-let-you-replay-story-missions-fa48 ·
https://dotesports.com/gta/guides/gta-6-pause-retry-cancel-mission ·
https://spawningpoint.com/article/gta-6-chapters-mission-list-and-endings-guide-2026 ·
https://www.gtabase.com/gta-6/articles/gta-6-endings-explained ·
https://beebom.com/gta-6-endings/

**RDR2** —
https://segmentnext.com/rdr2-random-encounters-guide ·
https://www.rdr2.org/guides/red-dead-redemption-2-chance-encounters-guide ·
https://collider.com/red-dead-2-honor-system/ ·
https://www.thegamer.com/red-dead-redemption-2-honor-changes-story/ ·
https://reddead.fandom.com/wiki/Newspapers ·
https://www.gameinformer.com/2019/07/23/10-unsolved-mysteries-in-red-dead-redemption-2 ·
https://kotaku.com/red-dead-redemption-2-players-are-still-unraveling-all-1832303583 ·
https://www.thegamer.com/red-dead-redemption-2-journal/ ·
https://goombastomp.com/celebrating-arthur-morgans-journal ·
https://gtabase.com/red-dead-redemption-2/guides/red-dead-redemption-2-100-completion-guide-checklist ·
https://segmentnext.com/red-dead-redemption-2-review ·
https://screenrant.com/red-dead-redemption-rdr2-slow-boring-rockstar-games

**Ghost of Tsushima / Yōtei** —
https://www.androidcentral.com/ghost-tsushima-creative-director-interview ·
https://www.usgamer.net/articles/ghost-of-tsushima-interview-guiding-wind-sie-japan-studio ·
https://www.espn.com/esports/story/_/id/29524519/how-made-world-ghost-tsushima ·
https://www.domusweb.it/en/news/2025/09/30/ghost-of-yotei-videogame.html ·
https://www.gamesradar.com/ghost-of-tsushima-mythic-tales-list-rewards ·
https://www.redbull.com/in-en/ghost-of-tsushima-mythical-tales-tips-guide ·
https://www.powerpyx.com/ghost-of-tsushima-full-world-map-revealed/ ·
https://www.ludo.guide/guide/ghost-of-tsushima/walkthrough-story/main-walkthrough/prologue/komoda-beach-battle ·
https://whatculture.com/gaming/10-most-epic-title-card-drops-in-video-games?page=2 ·
https://inverse.com/gaming/toughest-video-game-decision-2020-ghost-of-tsushima-ending ·
https://techradar.com/how-to/get-ghost-of-tsushima-good-bad-ending-choice-explained ·
https://pushsquare.com/reviews/ps5/ghost-of-yotei ·
https://www.gamesradar.com/games/open-world/i-had-more-fun-exploring-ghost-of-yotei-than-i-have-in-any-other-open-world-game-not-just-this-year-but-ever ·
https://www.gamesradar.com/games/action-rpg/ghost-of-yotei-review/

**Assassin's Creed** —
https://www.pcgamer.com/assassins-creed-odysseys-exploration-mode-culls-the-map-markers ·
https://www.gamepressure.com/assassins-creed-odyssey/exploration-guided-mode-difference/z1b57c ·
https://screenrant.com/assassins-creed-odyssey-get-best-ending/ ·
https://www.rpgsite.net/feature/7846-assassin-s-creed-odyssey-choices-guide-how-to-get-the-best-ending ·
https://gameinformer.com/b/features/archive/2017/10/27/all-12-stone-circle-locations-assassins-creed-origins ·
https://www.gfinityesports.com/guides/assassins-creed-mirage-investigation-system ·
https://gameinformer.com/exclusive/2023/09/06/contracts-are-optional-in-assassins-creed-mirage-but-im-not-skipping-them ·
https://afkgaming.com/gaming/general/assassins-creed-mirage-contracts-explained-factions-rewards-and-more ·
https://www.ubisoft.com/en-us/game/assassins-creed/news/4GKS1MvpHS3f7ebKWfxHmt/assassins-creed-shadows-exploration-gameplay-overview ·
https://toucharcade.com/?p=325158 ·
https://www.gsmarena.com/assassins_creed_mirage_for_iphone_review-news-63311.php

**Kingdom Come: Deliverance II** —
https://www.pcgamer.com/games/rpg/i-messed-up-so-bad-in-kingdom-come-deliverance-2-that-i-was-literally-branded-a-criminal-and-hours-later-im-still-shunned-by-society/ ·
https://sportskeeda.com/esports/how-increase-reputation-kingdom-come-deliverance-2 ·
https://www.tomsguide.com/gaming/kingdom-come-deliverance-2-review ·
https://www.gamesradar.com/games/action-rpg/kingdom-come-deliverance-2-devs-insist-its-limited-save-feature-will-forever-stay-but-thats-not-stopped-players-from-modding-it-out-hours-after-launch ·
https://gameinformer.com/review/kingdom-come-deliverance-ii/a-medieval-day-epic ·
https://kotaku.com/kingdom-come-deliverance-2-preview-medieval-rpg-1851626849

**Black Myth: Wukong** —
https://www.pcgamer.com/games/action/black-myth-wukong-has-the-most-bombastic-action-game-opening-since-2010s-greats-god-of-war-3-and-asuras-wrath ·
https://game8.co/games/Black-Myth-Wukong/archives/468231 ·
https://www.videogamer.com/guides/black-myth-wukong-is-it-open-world ·
https://shacknews.com/article/141068/how-many-chapters-in-black-myth-wukong ·
https://gamingbolt.com/black-myth-wukong-10-things-that-need-to-be-fixed ·
https://rpgsite.net/review/16157-black-myth-wukong-review

**Mobile games and UX** —
https://www.pocketgamer.com/netfix-san-andreas/review ·
https://www.androidauthority.com/grand-theft-auto-san-andreas-android-review-326766/ ·
https://apps.apple.com/us/app/id763692274 ·
https://www.talkesport.com/guides/bgmi-control-layout-guide/ ·
https://www.sportskeeda.com/free-fire/best-free-fire-custom-hud-2023 ·
https://sportskeeda.com/free-fire/can-play-free-fire-2-gb-ram-phones ·
https://sportskeeda.com/bgmi/bgmi-vs-free-fire-which-game-better-2gb-ram-android-devices-latest-updates ·
https://www.gamedeveloper.com/business/a-study-on-modern-mobile-design ·
https://www.gamesradar.com/genshin-impact-players-in-shambles-as-honkai-star-rail-beats-them-to-features-theyve-wanted-for-years ·
https://www.gamesradar.com/au/games/open-world/genshin-impact-mobile-review-quite-simply-some-of-the-most-and-purest-fun-you-can-have-on-a-phone-in-2024/ ·
https://www.androidauthority.com/how-to-play-genshin-impact-android-controller-3338687/ ·
https://support.google.com/accessibility/android/answer/7101858 ·
https://developer.android.com/games/optimize/adpf/thermal ·
https://developer.android.com/games/optimize/adpf/best-practices-adpf ·
https://web.dev/learn/pwa/offline-data ·
https://hacks.mozilla.org/2018/05/progressive-web-games/

**Choice design** —
https://www.destructoid.com/do-choices-matter-in-video-games/ ·
https://gamedeveloper.com/design/meaningful-choice-in-games-practical-guide-case-studies

**Trends** —
https://gamedevreports.substack.com/p/gameanalytics-mobile-gaming-benchmarks ·
https://gamedevreports.substack.com/p/adjust-gaming-app-insights-report ·
https://segwise.ai/blog/mobile-gaming-app-user-retention-strategies.md ·
https://gamedevreports.substack.com/p/newzoo-pc-and-console-market-in-2026 ·
https://www.videogameschronicle.com/news/two-thirds-of-total-pc-playtime-last-year-was-on-games-that-are-at-least-six-years-old-report-says/ ·
https://insider-gaming.com/battle-royale-games-collapse-sandbox-titles-grow/ ·
https://pcgamer.com/games/action/players-dont-explore-former-grand-theft-auto-6-and-red-dead-online-designer-lays-out-the-perils-of-open-world-fatigue ·
https://tech4gamers.com/players-dont-explore-open-world-games-gta-6-designer ·
https://respawn.outlookindia.com/gaming/gaming-news/lumikai-women-now-make-up-45-of-indias-gamers ·
https://gamesbeat.com/indian-game-market-grows-as-indian-consumers-spend-more-lumikai/
