# 16 · Player feedback: what GTA VI, GTA V and RDR2 players love and hate, and what we change

This document collects what players and critics say about **GTA VI** (released 19 November 2026),
**GTA V**, **Red Dead Redemption 2** and some other open-world games. It turns every finding into a rule
for **RATHAYUGA — Rise of a Maharathi**, with a number or a test.

Written on 2026-12-03, two weeks after the GTA VI launch.

## How to read this document

| tag | meaning |
|---|---|
| **[DESIGN]** | our decision, made from the research. It can change after playtests. |
| **P1** | must be done before the first playable build or any release. A release blocker. |
| **P2** | must be done before a public beta. |
| **P3** | polish, later. |
| `MC..` `N..` `W..` `M..` `G..` | finding ids: **MC** main characters, **N** side characters and NPCs, **W** world and graphics, **M** missions and progress, **G** glitches, performance and launch |

**How sure is this?** Five research agents ran web searches. **No page could be opened** (the session's
network did not allow the hosts), so **every claim comes from search-result extracts**. Treat quotes as
approximate. Critic opinion on GTA VI is plentiful and consistent. Player opinion after the launch comes
mostly through news sites, not from Reddit threads we read ourselves. "Many / some / few" are rough counts.

**GTA VI review scores.** Critics: about 99 on Metacritic. Users: about 5.5. Much of the user score is
review-bombing, but the real complaints inside it are clear: **30 fps, bugs, slow early pacing, fiddly
controls** (G10).

**Our data today** (counted on 2026-12-03 from `game/missions/*.json`, 151 files):

| what | count | what it means |
|---|---|---|
| story missions by hero (`player.start_as`) | Sainik 59, Bhanu 27, Vasanti 19 (56% / 26% / 18%); **after the fix:** Sainik 59, Bhanu 40, Vasanti 40 (42.4% / 28.8% / 28.8%) | the Sainik had too much; Vasanti too little (MC4). Fixed by small story missions, see doc 02 B11 |
| chapters with **no** Vasanti story mission | 1, 2, 3 (before she is met), **7, 8** (after) | a gap of two chapters (MC4) |
| missions with `approaches` | 7 | heists need more (M11) |
| missions with `availability.repeatable` | 9 | most content can be played once only (M4) |
| missions with a checkpoint | 149 | good (M2) |
| `retry.skip_after_fails` = 3 / 2 / 0 | 135 / 4 / 12 | good; audit the 12 "never skip" (M3) |
| missions with 4 or more `global_fail` entries | 35 | too many ways to fail (M1) |
| schema field for replay | none | doc 02 B11 and doc 11 C8 promise replay, the data cannot say it (M4) |

---

# Part A — What players love, and why

| id | finding | game | how common | sources (outlets) |
|---|---|---|---|---|
| MC1 | The two heroes' relationship is the heart of the game. They joke, share secrets and help each other like real people who care. | GTA VI | very common; near all critics | VGC, Digital Trends, Kotaku, Siliconera, PC Gamer roundup |
| MC2 | Lots of small talk on long drives makes both heroes feel real. | GTA VI | several critics | VGC, GTA Boom, GamesRadar |
| MC5 | Fast hero switching (the wheel) was GTA V's key new idea. Switching mid-mission gives tactics (sniper cover, flanking). | GTA V | very common (2013-14) | T3, TrustedReviews, Game Informer, Stuff |
| MC6 | Short "switch scenes" show what the other hero was doing. They make heroes feel alive. | GTA V | some | Sportskeeda, GTA Wiki |
| MC11 | Arthur Morgan is called Rockstar's best hero: a slow personal arc, quiet scenes, a great actor, line variants by honour. | RDR2 | very common (BAFTA poll, Rockstar poll) | Tech4Gamers, BAFTA, GamingBible, GameRant |
| MC12 | Hair and beard grow, weight changes, a journal with sketches. "He is a person." | RDR2 | common | Push Square, GamesRadar |
| MC15 | Each hero has his own conduct record. Mission kills are not punished; killing bystanders is. | GTA VI | widely covered | GamesRadar, PC Gamer, IBTimes, VGC |
| MC16 | Heroes play differently: different melee styles; GTA V gave each hero a special. | GTA VI, GTA V | some | Notebookcheck, Insider Gaming |
| MC17 | Faces, skin, cloth and hair far beyond GTA V; facial expressions "a mile ahead". | GTA VI | common | VGTimes (Digital Foundry), GamingBolt, GamesRadar |
| MC18 | Clothes, hair, make-up for both heroes; base customisation in every edition; fashion goes viral. | GTA VI | some | Push Square, Gfinity |
| MC20 | A breakout voice performance (Lucia) earned a Game Awards nomination. | GTA VI | common among critics | IBTimes, Beebom, Stripes |
| N1 | Crowds make the world feel alive: people-watching, eavesdropping, routines. | GTA VI | many (7+ reviews) | Kotaku, Creative Bloq, Destructoid, Digital Trends |
| N2 | Background people are built to the same standard as the heroes; 600,000+ animations (GTA V: 55,000). | GTA VI | many | Creative Bloq, GamesRadar |
| N3 | People notice when you follow or listen, get suspicious, confront you, then return to their talk. | GTA VI | some | Gamesfuze, Khelnow, Creative Bloq |
| N4 | People have tempers: some flee, some cower, some fight back. | GTA VI | positive coverage; some complaints that they hit too hard | TweakTown, Insider Gaming, AV Club |
| N9 | Witnesses describe your clothes and vehicle to the police. | GTA VI | many previews | GamingBolt, Dexerto |
| N11 | Greet or antagonise anyone, with real answers. "The most finely-tuned piece of world building." | RDR2 | many | Kotaku, GamesRadar |
| N12 | People have daily routines: work, meals, sleep; shops close at night. | RDR2 | many | PC Gamer, Business Insider |
| N13 | Towns remember what you did and scold you on the next visit. | RDR2, KCD2 | some | PC Gamer |
| N14 | A crime counts only if a witness reaches the law; you can stop the witness. | RDR2 | many | GamesRadar, Shacknews, GameSpot |
| N21 | Supporting cast and camp banter are the strongest part. | RDR2 | many | USgamer, VideoGamer |
| N22 | The horse as a companion: bond levels, real grief when it dies. | RDR2 | many | GamesRadar, Shacknews, GameRant |
| N24 | Some NPCs come to you (streamers with phones); emergent funny moments go viral. | GTA VI | some | Digg, Dexerto |
| N25 | NPCs "don't exist just for your benefit"; routines change with events. | KCD2 | many | Wccftech, GamesRadar, Tom's Guide |
| W1 | Density and detail of the world: "the most detailed, gorgeous and alive open world". | GTA VI | many; nearly every review | Kotaku, Creative Bloq, Shacknews, PCWorld, Push Square |
| W6 | Draw distance: "INSANE". | GTA VI | some to many | TweakTown, Kotaku |
| W7 | Lighting and photo mode: a "cinematography simulator". | GTA VI | many | TechRadar, Kotaku |
| W8 | Weather that lasts: storms, puddles that stay, NPCs run for shelter. | GTA VI | some players, many previews | Dexerto, GamesRadar, Kotaku |
| W9 | Crowd density as in the trailers. | GTA VI | many (pre-launch) | Kotaku, GamesRadar |
| W11 | 170+ animal species and a compendium; RDR2's food chain and tracks. | GTA VI, RDR2 | many | Kotaku, PC Gamer, Red Bull |
| W14 | Good upscaling (PSSR) and ray-traced shadows on PS5 Pro. | GTA VI | many | Push Square, Dexerto |
| W17 | Mud and snow that deform and keep tracks; light that follows the weather. | RDR2 | many | Kotaku, Twinfinite |
| W18 | Four seasons change colours, rivers and woods without blocking play. | AC Shadows | many | Aftermath, Engadget, GamesRadar |
| W22 | Even angry user reviews praise the graphics. | GTA VI | many | Technobezz, Notebookcheck |
| M2 | Better checkpoints; retry from the point of failure. | GTA VI | several | games.gg, Esquire India |
| M3 | Skip a section after 3 fails. | GTA V | some | GamingBolt, Steam |
| M8 | Players explore instead of rushing: about 66% finished chapter 1, only about 6.5% reached chapter 3 after 17 hours on average. | GTA VI | data point | Player.One, TechRadar |
| M11 | Heists: planning, approach choice, crew cut, heists that go wrong. | GTA VI, V, Online | many | Dexerto, Kotaku, Sportskeeda, GameSpot |
| M12 | Robberies with heat, fencing and varied layouts. | GTA VI | some | Notebookcheck, GTABase |
| M18 | 1,000+ random encounters, found by sound, some with later payback. | GTA VI | many | Digital Trends, TweakTown |
| M19 | Side activities feed the main progress. | GTA VI | many | Digital Trends, The Loadout |
| M21 | Choices with lasting results; honour tracked per hero. | GTA VI | some | Notebookcheck, IBTimes |
| G11 | Fast patches: 7 fixes on day 4, about 117 on day 11. | GTA VI | widely covered | VGC, Shacknews, Game Informer |
| G12 | Steady 30 fps with perfect frame pacing (PS5 Pro) is accepted. | GTA VI | very common among critics | Dexerto, VGC, Pure Xbox |
| G24 | A polished mobile port can beat the console version (Netflix GTA Trilogy). | GTA Trilogy mobile | generally positive | TouchArcade, GamesRadar |

**Why players love these things (short):** the world feels like real people live in it (N1, N12, W1);
the heroes feel like real people who care for each other (MC1, MC11); the world **answers** the player
(N3, N11, N13, M18, M21); and the game looks beautiful enough to photograph (W7).

---

# Part B — What players dislike, and the glitch and performance patterns

## B1. Dislikes (design)

| id | finding | game | how common | sources (outlets) |
|---|---|---|---|---|
| MC3 | One hero feels flat or dry next to the other (Jason vs Lucia). | GTA VI | common; some defend him | Dexerto, Power Up Gaming, PC Gamer, TechRadar |
| MC4 | Uneven screen time: Franklin underused after act 1; #JusticeForJason. | GTA V, GTA VI | common for Franklin | GGRecon, EssentiallySports, Sportskeeda |
| MC7 | Switching locked by the story for long stretches, with no reason given. | GTA VI | few complaints; widely reported | GamesRadar, TweakTown, Metacritic users |
| MC10 | Cutscenes reset the hero's hat or outfit; heroes change clothes off-screen. | RDR2, GTA V | common, long-running | Comicbook, MeinMMO |
| MC13 | Heavy, slow hero animations: "moves like a tank"; slow looting. | RDR2 | very common | MeinMMO, Push Square, GamingBolt |
| MC14 | The honour meter changes tone but not the story. | RDR2 | some | Collider, Cardiff Student Media |
| MC19 / M7 | Slow, tutorial-heavy first chapter (about 2 hours before the game opens). | GTA VI | many (top story complaint) | Dotesports, GGRecon, FandomWire, The Loadout |
| N8 | Police harder to shake off; before launch, fans hated GTA V's all-knowing cops. | GTA VI, GTA V | some after launch; many before | GamesRadar, AV Club, Sportskeeda |
| N10 | A permanent "Irredeemable" reputation lock. | GTA VI | some (debated) | PC Gamer, Dexerto, OfZen |
| N15 | "Psychic" guards who link crimes they could not see. | KCD2 | few to some | Steam forum |
| N17 | Robotic pedestrians walk into gunfights, get stuck; repeated models. | GTA V | some | Sportskeeda, Analytics Insight |
| N18 | Dead eyes, fake smiles, staring NPCs. | Starfield | many (viral) | TechRadar, PC Gamer, 80.lv |
| N19 / M10 | Too many simulation chores between the player and the action; interactions that cannot be skipped. | GTA VI | some | The Loadout, NoobFeed |
| N20 | Repetitive or unfunny street lines. | GTA V / Online | few to some | HotHardware, Dotesports |
| W3 | Heavy motion blur that cannot be turned off on console. | GTA VI | some (split) | TechRadar, PC Gamer |
| W10 | Players want more enterable buildings, and full speed indoors. | GTA VI, RDR2 | many requests | TweakTown, Notebookcheck, Screen Rant |
| W12 | The countryside between cities feels empty. | GTA V | some | GamesRadar, Red Bull |
| W15 | No PC version at launch. | GTA VI | many | VideoGamer, OpenCritic |
| W16 | TAA blurs grass and trees at 1080p; turning it off makes them shimmer. | RDR2 PC | many (Steam threads) | Steam, Tom's Hardware |
| W19 | Invisible walls in landscapes that look walkable. | Black Myth: Wukong | many | OpenCritic, Tom's Guide, PC Gamer |
| M1 | Strict mission fails: leave the route, fail at once. | RDR2, GTA V | many | Steam, ResetEra, Player.One |
| M4 | Mission replay and medals removed. | GTA VI | some disappointment | Engadget, BGR, Insider Gaming |
| M5 | Gold medal goals hidden on the first play. | RDR2 | some | GamesRadar, TrueTrophies |
| M6 | Timed "drive from A to B" missions. | GTA series | many (a meme) | MeinMMO, Sportskeeda, Looper |
| M9 | Forced slow walking in camp, slow horse call, long rides. | RDR2 | many dislike; some defend | GamingBible, Push Square, GamingBolt |
| M13 | Cash lost on death, a surprise money wipe at the end of chapter 1, savings that cannot be withdrawn. | GTA VI | some | Player.One, SVG, GamesRadar |
| M14 | Money with nothing left to buy. | GTA VI | few to some | EZG, eXputer |
| M15 | Grindy online prices (hours per item). | GTA Online, RDO | many | Kotaku, Wccftech |
| M20 | Collectibles that need a guide (50 letter scraps). | GTA V | some | Sportskeeda |
| G3 | One autosave slot, irregular, never mid-mission; a streamer lost about 11 hours. | GTA VI | many | Kotaku, Engadget, BGR, VGC |
| G8 | HDR calibration screen misleading; the game looks too dark. | GTA VI | many | HDTVTest, TweakTown |
| G9 | A PSN outage blocked the single-player game (licence check). | GTA VI | many on launch night | IBTimes, Notebookcheck |
| G10 | User score about 5.5: real complaints are bugs, 30 fps, fiddly controls, pacing. | GTA VI | widely reported | Technobezz, GGRecon |
| G19 | A surprise fps cap, failed profile migration, missing settings. | GTA V Enhanced (PC 2025) | many | GamesRadar, PC Gamer |
| G23 | Touch controls make driving, flying and aiming missions block progress. | GTA SA mobile | many user reviews | App Store, Android Authority |
| G25 | No controller support on Android phones. | Genshin, HSR | some | Android Authority |
| G26 | Huge install size (about 210 GB). | GTA VI | some (pre-launch) | TechSpot |

## B2. Glitch patterns

| id | finding | game | how common | sources (outlets) |
|---|---|---|---|---|
| MC8 / M16 / G2 | **Progression softlocks**: stuck as Lucia after a side mission; a chapter 4 softlock; a mission shown twice; story phone calls that never came. Fixed over two patches. | GTA VI | many; the game cannot be finished | IBTimes, TweakTown, KeenGamer, Shacknews, Game Informer |
| MC9 | Outfit layers missing after a mission change (hero in underwear; nudity glitches). | GTA VI | several reports | Player.One, Insider Gaming |
| MC21 | Partner hand-off bugs (loot bags), unexpected change of controlled hero. | GTA VI | in patch notes | esports.gg, NoobFeed |
| N5 | People standing still forever, spawning in front of the player, ignoring robberies. | GTA VI | patched by day 11 | VGC, Shacknews, Gfinity |
| N6 | Friendly mission NPCs attack the player, warp, fall through the ground, run away. | GTA VI | some | Gfinity, KitGuru |
| N7 / G4 | Wanted level stuck after escape; wanted with no witness; weather stuck for hours. | GTA VI | some; in two patches | Shacknews, Gfinity, TweakTown |
| N16 | Police teleport behind you; crowds vanish when you turn the camera. | Cyberpunk 2077 | many | PC Gamer, GamesRadar |
| W4 | "Graphics downgrade" claims after a patch: blurrier distance, more pop-in. Never confirmed. | GTA VI | some | TweakTown, Notebookcheck, Digital Trends |
| W5 | Streaming glitches fixed in patch 1.003: blurry roads, late lighting, grass and water pop-in, shadow flicker, AA problems. Worse at high speed. | GTA VI | many (Rockstar fixed them) | NoobFeed, Shacknews, Digital Trends |
| W21 / G5 | Viral physics clips: flying truck, boat wedged under a bridge, Lucia falling through the ground. Rare, but they spread. | GTA VI | few to some | Gulf News, PC Guide, Kami Labs |
| M17 | Infinite money: save and reload respawns loot while the taken loot stays in the car. | GTA VI | some (unpatched late Nov) | IBTimes, TweakTown |
| G1 | Crashes to the home screen (CE-108255-1) in an early mission; some could not pass mission 1. | GTA VI | many reports | Dexerto, Notebookcheck, GGRecon |
| G7 | Xbox Quick Resume removed the fps cap and **the whole game ran fast**: simulation tied to frame rate. | GTA VI | widely covered | TweakTown, Mixed, Notebookcheck |
| G13 | Choppy audio on the weakest console. | GTA VI | few | DTGRE |
| G14 | RDR2 PC: crashes every 30-45 min, Vulkan/DX12 and driver stutter. | RDR2 PC | many | PC Gamer, Kotaku, Engadget |
| G15 | Horse bugs; a camp member vanishing; online beta stuck at 90%. | RDR2 | many | Comicbook, Rockstar notes |
| G16 | Login failures; temporary characters overwrote main ones. | GTA Online 2013 | many | Engadget, GamesRadar |
| G17 | 6-minute loads caused by slow parsing of a 10 MB JSON file. | GTA Online PC | many (one fix) | Tom's Hardware, Hackaday |
| G18 | Install or launch failed for Windows usernames with non-A-Z letters. | GTA V PC 2015 | some (official) | Wccftech |

## B3. Performance patterns

| id | finding | game | how common | sources (outlets) |
|---|---|---|---|---|
| W2 / G6 | 30 fps lock on all consoles; base PS5 drops to about 23; the top user complaint. | GTA VI | many | Push Square, VGC, Digital Trends |
| W13 | Weakest tier (Series S): 720p base, mid-20s fps. | GTA VI | many | TweakTown, God is a Geek |
| N23 | Fans feared thin crowds and pop-in near the camera. | GTA VI | many (pre-launch) | Notebookcheck |
| W20 / G20 | Phones overheat; battery 100% to 20% in about 2 hours; fps falls late in a session. | Genshin | some to many (anecdotal) | Carry1st, Apple forum, Samsung forum |
| G21 | Mobile open world: crashes and heat at launch; crowd density and fast travel cause hitches. | Wuthering Waves | many | GamesRadar, Notebookcheck |
| G22 | Thermal-aware quality (Android ADPF / Unity Adaptive Performance) raised fps stability from 75% to 96%. | Kakao, Netmarble, Unity | official case studies | Android Developers, Unity |

---

# Part C — What each finding means for our game

Each row: the finding id, what we change, **in which document and section**, the rule or number, how it
fits the Mahabharata and the period, and the priority. All rows are **[DESIGN]**.

**Period rules that every row obeys** (from `docs/research/story.txt`, `society.txt`, `geo.txt` and doc 03
Part 8): no writing or letters (messages are spoken), no temples or idols (fire altars, ashramas and
tirthas), no coins (gold by weight, cattle, grain), no stirrups or built saddles, no stitched clothes for
most people (unstitched lower and upper wraps), mud and mud-brick towns. Krishna is never a figure of fun,
never playable, never harmed by the player. The dice hall scene is about injustice, never shown in a
sexual way. So when a GTA idea uses phones, letters, temples or modern festivals, we change it.

## C1. Main characters (the three heroes)

| id | what changes | doc / section | rule or number | fits the epic and period | P |
|---|---|---|---|---|---|
| MC1 | Real bonds between the heroes. | doc 03 Part 2; doc 02 B2 | Every pair of heroes (Sainik-Bhanu, Sainik-Vasanti, Bhanu-Vasanti) shares **at least 3 story missions**. **Every chapter** has one scene where two heroes talk about something other than the mission. Dialogue reacts to the other hero's past choices. | The Sainik and Bhanu can end on opposite sides after ch10: a friendship across the war, like Karna and the Pandavas' tragedy in small. Vasanti and Vidura: trust and secrets at court. | P1 |
| MC2, N21 | Travel talk on chariot, horse and boat rides. | doc 02 B12; doc 09 C5 | At least **40 travel lines per hero pair per chapter**, tagged by place, time and recent events. No line repeats within **3 hours** of play. Talk pauses in a fight and resumes after (`interrupt: restart_line`). | Lines name real places: passing the Yamuna, the Kurukshetra plain, the Ganga ferry. The suta's role is talk and news on the road. | P2 |
| MC3 | No bland hero. The Sainik ("ordinary man") is most at risk. | doc 03 2.1; doc 13 C8 | Each hero gets **one strong voice trait plus humour**. Sainik: village speech, dry jokes, a habit (he talks to his bow, keeps a shard of his father's pot). Test: after ch2, blind playtesters name **3 traits per hero**; no hero rated **more than 1.5 points below** the others on a 5-point "interesting" scale. | A potter's son (kulala) among princes: his jokes come from clay, kilns and cattle, not from modern slang. | P1 |
| MC4 | Fair screen time. | doc 03 3.1; doc 02 B2; `data.yml` | Target **40 / 30 / 30** (Sainik / Bhanu / Vasanti) of story-mission **minutes**, ±10. Today the count is **56 / 26 / 18**. After a hero is unlocked, **no hero is absent from the main story for more than one chapter**: add Vasanti story missions in **ch7 and ch8**. A CI check over `player.start_as` prints each hero's share per chapter and fails outside the band. | Ch7 (Magadha, Jarasandha) and ch8 (the four quarters, the rajasuya) are rich for a court watcher: kings arriving with tribute, Shishupala's insult at the rajasuya. | P1 |
| MC5 | Keep the free-roam wheel; fast switch. | doc 11 C10 | Already: sky camera 2.8-5.4 s, phone wait at most **8 s**. Add a test: switch time on the lowest Android device; **fail above 15 s**. In battle deeds, allow switching between heroes at different posts (archer on a hill, driver, watcher in the camp). | Deeds like "The Herds of Matsya" (doc 03 2.3) already plan this. | P1 |
| MC6 | Switch scenes that never feel repeated. | doc 11 C10 | Already 60 arrival scenes per hero (20 per life stage). Add: **no scene repeats until all eligible scenes have played**; a **comic scene plays at most once per save**. Add an optional "meet at" spot for an inactive hero. | Scenes from real work: Bhanu tuning a vina or grooming horses, Vasanti oiling a queen's hair, the Sainik at bow drill or at his father's wheel. | P2 |
| MC7 | Every story lock is explained. | doc 03 2.3; doc 11 C10 | The wheel shows the reason in words ("Vasanti cannot leave the dice hall"). The wheel is **open by the end of ch2** at the latest. Outside the war chapters, **never lock the wheel for more than 2 main missions in a row**. | Locks follow the epic: the dice hall (ch10), the night raid (ch17), battle days by side. | P1 |
| MC8 | No hero softlock. | doc 11 C10; doc 14 B9 (runner) | Store story locks as a **stack** (push and pop), never a flag that side content can overwrite. **Side missions cannot change the active hero while a story lock is on.** Pause menu: "Return to <required hero>" whenever the required hero is not active. CI: run every side mission under every story lock and assert the required hero is selectable after. | — | P1 |
| MC9 | Never a missing clothing layer. | doc 01 2.2; doc 10 C8 | One **outfit validator** runs on every spawn, switch, cutscene exit, checkpoint and save load. Required base layers: the lower wrap (antariya) for all; for women also the upper cloth. CI: load each hero, cycle every outfit and every transition kind; **fail on any missing required layer**. | Period clothes are unstitched wraps, so the layer system must be strict. Respect rule 4 (doc 03 Part 8): the dice-hall scene must never show undressing, even by a bug. | P1 |
| MC10 | Cutscenes keep the player's look. | doc 10 C8; doc 02 B12 | Cutscenes use the **current outfit**, except a planned disguise or armour (Vasanti's disguise kit, battle armour). Never change a hero's clothes off-screen unless the story says so. A dropped turban returns to the saddlebag. Test: change outfit, run every cutscene, assert the outfit is the same. | The year in disguise (Virata Parva) is a planned costume and is fine. | P2 |
| MC11 | A loved hero comes from a slow arc and quiet scenes. | doc 02 B2; doc 13 C8 | Downtime scenes for the Sainik: camp fire, a **spoken message** brought home by a runner, the Dharma choice weighing on him. **At least 2 recorded takes** for every line that depends on Dharma. Face capture for the 3 heroes (doc 13 C8 already plans ARKit for heroes and 20 main characters). | No letters home: there is no writing (story.txt). The runner and the bard carry words. | P2 |
| MC12 | Body over time. | doc 10 C8 (hair and beard); doc 01 2.2; doc 03 2.4 | Hair and beard in **3-4 stages** (texture or blendshape swaps, no strand physics on phones). Dust, blood and ash on skin and cloth; **washed off by bathing at a river or tirtha**. The journal (*Smriti*, doc 11 C8) gets a picture for each place and person met; for Bhanu the pages are **verses**. | Matted hair (jata) in the exile years fits the forest chapters. Bathing at tirthas is period-true. The journal is memory told by a bard, because the heroes cannot write. | P2 |
| MC13 | Weight without sluggishness. | doc 08 C5.1; doc 11 C12 | Movement input cancels any loot or interaction animation within **150 ms**. Loot one body or chest in **at most 1.5 s**, with a "take all" hold. Turn in place under **0.3 s**. Input-to-motion latency under **100 ms** on PC and **150 ms** on phones. Phones get a "quick interaction" mode. | — | P1 |
| MC14 | Dharma must change the story. | doc 02 B7 | **Every chapter** has at least one mission branch, ally reaction or chapter-end variant that depends on each hero's Dharma, plus the great choices of ch10 and ch17. If a hero's fixed arc goes against his meter, the story says so out loud. | The epic is about Dharma under pressure (Yudhishthira's half-lie on day 15, Karna's loyalty). | P1 |
| MC15 | Dharma per hero, by his own code. | doc 02 B7; doc 08 C12.4 | Three meters. Sainik: the soldier's code and the rules of fair war. Bhanu: the suta's loyalty and truthful messages. Vasanti: discretion and keeping secrets. **Never punish mission-required kills.** Reward restraint (calm focus for archery). A short HUD note says what changed and why. | The fair-war covenant of the Bhishma Parva is the base rule set. | P1 |
| MC16 | Distinct play. | doc 08 C2 | Already done: Dhyana (Sainik), Sarathya focus (Bhanu), Chhaya (Vasanti). Add **separate melee move sets** per hero. Test: players tell which hero is active from **5 s of muted video**. | Bhanu's skill is the charioteer's art (sarathya); Vasanti's is the watcher's (a court spy). | P2 |
| MC17 | Faces sell close-up dialogue. | doc 01 1.5, 3.3; doc 13 C8 | Heroes and the top ~20 epic characters: **at least 50 face shapes** (ARKit 52 is fine), blinks and eye saccades. Phone LOD keeps eyes, brows and mouth corners. Test: close-up dialogue at **30 fps on Phone Low** with the full face rig. | Faces of the region: varied skin tones (Draupadi is dark, the epic says so; doc 03 fixes). | P2 |
| MC18 | Period wardrobes; photo mode. | doc 10 C8; doc 11 | Per-hero wardrobes by status: wraps, ornaments, tilak marks, flowers in Vasanti's braid, turbans. **Long, curly and braided hair for men and women.** No paid lock on base customisation. Photo mode (see W7). | Long hair was normal for men in the period. Ornaments in gold (nishka at the neck, kundala earrings). No stitched tunics for heroes. | P3 |
| MC19, M7, N19, M10 | Fast start. | doc 02 B2 (ch1); doc 11 C13 (tutorials); doc 14 C1 | **A real action beat within 15 minutes** of a new game (a fight or a chariot chase); free roam within **30-45 minutes**; first hero switch within **90 minutes**. Each hero's pillar shown in the first **20 minutes** of his first mission. Teach systems inside action, not chores. No early mission has more than **3 minutes** without control. Chores never gate a story mission. | Ch1 can open with the princes' training and the Ekalavya hunt: action true to the Adi Parva. | P1 |
| MC20 | Casting matters. | doc 13 C8 | Cast Indian actors with **stage experience** for the heroes. Record ensemble scenes **in the same room** when possible. Vasanti gets the **same dialogue budget** as the male heroes. | Hindi style guide (doc 13 C8) keeps Sanskrit words and avoids later Persian words. | P2 |
| MC21 | Safe hand-offs between heroes. | doc 10 C4 | Any item passed between heroes (arrows, loot, a token) is a **transaction** with a confirmation event, retried on failure and saved atomically. Test: **1,000 transfers** across switch, save and load; **zero lost items**. | Messages are spoken, so a "message" hand-off is a dialogue flag, not an item. Tokens (a ring, a cloth) can be items. | P2 |

## C2. Side characters, NPCs and the law

| id | what changes | doc / section | rule or number | fits the epic and period | P |
|---|---|---|---|---|---|
| N1 | Ambient life has its own budget. | doc 12 C6 (scenarios), C7 | Test: stand still **10 game minutes** in each city market or ghat (Hastinapura, Indraprastha); log **at least 8 different activities**; **no single animation covers more than 20%** of the visible people. | Bargaining for grain, washing at the ghat, children playing, priests chanting at the fire altar, carts unloading, guards on rounds. | P2 |
| N2, W9 | No cheap people near the camera. | doc 01 2.6; doc 12 C18 | Same shader quality as heroes within **15 m**; reduce only by distance. Each ambient type has **at least 6 idles and 4 reactions**. CI flags any two NPCs within **10 m** playing the same clip at the same moment. Never show in a trailer a crowd that **Phone Mid cannot show in play**. | Faces and clothes differ by region (Kuru, Panchala, Matsya, Dwaraka). | P2 |
| N3 | Street talk that notices you. | doc 02 B12; doc 12 C12.4 | Talk states: Talking → Interrupted → Suspicious (player within **4 m** for over **8 s**, or following for over **20 s**) → Resume **where it stopped**. Ambient talk lasts **at most 20 s**. | Overheard gossip teaches the story: Bhishma's vow, Drona's school, the dice game. | P2 |
| N4 | Tempers you can read. | doc 12 C5 | Village mix: **65% flee, 20% cower or call guards, 10% plead, 5% fight**. Show who will fight: Kshatriya dress, a visible weapon, a stance change and a **1 s** warning shout. An unarmed villager never out-fights a hero. | Townsfolk carried no swords; warriors and guards did. | P2 |
| N5 | No frozen or popping people. | doc 12 C9; `tests.yml` | Soak test fails if an NPC (not a stall-keeper or guard post) has **no movement and no idle change for 60 s**, or spawns **inside the camera view closer than 40 m** (60 m on PC). A crime within **15 m** in line of sight gets a reaction within **1.5 s**. | — | P1 |
| N6 | Companions you can trust. | doc 12 C12; doc 09 C5 | Companions are on a **separate faction** that panic and friendly fire cannot flip. A stuck companion teleports only **off-screen and more than 25 m away**. Ground check every **2 s** with a NavMesh fallback. Hero swap is atomic, with **no damage during the swap**. | The sarathi, the Pandava brothers and Krishna as escorts. Krishna can never be hit by the player (doc 03 Part 8). | P1 |
| N7, G4 | No stuck law or weather. | doc 02 B6; doc 12 C10; doc 13 B5 | Unit tests: (a) **no witness, no heat**; (b) out of sight for the full search time (for example **45 s at level 1, 90 s at level 3**) always clears heat; (c) heat survives save and load. Watchdog: weather changes at least every **3 game hours**; a 48-game-hour headless run checks it. | News travels by runner, conch and drum (doc 02 B6). | P1 |
| N8 | Readable law levels with a way out. | doc 02 B6; doc 11 C4 | Level 1 guards search the **last-seen area** (search circle about **120 m** on the mini-map) and do not know where you are. Every level has a way out: break sight, change the upper cloth and turban, take refuge in an **ashrama**, cross a border, or pay the fine (*danda*) at the court. **Never spawn law in the player's view.** | Already period-true in doc 02 B6: watchmen, conch, drum, patti at level 5. Ashramas are refuges; there are no temples. | P1 |
| N9 | Witness descriptions. | doc 08 C8.3; doc 12 C10 | The description (cloth colour, mount or chariot, weapon) **decays after 3 game days**. A change of clothes, banner or chariot cuts recognition by **70%**. | The same code runs the **year in disguise** (Ajnatavasa, ch12) and Vasanti's disguises. | P2 |
| N10 | No permanent lock on Dharma. | doc 02 B7 | Already: slow pull to the middle. Add: a warning at **80% of the way into Cruel** and **atonement** (*prayaschitta*): tirtha pilgrimage, gifts of cows and grain, service at an ashrama. A story lock may last **one chapter at most**, never the whole save. | Atonement is in the epic: Arjuna's exile for breaking the brothers' rule; the Ashvamedha after the war. | P1 |
| N11 | Greet and taunt everyone. | doc 02 B12 (social verbs) | Already Namaskara and Taunt. Each ambient type has **at least 6 answers**, by rank, time, the player's Dharma and the last meeting. A taunted Kshatriya may challenge to a duel. Taunting a brahmin or sage costs Dharma and he refuses his blessing. **Curses stay in the story only**, never a street joke. | Respect: priests and sages are revered by many players (doc 03 Part 8). | P2 |
| N12 | Daily routines. | doc 12 C3, C4 | Named townsfolk have **6-8 day blocks** (a potter: dawn bath at the river, fire offering, wheel, midday meal, market, evening, home). Shops close at dusk; night watch takes over. Test: time-lapse **20 NPCs for 24 game hours**; fail if a block is missing or a path is lost for **over 30 s**. | Doc 12 C3 already has 12 day blocks. | P2 |
| N13 | Towns remember. | doc 12 C12.3 | Each settlement keeps: last notable deed, standing, decay about **5 points a game day**. **At least 10 memory lines** per settlement type, **2-minute** cooldown per speaker. Good deeds are remembered too. | "You are the one who defended the cattle at the ford..." | P2 |
| N14 | Stop the witness. | doc 12 C10.5 | Witness runs to the nearest watchman, drum or gate, **shown on the HUD**; the player has **20-30 s** to intercept: calm, bribe, persuade (better than killing). Witnesses who saw only the aftermath give a vague description. Fines at the court or a toll gate. | Tolls (*shulka*) are period-true (society.txt). | P1 |
| N15 | No psychic guards. | doc 08 C8.2 | Detection needs line of sight and range: **day 25 m, night 10 m, torch-lit 18 m**; a visible eye meter. An accuser says why: "I saw your blue upper cloth." | — | P1 |
| N16 | Hard spawn rule. | doc 12 C9, C18 | **No law or crowd spawn or despawn inside the camera view or within 40 m.** Law comes from a real place (gate, barracks, patrol). Despawn only off-screen beyond **60 m**, with a fade. CI: a camera turns 360° in a crowd; fail if visible people drop by **more than 10% in one second**. | — | P1 |
| N17 | Variety and danger sense. | doc 01 2.3; doc 12 C5 | No identical body + face + outfit within **50 m**. **At least 3 faces and 3 outfits** per type per region. Any NPC within **30 m** of a fight gets a flee or hide goal within **1 s**. Stuck detector re-paths after **3 s**. | Regions look different: Kuru, Panchala, Matsya, Dwaraka. | P2 |
| N18 | Living eyes. | doc 01 1.5 | Smiles raise the cheeks and narrow the eyes. Blinks every **2-6 s**; small eye movements. NPCs look at the player **at most 3 s**, then look away (unless talking). Test: a face at **1 m** under **3 lights**, check eye-socket shadow. | — | P2 |
| N20 | Bark rules. | doc 02 B12 | Same line per speaker: **10 min** cooldown; same line anywhere: **3 min**; **at least 25 lines** per bark category per voice; no repeat in the last **8 lines heard**. Test logs every line; fail if any line plays **more than 3 times an hour**. A runner's message (our phone call) is skippable. | Messages come by runner, not phone (doc 11 C9). | P2 |
| N22 | Horse bond. | doc 09 C3 | Already: bond 0-4, revive window **60 s / 120 s**, permanent death. Add: a bonded horse greets the hero (ear flick, a soft nicker). Keep the revive salve easy to buy so death stays rare and meaningful. | Krishna's four horses (Shaibya, Sugriva, Meghapushpa, Balahaka); the bond of charioteer and warrior. | P3 |
| N24 | NPCs who come to you. | doc 12 C12; doc 13 C6 | At most **1 per 5 minutes**: a bard (charana) singing your recent deeds, a petitioner asking for justice, children copying archery. One button to dismiss. | Bards and petitioners at court are period-true; no phones. | P3 |
| N25 | Routines react to events. | doc 12 C17 | **At least one world-event change per 5 schedule types**: festivals (`ev_indra_pole_festival`, `ev_virata_festival`), war muster (fields empty of men in ch13), mourning after ch17. | Use period festivals, not modern ones (no Holi or Diwali). | P2 |

## C3. World and graphics

| id | what changes | doc / section | rule or number | fits the epic and period | P |
|---|---|---|---|---|---|
| W1 | Detail density in cities. | doc 04 B10; `world.yml` | Every **50 m** of walkable city street has at least one interactable or small-story prop (a seller, a fire altar with offerings, a cow in the lane); **one unique prop per 25 m** not repeated in the tile. CI counts tagged props per tile. | Mud and mud-brick houses, wattle walls, thatch (Lal's Hastinapura dig). No stone palaces unless we mark them as poetry. | P2 |
| W2, G6, W13 | Hold the floor, not the average. | doc 14 B11 | Stress scene per tier: the **Kurukshetra battle** at doc 08 caps, with fire and rain. **1% low frame time under 36 ms** on Phone Mid; **1% low at least 90%** of target fps. Phone Low holds 30 fps even at render scale **0.55** with an upscaler. **Never ship a tier that misses its own target.** PC and Phone High: 60 fps option from day 1. | — | P1 |
| W3 | Motion blur setting. | doc 11 C14 | **Off / Low / High** on every platform, default **Low** (camera only). Test: the setting survives a restart. | — | P2 |
| W4 | Prove there is no downgrade. | doc 14 B12.3; `render.yml` | **About 20 fixed camera bookmarks** (street at noon, ghat at sunset, forest at night, battlefield in rain, palace inside), rendered per tier on every build and compared to the last. Fail on a big drop, or if LOD, shadow distance or mip bias change without a changelog line. Publish before/after pictures with each release. | — | P2 |
| W5, N23, G21 | Streaming at full gallop. | doc 14 B6, B12.3 | Extend `StreamingTests`: horse sprint (16.8 m/s) and chariot top speed (plus a 2× debug run) on **3 routes** across tile borders. Log any object, grass, water or shadow that appears inside its LOD0/LOD1 range, and any light or reflection probe more than **1 s** late. **Fail on any LOD0 pop-in inside 60 m (PC) or 35 m (Phone Mid).** Load tiles along the direction of travel. No main-thread load over **4 ms** (doc 14 says 2 ms per frame: keep that). | — | P1 |
| W6 | Landmarks from far away. | doc 14 B6.4 | Hastinapura walls and palace visible from **3 km** (PC) and **1.5 km** (Phone Mid). Camp fires and smoke across the Kurukshetra plain. Hide the far switch with **dust haze**, not a fog wall. | Dust and haze of the Gangetic plain are real. Walls and gates of mud brick and timber. | P2 |
| W7 | Photo mode in version 1. | doc 11 (new section) | Time-of-day scrub, exposure, depth of field, filters, **2 placeable lights**, poses and expressions. Hero shots: sunrise over the Ganga, dusty sunset over Kurukshetra, oil lamps and torches in the palace at night. **Photo mode is off** in the dice-hall scene, Krishna's divine moments and the women's lament; Krishna has no free poses. | Respect rules 3 and 4 of doc 03 Part 8. Oil lamps and torches, never electric-looking light. | P2 |
| W8 | Weather with an after-state. | doc 13 B3, B8 | Puddles and mud last **10-20 game minutes** after rain; wet surfaces dry slowly; NPCs run to verandas and trees. A monsoon storm floods the ghats (doc 13 B6). Test: weather blends across tile borders with **no jump**; wet roads match the rain state. | Monsoon (*varsha*) is one of the six ritu (doc 13 B2). | P2 |
| W10 | Enterable buildings. | doc 04 A4, B5 | **At least 25%** of city buildings enterable (all shops, the sabha hall, the armoury, rest houses, some homes) with **no loading screen**. Full walk and run speed indoors; slow walk only in sacred spaces as a story choice. CI counts doors with linked interiors per tile. | No temples to enter: sacred spaces are fire-altar enclosures and ashramas. | P2 |
| W11 | Period wildlife. | doc 03 Part 5; doc 12 C13 | Per biome: elephants, tigers, chital and blackbuck, peafowl, langurs, gharials and Ganges dolphins, cobras, vultures over the battlefield. Simple predator and prey rules. A *Prani-kosha* compendium. **At least 8 species within 5 minutes** of riding through any non-city biome. | All are native animals of north India. | P2 |
| W12 | No empty countryside. | doc 04 B10 | **One activity or encounter every 400-600 m** of road or forest path; an encounter roll every **90-120 s** of riding. Each forest (Khandava, Kamyaka, Dvaitavana) has one signature activity. | Ashramas, ferrymen, cattle raids, a wandering sage, hunters, bandits. | P2 |
| W14, W16 | Upscaling and foliage. | doc 14 B11 | Temporal upscaler (Unity STP or FSR) on PC and high phones; spend the saved time on stable shadows. AA choice (TAA, STP/FSR, SMAA) plus a sharpen slider. Foliage with alpha-to-coverage and mip-safe alpha. Test bookmarks at 1080p and Phone Mid: forest edge and grass in wind; check blur **and** shimmer. | — | P2 |
| W15 | Same-day launch everywhere. | doc 14 B12 | PC, Android and iOS ship **on the same day with the same content**. PC gets RDR2-style sliders (geometry LOD, grass LOD, crowd, shadow distance). The Windows build plus the visual test run in GitHub Actions on every merge. | — | P1 |
| W17 | Tracks in the ground. | doc 13 B8; doc 09 C5 | Mud and dust trails on roads, riverbanks and the battlefield; wheel and hoof tracks last **2 game hours**; dust and blood build on clothes in battle and wash off in rivers. Phone Low: decals only. | Chariot ruts on mud roads are true to a world with no paved highways. | P3 |
| W18 | Six seasons. | doc 13 B2, B9 | Heat haze in summer, monsoon floods, green growth, golden harvest, winter mist. They change colour, river level and plants. They **never block the player**. Test: puddles never float above slopes; grass never grows through floors or roads. | The six ritu and the 13 years of exile give real season changes. | P3 |
| W19 | No invisible walls. | doc 04 B1; doc 14 C1 | Every edge is a visible barrier (river, cliff, thorn jungle, sea) or a story reason with a voiced warning (Kaurava sentries, a sacred boundary). Change the first-playable "invisible fence" (doc 14 C1 point 3) to a visible one. CI: a NavMesh agent walks every walkable edge and flags colliders with no visible mesh. | — | P1 |
| W20, G20, G22 | Heat and battery on phones. | doc 14 B11 | **30-minute thermal soak** (city plus battle) on Phone Mid: 30 fps held, no throttling, **under 20% battery per 30 minutes**, skin temperature **at most 42 °C**. FPS stability **at least 90%**. Lower in this order: shadows and LOD, then render scale (down to 0.7), then crowd, then fps. Menus and pause at 30 fps (15 when idle). A "Battery saver" preset. | — | P1 |
| W21, G5 | Physics guard rails. | doc 09 C14; doc 14 B12.3 | Physics soak: **1,000 chariot and horse collisions** at random speeds; fail if any body goes **above 50 m/s upward** or leaves the ground or NavMesh. Fall-through ray grid on every interior floor. Boats and siege towers tested against bridges and ghats. If the player or a mount is **more than 5 m below the ground**, return to the last safe ground. Unstick anything that has not moved for **3 s** while trying to move. | — | P1 |
| W22 | Beauty is not enough. | all | Visual glitches are **release blockers**, not polish. Travel and interiors must never slow the player (chariot fast travel, full speed indoors). | — | P1 |

## C4. Missions and progress

| id | what changes | doc / section | rule or number | fits the epic and period | P |
|---|---|---|---|---|---|
| M1 | Few fail states, with warning. | doc 02 B11; `mission.schema.json` | A mission fails only when the story truly ends (a key person dies, seen in a stealth-only scene, the target escapes). Every "left the area" fail uses `warn_first` with **at least 10 s**. CI flags any mission with **more than 2 non-death fail conditions** (35 missions have 4 or more `global_fail` entries today) and any fail for a sensible other route (arriving by chariot instead of on foot). | — | P1 |
| M2 | Exact retry. | doc 02 B11; doc 14 B9 | A checkpoint at most every **3 minutes** of play, and before every fight wave, chase and duel. Retry restores loadout, arrows, health and companion positions **exactly**. It never replays an unskippable cutscene. Retry-to-control **under 5 s on PC, under 10 s on phones**. CI fails-then-retries at every checkpoint and compares with the snapshot. | — | P1 |
| M3 | Skip after 3 fails. | doc 02 B11 | Keep 3. Audit the **12** missions with 0 ("never skip"): only a climactic duel may refuse, and it offers an **easier retry** instead. A skip loses only that section's medals. | The mace duel of day 18 is a fair candidate for "no skip, easier retry". | P2 |
| M4 | Replay with a sandbox. | doc 02 B11; doc 11 C8; `mission.schema.json` | Add a `replay` field. Every passed story mission can be replayed from the journal (*Smriti*). Replays run in a **sandbox**: they never change flags, Dharma, standing or money in the main save; medals and best times are kept. CI test for exactly that. | — | P1 |
| M5 | Medal goals shown. | doc 11 C8 | Medal goals on the start card and the pause menu from the **first** try (can be hidden). Each medal is stored separately (one per run is fine). **2-4 medals** per mission, each possible without a guide. | — | P2 |
| M6 | Cut timers. | doc 02 B14; mission data | A timer only when the story is a real race (a chariot race, a rescue before the fire spreads). **No timed travel legs.** Par time **at least 1.4×** the median tester time. Show the timer only in the **last 60 s** unless it is a race. Every travel leg over **60 s** has talk or an event, and "skip journey" after the first play. CI counts timers (the research counted 81 of 140 files). | The Khandava fire and a chariot race at the display of arms are true races; a delivery is not. | P1 |
| M8 | Polish the early chapters most. | doc 06 (nightly); telemetry | Most players stay long in early chapters, so **ch1-2 get the highest polish and test priority**. Side content reachable from ch1. Track the chapter funnel from the beta. | Hastinapura, the school and the arena carry the first 20 hours. | P1 |
| M9 | No crawling. | doc 09 C4; doc 02 B12 | Forced walk only in story talks, **at most 20 s**. Hubs (ashrama, palace, camp): always allowed to jog. A whistle brings the horse **within 5 s** (or it appears just out of view); median whistle-to-mount **at most 6 s**. Rides over 60 s offer cinematic auto-follow. | — | P1 |
| M11 | One heist per chapter. | doc 02 B3 (Deeds) | **Every chapter** has at least one deed (raid, rescue, capture) with **2-3 prep missions**, **at least 2 approaches** (stealth or disguise vs open attack; chariot vs on foot), a crew choice with `cut_percent` and skill, and **one planned complication**. A replay with another approach changes route and enemies. Today only 7 missions have approaches. | The cattle raid on Matsya (go-grahana), the lac-house tunnel, Bhima's way into Girivraja as snataka brahmins: the epic is full of deeds. | P1 |
| M12 | Repeatable crimes with variety. | doc 02 B4, B6 | Raiding a tax caravan or a herd: varied layouts and guards per place; a pursuit during the crime; a "fence" step with a merchant who trades looted goods for gold by weight. **Cap repeat income per place per game day.** | Cattle raids are period-true (the Trigarta raid). They cost Dharma (doc 02 B7: −8). | P2 |
| M13 | Fair money losses. | doc 02 B8, B11 | Death or arrest takes **at most 10-25%** of carried wealth, never stored wealth (doc 02 B11 already says 10%). Warn and offer "store it now" before any story-forced loss. **Never a surprise wipe.** Test: across all outcomes, the player never ends a chapter with less than the next chapter's required buys. | Wealth is gold by weight, cattle and grain. Exile (ch10-11) can strip the Sainik's goods if he sides with the Pandavas, but the game must warn first. | P1 |
| M14 | Money stays useful. | doc 10 C16 | In every chapter, **at least 3 meaningful buys cost more than one chapter's usual income**: horses and chariots, weapons, armour, gifts to gurus and ashramas, an estate, funding allies. | Gifts (dana) of cows and gold to teachers and sages are true to the period. | P2 |
| M15 | No grind. | doc 10 C16 | If co-op ever comes: no item costs more than about **3 hours** of normal play; the same price in single player and co-op. | — | P3 |
| M16, G2, MC8 | No softlocks. | doc 02 B14; `data.yml` | **Mission graph validator** in CI: from every mission-pass save, a resolver reaches the next story mission under every outcome, approach, side and hero state. No mission id can be active twice. Unlocks are idempotent (unlock twice = one blip). Every "wait for a message" step has a **fallback**: the runner comes again after **5 game minutes** and the mission shows on the map; it also fires on load. | Messages come by runner (our phone call). | P1 |
| M17 | No money duplication. | doc 11 C11.5 | Save the picked-up state of **every** loot point; one source of truth for carried loot. CI: pick up, store in the chariot, save, reload; **world loot + carried loot is unchanged**, for every loot point. | — | P1 |
| M18 | A large encounter pool. | doc 02 B4.2 | **At least 100 encounters at launch**, found by **sound**, not blips. Some have results days later (a rescued merchant gives a discount; a spared bandit returns). No repeat within a few hours. | A cow-theft chase, a brahmin robbed on the road, a duel challenge, a lost pilgrim. | P2 |
| M19 | Activities feed progress. | doc 02 B4.3 | Every activity (dice with vibhitaka nuts, archery contests, chariot races, wrestling, herding, hunting) pays into a main track (wealth, skill XP, standing, rank toward Maharathi). **3 or more difficulty tiers** with medals. | Dice are nuts, not cubes (society.txt). Wrestling (malla) is in the epic. | P2 |
| M20 | Findable collectibles. | doc 02 B4.4; doc 10 C13 | Sets of **at most 30**, each with a sound or light cue within **30 m**. After a third of a set, a sage gives the rest on the map. Each set unlocks a story payoff (a lost verse, a weapon fragment, a mission). | The 50 bard verses fit a spoken culture: they are heard, not read. | P2 |
| M21 | Choices that last. | doc 02 B7 | Each chapter has **at least one visible choice** that changes a later mission or encounter. Warn before a choice that can never be undone. Replays never touch the canon save. | Spare or kill, keep a vow or break it: the epic's core. | P1 |

## C5. Glitches, performance and launch

| id | what changes | doc / section | rule or number | fits the epic and period | P |
|---|---|---|---|---|---|
| G1 | Zero crashes early. | doc 14 B12; `nightly.yml` | Release gate: **zero crashes in the first 2 hours**. Nightly bots play the prologue and the first 5 missions on the lowest Android, iOS and PC tiers, **3 runs each**, with crash reports that record the mission id and stage. | — | P1 |
| G3 | Safe saving. | doc 11 C11 | Already 3 rotating autosaves and atomic writes with `.bak`. Change: autosave every **5** real minutes of safe free roam (doc 11 says 8), plus mission start, checkpoint and pass. Allow **manual save anywhere safe** outside a mission (doc 11 now allows it only at a home). Show a "Saved" icon. Test: **kill the app during a save 100 times → 0 corrupt saves**. | — | P1 |
| G7 | Simulation independent of fps. | doc 14 B9; doc 09 C14 | `Time.deltaTime` and a fixed physics step for horses, chariots, arrows, AI timers and root motion. CI: the same 60 s chariot route at **20, 30, 60, 120 fps and uncapped**; final position and arrow hits match **within 1%**. | — | P1 |
| G8 | Brightness on a real scene. | doc 11 C14 | Calibrate on a **night forest** and a **sunlit palace**, not a logo. Respect the OS HDR data. Night readability: hero, mount and road readable on an SDR phone at **50% brightness**. A "night brightness" slider. | Nights lit only by moon, fire and oil lamps must still be playable. | P2 |
| G9 | Offline first. | doc 11 C11.3 | The game **boots and plays fully offline** (airplane mode on Android and iOS, no network on PC). Cloud sync, store and telemetry fail silently and retry. A device-farm test "cold start, no network". | — | P1 |
| G10 | Launch week watch. | doc 06 | A settings screen with fps cap, sensitivity, remapping and control presets at launch. Track the **top 10 complaint tags** in store reviews each day of launch week and feed the hotfix queue. | — | P2 |
| G11 | Hotfix pipeline. | doc 06 4.7 | Build, smoke test (first 2 hours) and store submission **within 48 hours**. Remote flags to switch off a broken side quest. One branch for Android, iOS and PC. Plain-language patch notes. | — | P2 |
| G12 | A "hero" device per platform. | doc 14 B11 | Pick one mid Android phone, one recent iPhone and one mid PC; tune until a **60-minute session** has no visible hitch. | — | P1 |
| G13 | Audio never stalls. | doc 13 C1 | Hard voice limit with priority (**32 voices** on low phones); streamed music; **20-minute** audio test in the worst battle on the lowest device. Audio never blocks the main thread. | Conches, drums and the battle roar are many sounds at once (doc 13 C7). | P2 |
| G14 | PC port quality. | doc 14 B12 | DX12 or Vulkan with **automatic fallback after a crash on boot**; shader warm-up (PSO and ShaderVariantCollection) on a loading screen; warn on old drivers; test Nvidia, AMD and Intel integrated; Windows Defender on; **4-hour soak, 0 crashes**. | — | P1 |
| G15 | Mount and companion suite. | doc 09 C4; doc 14 B12.3 | Whistle the mount from **10 random spots**: arrives within **20 s** or appears behind the player out of view. Mount and dismount **1,000 times**. Ride every terrain. Dismount in a cutscene. On load, required companions (Krishna, the brothers, the charioteer) are checked and respawned if missing. | — | P1 |
| G16 | Never overwrite a profile. | doc 11 C11.5 | Separate files and ids for each profile; schema version with migration tests; keep the **last 3 cloud backups**. Online features, if any, launch later and separately. | — | P2 |
| G17 | Load-time budget. | doc 14 B6.2; `tests.yml` | Cold boot to menu **at most 15 s**; save into the world **at most 20 s** on Phone Mid. Big tables in binary or pre-baked data (ScriptableObjects, Addressables), not runtime JSON. Hash sets, never quadratic scans. CI fails if data load time grows **more than 20%** between builds. | — | P1 |
| G18 | Indian scripts in paths. | doc 11 C16 | Test save, load, screenshots and logs with a Unicode user name and path (for example `अर्जुन`) and with the device in Hindi and Tamil. Always UTF-8 and `Path.Combine`. | Our players write in Devanagari, Tamil and other scripts. | P1 |
| G19 | No surprise caps. | doc 14 B11; doc 11 C12 | PC fps choices **30, 60, 120, unlimited**, plus VSync. Test old saves across versions. Never remove a setting players had. | — | P2 |
| G23 | Touch that does not block progress. | doc 11 C12.1; doc 08 C7.3 | Movable and resizable HUD editor; bow aim assist with strength setting; optional **chariot lane assist**; gyro aim option; full controller support on day 1; easier retry or skip after **3 fails**. **Every required mission is finished by a tester on a 6-inch phone with touch only.** | — | P1 |
| G24 | Settings that stick. | doc 11 | CI or device test: every graphics and control setting survives an app restart, an OS kill and an update. **60 / 120 fps** on capable phones. | — | P2 |
| G25 | Gamepads on phones. | doc 11 C12 | Unity Input System gamepad on Android, iOS and PC from day 1; prompts switch between touch, Xbox and PlayStation icons. Test with a phone controller (Backbone, Kishi style). | — | P2 |
| G26 | Small first download. | doc 14 B8 | Base app plus the first region **at most 2 GB** (Play Asset Delivery, iOS On-Demand Resources, Addressables); ASTC textures by tier; only one voice language installed (doc 13 C8). CI fails if size grows **more than 5%** without approval. | Later kingdoms (Matsya, Magadha, Dwaraka) download as the map opens (doc 02 B10). | P1 |

---

# Part D — Checklist for every character model and NPC

Use this list for every character built by `characters.yml` (doc 06 4.1) and every ambient type (doc 03
Part 4). A character is **done** only when every line that applies is ticked.

## D1. Heroes and named story characters (3 heroes + about 100 named)

**Face**
- [ ] At least **50 face shapes** for heroes and the top ~20 (ARKit 52 is fine); at least the eyes, brows and mouth corners on phone LOD (MC17).
- [ ] Smiles raise the cheeks and narrow the eyes; blinks every **2-6 s**; small eye movements (N18).
- [ ] Close-up at **1 m** under **3 lights**: no dead eyes, no black eye sockets (N18).
- [ ] Skin tone from the roster, not a default (Draupadi is dark; doc 03).

**Age and body**
- [ ] **2-5 looks** (age stages) as in doc 03 2.4; hair and beard in **3-4 stages** (MC12).
- [ ] Dirt, dust, blood and ash layers that wash off at a river or tirtha (MC12, W17).

**Clothes of the period**
- [ ] Unstitched lower and upper wraps; ornaments in gold; turban or none; nothing stitched or modern (story.txt, society.txt; doc 10 B3).
- [ ] Passes the **outfit validator** on spawn, switch, cutscene exit, checkpoint and load: no missing base layer (MC9).
- [ ] Keeps the player's chosen outfit through every cutscene, except planned disguises and armour (MC10).
- [ ] Long, curly and braided hair options for men and women (MC18).

**Animation**
- [ ] Input cancels any interaction within **150 ms**; turn in place under **0.3 s** (heroes) (MC13).
- [ ] Own melee move set per hero; muted 5 s video shows who it is (MC16).
- [ ] Cloth and hair do not pass through the body in the 10 most used poses.

**Voice**
- [ ] English and Hindi actors, different people (doc 13 C8); heroes with stage experience (MC20).
- [ ] **2 takes** for every Dharma-dependent line (MC11).
- [ ] Travel talk: at least **40 lines per hero pair per chapter**, no repeat in **3 hours** (MC2).
- [ ] Hindi uses the style guide: Sanskrit words, no later Persian words (doc 13 C8).

**Reactions and memory**
- [ ] Remembers the player's last deed toward him and his Dharma band (N13, MC1).
- [ ] Companions: separate faction, ground check every 2 s, off-screen teleport only beyond 25 m (N6).
- [ ] Present at his scheduled place in camp, court or home; the roster test fails if he is missing (N21, G15).

**Respect** (doc 03 Part 8)
- [ ] Krishna: never playable, never comic, never harmed; no free photo poses (W7).
- [ ] Draupadi in the dice hall: no sexualised camera, no undressing, ever (MC9, W7).
- [ ] Forest peoples shown as people, not monsters; no extra arms or blue skin.
- [ ] Caste injustice shown as injustice, never rewarded.

## D2. Ambient people (our peds)

- [ ] Same shader quality as heroes within **15 m**; LOD0 under 15 m, LOD1 15-40 m, cards beyond (N2).
- [ ] **At least 6 idles and 4 reactions** per type; no two people within **10 m** in sync (N2).
- [ ] **At least 3 faces and 3 outfits** per type per region; no identical combination within **50 m** (N17).
- [ ] Temper mix set for the zone (village **65 / 20 / 10 / 5**); fighters show a tell **1 s** before (N4).
- [ ] Flee or hide goal within **1 s** when a fight is within **30 m** (N17).
- [ ] Day schedule of **6-8 blocks**; follows world events (festival, muster, mourning) (N12, N25).
- [ ] Bark bank: **at least 25 lines per category**, cooldowns **10 min / 3 min**, no repeat in the last **8** heard (N20).
- [ ] Talk states with resume; at most **20 s** of street talk; notices a follower after **8 s within 4 m** or **20 s** of following (N3).
- [ ] Looks at the player **at most 3 s** unless talking (N18).
- [ ] As a witness: needs line of sight, range **25 m day / 10 m night / 18 m by torch**; says why he accuses (N15); description decays in **3 game days** (N9).
- [ ] Remembers the player through the settlement record (N13).
- [ ] Never spawns or vanishes in view or within **40 m** (N16); stuck re-path after **3 s** (N17); never frozen for **60 s** (N5).
- [ ] Clothes of his region and rank; no anachronism (no stitched modern dress, no coins, no writing tablets).

---

# Part E — The "no glitch" quality bar

Every release (internal weekly build, beta, store) must pass these. **Automatic** tests run in GitHub
Actions (`tests.yml`, `unity.yml`, `data.yml`, `render.yml`, `nightly.yml`: doc 06 Part 4, doc 14 B12)
or on the device farm. **Manual** checks are done by a person on real devices.

## E1. Automatic tests

| # | area | test | pass number | where |
|---|---|---|---|---|
| 1 | performance | Kurukshetra stress scene per tier | Phone Mid: 1% low frame time **< 36 ms**; 1% low **≥ 90%** of target on every tier | device farm, nightly |
| 2 | performance | City walk, 10 min, Phone Mid (doc 14 C1) | **30 fps held**, memory **< 1.8 GB** | device farm |
| 3 | performance | Thermal soak, 30 min (city + battle), Phone Mid | no throttling, battery **< 20%**, skin **≤ 42 °C**, fps stability **≥ 90%** | device farm |
| 4 | performance | PC soak | **4 hours, 0 crashes**, Nvidia + AMD + Intel | nightly |
| 5 | performance | Load times | boot **≤ 15 s**, save into world **≤ 20 s** (Phone Mid); data load growth **≤ 20%** per build | `tests.yml` |
| 6 | performance | Build size | first download **≤ 2 GB**; growth **≤ 5%** without approval | `unity.yml` |
| 7 | stability | First 2 hours by bot, lowest Android, iOS, PC | **0 crashes** in **3 runs** each | `nightly.yml` |
| 8 | stability | Offline cold start | boots and plays with **no network** | device farm |
| 9 | stability | Unicode path and Hindi/Tamil locale | save, load, logs, screenshots all work | `tests.yml` |
| 10 | save | Kill the app during a save | **100 kills → 0 corrupt saves** | device farm |
| 11 | save | Round trip (doc 14 `SaveRoundTripTests`) | same canonical body and checksum | `unity.yml` |
| 12 | save | Loot duplication: pick up, store, save, reload | world + carried loot **unchanged**, every loot point | `unity.yml` |
| 13 | save | Settings survive restart, OS kill and update | **100%** of settings | device farm |
| 14 | save | Hero item hand-off | **1,000 transfers → 0 lost** | `unity.yml` |
| 15 | missions | Mission graph validator | every story mission reachable from every pass save, every outcome and side; **0 duplicates** active | `data.yml` |
| 16 | missions | Fail then retry at every checkpoint | state equals snapshot; retry-to-control **< 5 s PC, < 10 s phone** | `unity.yml` |
| 17 | missions | Fail-condition count | **≤ 2 non-death fails** per mission; every "left area" fail warns **≥ 10 s** | `data.yml` |
| 18 | missions | Replay sandbox | replay changes **0** flags, Dharma, standing or money | `unity.yml` |
| 19 | missions | Hero share per chapter | story minutes **40 / 30 / 30 ± 10**; no hero absent **> 1 chapter** | `data.yml` |
| 20 | missions | Timers | no timed travel legs; par **≥ 1.4×** median tester time | `data.yml` |
| 21 | switching | Story-lock stack | every side mission under every lock: required hero selectable after | `unity.yml` |
| 22 | switching | Switch time | **≤ 8 s** Phone Mid target; **fail > 15 s** on the lowest Android | device farm |
| 23 | outfits | Outfit validator: every hero × outfit × transition | **0 missing base layers**; outfit same after every cutscene | `unity.yml` |
| 24 | NPC | Frozen NPC soak | no non-stationary NPC still **> 60 s** | `nightly.yml` |
| 25 | NPC | Spawn rule: camera turns 360° in a crowd | no spawn in view or **< 40 m**; visible count drop **≤ 10%** per second | `unity.yml` |
| 26 | NPC | Crime reaction | crime within **15 m** in sight → reaction **≤ 1.5 s**; **no witness → no heat** | `unity.yml` |
| 27 | NPC | Heat clears and survives load | out of sight for search time (45 s L1, 90 s L3) → heat 0; heat saved and loaded | `unity.yml` |
| 28 | NPC | Weather and day watchdog, 48 game hours headless | weather changes **≥ every 3 game hours** | `tests.yml` |
| 29 | NPC | Routine time-lapse, 20 NPCs × 24 game hours | **0 missing blocks**; no lost path **> 30 s** | `nightly.yml` |
| 30 | NPC | Camp and court roster | every alive story character at his place at his time | `unity.yml` |
| 31 | NPC | Bark log, 1 hour | no line **> 3 times an hour**; no travel line repeat in **3 hours** (2-hour soak drive: **0 repeats**) | `nightly.yml` |
| 32 | NPC | Sync check | no two NPCs within **10 m** in the same clip at the same time | `nightly.yml` |
| 33 | mounts | Whistle from 10 random spots | arrives **≤ 20 s** or appears out of view; median whistle-to-mount **≤ 6 s** | `unity.yml` |
| 34 | mounts | Mount and dismount | **1,000 times, 0 stuck** | `unity.yml` |
| 35 | streaming | Full-gallop and chariot routes (3 routes, plus 2×) | **0 LOD0 pop-ins** inside **60 m PC / 35 m Phone Mid**; probes **≤ 1 s** late; tile ready **≤ 30 s** | `unity.yml` |
| 36 | streaming | Visual regression, about 20 bookmarks per tier | similarity above threshold; no unlogged LOD or shadow change | `render.yml` |
| 37 | physics | 1,000 random chariot and horse collisions | **0 bodies > 50 m/s upward**; 0 leave ground or NavMesh | `nightly.yml` |
| 38 | physics | Fall-through grid on every interior floor | **0 fall-throughs** | `nightly.yml` |
| 39 | physics | Frame-rate independence: 60 s chariot route at 20/30/60/120/uncapped | position and hits match **within 1%** | `unity.yml` |
| 40 | world | Edge walk by NavMesh agent | **0** invisible colliders where the ground looks walkable | `world.yml` |
| 41 | world | City detail count per tile | 1 interactable per **50 m** of street; enterable buildings **≥ 25%** | `world.yml` |
| 42 | input | Input-to-motion latency per hero state | **< 100 ms PC, < 150 ms phone**; interaction cancel **≤ 150 ms** | device farm |
| 43 | audio | Worst battle, 20 min, lowest device | no audio dropout; voice cap held | device farm |

## E2. Manual checks before a release

| # | check | pass |
|---|---|---|
| M-1 | Every required mission finished **with touch only on a 6-inch phone** | all story missions |
| M-2 | Every required mission finished with a gamepad on phone and PC | all story missions |
| M-3 | New game: first action **≤ 15 min**, first free roam **≤ 45 min**, first hero switch **≤ 90 min** | 3 testers, median |
| M-4 | Blind playtest after ch2: 3 traits named per hero; no hero **> 1.5 points** below the others | 10 testers |
| M-5 | Night scenes readable on an SDR phone at **50%** brightness | night forest, palace, battlefield |
| M-6 | Calibration screen on HDR TV and HDR phone matches the game | 2 displays |
| M-7 | Respect review (doc 03 Part 8): dice hall, Krishna's scenes, women's lament, forest peoples, caste scenes | a reader of the epic signs off |
| M-8 | Period review: no letters, coins, temples, stirrups, stitched modern clothes, modern festivals on screen | 0 found in a 2-hour run |
| M-9 | A **60-minute** session on each hero device with no visible hitch | 3 devices |
| M-10 | Hotfix drill: build, smoke test and store submission | **≤ 48 hours** |

---

# Part F — Top 20 changes to make now, in order

| # | change | finding | doc | P |
|---|---|---|---|---|
| 1 | **Mission graph validator** in `data.yml`: every story mission reachable from every pass save, every outcome, side and hero; no duplicate active mission; fallback trigger for every "wait for a message" step. | M16, MC8, G2 | doc 02 B14, doc 06 4.3 | P1 |
| 2 | **Story-lock stack** for hero switching; side missions cannot change the active hero under a lock; "Return to <hero>" in the pause menu. | MC8, MC7 | doc 11 C10, doc 14 B9 | P1 |
| 3 | **Save safety**: autosave every 5 min, manual save anywhere safe, "Saved" icon, kill-during-save test (100 → 0 corrupt), loot state saved for every pickup. | G3, M17 | doc 11 C11 | P1 |
| 4 | **Simulation independent of frame rate** with the 20-120 fps CI test. | G7 | doc 14 B9 | P1 |
| 5 | **Fix hero balance**: add Vasanti story missions in ch7 and ch8; CI share check toward 40/30/30 of story minutes (today 56/26/18 by count). **Done by count:** 42.4 / 28.8 / 28.8, checked within 3 points by `tests/test_game_data.py` (doc 02 B11). Not done: ch7 and ch8 (doc 03 does not have Vasanti there) and a check by minutes. | MC4 | doc 03 3.1, doc 02 B2 | P1 |
| 6 | **Fast start**: action within 15 min, free roam within 45 min, first switch within 90 min; no chores gate the story. | MC19, M7, N19 | doc 02 B2, doc 11 C13 | P1 |
| 7 | **Fewer fails**: at most 2 non-death fail conditions per mission (35 missions to audit); 10 s warning on leaving the area; exact checkpoint retry under 5/10 s. | M1, M2 | doc 02 B11 | P1 |
| 8 | **Outfit validator** on spawn, switch, cutscene, checkpoint and load; cutscenes keep the player's outfit. | MC9, MC10 | doc 10 C8 | P1 |
| 9 | **Spawn rule**: no NPC or law spawn or despawn in view or within 40 m; frozen-NPC and 360° camera tests. | N16, N5 | doc 12 C9, C18 | P1 |
| 10 | **Readable law**: witness must reach a watchman (20-30 s to stop him), detection ranges 25/10/18 m, search circle 120 m, heat-clear and save tests. | N7, N8, N14, N15 | doc 02 B6, doc 12 C10 | P1 |
| 11 | **Performance gates per tier**: Kurukshetra stress scene, 1% low under 36 ms on Phone Mid, 30-min thermal soak, Adaptive Performance order. | W2, W20, G6, G22 | doc 14 B11 | P1 |
| 12 | **Streaming at full gallop** test with pop-in logging; load along the direction of travel. | W5, G21 | doc 14 B6, B12.3 | P1 |
| 13 | **Crash gate**: bots play the first 2 hours on the lowest devices, 0 crashes; PC API fallback and shader warm-up. | G1, G14 | doc 14 B12, doc 06 4.6 | P1 |
| 14 | **Offline boot** and **Unicode path** tests. | G9, G18 | doc 11 C11, C16 | P1 |
| 15 | **Touch and controller**: HUD editor, bow aim assist, chariot lane assist, gamepad on day 1; every required mission done with touch only. | G23, G25 | doc 11 C12 | P1 |
| 16 | **Replay with sandbox** (`replay` field in the schema) and **medal goals shown** from the first try. | M4, M5 | doc 02 B11, doc 11 C8 | P1 |
| 17 | **One deed per chapter** with 2-3 preps, at least 2 approaches, a crew and a planned complication (only 7 missions have approaches today). | M11 | doc 02 B3 | P1 |
| 18 | **Dharma with teeth and a way back**: a Dharma-dependent branch every chapter, per-hero codes, warning at 80% toward Cruel, atonement (prayaschitta, tirtha), no permanent lock. | MC14, MC15, N10 | doc 02 B7 | P1 |
| 19 | **Cut timers**: timers only for real races, par 1.4× median, no timed travel; whistle-to-mount at most 6 s; no forced walk over 20 s. | M6, M9 | doc 02 B14, doc 09 C4 | P1 |
| 20 | **No invisible walls** and **physics guard rails**: visible barriers at every edge (also in the first-playable milestone), fall-through recovery, 1,000-collision soak. | W19, W21, G5 | doc 04 B1, doc 14 C1, doc 09 C14 | P1 |

**After the top 20 (P2 next):** travel talk pool and bark rules (MC2, N20), switch-scene rules (MC6),
NPC eyes and variety (N17, N18), town memory and routines (N12, N13), photo mode with respect locks (W7),
visual regression farm (W4), weather after-state (W8), enterable buildings (W10), wildlife compendium (W11),
rural encounter density (W12), encounter pool of 100 (M18), money sinks (M14).

---

## Sources

All links come from the research findings. Every claim was read as a **search extract**, not a full page.

### Main characters (MC)

- MC1: [VGC review](https://www.videogameschronicle.com/review/grand-theft-auto-6/) · [Digital Trends review](https://digitaltrends.com/gaming/gta-6-review) · [Kotaku review](https://kotaku.com/grand-theft-auto-6-the-kotaku-review-2000757842) · [Siliconera review](https://www.siliconera.com/review-jason-and-lucia-are-the-heart-of-gta-vi/) · [PC Gamer roundup](https://www.pcgamer.com/games/grand-theft-auto/grand-theft-auto-6-review-roundup-rockstars-magnum-opus-a-great-love-story-and-a-new-bar-for-open-worlds/)
- MC2: [GTA Boom, a real couple](https://www.gtaboom.com/gta-6-turns-jason-and-lucia-into-a-real-couple-you-can-hang-out-with-f7bb) · [GamesRadar, coupled-up life](https://www.gamesradar.com/games/grand-theft-auto/gta-6-might-be-single-player-but-the-coupled-up-life-changes-everything/)
- MC3: [Dexerto review](https://www.dexerto.com/gta/grand-theft-auto-6-review-3429400/) · [Power Up Gaming](https://powerupgaming.co.uk/?p=110452) · [PC Gamer, bland or badass](https://www.pcgamer.com/games/grand-theft-auto/bland-or-badass-the-internet-is-split-on-gta-6s-jason-and-so-is-pc-gamer/) · [Esquire India](https://www.esquireindia.co.in/tech-and-auto/gaming/gta-6s-jason-and-lucia-no-match-for-michael-trevor-franklin-or-arthur-morgan-reddit-is-split) · [TechRadar, ex-dev on Jason](https://www.techradar.com/gaming/exclusive-jason-seems-quite-deadpan-and-monotone-former-gta-dev-says-he-wants-to-see-more-personality-from-the-gta-6-protagonist-since-rockstar-usually-gives-us-characters-who-are-funny-and-have-their-own-flair)
- MC4: [GGRecon, Justice for Jason](https://www.ggrecon.com/articles/gta-6-players-demand-justice-for-jason/) · [EssentiallySports, Franklin's actor](https://www.essentiallysports.com/esports-news-popular-gta-v-voice-actor-admits-the-only-thing-the-game-should-have-done-differently) · [Sportskeeda, Franklin](https://sportskeeda.com/gta/why-franklin-one-underrated-protagonists-gta-franchise)
- MC5: [T3 review](https://www.t3.com/us/reviews/gta-5-review) · [TrustedReviews](https://www.trustedreviews.com/reviews/gta-5-xbox-360-and-ps3-page-2) · [Game Informer review](https://gameinformer.com/games/grand_theft_auto_v/b/ps3/archive/2013/09/16/grand-theft-auto-v-review)
- MC6: [Sportskeeda, switch scenes](https://sportskeeda.com/gta/5-memorable-switch-scenes-gta-5) · [TechSpot review](https://www.techspot.com/review/714-grand-theft-auto-5/)
- MC7: [GamesRadar, switching](https://www.gamesradar.com/games/grand-theft-auto/gta-6-wont-let-you-switch-between-lucia-and-jason-whenever-you-want-because-it-would-be-unnatural-for-story-progression/) · [TweakTown, switching](https://www.tweaktown.com/news/113383/rockstar-explains-how-gta-6-character-switching-will-work-between-jason-and-lucia/) · [Metacritic user reviews](https://www.metacritic.com/game/grand-theft-auto-vi/user-reviews/)
- MC8: [IBTimes, chapter 3 softlock](https://www.ibtimes.co.uk/gta-6-patch-chapter-3-softlock-red-barn-exploit-1834362) · [Analytics Insight](https://www.analyticsinsight.net/news/gta-6-jason-bug-leaves-players-stuck-after-missing-persons-mission) · [TweakTown, mission fixes](https://www.tweaktown.com/news/114992/new-gta-6-update-fixes-tons-of-mission-breaking-bugs-and-glitches/index.html)
- MC9: [Player.One, underwear glitch](https://www.player.one/gta-6-underwear-glitch-turns-jasons-breakfast-run-mission-hilarious-crime-spree-164607) · [Insider Gaming](https://insider-gaming.com/lucia-topless-glitch-gta-6)
- MC10: [Comicbook, hats](https://comicbook.com/gaming/news/red-dead-redemption-2-ps4-xbox-players-losing-hats) · [MeinMMO, hats](https://mein-mmo.de/en/players-despair-because-they-lose-their-hat-in-red-dead-redemption-2,283923)
- MC11: [Tech4Gamers](https://tech4gamers.com/arthur-morgan-best-rockstar-character) · [BAFTA poll](https://www.bafta.org/?p=368196) · [GameRant, Roger Clark](https://gamerant.com/red-dead-redemption-2-arthur-morgan-morality-high-low-honor-roger-clark-interview/)
- MC12: [Push Square, grooming](https://www.pushsquare.com/news/2018/11/soapbox_im_spending_more_time_grooming_red_dead_redemption_2s_arthur_than_myself) · [GamesRadar, beard](https://gamesradar.com/red-dead-redemption-2-maximum-beard-mustache-hair-length)
- MC13: [Push Square, sluggish controls](https://www.pushsquare.com/news/2018/11/red_dead_redemption_2s_sluggish_controls_analysed) · [GamingBolt, 10 dislikes](https://gamingbolt.com/red-dead-redemption-2-10-features-players-dislike) · [Vice, rough edges](https://vice.com/en/article/red-dead-redemption-2-is-defined-by-its-rough-edges)
- MC14: [Collider, honor system](https://collider.com/red-dead-2-honor-system/) · [Cardiff Student Media](https://cardiffstudentmedia.co.uk/quench/?p=21239)
- MC15: [GamesRadar, criminal profile](https://www.gamesradar.com/games/grand-theft-auto/gta-6s-criminal-profile-will-track-how-heinous-your-crimes-are-just-like-red-dead-redemption-2s-honor-system/) · [PC Gamer, criminal profile](https://www.pcgamer.com/games/grand-theft-auto/gta-6s-criminal-profile-system-sounds-pretty-interesting-isnt-a-direct-copy-of-red-deads-honor-system/)
- MC16: [Notebookcheck, melee styles](https://www.notebookcheck.net/GTA-6-Jason-and-Lucia-reportedly-have-significantly-different-melee-styles.1394438.0.html) · [Insider Gaming, fighting styles](https://insider-gaming.com/gta-6-has-different-fighting-styles-for-both-the-characters/)
- MC17: [VGTimes, Digital Foundry](https://vgtimes.com/gaming-news/166313-digital-foundry-says-gta-6-looks-far-beyond-gta-5-but-ps5-has-trade-offs.html) · [GamesRadar, cloth animation](https://www.gamesradar.com/games/grand-theft-auto/my-new-favorite-detail-in-gta-6-trailer-2-is-best-in-class-cloth-animation-that-rivals-an-acclaimed-scene-from-the-last-of-us-2)
- MC18: [Push Square, fashion](https://pushsquare.com/news/2026/11/gta-6-fashion-is-taking-social-media-by-storm) · [Gfinity, customisation](https://www.gfinityesports.com/article/gta-6-features-thousands-of-customization-options-across-all-game-editions)
- MC19: [Dotesports roundup](https://dotesports.com/gta/news/gta-6-review-roundup) · [GGRecon, review-bombing](https://www.ggrecon.com/articles/gta-6-metacritic-user-score-review-bombed/) · [The Loadout review](https://theloadout.com/gta-6-review)
- MC20: [IBTimes, Manni L. Perez](https://www.ibtimes.co.uk/who-manni-l-perez-gta-6s-mystery-lucia-casting-finally-gets-answer-game-awards-nomination-1833020) · [Stripes review](https://www.stripes.com/living/entertainment/video_games/2026-11-19/grand-theft-auto-vi-review-video-game-entertainment-23516162.html)
- MC21: [esports.gg patch notes](https://esports.gg/guides/grand-theft-auto-6/gta-6-patch-notes-now-live-update-01-002-002-fixes-weather-crashes-and-more/) · [NoobFeed, update](https://www.noobfeed.com/news/gta-6-update-visual-downgrade-claims-bugs)

### Side characters and NPCs (N)

- N1: [Creative Bloq review](https://www.creativebloq.com/reviews/gta-6-review-holy-sh-t-its-good) · [Destructoid review](https://www.destructoid.com/reviews/grand-theft-auto-6-review/) · [autoevolution review](https://www.autoevolution.com/news/gta-6-review-the-beautiful-depraved-life-278708.html)
- N2: [Creative Bloq, NPC standard](https://creativebloq.com/news/gta-6s-npcs-are-built-to-the-same-visual-standard-as-jason-and-lucia) · [GamesRadar, 600,000 animations](https://www.gamesradar.com/games/grand-theft-auto/gta-6s-hand-crafted-npcs-have-over-600-000-animations-compared-to-only-55-000-animations-in-gta-5/) · [GamesRadar, 10 years ahead](https://www.gamesradar.com/games/grand-theft-auto/rockstar-is-at-least-10-years-ahead-of-other-games-with-gta-6s-npc-crowd-technology-says-dev-behind-007-first-lights-incredible-crowds/)
- N3: [Gamesfuze](https://gamesfuze.com/guides/do-gta-6-npcs-live-their-own-lives/) · [Khelnow, eavesdropping](https://khelnow.com/gaming/gta-6-new-preview-details-reveal-smarter-npcs-eavesdropping-system-202609)
- N4: [TweakTown, personality traits](https://www.tweaktown.com/news/114388/gta-6-npcs-get-personality-traits-that-decide-whether-they-flee-or-fight-back/index.html) · [AV Club, police difficulty](https://www.avclub.com/grand-theft-auto-6-difficulty-police)
- N5: [VGC, 120 fixes](https://videogameschronicle.com/news/gta-6-has-a-new-update-which-fixes-around-120-bugs-and-other-issues) · [Shacknews, TU notes](https://shacknews.com/article/151506/gta-6-title-update-patch-notes-11-30-26) · [Gfinity, update notes](https://www.gfinityesports.com/article/gta-6-update-930087001-patch-notes-all-fixes-changes)
- N6: [KitGuru](https://www.kitguru.net/?p=753080) · [Den of Geek](https://www.denofgeek.com/?p=1040932)
- N7: [Shacknews, launch update](https://shacknews.com/article/151462/gta-6-launch-update-patch-notes) · [FandomWire, cops fix](https://fandomwire.com/gta-6-rockstar-fix-for-players-not-escape-cops/)
- N8: [GamesRadar, police harder](https://www.gamesradar.com/games/grand-theft-auto/rockstar-boss-says-gta-6s-police-can-be-harder-to-shake-off-than-before-but-its-fun-because-it-forces-you-to-think-more/) · [Sportskeeda, realistic pursuit](https://sportskeeda.com/gta/news-gta-6-fans-want-realistic-cop-pursuit-system-edcbc552)
- N9: [GamingBolt, wanted system](https://gamingbolt.com/grand-theft-auto-6-will-use-6-star-wanted-system-criminal-profiles-to-track-player-behaviour) · [Dexerto, criminal profile](https://www.dexerto.com/gta/rockstar-explains-why-gta-6-added-its-criminal-profile-system-3431455/)
- N10: [Dexerto, honor gives up](https://www.dexerto.com/gta/gtas-6s-honor-system-will-give-up-on-you-if-youre-too-evil-3404973/) · [OfZen, chaos](https://www.ofzenandcomputing.com/gta-6s-criminal-profiling-could-kill-the-chaos-defines/)
- N11: [Kotaku, naughty and nice](https://kotaku.com/being-naughty-and-nice-in-red-dead-redemption-2-1830044669) · [GamesRadar, social interactions](https://www.gamesradar.com/how-red-dead-redemption-2-built-on-bullys-social-interactions-to-deliver-the-most-fun-you-can-have-in-video-games)
- N12, N13: [PC Gamer, NPC lives](https://pcgamer.com/red-dead-redemption-2-npcs-lead-interesting-lives) · [Business Insider, following NPCs](https://businessinsider.nl/red-dead-redemption-2-following-npcs-for-full-day-video-2018-11) · [PC Gamer, KCD2](https://pcgamer.com/games/rpg/20-hours-in-kingdom-come-deliverance-2-is-a-mad-systems-driven-sandbox-that-captures-some-of-the-best-parts-of-games-like-stalker)
- N14: [GamesRadar, bounty](https://www.gamesradar.com/red-dead-redemption-2-bounty-and-wanted-level) · [GameSpot, snitches](https://www.gamespot.com/articles/red-dead-redemption-2s-world-is-full-of-snitches/1100-6462203/)
- N15: [Steam, KCD2 discussion](https://steamcommunity.com/app/1771300/discussions/0/567001900927473249) · [Tom's Guide, KCD2 review](https://www.tomsguide.com/gaming/kingdom-come-deliverance-2-review)
- N16: [PC Gamer, Cyberpunk cops](https://pcgamer.com/cyberpunk-2077-hotfix-stops-cops-from-teleporting-behind-you-during-roof-crimes) · [GamesRadar, Cyberpunk 1.2](https://www.gamesradar.com/cyberpunk-2077-patch-12-will-stop-cops-from-teleporting-and-cars-from-getting-stuck)
- N17: [Sportskeeda, GTA V NPCs](https://www.sportskeeda.com/gta/5-ways-gta-6-can-improve-npcs-gta-5) · [Analytics Insight, AI mistakes](https://www.analyticsinsight.net/amp/story/photo/costly-ai-mistakes-rockstar-did-in-previous-gta-games)
- N18: [TechRadar, Starfield smiles](https://www.techradar.com/au/gaming/consoles-pc/starfield-npcs-look-dead-inside-because-of-their-fake-smiles) · [PC Gamer, face muscles](https://pcgamer.com/starfield-npcs-have-those-uncanny-smiles-because-theyre-not-using-every-face-muscle) · [80.lv](https://80.lv/articles/artist-explained-reasons-behind-starfield-characters-unnatural-expressions/)
- N19: [NoobFeed, slow start](https://www.noobfeed.com/articles/gta-6-slow-start-rockstars-vision) · [NoobFeed, frustration](https://www.noobfeed.com/news/gta-6-perfect-score-player-frustration)
- N20: [HotHardware, GTA Online requests](https://hothardware.com/reviews/six-urgent-requests-gta-6-online) · [Dotesports, dialogue system](https://dotesports.com/gta/news/gta-6-new-dialogue-system-npc-conversations)
- N21: [USgamer, RDR2 review](https://www.usgamer.net/articles/red-dead-redemption-2-review) · [Game Informer, missing camper](https://www.gameinformer.com/2018/11/06/rockstar-working-on-red-dead-redemption-iis-missing-camper-bug)
- N22: [GamesRadar, horse permadeath](https://www.gamesradar.com/red-dead-redemption-2-horse-permadeath) · [Shacknews, horse bonding](https://shacknews.com/article/108131/horse-bonding-grooming-and-reviving-red-dead-redemption-2)
- N23: [Notebookcheck, downgrade fears](https://www.notebookcheck.net/GTA-6-Why-fans-fear-downgrades-to-graphics-NPC-density-and-frame-rate.1290533.0.html)
- N24: [Digg](https://digg.com/gaming/assh0hav) · [Dexerto, doomscrolling](https://www.dexerto.com/gta/gta-6s-new-dangerous-driving-and-doomscrolling-feature-spawns-hilarious-memes-3429850/)
- N25: [Wccftech, KCD2 routines](https://wccftech.com/kingdom-come-deliverance-2-dev-talks-about-dynamic-npc-routines-and-emergent-storytelling-for-side-quests/) · [GamesRadar, KCD2 review](https://www.gamesradar.com/games/rpg/kingdom-come-deliverance-2-review-even-if-some-friction-can-lead-to-frustration-its-realization-of-medieval-life-remains-utterly-absorbing)

### World and graphics (W)

- W1: [Shacknews review](https://www.shacknews.com/article/151380/gta-6-review-score) · [PCWorld review](https://www.pcworld.com/article/3292551/gta-6-review.html) · [Push Square review](https://pushsquare.com/reviews/ps5/grand-theft-auto-6)
- W2: [Push Square, base PS5](https://pushsquare.com/news/2026/11/gta-6-base-ps5-performance-suffers-minor-and-sustained-frame-rate-drops-but-its-unwavering-on-ps5-pro) · [Technobezz, user score](https://www.technobezz.com/news/gta-6-review-bombing-user-score) · [Kotaku, 30 fps](https://kotaku.com/some-players-are-crashing-out-about-gta-6-only-being-30-fps-starfield-got-assaulted-for-being-locked-to-30-fps-2000755892)
- W3: [TechRadar, motion blur](https://www.techradar.com/gaming/dont-overlook-this-gta-6-graphics-setting-on-your-oled-tv-gamers-report-that-motion-blur-could-be-the-key-to-solving-30fps-frame-rate-choppiness-for-some) · [PC Gamer, 30 fps](https://pcgamer.com/games/grand-theft-auto/even-our-bunch-of-diehard-pc-gamers-arent-that-bothered-by-30-fps-in-gta-6)
- W4: [TweakTown, worse visuals](https://www.tweaktown.com/news/114952/some-ps5-players-are-noticing-worse-visuals-in-gta-6-after-the-latest-patch/index.html) · [Digital Trends, 117 fixes](https://digitaltrends.com/gaming/rockstar-rolls-out-117-fixes-for-gta-6-ends-up-downgrading-visuals-on-gaming-consoles)
- W5: [GTA Boom, second patch](https://www.gtaboom.com/the-second-gta-6-patch-fixes-the-weather-and-you-can-see-it-on-the-roads-4798) · [NoobFeed, update](https://www.noobfeed.com/news/gta-6-update-visual-downgrade-claims-bugs)
- W6: [Kotaku, GTA 6 vs GTA 5](https://kotaku.com/fans-are-marvelling-at-how-much-better-gta-6-looks-compared-to-gta-5-2000729596) · [GameRant, San Andreas fog](https://gamerant.com/gta-san-andreas-players-miss-draw-distance-fog/)
- W7: [TechRadar, photo mode](https://www.techradar.com/gaming/gta-6-players-hail-the-games-photo-mode-as-a-cinematography-simulator-pro-lighting-tools-help-capture-its-graphically-beautiful-world) · [Kotaku, screenshot](https://kotaku.com/damn-this-gta-6-screenshot-looks-so-good-people-dont-believe-its-real-2000742750)
- W8: [Dexerto, storm chaser](https://www.dexerto.com/gta/storm-chaser-praises-gta-6s-realistic-hurricanes-after-finally-experiencing-advanced-weather-3431680/) · [GamesRadar, weather](https://gamesradar.com/games/grand-theft-auto/gta-6s-weather-will-rock-your-boat-damage-your-plane-and-send-vice-city-denizens-seeking-shelter)
- W9: [Kotaku, beach leak](https://kotaku.com/gta-6-beach-leak-has-fans-going-wild-over-crowd-density-best-leak-ive-ever-seen-2000727929)
- W10: [TweakTown, 28% enterable](https://www.tweaktown.com/news/114890/28-percent-of-gta-6-buildings-can-be-entered-according-to-player-findings/index.html) · [Screen Rant, interiors](https://screenrant.com/gta-6-locations-interiors-rdr2-rockstar-animations-loot/)
- W11: [Kotaku, 170 species](https://kotaku.com/grand-theft-auto-6-will-include-over-170-species-of-animals-as-other-hurricanes-wind-will-blow-ripples-over-the-water-surface-2000738371) · [Red Bull, RDR2 details](https://www.redbull.com/us-en/red-dead-redemption-2-cool-details)
- W12: [GamesRadar, map](https://gamesradar.com/games/grand-theft-auto/gta-6-map-should-be-more-like-san-andreas) · [Red Bull, locations](https://www.redbull.com/us-en/gta-6-locations-ranked)
- W13: [TweakTown, Series S](https://www.tweaktown.com/news/114779/gta-6-drops-to-720p-and-below-30-fps-on-one-console-gamers-advised-to-play-elsewhere/index.html) · [God is a Geek](https://godisageek.com/2026/11/gta-6-xbox-series-s-specs/)
- W14: [Dexerto, PS5 Pro](https://www.dexerto.com/gta/gta-6-s-ps5-pro-upgrade-is-bigger-than-you-might-expect-3429387) · [TweakTown, most striking](https://www.tweaktown.com/news/114763/gta-6-deemed-the-single-most-visually-striking-game-of-the-generation-by-tech-experts/index.html)
- W15: [VideoGamer, no PC](https://www.videogamer.com/news/gta-6-fans-frustrated-with-lack-of-pc-version/) · [OpenCritic, PC date](https://opencritic.com/news/28896/gta-6-pc-release-date-leaves-gamers-increasingly-frustrated)
- W16: [Steam, RDR2 TAA](https://steamcommunity.com/app/1174180/discussions/0/1750142582990113955) · [Tom's Hardware forum](https://forums.tomshardware.com/threads/rdr2-lod-issues-when-turning-antialiasing-off.3793210)
- W17: [Kotaku, RDR2 details](https://kotaku.com/six-amazing-details-in-red-dead-redemption-2-1829998924) · [Twinfinite](https://twinfinite.net/gallery/10-ways-red-dead-redemption-2s-graphics-set-a-new-bar-for-gaming/)
- W18: [Aftermath, seasons](https://aftermath.site/assassins-creed-shadows-seasons-change-nature-review/) · [Engadget, AC Shadows](https://www.engadget.com/gaming/assassins-creed-shadows-review-an-ambitious-and-captivating-world-thats-stuck-in-the-past-170008367.html)
- W19: [OpenCritic, invisible walls](https://opencritic.com/news/4479/black-myth-wukong-players-are-already-fed-up-with-its-invisible-walls) · [Tom's Guide, Wukong](https://www.tomsguide.com/gaming/black-myth-wukong-review)
- W20: [Sakura Index](https://www.sakuraindex.jp/?p=10081) · [Carry1st, Genshin](https://carry1st.com/blog/how-to-improve-performance-reduce-lag-in-genshin-impact)
- W21: [Gulf News, viral glitches](https://gulfnews.com/technology/gaming/gta-6-glitches-go-viral-flying-cars-disappearing-characters-and-police-encounter-issues-spark-cyberpunk-2077-comparisons-1.500752989) · [PC Guide, not Cyberpunk](https://www.pcguide.com/news/gta-6-bugs-draw-comparisons-to-cyberpunk-2077s-messy-launch-but-its-far-from-the-same-thing/) · [Kami Labs](https://kami-labs.fr/en/grand-theft-auto-6/gta-6-bugs-viraux-vrais-faux/)
- W22: [Notebookcheck, user score](https://www.notebookcheck.net/GTA-6-Metacritic-user-score-opens-at-5-2-10-prompting-review-bombing-accusations.1455598.0.html) · [KeenGamer, mixed](https://www.keengamer.com/articles/news/gta-6-metacritic-user-score-drops-to-mixed-amid-review-bombing/)

### Missions and progress (M)

- M1: [Steam, RDR2 fails](https://steamcommunity.com/app/1174180/discussions/0/601895327555926951) · [ResetEra, player agency](https://www.resetera.com/threads/red-dead-redemption-ii-lacks-player-agency-during-its-story-missions.80582/page-1) · [Player.One, mission design](https://www.player.one/rockstar-rethinking-gta-6-mission-design-more-freedom-players-164244)
- M2: [games.gg, open-ended missions](https://games.gg/news/gta-6-adopts-open-ended-mission-design-to-reduce-failures/) · [Esquire India, replay](https://www.esquireindia.co.in/tech-and-auto/gaming/gta-6-replay-missions-are-gone-but-theres-a-way-around-it)
- M3: [GamingBolt, GTA V features](https://www.gamingbolt.com/100-jaw-dropping-features-in-gta-5-you-might-not-know-about/39) · [Steam, GTA V skip](https://steamcommunity.com/app/271590/discussions/0/1479856439038614071)
- M4: [Engadget, no replay](https://www.engadget.com/2321965/you-wont-find-this-fan-favorite-feature-in-gta-6/) · [BGR, replay removed](https://www.bgr.com/2321451/gta-6-removed-popular-feature-replay-missions/) · [Insider Gaming, no replay](https://insider-gaming.com/gta-6-doesnt-allow-you-to-replay-story-missions/)
- M5: [GamesRadar, RDR2 walkthrough](https://www.gamesradar.com/red-dead-redemption-2-guide-walkthrough/3) · [TrueTrophies](https://www.truetrophies.com/t234782/gold-rush-trophy)
- M6: [MeinMMO, A-to-B missions](https://mein-mmo.de/en/players-are-no-longer-interested-in-an-annoying-mission-type-in-gta-6-making-fun-of-it,1572625/) · [Sportskeeda, tired mission types](https://www.sportskeeda.com/gta/5-types-gta-missions-players-tired)
- M7: [FandomWire, gameplay flaws](https://fandomwire.com/gameplay-flaws-in-gta-6-gamers-cant-stop-complaining-about/) · [Pixeltwelve, score gap](https://pixeltwelve.com/articles/gta-6-metacritic-critic-user-score-gap)
- M8: [Player.One, chapter numbers](https://www.player.one/gta-6-story-progress-chapter-completion-numbers-show-players-are-taking-it-slow-164620) · [TechRadar, 80 hours](https://techradar.com/gaming/gta-6-will-be-a-massive-game-and-rockstars-longest-yet-as-the-studio-confirms-it-can-take-up-to-80-hours-to-beat)
- M9: [GamingBible, horse summon](https://www.gamingbible.com/news/red-dead-redemption-2-fans-agree-annoying-feature-565769-20230621) · [Irish Times, walking](https://irishtimes.com/culture/in-praise-of-walking-in-video-games-1.4180710)
- M11: [GamingTrend review](https://gamingtrend.com/reviews/grand-theft-auto-vi-review/) · [GameSpot, heist sequence](https://www.gamespot.com/features/grand-theft-auto-v-the-making-of-a-great-heist-sequence-6407826/) · [Sportskeeda, heists](https://www.sportskeeda.com/gta/5-reasons-players-love-heists-gta-online)
- M12: [Notebookcheck, robberies](https://www.notebookcheck.net/GTA-6-These-new-mechanics-could-make-robberies-much-more-exciting.1383792.0.html) · [GTABase, rob any store](https://www.gtabase.com/articles/gta-6/gta-6-will-let-you-rob-almost-any-store)
- M13: [Player.One, money warning](https://www.player.one/gta-6-money-warning-your-cash-bank-balance-can-disappear-after-chapter-1-family-savings-survives-164634) · [SVG, money system](https://www.svg.com/2325785/gta-6-players-frustrated-problem-game-money-system/) · [GamesRadar, money matters](https://www.gamesradar.com/games/grand-theft-auto/gta-6-boss-says-we-have-made-money-matter-more-in-this-story-than-in-previous-grand-theft-auto-games/)
- M14: [EZG, nothing to buy](https://www.ezg.com/blog/gta-6-money-nothing-left-to-buy) · [eXputer, economy](https://exputer.com/features/gta-6-economy-respects-players-time/)
- M15: [Kotaku, RDO economy](https://kotaku.com/red-dead-onlines-economy-is-broken-1830751794) · [Wccftech, RDO economy](https://wccftech.com/red-dead-online-economy/)
- M16: [Player.One, softlock](https://www.player.one/gta-6-softlock-bug-prevents-players-finishing-games-main-story-164649) · [KeenGamer, progress blockers](https://www.keengamer.com/articles/news/gta-6-title-update-930-087-001-fixes-progress-blockers-and-missing-story-missions/) · [Game Informer, update](https://gameinformer.com/2026/11/24/grand-theft-auto-vi-update-addresses-bugs-affecting-autosaving-weather-story-progression)
- M17: [TweakTown, infinite money](https://www.tweaktown.com/news/114814/gta-6-already-has-an-infinite-money-glitch-but-many-players-are-skipping-it/index.html)
- M18: [TweakTown, witness payout](https://www.tweaktown.com/news/114772/gta-6-npc-gets-hit-by-car-calls-lawyer-and-player-gets-a-payout-for-being-a-witness/index.html) · [Destructoid, Rockstar interview](https://www.destructoid.com/gta-6-setting-npc-design-rockstar-interview/)
- M19: [PC Gamer, gameplay reveal](https://www.pcgamer.com/games/grand-theft-auto/gta-6-gameplay-reveal-details-breakdown/)
- M20: [Sportskeeda, GTA V collectibles](https://www.sportskeeda.com/gta/what-s-main-issue-gta-5-collectibles)
- M21: [Notebookcheck, point of no return](https://www.notebookcheck.net/GTA-VI-honor-system-adds-permanent-point-of-no-return-as-Jason-and-Lucia-track-separately.1387694.0.html) · [IBTimes, 80-hour campaign](https://www.ibtimes.co.uk/gta-6-80-hour-campaign-record-1816904)

### Glitches, performance and launch (G)

- G1: [Dexerto, crashes](https://dexerto.com/gta/gta-6-players-report-game-breaking-crashes-on-ps5-and-xbox-3430090) · [Notebookcheck, CE-108255-1](https://notebookcheck.net/GTA-6-crashes-on-PS5-with-error-CE-108255-1-leaving-players-stuck-between-Sony-and-Rockstar-support.1456098.0.html) · [GGRecon, PS5 crash](https://www.ggrecon.com/articles/gta-6-ps5-crash-ce-108255-1/)
- G2: [Rockstar Support, TU 930.087.001](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) · [NoobFeed, weather and calls](https://www.noobfeed.com/news/gta-6-update-weather-calls-wanted-level)
- G3: [Kotaku, autosave](https://kotaku.com/be-careful-with-auto-saving-in-gta-6-it-doesnt-happen-as-often-as-you-think-2000758487) · [Engadget, autosave](https://engadget.com/2323929/why-you-shouldnt-rely-on-gta-6-auto-save) · [VGC, autosave PSA](https://www.videogameschronicle.com/news/gta-6-psa-heres-how-gta-6-autosave-works/)
- G4: [TweakTown, first update](https://tweaktown.com/news/114835/first-gta-6-update-fixes-weather-game-crashes-wanted-level-glitches-and-more)
- G5: [OfZen, bug tracker](https://www.ofzenandcomputing.com/gta-6-bugs-tracker-all-bugs-weve-spotted-so-far/) · [TheDroidGuy, fell through map](https://thedroidguy.com/gta-6-stuck-fell-through-map-1293000)
- G6: [VGC, base PS5 analysis](https://www.videogameschronicle.com/news/gta-6-base-ps5-performance-analysis-shows-struggle-to-maintain-30-fps-at-all-times/) · [VGC, Series S analysis](https://www.videogameschronicle.com/news/gta-6-xbox-series-s-performance-analysis-admires-the-effort-but-says-significant-frame-drops-are-a-problem/)
- G7: [TweakTown, Quick Resume](https://www.tweaktown.com/news/114842/gta-vi-can-hit-60-fps-on-xbox-series-x-thanks-to-a-quick-resume-bug-though-with-a-few-catches/index.html) · [Mixed, frame rate glitch](https://mixed-news.com/en/gta-6-xbox-quick-resume-glitch-unlocked-frame-rate/)
- G8: [HDTVTest, too dark](https://www.hdtvtest.co.uk/news/gta-6-in-hdr-appears-too-dark-but-is-it-broken-or-not) · [TweakTown, HDR settings](https://www.tweaktown.com/news/114982/your-gta-6-probably-doesnt-look-as-good-as-it-should-and-hdr-settings-are-why/index.html)
- G9: [IBTimes, PSN problems](https://www.ibtimes.co.uk/gta-vi-launch-psn-login-connection-problems-1833330) · [Notebookcheck, PSN outages](https://www.notebookcheck.net/GTA-6-causes-PlayStation-Network-outages.1453653.0.html)
- G10: [GTA Boom, review bombing](https://www.gtaboom.com/the-gta-6-review-bombing-is-mostly-ai-noise-but-it-is-not-perfect-2507)
- G11: [VGC, new update](https://videogameschronicle.com/news/gta-6-has-a-new-update-which-fixes-around-120-bugs-and-other-issues)
- G12: [Pure Xbox review](https://www.purexbox.com/reviews/xbox-series-x/grand-theft-auto-6)
- G13: [DTGRE, audio stutter](https://www.dtgre.com/2026/11/gta-6-audio-stuttering-xbox-series-s-fix.html)
- G14: [PC Gamer, RDR2 PC bugs](https://www.pcgamer.com/red-dead-redemption-2-pc-bugs-crashes-fixes) · [Kotaku, rough PC launch](https://kotaku.com/red-dead-redemption-2-is-having-a-rough-launch-on-pc-1839640519) · [Engadget, apology](https://www.engadget.com/2019/11/14/rockstar-apologizes-red-dead-2-pc-launch/)
- G15: [Comicbook, horse bugs](https://comicbook.com/gaming/news/red-dead-redemption-2-ps4-xbox-bugs-horse/?nb=1) · [PC Gamer, RDO bugs](https://www.pcgamer.com/red-dead-onlines-bugs-are-making-me-bug-out)
- G16: [Engadget, GTA Online issues](https://www.engadget.com/2013/10/03/grand-theft-auto-5-online-issues/) · [Game Informer, troubled launches](https://gameinformer.com/b/features/archive/2013/10/30/connection-failed-troubled-online-launches)
- G17: [Tom's Hardware, load time fix](https://www.tomshardware.com/news/gta-online-load-time-fix) · [Hackaday](https://hackaday.com/2021/03/02/fixing-the-only-thing-thats-slow-about-grand-theft-auto-v)
- G18: [Wccftech, GTA V PC issues](https://wccftech.com/gta-v-pc-plagued-launch-issues/)
- G19: [GamesRadar, GTA V Enhanced](https://www.gamesradar.com/games/grand-theft-auto/some-gta-5-players-cant-bring-their-characters-to-the-new-pc-upgrade-and-the-open-world-games-mixed-steam-reviews-are-hammering-fps-caps-and-a-lack-of-text-chat) · [OpenCritic, worst reviewed](https://opencritic.com/news/13976/grand-theft-auto-5-enhanced-is-rockstars-worst-user-reviewed-gta-game-on-steam)
- G20: [Apple developer forum](https://developer.apple.com/forums/thread/724519) · [Samsung forum, S24 Ultra](https://r2.community.samsung.com/t5/Galaxy-S/S24-ultra-gaming-fps-drop-not-optimistized-for-gaming/td-p/15687300)
- G21: [GamesRadar, Wuthering Waves](https://gamesradar.com/games/action-rpg/new-open-world-genshin-competitor-wuthering-waves-offers-players-compensation-as-it-reiterates-commitment-to-take-performance-concerns-seriously) · [Notebookcheck, WuWa 3.4](https://notebookcheck.net/wuthering-waves-version-3-4-places-heavy-strain-on-mobile-players.1319209.0.html)
- G22: [Android, ADPF best practices](https://developer.android.com/games/optimize/adpf/best-practices-adpf) · [Android, Kakao Games](https://developer.android.com/stories/games/kakaogames-adaptability) · [Unity, Adaptive Performance](https://unity.com/blog/technology/higher-fidelity-and-smoother-frame-rates-with-adaptive-performance)
- G23: [App Store, GTA SA](https://apps.apple.com/us/app/id763692274) · [Rockstar Support, button positions](https://support.rockstargames.com/articles/7oydRj1ymx0wPSC4eGG8S7/how-to-reposition-on-screen-button-controls-for-gta-san-andreas-mobile) · [Pocket Gamer review](https://www.pocketgamer.com/grand-theft-auto-san-andreas/review/)
- G24: [TouchArcade, Vice City mobile](https://toucharcade.com/2023/12/18/gta-vice-city-definitive-edition-mobile-review-controller-classic-lighting-cheats-iphone-15-pro/) · [TouchArcade, Netflix success](https://toucharcade.com/2024/01/25/grand-theft-auto-the-trilogy-the-definitive-edition-is-netflixs-most-successful-games-launch-iphone-android-subscription-service)
- G25: [Android Authority, Genshin controller](https://www.androidauthority.com/how-to-play-genshin-impact-android-controller-3338687/) · [Backbone TouchSync](https://backbone.com/blogs/news/introducing-touchsync-controller-mapping)
- G26: [TechSpot, 210 GB](https://techspot.com/news/114356-grand-theft-auto-vi-huge-210-gb-download.html) · [TechRadar, download time](https://techradar.com/gaming/gta-6-could-take-more-than-a-day-to-download-according-to-wi-fi-experts)
