# 21 · Open-world bugs: what players of GTA met, and what our game does

The owner asks that our game does not repeat the bugs and frustrations of GTA III, Vice City, San Andreas, IV, V and GTA Online. This is the list, each with a source, what our code does today, and the work left, split so that several agents can take it at once. A few entries come from GTA VI's first patch notes (December 2026), marked VI.

Checked on 22 December 2026 against `dev` (3491cc3), the branches ui8/* and ui9/*, by reading the code. Line numbers are those of branch `ui10/research` unless a branch is named. Paths are under `preview/src/`.

| status | meaning | count |
|---|---|---|
| present | the fault is in our code now; the "where" column shows it | 22 |
| at risk | the code allows it, in a case we have not seen happen | 20 |
| fixed now | was present; fixed on `ui10/research`, with a check | 13 |
| fixed on ui10/solid | packages P1 and P2 (section 4b); A9 only partly | 20 |
| safe | the code rules it out, for the reason given | 38 |
| does not apply | our game has no such system | 2 |
| all | | 115 |

**How sure are the sources?** Web search worked; opening pages did not: the session's network blocks every host we tried (support.rockstargames.com, gta.wiki, kotaku.com, gamesradar.com, tvtropes.org, bit-tech.net, nee.lv). So each claim rests on the search tool's extract of the page, and quotes are approximate. The letter before a source says what it is: **O** Rockstar itself (patch notes, support pages), **D** a developer of the games, **W** a fan wiki, **P** the press, **F** a player's own words. O and D confirm a fault; P and F are opinion. "Our status" and "the fix" are our own reading of our own code.

Fixes made on this branch are checked by `preview/test_openworld.mjs` (node, one second, no browser). Nothing here was looked at in a browser.

---

## 1 · The work packages

All open items, ranked over the whole list (1 = first). Two packages never edit the same function; where they share a file, the part is named. Every check can be a test.

### P1 · People's bodies and ways (10 items)

Files: `game/game.js` (NPC part: ground, placeNpc, updateNpcs, moveToward, stepClear, followTrail, updateTags, nearestTalkable), `game/systems.js` (npcTask, keepNear, walkTo, step, damage's fall).  
Who: ui10/solid is on A1, A2, A8 already: give it this package.

| rank | id | problem | status | where | the fix | size | check |
|---|---|---|---|---|---|---|---|
| 2 | A1 | People stand inside each other, or walk through the player | fixed on ui10/solid | game/game.js:653 placeNpc, 732 stepClear; game/systems.js:162 moveThing | Nothing separates two bodies that already overlap, and a body can be put anywhere. Push overlapping bodies apart every step (skip `n.contact`, seats, chariots), and check each placing. | M | every stage of every mission: no two standing people nearer than 0.5 m for over 0.5 s |
| 3 | A2 | The fallen lie through walls, through feet, stiff or half in the ground | fixed on ui10/solid | game/systems.js:567 (only turns the body on its side); game/player/acts.js:328 | Fit a falling body to the ground and to a free direction; move it off feet and walls. | M | after every knock-down: a ray from hips to head and to feet hits no wall; nobody stands within 0.4 m of the body line |
| 9 | A6 | People walk through a house when they cannot get round it | fixed on ui10/solid | game/systems.js:632 (after 2 s blocked: straight on) | Use the walk grid that the radar already has (game/nav.js) for a way round; go straight on only out of sight. | M | lead a person 60 m across ten house blocks: never inside a collider while in the picture; arrives |
| 10 | N3 | Names on top of each other, on the fallen, or the same twice | fixed on ui10/solid | game/game.js:1403 updateTags; 1169 nearestTalkable (also offers "Talk" to a man on the ground) | No name on the fallen; one name when two overlap; a number or a trade when two share a name; no talk with a foe or the fallen. | S | the picture of ch02: one label a man, none on the ground, prompt is not Talk |
| 11 | A9 | A companion jumps to the player in plain sight, or is left behind | partly fixed on ui10/solid | game/systems.js:604 (over 14 m); game/game.js:751 (over 15 m), 706 (over 8 m) | He is never lost (good), but he appears 2.2 m behind the hero, in the picture and maybe in a wall. Place him behind the camera on free ground; keep him running while he is in view. | S | gallop 60 m from a companion: he is never moved more than 2 m in one step while in the picture; back within 15 s |
| 18 | A8 | Stepping aside pushes a person into a wall | fixed on ui10/solid | game/game.js:677; game/systems.js:606 | The side step does not test walls. Use stepClear; try the other side. | S | hero walks into a person who stands by a wall, 20 places: nobody in a collider |
| 19 | B4 | People walk into the river and on along its bed | fixed on ui10/solid | game/game.js:703 moveToward, 732 stepClear (no water test) | Stop at 0.5 m of water; the town walkers already do (townlife.js standOk). | S | lead a person across the ghat: his feet never lower than 0.5 m under the water |
| 29 | A5 | People stand in raised floors and steps | fixed on ui10/solid | game/game.js:99 ground (terrain only), 732 stepClear (rays at 0.75 m and up) | People use the bare ground height, so on a plinth or platform under 0.75 m their feet are inside it. Use the hero's floor test (main.js:592) for them. | S | walk a person over every raised floor of tile t_08_09: feet within 0.1 m of the floor under him |
| 33 | B1 | Someone the mission needs stands still for ever | fixed on ui10/solid | game/systems.js:613 walkTo, 632; mission robot: 208 of 208 pass | The way through walls (A6) keeps missions moving. When A6 is fixed, keep a last resort: after 15 s with no progress and out of sight, set him at his goal. | S | block a led person with a wall: arrives in under 40 s |
| 40 | B5 | The last foe is far off and never comes | fixed on ui10/solid | game/systems.js:203 (only over 150 m), 586 (moves only within 60 m) | A foe 60 to 150 m away just stands. After 20 s without a foe within 40 m bring the nearest one on. | S | one foe at 100 m: in a fight within 45 s |

### P2 · The hero's own steps (10 items)

Files: `main.js` (walker part: solidsNear to treeAt, freeSpot, placeKm), `game/player/moves.js`, `hero.js` shift.  
Who: ui10/solid is on A3 and A11: one agent for P1 and P2, or P2 after P1.

| rank | id | problem | status | where | the fix | size | check |
|---|---|---|---|---|---|---|---|
| 1 | A3 | The player is stuck: he cannot walk away from a thing or person he touches | fixed on ui10/solid | game/player/moves.js:207; main.js:621 bumpInto; game/game.js:1083 bump | Any person within 0.55 m blocks every step, also a step away, also a man on the ground. When already touching, allow a step that makes the distance larger; do not count the fallen. Horses already have this rule (mountcollide.js:64). | S | put him 0.2 m from a standing man, a fallen man and a trunk: he can leave in at least one second in the open directions |
| 8 | A15 | Things without collision: the player walks through carts, stalls and wells | fixed on ui10/solid | main.js:627 treeAt (trunks and the school only); mountcollide.js:12 has the list, used by horses only | Use solidAt (mountcollide.js:49) for the hero and people. Check the townsfolk's spots (townlife.js) still work. | S | walk at each prop kind of the list: he stops at its radius |
| 12 | A11 | The "free spot" finder gives spots inside trees, props or people | fixed on ui10/solid | main.js:503 freeSpot, 494 clearAround | It tests walls only. Used by journeys, the watch, mission spawns, saves. Test trunks, solid props and people too. | S | 1000 calls in the town: 0 results within 0.5 m of a trunk, prop or person |
| 23 | A13 | At a low frame rate the player passes through people and trunks | fixed on ui10/solid | main.js:887 (steps up to 0.25 s); game/player/moves.js:206; mountcollide.js:61 | Only the end of a step is tested: a sprint step is 1.6 m, a gallop 3 m. Cut a long step into pieces of at most 0.3 m. | S | at 4, 8, 30 and 120 frames a second, 40 runs at a trunk and a man: 0 passes; same distance walked |
| 25 | A12 | Shoulders and corners: half the body goes into posts and corners | fixed on ui10/solid | main.js:603 wallAhead (one line at two heights) | Test from both shoulders as people already do (game/game.js:736). | S | run along 50 house corners: hero never nearer than 0.22 m to a collider |
| 39 | M5 | After a load he, or his car, stands inside something | fixed on ui10/solid | main.js:973 placeKm (the exact spot, untested) | After a load ask the free spot within 2 m (with A11). | S | save in a spot, put a person there, load: they are apart |
| 44 | A16 | A hole at the edge of a map piece: walls of the next tile do not count | fixed on ui10/solid | main.js:590 solidsNear, 603 wallAhead (only the tile he stands on) | Within 3 m of a tile's edge test the neighbour too. | S | ten walls near a tile border: wallAhead from both sides gives a hit |
| 45 | A14 | A vault or climb ends inside something | fixed on ui10/solid | game/player/moves.js:73 obstacle, 223 runAction | The landing point is not tested for trunks, props or people. Test it; else no vault. | S | a trunk, prop and man 0.8 m behind a fence: he lands clear or does not vault |
| 47 | K2 | Taken for swimming while he stands on a deck | fixed on ui10/solid | game/player/moves.js:103, 126 (looks at the river bed only) | On a deck, a ferry or a moat bridge over deep water he would sink through. Compare the floor with the water. | S | stand on a floor 1 m over deep water: mode is stand, not swim |
| 61 | I4 | Thrown far when the map's centre moves | fixed on ui10/solid | game/player/hero.js:180 shift (a vault, a seat and a hold keep the old numbers) | Shift moves.action and acts.busy too. | S | force a shift in the middle of a vault: he lands where he should |

### P3 · Blows, aim and targets (9 items)

Files: `game/player/melee.js`, `bow.js`, `acts.js` (takedown), `heat.js` (sees, the blow), `tactics.js` (branch ui8/combat), `systems.js` fight_player and damage.  
Who: start from ui8/combat (it rewrites melee.js); free to start.

| rank | id | problem | status | where | the fix | size | check |
|---|---|---|---|---|---|---|---|
| 6 | C3 | Blows and arrows go through walls | present | game/player/melee.js:157; game/systems.js:588; game/player/heat.js:312; ui8/combat tactics.js:460, 636 (arrows end only at the ground) | Test one line at chest height before any blow counts; stop foes' arrows at walls. | S | a thin wall between two fighters, 30 blows and 30 arrows each way: 0 hits |
| 7 | C1 | The blow or lock takes a bystander, not the foe | present | game/player/melee.js:157, 170 (nearest first, foe or not) | Sort foes before others; strike a bystander only when no foe is in reach. He also loses Dharma and gets the watch on him for it. 13 missions fail when a bystander is hurt. | S | foe at 1.3 m, townsman at 0.9 m in front: the foe is hit 50 of 50 times |
| 15 | C4 | Foes see the player through walls | present | ui8/combat tactics.js:234 (distance only) | Add the line of sight; keep "heard a fight" as its own reason. | S | a foe behind a house at 10 m stays idle for 20 s |
| 17 | A7 | A blow knocks a man into a wall, a tree or another man | present | game/player/melee.js:207 knock; ui8/combat tactics.js:335 landAt; game/player/social.js:308 | knock tests one thin ray, landAt nothing. One safe-landing function: walls from three sides, trunks, people; shorten the push. | S | 200 random blows by walls, trees and in crowds: 0 bodies inside anything |
| 21 | C2 | The lock takes someone behind a wall | present | game/player/melee.js:44 ranked; game/player/bow.js:36 best | Neither looks for a wall. Ask game.lineOfSight for the first few. | S | a foe behind a house at 5 m, one in the open at 9 m: the open one is locked |
| 22 | B3 | Riders pass through walls | present | ui8/combat tactics.js:418 go (no test at all) | Test with mountBlocked; turn away early. | S | 20 charges among houses: the horse is never in a collider |
| 30 | C5 | The watch feels him through a wall | present | game/player/heat.js:336 (under 2.5 m always sees) | Ask the line of sight at every distance. | S | guard and hero on two sides of a wall, 1.5 m apart: not seen |
| 31 | C8 | A man seized or choked stays frozen if the player is stopped meanwhile | at risk | game/player/acts.js:315 startTakedown; no end on death or a failed mission | End the hold on MissionFailed, PlayerDied and a blow taken (heldDown and busy off). Being moved elsewhere already ends it (`3e9872c`). | S | strike him during a hold: both are free within 1 s |
| 46 | C6 | A foe who will not fall | at risk | game/systems.js:547 (one body stands for several men and stands up with full health at once) | He looks unbeaten. Let him fall and fetch the next man in from the side. | M | each count of a group shows a man falling; the next comes from at least 6 m |

### P4 · Saves (8 items)

Files: `ui/saves.js`, `ui/session.js`, `ui/ui.js` (loadSlot to autosave), `ui/resume.js`.  
Who: nobody is in these files; start after ui9/progress is merged (five lines in ui.js); free to start.

| rank | id | problem | status | where | the fix | size | check |
|---|---|---|---|---|---|---|---|
| 4 | M3 | A load goes wrong and the broken game is then saved over the good ones | present | ui/ui.js:803 (an error is written down, play starts, autosaves go on) | After a failed load go back to the title; no autosave until a load or a new game is whole. | S | make restore throw: title shown, all saves unchanged |
| 5 | M1 | The save is broken and there is no way back | present | ui/ui.js:823 (says "broken" and stops); saves.js:44 writes a .bak nobody reads | Try the .bak, then the next newest save, and say which one was opened. | S | damage the newest save: Continue opens the one before it |
| 13 | M2 | It says it saved, and it did not | present | ui/ui.js:905 (shows "Saving" also when it failed) | On false: a clear line and "Free some space"; try again in a minute. | S | full storage: the player is told; the old save is whole |
| 26 | M6 | The app is removed or the browser cleared: all is gone | present | ui/saves.js (this device only) | Save to a file and open from a file; later the Sabha server or a cloud. | M | write a file, clear the storage, read it: same chapter, money, place |
| 34 | D14 | Back from a save or Retry the horse he rode is gone | at risk | ui/session.js:75 snapshot (no mount in the save) | Save whether he rode, and what; on load and Retry stand it beside him. | S | save on horseback in a mission, load: own horse within 4 m |
| 35 | M7 | A crash in free play costs an hour | at risk | ui/ui.js:917 (after missions, choices and side work only; the closed app is covered by resume.js) | Also every 5 minutes of quiet free play. | S | 6 minutes of free roam: one more autosave |
| 43 | M4 | The old save is taken for the new one | at risk | ui/saves.js:69 (by the clock of the device) | A changed clock picks an old save. Add a running number to each save; show chapter and play time. | S | newer save with an older clock time: still the one offered |
| 52 | M8 | An update breaks old saves | at risk | ui/saves.js:6 (a version is written, never read) | Read it; one step for each version; keep one save of each kind in the tests. | S | the stored old saves all load |

### P5 · Coming and going, and the calls (9 items)

Files: `game/townlife.js`, `game/mission.js` endMission, `game/game.js` (spawnNpc, loadBody, despawnNpc, givers), `systems.js` specFor, `rides.js`, `encounters.js`, `campaign.js` events, `echoes.js`, `ui/patra.js`, `heat_witness.js`.  
Who: start from ui8/acting (townlife.js, bodies).

| rank | id | problem | status | where | the fix | size | check |
|---|---|---|---|---|---|---|---|
| 14 | G3 | Mission people vanish the moment the mission ends | present | game/mission.js:1117; game/game.js:351, 615 | Keep them until out of the picture; let them walk off. | M | end 20 missions: nobody within 40 m and in the picture is removed |
| 16 | G2 | Townsfolk vanish or appear in plain view at dusk and dawn | present | game/townlife.js:416 (gone at 20 m), 419 comeOut, 423 (jump home) | Wait until he is out of the picture or behind a house; fade at a door. | S | dusk and dawn with the camera on the square: 0 pops within 80 m |
| 37 | E4 | Punished for riding past | present | game/campaign.js:318 (−1 Dharma after 180 s, even when he never saw them) | Only when he came within 40 m and they called to him. | S | an event 200 m off runs out: Dharma unchanged |
| 38 | G4 | A person's body comes late | at risk | game/game.js:297, 335 (a name and no body until the model is in) | Ask for the models of the next stage early; no name, talk or blow before the body is there; fade in. | S | slow network: no name tag without a body |
| 42 | E3 | Everything wants the player at once | at risk | game/encounters.js:135, campaign.js:290, echoes.js, tales.js, patra.js: each its own clock | One shared clock: no two offers within 60 s, none in the first 60 s after a mission. | M | 20 minutes of free play: gaps of at least 60 s between offers |
| 48 | G5 | The same face again and again | at risk | game/systems.js:105 specFor (few built bodies) | Never the same body twice within 15 m; change cloth, height, hair. More bodies later. | M | any 15 m circle in the town: no two alike in body and cloth |
| 49 | E2 | Letters come in a row | at risk | ui/patra.js:26 (6 s between two) | Several letters can fall due at one time (a new chapter). One each 3 minutes; the first of a chapter at once. | S | five letters due: at least 180 s between two |
| 58 | G6 | Other people's horses are taken away in sight | at risk | game/player/rides.js:267 (over 170 m, seen or not) | Only when out of the picture. | S | look back at 175 m: still there |
| 59 | F6 | A witness who is stuck still reaches the watch | at risk | game/player/heat_witness.js:241 | After three blocked tries he "arrives". Let him give up instead, unless he is within 15 m. | S | a witness walled in: no wanted level |

### P6 · Mounts and the follow camera (6 items)

Files: `game/player/mount.js`, `mountcollide.js`, `keepout.js`, `view.js`, `main.js` updateCamera only, one setting.  
Who: start from ui10/research (mount.js changed here).

| rank | id | problem | status | where | the fix | size | check |
|---|---|---|---|---|---|---|---|
| 20 | J5 | Turning on the spot swings the team through walls and people | present | game/player/mount.js:259 (the turn is not tested) | Test the front and the back after the turn; refuse the part that hits. | S | turn a chariot by a wall and in a crowd: no part inside |
| 24 | J4 | A called horse goes through trees and people, or pops up before him | present | game/player/mount.js:318 come (walls only; then set 5 m in front of him) | Test trunks and people; when blocked set it out of the picture. | S | 20 whistles in the town: never in a trunk or person, never set down in the picture |
| 28 | L2 | In a narrow place the hero's own back fills the picture | present | main.js:773 (down to 0.6 m behind him) | Fade or hide him under 0.9 m; lift the camera a little. | S | back against a wall: his body covers under 35% of the picture |
| 36 | L4 | The camera goes under the water | present | main.js:784 (ground height only) | Keep it 0.2 m over the water too. | S | swim and look up: camera over the surface |
| 41 | L3 | The camera swings back behind the vehicle by itself, with no way to turn it off | present | game/player/view.js:28 (after 1.6 s) | A setting: On / Slow / Off. | S | Off: 10 s gallop, the look does not move |
| 50 | J6 | Beams and low roofs cut through the rider | at risk | main.js:603 (rays at 0.75 and 1.4 m; a rider is 2.5 m high) | A third ray at 2.3 m when mounted. | S | ride at each gate and porch: the head passes or he stops |

### P7 · Map, controllers, long play (5 items)

Files: `ui/radar.js`, `ui/ui.js` pad part, `world.js`, `main.js` stream only, `game/player/social.js` pose, `game.js` trail and loadBody's fallback.  
Who: start from ui9/world.

| rank | id | problem | status | where | the fix | size | check |
|---|---|---|---|---|---|---|---|
| 32 | O2 | Slower and slower the longer you play | present | world.js:544 (a tile once loaded stays for good); game/game.js:663 (the hero's track grows for ever) | Drop tiles over 2 km away; keep the last 300 steps of the track. | M | ride round all tiles twice: memory within 10% of the first round |
| 51 | N2 | The route goes through walls or closed ways | at risk | ui/radar.js:85 (no way found: a straight line) | Draw it dashed and to the nearest reachable place; say "no road". | S | a goal in a closed yard: no solid line crosses a wall |
| 53 | P2 | An unused, worn controller moves him | at risk | ui/ui.js:1099 (the first controller always counts, 0.2 dead zone) | Only a controller that pressed a button lately; dead zone 0.25; let go when another device is used. | S | a resting stick at 0.3 while keys are used: he stands |
| 56 | I3 | A grey dummy in place of a person | at risk | game/game.js:346 (a brown capsule when no model loads) | Try once more, then another built body; never the capsule in play. | S | a model that fails to load: another body, no capsule |
| 60 | H2 | The rules change with the frame rate | at risk | everything runs on time; left: A13, and game/player/social.js:350, 354 (0.15 a frame) | Use the time in both turns. | S | 30 and 120 frames a second: same facing after 1 s within 5 degrees |

### P8 · Playing together (5 items)

Files: `server/sabha/*`, `src/net/sabha_*`.  
Who: branch ui9/multi.

| rank | id | problem | status | where | the fix | size | check |
|---|---|---|---|---|---|---|---|
| 27 | Q6 | The line drops and everything is lost | present | ui9/multi sabha_play.js:85 (a word, and out); room.js:47 (purse and wins deleted) | Keep the place for 2 minutes with a secret token; join again by itself; put him back in his team. | M | cut the socket in a contract: back in 10 s with the same purse and team |
| 54 | Q2 | Nobody can hurt the cheater | at risk | server/sabha/room.js:172, 532 (the page says "I block", for ever and free) | Give the block a breath on the server; no blow while blocking. | S | a page that always blocks is beaten in a bout |
| 55 | Q7 | One leaves and the others wait | present | server/sabha/room.js:47 (after a leaver nobody asks whether the race is over) | In remove() do what quitContest does. | S | two race, one finishes, the other closes the page: the race ends at once |
| 57 | Q4 | Pestered: no way to send someone away | at risk | server/sabha/room.js:192 (a challenge every moment); no mute, no vote | 30 s between two challenges to the same player; "Do not disturb"; the room's maker or a vote can send one out. | S | ten challenges in a row: one arrives |
| 62 | Q8 | Blows through walls between players | at risk | server/sabha/room.js:130 (no walls on the server) | Give the server the town's wall boxes, or refuse a blow when both pages report a wall. | M | a wall between two in a bout: no hit |

---

## 2 · Rank of all open items

Ranked by how often a player will meet it in our game now, then by how much it costs him (a lost save or mission first), then by how cheap the fix is.

| rank | id | problem | status | size | package |
|---|---|---|---|---|---|
| 1 | A3 | The player is stuck: he cannot walk away from a thing or person he touches | fixed on ui10/solid | S | P2 |
| 2 | A1 | People stand inside each other, or walk through the player | fixed on ui10/solid | M | P1 |
| 3 | A2 | The fallen lie through walls, through feet, stiff or half in the ground | fixed on ui10/solid | M | P1 |
| 4 | M3 | A load goes wrong and the broken game is then saved over the good ones | present | S | P4 |
| 5 | M1 | The save is broken and there is no way back | present | S | P4 |
| 6 | C3 | Blows and arrows go through walls | present | S | P3 |
| 7 | C1 | The blow or lock takes a bystander, not the foe | present | S | P3 |
| 8 | A15 | Things without collision: the player walks through carts, stalls and wells | fixed on ui10/solid | S | P2 |
| 9 | A6 | People walk through a house when they cannot get round it | fixed on ui10/solid | M | P1 |
| 10 | N3 | Names on top of each other, on the fallen, or the same twice | fixed on ui10/solid | S | P1 |
| 11 | A9 | A companion jumps to the player in plain sight, or is left behind | partly fixed on ui10/solid | S | P1 |
| 12 | A11 | The "free spot" finder gives spots inside trees, props or people | fixed on ui10/solid | S | P2 |
| 13 | M2 | It says it saved, and it did not | present | S | P4 |
| 14 | G3 | Mission people vanish the moment the mission ends | present | M | P5 |
| 15 | C4 | Foes see the player through walls | present | S | P3 |
| 16 | G2 | Townsfolk vanish or appear in plain view at dusk and dawn | present | S | P5 |
| 17 | A7 | A blow knocks a man into a wall, a tree or another man | present | S | P3 |
| 18 | A8 | Stepping aside pushes a person into a wall | fixed on ui10/solid | S | P1 |
| 19 | B4 | People walk into the river and on along its bed | fixed on ui10/solid | S | P1 |
| 20 | J5 | Turning on the spot swings the team through walls and people | present | S | P6 |
| 21 | C2 | The lock takes someone behind a wall | present | S | P3 |
| 22 | B3 | Riders pass through walls | present | S | P3 |
| 23 | A13 | At a low frame rate the player passes through people and trunks | fixed on ui10/solid | S | P2 |
| 24 | J4 | A called horse goes through trees and people, or pops up before him | present | S | P6 |
| 25 | A12 | Shoulders and corners: half the body goes into posts and corners | fixed on ui10/solid | S | P2 |
| 26 | M6 | The app is removed or the browser cleared: all is gone | present | M | P4 |
| 27 | Q6 | The line drops and everything is lost | present | M | P8 |
| 28 | L2 | In a narrow place the hero's own back fills the picture | present | S | P6 |
| 29 | A5 | People stand in raised floors and steps | fixed on ui10/solid | S | P1 |
| 30 | C5 | The watch feels him through a wall | present | S | P3 |
| 31 | C8 | A man seized or choked stays frozen if the player is stopped meanwhile | at risk | S | P3 |
| 32 | O2 | Slower and slower the longer you play | present | M | P7 |
| 33 | B1 | Someone the mission needs stands still for ever | fixed on ui10/solid | S | P1 |
| 34 | D14 | Back from a save or Retry the horse he rode is gone | at risk | S | P4 |
| 35 | M7 | A crash in free play costs an hour | at risk | S | P4 |
| 36 | L4 | The camera goes under the water | present | S | P6 |
| 37 | E4 | Punished for riding past | present | S | P5 |
| 38 | G4 | A person's body comes late | at risk | S | P5 |
| 39 | M5 | After a load he, or his car, stands inside something | fixed on ui10/solid | S | P2 |
| 40 | B5 | The last foe is far off and never comes | fixed on ui10/solid | S | P1 |
| 41 | L3 | The camera swings back behind the vehicle by itself, with no way to turn it off | present | S | P6 |
| 42 | E3 | Everything wants the player at once | at risk | M | P5 |
| 43 | M4 | The old save is taken for the new one | at risk | S | P4 |
| 44 | A16 | A hole at the edge of a map piece: walls of the next tile do not count | fixed on ui10/solid | S | P2 |
| 45 | A14 | A vault or climb ends inside something | fixed on ui10/solid | S | P2 |
| 46 | C6 | A foe who will not fall | at risk | M | P3 |
| 47 | K2 | Taken for swimming while he stands on a deck | fixed on ui10/solid | S | P2 |
| 48 | G5 | The same face again and again | at risk | M | P5 |
| 49 | E2 | Letters come in a row | at risk | S | P5 |
| 50 | J6 | Beams and low roofs cut through the rider | at risk | S | P6 |
| 51 | N2 | The route goes through walls or closed ways | at risk | S | P7 |
| 52 | M8 | An update breaks old saves | at risk | S | P4 |
| 53 | P2 | An unused, worn controller moves him | at risk | S | P7 |
| 54 | Q2 | Nobody can hurt the cheater | at risk | S | P8 |
| 55 | Q7 | One leaves and the others wait | present | S | P8 |
| 56 | I3 | A grey dummy in place of a person | at risk | S | P7 |
| 57 | Q4 | Pestered: no way to send someone away | at risk | S | P8 |
| 58 | G6 | Other people's horses are taken away in sight | at risk | S | P5 |
| 59 | F6 | A witness who is stuck still reaches the watch | at risk | S | P5 |
| 60 | H2 | The rules change with the frame rate | at risk | S | P7 |
| 61 | I4 | Thrown far when the map's centre moves | fixed on ui10/solid | S | P2 |
| 62 | Q8 | Blows through walls between players | at risk | M | P8 |

---

## 3 · The whole list, by kind


### A · Bodies, walls and the ground

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| A1 | People stand inside each other, or walk through the player | GTA V, VI | [O: GTA V update 1.15 notes](https://support.rockstargames.com/articles/4jOnjPDgdqluodorxPGeOs/gtav-title-update-1-15-notes), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | broke belief; patched both times | **fixed on ui10/solid** | game/game.js:653 placeNpc, 732 stepClear; game/systems.js:162 moveThing | Nothing separates two bodies that already overlap, and a body can be put anywhere. Push overlapping bodies apart every step (skip `n.contact`, seats, chariots), and check each placing. | M | P1 |
| A2 | The fallen lie through walls, through feet, stiff or half in the ground | GTA IV, Trilogy | [W: ragdoll physics](https://gta.wiki/w/Ragdoll_Physics), [O: GTA Trilogy update 1.04 notes](https://support.rockstargames.com/articles/6e6MeU5TnW1dGWUtFPBUa7/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-04-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch-pc) | odd stiff bodies; beds and bodies in one place, patched | **fixed on ui10/solid** | game/systems.js:567 (only turns the body on its side); game/player/acts.js:328 | Fit a falling body to the ground and to a free direction; move it off feet and walls. | M | P1 |
| A3 | The player is stuck: he cannot walk away from a thing or person he touches | San Andreas DE | [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch), [O: GTA Trilogy update 1.03 notes](https://support.rockstargames.com/articles/jRwZeYiabxjqQAEWbHxz4/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-03-playstation-5-playstation-4-xbox-series-x-s-xbox-one-pc) | mission or save lost; patched | **fixed on ui10/solid** | game/player/moves.js:207; main.js:621 bumpInto; game/game.js:1083 bump | Any person within 0.55 m blocks every step, also a step away, also a man on the ground. When already touching, allow a step that makes the distance larger; do not count the fallen. Horses already have this rule (mountcollide.js:64). | S | P2 |
| A4 | Falling through the world | III, IV, V, Online | [W: glitches, Blue Hell](https://gta.fandom.com/wiki/Glitches), [O: GTA V update 1.43 notes](https://support.rockstargames.com/articles/1pWpozxm5YGosarsRoJGN6/gtav-title-update-1-43-notes-ps4-xbox-one-pc), [O: GTA V update 1.54 notes](https://support.rockstargames.com/articles/7a5MsGMCeLTCp3ek6LEWrA/gtav-title-update-1-54-notes-ps4-xbox-one-pc), [O: GTA V update 1.38 notes](https://support.rockstargames.com/articles/4tqCrAL0xg81W6Ie00Kfx3/gtav-title-update-1-38-notes-ps4-xbox-one-pc) | the best known glitch of the series; patched again and again | safe | main.js:595 floorAt, 600; game/player/hero.js:49; game/player/moves.js:170 | Under the ground the ray finds nothing and he is put back on it; with no tile he does not fall at all. | – | – |
| A5 | People stand in raised floors and steps | Trilogy | [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch), [O: GTA Trilogy update 1.04 notes](https://support.rockstargames.com/articles/6e6MeU5TnW1dGWUtFPBUa7/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-04-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch-pc) | "missing or misaligned collision" fixed in many places | **fixed on ui10/solid** | game/game.js:99 ground (terrain only), 732 stepClear (rays at 0.75 m and up) | People use the bare ground height, so on a plinth or platform under 0.75 m their feet are inside it. Use the hero's floor test (main.js:592) for them. | S | P1 |
| A6 | People walk through a house when they cannot get round it | III, Trilogy | [W: glitches in GTA III](https://gta.wiki/w/Glitches_in_GTA_III), [P: the Trilogy's launch](https://www.tomsguide.com/news/gta-trilogy-suffers-the-worst-launch-since-cyberpunk-2077) | cars in tunnel walls; people "walking wherever they wanted" | **fixed on ui10/solid** | game/systems.js:632 (after 2 s blocked: straight on) | Use the walk grid that the radar already has (game/nav.js) for a way round; go straight on only out of sight. | M | P1 |
| A7 | A blow knocks a man into a wall, a tree or another man | Trilogy, VI | [O: GTA Trilogy update 1.03 notes](https://support.rockstargames.com/articles/jRwZeYiabxjqQAEWbHxz4/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-03-playstation-5-playstation-4-xbox-series-x-s-xbox-one-pc), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | patched | **present** | game/player/melee.js:207 knock; ui8/combat tactics.js:335 landAt; game/player/social.js:308 | knock tests one thin ray, landAt nothing. One safe-landing function: walls from three sides, trunks, people; shorten the push. | S | P3 |
| A8 | Stepping aside pushes a person into a wall | VI | [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | patched | **fixed on ui10/solid** | game/game.js:677; game/systems.js:606 | The side step does not test walls. Use stepClear; try the other side. | S | P1 |
| A9 | A companion jumps to the player in plain sight, or is left behind | GTA IV | [W: glitches in GTA IV](https://gta.wiki/w/Glitches_in_GTA_IV) | a friend on the subway "never follows" | **partly fixed on ui10/solid** | game/systems.js:604 (over 14 m); game/game.js:751 (over 15 m), 706 (over 8 m) | He is never lost (good), but he appears 2.2 m behind the hero, in the picture and maybe in a wall. Place him behind the camera on free ground; keep him running while he is in view. | S | P1 |
| A10 | Getting off puts the player in a wall, a tree or a person | GTA V | [O: GTA V update 1.15 notes](https://support.rockstargames.com/articles/4jOnjPDgdqluodorxPGeOs/gtav-title-update-1-15-notes), [O: GTA V update 1.38 notes](https://support.rockstargames.com/articles/4tqCrAL0xg81W6Ie00Kfx3/gtav-title-update-1-38-notes-ps4-xbox-one-pc) | patched twice | fixed now | game/player/mount.js:222 footSpot | Now the first clear of seven spots. `9ba8efb` | – | test_openworld 4 |
| A11 | The "free spot" finder gives spots inside trees, props or people | GTA V, III | [O: GTA V update 1.31 notes](https://support.rockstargames.com/articles/41mykE7EnAzNZSOYiJFnB4/gtav-title-update-1-31-notes-ps4-xbox-one-pc), [O: GTA V update 1.15 notes](https://support.rockstargames.com/articles/4jOnjPDgdqluodorxPGeOs/gtav-title-update-1-15-notes) | spawned under the map or in a car; patched | **fixed on ui10/solid** | main.js:503 freeSpot, 494 clearAround | It tests walls only. Used by journeys, the watch, mission spawns, saves. Test trunks, solid props and people too. | S | P2 |
| A12 | Shoulders and corners: half the body goes into posts and corners | Trilogy | [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch), [O: GTA Trilogy update 1.03 notes](https://support.rockstargames.com/articles/jRwZeYiabxjqQAEWbHxz4/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-03-playstation-5-playstation-4-xbox-series-x-s-xbox-one-pc) | patched | **fixed on ui10/solid** | main.js:603 wallAhead (one line at two heights) | Test from both shoulders as people already do (game/game.js:736). | S | P2 |
| A13 | At a low frame rate the player passes through people and trunks | III, SA, IV, V | [O: GTA IV patch 8 notes](https://support.rockstargames.com/articles/4DH92vTMXDygNI5nFQGoy6/grand-theft-auto-iv-patch-8-title-update-notes-pc-only), [O: GTA V update 1.70 notes](https://support.rockstargames.com/articles/2Bg4OssFDYK9cgg0CBChnU/gtav-title-update-1-70-notes-ps5-ps4-xbox-series-x-s-xbox-one-pc) | missions impossible at some frame rates; patched | **fixed on ui10/solid** | main.js:887 (steps up to 0.25 s); game/player/moves.js:206; mountcollide.js:61 | Only the end of a step is tested: a sprint step is 1.6 m, a gallop 3 m. Cut a long step into pieces of at most 0.3 m. | S | P2 |
| A14 | A vault or climb ends inside something | Online | [W: glitches, Blue Hell](https://gta.fandom.com/wiki/Glitches), [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch) | used to get through walls; patched | **fixed on ui10/solid** | game/player/moves.js:73 obstacle, 223 runAction | The landing point is not tested for trunks, props or people. Test it; else no vault. | S | P2 |
| A15 | Things without collision: the player walks through carts, stalls and wells | III DE | [O: GTA Trilogy update 1.03 notes](https://support.rockstargames.com/articles/jRwZeYiabxjqQAEWbHxz4/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-03-playstation-5-playstation-4-xbox-series-x-s-xbox-one-pc), [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch) | "missing object collision", many places, patched | **fixed on ui10/solid** | main.js:627 treeAt (trunks and the school only); mountcollide.js:12 has the list, used by horses only | Use solidAt (mountcollide.js:49) for the hero and people. Check the townsfolk's spots (townlife.js) still work. | S | P2 |
| A16 | A hole at the edge of a map piece: walls of the next tile do not count | III DE | [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch) | reached a closed island early; patched | **fixed on ui10/solid** | main.js:590 solidsNear, 603 wallAhead (only the tile he stands on) | Within 3 m of a tile's edge test the neighbour too. | S | P2 |

### B · Companions, foes and people on their way

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| B1 | Someone the mission needs stands still for ever | V Online, SA DE, VI | [O: GTA Trilogy update 1.03 notes](https://support.rockstargames.com/articles/jRwZeYiabxjqQAEWbHxz4/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-03-playstation-5-playstation-4-xbox-series-x-s-xbox-one-pc), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | "get stuck near the end of the mission"; blockers patched first | **fixed on ui10/solid** | game/systems.js:613 walkTo, 632; mission robot: 208 of 208 pass | The way through walls (A6) keeps missions moving. When A6 is fixed, keep a last resort: after 15 s with no progress and out of sight, set him at his goal. | S | P1 |
| B2 | A friend dies by himself and the mission fails | San Andreas, V | [P: missions that rely on others](https://www.sportskeeda.com/gta/5-gta-san-andreas-missions-cj-rely-npcs) | "stands around and keeps taking bullets" | safe | game/systems.js:588 (foes strike only the hero); 52 missions fail on a death, none by foes' own blows | A friend is hurt only by a mission's own event. | – | – |
| B3 | Riders pass through walls | III, SA | [W: glitches in GTA III](https://gta.wiki/w/Glitches_in_GTA_III), [W: glitches in San Andreas](https://gta.wiki/w/Glitches_in_GTA_San_Andreas) | cars through barriers | **present** | ui8/combat tactics.js:418 go (no test at all) | Test with mountBlocked; turn away early. | S | P3 |
| B4 | People walk into the river and on along its bed | San Andreas, III DE | [D: Obbe Vermeij on people walking into the water](https://www.gamesradar.com/games/grand-theft-auto/gta-san-andreas-tech-lead-busts-a-widely-believed-myth-says-the-suicidal-pedestrians-are-simply-unaware-of-the-water-between-them-and-their-destination), [O: GTA Trilogy update 1.04 notes](https://support.rockstargames.com/articles/6e6MeU5TnW1dGWUtFPBUa7/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-04-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch-pc) | a myth for 20 years: "simply unaware of the water" | **fixed on ui10/solid** | game/game.js:703 moveToward, 732 stepClear (no water test) | Stop at 0.5 m of water; the town walkers already do (townlife.js standOk). | S | P1 |
| B5 | The last foe is far off and never comes | III DE | [O: GTA Trilogy update 1.04 notes](https://support.rockstargames.com/articles/6e6MeU5TnW1dGWUtFPBUa7/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-04-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch-pc) | kills not counted; patched | **fixed on ui10/solid** | game/systems.js:203 (only over 150 m), 586 (moves only within 60 m) | A foe 60 to 150 m away just stands. After 20 s without a foe within 40 m bring the nearest one on. | S | P1 |

### C · Blows, aim and targets

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| C1 | The blow or lock takes a bystander, not the foe | GTA III, VC, SA | [P: did we really put up with GTA (aiming)](https://www.gamesradar.com/did-we-really-put-up-with-gta-when-it-sucked-like-this/7) | "easily the most regularly irritating flaw" of the series | **present** | game/player/melee.js:157, 170 (nearest first, foe or not) | Sort foes before others; strike a bystander only when no foe is in reach. He also loses Dharma and gets the watch on him for it. 13 missions fail when a bystander is hurt. | S | P3 |
| C2 | The lock takes someone behind a wall | GTA III, VC | [P: did we really put up with GTA (aiming)](https://www.gamesradar.com/did-we-really-put-up-with-gta-when-it-sucked-like-this/7) | shot at the wrong man, killed meanwhile | **present** | game/player/melee.js:44 ranked; game/player/bow.js:36 best | Neither looks for a wall. Ask game.lineOfSight for the first few. | S | P3 |
| C3 | Blows and arrows go through walls | V Online | [O: GTA V update 1.12 notes](https://support.rockstargames.com/articles/4Y5yT501BiOkkGG2UzVhZF/gtav-title-update-1-12-notes), [P: Trilogy update and the Caligula's softlock](https://www.gtaboom.com/New_GTA_Trilogy_Update_on_the_Way_Following_Major_Patch) | killed inside locked houses; patched | **present** | game/player/melee.js:157; game/systems.js:588; game/player/heat.js:312; ui8/combat tactics.js:460, 636 (arrows end only at the ground) | Test one line at chest height before any blow counts; stop foes' arrows at walls. | S | P3 |
| C4 | Foes see the player through walls | GTA V | [F: police helicopters in GTA V](https://www.gtplanet.net/forum/threads/do-cops-have-in-gta5.323013), [F: GTA V police and the wanted level](https://steamcommunity.com/app/3240220/discussions/0/592893945278662135) | "at all times they will know where you are" | **present** | ui8/combat tactics.js:234 (distance only) | Add the line of sight; keep "heard a fight" as its own reason. | S | P3 |
| C5 | The watch feels him through a wall | GTA V | [F: GTA V police and the wanted level](https://steamcommunity.com/app/3240220/discussions/0/592893945278662135) | same complaint | **present** | game/player/heat.js:336 (under 2.5 m always sees) | Ask the line of sight at every distance. | S | P3 |
| C6 | A foe who will not fall | III, VC, SA | [W: glitches in GTA V](https://gta.wiki/w/Glitches_in_GTA_V) | the "invincible officer" | **at risk** | game/systems.js:547 (one body stands for several men and stands up with full health at once) | He looks unbeaten. Let him fall and fetch the next man in from the side. | M | P3 |
| C7 | Shots nobody can avoid | GTA V | [F: police helicopters in GTA V](https://www.gtplanet.net/forum/threads/do-cops-have-in-gta5.323013) | "unfair aiming accuracy" from helicopters | safe | ui8/combat tactics.js:377 (arrows are real, 26 m/s, warned 0.8 to 1.6 s, the shield stops them) | – | – | – |
| C8 | A man seized or choked stays frozen if the player is stopped meanwhile | GTA V, IV | [W: glitches in GTA V](https://gta.wiki/w/Glitches_in_GTA_V), [W: glitches in GTA IV](https://gta.wiki/w/Glitches_in_GTA_IV) | frozen with scissors at his head; stuck buying food | **at risk** | game/player/acts.js:315 startTakedown; no end on death or a failed mission | End the hold on MissionFailed, PlayerDied and a blow taken (heldDown and busy off). Being moved elsewhere already ends it (`3e9872c`). | S | P3 |

### D · Missions and checkpoints

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| D1 | No next mission appears, or its marker is missing | GTA V | [O: no further missions showing up in GTA V](https://support.rockstargames.com/articles/2anfBi4NMr3QqtUMeum51b/what-to-do-if-no-further-missions-are-showing-up-in-gtav-story-mode) | an own support page; players believed the save was broken | safe | ui9/progress progress.js (repairs a missing flag, marker, offer); dev alone: at risk | Watched once a second in free play. Merge ui9/progress. | – | – |
| D2 | A soft lock: nothing more can be done in the mission | SA DE, V | [P: Trilogy update and the Caligula's softlock](https://www.gtaboom.com/New_GTA_Trilogy_Update_on_the_Way_Following_Major_Patch), [O: GTA Trilogy update 1.03 notes](https://support.rockstargames.com/articles/jRwZeYiabxjqQAEWbHxz4/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-03-playstation-5-playstation-4-xbox-series-x-s-xbox-one-pc) | "fail on purpose, reload" was the official way out | safe | ui9/progress progress_ui.js (pause menu: "Stuck? Retry part") | Any mission can be tried again from its part. | – | – |
| D3 | A bad state is written into the save and the mission can never be won | San Andreas | [P: cheating too much could break San Andreas](https://kotaku.com/cheating-too-much-could-break-gta-san-andreas-1833858662), [W: Pedestrian riot glitch (Madd Dogg)](https://atrociousgameplay.miraheze.org/wiki/Pedestrian_Riot_Glitch_(Grand_Theft_Auto:_San_Andreas)) | "lose their entire run" | safe | game/mission.js:1074 restoreTo; no cheats; ui9/progress test_progress plays the whole chain | Mission people are made fresh from the checkpoint. | – | – |
| D4 | A mission can be started twice, or passed by starting another | GTA III | [W: glitches in GTA III](https://gta.wiki/w/Glitches_in_GTA_III), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | "dupe and fail"; in VI one appeared twice and could not end | safe | game/mission.js:966 (one at a time); game/campaign.js:78 | – | – | – |
| D5 | The same person stands there twice after a restart | VC DE | [O: GTA Trilogy update 1.03 notes](https://support.rockstargames.com/articles/jRwZeYiabxjqQAEWbHxz4/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-03-playstation-5-playstation-4-xbox-series-x-s-xbox-one-pc) | Lance doubled; patched | safe | game/game.js:590, 615; game/mission.js:1077 | Old bodies go before the checkpoint's come. | – | – |
| D6 | No checkpoint: one mistake costs the whole mission | GTA IV | [P: GTA IV vs. Saints Row, missions](https://www.shamusyoung.com/twentysidedtale/?p=2622), [P: Three Leaf Clover has no checkpoint](https://www.thegamer.com/gta4-three-leaf-clover-bank-heist-mission/), [P: critical reception of GTA IV](https://gamedeveloper.com/game-platforms/critical-reception-rockstar-s-i-grand-theft-auto-iv-i-) | "a complete waste of time" | safe | 198 of 208 missions have two or more, or only two parts; the ten others are side work of three or four short parts | – | – | – |
| D7 | After a failure the player must drive back | III to IV | [P: GTA IV vs. Saints Row, missions](https://www.shamusyoung.com/twentysidedtale/?p=2622), [P: did we really put up with GTA (driving back)](https://www.gamesradar.com/did-we-really-put-up-with-gta-when-it-sucked-like-this/6), [P: GTA IV review, page 3](https://gamesradar.com/grand-theft-auto-iv-10/3) | "gets really tiring really quickly" | fixed now | game/player/placed.js; game/game.js:1007 | Retry puts him back at the checkpoint. But on a horse or a chariot he was pulled back to where he had failed. `3e9872c` | – | test_openworld 1 |
| D8 | Skipping the drive does not work | III to IV | [P: did we really put up with GTA (driving back)](https://www.gamesradar.com/did-we-really-put-up-with-gta-when-it-sucked-like-this/6) | trip skip was praised | fixed now | game/game.js:631 travel | Travel from the saddle said "Travelled" and left him where he was. `3e9872c` | – | test_openworld 1 |
| D9 | Too far from the one he follows: failed without a word | San Andreas | [W: Snail Trail](https://strategywiki.org/wiki/Grand_Theft_Auto:_San_Andreas/Snail_Trail), [P: annoying things GTA VI should avoid](https://www.sportskeeda.com/gta/5-annoying-things-gta-5-avoided-gta-6) | "minor deviations instantly trigger Mission Failed" | fixed now | game/mission.js:699 | Ten silent seconds, then the fail. Now a warning with the seconds left. All 67 leave-the-area fails had one already. `ce81ccf` | – | test_openworld 9b |
| D10 | Fails with no reason given | GTA V | [P: annoying things GTA VI should avoid](https://www.sportskeeda.com/gta/5-annoying-things-gta-5-avoided-gta-6) | – | safe | game/mission_card.js:105 (reason, one tip, Retry, Restart, Skip, Quit) | – | – | – |
| D11 | A difficulty spike stops the story | SA, VC | [P: the train mission](https://www.gamesradar.com/the-infamous-gta-san-andreas-train-mission-has-a-simple-solution), [P: the mission so bad Rockstar had to fix it](https://kotaku.com/the-gta-san-andreas-mission-so-bad-rockstar-had-to-fix-1832289758), [P: Demolition Man](https://kotaku.com/the-10-worst-missions-from-the-classic-gta-trilogy-1846992324/5) | "players hate the most"; later ports gave more time and fuel | safe | Skip after two fails in 188 of 208 missions; Easy / Normal / Hard on ui8/combat | – | – | – |
| D12 | A partner decides if you win (Big Smoke's aim) | San Andreas | [P: the train mission](https://www.gamesradar.com/the-infamous-gta-san-andreas-train-mission-has-a-simple-solution) | became a joke for 20 years | safe | No objective waits for a friend's blow: only the hero's own count (game/mission.js, Defeat) | – | – | – |
| D13 | The mission's vehicle is not where he is | SA DE, V | [O: GTA Trilogy update 1.04 notes](https://support.rockstargames.com/articles/6e6MeU5TnW1dGWUtFPBUa7/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-04-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch-pc), [O: GTA V update 1.38 notes](https://support.rockstargames.com/articles/4tqCrAL0xg81W6Ie00Kfx3/gtav-title-update-1-38-notes-ps4-xbox-one-pc) | vehicles gone when he moved off; spawned without them; patched | fixed now | game/player/mount.js:172 | A mission chariot took him back to where he had left the last one, up to kilometres off; and one that loaded late boarded him after the mission had ended. `7a3fe36` | – | test_openworld 3 |
| D14 | Back from a save or Retry the horse he rode is gone | San Andreas | [W: glitches in San Andreas](https://gta.wiki/w/Glitches_in_GTA_San_Andreas) | "the last driven car vanishing" after a restart, never fixed | **at risk** | ui/session.js:75 snapshot (no mount in the save) | Save whether he rode, and what; on load and Retry stand it beside him. | S | P4 |
| D15 | Missions people cannot find because of the hour or the hero | GTA V | [O: no further missions showing up in GTA V](https://support.rockstargames.com/articles/2anfBi4NMr3QqtUMeum51b/what-to-do-if-no-further-missions-are-showing-up-in-gtav-story-mode) | "some players haven't realised" | safe | game/campaign.js:81 (the hour moves on by itself); the chain ignores the hour | – | – | – |

### E · Calls, letters and errands

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| E1 | Calls in the middle of a fight or a chase | GTA IV, Online | [P: GTA IV, minigames and misery](https://www.pcgamer.com/games/grand-theft-auto/any-remake-of-gta-4-must-preserve-its-minigames-and-misery), [P: most annoying characters (calls)](https://sportskeeda.com/gta/5-annoying-characters-gta-series-far) | "at the worst possible moment"; some made players fail | safe | ui/patra.js:140 quiet, 145 fighting; letters wait | – | – | – |
| E2 | Letters come in a row | GTA V Online | [P: most annoying characters (calls)](https://sportskeeda.com/gta/5-annoying-characters-gta-series-far) | Rockstar cut the number and added "decline" | **at risk** | ui/patra.js:26 (6 s between two) | Several letters can fall due at one time (a new chapter). One each 3 minutes; the first of a chapter at once. | S | P5 |
| E3 | Everything wants the player at once | GTA IV | [P: GTA IV, minigames and misery](https://www.pcgamer.com/games/grand-theft-auto/any-remake-of-gta-4-must-preserve-its-minigames-and-misery) | broke the flow of the story | **at risk** | game/encounters.js:135, campaign.js:290, echoes.js, tales.js, patra.js: each its own clock | One shared clock: no two offers within 60 s, none in the first 60 s after a mission. | M | P5 |

### F · The watch (police)

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| F1 | Police out of thin air | GTA IV, V | [P: police spawn inside the player's car](https://screenrant.com/gta-online-heist-police-spawning-inside-players-car/), [F: GTA V police and the wanted level](https://steamcommunity.com/app/3240220/discussions/0/592893945278662135), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | "spawned just to come see your 2 stars"; even inside the player's car | fixed now | game/player/heat.js:235 spawnSpot; game/encounters.js:250 | After ten tries they could appear before his eyes. Now never in plain sight. `79bfaeb` | – | test_openworld 7 |
| F2 | They always know where you are | GTA V | [F: GTA V police and the wanted level](https://steamcommunity.com/app/3240220/discussions/0/592893945278662135), [F: police helicopters in GTA V](https://www.gtplanet.net/forum/threads/do-cops-have-in-gta5.323013) | "at all times" | safe | game/player/heat.js:183 (they go to where they last saw him), 305 | – | – | – |
| F3 | Wanted again at once after getting away | GTA V | [F: GTA V police and the wanted level](https://steamcommunity.com/app/3240220/discussions/0/592893945278662135) | "not enough time passed" | safe | game/player/heat.js:347 clear (they walk off); only a new deed or the same look in a hot place | – | – | – |
| F4 | Wanted for a deed nobody saw, or for a bump | V, VI | [P: GTA V police need tweaking](https://www.gtaboom.com/gta-5s-police-could-use-some-tweaking-28a3), [P: fans on the police of GTA VI](https://www.avclub.com/grand-theft-auto-6-difficulty-police) | "it is too hard to be a jerk" | safe | game/player/heat_witness.js; townlife.js bumps (no crime) | – | – | – |
| F5 | A policeman as fast as a car | GTA III, VC | [D: the Vice City super cop explained](https://www.pcgamer.com/games/grand-theft-auto/gta-vice-city-speedrunner-gets-ultra-copped-98-minutes-in-and-then-a-former-rockstar-dev-explained-the-panic-code-that-caused-it) | a 98-minute record run lost | safe | game/player/heat.js:34 (3.4 to 4.5 m/s, tied to time, not frames); hero runs 6.6 | – | – | – |

### G · Appearing and vanishing

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| G1 | Look away and the street is another one | III, VC, SA | [P: simulated traffic](https://www.shamusyoung.com/twentysidedtale/?p=26762), [D: how GTA III to San Andreas handled traffic](https://mein-mmo.de/en/there-are-so-many-cars-in-gta-that-rockstar-needs-a-trick-to-manage-the-traffic,1191346) | cars erased "just outside your field of view" | safe | game/townlife.js (the same people all day, with homes and errands) | – | – | – |
| G2 | Townsfolk vanish or appear in plain view at dusk and dawn | Online, VI | [W: glitches in GTA Online](https://gta.wiki/w/Glitches_in_GTA_Online), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | "appear and disappear out of thin air" | **present** | game/townlife.js:416 (gone at 20 m), 419 comeOut, 423 (jump home) | Wait until he is out of the picture or behind a house; fade at a door. | S | P5 |
| G3 | Mission people vanish the moment the mission ends | VI, SA | [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s), [W: glitches in San Andreas](https://gta.wiki/w/Glitches_in_GTA_San_Andreas) | "disappearing in front of the player" | **present** | game/mission.js:1117; game/game.js:351, 615 | Keep them until out of the picture; let them walk off. | M | P5 |
| G4 | A person's body comes late | SA iOS, VI | [O: San Andreas iOS 2.2.21 notes](https://support.rockstargames.com/articles/7Msm1cKFKDc883qmhQBNDs/grand-theft-auto-san-andreas-mobile-title-update-2-2-21-notes-ios), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | "appearing abruptly instead of fading in"; patched | **at risk** | game/game.js:297, 335 (a name and no body until the model is in) | Ask for the models of the next stage early; no name, talk or blow before the body is there; fade in. | S | P5 |
| G5 | The same face again and again | III to V | [P: pedestrians in the series](https://sportskeeda.com/gta/5-features-associated-pedestrians-gta-series), [W: glitches in GTA IV](https://gta.wiki/w/Glitches_in_GTA_IV) | "clumping"; people "clone themselves" | **at risk** | game/systems.js:105 specFor (few built bodies) | Never the same body twice within 15 m; change cloth, height, hair. More bodies later. | M | P5 |
| G6 | Other people's horses are taken away in sight | III, SA | [W: glitches in San Andreas](https://gta.wiki/w/Glitches_in_GTA_San_Andreas), [O: GTA Trilogy update 1.04 notes](https://support.rockstargames.com/articles/6e6MeU5TnW1dGWUtFPBUa7/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-04-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch-pc) | parked cars gone; patched | **at risk** | game/player/rides.js:267 (over 170 m, seen or not) | Only when out of the picture. | S | P5 |

### H · Physics

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| H1 | A thing throws the player or his car into the sky | GTA IV, V | [P: GTA IV swing set](https://www.gamesradar.com/games/grand-theft-auto/weve-been-waiting-so-long-for-gta-6-that-someone-just-found-another-gta-4-swingset-glitch-after-18-years/) | funny, but it kills | does not apply | no physics engine: bodies move only by the game's own steps | – | – | – |
| H2 | The rules change with the frame rate | SA, IV, V | [O: GTA IV patch 8 notes](https://support.rockstargames.com/articles/4DH92vTMXDygNI5nFQGoy6/grand-theft-auto-iv-patch-8-title-update-notes-pc-only), [P: GTA IV last mission](https://www.purexbox.com/news/2020/11/gta_4s_final_mission_is_ridiculously_difficult_to_beat_on_xbox_series_x), [O: GTA V update 1.70 notes](https://support.rockstargames.com/articles/2Bg4OssFDYK9cgg0CBChnU/gtav-title-update-1-70-notes-ps5-ps4-xbox-series-x-s-xbox-one-pc) | the last mission of GTA IV "impossible" over 60 frames | **at risk** | everything runs on time; left: A13, and game/player/social.js:350, 354 (0.15 a frame) | Use the time in both turns. | S | P7 |
| H3 | Beaten, and then nobody can hurt him | Online | [O: GTA V update 1.15 notes](https://support.rockstargames.com/articles/4jOnjPDgdqluodorxPGeOs/gtav-title-update-1-15-notes), [P: god mode in GTA Online](https://www.dexerto.com/gaming/gta-online-god-mode-cheat-problem-players-furious-1669047/) | invincible players; patched many times | fixed now | game/player/faint.js; game/systems.js:649 | After a lost fight on the road his strength stayed at 0 for good and blows did nothing. Now he gets up with 30. `22b844f` | – | test_openworld 8 |

### I · Animation

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| I1 | Frozen in a pose | IV, V | [W: glitches in GTA V](https://gta.wiki/w/Glitches_in_GTA_V), [W: glitches in GTA IV](https://gta.wiki/w/Glitches_in_GTA_IV) | "continues forever"; reload was the only way out | safe | game/player/acts.js:204 (any move, jump or button ends it); social.js:326 (a menu closes at 4 m) | See C8 for the man held. | – | – |
| I2 | A weapon in the hand while swimming | SA DE | [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch) | patched | safe | game/player/hero.js:345 (put away, shield hidden) | – | – | – |
| I3 | A grey dummy in place of a person | Trilogy | [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch) | models not moving in scenes; patched | **at risk** | game/game.js:346 (a brown capsule when no model loads) | Try once more, then another built body; never the capsule in play. | S | P7 |

### J · Horses and chariots

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| J1 | The own vehicle disappears, or is there twice | GTA V, SA | [P: GTA V vanishing vehicles](https://www.gamespot.com/articles/rockstar-working-on-fix-for-gtav-vanishing-vehicle-bug/1100-6414843), [W: glitches in San Andreas](https://gta.wiki/w/Glitches_in_GTA_San_Andreas) | "no way to recover a car"; Rockstar told players not to use garages | fixed now | game/player/mount.js:114, 140 | Two quick whistles made two horses; a horse left 250 m behind was replaced and stood there for ever. `0b1b6b5` | – | test_openworld 2 |
| J2 | Cannot get on unless standing still | SA DE | [O: GTA Trilogy update 1.04 notes](https://support.rockstargames.com/articles/6e6MeU5TnW1dGWUtFPBUa7/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-04-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch-pc) | patched | safe | game/player/hero.js:195 (only the distance counts) | – | – | – |
| J3 | A called vehicle drives through houses | III, SA | [W: glitches in GTA III](https://gta.wiki/w/Glitches_in_GTA_III), [W: glitches in San Andreas](https://gta.wiki/w/Glitches_in_GTA_San_Andreas) | cars in walls | fixed now | game/player/mount.js:300 | `b7fc88d` | – | test_openworld 5 |
| J4 | A called horse goes through trees and people, or pops up before him | III, SA | [W: glitches in GTA III](https://gta.wiki/w/Glitches_in_GTA_III), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | vehicles "appearing suddenly" | **present** | game/player/mount.js:318 come (walls only; then set 5 m in front of him) | Test trunks and people; when blocked set it out of the picture. | S | P6 |
| J5 | Turning on the spot swings the team through walls and people | III, VI | [W: glitches in GTA III](https://gta.wiki/w/Glitches_in_GTA_III), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | clipping into each other; patched | **present** | game/player/mount.js:259 (the turn is not tested) | Test the front and the back after the turn; refuse the part that hits. | S | P6 |
| J6 | Beams and low roofs cut through the rider | VI | [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | clipping; patched | **at risk** | main.js:603 (rays at 0.75 and 1.4 m; a rider is 2.5 m high) | A third ray at 2.3 m when mounted. | S | P6 |
| J7 | Drivers swerve into the player | GTA V, Online | [P: NPCs' aggressive driving](https://sportskeeda.com/gta/news-gta-online-fans-frustrated-npcs-aggressive-driving-skills) | "actively try to ram into them" | safe | game/player/rides.js:333 (carters and riders stop and call out); townlife.js:523 (people step aside) | – | – | – |

### K · Water and climbing

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| K1 | Falls in the water and is dead | GTA III, VC | [P: Tommy still cannot swim](https://www.pushsquare.com/news/2021/11/no-tommy-vercetti-still-cant-swim-in-gta-vice-city-on-ps5-ps4) | 20 years of jokes; swimming asked for | safe | game/player/moves.js:126 (he swims; no drowning) | – | – | – |
| K2 | Taken for swimming while he stands on a deck | SA DE | [O: GTA Trilogy update 1.04 notes](https://support.rockstargames.com/articles/6e6MeU5TnW1dGWUtFPBUa7/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-04-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch-pc) | water collision in a park; patched | **fixed on ui10/solid** | game/player/moves.js:103, 126 (looks at the river bed only) | On a deck, a ferry or a moat bridge over deep water he would sink through. Compare the floor with the water. | S | P2 |
| K3 | Ladders kill | GTA V | [P: the worst ladders](https://www.pcgamer.com/the-best-and-absolute-worst-ladders-in-pc-gaming/) | "die getting onto a ladder, getting off a ladder" | safe | game/curio.js:291 (one press, a fixed way up); no fall damage | – | – | – |

### L · Camera

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| L1 | The aim or scene camera is inside a wall | Trilogy, VI | [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | patched | fixed now | game/camclear.js; game/game.js:1240 | The follow camera was safe (main.js:763). `c4020c1` | – | test_openworld 6 |
| L2 | In a narrow place the hero's own back fills the picture | SA DE | [O: GTA Trilogy update 1.03 notes](https://support.rockstargames.com/articles/jRwZeYiabxjqQAEWbHxz4/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-03-playstation-5-playstation-4-xbox-series-x-s-xbox-one-pc) | "CJ's face could block the camera"; patched | **present** | main.js:773 (down to 0.6 m behind him) | Fade or hide him under 0.9 m; lift the camera a little. | S | P6 |
| L3 | The camera swings back behind the vehicle by itself, with no way to turn it off | GTA IV, V, VC DE | [F: the camera is too slow (GTA IV)](https://gtaforums.com/topic/341831-camera-is-way-to-slow-in-tracking-vehicle/), [F: GTA V, the camera swings back by itself](https://steamcommunity.com/app/271590/discussions/0/611703999972682423/) | asked for since 2008; players wrote their own fix | **present** | game/player/view.js:28 (after 1.6 s) | A setting: On / Slow / Off. | S | P6 |
| L4 | The camera goes under the water | VI, Trilogy | [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s), [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch) | "disconnecting from the player"; patched | **present** | main.js:784 (ground height only) | Keep it 0.2 m over the water too. | S | P6 |

### M · Saves

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| M1 | The save is broken and there is no way back | III, VC, V | [O: GTA III corrupted save](https://support.rockstargames.com/en-US/articles/7jizMVGXg8VpVwGWCTnZ9B/grand-theft-auto-3-gta-3-ps2-save-game-will-not-load-corrupted-save-game), [P: the Vice City ice cream factory save](https://www.looper.com/864753/the-bug-that-almost-ruined-grand-theft-auto-vice-city/), [O: no further missions showing up in GTA V](https://support.rockstargames.com/articles/2anfBi4NMr3QqtUMeum51b/what-to-do-if-no-further-missions-are-showing-up-in-gtav-story-mode) | years of play lost; "corrupted saves cannot be repaired" | **present** | ui/ui.js:823 (says "broken" and stops); saves.js:44 writes a .bak nobody reads | Try the .bak, then the next newest save, and say which one was opened. | S | P4 |
| M2 | It says it saved, and it did not | Online, VI | [O: loss of GTA Online characters, cars, rank](https://support.rockstargames.com/articles/p6IBHaAKjf4WTRlkPSrfA/loss-of-gta-online-characters-cars-rank-items-apartments), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | lost cash, items, characters | **present** | ui/ui.js:905 (shows "Saving" also when it failed) | On false: a clear line and "Free some space"; try again in a minute. | S | P4 |
| M3 | A load goes wrong and the broken game is then saved over the good ones | VC, V | [P: the Vice City ice cream factory save](https://www.looper.com/864753/the-bug-that-almost-ruined-grand-theft-auto-vice-city/), [O: no further missions showing up in GTA V](https://support.rockstargames.com/articles/2anfBi4NMr3QqtUMeum51b/what-to-do-if-no-further-missions-are-showing-up-in-gtav-story-mode) | – | **present** | ui/ui.js:803 (an error is written down, play starts, autosaves go on) | After a failed load go back to the title; no autosave until a load or a new game is whole. | S | P4 |
| M4 | The old save is taken for the new one | Online, V | [O: loss of GTA Online characters, cars, rank](https://support.rockstargames.com/articles/p6IBHaAKjf4WTRlkPSrfA/loss-of-gta-online-characters-cars-rank-items-apartments) | "far behind their story progress" | **at risk** | ui/saves.js:69 (by the clock of the device) | A changed clock picks an old save. Add a running number to each save; show chapter and play time. | S | P4 |
| M5 | After a load he, or his car, stands inside something | San Andreas | [W: glitches in San Andreas](https://gta.wiki/w/Glitches_in_GTA_San_Andreas) | "the car will be inside the lamp post" | **fixed on ui10/solid** | main.js:973 placeKm (the exact spot, untested) | After a load ask the free spot within 2 m (with A11). | S | P2 |
| M6 | The app is removed or the browser cleared: all is gone | SA iOS, Online | [F: progress lost after the app was removed](https://discussions-jp-prz.apple.com/thread/251998653), [P: GTA$500,000 after the launch problems](https://www.gamespot.com/articles/rockstar-to-give-gta-online-players-500-000-after-technical-hiccups/1100-6415533/) | "lost all progress" | **present** | ui/saves.js (this device only) | Save to a file and open from a file; later the Sabha server or a cloud. | M | P4 |
| M7 | A crash in free play costs an hour | SA iOS | [F: San Andreas](https://apps.apple.com/us/app/id763692274) | a finished mission had to be played again | **at risk** | ui/ui.js:917 (after missions, choices and side work only; the closed app is covered by resume.js) | Also every 5 minutes of quiet free play. | S | P4 |
| M8 | An update breaks old saves | GTA V | [O: no further missions showing up in GTA V](https://support.rockstargames.com/articles/2anfBi4NMr3QqtUMeum51b/what-to-do-if-no-further-missions-are-showing-up-in-gtav-story-mode) | "sometimes after a Title Update" | **at risk** | ui/saves.js:6 (a version is written, never read) | Read it; one step for each version; keep one save of each kind in the tests. | S | P4 |

### N · Screen, map and route

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| N1 | No map, or the route is wrong or missing | III, V, VI | [O: lack of in-game map in GTA III](https://support.rockstargames.com/articles/1fFkT735dys8pMIwvk3Q74/lack-of-in-game-map-in-gta-iii), [P: two things GTA V still gets wrong](https://kotaku.com/two-important-things-gta-v-is-still-getting-wrong-1405642943), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | lost in the dark; the route line patched in VI | safe | ui/map.js; ui/radar.js:27; ui9/world | – | – | – |
| N2 | The route goes through walls or closed ways | IV, V | [W: GPS](https://gta.fandom.com/wiki/GPS) | "closed roads are not taken into account" | **at risk** | ui/radar.js:85 (no way found: a straight line) | Draw it dashed and to the nearest reachable place; say "no road". | S | P7 |
| N4 | Text too small | GTA IV, V | [P: fonts in console games are too small](https://www.gamepressure.com/editorials/fonts-in-console-games-are-definitely-too-small/zc156) | "never completed it" | safe | ui/access.js (Large text), doc 11 | – | – | – |
| N5 | Collectibles with no count or help | IV, V | [P: the main issue with GTA V collectibles](https://sportskeeda.com/gta/what-s-main-issue-gta-5-collectibles) | a whole map for one small reward | safe | ui/kirti_ui.js; game/curio.js (a reward every nine) | – | – | – |
| N6 | Left-over test keys and parts of other versions | Trilogy | [P: the Trilogy's launch](https://www.tomsguide.com/news/gta-trilogy-suffers-the-worst-launch-since-cyberpunk-2077) | "unfinished" | fixed now | main.js:532 | One key made him fly through walls at 56 km/h, others took the camera. Now only with the debug view. `ee334d4` | – | test_openworld 10 |

### O · Speed, loading and long play

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| O1 | Minutes of loading | GTA Online | [P: a fan fixes GTA Online loading](https://www.tomshardware.com/news/gta-online-load-time-fix) | 6 minutes, cut to under 2 by a fan | safe | main.js:290 (start tile first, the rest behind the title); test_speed.mjs holds the line | – | – | – |
| O2 | Slower and slower the longer you play | GTA V | [F: GTA V slower the longer you play](https://steamcommunity.com/app/271590/discussions/0/611703999964848676) | "it got worse the longer they played" | **present** | world.js:544 (a tile once loaded stays for good); game/game.js:663 (the hero's track grows for ever) | Drop tiles over 2 km away; keep the last 300 steps of the track. | M | P7 |
| O3 | Buildings pop in while riding fast | GTA V PS3 | [P: GTA V pop-in on PS3](https://gameinformer.com/b/news/archive/2013/09/19/report-digital-version-of-gta-v-shown-to-perform-worse-than-retail-copy--.aspx), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | a skyscraper came and went | safe | main.js:801 stream (the ring of tiles round him, 1 km ahead); a gallop is 12 m/s | – | – | – |
| O4 | Black screen, no way on | V, Online, VI | [O: GTA V update 1.61 notes](https://support.rockstargames.com/articles/5aud9bTiQluHnVEP6x7YRp/gtav-title-update-1-61-notes-ps4-ps5-xbox-one-xbox-series-x-s-pc), [O: GTA V update 1.38 notes](https://support.rockstargames.com/articles/4tqCrAL0xg81W6Ie00Kfx3/gtav-title-update-1-38-notes-ps4-xbox-one-pc), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | the most patched bug of all | safe | game/game.js:1014 fadeThen (always lifts); ui/ui.js:803; main.js loadRest | – | – | – |
| O5 | Crashes and bad speed at the start on PC and phones | IV, SA Android, Trilogy | [P: GTA IV PC launch](https://www.neowin.net/news/pc-launch-of-gtaiv-plagued-with-performance-issues), [P: San Andreas on Android](https://www.phonearena.com/news/GTA-San-Andreas-has-a-bumpy-launch-on-Android_id50588), [P: the Trilogy's launch](https://www.tomsguide.com/news/gta-trilogy-suffers-the-worst-launch-since-cyberpunk-2077) | 1,700 one-star reviews; refunds | safe | render/quality.js, thermal.js (steps by GPU, heat and frame time) | – | – | – |
| O6 | An update makes it slower | GTA V | [P: a GTA V update hurts performance](https://www.pcgamer.com/gta-5s-latest-update-reportedly-degrades-performance) | – | safe | test_speed.mjs with a stored baseline | – | – | – |

### P · Phones and controllers

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| P1 | He walks or runs by himself | VC, SA | [O: character moves by himself in Vice City](https://support.rockstargames.com/articles/4wAsI3KMRFDO4a9glaQQBJ/character-randomly-moving-around-in-gta-vc) | Rockstar: unplug the unused controller | fixed now | ui/controls.js:399 (a call with a finger on the stick) | He ran on and the stick was dead. `ab50ad2` | – | test_openworld 7 |
| P2 | An unused, worn controller moves him | VC | [O: character moves by himself in Vice City](https://support.rockstargames.com/articles/4wAsI3KMRFDO4a9glaQQBJ/character-randomly-moving-around-in-gta-vc) | same page | **at risk** | ui/ui.js:1099 (the first controller always counts, 0.2 dead zone) | Only a controller that pressed a button lately; dead zone 0.25; let go when another device is used. | S | P7 |
| P3 | Touch controls make missions impossible | SA mobile | [F: San Andreas](https://apps.apple.com/us/app/id763692274), [O: San Andreas mobile update notes](https://support.rockstargames.com/articles/KlYrReNNBKJIkCUhUb0bR/grand-theft-auto-san-andreas-mobile-title-update-notes-android-and-ios) | "I cannot do any 4 of the missions" | safe | ui/controls.js (buttons by what he does), touch_editor.js, aim assist; every mission is tested by touch | – | – | – |

### Q · Playing together (branch ui9/multi)

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| Q1 | Cheats: speed, teleport, money | GTA Online | [O: BattlEye FAQ](https://support.rockstargames.com/articles/1nenwhZlVrJY6CTFeSS2Fx/grand-theft-auto-battl-eye-faq), [P: accounts wiped](https://pcgamer.com/rockstar-surprises-players-who-exploited-a-gta-online-glitch-by-wiping-their-accounts-completely), [P: god mode in GTA Online](https://www.dexerto.com/gaming/gta-online-god-mode-cheat-problem-players-furious-1669047/) | "getting out of hand"; accounts wiped | safe | server/sabha/room.js:93 state, 130 strike, 429 pay (the server decides) | – | – | – |
| Q2 | Nobody can hurt the cheater | GTA Online | [P: god mode in GTA Online](https://www.dexerto.com/gaming/gta-online-god-mode-cheat-problem-players-furious-1669047/), [O: GTA V update 1.15 notes](https://support.rockstargames.com/articles/4jOnjPDgdqluodorxPGeOs/gtav-title-update-1-15-notes) | "permanently off-radar god mode" | **at risk** | server/sabha/room.js:172, 532 (the page says "I block", for ever and free) | Give the block a breath on the server; no blow while blocking. | S | P8 |
| Q3 | Killed again and again for nothing | GTA Online | [P: passive mode](https://www.gtaboom.com/GTA_Online%27s_Passive_System_Might_Need_Tweaks) | "they'll just find someone else to harass" | safe | server/sabha/room.js:138 (blows count only in a bout both accepted; none in the Sabha) | – | – | – |
| Q4 | Pestered: no way to send someone away | GTA Online | [P: passive mode](https://www.gtaboom.com/GTA_Online%27s_Passive_System_Might_Need_Tweaks) | players hide in invite-only rooms | **at risk** | server/sabha/room.js:192 (a challenge every moment); no mute, no vote | 30 s between two challenges to the same player; "Do not disturb"; the room's maker or a vote can send one out. | S | P8 |
| Q5 | The host leaves and all are stuck | GTA V | [O: GTA V update 1.64 notes](https://support.rockstargames.com/articles/2CxAWnvruYhrsrUE3RvkYm/gtav-title-update-1-64-notes-ps5-ps4-xbox-series-x-s-xbox-one-pc), [O: GTA V update 1.72 notes](https://support.rockstargames.com/articles/0ExWSr9Bvq5Putzsn5w54/gtav-title-update-1-72-notes-ps5-ps4-xbox-series-x-or-s-xbox-one-pc-enhanced) | stuck in lobbies; patched for years | safe | server/sabha/server.js (no host: the room is on the server) | – | – | – |
| Q6 | The line drops and everything is lost | GTA Online | [O: heist progress will be reset](https://support.rockstargames.com/articles/1VSGf6FVCkRRHPnjt1FPRH/progress-will-be-reset-message-in-gta-online-the-doomsday-heist), [P: GTA$500,000 after the launch problems](https://www.gamespot.com/articles/rockstar-to-give-gta-online-players-500-000-after-technical-hiccups/1100-6415533/) | heist progress reset; characters gone | **present** | ui9/multi sabha_play.js:85 (a word, and out); room.js:47 (purse and wins deleted) | Keep the place for 2 minutes with a secret token; join again by itself; put him back in his team. | M | P8 |
| Q7 | One leaves and the others wait | GTA Online | [O: GTA V update 1.61 notes](https://support.rockstargames.com/articles/5aud9bTiQluHnVEP6x7YRp/gtav-title-update-1-61-notes-ps4-ps5-xbox-one-xbox-series-x-s-pc), [O: GTA V update 1.64 notes](https://support.rockstargames.com/articles/2CxAWnvruYhrsrUE3RvkYm/gtav-title-update-1-64-notes-ps5-ps4-xbox-series-x-s-xbox-one-pc) | – | **present** | server/sabha/room.js:47 (after a leaver nobody asks whether the race is over) | In remove() do what quitContest does. | S | P8 |
| Q8 | Blows through walls between players | GTA Online | [O: GTA V update 1.12 notes](https://support.rockstargames.com/articles/4Y5yT501BiOkkGG2UzVhZF/gtav-title-update-1-12-notes) | killed in their own house; patched | **at risk** | server/sabha/room.js:130 (no walls on the server) | Give the server the town's wall boxes, or refuse a blow when both pages report a wall. | M | P8 |

### R · Stealth and rigid rules

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| R1 | Forced stealth that feels unfair | San Andreas | [P: worst forced stealth](https://gamingbolt.com/15-worst-forced-stealth-sections-in-video-games/15), [D: Vermeij on the stealth of San Andreas](https://www.gamesradar.com/games/grand-theft-auto/gta-san-andreas-devs-regretted-adding-stealth-rockstar-veteran-says-we-ended-up-stretching-ourselves-too-thin/) | the makers "regretted adding" it | safe | game/game.js:827 watcherSees (a cone, a line of sight, a meter to fill), 805 postGuards; two fails and Skip | – | – | – |
| R2 | Must eat or starve | San Andreas | [P: most annoying things in San Andreas](https://sportskeeda.com/gta/10-annoying-things-gta-san-andreas) | a player who forgets can die | does not apply | no hunger in the game | – | – | – |

### S · Found in our own code on the way (no GTA source claimed)

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| E4 | Punished for riding past | ours | – | – | **present** | game/campaign.js:318 (−1 Dharma after 180 s, even when he never saw them) | Only when he came within 40 m and they called to him. | S | P5 |
| F6 | A witness who is stuck still reaches the watch | ours | – | – | **at risk** | game/player/heat_witness.js:241 | After three blocked tries he "arrives". Let him give up instead, unless he is within 15 m. | S | P5 |
| F7 | Seized while riding: he stays where he was | ours | – | – | fixed now | game/player/heat.js:376 | `3e9872c` | – | test_openworld 1 |
| I4 | Thrown far when the map's centre moves | ours | – | – | **fixed on ui10/solid** | game/player/hero.js:180 shift (a vault, a seat and a hold keep the old numbers) | Shift moves.action and acts.busy too. | S | P2 |
| N3 | Names on top of each other, on the fallen, or the same twice | ours | – | – | **fixed on ui10/solid** | game/game.js:1403 updateTags; 1169 nearestTalkable (also offers "Talk" to a man on the ground) | No name on the fallen; one name when two overlap; a number or a trade when two share a name; no talk with a foe or the fallen. | S | P1 |

---

## 4 · Fixed on this branch

| commit | what was wrong | how it showed |
|---|---|---|
| `3e9872c` | Put somewhere while mounted, he was pulled back to his horse or chariot | "Travel" from the saddle said "Travelled" and nothing moved; Retry in a chariot mission began where he had failed; let go by the watch, he was still at the place |
| `0b1b6b5` | More than one own horse or chariot | two quick whistles; or a whistle over 250 m from the horse (the old one stood in the world for good) |
| `7a3fe36` | A mission's chariot took him to where he had left the last one | step off a chariot, go far, start a chariot mission; also a late load put him on it after the mission had ended |
| `9ba8efb` | Off the horse into a tree, a wall or a man | get off beside a trunk: he could not take a step |
| `b7fc88d` | A called chariot drove through houses | hold the whistle with a house between |
| `c4020c1` | Aim camera and scene camera in the wall behind | draw the bow with his back to a wall |
| `79bfaeb` | The watch and chance meetings could appear before his eyes | when ten hidden places in a row were no good |
| `ab50ad2` | He ran on by himself after a call on the phone | switch the app with a finger on the stick; then no stick at all |
| `22b844f` | Beaten on the road, his strength stayed at 0 and nobody could hurt him | lose the fight with the raiders |
| `650b9f3` | Thrown stones flew through houses | throw at a wall |
| `ee334d4` | Review keys worked for players | press ` : he flies through walls at 56 km/h |
| `ce81ccf` | Left the one he follows too far behind: failed with no warning | any tail or escort with a distance limit |

## 4b · Fixed on `ui10/solid` (packages P1 and P2)

The owner's picture of 22 December (ch02, the two grooms: the hero in a groom, a fallen man through his legs and against the wall, two names on each other, "Talk" on a man to knock down) started this branch. One module keeps bodies apart for every mission and system: `game/solid.js`, with the list of bodies in `game/solid_bodies.js` and the tests' overlap detector in `game/solid_probe.js`. `?solid=0` turns it all off (the game as it was), which is how the "before" numbers are taken.

Checks: `preview/test_solid_rules.mjs` runs the detector and the separation in node on a small world with walls, a trunk and a cart (51 checks, two seconds). `preview/test_solid.mjs` plays the real town in a browser; which of its parts have been run is said in the branch's report.

| id | what was done | where | checked by |
|---|---|---|---|
| A1 | Overlapping bodies are eased apart last each frame (hero, mission people, walkers, mounts, animals within 26 m), never through a wall, a trunk or a prop; a body put somewhere (spawn, teleport, cutscene end, get-off) is checked and moved to the nearest free spot; men fighting the hero keep 1.05 m from him and 0.85 m from each other | solid.js step, clearAt, safeSpot | rules: grooms, brawls, placing, crowd; test_solid: grooms, town, brawl, place, missions |
| A2 | A falling body is turned (and its feet slid) until head to feet is clear of walls, trunks and people, lifted onto the ground, tilted with the slope, and held: it no longer turns to face the hero. People are eased round it | solid.js lie, lieClear, rise | rules: grooms, brawls (also in a 2.4 m lane) |
| A3 | Only a step that takes him nearer to the person, trunk or prop he touches is refused; a man on the ground does not stop him | main.js bumpInto(p, from); game.js bump(p, from); moves.js stepOne | test_solid: hero |
| A5 | People stand on a plinth or step up to 0.65 m over the bare ground, as the hero does | game.js ground | detector: "feet under ground" |
| A6, B1 | Held up for 2 s, a person asks the radar's walk grid for a way round and walks it; straight on only out of sight (over 40 m) or after 18 s; out of sight with no way for 13 s he is set at his goal's free spot | game/detour.js; systems.js step | not yet checked by a test of its own |
| A8 | The two unchecked side steps are off; the separation's own move tests the wall at three heights and tries along it | game.js updateNpcs; systems.js keepNear; solid.js ease | rules: "a man walked at another by a wall" |
| A9 | Partly: he catches up on a free spot behind the hero; it is still a jump | systems.js keepNear | – |
| A11, M5 | The free-spot finder also asks for walls at three heights, trunks, props and people; a save put back uses it | main.js freeSpot, placeKm | rules: placing; test_solid: hero (300 asks) |
| A12 | Every frame the hero is eased out of any wall nearer than his shoulder (rays at three heights, eight ways round) | solid.js unpress | rules: "walking along a wall, leaning into it" |
| A13 | A long step is cut into pieces of 0.3 m, each tested | moves.js stepMove | test_solid: hero |
| A14 | No vault when its landing is in a wall, a trunk, a prop or a person | moves.js landClear | – |
| A15 | Carts, stalls, wells, troughs and straw heaps stop the hero (the list horses used); people are kept out of trunks and the big props | main.js bumpInto; mountcollide.js solidHit; solid.js trunkAt | test_solid: hero |
| A16 | Within 3 m of a tile's edge the next tile's walls count | main.js wallAhead | – |
| B4 | Water over 0.5 m deep stops a walking person | game.js stepClear | – |
| B5 | A fighting foe comes from up to 160 m | systems.js npcTask | – |
| I4 | The origin's shift moves a vault's ends and a seat's spot | hero.js shift | – |
| K2 | A floor at the water's height or over it under his feet: he stands, he does not swim | moves.js depthUnder | – |
| N3 | No name over a fallen man; two people of one name within 25 m are numbered ("Ashvapala 1", "Ashvapala 2"); a name that would lie on another is lifted over it or hidden; no "Talk" on a man who lies there, fights or flees | game.js updateTags, nearestTalkable; ui/label_declutter.js | rules: names; test_solid: grooms, labels |

Also done here, from the pictures of the merged mission branches: foes that a fight brings near from far off stand on an arc, each on his own place (systems.js, the "brought to 20 m" rule: they all came to one spot); a companion who walks with the hero steps out of the line between the camera and the hero (solid.js step 2b: his head and spear filled the picture), and the detector reports a standing person in that line as `camera/person in the way`; a mission's chariot or cart is stood on open ground (game.js spawnProp); a body found in the body of a wall is put out of it (solid.js unpress); the follow camera stops just before a wall that is nearer than 0.6 m behind the hero instead of 0.6 m back inside it (main.js updateCamera).

Deliberate contact that stays (solid_bodies.js `EXEMPT`): the hero on his horse or chariot, a chariot's passengers, a townsman on his own horse or cart, the swing into the saddle, the hold of a takedown, a chariot and its team, a person sitting on a seat, a keeper in his stall.

Later on the same branch, from pictures of the full page:

- A fallen man is checked by his real bones a few times a second: an end that lies in a wall slides him back out (`game/solid.js` lie). In a lane 2.3 m wide the worst case went from 25 cm for 6 s to 5 cm for 0.15 s.
- The standing copy of a chariot the hero has driven stays away for the rest of the mission (`game/prop_looks.js` hideDriven): it came back on the spot of his own chariot, two in one.
- A race rival's chariot is a body of its own for the detector (`game/solid_bodies.js`). **Still open:** rivals are timed along the course and drive through trees beside it, and at the start through the hero's chariot.
- The rider sits 6 cm higher (`game/player/mount.js` seat).
- An act of touch that the story asks for (`n.contact` of `game/acting.js`) is on the list of deliberate contact (`EXEMPT.touch`).
- **Still open:** a townsman's cart that stands with its pole in a wall; a follower of the test robot, which walks through houses.
- A man knocked back does not end at a wall's face (`game/player/melee.js` knock asks `solid.clearAt`); a fallen man's feet come off the wall before he is laid, and both his sides are checked along him (`game/solid.js` offWall, lieClear). The lane case is 0 now, with no allowance for the fall.
- A race that names no vehicle drives the mission's own chariot (`game/systems.js` missionCar): the hero drove a second one of his own on the spot of the standing one (the first charge, 142 s).
- The step out of the line of fire (`game/accident.js` clearLine) goes only onto a free place: the other side, else he stays.
- The elephant and the herds of the open land are bodies for the step and the detector (`game/solid_bodies.js`); the walls of the land's places count for the step (`game/solid.js` collider). The detector does not yet measure the land's walls.
- A foe comes from 60 to 160 m only for a defeat objective (`game/systems.js`): a test's bandit followed the hero across the map.

## 5 · Searched, but no source found

Left out of the list, as asked, because no search gave a page for them: basketball and gym glitches; getting in at the wrong door in GTA IV; "sticky" cover in GTA IV; ragdoll on GTA V's stairs; Chop the dog stuck; slow motion that stays; motion sickness in GTA; a dead body's legs through a wall as such (A2 rests on the wiki's note on stiff bodies and on patch notes for bodies in beds); police seeing through walls as a proven rule (players say so, no developer does).

The last two rounds of searching (stealth, tailing, escort, collectibles, text size, long play, stuck input, mobile notes, bans, traffic) gave more examples of kinds already here and three new kinds (P1/P2 a hero who walks by himself, D9 silent distance fails, O2 slower with time). The last round gave none.


## 6 · Sources


**Rockstar**

- [Rockstar: GTA V update 1.15 notes](https://support.rockstargames.com/articles/4jOnjPDgdqluodorxPGeOs/gtav-title-update-1-15-notes)
- [Rockstar: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s)
- [Rockstar: GTA Trilogy update 1.04 notes](https://support.rockstargames.com/articles/6e6MeU5TnW1dGWUtFPBUa7/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-04-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch-pc)
- [Rockstar: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch)
- [Rockstar: GTA Trilogy update 1.03 notes](https://support.rockstargames.com/articles/jRwZeYiabxjqQAEWbHxz4/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-03-playstation-5-playstation-4-xbox-series-x-s-xbox-one-pc)
- [Rockstar: GTA V update 1.43 notes](https://support.rockstargames.com/articles/1pWpozxm5YGosarsRoJGN6/gtav-title-update-1-43-notes-ps4-xbox-one-pc)
- [Rockstar: GTA V update 1.54 notes](https://support.rockstargames.com/articles/7a5MsGMCeLTCp3ek6LEWrA/gtav-title-update-1-54-notes-ps4-xbox-one-pc)
- [Rockstar: GTA V update 1.38 notes](https://support.rockstargames.com/articles/4tqCrAL0xg81W6Ie00Kfx3/gtav-title-update-1-38-notes-ps4-xbox-one-pc)
- [Rockstar: GTA V update 1.31 notes](https://support.rockstargames.com/articles/41mykE7EnAzNZSOYiJFnB4/gtav-title-update-1-31-notes-ps4-xbox-one-pc)
- [Rockstar: GTA IV patch 8 notes](https://support.rockstargames.com/articles/4DH92vTMXDygNI5nFQGoy6/grand-theft-auto-iv-patch-8-title-update-notes-pc-only)
- [Rockstar: GTA V update 1.70 notes](https://support.rockstargames.com/articles/2Bg4OssFDYK9cgg0CBChnU/gtav-title-update-1-70-notes-ps5-ps4-xbox-series-x-s-xbox-one-pc)
- [Rockstar: GTA V update 1.12 notes](https://support.rockstargames.com/articles/4Y5yT501BiOkkGG2UzVhZF/gtav-title-update-1-12-notes)
- [Rockstar: no further missions showing up in GTA V](https://support.rockstargames.com/articles/2anfBi4NMr3QqtUMeum51b/what-to-do-if-no-further-missions-are-showing-up-in-gtav-story-mode)
- [Rockstar: San Andreas iOS 2.2.21 notes](https://support.rockstargames.com/articles/7Msm1cKFKDc883qmhQBNDs/grand-theft-auto-san-andreas-mobile-title-update-2-2-21-notes-ios)
- [Rockstar: GTA III corrupted save](https://support.rockstargames.com/en-US/articles/7jizMVGXg8VpVwGWCTnZ9B/grand-theft-auto-3-gta-3-ps2-save-game-will-not-load-corrupted-save-game)
- [Rockstar: loss of GTA Online characters, cars, rank](https://support.rockstargames.com/articles/p6IBHaAKjf4WTRlkPSrfA/loss-of-gta-online-characters-cars-rank-items-apartments)
- [Rockstar: lack of in-game map in GTA III](https://support.rockstargames.com/articles/1fFkT735dys8pMIwvk3Q74/lack-of-in-game-map-in-gta-iii)
- [Rockstar: GTA V update 1.61 notes](https://support.rockstargames.com/articles/5aud9bTiQluHnVEP6x7YRp/gtav-title-update-1-61-notes-ps4-ps5-xbox-one-xbox-series-x-s-pc)
- [Rockstar: character moves by himself in Vice City](https://support.rockstargames.com/articles/4wAsI3KMRFDO4a9glaQQBJ/character-randomly-moving-around-in-gta-vc)
- [Rockstar: San Andreas mobile update notes](https://support.rockstargames.com/articles/KlYrReNNBKJIkCUhUb0bR/grand-theft-auto-san-andreas-mobile-title-update-notes-android-and-ios)
- [Rockstar: BattlEye FAQ](https://support.rockstargames.com/articles/1nenwhZlVrJY6CTFeSS2Fx/grand-theft-auto-battl-eye-faq)
- [Rockstar: GTA V update 1.64 notes](https://support.rockstargames.com/articles/2CxAWnvruYhrsrUE3RvkYm/gtav-title-update-1-64-notes-ps5-ps4-xbox-series-x-s-xbox-one-pc)
- [Rockstar: GTA V update 1.72 notes](https://support.rockstargames.com/articles/0ExWSr9Bvq5Putzsn5w54/gtav-title-update-1-72-notes-ps5-ps4-xbox-series-x-or-s-xbox-one-pc-enhanced)
- [Rockstar: heist progress will be reset](https://support.rockstargames.com/articles/1VSGf6FVCkRRHPnjt1FPRH/progress-will-be-reset-message-in-gta-online-the-doomsday-heist)

**Developers**

- [GamesRadar: Obbe Vermeij on people walking into the water](https://www.gamesradar.com/games/grand-theft-auto/gta-san-andreas-tech-lead-busts-a-widely-believed-myth-says-the-suicidal-pedestrians-are-simply-unaware-of-the-water-between-them-and-their-destination)
- [PC Gamer: the Vice City super cop explained](https://www.pcgamer.com/games/grand-theft-auto/gta-vice-city-speedrunner-gets-ultra-copped-98-minutes-in-and-then-a-former-rockstar-dev-explained-the-panic-code-that-caused-it)
- [Mein-MMO: how GTA III to San Andreas handled traffic](https://mein-mmo.de/en/there-are-so-many-cars-in-gta-that-rockstar-needs-a-trick-to-manage-the-traffic,1191346)
- [GamesRadar: Vermeij on the stealth of San Andreas](https://www.gamesradar.com/games/grand-theft-auto/gta-san-andreas-devs-regretted-adding-stealth-rockstar-veteran-says-we-ended-up-stretching-ourselves-too-thin/)

**Wikis**

- [GTA Wiki: ragdoll physics](https://gta.wiki/w/Ragdoll_Physics)
- [GTA Wiki (Fandom): glitches, Blue Hell](https://gta.fandom.com/wiki/Glitches)
- [GTA Wiki: glitches in GTA III](https://gta.wiki/w/Glitches_in_GTA_III)
- [GTA Wiki: glitches in GTA IV](https://gta.wiki/w/Glitches_in_GTA_IV)
- [GTA Wiki: glitches in San Andreas](https://gta.wiki/w/Glitches_in_GTA_San_Andreas)
- [GTA Wiki: glitches in GTA V](https://gta.wiki/w/Glitches_in_GTA_V)
- [Pedestrian riot glitch (Madd Dogg)](https://atrociousgameplay.miraheze.org/wiki/Pedestrian_Riot_Glitch_(Grand_Theft_Auto:_San_Andreas))
- [StrategyWiki: Snail Trail](https://strategywiki.org/wiki/Grand_Theft_Auto:_San_Andreas/Snail_Trail)
- [GTA Wiki: glitches in GTA Online](https://gta.wiki/w/Glitches_in_GTA_Online)
- [GTA Wiki (Fandom): GPS](https://gta.fandom.com/wiki/GPS)

**Press**

- [Tom's Guide: the Trilogy's launch](https://www.tomsguide.com/news/gta-trilogy-suffers-the-worst-launch-since-cyberpunk-2077)
- [Sportskeeda: missions that rely on others](https://www.sportskeeda.com/gta/5-gta-san-andreas-missions-cj-rely-npcs)
- [GamesRadar: did we really put up with GTA (aiming)](https://www.gamesradar.com/did-we-really-put-up-with-gta-when-it-sucked-like-this/7)
- [GTA BOOM: Trilogy update and the Caligula's softlock](https://www.gtaboom.com/New_GTA_Trilogy_Update_on_the_Way_Following_Major_Patch)
- [Kotaku: cheating too much could break San Andreas](https://kotaku.com/cheating-too-much-could-break-gta-san-andreas-1833858662)
- [Shamus Young: GTA IV vs. Saints Row, missions](https://www.shamusyoung.com/twentysidedtale/?p=2622)
- [TheGamer: Three Leaf Clover has no checkpoint](https://www.thegamer.com/gta4-three-leaf-clover-bank-heist-mission/)
- [Game Developer: critical reception of GTA IV](https://gamedeveloper.com/game-platforms/critical-reception-rockstar-s-i-grand-theft-auto-iv-i-)
- [GamesRadar: did we really put up with GTA (driving back)](https://www.gamesradar.com/did-we-really-put-up-with-gta-when-it-sucked-like-this/6)
- [GamesRadar: GTA IV review, page 3](https://gamesradar.com/grand-theft-auto-iv-10/3)
- [Sportskeeda: annoying things GTA VI should avoid](https://www.sportskeeda.com/gta/5-annoying-things-gta-5-avoided-gta-6)
- [GamesRadar: the train mission](https://www.gamesradar.com/the-infamous-gta-san-andreas-train-mission-has-a-simple-solution)
- [Kotaku: the mission so bad Rockstar had to fix it](https://kotaku.com/the-gta-san-andreas-mission-so-bad-rockstar-had-to-fix-1832289758)
- [Kotaku: Demolition Man](https://kotaku.com/the-10-worst-missions-from-the-classic-gta-trilogy-1846992324/5)
- [PC Gamer: GTA IV, minigames and misery](https://www.pcgamer.com/games/grand-theft-auto/any-remake-of-gta-4-must-preserve-its-minigames-and-misery)
- [Sportskeeda: most annoying characters (calls)](https://sportskeeda.com/gta/5-annoying-characters-gta-series-far)
- [Screen Rant: police spawn inside the player's car](https://screenrant.com/gta-online-heist-police-spawning-inside-players-car/)
- [GTA BOOM: GTA V police need tweaking](https://www.gtaboom.com/gta-5s-police-could-use-some-tweaking-28a3)
- [AV Club: fans on the police of GTA VI](https://www.avclub.com/grand-theft-auto-6-difficulty-police)
- [Shamus Young: simulated traffic](https://www.shamusyoung.com/twentysidedtale/?p=26762)
- [Sportskeeda: pedestrians in the series](https://sportskeeda.com/gta/5-features-associated-pedestrians-gta-series)
- [GamesRadar: GTA IV swing set](https://www.gamesradar.com/games/grand-theft-auto/weve-been-waiting-so-long-for-gta-6-that-someone-just-found-another-gta-4-swingset-glitch-after-18-years/)
- [Pure Xbox: GTA IV last mission](https://www.purexbox.com/news/2020/11/gta_4s_final_mission_is_ridiculously_difficult_to_beat_on_xbox_series_x)
- [Dexerto: god mode in GTA Online](https://www.dexerto.com/gaming/gta-online-god-mode-cheat-problem-players-furious-1669047/)
- [GameSpot: GTA V vanishing vehicles](https://www.gamespot.com/articles/rockstar-working-on-fix-for-gtav-vanishing-vehicle-bug/1100-6414843)
- [Sportskeeda: NPCs' aggressive driving](https://sportskeeda.com/gta/news-gta-online-fans-frustrated-npcs-aggressive-driving-skills)
- [Push Square: Tommy still cannot swim](https://www.pushsquare.com/news/2021/11/no-tommy-vercetti-still-cant-swim-in-gta-vice-city-on-ps5-ps4)
- [PC Gamer: the worst ladders](https://www.pcgamer.com/the-best-and-absolute-worst-ladders-in-pc-gaming/)
- [Looper: the Vice City ice cream factory save](https://www.looper.com/864753/the-bug-that-almost-ruined-grand-theft-auto-vice-city/)
- [GameSpot: GTA$500,000 after the launch problems](https://www.gamespot.com/articles/rockstar-to-give-gta-online-players-500-000-after-technical-hiccups/1100-6415533/)
- [Kotaku: two things GTA V still gets wrong](https://kotaku.com/two-important-things-gta-v-is-still-getting-wrong-1405642943)
- [Gamepressure: fonts in console games are too small](https://www.gamepressure.com/editorials/fonts-in-console-games-are-definitely-too-small/zc156)
- [Sportskeeda: the main issue with GTA V collectibles](https://sportskeeda.com/gta/what-s-main-issue-gta-5-collectibles)
- [Tom's Hardware: a fan fixes GTA Online loading](https://www.tomshardware.com/news/gta-online-load-time-fix)
- [Game Informer: GTA V pop-in on PS3](https://gameinformer.com/b/news/archive/2013/09/19/report-digital-version-of-gta-v-shown-to-perform-worse-than-retail-copy--.aspx)
- [Neowin: GTA IV PC launch](https://www.neowin.net/news/pc-launch-of-gtaiv-plagued-with-performance-issues)
- [PhoneArena: San Andreas on Android](https://www.phonearena.com/news/GTA-San-Andreas-has-a-bumpy-launch-on-Android_id50588)
- [PC Gamer: a GTA V update hurts performance](https://www.pcgamer.com/gta-5s-latest-update-reportedly-degrades-performance)
- [PC Gamer: accounts wiped](https://pcgamer.com/rockstar-surprises-players-who-exploited-a-gta-online-glitch-by-wiping-their-accounts-completely)
- [GTA BOOM: passive mode](https://www.gtaboom.com/GTA_Online%27s_Passive_System_Might_Need_Tweaks)
- [GamingBolt: worst forced stealth](https://gamingbolt.com/15-worst-forced-stealth-sections-in-video-games/15)
- [Sportskeeda: most annoying things in San Andreas](https://sportskeeda.com/gta/10-annoying-things-gta-san-andreas)

**Players**

- [GTPlanet: police helicopters in GTA V](https://www.gtplanet.net/forum/threads/do-cops-have-in-gta5.323013)
- [Steam: GTA V police and the wanted level](https://steamcommunity.com/app/3240220/discussions/0/592893945278662135)
- [GTAForums: the camera is too slow (GTA IV)](https://gtaforums.com/topic/341831-camera-is-way-to-slow-in-tracking-vehicle/)
- [Steam: GTA V, the camera swings back by itself](https://steamcommunity.com/app/271590/discussions/0/611703999972682423/)
- [Apple community: progress lost after the app was removed](https://discussions-jp-prz.apple.com/thread/251998653)
- [App Store reviews: San Andreas](https://apps.apple.com/us/app/id763692274)
- [Steam: GTA V slower the longer you play](https://steamcommunity.com/app/271590/discussions/0/611703999964848676)
