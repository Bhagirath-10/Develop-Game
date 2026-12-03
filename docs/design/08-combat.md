# 08 · Combat: how Rockstar does fighting, and how we fight in the world of the Mahabharata

**Game:** RATHAYUGA — Rise of a Maharathi (working title, doc 07)
**Topic:** bow, spear, sword, mace, shield, wrestling, bare hands; lock-on and aim help for phones;
cover and stealth; chariot, horse and elephant fighting; formations (vyuha) and the rules of fair
war on the battle days (chapters 14-16); injury, healing, armour; enemy types and difficulty; the
focus skill *dhyana* (our "Dead Eye").
**Fills:** the "Combat" row of [00-review.md](00-review.md) part 5.1.
**Heroes:** the three heroes of [07-decisions.md](07-decisions.md): the Sainik `p_sainik`, Bhanu
`p_bhanu`, Vasanti `p_vasanti`.
**Engine:** Unity 6, URP (doc 07). Numbers below are game values for programmers. They are first
values to test, not final balance.

## How to read this document

| tag | meaning |
|---|---|
| **[GTA]** | how a Rockstar game (GTA V, RDR2, GTA VI) does it. Fact from a source in the list at the end. |
| **[EPIC]** | from the Mahabharata (or older Vedic texts), usually through our notes in `docs/research/`. |
| **[ARCH]** | archaeology: what was really dug up. |
| **[LATER]** | from a text much later than the epic period (Manu, Arthashastra, Dhanurveda books). |
| **[GUESS]** | a reasonable guess, not proven. |
| **[DESIGN]** | our decision for the game. |
| **(mem)** | from memory of the texts, not checked in this session. Check before the codex quotes it. |
| **(search extract)** | the page could not be opened; only the search result text was read. |

**Note on the sources.** In this session no web page could be opened (the fetch tool could not
reach any host). All Rockstar facts come from **search extracts** only. The search budget also ran
out before GTA V cover and health were searched; those few lines are marked **(mem)**. **GTA VI**
came out on 19 November 2026, but the searches found only **pre-release previews** (the
"Extended Look" gameplay video and reports about it), not reviews of the released game. Check the
GTA VI lines against the real game.

---

## Quick summary

| topic | Rockstar | our game [DESIGN] |
|---|---|---|
| main ranged weapon | guns; RDR2 also has a bow | **the bow** is the hero weapon of the epic |
| slow-time aim | RDR2 Dead Eye, GTA V Michael's special | **dhyana**: slow time, mark targets, vital points |
| aim help | GTA V: 4-5 aim modes; GTA VI: free aim by default, "adhesion" slider | 4 modes; phones default to soft lock; lock-on never picks protected people |
| melee | block, counter, grapple; GTA VI adds parry and dodge | sword, spear, mace, dagger, staff, shield; light/heavy, block, parry, dodge |
| wrestling | RDR2 grapple | **malla-yuddha**: grip, balance and throw |
| stealth | crouch, silent knife and bow kills | crouch, reeds, night; stealth kills and knock-outs; **not allowed on battle days** |
| vehicles | shoot from car or horse | **chariot: driver + archer**, the hero can change places |
| police | wanted stars / witness loop | on battle days: **rules of fair war** instead |
| health | GTA V bar; RDR2 bar + core | *prana* bar + core, wounds (arrow stuck, bleeding, broken bone) |
| difficulty | none in GTA V / RDR2 (aim mode only) | three levels + separate aim help |

---

# Part A — How the Rockstar games do it

## A1. Aim modes and lock-on

**[GTA] GTA V** has these targeting modes (search extract, Sportskeeda, GameSkinny):

| mode | what it does |
|---|---|
| Assisted Aim – Full | full lock-on: the aim jumps to the target. For beginners. |
| Assisted Aim – Partial | soft lock, then the player fine-tunes. |
| Free Aim – Assisted | free reticle with a small "soft lock" pull near targets. |
| Free Aim | no help. For experienced players. |
| Traditional GTA | like assisted aim, plus flick the right stick to jump from target to target. |

- GTA Online puts **Full lock-on players and Free Aim players in different lobbies**, because a
  fight between them is unfair (search extract).
- **RDR2** has an aim-assist strength setting **for mount and vehicle** separately, and a lock-on
  option while on horseback (search extract, ProGameGuides).
- **GTA VI** (previews): **auto-aim is off by default**. Aim "adhesion" (how much the reticle
  sticks to a target) can be set in the options. It is not confirmed that the old full lock-on can
  be switched back on (search extract, finalboss.io, twistedvoxel, BGR).

**Lesson for us:** aim help is a **setting**, not a cheat. Phones need strong help. Keep
online-style fairness in mind if we ever add an online mode (doc 00 says: decide early).

## A2. Dead Eye (RDR2)

**[GTA]** (search extract: Shacknews, Fextralife, rdr2.org, Flexco):

- Press aim, then click the stick: **time slows**.
- **Ranks** add new tricks during the story: first only slow time; then targets are
  **marked automatically** (chapter 1); then the player **paints marks himself** and one trigger
  press fires at all marks (chapter 2); later ranks show **vital organs** (critical spots).
- **Levels** are the links of the Dead Eye ring on the screen: more links = it lasts longer.
  Shacknews lists XP for levels 1-8: 0, 50, 100, 200, 350, 550, 800, 1,100; the last levels need
  special challenges or gear.
- The meter **drains while it is on**. It **refills when you kill**, over time, and with items
  (tonics, tobacco; tobacco costs stamina).
- One guide says crafting, cooking and **free-aim kills** give Dead Eye XP (Gosunoob).

## A3. The bow in RDR2

**[GTA]** (search extract: Gamepur, GTABase, RDR2 fandom wiki):

- One bow, many arrows: **regular, improved, small game, poison, fire, dynamite**.
- **Small game arrows** keep small animal skins perfect.
- **Poison arrows** work on medium and big animals; you **cannot eat** meat killed with poison.
- Fire arrows come in chapter 2; dynamite arrows near the end of chapter 3.
- The bow is **silent**, so it is a stealth weapon and does not scare the horse (GTABase).
- Arrows are crafted from feathers and plants (a recipe needs a regular arrow + a feather + an
  item).

## A4. Melee (hand to hand and blades)

**[GTA] RDR2** (search extract: rdr2.org, Red Bull, GameRevolution):

- **Block**, then hit back two or three times; more than three punches and the enemy blocks and
  counters.
- **Grapple** an enemy who keeps blocking. A **dive** can knock a man down and take his weapon.
- Fists, knife, tomahawk.

**[GTA] GTA VI** (previews, search extract):

- **Blocking and parries**, **directional dodges**.
- **Grab any object** lying around as a weapon.
- Grapple: a pulsing button prompt to break free, a short window to **counter or disarm** (one
  outlet only).
- Combat depends **less on lock-on and enemy dots**.

## A5. Stealth

**[GTA] RDR2** (search extract: Twinfinite, Shacknews):

- Crouch (stick click) to move quietly and keep out of sight lines.
- Get behind a man while crouched; a **prompt** appears; press it for a **silent kill** with
  knife, tomahawk, throwing knives or bow.
- An unarmed stealth attack **knocks out** instead of killing (one forum post, low trust).
- Sleeping men can be killed at once (old tip).

## A6. Cover

**[GTA]** GTA V has a cover button: stick to walls and cars, lean out to shoot, shoot blind
**(mem)**. GTA VI previews: cover "as good as ever", "more fluid" than GTA V (search extract,
Driffle, GamesRadar).

## A7. Health, cores, armour

**[GTA] RDR2** (search extract: Gamepressure, rdr2.org, GameSpot):

- Each of health, stamina and Dead Eye has a **bar** and a **core**. A full core makes the bar
  refill faster; an empty core makes it refill slowly.
- When the health **bar** is empty, damage goes into the **core**. When the core is empty, the
  hero dies.
- **Tonics** refill the bar, or "fortify" it for a time. Food and sleep fill the cores.
- Wrong clothes for hot or cold weather slow the refill.
- **No difficulty setting** in RDR2 (a forum thread asks for mods to make it harder).

**[GTA] GTA V (mem):** health refills by itself only up to half; above that, food or medkits.
Body armour is a second bar on top of health.

## A8. How many weapons you carry

**[GTA]** (search extract):

- **RDR2:** up to **two sidearms and two long guns** on the body; the rest stay on the horse
  (Screen Rant).
- **GTA V:** a weapon wheel with all weapons (no limit).
- **GTA VI** (previews): the reports disagree. Some say **limited loadouts**; one says the same
  eight wheel slots as GTA V, plus slots for fists and binoculars. Jason and Lucia each have their
  own wheel, and **they can pick up weapons of downed enemies** quickly. One report: swap between
  two firearms without the wheel (Driffle, twistedvoxel, finalboss.io).

## A9. Fighting from a horse

**[GTA] RDR2** (search extract: GameSpot, GTABase):

- Rockstar says the fast revolver is good **from horseback**.
- Some horses get **scared by gunshots and loud noise**; a bonded horse is braver. The silent bow
  does not scare the horse.
- Euphoria (physics animation) also works on horses: a rider dragged or trapped under a dead
  horse (doc 01, 1.7).

## A10. Special abilities (GTA V)

**[GTA]** (doc 02 A9, source GTABase): each of the three men has one special:
**Michael** slows time while shooting, **Franklin** slows time while driving, **Trevor** takes less
damage and hits harder. We copy this: one special per hero (C2).

## A11. Lessons

| Rockstar idea | we take it? [DESIGN] |
|---|---|
| aim modes as settings | **yes**, 4 modes (C7) |
| Dead Eye ranks that open during the story | **yes**, *dhyana* ranks 1-5 (C4) |
| arrow kinds for different jobs | **yes**, 10 arrow kinds (C3) |
| block / counter / grapple, GTA VI parry and dodge | **yes** (C5, C6) |
| silent kills from behind | **yes**, but they break fair war on battle days (C8, C12) |
| carry limit (RDR2, GTA VI) | **yes**: the rest stays on the horse or chariot (C5.6) |
| pick up weapons of downed enemies (GTA VI) | **yes**, and arrows can be picked up again (C3.5) |
| bar + core health | **yes** (C13) |
| three heroes, three specials | **yes** (C2) |
| no difficulty setting | **no**: phones and new players need it (C14.4) |

---

# Part B — How fighting looked in the epic and in the period

## B1. Weapons

| weapon | word (Sanskrit) | what the epic says | what archaeology says | note |
|---|---|---|---|---|
| bow | *dhanus*, *chapa*, *karmuka* | **[EPIC]** the bow is the weapon of heroes; chariot archers are the elite (`story.txt` part 4). Arjuna shoots with both hands (*Savyasachi*). | **[ARCH]** iron arrowheads at Atranjikhera, Hastinapura, Jakhera (`society.txt` part 2). Bone arrowheads are common at Painted Grey Ware sites **(mem)**. | No composite horn bows proven in this period **[GUESS]**; we use bamboo and wood bows. |
| arrow | *bana*, *ishu*, *shara* | **[EPIC] (mem)** kinds named in battle books: *naracha* (all-iron), *bhalla* (broad head), *kshurapra* (razor, crescent: cuts bows, banners, heads), *ardhachandra* (half-moon head), *karnin* (barbed). | iron, bone, copper heads **[ARCH]** | **[VEDIC] (mem)** Rigveda 6.75 (the weapons hymn) speaks of an arrow "anointed with poison, with a head of deer horn and a mouth of iron". |
| quiver | *tuna*, *nishanga* | **[VEDIC] (mem)** Rigveda 6.75 calls the quiver "father of many daughters". | — | Chariots carry spare quivers **[EPIC] (mem)**. |
| arm and finger guards | *godha*, *angulitra* | **[EPIC] (mem)** Arjuna puts on iguana-skin guards before the cattle raid (Virata Parva). **[VEDIC] (mem)** the hand guard (*hastaghna*) in Rigveda 6.75. | — | guards against the string. |
| spear, lance, javelin | *shakti*, *prasa*, *tomara*, *shula* | **[EPIC]** used by foot, horse and elephant men; Karna's *shakti* is a divine dart (myth). | **[ARCH]** iron spearheads (`society.txt`) | |
| sword | *khadga*, *asi* | **[EPIC]** Nakula is the sword master (mem); sword and shield fights when chariots break. | **[ARCH] (mem)** copper "antenna" swords of the Copper Hoard culture (earlier, about 2000-1500 BCE); swords at Sinauli (about 1900 BCE). | sword, dagger and axe are real for the period **[HIST]** (`society.txt`). |
| mace | *gada* | **[EPIC]** Bhima and Duryodhana are mace masters, taught by Balarama. **A blow below the navel is forbidden in a mace duel**; Bhima breaks Duryodhana's thighs on day 18 and Balarama is angry (Shalya Parva). | no mace head finds known to us **[GUESS]** | |
| shield | *charma*, *phalaka* | **[EPIC] (mem)** shields "with a hundred moons" (studs) in sword fights. | **[ARCH] (mem)** Sinauli finds were reported with shields. | hide on a wood or cane frame **[GUESS]** |
| axe | *parashu* | **[EPIC]** Parashurama ("Rama with the axe"), Karna's teacher. | **[HIST]** axes real (`society.txt`). | |
| armour | *kavacha*, *varman* | **[EPIC]** warriors put on armour before battle; Karna's armour born with him is myth (told in words only, doc 03 Part 8). | **[HIST]** hide and metal armour (`society.txt`); no armour finds known to us **[GUESS]**. | |
| helmet | *shirastrana*, *shipra* | **[VEDIC/EPIC] (mem)** | **[ARCH] (mem)** a helmet was reported at Sinauli. | |
| divine weapons | *astra*: Brahmastra, Pashupata, Narayanastra, Agneyastra | **[EPIC]** myth | — | **[DESIGN]** never a game weapon (B6). |

## B2. Chariot, horse, elephant

- **[HIST]** two-wheeled **spoked** chariot (`society.txt`). **[EPIC]** a driver (*sarathi*) and a
  warrior (*rathin*); great warriors have 4 horses (Arjuna's white horses) and a banner.
- **[EPIC] (mem)** **wheel guards** (*chakra-raksha*) ride or run beside the chariot (Yudhamanyu
  and Uttamaujas guard Arjuna's wheels).
- **[EPIC]** drivers often **carry a wounded or fainting warrior out of the fight** (very common
  in the battle books, mem). **[EPIC]** Krishna drives Arjuna; Shalya drives Karna on day 17.
- **[EPIC]** Karna's wheel sinks in the earth on day 17; he is killed while he tries to free it.
- **[HIST]** **no stirrups and no built saddles**: a cloth pad only (`story.txt` part 4). So no
  couched-lance charge **[GUESS]**: riders throw javelins, cut down with the sword or shoot.
- **[HIST]** **no scythes** on the wheels; scythed chariots are Persian and much later **(mem)**.
- **[EPIC]** elephants with a mahout and fighters; Bhagadatta and his elephant fall on day 12;
  an elephant named Ashvatthama is killed on day 15 for the false cry (`story.txt`).
  **[HIST]** massed war elephants and cavalry this early are **uncertain** (`society.txt`). Real
  history and the epic differ here; we follow the epic but keep elephants few (doc 02 B6).

## B3. The rules of fair war (Bhishma Parva 1)

**[EPIC]** (`society.txt` part 2, from a search extract of Ganguli, Bhishma Parva section 1):

1. **Equals fight equals:** chariot against chariot, elephant against elephant, horse against
   horse, foot against foot.
2. **Words are answered with words** (not weapons).
3. **Strike only after notice.**
4. Never strike a man who is **unprepared**, **panicked**, **fleeing**, **asking for mercy**,
   **disarmed**, **unarmoured**, or **fighting another man**.
5. Never strike those who **left the ranks**, **charioteers**, **animals**, **weapon carriers**,
   **drummers** or **conch blowers**.
6. Goodwill after the day's fighting (unverified).
7. **[EPIC]** fighting stops at **sunset**, except the night of day 14 (`story.txt`).

**[EPIC] The epic itself shows the rules breaking** as the war goes on. This is the story's moral
fall, and our battle days must show it:

| day | rule broken | who |
|---|---|---|
| 10 | strike only one who fights back | Arjuna shoots Bhishma from behind Shikhandi, whom Bhishma will not fight |
| 13 | equals; not many against one | Abhimanyu killed alone inside the wheel by many |
| 14 | not one engaged with another | Arjuna cuts Bhurishravas' arm while he fights Satyaki **(mem)** |
| 14 | stop at sunset | the night battle by torchlight |
| 15 | not the disarmed | Drona is killed after he lays down his weapons (the false cry) |
| 17 | not the unprepared | Karna is killed while he frees his wheel |
| 18 | not below the navel (mace) | Bhima breaks Duryodhana's thighs |
| night after 18 | not the sleeping | Ashvatthama's night raid (our chapter 17) |

**[LATER]** Manu (7.90, mem) also forbids **barbed, poisoned and fire-tipped** arrows. This is
centuries later than the epic period. **[DESIGN]** we still use it on battle days, and say so in
the codex.

## B4. Formations (vyuha)

**[EPIC]** (`society.txt` part 2 and `story.txt` part 2, from secondary tables; days 4, 8, 10 and
16-18 not known to us; the two notes even disagree on which side used which shape on day 6):

| day | Kaurava | Pandava |
|---|---|---|
| 1 | ? | Vajra (thunderbolt) |
| 2 | Garuda (eagle) | Krauncha (heron) |
| 3 | Garuda | Ardhachandra (half moon) |
| 5 | Makara (sea monster) | Shyena (hawk) |
| 6 | Krauncha *or* Makara | Makara *or* Krauncha |
| 7 | Mandala (circle) | Vajra |
| 9 | Sarvatobhadra (all sides) | ? |
| 11 | Shakata (cart) | Krauncha |
| 12 | Garuda | half circle |
| 13 | **Chakra** (the wheel; Abhimanyu) | ? |
| 14 | Shakata + Chakra/Padma (lotus) + Suchi (needle) guarding Jayadratha | ? |

## B5. Healing in the period

- **[VEDIC]** a physician is a *bhishaj* (`society.txt` part 4). **[VEDIC] (mem)** the
  Atharvaveda has charms with plants for wounds and broken bones (the *laksha* plant, the
  *arundhati* plant).
- **[EPIC] (mem)** Duryodhana sends surgeons to Bhishma on his bed of arrows; Bhishma sends them
  away.
- **[VEDIC] (mem)** a myth: the Ashvins give the warrior woman Vishpala an iron leg (Rigveda 1.116)
  — a codex story, not a game item.
- **[LATER]** Sushruta (surgery, *marma* vital points) is much later. **[DESIGN]** we use the word
  *marma* for the vital points of *dhyana* and say in the codex that the word is later.

## B6. Myth in combat (doc 03 Part 8)

**[DESIGN]**

- **No divine weapons in the player's hands.** Our heroes are ordinary people. Astras of the
  great heroes are shown as **light, sound and the narrator's words** (Sanjaya), seen from far
  away. No flying, no extra arms.
- **No magic armour.** Karna's armour is told, not shown as a power.
- **Krishna** is never a target and never fights the player. The aim system cannot select him
  (C7.4).
- **Children are never harmed.** Children do not appear in fight zones; a stray arrow near a
  child is deflected with no damage (same as doc 02 B7).
- **Forest peoples** (Rakshasa, Naga, Kirata) fight as people, with real weapons (doc 03 Part 8).

---

# Part C — Our design

## C1. Base values

**[DESIGN]** All numbers are first values to test.

| value | number |
|---|---|
| *prana* (health) bar | 100 at start; +5 per 10 points of `bala`, max 150 |
| *bala* (stamina) bar | 100 |
| *dhyana* (focus) bar | 100 (C4) |
| cores (doc 02 B9) | 0-100 each; the bar refills only while its core is above 0 |
| *prana* bar refill | 2 per second after 6 s without damage, up to the core level (core 60 → bar refills to 60) |
| *bala* bar refill | 20 per second after 1 s of rest |
| combat time step | physics 50 Hz; animation events drive hits |
| damage types | **cut**, **pierce**, **blunt**, **fire**, **poison** |
| head hit | ×3 (unarmoured head), ×1.5 with a helmet |
| limb hit | ×0.7, plus a wound chance (C13) |
| fall damage | 0 below 3 m; then 15 per metre |

## C2. The three heroes as fighters

**[DESIGN]** Like GTA V (A10), each hero has one fighting pillar and one special. All three
specials use the same **dhyana** bar.

| hero | pillar | best weapons | special (uses *dhyana*) | weak at |
|---|---|---|---|---|
| **Sainik** `p_sainik` | soldier: bow, all weapons, command of a unit | bow, spear, sword, shield | **Dhyana** — slow time and mark targets (C4). Like Michael and Dead Eye. | stealth (no knock-out special) |
| **Bhanu** `p_bhanu` | driver: chariot and horse, chases | goad and whip, dagger, light bow from the chariot | **Sarathya focus** (the name used in doc 09 C12, doc 11 and `ui.json`; it was called *dhriti*, "steadiness", here before the systems review) — slows time **while driving** (like Franklin): 0.5 time speed, perfect steering; his archer gets ×0.3 sway during it. | heavy melee (mace, wrestling) |
| **Vasanti** `p_vasanti` | stealth and escape at the court | dagger, bare hands (knock-out), thrown stones | **Chhaya** ("shadow") — 0.4 time speed; shows every enemy's sight cone and hearing ring for 8 s; knock-outs take 1.2 s instead of 1.8 s. | open fights, bows above the light bow |

- All heroes **can** use all weapons; the skill numbers (doc 02 B9) make the difference.
- Start skills **[DESIGN]**: Sainik `dhanus` 10, `shakti` 10; Bhanu `ratha` 25, `ashva` 20; Vasanti
  `gudha` 25, `malla` 10.
- **Story locks** (doc 03 2.3): battle days are played by the Sainik or Bhanu only; Vasanti is at
  the court in Hastinapura while Sanjaya tells the war (chapters 14-16).

## C3. The bow

### C3.1 Bows

| item id | bow | draw strength | arrow speed at full draw | needs | price | from |
|---|---|---|---|---|---|---|
| `item_practice_bow` | practice bow (already in ch01) | light | 40 m/s | — | — | ch1 |
| `item_bow_bamboo` | bamboo bow | medium | 55 m/s | — | 8 nishka ("a good bow", doc 02 B8) | ch2 |
| `item_bow_light` | short light bow (chariot, Vasanti, horse) | light | 48 m/s, draws 20% faster | — | 6 nishka | ch3 |
| `item_bow_great` | great bow (tall, heavy wood) | heavy | 65 m/s | `bala` 40 | 25 nishka | ch8 |
| `item_bow_prize` | prize bow of a contest (one of a kind) | heavy | 70 m/s | `dhanus` 60 | contest prize | ch5 |

**[DESIGN]** No horn-and-sinew composite bow until proof is found. Famous named bows (Gandiva,
Vijaya, Pinaka) are never items.

### C3.2 Draw and release

| step | value [DESIGN] |
|---|---|
| take an arrow from the quiver and nock it | 0.6 s (Learner), 0.45 s (Trained), 0.3 s (Master) |
| draw to full | 1.1 s / 0.9 s / 0.7 s |
| draw strength 0-1 | grows with the draw time; release early = weak shot |
| arrow speed | 0.45 × full speed at 0 draw, rising to full speed at draw 1 |
| damage | arrow damage × (0.4 + 0.6 × draw) |
| holding at full draw | free for 2 s; then sway +15% a second and `bala` −6 a second; at `bala` 0 the arrow is let go weakly |
| arrow flight | gravity 9.81 m/s²; speed loss 15% a second (air); arrows point along their flight |
| useful range | 60 m for most shots; maximum about 150-180 m |
| sway (aim wobble), standing | 1.5° Learner, 0.8° Trained, 0.3° Master |
| sway multipliers | crouch ×0.7, walk ×1.6, run (no aim), horse trot ×1.8, horse gallop ×2.5, chariot: C9.4 |
| arm guards (`item_godha`) | draw 10% faster, no string slap (without guards: after 10 shots in 60 s sway ×1.2) |
| two arrows at once | `dhanus` Trained (40, doc 02 B9): 2 arrows, 4° apart, 0.8× damage each |
| both hands | `dhanus` 90: shoot from the left side of cover too, no penalty **[EPIC]** (Savyasachi) |
| noise | release 3 m, hit on a body 6 m (C8) |

### C3.3 Arrow kinds

| item id | arrow | damage | type | special | allowed on battle days? | price for 20 |
|---|---|---|---|---|---|---|
| `item_arrow_blunt` | blunt (training, birds, small game) | 8 | blunt | stuns 1 s; small animals keep their skin (like RDR2 small game) | yes | 10 krishnala |
| `item_arrow_reed` | reed, fire-hardened point | 20 | pierce | cheap; breaks often | yes | 20 krishnala (doc 02 B8) |
| `item_arrow_bone` | bone head | 26 | pierce | — | yes | 40 krishnala |
| `item_arrow_copper` | copper head | 30 | pierce | — | yes | 1 nishka |
| `item_arrow_iron` | iron head (*naracha*) | 38 | pierce | ignores 30% of armour | yes | 2 nishka (doc 02 B8) |
| `item_arrow_bhalla` | broad head (*bhalla*) | 34 | cut | bleed chance 50% (C13); weak against armour (+20% armour) | yes | 3 nishka |
| `item_arrow_kshurapra` | razor crescent (*kshurapra*) | 20 | cut | **cuts** bowstrings (enemy disarmed 4 s), ropes, banners (C12.6) and elephant girths | yes | 4 nishka |
| `item_arrow_karnin` | barbed (*karnin*) | 30 | pierce | stays in the body: needs 2 s to pull out; hunting | **no** (Manu, [LATER]) | 3 nishka |
| `item_arrow_fire` | fire arrow (oil-soaked cloth) [GUESS] | 15 + burn | fire | lights thatch, reeds, tents; scares animals | **no** | 2 nishka |
| `item_arrow_poison` | poison (plant poison) [VEDIC (mem)] | 20 + 3 a second for 10 s | poison | big game; meat cannot be eaten (like RDR2) | **no** | 3 nishka |

- **[DESIGN]** Poison and fire arrows on people in the open world: Dharma −5 a hit.
  Setting fire to a home or a village: a level 5 crime (doc 02 B6).
- **[DESIGN]** On a battle day, a forbidden arrow on a man is a **great rule break** (C12.4).

### C3.4 Quivers

| where | arrows | note |
|---|---|---|
| back quiver (`item_quiver`) | 24 | one arrow kind at a time is "nocked first"; change kind on the wheel |
| hip quiver (`item_quiver_hip`) | 8 | for special arrows (kshurapra, fire) |
| horse | +1 quiver (24) | take arrows: stand beside the horse, 1 s |
| two-horse chariot | 4 quivers (96) | the warrior takes from the rail with no stop |
| four-horse chariot | 6 quivers (144) | |
| arrow carrier (an NPC, or the Sainik on day 17) | refills a chariot: +24 every 20 s while close | **[EPIC]** weapon carriers must not be struck |

### C3.5 Getting arrows back

**[DESIGN]** An arrow that hits stays in the world for 120 s (40 on phones) and can be picked up.

| arrow hit | chance it can be used again |
|---|---|
| flesh (person or animal) | 60% |
| earth, grass | 40% |
| wood | 50% |
| armour, stone, shield | 10% |
| reed arrows | half of the numbers above |

## C4. Dhyana: the focus aim (our Dead Eye)

**[EPIC]** In chapter 1 Drona asks each pupil "what do you see?"; only Arjuna sees **only the eye
of the bird** (doc 02 B4.3). **[DESIGN]** *Dhyana* is that moment as a skill: the world goes quiet,
colours fade, and only targets stay sharp.

### C4.1 How it works

| value | number [DESIGN] |
|---|---|
| start | aim with a bow (or a javelin), press the *dhyana* button |
| time speed | 0.3 (30%); player aim moves at full speed |
| drain | 12 a second while on (full bar = about 8 s) |
| each mark | −5 |
| end | button again, bar empty, or all marked arrows shot |
| refill | sleep (full); a quiet moment at a fire or a tirtha +30; each bow kill +5; a **bow kill in free aim** +8 (like RDR2's free-aim XP); food items +10 to +25 |
| *dhyana* core | same rules as RDR2 cores (A7): bar refills only while the core is above 0 |
| fortify | bathing at a tirtha at dawn: bar does not drain for 10 s (once a day) |
| disabled | while hurt by a fresh wound in the bow arm (C13), during wrestling, while sprinting |

### C4.2 Ranks (open with the story, like RDR2)

| rank | name | what it adds | opens |
|---|---|---|---|
| 1 | *Eka-drishti* (one sight) | slow time only | ch1, the bird test |
| 2 | *Lakshya* (target) | targets are **marked automatically** while the reticle passes over them (max 3) | ch3, the first battle (Kampilya) |
| 3 | *Chihna* (sign) | **mark by hand**: up to 4 marks (6 at `dhanus` 80); release shoots them in order, 0.25 s apart; the hero still needs that many arrows | `dhanus` 40 and ch5 (the svayamvara bow) |
| 4 | *Marma* (vital point) | shows **vital points** on people and animals: a mark on a vital point = ×2.5 damage (×3 on unarmoured) | `dhanus` 60 and ch8 |
| 5 | *Kshura* (razor) | can mark **bowstrings, banners, girth ropes and reins** (needs `item_arrow_kshurapra`); a banner cut lowers the enemy's morale (C14.3) | `dhanus` 80 and ch13 |

**Levels of length** (like the RDR2 ring): the bar grows from 100 to 160 in 6 steps of 10; each
step needs dhyana XP 50, 100, 200, 350, 550, 800 (Shacknews numbers for RDR2, used as a base).
XP: +1 a *dhyana* kill, +1 a free-aim bow kill, +5 an archery contest win.

### C4.3 Dhyana and the rules of fair war

**[DESIGN]** *Dhyana* never auto-marks protected people (C12.4): drivers, drummers, fleeing,
surrendering. The player can mark them by hand (rank 3), and that counts as a rule break.

### C4.4 On a phone

**[DESIGN]** *Dhyana* is easier with a finger: **tap** each target to mark it, then lift the
"draw" thumb to shoot. On PC: hold the right mouse button to aim, then press the *dhyana* key
(default `E`); on a controller: the same as RDR2 (aim, then click the right stick).

## C5. Melee weapons

### C5.1 The controls (same for all melee weapons)

| action | PC | controller | phone | value [DESIGN] |
|---|---|---|---|---|
| light attack | left mouse | R1 / RB | big button | — |
| heavy attack | hold left mouse | R2 / RT | hold big button | wind-up 0.6 s |
| block | right mouse | L1 / LB | shield button | −80% damage; costs `bala` 0.5 × damage |
| parry | block 0-0.2 s before the hit | same | same | attacker staggered 1.0 s; counter window 0.8 s |
| counter | attack in the counter window | same | same | ×1.5 damage; can disarm (C5.5) |
| dodge | `Space` + direction | B / Circle + stick | swipe | 0.35 s; first 0.2 s cannot be hit; `bala` 15 |
| lock-on | middle mouse / `Q` | R3 | auto in melee | C7 |
| kick (break a block) | `F` | Y / Triangle | button | 6 damage, opens a guard 0.6 s |

- **Combos**: up to 3 light hits; after the third the enemy AI may block and counter (like RDR2,
  A4).
- **Heavy attacks break a block** (the defender loses 30 `bala` and is staggered 0.5 s).
- **Out of `bala`**: no heavy attacks, no dodge, block breaks at once.
- **Attack tokens** **[DESIGN]**: only 2 enemies attack the hero at the same moment (Story 1,
  Hard 3); others circle and wait. This keeps fights readable and cheap on phones.

### C5.2 Weapon table

| item id | weapon | skill | damage light / heavy | type | reach | speed (s per light hit) | `bala` light / heavy | special | price |
|---|---|---|---|---|---|---|---|---|---|
| — | fists | `malla` | 4 / 10 | blunt | 0.8 m | 0.45 | 4 / 10 | knock-out (C6.3) | — |
| `item_dagger` | dagger | `khadga` | 14 / 24 | cut | 0.9 m | 0.4 | 5 / 12 | stealth kill (C8.4); thrown 18 | 2 nishka [DESIGN] |
| `item_staff` | bamboo staff | `shakti` | 8 / 16 | blunt | 1.8 m | 0.6 | 6 / 14 | trips (heavy = knock down); non-lethal; guards carry it (doc 02 B6) | 10 krishnala [DESIGN] |
| `item_sword_copper` | copper sword | `khadga` | 20 / 34 | cut | 1.1 m | 0.55 | 8 / 18 | bleed 20% | 6 nishka (doc 02 B8) |
| `item_sword_iron` | iron sword | `khadga` | 28 / 44 | cut | 1.2 m | 0.55 | 8 / 18 | bleed 30% | 15 nishka (doc 02 B8) |
| `item_spear` | spear (*shakti*) | `shakti` | 26 / 38 | pierce | 2.4 m | 0.7 | 9 / 20 | heavy = sweep that trips; keeps foes at range | 15 nishka (doc 02 B8) |
| `item_javelin` | javelin (*tomara*), 3 carried | `shakti` | 35 thrown | pierce | 25 m throw | 1.0 throw | 12 | from horse and elephant too | 3 nishka for 3 [DESIGN] |
| `item_mace` | mace (*gada*) | `gada` | 30 / 55 | blunt | 1.3 m | 0.9 | 12 / 26 | breaks blocks; broken-bone chance 20% (heavy); shield damage ×2 | 12 nishka [DESIGN] |
| `item_axe` | axe (*parashu*) | `khadga` | 26 / 46 | cut | 1.0 m | 0.75 | 10 / 22 | ×2 damage to shields, doors, chariot wheels | 5 nishka [DESIGN] |
| `item_goad` | goad and whip (driver's) | `ratha` | 6 / 12 | blunt | 1.5 m | 0.5 | 5 / 10 | Bhanu's weapon on the chariot; drives horses | 1 nishka [DESIGN] |

### C5.3 Skill steps (Learner 0-39, Trained 40-79, Master 80-100, doc 02 B9)

| skill | Trained adds | Master adds |
|---|---|---|
| `khadga` sword | parry window 0.25 s; sword-and-shield combo | spin cut hits all around (2 m); disarm on every counter |
| `shakti` spear | thrown javelins aim-assisted at 35 m | charge thrust (run + heavy) knocks down |
| `gada` mace | heavy wind-up 0.45 s | ground blow: knocks down everyone in 2.5 m |
| `malla` wrestling | grip break faster (C6) | the "lift and throw" finisher |

### C5.4 The mace duel rule

**[EPIC]** In a **mace duel**, a blow below the navel is forbidden. **[DESIGN]** In formal mace
duels (arena bouts, challenge duels) the hero has **high** and **middle** strikes only; a **low
strike** is a separate button combo that costs Dharma −10 and loses the bout at once in the arena.
Outside duels (a brawl with bandits) low strikes are normal.

### C5.5 Disarm and picking up weapons

- A counter has a 35% chance to disarm (Master: 100%). **[DESIGN]**
- Like GTA VI (A8), the hero can **pick up any weapon** a downed or disarmed enemy dropped (hold
  the button 0.5 s).
- **[EPIC]** A disarmed enemy is **protected** on battle days (C12.4).

### C5.6 What the hero carries

**[DESIGN]** Like RDR2 and the GTA VI previews (A8), the body carries little; the rest stays on
the horse or chariot. It follows the slots of doc 01 2.2.

| slot (doc 01) | holds |
|---|---|
| 11 back/gear | 1 bow + back quiver, **or** 1 long weapon (spear or mace) |
| 5 waist | 1 sword or axe + 1 dagger + hip quiver |
| arm | 1 shield (on the back when the bow is used) |
| prop 0 hand | the weapon in use |
| horse | +2 long weapons, +1 quiver, 3 javelins |
| chariot | 6 weapons, 4-6 quivers, 6 javelins, 1 spare bowstring set |

The **weapon wheel** has 8 places (like GTA V) but shows only what the hero carries now.

### C5.7 Shield

| item id | shield | blocks | durability | weight | price |
|---|---|---|---|---|---|
| `item_shield_hide` | hide on cane | front 110°: all arrows; melee −80% | 200 | light | 3 nishka [DESIGN] |
| `item_shield_studded` | hide on wood, metal studs ("hundred moons", [EPIC] mem) | front 120°: all arrows; melee −85% | 400 | medium (sprint −10%) | 12 nishka [DESIGN] |

- A raised shield is **moving cover** (C8.1) against arrows from the front. Walk speed with the
  shield up: 60%.
- Arrows stick in the shield; at 6 stuck arrows, block costs ×1.5 `bala` until they are knocked
  off (button, 1 s).
- No bow while the shield is on the arm (bow needs both hands). Switching takes 0.8 s.

## C6. Malla-yuddha (wrestling) and bare hands

**[EPIC]** Bhima wrestles Jarasandha for about 13 days and kills him; he kills the wrestler Jimuta
at Virata's festival and Kichaka in the dancing hall (`society.txt`, `story.txt`). **[DESIGN]**
Wrestling is a **minigame** (`minigame: wrestling` in the mission schema) and also a part of
open-world fights.

### C6.1 The bout

| part | how it works [DESIGN] |
|---|---|
| grip | both wrestlers fight for grip: press when the ring closes (timing); better timing = stronger grip |
| balance | each wrestler has a balance bar 0-100; pushes and pulls move it; at 0 he falls |
| moves | **push**, **pull**, **trip** (fast, small), **lift** (needs strong grip and `bala` 30), **throw** (after lift) |
| break free | mash / tap the shown button (like the GTA VI grapple prompt) |
| win (arena) | a **throw** that puts the back on the ground, or 3 falls, or out of the ring |
| stamina | each move costs `bala`; wrestlers with low `bala` lose grip |
| no killing in the arena | arena bouts are never lethal (doc 02 board: wrestling bout, 5 nishka) |

### C6.2 Wrestling in a real fight

- Grab an enemy with no weapon ready, or one who blocks too much (like RDR2, A4).
- From a grab: **throw** (knock down 2 s), **shove** into others, **choke-out** (Vasanti, C6.3),
  or **disarm**.
- Enemies can grab the hero too: break free in 1.2 s or take 10 damage a second.
- `malla` Master: lift-and-throw finisher (20 damage + knock down everyone the body hits).

### C6.3 Knock-outs (non-lethal)

| way | time | who |
|---|---|---|
| choke from behind (stealth) | 1.8 s (Vasanti 1.2 s with *chhaya*) | all heroes |
| fists to 0 health | when a man fights with fists, 0 health = knocked out, not dead | all |
| staff heavy to the head | 30% chance | all |
| knocked-out man | wakes after 120 s game time; remembers the hero (C8) | |

**[DESIGN]** Knocking out costs no Dharma; it is the "peaceful way" the Righteous band opens
(doc 02 B7).

## C7. Targeting, lock-on and aim help

### C7.1 Four aim modes

**[DESIGN]** Like GTA V (A1), with the GTA VI idea of an "adhesion" slider.

| our mode | like | bow | melee | default on |
|---|---|---|---|---|
| **Full lock** | GTA V Assisted Full | aim snaps to the best target in a 25° cone up to 40 m; flick to change target | lock on the nearest enemy | **phone** |
| **Soft lock** | GTA V Assisted Partial / Traditional | snaps when aim starts (12° cone, 30 m), then free with adhesion 60% | lock button | **controller** |
| **Free + help** | GTA V Free Aim Assisted, GTA VI | free; adhesion slider 0-100% (default 30%) | lock button | **PC mouse** |
| **Free** | Free Aim | no help | lock button | — |

- **Adhesion** = the reticle slows to (1 − adhesion × 0.6) speed over a target and is pulled 0.5°
  toward its centre each frame.
- **Arrow drop help:** in Full lock and Soft lock the bow aims a little high by itself to hit at
  the locked distance. In Free modes a short **arc line** shows for 0.3 s after release in Learner
  rank only.
- **Settings are separate** for: on foot, on a horse, on a chariot, on an elephant (like RDR2's
  mount and vehicle aim-assist, A1).

### C7.2 Who the lock picks first

**[DESIGN]** Score for each possible target (lower is better):

`score = angle_degrees × 1.0 + distance_m × 0.5 − 15 if he is attacking the hero − 10 if he is the mission target`

### C7.3 Phone controls

**[DESIGN]**

| left thumb | right thumb | top of screen |
|---|---|---|
| move stick; push to the edge = run (auto-sprint option) | **Attack** (big), **Draw/Aim** (hold = draw, lift = release), **Block**, **Dodge** (swipe anywhere right) | weapon wheel, *dhyana*, hero switch, map |

- **Tap to shoot** option: one tap draws to full and releases with Full lock (for players who
  cannot hold).
- **Gyro aim** (tilt the phone) is an option, off by default.
- Buttons can be moved and resized (accessibility).

### C7.4 Protected people and lock-on

**[DESIGN]** The aim system **never** locks on to: Krishna; children; townsfolk who are not
fighting; and on **battle days** anyone protected by the rules of fair war (C12.4). Protected men
show a small **white cloth** mark when the hero aims near them. A phone player can therefore not
break the rules by accident; a free-aim shot at them is the player's own choice.

## C8. Cover and stealth

### C8.1 Cover

**[DESIGN]**

| cover | where | notes |
|---|---|---|
| walls, palisades, ramparts | towns, camps | snap with the cover button |
| carts, chariot bodies | roads, battlefield | a broken chariot is cover |
| tree trunks (over 0.4 m wide), rocks | forest, hills | |
| reeds, tall grass | river banks, Kurukshetra pools | hides, does **not** stop arrows |
| raised shield | anywhere | moving cover (C5.7) |

- **Bow from cover:** stand or kneel and lean out (0.3 s). Behind **low** cover the hero shoots
  kneeling (the bow is held slanted) with sway ×1.2.
- **No blind fire with a bow.** Javelins can be thrown blind (sway ×4).
- Cover takes damage: palisade 300, cart 200, chariot body 400.

### C8.2 Being seen (awareness)

**[DESIGN]** Each enemy has **awareness 0-100** of the hero.

| awareness | state | what he does |
|---|---|---|
| 0-29 | unaware | daily routine |
| 30-59 | suspicious | stops, looks, walks to the noise |
| 60-99 | searching | calls a friend, searches the last known place (like GTA V search, doc 02 A6) |
| 100 | alert | fights; shouts; a watchman blows the conch (doc 02 B6) |

| what changes it | value |
|---|---|
| sight distance, day, hero standing | 40 m (cone 110°) |
| hero crouched | 20 m |
| in tall grass or reeds, crouched | 8 m |
| night | ×0.4; a torch near the hero ×2 |
| fill speed in sight | 40 a second at 5 m, 10 a second at the edge |
| noise rings | crouch-walk 2 m, walk 4 m, run 12 m, sprint 20 m, bow release 3 m, body hit 6 m, sword fight 25 m, conch 300 m |
| a thrown stone | makes a 8 m noise where it lands (distraction) |
| a body found | the finder goes straight to 100 |
| awareness falls | −5 a second when nothing is seen or heard |

### C8.3 Description and memory

A man who saw the hero and lived (also a knocked-out man) remembers his **clothes and weapon**
(doc 02 B6). Changing the upper cloth and turban lowers the chance he knows the hero again.

### C8.4 Stealth kills

**[DESIGN]** Like RDR2 (A5).

| what | value |
|---|---|
| where | behind the target, within 1.5 m, inside a 70° cone at his back |
| prompt | shows when it is possible |
| time | dagger 1.4 s; sword 1.6 s; bare hands = knock-out (C6.3) |
| bow | a full-draw head shot on an unaware man is a stealth kill (no noise ring except 6 m body hit) |
| noise | 2 m |
| bosses and great warriors | cannot be stealth-killed (C15) |

**Dharma [DESIGN]:** stealth kill of an outlaw or raider: 0. Of a guard of a kingdom: a crime
(doc 02 B6, level 5 if seen). **Killing a sleeping man**: Dharma −15 anywhere, because the epic
condemns Ashvatthama's night raid. **On battle days stealth kills are not possible** (the prompt
does not show): it is "striking the unprepared" (C12.4).

## C9. Chariot combat

### C9.1 The crew

| place | who | job |
|---|---|---|
| front | **driver** (*sarathi*) | steers, speed, the goad; keeps the chariot steady for the archer |
| behind | **warrior** (*rathin*) | bow, javelins, spear; can step down to fight |
| beside (optional) | 2 **wheel guards** (*chakra-raksha*) on horse or foot **[EPIC] (mem)** | AI; guard the wheels and horses from foot soldiers |

**Changing places** **[DESIGN]**: the hero can swap from warrior to driver and back with one button
(hold 1 s). The animation takes 1.5 s. Below 15 km/h it is safe; above, a `ratha` check: fail = the
chariot swerves for 1 s. With two heroes on one chariot (a deed: Bhanu drives, the Sainik shoots,
doc 03 2.3) the swap button becomes the **hero switch** instead (GTA V style).

### C9.2 Hero as warrior, AI driver

The hero gives the driver orders (d-pad / number keys / a phone wheel):

| order | driver does |
|---|---|
| **Close in** | drives to 25 m from the target |
| **Keep range** | holds 50-70 m; best for the bow |
| **Circle left / right** | drives a circle around the target at 40 m (steady: sway bonus) |
| **Withdraw** | turns away and leaves the fight (also does this alone if the hero falls below 20% *prana*, like the epic drivers) |
| **Charge through** | only against foot soldiers; scatters them (knocks down, 15 damage) |

### C9.3 Hero as driver, AI warrior

- The driver's **steadiness** (0-100, shown as a small ring) = how smooth the ride is: hard turns,
  bumps, fast speed changes lower it. The AI archer's accuracy = 40% + 0.5 × steadiness %.
- Bhanu's Sarathya focus (C2) keeps steadiness at 100 while it lasts.
- **[DESIGN]** A good driver is worth as much as a good archer. This is the Bhanu pillar.

### C9.4 Shooting from the chariot

| speed | sway for the warrior |
|---|---|
| stopped | ×1.0 |
| up to 15 km/h | ×1.3 |
| 15-30 km/h | ×1.8 |
| over 30 km/h | ×2.6 |
| × driver steadiness | ×(1.5 − steadiness/200), so a perfect driver gives ×1.0 |

- The warrior can shoot all around except **a 60° cone ahead and low**, where the horses and
  driver are.
- The chariot carries 96 or 144 arrows (C3.4).

### C9.5 Damage to the chariot

| part | health | when destroyed |
|---|---|---|
| each horse | 300 | 2 horses: 1 lost = 50% speed, both = stopped; 4 horses: each lost −20% speed |
| each wheel | 150 | the chariot stops and tips; the crew falls off (10 damage) — the Karna moment |
| body | 400 | cover for the crew; no more cover at 0 |
| banner | 50 | cut by a *kshurapra* (C3.3): enemy morale −20 nearby (C14.3) |
| bowstring | — | cut by a *kshurapra*: the warrior needs 4 s to string again (2 s at `dhanus` 60) |
| driver | 100 | the horses run wild for 6 s, then stop |

- **Spare chariot** **[EPIC] (mem)** heroes of the epic change chariots in battle. **[DESIGN]** in
  battle missions a spare chariot of your side comes within 60 s when yours breaks; in the open
  world the hero walks or repairs (doc 02 B8: repair 2-10 nishka).
- **Speeds** (doc 04 B12): 40 km/h on a road, 25 off the road; on the flat Kurukshetra field 30.
  Full driving physics belongs to the vehicles document (not yet written).

## C10. Fighting on a horse

**[DESIGN]** following the period (B2): **no stirrups, a cloth pad**.

| value | number |
|---|---|
| fall chance when hit | heavy blow 30%, light blow 5%, arrow 8% — × (1 − `ashva`/150) |
| fall | 15 damage, 1.5 s on the ground |
| bow from a horse | walk and trot: normal (sway ×1.8 at trot); gallop: only with `ashva` 40, sway ×2.5 (×4 below 40) |
| sword from a horse | cuts down to the left and right; +30% damage at gallop |
| javelin | 3 carried; throw at any speed |
| no couched lance | no lance charge (no stirrups) [GUESS]; overhand spear thrust only (26 damage) |
| horse health | 300 (the vehicles doc gives its own bars) |
| horse fear | loud noise, fire, elephants and dead horses near scare the horse; a scared horse rears (fall check) |
| horse and the rules | **[EPIC]** animals must not be struck; Dharma −3 for a hit on a horse or elephant that is not attacking (C12.4) |

The silent bow does not scare the hero's own horse (like RDR2, A9).

## C11. Fighting with elephants

**[DESIGN]**, kept rare because the history is uncertain (B2).

| value | number |
|---|---|
| crew | 1 mahout + 2 fighters (bow, javelins) (`s_elephant_crew`, doc 03) |
| hero's place | a **fighter** on the elephant (bow and javelins, sway ×1.5, high view); mahout only in a scripted mission |
| elephant health | 3,000; cloth and hide cover: −30% pierce |
| what kills an elephant | many javelins and spears; the hero should not try (C12.4: animals) |
| **panic** 0-100 | fire +40, a heavy wound +10 for each 100 damage, mahout killed +60, conch close +5; −5 a second when calm |
| at panic 100 | the elephant runs wild for 20 s and hits **anyone** within 4 m (both sides), 60 damage; this is the main danger |
| against elephants on foot | get out of the way; cut the girth ropes with a *kshurapra* (3 hits) to drop the fighters; shoot the fighters |
| the mahout | counts as a **driver** under the rules (C12.4) |
| missions | ch15 day 12 (Bhagadatta's elephant), ch15 day 15 (the elephant called Ashvatthama) **[EPIC]** |

## C12. Battle days: formations and the rules of fair war

### C12.1 What a battle day is

**[DESIGN]** (doc 02 B2): one mission a battle day, from the **dawn conch** to the **sunset
conch** (about 25-40 minutes of play, time runs fast between phases). The camp is the hub between
days. On the battlefield there are no king's men; the **rules of fair war** take their place.

| phase | what happens |
|---|---|
| 1. camp at dawn | arm, eat, talk; the captain gives the day's job; the formation shows on the map |
| 2. the array | the hero takes his place in the formation (a **slot**); the great warriors blow their conches |
| 3. the clash | 2-4 objectives from the day (C12.5) |
| 4. the turn | the day's big epic event happens near the hero (seen, never changed) |
| 5. sunset | the conch; fighting stops; carry the wounded; back to camp |

### C12.2 Formations as game data

**[DESIGN]** A formation (vyuha) is a shape made of **sections**. Each section has a leader, a
banner and units; the joints between sections are weak points.

| shape | sections | strong | weak point | in play |
|---|---|---|---|---|
| Vajra (thunderbolt) | 3 prongs + base | breaking through | gaps between prongs | attack |
| Krauncha (heron) | beak, head, 2 wings, body | wide front | the neck | defend a wide line |
| Garuda (eagle) | beak, head, 2 wings, tail | strong centre | wing tips | |
| Ardhachandra (half moon) | 2 horns + centre | wraps around the enemy | thin centre | |
| Makara (sea monster) | jaws, head, body, tail | strong front | the sides | |
| Shyena (hawk) | beak, 2 wings | fast | the beak alone | |
| Mandala (circle) | ring + centre | all-round defence | slow | |
| Sarvatobhadra (good on all sides) | square, 4 faces | no back to attack | the corners | |
| Shakata (cart) | 2 long sides + front | protects a leader inside | the back | |
| Chakra (wheel) | rings, one gate | traps who enters | the gate is closed behind him | day 13 |
| Padma (lotus) | petals in rings | inner rings | — | day 14 |
| Suchi (needle) | long thin column | holds a road | the tip | day 14 |

- **Formation strength** 0-100 for each section. It falls when units die or leave, when the
  banner is cut, when the leader falls. Below 30 the section **breaks** (its men flee: protected,
  C12.4).
- **The hero's slot:** leaving it for more than 30 s (without an order) costs the hero's side
  section −10 and the captain shouts; 90 s = mission failed ("deserted the ranks").

### C12.3 The battle days in chapters 14-16

**[DESIGN]** on top of the [EPIC] table in B4. Shapes for days that our notes do not give are
marked "?" and must be chosen after one full translation is read (doc 00 part 4). The **Sainik**
is on the side he chose in chapter 10; **Bhanu** is always Kaurava.

| ch | day | formations (K / P) | Sainik's job | Bhanu's job | the epic turn the hero sees |
|---|---|---|---|---|---|
| 14 | 1 | ? / Vajra | foot line, spear and shield (first battle) | drives messages; **Karna does not fight days 1-10** [EPIC] | Uttara and Shveta die |
| 14 | 2 | Garuda / Krauncha | archer in a wing | driver for a Kaurava rathin | Bhima against the Kalingas |
| 14 | 3 | Garuda / Ardhachandra | hold the half-moon's horn | as day 2 | |
| 14 | 4 | ? | stretcher bearer (C13.5) | carries the wounded to camp | |
| 14 | 5 | Makara / Shyena | archer | wheel guard (C9.1) | |
| 14 | 6 | Krauncha / Makara (or the reverse) | spearman against horse | | |
| 14 | 7 | Mandala / Vajra | break into the circle | | |
| 14 | 8 | ? | | | Iravan killed |
| 14 | 9 | Sarvatobhadra / ? | defend a corner | | Krishna nearly breaks his vow (shown from far, B6) |
| 14 | 10 | ? | | | Bhishma falls (behind Shikhandi) |
| 15 | 11 | Shakata / Krauncha | guard near Yudhishthira (P) or the seizure attempt (K) | Karna now fights: Bhanu in his division | |
| 15 | 12 | Garuda / half circle | elephant-screen spearman (C11) | | Bhagadatta and his elephant fall |
| 15 | 13 | Chakra / ? | **outside the wheel**: cannot get in (story) | inside the Kaurava ring | Abhimanyu |
| 15 | 14 | Shakata + Padma + Suchi / ? | the day race to Jayadratha; then **torch bearer** at night | | Jayadratha at sunset; the night battle; Ghatotkacha |
| 15 | 15 | ? | hears the false cry pass down the line | | Drona |
| 16 | 16 | ? | | Karna commands | |
| 16 | 17 | ? | **arrow carrier** (doc 02) | near Karna's chariot when the wheel sinks | Karna (Shalya drives) |
| 16 | 18 | ? | searcher at the lake | | Shalya, Shakuni, the mace duel |

### C12.4 The rules of fair war in the game

**[DESIGN]** based on B3. Each protected state is a flag on an NPC; the game checks every hit.

| rule | the hero breaks it when he hits... | type | Dharma |
|---|---|---|---|
| unprepared | a man whose weapon is not ready, or who has not seen the hero (no stealth kills) | great | −10 |
| panicked or fleeing | a man running away (morale broken) | great | −10 |
| asking for mercy | a man who kneels with his weapon down | great | −10 |
| disarmed | a man with no weapon | great | −10 |
| fighting another | a man in a duel with someone else (no "ganging up") | great | −10 |
| left the ranks | wounded men walking back, stretcher bearers | great | −10 |
| charioteers | any driver, any mahout | great | −10 |
| weapon carriers, drummers, conch blowers | `s_drummer`, arrow carriers | great | −10 |
| forbidden arrows | poison, fire, barbed arrows on a man (B3, [LATER]) | great | −10 |
| equals | a chariot warrior shooting foot soldiers who did not attack him; a foot soldier attacking a rathin who did not attack him | small | −3 |
| animals | a horse or elephant that does not attack | small | −3 |
| words with words | attacking a man who is only shouting a challenge | small | −3 |

- **Witnesses:** a break counts only if a man of either side within 40 m sees it, or it is a
  named warrior. **[DESIGN]**
- **Three great breaks in one day** = the captain sends the hero back to camp: **mission failed**
  (doc 02 B6 "breaking many"). The side's standing −5 for each break.
- **Self-defence:** a man who attacks the hero loses his protection for 10 s (except drivers who
  only drive).
- **Spare a man** (walk past a man asking for mercy, or press "spare"): Dharma +3 (doc 02 B7);
  "take captive": he walks to your camp.
- **Mercy states** **[DESIGN]**: an enemy foot soldier at below 20% health asks for mercy with a
  chance of 40% (samshaptakas never: they swore to win or die **[EPIC]**).
- **The rules wear down** **[DESIGN]** following the epic (B3): from **day 13** enemy AI may also
  break small rules; from **day 14 night** also great rules (they will strike a fleeing man). This
  does not change the hero's Dharma costs. The player feels the war get worse.

### C12.5 Objective types for battle days

**[DESIGN]** Proposed additions for the mission schema (to agree with the schema owner; the
schema is not changed by this document):

| objective | meaning | uses |
|---|---|---|
| `hold_slot` | stay in your formation slot until a timer ends | every day |
| `break_section` | lower an enemy section's strength below 30 | days 3, 7, 9 |
| `protect` | keep a named NPC alive and in the fight | day 11, day 17 |
| `carry` | take wounded or arrows between two places | days 4, 17 |
| `cut_banner` | cut a banner with a *kshurapra* | Sainik at `dhanus` 80 |

Existing types already fit: `defeat`, `defend`, `survive`, `escort`, `hit_targets`. A condition
`rule_breaks_at_least` (count of great breaks today) would let the mission fail by the rules.

### C12.6 Banners

**[EPIC]** every great warrior has his own banner (doc 03 Part 9.6 lists the known ones).
**[DESIGN]** A banner tells the player **who is near** before he sees the man (a big help on a
crowded field). Cutting a banner: morale −20 for that section (C14.3); a named warrior's banner
cannot be cut by the hero (C15).

### C12.7 How big the battle looks

**[DESIGN]** following the budgets of doc 01 2.6.

| | PC | phone |
|---|---|---|
| fully animated fighters near the hero | 120 | 32 |
| simple-AI fighters (no ragdoll, simple animation) | 400 | 120 |
| far armies | impostor cards (flat pictures that move as blocks) | same |
| arrows in flight as real objects | 200 | 80 |
| far volleys | particle "arrow rain" with damage zones (no single arrows) | same |
| active ragdolls | 20 | 6 |
| dust | screen-space dust per section, thick near chariots | half density |

The real armies are 11 and 7 *akshauhinis* (millions of men, `society.txt`). The game never tries
to show these numbers; the camera stays near the hero and the dust hides the far field.

## C13. Injury, healing and armour

### C13.1 Health and death

- *Prana* bar and core as in C1. At 0 bar, damage goes to the core (like RDR2, A7); at 0 core the
  hero **falls**.
- **Heroes do not die in the story** (doc 03 2.3): a fallen hero in a mission = mission failed
  and checkpoint (doc 02 B11). In free roam: he wakes at the nearest healer or camp, −10% of his
  carried nishka (doc 02 B6 rules for being caught are separate).

### C13.2 Wounds

| wound | comes from | effect | cure |
|---|---|---|---|
| **bleeding** | cut weapons, *bhalla* | −1 *prana* a second (does not stop by itself) | bandage (2 s) |
| **arrow stuck** | pierce arrows (40% of arrow hits stay in) | −10% max *prana* for each stuck arrow | pull out: 1 s, 5 damage, then bleeding 10 s; barbed: 2 s and bleeding always |
| **broken bone** | mace heavy, falls over 6 m, elephant | arm: sway ×2, no heavy attacks, *dhyana* off; leg: no sprint, 70% speed | healer only (splint lasts until healed, 1 game day) |
| **burn** | fire | −2 a second while burning; roll on the ground to stop | herb paste |
| **poison, snake bite** | poison arrows, snakes (doc 03 Part 5) | −3 a second for 10-30 s, blurred view | antidote herbs; a healer |
| **dazed** | head hits, falls | 2 s stagger, blurred view | passes |

- **War scars:** every broken bone or 3 deep cuts in one fight leave a **scar** in the marks slot
  (doc 01 2.2 slot 10). The body tells the story of the war **[DESIGN]**.

### C13.3 Healing items

**[DESIGN]** prices fit doc 02 B8. The item doc will give the final list.

| item id | item | effect | price |
|---|---|---|---|
| `item_bandage` | cloth strip | stops bleeding | 2 krishnala |
| `item_herb_paste` | herb paste (plants of the Atharvaveda kind, [VEDIC] mem) | +30 *prana* over 10 s; cures burns | 10 krishnala |
| `item_ghee_honey` | ghee and honey dressing [GUESS] | +50 *prana*, +20 core | 20 krishnala |
| `item_antidote` | antidote root | ends poison | 30 krishnala |
| meal (doc 02 B8) | food | +core | 5 krishnala |
| healer (*bhishaj*) in a town, camp or ashrama | full *prana* and core; sets broken bones | 1 nishka (Upright band: free at an ashrama, doc 02 B7) |
| sleep | full bars; broken bones heal after 1 night with a splint | — |

### C13.4 Armour

**[DESIGN]** Armour is slot 9 of doc 01 (kavacha and helmet). Numbers are damage taken away.

| item id | armour | cut | pierce | blunt | weight effect | durability | price | basis |
|---|---|---|---|---|---|---|---|---|
| — | none | 0% | 0% | 0% | — | — | — | |
| `item_armour_quilt` | quilted cloth | 20% | 15% | 15% | none | 150 | 4 nishka | [GUESS] |
| `item_armour_hide` | hide armour | 30% | 25% | 10% | `bala` refill −10%, noise ×1.2 | 250 | 10 nishka (doc 02 B8) | [HIST] hide armour (`society.txt`) |
| `item_armour_plated` | leather with copper or iron plates (*varman*) | 45% | 40% | 15% | `bala` refill −25%, noise ×1.5, no swimming | 400 | 45 nishka | [HIST] metal armour (`society.txt`); form [GUESS] |
| `item_helmet` | helmet (*shirastrana*) | head ×1.5 not ×3 | | | | 150 | 6 nishka | [VEDIC/EPIC] (mem) |
| — | golden armour of great warriors | — | — | — | NPC only | — | — | [EPIC] poetry |

- An *iron* arrow (`item_arrow_iron`) ignores 30% of the armour value.
- Armour loses durability by damage taken; at 0 it gives half value. Repair at a smith: 1
  krishnala per point.
- **[EPIC]** the rules protect the **unarmoured**: on battle days, camp workers and men without
  armour who are not fighting are protected (C12.4, "left the ranks").

### C13.5 Carrying the wounded

**[DESIGN]** A downed friendly NPC in battle can be carried (hold button; walk 60% speed) or put
on a stretcher with a second man (`s_stretcher`). Carrying a wounded man to camp: Dharma +2,
standing +2. This is the Sainik's job on day 4.

## C14. Enemies, AI and difficulty

### C14.1 Enemy types

**[DESIGN]** Numbers are on Normal. Ids from doc 03 Part 4 where they exist.

| type | id | health | armour | weapons | accuracy (bow, at 30 m) | reaction | morale | notes | first ch. |
|---|---|---|---|---|---|---|---|---|---|
| watchman | (town guard) | 60 | none | staff | — | 0.6 s | 50 | king's men level 1 (doc 02 B6) | 1 |
| town guard | (town guard) | 80 | quilt | spear, bow | 35% | 0.5 s | 60 | level 2-3 | 1 |
| bandit (*dasyu*) | — | 70 | none | sword, bow, dagger | 30% | 0.6 s | 40 | flee early | 2 |
| forest clan warrior | `a_rakshasa_clan` | 120 | hide | club, spear | — | 0.5 s | 70 | fights best at night (+20% damage) | 4 |
| foot soldier | `s_padati` | 70 | hide | spear, shield, dagger | — | 0.5 s | 55 | the line; spear wall in formation | 3 |
| foot archer | `s_archer` | 60 | quilt | bow | 40% | 0.5 s | 50 | volleys at 60-120 m | 3 |
| swordsman | `s_swordsman` | 90 | hide | sword, shield | — | 0.4 s | 60 | blocks and parries | 3 |
| horseman | `s_cavalry` | 90 (+horse 300) | hide | lance, sword, javelins | 25% | 0.45 s | 60 | rides past and throws | 3 |
| chariot warrior | `s_rathin` | 150 | plated | bow, javelins, sword | 55% | 0.4 s | 70 | with an AI driver; calls out challenges | 3 |
| elephant crew | `s_elephant_crew` | 80 each (+elephant 3,000) | hide | bow, javelins | 40% | 0.5 s | 65 | C11 | 8 |
| Narayani soldier | `s_narayani` | 80 | quilt | staff, spear, sling [GUESS] | sling 30% | 0.45 s | 75 | Krishna's own army, on the Kaurava side [EPIC] | 13 |
| sworn band | `s_samshaptaka` | 100 | hide | sword, bow | 45% | 0.4 s | **100, never flees, never asks mercy** | [EPIC] vow to kill Arjuna or die | 12 |
| graded warrior (*rathi* / *atirathi*) | named extras `npc_x_` | 300 / 450 | plated + helmet | bow, mace or sword | 65% / 75% | 0.35 s | 85 | "boss" of a section | 13 |
| great warrior (*maharathi*) of the epic | `npc_<roster id>` | C15 | | | | | | not killable by the hero | 14 |
| animals (tiger, boar, bear, wolf, snake, crocodile) | doc 03 Part 5 | 40-600 | — | — | — | — | — | hunting doc | 1 |

### C14.2 AI behaviour (short; the AI document will give the trees)

**[DESIGN]**

- **Archers** keep distance, shoot in **volleys** on the captain's order (every 6 s), pick the
  target with the best score like C7.2, and move to cover when hit.
- **Foot** hold the line; when the line breaks they fight in pairs; **attack tokens** (C5.1).
- **Chariots** circle and shoot (like the "Circle" order of C9.2); they **challenge** chariots of
  equal grade: a shout, then a duel. Other men of both sides leave the two alone (the "equals" and
  "fighting another" rules make this natural).
- **Enemies grade the hero**: once the hero is *rathi* or more (doc 02 B9), enemy *rathins* call
  him out by his name or title.
- **Pick up weapons** (like GTA VI, A8): AI also picks up a dropped weapon if he lost his.

### C14.3 Morale

| event | morale change |
|---|---|
| section leader killed | −30 |
| banner cut | −20 |
| attacked from the side or back | −15 |
| elephant running wild near | −25 |
| a great warrior of his side near (his banner in 80 m) | +15 |
| conch of his side | +10 |
| below 20 | flees (protected by the rules) |

### C14.4 Difficulty

**[DESIGN]** RDR2 has no difficulty setting (A7). We add one, because phones and new players need
it. Aim help (C7) is a separate setting.

| value | **Katha** (story) | **Yoddha** (normal) | **Maharathi** (hard) |
|---|---|---|---|
| enemy damage | ×0.6 | ×1.0 | ×1.4 |
| enemy accuracy | ×0.6 | ×1.0 | ×1.2 |
| attack tokens | 1 | 2 | 3 |
| hero *prana* refill | 4/s, to the full bar | C1 | 1/s |
| parry window | 0.3 s | 0.2 s | 0.15 s |
| *dhyana* drain | 8/s | 12/s | 15/s |
| checkpoint after a fall | at once | normal | normal |
| rules-of-war warnings | a warning **before** a hit on a protected man | the white cloth mark only | no mark |
| trophies / medals | yes | yes | extra medal |

## C15. Great warriors of the epic (fate rules)

**[DESIGN]** The named heroes of the epic (Bhishma, Drona, Karna, Arjuna, Bhima, Abhimanyu...)
die only when and how the epic says (doc 03 Part 3). So:

| rule | detail |
|---|---|
| fate lock | the hero cannot kill a named warrior. When a named warrior falls to 30% health, his driver turns his chariot away (as in the epic, B2); he comes back later. |
| a storm, not a boss | a great warrior on the field is like a 5-star danger in GTA: his **banner** shows on the map; arrows rain around him; foot soldiers near him take heavy losses. The right play is to take cover, follow orders, keep the line. |
| no targeting | lock-on and *dhyana* do not pick named warriors unless the mission says so (for example a scripted moment to cut a banner). |
| Krishna | never targetable, never fights the player (doc 03 Part 8). |
| scripted brushes | some missions let the hero exchange arrows with a named warrior for a short time (e.g. hold him back for 30 s); he always wins or leaves. |
| the war's deaths | seen near the hero (phase 4 of C12.1), shown with respect: no slow-motion gore, the camera turns to faces and banners. |

## C16. Gore and rating

**[DESIGN]** The game shows war as heavy and sad, not as fun gore. No cut-off limbs or heads on
screen (beheadings in the epic are told and cut away). Blood is small spots and dust, darker
with distance. Bodies stay on the battlefield until sunset; after sunset the field of ch18 (doc 04
B8) shows the pyres. This keeps a **PEGI 16 / ESRB Mature** target likely **[GUESS]**; the rating
plan is still open (doc 00 5.1).

## C17. Comparison: GTA V, RDR2, GTA VI and us

| feature | GTA V | RDR2 | GTA VI (previews) | RATHAYUGA [DESIGN] |
|---|---|---|---|---|
| main weapon | guns | guns, bow | guns | **bow** |
| aim help default | soft lock (console) | lock-on with assist | **free aim** with adhesion | full lock on phone, soft lock on controller, free + help on PC |
| slow time | Michael's special | **Dead Eye** with ranks and levels | — (not known) | **dhyana** ranks 1-5 + 3 hero specials |
| ammo kinds | few | many arrow kinds | — | 10 arrow kinds; pick up spent arrows |
| carry limit | none | 2 + 2 | limited (reported) | body slots + horse + chariot |
| melee | simple | block, counter, grapple | block, parry, dodge, grapple counters, objects as weapons | block, parry, counter, dodge, kick, grapple, disarm |
| wrestling | — | grapple | grapple | full **malla** minigame |
| stealth kill | yes | yes, also bow | — | yes; **not on battle days**; −15 on a sleeping man |
| vehicle combat | shoot from car | shoot from horse | shoot from car, switch heroes | **chariot driver + warrior, swap places or switch heroes** |
| mounts | — | horse with fear and bond | — | horse (no stirrups, fall checks), elephant (panic) |
| big battles | — | — | — | **formations**, slots, morale, banners |
| moral rules in fights | — | honour | — | **rules of fair war** with Dharma |
| health | bar + armour bar | bar + core, tonics | — | bar + core + **wounds** and **scars** |
| difficulty | aim mode only | none | aim options | three levels + aim modes |

---

## Open questions

1. **Formations of days 1, 4, 8, 10, 13 (Pandava), 14 (Pandava) and 15-18** are not in our notes,
   and day 6 is uncertain. Read one full translation (Ganguli on Project Gutenberg) before the
   battle missions are written.
2. **Arrow names** (*naracha*, *bhalla*, *kshurapra*, *karnin*), *godha* guards, wheel guards,
   "hundred moons" shields and Rigveda 6.75 are from memory: check before the codex quotes them.
3. **Sling** for the Narayani soldiers (doc 03 roster) is not checked for the period; drop it if no
   source is found.
4. **Elephants:** keep them (epic) or drop them (history uncertain)? This document keeps them
   rare: 2 missions + level 5 of the king's men.
5. **Small rule breaks (−3)** are a new step between 0 and the −10 of doc 02 B7. The lead should
   confirm this change to the Dharma table.
6. **Mission schema:** add `hold_slot`, `break_section`, `protect`, `carry`, `cut_banner` and the
   condition `rule_breaks_at_least`? (C12.5). Not changed here.
7. **Items:** the `item_` ids in this document should go into the coming item catalogue
   (`game/items/`, with a schema) — this document does not add a data file.
8. **GTA VI** facts are from previews; check them against the released game (out 19 November
   2026). GTA V cover and health lines are from memory (search budget ran out).
9. **Online mode:** if one is ever planned, players with Full lock and Free aim must be kept
   apart, as in GTA Online (A1).
10. **Rating** (C16) needs a real age-rating plan.

---

## Sources

All Rockstar sources were read as **search extracts only**; no page could be opened in this session.

### Rockstar games

- [Shacknews: how to upgrade Dead Eye in RDR2 (ranks, levels, XP numbers) (search extract)](https://shacknews.com/article/114815/how-to-upgrade-dead-eye-in-red-dead-redemption-2)
- [Fextralife RDR2 wiki: Dead Eye (painting targets) (search extract)](https://reddeadredemption2.wiki.fextralife.com/Dead-Eye)
- [rdr2.org: Dead Eye (search extract)](https://www.rdr2.org/wiki/dead-eye/)
- [Flexco: tips for Dead Eye (drain and refill) (search extract)](https://services.flexco.com/tag/dead-eye)
- [Gosunoob: Dead Eye upgrade and XP (search extract)](https://gosunoob.com/?p=125344)
- [Sportskeeda: which aim setting is best in GTA Online (search extract)](https://sportskeeda.com/gta/gta-online-which-best-aim-setting)
- [GameSkinny: GTA 5 Online, how to change targeting mode (search extract)](https://www.gameskinny.com/tips/gta-5-online-how-to-change-targeting-mode/)
- [BGR: how to adjust aim assist in GTA 6 (search extract)](https://www.bgr.com/2321914/how-to-adjust-aim-assist-gta-6-guide/)
- [finalboss.io: GTA 6's reported combat changes end the easy lock-on era (search extract)](https://finalboss.io/gta-6s-reported-combat-changes-would-end-gta-vs-easy-lock-on-era)
- [Twisted Voxel: GTA 6 customisable aiming, movement and combat (search extract)](https://twistedvoxel.com/gta-6-gameplay-aiming-movement-weapons/)
- [Driffle: GTA 6 combat system explained (search extract)](https://driffle.com/blog/gta-6-combat-system-explained-weapons-cover-more/)
- [GamesRadar: GTA 6 biggest gameplay changes (search extract)](https://www.gamesradar.com/gta-6-biggest-gameplay-changes-and-new-mechanics/)
- [TechRadar: 16 new GTA 6 details from the Extended Look video (search extract)](https://techradar.com/gaming/ps5/16-new-gta-6-details-we-learned-from-the-big-extended-look-gameplay-video-captured-in-game-on-a-ps5)
- [All Things How: GTA 6 combat, grapples, counters, cover (search extract)](https://allthings.how/gta-6-combat-how-grapples-counters-cover-and-drive-bys-work/)
- [Gamepur: all arrows in RDR2 (search extract)](https://www.gamepur.com/guides/red-dead-redemption-2-how-to-get-arrows)
- [GTABase: RDR2 bow and arrow (search extract)](https://www.gtabase.com/red-dead-redemption-2/weapons/bow-and-arrow)
- [Red Dead wiki (Fandom): weapons in Redemption 2 (search extract)](https://reddead.fandom.com/wiki/Weapons_in_Redemption_2)
- [GTABase: RDR2 combat system guide (horse and noise) (search extract)](https://www.gtabase.com/red-dead-redemption-2/guides/red-dead-redemption-2-guide-combat-system-weapons-dead-eye-and-more)
- [GameSpot: RDR2 gun and weapon features (search extract)](https://www.gamespot.com/articles/red-dead-redemption-2-gun-and-weapon-features-deta/1100-6462502/)
- [Screen Rant: RDR2 weapon equipping limits (search extract)](https://screenrant.com/red-dead-redemption-rdr2-guns-weapons-equipping-bad/)
- [ProGameGuides: RDR2 controls and aim settings (search extract)](https://progameguides.com/red-dead-redemption/red-dead-redemption-2-controls-xbox-and-playstation/)
- [rdr2.org: hand-to-hand combat guide (search extract)](https://rdr2.org/guides/hand-to-hand-combat-guide)
- [Red Bull: RDR2 combat tips (search extract)](https://www.redbull.com/ie-en/red-dead-redemption-2-combat-tips-guide)
- [GameRevolution: RDR2 counter melee move (search extract)](https://www.gamerevolution.com/guides/454139-red-dead-redemption-2-counter-melee-move)
- [Twinfinite: RDR2 combat, melee, stealth, aim (search extract)](https://twinfinite.net/guides/red-dead-redemption-2-combat-melee-stealth-aim/)
- [Shacknews: RDR2 combat guide, weapons, stealth, melee, Dead Eye (search extract)](https://shacknews.com/article/108143/combat-guide-weapons-stealth-melee-and-dead-eye-red-dead-redemption-2)
- [Gamepressure: RDR2 health, stamina and Dead Eye cores (search extract)](https://www.gamepressure.com/red-dead-redemption-2/health-stamina-and-dead-eye-cores/zeb82b)
- [rdr2.org: RDR2 cores guide (search extract)](https://www.rdr2.org/guides/red-dead-redemption-2-cores-guide/)
- [Nexus Mods forum: request to increase RDR2 difficulty (no setting) (search extract)](https://forums.nexusmods.com/topic/8123778-mod-request-increase-difficulty/)
- [GTABase: GTA V player stats and special abilities (via doc 02)](https://www.gtabase.com/articles/grand-theft-auto-v/gta-5-player-stats-special-abilities-guide)
- [TechRadar: Rockstar and Euphoria physics (via doc 01)](https://techradar.com/news/gaming/rockstar-pushes-in-game-physics-envelope-597497)

### Mahabharata, Vedic texts and archaeology

- Our notes: [`docs/research/society.txt`](../research/society.txt) (army, grades, formations, rules of war, weapons and iron finds), [`docs/research/story.txt`](../research/story.txt) (battle days, period rules: no stirrups, no temples, no coins), [`docs/research/geo.txt`](../research/geo.txt).
- [Ganguli, Bhishma Parva section 1: the war covenant (via our notes; host blocked, search extract only)](https://sacred-texts.com/hin/m06/m06001.htm)
- [Ganguli, Udyoga Parva section 166: warrior grades (via our notes; search extract only)](https://sacred-texts.com/hin/m05/m05166.htm)
- [Vyuha formation table (via our notes; host blocked, search extract only)](https://en.wikipedia.org/wiki/Vy%C5%ABha)
- [Stirrup dating (via our notes; host blocked, search extract only)](https://en.wikipedia.org/wiki/Stirrup)
- [The Mahabharata of Krishna-Dwaipayana Vyasa, trans. K. M. Ganguli, on Project Gutenberg (to read in full for the open questions)](https://www.gutenberg.org/ebooks/7965)
- Our design documents: [00-review.md](00-review.md), [01-characters-tech.md](01-characters-tech.md), [02-missions-and-progress.md](02-missions-and-progress.md), [03-character-roster.md](03-character-roster.md), [04-world-map.md](04-world-map.md), [07-decisions.md](07-decisions.md).
