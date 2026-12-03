# 15 · Review of the system documents 08-14 (critic's report)

Game: **RATHAYUGA - Rise of a Maharathi** (doc 07, decision 2).

This page checks the system design documents 08 to 14 and their data files. It says what was
**checked**, what was **fixed**, what still **contradicts** or is **open**, and the **top 10 next
steps** to a first playable build. It follows the form of [00-review.md](00-review.md).

Tags: **[FACT]** checked in a file or with a source · **[GUESS]** a reasonable guess ·
**[DESIGN]** our own decision.

---

## 1. What was checked

Documents read: `08-combat.md`, `09-mounts-and-vehicles.md`, `10-items-and-shops.md`,
`11-hud-save-controls.md`, `12-living-world.md`, `13-weather-time-audio.md`, `14-engine-plan.md`,
checked against `07-decisions.md`, `02-missions-and-progress.md` and `04-world-map.md`.

Data read: `game/items/items.json`, `game/items/mounts.json`, `game/world/population.json`,
`game/world/weather.json`, `game/world/regions.json`, `game/ui/ui.json`, `game/save/example_save.json`,
the schemas in `game/schema/`, and the `set_weather` actions of all mission files (151 at the last run; other agents are still adding missions).

| check | result |
|---|---|
| Three heroes `p_sainik`, `p_bhanu`, `p_vasanti` (decision 1) used the same way in docs 08-14 and in `ui.json` | yes. First chapters 1 / 2 / 4 agree in doc 11 C13, doc 03 and the mission files |
| Unity 6 + URP (decision 4); nothing that may not be public goes into the repository (decision 3) | yes. Doc 13 keeps Wwise/FMOD and store weather assets out; doc 14 keeps Asset Store files out and uses no Git LFS |
| Prices of doc 02 B8 = `items.json` and `mounts.json` | yes: meal 5 krishnala, *sura* 3, reed arrows (20) 0.2 nishka, iron arrows (20) 2, good bow 8, copper sword 6, iron sword 15, hide armour 10, Sindhu horse 40, chariot 60 (140 with horses); holdings 40 / 60 / 80 / 150 / 200 |
| Speeds of doc 04 B12 = doc 09 C2 = `mounts.json` | yes: walk 5, run 15-18, gallop 50 (Sindhu), chariot 40 / 25, cart 10 km/h |
| Clock: 48 real minutes a game day, 1 muhurta = 1.6 real minutes, 1 game hour = 2 real minutes (docs 02, 11, 12, 13) | yes; season of 8 days = 6.4 real hours; year of 48 days = 38.4 real hours |
| War chapters: ch14 days 1-10, ch15 days 11-15, ch16 days 16-18, ch17 night raid, ch18 the horse (doc 02 B2 = doc 08 C12.3 = mission files) | yes |
| Crowd caps PC 120/250/600/40, phone 32/80/200/14 (doc 12 = `population.json` = doc 14 B11) | yes; Phone Low uses × 0.7 = 22 full-AI people |
| Phone frame: 22 ms = 65% of 33.3 ms | yes (now with a weather slice, see fixes) |
| Item, mount and shop ids named in docs 08-14 exist in the data | yes, except two input-action ids that looked like item / mount ids (one fixed, see 3) |
| Roster ids named in docs 08-14 exist in `roster.json` | yes, except `kaurava_retainer` (already an open question in doc 14) |
| Every document has a tag table, tagged claims and a **Sources** list | yes, all seven |
| No source is a mirror of a blocked site | yes. Blocked hosts (`en.wikipedia.org`, `reddead.fandom.com`) are linked directly and marked "search extract". No wikiwand, IPFS, archive or `wikipedia.com` copies. One link (doc 09) is a third-party copy of GDC slides on `gta.com.ua`; not a blocked site, but see 4.3 |

### Tests

| test | before | after |
|---|---|---|
| `test_items.py` | 1 fail | **1 fail** (mission item ids; not ours to fix, see 4.1) |
| `test_mounts.py` | pass | pass (35 checks) |
| `test_population.py` | pass | pass (59) |
| `test_save.py` | pass | pass (35) |
| `test_ui.py` | pass (109 notes for mission writers) | pass (33) |
| `test_weather.py` | **1 fail** (20 unknown `set_weather` values) | **pass** (56, two new checks) |
| `test_static.py` | pass | pass (75) |
| `test_world.py` | pass | pass (20) |
| `test_characters.py` | pass | pass (274) |
| `test_game_data.py` (not in the list; run as a check) | 8 fails | 8 fails (mission NPC ids, see 4.1) |

Note: the tests are scripts. Run them as `python3 tests/test_x.py`; `pytest` stops at their
`sys.exit()`.

---

## 2. Why the weather test failed

The mission files of chapters 12-18 were written after doc 13. They use 19 `set_weather` values that
were neither a weather kind nor a preset: `clear_evening`, `clear_night`, `clear_cold`, `cold_wind`,
`sea_wind`, `humid`, `mist_pre_dawn`, `dust`, `dust_haze`, `dust_heavy`, `dust_red`, `dust_gold`,
`dusk_dust`, `red_dusk`, `grey_dawn_smoke`, `fire_wind`, `night_smoke`, `still_water`, `monsoon_rain`.
We were told not to edit missions, so they became **presets** in `weather.json`. Each one is a base
kind plus light, sight, tint and sound. They reuse existing sound banks, so no new audio is needed.

---

## 3. What I fixed (small and clear)

| file | fix | why |
|---|---|---|
| `game/world/weather.json` | **+19 mission presets** (now 27) | every `set_weather` value in the missions must be a kind or a preset (doc 13 B3) |
| `game/schema/weather.schema.json` | preset `tint` may also be `red` or `gold` | the new dusk and sunset dust presets need them |
| `docs/design/13-weather-time-audio.md` | B3 lists the 19 new presets; the file table says 27 presets | the document must match the data |
| `docs/design/13-weather-time-audio.md` | B5 point 8: flood levels are saved as `flood_<river>` in **whole percent** (0-100); `world.weather` is the weather of the player's region | save counters are integers in `save.schema.json`, but flood levels are 0-1 |
| `game/save/example_save.json` | weather `rain_light` → `drizzle`; added `flood_ganga: 35`; checksum made again | `rain_light` is not a weather kind |
| `tests/test_weather.py` | two new checks: the example save's weather is a kind or preset; flood counters name a river and hold 0-100 | so the save and the weather file cannot drift apart again |
| `docs/design/14-engine-plan.md` B6.2 | the fastest player speed is the **Gandhara racer's sprint, 54 + 12% = 60.5 km/h** (16.8 m/s, 1 km in 60 s), not 56 km/h; the streaming test bot runs at 16.8 m/s | doc 09 C3 gives the racer 54 km/h and every sprint +12%. The 30 s tile rule still holds (half of 60 s) |
| `docs/design/14-engine-plan.md` B11.2 | frame table: new line "weather 0.8 ms", spare 1.5 → 0.7 ms (total still 22 ms) | doc 13 B10 asks for 0.8 ms of weather on phones; doc 14 had no slice for it |
| `docs/design/14-engine-plan.md` | tag `[ARCH]` → **`[TECH]`** (43 places) | in docs 08-13 `[ARCH]` means archaeology; doc 14 used it for "technical fact". One tag, one meaning |
| `docs/design/08-combat.md` C2, C9 | Bhanu's special is the **Sarathya focus** (was *Dhriti*) | docs 09, 11 and `ui.json` (`sarathya_focus`) all say Sarathya; doc 10 question 3 asked the lead to pick one |
| `docs/design/10-items-and-shops.md` C8 | outfit warmth is the sum of worn items **kept inside −2…+2**; cold places want +2 (was "+2 or more") | doc 13 B8 bands go only to +2 |
| `game/ui/ui.json`, doc 11 C12 | input action `item_wheel` → **`bag_wheel`** | `item_` is the prefix of item ids (decision 5); an id checker would read it as a missing item |
| `game/schema/mission.schema.json`, `game/world/regions.json` | description text "Maharathi - Path of Dharma" → "RATHAYUGA - Rise of a Maharathi" | decision 2 |
| docs 04, 09, 10, 12 (open questions) | marked as **answered**: doc 04 Q4 (floods: yes, doc 13 B6), doc 09 Q3 (season: chapter + calendar, doc 13 B2), doc 10 Q3 (Sarathya), doc 12 Q6 (weather is now designed; one follow-up left, see 4.2) | answers exist in doc 13 and here |

---

## 4. Still open

### 4.1 Data that fails a test (for other owners)

| # | problem | who |
|---|---|---|
| 1 | `test_items.py`: 9 item ids used by missions of ch5-7 are not in `items.json`: `item_comb_case`, `item_garland_basket`, `item_hidden_knife`, `item_hunting_bow`, `item_kanaka_gold`, `item_lute`, `item_prison_keys`, `item_snataka_bundle`, `item_wet_blanket` | the items / missions agent (not edited here, as told) |
| 2 | `test_game_data.py`: mission NPC ids not in the roster: `npc_kaurava_retainer` (3 ch1 missions, **blocks the first playable**), `npc_iron_runner`, `npc_iron_thief`, `npc_brawler`, `npc_cutpurse`, `npc_dice_cheat`, `npc_dice_cheat_friend`, `npc_vidura_boatman`. Proposal: a roster entry for the retainer (doc 14 Q6), `npc_x_` names for the one-mission extras (decision 5) | roster owner + mission writers |
| 3 | The smith (`s_karmara`) is in the roster "from chapter 3", but `ch01_iron_for_the_smith` needs one in ch1 (doc 10 Q7) | roster owner: set `from_chapter` to 1 |

### 4.2 Contradictions between documents

| # | contradiction | proposal |
|---|---|---|
| 4 | **CI licence secrets.** Doc 14 B12 needs three Unity licence secrets; decision 3 says "no secret is used" | owner decides; without them Unity builds are local only |
| 5 | **Height map size.** Doc 04 C3 and `regions.json` promise 1,025 / 513 samples a tile; the tile builder makes 101 (10 m) | keep 101 for the first playable, decide before ring 1 (doc 14 Q3) |
| 6 | **Turn of placed objects.** Doc 14 uses "Unity yaw = −rot", but placements have no written "forward" rule, and Unity yaw 0 faces north while a maths angle 0 faces east | write the rule into `pipeline/tile_build.py` and test it with a gate (doc 14 B4 step) |
| 7 | **Rain and crowds.** Doc 12 `ev_monsoon_rain` = ×0.4 for "heavy rain"; doc 13 B8 says rain ×0.4 but downpour / storm / hail / dust ×0.1-0.2. River traffic uses a fixed `monsoon_scale` 0.3 while doc 13 has a flood level per river | let `population.json` read the weather kind and the flood level |
| 8 | **Weather per region vs. one saved weather.** Doc 13 rolls weather per region; the save keeps one `world.weather`. Doc 13 now says other regions roll again on load | fine for now; save a per-region map only if players notice |
| 9 | **Giver letters and colours.** 109 test notes: mission files of ch3-18 use letters and colours that differ from doc 11 C5 (one letter per giver group, hero colours) | mission writers; and the mission schema text of `letter` (doc 11 Q3) |
| 10 | **Old title** "Maharathi - Path of Dharma" is still in `README.md`, docs 01-06 and `design/project/Main.dc.html` | change in the next pass of those files (out of scope here) |
| 11 | **Input ids with the `mount_` prefix** (`mount_speed_up`, `mount_slow`, `mount_steer`, `mount_skid_turn`, `mount_focus`) look like ids of `mounts.json` | rename to `ride_*` when the input map is generated (low priority) |

### 4.3 Open questions that need a person or a source

- **Dharma for three heroes** and the ending (doc 11 Q2) — the lead.
- **War season** (Kartika, Margashirsha or Pushya) and **battle formations** of the "?" days (doc 13 Q2,
  doc 08 Q1) — read the Bhishma and Udyoga Parvas in a full translation (Ganguli, Project Gutenberg).
- **(mem) facts** in docs 08, 09, 10 and 11 (arrow names, satchel numbers, Rockstar menu details) must
  be checked before the codex or HUD art uses them.
- **Mission presets:** the missions now use 27 weather presets. Mission writers should reuse these
  and not invent new names; the weather test will catch any new one.
- **The GDC slides link** in doc 09 Sources is a third-party copy (`gta.com.ua`). Replace it with
  the GDC Vault page when it can be read.
- Elephants, camels, lions and rhinos in the period (doc 08 Q4, doc 09 Q2, doc 12 Q5) — keep rare.
- Minimum phone (Vulkan-only, iPhone 11) and iOS delivery (doc 14 Q4-Q5) — owner.

---

## 5. Top 10 next steps to a first playable build

The goal is doc 14 C1: **walk Hastinapura tiles `t_08_09` and `t_09_09` as the Sainik and play
`ch01_school_of_arms`** on Windows and on one mid-range Android phone. The order below puts what
blocks the most first. Steps without a link to each other can run in parallel as separate GitHub
jobs or agents (doc 14 C3 lanes).

| # | step | why first | lane (doc 14) |
|---|---|---|---|
| 1 | **Owner decisions:** the CI licence secrets (4.2 #4) and FBX for characters (doc 14 Q2) | they decide whether CI can build at all | D1 |
| 2 | **Fix the ch1 data:** roster entry for `kaurava_retainer`; smith from ch1; `npc_x_` names for one-mission extras; make `test_game_data.py` pass | the first mission must load without errors | data |
| 3 | **`game/world/locations.json`** + schema + test with the 4 school locations | missions place NPCs and blips by `loc_` ids (decision 5) | A7 |
| 4 | **Tile builder:** export the static mesh, heights, walls and doors; clear the school ground; write the rotation rule (4.2 #6) | Unity needs ground and buildings | A1, A2 |
| 5 | **Character game export for `p_sainik`:** ~60-70 deform bones, baked textures, LOD0-3, FBX + `.glb` archive; then the 8 ch1 NPCs as a matrix job | longest chain of the plan (≈ 20 h) | A4, A5 |
| 6 | **Animation set:** retarget about 12 CC0 clips (idle, walk, run, sprint, carry, crouch, bow draw/hold/release) | the player and NPCs need to move | A6 |
| 7 | **Unity project `unity/`** (6000.3 LTS, URP, 5 tier assets) with `GameClock` (48-min day), `WorldPos`, `FloatingOrigin`, `DataImporter`, `TileImporter`, `TileStreamer` | the base for every system | B1-B5 |
| 8 | **Player and camera:** walk 5 / run 15-18 km/h, carry = walk, input actions generated from `ui.json` | the Sainik must move on the tiles | B8 |
| 9 | **Mission core for ch1:** `MissionRunner`, conditions, actions, cutscene player, detect meter (doc 08 C8.2), archery minigame (doc 08 C3), checkpoint save (doc 11 C11), minimal HUD | the mission itself | C1-C7 |
| 10 | **`unity.yml` CI and a phone test:** Windows + Android builds; 30 fps held 10 minutes on Phone Mid, memory under 1.8 GB; set Phone Mid numbers from measurements | proof that the plan works on the target phone | D1-D3 |

Steps 3, 4, 5 and 7 need nothing else and can start on day one.

---

## Sources

This review used only the repository files named in part 1 and the test scripts in `tests/`. No new
web sources were read.
