# 10 · Items and shops: what the hero buys, carries, wears and sells

**Game:** RATHAYUGA — Rise of a Maharathi (working title, doc 07).
**Topic:** every thing the three heroes (`p_sainik`, `p_bhanu`, `p_vasanti`) can hold: weapons,
armour, clothes, ornaments, hair, marks, tools, food, medicine, gifts, trade goods, materials, bags,
upgrades, collectibles and mission props. And every shop and service that sells, buys, repairs or
changes them. This fills the gaps "Weapons and items catalogue", "Shops and services" and "Player
customisation" of [00-review.md](00-review.md) part 5.1.

**Files that go with this document:**

| file | what it is |
|---|---|
| [`game/items/items.json`](../../game/items/items.json) | **227 item ids** (215 items + 12 mission-name aliases), 22 shop kinds with 35 services, bag levels and price rules |
| [`game/schema/items.schema.json`](../../game/schema/items.schema.json) | JSON Schema (draft 2020-12) for that file |
| [`tests/test_items.py`](../../tests/test_items.py) | checks the file against the schema, the roster, the map, the missions and docs 02, 08, 09 |
| [`game/items/mounts.json`](../../game/items/mounts.json) | horses, chariots, carts, boats (doc 09). **Not repeated here.** |

Weapon numbers (damage, reach, speed) come from [08-combat.md](08-combat.md). Prices come from
[02-missions-and-progress.md](02-missions-and-progress.md) B8. Slots come from
[01-characters-tech.md](01-characters-tech.md) 2.2. Horse care and chariot upgrades come from
[09-mounts-and-vehicles.md](09-mounts-and-vehicles.md).

## How to read this document

| tag | meaning |
|---|---|
| **[GTA]** | how a Rockstar game (GTA V, RDR2, GTA VI) does it. From a source in the list at the end. |
| **[EPIC]** | from the Mahabharata or the Vedic texts, usually through our notes in `docs/research/`. |
| **[ARCH]** | archaeology. |
| **[GUESS]** | a reasonable guess, not proven. |
| **[DESIGN]** | our decision for the game. |
| **(mem)** | from memory; **not checked in this session**. Must be checked before release. |
| **(search extract)** | only the short text of a search result was read, not the page. |

**A note on the research.** This session could not search the web any more (the shared search
limit was used up by other writers) and the Rockstar fan wikis (`reddead.fandom.com`,
`gta.fandom.com`) are blocked by the network. So the Rockstar facts here come from (1) sources that
docs 02, 08 and 09 already read as search extracts, and (2) a few facts from memory, marked
**(mem)**. Open question 1 asks for a check.

## Quick summary

| question | answer [DESIGN] |
|---|---|
| How much can the hero carry? | **Body:** what doc 08 C5.6 allows (1 bow or long weapon, 1 sword, 1 dagger, quivers, 1 shield). **Bag:** stacks per group (food 4 … 25), grows in 5 levels like the RDR2 satchels. **Horse:** big hides and trade goods by weight (`cargo_kg` of mounts.json). **Home:** no limit. |
| What is money? | **Gold by weight** (nishka, 1 nishka = 100 krishnala), **cows** (4 nishka) and **grain** (a measure = 10 krishnala). No coins. The merchant weighs gold on a balance. |
| How many shops? | **22 shop kinds** (`shop_…`), placed by settlement kind: smith, bowyer, fletcher, weaver, leather worker, goldsmith, barber, horse trader, food stall, milk seller, sura house, healer, cattle market, merchant, potter, garland seller, chariot-maker, washerman, ashrama, camp quartermaster, hunters' camp, home. |
| Do things wear out? | Yes. Weapons, armour, shields, bows, strings and clothes have **condition 0-100**. Repair costs **1 krishnala a point** at the right craftsman. Iron rusts in the monsoon unless oiled. |
| Can I upgrade? | Yes: **10 upgrades** (hardened edge, grip wraps, horn nock tips, gold inlay …), up to **3 per weapon**. Chariot upgrades are in doc 09 C7. |
| Customisation? | 14 body slots of doc 01: hair and beard grow and are cut by the **barber**; clothes from the **weaver**; ornaments from the **goldsmith**; marks (sandal paste, kohl, ash). Clothes change **warmth, look and recognition** by the king's men. |
| Selling? | 70% of the local price; 50% for used gear; 30% at the back-door buyer (stolen goods, Dharma −2). Carrying goods from a cheap market to a dear one gives about **+40%**. |

---

# Part A — How Rockstar does it

## A1. What the hero carries

| game | rule | source |
|---|---|---|
| RDR2 | **[GTA]** Arthur carries **two sidearms and two long guns** on the body; all other guns stay on the horse. | Screen Rant (search extract, via doc 08 A8) |
| RDR2 | **[GTA]** Small things (food, tonics, ingredients, valuables) go in the **satchel**. Each kind of thing has its own **stack limit** (how many of one item fit); there is no weight. Better satchels are made by the camp's trapper-cook from **animal pelts**; each one raises the stack limits. The last one, the **Legend of the East satchel**, needs all the others first and holds up to **99** of most things. **(mem)** | — |
| RDR2 | **[GTA]** Large pelts and carcasses are **carried on the shoulder** (slow walk) or put on the **horse's back**, one big pelt at a time. **(mem)** | — |
| GTA V | **[GTA]** A **weapon wheel** with every weapon the hero owns; no carry limit. | doc 08 A8 |
| GTA VI | **[GTA]** Reports disagree: some say **limited loadouts**; one says the same eight wheel slots as GTA V. Heroes **pick up weapons of downed enemies** quickly. | Driffle, twistedvoxel, finalboss.io (search extract, via doc 08 A8) |

## A2. Shops

| game | rule | source |
|---|---|---|
| GTA V | **[GTA]** Shops and services are a big part of the map count: gun shops, clothes shops, barbers, tattoo parlours, car tuning, small stores you can rob (about 40 to 100 places, by how fans count). | doc 04 A5 |
| GTA V | **[GTA]** Three levels of clothes shop (cheap, middle, expensive), a gun shop chain (Ammu-Nation: weapons, ammunition, body armour, attachments, colours) and a barber chain. New stock opens as the story goes on. **(mem)** | — |
| GTA V | **[GTA]** The ped component system: shops sell "drawables" (meshes) and "textures" (colours) for each body slot. | doc 01 1.10 (community) |
| RDR2 | **[GTA]** Town shops: **general store** (food, tonics, ammunition, a **catalogue** to order clothes), **gunsmith**, **butcher** (buys meat), **trapper** (buys pelts, makes clothes from them), **fence** (buys stolen valuables), **barber**, **doctor**, **stables**. **(mem)** | fence: GameSpot (search extract, via doc 09) |
| RDR2 | **[GTA]** At high **honour** one guide lists a **50% discount** in shops; some outfits are only given at high honour. | Newsweek, Gamepressure (via doc 02 A7) |
| GTA VI | Its shops could **not be checked** in this session. [GUESS] They follow GTA V. | — |

## A3. Wear, repair and upgrades

| game | rule | source |
|---|---|---|
| RDR2 | **[GTA]** Guns get **dirty and worn** with use and weather; a worn gun loses damage, range and speed bars. **Gun oil** cleans it in the field; the **gunsmith** cleans and repairs for a fee and sells parts (barrels, sights, grips, engravings, gold or silver finish). **(mem)** | — |
| GTA V | **[GTA]** Attachments and colour tints at the gun shop; no weapon wear. **(mem)** | — |
| GTA VI | **[GTA]** **Vehicle condition and maintenance matter**; damage pulls a car out of line. | Digital Trends, HotCars (search extract, via doc 09 A4) |
| RDR2 horses | **[GTA]** Brushing, feeding and stabling keep the horse's cores up; a dirty horse drains faster. | GameSpot, Twinfinite (via doc 09 A1) |

## A4. Clothes, hair and body

| game | rule | source |
|---|---|---|
| RDR2 | **[GTA]** **Wrong clothes for hot or cold weather slow the refill** of the bars. | Gamepressure, rdr2.org, GameSpot (search extract, via doc 08 A7) |
| RDR2 | **[GTA]** **Hair and beard grow** while you play; the barber cuts them to any shorter style; long styles need long hair first. **(mem)** | — |
| RDR2 | **[GTA]** Clothes and the hero get **dirty**; a bath (or a river) cleans. Wanted posters and witnesses remember a face and an outfit; a **mask** or new clothes help. **(mem)** | doc 02 B6 (RDR2 mask) |
| GTA V | **[GTA]** Each of the three men has **his own wardrobe** in his own home, and his own money. **(mem)** | — |
| GTA VI | **[GTA]** Reports of **cloth simulation, hair physics** and **sweat** from effort. | Digital Foundry and others (reported, via doc 01 1.10) |

## A5. Food, medicine, selling

| game | rule | source |
|---|---|---|
| RDR2 | **[GTA]** **Food and sleep fill the cores**; **tonics** refill a bar or "fortify" it for a time. | Gamepressure, rdr2.org, GameSpot (via doc 08 A7) |
| RDR2 | **[GTA]** Raw meat **spoils** after some days; cooked meat lasts longer. **Pelt quality** (poor, good, perfect) changes its price. **(mem)** | — |
| RDR2 | **[GTA]** A **fence** buys stolen goods and valuables; a **horse fence** re-marks stolen horses; a wagon fence pays less for damage. | doc 09 A1, A2 |

## A6. Lessons for us

| Rockstar idea | we take it? [DESIGN] |
|---|---|
| RDR2 body limit, the rest on the horse | **yes** (doc 08 C5.6; C4 below) |
| RDR2 satchel: stacks per kind, better bags made from hides | **yes**, 5 bag levels made by the leather worker and the Nishada (C4) |
| RDR2 weapon wear + gun oil + gunsmith | **yes**: condition 0-100, sesame oil against rust, the smith repairs (C6) |
| GTA V attachments, RDR2 engraving | **yes**, as period upgrades (C7) |
| GTA V three wardrobes and purses | **yes**, each hero has his or her own home, bag and nishka (C4) |
| RDR2 hair growth + barber | **yes** (C8) |
| RDR2 warm and cool clothes | **yes**, `warmth` −2 to +2 (C8) |
| RDR2 outfit memory by witnesses | **yes**, `recog_weight` per slot (C8, doc 02 B6) |
| RDR2 butcher, trapper, fence | **yes**: hunters' camp and the back-door buyer at the sura house (C15) |
| RDR2 honour discount | **yes**, Dharma bands of doc 02 B7 (C16) |
| GTA V store robberies | **partly**: threatening a stall keeper is a crime (C15) |
| GTA V clothes shops of three price levels | **yes**, as plain / fine / royal `look` (C8) |
| body weight from eating (RDR2) | **not now**: one body per hero keeps the character pipeline simple (doc 01) |
| tattoo parlours | **no**: tattoos are not attested for this period [GUESS]; we have marks and paint (C8) |

---

# Part B — Period truth: things of the epic age

## B1. Materials

| material | what we know | in the game [DESIGN] |
|---|---|---|
| **gold** | **[EPIC]** wealth above all; *nishka* is a gold weight and also a neck ornament; *rukma* at the neck (`society.txt`). | money and ornaments. A `gold_nishka` stat says how much gold is in an ornament. |
| **copper** | **[ARCH]** copper tools at Hastinapura period II; copper swords of the Copper Hoard culture (earlier) (`geo.txt`, doc 08 B1). | cheap blades, arrowheads, armlets, mirrors |
| **iron** | **[ARCH]** iron is **new**: "dark metal" in later Vedic texts about 1000 BCE; iron arrowheads and spearheads at Hastinapura, Atranjikhera, Jakhera (`story.txt`, `society.txt`). At Hastinapura itself, iron only as slag in the top levels (`geo.txt`). | the best common weapons; dear. **Wrought iron, never "steel".** |
| **glass** | **[ARCH]** "glass objects" in Hastinapura period II (`geo.txt`). | glass beads and bangles (a trade good of Hastinapura) |
| **ivory** | **[ARCH]** ivory at Painted Grey Ware sites (`geo.txt`). | ivory comb, tusk pieces |
| **pottery** | **[ARCH]** Painted Grey Ware (PGW), 1200-600 BCE. | bowls, lamps, pots; the 30 grey-bowl collectibles |
| **cloth** | **[EPIC]** unstitched cloth; **wool and linen**; skins and bark for ascetics (`society.txt`). Cotton is older (Harappan) **(mem)**. Silk is named in the epic; real silk this early is **uncertain** [GUESS]. | cotton for the poor, linen and wool for the better-off, silk only for the rich (needs a warrior grade) |
| **hide and bone** | **[ARCH]** bone arrowheads common at PGW sites (mem, doc 08). | shields, armour, bags, arrowheads |
| **bamboo and wood** | **[GUESS]** bows, staffs, shafts; no composite horn bow proven (doc 08 C3.1). | bows and shafts |

## B2. Money and trade

- **[EPIC]** No coins. Wealth is cattle, gold, horses, grain; barter. Punch-marked coins come in the
  6th to 4th century BCE, **after** the Kuru-Panchala age (`society.txt`, `story.txt`).
- **[EPIC]** Taxes: *bali* (tribute), *bhaga* (share of produce), *shulka* (toll). One sixth is a
  later rule (`society.txt`).
- **[EPIC]** Goods of the age: rice (*vrihi*), barley (*yava*), wheat, sesame, beans, cattle, iron
  tools, PGW pottery, **horses and woollen blankets from Kamboja** (Sabha Parva tribute)
  (`society.txt`).
- **[HIST]** Organised guilds (*shreni*) are attested only from about the 6th-5th century BCE;
  the later Vedic texts name **crafts, not guilds** (`society.txt`). So our shops are single
  craftsmen and families, not guild halls.
- **[GUESS]** A merchant (later word *vaidehaka*) trades by weighing gold on a balance (doc 03
  `a_merchant`).

## B3. Clothes and looks

- **[EPIC]** Lower wrap (*vasas*, later *antariya*), upper wrap (*adhivasa*, later *uttariya*),
  under-cloth (*nivi*), turban (*ushnisha*, unverified) (`society.txt`). **No stitched coats or
  trousers.** [GUESS] The short blouse of doc 01 (slot 3) may be later; we keep it and say so.
- **[EPIC]** Ornaments: *nishka* and *rukma* at the neck, *kundala* earrings, armlets, gold above all.
- **[EPIC]** Students and ascetics wear **deer skin** and **bark cloth**; the Pandavas in exile too.
- **[EPIC]** Draupadi works as a **sairandhri** (maid and hairdresser) in Matsya (`society.txt`).
  Vasanti has the same job: she does hair.
- **[EPIC]** The barber and the washerman are listed occupations (`society.txt`).

## B4. Food and drink

- **[EPIC]** *odana* (grain boiled with milk, curd or ghee), *apupa* cakes, barley groats, milk,
  curd, ghee, honey; meat for guests and rites. **Drink:** *sura* (grain beer). *Soma* is ritual
  and rare (`society.txt`) — **never sold**.
- **[GUESS]** Fruits we allow: jujube (*badara*), wood apple (*bilva*), sugarcane (*ikshu*), all
  named in Vedic texts **(mem)**.

## B5. What we must not show

| thing | why | instead |
|---|---|---|
| coins | come centuries later (`story.txt`) | gold weighed, cows, grain |
| stirrups, built saddles, horseshoes | stirrups much later (`story.txt`) | cloth pad, reins (doc 09) |
| steel weapons | iron is new and soft | wrought iron |
| paper, ink, letters, books, written price boards | writing is not attested before Ashoka (unverified, `story.txt`) | spoken prices, a runner with a spoken message |
| temples, idols, statues for sale | worship is at open-air fires (`story.txt`) | ghee, kusha grass and garlands for the fire altar |
| chilli, potato, tomato, maize, tobacco (New World) | come from the Americas after 1500 CE | Vedic grains and fruits |
| tea, coffee, refined sugar | much later | milk, honey, sugarcane, *sura* |
| tattoo parlours | not attested [GUESS] | marks: paste, ash, ochre, kohl |
| glass windows and glass mirrors | not in the period | polished copper mirror |
| named divine weapons, Karna's born armour and earrings | myth (doc 03 Part 8, doc 08 B6) | told in words only; never items |
| the white royal umbrella | a sign of kingship | a plain leaf sunshade |

## B6. Where the epic and history differ

| topic | the epic says | real history says | we do [DESIGN] |
|---|---|---|---|
| silk and gold cloth | nobles in silk and gold | silk this early is uncertain | silk exists but is rare and dear (5 nishka), needs a grade |
| golden armour | great warriors in shining gold armour | no armour finds; hide and some metal | the player's best is plated leather; gold armour is NPC only (doc 08 C13.4) |
| sandal paste | everyone wears sandal paste | sandalwood grows in the south; trade this early is a guess | a cheap paste mark in capitals, marked [GUESS] |
| jewelled halls and treasures | Maya's hall of gems | mud-brick towns (`geo.txt`) | goldsmiths only in capitals; most people wear copper and beads |

---

# Part C — Our design

## C1. Overview

```
earn (missions, jobs, hunting, trade)  ──►  shop (buy, by gold weight / cows / grain)
        ▲                                         │
        │                                         ▼
   sell (70%, used 50%, fence 30%)     carry (body slots · bag stacks · horse kg · home)
        ▲                                         │
        │                                         ▼
   repair and upgrade (craftsmen)  ◄──  use and wear (condition 0-100, rust, dirt)
```

## C2. The item record

Every item in `items.json` has these fields **[DESIGN]**:

| field | meaning | example |
|---|---|---|
| `id` | `item_<name>` (doc 07 id rules) | `item_sword_iron` |
| `name` | English name (the game's text system translates it) | "Iron sword" |
| `kind` | one of 25 kinds (C3) | `melee` |
| `slot` | where it is worn or kept: a doc 01 slot, or `shield_arm`, `quiver`, `bag`, `horse`, `cart`, `none` | `waist` |
| `bag_group` | stack group in the bag (C4) | `food` |
| `stats` | numbers for the game; only the keys listed in the schema | `damage_light: 28` |
| `price_nishka` | price for `unit` pieces; 0.05 = 5 krishnala; `null` = not sold | `15` |
| `unit` | pieces per price (arrows 20, javelins 3) | `1` |
| `chapter` | first chapter it can be had | `3` |
| `shops` | shop kinds that sell it | `["shop_smith"]` |
| `heroes` | who can use or wear it | all three |
| `requires` | warrior grade, skills or other items needed | `{"items": ["item_cl_belt_leather"]}` |
| `same_as` | this id is a mission's name for `count` of another item | `item_reed_arrows_20` → 20 × `item_arrow_reed` |
| `craft` | how to make it yourself | 1 reed bundle + 1 feathers → 10 reed arrows |
| `sellable` | can it be sold | mission props: no |
| `basis`, `period` | tags and a short period note | `["ARCH"]`, "Iron is new …" |

## C3. Kinds and counts

| kind | count | where it sits | sold by |
|---|---|---|---|
| `bow` | 5 | back | `shop_bowyer` |
| `arrow` | 11 | quiver | `shop_fletcher`, `shop_smith`, `shop_hunters_camp`, `shop_quartermaster` |
| `quiver` | 2 | back, waist | bowyer, leather worker |
| `melee` | 11 | back, waist, hand | `shop_smith`, `shop_leather`, `shop_merchant`, `shop_rathakara` |
| `thrown` | 1 | back | smith, quartermaster |
| `shield` | 2 | arm | leather worker, smith |
| `armour` | 5 | armour (body, head) | smith, leather worker, `shop_weaver` |
| `clothing` | 28 | upper, lower, head cover, waist, arms, feet | `shop_weaver`, `shop_leather`, hunters, `shop_ashrama` |
| `ornament` | 13 | neck, ears, arms, waist, head cover, feet | `shop_goldsmith`, merchant, `shop_potter`, `shop_garland` |
| `mark` | 5 | marks | `shop_barber`, garland seller, merchant, ashrama |
| `hairstyle` | 9 | hair | barber, ashrama, `shop_home` (Vasanti) |
| `beard` | 4 | facial hair | barber |
| `food` | 13 | bag | `shop_food_stall`, `shop_milk`, merchant, hunters |
| `drink` | 1 | bag | `shop_sura_house` |
| `medicine` | 5 | bag | `shop_healer`, ashrama, weaver |
| `animal_care` | 5 | horse | `shop_horse_trader`, `shop_cattle_market`, merchant, healer |
| `tool` | 21 | bag, hand, waist, horse, cart | merchant, smith, potter, bowyer, leather worker, goldsmith |
| `gift` | 8 | bag | garland seller, milk seller, weaver, cattle market, goldsmith |
| `material` | 13 | bag, horse | fletcher, smith, hunters, leather worker, healer |
| `trade` | 19 | bag, horse, cart | merchant and some craftsmen |
| `bag` | 5 | bag | leather worker, hunters' camp |
| `upgrade` | 10 | — | smith, bowyer, leather worker, weaver, goldsmith |
| `collectible` | 3 | journal | found only |
| `reward` | 2 | — | given only |
| `quest` | 14 | hand | missions only |
| **total** | **215** | + 12 mission-name aliases = 227 ids | |

## C4. What the hero carries

### Body (from doc 08 C5.6)

| slot | holds | rule [DESIGN] |
|---|---|---|
| back (doc 01 slot 11) | 1 bow + back quiver, **or** 1 long weapon (spear, mace, club, staff) | |
| waist (slot 5) | 1 sword or axe + 1 dagger + hip quiver | **a cotton sash holds only a dagger.** A sword, axe or hip quiver needs `item_cl_belt_leather` (15 krishnala). |
| arm | 1 shield | on the back while the bow is used |
| hand (prop 0) | the weapon or tool in use | |
| heavy load | 1 thing up to 25 kg on the shoulder (big hide, chest, wheel) | walk at 70%, no run, no weapon (like RDR2 pelts) |

### The bag (our RDR2 satchel)

The bag has **six stack groups**. Each item of a group can be carried up to the stack number
(for example, 4 meals **and** 4 cakes with the first bag). Stacks grow with the bag level.

| level | item | made by | you bring | price | food | medicine | material | trade_small | gift | tool | chapter |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_bag_cloth` | — | — | start | 4 | 3 | 10 | 2 | 2 | 6 | 1 |
| 2 | `item_bag_hide` | leather worker | 2 chital hides | 1 nishka | 6 | 5 | 15 | 4 | 3 | 8 | 2 |
| 3 | `item_bag_strong` | leather worker | 2 sambar + 1 nilgai hide | 3 | 10 | 8 | 25 | 6 | 5 | 10 | 4 |
| 4 | `item_bag_hunter` | leather worker | 2 blackbuck skins + 1 sloth bear hide | 8 | 15 | 12 | 40 | 10 | 8 | 12 | 6 |
| 5 | `item_bag_nishada` | Nila at the hunters' camp | bag 4 + 1 tiger skin | 15 | 25 | 20 | 60 | 15 | 12 | 15 | 9 |

**[DESIGN]** Our top bag holds 25 meals, not 99 like RDR2: phones show a smaller inventory screen,
and a smaller number keeps food and trade meaningful.

### Horse, chariot, cart, home

| place | holds [DESIGN] |
|---|---|
| horse | +2 long weapons, +1 quiver, 3 javelins (doc 08); **one spare outfit**; loads by weight up to the horse's `cargo_kg` (25 kg for a country horse, mounts.json); **one big pelt** (> 15 kg) at a time |
| chariot | 6 weapons, 4-6 quivers, 6 javelins, 1 bowstring set, 2 linchpin kits (doc 08, doc 09) |
| ox-cart | loads up to its `cargo_kg` (mounts.json); needed for `item_timber_load` (300 kg) |
| home chest | no limit; the wardrobe holds every outfit |

### Three heroes, three inventories

Like GTA V **[DESIGN]**: each hero has **his or her own bag, purse and home**. The Sainik lives at
Gauri's house in Hastinapura, Bhanu in the sutas' lane by the arena stables, Vasanti in the
attendants' rooms of the palace. A **runner** carries goods between homes for 5 krishnala; they
arrive the next game day (`svc_runner` of `shop_home`).

## C5. Weapons, arrows, shields and armour

All numbers of doc 08 C3, C5 and C13 are copied into `items.json` unchanged; the test checks them.
New in this document **[DESIGN]**:

| item | what | numbers | price | why |
|---|---|---|---|---|
| `item_copper_dagger` | copper dagger | 11 / 20 damage, condition 140 | 1 nishka | cheap first blade; copper is common |
| `item_club` | wooden club (`gada` skill) | 18 / 34 blunt, 0.8 s | 1 | a poor man's mace for bandits and early fights |
| `item_levy_spear` | issued spear | 22 / 32 | not sold | the levy captain gives it; taken back after the mission |
| `item_helmet_hide` | hide cap | head ×2.2 (not ×3) | 1 | first head guard before the metal helmet |
| `item_arrow_iron_best` | best iron arrows | 42 damage, ignores 40% armour | reward | all 60 old arrowheads (doc 02 B4.4); the smith gives 20 free a game week |
| `item_bowstring` | spare plant-fibre string | 1 use | 5 krishnala | a string breaks at condition 0 (C6) |
| `item_bowstring_sinew` | sinew string | 1 use, rain-proof twice as long | 30 krishnala | craft from 2 sinew |

**Hiding weapons.** Daggers have `conceal: true`. At court, any weapon that is not concealed is
**trespass, level 1** (doc 02 B6). Vasanti's dagger is hidden in her wrap.

**Warrior grade gates** (doc 02 B9): plated leather and the gold belt need *rathi*; silk needs
*ardharathi*; the gold circlet needs *atirathi*. Shops refuse a man below the grade: "That is not
for a man of your standing."

## C6. Condition, wear and repair

**[DESIGN]** Weapons, shields, armour, bows, strings and clothes have **condition 0-100** (shown as
a thin bar). The item's `durability` says how many "wear points" make 100 condition (a mace with
350 wears slower than a copper dagger with 140).

| what wears | loss in wear points |
|---|---|
| melee hit landed | 1 |
| melee block | 2 |
| bow shot | 0.5 (string: 1) |
| shield hit by an arrow | 1; by a mace ×2 |
| armour | 1 per 5 damage it stops |
| clothes | 1 a game day of travel; 5 a fight; tears from thorns in the forest |
| **rust** (iron only) | 1 condition a game day while wet in the monsoon, unless oiled (`item_oil_flask`, protects 3 game days) |
| **wet bowstring** | draw speed −10% until dried 60 s by a fire |

| condition | effect |
|---|---|
| 60-100 | full value |
| 30-59 | damage −10%, armour −10%, bow sway +10% |
| 1-29 | damage −25%, armour −50% (doc 08 C13.4: "half value at 0"), bows: 5% chance a shot snaps the string |
| 0 | **wood** (bow, staff, club, shield frame) breaks; **metal** becomes blunt (half damage); **string** snaps (restring in 3 s with a spare) |

**Repair** **[DESIGN]**, 1 krishnala (0.01 nishka) a condition point, the same rule as doc 08:

| who | repairs | service |
|---|---|---|
| `shop_smith` | metal weapons, plated armour, metal helmet | `svc_repair_metal` |
| `shop_bowyer` | bows (and restrings for 5 krishnala) | `svc_repair_bow`, `svc_restring` |
| `shop_leather` | hide armour, shields, hide cap, quivers | `svc_repair_leather` |
| `shop_weaver` | clothes, quilted coat | `svc_mend_cloth` |
| field | blade +30 with `item_whetstone` (20 uses); chariot parts with `item_linchpin_kit` (doc 09) | — |

A full repair of an iron sword from 0 costs **1 nishka**; of plated armour, also 1 nishka. Cheap on
purpose: wear should push the player to visit towns, not punish him.

## C7. Upgrades and crafting

**[DESIGN]** A weapon has up to **3 upgrades**. The craftsman fits it in 1 game hour. Upgrades stay
when the weapon is repaired. Upgrades sell with the weapon (no refund).

| id | upgrade | fits | effect | price | shop | from ch |
|---|---|---|---|---|---|---|
| `item_up_edge_hardened` | hardened edge | iron sword, axe, dagger, spear | damage +8%, wear −25% | 3 | smith | 3 |
| `item_up_grip_hide` | hide grip wrap | swords, axe, mace, club, spear | `bala` use −10% | 0.5 | leather worker | 1 |
| `item_up_mace_bands` | iron bands | mace, club | damage +10%, durability +30% | 4 | smith | 3 |
| `item_up_spear_shaft` | seasoned bamboo shaft | spear | 0.05 s faster, durability +20% | 2 | bowyer | 2 |
| `item_up_bow_grip` | bow grip wrap | bamboo, light, great bow | sway −10% | 0.5 | bowyer | 1 |
| `item_up_bow_horn_tips` | horn nock tips [GUESS] | bows | wear −30% | 1 | bowyer | 3 |
| `item_up_bow_seasoned` | seasoned and oiled stave | bamboo, great bow | arrow speed +5% | 4 | bowyer | 5 (`dhanus` 40) |
| `item_up_shield_rim` | copper rim | both shields | durability +50% | 3 | smith | 3 |
| `item_up_armour_padding` | extra padding | hide, plated | blunt +10%, warmth +1 | 2 | weaver, leather worker | 2 |
| `item_up_gold_inlay` | gold inlay | iron sword, mace, great bow, studded shield, helmet | look royal; **recognition +20%** | 10 | goldsmith | 6 |

**Crafting** (like RDR2 camp crafting) **[DESIGN]**:

| makes | from | where |
|---|---|---|
| 10 × `item_arrow_reed` | 1 `item_mat_reed_bundle` + 1 `item_mat_feather_heron` | any fire |
| 10 × `item_arrow_iron` | the same + 10 `item_mat_arrowhead_iron` | any fire (saves about 40%) |
| 1 `item_bowstring_sinew` | 2 `item_mat_sinew` | fire |
| 1 `item_herb_paste` | 3 `item_neem_leaves` | fire |
| 3 `item_bandage` | 1 plain shoulder cloth | anywhere |
| 1 `item_meat_cooked` | 1 `item_meat_raw` | fire |

The fletcher also makes arrows from your own heads, reeds and feathers for 5 krishnala per 10
(`svc_fletch`), if you do not want to wait at a fire.

## C8. Clothes and customisation

### Slots (doc 01 2.2) and who changes them

| doc 01 slot | our `slot` | items | changed at |
|---|---|---|---|
| 1 facial hair | `facial_hair` | 4 beards (men) | `shop_barber` |
| 2 hair / head cover | `hair`, `head_cover` | 9 hairstyles; turbans, head cloth, gold circlet | barber; weaver; goldsmith; Vasanti at home |
| 3 upper | `upper` | shoulder cloths (plain, dyed, linen, silk), wool shawl, blouse, chest strap, deer skin, bark cloth | weaver, leather worker, hunters, ashrama |
| 4 lower | `lower` | lower cloths and wraps (plain, bordered, linen, silk), wrestler's loincloth | weaver |
| 5 waist | `waist` | sashes, leather belt, gold belt | weaver, leather worker, goldsmith |
| 6 arms | `arms` | `item_godha`, bracers, armlets, bangles | bowyer, leather worker, goldsmith, merchant |
| 7 neck | `neck` | nishka ornament, rukma, beads, seed string | goldsmith, merchant, potter |
| 8 feet | `feet` | barefoot, leather sandals, wooden sandals, anklet bells | leather worker, merchant |
| 9 armour | `armour_body`, `armour_head` | coats and helmets (C5) | smith, leather worker |
| 10 marks | `marks` | sandal paste, ash lines, kohl, ochre paint, lac on the feet; **war scars** (doc 08 C13.2, free) | barber, garland seller, ashrama, merchant |
| 11 back | `back` | bow and quiver, long weapon | — |
| prop 1 ears | `ears` | copper and gold earrings | goldsmith |

Each item is a **drawable** with **textures** (colours), as in doc 01. Dyes [GUESS]: undyed,
turmeric yellow, lac red, ochre, indigo blue. The weaver re-dyes a cloth for 5 krishnala
(`svc_dye`).

### What clothes do [DESIGN]

| stat | values | effect |
|---|---|---|
| `look` | 0 plain, 1 fine, 2 royal | the sum of the worn items gives your **dress**: 0-3 plain, 4-8 fine, 9+ royal. Fine dress is needed to enter the palace courts without an escort; royal dress makes guards bow and thieves follow you. Plain dress helps you blend in villages (witnesses −20% chance to remember you). |
| `warmth` | −2 to +2 | sum of worn items, kept inside −2…+2 (doc 13 B8 has the bands by felt temperature). **Hills and cold nights** (doc 04: Himavat foothills, Gandhara, Trigarta; below 10 °C) want +2; **hot noon** in the plains wants 0 or less. Wrong by 2 or more: the *bala* bar refills 50% slower and the *prana* core drains 1 a game hour (like RDR2). |
| `recog_weight` | 0-40 per item | the king's men remember your outfit (doc 02 B6). Each slot carries a share: upper cloth 35, head cover 30, weapon on show 25, lower 10 … If you change items worth **50 or more** since you were seen, guards at level 1-2 no longer know you. At level 3+ they also look at faces: you must also leave the search area. |
| `disguise` | student, ascetic | deer skin or bark cloth + matted hair: guards and spies ignore you at level 1; ascetics may enter ashramas freely. (The spy types of the Arthashastra are later, doc 02.) |
| `noise_mult` | 1.0-2.0 | wooden sandals ×1.5, anklet bells ×2: bad for stealth (doc 08 C8) |

**Dirt** [DESIGN]: clothes and body have dirt 0-100 (+1 per 100 m off-road, +20 after a fight,
+10 in rain on mud). Dirt 50+: `look` −1 and townspeople keep away. Bathing in a river cleans the
body and half the clothes' dirt; the **washerman** (`shop_washer`, 2 krishnala an outfit) cleans
the rest by next morning. A bath at a tirtha at dawn is also a Dharma action (doc 02 B7).

### Hair and beard [DESIGN]

- Hair length 0-10: **+1 every 3 game days**; beard **+1 every 2 game days** (RDR2 idea, faster
  because our days are short).
- The barber can make any style whose `min_length` you have, and can cut shorter (`set_length`).
  Short hair 2 krishnala, shave 1. An oil massage (`svc_oil_massage`, 2 krishnala): *bala* core +20.
- Matted locks (`item_hs_jata`) only grow if you do not visit a barber for 24 game days; or at an
  ashrama. In the exile chapters (11-12) the Pandavas wear them **[EPIC]**.
- **Vasanti** is a sairandhri, a hairdresser **[EPIC]**: she styles her own hair at home or with the
  `item_comb_of_ivory` anywhere, free. In palace missions she can also **do a lady's hair** to get
  close and listen (a stealth verb for doc 02 missions).
- Draupadi's **unbound hair** is a vow in the epic. Vasanti may wear loose hair, but no mission uses
  it as a joke or a show (doc 03 Part 8).

### Hero limits [DESIGN]

- Men's cloths, turbans, beards and the loincloth: `p_sainik`, `p_bhanu`. Women's wraps, blouse,
  head cloth, bangles, anklets, lac dye and the women's hairstyles: `p_vasanti`.
- Story locks (doc 03 2.3): in court missions Vasanti must wear the maid style; in battle days the
  Sainik wears his army armour; Bhanu as a driver keeps the suta look (goad, bracers).

## C9. Food, drink and medicine

Cores and bars are those of doc 08 C1 (*prana*, *bala*, *dhyana*). Food fills **cores** mainly
(like RDR2); medicine fills **bars** and cures wounds.

| id | item | price | effect | spoils after |
|---|---|---|---|---|
| `item_meal_odana` | meal of odana | 5 krishnala (doc 02) | prana core +40, bala core +30 | 1 day |
| `item_apupa` | cake | 3 | prana +10, cores +10/+20 | 3 days |
| `item_saktu` | barley groats | 2 | bala core +25, bala +20 | never (travel food) |
| `item_milk` | milk | 1 | cores +10 | 1 day |
| `item_curd` | curd | 2 | prana core +15, prana +10 | 2 days |
| `item_honey` | honeycomb | 4 | **dhyana core +15**, dhyana +10 | never |
| `item_madhuparka` | honey-curd drink | 5 | dhyana core +25; **give to a guest: Dharma +2** | 1 day |
| `item_fruit_jujube`, `item_fruit_bilva`, `item_sugarcane` | fruit | 1 | bala +10 to +20 | 3-5 days |
| `item_meat_raw` → `item_meat_cooked` | game meat | 3 → 6 | cooked: prana core +50 | 2 → 3 days |
| `item_fish_cooked` | river fish | 3 | prana core +30 | 2 days |
| `item_sura` | cup of sura (doc 02) | 3 | bala +10, dhyana −10; **3 cups = drunk**, sway +50% for 5 game minutes | — |
| `item_water_skin` | water bag | 20 | 5 drinks of bala +15; refill free at a river or well | — |

| id | medicine | price | effect |
|---|---|---|---|
| `item_bandage` | cloth bandage | 2 krishnala | stops bleeding in 2 s |
| `item_herb_paste` | herb paste | 10 | prana +30 over 10 s; cures burns |
| `item_ghee_honey` | ghee and honey dressing | 20 | prana +50, prana core +20 |
| `item_antidote` | antidote root | 30 | ends poison and snake bite |
| `item_calm_draught` | calming draught (our Dead Eye tonic) | 15 | dhyana +40, dhyana core +20 |

Healer services (`shop_healer`): full healing and bone-setting 1 nishka (doc 08 C13.3); free at an
ashrama for the Upright and Righteous bands. A **day costs about 10 krishnala** in food (two meals):
cheap, so food is about cores and time, not about money worry.

## C10. Gifts and Dharma

**[DESIGN]** A gift is given with the social verb "give" (doc 02 B12). Each NPC takes one gift a
game day. Dharma moves only once a day per kind of gift.

| id | gift | price | Dharma | standing with the person | where it counts |
|---|---|---|---|---|---|
| `item_gift_garland` | flower garland | 2 krishnala | +1 | +2 | tirtha, guests, festivals; also for the flower bun hairstyle |
| `item_gift_ghee` | ghee for the fire | 10 | +2 | 0 | fire altars (no temples) |
| `item_gift_kusha` | kusha grass | 1 | +1 | +1 | priests |
| `item_gift_sesame` | sesame for the rites | 2 | +2 | 0 | rites for the dead (chapters 11, 18) |
| `item_gift_cloth` | fine cloth | 1 nishka | +1 | +5 | elders, hosts |
| `item_gift_honey_pot` | pot of honey | 30 | +1 | +3 | forest peoples, hosts |
| `item_gift_gold_ring` | gold ring | 3 nishka | 0 | +10 | nobles and captains (a bribe if given to a guard: Dharma −3) |
| `item_gift_cow` | a cow (*go-dana*) | 4 nishka | +5 | +5 | priests and poor families |

## C11. Trade goods and markets

**[DESIGN]** 19 trade goods. Each has a **weight** and lists of **cheap** and **dear** regions
(region ids of `regions.json`). Prices:

```
local price  = base price × market factor (cheap 0.7, normal 1.0, dear 1.4)
               × settlement factor (village 0.9, capital 1.0, war camp 1.3 …)
               × Dharma factor (doc 02 B7)  × (1 − haggle, up to 10% at vak 80+)
sell price   = local price × 0.7   (used gear × 0.5, the back-door buyer × 0.3)
toll         = 5% of the goods' value at a city gate or a ferry (the old shulka)
```

So a load bought where it is cheap (0.7) and sold where it is dear (1.4 × 0.7 = 0.98) gains about
**40%** before tolls. Carrying is the cost: weight, time, bandits on the road (doc 02 random events).

| id | good | base price | kg | cheap in | dear in | basis |
|---|---|---|---|---|---|---|
| `item_trade_salt` | rock salt | 1 | 10 | gandhara, anarta | hastinapura, magadha, nishada_forest | [GUESS] |
| `item_trade_wool_blanket` | Kamboja blanket | 3 | 4 | gandhara | anarta, magadha, panchala_south | [EPIC] |
| `item_trade_cotton_bale` | cotton cloth | 4 | 20 | panchala_south, doab_villages | gandhara, trigarta_hills | [ARCH] (mem) |
| `item_iron_bar` | iron bar | 1.5 | 2 | magadha | gandhara, anarta | [ARCH] |
| `item_trade_copper_ingot` | copper ingot | 1 | 2 | matsya, matsya_hills | hastinapura, magadha | [ARCH] (mem: copper near Bairat) |
| `item_trade_rice_sack` | rice (10 measures) | 1 | 20 | north_panchala, panchala_south, doab_villages | gandhara, kurukshetra | [EPIC] |
| `item_trade_barley_sack` | barley | 0.8 | 20 | kurujangala, kurukshetra | anarta, magadha | [EPIC] |
| `item_trade_sesame_oil` | sesame oil | 1 | 5 | doab_villages | gandhara, himavat_foothills | [EPIC] |
| `item_trade_ghee_jar` | ghee | 2 | 5 | kurujangala, surasena, matsya | hastinapura, indraprastha, kurukshetra | [EPIC] |
| `item_trade_honey_jar` | forest honey | 0.8 | 3 | nishada_forest, kuru_hunting_forest | hastinapura, indraprastha | [GUESS] |
| `item_trade_lac` | lac | 1 | 2 | nishada_forest, hidimba_forest | hastinapura, gandhara | [EPIC] |
| `item_trade_hides` | cattle hides | 2 | 15 | kurujangala, matsya | hastinapura, panchala_south | [ARCH] |
| `item_trade_ivory` | tusk piece | 12 | 5 | panchala_terai, magadha | gandhara, anarta | [ARCH] |
| `item_trade_conch_shells` | conch shells | 1.5 | 3 | anarta | hastinapura, kurukshetra, magadha | [EPIC] |
| `item_trade_glass_beads` | glass beads | 0.6 | 0.5 | hastinapura | nishada_forest, anarta, gandhara | [ARCH] |
| `item_trade_grey_ware` | painted grey bowls | 0.5 | 4 | panchala_south, hastinapura | gandhara, anarta | [ARCH] |
| `item_timber_load` | cart of timber | 6 | 300 | himavat_foothills, gangadvara | hastinapura, indraprastha, kurukshetra | [GUESS] |
| `item_trade_dried_fish` | dried fish | 0.5 | 6 | anarta | matsya, surasena | [GUESS] |
| `item_trade_pearls` | pearls | 8 | 0.1 | anarta | hastinapura, indraprastha, magadha | [GUESS] |

**Example route** [DESIGN]: in chapter 8 a Kamboja blanket costs 2.1 nishka in Gandhara and sells
for 2.94 in Dwaraka (chapter 13) or Magadha. A horse with 25 kg cargo takes 6 blankets: about
+5 nishka a trip, minus 2 tolls. A courier run pays 2 (doc 02). Trade is a side income, not a
shortcut.

**Paying.** Prices are said aloud and gold is **weighed on a balance** (an animation at the stall,
0.8 s). Big prices can be paid in **cows** (4 nishka each, change in gold) at the cattle market and
in villages; ferry and village pay can be in **grain measures** (doc 09 fares).

## C12. Hunting materials

**[DESIGN]** Hides are sold to the hunters' camp or the leather worker, and are needed for bags.
**Quality** like RDR2: poor ×0.5, good ×1, perfect ×1.5 (perfect needs a clean kill: one arrow,
the right arrow kind — blunt for small game, iron or broad head for deer, many for big game).

| id | hide | price (good) | kg | from chapter |
|---|---|---|---|---|
| `item_hide_chital` | chital (spotted deer) | 20 krishnala | 6 | 1 |
| `item_hide_boar` | wild boar | 30 | 8 | 1 |
| `item_hide_sambar` | sambar | 40 | 12 | 1 |
| `item_hide_nilgai` | nilgai | 40 | 14 | 2 |
| `item_hide_blackbuck` | blackbuck skin | 60 | 4 | 2 |
| `item_hide_bear` | sloth bear | 1.5 nishka | 18 | 4 |
| `item_hide_tiger` | tiger skin | 6 nishka | 25 | 8 |

Also: `item_mat_sinew` (2 make a bowstring), `item_mat_feather_heron`, `item_meat_raw`,
`item_forest_herbs`, `item_neem_leaves`, `item_mat_reed_bundle`, `item_mat_arrowhead_iron`.

## C13. Collectibles and rewards

From doc 02 B4.4. Collectibles are counted in the journal, not carried.

| id | set | how many | reward for all |
|---|---|---|---|
| `item_col_old_arrowhead` | old iron arrowheads | 60 | `item_arrow_iron_best` (20 free a game week at any smith) |
| `item_col_peacock_feather` | peacock feathers | 40 | the chariot's peacock crest (doc 09 C7) |
| `item_col_grey_bowl` | whole painted grey bowls | 30 | `item_reward_bowl_shelf` in your home + a codex page on the real archaeology |
| — | verses of the bards | 50 | heard, not items (doc 02) |

## C14. Mission items and aliases

Missions use some item names that are only "a number of" a normal item. They are kept as
**aliases** (`same_as`) so mission files work as they are:

| alias in missions | means |
|---|---|
| `item_reed_arrows_20`, `item_reed_arrows_5` | 20 or 5 × `item_arrow_reed` |
| `item_hide_shield` | `item_shield_hide` |
| `item_drivers_goad` | `item_goad` |
| `item_drivers_dagger` | `item_dagger` |
| `item_herding_staff`, `item_guard_staff`, `item_farm_staff` | `item_staff` |
| `item_school_spear` | `item_spear` |
| `item_iron_bars_8` | 8 × `item_iron_bar` |
| `item_iron_arrowheads_20` | 20 × `item_mat_arrowhead_iron` |
| `item_water_jar` | `item_water_pot` |

Mission props (`quest`, not sellable): `item_wooden_bird`, `item_bow_bundle`,
`item_drona_kamandalu`, `item_bathing_things`, `item_measuring_cord`, `item_kuru_standard`,
`item_arrow_bundles_6`, `item_axle_pin`, `item_consecration_things`, `item_flower_basket`,
`item_kunti_chest`, `item_spare_wheel`, `item_spade_bundle`, `item_broken_spade`. Real items used by
missions: `item_practice_bow`, `item_hunt_nets`, `item_dog_leash`, `item_neem_leaves`,
`item_timber_load`, `item_iron_bar`, `item_copper_dagger`, `item_comb_of_ivory`,
`item_shuttered_lamp`, `item_levy_spear`; rewards: `item_victory_garland`.

**Rule** [DESIGN]: a new mission must use an id from `items.json`, or add one there. The test
fails when a mission names an item that does not exist.

## C15. Shops and services

### The 22 shop kinds

A shop kind is placed by the city and village builder (doc 04 C4) in every settlement of the listed
kinds, from the given chapter. The keeper is an ambient type of the roster (doc 03 Part 4).

| id | shop | keeper | in (settlement kinds) | from ch | open (game hours) | sells | services |
|---|---|---|---|---|---|---|---|
| `shop_smith` | smith (*karmara*) | `s_karmara` | capital, town, war camp, fort, hill fort | 1 | 6-20 | metal weapons, javelins, arrows, metal armour, arrowheads, iron bars, tools, upgrades | repair metal (1 krishnala/point), fit upgrades, store weapons for the monsoon |
| `shop_bowyer` | bowyer | `s_bowyer` | capital, town, war camp | 1 | 6-19 | bows, quivers, arm guards, strings, bow upgrades | restring 5 krishnala, repair bows |
| `shop_fletcher` | fletcher | `s_bowyer` | capital, town, war camp, camp | 1 | 6-19 | all arrows but poison, reeds, feathers | make arrows from your materials |
| `shop_weaver` | weaver and dyer | `s_weaver` | capital, town, village | 1 | 7-19 | clothes, quilted coat, cloth gifts, bandages, cotton, blankets | dye 5 krishnala, mend clothes |
| `shop_leather` | leather worker | `s_leatherworker` | capital, town, herders' camp | 1 | 7-18 | sandals, belts, bracers, shields, hide armour, quivers, bags, water bags, goads, hides | repair leather, make better bags |
| `shop_goldsmith` | goldsmith | `s_goldsmith` | capital | 2 | 8-18 | ornaments, gold ring, gold inlay, mirror, ivory comb, pearls | weigh gold (free), buy gold at its weight |
| `shop_barber` | barber | `a_barber` | capital, town, village, war camp | 1 | 6-18 | hair, beard, sandal-paste mark | oil massage |
| `shop_horse_trader` | horse trader | `a_horse_trader` | herders' camp, camp | 2 | 6-19 | fodder, barley, barley balls, salve, brush | horses (mounts.json), a night in a stable, re-mark a stolen horse (doc 09) |
| `shop_food_stall` | food stall | `a_cook` | capital, town, village, river steps, camp, war camp | 1 | 5-22 | meals, cakes, groats, fruit, meat, fish, grain sacks | feed a guest (Dharma +2) |
| `shop_milk` | milk and ghee seller | `a_milk_seller` | capital, town, village, herders' camp | 1 | 5-11 | milk, curd, madhuparka, ghee | — |
| `shop_sura_house` | sura house | `a_cook` | capital, town, war camp | 1 | 16-24 | sura, dice nuts | rumours (doc 02 B5); **back-door buyer** for stolen goods (30%, Dharma −2) |
| `shop_healer` | healer (*bhishaj*) | `a_physician` | capital, town, war camp | 1 | 6-21 | medicine, neem, horse salve | full healing 1 nishka, cure poison |
| `shop_cattle_market` | cattle market | `s_gopa` | herders' camp | 1 | 6-12, every 7th game day | cows (as gifts), fodder | buy a cow 4, sell 3.2, a herd of 10 for 40 (doc 02 B4.5), pay in cows |
| `shop_merchant` | merchant | `a_merchant` | capital, town, camp | 1 | 7-19 | trade goods, tools, travel food, staffs, clubs, beads, sandals, kohl | keep goods for you |
| `shop_potter` | potter (*kulala*) | `s_potter` | capital, village | 1 | 6-18 | lamps, pots, grey ware, beads, bangles | — |
| `shop_garland` | garland and offering seller | `a_garland_seller` | capital, town, river steps | 1 | 5-12 | garlands, ghee, kusha, sesame, sandal paste, kohl, lac dye | — |
| `shop_rathakara` | chariot-maker | `s_rathakara` | capital | 3 | 7-18 | linchpin kits, goads | chariots: buy, repair, rebuild, upgrade (doc 09 C7) |
| `shop_washer` | washerman | `a_washer` | capital, town, village, river steps | 1 | 6-16 | — | wash an outfit 2 krishnala, ready next morning |
| `shop_ashrama` | ashrama | `a_ascetic` | ashrama | 8 | 5-20 | bark cloth, ash marks, matted hair, herb paste, seed strings | healing (free at Upright), refuge from the king's men (doc 02 B6) |
| `shop_quartermaster` | camp quartermaster | `s_padati` | war camp, levy camp | 3 | always | arrows, javelins, shields, quilted coats, groats, torches | issue by rank: reed arrows and groats free; others −30% for your own side |
| `shop_hunters_camp` | hunters' camp | `s_hunter` | camp, forest village | 2 | 5-20 | arrows (incl. poison), nets, leash, meat, honey, deer skin, the top bag | buys hides and meat (RDR2 butcher and trapper), skins big animals |
| `shop_home` | hero's home | none | (the hero's house) | 1 | always | Vasanti's own hairstyles | chest and wardrobe (no limit), runner to another hero's home |

**[EPIC]** The keepers are attested crafts: smith (*karmara*), chariot-maker (*rathakara*), potter
(*kulala*), weaver, leather worker, barber, washerman, cook, physician (*bhishaj*), herdsman (*gopa*)
(`society.txt` part 4). The bowyer, fletcher and garland seller are **[GUESS]** (doc 03). The sura
house as a place is **[GUESS]**; *sura* itself is [EPIC].

### Shop rules [DESIGN]

| rule | value |
|---|---|
| **Opening hours** | as in the table; they follow doc 01 2.4 (the market street is busy 8-12 and 16-20; the craft quarter closes at 16-20) |
| **King's men** (doc 02 B6) | level 1: the keeper serves you nervously (+10%). Level 2+: **shops close to you** (doc 02). Level 3: the city gates are shut. |
| **Theft** | taking from a stall = crime level 1, Dharma −5 (doc 02). **Threatening a keeper** (GTA V robbery): crime level 2, Dharma −10, you get 1-5 nishka; the shop is closed to you for 7 game days. Never in an ashrama. |
| **Dharma** | prices ×1.5 (Cruel), ×1.2 (Crooked), ×1.0, ×0.9 (Upright), ×0.75 (Righteous) (doc 02 B7). Cruel heroes are refused at the healer and the ashrama. |
| **Haggling** | the `vak` skill: once a shop a game day; success chance `vak`%; win = up to −10% (at `vak` 80+); fail = +5% for the day |
| **Stock** | common goods never run out. Each shop has **3-8 "rare" pieces** (gold, silk, best bows) that change every 3 game days. Gandhara wool is common in Gandhara, rare elsewhere. |
| **Grade gates** | items with `requires.grade` are not offered below that grade |
| **War chapters 14-16** | city shops are far away; the **quartermaster** and the camp smith, healer and barber serve the camps; war camp prices ×1.3 |
| **Exile chapters 11-12** | the heroes away from the cities use hunters' camps and ashramas (Kamyaka, Dvaita) |
| **Phone** | a shop screen shows at most 12 items a page; buy with one tap and a hold of 0.5 s (no mistakes) |

## C16. Prices and the money curve

**[DESIGN]** Targets, to tune in play tests. "Story" is doc 02 (1 to 20 nishka a mission); "jobs"
are the board jobs of doc 02 B8.

| by the end of chapter | earned (story + jobs + sales) | spent (food, gear, repairs) | saved | what it buys |
|---|---|---|---|---|
| 1 | about 25 | about 8 (belt, sandals, copper sword) | 17 | — |
| 2 | +40 | 20 (bamboo bow, hide armour, iron arrows) | 37 | a country horse (15, mounts.json) |
| 3 | +55 | 21 (iron sword, helmet) | 71 | — |
| 4 | +50 | 10 | 111 | a cheap chariot: 60 + 2 country horses 30 = 90 |
| 5 | +60 (contest prize) | 15 | 156 | **two-horse chariot with Sindhu horses, 140** (doc 02 target: chapter 5 or 6) |

A full first kit (bamboo bow, 20 iron arrows, hide armour, iron sword, belt) costs **35.15
nishka**; the test checks it stays below a chariot body (60).

## C17. Building it in Unity 6 [DESIGN]

- **Import.** An editor script reads `items.json` at import and makes one `ItemDef`
  ScriptableObject per item (id, kind, slot, stats, price). The JSON stays the source; nobody edits
  the assets by hand. Icons and meshes are **Addressables** keyed by the item id.
- **Runtime.** The inventory is a small list of `(item id, count, condition, upgrades)` per hero.
  The bag check is "count ≤ stack of my bag level for this `bag_group`".
- **Save.** The save file (a later document) stores that list, the equipped slot ids, hair and
  beard length, dirt, and each shop's rare stock seed.
- **Phone budget.** Each worn item is a drawable of doc 01 2.2; the character keeps **one material**
  after the atlas bake, so outfits do not add draw calls (doc 01 2.6).

## C18. The data file and the test

- `game/items/items.json`: `units`, `price_rules`, `bag_levels`, `shops` (with `services`) and
  `items`.
- `tests/test_items.py` checks: schema; at least 120 items; unique ids; kind fits its slot; prices in
  whole krishnala; a selling shop is open by the item's chapter and sells that kind; every shop's
  settlement kind exists and is open by its chapter; keepers in the roster; aliases, crafts,
  requirements, upgrade fits, hide animals and markets point to real things; the prices of doc 02
  B8, doc 08 and doc 09; every `item_` id of the missions and of docs 08 and 10 exists; collectible
  totals; bags grow; trade pays; Dharma bands; no coins, stirrups, temples, steel or New World plants
  in item names.

Run: `python tests/test_items.py` (prints `ok` / `FAIL` lines, exits 1 on failure).

---

## Open questions

1. **Rockstar facts from memory.** The satchel numbers (Legend of the East, 99), RDR2 weapon wear,
   gun oil, barbers and hair growth, GTA V shop chains and GTA VI shops are **(mem)** or unchecked:
   the search limit was used up and `reddead.fandom.com` and `gta.fandom.com` are blocked. Allow
   those hosts (or a later session with search) and check part A.
2. **Mission aliases.** Twelve mission names (`item_guard_staff`, `item_reed_arrows_20` …) are
   aliases. Should mission writers switch to the base ids with a count, so the aliases can go?
3. ~~**Doc 08 vs doc 09 names.**~~ **Answered (doc 15):** Bhanu's special is the **Sarathya focus**
   everywhere; doc 08 now uses that name.
4. **Period checks (mem):** *maurvi* (bowstring of murva fibre), *upanah* (sandals), *anjana*
   (kohl), *driti* (water bag), *kaparda* (braided coil), *madhuparka*, jujube, bilva and sugarcane
   as Vedic, copper near Bairat, cotton and shell bangles: check against a source before the codex
   quotes them.
5. **Rudraksha.** Doc 01 slot 7 lists a rudraksha mala. It is probably a later custom; we sell a
   plain seed string. Should doc 01 change?
6. **Silk and the blouse.** Both are uncertain for the period (B3, B6). Keep them (the epic has
   silk; players expect it) or drop them?
7. **Smith in chapter 1.** The roster says smiths appear from chapter 3 (`s_karmara`), but the ch1
   mission "Iron for the Smith" needs one. We open the smith in chapter 1; the roster "from ch." of
   `s_karmara` should become 1.
8. **Body weight** (RDR2) is left out. Add it later if the MPFB2 body pipeline (doc 01) makes it
   cheap?
9. **Holdings** (doc 02 B4.5) are bought through the cattle market and the chariot-maker here; a
   full holdings page (stalls, ferry shares) still needs its own place.
10. **Prices are first values.** The money curve (C16) must be checked in a play test of chapters
    1-5.

## Sources

### Rockstar games

All read as **search extracts** in earlier sessions (docs 01, 02, 04, 08, 09); none could be opened
in this session.

- [Screen Rant: RDR2 weapon equipping limits (search extract, via doc 08)](https://screenrant.com/red-dead-redemption-rdr2-guns-weapons-equipping-bad/)
- [Driffle: GTA 6 combat system explained (search extract, via doc 08)](https://driffle.com/blog/gta-6-combat-system-explained-weapons-cover-more/)
- [Twisted Voxel: GTA 6 aiming, movement and weapons (search extract, via doc 08)](https://twistedvoxel.com/gta-6-gameplay-aiming-movement-weapons/)
- [finalboss.io: GTA 6's reported combat changes (search extract, via doc 08)](https://finalboss.io/gta-6s-reported-combat-changes-would-end-gta-vs-easy-lock-on-era)
- [Gamepressure: RDR2 health, stamina and Dead Eye cores (search extract, via doc 08)](https://www.gamepressure.com/red-dead-redemption-2/health-stamina-and-dead-eye-cores/zeb82b)
- [rdr2.org: RDR2 cores guide (search extract, via doc 08)](https://www.rdr2.org/guides/red-dead-redemption-2-cores-guide/)
- [GameSpot: RDR2 cores, health and stats (via doc 02)](https://www.gamespot.com/articles/this-is-how-red-dead-redemption-2s-stats-health-an/1100-6462201/)
- [Newsweek: RDR2 honour guide (via doc 02)](https://www.newsweek.com/entertainment/video-games/red-dead-2-redemption-rdr2-easy-honor-guide-ranks-rewards-unlocks-bonuses-1206359)
- [Gamepressure: RDR2 honour system (via doc 02)](https://www.gamepressure.com/red-dead-redemption-2/honor-system-how-does-it-work/zfb7cc)
- [GameSpot: RDR2 fence location guide (search extract, via doc 09)](https://gamespot.com/articles/red-dead-2-fence-location-guide-heres-where-to-sel/1100-6462916/)
- [GameSpot: RDR2 horse guide (search extract, via doc 09)](https://www.gamespot.com/articles/red-dead-2-horse-guide-general-tips-and-finding-on/1100-6462987/)
- [Twinfinite: feed and wash your horse in RDR2 (search extract, via doc 09)](https://twinfinite.net/guides/red-dead-redemption-2-horse-feed-wash/)
- [Digital Trends: Grand Theft Auto VI review (search extract, via doc 09)](https://www.digitaltrends.com/gaming/gta-6-review/)
- [HotCars: GTA 6 driving physics (search extract, via doc 09)](https://www.hotcars.com/we-tested-gta-6s-driving-physics-the-results-surprised/)
- [Al Jazeera: Grand Theft Auto VI launches (release date 19 November 2026, via doc 02)](https://www.aljazeera.com/news/2026/11/19/grand-theft-auto-vi-launches-to-rave-reviews-after-13-year-wait)
- [GTA 5 businesses — Game8 (via doc 02)](https://game8.co/games/GTA-5/archives/377491)
- [GTABase: GTA V player stats and special abilities (via doc 02)](https://www.gtabase.com/articles/grand-theft-auto-v/gta-5-player-stats-special-abilities-guide)

### Mahabharata, Vedic texts and archaeology

- Our notes: [`docs/research/society.txt`](../research/society.txt) (money, no coins, nishka and krishnala, taxes, goods, Kamboja blankets, crafts and occupations, sairandhri, clothes, ornaments, food, sura), [`docs/research/story.txt`](../research/story.txt) (no temples, no coins, no stirrups, no letters, iron is new), [`docs/research/geo.txt`](../research/geo.txt) (Hastinapura period II: copper, glass, slag; PGW: iron, copper, ivory; mud-brick towns).
- [Punch-marked coins, dating (via our notes; host blocked, search extract only)](https://en.wikipedia.org/wiki/Punch-marked_coins)
- [Painted Grey Ware culture (via our notes; host blocked, search extract only)](https://en.wikipedia.org/wiki/Painted_Grey_Ware_culture)
- [B. B. Lal on the Painted Grey Ware culture of the Iron Age (UNESCO, via our notes)](https://en.unesco.org/silkroad/sites/default/files/knowledge-bank-article/vol_I%20silk%20road_the%20painted%20grey%20ware%20culture%20of%20the%20iron%20age.pdf)
- [Hastinapur excavation summary (Lucknow University, via our notes)](https://www.lkouniv.ac.in/site/writereaddata/siteContent/202003281454237573durgesh_Hastinapur.pdf)
- [Shreni (guilds), dating (via our notes; host blocked, search extract only)](https://en.wikipedia.org/wiki/Shreni)
- [Mahabharata Sabha Parva tribute list (Mahabharata Online, via our notes)](https://mahabharataonline.com/translation/mahabharata_02050.php)
- [Virata Parva: disguises (via our notes; host blocked, search extract only)](https://en.wikipedia.org/wiki/Virata_Parva)
- [Vedic religion: no temples or images (Britannica, via our notes)](https://www.britannica.com/topic/Vedic-religion)
- [Stirrup dating (via our notes; host blocked, search extract only)](https://en.wikipedia.org/wiki/Stirrup)
- [The Mahabharata, trans. K. M. Ganguli, on Project Gutenberg (to check the (mem) items)](https://www.gutenberg.org/ebooks/7965)
- Our design documents: [00-review.md](00-review.md), [01-characters-tech.md](01-characters-tech.md), [02-missions-and-progress.md](02-missions-and-progress.md), [03-character-roster.md](03-character-roster.md), [04-world-map.md](04-world-map.md), [07-decisions.md](07-decisions.md), [08-combat.md](08-combat.md), [09-mounts-and-vehicles.md](09-mounts-and-vehicles.md).
