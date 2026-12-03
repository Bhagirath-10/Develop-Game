# 12 · The living world: townsfolk, guards, soldiers, animals and traffic

Game: **RATHAYUGA — Rise of a Maharathi** (working title, doc 07). Engine: **Unity 6, URP**.
Platforms: PC, Android, iOS. Three heroes: the Sainik (`p_sainik`), Bhanu (`p_bhanu`), Vasanti (`p_vasanti`).

This document fills the gap "Crowd and combat AI" of [00-review.md](00-review.md) part 5.1 for the
**open world**: the people, animals, carts and boats that make the world feel alive. (Fighting AI is
in doc 08 C14.) It turns doc 02 B13 ("NPC daily life") and doc 01 2.4–2.6 (population by zone and
time, scenarios, budgets) into one system with real numbers.

It covers: daily schedules of townsfolk (like RDR2 routines), scenario points (places where people
do things), population by zone and two-hour slot (like the GTA `popcycle`), guards and the **witness
loop** of the king's men (doc 02 B6), soldiers in camps, animals (herds, wild animals, legendary
animals like RDR2), traffic of carts and chariots, river traffic, how people react to the hero
(greet, taunt, calm like RDR2), story changes by chapter, and crowd sizes for phones and PC.

**Data file made with this document:**

| file | what is in it | checked by |
|---|---|---|
| [`game/world/population.json`](../../game/world/population.json) | 12 slots, 2 platforms, 12 day blocks, 58 schedules, 84 ambient profiles, 84 scenarios, 30 zone kinds, 26 regions with their law, **172 zones** × 12 slots, road traffic (18 roads), river traffic (10 rivers), 22 chapter and event changes, 12 legendary animals, activity patterns of 61 animals | [`game/schema/population.schema.json`](../../game/schema/population.schema.json), [`tests/test_population.py`](../../tests/test_population.py) |

The file uses the ids of [`game/characters/roster.json`](../../game/characters/roster.json)
(ambient types and animals), [`game/world/regions.json`](../../game/world/regions.json) (regions,
settlements, points of interest, roads, rivers) and [`game/items/mounts.json`](../../game/items/mounts.json)
(carts, chariots, horses, boats). The test checks every link.

---

## How to read this document

| tag | meaning |
|---|---|
| **[GTA]** | How Rockstar does it in GTA V, RDR2 or GTA VI. "(search extract)" = taken from a search result summary, because the page itself could not be opened in this session. "(mem)" = from memory, not checked. |
| **[EPIC]** | From the Mahabharata (through our research notes in `docs/research/`). |
| **[ARCH]** | Archaeology and history. |
| **[GUESS]** | A reasonable guess. |
| **[DESIGN]** | Our decision. All numbers are first values to test. |

**Note on research.** Web search worked in this session. The hosts `rdr2.org` and `gamesradar.com`
could not be opened directly, so facts from them are from the search extract only. Most Rockstar
facts below come from fan guides and press, not from Rockstar's own files; we mark how sure we are.

Words used:

| word | meaning |
|---|---|
| **ambient type** | a kind of street person from the roster, e.g. `a_farmer`, `s_palace_guard` (doc 01 2.3) |
| **zone** | an area with one population mix, e.g. `hastinapura_market` |
| **slot** | one of the 12 two-hour parts of the game day (00–02, 02–04 … 22–24) |
| **d** | people per hectare (100 m × 100 m) on PC at density 100% |
| **w** | the share of each ambient type in a slot, in whole percent (adds up to 100) |
| **scenario** | a thing to do at a fixed point, with 1–3 animation loops (GTA `WORLD_HUMAN_…`) |
| **block** | one step of a day plan: SLEEP, WORK, EAT … |
| **temper** | how a type reacts to the hero: timid, calm, normal, proud, tough, guard, soldier, wary, hostile |
| **near / middle / far ring** | distance bands round the camera where AI runs in full, in simple form, or only as numbers |
| **game time** | a game day is **48 real minutes** (doc 02 B13), so **1 game hour = 2 real minutes** and one slot = 4 real minutes |

---

## Quick summary

| question | answer [DESIGN] |
|---|---|
| How does the game know who is where? | Like GTA's `popcycle`: each of **172 zones** has, for each of **12 slots**, a density `d` and a mix `w` of ambient types. The spawner reads it round the camera. |
| What do people do? | Each type has 1–3 **schedules** (12 blocks, one per slot). A block points to a **scenario**: `SELL_FROM_MAT`, `HAMMER_ANVIL`, `BATHE_RIVER` … 84 scenarios in all. |
| How full is Hastinapura? | About **950 people** in the whole walled city at late morning (10–12), about **75** at 02–04. Within 150 m of the hero in the busy market: up to **113** on PC, **14** on a phone. |
| Who catches criminals? | The **king's men** with the RDR2 **witness loop**: a witness must reach a guard or gate (or a runner must reach the town) before the kingdom knows. 3 guard shifts cover the day (04–12, 12–20, 20–04). |
| Where is no law? | Forests, ravines, the Doab villages, the far hills: 9 regions have no king's men. Villages there take their own revenge. |
| Animals? | 61 animal kinds with day/night patterns and herd sizes (cows 20–200). **12 legendary animals**; the great tusker is **captured**, never killed. |
| Traffic? | Carts, chariots, riders and pack animals per km of road per slot. King's road: **2–6 carts per km by day**, under 1 at night (doc 09 C8). Five army and caravan **columns** in story chapters. |
| Boats? | Dugouts and river boats per km of river per slot; ferries every **180 real seconds** from 05:00 to 20:00. No boats on the shallow Sarasvati. |
| Reactions? | **Namaskara** (greet), **Taunt**, **Calm** (doc 02 B12) answered by temper, Dharma band, weapon in hand, warrior grade and the hero's birth (suta, servant). |
| Crowd caps? | PC: **120** full-AI people, 250 simple, 600 far cards, 40 animals. Phone: **32**, 80, 200, 14. Same as the battle caps of doc 08 C12.7. |
| How does the story change it? | **22 changes**: banners in ch2, a building site at Indraprastha in ch6, silence after the dice in ch10, soldiers in the streets in ch13, mourning in ch17–18, festivals, the monsoon. |

---

# Part A — How Rockstar does it

## A1. Population zones and two-hour slots (GTA)

**[GTA]** GTA IV and GTA V cut the map into **population zones**. A file called **`popcycle`**
("population cycle") says, for each zone, how many people, cars, parked cars and **scenario people**
appear, and which groups of people and cars are used. A modding guide for GTA IV says it "decides how
many peds, scenarios, cars and parked cars are present and even tells the game what kind of peds to
use in which district". (search extract, nexusmods GTA IV) A GTA V traffic mod guide says each area
is cut into **twelve time slots of two hours**, and the shares of each line **add up to 100%**.
(search extract, Traffic Plus guide; it covers cars, not people.)

**[GTA]** GTA V on PC has two sliders, **Population Density** and **Population Variety**, which change
how many and how many different people and cars appear. (search extract, AVG guide) The settings file
also holds `CityDensity`, `PedVarietyMultiplier` and `VehicleVarietyMultiplier`; players who raise
them too far crash the game. (search extract, GTA5-Mods) A community script lets players set the
density of moving traffic, parked cars, people and "**scenario** pedestrians (people sitting on
benches or talking with each other)" apart, but never above the base game's maximum. (search extract)

**What we take:** the same grid of zones × 12 slots, the rule "shares add up to 100", separate
numbers for walkers, scenario people, carts and animals, and one density slider on PC.

## A2. Scenarios (GTA)

**[GTA]** GTA V places people at **scenario points**: fixed spots where a person spawns already doing
something. Community lists name many `WORLD_HUMAN_…` scenarios (smoking, drinking, cheering, yoga,
janitor, jogging, binoculars, guard patrol) plus `PROP_HUMAN_…` (using a bench or machine) and animal
scenarios. Some scenarios only work with some body models. (search extract, Pastebin lists) A mod
author notes that scenario spots "cannot be used by peds, they can only SPAWN into those spots already
performing an action". (search extract, "do ped stuff")

**What we take:** scenario names in the same style, and the rule that each type has its own list of
scenarios it may use (`who` in our file).

## A3. Daily routines (RDR2)

**[GTA]** People who followed RDR2 townsfolk for a whole day (mostly in Valentine) found written
routines: wake, go to work, eat, drink, sleep, repeat. A sheep-yard worker starts at **8 a.m.**; a
stable hand at **7:15 a.m.** and shelters from rain during his shift; one man finished work about
**9 p.m.**, drank at the saloon and went home to bed just after **midnight**; another seems to sleep
at the saloon. These are small hand-tracked samples, not Rockstar's own numbers. (search extract,
Business Insider, mein-mmo, Rockstar Intel, Screen Rant)

**[GTA]** Doc 02 A13 already notes that a story about an "80-page script for every NPC" was later
corrected by Dan Houser, so we do not use that number.

**What we take:** each type has a day plan in time blocks; people really go home to sleep; rain
sends them under roofs; a few odd ones (drinkers, gamblers) live at night.

## A4. Reactions to the player (RDR2 and GTA VI)

**[GTA] RDR2.** Holding the interact button near a person opens **Greet / Defuse** and
**Antagonise**. Greeting someone who has seen you do good gets praise. Antagonising can start a fight;
antagonising a sheriff makes him draw his gun almost at once. Defusing is possible but not certain:
after a knock-out in front of a lawman you can sometimes defuse and walk away with a warning. With
low honour, strangers are more likely to run away or attack. Guides disagree on whether greeting the
same person again gives more honour. (search extract, Kotaku, Fextralife, GamesRadar) The system grew
out of Rockstar's game *Bully*. (search extract, GamesRadar)

**[GTA] GTA VI (released 19 November 2026).** Rockstar North's Rob Nelson said the RDR2 interaction
system **returns "much further"** in GTA VI, with more dialogue and context. People get **personality
traits**; their reaction depends on "temperament, aggression, where they are, what they have seen,
and how the player has behaved towards them". Some flee, some confront, some escalate. A long gun
**slung on the back** is "generally fine"; the same gun **held in the hands** makes crowds edge away
or scatter. (search extract, TweakTown, GTA Intel, GamesRadar headline, from an Edge interview) The
greet-or-antagonise idea started as a prototype by Rockstar's Mark Tennant around 2014–2015. (search
extract, GamingBolt, from Jason Schreier) Headlines say GTA VI people have **over 600,000
animations**, against about **55,000** in GTA V. (search extract, headline only) A review story tells
of a man hit by a car who wanted to sue, and the player got paid as a **witness**. (search extract,
TweakTown on a Bloomberg review)

**What we take:** a small set of **tempers** that decide flee, confront or report; a weapon **on the
body** is fine, a weapon **in the hand** scares people; reactions change with the hero's reputation.

## A5. Witnesses and the law (RDR2)

**[GTA]** In RDR2 a **witness** links a crime to a bounty. If nobody reports, nothing happens and the
bounty stays the same. A witness who **recognises** you starts the wanted state at once; crimes
repeated in the **same outfit and mask** skip the witness step. You can stop a witness by threatening
him, a warning shot, aiming, or the "stop witness" input; killing him is risky, because others who see
it make the crime worse. Unpaid bounties send **bounty hunters** after about **12 game hours**; you pay
at a post office to clear a region. (search extract, rdr2.org, Shacknews) Fan guides say a masked hero
is often not known by townsfolk, but **lawmen see through masks**, and bounty hunters may know your
horse or weapon. Guides disagree on how much an outfit change helps. (search extract, GameRevolution,
Steam threads) One RDR2 mod changes law dispatch to depend on distance from town ("rural ~500 m, local
~1.5 km"); **that is a mod, not the base game**. (search extract, Nexus Mods)

**What we take:** the witness → report → law chain of doc 02 B6, ways to stop a witness, "the same
clothes are known again", and a regional bounty. Our period has no post office; doc 02 B6 uses the
court (*sabha*) instead.

## A6. Animals (RDR2 and GTA VI)

**[GTA] RDR2** has **about 200 species** of animals, birds and fish (Rockstar, 2018). Guinness counts
**227** with horse breeds and legendary kinds. Game Informer saw **large herds on the move** and
"dangerous predators seeking out prey": you are "both the hunter and hunted". **Scavengers** sniff out
carcasses. Some small animals are only for life and cannot be hunted. (search extract, Windows Central,
Guinness, Game Informer, VideoGamer)

**[GTA] RDR2 legendary animals:** **16** legendary animals (not counting fish). The map of them is
given in **chapter 2**. They live in **fixed places** and **do not spawn until the player starts
tracking** (following yellow clues). They are larger, stronger and harder to kill. Some open only
after story points; the epilogue ones are in the south-west. Their pelts go to a **trapper** before
they rot. There are also **14 legendary fish**. (search extract, Fextralife, PowerPyx, Shacknews,
GamesRadar)

**[GTA] GTA VI:** more than **170 species** (alligators, manatees, flamingos, iguanas, rhesus macaques
and more). Wildlife has **Rare, Discoverable and Legendary** tiers and a logbook. Fan wikis describe a
predator-prey ecosystem. (search extract, Insider Gaming, Exputer from Game Informer)

**What we take:** fixed legendary animals that appear only when tracked, opened by chapter; herds;
predators that hunt herds; scavengers at bodies; a mix of "life only" animals and huntable ones.

## A7. Lessons for us

| Rockstar | lesson | our answer |
|---|---|---|
| `popcycle`: zones × 12 slots × shares | data, not code, decides the crowd | `population.json` zones and slots (C7–C9) |
| scenario points | people look busy without pathfinding | 84 scenarios, points per hectare per zone kind (C6) |
| RDR2 routines | people sleep, work, eat at believable times | 12 blocks, 58 schedules (C3–C4) |
| RDR2 Greet/Antagonise/Defuse; GTA VI traits | the player talks to anyone; answers depend on the person | 9 tempers × 3 verbs (C12) |
| RDR2 witness | no witness, no crime | witness loop with real runners (C10) |
| RDR2 herds, predators, legendaries | wild land feels alive and dangerous | 61 animals, patterns, herds, 12 legendaries (C13–C14) |
| GTA V density slider | weak machines need fewer people | density factor + caps per platform (C18) |

---

# Part B — Period truth: who lived and moved in the epic age

## B1. People of town and village

- **[EPIC]/[ARCH]** Attested work: chariot-maker (*rathakara*), carpenter (*takshan*), smith
  (*karmara*), potter, weaver, cowherd (*gopa*), ferryman (*navika*), physician, bard (*suta*),
  wrestler (*malla*), dice player (`society.txt`). These are our 84 ambient types (doc 03).
- **[ARCH]** Towns of this age were small, of mud and mud-brick (`geo.txt`). Our cities are game size
  (doc 04 B5), so our crowds are game size too.
- **[EPIC]/[GUESS]** The fire offering at **dawn and dusk** (*agnihotra*) and bathing at the river at
  dawn shape the day (doc 02 B13). We use them as the **RITE** block (C3).
- **[EPIC]** Food: grain boiled with milk, cakes, barley, milk products; drink: *sura* (grain beer)
  (`society.txt`). Hence the night drinkers and the `BRAWL` scenario.
- **Never in our world** (doc 03 Part 8, doc 10 B5): temples, coins, idols, letters, stirrups,
  saddles. The test checks that no scenario, zone kind, zone or legendary name uses those words.

## B2. The watch and the law

- **[EPIC]** There is no police. The king has armed men, a chamberlain and a court that judges
  (doc 02 B6). **[GUESS]** Towns had gate guards and watchmen. **[LATER]** The Arthashastra's city
  officers and spies are centuries later; we use spies (`s_spy`) lightly.
- **[EPIC]** News travels by **runner, conch and drum**. That is our witness loop.
- **[EPIC] (mem, to check)** At **Ekachakra** (our `doab_villages`) the townsfolk had to feed the
  demon Baka because **no king protected them**. We use this: the Doab villages have **no king's men**.

## B3. Soldiers and camps

- **[EPIC]** The army has four arms (*chaturanga*): chariots, elephants, horse, foot. The smallest
  unit, the **patti**, is 1 chariot, 1 elephant, 3 horse, 5 foot (Adi Parva, `society.txt`).
- **[EPIC]** Before the war both sides camp at Kurukshetra (our `pandava_camp`, `kaurava_camp`), with
  cooks, smiths, physicians, washers and followers (`s_camp_follower`).
- **[EPIC]** The rules of fair war protect drivers, drummers, weapon carriers and the wounded
  (doc 08 B3). Our stretcher bearers and drummers are protected people.

## B4. Animals

- **[EPIC]** Cattle are wealth; cattle raids start wars (the raid on Matsya, `society.txt`). A cow is
  worth 4 nishka (doc 10). So herds are big, guarded, and stealing them is a serious crime.
- **[EPIC]/[GUESS]** The forests of the epic (Khandava, Kamyaka, Dvaita) are full of deer, boar,
  tigers, elephants and snakes. Lions lived in north-west India in this period **[GUESS]**; we keep the
  lion only in the Matsya hills.
- **[GUESS]** The dusk hour when herds come home is called *go-dhuli* ("cow dust") in later Indian
  usage. We use the picture, not the word, in the game text.

## B5. Roads and rivers

- **[DESIGN] from doc 04 B6:** 18 named roads, most of them "king's roads"; carts are our traffic
  (doc 09 C8). **[EPIC]** Satyavati rowed a ferry: ferrymen and fishers are old trades.
- **Rivers** are highways: dugouts for fishing, river boats for goods, ferry barges at 9 ferry points
  (doc 09 C9). The Sarasvati, Drishadvati and Hiranvati are too shallow for boats.

---

# Part C — Our design

## C1. Overview: how the pieces fit [DESIGN]

```
roster.json (who exists)     regions.json (where)      mounts.json (vehicles)
        \                           |                          /
         \---------------- population.json ------------------/
                                   |
  every 0.5 s, for the zones round the camera:
  zone + slot + chapter + events + weather  ->  target count and mix of people, animals, carts, boats
                                   |
  spawner: pick a type by weight -> pick one of its schedules -> block of this slot -> scenario
                                   |
  AI tier by distance: near = full AI (speech, reactions, witness)  middle = simple walkers  far = cards
```

## C2. Time: the 12 slots [DESIGN]

| slot | hours | name | slot | hours | name |
|---|---|---|---|---|---|
| 0 | 00–02 | deep night | 6 | 12–14 | midday |
| 1 | 02–04 | last watch | 7 | 14–16 | afternoon |
| 2 | 04–06 | before dawn | 8 | 16–18 | late afternoon |
| 3 | 06–08 | sunrise | 9 | 18–20 | dusk |
| 4 | 08–10 | morning | 10 | 20–22 | evening |
| 5 | 10–12 | late morning | 11 | 22–24 | night |

One slot is **4 real minutes**. At a slot change nobody pops in or out: the target count **blends
over the first 30 game minutes (1 real minute)** of the new slot, and people whose block changes
**walk** to their next place.

## C3. The 12 day blocks [DESIGN]

| block | scenario | outside? | notes |
|---|---|---|---|
| `SLEEP` | `SLEEP_MAT` | no | inside a house; outdoors only in camps (camp zones place `SLEEP_MAT` points) |
| `HOME` | `SIT_DOOR` | no | inside; **10%** (`door_share` 0.1) sit at the door and are seen |
| `OFF` | — | no | not in the world (used by night drinkers by day) |
| `WAKE` | `WAKE_UP` | yes | stretch, rinse mouth and face at the door |
| `RITE` | `BATHE_RIVER`, else `PRAY_SUN` | yes | bathe if water is within **300 m**, else pray to the sun |
| `COMMUTE` | `WALK` | yes | walk to the next place |
| `WORK` | `@1` | yes | the **first** scenario of the type in the roster |
| `WORK2` | `@2` | yes | the **second** scenario (the first again if the type has one) |
| `EAT` | `EAT_MEAL` | yes | leaf plate or bowl |
| `REST` | `SIT_SHADE` | yes | shade at midday |
| `SOCIAL` | `TALK_GROUP` | yes | 2–5 people talk |
| `MARKET` | `WALK_MARKET` | yes | stroll, stop, haggle |

## C4. Schedules [DESIGN]

There are **58 schedules**, each a row of 12 blocks. Each ambient type has a **profile** with 1–3
schedules; a new person takes one **evenly** (a schedule listed twice counts twice: `s_gopa` is 2/3
day herder, 1/3 night watch at the pens). Some important rows (`S`=SLEEP, `H`=HOME, `W`=WORK,
`W2`=WORK2, `R`=REST, `E`=EAT, `So`=SOCIAL, `C`=COMMUTE, `Wk`=WAKE, `Ri`=RITE, `M`=MARKET):

| schedule | 00 | 02 | 04 | 06 | 08 | 10 | 12 | 14 | 16 | 18 | 20 | 22 | used by |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `field_man` | S | S | Wk | C | W | W | E | R | W2 | C | H | S | farmer |
| `stall_keeper` | S | S | S | Wk | W | W | R | W | W | So | H | S | merchant |
| `early_seller` | S | S | W | W | W | W2 | H | R | H | H | S | S | milk and garland sellers |
| `craft` | S | S | Wk | W | W | W | E | W | W | So | H | S | smith, potter, chariot-maker … |
| `townsman` | S | S | Ri | Wk | M | M | H | R | So | So | H | S | townsman |
| `priest` | S | S | **Ri** | W | So | So | E | So | R | **W** | H | S | fire offering at dawn and dusk (doc 02 B13) |
| `drinker` | W | S | S | S | off | off | off | off | So | W | W | W2 | sura drinker |
| `guard_a` | S | S | **W** | **W** | **W2** | **W** | H | H | R | H | S | S | shift A: **04–12** |
| `guard_b` | S | S | S | Wk | H | R | **W** | **W2** | **W** | **W2** | H | S | shift B: **12–20** |
| `guard_c` | **W** | **W2** | H | S | S | S | Wk | R | H | H | **W** | **W2** | shift C: **20–04** |
| `soldier` | S | S | Wk | W | W | W2 | E | R | W | So | So | S | drill by day |
| `sentry` | W | W | W | Wk | S | S | S | E | R | So | W | W | night watch in camps |
| `gopa_night` | W | W | W2 | S | S | S | S | R | W | W2 | W | W | night watch at the cattle pens |
| `bandit` | H | S | W | W | H | S | S | H | W | W | W | H | robbers work at dawn and dusk |
| `night_clan` | W | W | W | S | S | S | S | R | Wk | W | W | W | forest clan ("rakshasa") lives by night |

The other 43 rows are in the file. The test checks that **nobody is placed in a slot where all of
his schedules say SLEEP or OFF**, and that the **three guard shifts cover all 12 slots** (there is
never an hour without a watch).

**Shift change [DESIGN].** At 04:00, 12:00 and 20:00 the old guard waits until the new one arrives
(no gap), then they talk for **20 real seconds** (`TALK_GROUP`). During that talk both have awareness
gain ×0.5 (doc 08 C8.2): a small, fair stealth window, like a changing of the guard in a heist film.

## C5. Ambient profiles and tempers [DESIGN]

Every one of the **84 roster ambient types** has exactly one profile (`schedules`, `temper`).

| temper | count | examples | in one line |
|---|---|---|---|
| `normal` | 27 | townsman, cook, potter, ferryman | everyday people |
| `proud` | 11 | merchant, minister, goldsmith, herald, chariot warrior, visiting king | want respect, call guards |
| `tough` | 11 | farmer, porter, smith, drinker, cattle guard, hunter, cart driver | may fight back |
| `soldier` | 10 | foot soldier, archer, horseman, charioteer, drummer | soldiers off and on duty |
| `calm` | 9 | priest, ascetic, elder, student, physician, mourner | never fight; bless or walk away |
| `timid` | 7 | child, sweeper, pilgrim, attendant, refugee, stretcher bearer | flee early |
| `wary` | 5 | Nishada, Naga, Kirata, forest clan, Gandharva | do not deal with kings' men; trust slowly |
| `hostile` | 2 | road robber, Abhira raider | attack on sight |
| `guard` | 2 | palace guard, doorkeeper | **the watch** of the witness loop |

## C6. Scenarios [DESIGN]

The file lists **84 scenarios**. Each has `who` (types allowed, or `any`), `loops` (1–3 animation
loops, doc 01 2.5) and `night: true` when it is also used after dark (with a torch or fire). The
test checks that every scenario named in the roster exists and every user is a roster type.

| group | scenarios |
|---|---|
| home and village | `WAKE_UP`, `SLEEP_MAT`, `SIT_DOOR`, `SIT_STEPS`, `SIT_SHADE`, `EAT_MEAL`, `COOK_FIRE`, `FILL_AT_WELL`, `CARRY_POT_HEAD`, `SWEEP`, `PLAY_RUN`, `PLAY_GAME`, `TALK_GROUP` |
| fields and herds | `PLOUGH_FIELD`, `WINNOW_GRAIN`, `MILK_COW`, `HERD_CATTLE`, `HERD_SHEEP`, `CARRY_BUNDLE` |
| crafts | `HAMMER_ANVIL`, `HAMMER_WHEEL`, `CARVE_WOOD`, `THROW_POT`, `LOOM`, `WORK_LEATHER`, `FLETCH_ARROWS`, `WORK_GOLD`, `WEAVE_BASKET` |
| market | `SELL_FROM_MAT`, `WALK_MARKET`, `SHAVE_CLIENT`, `BEG`, `PLAY_DICE`, `DRINK_SIT`, `BRAWL` |
| river | `BATHE_RIVER`, `PRAY_SUN`, `WASH_CLOTH_RIVER`, `CAST_NET`, `FISH`, `ROW_BOAT`, `LOAD_BOAT`, `WASH_ELEPHANT` |
| rites and learning | `PRAY_FIRE`, `CHANT_GROUP`, `MEDITATE`, `WALK_PILGRIM`, `MOURN` |
| court | `FAN_ROYAL`, `CARRY_TRAY`, `DRESS_HAIR`, `ANNOUNCE`, `RUN_MESSAGE`, `WALK_PROCESSION`, `COLLECT_SHARE`, `FOLLOW` |
| arts | `SING_GROUP`, `PLAY_MUSIC`, `PLAY_DRUM`, `DANCE`, `WRESTLE_TRAIN` |
| guards and army | `GUARD_STAND`, `GUARD_PATROL`, `WATCH`, `HOLD_TORCH`, `MARCH`, `SHOOT_LINE`, `FIGHT`, `FIGHT_NIGHT`, `TREAT_WOUNDED`, `CARRY_WOUNDED` |
| animals and travel | `GROOM_HORSE`, `LEAD_HORSES`, `RIDE_HORSE`, `RIDE_CHARIOT`, `DRIVE_CHARIOT`, `DRIVE_CART`, `RIDE_ELEPHANT`, `TRAVEL_CARAVAN`, `HUNT_TRACK` |
| wild and night | `CAMP_FIRE`, `AMBUSH`, `WALK`, `WALK_SLOW` |

**Placing points.** Each zone kind gives **scenario points per hectare** (`scenario_points_per_ha`).
The city and tile builders (doc 04 C3–C4) place them at fitting spots: mats along the market street,
anvils in the craft lanes, `BATHE_RIVER` on the river steps. Example: the Hastinapura market is 17.3 ha
× `SELL_FROM_MAT` 6 per ha = **104 selling mats**.

**Using points.** A person in a WORK block walks to a **free** point of his scenario within **80 m**;
if none is free, he uses `WALK` on a path. A scenario point holds one person (two for `TALK_GROUP`
seats). People who spawn far from the camera spawn **already on their point** (GTA rule, A2).

## C7. Zone kinds [DESIGN]

**30 zone kinds**, each with a short description and scenario points. Numbers below are the
**average over all zones of that kind**; d is people per hectare on PC at density 100%.

| kind | zones | avg size (ha) | busiest slot | peak d | d at 02–04 | animals per ha |
|---|---|---|---|---|---|---|
| `palace` | 9 | 8.6 | 10–12 | 9.0 | 2.0 | 0.6 |
| `market` | 12 | 8.9 | 10–12 | 14.8 | 0.28 | 0.9 |
| `crafts` | 9 | 10.3 | 08–10 | 9.0 | 0.3 | 0.6 |
| `homes` | 12 | 35.0 | 06–08 | 5.6 | 0.28 | 0.7 |
| `gate` | 12 | 4.3 | 08–10 | 9.3 | 1.4 | 0.7 |
| `ghat` | 5 | 5.1 | 06–08 | 10.0 | 0 | 0.8 |
| `village` | 19 | 3.4 | 06–08 | 4.0 | 0.1 | 1.2 |
| `ghat_village` | 4 | 3.1 | 06–08 | 4.0 | 0.1 | 1.0 |
| `forest_village` | 4 | 3.9 | 06–08 | 3.0 | 0.03 | 0.8 |
| `herders_camp` | 10 | 4.2 | 06–08 | 4.0 | 0.5 | **3.0** |
| `hunters_camp` | 2 | 1.3 | 06–08 | 2.0 | 0 | 0.6 |
| `kheda_camp` | 1 | 3.1 | 06–08 | 3.0 | 0 | 0.8 |
| `work_camp` | 3 | 1.5 | 08–10 | 4.0 | 0.03 | 0.5 |
| `levy_camp` | 1 | 7.1 | 06–08 | 8.0 | 2.0 | 1.0 |
| `war_camp` | 2 | 33.4 | 06–08 | 8.0 | 2.0 | 1.2 |
| `waystation` | 1 | 0.8 | 18–20 | 4.0 | 0.3 | 0.8 |
| `pilgrim_camp` | 1 | 1.8 | 04–06 | 4.0 | 0 | 0.5 |
| `ashrama` | 3 | 1.5 | 04–06 | 2.0 | 0.2 | 0.6 |
| `fort` | 2 | 10.7 | 06–08 | 2.0 | 1.0 | 0.6 |
| `ferry` | 9 | 3.1 | 06–08 | 6.0 | 0.09 | 0.8 |
| `road` | 25 | 14.6 | 08–10 | 3.0 | 0.04 | 0.3 |
| `fields` | 8 | 1,422 | 08–10 | 0.15 | 0 | 0.2 |
| `pasture` | 1 | 648 | 06–08 | 0.06 | 0.005 | 0.4 |
| `forest` | 6 | 671 | 06–08 | 0.02 | 0.001 | 0.3 |
| `wetland` | 1 | 778 | 06–08 | 0.03 | 0.003 | 0.3 |
| `hills` | 6 | 1,147 | 08–10 | 0.03 | 0.003 | 0.2 |
| `desert` | 1 | 432 | 06–08 | 0.02 | 0 | 0.08 |
| `ravines` | 1 | 756 | 06–08 | 0.01 | 0.003 | 0.1 |
| `battle_plain` | 1 | 1,026 | 06–08 | 0.04 | 0.002 | 0.15 |
| `coast` | 1 | 1,440 | 06–08 | 0.06 | 0.005 | 0.2 |

What this means in play: a **market** at 10–12 is the busiest place in the game (like a GTA city
centre); the **river steps** fill before dawn and empty at night; **camps** never sleep fully
(sentries, fires); the **wild** is nearly empty of people (one hunter or ascetic per 50 ha by day)
and full of animals.

## C8. Zones and regions [DESIGN]

- **172 zones** cover **26 regions**. Every settlement of `regions.json` has at least one zone, every
  region has one **wild zone** (`place: null`) of its wild kind, and every one of the **9 ferry and
  ford points** has a `ferry` zone. A capital has 6 zones (palace, market, crafts, homes, gate, ghat);
  a village has one.
- A zone has: `id`, `region`, `kind`, `place` (settlement or POI id, or null), `area_ha`, `animals`
  (`d` and `w`), 12 `slots` (`d` and `w`), and optionally `roster_regions` (which roster region
  tokens may appear, when they differ from the region's) and `active_chapters` (Indraprastha exists
  only from chapter 6; Dwaraka from 13; the war camps 13–17).
- Each **region** has `roster_regions` (e.g. `hastinapura` → `kuru`, `villages`, `river`), its
  `wild_kind`, and its **law** by chapter (C10.6). A type may only appear in a zone if one of its roster
  regions matches (no Gandhara horse traders in a Naga village). The test checks every weight.

**Example: Hastinapura, the biggest city (1.2 km walls, 137 ha of zones)**

| zone | ha | 00 | 02 | 04 | 06 | 08 | 10 | 12 | 14 | 16 | 18 | 20 | 22 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `hastinapura_palace` | 14.4 | 2 | 2 | 3 | 5 | 8 | 9 | 8 | 8 | 8 | 6 | 3 | 2 |
| `hastinapura_market` | 17.3 | 0.5 | 0.3 | 2 | 6 | 14 | **16** | 8 | 8 | 14 | 12 | 4 | 1 |
| `hastinapura_crafts` | 17.3 | 0.3 | 0.3 | 0.5 | 5 | 9 | 9 | 5 | 8 | 6 | 2 | 0.5 | 0.3 |
| `hastinapura_homes` | 72.0 | 0.5 | 0.3 | 2 | 6 | 5 | 4 | 3 | 4 | 6 | 6 | 2 | 0.6 |
| `hastinapura_gate` | 8.6 | 1.5 | 1.5 | 3 | 8 | 10 | 8 | 6 | 7 | 9 | 6 | 2 | 1.5 |
| `hastinapura_ghat` | 7.2 | 0 | 0 | **8** | 10 | 6 | 4 | 2 | 2 | 5 | 7 | 2 | 0 |

The market dips at midday (heat; `REST` in the shade) and at 12–14 only merchants, porters and cooks
remain. At 08–10 the market mix is merchants 20%, townsmen 16%, townswomen 16%, porters 9%, children
6%, cooks 6% … At night it is dice players, drinkers, guards and spies. **Whole city: about 950
people at 10–12, about 75 at 02–04** (sum of d × area).

## C9. From numbers to people: the spawner [DESIGN]

Every **0.5 s** the population manager does this for the zones that touch the camera's rings:

1. **Base:** `d` and `w` of the zone for the current slot (blended at slot change, C2).
2. **Chapter and event changes** (C17), in file order: `density_scale` multiplies d (and
   `animal_scale` the animals); `add` adds weights; `remove` sets weights to 0; then the weights are
   scaled back to 100. A change can be limited to `regions`, `zone_kinds`, `zones` and `slots`.
3. **Weather:** heavy rain applies `ev_monsoon_rain` (d ×0.4; no dancers or garland sellers).
4. **Platform:** d × `density_factor` (PC 1.0, phone 0.35) × the player's **density slider** (PC only,
   50–100%).
5. **Target in the near ring** = d × area of the zone inside the near ring. Example, PC, market at
   10–12: 16 × 7.07 ha (a circle of 150 m) = **113 people**; phone: 16 × 0.35 × 2.54 ha (90 m) = **14**.
6. **Caps** (C18) cut the total. The near ring keeps people closest to the camera and in view.
7. **Spawn and despawn:** new people appear in a ring **180–300 m** away on PC (**100–180 m** phone),
   out of view or behind walls, and vanish beyond **400 m** (**240 m** phone) when nobody looks.
   Scenario people may spawn closer if their point is hidden (inside a door, behind a stall).
8. **Pick:** a type by weight → one of its schedules → the block of this slot → the scenario → a free
   point. HOME gives a door-sitter 10% of the time; otherwise the person is not spawned.

**Story and named people** (`npc_…`, doc 07 #5) are placed by missions and the "wanderer" system,
not by this spawner, but they count against the same caps.

## C10. Guards and the witness loop (the king's men) [DESIGN, from doc 02 B6]

### C10.1 Who is the watch

| place | the watch | where in the data |
|---|---|---|
| city gate | `s_palace_guard`, `s_doorkeeper` on `GUARD_STAND` | `gate` zones: 4 `GUARD_STAND` points per ha; guards 6–8% of the mix by day |
| palace | the same, more of them | `palace` zones: 3 `GUARD_STAND` per ha, 13% guards at 08–10 |
| market | guard pairs on `GUARD_PATROL` | `market` zones: 0.3 patrol points per ha; guards 1–6% by day, up to 73% of the few at 02–04 |
| homes, crafts, ghat | none on foot; the nearest gate or patrol | — |
| levy camp, war camps, forts | **sentries and soldiers on duty** (camp guards act as king's men, doc 09 C11) | `levy_camp`, `war_camp`, `fort` |
| villages, fields, roads | **no watch**: the slow report (C10.4) | — |

**Watch floor [DESIGN, engine rule].** However the weights fall, a town with law always has at least
**2 guards** within 150 m of each gate and **1 patrol pair** in each market zone in every slot. A
watch never sleeps: the three shifts of C4 cover the day.

Example: Hastinapura gate at 08–10: 10 people per ha × 8.6 ha × 8% guards = **about 7 guards**.

### C10.2 Becoming a witness

1. A **crime** happens (doc 02 B6 table, doc 09 C11 thefts) at point P with level L (1–5).
2. Every ambient person who **sees** it (doc 08 C8.2: 40 m cone of 110° by day, ×0.4 at night, torch
   ×2) or **hears** it (noise rings: fight 25 m, body hit 6 m) for **0.5 s** becomes a witness.
3. Each witness decides by **temper** (C12.1 "reports a crime"): report, fight, or only flee.
4. A reporting witness gets the white **eye** of doc 11 C4. He shouts (`see_crime`, `call_guard`
   lines); any guard within **25 m** hears the shout and the alarm is given at once.

### C10.3 Running to the watch (in towns)

- The witness runs to the nearest **law point** within **300 m**: an on-duty guard, a gate, a camp
  sentry. Run speed **15 km/h** (4.2 m/s, doc 09 C2).
- The ring round the eye fills in **distance ÷ 4.2 m/s**: 60 m = 14 s, 120 m = 29 s, 300 m = 71 s.
- Children are protected and never targeted (doc 02 B7); a child witness runs to the nearest adult,
  who then decides by his own temper.

### C10.4 The slow report (villages, fields, roads)

**[DESIGN]** Where no law point is within 300 m, but the region has law (C10.6):

1. The witness runs home and tells the **village elder** (`a_elder`) or the cattle guard (`s_gopa`).
2. A **runner** (a boy or a courier) takes the news to the **nearest gate or fort of the kingdom
   that holds the region in this chapter**, at 15 km/h of game time. Real delay = distance ÷ 15 km/h
   ÷ 30. Example: 3 km → 12 game minutes → **24 real seconds**; 10 km → 80 real seconds.
3. When the runner arrives, the kingdom's level becomes **L** (at most 3 for a slow report) and it
   **knows the description** (doc 08 C8.3). Horsemen ride out from that gate to P (level 3), or the
   hero meets the news at the next gate (level 1–2: guards look at faces).
4. Catching the runner on the road stops the report (he is a witness too, C10.5).

### C10.5 Stopping a witness

| way | how | chance | cost |
|---|---|---|---|
| **Calm** (defuse) | catch him (2 m) and use Calm | 30% + `vak` ÷ 2 (max 80%); −20% if he saw a killing | none |
| **Pay** | hold Calm with gold in the bag | always, if paid | 20 krishnala × L; Dharma −2 |
| **Frighten** | Taunt with a weapon in hand | timid and normal 70%, proud 40%, tough 20% | Dharma −3; seen by a guard = level 1 |
| **Knock out** | bare hands from behind (doc 08 C6.3) | always | he wakes after 60 real s and reports (C10.3) unless you are gone |
| kill | — | — | a **new crime** (level 4 killing a townsman), Dharma −20; others who see it report a worse crime (RDR2 rule) |

### C10.6 Law by region and chapter

The `law` list of each region says **which kingdom's king's men** act there, by chapter. Each kingdom
keeps its own level and bounty (doc 02 B6, doc 11 C4).

| region(s) | law |
|---|---|
| `hastinapura`, `kuru_hunting_forest`, `kurujangala`, `kurukshetra`, `varanavata` | Kuru, chapters 1–18 |
| `indraprastha` | Indraprastha ch6–10, **Kuru ch11–17** (after the dice the Kauravas hold it), Indraprastha ch18 |
| `north_panchala` | Panchala ch1–2, **Kuru from ch3** (Drona takes half of Panchala as his teacher's fee) |
| `panchala_south`, `panchala_terai` | Panchala |
| `matsya`, `matsya_hills` | Matsya |
| `surasena` | Vrishni (Mathura); `anarta` Vrishni ch13–18 (Dwaraka) |
| `magadha`, `gandhara`, `trigarta_hills` | their own kings |
| **no law:** `charmanvati_ravines`, `doab_villages`, `dvaita`, `gangadvara`, `hidimba_forest`, `himavat_foothills`, `kamyaka`, `khandava`, `nishada_forest`, `sarasvati_banks` | no king's men |

**In lawless land [DESIGN]:** no bounty. Instead, a crime against a village makes **that village
hostile for 2 game days** (tough men with staffs and spears chase you; shops and food refused); a
crime against forest people (`wary`) makes their village shoot on sight for 2 game days. The ashrama
refuge rule of doc 02 B6 still holds everywhere.

### C10.7 Alarm, search and gates

| step | rule | numbers |
|---|---|---|
| alarm | a guard who knows blows a **conch**; a gate tower beats a **drum** | conch heard **300 m** (doc 08 C8.2); drum **500 m** [DESIGN] |
| who knows | only people inside that range, plus everyone at that gate | — |
| search | guards go to the last seen place and search outward (GTA V cones) | search area radius 60 m + 40 m per level |
| gates | level 2: gate guards look at faces; level 3: **gates close**, guards at fords | — |
| carts | at level 2+ gate guards search carts for 10 s (doc 09 C8) | 60% find a hidden hero |
| known look | changing the upper cloth and turban halves the "known look" (doc 11 C4) | — |
| spies | `s_spy` (secret watchers) count as witnesses who **always** report and are not shown with the eye until 10 m | 1–2% of town crowds |

### C10.8 Guards and the hero without a crime

- A **drawn weapon** in a town (arrow nocked, blade out) within **10 m** of a guard: "Put it away!"
  After **10 s** still drawn: level 1.
- **Running** through the palace zone or entering a closed area (doc 02 B10): a doorkeeper stops you
  with his staff; a second try is trespass (level 1).
- **At night** (20:00–04:00) a stranger in the palace or homes zones is watched: guards follow at 15 m
  for 30 s unless the hero has a reason (a mission, a home there).

## C11. Soldiers in camps [DESIGN]

| place | zone kind | chapters | who | rhythm |
|---|---|---|---|---|
| levy camp | `levy_camp` (7.1 ha) | 3 busy (d ×1.5), 4–12 quiet (×0.3) | foot, archers, grooms, smiths, cooks, drummers | drill (`MARCH`, `SHOOT_LINE`) 06–12 and 16–18; fires and talk at dusk; sentries at night |
| hill forts | `fort` | all | small garrison | 1 man per ha at night, 2 by day |
| Pandava and Kaurava camps | `war_camp` (28–38 ha) | 13–17 | foot 20%, archers 10%, followers 10%, cooks, porters, elephant crews … | before the war: drill; battle days 06–18: the fighting men are on the field, so d ×0.4 and stretcher bearers and physicians come in (`cm_war_camps_by_day`) |

- **Soldiers** use the `soldier` schedule (drill by day) twice and `sentry` once: **one man in three
  stands night watch**.
- Camp scenarios: `MARCH`, `SHOOT_LINE`, `FIGHT` (sparring), `GROOM_HORSE`, `RIDE_CHARIOT`,
  `FLETCH_ARROWS`, `HAMMER_ANVIL`, `TREAT_WOUNDED`, `CARRY_WOUNDED`, `HOLD_TORCH`, `PLAY_DRUM`,
  `COOK_FIRE`, `CAMP_FIRE`, `SLEEP_MAT` (sleeping outdoors).
- **Camp life like RDR2's camp [DESIGN]:** the hero's side's camp is a hub in ch13–17: sit at a fire
  (`dhyana` refills, doc 02 B9), spar with soldiers (wrestling bouts, doc 08 C6), help cooks or grooms
  for small Dharma (+1).
- **Columns:** armies and caravans on the move are road events (C15.4).
- **Fair-war rules (doc 08 C12.4):** drummers, stretcher bearers, cooks and weapon carriers are
  **protected people** on battle days.

## C12. Reactions to the hero [DESIGN, from doc 02 B12 and B7]

### C12.1 By temper

| temper | Namaskara (greet) | Taunts before a fist fight | sees a weapon in hand (≤15 m) | sees a crime | when hit |
|---|---|---|---|---|---|
| `timid` | shy nod, looks down | never: flees on the 2nd taunt | flees | reports **60%** | flees, cries out |
| `calm` | blessing (*svasti*) | never: walks away on the 3rd | steps back 8 m, scolds | reports **70%** | asks why; never fights |
| `normal` | greets back | 3 taunts: 30% fight, else leaves | edges away | reports **80%** | 30% fights back |
| `proud` | cool answer; warm only if your grade or birth is above his | 2 taunts: 60% fight, merchants call a guard | watches you, calls a guard if you come close | reports **90%** | calls a guard |
| `tough` | rough greeting | 2 taunts: 80% fight | stands his ground, picks up a staff or tool | reports **50%**, fights **40%** | fights |
| `guard` | formal ("Go in peace") | 1st: warning; 2nd: a shove and **level 1** | "Put it away!" (C10.8) | **is the alarm** | fights, conch |
| `soldier` | salute if your rank is higher (doc 02 B9) | 2 taunts: challenge to a wrestling bout (50%) or a fight | on duty like a guard; off duty like tough | in camps like a guard | fights |
| `wary` | answers only if Dharma ≥ Ordinary or you came with a guide | 1st taunt: they raise their bows | they draw too | **never reports** to king's men; the village turns hostile | fights or vanishes into the forest |
| `hostile` | — | — | — | — | attacks on sight within **40 m** (Cruel heroes: 50% they offer work instead, doc 02 B7) |

### C12.2 Things that change the answer

| what | effect |
|---|---|
| **Dharma band** (doc 02 B7) | **Cruel:** timid people flee within 20 m, normal ones edge away, greetings are cold. **Crooked:** guards watch you. **Upright:** villagers offer food and news. **Righteous:** 10% of people within 10 m greet you first; children run to see you. |
| **weapon** | on the body (bow on the back, sword in the scabbard): fine (GTA VI rule). In the hand: C12.1 column 4. Aiming at a person: a crime (threat, level 1, Dharma −2). |
| **warrior grade** (doc 02 B9) | from *rathi* up, soldiers salute and bards sing of you in markets; from *atirathi*, enemy-side townsfolk spit at you; *maharathi*: your name is shouted when you ride in. |
| **the hero's birth** | **Bhanu** is a *suta* (charioteer's son): proud nobles and some soldiers **insult** him (`insult` line) at greeting, as the princes insult Karna **[EPIC]**; a taunt back at a noble is a crime (level 1). **Vasanti** is a palace servant (*sairandhri*): nobles ignore her greeting, servants and women answer warmly, guards let her pass inner doors in her service clothes. **The Sainik** is a soldier: soldiers treat him as one of them. |
| **riding** | trot or faster in a `market` or `homes` zone: people jump aside and shout; knocking one down is a **brawl (level 2)**, killing one is level 4. Chariots in the market: everyone gives way to a banner (proud ones complain). |
| **bumping** | walking into people gives a `bump` line; 3 bumps into the same tough man within 10 s: he shoves you. |
| **blood and wounds** | a hero with fresh blood on him makes timid people flee and guards ask questions (level 0 → follow for 30 s). |

### C12.3 Dharma and memory

| act | Dharma | limit |
|---|---|---|
| Namaskara to a new person | +1 | **+5 per game day** from greetings (stops farming; RDR2 guides disagree, A4) |
| greet a priest, elder or ascetic first | +1 extra | inside the same daily limit |
| taunt a non-hostile person | −1 | −5 per game day |
| taunt a priest, elder, ascetic or mourner | −3 | — |
| calm a fight between others (random event) | +3 | doc 02 B4.2 |

- **Short memory:** a spawned person remembers greetings, taunts and crimes **while he exists**.
- **Long memory [DESIGN]:** about **200 "known faces"** (shopkeepers, gate guards of each city, named
  givers) remember the hero for **7 game days** (5.6 real hours): the merchant you robbed refuses you.
- **Kingdom memory:** the "known look" and level of doc 11 C4.

### C12.4 Talk

Ambient lines come from the voice banks of doc 02 B12 (`greet`, `greet_upright`, `greet_cruel`, `bump`,
`see_weapon`, `see_crime`, `flee`, `call_guard`, `thank`, `insult`, `calm_down`, `weather`,
`chapter_news`, `festival`, `mourning`, `price`). **Ask for news** gives a rumour 100% of the time to
an Upright or Righteous hero, 50% to Ordinary, 20% to Crooked, never to Cruel.

## C13. Animals [DESIGN]

### C13.1 What the data holds

- Each zone has `animals.d` (animals per hectare; a herd counts every animal) and `animals.w` (shares,
  adding up to 100). The test checks every animal is a roster animal allowed in the zone.
- Each of the **61 roster animals** has an **activity pattern** (a factor per slot):

| pattern | used by | 00 | 04 | 06 | 08 | 12 | 16 | 18 | 20 | 22 |
|---|---|---|---|---|---|---|---|---|---|---|
| `day` | monkeys, mongoose, kite, vulture, gharial, turtle, junglefowl | 0 | 0.3 | 1 | 1 | 0.6 | 1 | 0.6 | 0.1 | 0 |
| `dawn_dusk` | deer, antelopes, boar, tiger, lion, rhino, cobra, hare | 0.3 | 0.8 | 1 | 0.6 | 0.2 | 0.7 | **1** | 0.6 | 0.4 |
| `night` | leopard, wolf, jackal, fox, sloth bear, civet, python, owl | 1 | 0.8 | 0.3 | 0.1 | 0.05 | 0.3 | 0.8 | 1 | 1 |
| `domestic` | horses, oxen, cows, buffalo, sheep, goats, elephants, dogs (hunting) | 0.5 | 0.8 | 1 | 1 | 1 | 1 | 1 | 0.7 | 0.5 |
| `birds_day` | peacock, parrot, crow, crane, heron, koel, goose, pigeon | 0 | 0.5 | 1 | 1 | 0.5 | 1 | 0.6 | 0 | 0 |
| `always` | village dog, cat, mugger, river dolphin, fish | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| `story_only` | Arjuna's and Krishna's horses, the sacrificial horse, Supratika, the elephant Ashvatthama, the dog of Yudhishthira | never spawned by the population; missions place them |

- **Group sizes** (`group_size`): cows **20–200**, buffalo 5–30, sheep 15–80, goats 8–40, chital 8–30,
  blackbuck 8–30, nilgai 3–10, sambar 2–6, boar 4–12, wolves 3–6, jackals 2–4, rhesus monkeys 10–40,
  langurs 10–30, wild elephants 6–15, sarus cranes 2–6, geese 10–40, pigeons 10–40, crows 5–20,
  peacocks 3–6, vultures 5–25, riding horses 1–3, draught oxen 2–4. All others come alone.

Example: the Kuru hunting forest (594 ha) has 0.3 animals per ha: chital 24%, boar 9%, langur 7%,
peacock 7%, sambar 7% … tiger 1%. That is about **180 animals** in the whole forest, of which the
player meets the few within 150 m.

### C13.2 Herds and herders

- A herd of cows is driven out at **06–08** (`HERD_CATTLE`) and home at **18–20** in a cloud of dust,
  with **1 herder (`s_gopa`) per 25 cows**; one gopa in three keeps **night watch at the pens**
  (`gopa_night`).
- Herds use **cheap crowd animation** (GPU instancing, C19): up to **300** instanced herd animals on
  PC, **80** on a phone, on top of the full-AI animal cap.
- **Cattle market** every 7th game day at herders' camps (`ev_cattle_market_day`, doc 10 C15): d ×1.6,
  merchants and horse-keepers come.
- **Stealing cattle** is level 3 (doc 02 B6); herders (tough) fight. Killing a cow or bull is never a
  hunt: Dharma −10 and theft of property if seen.

### C13.3 Wild animal behaviour

| class | animals | notices the hero at (standing / crouched / in tall grass) | does |
|---|---|---|---|
| grazers | chital, sambar, blackbuck, nilgai, four-horned antelope, hare | 60 / 25 / 10 m | alarm call, herd flees 200 m |
| boar | wild boar | 40 / 20 / 8 m | flees; **charges** if wounded or cornered within 8 m |
| big cats | tiger, leopard, lion | 80 / 40 / 15 m | avoid people by day; at night stalk a **lone** walker or a herd; take one cow from a badly guarded herd (random event, 1 per 3 game nights per herd zone) |
| bear | sloth bear | 30 / 15 / 6 m | **charges** if surprised within 20 m **[GUESS]** |
| dogs of the wild | wolf, jackal, fox | 50 / 25 / 10 m | wolves hunt sheep and goats at night in packs of 3–6; jackals follow the wounded and eat carcasses; all fear a torch (keep 10 m away) |
| elephants | wild herd (`elephant_work` body) | 60 / 30 / 15 m | move away; **charge** if you come within 30 m of a calf. **Not game:** lock-on does not pick them and arrows only scare them (elephants are captured, never killed, doc 09 C10) |
| monkeys | rhesus, langur | 20 m | steal food from stalls in towns (random event) |
| snakes | cobra, python | 3 m | cobra rears at 3 m and bites at 1 m (poison wound, doc 08 C13.2); python is slow |
| river | mugger, gharial, dolphin, turtle, fish | — | mugger: **1% a minute** in the water at night at fords and banks (doc 09 C9); gharial and dolphin are harmless |
| birds | all | 15 m | fly up. **Peacocks and langurs give alarm calls when a big cat moves** within 100 m: a hint for hunters **[GUESS]** |
| scavengers | vulture, jackal, crow | — | come to any carcass within **2 game hours** (4 real minutes); vultures circle first, a sign seen from 1 km |

**Village dogs** bark at a stranger within **30 m** at night: a **40 m noise ring** (doc 08 C8.2) that
wakes villagers. Throwing food (any meat item) quiets a dog for 60 s.

### C13.4 Hunting rules

Hides and quality are in doc 10 C12 (poor ×0.5, good ×1, perfect ×1.5). **Respect rule:** no hunting
in an ashrama zone (Dharma −10, the hermits curse you: a −20% `prana` refill for 1 game day).

## C14. Legendary animals [DESIGN, like RDR2]

Like RDR2 (A6): each lives at **one point of interest**, **does not spawn until the hero starts
tracking it** (clues within 150 m of the point), and opens by chapter. The list of them comes from an
old hunter's **tale** at the hunters' camp in chapter 2 (a journal page, not a map on paper).

| id | name | animal | region / place | from ch | size | health | end |
|---|---|---|---|---|---|---|---|
| `leg_boar_kuru` | The tusked king of the thicket | wild boar | `kuru_hunting_forest` / `boar_thicket` | 2 | ×1.4 | 600 | kill (echoes the boar of the Kirata story **[EPIC]**) |
| `leg_sambar_meadow` | Old stag of the deer meadow | sambar | `kuru_hunting_forest` / `deer_meadow` | 2 | ×1.3 | 300 | kill |
| `leg_tiger_ravine` | The striped lord of the sal | tiger | `nishada_forest` / `tiger_ravine` | 4 | ×1.25 | 1,500 | kill |
| `leg_sloth_bear_hidimba` | The bear of the rakshasa tree | sloth bear | `hidimba_forest` / `hidimba_tree` | 4 | ×1.3 | 900 | kill |
| `leg_wolf_hillock` | Grey leader of the hillock | wolf (pack of 5) | `kurujangala` / `wolf_hillock` | 4 | ×1.2 | 500 | kill |
| `leg_tusker_trail` | The great tusker | elephant | `nishada_forest` / `elephant_trail` | 8 | ×1.2 | 6,000 | **capture** into the kheda stockade |
| `leg_leopard_cliffs` | The black leopard of the cliffs | leopard | `himavat_foothills` / `leopard_cliffs` | 8 | ×1.2 | 900 | kill |
| `leg_rhino_grass` | The armoured one of the terai | rhinoceros | `panchala_terai` / `rhino_grass` | 8 | ×1.2 | 4,000 | kill |
| `leg_mugger_bank` | The ford-eater | mugger | `charmanvati_ravines` / `gharial_bank` | 8 | ×1.4 | 1,800 | kill |
| `leg_blackbuck_dunes` | The white blackbuck | blackbuck | `sarasvati_banks` / `dune_view` | 8 | ×1.1 | 200 | kill |
| `leg_nilgai_plain` | The blue bull of Kamyaka | nilgai | `kamyaka` / `nilgai_plain` | 11 | ×1.3 | 700 | kill |
| `leg_lion_pass` | The lion of the raiders' pass | lion | `matsya_hills` / `raiders_pass` | 12 | ×1.2 | 1,600 | kill |

**12 legendaries** (RDR2 has 16 on a much bigger map). The test checks each one's animal, region,
place, and that it does not open before its region (`unlock_chapter`). **Reward [DESIGN]:** a
legendary hide or trophy worth **3× the normal hide** at the leather worker, who also makes one unique
item from it (the items are not yet in `items.json`; open question 3).

## C15. Road traffic [DESIGN]

### C15.1 Road classes

Each of the **18 named roads** has a class. Numbers are **per km of road** on PC at density 100%:

| class | roads | | 00 | 02 | 04 | 06 | 08 | 10 | 12 | 14 | 16 | 18 | 20 | 22 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `kings_road` | 13 | carts | 0.2 | 0.1 | 0.5 | 3 | **5** | 4 | 2 | 3 | **5** | 2 | 0.4 | 0.2 |
| | | chariots | 0 | 0 | 0.05 | 0.3 | 0.5 | 0.4 | 0.2 | 0.3 | 0.5 | 0.2 | 0.02 | 0 |
| | | riders | 0.05 | 0.05 | 0.2 | 0.8 | 1 | 0.8 | 0.5 | 0.6 | 0.9 | 0.4 | 0.1 | 0.05 |
| | | pack | 0 | 0 | 0.2 | 1 | 1.2 | 1 | 0.6 | 0.8 | 1 | 0.4 | 0 | 0 |
| `village_track` | 3 | carts | 0.05 | 0 | 0.3 | 1.5 | 2 | 1.5 | 0.8 | 1.2 | 2 | 0.8 | 0.1 | 0.05 |
| | | chariots | 0 | 0 | 0 | 0.05 | 0.1 | 0.1 | 0.05 | 0.05 | 0.1 | 0.05 | 0 | 0 |
| `pilgrim_path` | 2 | carts | 0 all day | | | | | | | | | | | |
| | | pack | 0 | 0 | 0.1 | 0.3 | 0.3 | 0.2 | 0.1 | 0.2 | 0.3 | 0.1 | 0 | 0 |

The king's road matches doc 09 C8: **2–6 carts per km by day, under 1 at night**. Walkers on the road
come from the 25 `road` zones (a 30 m wide corridor): cart drivers, porters, caravans, farmers,
pilgrims. With the PC middle ring of 600 m, the hero sees about 1.2 km of king's road at once: **about 6
carts** at 08–10.

### C15.2 What drives on the road

| group | mix (`mix`) | driver (`drivers`) |
|---|---|---|
| carts | bullock cart 70%, heavy grain wagon 20%, covered cart 10% | `s_cart_driver` |
| chariots | two-horse 85%, four-horse 15% | `s_sarathi` (with a noble or warrior 50% of the time) |
| riders | country horse 60%, Sindhu 25%, Kamboja 10%, hill pony 5% | `s_courier` |
| pack | donkey 90%, camel 10% | `a_porter` |

**Region-only:** camels only in `gandhara`; hill ponies only in `gandhara`, `trigarta_hills`,
`himavat_foothills`, `gangadvara`. Elsewhere their share goes to the others.

### C15.3 Rules of the road [DESIGN]

- Carts keep to the **left** half **[GUESS: no period evidence either way; one rule for clarity]** and
  stop at dusk unless driven (doc 09 C8).
- **Everyone gives way to a chariot with a banner.** A cart that cannot move aside stops; the driver
  shouts (`insult` if the hero's chariot has no banner).
- **Pulling a driver off** (doc 09 C11): level 3 if seen; inside a town always seen.
- **Monsoon:** fords at 1.6 m close to carts and chariots (doc 09 C9), so carts **queue** at fords and
  ferries: a good place for jobs and theft.
- Road traffic is **not** spawned inside `forest`, `ravines` or `desert` wild zones except on a named road.

### C15.4 Columns (story road events)

| id | chapter | road | carts | foot | chariots | riders | elephants |
|---|---|---|---|---|---|---|---|
| `col_levy_march` | 3 | Hastinapura – Kampilya | 20 | 120 | 6 | 12 | — |
| `col_rajasuya_tribute` | 9 | Hastinapura – Indraprastha | 15 | 40 | 4 | 8 | — |
| `col_army_to_kurukshetra` | 13 | Upaplavya – Kurukshetra | 40 | 300 | 20 | 30 | 4 |
| `col_kaurava_army` | 13 | Hastinapura – Kurukshetra | 40 | 300 | 20 | 30 | 4 |
| `col_dwaraka_refugees` | 18 | west road | 12 | 80 | 2 | 6 | — |

A column moves at army speed and is drawn in three tiers (C18): about 30 full-AI men round the hero,
the rest as simple walkers and far cards. Attacking a column is **attacking a caravan (level 4)**; in
ch18 Abhira raiders attack the refugee column (`cm_abhira_raiders`).

## C16. River traffic [DESIGN]

| river | class | dugouts per km (busiest slot) | river boats per km (busiest) |
|---|---|---|---|
| Ganga | great | 1.0 (06–08) | 0.6 (08–12) |
| Yamuna | great | 0.8 | 0.5 |
| Ramganga | middle | 0.6 | 0.2 |
| Charmanvati | middle | 0.3 | 0.05 |
| Hindon | small | 0.3 | 0 |
| Banganga | small | 0.2 | 0 |
| Krishni | small | 0.1 | 0 |
| Sarasvati, Drishadvati, Hiranvati | shallow | **0** | **0** |

- **Dugouts** (`veh_boat_dugout`, crew `s_fisher`) go out at **dawn and dusk** to fish (a second peak
  at 18–20). **River boats** (`veh_boat_river`, crew `s_navika`) carry goods by day.
- **Ferries** (`veh_boat_ferry`, crew `s_navika`) run only at the ferry points of `regions.json`:
  first at **05:00**, last at **20:00**, one crossing every **180 real seconds**; at night **on call,
  fare ×2**; in the monsoon **day only, fare ×2** (doc 09 C9 fares).
- **Monsoon:** all river traffic ×**0.3** (`monsoon_scale`).
- Boats keep to the slow water near the banks going up-river and the middle going down (doc 09 C9
  current).

## C17. Chapter and event changes [DESIGN]

The world changes with the story (doc 02 B13). **22 changes**, each with chapters or an event:

| id | when | where | what |
|---|---|---|---|
| `cm_display_of_arms` | ch2 | Hastinapura market, palace, gate | d ×1.3; bards, musicians, heralds |
| `cm_levy_camp_busy` / `_quiet` | ch3 / ch4–12 | levy camp | ×1.5 / ×0.3 |
| `cm_indraprastha_building` | ch6 | Indraprastha | ×0.6; carpenters 15, porters 15, smiths, mahouts; no dancers or visiting kings |
| `cm_khandava_fire` / `_burned` / `_regrowth` | ch6 / 7–10 / 11–18 | Khandava | forest until the fire mission; then people ×0.15, animals ×0.1, no Nagas; then ×0.6 / ×0.5 |
| `cm_rajasuya` | ch9 | Indraprastha | ×1.5; visiting kings bring tribute |
| `cm_silence_after_dice` | ch10 | Hastinapura | ×0.6; no music |
| `cm_soldiers_in_streets` | ch13 | 5 capitals | foot soldiers, archers, horsemen added |
| `cm_battle_days` | ch14–17 | Kurukshetra plain, villages, roads | d = 0: the battle system of doc 08 C12 owns the field; animals ×0.3 |
| `cm_war_camps_by_day` | ch14–17, 06–18 | war camps | ×0.4; stretcher bearers and physicians |
| `cm_battle_field_scavengers` | ch14–17 | battle plain | vultures and jackals after sunset |
| `cm_home_front` | ch14–17 | all towns | ×0.7; the men are at the war |
| `cm_mourning` | ch17–18 | all towns | ×0.7; widows, refugees; no music |
| `cm_after_war_field` | ch18 | battle plain | women search the field (Stri Parva **[EPIC]**) |
| `cm_dwaraka_sea` | ch18 | Anarta | ×0.3; refugees and widows (the sea takes the city **[EPIC]**) |
| `cm_abhira_raiders` | ch18 | Matsya roads and hills | Abhira raiders rob the refugees **[EPIC]** |
| `ev_indra_pole_festival` | event | towns | ×1.8; bards, musicians, dancers, wrestlers |
| `ev_virata_festival` | event | Matsya | ×1.8; wrestlers |
| `ev_monsoon_rain` | heavy rain | everywhere | ×0.4; people under roofs |
| `ev_cattle_market_day` | every 7th day | herders' camps | ×1.6; merchants, horse-keepers |

The test checks that every change names real types, regions, kinds and zones, hits at least one zone,
and only adds types and animals allowed there. Festivals are also good places to **hide** from the
king's men (doc 02 B6): a crowd of d ≥ 10 halves the awareness gain of guards.

## C18. Crowd sizes for phones and PC [DESIGN]

Following doc 01 2.6 (PC 80–150, phone 25–40 animated people near the player) and the battle caps of
doc 08 C12.7 (120 / 32).

| setting (`platforms`) | PC (mid GPU) | phone (2023+ mid range) | meaning |
|---|---|---|---|
| `near_m` | 150 | 90 | full AI: speech, reactions, witnesses, scenarios with props |
| `mid_m` | 600 | 300 | simple AI: walk on paths, simple loops, no speech |
| `far_m` | 1,500 | 800 | far cards (impostors) moving as blocks |
| `max_full_ai` | **120** | **32** | people with full AI |
| `max_simple` | 250 | 80 | simple walkers |
| `max_impostors` | 600 | 200 | far cards |
| `max_animals` | 40 | 14 | animals with full AI |
| `max_herd_instanced` | 300 | 80 | herd animals with instanced animation |
| `max_carts` / `max_chariots` / `max_riders` / `max_boats` | 24 / 8 / 12 / 12 | 8 / 3 / 4 / 4 | traffic |
| `density_factor` | 1.0 | 0.35 | multiplies every d |
| `ai_ms_per_frame` | 2.0 ms | 3.0 ms | time budget for population AI each frame (phones are slower, so a bigger slice of a 33 ms frame for far fewer people) |
| `spawn_ring_m` | 180–300 | 100–180 | where new people appear |
| `despawn_m` | 400 | 240 | where people vanish |

**Phone rules:** the phone **never** gets more than the PC (the test checks this). To keep a phone
market feeling full with 32 people: more **door-sitters and stall people** (scenario people cost
less than walkers), crowd **sound** at full level, and far cards in the street ends.

**PC slider:** "Crowd density" 50–100% (like GTA V's Population Density). "Crowd variety" (like
Population Variety) sets how many body and clothes variants are loaded: 60–100% of doc 01 variants.

## C19. Building it in Unity 6 [DESIGN]

| part | how |
|---|---|
| data | `population.json` is read at start into blittable arrays (one per zone, slot); chapter changes are applied once per chapter, events on the fly |
| zones | the tile builder (doc 04 C3) writes a zone-id map per tile (10 m cells) and the scenario points; the city builder writes them for the cities |
| population manager | one C# system on the main thread every 0.5 s: targets, caps, spawn and despawn lists |
| near AI | GameObjects with Animator, NavMesh agent (AI Navigation package), a small behaviour tree per temper; speech from the voice banks |
| middle AI | Burst jobs move simple walkers along baked path graphs; GPU-skinned with 2 bones per vertex (doc 01 2.6); no physics |
| far | impostor cards drawn with GPU instancing; herds use vertex-animation textures |
| traffic | carts and chariots follow road splines from `regions.json` with a lane offset; full physics only within 150 m |
| boats | follow river splines with the current of doc 09 C9 |
| witness loop | an event bus: crime → witnesses (sight and noise queries) → runner tasks → kingdom state (save file `body.world`, doc 11 C11.5) |
| tests | the pure-Python `tests/test_population.py` runs in CI before any build; a Unity play-mode test spawns Hastinapura market at 10–12 and checks the caps |

## C20. The data file and the test

`tests/test_population.py` (run: `python tests/test_population.py`, prints `ok` / `FAIL` lines, exit 1
on failure) checks: the schema; 12 slots; unique zone ids; every region and settlement covered; every
wild kind and ferry point; weights add up to 100 (and nobody is there when d is 0); every type allowed
in its zone; nobody placed while all his schedules sleep; **guard shifts cover all 12 slots**; every
scenario and scenario user exists; animals, legendaries, chapter changes, roads, rivers, mounts and
crews link to real ids; king's-road carts 2–6 per km by day and under 1 at night; no boats on the
shallow rivers; crowd caps as doc 01 and doc 08; markets fuller at 10–12 than at 02–04; no period-
wrong words in names; and that **this document names the file and every zone kind**.

---

## C21. Comparison: GTA V, RDR2, GTA VI and us

| feature | GTA V | RDR2 | GTA VI | RATHAYUGA |
|---|---|---|---|---|
| population data | `popcycle`, 12 slots (community docs) | routines per type (observed) | personality traits (Rockstar) | 172 zones × 12 slots + 58 schedules |
| scenarios | `WORLD_HUMAN_…` points | yes | 600,000+ animations (headline) | 84 scenarios, 1–3 loops each |
| talk to anyone | no | Greet / Antagonise / Defuse | "much further" than RDR2 | Namaskara / Taunt / Calm × 9 tempers |
| weapon in hand | panic | people react | slung = fine, in hand = scatter | on body fine; in hand scares; guards warn |
| law | police, instant | witness → law, regional bounty | police (details unknown) | witness → runner → gate; per kingdom; lawless lands |
| animals | few | ~200 species, herds, predators, 16 legendaries | 170+ species, tiers | 61 kinds, herds up to 200, 12 legendaries |
| traffic | cars | wagons, coaches, trains | cars, boats | carts, chariots, riders, pack animals, boats, ferries |
| story changes the world | some | camps, towns change | — | 22 chapter and event changes |

---

## Open questions

1. **Watch floor in data.** The minimum guards per gate and market (C10.1) is an engine rule. Should
   it move into `population.json` (e.g. `zone_kinds.gate.min_guards`)?
2. **Bribe and fine units.** 20 krishnala × level for paying a witness is a first value; check it
   against the money curve of doc 10 C16.
3. **Legendary rewards.** Items for the 12 legendary hides and trophies are not in `items.json` yet.
4. **Ekachakra and law.** The "no king protects Ekachakra" reading (B2) is from memory; check it in
   the Adi Parva (Baka episode). If wrong, give `doab_villages` Kuru law from ch3.
5. **Lions** in the Matsya hills and **rhinos** in the terai in this period are guesses (B4).
6. ~~**Weather system** is not designed yet.~~ **Answered:** doc 13 and `game/world/weather.json` now
   design it. Still to do: tie `ev_monsoon_rain` (×0.4 in "heavy rain") to doc 13 B8, which says rain
   ×0.4 but downpour, storm, hail and dust ×0.1-0.2; and let river traffic follow doc 13's flood level
   (B6) instead of the fixed `monsoon_scale` 0.3.
7. **Phone budget.** 32 full-AI people and 3 ms are guesses; test on a 2023 mid-range Android phone in
   the Hastinapura market at 10–12.
8. **Sides in ch10–17.** Should townsfolk of the other side react worse to a hero who chose the
   Pandava or Kaurava side in ch10 (beyond the warrior-grade rule of C12.2)?
9. **Which side of the road** (C15.3) has no period evidence; keep "left" only as a clear rule.

---

## Sources

### Rockstar games (GTA V, RDR2, GTA VI)

- [The popcycle.dat file — Traffic Plus guide (GTA V traffic, 12 two-hour slots, 100% per line)](https://red-ita.gitbook.io/traffic-plus+/learn-more/popcycle.dat) (search extract)
- [GTA IV popcycle mod — Nexus Mods](https://www.nexusmods.com/gta4/mods/405/) (search extract)
- [Dynamic Population Density — GTA5-Mods](https://www.gta5-mods.com/fi/scripts/dynamic-population-density) (search extract)
- [GTA V performance guide (Population Density, Population Variety) — AVG](https://avg.com/en/signal/gta-v-performance-guide) (search extract)
- [Increased City Density & Ped and Vehicle Variation (settings.xml) — GTA5-Mods](https://ca.gta5-mods.com/misc/settings-xml) (search extract)
- [GTA V scenario list — Pastebin](https://pastebin.com/wSXf3B6b) (search extract)
- [GTA V scenario list 2 — Pastebin](https://pastebin.com/8pQAXyir) (search extract)
- [do ped stuff (scenario spots) — GTA5-Mods](https://sv.gta5-mods.com/scripts/do-ped-stuff) (search extract)
- [What the NPCs do when you are not around (RDR2) — mein-mmo](https://mein-mmo.de/en/3-npcs-red-dead-redemption-2-einen-tag,286499) (search extract)
- [A day in the life of a Red Dead Redemption 2 NPC — Rockstar Intel](https://rockstarintel.com/a-day-in-the-life-of-a-red-dead-redemption-2-npc) (search extract)
- [Following RDR2 NPCs for a full day — Business Insider](https://businessinsider.nl/red-dead-redemption-2-following-npcs-for-full-day-video-2018-11) (search extract)
- [RDR2 NPC sleep detail — Screen Rant](https://screenrant.com/red-dead-redemption-2-npc-sleep-detail/) (search extract)
- [RDR2 wanted system — rdr2.org](https://www.rdr2.org/wiki/wanted-system/) (search extract; host blocked for direct reading)
- [How the Wanted and Bounty systems work in RDR2 — Shacknews](https://shacknews.com/article/108138/how-the-wanted-and-bounty-systems-work-in-red-dead-redemption-2?amphtml=1) (search extract)
- [RDR2 law overhaul mod (not base game) — Nexus Mods](https://www.nexusmods.com/reddeadredemption2/mods/1546) (search extract)
- [RDR2 masks — GameRevolution](https://www.gamerevolution.com/guides/451789-red-dead-redemption-2-masks-how-to-use-them?mode=quote) (search extract)
- [Being naughty and nice in RDR2 — Kotaku](https://kotaku.com/being-naughty-and-nice-in-red-dead-redemption-2-1830044669) (search extract)
- [How RDR2 built on Bully's social interactions — GamesRadar](https://www.gamesradar.com/how-red-dead-redemption-2-built-on-bullys-social-interactions-to-deliver-the-most-fun-you-can-have-in-video-games) (search extract)
- [Honor & Fame — Fextralife RDR2 wiki](https://reddeadredemption2.wiki.fextralife.com/Honor+&+Fame) (search extract)
- [Legendary Animals — Fextralife RDR2 wiki](https://reddeadredemption2.wiki.fextralife.com/Legendary+Animals) (search extract)
- [RDR2 legendary animals locations — PowerPyx](https://www.powerpyx.com/red-dead-redemption-2-legendary-animals-locations/) (search extract)
- [Legendary Fish locations in RDR2 — Shacknews](https://www.shacknews.com/article/108180/all-legendary-fish-locations-in-red-dead-redemption-2) (search extract)
- [RDR2 features roughly 200 animal species — Windows Central](https://www.windowscentral.com/red-dead-redemption-2-features-roughly-200-different-animal-species) (search extract)
- [A glimpse into RDR2's wilderness — Game Informer](https://gameinformer.com/preview/2018/09/24/a-glimpse-into-red-dead-redemption-iis-amazing-wilderness) (search extract)
- [RDR2 has around 200 species — VideoGamer](https://www.videogamer.com/news/blimey-red-dead-redemption-2-has-around-200-species-of-animals) (search extract)
- [Most collectable real-life species in a videogame — Guinness World Records](https://www.guinnessworldrecords.com/world-records/560744-most-collectable-real-life-species-of-animal-in-a-videogame) (search extract)
- [GTA 6 NPCs get personality traits — TweakTown](https://www.tweaktown.com/news/114388/gta-6-npcs-get-personality-traits-that-decide-whether-they-flee-or-fight-back/index.html) (search extract)
- [GTA 6 NPC personalities — GTA Intel](https://gtaintel.com/news/gta-6-npc-personalities-player-reactions) (search extract)
- [Rockstar lead says GTA 6 takes NPC interactions further than RDR2 — GamesRadar](https://www.gamesradar.com/games/grand-theft-auto/rockstar-lead-says-gta-6-takes-npc-interactions-much-further-than-red-dead-redemption-2-and-its-system-is-returning-and-evolved/) (search extract; host blocked for direct reading)
- [GTA 6's NPC interaction system was prototyped in 2014 — GamingBolt](https://gamingbolt.com/grand-theft-auto-6s-npc-interaction-system-was-prototyped-all-the-way-back-in-2014) (search extract)
- [GTA 6's NPCs have over 600,000 animations — GamesRadar](https://www.gamesradar.com/games/grand-theft-auto/gta-6s-hand-crafted-npcs-have-over-600-000-animations-compared-to-only-55-000-animations-in-gta-5/) (headline only)
- [GTA 6 NPC hit by car calls a lawyer — TweakTown](https://www.tweaktown.com/news/114772/gta-6-npc-gets-hit-by-car-calls-lawyer-and-player-gets-a-payout-for-being-a-witness/index.html) (search extract)
- [GTA 6 features over 170 wildlife species — Insider Gaming](https://insider-gaming.com/gta-6-features-over-170-different-wildlife-species/) (search extract)
- [Game Informer reveals GTA 6 wildlife details — Exputer](https://exputer.com/news/games/game-informer-reveals-new-gta-6-details-on-wildlife-activities-and-weather/) (search extract)

### Our own documents and research notes

- [00-review.md part 5.1](00-review.md), [01-characters-tech.md 1.8, 2.3–2.6](01-characters-tech.md), [02-missions-and-progress.md B6, B7, B9, B12, B13](02-missions-and-progress.md), [03-character-roster.md](03-character-roster.md), [04-world-map.md B5, B6](04-world-map.md), [07-decisions.md](07-decisions.md)
- [08-combat.md C8.2, C12.7, C14](08-combat.md), [09-mounts-and-vehicles.md C2, C8–C11](09-mounts-and-vehicles.md), [10-items-and-shops.md C12, C15](10-items-and-shops.md), [11-hud-save-controls.md C4, C11.5](11-hud-save-controls.md)
- [docs/research/society.txt](../research/society.txt) (occupations, patti, cattle raids, food, money), [docs/research/geo.txt](../research/geo.txt) (towns of mud-brick), [docs/research/story.txt](../research/story.txt) (Abhira raid, Dwaraka)
