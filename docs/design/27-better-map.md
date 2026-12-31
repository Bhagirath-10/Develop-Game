# 27 · A better map: the world and the map screen

The owner says the map is not good, and that the game does not feel like GTA 5 or 6. This plan looks at both meanings of
"map": the world one rides through, and the map screen with the small round map. It changes no code. It says what is wrong
(with pictures from the running game), what others do, what we build, and how it is cut into packages.

Tags: [EPIC] stands in the epic, [ARCH] from excavation, [LATER] from later books, [NEW] invented by us.

## 1. The plan on one page

**What is wrong, in one line each**

1. Nothing is seen from far. On a phone the picture ends at 520, 340 or 250 m. The capital is invisible from 800 m.
2. The land is flat. Three quarters of it is flatter than 3 in 100. Famous hills (Govardhana, Raivataka) are not hills at all.
3. All towns but two are the same square box with the same houses in the same places. Dwaraka has no sea.
4. The roads are empty. Half of all stretches between two named things are longer than 1.1 km, the longest is 6.1 km.
5. Outside the missions, what one can find and do is in Hastinapura: all 27 star stones, all strange sights, all five pastimes.
6. The map screen is dark, striped and crowded, and a third of it is a list. The round map is a chessboard nobody can read.

**What we do**

- A **far world**: hills, town skylines, smoke and great trees drawn as cheap coloured shapes out to 6 km (3 draws, about 9,000 triangles).
- **35 real hills**, ridges and gorges, their places already tested against every town, road, river and mission place (section 5.2).
- **Eight capitals with eight different plans**, each with one thing on its skyline that no other town has.
- **Something every 35 to 40 seconds** on every main road: about 200 small roadside scenes of 24 kinds.
- **Finds in every region**, not only in the first town: 12 high places and 24 secrets.
- A **painted map screen** that fills the whole phone, and a **round map** that shows streets, water and the way at one look.

**First set (changes the feeling the most):** M0, then M1 to M5 at once. **Quick and seen at once:** M3, the round map, 2 to 3 hours.

## 2. What I looked at and measured

Pictures at 800 x 360 on the game's phone setting at its best step (`?q=phone`, step 0), code of `f50b426d`, with the town tiles of the last
public pack. **People, wild animals and chance meetings
are missing in most of them: the game keeps these away when a test program drives it.** I found this out late and took four pictures with them switched on (`&city=on&wild=1&encounters=1`): one or two
people in the market and by the palace, none on two country roads, but only after 15 to 30 slow seconds of play. So this plan does **not** judge how full of people and animals the world is. The land, houses, heights and distances are as the player sees them.

| what | measured | how |
|---|---|---|
| how far one sees | 520 m (step 0), 340 m (step 1), 250 m (step 2); past that only the snow mountains over 230 m high and, for loaded built tiles, palace, gates and wall to 1,500 m | `quality.js`, `terrain.js`, `landmarks.js` |
| flat land in the 16 x 16 km heartland | **74 % has a slope under 3 %**; 3.3 % has over 15 % | the land's own height function, every 50 m |
| steepness in the middle of each region | **in 16 of the 23 heartland regions half of the ground rises less than 6 cm in 10 m**; the Doab goes from 3.1 to 5.1 m in all its 12 km² | same |
| "view points" over the land round them | Kuru lookout +1.2 m, tall sal −2.1, Khandava overlook −2.2, the ridge of Indraprastha −3.0, Matsya ridge top −7.4, Kurukshetra view +0.6 | same |
| named hills | **Govardhana 3.3 m high; Raivataka 1.8 m** (both lower than the land round them) | same |
| real heights that exist | pine ridge +34 m, Trigarta pass +12, Chaityaka +22 | same |
| gaps between named things on the main roads | **half are over 1.08 km, one in ten over 3.6 km, the longest 6.1 km**; 89 % of the road's length lies in gaps over 1 km | `spec.js` roads, 150 km |
| what that is on a horse | 1 km = 82 s at full gallop (12.2 m/s), 139 s at a canter (7.2 m/s) | `mount.js` |
| towns with their own built houses | 2 of 11 (Hastinapura, Varanavata: 8 tiles of 1 km, 36 MB) | manifest |
| house shapes in the other 9 | 3 (flat, thatch, tall), one layout | `towns.js` |
| things in the kit | 33 box pieces, 39 props, 17 animal models, 9 tree shapes, 14 ground kinds | `towns.js`, `props/`, `flora.js`, `height.js` |
| finds and pastimes | 62 curiosity spots: 58 in Hastinapura, 4 in Varanavata; 11 strange sights: all in Hastinapura; the 5 pastimes: all by Hastinapura. (Chance meetings and wild animals come in all the land.) | `curio_spots.js`, `mystery_spots.js`, `activities.js` |
| story missions that touch a region | Hastinapura 113, Kurukshetra 55, Matsya 24, Indraprastha 23, Varanavata and South Panchala 16; **Himavat foothills 0, Surasena 0**, eleven others 1 to 3 | mission files |
| cost now | main street 93 draws and 430,000 triangles, looking north by the market **137 and 506,000**; from a roof 132 to 143 and up to **509,000**; fields 42 and 118,000; river 32 and 73,000; Kurukshetra, foothills and the far towns 31 to 41 and 80,000 to 138,000 | the game's own counter |

The last line matters: **the town is over-full, the open land has room.** The speed check allows 99 draws and 495,000 triangles in a mission; free riding in the first town already passes that in some views at the best phone step.
Everything new for the open land fits into that room. In the town we may only swap, not add.

What is good and must stay: the main street close up, the forests, the near fields, the evening and the night.

![The main street close up is good](27/06-street-good.jpg)
![The forest close up is good](27/07-forest-good.jpg)
![Evening and night over the first town are good; but no light far away calls either](27/16-evening-and-night.jpg)

## 3. What is wrong, worst first

### 3.1 Nothing in the distance calls the player

![About 800 m south of the wall of Hastinapura. The capital is straight ahead. Nothing of it is seen.](27/01-town-not-seen.jpg)

In GTA one sees the towers of the city or Mount Chiliad from almost everywhere and drives there. Here one rides by the arrow of the
goal, because there is nothing else to ride to. The Ganga looks like an ocean, because its far bank lies past the haze:

![The Ganga at Hastinapura: no far bank](27/03-river-no-bank.jpg)

`landmarks.js` already draws the palace, gates and wall of loaded tiles to 1,500 m, but only for the two built towns.

### 3.2 The land is a table

![Outside the south gate](27/05-south-gate.jpg)

![Left the hill Govardhana, middle the robbers' ravines, right the desert](27/11-hill-ravine-desert.jpg)

These three are, by name, a holy hill, a maze of ravines and a desert. All three are one yellow meadow.

No hill to climb, no bend to look round, no gorge to be afraid of. The names promise what the land does not keep.

### 3.3 Nine towns are one town

![Dwaraka, Girivraja, Takshashila from their roads, and Kampilya 700 m away](27/10-three-towns-one-box.jpg)

Top left is Dwaraka, which should stand in the sea. Top right is Girivraja, which should lie between five hills. Bottom left is Takshashila in the
north-west. Bottom right: Kampilya lies ahead, 700 m away, and is not seen. The snow mountains stand behind Girivraja too, though the
Himalaya cannot be seen from there. The round map shows nothing of the towns but an empty green disc.

![Indraprastha from outside and from above, Viratanagara, Mathura](27/15-same-gate.jpg)

The upper two are Indraprastha, the most splendid city of the epic: the same brick gate, then flat boxes with bright red lids, no palace to be seen. Lower left the king's town of Matsya, lower right
Mathura: the same gate again. The red of the roofs is too loud beside the soft colours of the first town.

`towns.js layout()` gives each walled town the same square wall, four gates in the middle of the sides, the palace north of the
middle, 8 or 18 stalls in a ring, and blocks of 66 m. The far realms borrow the look of home (`FAR_BIOME` in `spec.js`: the
coast is "dry grassland"). So Dwaraka, "the city in the sea", stands in a dry field.

### 3.4 Even the first town has one height and one kind of street

![From a roof: every roof is equally high, nothing stands out](27/02-one-roof-height.jpg)
![The king's yard](27/04-palace-yard.jpg)

183 blocks of 55 m in straight lines. No quarter of potters or smiths, no hill, no tower, no narrow bazaar. The palace is one long low
wall behind an empty yard of 200 m. Only the king's hall can be entered. The other houses
are hollow and have no way in (I stood in one by moving the hero there: bare walls and a floor).

### 3.5 The road is long and empty

![Beside two roads of the heartland, at km 6.4, 3.4 and km 4.9, 9.4](27/17-open-road.jpg)

There are wells, shrines, carts and milestones about every 200 m, but they are small, they repeat, and nothing can be done at most of them. A few travellers and
a chance meeting every 2.5 to 4 minutes exist in the code; they come and go, and leave no place one remembers.

### 3.6 The map screen

![Four zooms: the whole land, the first town, Indraprastha, and close by](27/09-map-four-zooms.jpg)

- Dark brown over dark green, with stripes over every land the story has not opened. The stripes and borders are plain rectangles.
- Indraprastha at the middle zoom is **an empty brown box** (houses come only at 900 px per km).
- Until a town's tile has been made in 3D, its part of the map is a brown smear. The seams of the 1 km pictures show.
- Zoomed out, 12 badges lie on one another. Letters (A, B, C, N, R, S, W) say nothing to a new player.
- The list of signs takes 190 of 800 pixels, the menu row 50 of 360: the map gets **66 % of the screen**.
- No name of a region, no hill, no forest sign, no landmark picture: nothing to fall in love with.

### 3.7 The round map

![The round map, enlarged](27/08-radar.jpg)

94 px wide for 420 m: 1 px is 4.5 m. Every yard and house is drawn, so the streets do not stand out. The badges are 8 px letters.

## 4. What other games do, and our rule from it

The search tool worked; opening pages did not (the network blocks the sites). So this rests on search extracts. Where only one
player or fan site says it, I say so.

| game | what it does | our rule |
|---|---|---|
| Ghost of Tsushima | The makers want the player drawn by something **every 30 seconds or less**. "Flags" stand on the skyline (smoke, a red tree, a building), "breadcrumbs" lead inside a wood. Few kinds of plants per region keep each one fresh. No round map; the wind leads. [1][2][3] | One flag in view from every main road. At most 3 kinds of trees per region. |
| The Witcher 3 | A "40-second rule" between points of interest (second-hand, much quoted). Points are grouped, not spread evenly. [4][5] | 35 to 40 s on a horse, so **at most 450 m**; groups of 2 to 3, then a pause of up to 600 m with a good view. |
| Red Dead Redemption 2 | A player measured up to 87 s between points, and it still feels full, because a view comes every 20 s (forum measure). Limited fast travel keeps the road alive. [6][7] | Where nothing is to be done, there must be something to see. |
| GTA V | Guides tell players to place themselves by a few marks: the airport, Downtown, the Vinewood sign, the coast; Mount Chiliad in the north. City in the south, wild country in the north. [8][9] | Six marks that everybody learns in the first hour (section 5.1). |
| GTA VI (out since November) | Six regions with their own mood: Vice City, the Keys, Grassrivers, Port Gellhorn, Ambrosia, Mount Kalaga. Reviews praise that every region has its own personality, doors that open, and more than 700 shops. The round map can be classic, fade away or be a compass strip; houses stand up from it. [10][11][12] | Doors that open. A round map with raised houses. A mode where it fades away (we have the compass strip). |
| Assassin's Creed Odyssey | High places show the land; an "exploration mode" gives words ("west of the river") instead of a pin. [13] | High places clear the map and give three rumours. |
| Kevin Lynch's "Image of the City" | People read a city by paths, edges, districts, crossings and landmarks. Studies of open-world games find edges and landmarks matter most. [14][15] | Each town: 2 main paths, 1 hard edge (river, cliff, sea), 4 to 6 districts, 1 crossing with a sight, 1 landmark. |
| Phones | Android's own guide: far details painted on simple shapes; no triangles smaller than 10 px. One big low mesh with haze is the usual way to fake distance on phones. [16][17][18] | The far world is one mesh of flat colours. No impostor textures, no download. |

**What is known of the real places** (geo.txt has more)

| place | known | used for |
|---|---|---|
| Hastinapura | Mud and mud-brick houses, reed walls with plaster; a flood layer [ARCH, 19]. "Gates and arches dark as the clouds" [EPIC, Adi Parva]. | dark timber gate towers, flood marks at the ghats |
| Indraprastha | A trench like the sea, high white walls, wide streets, gardens with many trees, lakes [EPIC, Adi Parva, 20]. The Sabha of Maya with its golden columns [EPIC, Sabha Parva]. A stone ridge lies to its west [the Delhi ridge]. | white walls, canals, gardens, golden roof, the Ridge |
| Dwaraka | By the Raivataka hill, on land won from the sea; "like a chessboard" in the Harivamsa [LATER, 21]; the sea takes it [EPIC, Mausala Parva]. | the only town that keeps the chessboard, sea walls, harbour |
| Girivraja | Five hills guard it: Vaihara, Varaha, Vrishabha, Rishigiri, Chaityaka; herds and never-failing water [EPIC, Sabha Parva, 22]. A wall of huge rough stones, about 40 km long [ARCH, 23]. | a ring of five hills, a stone wall over their crests, hot springs |
| Ahichchhatra | A rampart almost in the shape of a triangle, 9 to 10 m high, 34 bastions [ARCH, 24]. | a three-sided town |
| Viratanagara (Bairat) | Rocky Aravalli hills with odd boulders round a valley [25]. | boulder hills, terraces |
| Mathura | On the Yamuna; the earliest layers are of the same painted grey pottery [ARCH]. Govardhana, a long low hill to the west (about 30 m; from memory, not checked). | river front, cow lanes, the hill |
| Kampilya | On the Ganga, "Drupada's fort" mound [ARCH, geo.txt]. | ghats, brick kilns, potters |
| Takshashila | On the northern road, hills behind [geo.txt]. | uplands, horse market, stone houses |
| Kurukshetra | Between Sarasvati and Drishadvati; lakes; the Sarasvati vanishes in the sand at Vinashana [EPIC, Shalya Parva]. | pools, the dry river one can follow |
| Kamyaka, Dvaita | On the Sarasvati; plain with game and birds; a lake; deer and elephants [EPIC, Vana Parva, 26]. | light woods, the lotus lake |
| Khandava | Burnt for fifteen days; six beings came out alive [EPIC, Adi Parva, 27]. | black trunks and new green; before that, dark wood with smoke |

## 5. The new shape of the world

Nothing named is moved. All 218 settlements, 205 roads, 694 mission places stay where they are. We add height, distance, water, looks and things.

### 5.1 Five rules

1. **From every main road at least one mark is in view**, at most 6 km away.
2. **Something every 450 m** on the king's roads, every 600 m on the others.
3. **Each region has its own five things**: ground colour, three trees, one light, one sound, one danger.
4. **Each town has one thing on its skyline** that no other town has.
5. **What is promised by a name is there.** A hill is a hill, a gorge is a gorge.

The six marks of the heartland, learned in the first hour: the white snow (north), the golden roof of Indraprastha (west), the Far Bank Hill
over the Ganga (east), the smoke of Khandava (north-west), Matsya Peak (far south-west), the great banyan with its red flag (by Hastinapura).

### 5.2 Hills, ridges, gorges and passes

`27/landforms.json` holds 35 landforms: name in both languages, line or point, foot, height, look. `27/check_landforms.mjs` runs
them against the land's own data. **Result today: no town, no village, no built tile is lifted.** Roads: one farm track crosses a mound at
9 % and one at 7 %, the king's road to Kampilya climbs a gentle 3 %, the north road passes the Kurukshetra mound at 13 % (make it lower or
move it), one track in Magadha climbs 20 %. Of 808 set places, 4 lie on a slope over 15 %: they get a small level terrace.

| group | what | height | why there |
|---|---|---|---|
| The Ridge, South Ridge | two stone ridges west of Indraprastha; the Matsya road runs through the gap | 42, 30 m | first look down on the golden roof |
| Hidimba Bluff, Far Bank Hill | two wooded hills over the far bank of the Ganga, the Ahichchhatra road between them | 52, 58 m | what one sees from the ghats of Hastinapura; Hidimba's land [EPIC] |
| Tiger Gorge | two steep sides, 100 m apart | 34, 38 m | the only narrow place in the east |
| Hunters' Hill, Sal Hill, Wolf Mound, Kuru Mound | single hills on the old view points | 20 to 48 m | view points that are high |
| Khandava Rise | black hill with new green | 28 m | over the burnt land |
| Govardhana | a long green back | 38 m | Krishna's hill; cows, a walk round it |
| Dvaita Hill, Kamyaka Rock | over the lotus lake; over the hermitage | 44, 40 m | exile |
| Virata's Rocks, Bhima's Rocks, Matsya Peak, Raiders' Pass | bare rock, round boulders; two 66 m walls beside the pass | 44 to 78 m | the southwest becomes a country of rock |
| Five hills of Girivraja | a ring of five round the city | 85 to 120 m | "five hills guard it" [EPIC] |
| Raivataka | the great wooded hill behind Dwaraka | 165 m | festival hill [EPIC, Adi Parva] |
| Gandhara Height, Takshashila Ridge | bare uplands | 90, 70 m | |
| High Bank | the old high bank between Ganga and Yamuna, 14 m, runs 2 km; tracks cut through it | 14 m | breaks the flat Doab, as in nature |
| Baka's Hill | with the cave of the man-eater | 40 m | [EPIC, Adi Parva] |
| Drupada's Mound, Mathura Mound, Robbers' Table, High Dune, Ramganga Hills | | 16 to 58 m | |

How: `LandFn.macro()` in `height.js` adds `forms.h(x, y)` right after the mountains and **before** roads, villages and rivers level
the ground. So a road that crosses a hill climbs it smoothly and a village on a foot stays level: the rules that exist already do it. The forms are
kept in the same 1 km cells as roads, so a point far from a hill costs nothing. Rock: three boulder shapes and one cliff slab, one draw
(`rocks.js`), solid by the land's own list (`bump`).

**Bends, islands and bridges.** Three sandbanks with reeds in the Ganga (near 10.3, 7.6 where "ganga_sandbar" is named; two more [NEW]), reached by
wading or raft. Two log bridges on small streams only (Hindon and Krishni north tracks) [NEW]; the great rivers keep their
fords and ferries as decided in doc 04. The Ganga and Yamuna get their steep outer bank at the bends (High Bank look).

### 5.3 The far world

One new part, `src/render/farworld.js`, drawn from the edge of the near picture to 6 km.

| piece | made from | shown | triangles |
|---|---|---|---|
| hills | squares of 125 m where the land stands over 16 m (4,300 triangles), of 62 m for the 35 new hills (3,700) | to 6 km (Himavat as now) | 8,000 in memory, about a third in view |
| town skylines | wall ring, 30 to 60 roof blocks, the one landmark, for 11 towns and 6 camps; 6 huts and a tree for each village within 2 km | towns 6 km, villages 2 km | 400 a town, 60 a village; about 1,500 in view |
| great trees, flags, masts | single shapes | 3 km | 300 |
| smoke, dust, birds | 12 crossed pictures that sway | 5 km | 48 |

- Colours only, no textures: made in the land worker at the start (about 0.1 s), **no download**, about 1 MB.
- The colour goes over into the haze with distance, but never fully: 55 % haze at the near edge, 88 % at 6 km. The foot (0 to 6 m) melts into the haze, so
  no hard edge shows where the ground ends. At night: dark shapes, and one warm light point for each gate and camp fire.
- A shape fades out as its near version comes in (`landmarks.js` does this already; the same rule).
- The painted snow mountains are turned off (or drawn as low blue hills) in Magadha, Anarta and the south ravines, where nobody can see the Himalaya.
- Each realm draws only its own shapes: from Panchala one must not see Dwaraka, which only lies beside it in our numbers.
- How big it looks: the Far Bank Hill from the ghats is 2.3 degrees high, about 15 of the 360 picture rows; the hills of Girivraja 4.9 degrees, 32 rows.
  If that is too small to the eye, the far shapes may be drawn up to 1.4 times higher (they never touch the near ones).

### 5.4 The regions

L = the three landmarks, the first one is seen from far. Danger from low (1) to high (4). "Do" names what is there, **bold** is new.

| region | land and ground | trees | light, sound | houses, people | danger | landmarks | to do |
|---|---|---|---|---|---|---|---|
| Hastinapura | plain, warm brown earth, ghats | neem, banyan, mango shape | gold morning; bells, market | lime and timber town, red banners | 1 | dark gate towers; great banyan with the red flag; ghats | story, pastimes, shops, **12 doors, roof way, districts** |
| Kuru hunting wood | rolling, leaf brown | teak-like neem, thorn | green shade; peacock, jackal | hunters' leaf huts | 2 | **Hunters' Hill**; Ekalavya's ground; deer meadow | tracks, **high place, hidden clay teacher** |
| Nishada wood | dark, wet | sal, palm | dim, mist; cicadas | round huts, bows | 3 | **Tiger Gorge**; sacred grove; Sal Hill | tiger, honey, **high place** |
| Hidimba wood | hills by the river | sal, banyan | deep shade; owls, elephants | few | 4 | **Far Bank Hill**; Hidimba's tree; sandbank | dens, elephants, **raft landing** |
| Varanavata | plain, pale clay | neem | soft; festival drums | small town, white festival flags | 1 | temple-field mast; burnt lac house (after ch. 4); ford | festival, story |
| Khandava | black soil, burnt trunks, new grass | dead trunks, bamboo-like bush | smoke, red evening; crackle, crows | Nagas in tree huts | 3 | **smoke column**; Khandava Rise; serpent pool | story, **serpent path** |
| Indraprastha | red ridge, green gardens, canals | fig, palm, garden rows | clear, bright; water | **white walls, golden roof** | 1 | **golden Sabha roof**; the Ridge; lake garden | shops, story, **canal walk** |
| Kurujangala | yellow grass, low waves | thorn, single neem | wide sky; cow bells | herders' domed huts | 2 | **Wolf Mound**; relay house; cattle fair | cattle, horses, **race** |
| Himavat foothills | steep, grey rock, pine green | pine, oak shape | cold blue; wind, stream | timber houses with stone foot | 3 | snow peaks; Yamuna gorge; pine ridge | leopard, timber slide, **hidden spring** |
| Gangadvara | gorge, white stones | pine, sal | clear cold; rushing water | hermit huts, raft camp | 2 | **gorge mouth**; rapids; ford | **raft ride**, bathing |
| Panchala Terai | tall wet grass | fig, palm, bush | haze; frogs | stockade | 3 | Ramganga Hills; stockade; lake | rhinos (model needed), fish |
| North Panchala | rice and mustard, moist green | mango shape, palm | yellow noon; pumps of the well wheel, birds | **three-sided town** | 1 | **high red rampart**; Drona's house; ford | rice, story |
| South Panchala | river meadows, brick red | neem, fig | warm; hammering, potters | **ghats, kilns with smoke** | 1 | **kiln smoke**; Drupada's mound; ghats | potters' quarter, contest |
| Ravines | cut clay walls, ochre | thorn | hard; silence, wind | hide-outs | 4 | Robbers' Table; ravine mouth; river | robbers, gharials on the bank (no model yet: only tracks and splashes) |
| Doab villages | patchwork fields, **High Bank** | single banyans, mango shape | hazy; ox carts, songs | mud villages, each with its own craft | 1 | **Baka's Hill**; High Bank; tank | harvest, wrestling, **cave** |
| Surasena | cow meadows, green | kadamba-like fig, thorn | soft gold; flute, cow bells | cow lanes, blue cloth | 1 | **Govardhana**; river front of Mathura; wrestling ring | **walk round the hill**, butter pots, wrestling |
| Matsya | rock and thorn, orange | thorn, neem | hard white; goats, bulls | **terraces between boulders** | 2 | **Virata's Rocks**; Shami tree; dance hall | bulls, story |
| Matsya hills | bare ridges | thorn | long shadows; echo | hill fort, camps | 4 | **Matsya Peak**; Raiders' Pass; fort | raiders, **high place** |
| Kamyaka | light wood on sand | neem, thorn | dappled; doves | hermitage | 2 | **Kamyaka Rock**; pool; glade | hermit's questions, deer |
| Dvaita | wood round a lake | sal, fig | mirror light; geese, frogs | camp, hermits | 2 | **lotus lake**; Dvaita Hill; Yaksha's pool | **night at the pool**, birds |
| Sarasvati banks | dunes, dry river bed | thorn | glare; wind | few tents | 2 | High Dune; Vinashana; bathing place | **follow the lost river** |
| Kurukshetra | open plain, pools | few | big sky, dust; crows, conches | camps of the war from ch. 12 | 1 to 4 | **camp banners**; lakes; mound of the arrow bed | story, training |
| Trigarta hills | grey-green valleys | pine, thorn | rain light; horns | hill village | 3 | pass; oath ground; peak | chariot road |
| Magadha | **ring of five hills**, dark stone | sal, bamboo-like bush | warm, steamy; drums | stone and timber | 3 | **five hills**; stone wall; hot springs | wrestling pit, **springs, wall walk** |
| Anarta | **sea, sand, palms** | fan palm, thorn | salt haze; waves, gulls (sound only) | white town on the sea | 2 | **fire tower at the harbour**; Raivataka; sea gate | boats, shell seekers, **festival hill** |
| Gandhara | bare uplands, blue far hills | pine, thorn | thin clear; wind, horse bells | flat stone houses, wool | 2 | **Gandhara Height**; horse fair; the school on its terrace | horses, **wool caravan** |

The three far realms are 4 x 4 km each and already open with the story (`from` in the data). They are where a new look costs the least and shows the most.

### 5.5 Roads that lead the eye

- Every king's road gets **one aim per stretch**: it points at a hill, a gate or a smoke. Where the present line does not, we do not bend the road (missions,
  carts and the gold line use it); we put the aim in line with it: a flag mast, a pair of trees, a mound.
- **Avenues**: rows of trees for the last 400 m before a capital, a pair of stone marks at a region's border [NEW].
- **Road looks by region**: pale dust, red rock, black soil, sand, planks in the wet Terai. Colour only.
- **24 kinds of roadside scenes** (`sites.js`), each of 3 to 10 pieces of the kit and at most two people, placed by the road's own numbers, so they are the same
  for every player and need no save: broken chariot; carters' camp; brick kiln; potters' yard; charcoal burners; honey tree; field watch-stand; swing on a banyan;
  threshing floor; mango garden; lotus pond; fish racks; raft landing; dyers' lines; wayside fire altar; burial mound; boundary stones; ascetic's hut; ant hill with a snake;
  salt seller; wrestling pit; elephants' bath; old battle place with vultures; rest house with a well. A third has a small thing to do (one of the ten finger games that
  exist, a wager, a find, a talk).
- Needed for the 450 m rule: about 150 km of main road, 330 stops; 103 named places and villages lie by it today. **So about 200 new ones** (some gaps may keep a view instead).

### 5.6 Eight capitals, eight plans

All stay inside today's square and keep the four gates in the middle of the sides (roads, moat, ferries, missions and the gold line depend on them).
Mission places keep their open circle (`near` in `layout()`), as now.

| town | plan inside | on the skyline | wall | extra |
|---|---|---|---|---|
| Indraprastha | four wide avenues, canals beside them, garden blocks, a lake | golden stepped roof of the Sabha, 26 m | white, high, moat | trees in rows, blue doors |
| Dwaraka | chessboard (true to the Harivamsa) of white houses, harbour street on the west | fire tower at the sea gate, 24 m [NEW] | sea wall, waves at its foot | ships, nets, palms |
| Kampilya | long lanes down to the ghats, potters' and brick quarter | three kilns with smoke; Drupada's hall on a mound, 18 m | red brick colour | potters' square |
| Ahichchhatra | three-sided inner wall, bent streets | bastioned rampart, 14 m | red earth, 12 bastions | grain towers |
| Mathura | crooked cow lanes, river front with steps | row of river houses on high posts; Kamsa's hall, 16 m | low, ochre | wrestling ring, butter market |
| Viratanagara | terraces between boulders, one winding main street | dance hall roof; boulders 12 m high | rough stone | cattle yards outside |
| Girivraja | round streets about a wrestling pit | stone watch towers on the wall; hills all round | **huge rough stones, 6 m** | hot spring channel |
| Takshashila | terraces on the north side, school yards | teachers' long hall on the terrace, 15 m | grey stone | horse market, wool |

The roofs first lose their loud red: tile brown, straw, slate or white by town. New pieces for the box kit (made in code, no download): stepped golden roof, fire tower, kiln, bastion, stone block wall, grain tower, long hall on posts, canal with
steps, garden bed, terrace wall, ship. Eleven shapes, each under 300 triangles. A town on the phone draws houses only from 260 m; the same number of pieces as now, so the same cost.

### 5.7 The sea at Dwaraka

`sea.js`: a coast line west and south of the town, corners (16.6, 5.0), (19.15, 5.0), (19.1, 6.3), (18.6, 6.9), (18.36, 7.5), (18.36, 8.5), (18.6, 9.6), (18.3, 10.9), (16.6, 10.9).
Checked: no settlement, no road and no named place lies in it; two mission places do (`loc_dwaraka_causeway`, `loc_race_road_post`): the causeway should
(the land already gives such places a spit of earth), the race post must be kept dry by moving the corner. The sheet of water that lies under the whole land at 0.65 m shows by itself
wherever the ground is lower: **no new draw**. New: a line of foam at the shore (the river's soft shore exists), swell in the same shader.

## 6. The first town made worth living in

**Now, in the browser (packages M10, M11):**

- **Six districts**, by the old rule books ("guilds in the corners, palace north of the middle, teachers and priests to its north-east" [LATER, Arthashastra 2.3-2.4]):

| district | where (of the walled square) | seen | heard | done |
|---|---|---|---|---|
| King's quarter | north middle | red cloth, guards in pairs, banners 9 m | drums at the watch | court, courier |
| Teachers' and priests' | north-east | white cloth, altars with smoke | chanting | riddles, tales |
| Bazaar | the main street | awnings across the street, garlands, goods | cries | shops |
| Smiths' and wheelwrights' | south-west | black walls, fires, wheels | hammers | hammer game, repairs |
| Potters' and dyers' | south-east | pots, coloured cloth on lines between roofs | wheel, water | pick game, dyes |
| River quarter | east, to the ghats | boats, nets, fish racks, flood marks | bells, water | ferry, rafts |
| School and arena | west | sand, racks | shouts | story, contests |

  Colour is a tint of the wall by place (one small table in the shader). Things are the 39 props that exist plus cloth and flags in one draw.
- **Height:** six timber watch towers of 14 m (code pieces, with a ladder; each is a high place), roof cloths, pigeons. The palace yard gets a **path of banners, a tank
  and two rows of trees**, and a stepped timber upper hall of 20 m set on the middle of the palace (code piece, no wall changes).
- **Alleys:** they exist (1.5 m gaps between blocks), but nothing is there. Twelve get a cloth roof, pots, a sleeping dog, a door light, a find.
- **Roof way:** 12 ladders and 14 planks between roofs in the two west rows, so one can cross half the town above the street. (Climbing and roofs that carry the hero exist.)
- **Doors that open: 12** (now only the king's hall). The 16 rooms of `scene_rooms.js` exist. A door has a hanging lamp; "Enter" (भीतर जाएँ) darkens the screen for under
  half a second and puts him into the room. In each something small: a card game of dice, a cook who gives food, a smith's store, a weaver, an old soldier with a tale, a hide-out,
  a sick house, a bard, a money lender, a midwife, a fire priest, the hero's own lodging with his chest.

**Later, with new tiles (package M13):** bent streets, blocks of 25 to 45 m, houses of three storeys along the bazaar, the palace on a mound of 9 m with steps, a town tank,
a street that ends at the ghats. That is a new run of `world.yml` for `tiles t_08_08 t_08_09 t_09_08 t_09_09` with changed `pipeline/tile_build.py` (`settlement_plan`, `lot_plan`)
and `pipeline/city.py` (`palace`, a third storey in `townhouse`), then `page.yml`. It moves the ground under 113 missions, so it comes last and alone. The patch of doc 22 goes in at the same time.

## 7. Secrets and small finds

- **12 high places** (`finds.js`): climb, press "Look out" (चारों ओर देखो). The picture turns once round (lookout.js), the map is painted 2.5 km about, three rumours appear as
  soft circles, nothing more. They are: a watch tower in Hastinapura, Hunters' Hill, Sal Hill, the Ridge, Matsya Peak, Govardhana, Pine Ridge, High Dune, Dvaita Hill, Gandhara Height, Chaityaka, Raivataka.
- **24 secrets**, one in almost every region, each with a sign one can notice (birds, smoke, a broken wall, a lone lamp), never a map sign before it is found. Some:

| secret | region | the sign | what is there | source |
|---|---|---|---|---|
| The lost river | Sarasvati banks | green reeds in dry sand | follow the bed to where the water comes up again: a clear pool | [EPIC, Shalya Parva] |
| The clay teacher | Kuru wood | flowers fresh every day | Ekalavya's Drona of clay | [EPIC, Adi Parva] |
| Baka's cave | Doab | bones by the path | the man-eater's den, a cart full of old food pots | [EPIC, Adi Parva], the cave [NEW] |
| The four birds | Khandava | birdsong in the burnt wood | the Sharngaka birds' nest that did not burn | [EPIC, Adi Parva] |
| The pool that asks | Dvaita | a crane that does not fly | at night a voice asks one question a night | [EPIC, Vana Parva] |
| The wall that walks | Magadha | a stair in the rock | on the stone wall round all five hills | [ARCH] |
| The drowned steps | Hastinapura | water low in the dry season | steps under the river, a boat with a lamp | [NEW] |
| The bundle in the tree | Matsya | what looks like a corpse in the Shami tree | the hiding place of the arms | [EPIC, Virata Parva] |
| Fire on the sea | Anarta | a light at sea at night | the fire tower's keeper has fallen asleep | [NEW] |
| The hunters' board | Terai | cut marks on a tree | the old game of the elephant catchers | [NEW] |

- **Small finds** (three kinds that exist in `regions.json` but are nowhere in the open land: arrowheads, peacock feathers, grey bowls): 60 of them at roadside scenes and hills, counted on the
  region's card. The 27 star stones stay where they are.
- **The region's card** says how much is left ("7 of 12"), not where.

## 8. Travel that is fun

- **Raft ride** Gangadvara to the ghats of Hastinapura (from 15.2 to 9.3, about 6 km): the river carries, he steers round rocks and sandbanks; 2 to 3 minutes at 45 km/h in the rapids and slower below; `boat.js` and the
  boat rides of missions exist. Also the way to the three islands.
- **The long gallop**: on a king's road, after 10 s of gallop, the camera sinks and widens, dust and drumbeat rise, stamina drops slower on good road. A best time between each two capitals is kept (new flag in the save, old saves simply have none).
- **Ride along**: sit on a caravan's cart or let the horse follow the road (`autopilot.js` exists), look about freely, a companion or bard tells a tale of the place one passes. Skip any time.
- **Down the slope**: sand and scree slide on dunes and gorge sides (slope over 35 %).
- **Short ride by card** stays (`explore.js`), but only from town gates and relay houses, never from the open field, and it costs game time as now. [change of rule, ask the owner]
- **The border moment**: on entering a region its name comes up once, large, with one line and its own sound, 3 s, no button.

## 9. The map screen

### 9.1 How it looks

A **painted cloth**, like a patta picture, not a satellite photo. Light land, dark ink, few colours. Everything is painted by our own code.

| part | colour | drawn |
|---|---|---|
| unpainted cloth (not seen yet) | `#d9c79e` with a fine weave | rivers and king's roads as thin brown sketch lines; region name in grey. **Light, not dark** |
| plain | `#e6d3a3` | small field strokes in groups near villages |
| wood | `#8fa05e` on the ground, tree signs `#4f6b3a` | round crowns, or pines, or palms, by region |
| rock and hills | `#c79a6a`, shadow side `#8a6540` | each landform a drawn hill with a light left and a dark right side; snow peaks white with blue |
| desert | `#efd9a0` | rows of dots along the dunes |
| water | `#2f6f8f`, bank line `#173f55`, light lines `#8fc0cf` | wave lines along the stream; the sea with more |
| king's road | `#7a2f1d` on `#f7ecd0`, 4 px | |
| other road / path | `#8c6a44`, 2 px / dotted | |
| town | wall `#5a3a22`, blocks `#c4835a`, landmark in gold `#d9a02b` | a small drawn picture of the town's own landmark |
| the way | gold `#ffbf2e` with dark edge, 5 px | |
| lettering | ink `#2a1a10` with a light edge; at least 13 px, Hindi 14 px | contrast at least 7 to 1 on every ground |

Region borders follow the land (the same bent noise that the ground uses), a red dotted ink line, never a rectangle. No stripes: a land the story has not opened is unpainted cloth with a small lock sign and "opens in chapter 5" (अध्याय 5 में खुलेगा).
Far realms are **three small round pictures at the edge** ("Dwaraka, far in the west"), tapped to turn the page to that realm. Today they lie beside Panchala, where they are not.

### 9.2 Three zooms, each shows less than now

| zoom | px per km | shows | hides |
|---|---|---|---|
| Land | 19 to 60 | regions with names, rivers with names, hills, woods, 8 capitals as pictures, king's roads, the goal, the hero, the next story mission | every other sign |
| Country | 60 to 400 | villages, all roads, high places, finds found, relay houses, fords, ferries; signs grouped ("5") when nearer than 34 px | house shapes, side letters |
| Town | 400 to 3,000 | streets, blocks with a light and a dark side, districts with names, doors, shops, pastimes | region names |

The layout of all towns is ready at every zoom over 60 (now only over 900). A town whose tile is not made yet is drawn from its plan (`tile_build` placements are in the pack), so there is never a smear.

### 9.3 The layout at 800 x 360

The map fills all 800 x 360. Everything else floats on it. All buttons are at least 44 x 44.

```
 0        96                 250                550            744   800
 +--------+-------------------+------------------+--------------+----+ 0
 | < Back | More              |  KURUJANGALA     |              | +  | 8
 |  84x44 | 84x44             |  herders' land   |              | -  | 60
 +--------+                   |  300x44          |              | me |112
 |                            +------------------+              |lay.|164
 |                                                              |    |
 |                      the map, 800 x 360                      | N  |216
 |                                                              |    |
 | +-------------------+   +---------------------------+        |    |
 | | goal  300 m  200x44|  |  card of the chosen place |                | 266
 | +-------------------+   |  400 x 86                 |        +----+
 | scale 120 x 16          +---------------------------+             | 352
 +-------------------------------------------------------------------+ 360
```

| part | x, y, w, h | English | Hindi |
|---|---|---|---|
| back | 8, 8, 84, 44 | Back | वापस |
| other pages (folded; opens the row of tabs over the map) | 100, 8, 84, 44 | More | और |
| region plate: name, one line, found 7 of 12, danger 1 to 4 dots | 250, 8, 300, 44 | Kurujangala · herders' land | कुरुजांगल · ग्वालों की धरती |
| zoom in / out | 748, 8 and 748, 60, 44, 44 | + / − | + / − |
| to me | 748, 112, 44, 44 | Me | मैं |
| what to show | 748, 164, 44, 44 | Show | दिखाओ |
| north | 754, 216, 32, 32 | N | उ |
| goal chip, a tap goes there and draws the way | 8, 292, 200, 44 | School of Arms · 300 m | शस्त्रशाला · 300 मी |
| scale | 8, 340, 120, 14 | 500 m | 500 मी |
| place card (only when a place is chosen) | 216, 266, 400, 86 | name, one line, **Ride there · Mark · Close** | **वहाँ जाओ · निशान · बंद करो** |
| sheet "Show" (slides in) | 540, 0, 260, 360 | Story, Work, Shops, Finds, Travel, Names (6 switches of 44 px) | कहानी, काम, दुकानें, खोज, सफ़र, नाम |

The switches replace the list of signs: each switch has its sign beside its name, so it is the list of signs too. Phones with a notch: everything at the left moves in by the safe area. The words "Drag, pinch, tap" show
once, for the first three openings. Letters on badges are replaced by pictures (bow, wrestlers, horse, letter, purse, boat); the next story mission keeps its big gold sign. Pad and keys: as now (`padmode.js`).

![Sketch of the new map screen, 800 x 360, with the real roads, rivers, woods and new hills](27/12-new-map-sketch-en.jpg)
![The same in Hindi](27/13-new-map-sketch-hi.jpg)

These two are **sketches** drawn by a small script from the game's own land data, not pictures of the game. They show the colours, the sizes and the places of the parts. The
builder must do better in three things: a name never lies under a card or on another name (the map slides so that the chosen place and the hero are both free), towns get the outline of their own plan, and hills their own shape.

### 9.4 The round map

| | now | new |
|---|---|---|
| size, place | 94 px, top right | 104 px, same corner (buttons left of it keep their places: 4 px less air) |
| reach | 210 m on foot, 430 m riding | 150 m on foot, 230 m at a canter, 420 m at a gallop; slow change |
| town | every house and yard | street `#f2e4c0`, block one flat `#b98a63`, its top 2 px up in `#d4a67c` (raised houses), landmark gold |
| land | dim photo look | same colours as the painted map, hills with a dark side, river `#2f6f8f` with a bank line |
| the way | 4 px gold | 5 px gold with a dark edge; gone behind him |
| signs | up to 10 letters, 8 px | goal, next story, two nearest others; pictures of 14 px; the rest only on the map screen |
| edge | many arrows | goal and next story only; the goal with its metres |
| foes | red dots | same, with a cone when they see him (sneaking) |
| modes | round | Round / Compass strip / Fades after 6 s, in Settings (गोल नक्शा / दिशा पट्टी / अपने आप छिपे) |

![Sketch of the new round map, enlarged four times](27/14-new-radar-sketch.jpg)

Drawn as now on every third picture; the raised blocks are painted once per town piece, so a picture costs no more than today.

## 10. What is made where, and in how many hours

| made in the browser at once (no download) | needs a workflow |
|---|---|
| far world, hills, boulders, sea, town plans and their 11 pieces, roadside scenes, districts, towers, roof way, doors, finds, raft ride, all map work | see below |

| new models, if wanted | files | workflow | time (my estimate) |
|---|---|---|---|
| 10 props: garland rope, awning, brazier, loom, anvil and bellows, potter's wheel, fishing net rack, market umbrella, palanquin, dugout raft | `pipeline/props.py` (`b_...`), `props_plan`, tests | `page.yml` (part "props") | 3 h builder, about 1 h machine |
| animals: rhinoceros, peacock, monkey, wild boar, tiger (doc 12 names them; not in the pack) | `pipeline/animals.py` | `page.yml` (part "animals") | 4 to 6 h builder each two, about 1 h machine |
| trees: mango, bamboo clump, dead trunk | `pipeline/tree/gen.mjs`, `trees` | `page.yml` | 2 h builder |
| Hastinapura rebuilt (section 6) | `tile_build.py`, `city.py`, `dressing.py`, `life_plan.py` | `world.yml` with `tiles t_08_08 t_08_09 t_09_08 t_09_09`, then `page.yml` | 6 to 8 h builder, about 1 h machine (a tile took 40 to 45 s to build, plus setup) |
| a second built town (Indraprastha, 4 tiles) | same | same | 4 h more, and **about 25 MB more download**: not now |

I advise **against** building more towns as tiles: 8 tiles are 36 MB already. The box towns with good plans cost nothing.

## 11. Budget

Added to today's picture on phones. "Lite" is step 2 (2 to 3 GB phones: view 250 m, no grass).

| part | draws | triangles in view: step 0 / lite | memory | download |
|---|---|---|---|---|
| far world | +3 | +4,500 / +3,000 | 1.0 MB | 0 |
| hills | 0 | 0 (same squares, moved up) | 20 kB | 6 kB |
| boulders | +1 | +2,500 / +800 | 0.2 MB | 0 |
| sea | 0 | 0 | 0 | 0 |
| town plans | 0 to +2 | same number of pieces; new shapes +3,000 / +1,500 | 0.3 MB | 10 kB |
| roadside scenes | +2 (one for pieces, one for cloth) | +3,000 / +1,200, one scene at a time in 120 m | 0.3 MB | 12 kB |
| region looks | 0 | 0 | 0 | 5 kB |
| Hastinapura districts, towers, roof way | +3 | +9,000 / +3,000; paid for by drawing 15 % fewer far town pieces on these streets | 0.6 MB | 10 kB |
| doors and rooms | 0 outside; inside a room the town is not drawn (fewer than now) | | 0 | 6 kB |
| finds, travel | +1 | +500 | 0.1 MB | 15 kB |
| map screen | not at the same time as the world | | **one painted sheet of 1,024 x 1,024 for the land (4 MB) and one of 1,024 for the town in view**; now two sheets of about 430 and 320 px plus a picture for each tile | 25 kB |
| round map | 0 | 0 | about as now | 0 |

**Most allowed in all:** open land 70 draws and 260,000 triangles at step 0, 55 and 150,000 on lite; town 99 and 495,000 as today's check says. Since some town views pass that already (section 2), no package may add to the town before as much is taken away there: the "smooth" helper first, then M10. Inside the walls the far world draws only what stands higher than the roofs. The far
world on lite gives most: with 250 m of sight the player there sees the least now. It must not cost frames: M4 is not done until `test_speed.mjs` shows no more than 0.5 ms
more per picture at step 2. If "smooth" lowers `viewDist` or draws, the far world simply begins nearer.

## 12. What must keep working, and how it is checked

| what | touched by | check |
|---|---|---|
| Missions' places (694 places, 808 set points) | hills, sea, town plans, roadside scenes | `check_landforms.mjs` as a real test (`test_landforms.mjs`: no point lifted onto a slope over 12 % without its terrace); `test_places`, `test_walk_places`, `test_dry`, `test_war_camps`, `test_set_ways_land`; scenes keep 40 m from any mission place |
| The way line (radar, carts, companions) | town plans, scenes, sea | `test_gps_land`, `test_town_roads`, `test_roads_ground`, `test_cut_roads`, `test_race_way` |
| Walls and solids | town plans, boulders, towers | `test_walls`, `test_solid_rules`, `test_whole_houses`, `test_roofs` |
| **Old saves** | hills (a saved hero stands at 3 m where now a hill is), town plans (inside a new house) | the save keeps x, y and height; `placeKm` must drop a height that lies more than 2 m under the ground. New part of `test_saves`: saves standing at Govardhana, in the main street of every capital, on the Dwaraka shore |
| Finds and money of old saves | finds | new flags only (`finds:<id>`); missing flag = not found; 27 stones untouched |
| What has been seen (`mapseen`, 250 m cells) | map | same flag, only drawn otherwise |
| Rivers, fords, ferries | sea, islands, hills | `test_river_edges`, `test_shore`, `test_wade` |
| Built tiles' edges | hills | no landform within 130 m of a built tile (the check says so today) |
| Chases, archery lines and scenes that need free sight | hills, boulders | run `test_all_missions` for missions with a place within 600 m of a new hill (list from the check) |
| Speed and memory | all | `test_speed` at step 0 and 2, `test_thermal`; the "smooth" helper's own checks |
| The look | all | the same 14 pictures as in this document, before and after, looked at by a person |
| Words | all | `tests/test_texts.py`, short English and Hindi |

## 13. Build packages

One builder each. "Owns" means nobody else touches the file at that time. Shared files are only touched in M0.

| no | package | hours | owns (new files in bold) | needs | tests |
|---|---|---|---|---|---|
| **M0** | Seams: empty new files and one-line calls to them in `main.js`, `land.js`, `spec.js`, `height.js`, `towns.js`, `ambience.js`, `ui.js`; old height under the ground in `placeKm` | 1 | all of these, for this hour only | – | build, `test_world`, `test_saves` |
| **M1** | Painted map: cloth, hills, woods, waves, towns at every zoom, bent borders, far realms as pages | 4 | `ui/mapland.js`, `ui/mappaint.js`, **`ui/map_art.js`** | M0; hills' names from `landforms.json` | `test_mappaint`, `test_world`; pictures at 19, 60, 160, 420, 1,500 px per km in both languages |
| **M2** | Map page: full screen, floating parts, card, "Show" sheet, grouped signs, pictures instead of letters | 3 to 4 | `ui/map.js`, `ui/radar_kinds.js`, **`ui/map_page.js`**, **`ui/map_css.js`** (`ui.js buildMap` becomes one call in M0) | M0 | `test_mapflow`, `test_menus`, `test_touchwords`; every button at least 44 px at 800 x 360 and 640 x 360 |
| **M3** | Round map. **Quick and seen at once** | 2 to 3 | `ui/radar.js`, **`ui/radar_draw.js`** | – (can start before M0; uses its own colours table) | `test_radar`, `test_gps_land`, `test_hud`, `test_hudmode` |
| **M4** | Far world | 4 | **`render/farworld.js`**, **`land/far_shapes.js`**, `render/landmarks.js` | M0; takes hills through `height()`, so it works before and after M5 | new `test_farworld`: from the ghats, the south field and three roads the landmark differs from the haze; draws +3; `test_landmarks`, `test_speed` |
| **M5** | Hills, gorges, passes, terraces, boulders | 3 to 4 | **`land/forms.js`**, **`land/rocks.js`**, `land/height.js` | M0 | new `test_landforms`, `test_places`, `test_dry`, `test_roads_ground`, `test_saves` |
| M6a | Town plans 1: the frame, Indraprastha, Kampilya, Mathura, Ahichchhatra | 4 | `land/towns.js`, **`land/town_plans.js`**, **`land/town_pieces.js`** | M0 | `test_places`, `test_walls`, `test_gps_land`, `test_town_seen` |
| M6b | Town plans 2: Dwaraka, Girivraja, Viratanagara, Takshashila | 3 | **`land/town_plans_far.js`** | M6a's frame (after its first hour) | same |
| M7 | Roadside scenes, avenues, border stones | 4 | **`land/sites.js`**, **`land/sites_words.js`** | M0 | new `test_sites`: no gap over 600 m, 40 m from missions, none on a road or in water |
| M8 | Sea, shore, islands, log bridges | 3 | **`land/sea.js`**, `render/waterside.js` | M5 merged (both change heights) | `test_shore`, `test_river_edges`, `test_dry` |
| M9 | Regions' looks: ground, three trees, light, haze, sound, name on entering | 3 to 4 | **`land/region_look.js`**, `land/flora.js`, `audio/ambience.js` | M0, M5 | `test_green`, `test_night`, `test_sound`; one picture a region |
| M10 | Hastinapura 1: districts, awnings, towers, alleys, roof way, palace yard | 4 | **`game/town_districts.js`**, **`game/roof_way.js`** | M0 | `test_street_run`, `test_street_lanes`, `test_roofs`, `test_folk_draws`, `test_speed` |
| M11 | Hastinapura 2: 12 doors | 4 | **`game/town_doors.js`**, **`game/town_doors_words.js`** | – (rooms exist) | `test_rooms`, `test_room_ways`, `test_saves` (saved in a room: comes back at the door) |
| M12 | Finds: 12 high places, 24 secrets, 60 small finds | 4 | **`game/finds.js`**, **`game/finds_spots.js`**, **`game/finds_words.js`**, `game/lookout.js` | M5, M7 | new `test_finds`: each can be reached on foot, none in water or wall |
| M13 | Travel: raft ride, long gallop, ride along, slide | 4 | **`game/raft_ride.js`**, **`game/road_ride.js`** | M0, M8 for the islands | `test_boat_loads`, `test_rides`, `test_wade` |
| M14 | New Hastinapura tiles | 6 to 8 | `pipeline/tile_build.py`, `city.py`, `dressing.py`, `life_plan.py`; doc 22's patch | alone, last, after the missions' planner is done | `tests/test_world.py`, `test_curio`, `test_mystery`, `test_places`, all missions |
| M15 | New props, animals and trees | 3 to 6 | `pipeline/props.py`, `animals.py`, `tree/` | any time | `test_prop_shapes`, `test_props_drawn` |
| M16 | One walk through all, by eye, day, evening, night; the numbers of section 2 again | 3 | tests and pictures only | the set before it | |

**Order**

1. M3 at once (quick). M0 beside it.
2. **First set, all five at once: M1, M2, M3, M4, M5.** Then M16 on it. This is where the owner sees another world: hills, towns on the skyline, a beautiful map.
3. Second set, at once: M6a (M6b one hour later), M7, M9, M10, M11.
4. Third set, at once: M8, M12, M13, M15.
5. M14 alone, only if the owner still finds the first town too even.

About 55 hours of work in all; with five builders at once the first set is one long evening, everything about three rounds.
With three builders the first set is M3 + M4 + M5, then M1 + M2.

**With the other plans.** Missions: long missions can use the high places, the pass, the gorge, the raft and the doors; new mission places must be added to `locations.json` before M5's check
runs. Endings: the region's card and the finds are a natural count for "how did he live". "Hd" owns near textures and sizes: we add none. "Smooth" owns memory and draws: the table of section 11 is for it to refuse.

## 14. What I am not sure of

- **People and animals**: see section 2. How full the streets and roads are must be judged on a real phone, or with those three switches on and a few minutes of play.
- **Real phones**: all numbers are from this machine's software drawing. The cost of the far world on a weak phone is my estimate until M4 measures it.
- **Do hills break a mission?** The set points are clean. Lines between points (chases, sight for arrows, scenes' cameras) are not checked. That is why section 12 asks for a run of the missions near each hill.
- **Are the hills big enough to the eye?** 15 to 32 rows of 360. To be judged on the first picture of M4.
- **The Bharata map**: far realms as pages is a change of an idea the owner once asked for ("all Bharata"). The outermost zoom stays; only the realms' false place beside Panchala goes. Ask him.
- **Short ride only from gates** makes the road matter more but may annoy. Ask him.
- **Sources**: search extracts only, no page opened. Govardhana's real height, Takshashila's hills and Kampil's mound are from memory or geo.txt.
- Hours of the workflows are guesses from the old runs' 40 to 45 s a tile; props and animals were not timed.

## 15. Sources

[1] Ghost of Tsushima's landmarks: <https://gamedeveloper.com/design/a-taxonomy-of-weenies-the-landmarks-that-define-i-ghost-of-tsushima-i->
[2] GDC talk on its exploration: <https://gdcvault.com/play/1027399/Exploration-in-Ghost-of-Tsushima>
[3] Crafting the world of Tsushima: <https://blog.playstation.com/2020/07/09/crafting-the-world-of-tsushima/>
[4] Points of interest and their variety: <https://medium.com/my-games-company/how-to-make-an-exciting-open-world-the-pois-diversity-rule-90de6d748eac>
[5] Content spacing in free-roam games: <https://gamedeveloper.com/design/the-importance-of-content-spacing-and-level-design-in-free-roam-games->
[6] The 40-second rule, with measures of RDR2 (forum): <https://resetera.com/threads/40-second-rule-of-open-world-games.142132>
[7] RDR2 review, limited fast travel: <https://www.gameinformer.com/review/red-dead-redemption-ii/an-open-world-western-for-the-ages>
[8] GTA V map overview: <https://www.exitlag.com/blog/gta-v-5-map-overview-layout-and-regions/?from=gta>
[9] Los Santos: <https://www.gamesradar.com/los-santos-gta-grand-theft-auto-iconic-city>
[10] GTA VI regions: <https://www.redbull.com/gb-en/gta-6-biomes-map-explained>, <https://www.gamerguides.com/grand-theft-auto-vi/maps/state-of-leonida/regions>
[11] GTA VI reviews: <https://beebom.com/gta-6-review/>, <https://wccftech.com/review/grand-theft-auto-vi-review/>, <https://kotaku.com/grand-theft-auto-6-the-kotaku-review-2000757842>
[12] GTA VI round map: <https://www.gtaboom.com/gta-6-minimap-c6d7>
[13] Assassin's Creed Odyssey: <https://pcgamer.com/assassins-creed-odysseys-exploration-mode-kills-quest-markers-and-its-about-damn-time>, <https://news.ubisoft.com/en-us/article/348038/assassins-creed-odyssey-the-game-that-greece-built>
[14] The image of the open-world game: <https://cs.wellesley.edu/~pmwh/mvmap/papers/open_world_elements/open_world_elements.html>
[15] Realism and legibility: <https://gamedeveloper.com/design/realism-and-legibility-in-open-world-level-design>
[16] Android geometry guide: <https://developer.android.com/games/optimize/geometry>
[17] Faking draw distance in mobile games: <https://gamedeveloper.com/production/fake-it-til-you-make-it-faking-extended-draw-distance-in-mobile-games>
[18] One low mesh for the far land: <https://discussions.unity.com/t/distant-terrain-rendering-low-poly-mesh-or-terrains/786346>
[19] Hastinapur: <https://en.wikipedia.org/wiki/Hastinapur>
[20] Indraprastha in the Adi Parva: <https://sacred-texts.com/hin/m01/m01210.htm>, <https://www.wisdomlib.org/hinduism/essay/archaeology-and-the-mahabharata/d/doc1527582.html>
[21] Dvaraka: <https://en.wikipedia.org/wiki/Dv%C4%81rak%C4%81>
[22] Girivraja in the Sabha Parva: <https://en.krishnakosh.org/krishna/Mahabharata_Sabha_Parva_Chapter_21>
[23] The stone wall of Rajgir: <https://en.wikipedia.org/wiki/Cyclopean_Wall_of_Rajgir>
[24] Ahichchhatra: <https://en.wikipedia.org/wiki/Ahichchhatra>, <https://livehistoryindia.com/story/trails/ahichhatra>
[25] Bairat: <https://www.outlooktraveller.com/destinations/india/bairat-an-offbeat-secret-near-delhi>
[26] Kamyaka, Dvaita: <https://en.wikipedia.org/wiki/Kamyaka_Forest>, <https://en.wikipedia.org/wiki/Dvaita_Forest>
[27] Khandava in the Adi Parva: <https://sacred-texts.com/hin/m01/m01231.htm>
Also: `docs/research/geo.txt`, docs 04, 12, 18, 22.
