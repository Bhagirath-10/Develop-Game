# 11 · HUD, menus, saving and controls

Game: **RATHAYUGA — Rise of a Maharathi** (working title, doc 07). Engine: **Unity 6, URP**.
Platforms: PC, Android, iOS. Three heroes: the Sainik (`p_sainik`), Bhanu (`p_bhanu`), Vasanti (`p_vasanti`).

This document fills the gap "HUD, map, menus, journal" and "Save, load, checkpoints" and
"Localisation" and "Accessibility, difficulty, tutorial" of [00-review.md](00-review.md) part 5.1.

It covers: what is on the screen (HUD), the mini-map and its blips, the pause map, the journal,
messages and contacts (there are no phones), the hero-switch wheel, saving (manual, auto, cloud,
file format), controls for keyboard and mouse, gamepad and phone, tutorials, subtitles and
accessibility, difficulty, and languages (English and Hindi first).

**Data files made with this document:**

| file | what is in it | checked by |
|---|---|---|
| [`game/ui/ui.json`](../../game/ui/ui.json) | hero colours and shapes, giver letters, blip types, mini-map numbers, homes (save places), switch numbers, settings defaults, languages and fonts, touch layout, all 63 input actions | [`game/schema/ui.schema.json`](../../game/schema/ui.schema.json), [`tests/test_ui.py`](../../tests/test_ui.py) |
| [`game/save/example_save.json`](../../game/save/example_save.json) | one full example save (chapter 4, three heroes) | [`game/schema/save.schema.json`](../../game/schema/save.schema.json), [`tests/test_save.py`](../../tests/test_save.py) |

---

## How to read this document

| tag | meaning |
|---|---|
| **[GTA]** | How Rockstar does it in GTA V, RDR2 or GTA VI. "(mem)" = from memory, not checked in this session (see the note below). |
| **[EPIC]** | From the Mahabharata (through our research notes in `docs/research/`). |
| **[ARCH]** | Archaeology and history. |
| **[GUESS]** | A reasonable guess. |
| **[DESIGN]** | Our decision. All numbers are first values to test. |

**Note on research.** In this session the web-search budget was already used up by other agents,
and the hosts of the GTA and RDR2 wikis and of Rockstar Support could not be reached. So the
Rockstar facts here come from (a) the sources already collected in docs 02, 08 and 09 (search
extracts) and (b) memory, marked **(mem)**. Every (mem) fact must be checked before we quote it to
anyone. None of our own design depends on a (mem) fact being exactly right.

Words used:

| word | short meaning |
|---|---|
| HUD | "heads-up display": what is drawn over the game picture (map, bars, prompts) |
| blip | a small icon on the mini-map or the pause map |
| mini-map / radar | the small round map in the corner |
| dp | "density-independent pixel": a size on a phone that looks the same on every screen (about 1/160 inch) |
| px | a pixel at 1920×1080 (PC). The HUD scales with the screen. |
| context | the situation that decides what a button does (on foot, on a horse, in a menu …) |
| hold | press and keep pressed for 0.35 s or more; "tap" = shorter |

---

## Quick summary

| topic | GTA V / RDR2 / GTA VI | our decision |
|---|---|---|
| mini-map | GTA V square radar; RDR2 round radar with cores around it | **round**, cores around it (like RDR2), bottom-left on PC, **top-left on phones** |
| bars | health, armour, special (GTA V); 3 cores + horse cores (RDR2) | *prana*, *bala*, *dhyana* (doc 02 B9, doc 08 C1) + mount cores (doc 09) |
| mission blips | letter of the character (GTA V M/F/T), giver initials (RDR2) | **giver letter** (doc 02) inside the **hero's colour and shape** |
| police | stars | **5 conch shells** for the king's men, per kingdom |
| honour | bar in a menu (RDR2) | **Dharma wheel**: band on change, number in the journal |
| phone | contacts, texts, quick save (GTA V) | **no phone**: runners, heralds, conch and drum; a Messages page |
| switch wheel | hold d-pad down, sky camera (GTA V) | same, three heroes, sky camera 2.8–5.4 s |
| saving | sleep at a safehouse; autosave | sleep at a **home** (18 homes and rest places), autosave at checkpoints and every 8 min, cloud on all platforms |
| difficulty | none (GTA V, RDR2) | Katha / Yoddha / Maharathi (doc 08 C14.4 + C15 here) |
| languages | no Hindi (mem) | **English and Hindi at launch**, text and voice; Devanagari fonts |

---

# Part A — How Rockstar does it

## A1. The HUD and the radar

| game | what is on the screen **[GTA]** |
|---|---|
| **GTA V** | Radar in the bottom-left corner. Under it: a health bar and an armour bar, and the bar of the character's special ability (Michael slows time while shooting, Franklin while driving, Trevor's rage; doc 02 A9, gtabase). Wanted stars top right. Money shows top right when it changes. Tapping down on the d-pad shows a bigger radar for a moment (mem). The radar zooms out when the car drives fast (mem). A coloured line on the radar shows the GPS route (mem). |
| **RDR2** | Round radar in the bottom-left. Around it: the **cores** of the player (health, stamina, Dead Eye) and of the horse (health, stamina). A core is a slow "tank"; the bar inside it is fast (doc 02 A9, doc 08 A7, GameSpot cores article). Radar options: regular, expanded, **compass only**, off (mem). A **cinematic camera** (hold a button while riding) hides the HUD and can follow the route by itself (mem). |
| **GTA VI** | Two leads, Jason and Lucia; switching is one button, even in a fight (doc 02 A5, reviews). Aim assist can be tuned with a slider (doc 08 A1, BGR). We could not check the GTA VI HUD in this session; it is an open question. |

## A2. Blips and the pause map

- **[GTA] GTA V:** story missions are letters on the map: **M** (Michael, blue), **F** (Franklin, green), **T** (Trevor, orange); strangers are "?" (doc 02 A4; colours (mem)). The pause map has a legend, zoom, and a waypoint the player sets; the GPS line then goes to it (mem). Random events are **blue** dots that appear only nearby (doc 02 A3 sources, gtabase random events).
- **[GTA] RDR2:** story blips show the **initial of the mission giver** (for example the gang member who gives the mission) (mem). The map starts **hidden** and is drawn as the player explores (mem).
- **What we learn:** a letter for the giver plus a colour for who can play it tells the player two things at once.

## A3. The phone (and what RDR2 does without one)

- **[GTA] GTA V:** the phone has contacts, texts, e-mail, internet, the camera, and **quick save** (mem). Missions start with a call or a text; a call may not come while the player stays in some places (Rockstar Support, doc 02 A4).
- **[GTA] RDR2** is set in 1899, so there is **no phone**. Work comes from people in camp, from strangers on the road and from letters picked up at post offices (mem). Arthur's **journal** is drawn by hand and records missions and his thoughts (mem). Progress lists (the **compendium**) are in the pause menu (mem).
- **What we learn:** RDR2 proves a big open world works without a phone. Our period is even older: **no writing at all**, so no letters either (Part B).

## A4. Switching heroes (GTA V)

**[GTA]** (doc 02 A5, Prima Games, PC Gamer):

- In free play the player **holds d-pad down** and picks a character on a **wheel** with the right stick.
- The camera flies **up into the sky**, moves over the map and **drops down** to the other man, who is in the middle of something of his own (mem: called "Skyswitch" by players).
- In missions: free switch, forced switch and choice points.
- Some missions block switching; you cannot switch while you are wanted (mem).
- Each character has his **own money** (mem).
- GTA VI keeps switching with two leads (reviews, doc 02 A5).

## A5. Saving

**[GTA]** (mem, to check):

| game | manual save | autosave | other |
|---|---|---|---|
| GTA V | sleep in a bed at a safehouse; quick save from the phone | after missions and at some moments | 3 fails at one checkpoint → offer to skip (gta.wiki, doc 02 A11) |
| RDR2 | sleep in camp, at a hotel, or in a tent you pitch | yes | mission checkpoints |
| GTA VI | not checked | not checked | — |

## A6. Controls on phones

**[GTA]** Rockstar brought GTA San Andreas and the GTA III trilogy to phones with **touch controls**: a stick on the left, buttons on the right that change with the situation (on foot, in a car), and a layout the player can change (mem). This is the base for our phone layout.

## A7. Accessibility, subtitles, difficulty

- **[GTA]** GTA V and RDR2 have **no difficulty setting** (doc 08 A7 and the Nexus forum source). They give **aim-assist modes** instead (GTA V Assisted Full / Partial / Free Aim Assisted / Free Aim; doc 08 A1).
- **[GTA]** Both games have subtitles and HUD options (radar mode, HUD on/off) (mem). Their accessibility menus are small by today's standard (mem); other big games (for example The Last of Us Part II, 2020) have more than 60 options (mem).
- **[GUESS]** Players in India often play on mid-range Android phones and many read Hindi more easily than English. A big menu of options (text size, colour filters, hold-to-toggle) costs little and widens the audience.

## A8. Languages

- **[GTA]** GTA V and RDR2 offer about a dozen text languages (English, French, Italian, German, Spanish, Portuguese, Polish, Russian, Japanese, Korean, Chinese) with **English voice only**; **no Hindi** (mem).
- **[DESIGN]** For a game about the Mahabharata, **Hindi must be there at launch**, with voice.

## A9. Lessons for us

1. Keep the HUD small and let the player hide parts (RDR2 compass mode, cinematic camera).
2. Letters for givers + colours for heroes (GTA V) = clear story blips.
3. Cores around the round map (RDR2) fit our three cores exactly.
4. A world without phones works (RDR2); runners are our "calls".
5. Sleep to save (both games); autosave after missions; skip after three fails.
6. Add what Rockstar lacks: difficulty, many accessibility options, Hindi.

---

# Part B — Period truth for the interface

The HUD and menus are **outside the world**: they are the game talking to the player. But what
the hero **uses inside the world** must fit the period (doc 03 Part 8, rule 7).

| thing | the truth | what we do |
|---|---|---|
| Writing | **[ARCH]** No writing is found for the Painted Grey Ware period; the first readable script in India is Brahmi in the inscriptions of Ashoka (3rd century BCE). `story.txt` says the same ("unattested before Ashoka", unverified). The Indus script is older but not read. **[EPIC]** Envoys carry messages by mouth (Sanjaya, Uluka). | **No letters, no written signs, no notice boards, no written map in the world.** All in-world messages are spoken. The journal is the hero's **memory** (we call it *Smriti*, "what is remembered"), not a book he writes. |
| Devanagari | **[ARCH]** Devanagari grew out of Brahmi more than a thousand years after the period (about 7th–11th century CE, (mem)). | Devanagari is used **only in the menus and subtitles** (the game talks to a Hindi player), never on objects in the world. |
| Maps | **[GUESS]** No map of the period is known to us. | The pause map is a game layer. Its style is a **painted relief seen from above** (no frame, no writing on the land), not a "map object" the hero holds. Directions in the world: guides, rivers, and the snow peaks of the north (doc 04 B7). |
| Time | **[EPIC]/(mem)** The day was divided into **30 *muhurta*** (one *muhurta* = 48 minutes); the year into **six seasons** (*ritu*: vasanta, grishma, varsha, sharad, hemanta, shishira). To check in a Brahmana text. | The HUD clock is a **sun or moon disc** on the edge of the mini-map. An option shows the number: *muhurta* (1–30) or modern hours. Funny match: our game day is 48 real minutes (doc 02 B16), so **one game *muhurta* = 1.6 real minutes**. |
| Money | **[EPIC]/[ARCH]** No coins; gold by weight, cattle, grain (doc 02 B8). | Money icon = a **gold neck-piece (*nishka*)**, never a coin. |
| Signals | **[EPIC]** Conches and drums in war; heralds; runners (doc 02 B5, B6). | Sound cues for alarms and messages; captions name them (C14). |
| Holy places | **[EPIC]** Tirthas are bathing places, not temples (`story.txt`). | Tirtha icon = a **water pot**, never a temple. |

---

# Part C — Our design

## C1. Screen layout

**[DESIGN]** Reference PC screen 1920×1080 px. Phone reference: 800×360 dp landscape. Everything
stays inside the **safe area** (no notch, no rounded corners, no TV over-scan). HUD scale 75–150%.

```
PC (1920 x 1080)                                         PHONE (landscape, 800 x 360 dp)
+------------------------------------------------------+ +------------------------------------------------+
| notifications (top-left)        king's men (5 conch) | | (map) obj  [wpn][itm][hero][whistle]      [||] |
| "A runner is coming"            kingdom, bounty      | | mini-          king's men, notifications       |
|                                 money (on change)    | | map                                            |
|                                                      | |                                    [focus/dhy] |
|                   +  (reticle)                       | |          area name           [crouch]   [jump] |
|        damage-direction arcs around the centre       | |                                                |
|                                                      | |    ( move  )           [context]    ( ATTACK ) |
| area name (on entering a region)       weapon+arrows | |    ( stick )                                   |
|  (mini-map)  Dharma wheel  objective    prompts (3)  | |        subtitles (bottom centre)               |
|  cores ring  subtitles (bottom centre, max 2 lines)  | +------------------------------------------------+
+------------------------------------------------------+
```

| element | PC place | phone place | shown when | numbers |
|---|---|---|---|---|
| mini-map | bottom-left | top-left (the left thumb needs the bottom-left) | always (option: compass, off) | 260 px / 150 dp diameter |
| cores and bars | ring around the mini-map | same | always; mount cores only when mounted | C3 |
| Dharma wheel | top-right edge of the mini-map | same | 5 s after a change; always in the pause menu | C3 |
| king's men | top-right | top-right, under the pause button | level 1+ | C4 |
| money | top-right, under the king's men | same | 4 s after a change; always in shops | C6 |
| objective line | bottom centre, above subtitles | same | 6 s on a new objective; again with `objective_and_expand_map` | 1 line, max 60 characters in English |
| subtitles | bottom centre | same | speech (option) | C14 |
| prompts | bottom-right | inside the context button | near something usable | max 3 at once |
| weapon and arrows | bottom-right above prompts | on the weapon button | weapon drawn, or 3 s after a change | arrow count + arrow kind icon |
| notifications | top-left | top centre | messages, skill up, new job | max 2 stacked, 5 s each |
| area name | bottom-left above the map | centre | entering a region (doc 04 B4) | region + kingdom, 4 s |
| stealth eye | over the watcher's head | same | someone is noticing you | doc 08 C8.2 |
| save wheel | bottom-right | top-right | while saving | a turning chariot wheel, at least 1.5 s |

**Budget [DESIGN, to test]:** the whole HUD costs at most **0.5 ms** of GPU and CPU on a mid PC and
**1.0 ms** on a 2023 mid-range phone; one texture atlas of 2048×2048 (phone) for all icons; the
mini-map is drawn from **pre-made map pictures** (C2), never from a second camera.

## C2. The mini-map

**[DESIGN]**

| value | number | why |
|---|---|---|
| shape | round | the cores sit around it (RDR2) |
| turns with | the camera ("player up"); option "north up" | GTA V and RDR2 default (mem) |
| north mark | a small **snow-peak** icon on the rim | doc 04 B7: north is "towards the snow" |
| shows (radius) | inside a house 40 m · on foot 150 m · running 180 m · boat 250 m · horse at gallop 300 m · chariot 350 m · battle day 400 m · expanded 600 m | zoom out with speed (GTA V idea); blend over 1.5 s |
| expanded | `objective_and_expand_map` shows 600 m for 5 s and repeats the objective | GTA V d-pad down (mem) |
| way line | a line along **roads and paths** to the target: **gold** for a mission objective, **white** for the player's own waypoint | recalculated every 2 s, or at once when the hero is 30 m off the line; A* on the road graph of `regions.json` |
| edge arrows | a target outside the circle sits on the rim with an arrow | |
| height arrow | a small ▲/▼ on a blip that is more than 5 m higher or lower (palace floors, hills) | |
| blip limit | 40 on the mini-map; the lowest priority goes first (`blips[].priority` in `ui.json`) | phones |
| pictures | each 1 km tile has a 256×256 px map picture made by the world pipeline (doc 04 C); 3×3 tiles are in memory | 304 tiles × ~40 KB (ASTC) ≈ 12 MB on disk |
| interiors | a simple floor plan replaces the land picture | doc 04 A4 interiors |

**Radar modes** (setting `radar`): **full** (default), **compass** (a thin bar at the top with
the target and north only, like RDR2's compass (mem)), **off**. The **cinematic camera**
(`cinematic_camera`) hides the whole HUD while riding or walking on a road and can follow the way
line by itself, like RDR2 (mem). On a chariot it follows the road; it stops at forks it cannot choose.

**Unseen land (fog).** **[DESIGN]** Like RDR2 (mem), land is **dim on the pause map** until a hero has
been within **150 m** of it, or a rumour, a guide or a herald has told of it. The grid is **100 m**
cells over the 22×16 km world: 220 × 160 = 35,200 cells = 4.4 KB in the save. The three heroes
**share** what they have seen (they talk to each other in the hubs, doc 03 2.3). Places closed by the
story (doc 02 B10) are shown **hatched**, with a closed-gate icon on the road.

## C3. Bars: cores, Dharma, mount, special

**[DESIGN]** Values from doc 08 C1 and doc 09 C3. The HUD shows them like this:

| what | how it looks | where |
|---|---|---|
| *prana* (life) | red ring segment; inner fill = bar, outer thin line = core | left rim of the mini-map, lower third |
| *bala* (strength) | yellow segment | left rim, middle |
| *dhyana* (focus) | pale blue-white segment | left rim, top |
| core low | the icon pulses when a core is under 20 | |
| mount *prana*, *bala*, stamina | the same three styles on the **right rim**, with a horse-head (or chariot wheel) icon | only when mounted or within 30 m of your mount |
| chariot damage | wheel, axle, body: three small dots, green → yellow → red (doc 09 C5) | right rim, when driving |
| **Sarathya focus** (Bhanu, doc 09 C12) | a gold arc on the right rim | Bhanu only |
| wound | a small icon under the cores (doc 08 C13.2) | while wounded |
| Dharma | a **wheel of five spokes**, one spoke lit for the band (Cruel, Crooked, Ordinary, Upright, Righteous; doc 02 B7); an arrow up/down after a change | top-right of the mini-map, **5 s after a change**; always in the pause menu |

**Answer to doc 02 open question 7 (number or band?):** **[DESIGN]** the HUD shows only the **band**
(RDR2 shows only a bar). The **number** (−100 to +100) is on the hero page of the journal. Setting
`dharma_display`: `band` (default), `band_and_number`, `hidden`.

**Each hero has his own Dharma**, cores, skills, money, mounts and king's men record. **Shared:** the
world clock, the map fog, collectibles, codex, rumours, and holdings bought "for the house" (a
holding belongs to the hero who bought it, but its income goes to him only).

## C4. The king's men on the HUD

**[DESIGN]** Rules are in doc 02 B6. The HUD shows:

| state | HUD |
|---|---|
| a crime was **seen** | a white **eye** over the witness and a white eye blip; a ring around it fills while he runs to a watchman (time = distance ÷ his run speed). Stop or calm him before the ring is full. |
| alarm given | **conch shells** top-right: 1 to 5. The **kingdom name** under them (each kingdom has its own level). The sound: a conch (level 2+) or drum (gate) from its direction, with a caption. |
| searching | conches **flash**; red search area on the mini-map (GTA V cones); red flashing dots for the king's men |
| level 5 | the **bounty in nishka** under the conches; it stays in the journal |
| known look | a small turban-and-cloth icon fills up when the kingdom knows your look (doc 02 B6 "description"); changing the upper cloth and turban empties it by half |
| war days | no conches. A **white cloth** mark over protected men (doc 08 C7.4) and a counter of rule breaks for that day |

## C5. Blips

**[DESIGN]** Full list in `ui.json` → `blips` (23 types). Main rules:

1. **Story, deed and prep blips** = a **giver letter** in white, inside the **shape and colour of the
   hero who can play it**:

   | hero | colour | shape | why |
   |---|---|---|---|
   | Sainik `p_sainik` | **gold** `#E3A72F` | square | the school bow and the army standards |
   | Bhanu `p_bhanu` | **green** `#3DAA5C` | circle (a wheel) | the driver, green like Franklin in GTA V |
   | Vasanti `p_vasanti` | **blue** `#3C7BD9` | diamond | blue like Michael in GTA V |
   | any hero | white | the hero's own shape | `start_as: "hero"` |

   The colour comes from the mission's `player.start_as`. The `blip.color` in the mission file is only
   a fallback. **The shape makes the blips readable for colour-blind players** (C14).
2. A hero's blips show on **all three heroes'** maps (GTA V does this (mem)): the player sees that
   Bhanu has work waiting while he plays the Sainik. The hero wheel shows a count (C10).
3. **Jobs** show the **icon of the office** (courier = conch, chamberlain = staff, keeper of the dice
   = nuts …), not a letter. (A letter in a job file, like `P` in `side_courier_palace`, is ignored.)
4. **Wanderers** are "?" until met, then their own icon. **Rumours** add a faded "?".
5. **Random events**: a pulsing **blue** dot (help) or **red** dot (stop), only within 150 m (doc 02 B4.2).
6. **Activities**: chariot (race), target (archery), nuts (dice), two fists (wrestling), antlers
   (hunt), **water pot (tirtha)**, oar (ferry), anvil (forge), pole (festival).
7. Small dots: red = enemy, blue = ally, white eye = witness, flashing red = king's men.

**Giver letters.** **[DESIGN]** The schema said "one letter per giver", but the review (00-review 3.1)
found letters shared by several people. **Decision: one letter per *giver group*** — a household or
an office (for example **V = Vidura's people**: his steward Sumukha and his miner Khanaka). The
blip card and the journal name the person. **Rule:** inside one chapter, for one hero on one side,
a letter means one group. `tests/test_ui.py` checks this.

| letter | giver group (roster ids) | chapters | heroes |
|---|---|---|---|
| A | armoury master Shanku (`o_armoury_master`) | 1–2 | Sainik |
| R | arena master Vegavat (`o_arena_master`) | 2 | Sainik, Bhanu |
| C | Adhiratha, chief of the sutas (`adhiratha`) | 2–3 | Bhanu |
| U | Kuru orders for Bhanu: Dyuman, Kripa, Purochana (`o_dyuman`, `kripa`, `purochana`) | 3–4 | Bhanu |
| S | levy / column / division captain: Bhadra (Kuru), Suketu (Pandava side), Bahu (cattle camp) | 3, 8, 11, 14–16 | Sainik (Bahu also Bhanu) |
| V | Vidura's people: Sumukha, Khanaka (`o_sumukha`, `khanaka`) | 4, 10 | Sainik, Vasanti |
| K | captain of a visiting king (`o_dirghabahu`) | 5 | Sainik |
| B | Pandava builder Vishvaka (`o_vishvaka`) | 6–7, 11 (Pandava side) | Sainik |
| N | Nila the Nishada tracker (`o_nila`) | 6 | Sainik |
| M | Shona of Magadha (`o_shona`) ch7; Vrishabha of Matsya (`o_matsya_chamberlain`) ch12 | 7, 12 | Sainik |
| G | gate steward Sudatta (`o_sudatta`) | 9 | Sainik |
| D | keeper of the dice Krita (`o_krita`) | 10 | Sainik, Vasanti |
| E | envoys' escort captain Dridha (`o_dridha`) | 13 | Sainik |
| H | horse escort captain Ashvajit (`o_ashvajit`) | 18 | Sainik, Bhanu |

Mission files written at the same time as this document still use other colours in some places;
the test prints them as **notes** for the mission writers (not as failures), because the HUD takes
the colour from `start_as` anyway.

## C6. Other HUD pieces

| piece | rule [DESIGN] |
|---|---|
| money | `23 ⊙ 40` = 23 nishka, 40 krishnala (the icon is a gold neck-piece, not a coin). Cattle and grain only in the pause menu. |
| clock | sun or moon disc on the top of the mini-map rim; the angle shows the time of day. Option: `muhurta 12/30` or `14:20`. Season icon next to it (6 seasons). |
| arrows | count of the active arrow kind; red when under 5; a small icon of the kind (doc 08 C3.3). |
| damage | red arcs around the screen centre point to where the hit came from, 1 s. |
| prompts | icon of the input device the player last touched (switch within 0.5 s). Keyboard keys, Xbox or PlayStation icons, or touch icons. |
| name tags | none over people (GTA style). The name shows in the subtitle. |
| messages | "A runner is coming" with the sender's office icon (C9). |
| skill up | "Bow 40 — Trained" (doc 02 B9) for 4 s. |

## C7. The pause map

**[DESIGN]** Opened with `open_map` (or the pause menu, which opens on the map tab like GTA V (mem)).

| feature | detail |
|---|---|
| zoom | from the whole heartland (16 km) to 200 m; far realms (Magadha, Anarta, Gandhara) are **separate pages** reached by the road arrows at the map edge (doc 04 B3) |
| layers | land picture, rivers, roads, settlement outlines, fog, blips, way line, the other two heroes (their portrait in their colour and shape) |
| legend | `map_legend`: a list of blip types; select one to jump to the nearest |
| filters | `map_filter`: story / work / activities / shops / tirthas and travel / collected |
| waypoint | `map_waypoint` on any point; the way line goes there; one waypoint per hero |
| blip card | select a blip: picture, name, giver, hero, time window (doc 02 `availability.hours`), "needs king's men level 0" etc. |
| fast travel | `map_fast_travel` on a **tirtha**, **relay station** or **ferry landing** you have visited (doc 04 B7). Cost and time: relay 1 nishka, game time passes at the speed of a relay horse (60 km/h game); ferry: river speed (doc 09 C9); tirtha: walking pilgrims' road, free. Not allowed: king's men 1+, in a mission, in a fight. |
| journeys | far realms: the journey screen of doc 09 C2 (choose transport, game days pass) |
| closed land | hatched, with the chapter that opens it hidden ("Not yet") |
| style | painted relief from above, warm earth colours, rivers in blue-green; **no writing on the land** (Part B); labels are the game's own text and can be turned off |

## C8. The journal (*Smriti*, "what is remembered")

**[DESIGN]** The hero cannot write (Part B), so the journal is his memory, told in the voice of a
**bard** (the singing suta of doc 02 B4.1 can later sing these pages). One journal per hero; the
codex and the 100% list are shared.

| tab | content |
|---|---|
| **Story** | chapters 1–18 with a picture and short text for each passed mission; **replay** any passed mission (doc 02 B11); medals (1–3 per mission) |
| **Tasks** | open story, deed and prep missions; jobs; wanderers met; "set way line" on each |
| **Hero** | portrait, Dharma wheel **with the number**, the 12 skills (0–100, with Learner / Trained / Master), level and army rank, warrior grade (doc 02 B9), *dhyana* rank (doc 08 C4.2), wounds |
| **People** | everyone met (portrait, name, role, side, what you know); the giver letter they belong to |
| **Places** | regions and places seen; kingdom; tirthas visited |
| **Codex** | short notes: what the epic says **[EPIC]** and what archaeology says **[ARCH]**, side by side ("The epic tells of a hall of jewels; the houses of the period were mud and wattle"). Respect rules of doc 03 Part 8. |
| **Verses** | the 50 bard verses (doc 02 B4.4), playable as audio |
| **Help** | every tutorial hint seen (C13), with a short animation |
| **Progress** | the 100% list (doc 02 B11) and stats |

## C9. Messages and contacts (no phones)

**[DESIGN]** Builds on doc 02 B5. The pause menu has a **Messages** page (`open_messages`).

**1. Messages that come to you** (our phone calls and texts):

| way | how it works | numbers |
|---|---|---|
| **Runner** | A runner (ambient type of the sender's office) appears out of sight **60–120 m** away, walks to the hero, says the message (voice + subtitle). Trigger `message_received`. | Will not come if: the hero is in a fight, has king's men level 1+, is in a mission, is more than **1 km from a road** in a forest region, or is inside the palace women's rooms. Then he tries again every 5 game minutes; after **2 game hours** the message **waits at the hero's home** (state `waiting_at_home`). |
| **Herald** | A herald calls the news in the square (story news, festivals, bounties). Heard within **60 m**. | Each city square every **3 game hours** (6 real minutes). |
| **Conch / drum** | Alarm, call to arms, gate closing. Heard within **300 m** (conch, doc 02 B6). | Caption with direction (C14). |
| **Rumour** | Ambient talk at wells, fords, sura houses, fires (doc 02 B5). Adds a faded "?". | |

Every message heard is kept on the Messages page: sender, time (game day and *muhurta*), and a
**replay** button (voice again). This replaces the phone's text history.

**2. Contacts (people you can reach):** the offices of the court per kingdom (doc 02 B5: *senani*,
*purohita*, *suta*, *gramani*, *kshattri*, *samgrahitri*, *bhagadugha*, *akshavapa*, *palagala*)
plus friends and givers met. For each contact the page shows: where he is now (by his day plan,
doc 02 B13), and two choices:

| choice | what happens | cost / time |
|---|---|---|
| **Go to him** | sets the way line | — |
| **Send a runner** (our "call") | a runner carries a short fixed message: *"I am ready for work"*, *"Meet me at …"*, *"I need a healer / a driver"*. The answer comes back by runner. | **5 krishnala + 1 krishnala per km**; the runner moves at **15 km/h game** (a running man, doc 04 B12) each way. Hastinapura to Kampilya (~10 km road) ≈ 40 game min each way ≈ 1.3 real minutes. |

**Bhanu** is a suta (a herald by birth, doc 03): his runners cost half, and he can **carry a
message himself** as a job. **Vasanti** can **listen** to other people's messages (stealth): a
secret-watcher mechanic (doc 03 Part 2).

## C10. The hero-switch wheel

**[DESIGN]** From GTA V (A4) and doc 03 2.3.

| part | rule |
|---|---|
| open | hold `hero_wheel` (PC `Alt`, pad d-pad down, phone hero button). PC also has direct keys `hero_sainik` (F5), `hero_bhanu` (F6), `hero_vasanti` (F7). |
| wheel | three slots: **Sainik left, Bhanu top, Vasanti right**. Each slot: portrait in the hero's colour and shape, his Dharma band, money, and a **count of missions waiting** for him. |
| time | the world slows to **20%** while the wheel is open (free roam); in missions as the mission says |
| locked slot | grey with a padlock and the reason: "Not met yet" (Bhanu before ch2, Vasanti before ch4), "Busy in the story", "Not here" (battle days: only the hero of that side) |
| cannot switch away when | your hero has king's men level 1+ or is in a fight, falling, swimming or on a moving boat (GTA V: not while wanted (mem)) |
| sky camera | up to **250 m** (target within 3 km) or **500 m** (further); **1.2 s up + 0.4 s per km across (max 3 s) + 1.2 s down = 2.8–5.4 s**. The new place streams in during the move. If it is not ready, the camera waits above the clouds (phone: at most 8 s, then a short loading picture). |
| arrival | the other hero is in a short **arrival scene** (3–8 s): Bhanu grooming horses or singing at a fire, Vasanti buying scented oil in the market or walking behind a queen's attendant, the Sainik at bow practice or asleep by his spear. **60 scenes per hero** (20 for each life stage: young, middle, war years). Some depend on Dharma or on a fresh bounty (GTA V's Trevor waking in odd places (mem)). |
| world clock | one clock for the world. A switch moves it forward by **(real minutes since you last played that hero) ÷ 10 game hours, at least 0.5 h, at most 6 h** — never across the start of a timed job, a story appointment, or a chapter change. |
| in missions | the mission's `player.switch_to` list; free, forced or choice switches (GTA V); the wheel shows only the allowed heroes |
| missions waiting | a hero whose story is waiting gets a small pulse on his slot; a runner can also find the current hero: "Bhanu asks for you at the stables" (a gentle hint) |

## C11. Saving

### C11.1 Kinds of save

**[DESIGN]**

| kind | slot names | how many | when |
|---|---|---|---|
| **manual** | `manual_01` … `manual_16` | **16** | **Sleep at a home** or rest place, then "Save?". Also from the pause menu while standing in your home. |
| **auto** | `auto_1`, `auto_2`, `auto_3` (rotating) | 3 | after a mission is passed (after rewards); at a chapter start; on entering a home; after buying a mount, chariot or holding; after a fast travel; after a hero switch (if 5 real min since the last auto); **every 8 real minutes** of free roam when it is safe |
| **checkpoint** | `checkpoint` | 1 | at a mission stage with `checkpoint: true` (doc 02 B11, B14). Deleted when the mission ends. Not shown in the load list; "Retry" uses it. |
| **suspend** | `suspend` | 1 | phones and consoles: when the app goes to the background (C11.4) |

**Safe** = no fight, king's men level 0 in this kingdom, on the ground, not swimming, not on a moving
mount or boat, no cutscene. If not safe, the timer waits.

**Not allowed to save** (manual): inside a mission (only checkpoints), king's men 1+, during a fight.

### C11.2 Homes and rest places

**[DESIGN]** 18 places in `ui.json` → `homes`. Each hero always has one place to sleep in every
chapter from his first chapter (the test checks this).

| place | hero | chapters | what it has |
|---|---|---|---|
| Gauri's house, servants' lodging, Hastinapura (`home_gauri_house`) | Sainik | 1–18 | sleep, wardrobe, store |
| levy tent (`home_levy_camp`) | Sainik, Bhanu | 3 | sleep |
| lodging at Varanavata (`home_varanavata_lodging`) | Sainik, Vasanti | 4 | sleep, store |
| visiting king's camp at Kampilya (`home_kampilya_camp`) | Sainik, Bhanu | 5 | sleep |
| settlers' hut (`home_settlers_hut`) | Sainik | 6 | sleep, store |
| house in Indraprastha (`home_indraprastha_house`) | Sainik | 7–18 | sleep, wardrobe, store, stable |
| suta quarters by the royal stables (`home_suta_quarters`) | Bhanu | 2–18 | sleep, wardrobe, store, stable, chariot shed |
| attendants' quarters in the palace (`home_attendants_quarters`) | Vasanti | 4–18 | sleep, wardrobe, store |
| exile ashrama, Kamyaka (`home_exile_ashrama`) | Sainik (Pandava side) | 11 | sleep |
| Kuru cattle camp (`home_cattle_camp`) | Sainik (Kaurava side), Bhanu | 11 | sleep, stable |
| Viratanagara (`home_viratanagara`) | Sainik | 12 | sleep, store |
| Upaplavya (`home_upaplavya`) | Sainik (Pandava side) | 13 | sleep, store, stable |
| Pandava camp, Kurukshetra (`home_pandava_camp`) | Sainik | 13–17 | sleep, store, stable, chariot shed |
| Kaurava camp, Kurukshetra (`home_kaurava_camp`) | Sainik, Bhanu | 13–16 | sleep, store, stable, chariot shed |
| rest house, Doab (`rest_doab_waystation`) | all | 3–18 | sleep (**5 krishnala**) |
| relay station, Kurujangala (`rest_relay_kj`) | all | 4–18 | sleep (5 krishnala), stable |
| ashramas at Gangadvara and the foothills (`rest_gangadvara_ashrama`, `rest_foothill_ashrama`) | all | 8–18 | sleep as a **guest** (free; bring food: Dharma +1) |

The game picks the right camp by the Sainik's side (`world.side`). **Sleeping:** 3 h, 6 h, until
dawn or until dusk; fills all three cores to 100 (doc 08 C4.1: sleep refills *dhyana*). Wake-up
scenes like the switch arrival scenes.

**Camp in the wild** (RDR2 tent idea): with a bedroll (proposed `item_bedroll`, 1 nishka; not yet in `game/items/items.json`, see open questions) the hero can sleep
and save anywhere outside a city when no enemy is within 150 m and king's men are 0. At night
there is a **10%** chance of a small event (a thief, a jackal at the food).

### C11.3 Cloud saves

**[DESIGN]**

| platform | service | notes |
|---|---|---|
| PC (Steam) | **Steam Cloud** for the save folder | automatic |
| Android | **Google Play Games Saved Games** (one "snapshot" per slot, with the 320×180 picture) | limits on data and picture size per snapshot (mem: a few MB); our save is far smaller (C11.5) |
| iOS | **iCloud** (CloudKit private database, one record per slot) | |
| between platforms | **not at launch**. Needs our own account server; see open questions. | |

**Conflict** (two devices changed the same slot): show both — chapter, hero, play time, date, device —
and suggest the one with the **longer play time**. Never merge two saves. Settings sync separately
(the `settings.json` file).

### C11.4 Phones and suspend

- **[DESIGN]** When the app goes to the background, the game writes the `suspend` save **at once**.
  Phones give an app only a few seconds before it may be stopped (mem), so the snapshot must take
  less than **150 ms** on the main thread; the rest runs on a worker thread.
- In a mission, the suspend save keeps the mission's checkpoint; on return the player continues
  from that checkpoint (not from the exact second).
- On the next start the game offers "Continue" from `suspend`, then deletes it.

### C11.5 The save file

**[DESIGN]** One file per slot: **UTF-8 JSON, compressed with gzip**, extension `.rysave`, stored in
`Application.persistentDataPath/saves/`. Next to it: `<slot>.webp` (picture) and `<slot>.rysave.bak`
(the previous version). The full rules are in
[`game/schema/save.schema.json`](../../game/schema/save.schema.json).

| field | what it is |
|---|---|
| `format` | always `"rathayuga.save"` |
| `format_version` | number; when the layout changes it goes up and old saves go through **migrators** (v1 → v2 → …) |
| `game_version` | the build that wrote it, `"0.1.0"` |
| `header` | small part read alone for the load list: `slot`, `kind`, `saved_at`, `play_time_s`, `chapter`, `active_hero`, `place`, `region`, `percent`, `difficulty`, `platform`, `thumbnail` |
| `checksum.body_sha256` | SHA-256 of the **canonical** JSON of `body` (keys sorted, no spaces, UTF-8). Only to find a **damaged** file; it is not anti-cheat (single-player game). |
| `body.world` | `day`, `minute` (0–1439), `season`, `weather`, `chapter`, `side` (`null` / `pandava` / `kaurava`), `areas_open` (region ids), `flags`, `counters`, `fog` (`cell_m` 100, `cols` 220, `rows` 160, `bits_b64`) |
| `body.heroes.<id>` | for each of `p_sainik`, `p_bhanu`, `p_vasanti`: `unlocked`, `name` (Sainik only, max 16 letters), `position` (`region`, `x_km`, `y_km`, `z_m`, `heading_deg`), `home`, `cores` (`prana`, `bala`, `dhyana`), `prana_max`, `skills` (the 12 of doc 02 B9), `xp`, `level`, `grade`, `dharma`, `purse` (`nishka`, `krishnala`), `cattle`, `grain`, `inventory` (`item_` ids with `count`, `condition`), `outfit` (slot → drawable, doc 01 2.2), `mounts` (doc 09 C14 fields), `kings_men` (kingdom → `level`, `bounty_nishka`, `known_look`), `standing` (org → −100…100), `dhyana_rank`, `wounds` |
| `body.missions` | `passed` (id, hero, day, medals, best time, outcome, times), `fails` (mission:stage → count, for the skip offer), `active` (id, `checkpoint_stage`, timers, counters, flags) or `null` |
| `body.messages` | runners on the way or waiting: `id`, `from`, `to_hero`, `state`, `sent_minute`, `arrive_minute`, `mission`, `by_player` |
| `body.holdings` | `id`, `hero`, `bought_day`, `unpaid_income_nishka` |
| `body.collectibles` | set name → ids found (verses, arrowheads, feathers, bowls) |
| `body.journal` | `people_met`, `places_seen`, `codex`, `hints_seen` |
| `body.stats` | free numbers (arrows shot, km by chariot …) |

**Not in the save:** settings (per device), controls, language. The difficulty **is** in the save.

**Example** (shortened; the full file is [`game/save/example_save.json`](../../game/save/example_save.json)):

```json
{
 "format": "rathayuga.save", "format_version": 1, "game_version": "0.1.0",
 "header": { "slot": "manual_03", "kind": "manual", "chapter": 4, "active_hero": "p_vasanti",
             "place": "varanavata", "region": "varanavata", "percent": 11.4, "difficulty": "yoddha", "platform": "pc" },
 "checksum": { "body_sha256": "…64 hex…" },
 "body": {
  "world": { "day": 61, "minute": 1215, "season": "varsha", "chapter": 4, "side": null, "areas_open": ["hastinapura", "…"] },
  "heroes": {
   "p_sainik": { "name": "Kumbha", "position": { "region": "varanavata", "x_km": 7.4, "y_km": 9.1, "z_m": 212, "heading_deg": 90 },
                 "home": "home_varanavata_lodging", "dharma": 14, "purse": { "nishka": 23, "krishnala": 40 },
                 "mounts": [ { "kind": "mount_horse_country", "name": "Shyama", "bond_xp": 140, "stable": "hastinapura", "stolen_from": null } ] }
  }
 }
}
```

**Writing safely:** build the snapshot on the main thread (≤ 150 ms), then on a worker thread:
serialise → gzip → write `<slot>.tmp` → flush → rename the old file to `.bak` → rename `.tmp` to the
slot. **Loading:** check the checksum; if it fails, try `.bak`, then the newest autosave, then show
"This save is damaged". Unknown fields from a newer build are kept, never dropped.

**Size:** the example is about 11 KB raw and **about 2 KB gzipped**. A late-game save with
~2,000 flags is about 100 KB raw, ~25 KB gzipped. Target: under **256 KB** compressed (test).

## C12. Controls

**[DESIGN]** All bindings are in `ui.json` → `actions` (63 actions in 11 contexts). The bindings of
doc 08 (fighting) and doc 09 (mounts) are kept exactly; `tests/test_ui.py` checks that and that no
key does two things in one context. Every binding can be changed by the player (C14).

**Context rule.** The same key can do different things in different contexts:
`F`/Y = **interact or mount** on foot, **kick** with a melee weapon drawn (doc 08), **dismount**
on a horse. `Space` = **jump** on foot, **dodge** with a melee weapon, **lean** on a chariot.
`RMB`/LT = **focus on a person** (talk) with no weapon out, **block** with a melee weapon (RMB),
**draw the bow** with a bow. A gameplay context also uses the **global** keys, so those keys are
never reused.

**Tap and hold.** Weapon button tap = draw/holster (`draw_holster`), hold = weapon wheel
(`weapon_wheel`). Whistle tap = horse (`whistle`), hold = call the chariot (`call_chariot`).
D-pad down tap = show objective and big mini-map, hold = hero wheel.

**Wheels slow time** to 20% in free roam (like GTA V and RDR2 (mem)); on Katha difficulty they pause.

**Everywhere (global)**

| action | keyboard + mouse | gamepad (Xbox / PlayStation) | touch | set by |
|---|---|---|---|---|
| `pause` | Esc | Menu / Options | btn_pause | doc 11 |
| `open_map` | M | via_pause | minimap | doc 11 |
| `open_journal` | J | via_pause | via_pause | doc 11 |
| `open_messages` | N | via_pause | via_pause | doc 11 |
| `hero_wheel` | Alt:hold | DpadDown:hold / Down:hold | btn_hero | doc 11 |
| `hero_sainik` | F5 | via_wheel | via_wheel | doc 11 |
| `hero_bhanu` | F6 | via_wheel | via_wheel | doc 11 |
| `hero_vasanti` | F7 | via_wheel | via_wheel | doc 11 |
| `objective_and_expand_map` | Z | DpadDown / Down | btn_objective | doc 11 |
| `weapon_wheel` | Tab:hold | DpadLeft:hold / Left:hold | btn_weapon:hold | doc 11 |
| `draw_holster` | R | DpadLeft / Left | btn_weapon | doc 11 |
| `item_wheel` | C:hold | DpadRight:hold / Right:hold | btn_items | doc 11 |
| `whistle` | H | DpadUp / Up | btn_whistle | doc 09 C13 |
| `call_chariot` | H:hold | DpadUp:hold / Up:hold | btn_whistle:hold | doc 09 C13 |
| `camera_view` | V | View / Touchpad | via_pause | doc 11 |
| `cinematic_camera` | V:hold | View:hold / Touchpad:hold | via_pause | doc 11 |

**On foot**

| action | keyboard + mouse | gamepad (Xbox / PlayStation) | touch | set by |
|---|---|---|---|---|
| `move` | WASD | LS / L-stick | stick_left | doc 11 |
| `look` | Mouse | RS / R-stick | drag_right | doc 11 |
| `sprint` | Shift | A / Cross | stick_left:edge | doc 11 |
| `jump_climb` | Space | X / Square | btn_jump | doc 11 |
| `crouch_stealth` | Ctrl | L3 / L3 | btn_crouch | doc 11 |
| `interact_mount` | F | Y / Triangle | btn_context | doc 09 C13 |
| `focus_person` | RMB:hold | LT:hold / L2:hold | tap_person | doc 02 B12 |
| `punch` | LMB | RB / R1 | btn_attack | doc 08 C6 |

**Talking to a person (after "focus")**

| action | keyboard + mouse | gamepad (Xbox / PlayStation) | touch | set by |
|---|---|---|---|---|
| `greet_or_calm` | G | A / Cross | radial_greet | doc 02 B12 |
| `taunt` | T | X / Square | radial_taunt | doc 02 B12 |
| `ask_news` | G:hold | A:hold / Cross:hold | radial_news | doc 02 B12 |
| `offer_help` | T:hold | Y:hold / Triangle:hold | radial_help | doc 02 B12 |

**Melee weapon drawn**

| action | keyboard + mouse | gamepad (Xbox / PlayStation) | touch | set by |
|---|---|---|---|---|
| `light_attack` | LMB | RB / R1 | btn_attack | doc 08 C5.1 |
| `heavy_attack` | LMB:hold | RT / R2 | btn_attack:hold | doc 08 C5.1 |
| `block_parry` | RMB | LB / L1 | btn_block | doc 08 C5.1 |
| `dodge` | Space | B / Circle | swipe_right | doc 08 C5.1 |
| `lock_on` | Q | R3 / R3 | auto | doc 08 C5.1 |
| `kick` | F | Y / Triangle | btn_kick | doc 08 C5.1 |

**Bow drawn**

| action | keyboard + mouse | gamepad (Xbox / PlayStation) | touch | set by |
|---|---|---|---|---|
| `aim_draw` | RMB:hold | LT:hold / L2:hold | btn_draw:hold | doc 08 C7.3 |
| `release` | LMB | RT / R2 | btn_draw:lift | doc 08 C7.3 |
| `dhyana` | E | R3 / R3 | btn_dhyana | doc 08 C4.4 |
| `arrow_cycle` | MouseWheel | DpadRight / Right | btn_arrow | doc 11 |

**On a horse**

| action | keyboard + mouse | gamepad (Xbox / PlayStation) | touch | set by |
|---|---|---|---|---|
| `mount_speed_up` | W | A / Cross | speed_pad:up | doc 09 C13 |
| `mount_slow` | S | B / Circle | speed_pad:down | doc 09 C13 |
| `mount_steer` | A/D | LS / L-stick | stick_left | doc 09 C13 |
| `mount_skid_turn` | Space | RB / R1 | btn_lean | doc 09 C13 |
| `dismount` | F | Y / Triangle | btn_context | doc 09 C13 |
| `mount_focus` | CapsLock | L3+R3 / L3+R3 | btn_focus | doc 09 C12 |

**Driving a chariot**

| action | keyboard + mouse | gamepad (Xbox / PlayStation) | touch | set by |
|---|---|---|---|---|
| `chariot_speed_up` | W | A / Cross | speed_pad:up | doc 09 C13 |
| `chariot_slow` | S | B / Circle | speed_pad:down | doc 09 C13 |
| `chariot_steer` | A/D | LS / L-stick | stick_left | doc 09 C13 |
| `chariot_lean` | Space | RB / R1 | btn_lean | doc 09 C13 |
| `chariot_leave` | F | Y / Triangle | btn_context | doc 09 C13 |
| `sarathya_focus` | CapsLock | L3+R3 / L3+R3 | btn_focus | doc 09 C13 |

**Fighting from a chariot**

| action | keyboard + mouse | gamepad (Xbox / PlayStation) | touch | set by |
|---|---|---|---|---|
| `driver_orders` | 1-6 | LB:hold / L1:hold | btn_orders | doc 09 C13 |

**In a boat**

| action | keyboard + mouse | gamepad (Xbox / PlayStation) | touch | set by |
|---|---|---|---|---|
| `row_speed` | W | A / Cross | speed_pad:up | doc 09 C9 |
| `boat_steer` | A/D | LS / L-stick | stick_left | doc 09 C9 |
| `leave_boat` | F | Y / Triangle | btn_context | doc 09 C9 |

**In menus**

| action | keyboard + mouse | gamepad (Xbox / PlayStation) | touch | set by |
|---|---|---|---|---|
| `menu_confirm` | Enter | A / Cross | tap | doc 11 |
| `menu_back` | Esc | B / Circle | btn_back | doc 11 |
| `menu_tab_left` | Q | LB / L1 | swipe_right | doc 11 |
| `menu_tab_right` | E | RB / R1 | swipe_left | doc 11 |

**On the pause map**

| action | keyboard + mouse | gamepad (Xbox / PlayStation) | touch | set by |
|---|---|---|---|---|
| `map_waypoint` | LMB | A / Cross | long_press | doc 11 |
| `map_zoom` | MouseWheel | LT/RT / L2 / R2 | pinch | doc 11 |
| `map_legend` | L | Y / Triangle | btn_legend | doc 11 |
| `map_fast_travel` | Enter | X / Square | tap_icon | doc 11 |
| `map_filter` | Tab | RB / R1 | btn_filter | doc 11 |

**PlayStation names:** A = Cross, B = Circle, X = Square, Y = Triangle, LB/RB = L1/R1,
LT/RT = L2/R2, View = Touchpad, Menu = Options.

### C12.1 Phone and tablet layout

**[DESIGN]** Landscape only. Reference 800×360 dp. Positions are % of the safe area (x from left,
y from top). Sizes are diameters. All in `ui.json` → `touch_buttons`.

| button | place (x %, y %) | size (dp) | when shown |
|---|---|---|---|
| move stick (`stick_left`) | floating; rests at 15, 72; appears where the left thumb lands in the left 45% of the screen | 120 | on foot, mounts, boats |
| mini-map (`minimap`) | 11, 22 | 150 | always; tap = pause map |
| attack / draw bow | 88, 76 | **88** (biggest) | melee / bow |
| block · arrow kind · crouch | 76, 60 | 64 / 56 / 56 | melee · bow · on foot |
| kick · *dhyana* · jump | 92, 50 | 56 | melee · bow · on foot |
| context (talk, mount, open) | 72, 82 | 64 | only when something is usable, with its icon |
| speed pad (drag up = faster, down = slower) | 89, 70 | 110 | horse, chariot, boat |
| lean / skid turn | 76, 56 | 56 | horse (bond 3), chariot |
| focus (Sarathya) | 89, 40 | 56 | Bhanu driving or riding |
| driver orders | 62, 84 | 56 | Sainik on a chariot |
| top bar: objective · weapon · items · hero · whistle · pause | y 9: x 25 · 40 · 48 · 56 · 64 · 95 | 48–52 | always |
| camera | drag anywhere on the right half that has no button | — | always |
| dodge | swipe anywhere on the right half | — | melee |

**Rules:** every button at least **48 dp** (Android's minimum touch size; Apple asks for 44 pt (mem))
and at least **8 dp** apart (test). The player can move and resize every button (75–150%) and set
their opacity (20–100%, default 60%). **Auto-sprint** (push the stick to the edge) and **steering
help** (doc 09 C13) are on by default on phones. **Aim:** Full lock by default, tap a target to
mark it in *dhyana* (doc 08 C4.4, C7.3). **Haptics:** short buzz on a parry, a hit taken, a perfect
whip timing; off in settings. **A gamepad connected to a phone** switches the prompts and layout to
the gamepad scheme at once.

## C13. Tutorials

**[DESIGN]** The world teaches, like RDR2's early chapters (mem): **teachers inside the story**, not
pop-up schools. A short hint box (top-left, max 2 lines, 6 s) adds the button. Each hint is shown
**once** (its id goes to `journal.hints_seen`), again only if the player fails the same thing 3
times. All hints stay in the journal (Help tab). Setting `hints`: all / few (only first-time
controls) / off.

| chapter | hero | teacher (roster) | what is taught | in mission |
|---|---|---|---|---|
| 1 | Sainik | armoury master Shanku | walk, run, talk (Namaskara), carry, map and blips, the way line | `ch01_school_of_arms` |
| 1 | Sainik | (stealth stage) | crouch, being seen, the eye meter | `ch01_school_of_arms` |
| 1 | Sainik | Kripa, then Drona's test | draw and release, arrow drop, *dhyana* rank 1 | `ch01_school_of_arms` |
| 1 | Sainik | the chamberlain's office | runners and messages, the spoken-message (recite) game | `side_courier_palace` |
| 1 | Sainik | school grooms | horse care and bond (doc 09 C12) | chores |
| 1 | Sainik | mother Gauri | **sleep to save**, the home | first evening |
| 2 | Sainik | arena master | witnesses and the king's men; melee basics with staff and wrestling | `ch02_crowd_guard` |
| 2 | Bhanu | Adhiratha | **first hero switch** (forced, then free), chariot driving, whistle and call, Sarathya focus | `ch02_sons_of_the_reins`, `ch02_karnas_challenge` |
| 3 | Sainik | Bhadra | march and formation, driver orders, *dhyana* rank 2 | `ch03_march_of_the_levy` |
| 4 | Vasanti | Vidura's steward | disguise and known look, listening, carts and boats; deed planning (approach, crew) | ch4 missions and the Tunnel deed |
| 6 | Sainik | Nila | tracking and hunting | ch6 |
| 8 | all | — | tirthas, fast travel, far-realm journeys | ch8 |
| 13–14 | Sainik | his division leader | battle days and the **rules of fair war** (white cloth marks) | ch13–14 |

Free training anytime at the **school range** and the **arena** (no rewards except skill).

## C14. Subtitles and accessibility

**Subtitles [DESIGN]:**

| option | values (default **bold**) |
|---|---|
| subtitles | off / **on** / story only |
| size | S 28 px · **M 34 px** · L 42 px · XL 52 px (at 1080p; phones scale by dp) |
| background | 0–100% black, **60%** |
| speaker name | **on** (in the speaker's colour; heroes in their hero colour) |
| ambient lines (street talk) | **off** / on |
| sound captions | **on**: "[conch, east]", "[drum at the gate]", "[horse whinnies, behind]", "[runner calls your name]" — with an arrow when the sound is off screen. These are game signals, so the deaf player must get them. |
| layout | max **2 lines**, max 60% of the screen width, max **42 Latin letters** per line; Devanagari lines **10% shorter** (wider letters) |
| time on screen | at least **1.2 s + 0.06 s per letter**, so slow readers keep up |
| languages | voice and subtitle languages are chosen **separately** (Hindi voice with English text or the other way) |

**Accessibility [DESIGN]** (Game Accessibility Guidelines and the Xbox Accessibility Guidelines are
the checklists we follow; both listed in Sources):

| area | options |
|---|---|
| seeing | HUD scale 75–150%; text size (menus) 4 steps; high-contrast HUD; colour-blind filters (protanopia, deuteranopia, tritanopia); **every colour signal also has a shape** (hero blips, enemy/ally dots, Dharma arrows); screen flash reduction (fire at Khandava, lightning, torch night of day 14); camera shake 0–100%; motion blur off |
| hearing | sound captions (above); visual "noise rings" on the mini-map for footsteps of nearby watchers (stealth) |
| hands | remap every action (keyboard, pad, touch); **hold-to-toggle** for every hold (aim, crouch, sprint, wheels); no button mashing anywhere (a hold replaces it); stick dead zones and sensitivity; invert look; one-handed phone mode (all buttons on one side); tap-to-shoot (doc 08 C7.3); gyro aim (off by default) |
| thinking | hints on/off; objective repeat button; the way line; skip a mission part after 3 fails (doc 02 B11); **Katha** difficulty; slower recite game on Katha |
| menus | menu narration (text to speech) using the phone's screen reader (Android TalkBack, iOS VoiceOver) or a built-in voice on PC (needs a test: open question) |
| content | blood on/off (doc 08 C16); a warning card before the dice-hall chapter and the night raid |

## C15. Difficulty

**[DESIGN]** Doc 08 C14.4 sets the fighting values of **Katha** (story), **Yoddha** (normal) and
**Maharathi** (hard). This document adds the values outside fights:

| value | Katha | Yoddha | Maharathi |
|---|---|---|---|
| witness runs to the watchman | ×0.7 speed | ×1.0 | ×1.2 |
| king's men search time to lose them | ×0.6 | ×1.0 | ×1.4 |
| stealth eye meter fill | ×0.7 | ×1.0 | ×1.3 |
| wrong words allowed in the recite game | 5 | 3 (as in `side_courier_palace`) | 2 |
| mission timers | ×1.3 | ×1.0 | ×1.0 |
| core drain (food, sleep) | ×0.5 | ×1.0 | ×1.25 |
| wheels (weapon, item, hero) | pause the game | slow to 20% | slow to 20% |
| fast travel | anywhere visited | tirthas, relays, ferries | same |

Difficulty can be changed **at any time outside a mission**. It is stored in the save header and
shown on the load list. Medals do not change; the extra "hard" medal of doc 08 is only on Maharathi.

## C16. Languages and fonts

**[DESIGN]**

| phase | languages | text | voice |
|---|---|---|---|
| **1 (launch)** | **English, Hindi** | everything | **both**: story and mission dialogue (~15,000 lines each) and the hero; ambient banks (~8,000 lines, doc 02 B12) in both |
| 2 | Bengali, Marathi, Tamil, Telugu | everything | none at first (subtitles) |
| 3 | others by player numbers | | |

This answers doc 02 open question 5 for the languages (who voices the hero is still open).

**Text in data.** The mission schema already has a `text` object (`key`, `en`, `hi`, …). The build
exports all `key`s to one string table per language (Unity **Localization** package: string tables
and "smart strings" for names and numbers). Translators work in a spreadsheet export; a test fails
the build if a key has no `hi` text in a phase-1 file.

**Fonts** (all **SIL Open Font License 1.1**: free to use and embed in a game, also sold):

| font | use |
|---|---|
| Noto Sans | English UI and subtitles |
| Noto Serif | English chapter titles |
| **Noto Sans Devanagari** | Hindi (and Marathi) UI and subtitles |
| Noto Serif Devanagari | Hindi codex text |
| Tiro Devanagari Hindi | Hindi chapter cards and the title |
| Noto Sans Bengali / Tamil / Telugu | phase 2 |

**Devanagari needs "shaping".** Letters join (conjuncts like **क्ष**, **त्र**, **ज्ञ**), the short
*i* sign (ि) is drawn **before** the consonant it follows, and marks stack above and below. A font
alone is not enough; the text engine must apply the font's OpenType rules (a "shaper" such as
HarfBuzz). **[DESIGN, to test]** In Unity 6 we use **UI Toolkit with its advanced text generator**,
which supports complex scripts (mem: it uses ICU and HarfBuzz; check the exact Unity 6 version and
whether it is still marked experimental). The classic TextMeshPro path did **not** shape
Devanagari correctly (mem), so we do not use it for Hindi text. If the advanced generator is not
ready, the fallback is to shape strings with HarfBuzz at build time for fixed texts (menus) — not
for names the player types.

**Test words** for every build (screenshot test): क्षत्रिय, धृतराष्ट्र, द्रौपदी, श्रीकृष्ण, कृपाचार्य,
युधिष्ठिर, अश्वत्थामा, निष्क. If any of these break apart, the build fails.

**Sizes:** Devanagari text is set **10–15% larger** than Latin text of the same role and with
**line height 1.5** (Latin 1.25), because of the top line and the marks above and below.
**UI boxes** must fit text **40% longer** than English (pseudo-localisation test: every English
string is padded by 40% and wrapped in brackets in a debug build).

**Numbers and names:** Hindi UI uses the common digits 0–9 by default; option `digits` =
Devanagari digits ०–९. Krishna is always written with respect (श्रीकृष्ण in titles), doc 03 Part 8.
The Sainik's name can be typed in Latin or Devanagari letters, max 16; voice lines never say it
(they say "sainik" or a nickname), like GTA V never says a typed name.

## C17. Comparison

| feature | GTA V | RDR2 | GTA VI | **RATHAYUGA** |
|---|---|---|---|---|
| radar | square, bottom-left (mem) | round, cores around (mem) | not checked | round, cores around; top-left on phones |
| zoom with speed | yes (mem) | — | not checked | 40–400 m by situation |
| health shown as | bars | bars + cores | not checked | bars + cores (doc 08 C1) |
| morality on HUD | none | honour in menus, briefly on change (mem) | none (mem) | Dharma band, 5 s on change |
| wanted | 5 stars | wanted + bounty per state | wanted level, "description" (doc 02 A6) | 5 conches per kingdom + bounty + known look |
| story blips | M / F / T + givers | giver initials (mem) | not checked | giver group letter in hero colour + shape |
| phone | yes | no (letters, camp) | yes (mem) | no: runners, heralds, conch, drum |
| journal | none (phone + menu) | hand-drawn journal (mem) | not checked | *Smriti*, the bard's memory |
| switch | wheel, 3 men, sky camera | none (one hero) | 2 leads, one button | wheel, 3 heroes, sky camera 2.8–5.4 s |
| saving | bed at safehouse, phone quick save (mem) | sleep in camp, hotel, tent (mem) | not checked | sleep at 18 homes, bedroll in the wild, autosave, cloud |
| difficulty | none | none | not checked | 3 levels + separate aim modes |
| Hindi | no (mem) | no (mem) | not checked | text + voice at launch |
| phone version | San Andreas, trilogy ports (mem) | none | none | yes, own layout |

## C18. Building it in Unity 6

**[DESIGN]**

| part | how |
|---|---|
| input | **Input System** package: one action asset with action maps = our contexts (`OnFoot`, `Social`, `Melee`, `Bow`, `Mount`, `ChariotDrive`, `ChariotFight`, `Boat`, `Menu`, `Map`, `Global`). Control schemes: KeyboardMouse, Gamepad, Touch. An editor script **generates the asset from `ui.json`** so the JSON stays the single source. Rebinds are saved as override JSON in `settings.json`. |
| touch | On-Screen Stick and On-Screen Button components; the floating stick is our own small script; positions from `touch_buttons` |
| HUD | UI Toolkit (runtime) for HUD and menus; the mini-map is a mesh with the tile pictures; blips are one instanced batch |
| prompts | icon sets per device; switch on the last device used (`InputSystem.onActionChange`) |
| text | UI Toolkit text with the advanced generator (C16); Localization package string tables |
| save | snapshot classes → JSON (`com.unity.nuget.newtonsoft-json` package) on a worker thread; gzip with `System.IO.Compression`; files in `Application.persistentDataPath` |
| cloud | Steamworks (PC), Google Play Games plugin (Android), CloudKit through a small native plugin (iOS) |
| checks | the test files of this document run in CI with the other `tests/` (doc 06) |

---

## Open questions

1. **Cross-platform cloud saves** need our own account server and store personal data (an account
   id). Owner decision: launch with platform clouds only (our proposal), or build an account system?
2. **Dharma for three heroes.** Each hero has his own Dharma here. Doc 02 B7 says the Dharma band plus
   the two big choices pick one of four endings. Proposal: the **Sainik's** Dharma and choices pick
   the ending; Bhanu's and Vasanti's Dharma pick their own epilogue scenes. The lead must confirm.
3. **Giver letters:** this document changes "one letter per giver" to "one letter per giver group"
   (C5). The mission schema's description of `letter` should be updated by the mission owner.
   Mission files of ch3–4 still carry colours that differ from the hero colours (test notes).
4. **Who voices the hero?** Languages are decided (English + Hindi), the actors are not.
5. **GTA VI menus, HUD and saving** could not be checked (search budget used up, hosts blocked).
   Check them before the HUD art starts.
6. **(mem) facts** of Part A (radar modes, GTA V quick save, RDR2 compass, GTA V Hindi absence,
   Skyswitch name, phone limits for background saving) must be checked.
7. **Unity 6 advanced text generator:** confirm the version where Devanagari shaping is stable on
   Android and iOS, before the Hindi UI is built.
8. **Muhurta clock:** is "*muhurta* 12/30" clear enough for players, or should modern hours be the
   default (our default: the sun disc only, no number)? The 30-*muhurta* day must be checked in a
   Brahmana text.
9. **Screen-reader support** for menus in Unity on Android and iOS: test what Unity 6 offers.
10. **Online mode:** none is planned; the save format assumes single player.
11. **Items for this document:** add `item_bedroll` (1 nishka, sold by weavers) to `game/items/items.json`. Until then the example save carries a wool blanket (`item_trade_wool_blanket`).

---

## Sources

Rockstar (no page was opened in this session; links come from docs 02, 08 and 09, where they were
read as search extracts):

- [How to switch characters in GTA V — Prima Games (via doc 02)](https://primagames.com/tips/switch-characters-gta-v)
- [GTA 5's multiple protagonists explained — PC Gamer (via doc 02)](https://www.pcgamer.com/uk/gta-5s-multiple-protagonists-explained)
- [GTA V player stats and special abilities — gtabase (via doc 02)](https://www.gtabase.com/articles/grand-theft-auto-v/gta-5-player-stats-special-abilities-guide)
- [Random events — gtabase (via doc 02)](https://gtabase.com/grand-theft-auto-v/side-missions/random-events)
- [Wanted Level in GTA V — gta.wiki (via doc 02)](https://gta.wiki/wiki/Wanted_Level_in_GTA_V)
- [Wanted Level in GTA VI — gta.wiki (via doc 02)](https://gta.wiki/w/Wanted_Level_in_GTA_VI)
- [Missions (skip after three fails) — gta.wiki (via doc 02)](https://gta.wiki/w/Missions)
- [What to do if no further missions are showing up in GTAV Story Mode — Rockstar Support (via doc 02)](https://support.rockstargames.com/articles/2anfBi4NMr3QqtUMeum51b/what-to-do-if-no-further-missions-are-showing-up-in-gtav-story-mode)
- [RDR2 cores, health and stats — GameSpot (via doc 02)](https://www.gamespot.com/articles/this-is-how-red-dead-redemption-2s-stats-health-an/1100-6462201/)
- [RDR2 health, stamina and Dead Eye cores — Gamepressure (via doc 02)](https://www.gamepressure.com/red-dead-redemption-2/health-stamina-and-dead-eye-cores/zeb82b)
- [RDR2 honour guide — GameSpot (via doc 02)](https://www.gamespot.com/articles/red-dead-2-guide-to-honor-how-morality-and-the-hon/1100-6462777)
- [Sportskeeda: which aim setting is best in GTA Online (via doc 08)](https://sportskeeda.com/gta/gta-online-which-best-aim-setting)
- [BGR: how to adjust aim assist in GTA 6 (via doc 08)](https://www.bgr.com/2321914/how-to-adjust-aim-assist-gta-6-guide/)
- [Nexus Mods forum: request to increase RDR2 difficulty (no setting) (via doc 08)](https://forums.nexusmods.com/topic/8123778-mod-request-increase-difficulty/)
- [Grand Theft Auto VI launches to rave reviews — Al Jazeera (via doc 02)](https://www.aljazeera.com/news/2026/11/19/grand-theft-auto-vi-launches-to-rave-reviews-after-13-year-wait)
- [GTA 6 review — TechRadar (via doc 02)](https://www.techradar.com/gaming/gta-6-review)
- [Grand Theft Auto 6 review — VGC (via doc 02)](https://www.videogameschronicle.com/review/grand-theft-auto-6/)

Accessibility, fonts and platforms (not opened in this session; well-known reference pages to read
before building):

- [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/)
- [Xbox Accessibility Guidelines — Microsoft Learn](https://learn.microsoft.com/en-us/gaming/accessibility/guidelines)
- [Noto Sans Devanagari — Google Fonts](https://fonts.google.com/noto/specimen/Noto+Sans+Devanagari)
- [Tiro Devanagari Hindi — Google Fonts](https://fonts.google.com/specimen/Tiro+Devanagari+Hindi)
- [SIL Open Font License](https://openfontlicense.org/)
- [HarfBuzz text shaping engine](https://harfbuzz.github.io/)
- [Unity Input System package documentation](https://docs.unity3d.com/Packages/com.unity.inputsystem@latest)
- [Unity Localization package documentation](https://docs.unity3d.com/Packages/com.unity.localization@latest)
- [Google Play Games Services: saved games — Android Developers](https://developer.android.com/games/pgs/savedgames)
- [Steam Cloud — Steamworks documentation](https://partner.steamgames.com/doc/features/cloud)
- [iCloud for developers — Apple](https://developer.apple.com/icloud/)
- [Accessibility: touch target size — Android Developers](https://developer.android.com/guide/topics/ui/accessibility/apps)

The Mahabharata, the period and archaeology (through our research notes; their own source lists
give the original links, many of them search extracts of blocked hosts):

- [`docs/research/story.txt`](../research/story.txt): no writing before Ashoka (unverified), spoken messages of envoys, no temples, no coins, no stirrups, travel speeds
- [`docs/research/society.txt`](../research/society.txt): offices of the court (ratnins), sutas, money by weight, Painted Grey Ware villages
- [`docs/research/geo.txt`](../research/geo.txt): "no stone palaces, coins or writing" in PGW material culture
- [The Mahabharata of Krishna-Dwaipayana Vyasa, trans. K. M. Ganguli, on Project Gutenberg (to check the *muhurta* and season facts)](https://www.gutenberg.org/ebooks/7965)
- Our design documents: [00-review.md](00-review.md), [01-characters-tech.md](01-characters-tech.md), [02-missions-and-progress.md](02-missions-and-progress.md), [03-character-roster.md](03-character-roster.md), [04-world-map.md](04-world-map.md), [07-decisions.md](07-decisions.md), [08-combat.md](08-combat.md), [09-mounts-and-vehicles.md](09-mounts-and-vehicles.md)
