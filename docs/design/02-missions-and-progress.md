# 02 — Missions and Progress

**Game:** Maharathi — Path of Dharma (working title)
**Topic:** how Rockstar games (GTA V, GTA San Andreas, Red Dead Redemption 2, GTA VI) give the player work, track crime and honour, pay money, grow skills and run missions, and how our game does the same things in the world of the Mahabharata.
**Files that go with this document:**

| file | what it is |
|---|---|
| [`game/schema/mission.schema.json`](../../game/schema/mission.schema.json) | JSON Schema (draft 2020-12) for one mission file |
| [`game/missions/ch01_school_of_arms.json`](../../game/missions/ch01_school_of_arms.json) | example story mission, chapter 1 |
| [`game/missions/side_courier_palace.json`](../../game/missions/side_courier_palace.json) | example repeatable job (palace courier) |

## How to read this document

Every claim has a tag:

| tag | meaning |
|---|---|
| **[GTA]** | how a Rockstar game does it. Fact, from guides, fan wikis and Rockstar's own pages (see Sources). |
| **[EPIC]** | from the Mahabharata or Vedic texts, or from archaeology. Fact, usually through our research notes in `docs/research/`. |
| **[GUESS]** | a reasonable guess. Not proven. |
| **[DESIGN]** | our own invention for the game. |

Names of chapters, organisations, jobs, offices and army ranks are the same as in `design/gen_boards.py`.

A note on the sources: Rockstar does not publish design documents. Most facts about Rockstar games here come from fan wikis and game guides found by web search. Several sites could not be opened from this session (gamedeveloper.com, grandtheftwiki.com, rdr2.org, shacknews.com, and as before en.wikipedia.org, wisdomlib.org, sacred-texts.com). For those, only the search extracts were used. Numbers that differ between guides are given as a range.

---

# Part A — How the Rockstar games do it

## A1. Story structure

| game | how the story is cut | facts |
|---|---|---|
| GTA V | One long story, three playable men (Michael, Franklin, Trevor). Each mission belongs to one man and is shown on the map with his letter (M, F, T). | **[GTA]** 69 story missions count for 100%. Franklin is playable from the start, Michael after the mission "Complications", Trevor later. |
| GTA San Andreas | One hero (CJ). The map is split into three cities and the story moves from one to the next. | **[GTA]** Bridges are closed at the start; the game says an earthquake damaged them. San Fierro opens after "The Green Sabre", Las Venturas after "Yay Ka-Boom-Boom". |
| Red Dead Redemption 2 | Six chapters and a two-part epilogue. Every chapter has its own gang camp. | **[GTA]** 104 to 110 story missions (guides count differently). Camps: Horseshoe Overlook, Clemens Point, Shady Belle, Guarma, Beaver Hollow. The chapter decides which side missions and camp talk you get. |
| GTA VI | Two playable leads, Jason Duval and Lucia Caminos, in the state of Leonida. | **[GTA]** Released 19 November 2026 on PS5 and Xbox Series X/S; no PC date. Reviews say switching between the two is one button and has no loading screen; robberies are a main theme. |

**What we learn:** a story in clear chapters (RDR2) with one home base per chapter, mission givers shown by a letter (GTA V), and parts of the map that open with the story (San Andreas).

## A2. Heists: preparation and approach choice

**[GTA]** GTA V's first heist, "The Jewel Store Job", is the model:

1. **Casing mission.** The player looks at the target ("Casing the Jewel Store").
2. **Approach choice.** At the end Michael picks *Smart* or *Loud*.
3. **Preparation missions.** The choice decides which prep missions appear. Loud needs one (steal carbine rifles). Smart needs two (Bugstars equipment, BZ gas grenades).
4. **Crew choice.** The player hires a driver, a gunman and a hacker. Good crew cost a bigger share of the take; cheap crew can fail.
5. **Finale.** The heist itself. The take is split by shares, so the player's money depends on approach and crew.

## A3. Side content

| type | how it works | facts |
|---|---|---|
| Strangers and Freaks (GTA V) | Odd characters who give short mission chains. Shown as "?" until met, then with their own icon. | **[GTA]** 58 missions; 20 (Franklin's) count for 100%. They unlock slowly during the story. |
| Random events (GTA V) | Short events in the open world. Blue dot = someone needs help, red dot = someone to stop. The player can help or ignore. | **[GTA]** 57 in the first release, 60 in later versions; 14 count for 100%. Ignored events come back later. |
| Hobbies and pastimes (GTA V) | Sports and challenges: tennis, golf, darts, triathlons, flight school, races, hunting. | **[GTA]** 59 to 61 in total, 42 count for 100%. |
| Strangers (RDR2) | Same idea, "?" on the map, from chapter 2. | **[GTA]** |
| Businesses and properties (GTA V) | Buy a property, get weekly income. | **[GTA]** Example: Hookies costs $600,000 and pays about $4,700 a week. Businesses are on sale early, after the mission "Nervous Ron". |
| Assassinations + stock market (GTA V) | Lester's five assassination missions move share prices; the player buys before and sells after. | **[GTA]** Guides say it can bring a player near the money cap. |
| Collectibles | Hidden objects across the map. | **[GTA]** Part of the 100% list. |

## A4. How the player gets work

**[GTA]**

- **Map blips.** Story missions are letters on the map, one per mission giver or per playable character. Side missions are "?".
- **Phone.** Many missions start with a phone call or a text. Rockstar's own support page says a call may not come while the player stays in certain places, so the player should move around. A mission can also need a different playable character, or belong to a later part of the story.
- **Contacts.** Some missions start only when the player calls a contact.
- **Triggers in the world.** Walking into a blip starts the mission. Random events start when the player comes near.

## A5. Switching between characters (GTA V)

**[GTA]**

- In free play, hold one button and pick a character on a wheel. The camera flies up and down to the other man, who is doing something of his own.
- In missions there are three kinds of switch: free (player chooses), forced (the game switches), and choice points (for example, fly as Trevor or shoot as Michael or Franklin).
- Heists give each man a role: one goes down a rope, one flies, one covers with a sniper rifle.
- In some missions switching is blocked.
- **GTA VI** keeps switching with two leads; reviewers say it is one button even in a fight.

## A6. Wanted level and police

**[GTA] GTA V:**

- Stars from 1 to 5. Small crimes seen by police give 1 star; more crimes add stars.
- The search is about **line of sight**, not a fixed circle. When police lose sight, the stars flash and **search cones** show where they look. They search from the player's last known place.
- Stay out of the cones long enough and the search stops. The time is longer for more stars. Helicopters and more units join at higher levels.

**[GTA] GTA VI** (from guides): police keep a description of the player, so breaking line of sight is not always enough; a "Criminal Profile" changes if the player kills a lot.

**[GTA] RDR2 — the witness loop:**

1. **Witness.** A crime is only a problem if someone sees it. The witness runs to tell the law. If the player stops every witness first, nothing happens.
2. **Wanted.** Lawmen come and search a red area on the map. Leave the area and the meter goes down.
3. **Bounty.** If the law gets close, a bounty is set. It can be paid at a post office.
4. Each state has its **own** wanted level and bounty.
5. Wearing the same mask and clothes again lets witnesses recognise the player at once.

## A7. Honour (RDR2)

**[GTA]**

- A scale from about **-8 to +8** with 0 in the middle (guides use different point numbers).
- **Good:** greet people kindly, spare enemies, help strangers, care for the horse, do camp chores.
- **Bad:** kill innocents, rob, cruelty.
- **Rewards come at set levels**, not little by little: one guide lists a 50% discount in shops at high honour; some outfits are only given at high honour.
- **Low honour has its own small rewards** (one guide says more Dead Eye tonics and similar items are found) but townsfolk are colder.
- Honour changes some story scenes and the ending.

## A8. Money

**[GTA]** In GTA V, money comes from story missions, heists (shares of a big take), property income and the stock market. Money buys weapons, cars, clothes and property. In RDR2, money also pays bounties, and the gang camp needs donations. **What we learn:** many small earnings, a few big ones, and things worth saving for.

## A9. Skills and stats

| game | stats | how they grow |
|---|---|---|
| GTA San Andreas | **[GTA]** Respect, stamina, muscle, fat, sex appeal; a skill for each weapon (Poor → Gangster → Hitman); driving, motorbike, cycling, flying, gambling. | By doing: shooting raises weapon skill, the gym raises muscle, running raises stamina. A pilot school raises flying. |
| GTA V | **[GTA]** Eight bars: stamina, shooting, strength, stealth, flying, driving, lung capacity, special. Each man has one special power (Franklin slows time while driving, Michael while shooting, Trevor takes less damage and hits harder). | By doing, plus training places (shooting range, flight school). |
| RDR2 | **[GTA]** Three **cores** (health, stamina, Dead Eye) and three bars on top of them. Cores drain in about 90 real minutes; food, sleep and warm clothes keep them up. The horse has its own health and stamina. | Running grows stamina; Dead Eye kills grow Dead Eye; hunting and eating grow health. |

## A10. Opening the map

**[GTA]** San Andreas starts in one city with the other cities closed. Crossing a closed bridge early gives an **instant wanted level**. A story event (the earthquake) explains the closed roads, and story missions open the next region. GTA V instead lets the player go almost anywhere early.

## A11. Checkpoints, failing and medals

**[GTA] GTA V:**

- When a mission fails, the player can retry from the last checkpoint at once.
- After **three fails** of the same part, the game offers to **skip** that part. Not every part can be skipped.
- A fail is not only death: also running out of time, wrecking an important vehicle, getting caught.
- **Gold medals**: each mission has extra goals (time, accuracy, no damage). They can be done over several replays. They do not count for 100%.
- Every mission can be replayed from the pause menu.

## A12. Dialogue

**[GTA]**

| layer | how it works |
|---|---|
| Cutscenes | Camera taken away from the player. Story scenes. |
| In-mission talk | Characters talk while the player drives or walks. If the player crashes, the passenger reacts (a gasp or shout, bigger for bigger crashes) and then **repeats the cut line from its start**. There is a set of short "interrupt" lines ("Watch out!"). |
| Ambient speech | Every pedestrian has a bank of lines for situations (greeting, bumped into, seeing a weapon, fleeing). In GTA IV, Rockstar said there were over 80,000 lines, more than 7,000 for the hero, and each pedestrian voice had from 20 lines (rare types) up to 300 lines. A secondary source says GTA V has just under 160,000 lines in total. One outside analysis says GTA V pedestrians have no place-specific lines. For GTA VI Rockstar has a whole team writing pedestrian talk. |
| Player social verbs (RDR2) | The player can **Greet**, **Antagonise** or **Defuse** almost anyone. The gun must be holstered. Antagonise can grow into a fight; Defuse calms it. The idea goes back to Rockstar's *Bully*. Camp members remember what you said. |

## A13. NPC daily life

**[GTA]** In RDR2, townspeople follow written daily routines: wake up, go to work, eat, go home, sleep. A YouTube channel (DefendTheHouse) followed three NPCs for a full game day to show it. A report that each NPC had an "80-page script" came from an interview with Dan Houser that he later clarified, so we do not rely on that number. **[GUESS]** The routines are hand-made per character type and per town, and far-away NPCs are not fully simulated.

## A14. How mission scripts work (technology)

**[GTA]** In GTA III, Vice City and San Andreas (we know these because of modders):

- The missions are in a script file (`main.scm`) made of numbered commands ("opcodes").
- The engine runs many small **script threads** at once (San Andreas keeps a queue of active and of sleeping threads).
- A mission is an ordinary script. A small **trigger script** waits in a loop until the player stands in the blip, then starts the mission.
- A global flag (`$onmission`) stops two missions running at once. The trigger script must stop once the mission is loaded, or it starts the mission again.
- A **cleanup list** remembers every person, car or object the mission made, so they can be removed at the end (up to 50 in GTA III and Vice City, 75 in San Andreas).

**[GUESS]** Newer Rockstar games use the same idea with a better script language: trigger → stages → checks every frame → pass or fail → cleanup.

**What we copy:** a mission is a **state machine**. It has stages. Each stage has objectives, fail checks, dialogue and start/end actions. A small trigger watches the world. A cleanup list removes what the mission made. Section B15 gives the full design.

---

# Part B — Our design

## B1. The big picture

**[DESIGN]** The player is an ordinary person who is **not** in the epic (as decided on the design boards). He starts as an armoury boy at the school of Drona in chapter 1 and can end as a *maharathi*, a great chariot warrior, by chapter 18. He sees the famous events from the side: he sets the target, guards the door, carries the arrows.

The player's life loop:

1. Wake in his lodging. Eat (or his strength drops).
2. Look at the map: story letters, jobs, wanderers, contests.
3. Do work → earn **nishka**, cattle, skill, standing with an organisation.
4. His choices move his **Dharma**.
5. Crime brings **the king's men**.
6. Story missions move the chapter on, open new land and new work.

### Mission kinds (same names as the `kind` field in the schema)

| our kind | like in Rockstar games | example |
|---|---|---|
| `story` | GTA V story mission | `ch01_school_of_arms` |
| `deed` | GTA V heist finale | escape from the house of lac |
| `prep` | heist preparation mission | steal a digging tool for the miner |
| `wanderer` | Strangers and Freaks / RDR2 strangers | the bard who collects songs |
| `job` | repeatable side job, vigilante or taxi missions | `side_courier_palace` |
| `activity` | hobbies and pastimes | chariot race, archery contest, dice |
| `random_event` | random event (blue or red dot) | runaway bull at the market |

## B2. The 18 chapters and their missions

**[DESIGN]** Each chapter of `design/gen_boards.py` gets 3 to 6 story missions, about 80 in total. Each chapter has a **home base** (like the RDR2 camps) and one or two **story givers** shown with a letter.

From chapter 10 (The Dice) the player makes **the great Dharma choice**: follow the Pandavas into exile, or stay in the service of the Kuru court. Chapters 11 to 17 have two versions of the givers (Pandava side / Kaurava side). The big events are the same; the player's part is different.

| # | chapter | home base | story givers (letter) | example story missions | deed (heist) | opens |
|---|---|---|---|---|---|---|
| 1 | The School of Arms | servants' lodging, Hastinapura | **A** armoury master of the school | `ch01_school_of_arms`, `ch01_ekalavya` (kennel hand on the hunt), `ch01_iron_for_the_smith` | — | bow, Hastinapura city, jobs *gopa*, *navika*, *palagala* |
| 2 | The Display of Arms | same | **A**, **R** master of the arena | crowd guard at the arena, Karna's challenge, the race on the arena road | — | arena jobs, chariot racing, wrestling, dice hall |
| 3 | The Teacher's Fee | levy camp near Kampilya | **S** captain of the levy | march in the levy, the first failed attack, Drupada taken | — | Panchala on the map |
| 4 | The House of Lac | Varanavata | **V** Vidura's steward | escort to Varanavata, find the miner, dig at night | **Deed: The Tunnel** | secret work for Vidura, *gudhapurusha* job |
| 5 | The Bride of Panchala | camp of a visiting king | **K** your visiting king's captain | keep order, the bow contest, the brawl of the kings | — | archery contests |
| 6 | Khandavaprastha | the new settlement | **B** Pandava builder, **N** Nishada guide | raise the walls, warn the Naga village, picket at the fire | — | Indraprastha, forest peoples |
| 7 | The Hall of Maya | Indraprastha | **B**, **M** Magadha contact | haul timber for the hall, the road to Girivraja | **Deed: The Captive Kings** | Magadha, champion wrestling |
| 8 | The Four Quarters | the tribute column | **S** column captain | choose a road: north, east, south or west | — | the whole world map |
| 9 | The Rajasuya | Indraprastha | **G** gate steward | steward the gates, guests and gifts, the death of Shishupala | — | court standing |
| 10 | The Dice | Hastinapura | **V**, **D** keeper of the dice | doorkeeper of the hall; **the great Dharma choice** | — | branch to Pandava or Kaurava side |
| 11 | The Forest Years | Kamyaka / Kaurava cattle camp | Pandava side **B**; Kaurava side **S** | the cattle expedition, Jayadratha's raid | — | hunting, forest paths |
| 12 | The Hidden Year | Viratanagara | **M** Matsya palace | night watch, Kichaka, the two raids | **Deed: The Herds of Matsya** | Matsya, cattle wealth |
| 13 | The Embassies | Upaplavya or Hastinapura | **E** envoy's escort captain | escort Sanjaya, escort Krishna, dig the camp ditches | **Deed: The Envoy's Road** | war camp, your own *patti* |
| 14 | The Ten Days of Bhishma | Kurukshetra camp | **S** your division leader | one mission per battle day, by formation | — | battle formations |
| 15 | The Wheel | Kurukshetra camp | **S** | day 13 outside the wheel, the torch night of day 14 | — | night fighting |
| 16 | Karna and Shalya | Kurukshetra camp | **S** | arrow carrier, the search at the lake | — | end of the war |
| 17 | The Night Raid | the Pandava camp | — | survive the night | **Deed: The Night Raid** (survival, no approach) | the last Dharma choice |
| 18 | The Horse and the Sea | the whole map, Dwaraka | **H** horse escort captain | follow the horse, the caravan from Dwaraka | — | free roam, ending |

Facts behind the table come from [`docs/research/story.txt`](../research/story.txt): **[EPIC]** the princes train under Drona; Ekalavya and the dog; the display of arms; the lac house and Vidura's miner; the svayamvara; Khandava; Jarasandha; the four quarters; the dice and the exile; the year in Matsya and the two cattle raids; the embassies; days 1-18; the night raid; the horse sacrifice; Dwaraka.

**Battle chapters (14-16).** **[EPIC]** Fighting stops at sunset except the night of day 14. **[DESIGN]** Each battle day is one mission played from dawn to sunset. The camp is the hub between days. The king's men are replaced by the **rules of war** (see B8).

## B3. Deeds (our heists)

**[DESIGN]** A deed has: (1) a scouting mission, (2) an approach choice, (3) prep missions for that approach, (4) a crew choice, (5) the finale, (6) a share-out. Crew skill and share work like GTA V: a better crew member asks a bigger share.

Crew roles (`crew.role` in the schema): `suta_driver`, `archer`, `spearman`, `scout`, `miner`, `wrestler`, `disguise_maker`, `boatman`.

| deed | chapter | approaches | prep missions | facts |
|---|---|---|---|---|
| **The Tunnel** | 4 | **Under the earth**: help Vidura's miner dig, carry earth out at night, unseen. **By the river**: get a boat and a boatman ready at the Ganga. | steal digging tools; learn the guards' watches; hide the boat | **[EPIC]** Vidura sends an unnamed miner who digs a tunnel; the boat on the Ganga is in some tellings (unverified) |
| **The Captive Kings** | 7 | **As snatakas**: enter Girivraja dressed as graduate brahmins with Bhima's party. **Over the hills**: climb in over the five hills at night. | find snataka clothes and garlands; map the hill paths; bribe a gate servant | **[EPIC]** Krishna, Bhima and Arjuna enter as snataka brahmins; Girivraja has five hills; Bhima kills Jarasandha in a wrestling duel |
| **The Herds of Matsya** | 12 | **Chariot pursuit** after the raiders. **Night stampede**: turn the herd at night with fire and drums. | repair a chariot; gather cowherds; scout the raiders' camp | **[EPIC]** the Trigartas raid from one side, the Kurus from the other; Uttara and Brihannala recover the herds |
| **The Envoy's Road** | 13 | **The king's road**, open and guarded. **The hidden road** through the forest. | choose escort riders; find fresh horses; check the fords | **[EPIC]** embassies of Sanjaya and Krishna; messages are spoken, not written |
| **The Night Raid** | 17 | none — survive, save who you can | — | **[EPIC]** Ashvatthama kills the sleeping camp; Kripa and Kritavarma hold the gate |

**Switching in deeds.** **[DESIGN]** In free roam the player is always the hero. In a deed he can **switch** (GTA V style) to up to two companions: his friend the *suta* (driver) and a Nishada tracker he meets in chapter 6. Example: in The Herds of Matsya the hero shoots from the chariot while the player can switch to the suta to drive. This keeps one hero for the story but gives the variety of GTA V heists. The `player.switch_to` field holds the companions.

## B4. Side content

### B4.1 Wanderers (our Strangers and Freaks)

**[DESIGN]** Recurring odd people. "?" on the map until met, then their own icon. 10 chains of 3 to 5 missions, about 40 missions.

| wanderer | idea | chain | true to the period? |
|---|---|---|---|
| The singing suta | a bard who collects stories for his songs; he pays for news of great deeds | find witnesses, carry his lute through a robber road, hear his song of *your* deeds | **[EPIC]** sutas are bards and carry news |
| The gambler | a man who has lost everything at dice, his wife leaves him | win back his cattle, or let him lose again | **[EPIC]** the gambler's lament, Rigveda 10.34 |
| The Nishada boy | wants to learn the bow but no school will take him | hunt with him, set targets, defend him from a prince's men | echo of Ekalavya **[EPIC]**; the boy is **[DESIGN]** |
| The wandering ascetic | asks hard questions (riddles of Dharma) | answer riddles; lead him to water | echo of the Yaksha's questions **[EPIC]** |
| The horse trader from Gandhara | sells north-western horses, some stolen | escort his string of horses; find the owner of a stolen one | **[EPIC]** horses from the north-west |
| The cowherd widow | raiders took her husband's cattle | track the raiders; bring back the herd | **[EPIC]** cattle raids are common |
| The old charioteer | lost his master in a raid, wants a last race | fix his chariot; race him; drive his body to the pyre | **[EPIC]** chariot culture |
| The smith's daughter | runs the forge alone; iron is new | fetch ore; test arrowheads; protect the forge from thieves | **[EPIC]** iron is new and costly |
| The Naga refugee | his village burned at Khandava | hide him; guide his family; later he repays | **[EPIC]** the Khandava fire |
| The physician | a healer collecting herbs | gather herbs in the forest; carry a patient | **[EPIC]** *bhishaj* is a known occupation |

**In the game files** (`game/missions/side_w_*.json`): the singing suta, the gambler, the Nishada boy, the ascetic, the horse trader, the physician, and three strangers of the princes' youth in Hastinapura (chapters 2-9) written for the GTA wave. Each has one memorable person, a twist, a choice with two or three endings that change money, Dharma and standing, and a mix of verbs. The campaign shows every open wanderer as a blue "?" side blip in free roam (`campaign.js` `openSide`: requirements and hours); walking into it offers it. **[DESIGN]**

| file | stranger | verbs | twist | the choice |
|---|---|---|---|---|
| `side_w_old_charioteer` | Dhruvaka, an old suta whose lord's two horses go to the Gandhara yard for a barley debt tomorrow (Bhanu) | fit the harness, drive, race one lap of the arena road, pay Ashu or fight his grooms, walk him home | the "loyal driver" turned the horses when his lord ordered a charge, and has carried it twenty years | the song at the drivers' fire: the truth (Dharma, the horses open to you later) or the legend (city standing, a nishka) |
| `side_w_snake_catcher` | Nagadatta, a toothless snake-catcher who will not let a cobra be killed (Sainik) | catch the cobra, creep up unseen to eavesdrop, chase the culprit to the ferry | the cobra's fangs are drawn: a market charmer's snake, planted by Kumbhaka to sell pyre wood at three times the price | the keeper's justice (city standing, a nishka), a quiet penance (Dharma), or a cut of his takings (two nishka, Dharma -4, city standing -1) |
| `side_w_midwife` | Pushkala, the midwife who "washed the jars for the blind king's hundred sons" (Sainik, at night) | escort against a birth timer, fight the pyre thieves on the burning ground, keep the hut door | the thief who ran from the pyre is the new father, paying her with a dead woman's ear-ring | the law (city standing, a nishka), pay her yourself and keep quiet (Dharma +3, a free ferry), or keep the gold (three nishka, Dharma -5) |

### B4.2 Random events

**[DESIGN]** Short events near the player. **Blue** marker = help (Dharma up). **Red** marker = stop someone (Dharma up if done fairly, down if cruel). Ignored events come back later (like GTA V). About 30; examples:

| event | colour | help | harm |
|---|---|---|---|
| Runaway bull in the market | blue | catch it before it hurts a child | — |
| Cattle thief at the pens | red | catch him, bring him to the headman | kill him on the spot (−) |
| Wounded traveller on the road | blue | carry him to an ashrama | rob him (−−) |
| A guest at the door (*atithi*) asks for food | blue | share your food (+) | send him away (−) |
| Robbers at a stream crossing | red | drive them off | — |
| A chariot wheel stuck in mud | blue | lift it out | — |
| Lost child at a festival | blue | find the parents | — |
| Drunken brawl over *sura* | red | calm it (Defuse) | join it (king's men) |
| Dice cheat in the hall | red | expose him | take a share (−) |
| Merchant caravan attacked | red | defend it; caravan leader pays | loot it (−−, king's men) |
| Wild boar in a field | red | hunt it for the farmer | — |
| River crossing in a flood | blue | help the ferryman | — |
| Funeral party needs wood | blue | carry wood to the pyre | — |
| A deserter asks you to hide him | choice | hide him (+ Dharma, − standing) | hand him in (+ standing) |
| A horse broke loose | blue | catch and return it | keep it (horse thief) |

**In the game files** (`game/missions/side_re_*.json`): the cattle thief, the guest at the door, the flood at the ferry, the runaway bull, the wounded traveller, the deserter, and (written by `design/gen_random_events.py`) a wheel in the mud, a child lost on the river steps, a brawl at the sura house, a dice cheat, a loose mare, wood for a pyre, a stolen water pot: twelve can come up round Hastinapura in chapters 1-3. **[DESIGN]** In free roam an open event (requirements, hours) whose place is near the player comes up after a short cooldown, by its `spawn_chance`, with a cue and its marker; walking up to it starts it. A blue event walked past costs 1 Dharma ("you walked past someone who needed help") and comes back later, like GTA V.

### B4.3 Activities true to the period

| activity | where | opens | how it plays | rewards | facts |
|---|---|---|---|---|---|
| **Chariot race** (*suta* job) | arena road, Hastinapura; later every capital | ch2 | two-horse chariot, lanes, whip timing, wheel damage, a turning post | 3 nishka a race (board); prestige; `ratha` skill | **[EPIC]** the vajapeya rite has a race of **17 chariots** that the sacrificer is meant to win; Sanjaya and Adhiratha are charioteers |
| **Archery contest** | school range, arena, svayamvara field | ch1 (range), ch5 (contests) | still targets, moving targets, the "what do you see" test (zoomed focus), the revolving target | prize gold, a better bow, `dhanus` | **[EPIC]** Drona's bird test (Adi Parva); the svayamvara target that must be hit through a revolving device |
| **Dice** (*aksha*) | dice hall by the palace | ch2 | grab a handful of nuts from the heap; it is counted in fours; 0 left = *krita* (win), 1 = *kali* (lose); read your opponent; raise the stake | the stake; `aksha` skill; **Dharma cost** for high stakes and cheating | **[EPIC]** vibhitaka nuts, krita and kali, the gambler's lament; the exact epic rules are uncertain |
| **Cattle raid** (*go-grahana*) | border pastures | ch3, mostly ch11-12 | ride with a raiding party or chase one; split the herd; drive it home | cattle; Trigarta standing up; **Dharma down** when you raid | **[EPIC]** the two raids on Matsya; the mock cattle raid in the rajasuya rite |
| **Hunting** (*mrigaya*) | forests | ch1 | track with dogs, bow from cover, carry the hide | paid by the hide (board); `mriga` skill | **[EPIC]** royal hunts; the hunt where the dog finds Ekalavya |
| **Wrestling** (*malla*) | arena; Girivraja pit | ch2 | grapple minigame in a sand ring before a crowd | 5 nishka a bout (board); `malla` | **[EPIC]** Bhima against Jimuta at Virata's festival and against Jarasandha |
| **Pilgrimage** (*tirtha yatra*) | bathing places on the rivers, the Sarasvati route | ch8 | travel to a chain of bathing places; bathe, give gifts, meet wanderers | **Dharma up** (also the way to undo bad Dharma); fast-travel points | **[EPIC]** Balarama's pilgrimage along the Sarasvati (Shalya Parva) visits tirthas such as Vinashana (where the river vanishes); the "tour of the sacred fords" in the Vana Parva. Tirthas are bathing places, not temples. |
| **Courier work** (*palagala*) | palace, every city | ch1 | learn a spoken message, travel, say it word for word (memory minigame), bring the answer | 2 nishka a run (board); `vak` | **[EPIC]** palagala is a court office; messages are spoken; see `side_courier_palace.json` |
| **Festivals** | city squares, palace | ch2 onward, by season | the **Indra pole festival**: raise and decorate the pole, crowd jobs, contests; the **festival of Virata** with wrestling | prizes, standing, random events | **[EPIC]** Adi Parva 63: King Uparichara Vasu of Chedi raises a bamboo pole for Indra, and other kings copy him; Bhima wrestles at the festival in Matsya |
| **Ferry work** (*navika*) | river steps | ch1 | row people, cattle and carts; learn the fords | grain | **[EPIC]** Satyavati rows a ferry |
| **Forge / wheelwright** | craft quarter | ch3 | rhythm minigames | nishka; better gear | **[EPIC]** smiths and chariot-makers; iron arrowheads at Hastinapura |

### B4.4 Collectibles

**[DESIGN]** Count for the 100% list.

| set | how many | reward for all |
|---|---|---|
| Verses of the bards (heard from sutas at fires) | 50 | the full song of the war is unlocked as a story recap |
| Iron arrowheads (lost in old fights) | 60 | a set of best iron arrows |
| Peacock feathers | 40 | a feathered crest for the chariot |
| Painted grey bowls (whole pots in old houses) | 30 | an item for your house; a note about the real archaeology |

### B4.5 Holdings (our properties and businesses)

**[DESIGN]** Bought with nishka or given as rewards. Pay income every game week. The king takes his share (*bali*).

| holding | price | weekly income | risk |
|---|---|---|---|
| A herd of 10 cows | 40 nishka | 1 nishka (milk, ghee) + a calf every 2 weeks | raids — random event "defend your herd" |
| A stall in the royal stables | 60 nishka | 3 nishka | a horse can fall sick |
| A share of a ferry | 80 nishka | 4 nishka | floods |
| A share of a chariot workshop | 150 nishka | 7 nishka + cheaper chariot repairs | thieves |
| A stake in the dice hall | 200 nishka | 10 nishka | **Dharma −2 every week** |
| A village grant (*grama*) | only as a story reward (ch9 or ch18) | 15 nishka + grain | must defend it |

**[EPIC]/[LATER]** The king's share: *bali* and *bhaga* are old words; "one sixth" comes from later law books. We use one sixth.

## B5. How the player gets work

There are no phones and no writing **[EPIC]**. **[DESIGN]** We replace the GTA phone with **runners and spoken messages**:

| GTA way | our way | trigger type in the schema |
|---|---|---|
| Story letter on the map | Story letter on the map (A, V, S, B, …) | `enter_blip` |
| Phone call from a contact | **A runner finds you** and speaks a message ("The chamberlain asks for you at the gate"). The runner needs to reach you, so he will not come into a fight or deep into the forest. | `message_received` |
| Text message | A herald's call in the square, a drum at the gate | `message_received` |
| Calling a contact | Visiting an office holder at court (the *ratnins*) | `talk_to_npc` |
| "?" stranger | "?" wanderer | `talk_to_npc` / `enter_blip` |
| Random event | Random event | `random_spawn` |
| Mission unlocked by another | Same | `mission_passed` |
| Hobby | Activity board at the arena, the dice hall, the school | `enter_blip` |

**Contacts list (in the pause menu):** the offices of the court from the boards: *senani* (army), *purohita* (priest), *suta* (bards and drivers), *gramani* (village headman), *kshattri* (chamberlain), *samgrahitri* (treasurer), *bhagadugha* (collector of the king's share), *akshavapa* (keeper of the dice), *palagala* (courier). Each kingdom has its own holders of these offices. Each office gives a type of job.

**Rumours.** **[DESIGN]** At the well, the ford, the sura house and the camp fire, NPCs talk about things nearby. Listening adds a "?" to the map. This is how the player finds wanderers and hidden work.

### Mission givers per kingdom

| kingdom (org id) | seat | story givers | job givers (offices) | typical work |
|---|---|---|---|---|
| Kuru court (`kuru`) | Hastinapura | A (school), V (Vidura's steward), D (keeper of the dice) | kshattri, senani, akshavapa, palagala, bhagadugha | guard, courier, king's share escort, dice hall, cattle expedition |
| House of Pandu (`pandava`) | Indraprastha | B (Pandava builder), G (gate steward) | senani, purohita, samgrahitri | building, tribute columns, gate steward, exile service |
| Panchala (`panchala`) | Kampilya | K (court of Drupada) | senani, suta | svayamvara order, scouting Ganga crossings, chariot service |
| Vrishni league (`vrishni`) | Dwaraka | E (envoy captain) | the league council, suta | envoy escort, sea gate guard, Dwaraka caravan |
| Magadha (`magadha`) | Girivraja | M (Magadha contact) | arena master, gate servant | wrestling pit, freeing captives, smuggling messages |
| Gandhara (`gandhara`) | Takshashila | — (wanderer chain: the horse trader) | horse traders | horse strings down the north road, dice hall, spying |
| Matsya (`matsya`) | Viratanagara | M (Matsya palace) | herdsman, senani | night watch, herd recovery, horse training |
| Trigarta (`trigarta`) | Prasthala | — (Kaurava-side ch11-12) | raid leader | cattle raids, the sworn band, mountain passes |
| Forest peoples (`forest`) | the forests | N (Nishada guide) | huntsman | hunting, warning villages, guiding travellers |
| School, sutas and crafts (`city`) | every city | A (armoury master) | acharya, guild head, master of sutas | targets, driving, forge, wheels |

## B6. The king's men (our police)

**[EPIC]** There is no police force in the epic. The king has armed men, a chamberlain and a court (sabha) that judges. **[GUESS]** In towns there would be gate guards and watchmen. **[LATER]** The Arthashastra describes city officers and spies, centuries later.

**[DESIGN]** We use the RDR2 **witness loop** because it is realistic for a world without radios: news travels only as fast as a runner, a conch or a drum.

### How a crime is reported

1. **Witness.** Someone sees the crime. He shouts, then runs to the nearest watchman or gate. If the player stops or calms (Defuse) every witness first, nothing happens.
2. **Alarm.** A watchman who hears blows a **conch** (heard about 300 m around) or the gate tower beats a **drum**. Only people inside that range know.
3. **Search.** The king's men go to the place they last saw the player and search outward (GTA V search cones).
4. **Description.** Each kingdom remembers the player's clothes and weapon (RDR2 mask, GTA VI description). Changing the upper cloth (*uttariya*) and turban, or hiding the bow, lowers recognition.

### Levels

| level | name | who comes | what changes |
|---|---|---|---|
| 1 | **Noticed** | the nearest watchman with a staff | can be Defused, or a small fine paid on the spot |
| 2 | **Pursued** | town guards with spears and bows; conch alarm | guards at gates look at faces; shops close to you |
| 3 | **Hunted** | horsemen and archers; dogs | city gates close; guards at fords |
| 4 | **Chariots** | chariot archers on the roads | heralds call out your description in the squares |
| 5 | **The king's decree** | a *patti* of the army: 1 chariot, 1 elephant, 3 horse, 5 foot (unit from the Adi Parva) | a bounty in nishka; bounty hunters follow you into other kingdoms |

**[GUESS]** War elephants and massed horse in this early period are uncertain (see `docs/research/society.txt`); we keep the elephant only at level 5 and can drop it.

### Crimes

| crime | level |
|---|---|
| Theft from a stall, trespass in the palace | 1 |
| Brawl, striking a guard, entering a closed area early (B10) | 2 |
| Horse or cattle theft, wounding someone | 3 |
| Killing a townsman, attacking a caravan | 4 |
| Killing a guard, attacking a noble, setting a fire in a city | 5 |

### Escape and clearing the record

- Break line of sight; stay out of the search area. The time needed grows with the level (GTA V).
- Hide: in a house, in a crowd at a festival, in tall reeds, under water in the river, in the forest.
- **Cross into another kingdom.** Each kingdom keeps its own level and bounty (RDR2 states). Bounty hunters at level 5 still follow.
- **Ashramas** are a refuge. The king's men do not enter, but fighting inside costs much Dharma.
- **Clear the record:** pay the fine (*danda*) at the court in nishka or cattle, or sit some days in the lockup (time skips, you lose your weapons). A paid record is gone; an unpaid bounty stays.
- If caught: you lose weapons and part of your nishka, then wake at the court.

### In the war chapters

During chapters 14-16 there are no king's men on the battlefield. Instead the **rules of fair war** apply **[EPIC]** (Bhishma Parva 1): equals fight equals; do not strike a man who is unready, panicked, fleeing, asking for mercy, disarmed or unarmoured; do not strike drivers, animals, weapon carriers, drummers or conch blowers. **[DESIGN]** Breaking a rule costs Dharma and standing with your own side; breaking many gets your own captain to send you back to the camp (mission fail).

## B7. The Dharma meter (our honour)

**[DESIGN]** Dharma goes from **−100 to +100**, start 0. It is shown as a wheel with five bands. Like RDR2, the rewards come at the band edges, not bit by bit.

| band | range | what it does |
|---|---|---|
| **Cruel** | −100 to −61 | people flee or hide when you come; shops charge +50%; teachers refuse you; some wanderers will not talk; bandit chiefs offer work; you see more ways to steal |
| **Crooked** | −60 to −21 | prices +20%; guards watch you; the dice hall and raid leaders like you |
| **Ordinary** | −20 to +20 | normal |
| **Upright** | +21 to +60 | prices −10%; villagers give you food and news; better ashrama healing |
| **Righteous** | +61 to +100 | prices −25%; teachers offer extra lessons; special outfits; some missions offer a peaceful way |

### What moves Dharma

| action | change | why |
|---|---|---|
| greet people kindly, help a random event | +1 to +5 | RDR2 does the same |
| share food with a guest (*atithi*) | +2 | **[EPIC]** the duty to a guest is a strong theme |
| keep your word in a job (say the message right) | +3 | |
| spare a fleeing or begging enemy | +3 | **[EPIC]** fair-war rules |
| bathe at a tirtha, give gifts on pilgrimage | +2 to +10 | way back from bad Dharma |
| steal | −5 | |
| lie in a job (change a message for a bribe) | −15 | see `side_courier_palace.json` |
| cheat at dice | −10 | |
| ride in a cattle raid | −8 | board: "fast wealth and fear, at a cost in Dharma" |
| break a rule of fair war | −10 | **[EPIC]** |
| kill a townsman | −20 | |
| break a sworn oath | −25 | |

**Slow pull to the middle.** **[DESIGN]** Outside the two big bands, Dharma moves 1 point a game day toward 0. A Cruel or Righteous man must keep acting to stay there.

**Big choices.** Chapter 10 (the side you serve) and chapter 17 (what you do in the night raid) are the two great Dharma choices. Together with the Dharma band, they choose one of four endings in chapter 18.

**The four endings** **[DESIGN]** (`ch18_the_caravan_from_dwaraka` outcomes, tried in this order):

| ending | when |
|---|---|
| **The Man at the Gate** (`shadow`) | the night's choice was blood (`ch17.night_choice` = `blood`), or Dharma is -21 or lower (Crooked, Cruel) |
| **The Master of Arms** (`dharma`) | Dharma 21 or higher (Upright, Righteous) and the night's choice was mercy |
| **The Last Kuru Spear** (`kuru`) | the side served from chapter 10 is the Kuru court (`dharma.side` = `kaurava`) |
| **The Potter's Wheel** (`soldier`) | any other road |

The browser preview plays each with its own ending sequence (cards about the hero and the people he met, credits) and
counts the endings found on the device (`preview/src/ui/story.js`). Its HUD shows every Dharma change with its reason,
stages the great choices (and any answer worth 8 Dharma or more), and keeps the answers on a "Your path" page with an
omen of the ending in view (`preview/src/game/campaign.js`).

**The world remembers** **[DESIGN]** (`preview/src/game/echoes.js`): a deed log in the save (great choices, band
crossings, crimes, missions won, chance meetings helped or walked past, alms, foes spared or slain). A town crier, the
sutradhara or a passing group tells the latest deed (at most one line every ~80 s of free play); greetings and the talk
menu change with the town's mood (feared, loved, mocked); a person the hero wronged will not talk or trade; guards warn
and watch a Crooked or Cruel hero. Someone he helped comes back with a gift; a man he spared warns him of an ambush
(marked on the map). "Ask for news" can give a rumour that marks a place; the person there tells it and gives a little.
The ending screen lists "Because you…" lines: the side, the night, the band and the deeds that led there.

**Never allowed:** the game does not let the player harm children. **[DESIGN]**

## B8. Money: nishka, cattle and grain

**[EPIC]** There were no coins. Wealth was cattle, gold, horses and grain. Gold was counted by weight: *nishka* (also a neck ornament), *shatamana* (100 *krishnala*), *krishnala* (a seed weight), *suvarna*. Stamped coins come centuries later.

**[DESIGN]** Our units:

| unit | value | used for |
|---|---|---|
| **nishka** | the main money | pay, prices, fines |
| **krishnala** | 1/100 nishka (our design; the real ratio is not known) | food, drink, small things |
| **cow** | worth 4 nishka | rewards, raids, big prices; a herd is a savings bank that can be raided |
| **grain measure** | 10 krishnala | ferry pay, village pay |

### Earning (game numbers)

| source | pay | from |
|---|---|---|
| courier run | 2 nishka | board |
| cattle guard | 1 cow for every 10 brought back | board |
| chariot race | 3 nishka a race | board |
| wrestling bout | 5 nishka | board |
| wheel | 1 nishka | board |
| 20 arrowheads | 1 nishka | board |
| horse keeper | 2 nishka a week | board |
| king's share escort | 3 nishka a trip | board |
| secret watcher report | 6 nishka | board |
| story mission | 1 to 20 nishka | **[DESIGN]** |
| deed | 50 to 400 nishka share | **[DESIGN]** |

### Spending (game prices) **[DESIGN]**

| thing | price |
|---|---|
| a meal | 5 krishnala |
| a cup of *sura* | 3 krishnala |
| reed arrows (20) | 20 krishnala |
| iron-tipped arrows (20) | 2 nishka |
| a good bow | 8 nishka |
| copper sword | 6 nishka |
| iron sword or spear | 15 nishka |
| hide armour | 10 nishka |
| a horse from the north-west | 40 nishka |
| a two-horse chariot | 60 nishka (with horses 140) |
| chariot repair | 2 to 10 nishka |
| a fine for a brawl | 2 nishka |

**Target:** the player can buy his first chariot around chapter 5 or 6, when he needs it.

## B9. Skills, level, rank and warrior grade

### Skills (grow by use, 0 to 100)

**[DESIGN]**, the same names as the `skill` field in the schema:

| skill | meaning | grows by |
|---|---|---|
| `dhanus` | bow | hits, contests, hunting |
| `gada` | mace | mace fights |
| `khadga` | sword | sword fights |
| `shakti` | spear | spear fights, guard duty |
| `malla` | wrestling | bouts, unarmed fights |
| `ratha` | chariot driving | races, chariot missions |
| `ashva` | riding | riding, horse jobs |
| `bala` | strength and stamina | running, carrying, swimming |
| `gudha` | stealth | unseen objectives, secret watcher |
| `vak` | speech and memory | courier, Defuse, riddles |
| `mriga` | tracking and hunting | tracks, hunts |
| `aksha` | dice | dice games |

Like San Andreas weapon skills, each weapon skill has three names: **Learner** (0-39), **Trained** (40-79), **Master** (80-100). Each step gives a new move (for example, bow Trained = shoot two arrows at once; bow Master = the focus aim below).

### Cores **[DESIGN]** (like RDR2)

| core | like | fill with |
|---|---|---|
| *prana* (life) | health | food, sleep, healer |
| *bala* (strength) | stamina | food, rest |
| *dhyana* (focus) | Dead Eye | sleep, a quiet moment at a fire; used to slow time while aiming (the "what do you see" moment from chapter 1) |

### Player level and army rank

The board already gives a **level needed** for each chapter (1 to 50) and nine **army ranks** from *padati* (foot soldier) at level 1 to *anikini* leader at level 50 **[EPIC]** (unit sizes from the Adi Parva). **[DESIGN]** XP comes from all missions; the rank follows the level. A rank gives pay per week and the right to lead a unit in battle missions.

### Warrior grade

**[EPIC]** The Udyoga Parva grades warriors as *ardharathi*, *rathi*, *atirathi* and *maharathi*, with no numbers; it is not certain which of the top two is higher. **[DESIGN]** We put *maharathi* on top. The grade is a title of skill, separate from rank:

| grade | needs |
|---|---|
| *padati* (no grade) | start |
| *ardharathi* | chapter 2 passed; any weapon skill 25 |
| *rathi* | `dhanus` 50, `ratha` 40, and win a ranked bout or contest |
| *atirathi* | chapter 13; `dhanus` 70, `ratha` 60, one more weapon 50 |
| *maharathi* | chapter 15; `dhanus` 90, `ratha` 80, two more weapons 60, and not in the Cruel band |

The grade changes how enemies treat you (they call you out to single fights), opens best gear, and gives the game its title.

## B10. Opening the map

**[DESIGN]** Like San Andreas, the map opens with the story. The reason in the world: at first the player is a **servant**; a servant who leaves without leave is a runaway. Crossing a closed ford or gate early gives king's men level 2 at once (San Andreas did the same).

| chapter | what opens |
|---|---|
| 1 | Hastinapura city, the school, the river steps, the near fields |
| 2 | the arena road, the near hunting forest |
| 3 | the road to Kampilya (South Panchala) |
| 4 | Varanavata, Ganga crossings |
| 5 | Kampilya city |
| 6 | the Yamuna, Khandava, Indraprastha |
| 7 | the eastern road to Magadha (Girivraja) |
| 8 | **the whole world map** (the four quarters) |
| 11 | the Kamyaka and Dvaita forests in full |
| 12 | Matsya and Viratanagara |
| 13 | Upaplavya and the Kurukshetra camp |
| 14-17 | the battlefield (special rules) |
| 18 | Dwaraka; free roam everywhere |

**Note (review, see `00-review.md`):** the final chapter-by-chapter list is doc 04, B9, and `game/world/regions.json` (`unlock_chapter`). It adds three things to this table: North Panchala (Ahichchhatra) opens in chapter 3; Kurukshetra (as a holy plain) and the Trigarta hills open in chapter 8; Dwaraka (far realm `anarta`) is visited in chapter 13, with free roam there in chapter 18.

Travel times use real distances from `docs/research/story.txt` (for example Hastinapura to Indraprastha about 96 km in a straight line), scaled down for play. **[DESIGN]**

## B11. Checkpoints, failing and replays

**[DESIGN]**, copied from GTA V:

- A mission saves a **checkpoint** at the start of each stage marked `checkpoint: true`.
- On fail: a screen with the reason ("You forgot the message"), then **Retry from checkpoint** or **Quit**.
- After **two fails** at the same checkpoint (as in GTA), the game offers **Skip this part** (`retry.skip_after_fails`). Story-critical choices can never be skipped.
- **Death** in a story mission = fail. Death in free roam or in a job set to `wake_at_healer` = wake at the nearest ashrama healer, minus 10% of carried nishka.
- **Medals** (our gold medals): 1 to 3 extra goals per mission, may be done over several replays.
- Every passed mission can be **replayed** from the journal.
- **100% list:** all story missions, all deeds, 20 wanderer missions, 40 activities, 15 random events, all collectibles. **[DESIGN]**

### Tuning from player feedback (doc 16, items 5, 7, 16-19) **[DESIGN]**

Rules that every file in `game/missions/` now follows:

- **Fails:** at most **2 non-death fail conditions** per mission, global and stage fails together. All "you hurt an ally" checks count as one, and a death (`player_dead`, `npc_dead`) does not count. A leaving-the-area fail always has `warn_first` and `warn_seconds` of at least 10. The one exception is `ch01_school_of_arms`, whose fails the engine tests check one by one.
- **Timers:** a `start_timer`/`timer_expired` fail only for a real race, chase or rescue (14 are left: for example the drowning bather, the runaway bull and the second summons). There is no timed travel. `time_limit_s` stays only where it is a duration (wait, defend, survive) or where the stage keeps its timer. Medal par times are generous (1.4 times the old ones).
- **Medals:** every mission has 2 to 4 medals.
- **Deeds:** 2 or 3 preps, at least 2 approaches, a crew, and a planned complication (tag `complication`, with a source note naming the stage).
- **Dharma with teeth:** every chapter has at least one choice that is only offered at Righteous (`dharma_at_least` 21) or at Cruel (`dharma_at_most` -21). Every choice worth -8 Dharma or less also unlocks the activity `side_act_prayaschitta` (atonement): an old priest on the Hastinapura steps offers a tirtha (bath and gift) or seva (a day at the cow pen), repeatable once a day while the hero's Dharma is -21 or lower.
- **Replay:** every mission file has `replay: { allowed, reason }` (schema default: `allowed` false when the field is missing). Story missions, jobs, wanderers and activities can be replayed from the journal after the first pass. Missions with a one-time choice (a `choose` objective marked `cannot_skip` or `great_choice`, or the chapter's `dharma_choice`) say `allowed: false` with a reason. The engine (`MissionRunner.StartReplay`) plays a replay as a sandbox (doc 16 M4): flags, Dharma, standing, money, items, opened areas and unlocks go back to how they were; only new medals and a better best time are kept, and nothing is saved.
- **Skip journey:** a travel leg (`go_to`, `deliver`, `drive_chariot`, `escort`, `follow` with a `location`) may set `params.fast_travel_after_km`. The engine (`JourneyLeg`, `MissionRunner.SkipJourney`) offers "skip the journey" only after the player has really travelled that many km on the leg (jumps over 250 m, such as teleports and cut scenes, do not count), or at once when the mission was played before (doc 16 M6). It is never offered while the king's men are after the hero (doc 11 C7). A skip moves the hero, the escorted people and the chariot to the end of the leg and lets game time pass (25 km/h mounted, 5 km/h on foot).
- **Hero balance:** story missions by hero (`player.start_as`) aim at 40 / 30 / 30 (Sainik / Bhanu / Vasanti), within 3 points. Today: Sainik 59, Bhanu 40, Vasanti 40 of 139 (42.4 / 28.8 / 28.8; on one path, counting only the `_k` copy of a `_k`/`_p` pair, 38.0 / 31.0 / 31.0). `tests/test_game_data.py` fails outside the band, and `engine-tests/robot-report.md` prints the table. To get there, small story missions were put inside the chain (each waits for the mission before it, and the next one waits for it): nine in ch4, 10, 11, 12, 13, 14 and 18; then ten for Bhanu (horses, carts, fodder and songs: ch3, 4, 5, 6, 7, 8 twice, 10, 15, 18) and fifteen for Vasanti (service and listening at court: ch5, 6, 9 twice, 11, 12 twice, 13, 14, 15, 16 twice, 17, 18 twice). Each is set at an event of the epic (named in `sources`) or is an everyday errand next to one (ch6 colts); what Vasanti and Bhanu do in it is our invention and changes nothing the epic tells. Nothing in them is written down (doc 10 B5): counts and names are kept by heart. Doc 16 item 5 asks for Vasanti in ch7 and ch8, but doc 03 does not list her there, so we kept doc 03.

## B12. Dialogue

### Layers

| layer | `kind` in the schema | rules |
|---|---|---|
| Cutscene | `cutscene` | camera taken; skippable after the first time |
| Talk while playing | `scripted` | spoken while the player walks, rides or drives. **Interrupt rule** (`interrupt`): `restart_line` = say a short interrupt line, then repeat the cut line from its start (GTA V); `next_line`; `drop`. Pauses when speakers are too far apart (`max_distance_m`). |
| Choice | `choice` | the player picks a reply; choices can need a skill or Dharma (`requires`) and can change Dharma, standing and money (`effects`) |
| Message | `message` | a spoken message brought by a runner (our phone call) |

### Ambient speech banks **[DESIGN]**

Each NPC **voice** (for example "young farmer", "old brahmin", "town guard", "merchant woman") has a bank of lines for **contexts**:

`greet`, `greet_upright` (player Dharma high), `greet_cruel`, `bump`, `see_weapon`, `see_crime`, `flee`, `call_guard`, `thank`, `insult`, `calm_down`, `weather`, `chapter_news` (lines that change with the story: "They say the princes showed their skill today"), `festival`, `mourning` (after the war), `price` (shopkeepers).

Line budget, based on the GTA IV numbers (20 to 300 lines per voice): **[DESIGN]**

| voice type | lines each | voices | lines |
|---|---|---|---|
| common townsfolk | 60 | 40 | 2,400 |
| guards and soldiers | 120 | 12 | 1,440 |
| shopkeepers, traders | 80 | 10 | 800 |
| rare types (ascetic, bard, Naga) | 30 | 15 | 450 |
| hero (all contexts) | — | 1 | 3,000 |
| story and mission dialogue | — | — | about 15,000 |
| **total** | | | **about 23,000** |

That is small next to GTA, and right for a first version. Text first (English, then Hindi and others through the `text` object), voice later.

**[DESIGN]** Unlike GTA V, we **do** give place-specific lines (the river steps, the arena, the dice hall) because places tell the story.

### Player social verbs (like RDR2)

| verb | button idea | effect |
|---|---|---|
| **Namaskara** (greet) | short press | NPC greets back by Dharma band; may give a rumour |
| **Taunt** (antagonise) | short press, other button | NPC answers; a second taunt may start a fist fight; guards dislike it |
| **Calm** (defuse) | same as greet while someone is angry | `vak` check; stops a fight; can stop a witness from running |
| **Ask for news** | hold | gives a rumour ("?" on the map) |
| **Offer help** | hold near someone in trouble | starts a random event |

The weapon must be put away for Namaskara and Ask for news (RDR2 rule).

## B13. NPC daily life and the living world

**[DESIGN]** Each NPC type has a day plan in blocks. Times use the sun (the game clock is 24 hours; a game day is 48 real minutes).

| type | before dawn | morning | midday | afternoon | evening | night |
|---|---|---|---|---|---|---|
| farmer | wake, milk cows | fields | eat in the shade | fields | home, fire | sleep |
| potter / smith | wake | work at the wheel or forge | eat | work | sell at the market | sleep |
| town guard | (shift A) gate | gate | change of shift | (shift B) walls | walls, torches | (shift C) gate |
| household priest | **fire offering at dawn** | teach pupils | eat | teach | **fire offering at dusk** | sleep |
| merchant | open stall | sell | sell | sell | count, sura house | sleep |
| herdsman | drive herd out | pasture | pasture | pasture | drive herd in | night watch at the pens |
| washerman | river | river | dry cloth | deliver | home | sleep |
| student at the school | serve the teacher | training | eat | training | serve | sleep |

**[EPIC]/[GUESS]** The fire offering at dawn and dusk (*agnihotra*) is a known Vedic rite (from memory, to be checked).

**Simulation detail by distance** **[DESIGN]**:

| range | what runs |
|---|---|
| near (0-150 m) | full AI: walking, talking, reacting, speech banks |
| middle (150-600 m) | simple walking on paths, no speech |
| far | only numbers: how many people are where, by time of day; they appear at the edge of the near ring in the right place |

**World state per chapter** **[DESIGN]**: the city changes with the story. Banners for the display of arms (ch2), the Indra pole festival, building work at Indraprastha (ch6-7), silence after the dice (ch10), soldiers in every street (ch13), mourning and smoke from pyres after the war (ch17-18). Ambient `chapter_news` lines change at the same time.

## B14. Mission scripting: the runner

This is what a programmer builds. **[DESIGN]**, based on the Rockstar pattern in A14.

### Parts

| part | job |
|---|---|
| **Mission database** | loads every `game/missions/*.json`, checks it against the schema at load time |
| **Trigger manager** | every second, for each mission that is not passed: check `availability` (conditions, hours, king's men level); show or hide its blip; wait for the `trigger` |
| **Mission runner** | runs **one** mission at a time (like `$onmission`): stages, objectives, fail checks, dialogue |
| **Cleanup list** | every entity the mission spawns is added; removed at the end unless listed in `cleanup.keep` |
| **Checkpoint store** | at each checkpoint stage, saves player state, inventory, flags and counters |
| **Event bus** | the world sends events (`npc_hurt`, `item_picked`, `area_entered`, `dialogue_finished`, `minigame_result`); objectives listen |
| **Condition evaluator** | one function that answers any `condition` object (`all`, `any`, `not`, `flag`, `timer_expired`, …) |
| **Action executor** | one function per `action.do` value |

### The state machine

```
IDLE --trigger--> STARTING --(fade, clear area, apply loadout)--> STAGE(start_stage)

STAGE(s):
  on enter: if s.checkpoint: save checkpoint
            run s.on_enter actions
  every frame:
     for f in global_fail + s.fail:
         if eval(f.when):
             if f.warn_first and not warned[f]: show warning, start warn timer
             elif warn timer over or no warning: -> FAILED(f.reason)
     update objectives from events
     if objectives complete (s.complete_when = all/any of the non-optional ones):
         run s.on_exit actions
         target = s.next (string) or first branch whose 'if' is true
         if target == "pass": -> PASSED
         elif target == "fail": -> FAILED
         else: -> STAGE(target)

FAILED(reason): show reason; count fails at this checkpoint
     options: Retry (load checkpoint -> STAGE(checkpoint stage))
              Skip (if fails >= retry.skip_after_fails and skip allowed: -> next stage)
              Quit (-> CLEANUP, mission stays available)

PASSED: check medals; pick first outcome whose 'when' is true;
        give rewards + outcome rewards; run outcome actions;
        mark passed; apply unlocks -> CLEANUP

CLEANUP: despawn everything in the cleanup list except cleanup.keep;
         stop timers; restore normal world rules -> IDLE
```

### Objective rules

Both runners (the C# `MissionRunner` and the preview's `preview/src/game/mission.js`) follow this table; `engine-tests/Missions/ObjectiveRulesTests.cs` checks the C# side.

| type | done when |
|---|---|
| `go_to` | player inside `radius_m` of `location` |
| `talk_to` | player used Namaskara on `target` in range |
| `follow` / `escort` | target reached its end point: the `location` (within `radius_m`, default 8 m), or, with no location, the end of its route: the place of its `walk_to` task in the mission, or `NpcArrived` for it. A follow with no location, no `walk_to` task for its target and no chase is a load error. Too far (`max_distance_m`, `leash_m`, `max_gap_m`, `keep_within_m`, `max_m`, `lose_distance_m`, the band max of `keep_between_m` or `keep_distance_m` as `[min, max]`) for `lost_after_s` (default 10 s): sets `lost_flag` (escort: also `fail_flag`), else fails. Too close (`min_distance_m`, `min_gap_m`, `min_m`, `keep_distance_m` as a number, the band min of `keep_between_m` or `keep_distance_m`) adds 1 to `too_close_counter` / `slack_counter` |
| `follow` / `escort` chase | `params.catch_m` (or `chase` / `catch` = true; default 3 m): done when the player is within `catch_m` of the target. The target reaching `location` is its escape: sets the lost flag, else fails |
| `deliver` | player in range of `location` while holding `target` item |
| `collect` | picked up `count` of `target` |
| `defeat` | `count` of the `target` group are down or fled |
| `defend` / `survive` | the timer ran out and the target or player is alive. A stay radius (`stay_in_radius_m`, or `stay_in_radius` = true for 5 m) around the location (wait: where the player stood) is a post: time only counts there, and being away sets `moved_flag` / `fail_flag` (with `left_after_s`: only after so many seconds away in one go; needed where leaving fails the stage) |
| `race` | crossed the finish line. Place 1 sets `win_flag`, else `lost_flag` / `lose_flag`; `place_flag` gets the place. `params.place`: finishing behind it sets the lost flag, else the stage's first fail flag, else fails. `lead_flag` {flag, meters}: won that far ahead |
| `hit_targets` | `count` hits; with a minigame the round must be over, or every arrow (`arrows`, else `max_shots`) hit. A round that ends with fewer hits than `count` fails (retry gives a new round), so `arrows` must be at least `count` |
| `reach_unseen` | reached the place unseen (see "Unseen" below) |
| `wait` | time passed (and `until_timer`, `switch_to`, `game_days` if given: the days pass by themselves, one each 2 s, after the goals before it); with a stay radius, only time at the post counts |
| `choose` | a choice was made (in a `choice` conversation, or among `approaches`) |
| `minigame` | the minigame reported success (sets `success_flag` / `win_flag`, adds 1 to `win_counter`). A loss with `lost_flag` / `lose_flag` sets it and counts as done; without one it fails. The score is added to `wins_counter`, `count_good_in`, `count_falls_won_in`, `count_hits_in` |
| `drive_chariot` | reached the place by chariot; or, with `params.chase` (a thing) and `catch_m`, came within `catch_m` of it on a vehicle |
| `recite` | the spoken-message minigame passed; each wrong word adds 1 to the counter named in `params.mistakes_counter` |
| `watch_cutscene` | the conversation `target` finished |

Rules for every type:

- **All objectives of a stage are open at once.** A `choose` or `watch_cutscene` starts its conversation when the stage begins (it waits only for its speaker to be within 25 m, or, with an `npc_` target, for the player to talk to that person), and a `recite` or `race` asks for its minigame at once. A talk or a choice that must come after a chase, a walk or a count goes in the next stage; the HUD shows the first open objective. A `then` conversation after a choice that should be seen before the mission ends gets its own stage with a `watch_cutscene` (branch on the choice's flag).

- **`done_flag` / `found_flag`**: set to true when the objective is done.
- **World incidents**: a world system reports what happened to an objective with `ObjectiveIncident {objectiveId, param, amount, value}`. A param with "flag" in its name sets the flag it names (to `value`, default true); any other param adds `amount` (default 1) to the counter it names. The param may also be an object with the name in `flag` / `counter`. This is how `jolt_counter`, `spill_flag`, `weapon_drawn_flag`, `sets_flag_on_fail` and the like are written.
- **Tallies: what medals and fails count** (`preview/src/game/tallies.js`). For a new mission:
  1. Give the objective a param from the table `TALLIES` with your counter's or flag's name, e.g. `"jolt_counter": "jolts"` (also `hurt_counter`, `noise_counter`, `rule_counter`, `left_flag` with `left_m`, `late_flag` with `late_after_s`). The game then counts it, tells the player in a word ("A jolt!") and puts the count back at a retry. A name that nothing tells leaves its medal always or never won: `tests/test_medals_true.py` refuses it.
  2. Test that name in the medal (`not` + `counter_at_least`). The text says what is counted, in 9 English words at most.
  3. A timed medal has a round time: 5 or 10 s steps up to two minutes, then half minutes. The clock (`start_timer` or `late_after_s`), the English and the Hindi text say the same, and it is shorter than the mission's own time limit. `late_after_s` runs from the moment its goal has its turn (the goals before it are done), and not while a scene is told; where the medal means the whole stage, add `"late_whole": true`.
  4. A count that ends the mission (`counter_at_least` in `fail` or `global_fail`) needs a hint or goal that says so before, and its own line in `fail_tips`. At the last but one the player reads "One more and it is over!" by itself; no `warn_first` is needed (a count never goes down, so it would come too late).
  5. Set such a limit well above the medal's, for a thumb on a phone: 12 to 15 knocks of a chariot, 5 people hurt or shoved.
- **`obj_` targets**: an `obj_x` id is first the entity the mission spawned as `obj_x`; if there is none, the one spawned as `x`, or with model `x`; else a world group named `obj_x`.
- **Unseen**: `reach_unseen` always; `follow` / `escort` with a seen or half-seen flag, `watchers`, `patrols`, `detect_meter_s` or `stay_hidden`; any other type with `watchers`, `patrols`, `detect_meter_s`, `stay_hidden` or a seen flag. Watchers: `params.watchers`, else `params.patrols`, else (follow) the target, else anyone. A full detect meter sets `seen_flag` / `detect_flag` / (reach_unseen, follow) `fail_flag`, else the stage's first fail flag; with none of these it adds 1 to the counter of the stage's first `counter_at_least` fail (sightings, not frames); `count_spotted_in` counts sightings too. Seen with nothing to set, the objective fails. A partly filled meter sets `half_seen_flag` / `half_flag` / `glance_flag`, else `<first part of the seen flag>.half_seen`.

### What a mission file can ask of a scene (params of any objective)

`after` and the wait rules are in both runtimes; the rest is shown by the preview (`preview/src/game/`), the C# rules do not need it: a mission is won the same way without it.

| Param | What the player gets |
|---|---|
| `after`: an objective of the same stage | It begins only when that one is done |
| `cut_to_m`, `settle_s`, `start_at`: a place | A long road goes dark after `settle_s` and goes on `cut_to_m` before its end; or the scene starts at that place |
| `during`: true, or seconds (`watch_cutscene`, `choose`) | A talk on the way or while he stands guard. Without it a talk waits until every goal written before it is done, also where `on_enter` names it. With it the talk begins some way into the ride (25 m or 20 s; 4 s when he stands; or that many seconds). With a person as `target`: when he comes by him. A talk with a place (`at`) begins there and waits for nothing |
| `passenger`: a person, or a list of up to three (any goal on the chariot) | Who stands on the floor of the player's chariot: two at the sides, the third behind them. He steps up when he is within 4.5 m, and steps down for a scene, a fight or when the player gets off (`preview/src/game/aboard.js`) |
| `head_start_m`, `lose_distance_m` (a chase) | How far ahead the runner is, and when he is lost |
| `looks_back_s`, `lead_m` (a follow) | He looks back every so many seconds: stand still |
| `comes_and_goes`: { who, at, away_m, gone_s, stay_s }, `sight_m` | A watcher comes, looks round and goes again |
| `carry_to`: a place or a spawned thing (`collect`) | One thing at a time in his arms; `walk_only`: running makes it slip; more than 80 m from the pile to the place: nothing is carried, it counts when picked up |
| `trail_to`, `trail_from`, `short_m`, `trail_look` (`collect`) | The things lie in a line, as a trail to follow `trail_way` (a list of `[x, y]` in km): the corners of the streets between the two, for a cart's trail through a town. |
| `apart_m`, `apart_to`, `apart_from`, `apart_at`, `apart_look`, `apart_done` (`collect`) | The things of one goal stand apart, `apart_m` metres from one to the next: on the way to a place (`apart_to`, or `[x, y]` in km), or in a ring round it; or one at each place of the list `apart_at`. The mark goes from one to the next. `apart_look` is what one looks like, `apart_done` what stands there when he has done it (`preview/src/game/apart.js`) |
| `spot_by`, `see_m` (`collect`) | Seen in passing, not picked up |
| `activity` with a place (`wait`) | Work with a bar; it goes on only there and only while he stands still |
| `press`: { who, n, limit, lost_flag } (`defend`, `survive`) | People push forward; he stands in their way. `count_in`: each who gets through counts there (a medal, a fail). `at`: whom or what they go for, else the goal's target or place. `from`: a place, they come from its side only. `from_m`: how far off they begin (13). `own`: `who` is somebody of the mission who is there already, he tries again from another side. `words`: gate, lamps, nets. Nobody sets out before the player is there |
| `attackers`: an id, `waves`: 2, 3 (`defend`, `survive`) | Who attacks while the goal lasts, also if the mission gave him no task. Whoever stands far off is brought to 60 to 90 m and comes by himself. Men: as one falls the next comes, three at the most. Elephants: so many charges, and the goal is done in the preview when the last one has turned; the C# rules wait for the clock (a few seconds more, the same result) |
| `each_once`, `then_task`, `verb` (`talk_to` with a `count`) | Each person counts once; what he does from then on (the sleeper who was woken: `follow_player`); the word on the button (wake, help_up, pour ...) |
| `stampede`: { who, model, n } | A crowd, or deer, run across his way |
| `shadow`: { who, gap_m, lose_m, seen_flag } | Somebody walks behind him and must be lost |
| `calm_animals` or `horses_spook`: [ids] | A beast shies: a moment in the ring calms it (`spook_flag`, `bolt_flag`) |
| `sparks`: { limit, around_m, lost_flag } | Fires to beat out, each in its ring |
| `falling_branches`: { at, within_m, every_s } | A red ring, then burning wood falls |
| `drums`: { at, by } (`wait`), `rope`: { from, to } (`wait`), `vigil`: true (with `game_days`) | The Captive Kings (captive_kings.js): three great drums lean and fall one after another as the time of the goal goes, `by` pushes beside him (`stand`: they only stand there); down a slope on a rope, as far as the goal is done; the days go over the sky |
| `cells`: { at, locks: { prop: [cell, who] }, open, sit }, `lift`: { at, cell, who, lost_flag, low_flag } (`wait`) | The doors of the prison: a lock that is taken off opens its door and who sits behind it comes out; the broken door is held up with the thumb (hold, let go, stay in the gold) while `who` crawls out |
| `volley`: { from, every_s, n } | Arrows out of the dark: a ring on the ground, a good second later the arrow |
| `start_face`, `start_car` (with `start_at`), `banner`: { ..., plain, hp_hard } | He looks to this place when he is set down (else north), and the chariot he came on stands where the mission stands this one, he is off it; a champion with a health of his own, on Hard another, and no banner of a house on his back |
| `fire_front`: { model, speed, behind_m } | A line of fire comes after him |
| `tow`: a boat, `boat_ride`: { boat, with, load, logs, burning } | He pulls the boat along the bank; he rows it himself, round floating trunks. `with`: who sits in it, each a person of his own (up to four). `load`: { kind: pots or goats, count, from }, `from`: what stood on the bank and is now aboard. What the goal says must be in the boat (test_boat_loads) |

A line of a cutscene can show a thing or a person: `view` (an id or a place), `view_m`, `acts`: [{ id, act, target }]. Big things to spawn: `lac_house_new`, `lac_house_burning`, `lac_house_ashes`, `wood_on_fire_70` (metres), `drupada_device_turning`, `drupada_device_hit`.

### Why data files

- Writers and designers can add missions without touching code.
- **Every mission is one file**, so many people (or many AI agents) can write missions at the same time without conflicts.
- A checker can run in GitHub Actions: validate every mission against the schema, then check that every `next`, `start_stage`, `conversation` and `then` points to something that exists. (Suggestion only: no workflow was changed for this document.)

How to check a mission on your own computer (needs `pip install jsonschema`):

```bash
python -c "import json,sys,jsonschema;s=json.load(open('game/schema/mission.schema.json'));[jsonschema.validate(json.load(open(f)),s) for f in sys.argv[1:]];print('ok')" game/missions/*.json
```

## B15. The mission file format (summary)

Full rules are in [`game/schema/mission.schema.json`](../../game/schema/mission.schema.json).

| field | required | what it is |
|---|---|---|
| `schema_version` | yes | always `"1.0"` for now |
| `id` | yes | file name without `.json`. Starts with `chNN_` (story), `side_`, `deed_`, `prep_`, `wan_`, `job_`, `act_` or `re_` |
| `kind` | yes | `story`, `deed`, `prep`, `wanderer`, `job`, `activity`, `random_event` |
| `title`, `summary` | title yes | text object: `{"key": "...", "en": "...", "hi": "..."}` |
| `chapter` | no | 1 to 18 |
| `kingdom` | no | org id from the boards: `kuru`, `pandava`, `panchala`, `vrishni`, `magadha`, `gandhara`, `matsya`, `trigarta`, `forest`, `city` |
| `giver` | yes | NPC, office (ratnin), place, blip (icon, letter, colour) |
| `availability` | no | conditions, hours, repeatable, cooldown, max king's men level |
| `trigger` | yes | how it starts |
| `player` | no | who you play, outfit (wardrobe styles from `pipeline/wardrobe.py` and `extras.py`), loadout, companions to switch to |
| `approaches`, `crew` | no | for deeds and some jobs |
| `start_stage`, `stages` | yes | the state machine |
| `global_fail` | no | fail checks in every stage |
| `retry` | no | checkpoint or start; skip after N fails; death rule |
| `kings_men` | no | allowed or not, highest level |
| `dialogue` | no | conversations with lines and choices |
| `medals` | no | extra goals |
| `rewards`, `outcomes` | rewards yes | nishka, krishnala, cattle, grain, XP, Dharma, standing, skill XP, items, unlocks, flags; different endings |
| `cleanup` | no | what stays in the world |
| `sources` | no | fact / guess / design notes with links |

**Id rules:** `npc_…`, `loc_…`, `item_…` ids; local ids (stages, objectives, timers, counters) are lower case. `pass` and `fail` are reserved words for `next`.

**Unlock strings:** `mission:<id>`, `job:<id>`, `area:<id>`, `activity:<id>`, `property:<id>`, `outfit:<id>`.

### The two examples

**`ch01_school_of_arms`** — chapter 1, Kuru court, giver "A" (the armoury master). Stages: intro cutscene → carry the bows → put up the wooden bird **without the princes seeing** (stealth lesson) → the teacher's test (cutscene: Arjuna sees only the bird, then only its head) → gather 12 spent arrows in 150 s → first five shots with Kripa → report, and a choice: sell gossip to a Kaurava retainer or refuse. Shows: checkpoints, a timer fail, a stealth fail, a leave-the-area warning, global fail for hurting the teachers or princes, medals, outcomes that change standing, and unlocks for the city and first jobs.

**`side_courier_palace`** — a repeatable *palagala* job for the chamberlain's office. Learn a spoken message (memory minigame) → choose the king's road or the forest track (branch) → robbers on the forest track (optional fight) → a grain merchant offers 3 nishka to change "twenty boats" to "ten" (Dharma choice; a third answer needs `vak` 20) → say the message to the head boatman word for word → bring the answer back before the gate closes. Shows: approaches, branches, a repeatable job with a cooldown, a mistakes counter that fails the mission at 3, king's men limit with a warning, "wake at healer" on death, and an outcome that sends a runner later if the player lied.

## B16. Open questions

1. Engine: Unreal, Godot or Unity? The runner design works for all three; the JSON stays the same.
2. Do we keep the elephant in the king's men level 5, given the doubt about war elephants this early?
3. How long is a game day? We propose 48 real minutes. In GTA V one game minute is 2 real seconds, so a game day is 48 real minutes (several guides agree; not stated by Rockstar). [Expert Beacon](https://expertbeacon.com/how-long-is-day-and-night-in-gta/), [Sportskeeda](https://sportskeeda.com/gta/how-long-day-gta-online-a-deep-dive-los-santos-day-night-cycle)
4. The Pandava/Kaurava split from chapter 10 doubles the mission writing for chapters 11-17. Is that affordable, or should the split only change givers and a few missions?
5. Who voices the hero, and in which languages first?
6. The real weight ratio of nishka to krishnala is unknown; our 1:100 is only for play.
7. Should Dharma show as a number, or only as the wheel band (RDR2 shows only a bar)?

---

## Sources

### Rockstar games

- [The Jewel Store Job — gtabase (loud approach)](https://www.gtabase.com/grand-theft-auto-v/missions/the-jewel-store-job-loud-approach)
- [The Jewel Store Job — gtabase (smart approach)](https://gtabase.com/grand-theft-auto-v/missions/the-jewel-store-job-smart-approach)
- [Casing the Jewel Store — GTA Fandom wiki](https://gta.fandom.com/wiki/Casing_the_Jewel_Store)
- [Jewel Store Job loud gold medal walkthrough — PowerPyx](https://www.powerpyx.com/gta-v-the-jewel-store-job-loud-approach-gold-medal-walkthrough/)
- [Strangers and Freaks — gta.wiki](https://gta.wiki/wiki/Strangers_and_Freaks)
- [Random events — gtabase](https://gtabase.com/grand-theft-auto-v/side-missions/random-events)
- [GTA V random events map — Gamepressure](https://www.gamepressure.com/gtav/random-events/z154ec)
- [Wanted Level in GTA V — gta.wiki](https://gta.wiki/wiki/Wanted_Level_in_GTA_V)
- [GTA V Wanted Level — orcz](https://orcz.com/GTA_V:_Wanted_Level)
- [GTA 6 wanted level — games.gg](https://games.gg/grand-theft-auto-vi/guides/grand-theft-auto-6-wanted-levels-how-to-lose-the-police/)
- [Wanted Level in GTA VI — gta.wiki](https://gta.wiki/w/Wanted_Level_in_GTA_VI)
- [RDR2 honour guide — Newsweek](https://www.newsweek.com/entertainment/video-games/red-dead-2-redemption-rdr2-easy-honor-guide-ranks-rewards-unlocks-bonuses-1206359)
- [RDR2 honour system — Gamepressure](https://www.gamepressure.com/red-dead-redemption-2/honor-system-how-does-it-work/zfb7cc)
- [RDR2 honour guide — GameSpot](https://www.gamespot.com/articles/red-dead-2-guide-to-honor-how-morality-and-the-hon/1100-6462777)
- [How to switch characters in GTA V — Prima Games](https://primagames.com/tips/switch-characters-gta-v)
- [GTA 5's multiple protagonists explained — PC Gamer](https://www.pcgamer.com/uk/gta-5s-multiple-protagonists-explained)
- [GTA San Andreas statistics — gta.wiki](https://gta.wiki/w/Statistics)
- [GTA San Andreas stats explained — gtaintel](https://gtaintel.com/news/san-andreas-cj-stats-explained)
- [GTA V stats and special abilities — gtabase](https://www.gtabase.com/articles/grand-theft-auto-v/gta-5-player-stats-special-abilities-guide)
- [Skills in GTA V — gta.wiki](https://gta.wiki/w/Skills_in_GTA_V)
- [RDR2 interaction system — SegmentNext](https://segmentnext.com/2018/08/30/red-dead-redemption-2-interaction-system/)
- [How RDR2 built on Bully's social interactions — GamesRadar](https://www.gamesradar.com/how-red-dead-redemption-2-built-on-bullys-social-interactions-to-deliver-the-most-fun-you-can-have-in-video-games)
- [Rockstar explains the RDR2 NPC interaction system — Wccftech](https://wccftech.com/rockstar-explains-npc-interaction-rdr2/)
- [Being naughty and nice in RDR2 — Kotaku](https://kotaku.com/being-naughty-and-nice-in-red-dead-redemption-2-1830044669)
- [What RDR2 NPCs do when you are not around — Mein-MMO](https://mein-mmo.de/en/3-npcs-red-dead-redemption-2-einen-tag,286499)
- [Following RDR2 NPCs for a full day — Business Insider](https://businessinsider.nl/red-dead-redemption-2-following-npcs-for-full-day-video-2018-11)
- [RDR2 "80-page scripts" report — Wccftech](https://wccftech.com/rockstar-worked-100-hours-weeks-rdr2/)
- [GTA 6 launch trailer details — ExitLag](https://www.exitlag.com/blog/gta-6-launch-trailer-new-details/)
- [Grand Theft Auto VI — official site, character page "Boobie Ike" (Rockstar Games)](https://www.rockstargames.com/VI/boobie)
- [Grand Theft Auto VI — official site, character page "Cal Hampton" (Rockstar Games)](https://www.rockstargames.com/VI/cal)
- [Grand Theft Auto VI launches to rave reviews — Al Jazeera](https://www.aljazeera.com/news/2026/11/19/grand-theft-auto-vi-launches-to-rave-reviews-after-13-year-wait)
- [GTA 6 review — TechRadar](https://www.techradar.com/gaming/gta-6-review)
- [Grand Theft Auto 6 review — VGC](https://www.videogameschronicle.com/review/grand-theft-auto-6/)
- [GTA 6 review — The Loadout](https://theloadout.com/gta-6-review)
- [GTA 6 gameplay reveal breakdown — PC Gamer](https://www.pcgamer.com/games/grand-theft-auto/gta-6-gameplay-reveal-details-breakdown/)
- [Missions (skip after three fails) — gta.wiki](https://gta.wiki/w/Missions)
- [How to skip missions in GTA 5 — Gurugamer](https://gurugamer.com/pc-console/how-to-skip-missions-in-gta-5-15362)
- [What happens if you skip in GTA — CyberPost](https://cyberpost.co/what-happens-if-you-skip-in-gta/)
- [Closed Bridges (San Andreas) — Grand Theft Wiki](https://www.grandtheftwiki.com/Closed_Bridges) (search extract only; site blocked here)
- [San Andreas earthquake — Grand Theft Wiki](https://www.grandtheftwiki.com/San_Andreas_Earthquake) (search extract only)
- [GTA San Andreas map explained — gtaintel](https://gtaintel.com/news/san-andreas-map-explained)
- [Breaking down GTA V's pedestrian dialogue system — Game Developer](https://gamedeveloper.com/design/breaking-down-gta-v-s-pedestrian-dialogue-system-an-analysis-with-speculative-examples) (search extract only; site blocked here)
- [Grand Theft Auto IV audio Q&A — GamesRadar](https://www.gamesradar.com/grand-theft-auto-iv-audio-qa/2)
- [Dialogues in GTA V — gta.wiki](https://gta.wiki/w/Dialogues_in_GTA_V)
- [Rockstar has a team writing GTA 6 pedestrian dialogue — GamesRadar](https://www.gamesradar.com/games/grand-theft-auto/rockstar-has-a-whole-team-of-gta-6-writers-dedicated-to-pedestrian-dialogue-there-are-no-shortcuts-when-it-comes-to-building-a-world-like-this/)
- [GTA 5 innovations (crash during conversation) — GamesRadar](https://www.gamesradar.com/the-5-most-impressive-yet-subtle-gta-5-innovations-open-world-games-and-beyond-are-only-just-catching-up-to)
- [Lester's Assassinations — gta.wiki](https://gta.wiki/w/Lester's_Assassinations)
- [Playing the stock market — SuperCheats](https://www.supercheats.com/grand-theft-auto-5/wiki/playing-the-stock-market-effectively)
- [GTA 5 businesses — Game8](https://game8.co/games/GTA-5/archives/377491)
- [What to do if no further missions are showing up in GTAV Story Mode — Rockstar Support](https://support.rockstargames.com/articles/2anfBi4NMr3QqtUMeum51b/what-to-do-if-no-further-missions-are-showing-up-in-gtav-story-mode)
- [GTA 5 unlocking order of missions — Gamepressure](https://www.gamepressure.com/gtav/unlocking-missions-order/z35617)
- [How many chapters are in RDR2 — Shacknews](https://shacknews.com/article/108814/how-many-chapters-are-in-red-dead-redemption-2)
- [RDR2 missions list — gtabase](https://www.gtabase.com/red-dead-redemption-2/story-missions)
- [RDR2 storyline quests — Gamepressure](https://www.gamepressure.com/red-dead-redemption-2/all-stroryline-quests/z6b77f)
- [RDR2 bounty and wanted level — GamesRadar](https://www.gamesradar.com/red-dead-redemption-2-bounty-and-wanted-level)
- [RDR2 wanted system — Gamepressure](https://www.gamepressure.com/red-dead-redemption-2/wanted-system/z2b7e4)
- [RDR2's world is full of snitches — GameSpot](https://www.gamespot.com/articles/red-dead-redemption-2s-world-is-full-of-snitches/1100-6462203/)
- [RDR2 cores, health and stats — GameSpot](https://www.gamespot.com/articles/this-is-how-red-dead-redemption-2s-stats-health-an/1100-6462201/)
- [RDR2 health, stamina and Dead Eye cores — Gamepressure](https://www.gamepressure.com/red-dead-redemption-2/health-stamina-and-dead-eye-cores/zeb82b)
- [GTA 5 hobbies and pastimes — gtabase](https://gtabase.com/grand-theft-auto-v/side-missions)
- [GTA 5 100% checklist — gtabase](https://www.gtabase.com/grand-theft-auto-v/guides/gta-5-100-completion-guide-checklist)
- [GTA V gold medals — PowerPyx](https://www.powerpyx.com/gta-v-gold-medals-walkthrough-all-missions/)
- [Mission coding for dummies — GTAForums](https://gtaforums.com/topic/403790-mission-coding-for-dummies/)
- [SCM coding FAQ — GTAForums](https://gtaforums.com/topic/404316-scm-coding-faq/)
- [Mission script corrupts save (trigger script and $onmission) — GTAForums](https://gtaforums.com/topic/1005069-help-mission-script-corrupts-save/)
- [GTA limits (cleanup list, threads) — Sanny Builder docs](https://docs.sannybuilder.com/scm-documentation/gta-limits)
- [Mission Scripting (Overview) — Grand Theft Wiki](https://grandtheftwiki.com/Mission_Scripting_(Overview)) (search extract only)

### Mahabharata and the period

- Our research notes: [`docs/research/story.txt`](../research/story.txt), [`docs/research/society.txt`](../research/society.txt), [`docs/research/geo.txt`](../research/geo.txt) (they list their own sources) and the boards in [`design/gen_boards.py`](../../design/gen_boards.py)
- [Test of aim with the bird target, Adi Parva — Vyasa summary](https://vyasa-alpha.vercel.app/substory/ss_adi_123_test_of_aim_with_bird_target)
- [Adi Parva section 136 (Ganguli) — SriPedia](https://www.ibiblio.org/sripedia/ebooks/mb/m01/m01136.htm) (search extract only)
- [Arjun and the bird's eye test (popular retelling) — The Story Museum](https://storymuseum.org.uk/1001-stories/arjun-and-the-birds-eye-test)
- [Mahabharata Adi Parva chapter 63 (Uparichara Vasu and Indra's pole) — Krishnakosh](https://en.krishnakosh.org/krishna/Mahabharata_Adi_Parva_Chapter_63)
- [The Sacrifices of Rajasuya, Vajapeya and Ashvamedha (study) — wisdomlib](https://www.wisdomlib.org/hinduism/essay/sacrifices-ritualistic-study/d/doc1211272.html) (search extract only; site blocked here)
- [Shalya Parva section 37 (Balarama's pilgrimage) — Mahabharata Online](https://mahabharataonline.com/translation/mahabharata_09037.php)
- [Mahabharata and pilgrimage — University of Arizona SARI](https://sites.arizona.edu/sari/project/mahabharata-and-pilgrimage-brian-k-pennington-spring-2009)
- [Vana Parva section 90 (tirthas) — SriPedia](https://www.ibiblio.org/sripedia/ebooks/mb/m03/m03090.htm) (search extract only)
