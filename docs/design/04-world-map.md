# 04 · World map: how Rockstar builds big maps, and our map of the Mahabharata world

**Game:** Maharathi — Path of Dharma (working title)
**Topic:** how big the maps of GTA V, Red Dead Redemption 2 and GTA VI are, how Rockstar fills
them, and the plan for our own open world: size, regions, cities, rivers, roads, what opens in
which chapter, things to do in each region, and how we build the land in tiles on GitHub Actions.

**Files that go with this document:**

| file | what it is |
|---|---|
| [`game/world/regions.json`](../../game/world/regions.json) | the map plan as data: map size and origin, 26 regions with their places and activity counts, 304 tiles, rivers, roads and map gates |
| [`docs/research/geo.txt`](../research/geo.txt) | kingdoms, capitals, rivers and real coordinates (our research notes) |
| [`docs/design/02-missions-and-progress.md`](02-missions-and-progress.md) | chapters, jobs, activities and "B10 Opening the map" (this document follows it) |
| [`design/gen_boards.py`](../../design/gen_boards.py) | the 18 chapters, organisations and jobs (names and numbers are the same here) |
| [`pipeline/city.py`](../../pipeline/city.py) | the city generator that the tile builder will call |

## How to read this document

| tag | meaning |
|---|---|
| **[GTA]** | how a Rockstar game does it. Fact, from the sources at the end. Rockstar rarely gives numbers, so many are fan measurements. |
| **[EPIC]** | from the Mahabharata (through our notes in `docs/research/`). **(mem)** means the notes marked it as remembered, not checked. |
| **[ARCH]** | archaeology. **[LATER]**: from books written centuries after the story's period. |
| **[REAL]** | real geography of today, from the sources. |
| **[GUESS]** | a reasonable guess, not proven. |
| **[DESIGN]** | our own decision for the game. |

**A note on the sources.** Many pages could not be opened from this session (the network blocks
them): gamesradar.com, dexerto.com, gamingbolt.com, docs.github.com, and as before
en.wikipedia.org, wisdomlib.org and sacred-texts.com. For those, only the search-result text was
used. Where sources disagree, this document gives the range and says so.

---

# Part A — How Rockstar does it

## A1. How big are the maps?

| game | area | what is official | facts and doubts |
|---|---|---|---|
| GTA V (Los Santos + Blaine County) | about **76 km²** (29 sq mi) is the number most sites give | not official | **[GTA]** Sites disagree: about 76 km² "including water", "about 80 km²", and also 127 km² "land" (that page's own unit change does not add up). We use **about 76–80 km²**. |
| Red Dead Redemption 2 | about **75 km²** (29 sq mi) | not official | **[GTA]** Fan estimate. Some pages say "75 square miles", but that looks like km² written as miles. One timed ride across the map on horseback took **about 16 minutes**. |
| GTA VI (state of Leonida) | no number from Rockstar | ratios only | **[GTA]** Rockstar people said: about **twice GTA V**; about **three times RDR2's playable area**; and (Aaron Garbut, to Edge magazine, October 2026) the land is **nearly as big as GTA IV, GTA V and RDR2 together**. One site calls that last claim weak. A fan estimate is 118–132 sq mi (about 305–340 km², our conversion). The ratio and the fan estimate do not agree: twice GTA V would be about 150–160 km² (our calculation). |

**What we learn:** Rockstar's maps are not huge in km². They feel big because they are full and
because travel takes time. RDR2 is about as big as GTA V, but horses are slow, so it feels bigger.
**Size should be planned by travel time, not by km².**

## A2. How Rockstar compresses a real place

**[GTA]**
- Real Los Angeles (the city alone) is about **1,305 km²**. The whole GTA V map is roughly a
  tenth of that, and Los Santos itself is only part of the map.
- A New Yorker article (2013) says the map's "contents are condensed": real landmarks are kept
  but placed in odd new arrangements, neighbourhoods get new names (Hollywood becomes Vinewood,
  Venice becomes Vespucci), and "the repetitive, nondescript swathes" of the real city "have
  simply been deleted".
- Art director Aaron Garbut: the key is **not to rebuild the real thing 1:1** but to play with it,
  because "the popular perception isn't the real city". He also said they start with a world they
  think is fun and include as many interesting places as possible, and that **the map shapes the
  missions** (missions change the map only when needed).
- The team did more than a hundred days of research in Los Angeles, with thousands of photos and
  many hours of video.

**What we learn:** keep the places people know from the story (Hastinapura, Indraprastha,
Kurukshetra, Kampilya, Dwaraka), keep their **direction** from each other, and **delete the empty
plain between them**.

## A3. Regions

| game | regions | facts |
|---|---|---|
| GTA V | one big city (Los Santos) in the south, a county of desert, hills and small towns (Blaine County) in the north, one mountain | **[GTA]** |
| RDR2 | 5 states, each split into 2–4 named regions: Ambarino (Grizzlies East, Grizzlies West), New Hanover (Heartlands, Cumberland Forest, Roanoke Ridge), Lemoyne (Scarlett Meadows, Bayou Nwa, Bluewater Marsh), West Elizabeth (Tall Trees, Great Plains, Big Valley), New Austin (Cholla Springs, Gaptooth Ridge, Hennigan's Stead, Rio Bravo) | **[GTA]** Each region has its own landscape, animals and towns. |
| GTA VI | 6 regions named by Rockstar: Vice City, Leonida Keys, Grassrivers, Port Gellhorn, Ambrosia, Mount Kalaga National Park | **[GTA]** Exact borders not published. County names in some guides come from leaks. |

**What we learn:** about **15–25 named regions** on one map, each with **one clear look**
(swamp, plains, mountains, city), and one big city plus several small towns.

## A4. Interiors

| game | enterable buildings | facts |
|---|---|---|
| GTA V | about 40 to about 100, depending on how fans count | **[GTA]** Mostly shops and services you use: gun shops, clothes, barbers, tattoo, car tuning, small stores to rob. Many others open only in missions. |
| GTA VI | **1,563 of 5,588 buildings (about 28 %)** | **[GTA]** A fan count after release (November 2026), not official. Garbut told Edge the game has "an order of magnitude more interiors" than Rockstar's earlier games. |

**What we learn:** players now expect to go into many buildings. The only way a small team can do
that is with **modular interiors** (a few room kits, filled by rules), plus a small number of
hand-made story interiors.

## A5. How full is the map? (activities per km²)

**[GTA]** Counts in GTA V (from guides; see also doc 02, A3):

| content | number |
|---|---|
| story missions | 69 |
| Strangers and Freaks missions | 58 |
| random events | 57–60 |
| hobbies and pastimes | 59–61 |
| spaceship parts / letter scraps | 50 / 50 |
| stunt jumps / "under the bridge" flights / knife flights | 50 / 50 / 15 |

That is about **460 things** on about 76 km², so roughly **6 things per km²** (our rough count;
missions are not all separate places, and shops, gangs and wildlife are not counted).

**[GTA]** RDR2 adds many collectibles found in the wild: 30 dinosaur bones, 20 dreamcatchers,
10 rock carvings, 144 cigarette cards (in packs from shops, not on the map).
**[GTA]** For GTA VI, magazines list about ten pastimes (base jumping, billiards, gyms, kayaking,
mini golf, scuba diving, street and off-road racing, zoos, airboats, jet skis). Which of these
Rockstar really confirmed is disputed; hunting, fishing, kayaking and off-road trails in Mount
Kalaga are the safest.

**What we learn:** wild land needs **small things everywhere** (animals, plants, finds), and towns
need **dense things** (shops, jobs, people).

## A6. How the map opens

**[GTA]**
- GTA San Andreas: cities closed at the start (bridges "broken by an earthquake"); crossing early
  gives an instant wanted level. (Doc 02, A10.)
- GTA V: almost the whole map is open early.
- RDR2: **New Austin is closed until the epilogue**. Older guides say that after chapter 2
  everything is open except Blackwater and New Austin. RDR2 also has a separate island, Guarma,
  that you visit only in one chapter (doc 02, A1).

**What we learn:** open most of the map in the first third of the story, keep **one or two
places back for the end**, and use **separate small maps** for far-away places (like Guarma).

## A7. Lessons for us

1. Plan size by **travel time**: about 15–20 minutes edge to edge on the fastest normal transport.
2. **Compress** the real land: keep famous places and their directions, delete empty plain.
3. One look per region, 20–25 regions.
4. Big city + a few smaller cities + many villages.
5. Hand-made story interiors + many **modular** interiors.
6. About **5–6 things to do per km²** on average, with dense towns and "small finds" in the wild.
7. Open the map with the story, keep the last place (Dwaraka) for the end.
8. Far kingdoms as **separate small maps** reached by a journey.

---

# Part B — Our map

## B1. Real land and game land

**[REAL]** The story's heartland (Kurukshetra, Hastinapura, Indraprastha, Panchala, Matsya,
Mathura) fits in a box of roughly **340 km × 370 km** (longitude 76–79.5 E, latitude 27.2–30.6 N;
our calculation from the coordinates in `geo.txt`). The Ganga–Yamuna Doab alone is about 800 km
long and 100 km wide. Far places are much further: Dwaraka is about 1,050 km from Mathura and
Girivraja about 865 km from Hastinapura (`story.txt`).

**[DESIGN]** We cannot put all of India on one map. So:

- **The heartland** is one continuous map of **16 km × 16 km = 256 km²**. Real land is compressed
  about **1:22 to 1:33** between cities (table below). Directions stay true (Kurukshetra is
  north-west of Hastinapura, Kampilya south-east, and so on).
- **Three far realms** are small separate maps of **4 km × 4 km** each (48 km²): **Magadha**
  (Girivraja), **Anarta** (Dwaraka and the sea), **Gandhara** (Takshashila and Shakala). The
  player reaches them by a **journey** through a map gate at the edge of the heartland (a travel
  scene with road events, and game days pass). This is the RDR2 Guarma idea.
- **Total: 304 km²**, built from **304 tiles of 1 km × 1 km**.

| route | real straight line (km) | game straight line (km) | compression | by chariot on the road (min) |
|---|---|---|---|---|
| Hastinapura – Indraprastha | 97 | 4.3 | 1:22 | 8 |
| Hastinapura – Varanavata | 57 | 1.7 | 1:33 | 3 |
| Hastinapura – Kurukshetra | 145 | 6.1 | 1:24 | 11 |
| Hastinapura – Ahichchhatra | 141 | 4.8 | 1:29 | 9 |
| Hastinapura – Kampilya | 212 | 7.6 | 1:28 | 14 |
| Indraprastha – Mathura | 131 | 4.9 | 1:27 | 9 |
| Indraprastha – Viratanagara | 166 | 6.1 | 1:27 | 11 |
| Hastinapura – Viratanagara | 261 | 10.3 | 1:25 | 19 |

Real distances: our calculation from the coordinates in `geo.txt` (great-circle). Game times:
road length = 1.2 × straight line, chariot 40 km/h **[DESIGN]**.

## B2. Why 256 km² (and not less)

| | area | crossing time |
|---|---|---|
| GTA V | about 76–80 km² | fast cars |
| RDR2 | about 75 km² | about 16 min across on horseback **[GTA]** |
| GTA VI | about 150–340 km² (ratio vs fan estimate) | fast cars, boats |
| **ours: heartland** | **256 km²** | **16 km edge to edge: about 19 min at a gallop (50 km/h); by chariot 24 min in a straight line, about 29 min on roads (road = 1.2 × straight line)** |
| **ours: all** | **304 km²** | far realms by journey |

**[DESIGN]** Our fastest transport (horse, chariot) is slower than a car, like RDR2. A 16 km map
gives about the same crossing time as RDR2. A smaller map (say 8 km) would make Hastinapura and
Indraprastha only 2 km apart, which feels wrong for two kingdoms.

**The risk** is an empty map. We answer it with: hand-placed content per region (B9), procedural
"small finds" in every tile (B10), and **building in three rings** (C8) so that the first ring
is full before the second starts. If the map still feels empty in tests, we can shrink the far
edges (foothills, ravines, terai) without moving any city: their tiles are separate.

## B3. The map at a glance

North is up. One cell = one 1 km tile. `##` = city tile. Capital letters = kingdoms and
towns, small letters = wild land. Far realms are on the right; they are separate maps.

```
       0  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15     18 19 20 21
 y15  TG TG TG ^^ ^^ ^^ ^^ ^^ ^^ GD GD GD te te te te     MG MG MG MG
 y14  TG TG TG ^^ ^^ ^^ ^^ ^^ ^^ GD GD GD te te te te     MG ## ## MG   Magadha
 y13  sb sb KK KK KK kj kj kj hf hf nf nf NP NP NP NP     MG ## ## MG   (Girivraja)
 y12  sb sb KK KK KK kj kj kj hf hf nf nf NP NP NP NP     MG MG MG MG
 y11  sb sb KK KK KK kj kj kj hf hf nf nf NP NP NP NP
 y10  km km km dt dt kh kh VA HA HA hd hd NP NP NP NP
 y 9  km km km dt dt kh kh VA ## ## hd hd NP ## ## NP     DW DW DW DW
 y 8  km km km dt dt kh kh VA ## ## hd hd NP ## ## NP     ## ## DW DW   Anarta
 y 7  km km km dt dt ## IP dv dv dv hd hd NP NP NP NP     ## ## DW DW   (Dwaraka)
 y 6  mh mh mh mh mh ## IP dv dv dv hd hd NP NP NP NP     DW DW DW DW
 y 5  mh mh mh mh mh IP IP dv dv dv SP SP SP SP SP SP
 y 4  mh mh mh mh mh IP IP dv dv dv SP SP SP SP SP SP
 y 3  MT MT MT MT MT MA MA MA MA MA SP SP ## ## SP SP     GN GN GN GN
 y 2  MT ## ## MT MT MA ## ## MA MA SP SP ## ## SP SP     GN ## GN GN   Gandhara
 y 1  MT ## ## MT MT MA MA MA MA MA SP SP SP SP SP SP     GN GN GN GN
 y 0  MT MT MT MT MT MA MA MA MA MA rv rv rv rv rv rv     GN GN GN GN
```

`TG` Trigarta hills · `^^` foothills of Himavat · `GD` Gangadvara · `te` terai · `sb` Sarasvati
banks · `KK` Kurukshetra · `kj` Kurujangala · `hf` Kuru hunting forest · `nf` Nishada forest ·
`NP` North Panchala · `km` Kamyaka · `dt` Dvaita · `kh` Khandava · `VA` Varanavata · `HA`
Hastinapura · `hd` Hidimba's forest · `IP` Indraprastha · `dv` Doab villages · `mh` Matsya hills ·
`SP` South Panchala · `MT` Matsya · `MA` Surasena (Mathura) · `rv` Charmanvati ravines ·
`MG` Magadha · `DW` Anarta (Dwaraka) · `GN` Gandhara.

A tile belongs to the region that holds its **centre point**. Region borders (in `regions.json`,
`bbox_km`) are gameplay borders and may cut through a tile.

**Rivers** (polylines in `regions.json` → `features.rivers`):
- **Ganga** comes out of the hills at Gangadvara (top centre), runs south just east of
  Hastinapura, then south-east past Kampilya and leaves the map in the east. **[EPIC]**
  Hastinapura and Kampilya are on the Ganga.
- **Yamuna** comes out of the hills further west, runs south past Khandava and Indraprastha (on
  its west bank) to Mathura, and leaves the map in the south. **[EPIC]**
- **Sarasvati** runs south-west and **sinks into the sand at Vinashana** **[EPIC] (mem)**;
  **Drishadvati** runs south of it. Kurukshetra lies between them **[EPIC]**. The **Hiranvati**
  is a stream inside the field (the camp river of the Udyoga Parva) **[EPIC]**.
- **Ramganga** (North Panchala), **Hindon** and **Krishni** (Varanavata), **Banganga** (Matsya,
  `geo.txt`), **Charmanvati** (south edge; "South Panchala's southern limit" **[EPIC] (mem)**).

## B4. Regions

26 regions (23 in the heartland, 3 far realms). Full data in `regions.json`.

| id | region | area km² | opens (ch) | biome | main places |
|---|---|---|---|---|---|
| `hastinapura` | Hastinapura and the near fields | 5.2 | 1 | riverine_farmland | Hastinapura |
| `kuru_hunting_forest` | Hunting forest of the Kurus | 6.6 | 2 (missions in 1) | dry_deciduous_forest | huntsmen's camp |
| `nishada_forest` | Forest of the Nishadas | 7.2 | 2 | sal_forest | Nishada village |
| `hidimba_forest` | Hidimba's forest | 10.1 | 4 | sal_forest | forest-edge hamlet |
| `varanavata` | Varanavata and the Hindon land | 3.6 | 4 | riverine_farmland | Varanavata |
| `khandava` | Khandava forest | 5.2 | 6 | dry_deciduous_forest | Naga village |
| `indraprastha` | Indraprastha | 8.8 | 6 | riverine_farmland | Indraprastha |
| `kurujangala` | Kurujangala pastures | 7.2 | 4 | dry_grassland | herders' camps |
| `himavat_foothills` | Foothills of Himavat | 13.4 | 8 (missions in 7) | siwalik_foothills | hill village, timber camp |
| `gangadvara` | Gangadvara, gate of the Ganga | 8.2 | 8 (missions in 7) | siwalik_foothills | hermitage |
| `panchala_terai` | Terai of Panchala | 8.6 | 8 | terai_grassland | elephant catchers' camp |
| `north_panchala` | North Panchala | 25.9 | 3 | riverine_farmland | Ahichchhatra |
| `panchala_south` | South Panchala | 30.0 | 3 (city 5) | riverine_farmland | Kampilya |
| `charmanvati_ravines` | Ravines of the Charmanvati | 8.4 | 8 | ravines | ravine hamlet |
| `doab_villages` | Villages of the Doab | 12.8 | 3 | riverine_farmland | Ekachakra |
| `surasena` | Surasena and Mathura | 21.6 | 8 | riverine_farmland | Mathura |
| `matsya` | Matsya | 18.4 | 12 | aravalli_scrub | Viratanagara, Upaplavya |
| `matsya_hills` | Hills of Matsya | 14.7 | 12 | aravalli_scrub | border watch fort |
| `kamyaka` | Kamyaka forest | 8.8 | 11 | dry_deciduous_forest | exile hermitage |
| `dvaita` | Dvaita forest and lake | 6.8 | 11 | dry_deciduous_forest | Kaurava cattle camp |
| `sarasvati_banks` | Sarasvati banks and Vinashana | 4.8 | 8 | thar_margin | pilgrims' camp |
| `kurukshetra` | Kurukshetra | 11.4 | 8 (camps 13, war 14–17) | battlefield_plain | the two war camps |
| `trigarta_hills` | Trigarta hills | 8.2 | 8 | siwalik_foothills | Prasthala |
| `magadha` | Magadha: Girivraja and the five hills | 16.0 | 7 | rocky_hills_valley | Girivraja |
| `anarta` | Anarta: Dwaraka and the sea | 16.0 | 13 (free roam 18) | coast | Dwaraka |
| `gandhara` | Gandhara and Madra: the north road | 16.0 | 8 | northwest_upland | Takshashila, Shakala |

**Where the facts end.** **[EPIC]** gives which kingdom and river each place belongs to.
**[REAL]**/`geo.txt` gives today's sites. Several places have **no known site**: Kamyaka, Dvaita,
Ekachakra, Upaplavya, Prasthala, the Dvaipayana lake. Their places on our map are
**[DESIGN]**, chosen to fit the story's directions (for example Kamyaka "on the banks of the
Sarasvati, reached going west", `geo.txt`).

### Biomes **[DESIGN]**, based on the real landscape where we know it

| biome | look | where | real basis |
|---|---|---|---|
| `riverine_farmland` | flat fields of barley and rice, groves, tanks, mud villages | the Doab, Panchala, Kuru land | **[ARCH]** PGW people grew rice; villages of mud and wattle (`geo.txt`) |
| `dry_grassland` | open dry pasture, scattered trees, big herds | Kurujangala | "jangala" = dry open country **(mem)** |
| `dry_deciduous_forest` | dhak, khair, babul; dry in summer | Khandava, Kamyaka, Dvaita, Kuru forest | **[GUESS]** typical of the region today |
| `sal_forest` | tall sal trees, thick shade | east of the Ganga | **[GUESS]** |
| `terai_grassland` | tall elephant grass, swamps | under the hills, north-east | **[GUESS]** |
| `siwalik_foothills` | pine and sal ridges, gorges | north strip, Trigarta | **[REAL]** Siwalik hills, about 600–1,500 m (sources differ) |
| `aravalli_scrub` | low rocky ridges, thorn scrub | Matsya | **[REAL]** Bairat lies in the Aravalli hills; the ridge near Delhi is 250–600 m (sources differ) |
| `thar_margin` | sand, dunes, dry river bed | Vinashana | **[EPIC]** the Sarasvati vanishes into sand **(mem)** |
| `ravines` | maze of eroded gullies | Charmanvati edge | **[GUESS]** like today's Chambal ravines |
| `battlefield_plain` | wide flat plain, pools, few trees | Kurukshetra | **[DESIGN]** |
| `rocky_hills_valley` | valley ringed by five rocky hills | Magadha | **[REAL]** Rajgir hills, mostly under 300 m, top 388 m |
| `coast` / `sea_coast` | beach, dunes, sea, fort on the shore | Anarta | **[EPIC]** Dwaraka on the sea |
| `northwest_upland` | dry hills, valleys, horse country | Gandhara | **[GUESS]** |
| `city` | streets, walls, moat (made by `city.py`) | tiles inside a capital | — |

## B5. Cities, towns and villages

**[DESIGN]** Sizes are the **walled area** (side of the square, km). The real excavated towns of
this age were small (`geo.txt`: Hastinapura period II was mud and mud-brick, no palaces), so these
sizes are game scale, like GTA. Our current `city.py` Hastinapura is only 0.42 × 0.36 km and must
grow (C4).

| settlement | kind | region | size km | opens (ch) | basis |
|---|---|---|---|---|---|
| Hastinapura | capital (biggest city, like Los Santos) | `hastinapura` | 1.2 | 1 | **[EPIC]** |
| Indraprastha | capital | `indraprastha` | 1.1 | 6 | **[EPIC]** moat "wide as the sea", white walls |
| Kampilya | capital | `panchala_south` | 1.0 | 5 | **[EPIC]** |
| Dwaraka | capital (sea fort) | `anarta` | 1.0 | 13 | **[EPIC]** |
| Girivraja | capital in a ring of hills | `magadha` | 0.9 | 7 | **[EPIC]** |
| Ahichchhatra | capital | `north_panchala` | 0.8 | 3 | **[EPIC]**; **[ARCH]** brick rampart about 6 km round (date uncertain) |
| Viratanagara | capital | `matsya` | 0.8 | 12 | **[EPIC]** |
| Mathura | city | `surasena` | 0.7 | 8 | **[EPIC]** |
| Takshashila | city | `gandhara` | 0.7 | 8 | **[EPIC]** |
| Varanavata | town | `varanavata` | 0.5 | 4 | **[EPIC]** |
| Prasthala | hill fort | `trigarta_hills` | 0.5 | 8 | **[EPIC]**, site uncertain |
| Upaplavya | town | `matsya` | 0.4 | 13 | **[EPIC]**, site unknown |
| Shakala | town | `gandhara` | 0.4 | 8 | **[EPIC]** |

**Smaller places in `regions.json`:** 19 villages, 4 river-ferry villages, 4 forest villages,
8 herders' camps, 11 camps (hunters, timber, levy, pilgrims), 3 hermitages (ashramas), 2 war camps,
1 border fort. **65 named settlements** in all.

**Procedural farmsteads and hamlets [DESIGN]:** the tile builder adds unnamed farmsteads and
hamlets by biome (B10), about 0.3 hamlets per km² of farmland, so about **60–80 more** small
places. Like Blaine County's small towns, they give the land life without story work.

## B6. Roads, rivers, fords and gates

**[ARCH]/[LATER]** No built highway is known for this period; the Uttarapatha is first named
centuries later (`geo.txt`). **[DESIGN]** So our roads are earth tracks:

| class | width | look | where |
|---|---|---|---|
| `kings_road` | 6–8 m | raised earth, cart ruts, trees along it, a road station every 1.5–2 km | between capitals, to the map gates |
| `village_track` | 3–4 m | ruts, hedges | village to village, the army road to Kurukshetra |
| `pilgrim_path` | 1.5–2 m | foot path, resting trees | along the Sarasvati; to Gangadvara |
| forest path | 1–1.5 m | made by the tile builder | inside forests |

18 named roads are in `features.roads`. Inside cities, the "royal road" grid comes from
`city.py` **[LATER]** (Arthashastra).

**No bridges [GUESS]/[DESIGN].** Rivers are crossed at **fords** and by **ferries** (9 ferry and
ford points in `regions.json`). Ferries are our "San Andreas bridges": a closed ferry or a guarded
ford keeps the player in the open part of the map. Crossing early gives king's men level 2 at once
(doc 02, B10). The ferry is also a job (*navika*) and a holding (doc 02, B4.5).

**Map gates and journeys [DESIGN]:**

| gate | position | leads to | opens |
|---|---|---|---|
| North road (Uttarapatha) | north-west corner, through the Trigarta hills | far realm **Gandhara** | ch 8 |
| East road to Kashi and Magadha | east edge, below the Ganga | far realm **Magadha** | ch 7 |
| West road to Anarta | south-west corner, from Matsya | far realm **Anarta** (Dwaraka) | ch 13 |
| South road to Chedi and Avanti | south edge, across the Charmanvati | edge scene only for now (future far realm) | ch 8 |

These four gates are also the **four quarters** of chapter 8 (Arjuna north, Bhima east, Sahadeva
south, Nakula west **[EPIC]**). The journey shows the real distance as game days: for example
Mathura to Dwaraka about 1,050 km, about 21 days by chariot (the world map board).

## B7. Tirthas, fast travel and landmarks

**[EPIC]** Tirthas are bathing places, not temples (`story.txt`). Doc 02 makes them fast-travel
points and the way to raise Dharma. **[DESIGN]** On our map:

- **11 tirthas**: Hastinapura steps, Indraprastha steps, Kampilya steps, Mathura steps,
  Gangadvara, the source of the Sarasvati (Plakshaprasravana **(mem)**), a Sarasvati bathing place,
  Vinashana, Samantapanchaka at Kurukshetra **(mem)**, Prabhasa and Pindaraka (Anarta) **(mem)**.
- **Courier relay stations** (2 named, more procedural on king's roads): fast travel for the
  *palagala* job.
- **Ferries**: travel down a river by boat as a slow fast travel.

**Landmarks you can see from far [DESIGN]** (GTA uses one big mountain and city towers this
way):
- **The Himalaya to the north**: snow peaks are painted in the sky beyond the foothills. North is
  always "towards the snow". This is our compass.
- Hastinapura's palace and the **Indra pole** at festival time.
- The **Hall of Maya** at Indraprastha (golden roof, after chapter 7).
- The **smoke of Khandava** in chapter 6; the burned forest stays visible for chapters 7–10.
- At Kurukshetra, the **war banners and camp fires** in chapters 13–17.
- Girivraja's **five hills**, Dwaraka's **sea walls**.

## B8. Kurukshetra, the battlefield

**[EPIC]** The field lies between the Sarasvati and the Drishadvati; armies camp by the
Hiranvati; Duryodhana hides in the Dvaipayana lake on day 18 (`story.txt`).
**[REAL]** Today's "48 kos" Kurukshetra area spreads over five districts of Haryana and has about
182 tirthas listed by the state.

**[DESIGN]**
- Region 3.8 km × 3.0 km (11.4 km²). Pandava camp in the west by the Hiranvati, Kaurava camp in
  the east. **(mem)** The story is often told with the Kauravas facing west and the Pandavas facing
  east; check before final.
- **Chapter states** (`chapter_states` in `regions.json`): ch 8–12 a holy plain with pools and two
  villages; ch 13 the two war camps are built (camp ditches — a job); ch 14–17 **battle only**
  (free roam is closed; each battle day is a mission); ch 18 after the war (pyres, burned
  chariots, the field slowly empties).
- The battle needs a **flat, open** field with low rises for viewpoints, because chariot
  formations (vyuhas) need space. Battle crowds are a separate system (doc 01: crowds and LOD).

## B9. What opens in which chapter

Follows doc 02, B10, with three changes: North Panchala (Ahichchhatra) opens in chapter 3 (Drona takes it
as his fee); Kurukshetra and the Trigarta hills open in chapter 8 as normal land, because the north road
passes through them (the **war camps** still come in chapter 13); and Dwaraka (`anarta`) is visited in
chapter 13 for the story, with free roam there only in chapter 18. This table and `regions.json` are the
final list.

| ch | chapter | regions and places that open | where the story pulls you |
|---|---|---|---|
| 1 | The School of Arms | `hastinapura` (city, river steps, near fields); the hunting forest **for missions only** | the school, the Ekalavya hunt |
| 2 | The Display of Arms | `kuru_hunting_forest`, `nishada_forest`; the arena and arena road | the arena |
| 3 | The Teacher's Fee | `doab_villages` (road to Kampilya), `panchala_south` (not the city), `north_panchala` | levy camp, Ahichchhatra |
| 4 | The House of Lac | `varanavata`, `hidimba_forest` (across the Ganga), `kurujangala`; Ekachakra | the lac house, the escape |
| 5 | The Bride of Panchala | the city of **Kampilya** | the svayamvara |
| 6 | Khandavaprastha | `khandava`, `indraprastha` | the walls, the fire |
| 7 | The Hall of Maya | far realm `magadha` (east road); timber missions in the foothills | Girivraja |
| 8 | The Four Quarters | `himavat_foothills`, `gangadvara`, `panchala_terai`, `sarasvati_banks`, `surasena`, `charmanvati_ravines`, `kurukshetra` (holy plain), `trigarta_hills`, far realm `gandhara`; the four gates | choose a road |
| 9 | The Rajasuya | the Rajasuya ground at Indraprastha | the guests |
| 10 | The Dice | — | the dice hall |
| 11 | The Forest Years | `kamyaka`, `dvaita`; Indraprastha becomes **Kaurava-held** (until ch 17) | exile or the Kaurava cattle camp |
| 12 | The Hidden Year | `matsya`, `matsya_hills` | Viratanagara |
| 13 | The Embassies | Upaplavya; Kurukshetra war camps; far realm `anarta` (Dwaraka, story visit) | the envoys |
| 14–17 | the war | Kurukshetra in **battle-only** state | the battlefield |
| 18 | The Horse and the Sea | everything; free roam in Dwaraka; the sea takes Dwaraka at the end | the horse, the caravan |

**Chapter states** (the same tiles change look and rules) **[DESIGN]**: Khandava (forest → fire →
burned → regrowth), Indraprastha (building site → Pandava capital → Kaurava-held → Pandava capital),
Kurukshetra (holy plain → war camps → battle → after the war), Dwaraka (Yadava city → the sea takes
it). The tile builder makes each state as a separate layer of the same tile.

## B10. Points of interest and activity counts

**Hand-placed, per region [DESIGN]** (from `regions.json` → `activities`). Columns: job givers,
random-event spots, wanderer spots (doc 02, B4.1), contests, hunting grounds, fishing spots,
hideouts (robbers, raiders), viewpoints, hand-made interiors, modular interiors (enterable
buildings), and the four collectible sets of doc 02, B4.4.

| region | jobs | events | wand. | contests | hunt | fish | hideouts | views | int. hand | int. modular | verses | arrows | feathers | bowls |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `hastinapura` | 14 | 10 | 3 | 4 | 0 | 2 | 1 | 3 | 14 | 220 | 6 | 2 | 1 | 5 |
| `kuru_hunting_forest` | 1 | 3 | 1 | 0 | 3 | 1 | 1 | 2 | 0 | 4 | 1 | 3 | 3 | 0 |
| `nishada_forest` | 2 | 3 | 1 | 1 | 3 | 2 | 0 | 2 | 1 | 12 | 1 | 2 | 3 | 0 |
| `hidimba_forest` | 1 | 3 | 0 | 0 | 2 | 1 | 2 | 1 | 1 | 4 | 1 | 3 | 2 | 0 |
| `varanavata` | 4 | 3 | 1 | 1 | 0 | 1 | 1 | 1 | 3 | 60 | 2 | 2 | 0 | 3 |
| `khandava` | 1 | 2 | 1 | 0 | 2 | 1 | 0 | 2 | 1 | 10 | 1 | 3 | 3 | 0 |
| `indraprastha` | 12 | 8 | 2 | 3 | 0 | 2 | 1 | 3 | 10 | 200 | 5 | 2 | 1 | 4 |
| `kurujangala` | 3 | 4 | 1 | 1 | 1 | 1 | 1 | 1 | 0 | 30 | 2 | 3 | 2 | 2 |
| `himavat_foothills` | 2 | 3 | 1 | 0 | 3 | 2 | 1 | 4 | 1 | 15 | 2 | 2 | 2 | 0 |
| `gangadvara` | 2 | 2 | 1 | 0 | 2 | 2 | 0 | 3 | 1 | 12 | 2 | 1 | 2 | 0 |
| `panchala_terai` | 2 | 3 | 0 | 0 | 3 | 2 | 1 | 2 | 0 | 12 | 1 | 2 | 2 | 0 |
| `north_panchala` | 6 | 5 | 1 | 1 | 1 | 2 | 1 | 2 | 4 | 110 | 3 | 3 | 2 | 3 |
| `panchala_south` | 9 | 6 | 1 | 2 | 1 | 2 | 1 | 2 | 7 | 160 | 4 | 4 | 2 | 4 |
| `charmanvati_ravines` | 1 | 3 | 0 | 0 | 1 | 1 | 4 | 2 | 0 | 6 | 1 | 3 | 2 | 0 |
| `doab_villages` | 5 | 5 | 1 | 1 | 1 | 2 | 1 | 1 | 1 | 90 | 2 | 2 | 1 | 3 |
| `surasena` | 6 | 4 | 1 | 2 | 1 | 2 | 1 | 2 | 3 | 100 | 3 | 2 | 3 | 2 |
| `matsya` | 8 | 5 | 1 | 2 | 0 | 1 | 1 | 2 | 6 | 140 | 3 | 4 | 1 | 3 |
| `matsya_hills` | 1 | 3 | 0 | 0 | 2 | 0 | 3 | 3 | 0 | 8 | 1 | 3 | 2 | 0 |
| `kamyaka` | 1 | 3 | 0 | 0 | 2 | 1 | 1 | 1 | 1 | 6 | 1 | 1 | 2 | 0 |
| `dvaita` | 1 | 2 | 1 | 0 | 2 | 2 | 0 | 2 | 1 | 6 | 1 | 1 | 2 | 0 |
| `sarasvati_banks` | 1 | 2 | 0 | 0 | 1 | 1 | 1 | 2 | 0 | 6 | 1 | 1 | 0 | 0 |
| `kurukshetra` | 3 | 3 | 0 | 1 | 0 | 1 | 0 | 2 | 4 | 40 | 2 | 5 | 1 | 1 |
| `trigarta_hills` | 2 | 2 | 0 | 1 | 2 | 0 | 2 | 3 | 2 | 25 | 1 | 3 | 1 | 0 |
| `magadha` | 4 | 3 | 0 | 1 | 1 | 1 | 1 | 3 | 5 | 90 | 1 | 1 | 0 | 0 |
| `anarta` | 5 | 3 | 1 | 1 | 0 | 3 | 1 | 3 | 5 | 110 | 1 | 1 | 0 | 0 |
| `gandhara` | 4 | 3 | 0 | 2 | 1 | 1 | 1 | 2 | 3 | 70 | 1 | 1 | 0 | 0 |
| **total** | **101** | **96** | **19** | **24** | **35** | **37** | **28** | **56** | **74** | **1546** | **50** | **60** | **40** | **30** |

Collectible totals match doc 02 (50 verses, 60 arrowheads, 40 feathers, 30 bowls). **Painted
grey bowls are only in the heartland, none in the far realms**, because that pottery belongs to
the Ganga–Yamuna land and its edges **[ARCH]**.
Iron arrowheads are thickest at Kurukshetra and in the robber country.

**Named points of interest:** 114 in `regions.json` (22 story places, 17 landmarks, 14 activity
places, 14 viewpoints, 11 tirthas, 9 ferries/fords, 9 hunting places, 6 map gates and arrivals,
and others). 59 of the named places and settlements come from the epic, 5 from later books,
1 from archaeology; the rest are our design.

**Interiors.** 74 hand-made interiors (palace halls, the assembly and dice hall, the school, the
Hall of Maya, the house of lac and its tunnel, the dancing hall at Virata, the prison of the
captive kings, war-camp tents). **1,546 modular interiors** (huts, courtyard houses, workshops,
cattle sheds, sura houses) — about the same number as the GTA VI fan count, but built from about
12 room kits **[DESIGN]**. This number is a target; we can lower it per region without other
changes.

**Procedural "small things" per km² [DESIGN]**, added by the tile builder by biome, not listed in
`regions.json`:

| biome | farmsteads | ambient people points (scenarios) | plants to gather | animal zones | small finds |
|---|---|---|---|---|---|
| city | — | 300–500 | 0 | 0 | 6 |
| riverine_farmland, dry_grassland | 3 | 30 | 2 | 1 | 2 |
| forests (dry deciduous, sal, terai) | 0 | 5 | 10 | 3 | 3 |
| hills, ravines, desert edge | 0.3 | 3 | 5 | 2 | 3 |
| battlefield_plain | 0 | 10 (camps) | 1 | 0.5 | 4 |

"Small finds" are things like a broken cart, a fire altar in a clearing, a hidden cache, an old
grave, a lost cow, a hermit's hut. With these, the map has about **5–6 things per km²** to find or
do, close to our rough GTA V count (A5). **Rule:** the stitch job (C5) reports any point of land
more than **400 m** from something to do, and any point more than **1.5 km** from a named place.

## B11. Heights

**[DESIGN]**, with real numbers as a guide. We compress distance, **not** height, so hills keep
their real feeling (a short steep climb, like GTA's one big mountain).

| land | height above sea in the game | real guide |
|---|---|---|
| Ganga–Yamuna plain | 260 m in the north-west, sloping to 150 m in the south-east | **[GUESS]** about right for the real plain |
| river beds | 3–8 m below the plain, wide sand banks | **[DESIGN]** |
| Indraprastha ridge | 30–60 m above the plain | **[REAL]** the ridge at Delhi is part of the Aravalli |
| Matsya hills | up to 600 m | **[REAL]** Aravalli |
| Siwalik foothills, Trigarta | 500–1,000 m in a 2.4 km strip; snow peaks only in the sky | **[REAL]** Siwalik about 600–1,500 m (sources differ) |
| Girivraja hills | valley 80 m below the rim; hills 300–390 m | **[REAL]** Rajgir hills, mostly under 300 m, top 388 m |
| Anarta coast | 0–40 m; Raivataka hill 600 m | **[DESIGN]** |
| Gandhara | valley 500 m, hills to 900 m | **[GUESS]** |

## B12. Travel

**[DESIGN]** Speeds: walk 5 km/h, run 15–18, horse gallop 50, chariot 40 on a road and 25 off it,
ox-cart 10, boat with the current 15. Times between cities are in the B1 table (3–19 minutes).
Edge to edge: about 19–24 minutes. Real-world days pass on journeys to far realms only.

---

# Part C — Building it: procedural land in tiles

## C1. The idea

Rivers and roads cross many tiles, so they must be decided **once for the whole map**. Everything
else (ground detail, trees, houses, small finds) can be made **tile by tile, in parallel**. So
the build has three steps: **plan (one job) → tiles (one job per tile) → stitch (one job)**.

```
regions.json ─► world_plan.py ─► global maps (height 8 m, rivers, roads, biomes, city plans)
                                      │
                ┌─────────────────────┼─────────────────────┐
           tile_build t_00_00   tile_build t_00_01   ...   (304 jobs)
                └─────────────────────┼─────────────────────┘
                                      ▼
                     world_stitch.py ─► checks, preview map, publish
```

## C2. Step 1 — the plan (`pipeline/world_plan.py`, one job, about 5–10 min) [DESIGN]

1. **Base height** for the whole heartland at 8 m per pixel (2,048 × 2,048): a slope from
   north-west to south-east, hills by biome (B11), smooth noise. Noise uses **world
   coordinates**, never tile coordinates, so it is the same on both sides of a tile edge.
2. **Rivers**: follow the polylines in `features.rivers`, add natural bends (meanders), carve the
   bed and the sand banks, mark fords and ferry points. Rivers are carved **before** roads.
3. **Roads**: follow the polylines in `features.roads`, but let a path search (A*) move them a
   little to avoid steep slopes and to cross rivers only at fords and ferries.
4. **Biome mask**: start from the region biomes, blur the borders 100–300 m so they blend, then
   add river-bank strips and field patterns near villages.
5. **City plans**: for every settlement, call the planning half of `city.py` (C4) to get the
   wall line, gates, streets and building lots as data (no 3D yet).
6. **Tile manifest**: for each tile, the inputs it needs and a **hash** of them. A tile whose hash
   has not changed is skipped next time (fast rebuilds).

**Reference data.** We may use the free **Copernicus DEM (GLO-30)** only as a guide for slopes,
river shapes and hill forms, never 1:1 (our map is compressed). Its licence allows free use,
including commercial, if we name the source (for example "produced using Copernicus WorldDEM-30
© DLR e.V."). **[REAL]**

## C3. Step 2 — one job per tile (`pipeline/tile_build.py --tile t_08_09`) [DESIGN]

Each job reads the global maps for its tile **plus a 64 m border** from the neighbours, and makes:

| output | detail |
|---|---|
| height map | 1,025 × 1,025 samples (about 1 m), 16-bit; a 513 × 513 copy for phones |
| ground paint (splat) maps | 4–8 layers: field, grass, sand, mud, rock, road, river bank, burned |
| vegetation | trees, bushes, grass as **instance lists** (position, kind, size, turn), placed by Poisson-disk rules per biome; uses our ez-tree models (`pipeline/tree/`) |
| buildings | houses, walls, gates from `city.py` for the lots whose **anchor point** is inside this tile; farmsteads and hamlets by biome |
| interiors | which buildings are enterable and which room kit each uses |
| markers | POIs, scenario points, small finds, animal zones, collectible spots (from `regions.json` and the biome rules) |
| chapter layers | extra layers for chapter states (burned Khandava, war camps, Dwaraka under the sea) |
| preview | a small top-down picture from Blender for review |

**Rules so that tiles fit together:**
1. A thing belongs to the tile that holds its anchor point. Neighbours only **read** the border.
2. Random numbers are seeded from the **world position** of the thing (or `hash(tile id, layer)`),
   so a rebuild gives the same result.
3. Heights on a shared edge come from the same global map, so the edge values are equal. The
   stitch job checks this.

**Budgets [GUESS, to test on phones]:** wild tile 2–4 MB, farmland 4–6 MB, city tile 10–20 MB on
disk. Phone streaming: 3 × 3 tiles around the player at full detail, a low-detail mesh of the
whole map beyond. PC: 5 × 5.

## C4. What must change in `pipeline/city.py` [DESIGN]

Today `city.py` builds one Hastinapura of 420 × 360 m, with a fixed seed (7) and a fixed river
place, all in one Blender scene. For the world it needs:

1. **Split** into `city_plan(params) → data` (pure Python, no Blender: walls, gates, streets, lots)
   and `city_build(plan, lots) → meshes` (Blender). The plan runs in step 1, the build in step 2.
2. **Parameters** instead of the `CITY` constant: size, number of gates, river side, wealth,
   seed, wall type (brick, timber, earth bank), hill or sea site (Girivraja, Dwaraka).
3. **Build only the lots of one tile** (Hastinapura covers 4 tiles).
4. **Export** to glTF (`.glb`) with LODs, as the character pipeline does (doc 01).
5. **Village mode**: the same code without walls for villages and herders' camps.

## C5. Step 3 — stitch and publish (`pipeline/world_stitch.py`, one job) [DESIGN]

> **Review note:** doc 06 (section 4.2) is the newer plan for the workflow: tiles are built in
> **packs** (about 118 jobs, one matrix) and published to the branch **`results-world`**, not
> `results`. Where C5 and C6 differ from doc 06, doc 06 wins.

- Check: equal heights on every shared edge; every road and river continuous; every POI on land
  (not in a river); the "400 m / 1.5 km" emptiness rule (B10); budgets per tile; collectible
  totals still 50/60/40/30.
- Make: one preview map of all tiles (a contact sheet, like `render.yml` does now), and a report.
- Publish: preview pictures and reports to the `results` branch (as now). Tile data is too big for
  a git branch (about 1–3 GB in all **[GUESS]**), so it goes to **workflow artifacts** for tests
  and to **GitHub Releases** for builds that the Unity project will use.

## C6. The GitHub workflow (`.github/workflows/world.yml`) [DESIGN]

```
jobs:
  plan:            # one runner: world_plan.py, writes the tile list (only changed tiles)
  tiles-heartland: # matrix over the heartland tiles that changed (at most 256)
  tiles-far:       # matrix over the far-realm tiles that changed (at most 48)
  stitch:          # needs both; checks, preview, publish
```

Facts that shape it **[REAL]**:
- One job matrix can make **at most 256 jobs** per workflow run. That is why the heartland
  (256 tiles) and the far realms (48 tiles) are **two matrix jobs**.
- On the Free plan, about **20 jobs run at the same time** (more on paid plans; GitHub support can
  raise it). Standard runners are **free for public repositories**.
- One job may run at most **6 hours**; one workflow run at most **35 days** (including waiting).

**Time estimate [GUESS]:** 5–15 minutes per tile in Blender. 304 tiles / 20 at a time ≈ 16 waves
≈ **2–4 hours for a full rebuild**. A change to one region rebuilds only its tiles (often 5–30
jobs, under 30 minutes).

**More parallel work:** the same pattern can run "one job per region" for checks, "one job per
settlement" for city previews, and "one job per chapter state" for the chapter layers.

## C7. Into the game engine (Unity, doc 01) [DESIGN]

- One tile = one Unity terrain of 1,000 m. Unity accepts height-map sizes of 33 … 4,097 (a power
  of two plus one) **[REAL]**; we use 1,025 (PC) and 513 (phones). Forum reports say very large
  height maps (4,097) cause problems, another reason for 1 km tiles.
- Tiles are loaded and unloaded around the player (additive scenes / addressable assets).
- **Floating origin:** Unity uses 32-bit floats; precision is good only within a few km of the
  origin, and Unity staff suggest about 50 km as a maximum world size **[REAL]**. Our map is
  22 × 16 km, so it fits, but we still **move the origin every 2 km** to keep physics and the
  camera steady. In `regions.json`, Unity x = (x_km − 8) × 1000 and Unity z = (y_km − 8) × 1000,
  so the heartland's centre is at Unity (0, 0).
- Far realms are in the same coordinates (x 18–22 km) but are not connected by land; the journey
  scene moves the player there.

## C8. Build order: three rings [DESIGN]

| ring | regions | tiles (about) | chapters | goal |
|---|---|---|---|---|
| 0 — test | one 2 × 2 tile corner of Hastinapura | 4 | — | prove the plan → tile → stitch chain and Unity import |
| 1 | `hastinapura`, `kuru_hunting_forest`, `nishada_forest` | about 25 | 1–2 | vertical slice: full density, all systems |
| 2 | + `varanavata`, `kurujangala`, `hidimba_forest`, `doab_villages`, `panchala_south`, `north_panchala`, `khandava`, `indraprastha`, far realm `magadha` | about 150 | 3–7 | the first half of the story |
| 3 | everything else | all 304 | 8–18 | the whole game |

---

## C9. The run-time land of the preview (wave 9) [DESIGN]

Until every tile is built, the preview (`preview/src/land/`) makes the whole land at run time from this plan, with no
Blender: the same `regions.json` (biomes of the 256 squares, rivers, roads, settlements, POIs) and the fords of
`locations.json`.

- **Size.** The heartland's 16 × 16 km as planned, and round it the country drawn to the same compression (about
  1:23) out to **64 × 64 km** (x −24…40, y −20…44): the Siwalik foothills and the snow mountains to the north (to
  about 5 km high), the desert where the Sarasvati sinks to the west, the Aravalli and the Vindhya to the south-west
  and south, the Chambal ravines, the Ganga plain to the east with the Yamuna meeting the Ganga at Prayaga.  The far
  realms stay journeys (B6); their four roads run on to the edge of the drawn land.
- **Ground.** One height function of the plan (`land/height.js`): the plain at 3.6 m (the built tiles' level), the
  hills of each biome, rivers cut at their planned widths (the Ganga's bed at −3.2 m, its surface at 0.65 m like the
  tiles), sandy banks, **fords** where a road crosses a river under 140 m wide (wading depth) and **ferries** on the
  wider ones (a ferryman takes the hero and his horse across), places levelled, walled towns with a moat and a
  causeway at each gate, roads levelled across.  The built tiles stay exactly where they are; the land meets their
  edges (sampled when a tile loads) over 130 m.
- **Streaming.** 1 km chunks round the hero (64, 32 and 16 squares a side; the phone: 3 × 3), made in a worker,
  with skirts; one low mesh of the whole land beyond; one sheet of water.  The walking height is read from the same
  grid as the mesh drawn.
- **Places.** Every settlement without a built tile is made from its kind and size (`land/towns.js`): capitals and
  towns with walls on an earth bank, towers, four gates, the king's house north of the middle, a market square,
  houses along a street grid; villages of thatch and round huts round a well with fields; herders' camps and pens;
  hermitages of leaf huts round a fire altar (no temples); tents; the Kurukshetra camps from chapter 13.  About a
  third of the farmland squares get an unnamed hamlet.  No house stands on a place a mission uses.
- **Map.** The pause map paints the same land (relief, rivers at their width, roads like a road map, towns at street
  level, names in English and Hindi), Bharata round it when zoomed right out (the coasts, the Himavat, the far realms
  at their real places), a **fog** over the land not seen (kept in the save as the flag `mapseen`), the GPS along the
  roads, and **rides** (fast travel) between found towns and camps: a chariot ride at 40 km/h, shown as a card,
  game time passes.

## Open questions

1. Is 256 km² right for phones? Test ring 1 on a mid-range phone before ring 2.
2. Does the Pandava camp sit west or east at Kurukshetra? (mem; check the Bhishma Parva.)
3. Should the south road (Chedi, Avanti) become a fourth far realm, or stay an edge scene?
4. ~~Seasons: should the monsoon flood fords and close ferries?~~ **Answered in doc 13 B6:** yes. Each
   river has a flood level 0-1; the tile builder only adds one flood mask per tile, no new terrain.
5. Are 1,546 modular interiors realistic for the first release, or do we start with about 400 (the
   cities only)?
6. Bridges: a boat bridge (boats tied together) could appear for armies in chapter 13. Is there
   any text for it? (No source found yet.)
7. Places with no known site (Kamyaka, Dvaita, Ekachakra, Upaplavya, Prasthala): keep our design
   places, or mark them on the in-game map as "said to be here"?

## Sources

GTA V map size and Los Angeles:
- [A list of every GTA map and its size — Insider Gaming](https://insider-gaming.com/a-list-of-every-gta-map-and-its-size/)
- [GTA 5 map guide: size, landmarks — Beebom](https://beebom.com/gta-5-map-guide)
- [GTA 5 map as big as most major cities — GamingBolt](https://gamingbolt.com/grand-theft-auto-5-map-as-big-as-most-major-cities-insane-scale-detailed-further) (search extract only)
- [How big is the GTA V map compared to real life — CyberPost](https://cyberpost.co/how-big-is-gta-v-map-compared-to-real-life/)
- [GTA 5 map compared to Google Maps of major cities — Gizmodo](https://gizmodo.com/gta-5-map-compared-to-the-google-maps-of-major-cities-1300598028)

How Rockstar builds its worlds:
- [Idling in Los Santos — The New Yorker, 2013 (reprint)](https://allnightmenu.la/stories/idling-in-los-santos)
- [GTA V's art director on creating Los Santos: "I'd never want to rebuild a city" — DualShockers](https://www.dualshockers.com/grand-theft-auto-vs-art-director-on-creating-los-santos-id-never-want-to-rebuild-a-city/)
- [Aaron Garbut on how the studio crafted the world of GTA — MCV/Develop](https://mcvuk.com/?p=80936)
- [The tech that built an empire: how Rockstar created the world of GTA 5 — TechRadar](https://techradar.com/news/gaming/the-tech-that-built-an-empire-how-rockstar-created-the-world-of-gta-5-1181281)

Red Dead Redemption 2:
- [Which map is bigger, GTA 5 or RDR2 — ExpertBeacon](https://expertbeacon.com/which-map-is-bigger-gta-5-or-rdr2/)
- [How big the RDR2 map is and how long it takes to cross — Twinfinite](https://twinfinite.net/guides/red-dead-redemption-2-how-big-map-is-how-long-takes-cross-world/)
- [How long does it take to cross the RDR2 map — SegmentNext](https://segmentnext.com/red-dead-redemption-2-map-2/)
- [RDR2 map locations guide (states and regions) — GTABase](https://www.gtabase.com/red-dead-redemption-2/locations/)
- [RDR2 atlas: New Austin — Gamepressure](https://www.gamepressure.com/red-dead-redemption-2/new-austin/zbb8a0)
- [RDR2 collectibles guide — PowerPyx](https://www.powerpyx.com/red-dead-redemption-2-collectibles-guide/)

GTA VI and Leonida:
- [GTA 6's map is almost as big as Rockstar's last 3 games combined, "an order of magnitude more interiors" — PC Gamer](https://pcgamer.com/games/grand-theft-auto/gta-6s-map-is-almost-as-big-as-rockstars-last-3-games-combined-contains-an-order-of-magnitude-more-interiors)
- [GTA 6's map is roughly twice GTA 5's — TweakTown](https://www.tweaktown.com/news/114382/gta-6s-map-is-roughly-twice-gta-5s-and-almost-as-big-as-gta-4-gta-5-and-rdr2-combined/index.html)
- [GTA VI map will be twice the size of GTA V, Rockstar says — Guru3D](https://www.guru3d.com/story/gta-vi-map-will-be-twice-the-size-of-gta-v-rockstar-says/)
- [The GTA 6 map is 3 times bigger than RDR2's — GamesRadar](https://www.gamesradar.com/games/grand-theft-auto/the-gta-6-map-is-3-times-bigger-than-red-dead-redemption-2s/) (search extract only)
- [GTA 6 map: six named regions, no official size — Tech Insider](https://tech-insider.org/gta-6-map-six-named-regions-no-official-size-vice-city-interiors-2026/)
- [GTA 6 map size, Leonida — Gfinity](https://www.gfinityesports.com/article/how-big-is-the-gta-6-map-leonida-size-and-confirmed-locations)
- [GTA 6 interactive map: all 6 regions — Mobalytics](https://mobalytics.gg/gamebase/guides/grand-theft-auto-6-interactive-map)
- [Someone counted all 5,588 buildings in GTA 6: 28 % can be entered — PC Gamer](https://www.pcgamer.com/games/grand-theft-auto/someone-counted-all-5-588-buildings-in-gta-6-and-it-turns-out-you-can-go-inside-28-percent-of-them/)
- [GTA 6 buildings count — Insider Gaming](https://insider-gaming.com/buildings-gta-6/)
- [GTA 6: Leonida biggest map, ten activities — PC Games Hardware](https://www.pcgameshardware.de/GTA-6-Spiel-55239/News/Map-Groesse-Leonida-Aktivitaeten-1555441/)
- [New GTA 6 activities confirmed — Insider Gaming](https://insider-gaming.com/new-gta-6-activities-confirmed/)
- [GTA 6 every confirmed side activity — AllThings.How](https://allthings.how/gta-6-every-confirmed-side-activity-so-far/)

GTA V interiors and collectibles:
- [Why does GTA 5 have so few interiors — GTABoom](https://www.gtaboom.com/Why_Does_GTA_5_Have_So_Few_Interiors)
- [GTA 5 100 % completion checklist — GTABase](https://www.gtabase.com/grand-theft-auto-v/guides/gta-5-100-completion-guide-checklist)
- [GTA V collectibles guide — PowerPyx](https://www.powerpyx.com/gta-v-collectibles-guide-all-collectible-locations/)

Real geography:
- [Ganges–Yamuna Doab — Britannica](https://britannica.com/place/Ganges-Yamuna-Doab)
- [Rajgir Hills — Britannica](https://www.britannica.com/place/Rajgir-Hills)
- [Siwalik Range — Britannica](https://www.britannica.com/place/Siwalik-Range)
- [Aravalli Range — Britannica](https://www.Britannica.Com/place/Aravalli-Range)
- [Delhi Ridge — GKToday](https://www.gktoday.in/delhi-ridge)
- [Culture and heritage (48 kos) — Kurukshetra district](https://kurukshetra.gov.in/culture-heritage/)
- [Of 18 new tirthas identified, 12 in Kaithal — The Tribune](https://www.tribuneindia.com/news/haryana/of-18-new-tirthas-identified-12-in-kaithal-575969/amp)
- Our notes: [`docs/research/geo.txt`](../research/geo.txt), [`story.txt`](../research/story.txt), [`society.txt`](../research/society.txt) (their own sources are listed inside).

Tools and limits:
- [TerrainData.heightmapResolution — Unity manual](https://docs.unity3d.com/ScriptReference/TerrainData-heightmapResolution.html)
- [Large world coordinates, double precision — Unity discussions](https://discussions.unity.com/t/large-world-coordinates-double-precision-data/902530)
- [Floating origin issue (large world) — Unity discussions](https://discussions.unity.com/t/floating-origin-issue-large-world-etc/866448)
- [Copernicus DEM licence (GLO-30) — Copernicus Data Space](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf)
- [Copernicus DEM collection — Copernicus Data Space](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)
- [Actions limits — GitHub Docs](https://docs.github.com/en/actions/reference/limits) (search extract only)
- [Billing for GitHub Actions — GitHub Docs](https://docs.github.com/en/actions/reference/usage-limits-billing-and-administration) (search extract only)
