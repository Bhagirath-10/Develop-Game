# 26 · Big missions: long, gripping, like a heist

Game: **RATHAYUGA**. Written 2026-12-30 on commit f50b426d. This is a plan: no game code was changed.

The owner says: the missions are too short, not interesting, and the game does not feel like GTA 5 or 6. This paper says why, and
what to build. It builds on doc 18 (what the best games do), doc 16 (what players say), doc 02 (mission rules) and doc 23 (honest
wins), and does not repeat them. The map and the endings have their own plans; where this plan touches them it says so.

**How sure is this?**
- Research: the web search worked, but opening pages did not (the network of this session blocks them). So every outside claim rests on
  **search extracts**, not on whole pages. GTA VI is six weeks old and its guides differ in details.
- Our own game: read from the mission files and the code, and counted by script. I did not play it on a phone or in a browser.
- Lengths of today: the test player's seconds of doc 23. A person is slower; how much slower was never measured. Lengths of the plan are
  estimates from the same goals.

---

## 1. The answer on one page

1. **The story is long enough. The single mission is not.** All 172 story missions of both sides together are 19.6 hours for the test
   player. But one mission is 402 seconds in the middle (6.7 minutes). In GTA V it is about 27 minutes (69 missions in 31 to 32 hours, roads
   included). A mission here ends when it starts to be good.
2. **We already own the big missions: they are cut into slices.** 43 existing missions stand one after the other in the chain and tell
   one event: the crocodile and the arena, the raid on Kampilya in three files, the house of lac in three, Karna's last day in two. Each slice
   has its own ride to a giver, start card and pass card. Joined as **acts of one mission**, they give 19 big missions of 15 to 25 minutes with
   **two new files** and not one lost mission.
3. **The hero carries and watches while others are great.** In chapter 1 he carries bows, hangs a bird, clears 12 stones, loads 8
   bars, carries towels and stands still for 18 seconds twice. These are the chores that players of GTA hate most.
4. **It is the same surprise every time: somebody runs.** 30 chases of one runner, in 14 of 18 chapters. 84 of 113 fights have 4 foes or fewer.
5. **Nobody wants to beat the hero.** There is no enemy with a face in the first three chapters. We have him already: Kanaka,
   Shakuni's man, is in 28 later missions. He must appear in the first hour.
6. **The best play is not used by the missions.** Quiet takedowns, slow time with the bow, throwing a stone, the ridden elephant with its charge: all
   built, all only for the free world. "Do it your way" goals (either this or that) exist in the format and are used 4 times in 172 missions.
7. **No mission can call the music.** It changes by itself with the fight. No drum before the charge, no silence after a death.
8. So the plan: **join, cut the chores, put a real reversal and a finale in, give the enemy a face, and let the preparation show.**

If only one thing can be built: **package set 1** (section 7): the act chain, music and camera cues, the first hour, and three big missions
of chapters 1 to 3.

---

## 2. Research: how the good ones build a mission

(Doc 18 has the patterns OB, MS, CU, CE. Here only what is new and what we use.)

| # | What they do | What we take | Source |
|---|---|---|---|
| R1 | GTA V built its heists out of several missions: a plan, set-ups, a choice that changes the job, and **separate jobs for the three heroes, so that the player is always at the dramatic part** | acts, plan card, hero change inside the mission | [Game Informer](https://gameinformer.com/games/grand_theft_auto_v/b/ps3/archive/2013/05/02/the-art-of-the-heist-in-gta-v), [Spong](https://spong.com/article/28408/Grand-Theft-Auto-V-Gameplay-to-Feature-Built-Out-Series-of-Heists) |
| R2 | 69 missions in 31 to 32 hours; the prologue is about 25 minutes in three parts | 15 to 25 minutes is right, **in parts of 5 to 10** | [Sportskeeda](https://sportskeeda.com/gta/gta-5-game-duration-long-game-take-beat), [Expertbeacon](https://expertbeacon.com/how-long-is-the-prologue-gta-v/) |
| R3 | GTA VI "Hidden Charges": **each charge you plant in the set-up gives more time in the heist; crates lost earlier mean fewer charges** | a preparation gives a thing you can count in the finale | [Gameleap](https://www.gameleap.com/articles/gta-6-heists-list), [PowerPyx](https://powerpyx.com/gta-6-hidden-charges-walkthrough) |
| R4 | GTA VI "Cartel Heist": towers, bank, vault, escape by the lower floor; the hero changes several times; **the quiet way saves a person** | the way you choose saves or loses somebody by name | [KeenGamer](https://www.keengamer.com/articles/guides/gta-6-cartel-heist-walkthrough-how-to-get-the-perfect-heist-and-save-nicole/), [AllThings.How](https://allthings.how/gta-6-cartel-heist-walkthrough/) |
| R5 | "Discharge Time", the end of its first chapter, is among the best loved: four short goals (find the room, defend yourself, crawl to the gun, defend the car), a hero change, then the chapter card | short goals with a verb; **the first chapter ends with its best mission** | [SVG](https://www.svg.com/2335259/gta-6-best-missions-ranked/), [VGC](https://www.videogameschronicle.com/guide/gta-6-discharge-time/), [Beebom](https://beebom.com/best-gta-6-missions/) |
| R6 | "Breakfast Run": a calm breakfast turns into five robberies against the clock, a hero change at each stop | start small and quiet, then let it run away | [VGC](https://www.videogameschronicle.com/guide/gta-6-breakfast-run-walkthrough/) |
| R7 | The missions people call worst are **chores**: fetch drinks, place furniture, watch children; in GTA V moving containers at the port, towing, yoga | cut the chores | [FandomWire](https://fandomwire.com/worst-story-missions-in-gta-6-ranked/), [SVG](https://www.svg.com/2346866/gta-6-worst-missions-ranked/), [Sportskeeda](https://www.sportskeeda.com/gta/gta-5-worst-missions-series) |
| R8 | Even GTA VI is blamed for **set routes and long stretches with little control**, and RDR2 for taking the choice away; both then loved for scenes and music | keep two ways open in every big fight | [Dot Esports](https://dotesports.com/gta/news/gta-6-review-roundup), [CogConnected](https://cogconnected.com/2019/01/problem-read-dead-redemption-2-naughty-dog-director/), [ResetEra](https://www.resetera.com/threads/red-dead-redemption-ii-lacks-player-agency-during-its-story-missions.80582/page-1) |
| R9 | Cayo Perico: a look round first, then plan it as you like; more than half played it alone; little preparation; played again and again | few and short preparations; ways in that you find yourself | [PC Gamer](https://www.pcgamer.com/what-gta-online-players-think-of-the-cayo-perico-heist), [Sportskeeda](https://sportskeeda.com/gta/5-reasons-cayo-perico-heist-best-heist-gta-online) |
| R10 | RDR2 "A Fine Night of Debauchery": dress up, play poker with secret signs, be found out, fight, escape by boat | the model for our dice hall | [PowerPyx](https://powerpyx.com/red-dead-redemption-2-a-fine-night-of-debauchery-walkthrough), [Gamepressure](https://www.gamepressure.com/red-dead-redemption-2/a-fine-night-of-debauchery/z6b86f) |
| R11 | Witcher 3: **"play, show, then tell"**; the hands must do what the scene is about; results must be seen | cut talk that explains; let the hand fail when the hero fails | [Game Developer](https://www.gamedeveloper.com/marketing/10-key-takeaways-from-the-quest-design-of-cyberpunk-2077-and-the-witcher-3), [Inven](https://www.invenglobal.com/articles/28381/cd-projekt-red-reveals-the-blueprint-for-masterpiece-quests), [Gigazine](https://gigazine.net/gsc_news/en/20230408-key-lessons-from-pawel-sasko) |
| R12 | Kaer Morhen is loved because **the people you helped come to help you** | friends come to the big fights | [Tech4Gamers](https://tech4gamers.com/witcher-3-battle-kaer-morhen), [Game8](https://game8.co/games/Witcher3/archives/279454) |
| R13 | Ghost of Tsushima is blamed for tailing, following tracks and repeating itself; its good Yarikawa quest has an open goal and a turn: the people you help want you dead | tail and track at most once a chapter; allies who turn | [GamesRadar](https://www.gamesradar.com/games/open-world/the-beauty-of-open-world-games-is-in-the-exploration-so-ghost-of-yotei-devs-are-aiming-to-solve-ghost-of-tsushimas-repetition-problem), [NME](https://www.nme.com/reviews/ghost-of-tsushima-review-a-serene-samurai-simulator-paired-with-a-lacklustre-storyline-2707317), [Game Developer](https://www.gamedeveloper.com/design/ghost-of-tsushima---the-art-of-compelling-quest-design) |
| R14 | Uncharted 2 had few set pieces and built up to them; "more" in part 3 was called a big flaw; loud needs quiet before it | **one** peak in a mission; rest before it | [VGC](https://www.videogameschronicle.com/news/the-success-of-uncharted-2s-set-pieces-had-a-negative-impact-on-uncharted-3-designer-says/), [World of Level Design](https://worldofleveldesign.com/categories/wold-members-tutorials/peteellis/level-design-pacing-gameplay-beats-part3.php) |
| R15 | GTA V's score is made of layers that follow the play; "American Venom" of RDR2 is loved for its music | music cues in the mission file | [Rolling Stone](https://www.rollingstone.com/music/music-news/inside-the-grand-theft-auto-v-soundtrack-75495/), [Sportskeeda](https://sportskeeda.com/esports/top-5-best-missions-red-dead-redemption-2) |
| R16 | On phones a session is 5 to 6 minutes in the middle, 8 to 9 in the best quarter of games; GTA San Andreas got checkpoints inside missions for the phone | **an act is one session**; put the phone away at any time and lose at most 3 minutes | [GameAnalytics](https://gamedevreports.substack.com/p/gameanalytics-mobile-gaming-benchmarks), [Sportskeeda](https://sportskeeda.com/gta/gta-san-andreas-de-5-improved-gameplay-features) |

**The shape we use** (from R1 to R6 and R14):

```
hook (30 s, in the middle of something)
ACT ONE    the plan or the calm   5 to 8 min   ends with "it goes wrong"
ACT TWO    the job, your way      5 to 8 min   ends with the reversal
ACT THREE  the finale and escape  5 to 8 min   the peak, then one quiet minute
one pass card for all, and one thing in the world is different
```

---

## 3. Our missions, judged

### 3.1 In numbers (172 story missions)

| | |
|---|---|
| Test player's time, one mission | 402 s in the middle; the longest 952 s |
| Goals | watch 484, go to 238, choose 236, collect 166, talk 144, fight 131, wait 123, escort 113, defend 108, drive 96, follow 92, sneak 86, deliver 80, small game 40, race 22, survive 24, recite 22, targets 7 |
| Fights that must be won | 113: 84 with 4 foes or fewer, the largest 12 |
| One runner to catch | 30, with the same settings (15 to 25 m ahead, touch him) |
| Roads cut to black | 513 goals have it, so nobody talks on the way: the quiet minute before the storm is missing |
| Two ways to do it | plan card in 8 missions; "either this or that" stages: 4 |
| A crew you choose | 5 missions |
| A strong foe with a name | 6 missions |
| Choices whose later result is written down | 10 |
| Music called by a mission | 0 (there is no such action) |

The words are not the trouble: 25 spoken lines a mission, short, often good. There is **too much to be told and too little to be done**.

### 3.2 Chapters 1 to 3, one by one

Marks: **A** keep, it grips · **B** good core, dull frame · **C** dull.

| Mission | s | Mark | What is dull, what is good |
|---|---|---|---|
| ch01_school_of_arms | 135 | B | Starts with an errand (carry, hang a bird) and with watching Arjuna. The two bullies are good, and come last |
| ch01_ekalavya | 536 | B | A great story (the dog, the seven arrows, the thumb), but four walks between the same two places, and the player can do nothing about it |
| ch01_iron_for_the_smith | 451 | C | Cart, 8 bars, cart, 3 thieves, a runner, the forge, a delivery. Nobody to love or hate |
| ch01_teacher_in_the_river | 386 | B | The crocodile is the best moment of the chapter. Before it: carry, wait 18 s, chase a boy with a cloth. The hero's arrow is written to do nothing |
| ch01_raising_the_arena | 374 | C | 12 stones, walk with a cord, stand still 18 s, drive timber twice, hold a rope, a runner, benches, go home. This is GTA's "Scouting the Port" |
| ch02_sons_of_the_reins | 711 | B | Very long before the race: harness parts, a practice lap. A new hero should begin in the race |
| ch02_crowd_guard | 352 | C | The most famous show of the epic, and the player holds a rope with his back to it. About a minute with nothing to do |
| ch02_karnas_challenge | 580 | B | Karna becomes king: a great scene. The player fetches a jar |
| ch02_race_for_anga | 472 | A | Sabotage, theft by night, a choice, a race with a rival. **The shape all others should have** |
| ch02_the_dice_hall | 359 | A | A cheat, his friends, Shakuni, a spear to put back before dawn. Too short: a heist in miniature |
| ch03_wheels_for_the_levy | 232 | C | Wheels, wheel thief, wheels |
| ch03_march_of_the_levy | 393 | B | The night raid is good; the march before it is a walk |
| ch03_karnas_charge | 597 | A | The best set piece today: arrows under fire, roofs, a driver to save, a gate that closes, chariots behind you |
| ch03_the_second_assault | 324 | B | A gate and a line to hold; ends too soon and goes home with looters |
| ch03_word_to_hastinapura | 323 | B | A ride with a message; recite, race, road block |
| ch03_the_new_border | 378 | B | Ferry, ambush, put up a flag |

### 3.3 The later chapters (by data and samples)

- **Dull by repetition.** Vasanti: "listen at the wall, sneak out, tell Vidura" in at least 12 missions (ch04 buyers, ch05 word of the
  bride, ch06 half kingdom, ch09 whispers, ch10 pale prince and eve, ch11 king's regret and Vidura sent away, ch13 plot, ch15 word for Vidura,
  ch16 Kripa's counsel, ch17 guest by night). Bhanu: "drive Karna, wait, fit a wheel, drive home" (16 wheel games).
- **Dull by smallness.** Side errands wearing the coat of a story mission: ch05 stall and fodder, ch08 lame relay horse, ch10 cushions, ch12 queen's
  brother and thirteen days, ch13 wedding, ch14 linen, ch15 draught and horse lines, ch16 water, ch17 fuel, ch18 a month by the Ganga.
- **Good and not used up.** The five deeds (ch04 tunnel, ch07 captive kings, ch12 herds, ch13 envoy, ch17 night raid) have a scout, preparations, a plan
  card and a crew. But the finale is 388 to 655 s, and the preparation changes a road, not the danger. They are heists without the heist.
- **The war (ch14 to 17)** has armies on the field, our strongest gift, but the player often stands by a wheel or drives behind it.

### 3.4 Why it bores, in one line each

1. **Walking and waiting:** 238 go-to goals, 123 waits; the waits have nothing for the hands.
2. **The same goal again:** the runner, the wheel, the whisper, the water jar.
3. **No reason to care:** the giver sends, the hero goes. He owns nothing, loses nothing, hates nobody.
4. **No surprise:** the trouble is always two thugs or a thief. Nothing said in the plan ever turns out to be false.
5. **It ends in an office:** at least 28 missions end with "report to" somebody.
6. **Too small:** the hero is where the great thing is, but not in it.

---

## 4. The first hour, minute by minute

What must be true at minute 60: he has fought in a burning camp, had a horse, seen a thumb cut off, pulled a man from a crocodile, held up a falling roof,
chased a man over roofs, caught fire-raisers in the dark, driven a chariot in a race, and **he knows one man he wants to get: the man with the grey shawl, Kanaka.**

"Now" is the test player's time. No spoken line that stays is changed.

| Minute | What the player does | What must change |
|---|---|---|
| 0 to 4 | The night raid at the gate: strike, roll, hard blow (exists: `coldfight.js`) | Nothing. It is good |
| 4 to 7 | **School of Arms.** Starts in the yard with the two bullies kicking his bundle: first fist fight at minute 4:30. Then the bows to the range, first arrows | Stage order: `the_shove` first, then `carry_bows` (half as long), `practice`, `the_test`. `set_target` becomes optional. Bullies get a name: Krita's boys |
| 7 to 10 | The old mare. He rides where he likes (exists: `opening.js`) | Nothing. This is the freedom; leave it alone |
| 10 to 17 | **The Dog and the Archer.** The hunt on horseback, the boar must be driven off, the dog runs, the seven arrows, Drona comes, **you may run ahead and warn Ekalavya**, he gives the thumb all the same | Cut two of the four walks. `the_boar` becomes a must. New stage `run_ahead` (`race` to Ekalavya before Drona, optional way of `show_the_way`, "either or"). He listens, smiles, and stays: the epic stands, but you tried |
| 17 to 22 | **Iron for the Smith.** Three bars, not eight. Thieves jump on the moving cart; you beat them down and drive on. Forge 40 s | `load_iron` 8 to 3; `ambush` with `groups` (2, then 2 from the roofs); the boy with the bar stays optional; no last delivery |
| 22 to 42 | **Big mission 1: The Cut Rope** (three acts: river, arena, fire by night) | Section 5.1. This is the end of chapter 1: its best mission |
| 42 to 44 | Chapter card. "Another man. The same city." | exists (`story_chapter.js`) |
| 44 to 51 | **Sons of the Reins.** Starts on the chariot in the race against Ashu | Order: `race` first, then colt, then Karna at his prayer. Harness and lap are cut to one hint |
| 51 to 70 | **Big mission 2: The Day of Arms** (Sainik, Bhanu, a minute of Vasanti) | Section 5.2 |
| 70 to 90 | **The race on the arena road**, then **Big mission 3: The Spear in the Dice Hall** | Race stays. Dice hall: section 5.3 |

Rules for the first hour: a verb in the first 30 seconds of each mission; no wait without a small game; no more than 20 s of talk without control; no goal twice in
two missions; each mission ends on a hook, not on a report.

`preview/test_first_hour.mjs` and the note "first-hour-on-a-phone" must follow the new order. The hint order (one new thing at a time, doc 18 OB4) must be checked again
because the fists now come before the bow.

---

## 5. The big missions

**How to read a beat table.** *Goal* is the goal type of the mission format; words after it are its `params`, all existing unless marked **new** (section 6.3).
`[look]` a short camera look, `[m:x]` a music cue. Lines with `>` are **new spoken lines**; everything else that is spoken there already exists and stays.
*Files* are the existing missions that become acts; "new" files are marked. *s* is the test player's time of today.

| # | Ch | Big mission | Heroes | Made of | Today s | Plan min | Kind |
|---|---|---|---|---|---|---|---|
| 1 | 1 | The Cut Rope | Sainik | 2 files | 760 | 20 | set piece |
| 2 | 2 | The Day of Arms | Sainik, Bhanu, Vasanti | 2 files | 932 | 19 | set piece |
| 3 | 2 | The Spear in the Dice Hall | Sainik | 1 + 1 new prep | 359 | 16 | heist |
| 4 | 3 | The Fall of Kampilya | Sainik, Bhanu | 3 files | 1314 | 25 | battle |
| 5 | 4 | The House of Lac | Sainik, Vasanti | 3 files + 3 preps | 877 | 24 | heist |
| 6 | 5 | The Bow and the Brawl | Sainik, Bhanu, Vasanti | 3 files | 1584 | 25 | set piece |
| 7 | 6 | The Forest Burns | Sainik | 2 files + 1 prep | 904 | 20 | rescue |
| 8 | 7 | The Captive Kings | Sainik, Bhanu | 3 files + 3 preps | 1554 | 25 | heist |
| 9 | 8 | The Elephant King | Sainik | 1 + 1 new prep | 374 | 17 | battle |
| 10 | 9 | The First Honour | Vasanti, Sainik | 2 files | 830 | 18 | riot |
| 11 | 10 | The Night of the Dice | Sainik, Vasanti, Bhanu | 3 files | 1520 | 25 | drama |
| 12 | 11 | The Prince in Ropes | Bhanu, Sainik | 2 files | 1184 | 22 | rescue |
| 13 | 12 | Two Raids | Sainik, Bhanu | 3 files + scout + 3 preps | 1161 | 24 | battle |
| 14 | 13 | The Envoy's Road | Sainik, Bhanu, Vasanti | 2 files + scout + 3 preps | 977 | 22 | escort heist |
| 15 | 14 | The Grandsire's Secret | Sainik | 1 of 2 files (`_p` / `_k`) | 600 / 471 | 16 | battle |
| 16 | 15 | Before the Sun Sets | Bhanu | 2 files | 694 | 19 | race and night battle |
| 17 | 16 | Karna's Last Day | Bhanu | 2 files | 1071 | 22 | battle |
| 18 | 17 | The Night Raid | Sainik | 2 files + 2 preps | 759 | 18 | rescue or guilt |
| 19 | 18 | The Sea Takes Dwaraka | Sainik | 1 file in 3 acts | 842 | 20 | escape |

43 existing missions (both sides of number 15 and the scouts of 13 and 14 counted) and 15 existing preparations go in; seconds of 13 and 14 are without the scouts. New files: 2, both small preparations that vanish from the map once the big mission is won, so
an old save never gets a hole in its chain. In each of the 19 the acts already stand **directly after each other** in the chain (checked; only a mission's own preparations come between).

The id of each act file stays, its `.done` flag stays, and each act is 12 minutes or less. Three files hold more than one act (`ch01_raising_the_arena`, `ch14_the_grandsires_secret_p`/`_k`,
`ch18_the_caravan_from_dwaraka`): package P1 teaches the 12-minute test to measure them act by act.

### 5.1 The Cut Rope (chapter 1)

*Files:* `ch01_teacher_in_the_river` (act 1), `ch01_raising_the_arena` (acts 2 and 3: the act break falls inside the file, at a checkpoint).
*Feeling:* I saved people, I hold the roof, somebody wants us dead, I will find him. *Peak:* the fire by night.

| Act | Where | People | Goal (type) | Camera, music |
|---|---|---|---|---|
| 1.1 | `loc_hastina_ghat`, before dawn | Drona, Arjuna, Kshema | Walk down to the water with Drona's things, 25 s, Kshema talks (deliver, during) | mist; [m:calm] |
| 1.2 | the steps | Drona, crocodile, two bathers | A scream. **Draw the beast off the bathers**: 2 of 4 arrows near its head (hit_targets) | [look] crocodile 2 s; [m:chase] |
| 1.3 | in the river | bathers | Pull two men out while it circles (escort x2; the second is further out) | Arjuna's five arrows fall behind you as you swim |
| 1.4 | the bank | Drona, Arjuna | The gift to Arjuna; Drona: "You shot first, boy." (watch) | [m:calm], conch |
| 2.1 | `loc_arena` | Vidura, Takshan the carpenter | Clear 4 stones (was 12), the cord with Drona and his talk (collect, follow, during). No silent wait: the rite is a 6 s look | [look] the bare field |
| 2.2 | the arena road | carter | One load of timber, not two; the cart runs away downhill: brake it (drive_chariot, seconds) | |
| 2.3 | the pavilion | Takshan, Kshema, 6 workers | **The post falls.** Hold the rope 25 s while the men crawl out one by one (defend, pull_meter) | [m:tension]; dust; [look] the cut end of the rope |
| 2.4 | the drivers' quarter | the cutter | Chase over carts and low roofs (follow, catch_m, jars) | [m:chase] |
| 2.5 | an alley | the cutter | "A man in a grey shawl paid me." **Reversal: "He pays two more. Tonight. With fire."** (watch) | [m:silence] |
| 3.1 | arena, midnight | Kshema | Two on guard, a jar of water, talk. Then two shadows with oil: **take them quietly, or shout for Kshema and fight** (either or: defeat quiet **new**, or defeat groups **new**) | moon; [m:tension] |
| 3.2 | the stands | sparks | A torch flies all the same. Beat out the fires: 4 places, the wind turns (defend, sparks; collect water 3) | [look] fire on the thatch; [m:combat] |
| 3.3 | the pavilion | Takshan's boy, asleep under the stand | A child is inside. Through the smoke, carry him out (deliver, carry; falling_branches) | [m:silence] until he coughs |
| 3.4 | river road | the rider in the grey shawl | On the old mare after him (follow, catch_m, horse_stamina). **He gets on the ferry and cuts the rope.** He smiles. In the mud: a pin with a camel of Gandhara | [m:chase], then only water |
| 3.5 | the potters' village, dawn | Gauri, his mother | Home. She washes the soot off (talk; the scene exists) | [m:calm] |

*Medals:* no arrow into the water away from the beast · all six men out from under the roof · no stand burnt down · both fire-raisers taken without a cry.
*Choice:* who gets the pin: **Vidura** (standing kuru +1; in 5.5 the guards' watch list is already on the table), **Drona** (he says nothing; his knife as a gift), or **keep it** (Shakuni sees it in the
dice hall, 5.3, and knows your face). Flag `ch01.pin` = vidura / drona / kept.
*From the epic:* Drona seized by a crocodile, he could free himself and orders the pupils to do it, Arjuna's five arrows, the gift of Brahmashira (Adi Parva). The arena is measured and built outside the city for the show (Adi Parva).
*Invented:* bathers, rope, fire, Kanaka's hand in it, the child. The hero never takes Arjuna's deed: he only draws the beast off others.

> p_sainik: Hey! Here! Look at me!
> drona: You shot first, boy. You missed. But you shot first.
> s_takshan: It falls! Hold it! There are six men under it!
> x_rope_cutter: A man in a grey shawl. He pays two more. Tonight. With fire.
> o_kshema: Two of us. Against fire. Wake me when it is over.
> p_sainik: Quiet. Someone is at the oil jars.
> s_takshan: My boy sleeps under the stand! My boy!
> p_sainik: I have him. He breathes.
> o_kanaka: A guard with ears. What a waste.
> p_sainik: A camel. That is not our city's sign.

### 5.2 The Day of Arms (chapter 2)

*Files:* `ch02_crowd_guard` (act 1, Sainik), `ch02_karnas_challenge` (acts 2 and 3, Bhanu; a minute of Vasanti between). *Feeling:* I was there when Karna came. *Peak:* the father in the arena; then the lane.

| Act | Where | People | Goal (type) | Camera, music |
|---|---|---|---|---|
| 1.1 | `loc_arena_gate` | Kshema, crowd | Let the right ones in: 5 people come, one hides a knife. Look and choose (minigame hush/pick, or choose x3 by picture) | drums; [m:explore] |
| 1.2 | the rope | queens, Kunti | Bring the queens through the crowd (escort, press) | |
| 1.3 | the ring | Bhima, Duryodhana, Ashvatthama | The mace fight turns real. The crowd breaks in from two sides. **Hold the left or run to the right** (either or: defend, defend) | [look] the two maces; [m:combat] |
| 1.4 | the gate | a stranger with gold armour | Hands on the rope. **Stop him, or lift the rope** (either or: defend 6 s, or go_to). He comes in both ways; he remembers which | [m:silence]; the crowd stops |
| 2.1 | the queens' stand | Vasanti, Kunti | *Wait, switch_to Vasanti.* Kunti has fallen. Water on her face before anybody asks why (deliver, 40 s) | only a heartbeat drum |
| 2.2 | the arena road | Bhanu | Karna is asked for his birth. A prince can make a king, if water, grain and gold come **before the sun is gone**: race the chariot to the store and back (drive_chariot, time_limit_s 150; collect 3) | [m:chase] |
| 2.3 | the ring | Duryodhana, Karna, Kripa | The crowning (watch, 30 s) | [look] crown; [sting:conch] |
| 2.4 | through 300 people | Adhiratha | Lead the old driver in. He is afraid of what his son will do. **He bows. The king bows lower** (escort, then watch) | [m:silence] |
| 2.5 | the ring | Bhima | He laughs. **Reversal: the best day of the drivers' street becomes a hunt.** Your answer (choose, exists) | crowd noise turns |
| 3.1 | the lane, dusk | nobles' grooms, 3 then 4 | They break the drivers' lamps. Fight with your back to your chariot (defeat groups **new**, non_lethal) | [m:combat] |
| 3.2 | the drivers' quarter | Adhiratha, Radha | Get father and mother onto the car, drive through with stones flying (drive_chariot, passenger, seconds; foe on horseback) | |
| 3.3 | the last corner | Karna, on foot, crown still on | He stands in the lane. The rest run. Father and son go home in **your** chariot (drive, during) | [m:calm], lamps |

*Medals:* no knife came in · grain and gold in time with 30 s left · Adhiratha never touched · nobody killed.
*Choice:* rope lifted or not (`ch02.let_karna_in`): lifted, Karna greets the Sainik by sight in ch10 and ch15 (`_k` lines) and gives him a word of mercy in 5.17 for `_p` players.
*From the epic (Adi Parva):* the show, the mace fight stopped by Ashvatthama, Arjuna's skill, Karna's entry in natural armour, Kripa's question, king of Anga, Kunti faints and is brought round with water, Adhiratha comes in sweating and trembling, Bhima's
mockery, sunset ends it. *Invented:* the rope, the gate watch, the race for the rite goods, the lane.

> o_kshema: That one. Why does he sweat under a cloak?
> karna: Lift the rope, friend. I am late.
> p_vasanti: She is awake. Give her air. No questions.
> p_bhanu: One hour of sun left. Hold on to the grain!
> adhiratha: Do not tell them who I am. Not today.
> p_bhanu: They will know by how he bows.
> radha: They broke my lamp. The one I lit for him.
> karna: This is my father's street. Go home.
> adhiratha: A king should not walk in this mud.
> karna: Then drive me, father. As always.

### 5.3 The Spear in the Dice Hall (chapter 2): the first heist

*Files:* **new** `ch02_prep_a_seat_at_the_table` (prep, 5 min, vanishes when the finale is won) and `ch02_the_dice_hall`. *Model:* R10. *Peak:* the lamps go out.
The player learns here what a heist is, small and funny, so that chapter 4 can do it large.

| Act | Where | People | Goal (type) | Camera, music |
|---|---|---|---|---|
| 1.1 | `loc_dice_hall_lane`, evening | Kshema | "He goes to the count at dawn with 39 spears." Look the hall over from the wall: door, back door, the lamp cord (collect, observe 3) | [look] each |
| 1.2 | a tavern bench | the old gambler (`npc_o_w_gambler`) | He sells how the cheat does it: find the nut under three hands, best of three (minigame, `hands`) | [m:explore] |
| 1.3 | lane | Krita's boy | **Pick two of three** (choose): a clean cloak (you may sit at the high table), the back-door bolt loosened, or a friend at the lamp cord | plan card |
| 2.1 | in the hall | Krita, the cheat | Approach **Win it**: throw, watch his hand, catch him (minigame dice, then hands). Approach **Take it**: in by the back, wait behind the screens while the guard passes (reach_unseen, comes_and_goes), lift the spear | [m:tension] |
| 2.2 | the high table | **Shakuni** | "Sit. One throw with me." You lose. Always. He takes the stake, and gives you back the spear **if you tell him who sent you after the grey shawl** (minigame dice, lose_flag; choose) | [m:silence]; only the nuts |
| 2.3 | the hall | cheat, 3 friends, then 3 | **Reversal: the cheat says the spear is stolen.** The lamps go out (or not). Fight in the half dark among tables (defeat groups **new**) | [m:combat] |
| 3.1 | the lane | the cheat with the spear | He throws it to a friend, the friend to a third: chase three runners who pass the spear on (follow x3, short; people, jars) | [m:chase] |
| 3.2 | grain carts | Kshema | Hide under sacks while they search. Breathe slowly (minigame steady) | |
| 3.3 | the school, before the conch | watchman | Up and in, the spear back on the rack, count begins (reach_unseen, start_timer 90 s) | sky turns grey |
| 3.4 | dawn | armoury master | Forty spears. "The levy needs spearmen. I gave him two names." (watch; exists) | [sting:conch] |

*Medals:* you saw the nut each time · nobody saw your face at the school · no friend of the cheat reached you in the dark · back with 30 s left.
*Choices:* what you tell Shakuni (`ch02.told_shakuni`): the truth (he calls off Kanaka until chapter 4; Kanaka knows your name there), a lie (skill vak; his men look for "the potter"), or silence (respect; nothing). With `ch01.pin` = kept he
lays his hand open: "You have something of mine."
*From the epic:* the game with vibhitaka nuts counted by fours is of the time; Shakuni lives at the Kuru court and cannot be beaten at dice (Sabha Parva). *Invented:* the evening itself.

> o_w_gambler: Do not watch the nuts. Watch the hand that sleeps.
> p_sainik: And what do you want for that?
> o_w_gambler: Win. I have not seen it in ten years.
> shakuni: Sit. One throw. No stake but the truth.
> shakuni: You lose. Do not be sad. Everybody does.
> shakuni: You have something of mine, I think. A small camel.
> x_dice_cheat: Thief! He takes the king's spear!
> o_krita: Not the lamps! Who is at the lamps?
> o_kshema: I am in the lamps! I mean, I did the lamps!
> x_dice_cheat_friend: Catch! Run!
> o_kshema: Is it always like this with you?

### 5.4 The Fall of Kampilya (chapter 3)

*Files:* `ch03_march_of_the_levy` (act 1), `ch03_karnas_charge` (act 2), `ch03_the_second_assault` (act 3). *Feeling:* we lose, we run, we go back and win. *Peak:* the gate from both sides.

| Act | Where | People | Goal (type) | Camera, music |
|---|---|---|---|---|
| 1.1 | the night camp | Kshema, Bhadra | The march is one look and 30 s of talk; it starts at the fires (talk) | [look] 200 fires |
| 1.2 | the grain carts | the porter with the torch | Chase (exists), but he has already given the sign | [m:tension] |
| 1.3 | the carts | 3 scouts, then 4, then 3 on horses | Three carts, three sides (defend; defeat groups **new**). **Each cart saved is one load of arrows in act 2 and four men in act 3** | [m:combat] |
| 1.4 | embers | a young scout | Spare him or not (exists). Spared, he tells you of the river steps: act 3 has its second way | [m:silence] |
| 2.1 | the plain, dawn | Bhanu, Karna, Ashu | Behind Karna at full speed, 100 chariots (drive_chariot, army) | [m:chase], drums |
| 2.2 | the streets | Karna | Arrows to Karna, once for each cart saved, 1 to 3 (deliver) | |
| 2.3 | the roofs | archers | Slow time with the bow: first use in a mission. 3 on the roofs (defeat) | hint "hold Focus" |
| 2.4 | the well | the fallen driver | Pull him up. **Reversal: Drupada's great drum. All the Kurus turn. The gate comes down** (go_to, time_limit_s 40) | [look] the gate falling |
| 2.5 | the plain | 3 enemy chariots | Out and away, one of them has your wheel in his eye (drive_chariot, chase) | [m:chase] |
| 3.1 | the camp | Arjuna, Bhima, Drona | "Now we go." The shamed Kurus look on (watch 20 s) | |
| 3.2 | gate or river | Bhima; or Nila with a boat | **Your way:** behind Bhima's mace at the gate (defeat groups 6 + 4), or by boat under the wall to `loc_kampilya_steps`, take two guards quietly, open the water gate (boat_ride; defeat quiet **new**). Both in sight on the field: no menu | [m:tension] or [m:combat] |
| 3.3 | the market | your men, 0 to 12 | Hold the line. The number of men is what you saved in act 1 (defend, army) | |
| 3.4 | the square | Satyajit's standard-bearer | He calls you out (defeat, champion) | [look] both; drums stop |
| 3.5 | the square | Arjuna, Drupada | Arjuna leaps onto Drupada's car (watch 15 s, seen from where you stand) | [sting:victory] |
| 3.6 | a side street | two of **our** men with loot, a mother | Stop them, no blades (exists). Quiet end | [m:silence] |

*Medals:* all three carts saved · Karna never without arrows · out before the gate · no townsman hurt.
*Choices:* the scout (river way open or not; he comes back in ch05 as Drupada's guard and lets you pass); the gold (exists).
*From the epic (Adi Parva):* the Kurus with Karna attack first and are thrown back, Pandu's sons go in after them, Bhima ahead, the twins at the wheels, Arjuna takes Drupada alive, Bhima is told to stop, Drona keeps half the land. (The first
attack is in Ganguli; the critical edition is shorter.) *Invented:* carts, scout, river way, standard-bearer.

> o_bhadra: Three carts. Save what you can. We eat what you save.
> o_kshema: They come from the well too! From the well!
> karna: Driver! Where are my arrows?
> p_bhanu: One cart is left, my lord. Make them count!
> x_panchala_scout: The river steps. They watch the gate, not the water.
> o_ashu: They turn! Everybody turns! Go!
> bhima: Stay behind me. Not close behind me.
> o_nila: The gate is loud. The river is not. Come.
> x_standard_bearer: You with the potter's hands! Come and take it!
> p_sainik: I will.

### 5.5 The House of Lac (chapter 4)

*Files:* `ch04_deed_tunnel_scout`, preps `ch04_prep_guard_watches` + `ch04_prep_digging_tools` or `ch04_prep_hide_the_boat`, finale `ch04_deed_the_tunnel` (act 2), `ch04_ashes_of_varanavata` (act 3). *Feeling:* we dig under the feet of a
murderer. *Peak:* the tunnel with the fire behind us.

| Act | Where | People | Goal (type) | Camera, music |
|---|---|---|---|---|
| prep | the wood, the house | Khanaka the miner, Vasanti | As today, shorter (cut both waits under the floor to one `hush` game). **Each prep gives a thing on the plan card:** spades = the last wall falls in 1 blow, not 3; watches = guards show on the map for the whole act; boat = 6 seats, nobody swims | plan card with 3 seals |
| 1.1 | the feast | Kunti, Vasanti | Pour, smile, count: five sons, one mother, and **six strangers drunk on the floor** (talk, deliver) | lamps, song; [m:explore] |
| 1.2 | the yard | the captain | Lead him away, or lock him in the store (either or: talk_to, or reach_unseen + collect bar) | |
| 1.3 | under the floor | Sainik, Khanaka | The last wall (minigame beat) | [m:tension] |
| 1.4 | the hall | Bhima, Purochana | **Reversal: Purochana sends for his torch tonight, not tomorrow.** Bhima: "Then we burn it first." (watch 20 s) | [m:silence] |
| 2.1 | in the house | the woman and her five sons | You have 40 seconds. Try to wake them (talk_to, time_limit_s). They cannot be woken. You go or you burn | the fire starts to sing |
| 2.2 | the tunnel | Kunti, the five | **Run bent double, fire behind** (escort, fire_front). A beam comes down: hold it on your back while they pass (defend, pull_meter) | dark, one lamp; [m:chase] |
| 2.3 | the wood | torch riders | Approach *under the earth*: the dark wood, hide from torches (escort, comes_and_goes). *By river*: tow the boat past the watch (reach_unseen, tow, noise) | [m:tension] |
| 2.4 | the bank | two riders with dogs | They have the scent. Two arrows in slow time, or a stone into the reeds (either or: defeat; reach_unseen lure **new**) | |
| 2.5 | the Ganga | the boatman, Bhima | "Whom does the snake not bite?" He says Vidura's word. They are gone (recite; watch) | [look] the red sky; [m:silence] |
| 3.1 | the ashes, dawn | Vasanti, **Kanaka**, townspeople | He counts six bodies and looks for the seventh hole. Keep him off the floor (choose, defend, collect 3 with comes_and_goes) | smoke, crows |
| 3.2 | the road | Kanaka's rider | Stop him (follow, catch_m) | [m:chase] |
| 3.3 | the hall | the blind king | He weeps. Is it true? (watch) | [m:calm] |
| 3.4 | Vidura's house | Vidura | One line, and he pours you water himself | |

*Medals:* no guard saw the earth · nobody of the family hurt · beam held to the last · Kanaka went home with a lie.
*Choice:* what you tell Vidura about the six (existing flag of `report`): "I tried" or "They were asleep". It stays in the deed log and an old Nishada woman speaks of it in ch08.
*From the epic (Adi Parva, Jatugriha):* lac house, Purochana, Vidura's warning in a hidden tongue, the miner, the feast, the Nishada woman and her five sons who burn, Bhima fires the house, the escape through the tunnel, Vidura's boatman and his word. *Invented:*
our three heroes, the locked-in captain, the riders, Kanaka at the ashes. The six dead are the epic's darkest corner of this story: no joke, no medal on them.

> khanaka: One more hand of earth. Then we are under his bed.
> p_vasanti: Six guests, my lady. They will not wake before noon.
> kunti: Then the gods forgive this house.
> bhima: He wants his fire tonight? He shall have it.
> p_sainik: Wake up! Mother! Wake up! Please!
> khanaka: The beam! Get under it! Now!
> p_sainik: Go. Go! I can hold it. Go!
> arjuna: You carried a roof today. I will not forget it.
> o_kanaka: Six. I count six. Why do I not believe six?
> p_vasanti: Count again, sir. I will hold your shawl.

### 5.6 The Bow and the Brawl (chapter 5)

*Files:* `ch05_the_bow_contest` (act 1, Sainik), `ch05_karna_at_the_bow` (act 2, Bhanu), `ch05_word_of_the_bride` (act 3, Vasanti). One day, three heroes, three sides of one arrow. *Peak:* the kings turn on Drupada.

| Act | Where | People | Goal (type) | Camera, music |
|---|---|---|---|---|
| 1.1 | the target ground | Kosala captain | Three arrows through the turning wheel (hit_targets; exists) so that you know how hard it is | |
| 1.2 | `loc_svayamvara_field` | kings | Hold the crowd (defend, press) while one king after the other is thrown by the bow | [m:explore]; laughter |
| 1.3 | field | a brahmin | He walks round the bow once. Silence. Five arrows (watch 25 s) | [m:silence], then [sting:victory] |
| 1.4 | field | kings, brahmins | The kings draw. **Whose side?** By walking to them: stand with the brahmins, or with your paymaster (either or: go_to, go_to) | [m:combat] |
| 1.5 | the east gate | old men, a boy | Fight in groups (4 + 4) and lead them out through a stampede (defeat groups **new**, escort, stampede) | Bhima with a tree, [look] 2 s |
| 2.1 | same morning, the Kuru camp | Bhanu, Karna | *Time runs back.* Drive Karna in (drive). No wheel game | sun up again; card "The same morning" |
| 2.2 | field | the bow, Karna | Hold the horses while he goes down. **He has it bent.** Then her voice (exists as today) | [m:silence] |
| 2.3 | field | Karna, the brahmin | **Reversal: Karna wants to win one thing today.** You drive the circle, he shoots, the brahmin answers each arrow (drive_chariot, rathin, seconds 75, band) | [m:chase] |
| 2.4 | field | wheel men | They pull at your horses (defeat, defend); Karna: "This is no brahmin. Turn." | [m:silence] |
| 3.1 | night, the potters' lanes | Vasanti, Dhrishtadyumna, **Kanaka** | Follow the prince who follows the bride. Kanaka follows both. **Let him see you, or lead him wrong** (follow, shadow; reach_unseen lure **new**) | rain; [m:tension] |
| 3.2 | the potter's house | five brothers, Kunti | "Share what you have brought." (watch; exists) | one lamp |
| 3.3 | the ferry | Kanaka's two men | Run, jump the last boat (race; survive) | [m:chase] |
| 3.4 | Hastinapura | Vidura | He laughs for the first time in a year: they live (watch) | |

`the_hall` and `the_king` of act 3 are cut to one scene; the word-for-word recital is dropped (R11).
*Medals:* 5 of 5 through the wheel · nobody under the feet · Karna never out of bowshot · Kanaka never saw your face.
*Choice:* side in the brawl (exists) decides who opens the gate for you in ch06; the song (exists).
*From the epic (Adi Parva, Svayamvara):* bow, target, the kings fail, Arjuna as a brahmin, the kings attack, Bhima with a tree against Shalya, Karna against Arjuna who then gives way before "brahmin power", Krishna calms them, Dhrishtadyumna listens at the
potter's house, Kunti's word. Whether Karna strings the bow and is refused differs between editions: we keep what the file has. *Invented:* the chariot circle, Kanaka in the lanes.

> p_bhanu: He bent it. My lord bent it. I saw.
> karna: Drive. I will have one thing today.
> karna: Who are you, brahmin?
> arjuna: A man with a bow. Shoot.
> karna: This is no brahmin. Turn the horses.
> p_bhanu: Do we lose, my lord?
> karna: No. We stop. Learn the difference.
> p_vasanti: The prince follows her. And somebody follows the prince.
> o_kanaka: Five brothers and a mother. I have seen that number before.
> vidura: Alive. Say it again.

### 5.7 The Forest Burns (chapter 6)

*Files:* prep `ch06_prep_dugouts_for_the_nagas`, `ch06_warn_the_naga_village` (act 1), `ch06_picket_at_the_fire` (acts 2 and 3). *Feeling:* our own side does it. *Peak:* the boats between two walls of fire.

| Act | Where | People | Goal (type) | Camera, music |
|---|---|---|---|---|
| prep | the ford | ferrymen | Dugouts: **1 to 3, each carries four people** in 1.5 (collect; today 91 s) | |
| 1.1 | the overlook | Nila | Smoke on three sides (go_to, during) | [look] the forest; [m:tension] |
| 1.2 | the forest | deer, elephants | Run in while everything runs out (follow, stampede) | [m:chase] |
| 1.3 | `loc_naga_village` | the headman | "Fires burn out." Make him come: a word, a burning branch, or his grandson (choose; exists) | |
| 1.4 | the village | families, 4 to 6 | Find them; the boy and his goat (collect, follow) | |
| 1.5 | the river | 12 people | **Row between the fires**, back for the second load if there are too few boats (boat_ride, burning; falling_branches) | [look] both walls; [m:combat], drums only |
| 2.1 | the settlers' fields | Vishvaka | Next day, the other side. Cut the break: 4 bushes, not 8; beat out sparks (collect, defend sparks) | [m:tension] |
| 2.2 | the line | the captain of the picket | **Reversal: the order. "What comes out goes back in."** (watch 15 s) | [m:silence] |
| 2.3 | the edge | Maya, Arjuna, Krishna | A builder runs from the smoke, a discus behind him, Arjuna: "Do not fear." (go_to, watch) | |
| 2.4 | your post, night | a mother, two children, the two you rowed out | They stand before **your** spear. Let them pass, send them back, or go with them (choose by doing: go_to, talk_to, or stand 10 s) | [m:silence] |
| 3.1 | the river path | your own comrades on guard | Past your own side, unseen; a stone into the brush (reach_unseen, comes_and_goes, lure **new**) | [m:tension] |
| 3.2 | the last clearing | fire on both sides | To the pool, through (escort, fire_front, falling_branches) | [m:chase] |
| 3.3 | `loc_serpent_pool` | the rain | It comes and does not help (watch) | [m:calm], rain |
| 3.4 | the fields | Vishvaka | "Did anything come out?" (choose; exists) | |

*Medals:* all families out · no field burnt · your comrades never saw you · no child fell.
*Choice:* what you did at your post (`ch06` flag exists). Saved families: Nila and three Nagas stand on **your** side in 5.14 and 5.19.
*From the epic (Adi Parva, Khandava-daha):* fifteen days of fire, Krishna and Arjuna on two sides let nothing out, Indra's rain held off, Maya spared. *Invented:* the village, the boats, the picket, the family. The epic does not judge the fire; our heroes may.

> o_nila: That is not smoke from one fire. That is a ring.
> x_naga_elder: I have seen fires. They end.
> o_nila: This one has a chariot on each side, grandfather.
> p_sainik: Four in each boat. The children in the middle.
> x_picket_captain: What comes out goes back in. That is the order.
> p_sainik: Children too?
> x_picket_captain: I did not say it. I only pass it on.
> x_naga_mother: You rowed us. Yesterday. It was you.
> p_sainik: Behind me. Not a sound.
> o_kshema: I saw nothing. I am looking at the river. See?

### 5.8 The Captive Kings (chapter 7)

*Files:* `ch07_deed_captive_kings_scout`, its three preps, `ch07_deed_captive_kings` (acts 1 and 2), `ch07_the_freed_kings` (act 3). The best heist we have; it needs danger. *Peak:* the prison door in the hour the king dies.

| Act | Where | People | Goal (type) | Camera, music |
|---|---|---|---|---|
| prep | Girivraja | Shona, gate servant | Scout, cut to 5 minutes. **White cloth** = two guards do not look at you; **hill path** = cairns glow by night; **gate servant** = the stable door is open at the end | plan card, 3 seals |
| 1.1 | Chaityaka peak | Bhima, Krishna, Arjuna | Break the great drums that warn the city: push with Bhima (minigame heave) | [look] the city; boom |
| 1.2 | gate or goat path | guests; or cliff | *As snatakas:* walk in, answer the guard, garlands on (choose, reach_unseen). *Over the hills:* down in the dark (reach_unseen, trail) | [m:tension] |
| 1.3 | the throne hall | Jarasandha | "Your hands have bow scars, holy men." He chooses Bhima (watch) | [m:silence] |
| 1.4 | the pit, days | crowd | Thirteen days in 30 s of pictures; you see only the roar from the prison yard (watch; set_time) | drums, day and night |
| 2.1 | prison yard, night 14 | jailers | Three guards, one key: **quiet from behind, or a stone and past them** (defeat quiet **new** / reach_unseen lure **new**) | [m:tension] |
| 2.2 | the cells | six kings | Open three. **Reversal: a roar, then nothing. Jarasandha is dead, and the jailers have an order: if the king falls, the prisoners fall** (watch 8 s) | [m:silence], then a horn |
| 2.3 | the door | jailers 3 + 4 + 3 | Hold the door; freed kings who can stand fight beside you (defeat groups **new**, defend) | [m:combat] |
| 2.4 | the cells | the weak king | The fourth cell's lock is broken: heave it; carry him out (minigame heave; deliver, carry) | |
| 2.5 | the yard | Krishna, the new king Sahadeva | The door opens. It is Krishna (watch) | [sting:conch] |
| 3.1 | the valley road, dawn | Bhanu, 3 kings on the car | Loyal men on chariots. Drive hard, but the sick man bleeds: **speed or care**, all the way (drive_chariot, passenger, jolt counter; chase by foe cars) | [m:chase] |
| 3.2 | the ford | loyal captain | He offers: give me one king, go with the others (choose, or fight: champion) | |
| 3.3 | the Ganga ferry | the horse | Calm it while arrows fall in the water (wait, horses_spook; defend) | |
| 3.4 | the healers' fire | the old king | His ring; his word (choose; exists) | [m:calm] |
| 3.5 | Indraprastha | Yudhishthira | The freed kings bow (watch) | |

The fever night and the second report of act 3 go.
*Medals:* no alarm in the yard · no jailer killed · three kings alive · one jolt or less.
*Choice:* the ring (exists); each king you saved sends ten men in ch14: they stand as extra men in the first morning (`army` own size by flag, both sides of the war have former captives: they come to **you**).
*From the epic (Sabha Parva):* three snatakas, the peak and drums broken, bow scars, Jarasandha chooses Bhima, thirteen days, dead on the fourteenth night, the kings freed and asked to help the rajasuya, his son enthroned. *Invented:* prison fight, order to kill, Bhanu's road.

> bhima: You take the left side. I take the drum.
> jarasandha: Holy men, with bowstring scars. Sit. Eat. Then tell me who you are.
> o_shona: Two nights I counted them. One sleeps. One drinks. One prays.
> x_jailer: The king is down! You know the order!
> p_sainik: Whoever can stand, take a chain and stand by me!
> x_captive_king: I was a king. Give me that stick.
> krishna: Open. It is over. You held it long enough.
> x_loyal_captain: One king. Leave me one, and go in peace.
> p_bhanu: I counted three when I left. I will count three there.
> x_captive_king: I had forgotten the sky.

### 5.9 The Elephant King (chapter 8)

*Files:* **new** `ch08_prep_the_young_tusker` (4 min) and `ch08_the_elephant_king`. *Feeling:* I ride one. *Peak:* the charge. This is the mission with the most new joy for the money, because the ridden elephant is already built.

| Act | Where | People | Goal (type) | Camera, music |
|---|---|---|---|---|
| prep | `loc_kheda_stockade` | the old mahout | Learn to ride: up behind the ears, walk, turn, calm him at the fire, one charge at a straw wall (go_to with `mount: elephant` **new**) | [m:explore] |
| 1.1 | `loc_terai_grama`, dawn | Bhadra, Kshema | Torches or drums? What you carry decides what they fear (choose) | mist; the ground shakes |
| 1.2 | the line | 3 waves of elephants | Stand, step aside, shout (survive, waves; exists) | [look] tusks out of the mist; [m:combat] |
| 1.3 | the line breaks | Kshema under a fallen shield | Get him out between the feet (deliver, carry) | |
| 2.1 | night, their camp | Nila | Cut six tether ropes so that they cannot charge at dawn, unseen, mahouts asleep (collect 6, reach_unseen; quiet **new**) | moon; [m:tension] |
| 2.2 | the last rope | a mahout's boy | He is awake. He says nothing. **Neither do you** (choose by doing) | [m:silence] |
| 2.3 | dawn, between the armies | Arjuna, Bhagadatta | **Reversal: the kings embrace. It is peace.** But our young riders have not heard it, and they set fire to the grass (watch 15 s) | [m:calm], then a scream |
| 3.1 | the plain | **you on the tusker** | Bring your elephant up and throw the hotheads aside without killing (defeat, mount elephant **new**, non_lethal) | [m:combat] |
| 3.2 | the burning grass | 12 loose elephants | They run at the village. Ride beside them, trumpet, turn the lead cow (follow, mount; stampede) | [m:chase] |
| 3.3 | the village lane | a boy | Between them and him: stand your elephant across the lane (defend 12 s) | [m:silence] |
| 3.4 | the river | the mahout, Bhagadatta | Washing elephants. "He will know you again." (watch) | [m:calm] |

*Medals:* no elephant hurt · all six ropes · nobody in the village touched · never bolted.
*Choice:* the boy (raise the alarm or not) and the wounded mahout (exists): in ch15, day 12, Bhagadatta's elephants come at the line, and **the mahout who knows you turns his beast away** (flag `ch08.mahout_friend`; one stage of `ch15_the_elephant_screen_p`/`_k` easier).
*From the epic (Sabha Parva):* Arjuna and Bhagadatta fight eight days, the old king was Pandu's friend and makes peace; his elephants are famous; he falls on day 12 (Drona Parva). *Invented:* all else.

> x_old_mahout: Do not sit on him. Ask him.
> p_sainik: And if he says no?
> x_old_mahout: Then you will know very fast.
> o_kshema: The mist has teeth.
> x_mahout_boy: I am asleep. You are a dream. Go.
> bhagadatta: Your father ate from my plate, boy. Why are we doing this?
> o_bhadra: The grass! Who lit the grass?
> p_sainik: Up, old friend. One more time.
> x_old_mahout: He will know you again. They forget nothing.

### 5.10 The First Honour (chapter 9)

*Files:* `ch09_whispers_in_the_camps` (act 1, Vasanti), `ch09_the_first_honour` (acts 2 and 3, Sainik). *Peak:* forty kings on their feet.

| Act | Where | People | Goal (type) | Camera, music |
|---|---|---|---|---|
| 1.1 | the Chedi ladies' tent | the lady of Chedi | Comb, let her talk; the seal ring (exists) | [m:explore] |
| 1.2 | the council tent | Shishupala, kings | Hear **three names** of kings who will rise. Move from shadow to shadow as each speaks (reach_unseen, comes_and_goes x3; no standing wait) | [m:tension] |
| 1.3 | the camp | a guard, **Kanaka** | The ring opens one gate, once. Out (reach_unseen; run) | [m:chase] |
| 1.4 | Vidura | | Names, not a recital. **Each name you bring = one door where the guard is doubled in act 2** | |
| 2.1 | the assembly | Bhishma, Krishna, Shishupala | The honour is given. He stands up (watch 25 s) | [look] the kings' faces; [m:silence] |
| 2.2 | the door | Chedi men | Hold (defend, press). Three doors, you run to where it breaks; the named ones hold by themselves | [m:combat] |
| 2.3 | the hall | Krishna | The hundredth insult. A light (watch 12 s) | white, then no sound at all |
| 2.4 | the camp | Dhrishtaketu, the dead king's son | **Reversal: the man you must now protect is his son.** Through his own father's angry men and ours (escort, press; defeat groups **new** 3 + 3, fists) | [m:tension] |
| 3.1 | the kitchens | fires, 3 places | Someone uses the hour (collect water, defend sparks) | [m:combat] |
| 3.2 | tents and ropes | the torch man | Chase through the camp of kings, tents fall behind him (follow, catch_m, jars) | [m:chase] |
| 3.3 | caught | | Grey shawl under his cloak: he is only wearing it. **Kanaka sold it to him for one nishka** (choose) | |
| 3.4 | the crowning | Dhrishtaketu, Yudhishthira | The son is crowned on the same evening (watch) | [sting:conch] |

*Medals:* three names · no door broken · the son unhurt · fires out before the grain.
*Choice:* what you tell Vidura (exists); who gets the torch man.
*From the epic (Sabha Parva):* Bhishma names Krishna, Shishupala's anger and insults, a hundred pardoned, the discus, other kings angry but silent, Dhrishtaketu made king. *Invented:* doors, fires.

> p_vasanti: Three kings. I will say their names once.
> vidura: Once is enough. Then forget them.
> x_chedi_captain: Our king is in there alone! Let us in!
> p_sainik: Nobody goes in with steel. Not you. Not ours.
> dhrishtaketu: They will tear me apart. Half of them are mine.
> p_sainik: Walk slowly. Look at nobody. I look for you.
> x_torch_man: One nishka! He gave me the shawl for one nishka!
> dhrishtaketu: This morning I had a father. Tonight I have a crown.

### 5.11 The Night of the Dice (chapter 10)

*Files:* `ch10_the_doorkeeper` (act 1, Sainik), `ch10_the_jackal_in_the_fire_house` (act 2, Vasanti), `ch10_the_second_summons` (act 3, Bhanu). `ch10_the_eve_of_the_game` stays the preparation; `ch10_the_road_to_exile` with the great choice stays its own mission.
*Feeling:* I hold the door and it is the wrong side of the door. *Peak:* the doorway. This one is drama, not action: **the least new play and the most care.**

| Act | Where | People | Goal (type) | Camera, music |
|---|---|---|---|---|
| 1.1 | `loc_sabha_hall_door` | the crowd, the old doorkeeper | Hold the crowd (defend, press). After each stake lost the crowd grows and changes: jokes, bets, silence | nuts fall: one sound; [m:tension] |
| 1.2 | the door | the five | Stakes called out from inside, one line each; you see only feet and light (watch 20 s) | [look] the board |
| 1.3 | the door | crowd | They push in; push them back (defeat 3, fists) | |
| 1.4 | the door | the usher (pratikamin) | He is afraid to go to her. **He asks you what to say** (choose) | [m:silence] |
| 1.5 | the doorway | Duhshasana, Draupadi | He comes back. **Cross your spear, look away, or shout for Vidura.** He gets past whatever you do. Your hand is on the button and it is not enough (defend 6 s that ends in a throw; R11) | no music at all |
| 1.6 | the hall | Draupadi | Her question. Nobody answers (watch; exists; nothing is shown that shames her) | |
| 2.1 | the corridors | Vasanti | *Same hour.* A jackal cries in the fire-house. Run through a palace where every door is closing (go_to, time_limit_s; gates shut) | donkeys, birds, wind |
| 2.2 | `loc_agnihotra_house` | the fire priest | The fire that has not gone out in sixty years is going out. Feed it, breath by breath (minigame steady) | [m:tension] |
| 2.3 | the servants' stair | the prince's men | Past them; Kanaka stands at the queen's door: **a tray, a stone, or the other stair** (reach_unseen, lure **new**) | |
| 2.4 | the great hall | Gandhari | She takes your arm. She asks what you see. **You are her eyes: what do you say?** (escort, during, choose) | [m:silence] |
| 2.5 | the hall | Dhritarashtra, Draupadi | The boons. She asks for them, not for herself (watch; exists) | [m:calm], first light |
| 3.1 | the stables | Bhanu, Duryodhana | **Reversal: they are free. Bring them back.** The fastest car in the city has the worst errand | [m:silence] |
| 3.2 | the west road | five chariots ahead | Chase the people you want to escape. **You may drive badly**: each wrong turn is yours to take (follow, catch_m; choose by doing) | [m:chase], but slow strings |
| 3.3 | the ford | Yudhishthira | He knows. He turns his horses. (watch) | |
| 3.4 | the hall | the last throw | Twelve years and one (watch; exists) | one sound |
| 3.5 | the stable | Kanaka with the drivers' share | Take it, leave it, or knock it out of his hand (choose; exists) | |

*Medals:* the door held · the fire never out · Gandhari never stumbled. No medal for speed in act 3.
*Choice:* the doorway (existing flag, remembered by Draupadi in ch11, ch14, ch18), Gandhari's eyes (`ch10.gandhari_told`), the bad driving (`ch10.drove_slow`: Bhima remembers it in ch11 `_p`, Karna in `_k`). These feed the "one deed in the balance" of the endings plan.
*From the epic (Sabha Parva):* the stakes, the usher sent and sent back, Duhshasana, the question, Bhima's vows, the jackal in the fire-house and the donkeys, Gandhari and Vidura warn the king, the boons, the second summons on the road. *Invented:* the door, the stairs, Bhanu's drive.

> x_usher: They want me to bring her. What do I say to her?
> p_sainik: Say the truth. Say who lost what first.
> p_sainik: Prince. Not this. Please, not this.
> x_fire_priest: Sixty years! It has not gone out in sixty years!
> gandhari: Child. I hear a hall that does not breathe. What do you see?
> p_vasanti: I see every great man of this land. They look at the floor.
> gandhari: Then take me in.
> p_bhanu: My lord, the horses are tired.
> duhshasana: They were fast enough yesterday.
> yudhishthira: You did not hurry, driver. Thank you for that.

### 5.12 The Prince in Ropes (chapter 11)

*Files:* `ch11_the_cattle_expedition` (act 1, Bhanu), `ch11_the_gandharva_grove` (acts 2 and 3, Sainik, both sides). *Feeling:* he came to laugh at us, and we save him. *Peak:* the grove.

| Act | Where | People | Goal (type) | Camera, music |
|---|---|---|---|---|
| 1.1 | the road | Karna, Duryodhana | Splendour: 40 s drive in the middle of the procession, they joke (drive, during). The herd count goes from 4 stops to 1 | gold, dust; [m:explore] |
| 1.2 | the lake | cowherd boys | The foot race stays, optional | |
| 1.3 | the grove | Chitrasena's men | "This lake is taken." The prince laughs. Then the trees move (watch) | [m:silence] |
| 1.4 | the lake shore | Karna on your car | Battle from the chariot: he shoots, you keep the band; the men drop from trees (drive_chariot, rathin, 90 s) | [m:combat] |
| 1.5 | the wreck | Karna | **Reversal: Karna runs.** Your car is broken, he is on another one, you are left (watch 10 s) | [m:silence] |
| 1.6 | the grove | hill men | Cut the horse free and ride out between them (minigame heave; reach_unseen; survive with 2 riders) | [m:chase] |
| 2.0 | the bark huts | Bhanu, Yudhishthira, Bhima | "Let him hang." "We are a hundred and five against strangers." (watch; exists) | [m:silence] |
| 2.1 | the shore | | *Side of Pandu:* **battle, stealth or a word**: three real ways as today (approach) but with a preparation seen in the field: the drying nets (stealth), the captain's fallen banner (word). *Side of the throne:* you wake tied; free your hands, free the herdsmen, turn the herds | |
| 2.2 | the grove | 4 + 4 men, archers | Battle in groups at Arjuna's side; or six ropes in the dark; or walk in alone with empty hands past 20 bows (defeat groups **new** / collect quiet **new** / go_to) | [m:combat] / [m:tension] / [m:silence] |
| 2.3 | the cages | Duryodhana | He sees who cuts his rope. He says nothing (watch 10 s) | |
| 3.1 | the ladies' carts | hill men who did not hear of the peace | Bring them out, hold the ford (escort, defend) | [m:chase] |
| 3.2 | the clearing | Yudhishthira, Duryodhana | "Go home, cousin. Do not be sad." That is worse than a blow (watch) | [m:calm] |
| 3.3 | the camp | Karna comes back | Bhanu stands before him: what do you say to a lord who ran? (choose) | |

*Medals:* Karna's arrows never out of range · out of the grove unseen · nobody killed in the grove · all carts.
*Choice:* Bhanu's word to Karna (`ch11.bhanu_to_karna`: silence / "You left me" / "The wheel broke, lord"): it changes their talk in 5.17.
*From the epic (Vana Parva, Ghosha-yatra):* the cattle count as an excuse, the gandharvas at the lake, Karna's car broken and his flight on Vikarna's car, Duryodhana bound, Yudhishthira sends his brothers, Arjuna's friend Chitrasena, the shame. In our game the
gandharvas are hill people, as the file says. *Invented:* Bhanu left behind, the cages.

> duryodhana: Louder! I want them to hear my cattle in the forest!
> x_hill_captain: This lake is taken. Go round.
> duryodhana: Do you know who I am?
> x_hill_captain: Yes. You are in my light.
> p_bhanu: He is gone. He took the other car. He is gone.
> bhima: Let him hang. We did not tie him.
> yudhishthira: Among us, we are five and they a hundred. Against others, we are a hundred and five.
> yudhishthira: Go home, cousin. Do not be sad.
> karna: You wait for me to speak. Speak first.
> p_bhanu: The wheel broke, lord. That is all I saw.

### 5.13 Two Raids (chapter 12)

*Files:* `ch12_deed_herds_scout` + three preps, `ch12_deed_herds_of_matsya` (act 1, Sainik), `ch12_the_cattle_raid` (act 2, Bhanu, **the other side**), `ch12_the_northern_raid` (act 3, Bhanu). *Feeling:* you win the south; then you are the thief in the north. *Peak:* one chariot against an army.

| Act | Where | People | Goal (type) | Camera, music |
|---|---|---|---|---|
| prep | the city | Granthika, Nila | Wheels = your car takes 3 hits, not 1; drums = the herd turns at the first fire; stable gate = 4 riders more. Scout cut to 4 minutes | plan card |
| 1.1 | before dawn | Virata, four strange servants | "Give the cook a chariot." (watch 20 s) | |
| 1.2 | plain or pass | Trigarta riders 4 + 4 | *Chase* on chariots among running cattle, or *stampede* from the rocks (exists) with groups **new** | [m:chase] |
| 1.3 | the dusk | Susharma, Virata | **Reversal 1: they have the king** (watch 8 s) | horn |
| 1.4 | the night plain | Bhima, Yudhishthira | Follow the king's lamp in the dark on horseback, moon rises (follow) | [m:tension] |
| 1.5 | the ford | 3 + 3 + a chief | Hold it while the cook goes in (defeat groups **new**, defend, waves). Bhima wants a tree; his brother says no | [m:combat] |
| 1.6 | the road home | cattle, Kshema | A victory song. Then smoke in the **north** (escort 40 s) | [sting:victory], cut off |
| 2.1 | the same night, north | Bhanu, Karna | *Switch.* You drive the men who made that smoke. Turn the herds (drive, collect 2 not 4) | [m:explore] |
| 2.2 | the city road | one chariot, a boy prince, a dancer | It comes, it stops, the boy runs, **the dancer runs after him** (follow, shadow) | laughter in the line |
| 2.3 | the shami tree | | Creep close. They take a bundle down. The dancer strings the bow **with one hand** (reach_unseen, watch) | [m:silence] |
| 2.4 | back to the line | Karna, Drona | Ride. Nobody laughs now (go_to 40 s) | the conch, far off; horses shake |
| 3.1 | the field | white horses | Drive Karna at him: three passes, each faster (drive_chariot, rathin, foe_car pass) | [m:combat] |
| 3.2 | the field | Karna hit | Off the field through your own fleeing army (drive, stampede) | |
| 3.3 | under arrows | the wheel | Fit it while they fall round you (minigame, exists) | |
| 3.4 | the field | everyone | Eyes heavy. The button is slower and slower. **You sleep** (wait 8 s, hold to stay awake, cannot be won) | sound goes under water |
| 3.5 | morning | the army without its cloaks | He took their scarves for a doll (watch) | [m:calm], a child's laugh |

*Medals:* no cow lost · the king freed before moonset · hidden at the tree · Karna never hit in the back.
*Choice:* tell the line it is Arjuna, or say "a dancer" (existing choice of `report`): it changes who believes Bhanu in ch13.
*From the epic (Virata Parva):* two raids planned on two days, Virata seized and freed, "do not pull up a tree", Uttara and Brihannala, the shami tree, Arjuna alone, the sleep weapon, the robes for Uttaraa. *Invented:* our people's part.

> virata: Give the cook a chariot. Give them all chariots!
> o_kshema: The cook drives better than you.
> x_trigarta_chief: Your king rides with us tonight!
> yudhishthira: No trees, brother. A soldier uses a sword.
> o_kshema: Is that the sunrise? In the north?
> p_bhanu: One chariot. They send one chariot.
> x_kuru_soldier: The driver is a dancing teacher! Look at her run!
> p_bhanu: She strung it with one hand. My lord. With one hand.
> karna: Good. I have waited thirteen years to be afraid.
> p_bhanu: Do not sleep. Do not...

### 5.14 The Envoy's Road (chapter 13)

*Files:* `ch13_deed_envoys_road_scout` + preps, `ch13_deed_envoys_road` (acts 1 and 2), `ch13_the_plot_in_the_hall` (act 3, Vasanti). *Feeling:* the last man who can stop the war is in my hands. **Kanaka's account is settled here.** *Peak:* the hall.

| Act | Where | People | Goal (type) | Camera, music |
|---|---|---|---|---|
| prep | Upaplavya | Shona, Kshema | Riders 2 to 4 (each one guards a side of the car), stakes in the ford, fresh horses (no stop on the road) | plan card |
| 1.1 | the road | Krishna, Satyaki, Daruka | Beside his chariot. **He asks you things** (drive or ride, during, 50 s; two answers) | [m:explore] |
| 1.2 | ferry or reeds | Kanaka's 8 men | *King's road:* take the ferry first, hold the ropes, groups 4 + 4. *Hidden road:* stakes by night, lamps out, archers on the bank (escort, comes_and_goes). Friends from 5.7 are there if you saved them | [m:combat] / [m:tension] |
| 1.3 | the forest | a fallen tree | It is too neat. Ambush from behind (defeat groups **new**, defend the car on the open sides) | [m:silence], then arrows |
| 2.1 | `loc_vrikasthala` | villagers, Bhanu | The guest halls burn (collect water, falling_branches); a rider flees (follow, catch_m) | [m:chase] |
| 2.2 | the ashes | **Kanaka** | He is there, smiling. "Who will believe you?" **Reversal: you hold up the camel pin** (if kept), or the fire-setter talks. He draws (defeat, champion). First and last fight with him; then the choice: bind him, warn him, beat him (exists) | [m:combat], drums stop at the choice |
| 2.3 | the west gate | Bhishma, Drona, crowds | In at a walk, flowers. All that for this (escort 30 s) | [m:calm] |
| 3.1 | the hall | Vasanti, Gandhari | "Not a needle's point of land." (watch) | [m:silence] |
| 3.2 | the side room | the four | Behind the screen (reach_unseen, exists): they will tie him up | [m:tension] |
| 3.3 | the palace | Satyaki | **90 seconds**: through the kitchens, the stable yard, over the wall, to Satyaki (race, people, jars) | [m:chase] |
| 3.4 | the gate | Satyaki, Kritavarma's men, 4 + 4 | *Switch to Sainik.* Hold the gate so that he can leave (defend, defeat groups **new**, non_lethal) | [m:combat] |
| 3.5 | the hall | Krishna | They reach for him. Light. The blind king sees (watch) | white; one conch |
| 3.6 | the road | Krishna | He looks back once. "You did your part. They did theirs." | [m:silence] |

*Medals:* no man of the embassy hurt · no blood on the ferry · all of Vrikasthala's halls but one saved · Satyaki warned with 20 s left.
*Choice:* Kanaka's fate (exists): bound, he is the witness against Shakuni in ch17; warned, he brings **you** a warning in 5.18; beaten, he sells your camp's plan in ch15 (one more group in `ch15_the_elephant_screen_p` / `_k`).
*From the epic (Udyoga Parva):* Krishna's journey, the halls built for him, Vrikasthala, the welcome, Vidura's house, Gandhari called, the needle's point, the plan to seize him, Satyaki, the great form. *Invented:* attacks on the road, fire, Kanaka.

> krishna: You guard me well. What do you guard me for?
> p_sainik: So that nobody has to fight.
> krishna: Then ride close. It is a small hope.
> satyaki: A tree across the road. And no axe marks on the stump side.
> o_kanaka: Who will believe you? A potter's son.
> p_sainik: You dropped this. Long ago. By the river.
> o_kanaka: The guard with ears. I should have paid you.
> p_vasanti: They will tie him. In the hall. Now!
> satyaki: Then this gate stays open. Who stands with me?
> krishna: You did your part. They did theirs.

### 5.15 The Grandsire's Secret (chapter 14, days 9 and 10)

*Files:* `ch14_the_grandsires_secret_p` or `_k`. Three acts in one file (the longest side is 600 s today). *Feeling:* we ask a good man how to kill him, and he tells us. *Peak:* day 10.

| Act | Where | Goal (type), side of Pandu | Goal, side of the throne | Camera, music |
|---|---|---|---|---|
| 1.1 | the field, day 9 | Arrow rain: move from shield to shield as it falls (go_to x3, defend) | Guard Bhishma's left wheel (defend, fair_war) | [look] the sky goes dark; [m:combat] |
| 1.2 | | Krishna leaps down with bare hands; Arjuna holds his feet (watch) | the same, from Bhishma's side: "Come. Welcome." | [m:silence] |
| 1.3 | | Dhruva is down in the open: get him (deliver, carry) | one of yours is down | |
| 2.1 | night | Carry the torch between the armies; both sides' sentries (escort, comes_and_goes) | Stand at the tent. Men come without weapons. **Let them in, or call the guard?** (either or) | one torch; [m:tension] |
| 2.2 | the tent | "How do we bring you down, grandfather?" (watch) | You hear it through the cloth | [m:silence] |
| 2.3 | the way back | A patrol: **stone, or walk on with the torch high** (lure **new** / go_to) | The prince asks who came (choose; exists) | |
| 3.1 | day 10 | Behind Shikhandi's car: keep its two wheels free, groups from left and right (defend, defeat groups **new**) | Hold them off Bhishma's wheel; champion | [m:combat], the drums grow |
| 3.2 | | A gap of 40 m: run with the shield before Shikhandi (race, seconds) | Close the gap | |
| 3.3 | | **Reversal: he does not shoot back.** You are ten steps away. The goal says "Hold the line", and nobody attacks you any more | "He puts down his bow. Why does he put down his bow?" | all sound out but the arrows |
| 3.4 | the bed of arrows | Both armies take off their helmets. Keep the ring (defend, press) | the same | [m:calm]; [look] both flags |
| 3.5 | night watch | Water (Arjuna's arrow), a last word to you (choose; exists) | the same | |

*Medals:* no shield lost · unseen both ways · Shikhandi's car never stopped · nobody of the ring pushed.
*Choice:* the existing one at dawn; `_k`: the visit reported or not. Both are read by the endings.
*From the epic (Bhishma Parva):* Krishna runs at Bhishma, the night visit, Bhishma names Shikhandi, day 10, the bed of arrows, the pillow and the water. *Invented:* torch-bearer, night guard. The players who served Bhishma lose him here: no victory sting on either side.

> o_suketu: No armour. No swords. You carry the light.
> p_sainik: Where do we go, captain?
> o_suketu: To ask our grandfather how to kill him.
> bhishma: Take your light a little higher, son. I want to see their faces.
> x_night_patrol: Who walks with a torch between two armies?
> p_sainik: A man who has nothing to hide.
> shikhandi: Stay by my wheel. Do not look at his eyes.
> p_sainik: He does not shoot. Why does he not shoot?
> o_kshema: They took off their helmets. All of them. Ours too.

### 5.16 Before the Sun Sets (chapter 15, day 14 and its night)

*Files:* `ch15_the_needles_eye` (acts 1 and 2), `ch15_the_night_of_torches` (act 3). *Hero:* Bhanu. *Feeling:* the sun is the clock, and I drive for the side that must only wait. *Peak:* the dark at noon; then the giant falls.

| Act | Where | People | Goal (type) | Camera, music |
|---|---|---|---|---|
| 1.1 | the field at dawn | Karna, Drona's array | Drive the length of the army to the needle's eye: 70 s, all of it is there (drive, during) | [look] from above, the lotus and the needle; [m:explore] |
| 1.2 | the lookout | dust of one chariot | Mark how deep Arjuna is, three times in the day; the sun stands lower each time (collect, observe) | sun bar on the screen (`start_timer`) |
| 1.3 | the gap | Satyaki | Race to the gap; three passes against Satyaki's car (drive_chariot, rathin, foe_car) | [m:chase] |
| 1.4 | the gap | Bhima | He breaks your car. He may not kill Karna, Karna may not kill him (watch 12 s) | [m:silence] |
| 2.1 | the rear | Duryodhana | The news, **short, not a recital**: three pictures, say which is true (minigame pick) | |
| 2.2 | the last wall | Karna, arrows | Arrows by chariot through the shooting, twice (deliver) | drums quicker as the sun sinks |
| 2.3 | the wall | everybody | **Reversal: the sun is gone. We have won!** Men throw up their arms, Jayadratha puts out his head. Then light (watch 15 s) | dark, cheers; then nothing |
| 3.1 | the first night battle | torches | Light the car, 4 torches; each one burning is 10 m of sight (collect; sight by torches) | black; [m:tension] |
| 3.2 | the dark | shapes, groups 3 + 3 + 3 | Friend or foe? Hit only those without the white cloth (defeat groups **new**; fail_flag friends) | [m:combat] |
| 3.3 | the sky | Ghatotkacha | Rocks and fire from above; drive between the shadows (survive, seconds 60; falling_branches as rocks) | [m:chase] |
| 3.4 | Karna's car | Karna, the dart he kept for Arjuna | "Not that one, my lord." He throws it (watch 15 s) | [m:silence] |
| 3.5 | the falling giant | | He grows as he falls. **Get out, or stop for the men under him** (either or: race, or escort 3) | the ground |
| 3.6 | dawn | Karna, Bhanu | "Now there is nothing left between us." | [m:calm] |

*Medals:* three sightings · both loads before the drum · no friend struck · out from under him.
*Choice:* the crushed men (exists as optional; now it costs the car's health and the men pull **your** wheel in 5.17); Karna's word at the end (exists).
*From the epic (Drona Parva):* the cart, lotus and needle array, Satyaki and Bhima break through, Bhima and Karna spare each other for their promises, the false sunset, Jayadratha's death, the battle by torchlight, Ghatotkacha, the dart of Indra, he falls on the army. *Invented:* Bhanu's part, white cloths.

> karna: One man must live until sunset. That is the whole war today.
> p_bhanu: He is halfway. It is not even noon.
> x_kuru_soldier: The sun is down! He is alive! We have won!
> p_bhanu: Why is it warm on my neck?
> p_bhanu: That is ours! White cloth, white cloth!
> karna: I kept this for one man.
> p_bhanu: Then keep it, my lord. Keep it!
> karna: Look at them burn. Tell me how.
> karna: Now there is nothing left between him and me.

### 5.17 Karna's Last Day (chapter 16, day 17)

*Files:* `ch16_shalya_takes_the_reins` (acts 1 and 2), `ch16_the_sunken_wheel` (act 3). *Hero:* Bhanu. *Feeling:* everything I drove him to. *Peak:* the wheel. This should be **the best mission of the game**.

| Act | Where | People | Goal (type) | Camera, music |
|---|---|---|---|---|
| 1.1 | the tents, before light | Karna | Harness the four whites. Karna talks to you as to a friend, once in the game: what he says depends on ch11 (collect 2, during) | [m:calm] |
| 1.2 | | Shalya | He takes your reins. Your answer (choose; exists) | |
| 1.3 | the drive out | Shalya, Karna | Behind them in the spare car, near enough to hear the insults (follow, during; the crow and the swans) | [m:explore], out of tune |
| 1.4 | the front | groups | Karna's best hour: 40 chariots break. You sweep behind him (drive_chariot, seconds; army push) | [m:combat] |
| 2.1 | the front | Bhima, Duhshasana | You hear it before you see it. The army turns and runs (survive, stampede). Nothing is shown | [m:silence] |
| 2.2 | against the flood | | Drive **against** ten thousand running men back to him (drive) | |
| 2.3 | the left | Vrishasena | His son has no bow. Bring it; chase the car that took it (race; follow, catch_m) | [m:chase] |
| 2.4 | | Vrishasena, Arjuna | **Reversal: you were in time. It does not help.** (watch 8 s) | cut to silence |
| 2.5 | the way back | the body | Drive the boy home, slowly. Karna walks beside your wheel (drive, gentle) | a single vina |
| 3.1 | the ground of the duel | both armies stand still | Take the spare car to the edge. Arrows to Karna, run in, run out (deliver x2) | [look] two flags; the drums of both armies together |
| 3.2 | the edge | horses | The roar: calm them (survive) | |
| 3.3 | the middle | **the wheel** | It sinks. He looks at **you**. Run in under arrows (race). Put your shoulder to it: **heave, heave, heave. The bar never fills** (minigame heave, lose_flag; nobody wins it) | [m:silence]; only breath |
| 3.4 | | Karna, Krishna, Arjuna | "Wait, by the law." "Where was the law that night?" (watch; exists) | sun behind him |
| 3.5 | | | You have his bow. The spare car, the way home, both armies make a lane (drive, no goal text, 60 s) | nothing, then one conch from **their** side |
| 3.6 | the dusk | a looter | The sword of Karna (follow; exists). You do not have to be gentle | |
| 3.7 | Duryodhana's tent | Duryodhana | "How was the end?" (choose; exists) | |

*Medals:* never lost Karna in the flood · the son's bow brought · you were at the wheel in 25 s · the sword came home.
*Choice:* answer to Shalya; what you tell Duryodhana; and new: **"Did he call for anyone?"** told to Radha in `ch17_water_for_karna` (`ch16.last_word`). `_p` players who lifted the rope in 5.2 get one line from Karna to the Sainik before the duel.
*From the epic (Karna Parva):* Shalya as driver, his promise to weaken Karna, crow and swans, Duhshasana's death, Vrishasena killed before his father, the snake arrow and the crown, the wheel in the earth, the plea, Krishna's answer, the light that leaves him. *Invented:* Bhanu's
reserve car and shoulder. He may not succeed: the curse is the epic's.

> karna: You drove me to the bow, to the lake, to the shami tree. Today another man drives.
> p_bhanu: Then I will be behind you, lord. As always.
> shalya: Listen well, son of a driver. I will tell you about a crow.
> p_bhanu: Turn! Turn! He is that way! Let me through!
> vrishasena: You brought it. Tell father I had it in my hand.
> karna: Do not cover his face. Not yet.
> karna: Bhanu! The wheel!
> p_bhanu: Again! Once more! Push!
> karna: Leave it, friend. Leave it. Go.
> p_bhanu: That is their conch. They blow it for him.

### 5.18 The Night Raid (chapter 17)

*Files:* `ch17_deed_night_raid_scout`, preps `ch17_prep_the_ditch_gap` / `ch17_prep_the_sleeping_watch`, `ch17_deed_night_raid`. *Feeling:* `_p` I know what comes and I can carry out only some. `_k` I hold the door for something I hate. *Peak:* the horse lines on fire. The game's very first
minute was this night: now the player knows.

| Act | Where | Goal (type), side of Pandu | Goal, side of the throne | Camera, music |
|---|---|---|---|---|
| 1.1 | the camp, evening | Walk the rounds **and choose what you do with one hour**: two of four (clear the drain, wake the watch, move the wounded to the edge, move the horses) (choose x2, then collect or talk) | Follow the car without lights; Ashvatthama's face; the owl among the crows (exists) | songs, laughter; [m:calm] |
| 1.2 | midnight | Your post: gate or horse lines (exists). A man like a shadow passes. The conch in your hands: blow (minigame) | Kripa: "This is a crime." He goes with him all the same. Gate or drain | [m:silence] |
| 2.1 | the tents | It has begun. **Three minutes.** Tents left, cook lines, horse lines: you cannot reach all (talk_to 6 to 14, start_timer; what you prepared decides how many are awake) | Hold the gate: those who run at you are half asleep. **Strike, stand aside, or show them the ditch** (either or) | red; [m:combat], only drums |
| 2.2 | the fire | Through the lines with 8 people behind you, tents fall, horses run (escort, fire_front, stampede) | A man you know from ch03 comes at you with bare hands | [m:chase] |
| 2.3 | the drain | **Reversal: the drain is watched.** Two of theirs. One is a man of your old school (defeat 2, or talk) | the same moment from the other side: Kshema or his friend crawls out | [m:silence] |
| 2.4 | the reeds | The driver of Dhrishtadyumna: bind his wounds. He tells it (watch) | Dawn. You count | [m:calm], no birds |
| 3.1 | dawn | The river, the Pandavas; Draupadi is sent for (escort, watch) | Duryodhana hears it, and dies (watch) | |
| 3.2 | | A captured enemy, your men want blood (choose; exists) | You walk back past the camp in daylight | |

*Medals:* no medal for kills. More than 12 out · the conch blown · nobody left at the drain · the driver lives.
*Choice:* how many live (`counter ch17.saved`, 0 to 16): they stand at the pyres, pull carts in 5.19, and are read by the endings plan. A warned Kanaka (5.14) sends a boy: "Do not sleep at the gate tonight."
*From the epic (Sauptika Parva):* the owl, Kripa's objection, Ashvatthama inside, Dhrishtadyumna, Shikhandi, the five sons of Draupadi, Kripa and Kritavarma at the gate, fire in three places, the driver who brings the news, Duryodhana's death. No named man of the epic can be saved. *Invented:* those who can.

> x_camp_boy: A man in a grey shawl said: do not sleep at the gate.
> o_suketu: One hour, soldier. Then even you may sleep.
> p_sainik: Wake up! Not the gate! Follow my voice!
> x_camp_cook: The horses are loose! The tents are burning!
> p_sainik: Hold the one in front of you. Do not let go.
> x_old_comrade: I know you. We carried bows together.
> p_sainik: Then you know I will not move.
> kripa: I taught half the men in there. So did he.
> kritavarma: Whoever comes out, comes to us.
> p_sainik: Fourteen. I counted. It should be more.

### 5.19 The Sea Takes Dwaraka (chapter 18)

*Files:* `ch18_the_caravan_from_dwaraka`, in three acts (842 s today: the longest late mission; it needs no more length, but better parts). *Feeling:* the age ends, and the people I saved carry me. *Peak:* the gate and the wave.

| Act | Where | People | Goal (type) | Camera, music |
|---|---|---|---|---|
| 1.1 | Hastinapura | Daruka, Arjuna | "They are all dead. Come." (watch 20 s); the ride is a 40 s talk, then a cut (go_to, during) | [m:silence] |
| 1.2 | Dwaraka | Vasudeva, the women | A city without men. **Seven days in one minute**: load six families; who first? (talk 6; collect) | wind; gulls |
| 1.3 | the sea gate | | The water is in the street (watch 6 s) | [look] the harbour is gone |
| 2.1 | the lanes | families, 3 left | Fetch them house by house, water at the knee, at the hip (escort, deliver carry; `survive` seconds) | [m:chase]; roofs fall |
| 2.2 | the causeway | the lead cart | Drive with the wave behind you (drive_chariot, seconds 70; fire_front drawn as water: **new look**, same rule) | [look] back: the sea closes over the flags |
| 2.3 | the dunes | Arjuna | He looks for the city. There is only sea (watch 12 s) | [m:silence] |
| 3.1 | the camp, weeks later | old friends | People you saved in the game come with staves: Nila's family (5.7), a king's men (5.8), the ones of the drain (5.18) (spawn with `if` **new**) | fires; [m:calm] |
| 3.2 | the carts | Abhira robbers, 4 + 4 + 4 | Defend (defeat groups **new**, defend) | [m:combat] |
| 3.3 | | Arjuna | **Reversal: Arjuna cannot string his bow.** He looks at his hands. **You are now the stronger one.** Which cart do you save? (choose; exists) | drums stop |
| 3.4 | | the leader | One on one, old man against young (defeat, champion) | |
| 3.5 | Indraprastha, then the gate | the five, the dog | The last road; Bhanu and Vasanti beside you (watch; exists) | [sting:conch]; the theme of the title |

*Medals:* six families · no cart in the sea · two carts of three brought through · the leader beaten.
*Choice:* existing two; how many friends came is the sum of the whole game, and the player sees it standing there.
*From the epic (Mausala and Mahaprasthanika Parva):* Daruka's news, Arjuna in the dead city, Vasudeva's death, the people led out, the sea takes Dwaraka, the Abhiras rob the column, Gandiva fails him, the last journey, the dog. *Invented:* the escape through the water, the friends.

> daruka: They are all dead. He asks for you. Come.
> x_yadava_widow: Seven days, he said. This is the seventh.
> p_sainik: Leave the gold. Take the grandmother.
> daruka: Do not look back! Drive!
> arjuna: There was a city there.
> o_nila: You rowed us once. We walk with you now.
> arjuna: The string. I cannot... my hands.
> p_sainik: Then stand behind me, my lord. This once.

---

## 6. All the other missions, and the new kinds of play

### 6.1 Rules for every mission (a mission that breaks one goes back)

1. **Start with a verb.** The player moves, fights, rides or hides within 30 seconds. Talk goes on the way (`during`), not before the way.
2. **No bare wait.** A `wait` longer than 6 s needs something in the hands (section 6.3, N8) or somebody to hide from. Exception: the few silences meant as silences (Gita, Bhishma's bed).
3. **A runner at most once in two chapters,** and never as the added trouble. If somebody must get away: a horse, a boat, a crowd that closes, a door.
   In chapters 1 and 2 only the runners inside the big missions stay (the rope cutter, the rider, the spear passed from hand to hand); the cloth thief, the iron thief and the cheat's plain run go.
4. **Carry at most 4 of anything.** The rest is done by others while you talk.
5. **Two ways in every fight of five or more:** another door, quiet or loud, words or fists. Best seen on the field, not picked in a menu.
6. **One thing said at the start turns out false.** That is the reversal. It comes at two thirds, and it is about people, not about two more thugs.
7. **Somebody by name is better or worse off at the end,** and the player sees it, in this mission or a later one (`payoffs`).
8. **Do not end in an office.** End on the road, at the river, at a door that opens. The report is one line or a messenger.
9. **The same kind of goal never twice in a row,** not across two missions either.
10. **At most 20 s of talk without control** outside the ten great scenes of the epic. No goal text that explains a feeling.
11. **A fight has at least two sides or two waves,** or it is one man with a name.
12. **After loud comes quiet:** the last minute of each mission is slow.

A check for rules 2, 3, 4, 9 and 11 can be a test that counts and prints (a note first, a fail for each file once it was reworked).

### 6.2 What happens to the other 113 missions

Nothing is deleted. *Join* = two or three files played one after the other as acts (package P1), with the ride and the pass card between them gone. *Cut* = fewer steps, same story.
*Enrich* = one new beat. All others stay as they are and only lose the wait and the runner.

**Join**

| Missions | Becomes |
|---|---|
| ch04 the_buyers_of_lac + purochanas_mule_car | She finds out who buys the lac; he drives it to Varanavata without knowing. Two heroes, one secret, 12 min |
| ch05 a_stall_in_the_market + the_potters_guests | Garlands as the cover for the hunt, 9 min |
| ch06 colts_for_the_race + race_of_the_new_city | Break the colts, then race them, 12 min |
| ch08 word_from_anga + the_lame_relay_horse | The ride, and the horse you rode to death's door |
| ch08 the_abhira_wells + the_western_march | Water, then the fort: the Abhiras you helped show the goat path. 14 min |
| ch10 the_pale_prince + cushions_for_the_new_hall | You hear the plan, then you carry the cushions for it. 11 min |
| ch11 vidura_sent_away + the_kings_regret | One listening, one escape over the roofs |
| ch12 the_queens_brother + wine_from_kichakas_house | One long day under Kichaka's eyes |
| ch12 the_night_watch + thirteen_days | Kichaka's end and the empty street after it |
| ch14 the_first_morning + linen_for_the_field (its evening); ch15 the_horse_lines_at_night + the elephant day (its night before); ch16 water_for_the_womens_tents + the_arrow_carrier | War days with a morning, a battle and an evening |
| ch16 kripas_counsel + the_road_of_the_women | The night, then the flight |
| ch17 fuel_for_the_pyres + water_for_karna | Two heroes at the same fires |
| ch18 a_month_by_the_ganga + the_turning_of_the_sun; the_old_kings_vow + the_old_kings_gifts | Two quiet missions instead of four |

(Every pair stands directly one after the other in the chain: checked. Where the second part has a `_p` and a `_k` file, `big.next` names both and the side decides.)

**Cut hard**

| Mission | Cut |
|---|---|
| ch02_sons_of_the_reins | 711 s to about 420: the race first, harness 4 to 1, no lap, no wait at the prayer |
| ch03_wheels_for_the_levy | wheel fitting out; the wheel is taken **from** Ashu's stable, by night or by a bet |
| ch04_escort_to_varanavata | wheel game out, chest carrying out; the talk at the inner wall ("it smells of ghee") comes to the player's own nose: 3 places to smell |
| ch06_a_bride_comes_to_hastinapura, ch13_the_wedding_at_upaplavya | garlands 3 to 1, thief and goat out; one good scene each |
| ch06_measuring_the_city | 8 pegs to 3 |
| ch07_timber_for_the_hall | stones out; the falling beam and the mace stay |
| ch08_the_tribute_column | recite and 8 sacks out; the swept driver and the raid stay |
| ch08_the_treasure_home | two of its five parts out |
| ch09_the_steward_of_the_sacrifice, ch09_the_tribute_count | the second thief out of both: one keeps the theft, the other keeps Kanaka |
| ch13_the_camp_ditches_p (799 s) | the bank slips once; quarrel at the river stays |
| ch15_karna_takes_the_field (952 s) | the three drives before the battle become one |
| ch17_the_blind_kings_road_k (686 s) | drivers, wheel and widows to half |
| ch18_the_forest_fire (666 s) | 8 fruits to 3; no recital |

**Enrich with one beat**

| Mission | Beat |
|---|---|
| ch01_ekalavya | run ahead and warn him |
| ch03_word_to_hastinapura | off the road through the reeds, or through the road block: either or |
| ch03_the_new_border | the ferrymen you were kind to come to your fight |
| ch04_the_cart_for_baka | you are the bait: sit on the cart until he smells the rice |
| ch07_gifts_for_the_hall | the crystal floor happens to **you**; hands out, feel for the edge |
| ch08_the_nishada_king | Ekalavya, four fingers, shoots better than you: a shooting match in the fight |
| ch09_gates_of_the_rajasuya | an elephant in the gate: lead it, now you can ride (5.9) |
| ch10_the_invitation | the night talk with Vidura by the fire: he asks what you would do |
| ch10_the_road_to_exile | cut dung-thrower; the stone in the potter's hand is thrown at you |
| ch11_kirmiras_road_p | Kirmira: the fight is dark; you are the light. Hold the torch where Bhima needs it |
| ch11_the_sindhu_kings_raid | on wheels instead of tracking twice: the chase of Jayadratha's cars, with Bhima jumping over |
| ch11_the_armour_and_the_earrings | the crowd parts for a brahmin. You smell rain. You may bar his way: Karna moves you aside |
| ch12_the_festival_of_brahma | bull with the ridden-beast rules |
| ch13_kuntis_message | Kanaka knows. Walk the queen home among washerwomen |
| ch14_the_first_morning_p / _k | three waves, `groups`; the freed kings' men (5.8) at your side |
| ch15_the_elephant_screen_p / _k | the mahout who knows you (5.9) |
| ch15_outside_the_wheel_p / _k | you hear his conch inside, each time weaker: nearer or farther by where you push. 12 min |
| ch15_ashvatthama_is_dead_p | you are asked, too: "Is it true?" Say it, or say "an elephant" |
| ch16_the_search_at_the_lake_p / _k | the voice from the water answers **you** first |
| ch17_the_jewel_p, ch18_the_white_horse, ch18_the_son_at_manipura | keep; runner out, one named foe in |

### 6.3 New kinds of play, by gain for effort

"New" here means small: the rule or the body is there, only the door to the missions is missing. S = half a day, M = one day.

| # | Exact name | What it is | What exists already | Effort | Gain |
|---|---|---|---|---|---|
| N1 | mission field `big: { id, act, of, next, title, hook, acts }` (`acts`: the stages where a new act begins inside one file) | Files played as acts: no ride back, no card between, an act title for 3 s, one pass card at the end | `campaign.js`, `story_chapter.js`, the pass card | M | ★★★★★ |
| N2 | action `set_music { value: calm, explore, tension, chase, combat, silence, auto; sting }` | The mission calls the music | `music.js` has `forced` and the stings; `silence` is new and small | S | ★★★★★ |
| N3 | `complete_when: "any"` with two required goals and `params.way: "a" / "b"`, both shown | Choose by doing | the rule exists, used 4 times; the screen must show two marks | S | ★★★★★ |
| N4 | `if` (a condition) on an action and on an objective | Preparations and old friends change what stands on the field, without a copy of the stage | `evalCond` | S | ★★★★★ |
| N5 | `defeat` with `params.groups: [{ count, from, after_s or after_felled }]` | A fight in waves from several sides | `foes_come.js`, `reinforce`, attack turns in `tactics.js` | M | ★★★★ |
| N6 | action `look { location or target, seconds, m }` | The camera shows the thing once, a tap ends it | `lookout.js` does it for scouting | S | ★★★★ |
| N7 | `defeat` with `params.quiet: true, alarm_flag` and `reach_unseen` with `params.lure: true` | Take a guard from behind; throw a stone to draw him off | `acts.js` takedown works on mission foes; stones can be thrown; the watcher must listen to `Commotion` | M | ★★★★ |
| N8 | `wait` with `params.hands: "hush" / "steady" / "beat"` | Something to do in every wait | the eight small games | S | ★★★ |
| N9 | `go_to` / `follow` / `defeat` with `params.mount: "elephant"` | Ride him in a mission | `player/elephant.js` complete, but switched off while a mission runs (`quiet()`) | M | ★★★★ |
| N10 | `drive_chariot` with `passenger, range_of, seconds, band` against `foe_car` | Chariot duel in passes | `rathin.js`, `foe_car.js` | S (data) | ★★★★ |
| N11 | slow time with the bow as a taught move | hint and one place that needs it | `bow.js` dhyana picks mission foes | S | ★★★ |
| N12 | minigame `lose_flag` where nobody can win, and `defend` that ends in a throw | The hand fails with the hero | exists; must not feel like a fault: he never sees "failed" | S | ★★★ (twice in the game, no more) |
| N13 | `fire_front` with `look: "water"` | The wave at Dwaraka | `fire_front` | M | ★★ |
| N14 | walking inside a group as cover | Vasanti's own way | `disguise.js`, `company.js`; the watcher rule is new | M | ★★ later |

Not now: horse archery as a mission goal, real physics, crowds larger than today's armies, new enemies. **No new 3D model is needed for package set 1 to 3.** Wished for later, only through the characters
workflow: a Kanaka of his own (today he wears the model `spy_merchant`; a grey shawl by dye would be enough) and Satyajit's standard-bearer.

---

## 7. Build packages

Each is for one builder, with its own files. "h" is building with its own tests. Exact names of N1 to N14 are fixed above, so mission builders can start beside the engine builders and try their mission when the engine part is in.

### Set 1: "It feels like GTA now" (build this first; it changes the owner's feeling the most)

| P | What | Files (only this package) | h | Tests |
|---|---|---|---|---|
| **P1 Acts** | N1; the schema for **all** of N1 to N9; test rule: a file with `big` is measured per act (each at most 12 min, checkpoints at most 3 min, the whole 14 to 26 min); an old save with a checkpoint that is no longer there starts that mission again and does not fail | `game/schema/mission.schema.json`, `tests/test_game_data.py`, new `preview/src/game/acts_chain.js`, one hook each in `game.js` and `campaign.js`, `mission_card.js`, C# reader (ignore or store the new fields) | 4 | game data, dotnet, new `test_acts_chain.mjs` (two short files in a row; put away between; old save), `test_progress.mjs` |
| **P2 Cues** | N2, N4, N6, N8 | `music.js`, `mission.js` (actions), new `mission_cues.js`, `ActionExec.cs`, `lookout.js` | 4 | `test_sound.mjs`, new `test_mission_cues.mjs`: mood set and given back at the end, at a fail and at a retry |
| **P3 Fights** | N3, N5, N7, N11 | `systems.js`, `mission_twists.js`, `foes_come.js`, new `mission_fights.js`, `hud.js` (two marks), `ObjectiveTracker.cs` | 4 | new `test_mission_fights.mjs`, `test_tallies.mjs`, fight measures for one group fight on Normal |
| **P4 The first hour, small ones** | section 4: school, dog and archer, iron, sons of the reins | those four files | 4 | game data, texts, medals, `test_first_hour.mjs`, `test_opening.mjs`, one honest win each |
| **P5 The Cut Rope** | 5.1 | `ch01_teacher_in_the_river`, `ch01_raising_the_arena` | 4 | same, one honest win per act, and by eye |
| **P6 The Day of Arms** | 5.2 | `ch02_crowd_guard`, `ch02_karnas_challenge` | 4 | same |
| **P7 The Dice Hall** | 5.3 | `ch02_the_dice_hall`, new `ch02_prep_a_seat_at_the_table` | 4 | same, `test_approach.mjs`, `test_plan_card.mjs` |
| **P8 Kampilya** | 5.4 | the three ch03 files | 4 | same, both ways into the town |
| **P9 Play it** | One person plays minute 0 to 90 on a phone-sized screen, once English, once Hindi, writes down each minute without a verb, and repairs only numbers | no fixed files; after P1 to P8 | 3 | the list of `first-hour-on-a-phone.md` |

*At once:* P1, P2, P3 beside P4, P5, P6 (they touch no common file); then P7, P8; then P9. About 35 builder hours; with three or four builders one to one and a half days, then voices. **If time is shorter: P1, P2, P4, P5, P6, P9.**

### Set 2: the best heists and the best day

| P | What | Files | h |
|---|---|---|---|
| P10 Elephant in missions | N9 | `player/elephant.js`, new `mission_elephant.js` | 4 |
| P11 The Elephant King | 5.9 | `ch08_the_elephant_king`, new `ch08_prep_the_young_tusker` (after P10) | 4 |
| P12 The House of Lac | 5.5 | 6 ch04 files | 4 |
| P13 The Captive Kings | 5.8 | 6 ch07 files | 4 |
| P14 Karna's Last Day | 5.17, with N12 | 2 ch16 files | 4 |
| P15 The Night of the Dice | 5.11 | 3 ch10 files | 4 |

P12 to P15 can run at once. About 24 h.

### Set 3: the other nine

| P | What | Files | h |
|---|---|---|---|
| P16 The Bow and the Brawl 5.6 | 3 ch05 files | 4 |
| P17 The Forest Burns 5.7 | 3 ch06 files | 3 |
| P18 The First Honour 5.10 | 2 ch09 files | 3 |
| P19 The Prince in Ropes 5.12 | 2 ch11 files | 4 |
| P20 Two Raids 5.13 | 7 ch12 files | 4 |
| P21 The Envoy's Road 5.14 | 6 ch13 files | 4 |
| P22 The Grandsire's Secret 5.15 | 2 ch14 files | 4 |
| P23 Before the Sun Sets 5.16 | 2 ch15 files | 4 |
| P24 The Night Raid 5.18 | 4 ch17 files | 4 |
| P25 The Sea Takes Dwaraka 5.19, N13 | 1 ch18 file, `fire_front` drawing | 4 |

All can run at once (P23 and P25 want an eye on small phones). About 38 h. Before set 3 the endings plan must be read: 5.15, 5.17, 5.18, 5.19 give it flags.

### Set 4: the frame round them

| P | What | Files | h |
|---|---|---|---|
| P26 Runner and waits, chapters 3 to 9 | rules 2, 3, 4 | the not-big files of ch03 to ch09 | 4 |
| P27 The same, chapters 10 to 18 | | the not-big files of ch10 to ch18 | 4 |
| P28 Joins and cuts | tables of 6.2 (needs P1; **after** P26 and P27) | the files named there | 4 |
| P29 Enrich | table of 6.2, the ten best first | the files named there (after P28) | 4 |
| P30 The rule counter | 6.1 as a test that prints | `tests/test_mission_rules.py` | 2 |

**What a small team can truly do in a few days:** sets 1 and 2 (9 of the 19 big missions). Set 3 is a second week of the same work. Nine good ones and a clean first hour are worth more than nineteen in a hurry: if a big mission does not grip in the play
test, the next one waits.

### Tests for every mission package

`python3 tests/test_game_data.py`, `tests/test_texts.py`, `tests/test_medals_true.py`; `(cd engine-tests && dotnet test)`, then restore `engine-tests/robot-report.md`; `preview/test_all_missions.mjs` for the changed files; one honest win for each changed file (doc 23 says so: a changed file no longer counts); **a person looks
at it once from start to end.** Fights with groups: three tries of the balance player (doc 24), wanted lowest prana 70 to 85 in chapters 1 to 3, 50 to 70 in 4 to 9, 30 to 55 later.

### Shared rules for the builders

- **Stage ids that hold a checkpoint keep their names.** Flags that later missions or endings read keep their names and values. New flags are read with a default, because an old save does not have them.
- **No new file in the middle of the chain.** An old save in chapter 10 would get an open mission in chapter 1. New files are only preparations that ask "finale not yet passed" (as `ch06_prep_dugouts_for_the_nagas` does).
- Hero balance stays 40 / 30 / 30: the two new files are preparations and do not count as story missions; the hero of a file does not change.
- **Small phones:** at most 8 to 10 people who think at once (today's largest fight has 12), groups come only when the last one is nearly down, fire and army use what is there. A phone with 2 to 4 GB gets groups one smaller.
- Text: English and Hindi, short. Hindi of the new lines must be read by somebody who speaks it.
- The order of `SHARED` files: only P1 touches the schema and the data test.

---

## 8. New spoken lines

| Part | New lines, one language |
|---|---|
| Key lines written in section 5 | 184 |
| Linking lines the builders will need (calls in a fight, talk on the way, second answers), about 8 a mission | 150 |
| First hour, small missions | 25 |
| Section 6.2 | 90 |
| **All sets** | **about 449 in English and as many in Hindi** |
| Set 1 alone | about 98 |

That is 7 to 8 of a hundred of today's 5,880 lines. Cut scenes save many old ones. Voices are made in one go of the Voices workflow after each set, not after each package. New names must stand in
`game/characters/say_names.json`: Satyajit, Vrikasthala, Prabhasa and all `x_` speakers that get a name. The new unnamed speakers (`x_picket_captain`, `x_naga_mother`, `x_jailer`, `x_loyal_captain`, `x_mahout_boy`, `x_old_mahout`, `x_torch_man`, `x_usher`,
`x_fire_priest`, `x_hill_captain`, `x_trigarta_chief`, `x_camp_boy`, `x_camp_cook`, `x_old_comrade`, `x_yadava_widow` and others) are only names in this paper: use the id of the same person where a file has him, and take a voice of the 71 shared ones.
If a voice is not ready, the phone's own voice or the text stands in, as today.

---

## 9. How we know that it worked

- The owner plays minute 0 to 45 and can say, without being asked, **who the man in the grey shawl is**.
- In the first hour no minute without a verb; no goal twice in two missions.
- Of the 19: each has a moment that can be told in one sentence ("the lamps went out and Kshema had done it").
- The report file (`report.js`) shows where people stop: if more than one in five leaves a big mission in the same act and does not come back, that act is too long.
- On a small phone the largest group fight stays as smooth as today's twelve at the lake.

## 10. What is not sure

1. **No page was opened:** the research is search extracts. GTA VI details can be wrong in small things.
2. **Nobody measured how long a person needs.** All minutes are estimates from the test player's seconds. P9 must measure it first; if a person is twice as slow, the acts are cut, not the goals sped up.
3. **I played nothing.** The judgement comes from files, dialogue and code.
4. **Two goals on the screen at once (N3)** may confuse the owner, who wrote "I don't know what to do". It needs two clear marks with two words ("Quiet" / "Loud"), and P9 decides.
5. **Flow between acts:** starting the next file at once uses roads of the code (campaign, pass card, save, hours of the day) that were not built for it. The risk of the plan is in P1; so it is first and has its own test.
6. **Quiet takedown and thrown stones in missions:** the code allows the takedown on mission foes; that guards hear a stone I did not find. N7 may need the larger half of its day.
7. **The ridden elephant beside armies and fire on a small phone** was never tried.
8. **Karna day 14 to 17 and the dice hall** are holy ground for many players. Lines and what is shown need a reader who knows the epic. Numbers of the chapters of the parvas are from the files' own notes, and some of them carry the mark [CHECK].
9. **The scene of the Nishada woman** (5.5) and of the forest (5.7) are hard. They are in the epic. If the owner wants the game lighter, they stay as they are today.
