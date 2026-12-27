# 22 · Audit of the two bug lists

Every item of `20-visual-bugs.md` and `21-open-world-bugs.md`, looked at one by one on 24 December 2026.
State of the code: branch `docs/gate-audit`, which holds `second/join3` ba85ca2. Every row was gone through again on 25 December against `second/join4` a9cc111; the last table was added on 8dc2eb5.

| state | meaning | count |
|---|---|---|
| fixed and checked | repaired; the check named was green after the joins of 23 to 25 December | 131 |
| waits for the big run | repaired; the check named was green, but only before the joins (or its day is not noted) | 2 |
| fixed without a check | repaired; nothing would tell us if it came back | 2 |
| not repaired fully | nearly all of it is gone; the check still finds a rare one, with its numbers in the row | 2 |
| not fixed | still in the game | 0 |
| after the APK | small, known, left on purpose | 3 |
| safe, with a check | our game never had it; a check looks at it | 39 |
| safe, by reading | our game never had it; only read in the code | 1 |
| does not apply | our game has no such thing | 3 |
| all | | 183 |

How to read the table:

- **Check**: `solid` means `preview/test_solid.mjs`, and so on; `server` means the tests in `server/sabha`. The day behind it is the last green run
  we have a note of.
- **x** behind a check: the repair was taken out for a moment and the check in front of the **x** failed. So it really looks at it. Without the
  **x** the check is only named; nobody took the repair out in this audit.
- **Picture**: only pictures opened after the joins, as far as this audit knows. "–" does not mean that it looks wrong. It means that
  no look is on record.
- Nothing here was measured on a phone.

## What is still to do

1. The two rows that are **not repaired fully** (doc 20 row 2, A1): see the notes there.
2. Two rows still wait for a green run on `second/join4`: 31 (market: the parts near and women, run on 26 December, had 2 of 15 red; one is a hole in
   the back of a simple woman's blouse, being repaired) and S1 (roofs are green since 25 December; landmarks had 1 of 27 red).
3. Two rows have no check: an empty view (doc 20 row 1) and dark faces (28). They need an eye on the new pictures.
4. The rows after the APK: S14, S15, S16.
5. Also after the APK, found on 24 December: the skin through the sleeves of two women (duhshala 11.5 cm2, kunti 4.4 cm2; a limit of their own in
   `test_cast.mjs`; it needs their models), the fairest people a little too bright in the sun, the leg through the dhoti in a roll or a kick, the
   skin under the arm when a woman in a blouse draws a bow (26 cm2), and the sole of a runner that shows alone for a moment from straight behind.
   And ch14_the_kalinga_day: the drive is easy, the enemy's one chariot stands still; it should move with foe_car.js (gate audit).

## Looked at again in the evening of 24 December

Every row was asked three things: is the check it names a file of today, does anything run it, and if it has no check, is the reason written down.

- Every check named here is a file of today. All of them run in a workflow, but one: `test_labels.mjs` (doc 20 row 11, N3) runs only in the big run.
- Of the 15 rows "safe, by reading" 14 have a check since 25 December (`test_by_reading.mjs`, about a minute without a browser). The reading had been wrong twice (D6, D11). One is still only read: G1, the street that is another one when he looks away. And O3 (houses that pop up) is checked for the map pieces being asked for in time, not on a slow network.
- S9 (whole houses in a story's place) has its rule in `test_whole_houses.mjs`, but the fault itself was never seen. If it came back, he would stand in a house in the middle of a yard.
- Doc 20 row 30 (flames in the air) and S19 (promised cover) had neither a check nor a reason; both have a check since the same night (`test_flames.mjs`, `test_cover.mjs`).
- Doc 20 rows 1 and 28 have no check; the reason is that only the eye can say it. Looked at on 24 December, on the computer (not on a phone screen): the start of seven stages of the missions in the old pictures of row 1 (ch07, ch08 twice, ch09, ch11, ch14, a side job) shows trees, tents, houses, walls or fields, no empty round plain; for row 28 one face with the sun behind it in the evening (Nakula, ch08): brow, eyes and mouth are to be seen.
- Doc 20 row 2: two bodies in one another for a tenth of a second when two cross. In a play of ch13_deed_envoys_road and ch06_race_of_the_new_city on 24 December it was once, 12 cm for 0.1 s, a courier past Balarama. Nobody is stopped for it: who is stopped at such a gap stays behind.
- A1 and doc 20 row 2 are not repaired fully. The newest whole run of `test_solid.mjs` (26 December, commit 9d3d4a7: 96 of 98 checks) found neither of the two touches of 24 December again, but others: four by chance, each seen once and under two seconds, and one with a cause (Kshema and the first ox cart).

## The touches (25 December)

What the check for bodies in bodies still found in whole missions, one by one:

| mission | who | how deep, how long | cause |
|---|---|---|---|
| ch02_race_for_anga | his chariot and a rival's | 96 cm, 0.5 s; after the first repair 142 cm, 1.6 s | the game, two causes: his team turned into the car beside it (`fix/cars-apart`), and he turned round at the post with a rival's nose before him: neither could move, and after 2.5 s the rival drove through him. Repaired in the node check: a rival keeps clear of one who turns and backs off when he holds his turn (`test_drive_chase.mjs`: 576 turns at the post before five rivals, 439 with a car in his before, 0 now, his turn held 1.7 s at most). Played again in the browser on 25 Dec: the race passed, no chariot in another |
| ch06_race_of_the_new_city | two chariots | 73 cm, 0.5 s | the test's player set the team down in another one. Repaired in the player (`fix/cars-apart`), played again in the browser on 25 Dec: passed, no chariot in another |
| ch12, the slinger | a man under the team | 22 cm, 0.4 s | the test's player, and a fallen man more than 4.5 m from the middle of a team was not asked. Repaired. Left: a turn of more than 90 degrees over a man, 0.3 s |
| ch13_deed_envoys_road | Dridha | 16 cm, 0.3 s | not seen again; the trace stays on in the big run |
| ch03_march_of_the_levy | Kshema in a fallen man | 41 cm, 0.1 s | one moment of a fall; open |
| ch03_march_of_the_levy, ch04_escort_to_varanavata | Kshema and the first ox cart | 12 cm, 0.3 s; 13.5 cm, 0.4 s | the game: he keeps 2.6 m behind the player, and the noses of the first team ended 2.8 m behind him. The cart keeps 7.6 m from the player now, not 6.8 (`test_teams.mjs`) |

## Doc 20: what the pictures showed

| row | what a player saw | state | check | picture | note |
|---|---|---|---|---|---|
| 1 | An empty brown plain | fixed without a check | – | – | the camps, fields and roads are in the game, and the 40 indoor places have their halls (an open grain bin and the lane of the physicians need none). No rule looks for an empty view: a rule for "empty" is a matter of taste, it needs the eye on the pictures of the honest plays |
| 2 | Bodies inside bodies | not repaired fully | solid (26 Dec, 96 of 98) **x** | – | see A1 |
| 3 | People folded in half | fixed and checked | pose (24 Dec) | – |  |
| 4 | A brown box for a thing of the story | fixed and checked | eyes (24 Dec) **x** | – |  |
| 5 | The camera in a wall or on his neck | fixed and checked | eyes (24 Dec) **x**, openworld (24 Dec) | – |  |
| 6 | The key prompt makes no sense now | fixed and checked | eyes (24 Dec) **x**, roamqa (before the joins, day not noted) | – |  |
| 7 | Text over text | fixed and checked | cards (24 Dec), endcards (before the joins, day not noted), sayback (before the joins, day not noted) | looked at on 24 Dec: the title stands alone | a name and a note still stood in the chapter title; repaired on 24 December |
| 8 | Sunk into the ground | fixed and checked | doc21 (24 Dec), put_down (24 Dec) | – |  |
| 9 | Standing in the river | fixed and checked | shore (24 Dec), beside (24 Dec), sidespots (23 Dec) | – | the lines of the Chedi elephants stand on the side of their tents now, the way is dry |
| 10 | The speaker is not in the picture | fixed and checked | scene_near (24 Dec) | – |  |
| 11 | Names on names | fixed and checked | labels (24 Dec), solid_rules (24 Dec) | – |  |
| 12 | Servants look like kings | fixed and checked | comings (24 Dec) | – |  |
| 13 | Names made of code words | fixed and checked | eyes (24 Dec) **x** | – |  |
| 14 | The choice covers the person | fixed and checked | endcards (25 Dec) | – |  |
| 15 | The race is empty | fixed and checked | ways (24 Dec), missions_a (23 Dec (2 of 113 red)) | – |  |
| 16 | A cutscene with nothing in it | fixed and checked | blank (25 Dec) | – |  |
| 17 | The Chronicle page is cut off | fixed and checked | realplay (25 Dec) | – |  |
| 18 | The unit on a line of its own | fixed and checked | eyes (24 Dec) **x**, feel (24 Dec (1 of 52 red)) | – | one more place found and repaired on 24 December |
| 19 | Trees in the way, trees like balls | fixed and checked | crowns (25 Dec), roamfix (26 Dec) | looked at on 26 Dec |  |
| 20 | Hard edges on the ground | fixed and checked | roadedge (26 Dec) | looked at on 26 Dec |  |
| 21 | A spear before the hero's face | fixed and checked | eyes (24 Dec) **x** | – |  |
| 22 | A spear in a fists-only bout | fixed and checked | comings (24 Dec) | – |  |
| 23 | "No killing" and "draw your sword" | fixed and checked | eyes (24 Dec) **x** | – |  |
| 24 | "Mission passed" over the card under it | fixed and checked | cards (24 Dec) | looked at on 24 Dec: only the card |  |
| 25 | A black pyramid at the camp | fixed and checked | eyes (24 Dec) **x** | – |  |
| 26 | Yesterday's job card stays | fixed and checked | eyes (24 Dec) **x** | – |  |
| 27 | "What next" over the hero | fixed and checked | feel (24 Dec (1 of 52 red)) | – | it is one line now, no card |
| 28 | Faces nearly black | fixed, half of it with a check | `test_thermal.mjs` (the light comes from the sun's side on every step) | – | a rim light is in the game; how dark is too dark is a question for the eye, and for a real phone screen |
| 29 | The seller shows his back | fixed and checked | eyes (24 Dec) **x** | – |  |
| 30 | Lamp flames in the air | fixed and checked | flames (24 Dec) **x** | – | burning cloth with nothing under it; a charred heap lies there now (`ui/story.js`). 77 story places with 1,163 flames and the things of the missions: under each stands what holds it |
| 31 | The blouse shows through the veil | waits for the big run | market (23 Dec) | – |  |
| small | Names under the zoom buttons of the map | fixed and checked | cards (24 Dec) | looked at on 24 Dec |  |
| small | "Hastinapura" twice on the map | fixed and checked | cards (24 Dec) | looked at on 24 Dec |  |
| small | A town's icon in the middle of its name | fixed and checked | cards (24 Dec) | looked at on 24 Dec |  |
| small | A note at the top on a name | fixed and checked | eyes (24 Dec) **x** | – |  |
| small | "Message from A pilgrim" | fixed and checked | eyes (24 Dec) **x** | – |  |
| small | Legend button on the ferry's sign | fixed and checked | cards (24 Dec) | looked at on 24 Dec |  |
| small | A cow's back through the hero | fixed and checked | solid (25 Dec) | looked at on 25 Dec: the cow stands beside him |  |
| small | The leg comes through the dhoti while he walks or runs | fixed and checked | cast (24 Dec) **x** | looked at on 24 Dec, with and without | new on 24 Dec. In a roll or a kick it still does |
| small | Arms and legs of another colour than the chest | fixed and checked | cast (24 Dec) **x** | – | new on 24 Dec; run cast with CAST_PARTS=skins |
| small | The goal in a narrow strip when a controller is used | fixed and checked | eyes (24 Dec) **x**, cards (24 Dec) | – | new on 24 Dec |
| small | A rider's message over the card of a finished mission | fixed and checked | eyes (24 Dec) **x** | – | new on 24 Dec; the check runs without a browser |
| small | The evening falls, people come and go in plain sight: the black screen of the missions did nothing | fixed and checked | order (24 Dec) **x** | looked at on 24 Dec | new on 24 Dec, 27 stages; branch fix/black-screen |

## Doc 21: open-world bugs

| id | problem | state | check | picture | note |
|---|---|---|---|---|---|
| A1 | People stand inside each other, or walk through the player | not repaired fully | solid (26 Dec, 96 of 98) **x** | – | chance touches, each seen once in 28 missions and a brawl: a falling man on another, 39 cm for 0.15 s; two who lie in each other, 16.5 cm for 0.75 s; a fallen man in a solid thing, 10.8 cm for 1.9 s; the player and Bhima cross, 20 cm for 0.2 s. Kshema and the first ox cart (13.5 cm) had a cause: the cart keeps more room now. Rule for the big run: a red of this kind runs twice more and the rate is written down; the same place twice is a fault |
| A2 | The fallen lie through walls, through feet, stiff or half in the ground | fixed and checked | solid_rules (24 Dec) **x**, solid (23 Dec, red) | – | the lying rule is in the node check; the brawls in the browser |
| A3 | The player is stuck: he cannot walk away from a thing or person he touches | fixed and checked | solid, part hero (24 Dec) | – |  |
| A4 | Falling through the world | safe, with a check | by_reading (25 Dec) | – | the floor under him is never lower than the ground, from 40 m under it to 60 m over it (25,970 looks) |
| A5 | People stand in raised floors and steps | fixed and checked | doc21 (24 Dec), roofs (23 Dec) | – |  |
| A6 | People walk through a house when they cannot get round it | fixed and checked | reach (24 Dec), doc21 (24 Dec) | – |  |
| A7 | A blow knocks a man into a wall, a tree or another man | fixed and checked | combat (25 Dec, 99 of 99) | – |  |
| A8 | Stepping aside pushes a person into a wall | fixed and checked | solid_rules (24 Dec) **x** | – |  |
| A9 | A companion jumps to the player in plain sight, or is left behind | fixed and checked | solid, part follow (25 Dec) **x** | – | a companion was set beside him in plain sight on 24 December; repaired and seen green on GitHub on 25 December |
| A10 | Getting off puts the player in a wall, a tree or a person | fixed and checked | openworld (24 Dec) **x** | – |  |
| A11 | The "free spot" finder gives spots inside trees, props or people | fixed and checked | solid_rules (24 Dec) **x**, solid (23 Dec, red) | – |  |
| A12 | Shoulders and corners: half the body goes into posts and corners | fixed and checked | solid_rules (24 Dec) **x** | – |  |
| A13 | At a low frame rate the player passes through people and trunks | fixed and checked | solid, part hero (24 Dec) | – |  |
| A14 | A vault or climb ends inside something | fixed and checked | doc21 (24 Dec) | – |  |
| A15 | Things without collision: the player walks through carts, stalls and wells | fixed and checked | solid, part hero (24 Dec) | – |  |
| A16 | A hole at the edge of a map piece | fixed and checked | doc21 (24 Dec) | – |  |
| B1 | Someone the mission needs stands still for ever | fixed and checked | doc21 (24 Dec) | – |  |
| B2 | A friend dies by himself and the mission fails | safe, with a check | by_reading (25 Dec) | – | every blow that hurts a person is the hero's own, or of the warrior he drives |
| B3 | Riders pass through walls | fixed and checked | combat (25 Dec, 99 of 99) | – |  |
| B4 | People walk into the river | fixed and checked | doc21 (24 Dec) | – |  |
| B5 | The last foe is far off and never comes | fixed and checked | combat (25 Dec, 99 of 99) | – |  |
| C1 | The blow or lock takes a bystander, not the foe | fixed and checked | combat (25 Dec, 99 of 99) | – |  |
| C2 | The lock takes someone behind a wall | fixed and checked | combat (25 Dec, 99 of 99) | – |  |
| C3 | Blows and arrows go through walls | fixed and checked | combat (25 Dec, 99 of 99) | – |  |
| C4 | Foes see the player through walls | fixed and checked | combat (25 Dec, 99 of 99) | – |  |
| C5 | The watch feels him through a wall | fixed and checked | combat (25 Dec, 99 of 99) | – |  |
| C6 | A foe who will not fall | fixed and checked | combat (25 Dec, 99 of 99) | – |  |
| C7 | Shots nobody can avoid | safe, with a check | combat (23 Dec) | – |  |
| C8 | A man seized or choked stays frozen if the player is stopped meanwhile | fixed and checked | combat (25 Dec, 99 of 99) | – |  |
| D1 | No next mission appears, or its marker is missing | safe, with a check | campaign (23 Dec) | – |  |
| D2 | A soft lock: nothing more can be done in the mission | safe, with a check | by_reading (25 Dec) | – | 941 checkpoints of 225 missions tried again |
| D3 | A bad state is written into the save and the mission can never be won | safe, with a check | progress (before the joins, day not noted) | – |  |
| D4 | A mission can be started twice, or passed by starting another | safe, with a check | by_reading (25 Dec) | – | asked in all 1,192 stages and on the fail card |
| D5 | The same person stands there twice after a restart | safe, with a check | by_reading (25 Dec) | – | after 941 retries nobody stands there twice |
| D6 | No checkpoint: one mistake costs the whole mission | safe, with a check | by_reading (25 Dec) | – | the reading was wrong for three pieces of side work (8, 9 and 14 goals from the start again): they go on from the checkpoint now; at most 6 goals |
| D7 | After a failure the player must drive back | fixed and checked | openworld (24 Dec) **x** | – |  |
| D8 | Skipping the drive does not work | fixed and checked | openworld (24 Dec) **x** | – |  |
| D9 | Too far from the one he follows: failed without a word | fixed and checked | openworld (24 Dec) **x** | – |  |
| D10 | Fails with no reason given | safe, with a check | by_reading (25 Dec) | – | 877 ways to fail, each with a reason in English and Hindi |
| D11 | A difficulty spike stops the story | safe, with a check | by_reading (25 Dec) | – | the reading was wrong twice. ch10_the_road_to_exile had no Skip; it has it now after two fails, but not over the great choice. And nobody was offered Skip after his own death (172 of the 206 missions that promise it after two fails), so a fight that is too hard stopped the story; since 27 Dec two deaths at a checkpoint count like two other fails (checked: preview/test_skip_part.mjs, every stage of the 206) |
| D12 | A partner decides if you win (Big Smoke's aim) | safe, with a check | by_reading (25 Dec) | – | see B2: a friend's blow counts for nothing |
| D13 | The mission's vehicle is not where he is | fixed and checked | openworld (24 Dec) **x** | – | two guards do the same work; the check fails only when both are out |
| D14 | Back from a save or Retry the horse he rode is gone | fixed and checked | saves (25 Dec) | – |  |
| D15 | Missions people cannot find because of the hour or the hero | safe, with a check | progress (before the joins, day not noted), night (23 Dec) | – |  |
| D16 | Side work closes for good without a word | fixed and checked | comings (24 Dec) | – |  |
| E1 | Calls in the middle of a fight or a chase | safe, with a check | by_reading (25 Dec) | – | ten moments asked of the real letters |
| E2 | Letters come in a row | fixed and checked | doc21 (24 Dec) | – |  |
| E3 | Everything wants the player at once | fixed and checked | comings (24 Dec) | – |  |
| E4 | Punished for riding past | fixed and checked | campaign (25 Dec) | – |  |
| F1 | Police out of thin air | fixed and checked | openworld (24 Dec) **x** | – |  |
| F2 | They always know where you are | safe, with a check | heat (22 Dec) | – |  |
| F3 | Wanted again at once after getting away | safe, with a check | heat (22 Dec) | – |  |
| F4 | Wanted for a deed nobody saw, or for a bump | safe, with a check | witness (before the joins, day not noted) | – |  |
| F5 | A policeman as fast as a car | safe, with a check | by_reading (25 Dec) | – | 4.5 m a second against 6.6 |
| F6 | A witness who is stuck still reaches the watch | fixed and checked | doc21 (24 Dec) | – |  |
| F7 | Seized while riding: he stays where he was | fixed and checked | openworld (24 Dec) **x** | – |  |
| F8 | Caught or beaten: all weapons are gone | safe, with a check | heat (22 Dec) | – |  |
| G1 | Look away and the street is another one | safe, by reading | – | – | if the reading were wrong: he turns round and other people stand in the street |
| G2 | Townsfolk vanish or appear in plain view at dusk and dawn | fixed and checked | comings (24 Dec) | – | only the rule "not while he is looked at"; nobody has watched a whole dusk |
| G3 | Mission people vanish the moment the mission ends | fixed and checked | comings (24 Dec) | – |  |
| G4 | A person's body comes late | fixed and checked | comings (24 Dec) | – |  |
| G5 | The same face again and again | fixed and checked | comings (24 Dec) | – |  |
| G6 | Other people's horses go away in sight | fixed and checked | doc21 (24 Dec) | – |  |
| H1 | A thing throws the player or his car into the sky | does not apply | – | – | no loose heavy things that can throw him |
| H2 | The rules change with the frame rate | fixed and checked | world (25 Dec) | – |  |
| H3 | Beaten, and then nobody can hurt him | fixed and checked | openworld (24 Dec) | – |  |
| I1 | Frozen in a pose | safe, with a check | openworld (24 Dec) | – |  |
| I2 | A weapon in the hand while swimming | safe, with a check | controls (23 Dec) | – |  |
| I3 | A grey dummy in place of a person | fixed and checked | world (25 Dec) | – |  |
| I4 | Thrown far when the map's centre moves | fixed and checked | doc21 (24 Dec) | – |  |
| J1 | The own vehicle disappears, or is there twice | fixed and checked | openworld (24 Dec) **x** | – |  |
| J2 | Cannot get on unless standing still | safe, with a check | by_reading (25 Dec) | – | on at 6.6 m a second |
| J3 | A called vehicle drives through houses | fixed and checked | openworld (24 Dec) **x** | – |  |
| J4 | A called horse goes through trees and people, or pops up before him | fixed and checked | openworld (24 Dec) **x** | – |  |
| J5 | Turning on the spot swings the team through walls and people | fixed and checked | openworld (24 Dec) **x** | – |  |
| J6 | Beams and low roofs cut through the rider | fixed and checked | openworld (24 Dec) **x** | – |  |
| J7 | Drivers swerve into the player | safe, with a check | by_reading (25 Dec) | – | 102 tries, a cart and a rider: nearest 1.7 m |
| K1 | Falls in the water and is dead | safe, with a check | controls (23 Dec) | – |  |
| K2 | Taken for swimming while he stands on a deck | fixed and checked | doc21 (24 Dec) | – |  |
| K3 | Ladders kill | safe, with a check | curio (before the joins, day not noted) | – |  |
| L1 | The aim or scene camera is inside a wall | fixed and checked | openworld (24 Dec) **x** | – |  |
| L2 | In a narrow place the hero's own back fills the picture | fixed and checked | openworld (24 Dec) **x** | – |  |
| L3 | The camera swings back behind the vehicle by itself, with no way to turn it off | fixed and checked | openworld (24 Dec) **x** | – |  |
| L4 | The camera goes under the water | fixed and checked | openworld (24 Dec) **x** | – |  |
| M1 | The save is broken and there is no way back | fixed and checked | saves (25 Dec) | – |  |
| M2 | It says it saved, and it did not | fixed and checked | saves (25 Dec) | – |  |
| M3 | A load goes wrong and the broken game is then saved over the good ones | fixed and checked | saves (25 Dec) | – |  |
| M4 | The old save is taken for the new one | fixed and checked | saves (25 Dec) | – |  |
| M5 | After a load he, or his car, stands inside something | fixed and checked | saves (25 Dec), solid (25 Dec) | – |  |
| M6 | The app is removed or the browser cleared: all is gone | fixed and checked | saves (25 Dec) | – |  |
| M7 | A crash in free play costs an hour | fixed and checked | saves (25 Dec) | – |  |
| M8 | An update breaks old saves | fixed and checked | saves (25 Dec) | – |  |
| M9 | His choice of weapon is forgotten | fixed and checked | saves (25 Dec) | – |  |
| N1 | No map, or the route is wrong or missing | safe, with a check | reach (24 Dec), radar (23 Dec) | – |  |
| N2 | The route goes through walls or closed ways | fixed and checked | world (24 Dec, part p7), ways (24 Dec) | – | the red one of 23 December was the test, it did not wait long enough |
| N3 | Names on top of each other, on the fallen, or the same twice | fixed and checked | labels (24 Dec), solid (23 Dec, red) | – |  |
| N4 | Text too small | safe, with a check | assist (before the joins, day not noted) | – |  |
| N5 | Collectibles with no count or help | safe, with a check | kirti (before the joins, day not noted) | – |  |
| N6 | Left-over test keys and parts of other versions | fixed and checked | openworld (24 Dec) **x** | – |  |
| O1 | Minutes of loading | safe, with a check | speed (before the joins, day not noted) | – |  |
| O2 | Slower and slower the longer you play | fixed and checked | world (25 Dec) | – | the memory of the page itself is not measured |
| O3 | Buildings pop in while riding fast | safe, with a check | by_reading (25 Dec) | – | asked for 12 s before it comes into view at a gallop; how long a slow phone or a slow network needs for it is not measured |
| O4 | Black screen, no way on | safe, with a check | dark (before the joins, day not noted) | – |  |
| O5 | Crashes and bad speed at the start on PC and phones | safe, with a check | thermal (before the joins, day not noted) | – |  |
| O6 | An update makes it slower | safe, with a check | speed (before the joins, day not noted) | – |  |
| O7 | A loading screen that never ends | fixed and checked | saves (25 Dec) | – |  |
| P1 | He walks or runs by himself | fixed and checked | openworld (24 Dec) **x** | – |  |
| P2 | An unused, worn controller moves him | fixed and checked | world (25 Dec) | – |  |
| P3 | Touch controls make missions impossible | safe, with a check | controls (23 Dec) | – |  |
| Q1 | Cheats: speed, teleport, money | safe, with a check | server (24 Dec) | – |  |
| Q2 | Nobody can hurt the cheater | fixed and checked | server (24 Dec) | – |  |
| Q3 | Killed again and again for nothing | safe, with a check | server (24 Dec) | – |  |
| Q4 | Pestered: no way to send someone away | fixed and checked | server (24 Dec) | – |  |
| Q5 | The host leaves and all are stuck | safe, with a check | server (24 Dec) | – |  |
| Q6 | The line drops and everything is lost | fixed and checked | server (24 Dec) | – |  |
| Q7 | One leaves and the others wait | fixed and checked | server (24 Dec) | – |  |
| Q8 | Blows through walls between players | fixed and checked | server (24 Dec) | – |  |
| Q9 | Waiting for others for ever | safe, with a check | server (24 Dec) | – |  |
| R1 | Forced stealth that feels unfair | safe, with a check | controls (23 Dec) | – |  |
| R2 | Must eat or starve | does not apply | – | – | no hunger that hurts |
| R3 | Rain inside houses, rain too thick to see | does not apply | – | – | no rain in the game (looked again on 24 December) |
| S1 | The palace loses its roof from 200 m and ends as pale stripes; the gate towers are gone | waits for the big run | roofs (23 Dec), landmarks (23 Dec) | – |  |
| S2 | The ground is cut away at story places: up to 90 % of the earth in view, one sees blue | fixed and checked | ground (25 Dec) | – | the low tier has the pin-holes of S16: a named exception of the test, 8 points at one place (25 Dec: 2 points there, all else green) |
| S3 | People seem to float: the sun's shadow begins 17 to 24 cm beside the feet | fixed and checked | eyes (24 Dec) **x** | – |  |
| S4 | A race's rivals drive through the trees beside the course and through the hero's chariot at the ... | fixed and checked | ways (24 Dec) | – |  |
| S5 | A townsman's cart stands with its pole in a wall | fixed and checked | solid_rules (24 Dec) **x** | – |  |
| S6 | A way made before a town's walls are there is kept | fixed and checked | eyes (24 Dec) **x** | – |  |
| S7 | A runner starts so far ahead that he is lost at once; a kept chariot closes the way to the ... | fixed and checked | chase (23 Dec), put_down (24 Dec) | – |  |
| S8 | The ways and the gold line do not know the walls of a story's own place | fixed and checked | set_ways (24 Dec), cut_roads (24 Dec) | – |  |
| S9 | Houses stand whole in a story's place after a long jump | fixed and checked | whole_houses (23 Dec 21:44) | – |  |
| S10 | Outside the built towns the ways do not know the walls of a story's own place | fixed and checked | set_ways_land (24 Dec) **x**, walk_places (24 Dec) | looked at on 24 Dec: at the market and the well a person and the player go round | 10 of 29 places were wrong; repaired on 24 December. A place is known to the ways only while it is built, near the hero |
| S11 | The gold line from far away runs through houses | fixed and checked | reach (24 Dec), line_ends (24 Dec) | – |  |
| S12 | Houses come in round one who drives fast | fixed and checked | line_ends (24 Dec) | – |  |
| S13 | Against a wall he counts as shut in | fixed and checked | line_ends (24 Dec) | – | two of 60 spots are left, as doc 21 says |
| S14 | When a road is cut, an optional goal before the needed one stops its cut until he has gone 100 m | after the APK | – | – | an optional goal before the needed one stops the cut road for 100 m |
| S15 | A scene's start on the lowest sand of a bank | after the APK | – | – | nobody stands in the water today; the lowest start lies 18 cm above it |
| S16 | A few pin-holes in the ground by the festival ground | after the APK | ground: a named exception | – | cause not known; 0 to 8 of 54,320 points, low tier only; more, elsewhere or on the phone tier is red |
| S17 | A driver stays stuck at the mouth of a side street | fixed and checked | street_lanes (24 Dec) **x** | – |  |
| S18 | A story place that moved after the towns were built stands at its old spot | fixed and checked | packed_places, put_down (24 Dec), old_place (25 Dec), line_ends (24 Dec) | – | stood in doc 21 as a second S15 and was not in this audit |
| S19 | A mission promises cover (params.cover) and no code builds it | fixed and checked | cover (24 Dec) **x** | – | stood in doc 21 as a second S16 and was not in this audit. 16 goals asked with the game's own line of sight; at four of them the cover was missing and is there now |

## Repaired during this audit

- The ways of people and the gold line go round what stands at a story's place on the open land (S10; `scene_places.js`).
- A person's name and a note no longer stand in the title of a new chapter (`label_declutter.js`, `hud.js`).
- A town's icon no longer stands on the town's name on the map (`map.js`).
- "Travelled 12 km" keeps number and unit on one line (`game.js`).
- The leg stays under the dhoti in walking, running and carrying (`render/under_cloth.js`).
- A fallen man slides out from under a chariot that came to stand on him (`solid.js`).
- The goal keeps its width with a controller; a rider's message waits until the mission's card is gone.
- The missions' black screen works (`dark.js`, its own branch).
- From the saddle or the car he talks to the person of his goal; one button says Talk, Get off has its own (`social.js`, `hero.js`).
- A mission's car stands with a free lane before its nose; the yards round it are built first (`set_down.js`, `systems.js`).
- No horse and no car goes through the door of a room, or into the palace's outer stairs and the stone behind them (`mount.js`).
- 23 goals that were done the moment they began ask for something now (the missions' own files).
- An enemy's chariot passes him at 2.5 to 3 m and turns wide; it gives way when the two touch (`foe_car.js`). The page only: the other engine has no such code yet.
- A cut road stays dark until the goal's own piece of the map is there; a horse or a team waits up to 20 s for a piece that is still coming (`systems.js`, `mount.js`).
- The gift cart of the count of the tribute is really driven to the river and back, and the pearl thief really runs: he was caught in one second (the mission's own file).
- The Yamuna steps of Indraprastha were an island in the page; they lie on firm ground now (`regions.json`).
- A team whose driver pulls it back turns to the side of his thumb first (`mount.js`, `ridepath.js`), and it looks at the one it is to chase when the chase begins (`systems.js`).
- Goals that last a time and had nobody to fight: the first foe is there within 20 seconds, elephants and riders come one after the other from 60 to 160 m off (`foes_come.js`).
- Goals where a crowd presses, stampedes or a shadow follows have really that (`press.js`): the rope at the arena, the wheel of day 10, the ring at the lake.
- Two or more goals of a stage no longer run at the same time where the words say one after the other; the duel at the lake is told after the ring was held (`params.after` in the missions' own files).
- People who are talked about stand there: they walk in and out, and nobody stands in another (`comings.js`, `apart.js`).
- On a phone every warrior of a chariot has his chariot: only the first of a session had one, all later ones fought on foot (`acting.js`).
- Whoever is to be caught gets away first and can then be caught: the looter with Karna's sword (5 seconds, another looter was counted), the man at the treasury (nobody could catch him), the man at the fire (he never ran).
- Day 10: Bhishma, Arjuna, Krishna, Shikhandi and Duhshasana stand where their sides stand and look at whom they fight (13 new places).
- `test_mapflow.mjs` measured the pulse that runs in the goal's ring, not the ring.

### Found in plays and pictures, repaired on 24 and 25 December

None of these had a row in the two lists. "Seen" means that somebody opened pictures after the repair; nothing was measured on a phone.

| what a player saw | repaired in | check |
|---|---|---|
| Who speaks is a doll with a simple face in the first picture of a shot | `crowd.js`, `warmup.js`, `mission.js` | scene_bodies (browser), scene_load, scene_speakers; seen |
| Somebody changes his body while one looks at him, in the middle of a shot | `crowd.js` | scene_bodies, scene_load, scene_faces; seen |
| Scenes in the hall, on the road of the exiles and at the bride's arrival are too heavy (up to 126 draws) | `crowd.js`, `town_hidden.js`: houses behind walls, people and rides that no one sees are not drawn | scene_bodies, town_seen, folk_draws (browser); town_hidden; seen |
| People and the hero are missing for a moment after a cut in a scene | `crowd.js` | scene_load |
| A shadow without a person; a scene without the shadow of the nearest | `crowd.js` | scene_load |
| Gold and steel look like dull paint on the simple body | `people.js` | none, only pictures; seen |
| The goods of a stall lie elsewhere when he comes back | `life.js` | goods_near; seen |
| The hall has no ceiling when the camera looks up | the rooms' own files | none, only pictures; seen |
| The mission is over in the first moment of its last scene, the last words are cut off | `mission.js` | last_scene |
| The footpaths grow in only after the loading screen has gone (a green street in the town, then earth) | `wear.js`, `groundlife.js`, `main.js` | paths_first; seen |

The footpaths in numbers (one busy computer without a graphics card, 2 to 4 pictures a second, so the pictures count more than the seconds): before, they were
full after 13 to 31 pictures (2.7 to 7.8 s) at the start of a mission or a loaded save; now they are there in the first light picture. Loading took
19.9 s before and 20.0 s after (the middle of five each), the added work itself 122 to 176 ms. After a jump through the dark into the town they can still
grow in. How long all this takes on a phone was not measured; four times these times is a guess.

Known and left: in the first shot from a new place the houses can come back after the choice, then the picture is a little heavier than planned; for up to
ten pictures after a cut a heavy place may be over the limit, until the look behind the walls has answered (the test prints them); on a phone slower
than 20 pictures a second a scene waits up to ten pictures before it opens.

New checks: `test_eyes.mjs` and `test_set_ways_land.mjs` (no browser), `test_cards.mjs` (browser, phone size), `test_saddle_talk.mjs`, `test_drive_out.mjs`, `test_foe_car.mjs` and `test_at_once.mjs` (no browser),
`test_walk_places.mjs` (browser: a
person and the player walk in at Kampilya's market and well); `test_openworld.mjs` and
`test_solid_rules.mjs` each have one more. `test_island.mjs` (no browser: is a place an island in the page?), `test_thumb_back.mjs` (browser: a team
turned back with the thumb, at a wall and in the river). `test_foes_come.mjs`, `test_press.mjs`, `test_waits.mjs`, `test_talk_there.mjs`,
`test_apart.mjs` and `test_chase_start.mjs` (no browser: all 72 chases, does he get away, does a sprint have him in time). `test_drive_chase.mjs` asks every chase that ends by distance for a real start.
