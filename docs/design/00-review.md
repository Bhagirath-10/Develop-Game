# 00 · Review of the research documents (critic's report)

Game: **Maharathi - Path of Dharma** (working title).
This page checks documents 01 to 06 and the data files in `game/`. It lists what was **fixed**,
what still **contradicts**, what is **doubtful**, and what is **missing** for a game "as big as GTA".

Files read: `01-characters-tech.md`, `02-missions-and-progress.md`, `03-character-roster.md`,
`04-world-map.md`, `05-game-name.md`, `06-github-farm.md`, `game/schema/mission.schema.json`,
`game/missions/ch01_school_of_arms.json`, `game/missions/side_courier_palace.json`,
`game/characters/roster.json`, `game/world/regions.json`, and the script that wrote
`regions.json` (`make_regions.py`, a scratch file, not in the repository).

Tags: **[FACT]** checked with a source · **[GUESS]** reasonable guess · **[DESIGN]** our own decision.

---

## 1. Quick result

| check | result |
|---|---|
| All JSON files are valid JSON | yes (5 files) |
| Both missions pass `mission.schema.json` (draft 2020-12) | yes, 0 errors (checked with `jsonschema` 4.26) |
| Ids unique: missions, stages, roster (136 + 84 + 61), regions (26), tiles (304) | yes |
| Inside each mission: every `next`, `goto`, `conversation`, `then`, timer, counter exists | yes |
| Tiles: 304, every tile's region exists, every region has tiles, tile centre inside its region | yes |
| Activity totals per region = `map.totals` (and = doc 02 collectibles 50/60/40/30) | yes |
| `chapter` and `unlock_chapter` values all in 1..18 | yes |
| Missions → roster (characters) | **partly** (fixed one; 5 mission-only extras have no roster entry, see 3.1) |
| Missions → world (locations) | **no**: the 7 `loc_` ids are not in `regions.json` (see 3.2) |
| Repository tests after the fixes | `test_game_data`, `test_characters`, `test_world`, `test_static`: all pass |

---

## 2. What I fixed (small and clear)

| file | fix | why |
|---|---|---|
| `ch01_school_of_arms.json` | giver blip letter `D` → `A` | Doc 02 and the roster say the armoury master is giver **A**; **D** is the keeper of the dice. |
| `ch01_school_of_arms.json` | `npc_armoury_master` → `npc_o_armoury_master` (9 places) | Roster id is `o_armoury_master`. Rule used: **mission NPC id = `npc_` + roster id** (all other story NPCs already follow it: `npc_arjuna`, `npc_drona` …). |
| `ch01_school_of_arms.json` | unlock `area:hastinapura_city` → `area:hastinapura` | Area ids should be region ids of `regions.json`; `hastinapura_city` does not exist. |
| `side_courier_palace.json` | the boatman "old **Bhadra**" → "old **Ghosha**" | Bhadra is already a roster character (`o_bhadra`, captain of the levy). Two people with one name confuse players and voice scripts. |
| `roster.json` | animal `horse_arjuna`: region `pandava` → `indraprastha` | Ambient people and animals use `indraprastha` for the Pandava colours; `pandava` was used only here. |
| `01-characters-tech.md` | ped region `pancala` → `panchala` | Same spelling as the org id in `gen_boards.py` and the schema. |
| `01-characters-tech.md` | "temple helper" → "fire-altar helper" | Our boards and doc 03 say the period has **no temples**. |
| `02-missions-and-progress.md` | removed the source link to an **IPFS copy of a Wikipedia page** | Using a mirror of a blocked site is a way around the block. The claim (Indra pole, Adi Parva 63) is still backed by the Krishnakosh link. |
| `02-missions-and-progress.md` | two Rockstar links were labelled "Lucia" and "Jason" but point to the pages `/VI/boobie` and `/VI/cal` | Labels now say what the links really are (Boobie Ike, Cal Hampton pages). |
| `02-missions-and-progress.md` | B10 now points to doc 04 B9 as the final opening list | The two tables differed (see 3.3). |
| `02-missions-and-progress.md` | open question 3 (game day = 48 min) answered with two sources | **[FACT]** GTA V: 1 game minute = 2 real seconds → 48 real minutes a day (guides; not said by Rockstar). |
| `04-world-map.md` | B9 lists all **three** differences from doc 02 (it said "one change") | North Panchala in ch3, Kurukshetra/Trigarta in ch8, Dwaraka visit in ch13. |
| `04-world-map.md` | B2: chariot time 16 km → "24 min straight, about 29 min on roads" | Doc's own rule: road = 1.2 × straight line, chariot 40 km/h. |
| `04-world-map.md` | note in C5: doc 06 §4.2 is the newer workflow plan | Doc 04 said one job per tile (2 matrices) and branch `results`; doc 06 says packs (~118 jobs) and branch `results-world`. |
| `05-game-name.md` | Yuganta award year **1967 → 1968** | **[FACT]** Sahitya Akademi Award for Marathi, 1968 (sources below). |
| `05-game-name.md` | 9 links to `wikipedia.com` / `EN.wikipedia.com` / `wikiwand.com` → normal `en.wikipedia.org` links marked "(search result only; blocked here)" | The odd host names look like a way around the block (the search engine itself returns such links). The reader can still open the real page. |
| `06-github-farm.md` | workflow table numbers (two rows were "5") | now 1–7 |
| `06-github-farm.md` | `data.yml` checks: `on_fail` → `next`, branch `goto`, choice `then` | The schema has no `on_fail`. |
| `06-github-farm.md` | speaker rule: "roster id (or `player`)" → "`npc_<roster id>`, `hero` or `narrator`" | Matches the schema and both missions. |

---

## 3. Still open: contradictions between documents and data

### 3.1 Characters: ids and names

| problem | where | suggestion [DESIGN] |
|---|---|---|
| Mission-only people have no roster entry: `npc_kaurava_retainer`, `npc_chamberlain_steward`, `npc_grain_merchant`, `npc_head_boatman`, `npc_robber_generic` | both missions | Decide a rule. Proposal: `npc_x_<name>` for one-mission extras, spawned with an **ambient type** (`s_old_chamberlain`, `a_merchant`, `s_navika`, `a_bandit`). Or add them to the roster. |
| The data test does **not** check `npc_` ids against the roster at all (it skips every name starting with `npc_`) | `tests/test_game_data.py` | Strip `npc_` and look the rest up in the roster ids. |
| Hero: doc 02 plans **one hero + 2 companions** in deeds; doc 03 and the roster plan **three playable heroes** (Sainik, Bhanu, Vasanti). Missions use speaker `hero`. | 02 B3, 03 Part 2, roster | Owner must choose (both docs list it as open). If three heroes, `player.start_as` needs ids `p_sainik`, `p_bhanu`, `p_vasanti`. |
| Giver letters are shared: **M** = Magadha contact (ch7) and Matsya chamberlain (ch12); **V** = Vidura and his steward Sumukha; **B** = Maya and Vishvaka; **E** = Sanjaya and Dridha; **S** = Bhadra, Suketu and Bahu | doc 02 B2/B5, roster | The schema says "one letter per giver". Either say "one letter per **role**" or give each giver its own letter. |
| `p_vasanti` is a "sairandhri"; the ambient list also has `s_sairandhri`, and in the epic Draupadi takes the name Sairandhri in Matsya | roster | Fine, but the story of ch12 must show both women clearly (writers' note). |

### 3.2 Places: ids do not meet

| problem | suggestion |
|---|---|
| Missions use `loc_hastinapura_school`, `loc_school_armoury`, `loc_school_range`, `loc_school_tree_target`, `loc_hastinapura_palace_gate`, `loc_ganga_eastern_steps`, `loc_forest_stream_crossing`. `regions.json` has POI ids like `school_of_arms`, `raja_nivesana`, `hastina_steps` and no `loc_` layer. | Add a **locations file** (for example `game/world/locations.json`): `loc_<id>` → POI or settlement + offset, with small places inside (armoury, range). Then rename the mission locations to match. Not done here because it needs a new file. |
| Region ids and settlement ids are the same for `hastinapura`, `varanavata`, `indraprastha`; gate ids appear both as POI and as `features.gates`; `hiranvati` is a POI and a river | Keep ids unique across the whole world, or always use a prefix by kind (`r_`, `s_`, `p_`). |
| **Four id lists for "who/where"** that do not match: org ids (schema, 10 values); roster `faction` (25 values, adds `anga`, `chedi`, `madra`, `sindhu`, `sages`, `naga` …); ambient/animal `regions` (kingdom colour ids, uses `indraprastha` for Pandava, plus `villages`, `himalaya`, `khandava`, `kurukshetra`, `river`, `malava`); `regions.json` region ids (geographic) | Write one **kingdom list** (superset) and give each `regions.json` region a `kingdom` field. Then standing (org), colours (kingdom) and map (region) can be joined. |

### 3.3 Chapters and the map

| problem | status |
|---|---|
| Doc 02 B10 vs doc 04 B9 / `regions.json`: North Panchala ch3; Kurukshetra and Trigarta ch8; Dwaraka ch13 (story) vs ch18 | now explained in both docs; doc 04 + `regions.json` are final |
| Doc 04 C5/C6 vs doc 06 §4.2 (jobs per tile, publish branch) | note added; doc 06 wins |
| Repository "is public" (01 Part 3, 06 line 5) vs the owner's rule in his other project (workflows in a public repo, content pushed to a **private** repo with a token secret) | **Owner decision.** If the game repo is private, doc 06 Part 9 "no secrets" changes, and artifacts must not be public. Doc 06 Part 7 already describes the private option. |
| Doc 05 recommends the name **RATHAYUGA — Rise of a Maharathi**; all other docs and `README.md` still say "Maharathi - Path of Dharma" | **Owner decision**; rename everywhere only after the trademark steps in doc 05 Part F. |
| Mission id `side_courier_palace` has kind `job`, but doc 02 B15 also lists the prefix `job_` | Pick one: `job_` for kind `job`, `side_` only for things that are not jobs. |
| Doc 01 says only CC0/CC-BY/CMU motion data in the **public** repo and never Mixamo; doc 06 puts `.glb` files in artifacts, which are **public** in a public repo | Same rule must cover artifacts and releases (no Mixamo, no MetaHuman, no MB-Lab output in a sold build). |

---

## 4. Doubtful or unsourced claims

| claim | doc | note |
|---|---|---|
| Kurukshetra: which army faces which way | 04 B8 (marked "mem") | Still open. Search summaries of the Bhishma Parva disagree with each other (one says the Kauravas face west, another says east). Check one full translation before placing the camps. |
| "GTA III about 5 days of motion capture" | 01 1.6 | [REPORTED] but no source in the list for this line. |
| "Hookies costs $600,000 and pays about $4,700 a week" | 02 A3 | from one guide (Game8); fine as an example, not a fact to build on. |
| "RDR2 cores drain in about 90 real minutes" | 02 A9 | no exact source; treat as [GUESS]. |
| "RDR2 honour about −8 to +8" | 02 A7 | guides differ; doc says so. |
| Writing "not attested before Ashoka" | `side_courier_palace.json` sources | marked "unverified"; keep the hedge (the Indus script is older but not read). |
| Adi Parva section number for the bird test: mission says Ganguli **133**, doc 02 cites a SriPedia page **136** | ch01 / 02 | Check which section before quoting it in the codex. |
| Roster sources link to blocked hosts (`en.wikipedia.org` ×2 for Kichaka, `sacred-texts.com`, `wisdomlib.org`) without a marker | `roster.json` | Doc 03 says every roster source was a search extract only; add `"(extract)"` in the JSON too, or replace with a readable source (Project Gutenberg Ganguli). |
| About 30 roster details are tagged [CHECK] | roster | Doc 03 Part 9 already lists this. |
| GTA VI size and interior counts | 04 A1, A4 | fan numbers after release; doc marks them; fine. |

Spot checks of epic facts in the roster (no change needed) **[FACT, from our notes and common translations]**: Uttara and Shveta die on day 1; Bhagadatta on day 12; Abhimanyu on day 13; Jayadratha on day 14; Drona and Virata/Drupada on day 15; Karna and Vrishasena on day 17; Shalya, Shakuni, Duryodhana on day 18; Maya's hall in 14 months; Bhima as Vallabha, Arjuna as Brihannala, Nakula as Granthika, Sahadeva as Tantripala. These agree with `docs/research/story.txt`.

---

## 5. What is missing for a game "as big as GTA"

What exists now is a strong **plan**: 18 chapters, mission format, 136 characters, 84 street types,
61 animals, a 304 km² map plan, a build farm. What GTA has and we have **not designed yet**:

### 5.1 Systems with no design document

| system | GTA / RDR2 example | what we need [DESIGN] |
|---|---|---|
| Combat | shooting, cover, melee, lock-on | bow aim and draw, spear, sword, mace, wrestling, shields; **chariot combat** (driver + archer); mounted fighting; elephants; formations in battle days |
| Vehicles and mounts | cars, bikes, horses (RDR2 bonding) | horse handling and bond, two-horse and four-horse chariot physics, ox-cart, boats and ferries, river current |
| Weapons and items catalogue | weapon wheel, shops | `item_` list with stats, prices (doc 02 B8 has prices but no item file), upgrades, repair |
| Shops and services | Ammu-Nation, barber, tailor | smith, bowyer, weaver/tailor, barber, horse trader, food stalls, healer |
| Player customisation | clothes, hair, tattoos | uses the slot system of doc 01 2.2; no shop design yet |
| Save, load, checkpoints | safe houses | home at Gauri's house is named; no save design or file format |
| HUD, map, menus, journal | radar, phone, pause map | minimap, blips, journal, contacts (doc 02 lists the content only) |
| Crowd and combat AI | peds, police AI | behaviour trees for townsfolk, guards, soldiers, animals; witness loop (doc 02 B6 gives rules only) |
| Weather and seasons | rain, fog, storms | monsoon floods fords (doc 04 asks), dust storms, cold nights in the hills |
| Audio and music | radio stations, score | ambient sound per biome; bards and drums as our "radio"; music by chapter |
| Swimming, climbing, falling | yes in GTA/RDR2 | rivers are everywhere on our map; needs rules |
| Online mode | GTA Online, Red Dead Online | not planned; decide early, because it changes the code design |
| Localisation | many languages | `text` object exists; no plan for Hindi voice, fonts, right-to-left not needed |
| Accessibility, difficulty, tutorial | aim assist, subtitles | none yet |
| Rating, respect and legal review | ESRB/PEGI | doc 03 Part 8 has respect rules; no rating or legal plan |

### 5.2 Content still to write

| content | planned | written |
|---|---|---|
| story missions | ~80 (doc 02 B2) | **1** |
| deeds + prep missions | 5 deeds, ~15 preps | 0 |
| wanderer missions | ~40 | 0 |
| jobs, activities, random events | 12 jobs, 11 activities, ~30 events | **1** job |
| dialogue lines | ~23,000 (doc 02 B12) | ~60 |
| schemas | roster, regions, dialogue, items, locations | only the mission schema |
| missions unlocked but not written | `ch01_ekalavya`, `side_duryodhana_ears`, `re_boats_short_at_ford` | — |

### 5.3 Places missing from the map

Roster factions with **no region on the map**: **Anga** (Karna's kingdom; Bhanu's home), **Kosala**
(the visiting king of ch5), **Chedi** (Shishupala; only an edge scene), **Vidarbha**, **Sindhu**
(Jayadratha; Abhira raiders in ch18), **Pragjyotisha** (Bhagadatta), **Kamboja**, **Kalinga**,
**Manipura** (Chitrangada, ch18 horse journey), **Avanti**, and **Kashi** (the east road passes it).
Suggestion [DESIGN]: show them as **journey scenes** or small "far realm" maps like Magadha, or as
camps of their armies at Kurukshetra (ch13–17).

### 5.4 Characters probably missing

**[GUESS]** from the story: **Vrishaketu** (Karna's son who survives and rides with the horse in
ch18), **Pandu and Madri** (flashbacks; their death starts the story), **Amba** (Shikhandi's past),
**Shantanu and Ganga** (prologue), **Lomasha** (guide of the forest pilgrimage, ch11). Also needed:
more **women and children of the army camps** and **merchants of the sea road** (Dwaraka trade).

### 5.5 Activities GTA/RDR2 have that we can add (true to the period, [GUESS])

Horse and boat races; hunting **legendary animals** (like RDR2) such as a man-eating tiger;
fishing (planned only as spots); bounty work for the king's men (RDR2 bounty hunting); herding
contests; music and dance at festivals; gambling with knucklebones besides dice; camp life with
companions (RDR2 camp) in the war chapters.

---

## 6. Decisions the owner must make

1. One hero or three heroes (doc 02 vs doc 03).
2. Name: keep "Maharathi - Path of Dharma" or move to "RATHAYUGA — Rise of a Maharathi" (doc 05).
3. Public or private repository for game content (doc 01, doc 06; owner's rule in his other project).
4. Engine: doc 01 recommends Unity 6 (URP); doc 02 still lists the engine as open.
5. Rules for ids: `npc_<roster id>`, a `loc_` locations file, one kingdom list (section 3).

---

## Sources

Used for this review (checked with web search on 2026-12-03):

- [Expert Beacon: GTA V's 48-minute day/night cycle](https://expertbeacon.com/how-long-is-day-and-night-in-gta/)
- [Sportskeeda: how long is a day in GTA Online](https://sportskeeda.com/gta/how-long-day-gta-online-a-deep-dive-los-santos-day-night-cycle)
- [IndiaNetzone: Sahitya Akademi Awards in Marathi (Yugant, 1968)](https://www.indianetzone.com/sahitya_akademi_awards_marathi)
- [Business Insider India: Irawati Karve, Sahitya Akademi Award for Marathi in 1968](https://www.businessinsider.in/slideshows/these-11-indian-women-contributed-to-science-when-it-wasnt-easy-for-them/slidelist/74439340.cms)
- [Bhisma Parva chapter 18, Jatland (Ganguli text; for the camp directions, still to be read in full)](https://www.jatland.com/home/Bhisma_Parva,_Mahabharata/Book_VI_Chapter_18)
- Our own files: `design/gen_boards.py`, `docs/research/story.txt`, `docs/research/society.txt`, `docs/research/geo.txt`, and documents 01–06 (their sources are listed in each document).
