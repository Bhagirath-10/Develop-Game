# 13 · Weather, time and audio

This document designs four things that make the world feel alive:

1. the **clock** (day and night),
2. the **calendar** (the six *ritu* seasons, the monsoon and the floods),
3. the **weather** (by region, and how it changes play),
4. the **sound** (ambience, footsteps, music, bards, drums and conches, battle, voices and lip sync).

It answers open questions from other documents:

- doc 04, open question 4: *should the monsoon flood fords and close ferries?* **Yes** (B6).
- doc 09, open question 3: *who sets the season, the calendar or the chapter?* **Both** (B2).
- doc 00, part 5.1: the rows "Weather and seasons" and "Audio and music".

| file | what it holds | checked by |
|---|---|---|
| [`game/world/weather.json`](../../game/world/weather.json) | the clock, the six seasons (sunrise, sunset), 15 weather kinds with their effects, 27 mission presets, warmth bands, the flood model, 10 rivers, 9 ferries and fords, the season of each chapter, and for each of the 26 regions: weather chances and temperatures per season | [`game/schema/weather.schema.json`](../../game/schema/weather.schema.json), [`tests/test_weather.py`](../../tests/test_weather.py) |

## How to read the tags

| tag | meaning |
|---|---|
| **[GTA]** | what GTA V, RDR2 or GTA VI does (from a source, or **(mem)** = from memory, to check) |
| **[EPIC]** | what the Mahabharata or the Vedic texts say |
| **[ARCH]** | what archaeology or the real climate says |
| **[GUESS]** | our best guess; must be checked |
| **[DESIGN]** | our decision for the game |

"(search extract)" means we could only read the summary of a search result, because the page itself
was blocked for us. Words: *ritu* = season; *muhurta* = one thirtieth of a day; *loo* = the hot dry
wind of the north Indian summer; *andhi* = a dust storm; *sarathi* = charioteer; *suta* = bard and
charioteer; *shankha* = conch.

---

# Part A — How Rockstar does it

## A1. Time of day

| game | rule | source |
|---|---|---|
| GTA V | **[GTA]** one game minute = 2 real seconds, so a game day = **48 real minutes**. Several guides agree; Rockstar never said it. | doc 02 B16 |
| RDR2 | **[GTA]** the same 48-minute day (mem). Moon phases change from night to night (mem). | — |
| GTA VI | **[GTA]** released 19 November 2026; we found no clear statement of its day length. | — |

**Lesson:** 48 minutes is long enough for a mission to have a time of day, and short enough that the
player sees many sunsets.

## A2. Weather

**GTA V [GTA]** (search extract, fan wikis):

- A **time cycle** picks weather types "at random or pseudo-random times".
- GTA Online uses a fixed schedule: **55 weather changes over 384 game hours**, so the cycle repeats
  every **12.8 real hours**. That is about **one change every 7 game hours**.
- Cloudy and clear skies are the most common. **Smog** is common in Los Santos.
- **Small dust storms** happen in the Grand Senora Desert.
- **Gangs are much fewer on the street in rainstorms.**
- Whether people use umbrellas in GTA V is not clear: one mod "restores" umbrellas from GTA IV, which
  suggests GTA V has none.

**RDR2 [GTA]** (search extract):

- Weather **depends on the region**: dust storms **only** in the New Austin desert; snow showers
  **only** in the Grizzlies West mountains; heavy rain and thunder in the Heartlands and Hennigan's
  Stead. Clear skies are the most common.
- **Temperature matters.** Each piece of clothing has a **warmth** value (Slightly Warm 1,
  Reasonably Warm 2, Warm 3, Very Warm 4; all gloves 1). An outfit of total 0–2 suits hot weather,
  about **21 °C (70 °F) and above**. The wrong outfit drains the **health core**. Down on the d-pad
  shows the temperature.
- **No seasons.** A fan mod adds them.
- Snowstorms cut visibility in the mountains.

**GTA VI [GTA]** (search extract, news from September to November 2026):

- **Tropical storms and hurricanes** in Leonida (Rockstar to Game Informer, as reported).
- **Clouds are local:** rain in one part of the map does not mean rain everywhere.
- **Storms slow driving and change hunting and fishing** (screenshots shown by The Weather Channel).
- Heavy rain cuts visibility; drivers use headlights and reflective markers.
- A storm chaser (Reed Timmer) played a hurricane chase on 27 November 2026 and called it realistic.
- Not confirmed: whether storms change missions, damage the map for good, or stay in the save.

## A3. Sound and music

| game | what | source |
|---|---|---|
| GTA V | **[GTA]** at launch about **15 music stations and 2 talk stations** with about **240 licensed songs**; later counts differ (241 or 441). An original score by three composers (Tangerine Dream's Edgar Froese, Woody Jackson, The Alchemist and Oh No), "about **20 movies' worth** of score", which **changes with the character** you play. | Rolling Stone, GameSpot, Wikipedia (search extract) |
| RDR2 | **[GTA]** about **192 interactive mission tracks** (one source only). RDR1 had 5 stems that had to share one key and tempo; RDR2 had **11 stems** (another source: about 15 in tests, about 6 at the end) with **no fixed key or tempo**, so the music can change key when the feeling changes. About **60 hours** composed; a player hears about one third. The system grew out of GTA V's. | Wikipedia, Yahoo/GamesRadar (search extract) |
| GTA VI | **[GTA]** Rockstar names 6 stations and calls the radio its "biggest and widest-ranging" yet; fan guides count 20–21 music stations (not confirmed). An album of 34 original tracks came out with the game. | Red Bull, Shacknews, op.gg (search extract) |
| RDR2 footsteps | **[GTA]** a developer says they recorded "tens of thousands of sounds" for footstep variety. Horses: they started from **hoofbeats recorded on different surfaces**. On sand and snow Arthur moves slower and the steps sound different (second-hand quote). | Talkandroid, Inkl, student paper (search extract) |

## A4. Voices and lip sync

- **[GTA]** RDR2: about 700 of 1,200 actors share about 500,000 lines (doc 01 1.11). Story scenes
  capture the face with the voice; short street lines are most likely animated from the sound.
- **[GTA]** GTA V and RDR2 have **English voices only**, and no Hindi text (doc 11 A7, mem).
- **Ghost of Tsushima** (Sucker Punch): the PS5 Director's Cut added **Japanese lip sync**, because
  its cutscenes now run in real time instead of as films (search extract). Lesson: lip sync for a
  second language is cheap only if scenes run in the engine.
- **Raji: An Ancient Epic** (Nodding Heads, India): the Enhanced Edition **added Hindi voices**,
  because Indian players asked for them (search extract). A petition says most big games still have
  no Hindi voice. Sony's India Hero Project backs the game *Mukti* with English and Hindi voices.

## A5. Lessons for us

1. Keep the 48-minute day (doc 02 already does).
2. Weather **by region**, like RDR2: dust only on the dry west edge, mist only in the hills.
3. **Local clouds**, like GTA VI: each region picks its own weather; borders blend.
4. Weather must **change play** (GTA VI: driving, hunting, fishing; RDR2: clothes). Pretty is not
   enough.
5. Rockstar has **no seasons**. India has six. Seasons are our chance to do something new.
6. Music in **stems** that can change layer and key (RDR2), not one long track.
7. **Hindi voice at launch** is rare and wanted. Plan the face for two languages from the start.

---

# Part B — Our design: time, seasons and weather

## B1. The clock

| rule | value | basis |
|---|---|---|
| game minute | **2 real seconds** | **[DESIGN]** like GTA V |
| game day | **48 real minutes** | doc 02 B13 |
| *muhurta* | 1/30 of a day = 48 game minutes = **1.6 real minutes** | **[EPIC]/(mem)** doc 11 |
| clock | **sun time**: 12:00 is noon everywhere. The HUD shows a sun or moon disc (doc 11) | **[DESIGN]** |
| twilight | 25 game minutes before sunrise and after sunset | **[GUESS]** close to real civil twilight at 29° N |
| moon | a cycle of **16 game days**: day 0 new moon (*amavasya*), day 8 full moon (*purnima*). Moonlight 0 → 1 → 0 | **[DESIGN]** shorter than the real 29.5 days so the player sees full moons |
| temperature in a day | lowest at 05:00, highest at 14:30; a smooth curve between the two numbers of the region table | **[ARCH]** the usual shape of a day in the plains |

**Sunrise and sunset by season** (sun time, at Hastinapura, about 29° N) **[GUESS]** from the length
of real days at that latitude; the game moves smoothly from one season to the next, day by day:

| season | sunrise | sunset | daylight |
|---|---|---|---|
| `vasanta` | 05:35 | 18:25 | 12 h 50 |
| `grishma` | 05:05 | 18:55 | **13 h 50** (longest) |
| `varsha` | 05:30 | 18:30 | 13 h 00 |
| `sharad` | 06:15 | 17:45 | 11 h 30 |
| `hemanta` | 06:50 | 17:10 | **10 h 20** (shortest) |
| `shishira` | 06:25 | 17:35 | 11 h 10 |

**Waiting and sleeping [DESIGN]:** wait 1, 2, 3 or 6 game hours; sleep "to dawn", "to noon" or "to
dusk". Time then runs at 60× (one game hour in 1 real second). Like doc 11's hero switch, a skip
never jumps over a timed job, a story meeting or a chapter change. Missions use `set_time`.

**Nights are dark.** On a new-moon night with no torch, NPC sight is ×0.4 (doc 08) and the player
sees about 15 m. A full moon lets you ride a road without a torch. Stars and the Milky Way are
bright: no city lights in this age **[ARCH]**.

## B2. The calendar: the six *ritu*

**[EPIC]/(search extract)** The Indian year has **six seasons of two months each**. The table uses
the common modern list; books and regions differ by a few weeks.

| id | name | Hindi | months | about (modern dates) | the land in the game |
|---|---|---|---|---|---|
| `vasanta` | spring | वसंत | Chaitra, Vaishakha | mid-March to mid-May | barley and wheat harvest; the flame-of-the-forest (*palasha*) in red flower; the koel calls |
| `grishma` | summer | ग्रीष्म | Jyeshtha, Ashadha | mid-May to mid-July | bare fields, wide sand banks, the dry forests lose their leaves, *loo* and dust storms; the first storms at the end |
| `varsha` | the rains | वर्षा | Shravana, Bhadrapada | mid-July to mid-September | green rice, frogs, mud roads, rivers rise and flood |
| `sharad` | autumn | शरद | Ashvina, Kartika | mid-September to mid-November | clear blue skies, rice harvest; the season for marching and festivals |
| `hemanta` | early winter | हेमंत | Margashirsha, Pausha | mid-November to mid-January | barley sown, thick morning fog on the rivers, cold nights |
| `shishira` | late winter | शिशिर | Magha, Phalguna | mid-January to mid-March | young barley, winter rain and hail, the fog lifts |

**[ARCH]** Real north-India facts behind the table (search extract): the monsoon reaches Delhi in
late June (normal 27 June) and leaves about 25 September; **dense fog is a December–January thing
(66% of fog days)**; western disturbances bring winter rain and cold from November to March; the
summer is broken by dust storms; a heatwave in the plains is declared at **45 °C**.

**[GUESS]** The climate about 1000 BCE was broadly like today's (the monsoon was already there; the
Sarasvati was already drying, `geo.txt`). We use modern numbers and say so in the codex.

### How long is a season? **[DESIGN]**

| rule | value |
|---|---|
| game days per *ritu* | **8** (6.4 real hours) |
| a game year | 6 × 8 = **48 game days** = 38.4 real hours |
| why | A full real year would be 288 real hours, so a player would see one monsoon in the whole game. With 8 days a player meets every season about twice in the story. |
| option | "season speed": 4 / **8** / 16 days per *ritu*, or "story only" (the season changes only at chapter starts). |

### Who sets the season: the calendar or the chapter? (doc 09, open question 3)

**Both [DESIGN]:**

1. Each chapter **starts** in a set season (table below). Years pass between chapters in the story,
   so the calendar jumps to that season, day 1.
2. In free roam the **calendar runs** (8 days a season).
3. A chapter or mission can **lock** the season. The war is 18 battle days, more than one season,
   but it must stay one season, so chapters 14–17 lock `hemanta`.
4. A mission can force weather with `set_weather` (a kind or a preset, B3).

| ch | season | lock | basis | why |
|---|---|---|---|---|
| 1 | `sharad` | — | DESIGN | clear, easy weather to learn the game |
| 2 | `hemanta` | — | DESIGN | cold mornings, fog over the arena road |
| 3 | `shishira` | — | DESIGN | the levy marches in winter rain |
| 4 | `grishma` | — | DESIGN | hot and dry: the house of lac burns fast |
| 5 | `sharad` | — | GUESS | the bride-choice after the rains |
| 6 | `grishma` | yes | DESIGN | the Khandava fire in the hottest, driest weeks, in a leafless dry forest |
| 7 | `vasanta` | — | DESIGN | building season; the road east before the rains |
| 8 | `sharad` | — | GUESS | armies march after the rains (a later custom; to check) |
| 9 | `vasanta` | — | DESIGN | the rajasuya in fine weather |
| 10 | `hemanta` | — | DESIGN | cold grey days for the dice |
| 11 | `varsha` | — | DESIGN | twelve forest years: the calendar runs, starting in the rains |
| 12 | `sharad` | — | GUESS | the cattle raids at the end of the hidden year |
| 13 | `sharad` | — | GUESS | the embassies (some books say Kartika) |
| 14–17 | `hemanta` | yes | EPIC | the war: books give the end of Kartika, Margashirsha or Pushya (search extract, blogs; the dates are disputed). All are late autumn or early winter. |
| 18 | `shishira` | — | EPIC | Bhishma waits for the sun to turn north (*uttarayana*); tradition puts his death in Magha (search extract). Then the horse year; the calendar runs. |

So the **war is fought in winter fog and cold nights**, which also fits doc 08's battle dust:
mornings start grey, the dust rises at noon.

## B3. Weather kinds

15 kinds. Each region picks from its own table (B4). Numbers are in `weather_kinds`.

| id | name | hours | sight (m) | wind (m/s) | NPC sight × | NPC hearing × | temp | people out × | bowstring wet after |
|---|---|---|---|---|---|---|---|---|---|
| `clear` | clear sky | any | 4,000 | 0–4 | 1.0 | 1.0 | 0 | 1.0 | — |
| `hazy` | haze (dust or heat) | any | 1,800 | 1–4 | 0.9 | 1.0 | 0 | 1.0 | — |
| `cloudy` | broken cloud | any | 3,500 | 2–6 | 1.0 | 1.0 | −1 | 1.0 | — |
| `overcast` | overcast | any | 2,500 | 2–6 | 0.9 | 1.0 | −2 | 0.95 | — |
| `drizzle` | drizzle | any | 1,500 | 1–5 | 0.85 | 0.9 | −2 | 0.8 | 300 s |
| `rain` | rain | any | 700 | 3–8 | 0.7 | 0.65 | −3 | 0.4 | 120 s |
| `downpour` | monsoon downpour | any | 250 | 5–12 | 0.45 | 0.4 | −5 | 0.15 | 45 s |
| `thunderstorm` | thunderstorm | 13:00–02:00 | 400 | 8–18 | 0.55 | 0.5 | −6 | 0.2 | 60 s |
| `hail` | hailstorm | 12:00–20:00 | 300 | 6–15 | 0.5 | 0.4 | −8 | 0.1 | 60 s |
| `dust_storm` | dust storm (*andhi*) | 13:00–21:00 | **40** | 12–22 | 0.15 | 0.35 | −4 | 0.1 | — |
| `heat_wave` | hot wind (*loo*) | 10:00–18:00 | 1,500 | 5–10 | 0.9 | 0.95 | **+4** | 0.5 | — |
| `fog` | river fog | 03:00–10:00 | 120 | 0–1.5 | 0.3 | 1.1 | −2 | 0.8 | 900 s (damp) |
| `mist` | hill mist | any | 200 | 0–3 | 0.45 | 1.05 | −2 | 0.9 | 600 s |
| `frost` | frost night | 19:00–09:00 | 4,000 | 0–2 | 1.0 | 1.1 | −3 | 0.7 | — |
| `sea_storm` | sea squall | any | 300 | 12–25 | 0.4 | 0.3 | −4 | 0.1 | 45 s |

- **Hours:** outside its hours a kind turns into its **fallback** (fog → haze at 10:00, frost →
  clear at 09:00, *loo* → haze at 18:00, dust storm → haze, thunderstorm → cloudy, hail → overcast).
  So river fog always burns off in the morning, and the *loo* blows in the afternoon **[ARCH]**.
- **Sight** is the distance where the world is fully hidden; it also caps NPC sight.
- **Hearing** above 1 means sound carries further: still, foggy and frosty air **[GUESS]**.
- **Temp** is added to the region's temperature curve for that hour.
- **Lightning:** in a thunderstorm, one strike every 20–60 real seconds within 3 km, on tall trees,
  hill tops and flag poles. It never hits the player unless a mission says so **[DESIGN]**.

**Mission presets** (values of `set_weather` that are not kinds; the test checks every mission):

| preset | base kind | for |
|---|---|---|
| `smoke` | hazy, sight 150 m, orange | forest fire and falling ash: house of lac (ch4), Khandava (ch6) — already used by two missions |
| `storm_far` | cloudy | thunder and lightning on the horizon only — used in ch6 |
| `bright_night` | clear, moonlight 1, the picture lifted | night work away from torches: the flood (ch18) |
| `clear_no_moon` | clear, moonlight 0 | new-moon night for stealth — used in ch7 |
| `clear_full_moon` | clear, moonlight 1 | festivals, night journeys |
| `battle_dust` | hazy, sight 200 m, ochre | battle days (doc 08 C13) |
| `torch_night` | clear, moonlight 0.3 | the night battle of day 14 (ch15) |
| `pyre_smoke` | overcast, grey | after the war (ch17–18) |
| `monsoon_flood` | downpour + all rivers at full flood | the random event "river crossing in a flood" (doc 02) |

**Presets added by the systems review (doc 15).** Mission files of chapters 12-18 were written after this
table and use 19 more `set_weather` values. They are now presets too, so every mission passes the test.
They change only light, sight, tint and sound; the hour comes from the mission's own `set_time`. They
reuse existing sound banks, so no new audio is needed **[DESIGN]**.

| preset | base kind | for |
|---|---|---|
| `clear_evening`, `clear_night`, `clear_cold` | clear (night: moonlight 0.5) | dusk scenes, half-moon nights, cold shishira mornings (ch15-18) |
| `cold_wind`, `sea_wind` | cloudy | the cold north wind (ch18 horse sacrifice); dry sea wind at Dwaraka (ch18) |
| `humid` | hazy | damp air at Manipura (ch18) |
| `mist_pre_dawn` | mist, sight 200 m | war mornings (ch15-16) |
| `dust`, `dust_haze`, `dust_heavy`, `dust_red`, `dust_gold`, `dusk_dust` | hazy, sight 120-900 m, ochre / red / gold | battle dust of different thickness and light (ch12 cattle raid, ch15-16) |
| `red_dusk` | hazy, red | red evening over the field (ch15-17) |
| `grey_dawn_smoke`, `fire_wind`, `night_smoke` | overcast / hazy / clear, grey or orange | camp smoke and fire (ch15) |
| `still_water` | clear, no wind | the mirror-still lake (ch16) |
| `monsoon_rain` | rain, flood level 0.6 | the side mission at the flooded ferry: carts cannot ford, chariots still can |

## B4. Weather by region

Each of the 26 regions of `regions.json` has a **climate** and, for each season, a temperature range
(coolest night, hottest afternoon) and the percent chance of each weather kind. The test checks that
every table adds up to 100.

### The twelve climates

| climate | regions | what is special | real guide **[ARCH]/[GUESS]** |
|---|---|---|---|
| `plain` | hastinapura, varanavata, indraprastha, north_panchala, panchala_south, doab_villages, surasena | the base: hot dry summer, monsoon, foggy winter | modern Meerut and Delhi |
| `dry_forest` | kuru_hunting_forest, khandava | like the plain; trees cut dust in summer, less fog | dry deciduous forest |
| `sal_forest` | nishada_forest, hidimba_forest | wetter monsoon (downpour 17%), most fog in hemanta (34%), 1 °C cooler by day | forests east of the Ganga |
| `dry_west` | kurujangala, kurukshetra, kamyaka, dvaita | less monsoon rain, more dust and *loo*, colder nights (5 °C in hemanta), less fog | Haryana's drier west |
| `desert` | sarasvati_banks | hottest (46 °C) and driest; dust storm 20% and *loo* 28% in grishma; frost on desert nights | the Thar edge |
| `aravalli` | matsya, matsya_hills | semi-arid, little fog; the hills 2 °C cooler with monsoon mist | Bairat, Jaipur |
| `hills` | himavat_foothills, gangadvara, trigarta_hills | mist, heavy monsoon (downpour 22%), hail in spring, frost 18% in hemanta; 10 °C cooler than the plain in summer | Siwaliks, Dehradun |
| `terai` | panchala_terai | very wet monsoon; **the thickest fog** (40% in hemanta) | the Terai |
| `ravines` | charmanvati_ravines | 1–2 °C hotter in the bare gullies; dust; sudden floods | Chambal ravines |
| `magadha` | magadha | monsoon earlier and wetter; spring storms (thunderstorm 14% in grishma); mild winter (10 °C) | Rajgir, Bihar |
| `coast` | anarta | mild all year (15–33 °C), sea haze, **sea squalls** in grishma, varsha and sharad; no fog, no frost | Dwarka; Arabian Sea storms come before and after the monsoon (mem) |
| `upland` | gandhara | cold winter (2 °C nights, frost 16%), winter and spring rain, weak monsoon, hot dry summer (40 °C) | Taxila, Peshawar |

There is **no snow on the land** **[DESIGN]**: our hills reach 1,000 m (doc 04 B11); the snow peaks
are sky (doc 04). Cold in the hills comes as frost, hail and mist.

### Temperatures (°C, night–day) **[ARCH]** modern averages, rounded

| region (climate) | `vasanta` | `grishma` | `varsha` | `sharad` | `hemanta` | `shishira` |
|---|---|---|---|---|---|---|
| hastinapura (plain) | 16–35 | 27–43 | 26–34 | 17–32 | 7–23 | 9–25 |
| kurukshetra (dry_west) | 16–35 | 27–44 | 26–34 | 17–32 | 5–23 | 8–25 |
| sarasvati_banks (desert) | 15–37 | 28–46 | 27–37 | 15–34 | 4–24 | 6–26 |
| matsya (aravalli) | 16–36 | 27–44 | 26–34 | 17–32 | 6–24 | 8–26 |
| himavat_foothills (hills) | 11–27 | 19–33 | 20–29 | 12–26 | 3–18 | 3–17 |
| trigarta_hills (hills) | 11–27 | 19–33 | 20–29 | 12–26 | 2–17 | 2–16 |
| panchala_terai (terai) | 17–34 | 28–42 | 27–33 | 18–31 | 8–22 | 10–24 |
| charmanvati_ravines | 17–37 | 28–45 | 26–35 | 17–33 | 7–25 | 9–27 |
| magadha | 18–36 | 27–40 | 26–33 | 19–31 | 10–24 | 11–26 |
| anarta (coast) | 20–31 | 26–33 | 26–31 | 23–33 | 16–29 | 15–27 |
| gandhara (upland) | 12–28 | 24–40 | 24–35 | 12–30 | 2–18 | 3–17 |

### Example: Hastinapura, chances in percent

| kind | `vasanta` | `grishma` | `varsha` | `sharad` | `hemanta` | `shishira` |
|---|---|---|---|---|---|---|
| clear | 45 | 22 | 5 | 55 | 38 | 40 |
| hazy | 20 | 25 | — | 15 | 14 | 5 |
| cloudy | 12 | 8 | 15 | 12 | 8 | 12 |
| overcast | 5 | — | 20 | 3 | 4 | 8 |
| drizzle | 4 | — | 12 | 3 | 2 | 7 |
| rain | — | 5 | 22 | 2 | — | 4 |
| downpour | — | 2 | 14 | — | — | — |
| thunderstorm | 4 | 8 | 10 | — | — | 2 |
| hail | 2 | — | — | — | — | 3 |
| dust_storm | 3 | 10 | — | — | — | — |
| heat_wave | 3 | 20 | — | — | — | — |
| fog | 2 | — | 2 | 10 | 28 | 15 |
| frost | — | — | — | — | 6 | 4 |

## B5. How the weather is chosen

**[DESIGN]**, close to GTA V's time cycle but local like GTA VI:

1. Each region keeps its **own** weather (so it can rain in the Terai and be clear in Kurukshetra).
2. Every **2–6 game hours** (random; GTA Online averages about 7), a region rolls again. With
   **35%** it keeps the same weather; otherwise it picks from its table for the current season.
3. A kind outside its hours shows its fallback (B3).
4. The change **blends over 12 game minutes** (24 real seconds): clouds build first, then rain.
5. **Borders:** the player sees the weather of the region he stands in; within 300 m of a border the
   two blend, so you can ride out of a storm.
6. **Far realms** (Magadha, Anarta, Gandhara) use their own tables; journeys there pass game days
   (doc 04 B6), so the season can change on the way.
7. **Forecast:** the ambient speech context `weather` (doc 02 B12) lets a farmer, herdsman or
   priest tell the next **6 game hours**: "Clouds on the hills: the river will rise by night."
8. **Saved** in the save file (`world.season`, `world.weather`, doc 11). We add the river flood
   levels to `world.counters` as `flood_<river>`, in **whole percent** (0-100), because save counters
   are integers (`save.schema.json`); e.g. `flood_ganga: 35` = level 0.35. `world.weather` is the
   weather of the player's region (a kind or a preset); other regions pick again on load.

## B6. The monsoon, floods, fords and ferries

This answers doc 04's open question 4: **yes, the monsoon floods fords and closes ferries.**

### The flood model **[DESIGN]**

Each of the 10 rivers has a **flood level from 0 to 1**.

- Each game hour, rain in the river's **catchment regions** (`rivers.<id>.catchment`) raises it:
  drizzle +0.005, rain +0.02, thunderstorm +0.03, downpour +0.06 per region, averaged over the
  catchment and multiplied by the river class (great 0.9, middle 1.2, small 2.0, shallow 1.5:
  small rivers rise fast).
- Each game hour it falls back toward the **season base** (grishma 0, vasanta 0.15, hemanta and
  shishira 0.2, sharad 0.25, varsha 0.3) by 0.012 (great), 0.018 (middle) or 0.03 (small, shallow).
  So the Ganga rises slowly and stays high; the Hindon floods in a night and drops in a day.

| level | what happens |
|---|---|
| 0 | dry season: fords 0.4 m deep; current at the dry value; wide sand banks |
| 0.3 | normal: fords 0.7 m; normal current (doc 09 C9) |
| **0.5** | fords about 1.0 m: **carts and ox-carts cannot cross** |
| **0.7** | fords **1.6 m: closed to chariots, horses must swim** (doc 09 C9); **ferries by day only, fare ×2** |
| **0.9** | **ferries closed**; river boats cannot go up-river; current at the full flood value (Ganga 2.5 m/s) |

The current and ford depth move smoothly between these points. Ferries also wait when the
**sight is under 150 m** (fog, dust storm): the ferryman will not cross blind, so early-morning
hemanta fog holds ferries until about 10:00.

### What the player will see (a test run of the model)

We ran the model **200 times** through grishma, varsha and sharad with the chances of
`weather.json`. The numbers are a guide, not a promise. `tests/test_weather.py` runs the same
model (40 years, fixed seed) and fails if the Ganga ferries close too often or too rarely:

| river | crossing | varsha hours at 0.5+ | at 0.7+ (fords shut to chariots / ferries day-only) | at 0.9+ (ferries shut) | years with a closure |
|---|---|---|---|---|---|
| Ganga | 2 ferries | 60% | 34% | 14% | 177 of 200 |
| Yamuna | 2 ferries, Upper Yamuna ford | 38% | 11% | 2% | 92 of 200 |
| Ramganga | ford | 54% | 32% | 15% | 172 of 200 |
| Charmanvati | ford | 39% | 20% | 8% | 140 of 200 |
| Hindon | ford | 48% | 30% | 14% | 186 of 200 |
| Banganga | ford | 32% | 17% | 7% | 157 of 200 |
| Sarasvati | (no crossing) | 8% | 2% | 1% | 39 of 200 |

So in a normal monsoon the **Ganga shuts its ferries for about 1 game day in 8**, and the small fords
close for a night at a time. By about day 1 of sharad everything is open again. The Yamuna floods
less because half its catchment is the dry west. The Sarasvati hardly flows: that fits the dying
river of the epic **[EPIC]**.

### What it costs to build

- **No new terrain per tile.** The tile builder (doc 04 C3) writes one extra greyscale **flood mask**
  per tile: cells less than 2 m above the river's normal level (the river beds are 3–8 m below the
  plain, doc 04 B11). At run time the water plane rises by up to **2.0 m** (great rivers), 1.6 m
  (middle), 1.2 m (small), 0.6 m (shallow); the mask darkens wet sand, adds puddles and stops spawns
  on flooded cells.
- Fords are trigger boxes with a depth value; ferries read the level. Nothing else changes.
- The doc 02 random event "river crossing in a flood" (doc 09 C9) uses the preset `monsoon_flood`.
- `population.json` already says ferries run "day only, fare ×2" in the monsoon and scales river
  boats by 0.3; that rule now reads the flood level instead of the season.

## B7. Dust storms, river fog, cold hills and heat

| weather | where and when | what it does |
|---|---|---|
| **Dust storm** (*andhi*) | grishma afternoons; 10% on the plain, 14% in the dry west, 20% at the Sarasvati sink | a brown wall seen 2–3 km away for **1–2 game minutes** before it hits; then sight 40 m, wind 12–22 m/s, −4 °C. Lasts 30–90 game minutes, often ends in a thunderstorm and rain (search extract: dust storms break the heat). Horses make a courage check (doc 09); people run indoors; stalls close. **A thief's weather.** |
| **River fog** | hemanta and shishira mornings, 03:00–10:00; thickest on the Terai (40%) and the sal forests (34%), least in Matsya (10%) | sight 120 m; sound carries further (hearing ×1.1); ferries wait; archers see only shapes. **The best time for stealth** and for the war's opening moves. |
| **Hill mist** | any time in the hills: 12% in varsha and sharad, 14% in hemanta | sight 200 m on ridges; paths are slippery (mount speed ×0.8 on slopes over 15°). |
| **Frost night** | hemanta 18% in the hills, 16% in Gandhara, 12% at the desert edge | 19:00–09:00; −3 °C; the *warmth* rule (B8) bites: without a blanket or fire, *prana* drains. Ponds have thin ice at dawn in Gandhara and Trigarta **[GUESS]**. |
| **Hot wind** (*loo*) | grishma afternoons, 20% on the plain, 28% at the desert edge | +4 °C (up to 46–47 °C, a "severe heatwave", search extract). People rest indoors 12:00–16:00 (doc 01 popcycle "fewer (heat)"); wells and water pots matter. |
| **Hail** | vasanta and shishira, 2–6% | 6 hits on an unprotected hero = 1 damage each; crops lose value (village jobs); horses panic. |

## B8. How weather changes play

All numbers are **[DESIGN]** unless tagged. They use the units of docs 08, 09 and 10.

### Fighting and archery (doc 08)

| effect | rule |
|---|---|
| **wind and arrows** | sideways drift = 0.15 × crosswind (m/s) × flight time (s). A bamboo bow (55 m/s) at 50 m: 0.9 s flight, a 6 m/s crosswind moves the arrow **0.8 m**. Wind shows in flags, dust, grass and the hero's cloth — no wind arrow on the HUD. At `dhanus` Master the *dhyana* aim shows the drift line. |
| **wet bowstring** | after the time in the B3 table, a plant-fibre string gets wet: **draw speed −10%** until dried 60 s by a fire (doc 10). A sinew string lasts twice as long. |
| **rust** | iron loses 1 condition a game day while wet in the monsoon unless oiled (doc 10). "Wet" = world wetness above 0.5. |
| **grip** | in rain and downpour, a missed parry has a 10% chance to drop a sword or mace (Learner only). |
| **mud** | dodge rolls are 20% shorter on mud; wrestling (*malla*) throws slide 1 m further. |

### NPCs and stealth (doc 08 C12)

- NPC sight and hearing are multiplied by the B3 table (on top of night ×0.4 and torches ×2).
- **Rain hides footsteps:** the noise rings of doc 08 (walk 4 m, run 12 m, sprint 20 m) are
  multiplied by the hearing value. In a downpour a running hero is heard at about 5 m.
- Guards in rain stand under eaves and gate roofs (new scenario `SHELTER_EAVES`); patrol loops
  shrink by half.
- The conch alarm (300 m, doc 02 B6) is heard at 300 × hearing: 120 m in a downpour. **Crimes in
  storms spread slower.**

### Mounts, chariots and boats (doc 09)

| effect | rule |
|---|---|
| mud | world wetness above 0.5 turns earth roads to mud: chariot **off-road speed 25 → 15 km/h**, road 40 → 32; ox-cart 10 → 7. Mud patches add +10 dirt (doc 09) and can **sink a wheel** (5% a patch at a trot or faster). |
| thunder | a strike within 500 m makes every horse within range take a courage check (doc 09); war horses (90) almost never bolt. |
| dust storm | horses lose 1 stamina a second while facing the wind; chariot races are stopped. |
| heat | in a *loo* afternoon, horse stamina drains 25% faster; water at a trough resets it. |
| rivers | current, ford depth and ferry service follow the flood level (B6). |
| sea | sea boats of Dwaraka stay in port during a `sea_storm`. |

### The body: warmth, heat and wet (doc 10)

The **felt temperature** = the region's curve at that hour + the weather's temp + wind chill
(−0.5 °C per m/s of wind above 3, only below 20 °C) − 3 if clothes are wet + 8 within 4 m of a fire
− 3 in shade at noon. Wet clothes dry in 40 game minutes out of the rain.

| felt temperature | outfit warmth wanted (doc 10, −2…+2) |
|---|---|
| 33 °C and above | −1 (light cloth; 0 is fine) |
| 20–33 °C | 0 |
| 10–20 °C | +1 |
| below 10 °C | +2 (a Kamboja blanket, doc 10) |

**Wrong by 2 or more:** the *bala* bar refills 50% slower and *prana* drains 1 a game hour
(doc 10; RDR2 does the same with its health core). Examples: a hemanta night in the Siwaliks
(3 °C) in a cotton *uttariya* (0) is wrong by 2; a *loo* afternoon at 44 °C in a wool blanket (+2)
is wrong by 3.

### The living world (doc 02 B13, population.json)

| weather | town | road and field | river |
|---|---|---|---|
| rain | people out ×0.4; stalls pull mats under eaves; children play in puddles | farmers keep working in drizzle; carts stop in downpour | fishers stay out in drizzle, go home in rain |
| downpour, storm, hail, dust | people out ×0.1–0.2; doors shut; shops open but no street trade | travellers shelter under trees and in road stations | boats tied up |
| *loo* | streets empty 12:00–16:00; shade scenarios fill | herds rest at water | bathers at the ghats |
| fog | lamps lit late; voices without faces | herdsmen call their cattle (sound only) | ferries wait |
| festivals | cancelled by a downpour; moved to the next clear evening | — | — |

### Hunting, fishing and money

- **Tracks:** the `mriga` skill reads tracks 50% further in fresh mud (after rain); dust storms
  erase tracks.
- **Animals:** in a *loo* noon, deer and nilgai gather at water holes (easy hunts, doc 04 hunting
  grounds); in fog you can get 30% closer before they notice you.
- **Fishing:** bites +30% in overcast and drizzle, −30% in the noon heat, none in full flood.
- **Crops and prices:** hail or a weak monsoon in a region raises grain prices there by 10–20% for
  the next season (doc 10 shops read a `harvest` counter per region) **[DESIGN]**.

### Jobs, events and Dharma

| event | when | Dharma |
|---|---|---|
| a cart stuck in the mud | wet roads | help: +2 |
| travellers caught by a dust storm | grishma | lead them to shelter: +3 |
| river crossing in a flood (doc 02) | flood level 0.7+ | carry a child across: +5; charge for help: −3 |
| a fire lit by lightning in a village | thunderstorm | put it out: +5 and standing |
| a cold widow at the roadside | hemanta night | give your blanket: +3 (`atithi` duty) |
| ferry job (*navika*) | flood 0.5–0.7 | pay ×2, current harder, capsizing possible |

## B9. Seasons change the world

| season | fields (terrain colour) | trees | rivers and water | animals and birds (sound and sight) | people |
|---|---|---|---|---|---|
| `vasanta` | golden barley, harvest | *palasha* red flowers; mango blossom | normal | koel calls, peacocks call before the rains | harvest work, spring festivals |
| `grishma` | bare brown, stubble | dry forests leafless **[ARCH]** | low, sand banks | cicadas; animals at water holes | rest at noon, sleep on roofs (mem) |
| `varsha` | bright green rice | full green | high, floods | **frogs** (the Rigveda frog hymn, RV 7.103, links their voice to the rains [EPIC]); peacocks dance | indoors work, mud, travellers fewer |
| `sharad` | green then golden rice | green | falling, clear | water birds return; jackals | harvest, festivals, armies march |
| `hemanta` | young barley, ploughed earth | dusty green | fog banks | sarus cranes and geese (winter visitors **[ARCH]** (mem)) | fires at dawn, shawls |
| `shishira` | green barley | some leaves fall | clear | birds of prey; quiet | winter rain, blankets |

**Build [DESIGN]:** each biome has **6 colour sets** for grass, crops and leaves (one per season) in a
small lookup texture; the terrain and vegetation shaders blend between two of them over the first
2 game days of a new season. The dry deciduous forest uses a **leaf-density** value (1.0 in varsha,
0.3 in grishma). NPC clothes follow the season (shawls in hemanta and shishira, doc 01 slots).

## B10. Rendering and phones

**[DESIGN]** We write our **own** small weather system in Unity 6 URP. Store assets exist
(Enviro 3, UniStorm, COZY, Easy Weather and others; their Unity 6 and phone support is unclear in
reviews (search extract)), but decision 3 (doc 07) forbids code in the public repository whose
licence forbids sharing it.

| part | PC | phone |
|---|---|---|
| sky | procedural sky, sun and moon discs, stars | same, half resolution |
| clouds | 2 layers of scrolling cloud textures with shadows on the ground | 1 layer, no cloud shadows |
| rain | GPU particles near the camera: **8,000** drops; splash decals | **1,500** drops; no splashes |
| wetness | one global value (0–1) darkens and adds shine to ground, walls, skin and cloth | same, no shine on cloth |
| puddles | from the flood mask + a noise texture | flood mask only |
| fog | URP height fog + a distance fog from `visibility_m` | distance fog only |
| dust storm | screen-space dust + 2 particle walls | screen tint + 1 particle wall |
| lightning | sky flash + light on the ground; respects the "screen flash reduction" option (doc 11 C14) | same |
| budget | weather ≤ **1.0 ms** a frame | weather ≤ **0.8 ms** |

---

# Part C — Audio

## C1. The audio engine

**[DESIGN]** Unity's **built-in audio** (AudioMixer, snapshots, AudioSource). Why not middleware:

- **Wwise** is free under a production budget of **USD 250,000**; **FMOD** is free for a small
  developer (under USD 200,000 a year in revenue, budget under USD 600,000) with a logo credit
  (search extract, vendor pages). Both are good, but their SDK files cannot sit in a public
  repository (decision 3). We keep the option for a later private build.
- Our needs (layers, snapshots, ducking, distance) fit Unity's mixer. A small `MusicDirector` and
  `AmbienceDirector` read data files.

| mixer group | children | notes |
|---|---|---|
| Master | Music, Dialogue, SFX, Ambience, UI | |
| Dialogue | Story, Street, Bards | story voices duck music −6 dB and ambience −4 dB |
| SFX | Weapons, Foley, Mounts, Battle | |
| Ambience | Bed, Spots, Weather | the bed is stereo; spots are 3D (one bird, one smith) |

| snapshot | when | change |
|---|---|---|
| indoors | inside a house or tent | rain and wind low-pass at 1.2 kHz, −8 dB |
| underwater | head under water | everything low-pass 600 Hz |
| *dhyana* | focus aim (doc 08) | pitch 0.7, low-pass 2 kHz, heartbeat |
| cutscene | story scene | street voices off |
| battle | battle days | ambience bed replaced by the battle bed (C7) |

| rule | PC | phone |
|---|---|---|
| real voices (sounds at once) | 64 | 32 |
| format: music, ambience beds | Vorbis, streamed | Vorbis, streamed |
| format: short effects | ADPCM, in memory | ADPCM |
| 3D sounds | mono | mono |
| audio memory | 160 MB | 60 MB |
| loudness | about −24 LUFS for the whole mix (console habit (mem)) | about −18 LUFS (mem) |

**Sound is slow on purpose [ARCH]:** sound travels **343 m/s**, so a conch 1 km away is heard
**2.9 s** late and thunder from a strike 3 km away comes 8.7 s after the flash. Far battle sounds
are delayed the same way.

## C2. Ambient sound per biome

Every biome of doc 04 has a **bed** (a loop of 2–4 minutes, stereo) for day and one for night, and
**spots** (one-shot 3D sounds placed around the listener every 3–20 s). Animals are the roster
animals (`roster.json`).

| biome | day bed | night bed | spots | season extra |
|---|---|---|---|---|
| `riverine_farmland` | wind in barley, far cattle bells, birds | crickets, jackals far off | koel, peacock, parrot flocks, a farmer calling oxen, a well's pulley | frogs in varsha; harvest songs in vasanta and sharad |
| `city` | crowd murmur, carts, hammers | dogs, watchmen's calls, a far flute | potter's wheel, smith, sellers' cries, a bard, a dice hall roar | festival drums; mourning after ch17 |
| `dry_grassland` | open wind, grasshoppers | wolves and jackals far | herds, herdsmen's whistles, kites | dust in grishma |
| `dry_deciduous_forest` | dry leaves, woodpeckers, langurs | owls, nightjars (mem) | peacock alarm, deer bark, wild boar | leaf crunch loud in grishma |
| `sal_forest` | deep rustle, many birds | insects thick, owls | sambar call, tiger roar (rare), monkey alarm | dripping leaves in varsha |
| `terai_grassland` | tall grass hiss, swamp birds | frogs, insects | wild elephant trumpets, rhino (rare), sarus cranes | geese in hemanta |
| `siwalik_foothills` | wind on ridges, water in gorges | cold wind, owl | leopard (rare), langur, eagle | streams loud in varsha |
| `aravalli_scrub` | dry wind on rock, partridges | jackals, nightjars | leopard (rare), goats and shepherds | — |
| `thar_margin` | dry wind, sand hiss | near silence, a far camel bell | blackbuck, vultures | dust storms |
| `ravines` | wind whistling in gullies, echo | jackals echo | robbers' whistles (a clue), kites | flash flood roar in varsha |
| `battlefield_plain` | open wind, water birds at pools | jackals, crows (after the war) | — | in ch13–17: the camp (C7) |
| `rocky_hills_valley` | valley echo, hot springs (mem) | owls | monkeys, peacocks | — |
| `coast`, `sea_coast` | waves, sea wind, gulls | waves | boats' ropes, sailors | squalls |
| `northwest_upland` | high wind, horse herds | cold wind | horse traders, eagles | frost crackle |

**Time blocks** follow doc 01's 12 slots of 2 hours. Dawn (04:00–06:00) has a **dawn chorus** and the
fire offering (*agnihotra*) chants in villages and the palace; dusk (17:00–19:00) has the evening
offering, cattle coming home and lamps.

## C3. Weather sounds

| kind | sound bank | details |
|---|---|---|
| rain, downpour | `amb_wx_rain`, `amb_wx_downpour` | the sound depends on what the rain hits within 15 m: thatch, leaves, river water, mud, tent cloth, a shield held up. 4 surfaces × 3 strengths. Indoors: low-passed (C1). |
| thunderstorm | `amb_wx_thunder` | near crack (< 1 km), roll (1–5 km), far rumble (> 5 km); delayed by distance ÷ 343 m/s |
| dust storm | `amb_wx_dust` | roaring wind, grit on cloth, banging shutters; hearing ×0.35 |
| *loo* | `amb_wx_loo` | dry hot gusts, cicadas loud |
| fog, frost | `amb_wx_fog`, `amb_wx_frost` | very quiet bed; far sounds sharper (hearing ×1.1); dripping |
| hail | `amb_wx_hail` | hard taps on roofs and shields |
| sea storm | `amb_wx_sea_storm` | surf, wind in rigging |

## C4. Footsteps by ground

Each terrain layer and each walkable mesh has a **surface tag**. Footstep sounds come in sets of
8–12 recordings per surface × walk / run / crouch × **barefoot / leather sandal** (most people of
the period went barefoot or wore simple sandals **[GUESS]**). RDR2 recorded "tens of thousands" of
footstep sounds; we start with about **1,500** (15 surfaces × 3 gaits × 2 feet × 8 = 720 for people,
plus mounts and wheels).

| surface | where | stealth noise × (on doc 08 noise rings) | wet version |
|---|---|---|---|
| dry earth, dust | roads, villages | 1.0 | becomes **mud** |
| mud | wet roads, river banks | 0.8 (soft) but **sucking sound** at a run | — |
| sand | river banks, Thar edge | 0.7 | wet sand |
| grass | pasture | 0.8 | wet grass 0.6 |
| dry leaves | dry forest in grishma and sharad | **1.6** (loud) | wet leaves 0.7 |
| gravel, rock | hills, ravines | 1.2 | — |
| reeds | river edge | 1.3 (rustle) | — |
| shallow water (< 0.4 m) | fords, ghats | 1.4 (splash) | — |
| deep water | swimming | 0.5 | — |
| mud-brick floor | houses | 0.6 | — |
| plaster and lime floor | palace halls | 0.8 (echo) | — |
| wooden planks | boats, the Hall of Maya | 1.2 (hollow) | — |
| ash | Khandava after ch6, pyres | 0.6 | — |
| straw | stables, camps | 0.9 | — |
| carpet, mats | palace rooms | 0.4 | — |

**Mounts and wheels:** hooves (walk, trot, canter, gallop) × the same surfaces; chariot wheels
rumble on earth, crunch on gravel, squelch in mud, and splash in fords; an axle creaks more as its
health drops (doc 09). Elephants: soft heavy thumps, felt more than heard (a low 40 Hz layer).

## C5. Music by chapter

### Instruments of the period

| allowed | basis |
|---|---|
| *vina* (an early harp-like string instrument; its shape in this age is uncertain) | **[EPIC]/[GUESS]** |
| *venu* (bamboo flute) | **[EPIC]** (mem) |
| *shankha* (conch), *dundubhi* (big war drum), *bheri* (kettle drum), *panava* and *anaka* (drums), *gomukha* (cow-horn trumpet) | **[EPIC]** the Gita's first chapter (1.13): conches, kettledrums, tabors, trumpets and cow-horns sound together (search extract of translations) |
| voices: Vedic chant (Sama-style), work songs, women's songs, hand claps, small bells | **[EPIC]/[GUESS]** |

**Not allowed [DESIGN]:** sitar, tabla, harmonium, shehnai, violin, modern strings in an "Indian"
style. They come centuries later (mem). A modern **low string and choir bed** is allowed under the
score for size, but the melody is always played by a period instrument or a voice. A music
historian must check the list before recording.

### The system **[DESIGN]**, after RDR2

- Each cue has **4 intensity layers**: 0 calm, 1 tension, 2 action, 3 climax. Each layer is made of
  **up to 6 stems** (RDR2 ended near 6). The `MusicDirector` moves between layers at the next bar.
- Cues may change **key** at a turn of feeling (RDR2's freedom from one key).
- **Exploration music** is sparse: a short phrase every 4–8 game hours, by biome and season, never
  over the top of ambience for long (RDR2 style). Most of the time the world is quiet.
- Mission cues come from the mission file (`play_music` with a cue id, later).
- **Size:** about **8 hours** of finished music (RDR2: about 60 composed, search extract).

### Chapter themes

| ch | chapter | mood | lead sound |
|---|---|---|---|
| 1 | The School of Arms | youth, discipline, hope | *venu* and the twang of bowstrings as rhythm |
| 2 | The Display of Arms | pride, crowd, rivalry | drums of the arena, crowd chant |
| 3 | The Teacher's Fee | first war, shame | marching drums, cow-horn |
| 4 | The House of Lac | secrecy, dread, fire | low drone, single *vina* notes, fire crackle |
| 5 | The Bride of Panchala | splendour, contest | festival drums, women's song |
| 6 | Khandavaprastha | destruction, guilt | roaring fire, Naga lament |
| 7 | The Hall of Maya | wonder, ambition | bright *vina*, bells, the wrestling drum of Girivraja |
| 8 | The Four Quarters | the road, the wide world | four variations of one tune, one per road (hills, east, south, west) |
| 9 | The Rajasuya | glory with a shadow | Vedic chant, conches, then silence at Shishupala's death |
| 10 | The Dice | fall, injustice | dice rattle as rhythm, a broken melody |
| 11 | The Forest Years | exile, nature, patience | flute and rain; long silences |
| 12 | The Hidden Year | disguise, tension | court music hiding a darker line |
| 13 | The Embassies | last hope | Krishna's flute motif, soft drums |
| 14 | The Ten Days of Bhishma | war, awe | the full battle orchestra of C7; Bhishma's low horn |
| 15 | The Wheel | grief, the young dying | the formation drum pattern; a child's song cut short |
| 16 | Karna and Shalya | fate, loyalty | the chapter 2 theme turned to a lament |
| 17 | The Night Raid | horror | no melody; heartbeat drums, fire |
| 18 | The Horse and the Sea | ashes, renewal | the chapter 1 flute, older and slower; waves |

## C6. Bards, drums and conches: our "radio"

GTA has radio stations in cars. We have **people who sing**. The idea **[DESIGN]**: when the hero
rides a chariot or a cart with a driver, sits at a camp fire, rows with boatmen, or passes a
festival, a **song cycle** plays — a live singer in the world, not a voice from nowhere. Between
songs the singer gives **news** (our DJ talk): the `chapter_news` lines of doc 02 B12. When Bhanu
(a *suta*, `p_bhanu`) drives, the player can ask him to sing.

| cycle (our station) | singer (roster type) | where you hear it | sound | pieces |
|---|---|---|---|---|
| Deeds of Kings | `a_bard` (*suta*) | chariots with a *sarathi*, palace courts, camp fires | voice and *vina*; genealogies and heroic tales | 16 |
| Praise of the Court | `s_herald` (*magadha* singer) | palace, arrival of kings | voice, bells, drum | 10 |
| Cowherds' Flute | `s_gopa` | pastures, Mathura, Kurujangala | *venu*, cattle bells | 12 |
| Boatmen's Songs | `s_navika` | ferries and river boats | call-and-answer with the oar stroke | 10 |
| Women's Songs | `a_farmwoman`, `a_townswoman` | wells, grinding stones, festivals | voices, clapping | 12 |
| Chants of the Fire | `a_priest`, `a_brahmin_student` | ashramas, dawn and dusk, tirthas | Vedic chant | 8 |
| March of the Army | `s_drummer` | army roads from ch13; camps | drums, conches, cow-horns | 8 |
| Hill Musicians | `a_gandharva` | Himavat foothills | strange flute and voice | 6 |
| **News of the Realm** (talk) | `s_herald`, `a_mendicant`, `a_drinker` | squares, sura houses | spoken news and gossip, changes each chapter | 5 a chapter per kingdom |

**Total:** 82 songs (GTA V: about 240), each 1.5–3 minutes, recorded in English and Hindi
(story words) or in Sanskrit-sounding wordless singing (most songs). The 50 **verses**
(collectibles, doc 02 B4.4) are a 10th cycle the player can play from the journal (doc 11).
The wanderer `o_w_singing_suta` gives the first cycle in chapter 2.

**Drums and conches are also signals** (doc 02 B6, doc 11): the gate drum at closing time, the
conch alarm (300 m), the dawn and dusk conches of the camp. They are **never** music only: each
signal has its own rhythm and a caption.

## C7. Battle sound

Doc 08 shows a battle of thousands with a few hundred real fighters near the hero. The sound does the
same:

| layer | distance | how |
|---|---|---|
| **near** | 0–40 m | full 3D one-shots: blades, arrows, horses, screams, chariot wheels; max 24 voices (phone 12) |
| **middle** | 40–300 m | 8 "cluster" emitters placed at the fighting groups; each plays a mixed loop by group type (foot, chariots, elephants) |
| **far** | 300 m + | a stereo **battle bed** that follows the size of the army section (doc 08) and the dust |
| **signals** | any | conches, drums, standard-bearers' calls, delayed by distance |

**The dawn roll call [EPIC]:** the Gita's first chapter names the conches: Krishna's
**Panchajanya**, Arjuna's **Devadatta**, Bhima's **Paundra** (search extract); other names follow
in the next verses (mem). On battle days the mission opens with the **conch roll** of the great
warriors (doc 08 C13, step 2); each named conch has its **own recorded sound** (pitch and length)
so a player learns to hear who is near. Sunset ends the day with the conch (doc 08).

**Rules:** drummers and conch blowers are protected people (doc 08); if your side's drummer dies
the side loses its signals (orders reach your unit late). Elephants and horses react to conches
(courage, doc 09).

## C8. Voice acting plan (English and Hindi)

| item | plan |
|---|---|
| languages | **English and Hindi at launch, both voiced** (doc 11). Players choose voice and subtitle language separately. Text later: Tamil, Telugu, Bengali, Marathi (subtitles only). |
| lines | about **23,000 per language** (doc 02 B12): story about 15,000, hero 3,000, street 5,000 → **46,000 recordings** |
| hours of speech | about 3 s a line → **19 hours per language** |
| studio time **[GUESS]** | story 50 lines an hour, street 120 lines an hour → about **350 studio hours** per language |
| actors | 3 heroes, about 60 story characters with real casting, 77 ambient voice types (40 townsfolk, 12 guards, 10 traders, 15 rare: doc 02). Hindi and English are **different actors** (each speaks his own language naturally). |
| Hindi style | plain spoken Hindi with Sanskrit names and words where they exist (*raja*, *sena*, *agya*), avoiding later Persian court words (*badshah*, *fauj*, *hukum*): **[DESIGN]** a style guide with 300 words. Elders and priests use more Sanskrit; townsfolk speak simply. |
| English style | simple modern English; Sanskrit names kept; no "thee" and "thou" |
| recording order | 1) text only, test with players → 2) scratch voices made by text-to-speech for timing → 3) story voices (English and Hindi together, from one script) → 4) street lines → 5) bards and songs |
| line ids | `vo_<speaker>_<mission or bank>_<nnnn>_<lang>.ogg`, the same key as the `text` object in mission files |
| technical | 48 kHz, 24-bit WAV masters; game files Vorbis mono 48 kbps for story, 32 kbps for street; normalised to the dialogue loudness |
| install size | 19 hours × 48 kbps ≈ **410 MB** per language for story-quality speech; on phones only **one voice language** is installed; the other downloads on request |
| captions | always available, with speaker name and sound captions (doc 11 C14) |
| face capture | heroes and the 20 main characters: phone face capture (ARKit 52 shapes, doc 01) in **English**; Hindi lines use the lip-sync tool (C9) for the mouth and keep the captured brows and eyes |

**Where audio files live:** recordings belong to actors and may not be shared freely. They stay out
of the public repository (decision 3); the repository holds the script text, line ids and lip-sync
data only.

## C9. The lip-sync tool (doc 01)

**Tool:** **Rhubarb Lip Sync** (MIT; doc 01 3.3). It reads a WAV and writes mouth shapes **A–F, plus
G, H and X** over time. It runs on Linux, so it runs in our GitHub workflow. It has a speech
recogniser for English and (mem) a **phonetic** mode that does not depend on the language, which we
use for Hindi. To check on the first Hindi line.

| Rhubarb shape | mouth | face shapes we drive (MPFB2, ARKit names, doc 01) |
|---|---|---|
| X | rest | all 0 |
| A | closed (P, B, M) | `mouthClose` 1, `mouthPressLeft/Right` 0.3 |
| B | slightly open, teeth (K, S, T, many consonants) | `jawOpen` 0.15, `mouthStretchLeft/Right` 0.2 |
| C | open (E, ae) | `jawOpen` 0.35, `mouthSmileLeft/Right` 0.15 |
| D | wide open (A) | `jawOpen` 0.65 |
| E | rounded (O) | `jawOpen` 0.3, `mouthFunnel` 0.5 |
| F | puckered (U, W) | `mouthPucker` 0.8 |
| G | F, V (teeth on lip) | `mouthRollLower` 0.6, `jawOpen` 0.1 |
| H | L (tongue up) | `jawOpen` 0.25, `tongueOut` 0.1 |

**Flow [DESIGN]:**

1. A recorded line lands in private storage with its id.
2. The workflow job `lipsync` (matrix: one job per chapter and language) downloads the WAV, runs
   `rhubarb -f json -d <line>.txt <line>.wav` (the text file helps the English recogniser) (English) or the phonetic mode (Hindi), and writes
   `game/voice/visemes/<lang>/<line id>.json` (small text, safe for the public repository).
3. In Unity, a `LipSyncPlayer` reads the JSON and blends the face shapes with 60 ms ease in and out.
   Street people use only `jawOpen`, `mouthClose`, `mouthFunnel`, `mouthPucker` and blinks
   (doc 01: phones get jaw, blink and Rhubarb shapes).
4. Later: NVIDIA Audio2Face (SDK MIT, weights under NVIDIA's own model licence; needs an NVIDIA GPU)
   for the main story scenes on a rented GPU (doc 01).

**Cost:** about 1–3 seconds of runner time per line (mem) → 46,000 lines ≈ 25–40 runner hours,
split over 36 parallel jobs (18 chapters × 2 languages) ≈ **1 hour** of wall time.

## C10. Jobs for the GitHub workflow

| job | what | when |
|---|---|---|
| `test_weather` | `python tests/test_weather.py` | every push (with the other data tests) |
| `lipsync` | C9, matrix by chapter × language | when line files change |
| `audio_lint` | checks every `vo_` id in the mission files has a line in both languages' scripts; loudness of uploaded files within ±2 LU; no file over 30 s | when audio changes |
| `season_tints` | builds the 6 season colour sets per biome (B9) | when biome colours change |

## Build order

1. **Clock and sky** (B1): sun, moon, stars, day length by season. Test in the Hastinapura tile.
2. **Weather kinds** (B3) with rain, fog and dust on PC and phone; measure the 1.0 / 0.8 ms budget.
3. **Region picking and blending** (B5); save and load.
4. **Effects on play** (B8): wind and arrows, stealth, mud, warmth.
5. **Flood levels** (B6) with the flood mask from the tile builder; ferries and fords.
6. **Ambience** (C2, C3) and **footsteps** (C4).
7. **Music director** (C5) with one chapter; then the bards (C6).
8. **Voice**: text → scratch voices → English and Hindi story → lip sync (C8, C9).

## Open questions

1. **Days per season:** is 8 game days (6.4 real hours) right? Test with players; the option of
   4 / 8 / 16 days stays.
2. **War season:** the books disagree (Kartika, Margashirsha, Pushya). Check the Bhishma Parva and
   the Udyoga Parva directly for any month or star named (we only had blog extracts).
3. **The *vina* of this age:** what did it look and sound like? Ask a music historian before
   recording.
4. **Rhubarb's phonetic mode** for Hindi: check that it exists in the current release and how good
   it looks on one Hindi line.
5. **Voice licences:** can scratch text-to-speech voices be used in the public repository? Each
   voice model has its own licence; check before use.
6. **Indra's pole festival:** in which season does the epic or later custom place it? (We assume
   late varsha or sharad.)
7. **Is the flood too strong?** In our test the Ganga ferries shut for about 1 day in 8 of the rains.
   Fine for free roam; missions that need a ferry must check the level or force it.
8. **Wwise or FMOD later?** Only if the project gets a private build; the public repository stays on
   Unity audio.

## Sources

GTA V, RDR2 and GTA VI weather:
- [Weather — gta.wiki (search extract)](https://gta.wiki/w/Weather)
- [Weather — Grand Theft Wiki (search extract)](https://www.grandtheftwiki.com/Weather)
- [Rain — Grand Theft Wiki (search extract)](https://www.grandtheftwiki.com/Rain)
- [Umbrellas mod for GTA V — gta5-mods.com (search extract)](https://www.gta5-mods.com/scripts/umbrellas)
- [RDR2 temperature: keep warm and cool — GameRevolution (search extract)](https://www.gamerevolution.com/guides/449519-red-dead-redemption-2-temperature-keep-warm-and-cool)
- [RDR2 changing clothes — Gamepressure (search extract)](https://www.gamepressure.com/red-dead-redemption-2/changing-clothes-why-do-it/zeb7b3)
- [Cold weather clothing — rdr2.org forum (search extract)](https://rdr2.org/forums/topic/3422-cold-weather-clothing)
- [RDR2 changing seasons mod — TheGamer (search extract)](https://www.thegamer.com/red-dead-redemption-2-changing-seasons-mod/)
- [Exclusive: GTA VI features tropical storms and hurricanes — Game Informer (search extract)](https://gameinformer.com/exclusive/2026/09/28/exclusive-grand-theft-auto-vi-features-tropical-storms-and-hurricanes)
- [GTA 6's weather is re-engineered from RDR2 — GamesRadar (search extract)](https://www.gamesradar.com/games/grand-theft-auto/gta-6s-weather-is-completely-re-engineered-from-red-dead-redemption-2-and-it-has-hurricanes-rainbows-proper-cloud-formations-and-more/)
- [New GTA 6 screenshots show dynamic weather — Notebookcheck (search extract)](https://www.notebookcheck.net/New-GTA-6-screenshots-show-dynamic-weather-on-Leonida-map-impacting-gameplay.1451748.0.html)
- [GTA 6 dynamic persistent weather — TweakTown (search extract)](https://www.tweaktown.com/news/114724/gta-6s-dynamic-persistent-weather-exposed-in-new-first-look-from-the-weather-channel/index.html)
- [Storm chaser Reed Timmer rates GTA 6's hurricanes — GGRecon (search extract)](https://www.ggrecon.com/articles/gta-6-storm-chaser-reed-timmer-hurricanes/)
- [GTA 6 dynamic weather — Dexerto wiki (search extract)](https://www.dexerto.com/wikis/gta-6/dynamic-weather/)
- [Dynamic weather will make GTA 6 feel more alive — Gfinity (search extract)](https://www.gfinityesports.com/article/dynamic-weather-will-make-gta-6-feel-more-alive-than-a-big-map-ever-could)

Music, radio and sound in Rockstar games:
- [Inside the Grand Theft Auto V soundtrack — Rolling Stone (search extract)](https://www.rollingstone.com/music/music-news/inside-the-grand-theft-auto-v-soundtrack-75495/)
- [GTA V soundtrack to feature 240 licensed songs, 15 radio stations — GameSpot (search extract)](https://www.gamespot.com/articles/gta-v-soundtrack-to-feature-240-licensed-songs-15-radio-stations/1100-6413812/)
- [Music of Grand Theft Auto V — Wikipedia (search extract)](https://en.wikipedia.org/wiki/Music_of_Grand_Theft_Auto_V)
- [Music of Red Dead Redemption 2 — Wikipedia (search extract)](https://en.wikipedia.org/wiki/Music_of_Red_Dead_Redemption_2)
- [The music of Red Dead Redemption 2 — Yahoo News (search extract)](https://news.yahoo.com/music-red-dead-redemption-2-050000775.html)
- [Woody Jackson and Vox Studios: Red Dead Redemption 2 — Mix (search extract)](https://www.mixonline.com/recording/woody-jackson-and-vox-studios-red-dead-redemption-2)
- [GTA 6 soundtrack, songs and radio — Red Bull (search extract)](https://www.redbull.com/gb-en/gta-6-soundtrack-songs-music-radio)
- [GTA 6 will have the franchise's largest radio — Shacknews (search extract)](https://shacknews.com/article/150944/gta-6-radio-stations)
- [GTA 6 radio stations — op.gg (search extract)](https://op.gg/gta6/radio)
- [Why Rockstar's open worlds feel so real — Talkandroid (search extract)](https://www.talkandroid.com/526172-why-rockstars-open-worlds-feel-so-real-according-to-a-gta-and-rdr2-developer/)
- [How Red Dead Redemption 2's horses were made — Inkl (search extract)](https://www.inkl.com/news/all-the-pretty-horses-how-red-dead-redemption-2-s-majestic-steeds-were-made)
- [Red Dead Redemption: interview with audio director Jeffrey Whitcher — Designing Sound (search extract)](https://designingsound.org/2010/08/20/red-dead-redemption-exclusive-interview-with-audio-director-jeffrey-whitcher/)

Voices, lip sync and languages:
- [Ghost of Tsushima Director's Cut Japanese lip sync — Push Square (search extract)](https://www.pushsquare.com/news/2021/07/ghost_of_tsushima_dev_explains_why_japanese_lip_sync_is_a_ps5_exclusive_feature_in_directors_cut)
- [Ghost of Tsushima Director's Cut has lip syncing — GamesRadar (search extract)](https://www.gamesradar.com/ghost-of-tsushima-directors-cut-has-lip-syncing-thanks-to-ps5s-super-fast-ssd)
- [Raji: An Ancient Epic Enhanced Edition adds Hindi voiceovers — GamingBolt (search extract)](https://gamingbolt.com/raji-an-ancient-epic-enhanced-edition-adds-hindi-voiceovers-and-brand-new-gameplay-modes)
- [Raji: An Ancient Epic — PlayStation Store (search extract)](https://store.playstation.com/concept/10000875)
- [Indian gamers demand Hindi dubbing in games — change.org (search extract)](https://www.change.org/p/indian-gamers-demand-hindi-dubbing-in-games-not-just-subtitles)
- [Indic languages displayed incorrectly in TextMeshPro — Unity Issue Tracker (search extract)](https://issuetracker.unity3d.com/issues/indic-languages-are-displayed-incorrectly-when-using-textmeshpro-or-legacy-text)
- [Rhubarb Lip Sync (mirror with README) — GitHub](https://github.com/meshonline/rhubarb-lip-sync) (via doc 01)
- [NVIDIA open-sources Audio2Face — NVIDIA (via doc 01)](https://developer.nvidia.com/blog/nvidia-open-sources-audio2face-animation-model)

Audio and weather tools:
- [Wwise pricing for games — Audiokinetic (search extract)](https://audiokinetic.com/pricing/for-games)
- [Free Wwise Indie License — Audiokinetic (search extract)](https://www.audiokinetic.com/en/blog/free-wwise-indie-license)
- [FMOD licensing — FMOD (search extract)](https://fmod.com/licensing)
- [Enviro 3 volumetric clouds and weather — 80.lv (search extract)](https://80.lv/articles/enviro-3-a-robust-volumetric-clouds-and-weather-system-for-unity)
- [UniStorm — Unity Asset Store (search extract)](https://assetstore.unity.com/packages/tools/particles-effects/unistorm-dynamic-modular-weather-2714)
- [COZY: Stylized Weather 3 — Unity Asset Store (search extract)](https://marketplace.unity.com/packages/tools/utilities/cozy-stylized-weather-3-271742)

Seasons and climate of north India:
- [Ritu (season) — Wikipedia (search extract)](https://en.wikipedia.org/wiki/Ritu_(season))
- [Varsha (season) — Wikipedia (search extract)](https://en.wikipedia.org/wiki/Varsha_(season))
- [Hemanta (season) — Wikipedia (search extract)](https://en.wikipedia.org/wiki/Hemanta_(season))
- [Seasons: tropical timings — Drik Panchang (search extract)](https://www.drikpanchang.com/seasons/season-tropical-timings.html?lang=en&year=2026)
- [Climate of Delhi — Wikipedia (search extract)](https://en.wikipedia.org/wiki/Climate_of_Delhi)
- [IMD New Delhi press release, monsoon withdrawal 23 September 2026 (search extract)](https://mausam.imd.gov.in/newdelhi/archive/2026-09-23/press_release_en.pdf)
- [Fog trends in India and western disturbances — Smith et al. 2022, International Journal of Climatology (search extract)](https://eprints.whiterose.ac.uk/189998/7/Intl%20Journal%20of%20Climatology%20-%202022%20-%20Smith%20-%20Fog%20trends%20in%20India%20%20Relationships%20to%20fog%20type%20and%20western%20disturbances.pdf)
- [Western disturbance — Wikipedia (search extract)](https://en.wikipedia.org/wiki/Western_disturbance)
- [Heatwave sweeps north India — Business Standard (search extract)](https://www.business-standard.com/article/pti-stories/heatwave-sweeps-north-india-115052001373_1.html)
- [More dust storms hit northern India — Al Jazeera (search extract)](https://www.aljazeera.com/amp/news/2018/5/8/more-dust-storms-hit-northern-india)

The epic and the Vedic texts:
- [Bhagavad Gita 1.15 with commentary — holy-bhagavad-gita.org (search extract)](https://www.holy-bhagavad-gita.org/chapter/1/verse/15)
- [Bhagavad Gita 1.15 — Vedabase (search extract)](https://vedabase.io/en/library/bg/1/15/)
- [Rigveda 7.103, the frog hymn — University of Michigan course page (search extract)](https://public.websites.umich.edu/~pehook/250w97.RV.7.103.html)
- [Kurukshetra War — Wikipedia (search extract)](https://en.wikipedia.org/wiki/Kurukshetra_War)
- [Bhishma Ashtami — Wikipedia (search extract)](https://en.wikipedia.org/wiki/Bhishma_Ashtami)
- [Date of the Mahabharata War — VIF India (search extract)](https://vifindia.org/sites/default/files/Date%20of%20the%20Mahabharata%20War.pdf)
- Our notes: [`docs/research/geo.txt`](../research/geo.txt) (rivers, the Sarasvati drying), [`docs/research/society.txt`](../research/society.txt) (sutas, drummers and conch blowers in the war rules), [`docs/research/story.txt`](../research/story.txt) (chapters, exile years)
