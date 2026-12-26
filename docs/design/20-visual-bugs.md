# 20 · Visual bugs: what our own test pictures show

The owner looked at the pictures our test runs make and saw plain bugs that nobody had fixed (Dec 22: two men in one
place, a fallen man through the hero's legs, the same name twice). Our tests check rules; nobody had looked at the
pictures. This document is that look, done picture by picture on 2026-12-22, and the list of what is wrong.

## What was looked at

| | pictures |
|---|---|
| found in `preview/out` of the main folder and of every worktree, and in the phone review folders `rp3`, `rp4`, `rv3` | 2,731 |
| left after keeping only the newest picture of the same name | 1,199 |
| left after dropping near-duplicates (picture fingerprint, 18 of 256 bits) | 972 |
| **opened and looked at** (six to a sheet, each about 860 px wide; the doubtful ones again enlarged) | **772**, and later 81 of the rest: 853 |

Never opened, 119 of the 972: 62 ground and cloth textures (`rv3/site`), 34 menu shots of `ui2/cifix` (Dec 14; the same
screens of Dec 21 in `rv3` were looked at), 12 old walker shots of Dec 7, 6 before-and-after pairs of `ui2/look`, 5 speed
shots. `rp3` was a double of `rp4`. Worktrees not named here had only older doubles, or no pictures yet (`ui8/combat`,
`ui8/missions_c`, `ui9/world`, `ui9/progress`, `ui9/multi`).

Dates matter: a picture shows the code of its day. Pictures of Dec 21 and 22 count as "now"; the few older ones in the
table are marked. **Nothing below is called fixed because of a picture.** "Fixed" means the code was changed on the branch
named and, where it says so, checked by a test.

How to read the paths: `[branch] folder/picture` is under `preview/out/` of that branch's worktree (`dev` = the main
folder). "Cause" was read in the code; a cause that is only likely says **guess**.

## The table, worst first

Rank = how many of the 772 pictures show it, and how bad it looks.

| # | what a player sees | pictures (best examples; about how many) | mission or place | cause | area | state |
|---|---|---|---|---|---|---|
| 1 | **An empty brown plain** with one man on it: no camp, no road, no trees, a hard round edge on the ground. "Break the foot soldiers (12)" with no soldier in sight | `[ui8/missions_b] mb_try89/shots/ch08_the_western_march_4_end.jpg`, `ch08_the_abhira_wells_2_mid.jpg`, `[ui7/realplay3] realplay3/later_42_ch14_fight_end.png`, `[ui8/sides] missions_sides/shots/side_re_deserter_1_start.jpg` (about 70) | ch07, 08, 09, 11, 14, side jobs away from the city | these places are not on a built tile: `systems.js` `standInPlace()` / `patch()` lays a flat disc of 14 m on flat ground (the round edge is its rim) | ui9/world (land), ui8/missions_c (armies) | **repaired** (Dec 23): the open land with its towns, roads and trees is in (`land/`), armies stand on the war field (`army.js`), story places have built sets (`scene_places*.js`). The 40 indoor places have their halls since December 24 |
| 2 | **Bodies inside bodies**: the hero stands in the person he talks to or fights; three and four people on one spot; a man in a horse, a wheel, another chariot; the horse-keeper in his horse | `[ui8/missions_a] missions_a/ch02_race_for_anga_grooms_wake.jpg`, `phone_ch01_school_of_arms_the_shove.jpg`, `[ui8/sides] missions_sides/shots/side_act_chariot_race_2_mid.jpg`, `[dev] padpatra/phone_touch_back.png`, `[dev] endings/10_kripa_remembers.png`, `[ui7/realplay3] realplay3v/later_small_09_ch10_talk.png`, `[ui6/witness] heat/chase.png` (about 45) | everywhere; worst at mission starts and in fights | `game.js` `stepClear()` only stops a walking man coming closer; `placeNpc()`, `setPos()` and `moveToward()`'s jump put a body anywhere | ui10/solid | **repaired** (`solid*.js`); checks: `test_solid.mjs` (town, missions, brawl), `test_solid_rules.mjs`. Left, small: a turn of more than 90 degrees over a man (0.3 s), Dridha in ch13 (16 cm, 0.3 s), a man in one who falls (0.1 s); doc 22 |
| 3 | **People folded in half or pulled into a tube**, the head gone, the arms up; the hero folded over as he meditates | `[dev] controls/desktop_satchel.png` (Bhishma's head beside his knee), `controls/desktop_talk.png`, `witness/phone_640_en.png`, `[ui7/realplay3] realplay3v/later_12_ch14_fight_hit.png`, `later_13_ch14_fight_end.png`, `[ui7/cifix3] moves/desktop_meditate.png`, `moves/phone_choke.png` (16) | any crime in the open, any blow on a man who uses Bhima's, Bhishma's, Karna's, Dhritarashtra's, Ghatotkacha's or Vasanti's body | proved: a pose laid over the body (`body.js` `applyPose`) turned the back a little more every frame. Those six models have no clips and the fallback put only one of three back bones back; for the others the mixer does not write a bone that has not changed (`sit_cross`). Ten frames: the chest turned by 177°, the head 0.3 m under the hips, for good | nobody's | **fixed on ui10/eyes** (`crowd.js` `holdBone` / `unpose`); `test_pose.mjs` fails on the old code and passes now; in the page Bhishma's and Dhritarashtra's heads stayed 0.75 m over the hips through a long fright |
| 4 | **A brown box** where the story speaks of a thing: the prince's body, the lost calves, a relay horse. The hero stands on the box, or it hangs over his head | `[ui7/realplay3] realplay3/later_43_ch14_the_turn.png`, `later_44_ch14_choice2.png`, `[ui8/missions_b] mb_try89/shots/ch08_the_abhira_wells_2_mid.jpg`, `[ui8/sides] missions_sides/shots/side_job_gopa_2_mid.jpg` (13) | 143 of 208 missions use such a prop | `game.js` `spawnProp()`: 199 of the 236 models the missions name were the same 40 cm box | nobody's | **fixed on ui10/eyes** (`prop_plain.js`: jars, sacks, logs, a pyre, the bed of arrows, cows, horses, carts; groups of people and mere spots show nothing); 13 of them seen in the page after the change |
| 5 | **The camera in a wall, under a roof or on the hero's neck**: the picture is a wall, or a back | `[ui7/realplay3] realplay3/later_10_ch02_choice1.png`, `later_small_10_ch04_follow_buyer.png`, `later_small_33_ch17_the_door.png`, `[ui8/sides] missions_sides/shots/side_job_gudhapurusha_1_start.jpg`, `[dev] realplay/small_12_wanted_lost.png` (18) | houses, lanes, stalls; ch02, ch04, ch17, the spy job | measured on the four shipped tiles (75 of the 344 places are there): **no goal point is shut in a house**, a man can walk 26 m away from every one. What happens is that the hero is put down with a wall at his back, facing his goal, and the camera is pressed against his neck: 119 of 1,184 placements on the four tiles players get (141 of 1,472 on the older local ones) had a wall within 2.2 m behind | ui10/research (`camclear.js`), nobody's | **fixed on ui10/eyes** (`openview.js`): the camera turns by the least that gives it room, none left on either. A player who walks into a corner himself: ui10/research |
| 6 | **The key prompt says what makes no sense now**: "F Talk: Armoury master" in the black bar while he is talking; "Talk", "Trade" or "Use" beside answers; "Talk" on a man to knock down or already down; "Go there" under a running clock | `[ui8/missions_a] mission/m03_start_card.png`, `[ui9/feel] feel/desk_mission_start_after.png`, `[ui7/realplay3] realplay3v/later_small_10_ch10_choice1.png`, `[ui8/sides] sides/desktop_1_courier_ambush.png`, `[ui8/missions_b] mb_try/shots/ch07_gifts_for_the_hall_2_mid.jpg` (about 30) | every cutscene on a desktop; jobs | the rule that hides the prompt in a cutscene names `#hero-ui`, but `controls.js` `link()` moves the prompt into the mission's column; `travelNow()` did not ask about jobs | the fallen and foes: ui10/solid; the rest nobody's | cutscene, answers, end cards, jobs: **fixed on ui10/eyes** (the cutscene seen in the page after the change; the others not). Fallen and foes: ui10/solid |
| 7 | **Text over text**: the start card on the objective line and names; the chapter's title across "Mission complete"; "Say it back" over the very words to say back; the Dharma wheel on the objective | `[ui7/realplay3] realplay3v/later_small_12_ch10_done.png` (worst), `realplay3b/later_small_08_ch10_card.png`, `[ui8/missions_b] mb_try89/shots/ch08_the_elephant_king_1_start.jpg`, `[ui7/realplay3] realplay3/later_small_21_ch10_choice1.png` (about 35) | every mission start; every new chapter; courier jobs on a phone | each card has its own place and does not know the others (`hud.js`, `mission_card.js`, `systems.js` `drawMinigame()`, `endcards.js`) | nobody's | all four **fixed on ui10/eyes**; the first and "Say it back" seen again at 640 px |
| 8 | **Sunk into the ground**: only hair and a bow tip in the assembly hall; no feet on the war field; to the waist while carrying | `[ui7/realplay3] realplay3/later_small_32_ch17_the_guest.png`, `realplay3v/later_14_ch14_the_turn.png`, `realplay3v/later_07_ch14_marker.png`, `[dev] mystery/desktop_deer.png` (14) | ch17 the hall; ch14; crop fields | the drawn floor lies above the height people are stood on: in the hall the terrain is used, not the hall's floor; off the tiles the drawn far land and `STAND_Y` differ (**guess**: read, not measured) | ui10/solid ("people stand on low floors"), ui9/world | **repaired**: people stand on the highest floor under them, set down on a raised floor too, and on a hall's carpet (`game.js` `ground`, `main.js` `raised`, `scene_places.js` `lift`); checks: `test_doc21.mjs` A5, `test_ground.mjs` |
| 9 | **In the river**: priest, boatman and merchant stand waist-deep; at the bank a hard sheet of water is drawn across the hero's chest | `[ui8/sides] missions_sides/shots/side_re_flood_at_the_ferry_4_end.jpg`, `side_job_navika_4_end.jpg`, `side_act_prayaschitta_1_start.jpg`, `side_courier_palace_2_mid.jpg` (8) | Ganga steps and ferry | the place points lie in the water; the bank is lower than the water plane (0.65 m) with no steps (**guess**) | ui8/sides (points), ui9/world (bank) | **repaired** at the ferries of Hastinapura, Kampilya and Indraprastha, Vidura's landing and the bathing places; the elephant lines of Chedi (ch09) stand on the dry side of their tents |
| 10 | **The speaker is not in the picture**: a voice from nowhere at the end of nearly every mission; in the start scene the armoury master speaks and only the hero is seen | `[ui9/feel] feel/desk_mission_start_after.png`, `[ui8/missions_a] missions_a/ch01_ekalavya_end.jpg`, `[ui8/missions_b] mb_try89/shots/ch08_the_treasure_home_4_end.jpg`, `[ui8/sides] missions_sides/shots/side_act_wrestling_bout_1_start.jpg` (about 20) | mission ends; start scenes | the last lines play after the hero has been moved or the person despawned; `cine.js` frames the place, not the speaker (**guess**). The test robot jumps to goals, and a mission taken from far away films the empty mark (seen when it was tried), so some of it is the test | ui9/feel, ui8/missions_* | **repaired**: who speaks is there and his face is in the picture (`scene_shot.js`); checks: `test_faces.mjs`, the faces check of `test_side_late.mjs` |
| 11 | **Names on names**: the same name twice, two labels in one place, a label with nobody under it ("Carter", "Ashu", "Rider") | `[ui8/missions_a]` the two above, `[ui8/missions_b] mb_try89/shots/ch08_the_elephant_king_2_mid.jpg`, `[ui8/sides] missions_sides/shots/side_act_chariot_race_1_start.jpg` (about 25) | fights, races | two bodies in one place (row 2); the label follows a person who stands behind or in something | ui10/solid (`label_declutter.js`), ui8/missions_a (two names) | **repaired** (`ui/label_declutter.js`); check: `test_labels.mjs` |
| 12 | **The hero's rank and file look alike**: servants, wrestlers, a groom and a "slipping boy" with a king's crown, a spear or a white beard | `[ui8/sides] missions_sides/shots/side_act_wrestling_bout_2_mid.jpg`, `side_act_prayaschitta_2_mid.jpg`, `[ui5/roamfix2] roamfix/desk_awning.png` (about 40) | everywhere | `systems.js` gives a person without a model the body of another built one | ui8/acting (townsfolk) | **repaired**: 152 bodies of their own (page with the whole cast); check: `test_cast.mjs` |
| 13 | **Bad names**: "Kaurava retainer balcony", "Ip gate guard", "Dog hunting", "Job dasyu guard", "Herd chief vatsa" | `[ui7/realplay3] realplay3/later_small_21_ch10_choice1.png`, `[ui8/missions_b] mb_try89/shots/ch08_the_nishada_king_2_mid.jpg`, `ch09_gates_of_the_rajasuya_2_mid.jpg`, `[ui8/sides] sides/desktop_6_bounty_guards.png` (10) | ch08 to 10, jobs | `hud.name()` makes a name from the roster id | nobody's | **fixed on ui10/eyes** (`names_plain.js`, 108 names, English and Hindi; the Hindi still wants a translator's eye) |
| 14 | **The choice covers the person**: the panel lies over the hero and the one who asks | `[ui7/realplay3] realplay3/later_small_12_ch04_choice2.png`, `[dev] realplay/small_08_job_offer.png`, `[dev] witness/phone_800_hi.png` (15) | all choices on a phone | the answers sit at the bottom centre, where the follow camera keeps the hero | ui9/feel (camera to the side while answers are up) | **repaired**: on a phone the words and answers stand on the right, the stick and the buttons wait (`body.asking`); check: `test_endcards.mjs` (the hero is seen beside the answers) |
| 15 | **The race is empty**: "Race three laps" in a wood, no track, no rivals; once no chariot in the picture at all | `[ui7/realplay3] realplay3/later_15_ch02_race.png`, `later_12_ch02_driving1.png` (6) | ch02 the arena road | no road is drawn there; rivals far ahead or not yet placed (**guess**) | ui8/missions_a, ui9/world | **repaired**: the track is marked with posts, rivals stand at the line, keep apart and round the post (`missions_a` plays both races) |
| 16 | **A cutscene with nothing in it**: one flat grey-blue field under "Once he only carried bows" | `[dev] realplay/first_08_question.png` (1, but in a player's first two minutes, and new: Dec 22 00:19) | the opening | proved: the colour is the bare page's (`#b9c4c9`), the canvas was empty. On a phone that cannot keep up `main.js` made the drawing size smaller *after* the frame was drawn; setting the size empties a canvas. So every such step was a blank flash, anywhere in the game, and on a slow phone a whole second | nobody's | **fixed on ui10/eyes**; `test_blank.mjs`: 4 empty frames of 60 on the old page, none now. In the same shot the arrows had lost their shafts (merged with the bow, hidden with it), and the camp's glow was a flat yellow cloud on phones: both fixed and seen again |
| 17 | **Off the screen**: the Chronicle page cut at the left and the right edge | `[dev] realplay/small_19_chronicle.png` (2) | 640 × 360 phones | the page shares the class `cr` with the credits (`display: flex`), so the grid took its own width | nobody's | **fixed on ui10/eyes**, seen again at 640 px |
| 18 | **"Go there: The School of Arms · 0.5" / "km"** and "57" / "m", the unit on a line of its own | `[ui8/sides] sides/desktop_2_courier_card.png`, `[dev] crowd/brandish.png` (about 25) | open world | a plain space in a narrow box | nobody's | **fixed on ui10/eyes** |
| 19 | **Trees in the way and trees like balls**: the rider inside a crown; lumps of low triangles for trees at 5 m | `[ui5/roamfix2] roamfix/desk_tree.png`, `[ui7/realplay3] realplay3/later_07_ch02_marker.png`, `[ui8/sides] missions_sides/shots/side_re_atithi_guest_2_mid.jpg` (15) | the arena wood, the range | crowns do not fade for a rider; the far version of a tree is shown close off the main tiles (**guess**) | ui9/world, ui9/feel | **repaired** (`life/green`): crowns of leaf sprays, one that hides the hero gives way; checks: `test_crowns.mjs`, `test_roamfix.mjs` |
| 20 | **Hard edges on the ground**: the road is a cut strip of another texture; the river bank a straight line | `[ui9/feel] feel/desk_river_after.png`, `[dev] curio/desktop_crow_leads.png`, `[ui7/cifix3] moves/desktop_drink_river.png` (12) | roads outside the city, the river | road and bank meshes lie on the ground without a blended edge | ui9/world | land roads and banks **repaired** (a strip that fades, on the drawn ground); so is the edge of a built tile's road (`test_roadedge.mjs`) |
| 21 | A spear stands in front of the hero's face in his own close-up | `[ui8/missions_a] mission/m03_start_card.png`, `[dev] realplay/first_12_ch01_card.png` (4) | ch01 first scene | the over-the-shoulder camera stands behind the master's spear (`cine.js`) | ui9/feel | **repaired**: no spear before a face (`scene_shot.js` `clearOf`) |
| 22 | A wrestler with a spear in a "Fists only" bout | `[ui8/sides] sides/desktop_3_malla_sand.png`, `[dev] jobs/3_malla_bout.png` (3) | Hastinapura, wrestling | the body lent to him (the soldier) has the spear in its model | ui8/sides, ui8/acting | **repaired**: the lent body's spear is put away (`activities_twists.js`) |
| 23 | "No killing" and under it "draw your sword" | `[ui8/missions_b] mb_try89/shots/ch08_the_lame_relay_horse_2_mid.jpg` (1) | ch08 | the one-time hint did not ask for the kind of fight | ui8/combat | **repaired**, and a blade the game drew itself is put away where nobody may die (`tactics.js` `noKill`) |
| 24 | "MISSION PASSED" written over the mission card that opens under it | `[ui9/feel] feel/desk_passed_after.png` (1) | every mission end, on that branch only | the new banner and the card start together | ui9/feel | **repaired**: the banner first, the card after it; the Dharma wheel's line goes when a mission ends (`endcards.js`) |
| 25 | A black pyramid at the bandit's camp | `[ui8/sides] sides/desktop_6_bounty_guards.png` (1) | bounty job | the camp's tent is a bare cone (`activities.js`) | ui8/sides | **repaired**: a ridge tent (`activities.js`) |
| 26 | Yesterday's job card stays up over the next job | `[ui8/sides] sides/desktop_4_archery_gust.png`, `desktop_6_bounty_guards.png` (3) | jobs one after another | the card has a time and no owner (**guess**); may be the test's hurry | ui8/sides | **repaired**: the last card goes when a job starts (`activities.js`) |
| 27 | "What next" card over the hero and a name behind it | `[ui6/realplay2] medals/phone_next.png`, `[dev] medals/desktop_next_resume.png` (3) | after a mission | card in the middle, labels drawn under it | ui9/progress | **repaired**: the card stands left of the hero (`medals_ui.js`) |
| 28 | Seen from close, faces are nearly black | `[dev] campaign/desktop_09_big_choice.png`, `[rv3] mission/m09_shoot.png` (about 30) | evening light, all chapters | dark skin tones with the sun behind and little fill light | ui9/feel (a rim light is on that branch) | **repaired**: the rim light and more light in the shade; 25 Dec: on the phone's low steps (1, 2) the light stood straight above him at every hour, so the brow shaded the face; it comes from where the sun is now, a low sun's from 22 degrees (`test_thermal.mjs`, the light's direction on every step); look again on a real phone screen |
| 29 | The seller shows the buyer his back | `[dev] realplay/first_23_before_talk.png`, `[ui6/realplay2] roamfix/desk_stall_prompt.png` (5) | market | meant: he looks away now and then so that a thief has a chance (`economy.js` `away`), but also when the hero stands at the counter to buy | nobody's: a design question | **repaired**: he looks at who comes to his counter, and turns to his side, not his back (`economy.js` `watch`) |
| 30 | Two lamp flames hang in the air with no lamp | `[ui5/roamfix2] opening/phone_02_fight_wave2.png`, `[dev] realplay/first_07_fight_wave2.png` (4) | the opening fight | the glow is there, the post is too dark or missing (**guess**) | ui9/feel | **repaired**: the flames were burning cloth on the ground with nothing under them; a charred heap lies there now (`ui/story.js`). `test_flames.mjs` asks 77 story places with 1,163 flames, and the things of the missions: under each flame stands what holds it |
| 31 | The blouse shows through the veil in ragged patches at the shoulders | GitHub `market` part `women`, Dec 23: `women_a_800.png`, `women_b_800.png` (4 of 12 women) | market, close by | the veil lies nearer to the body than the sleeve does (**guess**) | clothes | **repaired**: the veil lies whole over blouse and shoulders on every full body (`market` part `women`, Dec 23, six women from three sides); a thin slit is left on the simple far copies, which nobody sees from close |
| 32 | White stripes one to three pixels wide on the skirts and light outlines round people, whole and simple figures alike | row of ten people, phone step 0 at 3 points a pixel, Dec 25 | people close by, sun low | the rim light (`render/feel_look.js` RIM) makes the outlines: gone without it. The stripes in the folds stay without the rim light and without the lining: folds of white cloth in the low sun (**guess**) | nobody's | left as it is: it reads as a low sun |

Small ones: "New mission" card said "Deed scouting." and "Go to  · Field village" (**fixed on ui10/eyes**, Hindi too, and
"Day 13." alone now says what happens that day); a subtitle 28 px under the talk menu on a 640 px phone (old; **fixed on
ui10/eyes**, found by the HUD test); names under the zoom buttons of the pause map, and "Hastinapura" written twice on it
(`[rv3] menus/phone/15_map_zoomed.png`, `16_map_wide.png`, ui9/world); a cow's back through the hero in the market street
(`[rv3] screens/street.png`, ui10/solid); a toast "−15
Dharma" on a name (`[ui7/realplay3] realplay3b/later_small_12_ch10_after.png`); the Legend button on the ferry's sign on
the small map (`[dev] realplay/small_16_pause_map.png`); "Message from A pilgrim".

## Numbers

- 30 rows. Fixed here in whole or in part: rows 3, 4, 5, 6, 7, 13, 16, 17, 18 and the small ones above. With other agents
  who are at work on them now: rows 1, 2, 11, 12, 23 and part of 6 and 8. Open with an owner named: the rest.
- Close to half of the 772 pictures show at least one of these (counted from working notes, not exactly). Menus, maps, letters and the end cards are mostly clean; the
  trouble is in the world, where people stand and what lies over what.

- Seen in the page again after the change: rows 3, 4, 7 (the chapter's title, "Say it back"), 16, 17, the cutscene prompt,
  the wheel over a long objective, the names, the talk menu. By measuring only: 5.

## What a still picture cannot tell

- Things that move: sliding feet, pop-in, jitter, a camera that jumps, how long a text stays, whether two men walk through
  each other. A row that says "inside" was seen inside at one moment.
- Whether a pose is stiff or only caught at its start: many people stand alike with their arms down.
- Whether the test did it: the robot of the mission tests puts the hero on his goal and pictures come at fixed moments.
  Rows 10, 15 and 26 may be milder for a player who walks.
- Real light and speed: every picture was drawn by software (SwiftShader), many at the low step.
- Sound, and Hindi text beyond "it fits".

## Loads that were asked about

- **ch17, the night under the banyan**: inside the limit of 495,000 triangles and 99 draws (`?q=phone&step=0` and `1`,
  software drawing, 25 Dec; triangles / draws at step 0, then step 1). The watch from the car 157,254 / 55, 113,946 / 43.
  The scene's first picture 201,541 / 73, 187,867 / 69. The walk to the two sleepers 195,023 / 68, 160,528 / 58. The
  owl, the crows and their branches are 3,640 of the triangles, in one draw. (`?q=low` is the weak computer's setting,
  not a phone's: there the same pictures have 498,000 to 619,000. Measure with `q=phone`.)

## People and horses looked like a cartoon (25 December 2026)

Skin, cloth, hair, metal and coat were each one smooth colour. Now they have what the eye expects of them, in the
shader alone: no new models, pictures or draws.

- **What is where** (`render/people_look.js`): skin with pores, shaded hollows and a soft shine, cloth with threads and
  folds, hair in strands, gold and silver with a real edge between light and dark, a coat with hair. All of it fades
  with the distance.
- **Marks** (`render/people_marks.js`): four bytes for each corner of a body: how red, how near an edge, how deep in a
  hollow, what it is. They draw the hairline, which was a hard step of the cap's own corners.
- **Nobody waits for his marks** (`render/people_work.js`): a body is worn at once with the plain look. The marks are made
  in a worker and grow in over a third of a second. The one who speaks is first, then the nearest in the picture. A
  worker that fails, or is silent for 10 s, is not asked again: then the page makes them, 12 ms at a time.
- **By night** skin and metal are as they were (`LOOK.w`): under the moon the new ones were 5 to 15 of 255 darker.
- **White, yellow and gold cloth** keeps its folds in full sun: the brightest part is pressed below white. Skin is left out
  of that rule. Bright dyes in full sun give up a third of their strength to dust; white, ochre and yellow keep theirs.
- **The hero's shield** (`game/player/weapons.js`) is hide with patches and a worn rim, not one flat brown.
- **The one number for an emergency**: `LOOK.w = 1` in `main.js` takes the new skin and metal back at every hour.
- **Still open**: hair seen from behind is a smooth cap, the shields of the armies are flat discs, a horse's mane has a
  jagged edge. These need work on the models.
- **The light on a speaker's face in a hall by day** (`render/face_light.js`, `enough`) gives only what is missing, as by
  night. It gave everybody the same, and fair men were burnt out by it while Krishna needed all of it.

## So that it does not happen again

1. A picture run is not done when it is green: one person or agent opens the new pictures, six to a sheet, and writes
   down what is wrong. 772 pictures are 129 sheets.
2. What can be a rule should be one: `test_pose.mjs` (poses), ui10/solid's overlap test (bodies), and for text a check
   that no two of the HUD's boxes that are visible overlap, at the start card, at a pass card and at a new chapter. The
   HUD tests skip exactly these boxes today (`SKIP` in `test_hud.mjs`: `.g-card`, `.g-chapter`, `.g-screen`).
3. New pictures belong to rows 1 to 10 after the wave-8 to wave-10 branches are merged; compare with the paths above.
