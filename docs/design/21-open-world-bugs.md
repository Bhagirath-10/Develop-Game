# 21 · Open-world bugs: what players of GTA met, and what our game does

The owner asks that our game does not repeat the bugs and frustrations of GTA III, Vice City, San Andreas, IV, V and GTA Online. This is the list, each with a source, what our code does today, and the work left, split so that several agents can take it at once. A few entries come from GTA VI's first patch notes (December 2026), marked VI.

First checked on 22 December 2026 against `dev` (3491cc3) by reading the code. Every status was gone through again on 23 December on `int/1` = f827dc13, which holds every branch named here unless a line says otherwise. The "where" of a problem in section 3 is where it was found in the first reading. For the safe ones the named mechanism was looked up again in the merged code; numbers of missions in them are from the first reading. Paths are under `preview/src/`.

| status | meaning | count |
|---|---|---|
| fixed | in the game, with a check named; what is proven of it and what waits for the big run stands in `22-gate-audit.md` | 91 |
| red | A1: its check failed on 23 December, see `22-gate-audit.md` | 1 |
| after the APK | S14, S15, S16: small, known, left on purpose | 3 |
| safe | the code rules it out, for the reason given in section 3 | 40 |
| does not apply | our game has no such system | 3 |
| all | | 138 |

(Counted again row by row on 24 December. Before that three ids stood twice: the second S11, S12 and S13 are now S15, S16 and S17. In the table of section 0 two more ids stood twice, and those two problems were not counted: they are now S18 and S19, and stand in `22-gate-audit.md`.)

**How sure are the sources?** Web search worked; opening pages did not: the session's network blocks every host we tried (support.rockstargames.com, gta.wiki, kotaku.com, gamesradar.com, tvtropes.org, bit-tech.net, nee.lv). So each claim rests on the search tool's extract of the page, and quotes are approximate. The letter before a source says what it is: **O** Rockstar itself (patch notes, support pages), **D** a developer of the games, **W** a fan wiki, **P** the press, **F** a player's own words. O and D confirm a fault; P and F are opinion. "Our status" and "the fix" are our own reading of our own code.

The checks: `test_openworld.mjs` (node, 36 of 36), `test_solid_rules.mjs` (node, 57 of 57), the server's tests (node, 89 of 89), `test_roofs`, `test_ground` and `test_landmarks` all ran on this branch on 23 December. The browser tests of the other branches ran on GitHub, each on the state of its own branch; the full test of the joined game (run int7) had not finished when this was written.

---

## 0 · Still open

| rank | id | problem | what is left | check | who (proposal) |
|---|---|---|---|---|---|
| 2 | A1 | People stand inside each other, or walk through the player | solid.js step, clearAt, safeSpot are in; followers keep a row (systems.js followSpot: ch13 was two hired men on one spot), mission people cannot cross a wall's face in a step (solid.js crossWall). Left, in the mission robot's run of 23 December: ch07 and ch10 clean; ch11 two touches of 0.1 s (the robot sets the hero's chariot down at the ford chief and at the tribute cart); ch17 eight touches of 7 to 17 cm for 0.2 to 0.8 s (Vidura and Krishna walk behind the robot, which goes straight through houses, and brush a trough, a cow, a dog). Stopping a companion dead at such a gap was tried and left out: he would stay behind at a gap he slips through now in a tenth of a second | GitHub, run d21miss (23 December), those four missions; run solid8 before it: 6 of 28; the town, the grooms and the placing pass | ch10: written on ui8/missions_b (53de3c70); ch11 to ch17: ui8/missions_c with ui10/solid |
| 3 | A2 | The fallen lie through walls, through feet, stiff or half in the ground | **fixed**: solid.js lie, lieClear; with no room he lies propped against the wall (lieRoom), a man knocked through a wall's face falls on his own side (crossWall), a fighter inside a post comes out (outOfThin) | GitHub, run d21brawl (23 December): by a wall 6 men down, in the 2.4 m lane 3: no body in a body or a wall, no fallen man in or over the ground; pictures looked at | ui10/solid |
| 9 | A6 | People walk through a house when they cannot get round it | **fixed**: ways.js, ways_tile.js, nav.js: a way planned round the walls, felt out of yards and lanes, with 0.3 m to both sides; no step through a wall in the picture (game.js stepClear). The palace's hall was a closed box, its stair too high: doorways.js | test_doc21.mjs WALK: 121 people sent from place to place on the real tiles, none through a wall; test_reach.mjs: every place of the missions is reached on foot | int/walls (works on the same ways) |
| 11 | A9 | A companion jumps to the player in plain sight, or is left behind | **fixed**: systems.js keepNear: past 14 m he is set down (8 m behind the hero, behind the lens) only while neither he nor that spot is in the picture (headway.js seen), else he runs 1.6 times as fast; past 45 m he is set down in any case | test_solid.mjs follow, test_ways.mjs (a companion beside the edge of the picture). 25 Dec: the old proof asked nothing, the companion stood 105 degrees beside the picture; ways.js set him on 4 m only 3 degrees beside its edge, now not within 9 degrees | ui10/solid |
| 20 | C2 | The lock takes someone behind a wall | **fixed**: melee.js behindWall, bow.js best; sight.js: a ray that meets something at once (it starts inside or under it, a low eave over a man by a house) is not asked, the other end is (3563d419): with the open foe at 9 m nothing was locked there, every way read as blocked | test_combat "doc 21 C2", part walls, on the computer (23 December): the open foe at 9 m is taken, not the one behind the wall at 5 m | ui8/combat: written, its GitHub run is waiting |
| 37 | B5 | The last foe is far off and never comes | **fixed** (fce37a48): tactics.js tick: in a mission's fight with no foe engaged for 10 s (the hero not sneaking) the nearest is told of him and comes, from up to 160 m (a foe further than 160 m from the hero gives up) | test_combat "doc 21 B5": ch17's bandits 100 m off, the hero waiting: one came in 39 game s (wanted: 45); local, phone: passes | ui8/combat |
| 60 | S4 | A race's rivals drive through the trees beside the course and through the hero's chariot at the start | **fixed**: ways.js: rivals keep off walls, trees, chariots and each other | test_ways.mjs part 6 | int/walls: written (8478bac5), not joined |
| 61 | S5 | A townsman's cart stands with its pole in a wall | **fixed**: solid.js parkClear: a standing horse or cart with an end through a wall of a built tile is moved along its own length until both ends are clear, one of them a few times a second. Not covered: the walls of the wide land's places, a cart that is being driven | test_solid_rules.mjs; in the page (23 December): a townsman's cart set with its pole 1 m in a wall is backed 1.2 m, both ends clear; picture looked at | ui10/solid |
| 62 | S6 | A way made before a town's walls are there is kept | **fixed**: game/autopilot_walk.js corner, game/ways.js clear: made anew when a town's walls come in, and a long look goes along the ground in pieces. The team was sent 600 m straight at the wall of Varanavata, 30 m beside its gate | in the page on GitHub (23 December): the mule car's road won in five runs of six (the sixth stopped at the storehouse, S8) | story |
| 63 | S7 | A runner starts so far ahead that he is lost at once; a kept chariot closes the way to the mission's own | **fixed**: game/systems.js headStart: at most half the losing distance ahead, and at a man's pace when the player is on foot; game/settled.js aside: the kept chariot is led aside as the scene begins | test_chase.mjs; test_put_down.mjs | story |
| 64 | S8 | The ways and the gold line do not know the walls of a story's own place | **fixed**: game/nav.js dress, game/ways_tile.js, game/scene_places.js ensure, game/systems.js putOnRoad: the same rounds that stop the hero are marked when a place is set up and taken out when it goes (under a millisecond); a cut road sets the place up first, and looks for its goal again when the town is in. The way led through a wall at the arena, the dice hall, the stables and Vidura's landing. The royal storehouse stood in a closed court of the built town and was moved 44 m north, open to the street. Left: places with walls outside the built towns | test_set_ways.mjs; test_cut_roads.mjs | story |
| 65 | S9 | Houses stand whole in a story's place after a long jump | **repaired by reading, never seen**: land/land.js clearTile kept the tile's place over several frames, and the map's middle can move in between; now it is asked anew for each piece. A jump of 2.5 km away and back in the moment the tile came in cleared the yard with the old line too, so the fault was not reproduced | none | story |
| 66 | S10 | Outside the built towns the ways do not know the walls of a story's own place | **fixed** (24 December): scene_places.js puts what stands in such a place into world.rooms, where the planner of the wide land already looks for the rooms. Of 29 places without a room plan 10 were wrong, now none; no way got twice as long. A place is known only while it is built, near the hero. Before, counted on 23 December from 8 sides, 40 m out: 26 places with walls, named in 35 missions; (!) marks the 13 where a way leads through a wall from at least one side. The worst two: loc_kampilya_well and loc_kampilya_market, five sides of eight each. loc_doab_relay (!): ch03_word_to_hastinapura, ch08_the_lame_relay_horse, ch08_word_from_anga, ch13_prep_fresh_horses; loc_ekachakra (!): ch04_the_cart_for_baka; loc_ekalavya_ground (!): ch01_ekalavya; loc_ganga_grama_s (!): ch05_the_kings_camp; loc_indraprastha (!): ch06_measuring_the_city, ch06_race_of_the_new_city, ch07_gifts_for_the_hall, ch07_timber_for_the_hall, ch08_the_tribute_column, ch10_the_invitation, ch18_the_caravan_from_dwaraka; loc_ip_moat (!): ch06_measuring_the_city, ch06_race_of_the_new_city, ch08_the_treasure_home, ch09_the_tribute_count; loc_ip_race_line (!): ch06_race_of_the_new_city; loc_kampilya_market (!): ch03_karnas_charge, ch03_the_second_assault, ch05_a_stall_in_the_market, ch05_fodder_at_kampilya, ch05_the_potters_guests; loc_kampilya_well (!): ch03_karnas_charge, ch03_the_second_assault, ch05_a_stall_in_the_market, ch05_the_potters_guests; loc_kings_camp_kampilya (!): ch05_fodder_at_kampilya, ch05_the_bow_contest, ch05_the_kings_camp; loc_kings_camp_well (!): ch05_fodder_at_kampilya, ch05_the_kings_camp; loc_kuru_camp_kampilya (!): ch05_fodder_at_kampilya, ch05_karna_at_the_bow; loc_potter_house (!): ch05_the_potters_guests, ch05_word_of_the_bride, ch08_the_treasure_home; loc_archery_range_p: ch05_the_bow_contest; loc_doab_waystation: ch03_march_of_the_levy, ch07_the_freed_kings, side_re_wounded_traveller; loc_field_east_gate: ch05_fodder_at_kampilya, ch05_the_bow_contest; loc_ganga_bank: ch05_the_kings_camp; loc_ip_ferry: ch06_picket_at_the_fire, ch06_prep_dugouts_for_the_nagas, ch13_deed_envoys_road, ch13_deed_envoys_road_scout, ch13_sanjayas_embassy_k, ch13_the_envoys_road_k; loc_kampilya_ferry: ch05_a_stall_in_the_market, ch05_the_kings_camp, ch05_word_of_the_bride, ch07_the_freed_kings; loc_kampilya_steps: ch05_a_stall_in_the_market, ch05_the_kings_camp, ch05_the_potters_guests, ch05_word_of_the_bride; loc_kampilya_streets: ch03_karnas_charge, ch03_the_second_assault, ch05_a_stall_in_the_market; loc_khandava_edge: ch06_measuring_the_city, ch06_picket_at_the_fire, ch09_the_tribute_count; loc_khandava_firebreak: ch06_picket_at_the_fire; loc_levy_camp: ch03_karnas_charge, ch03_march_of_the_levy, ch03_the_new_border, ch03_the_second_assault, ch03_word_to_hastinapura; loc_naga_village: ch06_warn_the_naga_village; loc_settlers_grama: ch06_picket_at_the_fire, ch06_warn_the_naga_village, ch08_the_tribute_column | test_set_ways_land.mjs, test_walk_places.mjs | story |
| 67 | S11 | The gold line from far away runs through a town's houses | **fixed**: ui/radar.js overLand, game/ways_land.js overTiles: until 1.2 km before the goal the road's line was drawn as it is; now what of it lies on a built town goes through its streets. Before: 14 of 37 lines ran through walls. Every search ends: with a way, one to beside the goal, or none ("No road" and the straight line), after 2 s of work at the latest. Two more faults on the eight towns, both fixed: the first point of the town's way was left out (another line than the one looked at), and a town's only gate on that side may lie outside the planner's window of 1.5 km (then the player's line looks once more in 3 km) | test_reach.mjs (from far away into every tile); test_line_ends.mjs | story |
| 68 | S12 | A town's houses come in round one who drives fast, and he stands in a yard without a way out | **fixed**: game/walled_in.js: in the moment the walls of his tile come in, and only then, he is set on the nearest open ground in a short dark, with his horse or team and who follows him. Seen on GitHub (the mule car in Varanavata, "No road"), where the game runs ten times faster than the clock; on a phone it needs a very slow load | test_line_ends.mjs, part D | story |
| 69 | S13 | With his body against a wall he counts as shut in: no gold line, no way for a companion, until he steps away | **fixed**: game/ways_tile.js exit, game/ways.js leave: the look back from each step away met the wall behind him; now the free spots beside him are tried too, never through a wall. Found where chapter 4's six jars could not be fetched on a slow phone. **Known and left:** two of 60 spots on the four towns (8.7943/9.2090, 8.8169/9.2090) have a way by a finer look and get none, before the repair as well | test_line_ends.mjs, part E; test_clearing.mjs (the mule car) | story |
| 70 | S14 | When a road is cut, an optional goal before the needed one stops its cut until he has gone 100 m | **not met by any mission**, so left: game/systems.js updateCut takes the first goal that is due, also an optional one he has not set out for. Counted on 23 December on second/join3: 225 missions, 540 cut roads, 7 of them on optional goals, none of these before a needed goal with a cut in the same stage. It was met once, in side_re_flood_at_the_ferry (nearly all of 550 m rowed), where cut_to_m was then taken off the optional goal. A new mission with that order needs the repair first: the cut belongs to the first needed goal | none | story |
| 71 | S18 | A story place that moved after the towns were built stands at its old spot | **fixed**: game/systems.js placesOfNow makes the page's list of places new from game/world/regions.json at the start, every field. The house of lac was moved on 22 December ([7.5, 9.4] to [7.66, 9.4]); the page packed the old list, so the house, the baskets and the hero stood 160 m from the ground that is cleared for them, and the tunnel could not be won. test_packed_places compares places, markers, towns and tiles of a page with today's data: a difference without its reason fails (on the eight towns: this one place). A save of free play made at the old spot opens beside the house that stands there now (walled_in.js ask) | test_packed_places.mjs, test_put_down.mjs, test_old_place.mjs, test_line_ends.mjs part D | story |
| 72 | S19 | A mission promises cover (params.cover) and no code builds it | **fixed** (24 December: `test_cover.mjs`): the word needs no code, the things themselves break a watcher's sight. On 12 of the 16 goals looked at they stood there already; put there on the other four: boulders and thorn on Vaihara's ridge, a broken ghat wall, boats and reeds where Karna prays, reeds before the Pramana banyan, two straw ricks by the Gandhara stable. A watcher on the open land also saw through the hills (`game.js` hillBetween). The seventeenth, gandharva_grove, is a fight. First done for ch04_deed_tunnel_scout: a thorn fence, a pile of wood and a cart of straw at the guards' post; the scout crept over bare ground and was seen four times of four. The word stands on 16 more goals of 13 missions: school_of_arms, race_for_anga, buyers_of_lac, potters_guests, half_kingdom, captive_kings_scout (2), whispers_in_the_camps (2), eve_of_the_game (2), jackal_in_the_fire_house, pale_prince, shadow_on_the_forest_road_k, gandharva_grove, kuntis_message | played on the real town | story |

**Written on 23 December, later (`preview/test_doc21.mjs`).** Nine problems had a repair and no check. The checks run the page's own code in node, without a browser: on a made world of two map pieces with a river, and on the town's four real tiles when they are at hand (on GitHub they are not: there only the made world is asked). A check counts only if it fails with the repair taken out, so after the plain run the test takes each repair out of the code and asks again (`PROVE=0` leaves that out). About 100 seconds with the real tiles.

| id | with the repair | with the repair taken out | what the check found, and what was done |
|---|---|---|---|
| A5 | 125,357 square metres of raised floor in the town, every ninth walked from: 108,018 steps, no foot off the floor | plinth rule out of game.js `ground`: 219 of 288 steps wrong on the made plinth | beside a plinth he was lifted onto it for a step (the height was kept for a cell of 25 cm), and under a low eave he was set on the thatch, 1.9 m up: both repaired in game.js |
| A14 | behind a fence or a low wall a trunk, a cart, a man: he lands clear or stays | `landClear` always true: he lands in the trunk | with no room for a vault he climbed a thin wall, stood in the air behind it and fell into the trunk or the man: moves.js `ledge` |
| A16 | 3,523 looks at walls within 3 m of an edge in the town, none missed | only the tile he stands on: 18 of 57 missed on the made tiles | walls of t_09_09 reach 76 m into the next tile, "within 3 m" was not enough, and solid.js asked one tile only: near_walls.js for both |
| B4 | led across, aslant and along the bank: never deeper than 0.5 m | water rule out of `stepClear`: he walks on the bed, 3.65 m under water | nothing |
| E2 | 15 letters due at once: 180 s between two; the letter after a mission at once, one only | GAP_S = 6: 6 s between two | nothing |
| F6 | walled in, or turning round in a yard: he gives up; held up 8 m before the post, or on a free way: he tells | he arrives in any case: the walled-in man reports | the rule for "far too long" still let him arrive from any distance: heat_witness.js `late` |
| G6 | at 175 m in the picture: there; out of the picture: gone | the picture not asked: gone while he looks | nothing |
| I4 | the centre moves 2 km in the middle of a vault: he lands where he should, his seat comes along, a fallen man lies where he lay | shift out of hero.js: 2,000 m off; out of solid.js: the fallen man 2,000 m off | the fallen were not moved along: solid.js `shift` |
| K2 | on a deck 1 m over deep water: stand; beside it: swim | floor not asked: swim | nothing |

The same test asks the follow camera by a wall and in a lane (docs/rounds/1-riding.md 12 and 15) and the buttons of a phone held upright (16).

**In the game, but not checked.** At risk until a check has passed:

| rank | id | problem | what was done | the check to write | who (proposal) |
|---|---|---|---|---|---|
| 17 | A7 | A blow knocks a man into a wall, a tree or another man | **fixed**: tactics.js landAt: solid.js stepClear and free when solid is on; else the push is shortened (all, two thirds, a third) until the way (wallAhead), the spot (no trunk, no body within 0.6 m) are free (fce37a48) | test_combat "doc 21 A7": 200 blows by a house wall and in a crowd: 0 bodies inside anything, computer and phone (GitHub, run n2com) | ui8/combat |
| 30 | B1 | Someone the mission needs stands still for ever | **fixed**: the same ways; out of sight with no way he is set down on his way (headway.js) | test_doc21.mjs WALK: all of 121 came, the slowest took 2.9 times the straight line | int/walls |

---

## 1 · The work packages

Every item that was present or at risk, ranked over the whole list (1 = first), with what was done and how far it is proven.

### P1 · People's bodies and ways (12 items)

Files: `game/game.js` (NPC part: ground, placeNpc, updateNpcs, moveToward, stepClear, followTrail, updateTags, nearestTalkable), `game/systems.js` (npcTask, keepNear, walkTo, step, damage's fall).  
Done on: ui10/solid.

| rank | id | problem | status | what was done, what is left | proof | size | the check |
|---|---|---|---|---|---|---|---|
| 2 | A1 | People stand inside each other, or walk through the player | **still open** | solid.js step, clearAt, safeSpot are in; followers keep a row (systems.js followSpot: ch13 was two hired men on one spot), mission people cannot cross a wall's face in a step (solid.js crossWall). Left, in the mission robot's run of 23 December: ch07 and ch10 clean; ch11 two touches of 0.1 s (the robot sets the hero's chariot down at the ford chief and at the tribute cart); ch17 eight touches of 7 to 17 cm for 0.2 to 0.8 s (Vidura and Krishna walk behind the robot, which goes straight through houses, and brush a trough, a cow, a dog). Stopping a companion dead at such a gap was tried and left out: he would stay behind at a gap he slips through now in a tenth of a second | GitHub, run d21miss (23 December), those four missions; run solid8 before it: 6 of 28; the town, the grooms and the placing pass | M | every stage of every mission: no two standing people nearer than 0.5 m for over 0.5 s |
| 3 | A2 | The fallen lie through walls, through feet, stiff or half in the ground | fixed | solid.js lie, lieClear; with no room he lies propped against the wall (lieRoom), a man knocked through a wall's face falls on his own side (crossWall), a fighter inside a post comes out (outOfThin) | GitHub, run d21brawl (23 December): by a wall 6 men down, in the 2.4 m lane 3: no body in a body or a wall, no fallen man in or over the ground; pictures looked at | M | after every knock-down: a ray from hips to head and to feet hits no wall; nobody stands within 0.4 m of the body line |
| 9 | A6 | People walk through a house when they cannot get round it | fixed | ways.js, ways_tile.js, nav.js: a way planned round the walls, felt out of yards and lanes, with 0.3 m to both sides; no step through a wall in the picture (game.js stepClear). The palace's hall was a closed box, its stair too high: doorways.js | test_doc21.mjs WALK: 121 people sent from place to place on the real tiles, none through a wall; test_reach.mjs: every place of the missions is reached on foot | M | lead a person 60 m across ten house blocks: never inside a collider while in the picture; arrives |
| 10 | N3 | Names on top of each other, on the fallen, or the same twice | fixed | game.js updateTags, nearestTalkable; label_declutter.js | GitHub, run solid8: one name a man, none on the fallen, none over another, no Talk | S | the picture of ch02: one label a man, none on the ground, prompt is not Talk |
| 11 | A9 | A companion jumps to the player in plain sight, or is left behind | fixed | systems.js keepNear: past 14 m he is set down (8 m behind the hero, behind the lens) only while neither he nor that spot is in the picture (headway.js seen), else he runs 1.6 times as fast; past 45 m he is set down in any case | test_solid.mjs follow; test_ways.mjs 1, 3, 5 and 40 degrees beside the edge of the picture (25 Dec: ways.js `nearlySeen`) | S | gallop 60 m from a companion: he is never moved more than 2 m in one step while in the picture; back within 15 s |
| 18 | A8 | Stepping aside pushes a person into a wall | fixed | solid.js ease: no unchecked side step | node: test_solid_rules, 57 of 57 | S | hero walks into a person who stands by a wall, 20 places: nobody in a collider |
| 19 | B4 | People walk into the river and on along its bed | fixed | game.js stepClear: stops at 0.5 m of water | node: test_doc21 B4 | S | lead a person across the ghat: his feet never lower than 0.5 m under the water |
| 26 | A5 | People stand in raised floors and steps | fixed | game.js ground: the top of a plinth up to 0.65 m | node: test_doc21 A5; the town walk of the detector | S | walk a person over every raised floor of tile t_08_09: feet within 0.1 m of the floor under him |
| 30 | B1 | Someone the mission needs stands still for ever | fixed | the same ways; out of sight with no way he is set down on his way (headway.js) | test_doc21.mjs WALK: all of 121 came, the slowest took 2.9 times the straight line | S | block a led person with a wall: arrives in under 40 s |
| 37 | B5 | The last foe is far off and never comes | fixed | tactics.js tick (fce37a48): after 10 s of a mission's fight with no foe engaged, the nearest comes, from up to 160 m | test_combat "doc 21 B5": 100 m off, came in 39 game s (local, phone) | S | one foe at 100 m: in a fight within 45 s |
| 60 | S4 | A race's rivals drive through the trees beside the course and through the hero's chariot at the start | fixed | race_lane.js: each rival has a lane of his own a car's width off walls, trunks, carts and wells, off the player's chariot and off each other, and rounds the turning post in a half circle | test_ways part 6: every race of the missions, the whole car, no wall, no trunk, no other car | M | a race: no rival in a wall, a tree or a chariot |
| 61 | S5 | A townsman's cart stands with its pole in a wall | fixed | solid.js parkClear: a standing horse or cart with an end through a wall of a built tile is moved along its own length until both ends are clear, one of them a few times a second. Not covered: the walls of the wide land's places, a cart that is being driven | test_solid_rules.mjs; in the page (23 December): a townsman's cart set with its pole 1 m in a wall is backed 1.2 m, both ends clear; picture looked at | S | every standing cart of the town: no part in a collider |

### P2 · The hero's own steps (10 items)

Files: `main.js` (walker part: solidsNear to treeAt, freeSpot, placeKm), `game/player/moves.js`, `hero.js` shift.  
Done on: ui10/solid.

| rank | id | problem | status | what was done, what is left | proof | size | the check |
|---|---|---|---|---|---|---|---|
| 1 | A3 | The player is stuck: he cannot walk away from a thing or person he touches | fixed | main.js bumpInto(p, from), moves.js stepOne: only a step nearer is refused | GitHub, run solid8: 0.2 m from a man, a trunk, a fallen man he walks away 1.4 m in a second | S | put him 0.2 m from a standing man, a fallen man and a trunk: he can leave in at least one second in the open directions |
| 8 | A15 | Things without collision: the player walks through carts, stalls and wells | fixed | main.js bumpInto, mountcollide.js solidHit | GitHub, run solid8: carts, stalls, wells, troughs stop him (12 kinds) | S | walk at each prop kind of the list: he stops at its radius |
| 12 | A11 | The "free spot" finder gives spots inside trees, props or people | fixed | main.js freeSpot: walls at three heights, trunks, props, people | GitHub, run solid8: 300 spots asked, 0 bad | S | 1000 calls in the town: 0 results within 0.5 m of a trunk, prop or person |
| 22 | A13 | At a low frame rate the player passes through people and trunks | fixed | moves.js stepMove: pieces of 0.3 m | GitHub, run solid8: steps of 1.6 m do not carry him through a man or a trunk | S | at 4, 8, 30 and 120 frames a second, 40 runs at a trunk and a man: 0 passes; same distance walked |
| 23 | A12 | Shoulders and corners: half the body goes into posts and corners | fixed | solid.js unpress: eased off a wall every frame | node: test_solid_rules, 57 of 57 | S | run along 50 house corners: hero never nearer than 0.22 m to a collider |
| 36 | M5 | After a load he, or his car, stands inside something | fixed | main.js placeKm asks the free spot | GitHub, run solid8: seven ways of being put somewhere, all end on a free spot | S | save in a spot, put a person there, load: they are apart |
| 40 | A16 | A hole at the edge of a map piece: walls of the next tile do not count | fixed | near_walls.js collidersNear: every tile whose walls come near, asked by wallAhead and solid.js | node: test_doc21 A16 | S | ten walls near a tile border: wallAhead from both sides gives a hit |
| 41 | A14 | A vault or climb ends inside something | fixed | moves.js landClear | node: test_doc21 A14 | S | a trunk, prop and man 0.8 m behind a fence: he lands clear or does not vault |
| 43 | K2 | Taken for swimming while he stands on a deck | fixed | moves.js depthUnder | node: test_doc21 K2 | S | stand on a floor 1 m over deep water: mode is stand, not swim |
| 56 | I4 | Thrown far when the map's centre moves | fixed | hero.js shift | node: test_doc21 I4 | S | force a shift in the middle of a vault: he lands where he should |

### P3 · Blows, aim and targets (9 items)

Files: `game/player/melee.js`, `bow.js`, `acts.js` (takedown), `heat.js` (sees, the blow), `tactics.js` (branch ui8/combat), `systems.js` fight_player and damage.  
Done on: ui8/combat.

| rank | id | problem | status | what was done, what is left | proof | size | the check |
|---|---|---|---|---|---|---|---|
| 6 | C3 | Blows and arrows go through walls | fixed | sight.js wallBetween, lineBlocked; arrows stop at walls | GitHub, run fair2 (computer): 30 arrows and 30 blows each way at a wall: none gets through | S | a thin wall between two fighters, 30 blows and 30 arrows each way: 0 hits |
| 7 | C1 | The blow or lock takes a bystander, not the foe | fixed | melee.js: foes before bystanders | GitHub, run fair2 (computer): 50 of 50 blows on the foe, 0 on the townsman | S | foe at 1.3 m, townsman at 0.9 m in front: the foe is hit 50 of 50 times |
| 15 | C4 | Foes see the player through walls | fixed | tactics.js seesHero | GitHub, run fair2 (computer): 20 s behind a house: he stays idle | S | a foe behind a house at 10 m stays idle for 20 s |
| 17 | A7 | A blow knocks a man into a wall, a tree or another man | fixed | tactics.js landAt asks the wall and the free spot; melee.js knock asks solid.clearAt | test_combat "doc 21 A7": 200 blows by a house wall and in a crowd: 0 bodies inside anything, computer and phone (GitHub, run n2com) | S | 200 random blows by walls, trees and in crowds: 0 bodies inside anything |
| 20 | C2 | The lock takes someone behind a wall | fixed | melee.js behindWall, bow.js best. | test_combat, part walls, on the computer (23 December) | S | a foe behind a house at 5 m, one in the open at 9 m: the open one is locked |
| 21 | B3 | Riders pass through walls | fixed | tactics.js rider: looks 1.6 m ahead, turns away | GitHub, run fair2 (computer): five charges by a wall: never through it | S | 20 charges among houses: the horse is never in a collider |
| 27 | C5 | The watch feels him through a wall | fixed | heat.js sees | GitHub, run fair2 (computer): a watchman 1.5 m away through a wall does not see him | S | guard and hero on two sides of a wall, 1.5 m apart: not seen |
| 28 | C8 | A man seized or choked stays frozen if the player is stopped meanwhile | fixed | acts.js letGo | GitHub, run fair2 (computer): struck while holding: both are free at once | S | strike him during a hold: both are free within 1 s |
| 42 | C6 | A foe who will not fall | fixed | tactics.js relieve: he falls, the next comes from 6.5 m | GitHub, run fair2 (computer): the next man came from 7.8 m | M | each count of a group shows a man falling; the next comes from at least 6 m |

### P4 · Saves (10 items)

Files: `ui/saves.js`, `ui/session.js`, `ui/ui.js` (loadSlot to autosave), `ui/resume.js`.  
Done on: ui10/saves.

| rank | id | problem | status | what was done, what is left | proof | size | the check |
|---|---|---|---|---|---|---|---|
| 4 | M3 | A load goes wrong and the broken game is then saved over the good ones | fixed | ui.js enterPlay, noAutosave | GitHub, test_saves, 17 of 17 (run int2) | S | make restore throw: title shown, all saves unchanged |
| 5 | M1 | The save is broken and there is no way back | fixed | saves_safe.js pickContinue, readWhole | GitHub, test_saves, 17 of 17 (run int2) | S | damage the newest save: Continue opens the one before it |
| 13 | M2 | It says it saved, and it did not | fixed | saves_safe.js saveFailed | GitHub, test_saves, 17 of 17 (run int2) | S | full storage: the player is told; the old save is whole |
| 24 | M6 | The app is removed or the browser cleared: all is gone | fixed | saves_safe.js fileRow and the app's own pickers (SaveFiles.java, no storage permission): all saves to a file and back; what is read is checked first and goes in whole or not at all | test_saves; the app's classes (SaveFilesTest); the emulated phone (phone_check) | M | write a file, clear the storage, read it: same chapter, money, place |
| 31 | D14 | Back from a save or Retry the horse he rode is gone | fixed | saves_safe.js restoreKit, horseBack | GitHub, test_saves, 17 of 17 (run int2) | S | save on horseback in a mission, load: own horse within 4 m |
| 32 | M7 | A crash in free play costs an hour | fixed | saves_safe.js tickQuietSave, 5 minutes | GitHub, test_saves, 17 of 17 (run int2) | S | 6 minutes of free roam: one more autosave |
| 33 | O7 | A loading screen that never ends | fixed | saves_safe.js watchLoading: Back to title after 40 s | GitHub, test_saves, 17 of 17 (run int2) | S | a server that never answers one file: a way out within a minute |
| 39 | M4 | The old save is taken for the new one | fixed | saves.js newer: a running number | GitHub, test_saves, 17 of 17 (run int2) | S | newer save with an older clock time: still the one offered |
| 47 | M8 | An update breaks old saves | fixed | saves.js migrate | GitHub, test_saves, 17 of 17 (run int2) | S | the stored old saves all load |
| 58 | M9 | His choice of weapon is forgotten | fixed | saves_safe.js heroKit | GitHub, test_saves, 17 of 17 (run int2) | S | take the mace, save, load: the mace is on his back |

### P5 · Coming and going, and the calls (10 items)

Files: `game/townlife.js`, `game/mission.js` endMission, `game/game.js` (spawnNpc, loadBody, despawnNpc, givers), `systems.js` specFor, `rides.js`, `encounters.js`, `campaign.js` events, `echoes.js`, `ui/patra.js`, `heat_witness.js`.  
Done on: done on ui8/acting, merged through int/1.

| rank | id | problem | status | what was done, what is left | proof | size | the check |
|---|---|---|---|---|---|---|---|
| 14 | G3 | Mission people vanish the moment the mission ends | fixed | game/comings.js Leavers | test_comings, 15 of 15 (on ui8/acting, before the merge) | M | end 20 missions: nobody within 40 m and in the picture is removed |
| 16 | G2 | Townsfolk vanish or appear in plain view at dusk and dawn | fixed | game/townlife.js seen() | test_comings, 15 of 15 (on ui8/acting, before the merge): the sight rule, not a whole dusk | S | dusk and dawn with the camera on the square: 0 pops within 80 m |
| 34 | E4 | Punished for riding past | fixed | game/campaign.js: only when he came within 40 m | GitHub, test_campaign, 98 of 98 (run int5) | S | an event 200 m off runs out: Dharma unchanged |
| 35 | G4 | A person's body comes late | fixed | game/game.js nearestTalkable, updateTags: not before the body is in | test_comings, 15 of 15 (on ui8/acting, before the merge) | S | slow network: no name tag without a body |
| 38 | E3 | Everything wants the player at once | fixed | game/comings.js OfferClock | test_comings, 15 of 15 (on ui8/acting, before the merge) | M | 20 minutes of free play: gaps of at least 60 s between offers |
| 44 | G5 | The same face again and again | fixed | game/systems.js specFor: another body within 15 m, own dyes | test_comings, 15 of 15 (on ui8/acting, before the merge) | M | any 15 m circle in the town: no two alike in body and cloth |
| 45 | E2 | Letters come in a row | fixed | ui/patra.js GAP_S = 180 | node: test_doc21 E2 | S | five letters due: at least 180 s between two |
| 53 | G6 | Other people's horses are taken away in sight | fixed | game/player/rides.js: only out of the picture | node: test_doc21 G6 | S | look back at 175 m: still there |
| 54 | F6 | A witness who is stuck still reaches the watch | fixed | game/player/heat_witness.js: gives up, unless the watch is within 15 m | node: test_doc21 F6 | S | a witness walled in: no wanted level |
| 57 | D16 | Side work closes for good without a word | fixed | game/closing.js; mission_card.js; ui.js journal | test_comings, 15 of 15 (on ui8/acting, before the merge) | S | reach the last chapter of an open tale: the player is told once |

### P7 · Map, controllers, long play (5 items)

Files: `ui/radar.js`, `ui/ui.js` pad part, `world.js`, `main.js` stream only, `game/player/social.js` pose, `game.js` trail and loadBody's fallback.  
Done on: ui9/world.

| rank | id | problem | status | what was done, what is left | proof | size | the check |
|---|---|---|---|---|---|---|---|
| 29 | O2 | Slower and slower the longer you play | fixed | world.js unload, game.js trimTrail | GitHub, test_world on the phone page (run w9i): far tiles let go, shapes and pictures on the graphics chip within 10 % after a second round. The page's own memory is not checked (that check was taken out) | M | ride round all tiles twice: memory within 10% of the first round |
| 46 | N2 | The route goes through walls or closed ways | fixed | ui/radar.js: dashed, "No road" | GitHub, test_world on the phone page (run w9i): the line is dashed | S | a goal in a closed yard: no solid line crosses a wall |
| 48 | P2 | An unused, worn controller moves him | fixed | ui/padpick.js | GitHub, test_world on the phone page (run w9i): a worn stick does not move him | S | a resting stick at 0.3 while keys are used: he stands |
| 51 | I3 | A grey dummy in place of a person | fixed | game.js loadBody: once more, then three other bodies | GitHub, test_world on the phone page (run w9i): another built body, never a grey dummy | S | a model that fails to load: another body, no capsule |
| 55 | H2 | The rules change with the frame rate | fixed | turn.js turnK | GitHub, test_world on the phone page (run w9i): the same turn at 30 and 120 frames a second | S | 30 and 120 frames a second: same facing after 1 s within 5 degrees |

### P8 · Playing together (5 items)

Files: `server/sabha/*`, `src/net/sabha_*`.  
Done on: ui9/multi.

| rank | id | problem | status | what was done, what is left | proof | size | the check |
|---|---|---|---|---|---|---|---|
| 25 | Q6 | The line drops and everything is lost | fixed | server.js rejoin, room.js drop: 2 minutes with a secret token | node: server tests, 89 of 89; browser: passed | M | cut the socket in a contract: back in 10 s with the same purse and team |
| 49 | Q2 | Nobody can hurt the cheater | fixed | server/sabha/room.js: breath of the guard | node: server tests, 89 of 89 | S | a page that always blocks is beaten in a bout |
| 50 | Q7 | One leaves and the others wait | fixed | room.js leaveContests | node: server tests, 89 of 89 | S | two race, one finishes, the other closes the page: the race ends at once |
| 52 | Q4 | Pestered: no way to send someone away | fixed | room.js: 30 s between challenges, Do not disturb, sendAway | node: server tests, 89 of 89 | S | ten challenges in a row: one arrives |
| 59 | Q8 | Blows through walls between players | fixed | room.js: no blow when both pages see a wall. A changed page can still say it sees none (counted, not stopped) | node: server tests, 89 of 89 | M | a wall between two in a bout: no hit |

P6 (mounts and the follow camera, 6 items) is done on this branch: see part 4.

---

## 2 · Rank of all items found present or at risk

Ranked by how often a player will meet it in our game now, then by how much it costs him (a lost save or mission first), then by how cheap the fix is.

| rank | id | problem | status | size | package |
|---|---|---|---|---|---|
| 1 | A3 | The player is stuck: he cannot walk away from a thing or person he touches | fixed | S | P2 |
| 2 | A1 | People stand inside each other, or walk through the player | **still open** | M | P1 |
| 3 | A2 | The fallen lie through walls, through feet, stiff or half in the ground | fixed | M | P1 |
| 4 | M3 | A load goes wrong and the broken game is then saved over the good ones | fixed | S | P4 |
| 5 | M1 | The save is broken and there is no way back | fixed | S | P4 |
| 6 | C3 | Blows and arrows go through walls | fixed | S | P3 |
| 7 | C1 | The blow or lock takes a bystander, not the foe | fixed | S | P3 |
| 8 | A15 | Things without collision: the player walks through carts, stalls and wells | fixed | S | P2 |
| 9 | A6 | People walk through a house when they cannot get round it | fixed | M | P1 |
| 10 | N3 | Names on top of each other, on the fallen, or the same twice | fixed | S | P1 |
| 11 | A9 | A companion jumps to the player in plain sight, or is left behind | fixed | S | P1 |
| 12 | A11 | The "free spot" finder gives spots inside trees, props or people | fixed | S | P2 |
| 13 | M2 | It says it saved, and it did not | fixed | S | P4 |
| 14 | G3 | Mission people vanish the moment the mission ends | fixed | M | P5 |
| 15 | C4 | Foes see the player through walls | fixed | S | P3 |
| 16 | G2 | Townsfolk vanish or appear in plain view at dusk and dawn | fixed | S | P5 |
| 17 | A7 | A blow knocks a man into a wall, a tree or another man | fixed | S | P3 |
| 18 | A8 | Stepping aside pushes a person into a wall | fixed | S | P1 |
| 19 | B4 | People walk into the river and on along its bed | fixed | S | P1 |
| 20 | C2 | The lock takes someone behind a wall | fixed | S | P3 |
| 21 | B3 | Riders pass through walls | fixed | S | P3 |
| 22 | A13 | At a low frame rate the player passes through people and trunks | fixed | S | P2 |
| 23 | A12 | Shoulders and corners: half the body goes into posts and corners | fixed | S | P2 |
| 24 | M6 | The app is removed or the browser cleared: all is gone | fixed | M | P4 |
| 25 | Q6 | The line drops and everything is lost | fixed | M | P8 |
| 26 | A5 | People stand in raised floors and steps | fixed | S | P1 |
| 27 | C5 | The watch feels him through a wall | fixed | S | P3 |
| 28 | C8 | A man seized or choked stays frozen if the player is stopped meanwhile | fixed | S | P3 |
| 29 | O2 | Slower and slower the longer you play | fixed | M | P7 |
| 30 | B1 | Someone the mission needs stands still for ever | fixed | S | P1 |
| 31 | D14 | Back from a save or Retry the horse he rode is gone | fixed | S | P4 |
| 32 | M7 | A crash in free play costs an hour | fixed | S | P4 |
| 33 | O7 | A loading screen that never ends | fixed | S | P4 |
| 34 | E4 | Punished for riding past | fixed | S | P5 |
| 35 | G4 | A person's body comes late | fixed | S | P5 |
| 36 | M5 | After a load he, or his car, stands inside something | fixed | S | P2 |
| 37 | B5 | The last foe is far off and never comes | fixed | S | P1 |
| 38 | E3 | Everything wants the player at once | fixed | M | P5 |
| 39 | M4 | The old save is taken for the new one | fixed | S | P4 |
| 40 | A16 | A hole at the edge of a map piece: walls of the next tile do not count | fixed | S | P2 |
| 41 | A14 | A vault or climb ends inside something | fixed | S | P2 |
| 42 | C6 | A foe who will not fall | fixed | M | P3 |
| 43 | K2 | Taken for swimming while he stands on a deck | fixed | S | P2 |
| 44 | G5 | The same face again and again | fixed | M | P5 |
| 45 | E2 | Letters come in a row | fixed | S | P5 |
| 46 | N2 | The route goes through walls or closed ways | fixed | S | P7 |
| 47 | M8 | An update breaks old saves | fixed | S | P4 |
| 48 | P2 | An unused, worn controller moves him | fixed | S | P7 |
| 49 | Q2 | Nobody can hurt the cheater | fixed | S | P8 |
| 50 | Q7 | One leaves and the others wait | fixed | S | P8 |
| 51 | I3 | A grey dummy in place of a person | fixed | S | P7 |
| 52 | Q4 | Pestered: no way to send someone away | fixed | S | P8 |
| 53 | G6 | Other people's horses are taken away in sight | fixed | S | P5 |
| 54 | F6 | A witness who is stuck still reaches the watch | fixed | S | P5 |
| 55 | H2 | The rules change with the frame rate | fixed | S | P7 |
| 56 | I4 | Thrown far when the map's centre moves | fixed | S | P2 |
| 57 | D16 | Side work closes for good without a word | fixed | S | P5 |
| 58 | M9 | His choice of weapon is forgotten | fixed | S | P4 |
| 59 | Q8 | Blows through walls between players | fixed | M | P8 |
| 60 | S4 | A race's rivals drive through the trees beside the course and through the hero's chariot at the start | fixed | M | P1 |
| 61 | S5 | A townsman's cart stands with its pole in a wall | fixed | S | P1 |

---

## 3 · The whole list, by kind


### A · Bodies, walls and the ground

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| A1 | People stand inside each other, or walk through the player | GTA V, VI | [O: GTA V update 1.15 notes](https://support.rockstargames.com/articles/4jOnjPDgdqluodorxPGeOs/gtav-title-update-1-15-notes), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | broke belief; patched both times | **still open** | game/game.js:653 placeNpc, 732 stepClear; game/systems.js:162 moveThing | Nothing separates two bodies that already overlap, and a body can be put anywhere. Push overlapping bodies apart every step (skip `n.contact`, seats, chariots), and check each placing. | M | P1 |
| A2 | The fallen lie through walls, through feet, stiff or half in the ground | GTA IV, Trilogy | [W: ragdoll physics](https://gta.wiki/w/Ragdoll_Physics), [O: GTA Trilogy update 1.04 notes](https://support.rockstargames.com/articles/6e6MeU5TnW1dGWUtFPBUa7/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-04-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch-pc) | odd stiff bodies; beds and bodies in one place, patched | fixed | game/systems.js:567 (only turns the body on its side); game/player/acts.js:328 | Fit a falling body to the ground and to a free direction; move it off feet and walls. | M | P1 |
| A3 | The player is stuck: he cannot walk away from a thing or person he touches | San Andreas DE | [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch), [O: GTA Trilogy update 1.03 notes](https://support.rockstargames.com/articles/jRwZeYiabxjqQAEWbHxz4/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-03-playstation-5-playstation-4-xbox-series-x-s-xbox-one-pc) | mission or save lost; patched | fixed | game/player/moves.js:207; main.js:621 bumpInto; game/game.js:1083 bump | Any person within 0.55 m blocks every step, also a step away, also a man on the ground. When already touching, allow a step that makes the distance larger; do not count the fallen. Horses already have this rule (mountcollide.js:64). | S | P2 |
| A4 | Falling through the world | III, IV, V, Online | [W: glitches, Blue Hell](https://gta.fandom.com/wiki/Glitches), [O: GTA V update 1.43 notes](https://support.rockstargames.com/articles/1pWpozxm5YGosarsRoJGN6/gtav-title-update-1-43-notes-ps4-xbox-one-pc), [O: GTA V update 1.54 notes](https://support.rockstargames.com/articles/7a5MsGMCeLTCp3ek6LEWrA/gtav-title-update-1-54-notes-ps4-xbox-one-pc), [O: GTA V update 1.38 notes](https://support.rockstargames.com/articles/4tqCrAL0xg81W6Ie00Kfx3/gtav-title-update-1-38-notes-ps4-xbox-one-pc) | the best known glitch of the series; patched again and again | safe | main.js:595 floorAt, 600; game/player/hero.js:49; game/player/moves.js:170 | Under the ground the ray finds nothing and he is put back on it; with no tile he does not fall at all. | – | – |
| A5 | People stand in raised floors and steps | Trilogy | [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch), [O: GTA Trilogy update 1.04 notes](https://support.rockstargames.com/articles/6e6MeU5TnW1dGWUtFPBUa7/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-04-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch-pc) | "missing or misaligned collision" fixed in many places | fixed | game/game.js:99 ground (terrain only), 732 stepClear (rays at 0.75 m and up) | People use the bare ground height, so on a plinth or platform under 0.75 m their feet are inside it. Use the hero's floor test (main.js:592) for them. | S | P1 |
| A6 | People walk through a house when they cannot get round it | III, Trilogy | [W: glitches in GTA III](https://gta.wiki/w/Glitches_in_GTA_III), [P: the Trilogy's launch](https://www.tomsguide.com/news/gta-trilogy-suffers-the-worst-launch-since-cyberpunk-2077) | cars in tunnel walls; people "walking wherever they wanted" | fixed | game/systems.js:632 (after 2 s blocked: straight on) | Use the walk grid that the radar already has (game/nav.js) for a way round; go straight on only out of sight. | M | P1 |
| A7 | A blow knocks a man into a wall, a tree or another man | Trilogy, VI | [O: GTA Trilogy update 1.03 notes](https://support.rockstargames.com/articles/jRwZeYiabxjqQAEWbHxz4/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-03-playstation-5-playstation-4-xbox-series-x-s-xbox-one-pc), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | patched | fixed | game/player/melee.js:207 knock; ui8/combat tactics.js:335 landAt; game/player/social.js:308 | knock tests one thin ray, landAt nothing. One safe-landing function: walls from three sides, trunks, people; shorten the push. | S | P3 |
| A8 | Stepping aside pushes a person into a wall | VI | [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | patched | fixed | game/game.js:677; game/systems.js:606 | The side step does not test walls. Use stepClear; try the other side. | S | P1 |
| A9 | A companion jumps to the player in plain sight, or is left behind | GTA IV | [W: glitches in GTA IV](https://gta.wiki/w/Glitches_in_GTA_IV) | a friend on the subway "never follows" | fixed | game/systems.js:604 (over 14 m); game/game.js:751 (over 15 m), 706 (over 8 m) | He is never lost (good), but he appears 2.2 m behind the hero, in the picture and maybe in a wall. Place him behind the camera on free ground; keep him running while he is in view. | S | P1 |
| A10 | Getting off puts the player in a wall, a tree or a person | GTA V | [O: GTA V update 1.15 notes](https://support.rockstargames.com/articles/4jOnjPDgdqluodorxPGeOs/gtav-title-update-1-15-notes), [O: GTA V update 1.38 notes](https://support.rockstargames.com/articles/4tqCrAL0xg81W6Ie00Kfx3/gtav-title-update-1-38-notes-ps4-xbox-one-pc) | patched twice | fixed now | game/player/mount.js:222 footSpot | Now the first clear of seven spots. `9ba8efb` | – | test_openworld 4 |
| A11 | The "free spot" finder gives spots inside trees, props or people | GTA V, III | [O: GTA V update 1.31 notes](https://support.rockstargames.com/articles/41mykE7EnAzNZSOYiJFnB4/gtav-title-update-1-31-notes-ps4-xbox-one-pc), [O: GTA V update 1.15 notes](https://support.rockstargames.com/articles/4jOnjPDgdqluodorxPGeOs/gtav-title-update-1-15-notes) | spawned under the map or in a car; patched | fixed | main.js:503 freeSpot, 494 clearAround | It tests walls only. Used by journeys, the watch, mission spawns, saves. Test trunks, solid props and people too. | S | P2 |
| A12 | Shoulders and corners: half the body goes into posts and corners | Trilogy | [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch), [O: GTA Trilogy update 1.03 notes](https://support.rockstargames.com/articles/jRwZeYiabxjqQAEWbHxz4/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-03-playstation-5-playstation-4-xbox-series-x-s-xbox-one-pc) | patched | fixed | main.js:603 wallAhead (one line at two heights) | Test from both shoulders as people already do (game/game.js:736). | S | P2 |
| A13 | At a low frame rate the player passes through people and trunks | III, SA, IV, V | [O: GTA IV patch 8 notes](https://support.rockstargames.com/articles/4DH92vTMXDygNI5nFQGoy6/grand-theft-auto-iv-patch-8-title-update-notes-pc-only), [O: GTA V update 1.70 notes](https://support.rockstargames.com/articles/2Bg4OssFDYK9cgg0CBChnU/gtav-title-update-1-70-notes-ps5-ps4-xbox-series-x-s-xbox-one-pc) | missions impossible at some frame rates; patched | fixed | main.js:887 (steps up to 0.25 s); game/player/moves.js:206; mountcollide.js:61 | Only the end of a step is tested: a sprint step is 1.6 m, a gallop 3 m. Cut a long step into pieces of at most 0.3 m. | S | P2 |
| A14 | A vault or climb ends inside something | Online | [W: glitches, Blue Hell](https://gta.fandom.com/wiki/Glitches), [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch) | used to get through walls; patched | fixed | game/player/moves.js:73 obstacle, 223 runAction | The landing point is not tested for trunks, props or people. Test it; else no vault. | S | P2 |
| A15 | Things without collision: the player walks through carts, stalls and wells | III DE | [O: GTA Trilogy update 1.03 notes](https://support.rockstargames.com/articles/jRwZeYiabxjqQAEWbHxz4/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-03-playstation-5-playstation-4-xbox-series-x-s-xbox-one-pc), [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch) | "missing object collision", many places, patched | fixed | main.js:627 treeAt (trunks and the school only); mountcollide.js:12 has the list, used by horses only | Use solidAt (mountcollide.js:49) for the hero and people. Check the townsfolk's spots (townlife.js) still work. | S | P2 |
| A16 | A hole at the edge of a map piece: walls of the next tile do not count | III DE | [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch) | reached a closed island early; patched | fixed | main.js:590 solidsNear, 603 wallAhead (only the tile he stands on) | Within 3 m of a tile's edge test the neighbour too. | S | P2 |

### B · Companions, foes and people on their way

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| B1 | Someone the mission needs stands still for ever | V Online, SA DE, VI | [O: GTA Trilogy update 1.03 notes](https://support.rockstargames.com/articles/jRwZeYiabxjqQAEWbHxz4/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-03-playstation-5-playstation-4-xbox-series-x-s-xbox-one-pc), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | "get stuck near the end of the mission"; blockers patched first | fixed | game/systems.js:613 walkTo, 632; mission robot: 208 of 208 pass | The way through walls (A6) keeps missions moving. When A6 is fixed, keep a last resort: after 15 s with no progress and out of sight, set him at his goal. | S | P1 |
| B2 | A friend dies by himself and the mission fails | San Andreas, V | [P: missions that rely on others](https://www.sportskeeda.com/gta/5-gta-san-andreas-missions-cj-rely-npcs) | "stands around and keeps taking bullets" | safe | game/systems.js:588 (foes strike only the hero); 52 missions fail on a death, none by foes' own blows | A friend is hurt only by a mission's own event. | – | – |
| B3 | Riders pass through walls | III, SA | [W: glitches in GTA III](https://gta.wiki/w/Glitches_in_GTA_III), [W: glitches in San Andreas](https://gta.wiki/w/Glitches_in_GTA_San_Andreas) | cars through barriers | fixed | ui8/combat tactics.js:418 go (no test at all) | Test with mountBlocked; turn away early. | S | P3 |
| B4 | People walk into the river and on along its bed | San Andreas, III DE | [D: Obbe Vermeij on people walking into the water](https://www.gamesradar.com/games/grand-theft-auto/gta-san-andreas-tech-lead-busts-a-widely-believed-myth-says-the-suicidal-pedestrians-are-simply-unaware-of-the-water-between-them-and-their-destination), [O: GTA Trilogy update 1.04 notes](https://support.rockstargames.com/articles/6e6MeU5TnW1dGWUtFPBUa7/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-04-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch-pc) | a myth for 20 years: "simply unaware of the water" | fixed | game/game.js:703 moveToward, 732 stepClear (no water test) | Stop at 0.5 m of water; the town walkers already do (townlife.js standOk). | S | P1 |
| B5 | The last foe is far off and never comes | III DE | [O: GTA Trilogy update 1.04 notes](https://support.rockstargames.com/articles/6e6MeU5TnW1dGWUtFPBUa7/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-04-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch-pc) | kills not counted; patched | fixed | game/systems.js:203 (only over 150 m), 586 (moves only within 60 m) | A foe 60 to 150 m away just stands. After 20 s without a foe within 40 m bring the nearest one on. | S | P1 |

### C · Blows, aim and targets

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| C1 | The blow or lock takes a bystander, not the foe | GTA III, VC, SA | [P: did we really put up with GTA (aiming)](https://www.gamesradar.com/did-we-really-put-up-with-gta-when-it-sucked-like-this/7) | "easily the most regularly irritating flaw" of the series | fixed | game/player/melee.js:157, 170 (nearest first, foe or not) | Sort foes before others; strike a bystander only when no foe is in reach. He also loses Dharma and gets the watch on him for it. 13 missions fail when a bystander is hurt. | S | P3 |
| C2 | The lock takes someone behind a wall | GTA III, VC | [P: did we really put up with GTA (aiming)](https://www.gamesradar.com/did-we-really-put-up-with-gta-when-it-sucked-like-this/7) | shot at the wrong man, killed meanwhile | fixed | game/player/melee.js:44 ranked; game/player/bow.js:36 best | Neither looks for a wall. Ask game.lineOfSight for the first few. | S | P3 |
| C3 | Blows and arrows go through walls | V Online | [O: GTA V update 1.12 notes](https://support.rockstargames.com/articles/4Y5yT501BiOkkGG2UzVhZF/gtav-title-update-1-12-notes), [P: Trilogy update and the Caligula's softlock](https://www.gtaboom.com/New_GTA_Trilogy_Update_on_the_Way_Following_Major_Patch) | killed inside locked houses; patched | fixed | game/player/melee.js:157; game/systems.js:588; game/player/heat.js:312; ui8/combat tactics.js:460, 636 (arrows end only at the ground) | Test one line at chest height before any blow counts; stop foes' arrows at walls. | S | P3 |
| C4 | Foes see the player through walls | GTA V | [F: police helicopters in GTA V](https://www.gtplanet.net/forum/threads/do-cops-have-in-gta5.323013), [F: GTA V police and the wanted level](https://steamcommunity.com/app/3240220/discussions/0/592893945278662135) | "at all times they will know where you are" | fixed | ui8/combat tactics.js:234 (distance only) | Add the line of sight; keep "heard a fight" as its own reason. | S | P3 |
| C5 | The watch feels him through a wall | GTA V | [F: GTA V police and the wanted level](https://steamcommunity.com/app/3240220/discussions/0/592893945278662135) | same complaint | fixed | game/player/heat.js:336 (under 2.5 m always sees) | Ask the line of sight at every distance. | S | P3 |
| C6 | A foe who will not fall | III, VC, SA | [W: glitches in GTA V](https://gta.wiki/w/Glitches_in_GTA_V) | the "invincible officer" | fixed | game/systems.js:547 (one body stands for several men and stands up with full health at once) | He looks unbeaten. Let him fall and fetch the next man in from the side. | M | P3 |
| C7 | Shots nobody can avoid | GTA V | [F: police helicopters in GTA V](https://www.gtplanet.net/forum/threads/do-cops-have-in-gta5.323013) | "unfair aiming accuracy" from helicopters | safe | ui8/combat tactics.js:377 (arrows are real, 26 m/s, warned 0.8 to 1.6 s, the shield stops them) | – | – | – |
| C8 | A man seized or choked stays frozen if the player is stopped meanwhile | GTA V, IV | [W: glitches in GTA V](https://gta.wiki/w/Glitches_in_GTA_V), [W: glitches in GTA IV](https://gta.wiki/w/Glitches_in_GTA_IV) | frozen with scissors at his head; stuck buying food | fixed | game/player/acts.js:315 startTakedown; no end on death or a failed mission | End the hold on MissionFailed, PlayerDied and a blow taken (heldDown and busy off). Being moved elsewhere already ends it (`3e9872c`). | S | P3 |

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
| D14 | Back from a save or Retry the horse he rode is gone | San Andreas | [W: glitches in San Andreas](https://gta.wiki/w/Glitches_in_GTA_San_Andreas) | "the last driven car vanishing" after a restart, never fixed | fixed | ui/session.js:75 snapshot (no mount in the save) | Save whether he rode, and what; on load and Retry stand it beside him. | S | P4 |
| D15 | Missions people cannot find because of the hour or the hero | GTA V | [O: no further missions showing up in GTA V](https://support.rockstargames.com/articles/2anfBi4NMr3QqtUMeum51b/what-to-do-if-no-further-missions-are-showing-up-in-gtav-story-mode) | "some players haven't realised" | safe | game/campaign.js:81 (the hour moves on by itself); the chain ignores the hour | – | – | – |
| D16 | Side work closes for good without a word | GTA VI | [P: missable missions of GTA VI](https://games.gg/grand-theft-auto-vi/guides/missable-missions-cutoff-points-grand-theft-auto-6/) | "permanently missable" after certain missions | fixed | game/missions/side_w_*.json (12 tales end at a chapter, such as 3 to 9); game/campaign.js:143 openSide | Say it on the start card and in the journal ("until chapter 9"), and send one letter before it closes. | S | P5 |

### E · Calls, letters and errands

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| E1 | Calls in the middle of a fight or a chase | GTA IV, Online | [P: GTA IV, minigames and misery](https://www.pcgamer.com/games/grand-theft-auto/any-remake-of-gta-4-must-preserve-its-minigames-and-misery), [P: most annoying characters (calls)](https://sportskeeda.com/gta/5-annoying-characters-gta-series-far) | "at the worst possible moment"; some made players fail | safe | ui/patra.js:140 quiet, 145 fighting; letters wait | – | – | – |
| E2 | Letters come in a row | GTA V Online | [P: most annoying characters (calls)](https://sportskeeda.com/gta/5-annoying-characters-gta-series-far) | Rockstar cut the number and added "decline" | fixed | ui/patra.js:26 (6 s between two) | Several letters can fall due at one time (a new chapter). One each 3 minutes; the first of a chapter at once. | S | P5 |
| E3 | Everything wants the player at once | GTA IV | [P: GTA IV, minigames and misery](https://www.pcgamer.com/games/grand-theft-auto/any-remake-of-gta-4-must-preserve-its-minigames-and-misery) | broke the flow of the story | fixed | game/encounters.js:135, campaign.js:290, echoes.js, tales.js, patra.js: each its own clock | One shared clock: no two offers within 60 s, none in the first 60 s after a mission. | M | P5 |

### F · The watch (police)

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| F1 | Police out of thin air | GTA IV, V | [P: police spawn inside the player's car](https://screenrant.com/gta-online-heist-police-spawning-inside-players-car/), [F: GTA V police and the wanted level](https://steamcommunity.com/app/3240220/discussions/0/592893945278662135), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | "spawned just to come see your 2 stars"; even inside the player's car | fixed now | game/player/heat.js:235 spawnSpot; game/encounters.js:250 | After ten tries they could appear before his eyes. Now never in plain sight. `79bfaeb` | – | test_openworld 7 |
| F2 | They always know where you are | GTA V | [F: GTA V police and the wanted level](https://steamcommunity.com/app/3240220/discussions/0/592893945278662135), [F: police helicopters in GTA V](https://www.gtplanet.net/forum/threads/do-cops-have-in-gta5.323013) | "at all times" | safe | game/player/heat.js:183 (they go to where they last saw him), 305 | – | – | – |
| F3 | Wanted again at once after getting away | GTA V | [F: GTA V police and the wanted level](https://steamcommunity.com/app/3240220/discussions/0/592893945278662135) | "not enough time passed" | safe | game/player/heat.js:347 clear (they walk off); only a new deed or the same look in a hot place | – | – | – |
| F4 | Wanted for a deed nobody saw, or for a bump | V, VI | [P: GTA V police need tweaking](https://www.gtaboom.com/gta-5s-police-could-use-some-tweaking-28a3), [P: fans on the police of GTA VI](https://www.avclub.com/grand-theft-auto-6-difficulty-police) | "it is too hard to be a jerk" | safe | game/player/heat_witness.js; townlife.js bumps (no crime) | – | – | – |
| F5 | A policeman as fast as a car | GTA III, VC | [D: the Vice City super cop explained](https://www.pcgamer.com/games/grand-theft-auto/gta-vice-city-speedrunner-gets-ultra-copped-98-minutes-in-and-then-a-former-rockstar-dev-explained-the-panic-code-that-caused-it) | a 98-minute record run lost | safe | game/player/heat.js:34 (3.4 to 4.5 m/s, tied to time, not frames); hero runs 6.6 | – | – | – |
| F8 | Caught or beaten: all weapons are gone | GTA III, VC, SA | [P: frustrating features (weapons lost)](https://www.sportskeeda.com/gta/top-5-frustrating-features-gta-series) | "practically game over"; people loaded the old save instead | safe | game/player/heat.js:376 bust (a fine of at most what he has; nothing else) | – | – | – |

### G · Appearing and vanishing

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| G1 | Look away and the street is another one | III, VC, SA | [P: simulated traffic](https://www.shamusyoung.com/twentysidedtale/?p=26762), [D: how GTA III to San Andreas handled traffic](https://mein-mmo.de/en/there-are-so-many-cars-in-gta-that-rockstar-needs-a-trick-to-manage-the-traffic,1191346) | cars erased "just outside your field of view" | safe | game/townlife.js (the same people all day, with homes and errands) | – | – | – |
| G2 | Townsfolk vanish or appear in plain view at dusk and dawn | Online, VI | [W: glitches in GTA Online](https://gta.wiki/w/Glitches_in_GTA_Online), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | "appear and disappear out of thin air" | fixed | game/townlife.js:416 (gone at 20 m), 419 comeOut, 423 (jump home) | Wait until he is out of the picture or behind a house; fade at a door. | S | P5 |
| G3 | Mission people vanish the moment the mission ends | VI, SA | [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s), [W: glitches in San Andreas](https://gta.wiki/w/Glitches_in_GTA_San_Andreas) | "disappearing in front of the player" | fixed | game/mission.js:1117; game/game.js:351, 615 | Keep them until out of the picture; let them walk off. | M | P5 |
| G4 | A person's body comes late | SA iOS, VI | [O: San Andreas iOS 2.2.21 notes](https://support.rockstargames.com/articles/7Msm1cKFKDc883qmhQBNDs/grand-theft-auto-san-andreas-mobile-title-update-2-2-21-notes-ios), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | "appearing abruptly instead of fading in"; patched | fixed | game/game.js:297, 335 (a name and no body until the model is in) | Ask for the models of the next stage early; no name, talk or blow before the body is there; fade in. | S | P5 |
| G5 | The same face again and again | III to V | [P: pedestrians in the series](https://sportskeeda.com/gta/5-features-associated-pedestrians-gta-series), [W: glitches in GTA IV](https://gta.wiki/w/Glitches_in_GTA_IV) | "clumping"; people "clone themselves" | fixed | game/systems.js:105 specFor (few built bodies) | Never the same body twice within 15 m; change cloth, height, hair. More bodies later. | M | P5 |
| G6 | Other people's horses are taken away in sight | III, SA | [W: glitches in San Andreas](https://gta.wiki/w/Glitches_in_GTA_San_Andreas), [O: GTA Trilogy update 1.04 notes](https://support.rockstargames.com/articles/6e6MeU5TnW1dGWUtFPBUa7/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-04-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch-pc) | parked cars gone; patched | fixed | game/player/rides.js:267 (over 170 m, seen or not) | Only when out of the picture. | S | P5 |

### H · Physics

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| H1 | A thing throws the player or his car into the sky | GTA IV, V | [P: GTA IV swing set](https://www.gamesradar.com/games/grand-theft-auto/weve-been-waiting-so-long-for-gta-6-that-someone-just-found-another-gta-4-swingset-glitch-after-18-years/) | funny, but it kills | does not apply | no physics engine: bodies move only by the game's own steps | – | – | – |
| H2 | The rules change with the frame rate | SA, IV, V | [O: GTA IV patch 8 notes](https://support.rockstargames.com/articles/4DH92vTMXDygNI5nFQGoy6/grand-theft-auto-iv-patch-8-title-update-notes-pc-only), [P: GTA IV last mission](https://www.purexbox.com/news/2020/11/gta_4s_final_mission_is_ridiculously_difficult_to_beat_on_xbox_series_x), [O: GTA V update 1.70 notes](https://support.rockstargames.com/articles/2Bg4OssFDYK9cgg0CBChnU/gtav-title-update-1-70-notes-ps5-ps4-xbox-series-x-s-xbox-one-pc) | the last mission of GTA IV "impossible" over 60 frames | fixed | everything runs on time; left: A13, and game/player/social.js:350, 354 (0.15 a frame) | Use the time in both turns. | S | P7 |
| H3 | Beaten, and then nobody can hurt him | Online | [O: GTA V update 1.15 notes](https://support.rockstargames.com/articles/4jOnjPDgdqluodorxPGeOs/gtav-title-update-1-15-notes), [P: god mode in GTA Online](https://www.dexerto.com/gaming/gta-online-god-mode-cheat-problem-players-furious-1669047/) | invincible players; patched many times | fixed now | game/player/tactics.js; game/systems.js:649 | After a lost fight on the road his strength stayed at 0 for good and blows did nothing. Now he gets up with 30. `22b844f` | – | test_openworld 8 |

### I · Animation

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| I1 | Frozen in a pose | IV, V | [W: glitches in GTA V](https://gta.wiki/w/Glitches_in_GTA_V), [W: glitches in GTA IV](https://gta.wiki/w/Glitches_in_GTA_IV) | "continues forever"; reload was the only way out | safe | game/player/acts.js:204 (any move, jump or button ends it); social.js:326 (a menu closes at 4 m) | See C8 for the man held. | – | – |
| I2 | A weapon in the hand while swimming | SA DE | [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch) | patched | safe | game/player/hero.js:345 (put away, shield hidden) | – | – | – |
| I3 | A grey dummy in place of a person | Trilogy | [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch) | models not moving in scenes; patched | fixed | game/game.js:346 (a brown capsule when no model loads) | Try once more, then another built body; never the capsule in play. | S | P7 |

### J · Horses and chariots

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| J1 | The own vehicle disappears, or is there twice | GTA V, SA | [P: GTA V vanishing vehicles](https://www.gamespot.com/articles/rockstar-working-on-fix-for-gtav-vanishing-vehicle-bug/1100-6414843), [W: glitches in San Andreas](https://gta.wiki/w/Glitches_in_GTA_San_Andreas) | "no way to recover a car"; Rockstar told players not to use garages | fixed now | game/player/mount.js:114, 140 | Two quick whistles made two horses; a horse left 250 m behind was replaced and stood there for ever. `0b1b6b5` | – | test_openworld 2 |
| J2 | Cannot get on unless standing still | SA DE | [O: GTA Trilogy update 1.04 notes](https://support.rockstargames.com/articles/6e6MeU5TnW1dGWUtFPBUa7/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-04-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch-pc) | patched | safe | game/player/hero.js:195 (only the distance counts) | – | – | – |
| J3 | A called vehicle drives through houses | III, SA | [W: glitches in GTA III](https://gta.wiki/w/Glitches_in_GTA_III), [W: glitches in San Andreas](https://gta.wiki/w/Glitches_in_GTA_San_Andreas) | cars in walls | fixed now | game/player/mount.js:300 | `b7fc88d` | – | test_openworld 5 |
| J4 | A called horse goes through trees and people, or pops up before him | III, SA | [W: glitches in GTA III](https://gta.wiki/w/Glitches_in_GTA_III), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | vehicles "appearing suddenly" | fixed now | game/player/mount.js:329 clearWay, 341 come | It goes round walls, trunks and carts; held up, it comes on from behind the camera. `31b3e6f` | – | test_openworld 5b |
| J5 | Turning on the spot swings the team through walls and people | III, VI | [W: glitches in GTA III](https://gta.wiki/w/Glitches_in_GTA_III), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | clipping into each other; patched | fixed now | game/player/mountcollide.js:79 turnBlocked; mount.js:263 | It backs a step and turns; shut in on all sides it still turns. `c90c0fd` | – | test_openworld 5c |
| J6 | Beams and low roofs cut through the rider | VI | [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | clipping; patched | fixed now | game/player/mount.js:222 headHits | `64dfdef` | – | test_openworld 5c |
| J7 | Drivers swerve into the player | GTA V, Online | [P: NPCs' aggressive driving](https://sportskeeda.com/gta/news-gta-online-fans-frustrated-npcs-aggressive-driving-skills) | "actively try to ram into them" | safe | game/player/rides.js:333 (carters and riders stop and call out); townlife.js:523 (people step aside) | – | – | – |

### K · Water and climbing

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| K1 | Falls in the water and is dead | GTA III, VC | [P: Tommy still cannot swim](https://www.pushsquare.com/news/2021/11/no-tommy-vercetti-still-cant-swim-in-gta-vice-city-on-ps5-ps4) | 20 years of jokes; swimming asked for | safe | game/player/moves.js:126 (he swims; no drowning) | – | – | – |
| K2 | Taken for swimming while he stands on a deck | SA DE | [O: GTA Trilogy update 1.04 notes](https://support.rockstargames.com/articles/6e6MeU5TnW1dGWUtFPBUa7/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-04-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch-pc) | water collision in a park; patched | fixed | game/player/moves.js:103, 126 (looks at the river bed only) | On a deck, a ferry or a moat bridge over deep water he would sink through. Compare the floor with the water. | S | P2 |
| K3 | Ladders kill | GTA V | [P: the worst ladders](https://www.pcgamer.com/the-best-and-absolute-worst-ladders-in-pc-gaming/) | "die getting onto a ladder, getting off a ladder" | safe | game/curio.js:291 (one press, a fixed way up); no fall damage | – | – | – |

### L · Camera

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| L1 | The aim or scene camera is inside a wall | Trilogy, VI | [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | patched | fixed now | game/camclear.js; game/game.js:1240 | The follow camera was safe (main.js:763). `c4020c1` | – | test_openworld 6 |
| L2 | In a narrow place the hero's own back fills the picture | SA DE | [O: GTA Trilogy update 1.03 notes](https://support.rockstargames.com/articles/jRwZeYiabxjqQAEWbHxz4/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-03-playstation-5-playstation-4-xbox-series-x-s-xbox-one-pc) | "CJ's face could block the camera"; patched | fixed now | game/camclear.js NearHide; main.js | He is not drawn while the camera is under 0.85 m from his head. `eba9386` | – | test_openworld 6 |
| L3 | The camera swings back behind the vehicle by itself, with no way to turn it off | GTA IV, V, VC DE | [F: the camera is too slow (GTA IV)](https://gtaforums.com/topic/341831-camera-is-way-to-slow-in-tracking-vehicle/), [F: GTA V, the camera swings back by itself](https://steamcommunity.com/app/271590/discussions/0/611703999972682423/) | asked for since 2008; players wrote their own fix | fixed now | game/player/view.js:30; Settings, Riding camera | On, Slow, Off. `f49370c` | – | test_openworld 5d |
| L4 | The camera goes under the water | VI, Trilogy | [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s), [O: GTA Trilogy update 1.02 notes](https://support.rockstargames.com/articles/4xRbZ2bl6Nc4E0FzzOdgFg/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-02-playstation-5-playstation-4-xbox-series-x-s-xbox-one-switch) | "disconnecting from the player"; patched | fixed now | game/camclear.js camFloor; main.js | 0.2 m over the river too, for every camera. `eba9386` | – | test_openworld 6 |

### M · Saves

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| M1 | The save is broken and there is no way back | III, VC, V | [O: GTA III corrupted save](https://support.rockstargames.com/en-US/articles/7jizMVGXg8VpVwGWCTnZ9B/grand-theft-auto-3-gta-3-ps2-save-game-will-not-load-corrupted-save-game), [P: the Vice City ice cream factory save](https://www.looper.com/864753/the-bug-that-almost-ruined-grand-theft-auto-vice-city/), [O: no further missions showing up in GTA V](https://support.rockstargames.com/articles/2anfBi4NMr3QqtUMeum51b/what-to-do-if-no-further-missions-are-showing-up-in-gtav-story-mode) | years of play lost; "corrupted saves cannot be repaired" | fixed | ui/ui.js:823 (says "broken" and stops); saves.js:44 writes a .bak nobody reads | Try the .bak, then the next newest save, and say which one was opened. | S | P4 |
| M2 | It says it saved, and it did not | Online, VI | [O: loss of GTA Online characters, cars, rank](https://support.rockstargames.com/articles/p6IBHaAKjf4WTRlkPSrfA/loss-of-gta-online-characters-cars-rank-items-apartments), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | lost cash, items, characters | fixed | ui/ui.js:905 (shows "Saving" also when it failed) | On false: a clear line and "Free some space"; try again in a minute. | S | P4 |
| M3 | A load goes wrong and the broken game is then saved over the good ones | VC, V | [P: the Vice City ice cream factory save](https://www.looper.com/864753/the-bug-that-almost-ruined-grand-theft-auto-vice-city/), [O: no further missions showing up in GTA V](https://support.rockstargames.com/articles/2anfBi4NMr3QqtUMeum51b/what-to-do-if-no-further-missions-are-showing-up-in-gtav-story-mode) | – | fixed | ui/ui.js:803 (an error is written down, play starts, autosaves go on) | After a failed load go back to the title; no autosave until a load or a new game is whole. | S | P4 |
| M4 | The old save is taken for the new one | Online, V | [O: loss of GTA Online characters, cars, rank](https://support.rockstargames.com/articles/p6IBHaAKjf4WTRlkPSrfA/loss-of-gta-online-characters-cars-rank-items-apartments) | "far behind their story progress" | fixed | ui/saves.js:69 (by the clock of the device) | A changed clock picks an old save. Add a running number to each save; show chapter and play time. | S | P4 |
| M5 | After a load he, or his car, stands inside something | San Andreas | [W: glitches in San Andreas](https://gta.wiki/w/Glitches_in_GTA_San_Andreas) | "the car will be inside the lamp post" | fixed | main.js:973 placeKm (the exact spot, untested) | After a load ask the free spot within 2 m (with A11). | S | P2 |
| M6 | The app is removed or the browser cleared: all is gone | SA iOS, Online | [F: progress lost after the app was removed](https://discussions-jp-prz.apple.com/thread/251998653), [P: GTA$500,000 after the launch problems](https://www.gamespot.com/articles/rockstar-to-give-gta-online-players-500-000-after-technical-hiccups/1100-6415533/) | "lost all progress" | fixed | ui/saves.js (this device only) | Save to a file and open from a file; later the Sabha server or a cloud. | M | P4 |
| M7 | A crash in free play costs an hour | SA iOS | [F: San Andreas](https://apps.apple.com/us/app/id763692274) | a finished mission had to be played again | fixed | ui/ui.js:917 (after missions, choices and side work only; the closed app is covered by resume.js) | Also every 5 minutes of quiet free play. | S | P4 |
| M8 | An update breaks old saves | GTA V | [O: no further missions showing up in GTA V](https://support.rockstargames.com/articles/2anfBi4NMr3QqtUMeum51b/what-to-do-if-no-further-missions-are-showing-up-in-gtav-story-mode) | "sometimes after a Title Update" | fixed | ui/saves.js:6 (a version is written, never read) | Read it; one step for each version; keep one save of each kind in the tests. | S | P4 |
| M9 | His choice of weapon is forgotten | GTA Online | [O: the weapon wheel goes back to its default](https://support.rockstargames.com/articles/5RexdOv7TNhoMQhlTW9vSO/how-to-set-default-weapons-in-the-weapon-wheel-for-gta-online) | set again at each start; an own support page | fixed | ui/session.js:75 snapshot (what he owns is saved in econ.kit; the one on his back, the one in his hand and the quick slots are not) | Save back, selected, shield and quick slots. | S | P4 |

### N · Screen, map and route

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| N1 | No map, or the route is wrong or missing | III, V, VI | [O: lack of in-game map in GTA III](https://support.rockstargames.com/articles/1fFkT735dys8pMIwvk3Q74/lack-of-in-game-map-in-gta-iii), [P: two things GTA V still gets wrong](https://kotaku.com/two-important-things-gta-v-is-still-getting-wrong-1405642943), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | lost in the dark; the route line patched in VI | safe | ui/map.js; ui/radar.js:27; ui9/world | – | – | – |
| N2 | The route goes through walls or closed ways | IV, V | [W: GPS](https://gta.fandom.com/wiki/GPS) | "closed roads are not taken into account" | fixed | ui/radar.js:85 (no way found: a straight line) | Draw it dashed and to the nearest reachable place; say "no road". | S | P7 |
| N4 | Text too small | GTA IV, V | [P: fonts in console games are too small](https://www.gamepressure.com/editorials/fonts-in-console-games-are-definitely-too-small/zc156) | "never completed it" | safe | ui/access.js (Large text), doc 11 | – | – | – |
| N5 | Collectibles with no count or help | IV, V | [P: the main issue with GTA V collectibles](https://sportskeeda.com/gta/what-s-main-issue-gta-5-collectibles) | a whole map for one small reward | safe | ui/kirti_ui.js; game/curio.js (a reward every nine) | – | – | – |
| N6 | Left-over test keys and parts of other versions | Trilogy | [P: the Trilogy's launch](https://www.tomsguide.com/news/gta-trilogy-suffers-the-worst-launch-since-cyberpunk-2077) | "unfinished" | fixed now | main.js:532 | One key made him fly through walls at 56 km/h, others took the camera. Now only with the debug view. `ee334d4` | – | test_openworld 10 |

### O · Speed, loading and long play

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| O1 | Minutes of loading | GTA Online | [P: a fan fixes GTA Online loading](https://www.tomshardware.com/news/gta-online-load-time-fix) | 6 minutes, cut to under 2 by a fan | safe | main.js:290 (start tile first, the rest behind the title); test_speed.mjs holds the line | – | – | – |
| O2 | Slower and slower the longer you play | GTA V | [F: GTA V slower the longer you play](https://steamcommunity.com/app/271590/discussions/0/611703999964848676) | "it got worse the longer they played" | fixed | world.js:544 (a tile once loaded stays for good); game/game.js:663 (the hero's track grows for ever) | Drop tiles over 2 km away; keep the last 300 steps of the track. | M | P7 |
| O3 | Buildings pop in while riding fast | GTA V PS3 | [P: GTA V pop-in on PS3](https://gameinformer.com/b/news/archive/2013/09/19/report-digital-version-of-gta-v-shown-to-perform-worse-than-retail-copy--.aspx), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | a skyscraper came and went | safe | main.js:801 stream (the ring of tiles round him, 1 km ahead); a gallop is 12 m/s | – | – | – |
| O4 | Black screen, no way on | V, Online, VI | [O: GTA V update 1.61 notes](https://support.rockstargames.com/articles/5aud9bTiQluHnVEP6x7YRp/gtav-title-update-1-61-notes-ps4-ps5-xbox-one-xbox-series-x-s-pc), [O: GTA V update 1.38 notes](https://support.rockstargames.com/articles/4tqCrAL0xg81W6Ie00Kfx3/gtav-title-update-1-38-notes-ps4-xbox-one-pc), [O: GTA VI update 930.087.001 notes](https://support.rockstargames.com/articles/2Xfk96a8GyQSMKFrogTzNL/gtavi-title-update-930-087-001-notes-ps5-xbox-series-x-or-s) | the most patched bug of all | safe | game/game.js:1014 fadeThen (always lifts); ui/ui.js:803; main.js loadRest | – | – | – |
| O7 | A loading screen that never ends | GTA V | [O: stuck on the loading screen of story mode](https://support.rockstargames.com/articles/1rCOBRlesge4QbDh6N7GqA/stuck-on-loading-story-mode-screen-when-playing-grand-theft-auto-v-on-console) | "left it for 5 hours" | fixed | ui/ui.js:803 enterPlay; world.js:544 (a fetch that hangs has no time limit) | After 30 s without progress: try again once, then say so, with Back to title. | S | P4 |
| O5 | Crashes and bad speed at the start on PC and phones | IV, SA Android, Trilogy | [P: GTA IV PC launch](https://www.neowin.net/news/pc-launch-of-gtaiv-plagued-with-performance-issues), [P: San Andreas on Android](https://www.phonearena.com/news/GTA-San-Andreas-has-a-bumpy-launch-on-Android_id50588), [P: the Trilogy's launch](https://www.tomsguide.com/news/gta-trilogy-suffers-the-worst-launch-since-cyberpunk-2077) | 1,700 one-star reviews; refunds | safe | render/quality.js, thermal.js (steps by GPU, heat and frame time) | – | – | – |
| O6 | An update makes it slower | GTA V | [P: a GTA V update hurts performance](https://www.pcgamer.com/gta-5s-latest-update-reportedly-degrades-performance) | – | safe | test_speed.mjs with a stored baseline | – | – | – |

### P · Phones and controllers

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| P1 | He walks or runs by himself | VC, SA | [O: character moves by himself in Vice City](https://support.rockstargames.com/articles/4wAsI3KMRFDO4a9glaQQBJ/character-randomly-moving-around-in-gta-vc) | Rockstar: unplug the unused controller | fixed now | ui/controls.js:399 (a call with a finger on the stick) | He ran on and the stick was dead. `ab50ad2` | – | test_openworld 7 |
| P2 | An unused, worn controller moves him | VC | [O: character moves by himself in Vice City](https://support.rockstargames.com/articles/4wAsI3KMRFDO4a9glaQQBJ/character-randomly-moving-around-in-gta-vc) | same page | fixed | ui/ui.js:1099 (the first controller always counts, 0.2 dead zone) | Only a controller that pressed a button lately; dead zone 0.25; let go when another device is used. | S | P7 |
| P3 | Touch controls make missions impossible | SA mobile | [F: San Andreas](https://apps.apple.com/us/app/id763692274), [O: San Andreas mobile update notes](https://support.rockstargames.com/articles/KlYrReNNBKJIkCUhUb0bR/grand-theft-auto-san-andreas-mobile-title-update-notes-android-and-ios) | "I cannot do any 4 of the missions" | safe | ui/controls.js (buttons by what he does), touch_editor.js, aim assist; every mission is tested by touch | – | – | – |

### Q · Playing together (branch ui9/multi)

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| Q1 | Cheats: speed, teleport, money | GTA Online | [O: BattlEye FAQ](https://support.rockstargames.com/articles/1nenwhZlVrJY6CTFeSS2Fx/grand-theft-auto-battl-eye-faq), [P: accounts wiped](https://pcgamer.com/rockstar-surprises-players-who-exploited-a-gta-online-glitch-by-wiping-their-accounts-completely), [P: god mode in GTA Online](https://www.dexerto.com/gaming/gta-online-god-mode-cheat-problem-players-furious-1669047/) | "getting out of hand"; accounts wiped | safe | server/sabha/room.js:93 state, 130 strike, 429 pay (the server decides) | – | – | – |
| Q2 | Nobody can hurt the cheater | GTA Online | [P: god mode in GTA Online](https://www.dexerto.com/gaming/gta-online-god-mode-cheat-problem-players-furious-1669047/), [O: GTA V update 1.15 notes](https://support.rockstargames.com/articles/4jOnjPDgdqluodorxPGeOs/gtav-title-update-1-15-notes) | "permanently off-radar god mode" | fixed | server/sabha/room.js:172, 532 (the page says "I block", for ever and free) | Give the block a breath on the server; no blow while blocking. | S | P8 |
| Q3 | Killed again and again for nothing | GTA Online | [P: passive mode](https://www.gtaboom.com/GTA_Online%27s_Passive_System_Might_Need_Tweaks) | "they'll just find someone else to harass" | safe | server/sabha/room.js:138 (blows count only in a bout both accepted; none in the Sabha) | – | – | – |
| Q4 | Pestered: no way to send someone away | GTA Online | [P: passive mode](https://www.gtaboom.com/GTA_Online%27s_Passive_System_Might_Need_Tweaks) | players hide in invite-only rooms | fixed | server/sabha/room.js:192 (a challenge every moment); no mute, no vote | 30 s between two challenges to the same player; "Do not disturb"; the room's maker or a vote can send one out. | S | P8 |
| Q5 | The host leaves and all are stuck | GTA V | [O: GTA V update 1.64 notes](https://support.rockstargames.com/articles/2CxAWnvruYhrsrUE3RvkYm/gtav-title-update-1-64-notes-ps5-ps4-xbox-series-x-s-xbox-one-pc), [O: GTA V update 1.72 notes](https://support.rockstargames.com/articles/0ExWSr9Bvq5Putzsn5w54/gtav-title-update-1-72-notes-ps5-ps4-xbox-series-x-or-s-xbox-one-pc-enhanced) | stuck in lobbies; patched for years | safe | server/sabha/server.js (no host: the room is on the server) | – | – | – |
| Q6 | The line drops and everything is lost | GTA Online | [O: heist progress will be reset](https://support.rockstargames.com/articles/1VSGf6FVCkRRHPnjt1FPRH/progress-will-be-reset-message-in-gta-online-the-doomsday-heist), [P: GTA$500,000 after the launch problems](https://www.gamespot.com/articles/rockstar-to-give-gta-online-players-500-000-after-technical-hiccups/1100-6415533/) | heist progress reset; characters gone | fixed | ui9/multi sabha_play.js:85 (a word, and out); room.js:47 (purse and wins deleted) | Keep the place for 2 minutes with a secret token; join again by itself; put him back in his team. | M | P8 |
| Q7 | One leaves and the others wait | GTA Online | [O: GTA V update 1.61 notes](https://support.rockstargames.com/articles/5aud9bTiQluHnVEP6x7YRp/gtav-title-update-1-61-notes-ps4-ps5-xbox-one-xbox-series-x-s-pc), [O: GTA V update 1.64 notes](https://support.rockstargames.com/articles/2CxAWnvruYhrsrUE3RvkYm/gtav-title-update-1-64-notes-ps5-ps4-xbox-series-x-s-xbox-one-pc) | – | fixed | server/sabha/room.js:47 (after a leaver nobody asks whether the race is over) | In remove() do what quitContest does. | S | P8 |
| Q8 | Blows through walls between players | GTA Online | [O: GTA V update 1.12 notes](https://support.rockstargames.com/articles/4Y5yT501BiOkkGG2UzVhZF/gtav-title-update-1-12-notes) | killed in their own house; patched | fixed | server/sabha/room.js:130 (no walls on the server) | Give the server the town's wall boxes, or refuse a blow when both pages report a wall. | M | P8 |
| Q9 | Waiting for others for ever | GTA Online | [P: GTA Online is full of abandoned modes](https://kotaku.com/gta-online-is-full-of-abandoned-modes-1822637245) | 20 minutes to fill a heist; empty modes | safe | server/sabha/rules.js (each lobby has a time; it starts with those who came) | – | – | – |

### R · Stealth and rigid rules

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| R1 | Forced stealth that feels unfair | San Andreas | [P: worst forced stealth](https://gamingbolt.com/15-worst-forced-stealth-sections-in-video-games/15), [D: Vermeij on the stealth of San Andreas](https://www.gamesradar.com/games/grand-theft-auto/gta-san-andreas-devs-regretted-adding-stealth-rockstar-veteran-says-we-ended-up-stretching-ourselves-too-thin/) | the makers "regretted adding" it | safe | game/game.js:827 watcherSees (a cone, a line of sight, a meter to fill), 805 postGuards; two fails and Skip | – | – | – |
| R2 | Must eat or starve | San Andreas | [P: most annoying things in San Andreas](https://sportskeeda.com/gta/10-annoying-things-gta-san-andreas) | a player who forgets can die | does not apply | no hunger in the game | – | – | – |
| R3 | Rain inside houses, rain too thick to see | Trilogy | [O: GTA Trilogy update 1.03 notes](https://support.rockstargames.com/articles/jRwZeYiabxjqQAEWbHxz4/grand-theft-auto-the-trilogy-the-definitive-edition-title-update-notes-1-03-playstation-5-playstation-4-xbox-series-x-s-xbox-one-pc) | patched | does not apply | no rain in the game yet | – | – | – |

### S · Found in our own code on the way (no GTA source claimed)

| id | problem | game | sources | how players felt it | our status | where in our code | why, or the fix | size | who |
|---|---|---|---|---|---|---|---|---|---|
| E4 | Punished for riding past | ours | – | – | fixed | game/campaign.js:318 (−1 Dharma after 180 s, even when he never saw them) | Only when he came within 40 m and they called to him. | S | P5 |
| F6 | A witness who is stuck still reaches the watch | ours | – | – | fixed | game/player/heat_witness.js:241 | After three blocked tries he "arrives". Let him give up instead, unless he is within 15 m. | S | P5 |
| F7 | Seized while riding: he stays where he was | ours | – | – | fixed now | game/player/heat.js:376 | `3e9872c` | – | test_openworld 1 |
| I4 | Thrown far when the map's centre moves | ours | – | – | fixed | game/player/hero.js:180 shift (a vault, a seat and a hold keep the old numbers) | Shift moves.action and acts.busy too. | S | P2 |
| N3 | Names on top of each other, on the fallen, or the same twice | ours | – | – | fixed | game/game.js:1403 updateTags; 1169 nearestTalkable (also offers "Talk" to a man on the ground) | No name on the fallen; one name when two overlap; a number or a trade when two share a name; no talk with a foe or the fallen. | S | P1 |
| S1 | The palace loses its roof from 200 m and ends as pale stripes; the gate towers are gone | ours | – | – | fixed now | render/pieces.js bigFace; render/landmarks.js; render/phone.js phMarkFade | The large faces are drawn as far as the walls; past that a plain shell of the palace and the gates, one draw for all, fades out over 1 500 m. | – | test_roofs; test_landmarks (phone, full and weak, and the low tier) |
| S2 | The ground is cut away at story places: up to 90 % of the earth in view, one sees blue | ours | – | – | fixed now | world.js chunkMesh (isGround); land/land.js clearTile | `0f9faf35` | – | test_ground: 27 places, phone and low tier |
| S3 | People seem to float: the sun's shadow begins 17 to 24 cm beside the feet | ours | – | – | fixed now | render/look.js fitBias; render/quality.js low; people.js contactShadow | The bias follows the size of a point of the map (it was one number for every map); the low tier's map has 7 cm a point, not 15; a stronger soft patch under the feet. | – | pictures before and after; no test of its own |
| S4 | A race's rivals drive through the trees beside the course and through the hero's chariot at the start | ours | – | – | fixed | game/systems.js race (rivals are timed along the course) | Keep them a car's length off walls, trees and each other. | M | P1 |
| S5 | A townsman's cart stands with its pole in a wall | ours | – | – | fixed | game/townlife.js (where carts stand) | Ask the free spot with the length of the cart and its team. | S | P1 |
| S19 | Six points at a lotus stalk change water at each step, where a built tile meets the open land | ours | – | – | open, small, not before the APK | the two waters cross the stalk a hair apart (land/terrain.js layWater, the tile's own water); seen at the Hindon | Without the plants no point fights: it is not the water. An offset by the slope takes the points away and the river with them (it ended 97 m off instead of 429). | S | test_river_edges |
| S18 | A sandbank in the Ganga that the map draws as water (km 10.31 / 7.60) | ours | – | – | open, small, not before the APK | land/terrain.js; the map's river | About 55 squares of 10 m lie 40 cm above the water. No road within 350 m and no place within 850 m of the 235 places looked at; 352 more places were not measured. | S | – |
| S17 | A driver whom the gold line leads into a side street of the capital stays stuck at its mouth | ours | – | – | fixed | land/street_lanes.js (world.js loadTile) | The market's rows ran down the main street across the mouths of the side streets. Now a set in a mouth moves along its row to the next gap: Hastinapura 52 things, none gone; Varanavata 77, 3 gone. | – | – | test_street_lanes: a team 2.5 m wide, on the eight tiles; in the unbuilt towns' plans up to 15 things go |
| S16 | A few pin-holes in the ground beside the festival ground (loc_pashupati_festival), looking north | ours | – | – | open, small, low tier only | tile t_07_09, km 7.098 / 9.906 and 7.093 / 9.912, 13 to 20 m before him | Cause not known. Seen on the low tier in three runs of test_ground: 0, 2 and 8 of 54,320 looks; on the phone 0 in all three. No road within 370 m. On 23 December five fresh loads on the low tier on GitHub: 0 in all five, so there was nothing to name (the test now says which piece is open and whether it stays, GROUND_ONLY and GROUND_TIMES). Not repaired. | S | – |
| S15 | A scene's start on the lowest sand of a bank is not moved up when the place itself lies low | ours | – | – | open, small, not before the APK | game/shore.js dryStart (`if (!dry(place)`) | Nobody stands in the water today: the lowest start lies 18 cm above it (loc_hindon_tow_start, ch04_prep_hide_the_boat). A place under 50 cm above the water is taken for a bath and left as it is; it should be one only when its ground lies under the water. | S | – |

---

## 4 · Fixed on this branch

| commit | what was wrong | how it showed |
|---|---|---|
| `40f1d40` | The palace, the gates and halls of timber lost their roofs from 160 m | the main street from 200 m |
| `0f9faf3` | The ground was cut away at story places | up to 90 % of the earth in view was missing, blue under his feet |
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
| `31b3e6f` | A called horse went through trees and carts, and popped up 5 m before him | whistle in a street with trees |
| `c90c0fd` | A turning team swung through house walls | turn a chariot beside a wall |
| `64dfdef` | The rider's head went through beams and eaves | ride at a porch |
| `eba9386` | His back filled the picture in narrow places; the camera went under the river | back against a wall; swim and look up |
| `f49370c` | The riding camera could not be turned off | – |
| `ce81ccf` | Left the one he follows too far behind: failed with no warning | any tail or escort with a distance limit |

## 4b · Fixed on `ui10/solid` (packages P1 and P2)

The owner's picture of 22 December (ch02, the two grooms: the hero in a groom, a fallen man through his legs and against the wall, two names on each other, "Talk" on a man to knock down) started this branch. One module keeps bodies apart for every mission and system: `game/solid.js`, with the list of bodies in `game/solid_bodies.js` and the tests' overlap detector in `game/solid_probe.js`. `?solid=0` turns it all off (the game as it was), which is how the "before" numbers are taken.

Checks: `preview/test_solid_rules.mjs` runs the detector and the separation in node on a small world with walls, a trunk and a cart (51 checks, two seconds). `preview/test_solid.mjs` plays the real town in a browser; which of its parts have been run is said in the branch's report.

| id | what was done | where | checked by |
|---|---|---|---|
| A1 | Overlapping bodies are eased apart last each frame (hero, mission people, walkers, mounts, animals within 26 m), never through a wall, a trunk or a prop; a body put somewhere (spawn, teleport, cutscene end, get-off) is checked and moved to the nearest free spot; men fighting the hero keep 1.05 m from him and 0.85 m from each other | solid.js step, clearAt, safeSpot | rules: grooms, brawls, placing, crowd; test_solid: grooms, town, brawl, place, missions |
| A2 | A falling body is turned (and its feet slid) until head to feet is clear of walls, trunks and people, lifted onto the ground, tilted with the slope, and held: it no longer turns to face the hero. People are eased round it | solid.js lie, lieClear, rise | rules: grooms, brawls (also in a 2.4 m lane) |
| A3 | Only a step that takes him nearer to the person, trunk or prop he touches is refused; a man on the ground does not stop him | main.js bumpInto(p, from); game.js bump(p, from); moves.js stepOne | test_solid: hero |
| A5 | People stand on a plinth or step up to 0.65 m over the bare ground, as the hero does | game.js ground | detector: "feet under ground"; node: test_doc21 A5 |
| A6, B1 | Held up for 2 s, a person asks the radar's walk grid for a way round and walks it; straight on only out of sight (over 40 m) or after 18 s; out of sight with no way for 13 s he is set at his goal's free spot | game/detour.js; systems.js step | not yet checked by a test of its own |
| A8 | The two unchecked side steps are off; the separation's own move tests the wall at three heights and tries along it | game.js updateNpcs; systems.js keepNear; solid.js ease | rules: "a man walked at another by a wall" |
| A9 | He is set down behind the hero only while nobody looks (neither he nor the spot in the picture), else he runs faster; past 45 m in any case | systems.js keepNear, headway.js seen, ways.js nearlySeen | test_solid.mjs follow, test_ways.mjs (A9) |
| A11, M5 | The free-spot finder also asks for walls at three heights, trunks, props and people; a save put back uses it | main.js freeSpot, placeKm | rules: placing; test_solid: hero (300 asks) |
| A12 | Every frame the hero is eased out of any wall nearer than his shoulder (rays at three heights, eight ways round) | solid.js unpress | rules: "walking along a wall, leaning into it" |
| A13 | A long step is cut into pieces of 0.3 m, each tested | moves.js stepMove | test_solid: hero |
| A14 | No vault when its landing is in a wall, a trunk, a prop or a person | moves.js landClear | node: test_doc21 A14 |
| A15 | Carts, stalls, wells, troughs and straw heaps stop the hero (the list horses used); people are kept out of trunks and the big props | main.js bumpInto; mountcollide.js solidHit; solid.js trunkAt | test_solid: hero |
| A16 | Within 3 m of a tile's edge the next tile's walls count | main.js wallAhead | node: test_doc21 A16 |
| B4 | Water over 0.5 m deep stops a walking person | game.js stepClear | node: test_doc21 B4 |
| B5 | A fighting foe comes from up to 160 m | systems.js npcTask | – |
| I4 | The origin's shift moves a vault's ends and a seat's spot | hero.js shift | node: test_doc21 I4 |
| K2 | A floor at the water's height or over it under his feet: he stands, he does not swim | moves.js depthUnder | node: test_doc21 K2 |
| N3 | No name over a fallen man; two people of one name within 25 m are numbered ("Ashvapala 1", "Ashvapala 2"); a name that would lie on another is lifted over it or hidden; no "Talk" on a man who lies there, fights or flees | game.js updateTags, nearestTalkable; ui/label_declutter.js | rules: names; test_solid: grooms, labels |
| K9 | Nothing solid holds him fast: a step straight off a wall is free however near he stands, so is one out of a post he stands in, and who is shut in on all sides (less than 4 m2 of floor; a cell or a room is left alone) is put on the nearest free ground, at most 4 m off, not through a wall, not out of a room or into one (Naga village: 29 cm from a hut every way was refused, 900 s; the city's people dropped where his step came from, so no step out of a post was free on the page). Not looked at: the towns' tiles beyond the four round the school, stages with a tunnel or a shut door | land/towns.js wallAhead, player/mountcollide.js bumpSolid, player/closed_in.js, city_life.js hang | node: test_walk_free |
| (new: fire) | A burning pyre is hot 2.25 m round its middle, not on 22 by 16 m of open ground north of it (that was the burning house of lac's); a pyre lit beside him in a scene or a song does not burn him while it holds him there | dangers.js hot | node: test_fires |

Also done here, from the pictures of the merged mission branches: foes that a fight brings near from far off stand on an arc, each on his own place (systems.js, the "brought to 20 m" rule: they all came to one spot); a companion who walks with the hero steps out of the line between the camera and the hero (solid.js step 2b: his head and spear filled the picture), and the detector reports a standing person in that line as `camera/person in the way`; a mission's chariot or cart is stood on open ground (game.js spawnProp); a body found in the body of a wall is put out of it (solid.js unpress); the follow camera stops just before a wall that is nearer than 0.6 m behind the hero instead of 0.6 m back inside it (main.js updateCamera).

Deliberate contact that stays (solid_bodies.js `EXEMPT`): the hero on his horse or chariot, a chariot's passengers, a townsman on his own horse or cart, the swing into the saddle, the hold of a takedown, a chariot and its team, a person sitting on a seat, a keeper in his stall.

Later on the same branch, from pictures of the full page:

- A fallen man is checked by his real bones a few times a second: an end that lies in a wall slides him back out (`game/solid.js` lie). In a lane 2.3 m wide the worst case went from 25 cm for 6 s to 5 cm for 0.15 s.
- The standing copy of a chariot the hero has driven stays away for the rest of the mission (`game/prop_looks.js` hideDriven): it came back on the spot of his own chariot, two in one.
- A race rival's chariot is a body of its own for the detector (`game/solid_bodies.js`). They keep lanes of their own since (`game/race_lane.js`).
- The rider sits 6 cm higher (`game/player/mount.js` seat).
- Two carts or chariots that a mission puts down at one place stand beside each other with a man's way between them (`game/set_down.js` byCars), and a piece to be taken lies beside a cart, not in it, under it or between its horses (`game/settled.js`). They stood in each other in ch04 horses, ch05 camp, ch09 tribute, ch15 and ch16 (Karna's chariots), and in ch17_fuel_for_the_pyres, which stood still at the ghee under them; the last harness part of ch02_sons_of_the_reins lay in the side of Bhanu's chariot, and the honest player went round it for 900 s (run wt1 of 25 December). Checks: `test_hand_reach.mjs`, on open land for every stage; `test_put_down.mjs` on the town's tiles.
- "Fists only" is kept: 22 goals of 20 missions said it (goal, hint, fail reason or tip) and the hero drew his copper sword by himself, the others theirs. `params.fists`: `true` the lesson of the first fight, `"all"` nobody has a weapon, `"mine"` only he puts his away (the other has a knife or a staff by the story); `weapons_allowed`: what he may hold all the same (`goad`, `spear`); `unarmed`: the men have none, his own stays his deed (`game/player/fair_fight.js`). Check: `test_fists.mjs`, words and rule together, both ways.
- Two carts or chariots that a mission puts down at one place stand beside each other with a man's way between them (`game/set_down.js` byCars), and a piece to be taken lies beside a cart, not in it, under it or between its horses (`game/settled.js`). They stood in each other in ch04 horses, ch05 camp, ch09 tribute, ch15 and ch16 (Karna's chariots); the last harness part of ch02_sons_of_the_reins lay in the side of Bhanu's chariot, and the honest player went round it for 900 s (run wt1 of 25 December). Checks: `test_hand_reach.mjs`, on open land for every stage; `test_put_down.mjs` on the town's tiles.
- Who a mission puts down on the place of a chariot or cart steps beside it, on the side he is nearer to (`game/set_down.js` stepBeside, `game/settled.js` beside); not who rides, drives or is carried. On open land, with every mission's stages and eight turns of the cars, 101 of 184 people and horses that share a place with a car stood in it at least once (Karna between the horses of his own chariot in ch16 harness); now none. The horses that wait to be yoked (ch02, ch08, ch16, ch17) were drawn as a second chariot in the first, or in a knot; they are horses now, side by side with a man's way between, their heads the way of the car. Check: `preview/test_hand_reach.mjs`, on the town's tiles `preview/test_put_down.mjs`.
- The carter's cart and the horseman of the street are set down only where the whole of them has room: no wall beside them, no stall, coop or trunk in the way, the place to turn at both ends (`game/player/rides.js` roomy). Only the line down the middle was asked: on the towns' tiles 48 of 60 stretches led the cart through a wall, a stall or a coop, 35 of 59 the horse (run ro_brawl of 25 December: a cart in a wall for 3.2 s and in a chicken coop for 5.9 s, in the lane at 8.7065, 9.1659 km). The search goes on further out (up to 95 m, out of the picture) and for a shorter stretch, a little in every frame. The streets are as full as before: 30 walks of five minutes each, carts within 100 m of him on the average 0.31 for 0.35 in Hastinapura and 0.47 for 0.47 in the potters' village, horsemen 0.35 for 0.36 and 0.45 for 0.45 (a computer). On a phone two of the three kinds stand at a time, and it was always the tied horse and the cart: nobody ever saw a horseman. Now they take turns, and who has been there two minutes and is out of sight makes room: in 30 of 30 walks all three were there. Check: `test_cart_room.mjs`.
- Who runs away and gets away counts as beaten (`down` and `fled`). He was laid flat for it in the middle of his run, 16 to 40 m from the hero: the "fallen man in the ground" of the runs sol_base and wg_solid (24 December: one and three men, 11.6 to 13.1 cm under the ground, all at 14.6 s, 14 s after they had turned to run). Now he runs on, no foe any more, and goes when nobody sees him, at the latest after 60 m or 20 s; a blow that meets him on the way fells him (`game/player/tactics.js` fled, `game/solid_bodies.js`, `game/acting.js`); check: `test_solid_rules.mjs`, "who got away", and `test_runs_on.mjs`, red before.
- An act of touch that the story asks for (`n.contact` of `game/acting.js`) is on the list of deliberate contact (`EXEMPT.touch`).
- **After the APK:** in the 2.4 m lane with three men down a fighter steps on a fallen one (test_solid brawl_lane, run cj_solid 25 December: two men of the same band, 0.68 s and 0.53 s, 21.2 cm and 13.3 cm deep); the lens in a head 0.7 s, 22.6 cm (0.15 to 0.7 s in the runs before). Never the companion. The brawl is another one in every run: a run without these touches proves nothing.
- **Still open:** a townsman's cart that stands with its pole in a wall; a follower of the test robot, which walks through houses.
- A man knocked back does not end at a wall's face (`game/player/melee.js` knock asks `solid.clearAt`); a fallen man's feet come off the wall before he is laid, and both his sides are checked along him (`game/solid.js` offWall, lieClear). The lane case is 0 now, with no allowance for the fall.
- A race that names no vehicle drives the mission's own chariot (`game/systems.js` missionCar): the hero drove a second one of his own on the spot of the standing one (the first charge, 142 s).
- The step out of the line of fire (`game/accident.js` clearLine) goes only onto a free place: the other side, else he stays.
- The elephant and the herds of the open land are bodies for the step and the detector (`game/solid_bodies.js`); the walls of the land's places count for the step (`game/solid.js` collider). The detector does not yet measure the land's walls.
- A foe comes from 60 to 160 m only for a defeat objective (`game/systems.js`): a test's bandit followed the hero across the map.

## 5 · Searched, but no source found

Left out of the list, as asked, because no search gave a page for them: basketball and gym glitches; getting in at the wrong door in GTA IV; one button that strikes when he meant to get on; "sticky" cover in GTA IV; ragdoll on GTA V's stairs; Chop the dog stuck; slow motion that stays; motion sickness in GTA; a dead body's legs through a wall as such (A2 rests on the wiki's note on stiff bodies and on patch notes for bodies in beds); police seeing through walls as a proven rule (players say so, no developer does).

How the search ended: the round on stealth, tailing, escort, text size, long play, stuck input, bans and traffic still gave three new kinds (P1, D9, O2). The last round (weapon wheel, double-use buttons, endless loading, scenes that cannot be skipped, lobbies, lost weapons, money, missed content, sound, GTA VI's launch) gave five small ones (D16, F8, M9, O7, Q9) and otherwise repeats. Not judged, though a source exists: whether money is worth having late in the game (Rockstar said GTA V had too little to buy), and spoken lines out of step, as our lines have no recorded voices.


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
- [Rockstar: the weapon wheel goes back to its default](https://support.rockstargames.com/articles/5RexdOv7TNhoMQhlTW9vSO/how-to-set-default-weapons-in-the-weapon-wheel-for-gta-online)
- [Rockstar: lack of in-game map in GTA III](https://support.rockstargames.com/articles/1fFkT735dys8pMIwvk3Q74/lack-of-in-game-map-in-gta-iii)
- [Rockstar: GTA V update 1.61 notes](https://support.rockstargames.com/articles/5aud9bTiQluHnVEP6x7YRp/gtav-title-update-1-61-notes-ps4-ps5-xbox-one-xbox-series-x-s-pc)
- [Rockstar: stuck on the loading screen of story mode](https://support.rockstargames.com/articles/1rCOBRlesge4QbDh6N7GqA/stuck-on-loading-story-mode-screen-when-playing-grand-theft-auto-v-on-console)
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
- [GAMES.GG: missable missions of GTA VI](https://games.gg/grand-theft-auto-vi/guides/missable-missions-cutoff-points-grand-theft-auto-6/)
- [PC Gamer: GTA IV, minigames and misery](https://www.pcgamer.com/games/grand-theft-auto/any-remake-of-gta-4-must-preserve-its-minigames-and-misery)
- [Sportskeeda: most annoying characters (calls)](https://sportskeeda.com/gta/5-annoying-characters-gta-series-far)
- [Screen Rant: police spawn inside the player's car](https://screenrant.com/gta-online-heist-police-spawning-inside-players-car/)
- [GTA BOOM: GTA V police need tweaking](https://www.gtaboom.com/gta-5s-police-could-use-some-tweaking-28a3)
- [AV Club: fans on the police of GTA VI](https://www.avclub.com/grand-theft-auto-6-difficulty-police)
- [Sportskeeda: frustrating features (weapons lost)](https://www.sportskeeda.com/gta/top-5-frustrating-features-gta-series)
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
- [Kotaku: GTA Online is full of abandoned modes](https://kotaku.com/gta-online-is-full-of-abandoned-modes-1822637245)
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
