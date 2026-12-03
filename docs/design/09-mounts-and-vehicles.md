# 09 · Mounts and vehicles: horses, chariots, carts, boats and elephants

Game: **RATHAYUGA — Rise of a Maharathi** (doc 07). Engine: **Unity 6, URP**. Heroes: the Sainik
(`p_sainik`), Bhanu the suta (`p_bhanu`), Vasanti the sairandhri (`p_vasanti`).

This page fills the gap "Vehicles and mounts" in [00-review.md](00-review.md) part 5.1. It says how
GTA V, RDR2 and GTA VI do it, what the epic age really had, and then gives **our design with game
numbers**. The numbers for every kind are in the data file
[`game/items/mounts.json`](../../game/items/mounts.json) (schema
[`game/schema/mounts.schema.json`](../../game/schema/mounts.schema.json), test
[`tests/test_mounts.py`](../../tests/test_mounts.py)).

## How to read this document

| tag | meaning |
|---|---|
| **[GTA]** | how Rockstar does it (GTA V, RDR2, GTA VI), from a source in the list at the end |
| **[EPIC]** | from the Mahabharata (or a Vedic text, when we say so) |
| **[ARCH]** | from archaeology |
| **[GUESS]** | a reasonable guess; also used for facts from much later texts (we then say "later text") |
| **[DESIGN]** | our decision |

Extra marks: **(search extract)** = the page itself was not opened; only the search engine's short
summary was read. **(mem, to check)** = from memory; must be checked against a full translation
(Ganguli on Project Gutenberg) before the text goes into the game.

Words: *suta* / *sarathi* = charioteer (driver); *rathakara* = chariot-maker; *navika* =
ferryman; *ashvapala* = horse-keeper; *mahout* = elephant driver; *nishka* = our money unit
(doc 02 B8); *krishnala* = 1/100 nishka.

**Research limits on 2026-12-03.** The web search budget of this session ran out during the work,
and the hosts of the RDR2 wiki (fextralife) and Gamasutra could not be reached. All [GTA] facts
below come from search extracts of guides and reviews; they are marked so.

---

# Part A — How Rockstar does it

## A1. RDR2 horses

| topic | how it works | source |
|---|---|---|
| Stats | Four stats: **health** (damage it takes), **stamina** (how long it gallops, jumps and swims), **speed** (top speed), **acceleration** (how fast it reaches top speed). [GTA] | rdr2.org, Red Bull (search extract) |
| Breed classes | Race horses: high speed and acceleration, low health and stamina. Draft horses: heavy, average stats. The Arabian is near the top with great acceleration. [GTA] | Game Rant, rdr2.org (search extract) |
| Bond | **Four bond levels.** Level 2: rear. Level 3: skid turns and skid stops. Level 4: piaffe and drift, **harder to steal**, **longer time to revive** it if it goes down. XP needed: level 2 = 200–350, level 3 = 300–750, level 4 = 400–1,300, by the horse's stat total. **Leading the horse on foot** is the fastest way; about 30–40 minutes for one horse. [GTA] | Fextralife, PowerPyx, Shacknews (search extract) |
| Bond and cores | Higher bond raises the horse's health and stamina **cores**. Brushing, feeding and patting raise the bond. [GTA] | GameSpot, Red Bull (search extract) |
| Food | Food refills the cores; an unfed horse loses stamina and health. Horse stimulants refill stamina and fortify it for a while. [GTA] | GameSpot (search extract) |
| Dirt | A dirty horse's meters drain about **25% faster** (GameSpot); another guide says it does not refill its cores while dirty. Brush it, or ride through water. [GTA] | GameSpot, Twinfinite (search extract) |
| Gear | A better saddle lowers core drain; a stirrup upgrade raises top speed and acceleration. [GTA] (We have **no saddles or stirrups**: see B6.) | rdr2.org (search extract) |
| Calling | A whistle calls the horse. **Range grows with bond.** It does not come if it is stabled, badly hurt, or you are inside a building or cave. [GTA] | Red Dead Wiki, Shacknews (search extract) |
| Death | A downed horse bleeds out unless you use a **Horse Reviver**. In story mode a dead horse is **dead for good**. [GTA] | Gamepressure, Supercheats (search extract) |
| Theft | You can steal a horse from a rider out of town. In a town, or from a lawman, you get a bounty. A **horse fence** buys stolen horses. [GTA] | Fextralife, Gamewith (search extract) |
| Gaits | Rockstar's GDC 2021 talk: each gait (walk, trot, canter, gallop) has an **ideal speed range and a wider full range** that overlaps the next gait, so the animation shows the horse's effort, not a fixed speed. Top speed is capped in towns. [GTA] | GDC 2021 slides, Steam forum (search extract) |

## A2. RDR2 wagons and coaches

| topic | how it works | source |
|---|---|---|
| Robbing a coach | Ride beside it on a horse; kill or throw off the driver to take the reins. Drive it out of sight before you open the strongbox. [GTA] | PowerPyx, Supercheats (search extract) |
| Wagon fence | One fence (Seamus at Emerald Ranch) buys whole wagons after the chapter 2 mission "The Spines of America". A stagecoach pays about $20–40; **damage lowers the price**. [GTA] | GameSpot, Gamewith (search extract) |

## A3. GTA V vehicles

| topic | how it works | source |
|---|---|---|
| Damage | Based on GTA IV: bumpers and panels fall off; **wheels can break off** after a hard hit. Smoke from the engine warns before fire. [GTA] | Grand Theft Wiki (search extract) |
| Lost or destroyed car | GTA Online: an insured car is claimed by phone (Mors Mutual) and waits at a depot. An **impounded** car costs **$250**, or you steal it back and get **two wanted stars**. [GTA] | Rockstar Support, PC Gamer, Sportskeeda (search extract) |
| Driving hero | **Franklin's special ability, "Driving Focus", slows time while driving**, for tight corners and traffic. It does not work on bicycles, boats or aircraft. The meter fills by fast driving and near misses. Franklin's **driving skill** gives more control. Michael's ability is the shooting slow-motion. [GTA] | Gamepressure, Sportskeeda (search extract) |

## A4. GTA VI (released 19 November 2026)

| topic | what reviewers say | source |
|---|---|---|
| Handling | Car handling between GTA IV's weight and GTA V's quick response; IGN calls it "the strongest it's ever been in the series"; motorcycles "upright and stiff". Still more an arcade racer than a simulation. [GTA] | Traxion, Digital Trends (search extract) |
| Stats per vehicle | More than 100 cars, each with its own **speed, acceleration and handling** stats. [GTA] | Yahoo (search extract) |
| Upkeep | **Vehicle condition and maintenance matter**; fuel matters by car; **side hits and suspension damage pull the car out of line**. [GTA] | Digital Trends, HotCars (search extract) |
| Boats | Airboats (fan boats) for the swamp, dinghies, kayaks (pre-release lists). [GTA] | Gfinity (search extract) |
| Horses | One pre-release report said horses can be ridden in rural areas; **not confirmed** in what we could read. [GTA, unconfirmed] | Tech4Gamers (search extract) |

## A5. Lessons for us

| Rockstar idea | what we take [DESIGN] |
|---|---|
| RDR2 horse = a living partner (bond, care, death) | Our horses work the same way (C3). The chariot team is two or four such horses. |
| Four stats per mount | We use **speed, acceleration, stamina, health** and add **courage** (fear of fire, conches, elephants). |
| Race / work / war classes | Breeds of the period: country horse, Sindhu, Kamboja, Gandhara racer, war-trained, hill pony (C3). |
| GTA V parts break (wheels) | Chariot parts: wheel, axle, pole, body, each horse (C5). |
| GTA VI upkeep and side damage | A damaged wheel **pulls the chariot to one side**; horses need food and rest. |
| Franklin's Driving Focus | **Bhanu's "Sarathya" focus**: slow time while driving or riding (C12). |
| Impound: pay or steal back | The king's stables keep your mount after an arrest: pay 2 nishka or steal it back (C4). |
| Horse fence and wagon fence | A horse trader re-marks stolen horses; a robber "breaker" buys stolen chariots (C11). |
| Whistle range by bond | Whistle range 50 m to 800 m by bond level (C4). |

---

# Part B — Period truth: what moved people in the epic age

## B1. Horses

- **[ARCH]** Horse bones are found at Hastinapura in the Painted Grey Ware period (Lal's dig;
  `docs/research/geo.txt`). The horse was domestic and known.
- **[EPIC]** Good horses come **from the north-west**: the Kambojas bring horses, skins and woollen
  blankets as tribute (Sabha Parva); Sindhu, Bahlika and Gandhara horses are named too
  (`society.txt`, unverified).
- **[EPIC]** Famous horses: Arjuna's **white horses**; Krishna's four horses **Saivya, Sugriva,
  Meghapushpa and Valahaka** (`roster.json`).
- **[EPIC]** **Nakula** serves King Virata as **Granthika, keeper of the horses** (Virata Parva).
- **[EPIC]** King **Nala** knows the "heart of horses" and drives King Rituparna to Vidarbha very fast;
  Rituparna teaches him the heart of dice in return (Vana Parva) **(mem, to check)**.
- **[GUESS]** Riding a horse alone was less honoured than driving a chariot. Massed cavalry in this
  early period is **uncertain** (`society.txt`). We still allow riding everywhere: it is the
  player's everyday transport, like RDR2.
- **[GUESS]** (later text) The Arthashastra gives chariot horses 6, 9 or 12 *yojanas* a day (about
  50–100 km) and riding horses about 40–80 km (`story.txt`).

## B2. Chariots

- **[ARCH]** The **two-wheeled spoked chariot** is real for the period (`society.txt`).
  The solid-wheeled vehicles of **Sinauli** (c. 2000–1800 BCE) are about 1,000 years older; whether
  they are chariots or carts is disputed (`geo.txt`).
- **[EPIC]** The army is fourfold: **chariots, elephants, horse, foot**. The smallest unit, the
  *patti*, is 1 chariot, 1 elephant, 3 horse, 5 foot (Adi Parva 2, `society.txt`).
- **[EPIC]** The **suta** is driver, bard and herald: Sanjaya, Adhiratha (Karna's foster father),
  Kichaka (`society.txt`). Great men drive for great warriors: **Krishna drives Arjuna**; **Shalya
  drives Karna** on day 17; **Daruka drives Krishna**; prince **Uttara drives for Arjuna** (as
  Brihannala) in the Matsya cattle raid (`roster.json`).
- **[EPIC]** In the Vedic ritual lists the **suta** is a *ratnin* ("jewel-holder"), and some lists add
  the **rathakara** (chariot-maker) and *takshan* (carpenter) (Shatapatha Brahmana, `society.txt`).
  In the epic the suta's birth is looked down on ("suta's son" Karna). Doc 03 Part 8: the game shows
  this as injustice, never as a joke.
- **[EPIC]** Rules of fair war (Bhishma Parva 1): chariot fights chariot; **never strike the
  charioteers or the animals** (`society.txt`). The epic itself breaks these rules many times.
- **[EPIC]** Karna's chariot **wheel sinks into the earth** on day 17 and he is killed while he tries
  to lift it (`roster.json`).
- **[EPIC]** In the great battle, warriors guard the **wheels** of a great chariot: Yudhamanyu and
  Uttamaujas guard Arjuna's (`roster.json`, marked [CHECK]).
- **[EPIC]** (a Vedic rite) The *vajapeya* has a **race of 17 chariots** that the sacrificer must win
  (doc 02 B4.3).
- **[EPIC]** Chariots carry **banners** (Arjuna's ape, Karna's elephant rope, Bhishma's palm; doc 03
  Part 9), quivers and often **bells** **(mem, to check)**.

## B3. Carts

- **[EPIC]** The *shakata* (cart) gives its name to a battle formation (day 11 and day 14,
  `society.txt`). Bhima takes a cart of food to the demon Baka at Ekachakra (`story.txt`).
- **[GUESS]** A loaded bullock cart moves about **3 km/h**, so 15–20 km a day; an ordinary day's
  journey in old Indian itineraries is about 22 km (`story.txt`).
- **[ARCH]** Humped **zebu** cattle are found in very large numbers at Hastinapura; they pull carts and
  ploughs (`roster.json`).

## B4. Boats and rivers

- **[EPIC]** **Satyavati rows a ferry** on the Yamuna; *navika* (ferryman) is a listed job
  (`society.txt`).
- **[EPIC]** After the lac house, Vidura's man takes the Pandavas **over the Ganga by boat** (the boat
  detail is unverified, `story.txt`).
- **[GUESS]/[DESIGN]** **No bridges** (doc 04 B6). Rivers are crossed at **fords** and by **ferries**.
- **[ARCH]** At Dwarka, submerged stones and "anchors" are dated by some to c. 1500 BCE, by others to
  historical times; unresolved (`geo.txt`).

## B5. Elephants

- **[EPIC]** Elephant-keeper is a listed job. Bhagadatta of Pragjyotisha fights on the elephant
  **Supratika** (killed on day 12); Bhima kills an elephant named **Ashvatthama** so that the cry
  "Ashvatthama is dead" is half true (`roster.json`).
- **[GUESS]** **War elephants and massed horse this early are uncertain** (`society.txt`). We keep war
  elephants for the battle days and for king's men level 5 only (doc 02 B6).

## B6. What we must **not** show

| thing | why | rule [DESIGN] |
|---|---|---|
| **Stirrups** | toe loop about 2nd century BCE, true stirrup 4th century CE in China (`story.txt`) | riders sit on a **cloth pad** with a girth strap |
| **Built saddles** (wooden tree) | not in the period (`story.txt`) | cloth pad or blanket only |
| **Horseshoes** | nailed shoes are many centuries later **[GUESS] (mem, to check)** | bare hooves; hoof care at the stable |
| **Horse collar** | much later invention **[GUESS] (mem, to check)** | chariots and carts use a **yoke** on the animals' necks |
| **Coins** | punch-marked coins come in the 6th–4th century BCE (`society.txt`) | prices in nishka of gold by weight, cattle, grain |
| **Bridges, paved roads** | none known (doc 04 B6) | earth roads, fords, ferries |
| **Temples** | none in the period (doc 03 Part 8) | races start at the arena, not at a shrine |
| **Monsters as mounts** | doc 03 Part 8: no flying, no divine beasts | Garuda and the divine chariots stay in the words of the story |

The test `tests/test_mounts.py` fails if the gear list of any kind says stirrup, saddle, horseshoe,
collar or coin.

---

# Part C — Our design

## C1. Overview

| family | kinds in `mounts.json` | who uses them | from chapter |
|---|---|---|---|
| Horses | `mount_horse_country`, `mount_horse_sindhu`, `mount_horse_kamboja`, `mount_horse_racer`, `mount_horse_war`, `mount_pony_hill` | all three heroes; king's men level 3 | 1 (school chores), own from 2–3 |
| Pack animals | `mount_donkey`, `mount_camel` (Gandhara only, may be dropped) | all | 1 / 8 |
| Chariots | `veh_chariot_race`, `veh_chariot_two`, `veh_chariot_four` | Bhanu drives; the Sainik fights from it | 2 (race), own 3–5 |
| Carts | `veh_cart_bullock`, `veh_cart_heavy`, `veh_cart_covered` | all; Vasanti most | 1 / 3 / 4 |
| Boats | `veh_boat_dugout`, `veh_boat_river`, `veh_boat_ferry`, `veh_boat_royal`, `veh_boat_sea` | all | 1 (ferry ride) |
| Elephants | `mount_elephant_work`, `mount_elephant_war` | missions and jobs only; never owned | 7 / 14 |

**Ids [DESIGN]:** `mount_` for animals you ride, `veh_` for things that are driven, rowed or
towed. Each mount also points to its animal in `roster.json` (`animal` or `draft.animal`), so the
character pipeline builds the right body.

## C2. Speeds and the compressed map

**[DESIGN]** The map is compressed about 1:22 to 1:33 (doc 04 B1), so game speeds are **game
speeds**, faster than real ones. They are the values of doc 04 B12; the test checks them.

| what | game speed | real speed (guide) | doc 04 |
|---|---|---|---|
| walk / run | 5 / 15–18 km/h | 5 / 15 km/h | B12 |
| horse: walk, trot, canter | 7 / 15 / 30 km/h | about the same **[GUESS]** | — |
| horse gallop (reference: Sindhu horse) | **50 km/h** | about 40–50 km/h for a short time **[GUESS]** | B12 |
| sprint (kick or whip, while stamina lasts) | gallop + 12% (Sindhu: 56) | — | — |
| two-horse chariot | **40 road / 25 off road** | 50–100 km a day (later text) | B12 |
| ox-cart | **10 km/h** (hurry) | 3 km/h loaded (`story.txt`) | B12 |
| river boat with the current | **about 13–18 km/h** (C9) | — | "15" |
| work elephant / war elephant charge | 15 / 20 km/h | **[GUESS]** an elephant can run about 25 km/h for a short time | — |

**Journeys to far realms** (doc 04 B6) use real speeds per day **[DESIGN]**: chariot 50 km, riding
horse 60 km (relay riders 80), cart 20 km, army 12–20 km (`story.txt`). Mathura to Dwaraka by
chariot: about 21 days, as doc 04 says. The player picks his transport on the journey screen; game
days pass.

## C3. Horses

### Breeds of the period [DESIGN, from B1]

| kind (`id`) | basis | gallop road / off (km/h) | 0 → top (s) | sprint stamina (s) | health | courage | price (nishka) | buy from ch | sold at |
|---|---|---|---|---|---|---|---|---|---|
| Country horse (`mount_horse_country`) | [ARCH] local | 44 / 40 | 5.0 | 70 | 110 | 40 | 15 | 2 | Kuru cattle pens, cattle fair |
| Sindhu horse (`mount_horse_sindhu`) | [EPIC] north-west | **50** / 44 | 4.0 | 90 | 130 | 55 | **40** (doc 02) | 3 | Hastinapura, Indraprastha, horse fair |
| Kamboja horse (`mount_horse_kamboja`) | [EPIC] tribute | 52 / 46 | 3.8 | 110 | 140 | 65 | 55 | 8 | Kamboja camp, horse fair |
| Gandhara racer (`mount_horse_racer`) | [GUESS] | 54 / 45 | 3.4 | 65 | 100 | 45 | 80 (needs `ashva` 40) | 8 | horse fair |
| War-trained horse (`mount_horse_war`) | [EPIC] fourfold army | 48 / 44 | 4.3 | 100 | 170 | 90 | 70 (needs grade *rathi*) | 9 | Hastinapura, Indraprastha, Viratanagara |
| Hill pony (`mount_pony_hill`) | [GUESS] | 40 / 38 | 4.5 | 120 | 120 | 60 | 10 | 8 | hill village, Prasthala |

**Coats [DESIGN]:** white, grey, bay, chestnut, black, dun; a white horse costs +10 nishka (Arjuna's
white horses make white the colour of heroes). Each horse gets a random coat and a **name the player
gives**.

### Stamina and the two cores [DESIGN]

Like RDR2, a horse has a **stamina bar** (fast, 0–100) and two **cores** (slow, 0–100): *prana*
(health core) and *bala* (stamina core), the same names as the hero's cores in doc 02 B9.

| state | stamina bar per second | notes |
|---|---|---|
| walk / trot | +4 | |
| canter | +2 | |
| gallop | 0 (no loss) while the *bala* core is above 25 | so a good horse can gallop across the 16 km map (about 19 min, doc 04 B2) |
| gallop with *bala* core ≤ 25 | −0.5 | the horse is tired: feed and rest it |
| sprint (kick or whip) | −100 / `stamina_s` | Sindhu horse: 90 s of sprint from a full bar |
| swimming | −3 (bond 3+: −2.25) | |
| stamina bar at 0 | the horse slows to a canter for 5 s and bond −1 if you keep kicking | |

| core | drains | refills |
|---|---|---|
| *prana* | 100 → 0 in **2 game days** without food (96 real minutes; 1 game day = 48 real minutes) | food, stable, salve |
| *bala* | same, but **×3 while galloping** | food, water, rest |
| **dirt** (0–100) | +1 per 100 m off-road, +10 per mud patch, +20 after a fight | brush (to 0) or wade into water ≥ 0.8 m deep (−50) |

**Dirt above 50: both cores drain 25% faster** (the RDR2 rule from GameSpot, A1).

### Care items [DESIGN]

| item | price | effect |
|---|---|---|
| grazing (horse eats grass when left still 30 s) | free | cores +10 |
| water (drink at a river or trough) | free | *bala* +10 |
| green fodder bundle | 3 krishnala | cores +20 |
| barley measure (*yava*) | 5 krishnala | cores +30 |
| barley ball with ghee | 20 krishnala | cores +50; for 10 game minutes sprint uses 30% less stamina (our "stimulant") |
| horse salve (*healer's paste*) | 1 nishka | revives a downed horse with 30% health, or heals 50 health |
| brush (bought once) | 20 krishnala | cleans; bond XP |
| a night in a stable | 10 krishnala (free in your own stall) | all cores and health to full, clean |

A stall in the royal stables is a **holding**: 60 nishka, 3 nishka a week, "a horse can fall sick"
(doc 02 B4.5).

### Bond [DESIGN]

Levels **0 to 4**, like RDR2's four levels plus 0 for a new or stolen horse. A level once reached is
not lost.

| level | bond XP (total) | whistle range | what it gives |
|---|---|---|---|
| 0 | 0 | 50 m | new or stolen: 5% chance it refuses to start; top speed −5%; fall-off chance ×1.3 |
| 1 | 100 | 150 m | the horse is yours; normal |
| 2 | 300 | 300 m | **rear** (scares people and dogs); comes to you in a fight; core drain −10% |
| 3 | 650 | 500 m | **skid stop and quick turn** (turn radius at gallop −20%); calmer in water; courage +15 |
| 4 | 1,100 | 800 m | **kneels for you to mount** (0.8 s instead of 1.5 s); **thieves are thrown off** (70%); downed horse can be revived for **120 s** instead of 60; sprint +3% |

| action | bond XP | limit |
|---|---|---|
| ride at trot or faster | 1 per 200 m | 200 a game day from riding and leading together |
| lead on foot (fastest, like RDR2) | 1 per 50 m | same limit |
| feed | 15 | 3 times a game day |
| brush when dirt > 20 | 15 | once a game day |
| pat, or calm it when it is scared | 5 / 10 | pat every 5 real minutes |
| swim a river together | 20 | |
| heal it | 20 | |
| whip or kick more than 3 times in 10 s | −5 | |
| fall off | −10 | |
| hurt it yourself | −25 | |

**Time to level 4 [DESIGN]:** at most about 270 XP a game day (200 riding and leading, 45 feeding, 15 brushing, some pats), so
about 4–5 game days of normal play (3–4 real hours). RDR2 is faster (30–40 minutes by leading, A1);
we want the bond to grow with the story. Bhanu earns
**+25% bond XP** (C12).

### Riding without stirrups [DESIGN]

The hero vaults onto the horse and holds it with his legs and the mane. So he **can fall off**:

`chance to fall = base × (1 − ashva / 120) × (1 − 0.1 × bond level)`

| event | base |
|---|---|
| hit by an arrow or spear | 10% |
| jump higher than 1.0 m | 15% |
| turn tighter than the safe radius at a gallop | 20% |
| the horse rears from fear | 30% |
| collision with a cart, chariot or big animal | 40% |

A fall: 10–25 damage to the hero (more at speed), 2 s on the ground, the horse runs 30 m and waits.

**Shooting from horseback [DESIGN]:** allowed at walk, trot and canter. Aim sway at a gallop is ×2
unless `ashva` is 60 or more; at `ashva` 80 (Master, doc 02 B9) the gallop has no extra sway.
Swords and spears work at any gait. Full mounted combat rules belong to the combat document.

### Courage and fear [DESIGN]

Each animal has **courage** 0–100. A fear check happens at: fire within 15 m, a conch or war drum
within 30 m, an elephant within 20 m, a dead horse or man close by, a tiger or crocodile. If
`random(0..100) > courage + 15 × bond level`, the horse **rears** (and may throw the rider, above)
or bolts for 3 s. War-trained horses (courage 90) almost never panic; country horses often do.

### Injury and death [DESIGN, from RDR2]

- Health 0 → the horse goes **down** and bleeds out in **60 s** (bond 4: 120 s). A **horse salve**
  revives it.
- If it dies, it is **dead for good** (like RDR2 story mode). Its bond is lost. The death is a short,
  quiet scene; no blood close-ups (doc 03 Part 8 spirit).
- A fall from 2 m or more, or a hard collision, can give a **lame leg**: top speed = trot until it is
  healed with salve or a night in a stable.
- Story horses (Arjuna's white horses, Krishna's four, the sacrificial horse of ch18) can be hurt in
  missions but never die by the player's hand; that is a mission fail.

### How many horses [DESIGN]

The player can own **6 horses** in all: one "at hand" (follows the hero) and the rest in stables.
Each stable where the player has paid or owns a stall holds 2.

## C4. Calling your mount and losing it [DESIGN]

| action | how | rules |
|---|---|---|
| **Whistle** (horse) | one button | the horse comes if it is inside the whistle range of its bond level (C3) and has a path; not if it is stabled, downed or lame, or the hero is inside a house or cave (RDR2 rules) |
| **Call your chariot** | hold the whistle button with a chariot owned | a stable boy (or your own suta, C5) drives it to you along roads: arrival time = road distance ÷ 25 km/h + 30 s; only if you are within 2 km of a road; cooldown 2 real minutes |
| **Call a cart or boat** | — | cannot be called; it stays where you left it |
| Mount goes home | the mount is more than 2 km away for 5 real minutes, or you use fast travel | it walks (or is driven) back to its last stable and is ready there after 1 game hour |
| **Taken after arrest** (our impound) | you are caught by the king's men (doc 02 B6) | your mount is taken to that kingdom's royal stables: **pay 2 nishka**, or steal it back (**king's men level 2** in that kingdom), like GTA's $250 or two stars |
| **Destroyed chariot** (our "insurance") | a chariot with body or axle at 0 that is left behind | the rathakara rebuilds it for **30% of its price** in 1 game day; upgrades are kept. There is no free insurance: the period has none. |

## C5. Chariots

### The chariot and its crew

**[DESIGN]**, after B2: two spoked wheels, one axle, a light wooden box open at the back, one pole to
a yoke on the horses' necks. The **driver stands in front**, the **warrior behind** with bow,
quivers and banner. Four-horse great chariots add an **attendant** who carries arrows and can take
the reins if the driver falls.

| kind (`id`) | horses | seats | road / off (km/h) | 0 → top (s) | turn radius slow / top (m) | tips at (g) | ford (m) | body / wheel / axle / pole (health) | body mass (kg) | price (body) | buy from ch |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Light racing chariot (`veh_chariot_race`) | 2 | 1 (driver) | 46 / 22 | 5.5 | 3.5 / 33 | 0.50 | 0.6 | 250 / 100 / 150 / 120 | 45 | 50 | 3 |
| Two-horse war chariot (`veh_chariot_two`) | 2 | 2 | **40 / 25** | 6.5 | 4 / 26 | 0.48 | 0.7 | 400 / 150 / 200 / 150 | 70 | **60** | 5 |
| Four-horse great chariot (`veh_chariot_four`) | 4 | 3 | 42 / 24 | 7.5 | 6 / 34 | 0.55 | 0.8 | 650 / 200 / 280 / 220 | 110 | 110 (grade *rathi*) | 9 |

Body masses and widths (track 1.5–1.8 m, wheels 0.9–1.1 m) are **[GUESS]** for light wooden
chariots. **Prices:** a two-horse chariot with two Sindhu horses costs 60 + 2 × 40 = **140 nishka**,
as in doc 02 B8. The first chariot comes in **chapter 5 or 6** for the Sainik (doc 02 target).

### Handling [DESIGN]

- **Steering:** the driver turns the team with the reins. Turn radius grows with speed, from the
  slow value to the top value in the table (linear in speed).
- **Tipping:** sideways pull `a = v² / r`. If `a > tip_g × 9.81` the inner wheel lifts; after 0.6 s
  of lifting the chariot **tips over** (crew thrown, 20–40 damage each, chariot needs righting).
  The two-horse chariot at 40 km/h (11.1 m/s) on its 26 m top radius pulls 0.48 g: exactly the limit.
  A **lean** button (crew leans inward) adds +0.08 g for 3 s; cooldown 5 s.
- **Off the road:** top speed 25 km/h. Above that on rough ground: aim sway ×1.5 and each wheel loses
  2 health per second.
- **Reverse:** walking pace only (3 km/h); horses back up badly.
- **Fords:** chariots cross water up to their ford depth (0.6–0.8 m). Deeper: they stop.
- **Mud** (monsoon, river banks): a wheel can **sink** like Karna's. The chariot stops; the hero or a
  crewman lifts the wheel in a 3–6 s button minigame. This is also the random event "a chariot wheel
  stuck in mud" (doc 02 B4.2).
- **Stamina** of a chariot = the team: the bar drains as for one horse, using the **weakest** horse;
  a four-horse team has 30% more stamina.

### Damage [DESIGN, from GTA V / GTA VI]

| part | at less than 30% | at 0 |
|---|---|---|
| **wheel** (left, right) | wobble; top speed −20%; **pulls to that side** (GTA VI alignment idea) | the wheel breaks: speed max 8 km/h, tipping limit halved |
| **axle** | creaks; top speed −10% | the chariot stops; crew jumps |
| **pole / yoke** | the team pulls unevenly | the horses break free and run; the chariot stops |
| **body** | arrows can pass to the crew more often | the box breaks; crew must jump |
| **a horse** | that horse slows the team | two-horse team: −60% speed and pulls to one side; cut the traces (2 s) and go on with one horse at 15 km/h. Four-horse team: −20% per horse lost |

Damage numbers: a collision does `4 × (relative speed in km/h − 10)` to the part that hits; wheel
against wheel in a race 15 each; a tree or rock at speed hits the pole or a wheel.

**Field repair:** a **spare linchpin and lashings** kit (1 nishka, carry 2) brings one part back to
40% in 20 s. **Rathakara repair:** 2 to 10 nishka (doc 02 B8): wheel 2, pole 3, axle 4, body up to 10.

### Who drives, who fights [DESIGN]

| hero | on a chariot | control |
|---|---|---|
| **Bhanu** | the **driver** (his pillar, doc 03 Part 2) | he steers; an AI warrior (Karna in missions, or a hired archer) shoots the targets Bhanu's line gives |
| **The Sainik** | the **warrior** | an AI suta drives; the player shoots and gives **orders**: *faster*, *steady* (max 25 km/h, better aim), *close in* (10–20 m), *keep away* (25–40 m), *circle left / right*, *go to the marker*. He can also take the reins himself (then nobody shoots) |
| **Vasanti** | passenger, or driver of a light chariot | she can drive any chariot she is allowed to; she rarely needs to |

A hired suta for the Sainik costs **1 nishka a week** **[DESIGN]**; he levels with the Sainik's
`ratha` skill. In deeds the player can switch to Bhanu at the reins (doc 03 Part 2.3).

**Aim sway from a moving chariot [DESIGN]:** standing still ×1.0; trot ×1.3; canter ×1.7;
gallop ×2.5; *steady* order ×1.2. The *dhyana* focus (doc 02 B9) removes sway while it lasts.

**If the driver falls:** the horses **bolt** along the road for 10 s. A crewman (or Bhanu) can grab
the reins in a 3 s action. In the epic **[EPIC]** a driver may not be struck (fair war); in our
battle days, shooting a driver or a horse **on purpose costs Dharma −10** (doc 02 B6), except in named
story beats where the epic itself does it.

**Wheel guards [DESIGN, from B2]:** in battle missions, a great warrior's chariot has two guards
(riders or light chariots) on its flanks. Killing them first opens the chariot to attack; this makes
battle fights read like the epic.

## C6. Chariot racing [DESIGN]

**Who:** Bhanu from chapter 2 (the race at the display of arms), then everyone. Giver: Vegavat, master
of the arena (`o_arena_master`). Rival: **Ashu** (`o_ashu`), who drives Shakuni's Gandhara horses.

| race | where | length | field | pay (1st / 2nd / 3rd) |
|---|---|---|---|---|
| **Arena race** | arena road, Hastinapura (`arena_road`); later every capital | 3 laps of 1.2 km out and back around a **turning post** (3.6 km, about 5 min) | 4–8 chariots | **3** / 1 / 0.5 nishka (doc 02 B4.3) |
| **Road race** | between two road stations on a king's road | 3–5 km point to point, with carts, cattle and people on the road | 4–6 | 5 / 2 / 1 |
| **Ashu's challenge** | any race track | as above | Bhanu vs Ashu + 2 | 6 + the side bet |
| **The great race of 17 chariots** | festival ground (ch9 Rajasuya time, ch18) | 5 laps | **17** (the vajapeya number, B2) | 25 nishka, a banner crest, `ratha` +5 |

**Rules and moves:**

| moment | rule |
|---|---|
| **Start** | horses held; the **conch** blows; drive within 0.3 s after it = clean start (+1 s). Before it = false start; the second false start disqualifies |
| **Whip** | one crack = 2 s of sprint (+12% speed). More than 3 cracks in 10 s = **overdriven**: bond −3 and top speed −5% until the team rests 2 game hours |
| **Turning post** | the inside line is shortest but close to the tipping limit; the **lean** button helps; touching the post = 40 wheel damage and 1 s lost |
| **Dust** | behind a chariot (within 30 m, 5 m to the side) the view drops to 15 m and horses make a courage check |
| **Contact** | wheel against wheel = 15 damage to both. **Ramming a wheel hub on purpose is a foul**: if the arena master's judges see it, you are disqualified; seen or not, **Dharma −3** |
| **Bets** | before a race you can stake 1–10 nishka on yourself: odds 2:1 when you are unknown, falling to 1.2:1 when you are the champion |
| **Skill** | `ratha` +1 for each race finished, +2 for a win |

**Bhanu's "Sarathya" focus** — see C12.

## C7. The chariot-maker (rathakara) [DESIGN]

**Where:** the craft quarter of every capital (Hastinapura, Indraprastha, Kampilya, Ahichchhatra,
Mathura, Viratanagara). Street people: `s_rathakara` (doc 01 2.3). The *Forge / wheelwright*
activity (ch3, doc 02 B4.3) is played here.

**Services:** buy chariots and carts; repair (C5); rebuild a destroyed chariot (C4); upgrades; store
up to 3 chariots for you.

| upgrade | price (nishka) | effect |
|---|---|---|
| Copper-banded felloes (wheel rims) | 6 | wheel health +50% |
| Light racing wheels | 8 | road speed +4%; wheel health −30% |
| Hardwood axle | 5 | axle health +50% |
| Cane-and-wicker light box | 10 | body mass −15%; 0 → top 0.4 s faster; body health −20% |
| Hide-covered war box | 18 | body health +40%; front arrows rarely reach the crew; 0 → top 0.5 s slower |
| Soft leather yoke pads | 4 | team stamina use −10%; bond XP +10% while driving |
| Quiver racks | 3 | +2 quivers carried (more arrows) |
| Your own **banner** (*dhvaja*) with an emblem you choose | 2 | the people know you (more respect, better race odds); **but witnesses remember it**: with the banner up, king's men recognition +30%; lower it to hide (doc 02 B6) |
| Bells | 1 | sound only |
| Peacock crest | — | reward for the 40 peacock feathers (doc 02 B4.4) |
| Spare linchpin kit | 1 each | field repair (C5) |

**Build time:** a new chariot is ready after **1 game day** (sleep or wait). A share of a chariot
workshop is a holding (150 nishka, 7 nishka a week, doc 02 B4.5); with it, all repairs cost **30% less**.

**[EPIC]** The rathakara was an honoured craft and in some Vedic lists a *ratnin*. **[DESIGN]** The
master of each workshop is a giver of small jobs: fetch seasoned wood from the hunting forest, bring
back a stolen wheel, test-drive a new chariot.

## C8. Ox-carts and bullock carts [DESIGN]

| kind (`id`) | oxen | seats | cargo (kg) | road / off (km/h) | ford (m) | price | notes |
|---|---|---|---|---|---|---|---|
| Bullock cart (`veh_cart_bullock`) | 2 | 3 | 400 | **10** / 6 | 0.6 | 8 | the common farm and town cart |
| Heavy grain wagon (`veh_cart_heavy`) | 4 | 2 | 1,200 | 7 / 4 | 0.6 | 20 | levy camp (ch3), the king's share, war supply |
| Covered travel cart (`veh_cart_covered`) | 2 | 4 | 150 | 10 / 6 | 0.6 | 15 | Vasanti's transport |

- **Oxen** cost **6 nishka** each (a trained draught ox is worth more than a cow at 4, doc 02 B8).
- **Pace:** oxen walk at 4 km/h; with the goad they **hurry** at the road speed for 900 s, then must
  walk 2 game hours. A full load: −30% speed.
- Oxen will not enter water deeper than 0.6 m, and they stop at dusk unless driven (random event).
- **Hidden passengers:** people inside the covered cart are not seen, so they do not raise
  recognition (doc 02 B6). At king's men level 2 or more, gate guards **search carts**: 10 s; a wanted
  hero inside is found 60% of the time, less with high `gudha` (stealth) skill and when hidden under
  cargo.
- **Traffic:** carts are the "traffic" of our roads, as cars are in GTA: 2–6 per km of king's road in
  the day, few at night.
- **Palanquins** for queens (*shibika*) **[GUESS] (mem, to check that the epic names them)**: carried
  by NPCs only; Vasanti walks beside them in escort missions.

## C9. Boats, ferries and the river current [DESIGN]

### Boats

| kind (`id`) | still water (km/h) | seats | cargo (kg) | capsizes side-on above (m/s current) | price | use |
|---|---|---|---|---|---|---|
| Dugout canoe (`veh_boat_dugout`) | 6 | 2 | 100 | 2.0 | 4 | fishing, quiet night trips (stealth) |
| River boat (`veh_boat_river`) | 9 | 8 | 600 | 3.0 | 20 | the navika's boat; down-river "slow fast travel" (doc 04 B7) |
| Ferry barge (`veh_boat_ferry`) | 4 | 20 + 1 chariot and 2 horses, or 1 cart and 2 oxen | 2,500 | 2.6 | not for sale (a share is a holding, 80 nishka) | the ferry points of `regions.json` |
| Royal river boat (`veh_boat_royal`) | 12 | 20 | 1,500 | 3.2 | — | story: the escape from the lac house (deed "The Tunnel") |
| Sea boat of Dwaraka (`veh_boat_sea`) | 10 | 16 | 3,000 | 4.0 | — | story only (ch13, ch18) |

### The river current [GUESS for real rivers; DESIGN for game values]

We compress distance, **not** water speed. The **season** comes from the weather system (not
designed yet); until then each chapter sets it.

| river | dry season (m/s) | normal (m/s) | monsoon flood (m/s) |
|---|---|---|---|
| Ganga | 0.8 | **1.2** (4.3 km/h) | 2.5 |
| Yamuna | 0.6 | 0.9 | 2.0 |
| Ramganga | 0.7 | 1.0 | 2.4 |
| Charmanvati (fast floods in the ravines) | 0.5 | 0.8 | 2.8 |
| small rivers (Hindon, Krishni, Banganga, Hiranvati) | 0.3 | 0.5 | 1.5 |
| Sarasvati, Drishadvati | 0.2 | 0.3 | 0.8 |

- **Boat speed over ground = rowing vector + current vector.** River boat down the Ganga in the
  normal season: 9 + 4.3 = **about 13 km/h**; in the monsoon about 18 (doc 04's "about 15").
- **Up-river:** a river boat against the monsoon Ganga (2.5 m/s = 9 km/h) makes **no progress**; it must
  be **towed from the bank** (tow rope, men or oxen walking the bank).
- **Crossing:** to land straight across, steer upstream by the angle `asin(current ÷ boat speed)`.
  The HUD shows a faint drift line.
- **Ferry barges** run on a **guide rope** stretched bank to bank, so the current does not carry them;
  the crossing plays at 4× speed (20–60 real seconds) unless the player poles it himself (navika job).
- **Rapids** (Gangadvara `rapids`): only rafts in missions; boats capsize.
- **Swimming:** the hero swims 3 km/h and drifts with the current; horses can swim (stamina −3/s);
  chariots and carts cannot.
- **Danger:** mugger crocodiles at fords and banks (`gharial_bank` and others): 1% chance a minute in
  the water at night, less by day.

### Fords and the monsoon (answers doc 04 open question 4) [DESIGN]

| ford depth | dry | normal | monsoon |
|---|---|---|---|
| main fords (Hindon, Upper Yamuna, Ramganga, Charmanvati, Banganga) | 0.4 m | 0.7 m | **1.6 m: closed to chariots and carts**; horses swim |

In the monsoon, ferries on the Ganga and Yamuna run only by day and cost double; the doc 02 random
event "river crossing in a flood" uses this.

### Fares [DESIGN, units of doc 02 B8]

| who or what | fare |
|---|---|
| a person | 1 grain measure (10 krishnala) |
| a horse or ox | 2 measures |
| a chariot or cart (animals extra) | 5 measures |
| at night | ×2 |

Ferries into a region that is not open yet refuse you; a bribe of 1 nishka works (Dharma −2), but if
anyone sees you land, **king's men level 2 at once** (doc 04 B6, doc 02 B10).

## C10. Elephants [DESIGN]

Elephants are **never owned** (too uncertain for the period and too big for the hero's life).

| kind (`id`) | speed (km/h) | health | seats | courage | where and when |
|---|---|---|---|---|---|
| Working elephant (`mount_elephant_work`) | walk 6, fast walk 15 | 1,200 | 2 (mahout + you) | 45 | timber for the Hall of Maya (ch7), clearing fallen trees, the **kheda** stockade (ch8, `kheda_stockade`) |
| War elephant (`mount_elephant_war`) | charge 20 (120 s) | 2,000 | 3 (mahout + 2 fighters) | 50 | battle days (ch14–17), king's men level 5 |

- **Control:** the **mahout steers**; the player gives orders: *go to the marker*, *stop*, *kneel*,
  *push* (a log, a gate, a cart), *charge* (war only).
- **Panic:** fire, many arrows (health below 40%) or the death of its mahout make an elephant run
  straight away from the danger for 20 s, **trampling both sides** **[GUESS]**. This is the main
  battle hazard and a way to break a formation.
- **Kheda activity (ch8):** drive wild elephants into the stockade with fire and drums; 20 nishka for
  each elephant brought in.
- **Fair war [EPIC]:** "elephant fights elephant"; striking animals on purpose costs Dharma −10 on
  battle days (doc 02 B6). Story exceptions: Supratika (day 12) and the elephant Ashvatthama (day 15).

## C11. Stealing and the king's men [DESIGN, joins doc 02 B6 and B7]

| act | king's men level if seen | Dharma |
|---|---|---|
| take a horse from a pen, tie post or stable | **3** (horse theft, doc 02) | −5 (steal) |
| pull a rider off his horse on the road (RDR2 style) | 3; inside a town always seen | −5, and −20 if you kill him |
| take a parked chariot | 3 | −5 |
| take a **noble's or royal chariot** (it has a banner) | **4** | −10 |
| take a cart and its load | 2 | −5 |
| take a boat, or ride a ferry without paying | 1 | −5 |
| elephants | cannot be stolen (the mahout will not obey you) | — |

- **The owner's mark.** Every owned horse carries its owner's mark **[GUESS]** (Vedic texts speak of
  cattle with ear-marks **(mem, to check)**). A stolen horse that nobody saw you take is still
  "marked": if a guard of that kingdom looks at it closely (within 10 m), he notices 30% of the time;
  that gives level 1, and level 3 if you flee.
- **Thrown thieves:** a horse with bond 4 to its owner throws a thief 70% of the time (RDR2: harder to
  steal); a war-trained horse throws him 30%.
- **Keeping a stolen horse:** it starts at bond 0. **Paktha the horse trader** (`o_w_horse_trader`,
  "sells north-western horses, some stolen", chapters 3–13) **re-marks** it for 5 nishka, or **buys** it
  at 35% of its price (our horse fence).
- **Stolen chariots:** the rathakara will not buy them. A **breaker** at the robber fort of the
  Charmanvati ravines (`robber_fort`) pays 25% of the price, minus 1% for each 1% of damage (the RDR2
  wagon fence).
- **Giving back:** returning a loose or stolen horse to its owner: Dharma **+3** (random event "a horse
  broke loose", doc 02 B4.2).
- **War chapters:** taking the horse or chariot of a fallen enemy on the field is **spoils, not
  theft**; taking one from your own side's camp lines is theft (the camp guards act as king's men).

## C12. Per hero [DESIGN]

| hero | ch1–4 | middle chapters | war chapters | special |
|---|---|---|---|---|
| **Sainik** | walks; donkey; grooms the school's horses (bond tutorial); a country horse in ch2–3 | own horse; **first chariot ch5–6** with a hired suta | fights from the chariot; orders the driver | none for mounts (his ability is in combat) |
| **Bhanu** | drives the arena's racing chariot in **ch2**; owns one from ch3 | races; carries news on a fast horse; drives for Karna in missions | drives Karna's side; grabs the reins when a driver falls | **Sarathya focus** and **+25% bond XP** |
| **Vasanti** | walks; covered cart from ch4; dugout at night | carts, boats, a horse when she wants | moves between camps by cart and boat | hidden in carts (C8); no ban on riding or driving: **[EPIC]** some tellings say Subhadra drives a chariot herself (roster [CHECK]) |

**Bhanu's Sarathya focus** (from Franklin's Driving Focus, A3): slows time to **50%** for up to
**8 s** while he drives a chariot or rides. The meter fills **1% a second** above 35 km/h, **+5%** for
a near miss (passing within 1 m), **+10%** for a clean turn at the post. Teachers who raise it:
Adhiratha (`adhiratha`, ch2), Daruka (`daruka`, a driving trainer, ch9).

## C13. Controls [DESIGN]

| action | PC (keyboard and mouse) | gamepad | phone / tablet (touch) |
|---|---|---|---|
| speed up (tap = kick or whip, hold = keep the gait) | W, tap Shift | tap / hold A (Xbox) | right thumb: drag up on the speed pad |
| slow, stop | S | B | drag down |
| steer | A / D or mouse | left stick | left thumb stick |
| lean (chariot) / skid turn (horse, bond 3) | Space | right bumper | button |
| whistle / call chariot (hold) | H | d-pad up | whistle button |
| mount, dismount, take the reins | F | Y | context button |
| driver orders (Sainik) | 1–6 | order wheel (hold left bumper) | order wheel |
| Sarathya focus (Bhanu) | Caps Lock | both sticks pressed | focus button |

Phones get **steering help**: the chariot keeps to the road and slows itself before a tipping turn
unless the player turns this off.

## C14. Building it in Unity 6 [DESIGN]

| part | how |
|---|---|
| Data | `mounts.json` is read by an editor import script into ScriptableObjects; numbers are never typed into prefabs |
| Horse movement | capsule controller + gait blend tree driven by speed (walk/trot/canter/gallop with overlapping ranges, the RDR2 idea in A1); foot IK on slopes with the Animation Rigging package |
| Chariot physics | one Rigidbody for the box; **two raycast wheels** (our own script; Unity's WheelCollider is made for four-wheel cars) plus a support point at the yoke; the team is a **pull force at the pole tip**; horses are animated to match the team speed, not simulated; tipping from the sideways-pull rule in C5 |
| Boats | buoyancy at 4 points; current from a flow map per river tile (direction and speed per season) |
| Physics rate | 50 Hz on PC and phones near the player; vehicles beyond 150 m move kinematically on road splines |
| Save data per owned mount | `kind`, the player's name for it, coat, bond XP, health, cores, dirt, upgrades, stable id, `stolen_from` (kingdom or null) |

**Budgets [GUESS, to test on real phones; same method as doc 01 2.6]:**

| | PC LOD0 | phone LOD0 | animated near the player (PC / phone) |
|---|---|---|---|
| horse | 25,000 triangles | 8,000 | 40 / 12 |
| chariot (without horses) | 15,000 | 5,000 | 12 / 4 |
| cart | 6,000 | 2,500 | 20 / 8 |
| river boat | 8,000 | 3,000 | 10 / 4 |
| elephant | 30,000 | 10,000 | 6 / 2 |

Far away and in the battle days, horses, chariots and elephants are **vertex-animation crowds and
flat impostors** (doc 01 crowds and LOD), so a battle can show hundreds of chariots.

## C15. The data file

`game/items/mounts.json` has one entry per kind. The main fields:

| field | meaning |
|---|---|
| `id`, `kind`, `name`, `basis` | id (`mount_` / `veh_`), family, name, tags |
| `animal` / `draft` | roster animal ridden, or the animals that pull it (`count`, `team_default`) |
| `speed_kmh` | `road`, `offroad` (land) or `still_water` (boats) |
| `accel_s`, `stamina_s`, `health`, `parts`, `courage` | stats (units in the file's `units` block) |
| `seats`, `crew`, `cargo_kg`, `carries` | people and load |
| `handling` | turn radius slow/top, `tip_lateral_g`, `ford_depth_m`, `jump_m`, `mass_kg`, `track_m`, `wheel_d_m`, `draft_m`, `capsize_current_ms`, `swim` |
| `price_nishka`, `ownable`, `chapter`, `buy_chapter`, `requires` | economy and progress |
| `sold_at`, `found_in` | settlement/POI ids and region ids of `regions.json` |
| `heroes`, `gear`, `notes`, `sources` | who may use it; tack (period rules); notes |

`tests/test_mounts.py` checks the schema, ids, chapters and prices, that every animal is in the
roster and every place in `regions.json`, that a shop is open by the buy chapter, the reference
numbers of doc 02 and doc 04, the period rules for gear, and that this document names every kind.

## C16. Open questions

1. **Permanent horse death** (RDR2) is our choice. Some players hate it; the owner may want a softer
   rule (the horse survives "badly hurt" and needs 3 game days in the stable).
2. **Camels and war elephants** are uncertain for the period (B5, `roster.json`). Keep or drop?
3. ~~**Seasons:** who sets the season, the calendar or the chapter?~~ **Answered in doc 13 B2:** both.
   Each chapter starts in a set season, the calendar runs in free roam, missions can lock it, and the
   war chapters 14-17 are locked to hemanta. Floods and fords follow doc 13 B6.
4. **Shooting horses on battle days** costs Dharma (fair war). This is true to the epic but may feel
   harsh in play; test it.
5. **The racing chariot has one seat.** Do we want two-man racing (driver + a warrior who strikes
   rivals) as a variant?
6. **GTA VI horses** could not be confirmed (search budget used up); look again when the lead allows
   more searches.
7. The **chariot physics on phones** (raycast wheels at 50 Hz with up to 4 chariots near the player)
   must be tested on a mid-range phone before the battle crowds are designed.
8. Facts marked **(mem, to check)** (Nala's horse lore, chariot bells, cattle ear-marks, palanquins,
   horseshoes and collars as later inventions) must be checked in a full translation or a history
   source.

---

## Sources

Rockstar games (all read as search extracts on 2026-12-03; the pages themselves were not opened):

- [Fextralife RDR2 wiki: Horse Bonding (search extract)](https://reddeadredemption2.wiki.fextralife.com/Horse+Bonding)
- [PowerPyx: how to increase horse bonding level in RDR2 (search extract)](https://www.powerpyx.com/red-dead-redemption-2-how-to-increase-horse-bonding-level/)
- [Shacknews: reach level 4 horse bonding quickly (search extract)](https://shacknews.com/article/115250/reach-level-4-horse-bonding-quickly-in-red-dead-redemption-2)
- [Shacknews: horse bonding, grooming and reviving (search extract)](https://shacknews.com/article/108131/horse-bonding-grooming-and-reviving-red-dead-redemption-2)
- [GameSpot: RDR2 horse guide (search extract)](https://www.gamespot.com/articles/red-dead-2-horse-guide-general-tips-and-finding-on/1100-6462987/)
- [GameSpot: how RDR2's horses level up (search extract)](https://www.gamespot.com/articles/how-red-dead-redemption-2s-horses-level-up/1100-6462200/)
- [Red Bull: how to look after your horse in RDR2 (search extract)](https://www.redbull.com/int-en/red-dead-redemption-2-horses-tips-guide)
- [Twinfinite: feed and wash your horse in RDR2 (search extract)](https://twinfinite.net/guides/red-dead-redemption-2-horse-feed-wash/)
- [rdr2.org: best horses guide (search extract)](https://www.rdr2.org/guides/best-horses-guide/)
- [Game Rant: RDR2 horse breeds and differences (search extract)](https://gamerant.com/red-dead-redemption-2-horses-breeds-differences/)
- [Red Dead Wiki: Horse (search extract)](https://reddead.fandom.com/wiki/Horse)
- [Gamepressure: can the horse die in RDR2 (search extract)](https://www.gamepressure.com/red-dead-redemption-2/horse-can-it-die/z8b778)
- [Supercheats: can your horse die (search extract)](https://www.supercheats.com/red-dead-redemption-2/walkthrough/can-your-horse-die)
- [Gamewith: RDR2 horses (search extract)](https://gamewith.net/red-dead-redemption2/article/show/1250)
- [Making horses in RDR2, GDC 2021 slides (search extract)](https://gta.com.ua/img/news/making-horses-rdr2-gdc2021.pdf)
- [Steam community: RDR2 horse speed discussion (search extract; player comment)](https://steamcommunity.com/app/1174180/discussions/0/5774239504130211235)
- [PowerPyx: how to rob coaches in RDR2 (search extract)](https://www.powerpyx.com/red-dead-redemption-2-how-to-rob-coaches/)
- [GameSpot: RDR2 fence location guide (search extract)](https://gamespot.com/articles/red-dead-2-fence-location-guide-heres-where-to-sel/1100-6462916/)
- [Supercheats: how to rob coaches and wagons (search extract)](https://www.supercheats.com/red-dead-redemption-2/walkthrough/how-to-rob-coaches-and-wagons)
- [Rockstar Support: finding your lost or misplaced vehicles in GTA Online (search extract)](https://support.rockstargames.com/en-US/articles/375Mcz7Cc3wFa6YIG9gES0/finding-your-lost-or-misplaced-vehicles-in-grand-theft-auto-online)
- [PC Gamer: GTA Online impound lot guide (search extract)](https://www.pcgamer.com/games/grand-theft-auto/gta-online-impound-lot-location-guide)
- [Sportskeeda: how vehicle impoundment works in GTA V (search extract)](https://sportskeeda.com/gta/how-vehicle-impoundment-work-gta-v-gta-san-andreas)
- [Grand Theft Wiki: vehicle damage (search extract)](https://www.grandtheftwiki.com/Vehicle_Damage)
- [Gamepressure: Franklin in GTA V (search extract)](https://gamepressure.com/gtav/franklin/z6548e)
- [Sportskeeda: how special abilities work in GTA 5 (search extract)](https://www.sportskeeda.com/gta/how-special-abilities-work-gta-5)
- [Traxion: GTA 6 reviews praise series-best car handling (search extract)](https://traxion.gg/grand-theft-auto-6-reviews-praise-series-best-car-handling/)
- [Digital Trends: Grand Theft Auto VI review (search extract)](https://www.digitaltrends.com/gaming/gta-6-review/)
- [HotCars: we tested GTA 6's driving physics (search extract)](https://www.hotcars.com/we-tested-gta-6s-driving-physics-the-results-surprised/)
- [Yahoo: I've completed GTA 6 (search extract)](https://uk.style.yahoo.com/ve-completed-gta-6-driving-132947006.html)
- [Gfinity: GTA 6 vehicles guide (search extract; pre-release)](https://www.gfinityesports.com/article/gta-6-vehicles-guide-every-ride-confirmed-for-land-air-and-sea)
- [Tech4Gamers: GTA 6 horse riding report (search extract; unconfirmed)](https://tech4gamers.com/?p=297291)

The Mahabharata, archaeology and the period (through our research notes; their own source lists
give the original links, many of them search extracts of blocked hosts):

- [`docs/research/society.txt`](../research/society.txt): army, patti, fair-war rules, sutas, rathakara, ratnins, Kamboja horses, jobs (navika, horse-keeper, elephant-keeper), money
- [`docs/research/story.txt`](../research/story.txt): travel speeds (Arthashastra horse days, bullock cart), no stirrups, no coins, lac-house boat, Baka's cart
- [`docs/research/geo.txt`](../research/geo.txt): horse bones at Hastinapura, Sinauli vehicles, Dwarka anchors, rivers
- [`game/characters/roster.json`](../../game/characters/roster.json): horses of Arjuna and Krishna, drivers (Shalya, Daruka, Uttara, Adhiratha), Karna's wheel, wheel guards, animals and street types
- [Mahabharata Online: Sabha Parva, tribute list (Ganguli)](https://mahabharataonline.com/translation/mahabharata_02050.php)
- Our design documents: [00](00-review.md), [01](01-characters-tech.md), [02](02-missions-and-progress.md), [03](03-character-roster.md), [04](04-world-map.md), [07](07-decisions.md)
