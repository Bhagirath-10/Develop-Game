# 03 · Character roster: who lives in the world of Maharathi

Game: **Maharathi - Path of Dharma** (open world, Mahabharata period, PC + Android + iOS, realistic look).

This document plans **every person and animal** in the game, as big as a Rockstar game:

1. How GTA plans its characters (short).
2. The playable heroes: do we copy the three-hero switching of GTA V? (Yes, with changes.)
3. The story characters of the epic, for all 18 chapters, and our own characters.
4. The ambient people of towns, villages, roads, army and forest (our "peds").
5. The animals.
6. New clothing styles for the character builder.
7. The build order: which 30 characters first.
8. Rules for realism and respect.
9. Open questions.

The machine-readable roster is [`game/characters/roster.json`](../../game/characters/roster.json). It is read by
`pipeline/char_plan.py` and `pipeline/char_build.py` (the character farm, `characters.txt`, `.github/workflows/characters.yml`).

## How to read the tags

| tag | meaning |
|---|---|
| **[EPIC]** | The Mahabharata says it. A source is given (most often a translation, a dictionary of the epic, or our research notes). |
| **[TRAD]** | Later tradition, art or TV, not the old text. We use it only when it helps players recognise a person. |
| **[ARCH] / [HIST]** | Archaeology or history of the period (about 1200-600 BCE, Painted Grey Ware). |
| **[LATER]** | A much later book (for example the Arthashastra), used with care. |
| **[CHECK]** | Seen only in a search extract or remembered: check against the full text before the game ships. |
| **[COMMUNITY]** | About GTA: found by modders in the game files. |
| **[FACT] / [REPORTED]** | About GTA and RDR2: said by Rockstar or a trusted report / said by the press. |
| **[GUESS]** | Our reasonable guess. |
| **[OURS]** | Our own design decision. Not in the epic. |

**Method note.** All facts here come from **web search results (extracts)**; no page was opened in full. Many hosts are
blocked from this computer (en.wikipedia.org, sacred-texts.com, wisdomlib.org, ibiblio.org, mahabharataonline.com,
mahabharata-online.github.io); those links are still listed so a person can check them. No block was worked around. Most physical details of story people are
not in the epic at all (it rarely gives height or build); where the text is silent, the look is **[GUESS]** or **[OURS]**.
Ages at the war are not given for most people; we chose ages that look right on screen and mark them [GUESS]. The full
Ganguli translation is free on Project Gutenberg [6] for later checks.

## Numbers at a glance

| | GTA V | RDR2 | GTA VI | **Maharathi (this plan)** |
|---|---|---|---|---|
| Playable heroes | 3 (Michael, Franklin, Trevor) [FACT] | 1 | 2 (Jason, Lucia) [FACT] | **3** (the Sainik, Bhanu, Vasanti) |
| Story and side characters with their own model | not published | not published | not published | **136** named characters (102 from the epic, 34 our own) |
| Stranger / wanderer chains | 58 "Strangers and Freaks" missions [REPORTED] [55] | | | 10 wanderers, about 40 missions (doc 02) |
| Street people ("ped") models | about 860 models incl. animals [REPORTED] [59] | | "most varied population" [FACT] | **84 ambient types, 489 variants**, each in up to 12 kingdom colours |
| Animals | 32 kinds [REPORTED] [52] | 19 horse breeds [REPORTED] [56] | over 170 species [REPORTED] [54] | **61 kinds, 141 variants** |

---

## Part 1 · How GTA plans its characters (short)

The technical side (component slots, head blends, population zones, budgets) is in
[`01-characters-tech.md`](01-characters-tech.md). Here is only what matters for the **cast**.

| GTA idea | what it is | our version [OURS] |
|---|---|---|
| Three protagonists (GTA V) | Three separate stories in one game; switch any time in free roam; in missions the game sometimes switches for you. Rockstar called it a "leap of faith" and says it came partly from the GTA IV crossover of two DLC stories [FACT] [46] [47]. Dan Houser said one hero doing all activities becomes "a little ridiculous", and switching avoids dull moments [REPORTED] [49]. | Three heroes with different skills and different sides of the war (Part 2). |
| Two protagonists (GTA VI) | Jason and Lucia; Rockstar says switching is limited by the story where needed [REPORTED] [50] [51]. | Switching is locked in some story moments (Part 2.3). |
| No woman lead in GTA V | Rockstar spoke of a "concept of masculinity" in that story [REPORTED] [48]; GTA VI then added Lucia. | One of our three heroes is a woman. |
| Contacts / mission givers | Each giver is a letter on the map. | Givers from doc 02 (A, R, S, V, D, K, B, N, M, G, E, H) are real characters in the roster. |
| Strangers and Freaks | Odd people with short mission chains. | 10 "wanderers" (doc 02, B4.1), all in the roster. |
| Ped types | Ambient models named by kind, sex and age (`a_m_y_...`) [COMMUNITY] [58] [60]. | Same naming; 12 kingdom colour sets (Part 4). |
| Animals | Hunting targets, pets, danger (cougar, shark), birds for life [REPORTED] [52] [53]. | Cattle, horses, elephants, dogs, deer, predators, river life, birds (Part 5). |

---

## Part 2 · The playable heroes

### 2.1 Decision [OURS]

**We follow GTA V: three playable heroes and switching.** None of them is a hero of the epic. All three are ordinary
people who stand next to the great events, as the design boards say ("an ordinary soldier, never one of the heroes").

| hero | who | side after the dice (ch10) | gameplay pillar (like GTA V) | first playable |
|---|---|---|---|---|
| **The Sainik** (`p_sainik`) | A potter's son who becomes a soldier and climbs the army ranks from padati to anikini. The player names him. | **Player's choice** (the great Dharma choice of doc 02) | fighting, bow, army command (like Michael: the leader) | ch1 |
| **Bhanu** (`p_bhanu`) | A suta (charioteer-bard) of Anga, from the household of Adhiratha, so he grows up beside Karna. | **Always Kaurava** (he serves Karna) | driving, races, chases, horses, carrying news, songs (like Franklin: the driver) | ch2 (the chariot race at the display of arms) |
| **Vasanti** (`p_vasanti`) | A free sairandhri (hairdresser and attendant of the queens) who is a secret watcher for Vidura. | **The court** (Vidura, the queens; neutral, leaning to Dharma) | stealth, disguise, talk, listening, spying (a new pillar; Trevor's chaos is given to fights and raids instead) | ch4 (secret work for Vidura) |

### 2.2 Why three, and why these three

1. **GTA V proved it works** for an open world: three lives, three play styles, no "one man does everything" problem [REPORTED].
2. **Both sides of the war.** The Sainik chooses a side in chapter 10. Bhanu is always on the Kaurava side and Vasanti
   is always at the court. So the player sees the Kaurava camp, the Pandava camp and the palace in every playthrough.
   This also answers open question 4 of doc 02 (the cost of the Pandava/Kaurava split): the Sainik's chapters 11-17 can
   be written for his side only, because the other side is played by Bhanu.
3. **A woman's view.** The great scenes of the epic happen to women: Draupadi in the dice hall, Draupadi in Matsya, the
   women's lament on the field (Stri Parva). Vasanti can be there without making a queen playable. GTA V was criticised
   for having no woman lead; GTA VI added one [REPORTED].
4. **Uses the jobs we already designed.** Courier, charioteer, dice, wrestler, secret watcher (`design/gen_boards.py`):
   each job fits one hero best.
5. **Cost is acceptable.** Three hero-tier bodies (01-characters-tech.md, budgets) on the same skeleton. Looks
   (outfits and age stages) are slot sets, not new characters.

**Difference from doc 02.** Doc 02 planned one hero, with two companions to switch to only inside deeds: "his friend the
suta" and a Nishada tracker. This plan **promotes the suta friend to a full hero (Bhanu)** and adds Vasanti. The Nishada
tracker stays a companion and giver (`o_nila`). The lead must choose (Open questions).

### 2.3 Switching rules [OURS]

| rule | detail |
|---|---|
| Free roam | Switch any time from the hero wheel once a hero is unlocked, like GTA V. The camera flies up and down over the map (we have the aerial city renders for this). |
| Story locks | Like GTA VI, switching is blocked when the story needs it: inside the dice hall (ch10), the night raid (ch17), the battle days are played as the hero whose side the day belongs to. |
| Deeds (heists) | Up to three heroes in one deed: e.g. "The Herds of Matsya": Sainik shoots, Bhanu drives, Vasanti has opened the gate the night before. |
| Time | Each hero has his own clock of the day and own place; switching moves time a little, as in GTA V. |
| Meeting | The three know each other from chapter 2 (the arena) and meet in hubs (the school, the arena, Vidura's house). |
| Death | Heroes cannot die in the story. Their friends can (Kshema, Bhadra), by choices. |

### 2.4 Ages of the heroes

The story covers many decades (the princes are boys in chapter 1; the Yadavas end 36 years after the war). **[OURS]** We
do not age everyone year by year. Each main character has 2-5 **looks** (`looks` in the JSON): for example the Sainik is
a boy of 14 in chapter 1, a soldier in the middle chapters, and grey at about 60 in chapter 18. The `age` field is the
**main look** (usually the war years).

---

## Part 3 · Story characters

### 3.1 Who is in each chapter

Counts include the three heroes and our own characters. Chapter names are those of `design/gen_boards.py`.

| # | chapter | named characters | of them new in this chapter | main cast (priority 1-2) |
|---|---|---|---|---|
| 1 | The School of Arms | 30 | 30 | The Sainik, Vasanti, Bhishma, Dhritarashtra, Gandhari, Vidura, Kunti, Kripa, Drona, Ashvatthama, Vyasa, Vikarna, Duryodhana, Duhshasana, Shakuni, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Ekalavya, Shanku, Kshema, Gauri, Sharada |
| 2 | The Display of Arms | 36 | 13 | The Sainik, Bhanu, Vasanti, Bhishma, Dhritarashtra, Gandhari, Vidura, Kunti, Kripa, Drona, Ashvatthama, Sanjaya, Vikarna, Duryodhana, Duhshasana, Karna, Adhiratha, Shakuni, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Shanku, Vegavat, Krita, Kshema, Gauri, Sharada, Ashu |
| 3 | The Teacher's Fee | 30 | 7 | The Sainik, Bhanu, Kripa, Drona, Ashvatthama, Duryodhana, Duhshasana, Karna, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Drupada, Shanku, Vegavat, Bhadra, Kshema, Gauri, Ashu |
| 4 | The House of Lac | 33 | 8 | The Sainik, Bhanu, Vasanti, Bhishma, Dhritarashtra, Vidura, Kunti, Purochana, Vyasa, Duryodhana, Shakuni, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Hidimbi, Hidimba, Baka, The miner, Sumukha, Kshema, Gauri, Sharada, Kanaka |
| 5 | The Bride of Panchala | 38 | 13 | The Sainik, Bhanu, Vasanti, Bhishma, Kunti, Drona, Ashvatthama, Dhaumya, Duryodhana, Karna, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Draupadi, Drupada, Dhrishtadyumna, Shikhandi, Krishna, Balarama, Satyaki, Shishupala, Shalya, Jayadratha, Bhadra, Kshema, Gauri |
| 6 | Khandavaprastha | 39 | 10 | The Sainik, Bhanu, Vasanti, Bhishma, Dhritarashtra, Vidura, Kunti, Dhaumya, Duryodhana, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Draupadi, Subhadra, Ulupi, Chitrangada, Drupada, Krishna, Balarama, Takshaka, Maya the builder, Vegavat, Vishvaka, Nila, Kshema, Gauri, Ashu |
| 7 | The Hall of Maya | 28 | 3 | The Sainik, Bhanu, Duryodhana, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Draupadi, Krishna, Jarasandha, Maya the builder, Vishvaka, Nila, Kshema, Gauri |
| 8 | The Four Quarters | 26 | 2 | The Sainik, Bhanu, Duryodhana, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Draupadi, Bhagadatta, Ekalavya, Bhadra, Nila, Kshema, Gauri |
| 9 | The Rajasuya | 49 | 8 | The Sainik, Bhanu, Vasanti, Bhishma, Dhaumya, Duryodhana, Karna, Shakuni, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Draupadi, Abhimanyu, Subhadra, Drupada, Dhrishtadyumna, Krishna, Balarama, Satyaki, Kritavarma, Shishupala, Bhagadatta, Ekalavya, Vegavat, Krita, Vishvaka, Kshema, Gauri, Ashu, Kanaka |
| 10 | The Dice | 50 | 1 | The Sainik, Bhanu, Vasanti, Bhishma, Dhritarashtra, Gandhari, Vidura, Kunti, Kripa, Drona, Ashvatthama, Sanjaya, Vyasa, Dhaumya, Vikarna, Duryodhana, Duhshasana, Karna, Shakuni, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Draupadi, Abhimanyu, Jayadratha, Vegavat, Sumukha, Krita, Kshema, Gauri, Sharada, Ashu, Kanaka |
| 11 | The Forest Years | 41 | 7 | The Sainik, Bhanu, Vasanti, Vidura, Dhaumya, Duryodhana, Duhshasana, Karna, Shakuni, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Draupadi, Ghatotkacha, Krishna, Jayadratha, Bhadra, Krita, Vishvaka, Nila, Kshema, Gauri, Kanaka |
| 12 | The Hidden Year | 37 | 9 | The Sainik, Bhanu, Vasanti, Dhaumya, Duryodhana, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Draupadi, Abhimanyu, Uttaraa, Krishna, Virata, Sudeshna, Uttara, Kichaka, Jimuta the wrestler, Susharma, Nila, Kshema, Gauri, Kanaka |
| 13 | The Embassies | 77 | 14 | The Sainik, Bhanu, Vasanti, Bhishma, Dhritarashtra, Gandhari, Vidura, Kunti, Kripa, Drona, Ashvatthama, Sanjaya, Vyasa, Dhaumya, Duryodhana, Duhshasana, Karna, Adhiratha, Shakuni, Uluka, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Draupadi, Abhimanyu, Subhadra, Ghatotkacha, Uttaraa, Drupada, Dhrishtadyumna, Shikhandi, Krishna, Balarama, Satyaki, Kritavarma, Virata, Uttara, Shalya, Jayadratha, Susharma, Bhadra, Suketu, Sumukha, Kshema, Gauri, Sharada, Ashu, Kanaka |
| 14 | The Ten Days of Bhishma | 66 | 5 | The Sainik, Bhanu, Vasanti, Bhishma, Dhritarashtra, Kripa, Drona, Ashvatthama, Sanjaya, Vikarna, Duryodhana, Duhshasana, Shakuni, Uluka, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Draupadi, Abhimanyu, Ghatotkacha, Drupada, Dhrishtadyumna, Shikhandi, Krishna, Satyaki, Kritavarma, Virata, Uttara, Shalya, Jayadratha, Susharma, Bhagadatta, Bhadra, Suketu, Nila, Kshema, Gauri |
| 15 | The Wheel | 64 | 0 | The Sainik, Bhanu, Vasanti, Dhritarashtra, Kripa, Drona, Ashvatthama, Sanjaya, Vikarna, Duryodhana, Duhshasana, Karna, Shakuni, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Draupadi, Abhimanyu, Subhadra, Hidimbi, Ghatotkacha, Uttaraa, Drupada, Dhrishtadyumna, Shikhandi, Krishna, Satyaki, Kritavarma, Virata, Shalya, Jayadratha, Susharma, Bhagadatta, Bhadra, Suketu, Nila, Kshema, Gauri |
| 16 | Karna and Shalya | 44 | 0 | The Sainik, Bhanu, Vasanti, Dhritarashtra, Kripa, Ashvatthama, Sanjaya, Duryodhana, Duhshasana, Karna, Shakuni, Uluka, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Draupadi, Dhrishtadyumna, Shikhandi, Krishna, Balarama, Satyaki, Kritavarma, Shalya, Bhadra, Suketu, Kshema, Gauri |
| 17 | The Night Raid | 43 | 0 | The Sainik, Bhanu, Vasanti, Bhishma, Dhritarashtra, Gandhari, Kunti, Kripa, Ashvatthama, Sanjaya, Vyasa, Dhaumya, Duryodhana, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Draupadi, Subhadra, Uttaraa, Dhrishtadyumna, Shikhandi, Krishna, Satyaki, Kritavarma, Suketu, Nila, Gauri, Sharada |
| 18 | The Horse and the Sea | 44 | 6 | The Sainik, Bhanu, Vasanti, Dhritarashtra, Gandhari, Vidura, Kunti, Kripa, Ashvatthama, Sanjaya, Vyasa, Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva, Draupadi, Subhadra, Ulupi, Chitrangada, Uttaraa, Krishna, Balarama, Satyaki, Kritavarma, Takshaka, Nila, Gauri |

### 3.2 The full cast

Columns: **role** = playable, mission_giver, ally, rival, boss, vendor, trainer. **prio** = build priority (1 first).
**skin** = a named tone; the linear RGB value is in the JSON (`skin`), on the same scale as `pipeline/wardrobe.py`. Allowed
range for a character is about ±0.02 on red around that value, for lighting tests. The tone names, from dark to light:
very dark (0.17, 0.075, 0.040), dark (0.21, 0.090, 0.047), medium dark (0.25, 0.105, 0.055), medium (0.29, 0.125, 0.065),
medium light (0.33, 0.145, 0.080), golden (0.36, 0.165, 0.075), light (0.37, 0.165, 0.095), fair (0.42, 0.200, 0.120).
**[OURS]** the whole cast is South Asian; the north-west kingdoms (Gandhara, Madra, Kamboja, Bahlika) are a little lighter;
forest peoples and several heroes of the text are dark. Krishna, Draupadi and Vyasa are dark because their names say so
[EPIC]; we do not make anyone blue. **src** numbers point to the Sources list at the end.

### Playable heroes (3)

| id | name | faction | role | chapters | prio | age · build · cm | skin | hair · beard · head | clothes (style) and props | voice | what the epic says (and our tags) | src |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `p_sainik` | The Sainik (player names him) | kuru | playable | 1-18 | 1 | 26 · athletic · 176 | medium | black, shoulder length, tied back · full · short | **warrior**: bow; quiver; spear; hide shield; dagger | warm baritone, plain words, a village accent that slowly becomes a soldier's | [OURS] The main hero. Not in the epic: an ordinary man who rises through the army ranks (padati to anikini). Free roam lead. Makes the great Dharma choice in chapter 10 (Pandava or Kaurava service). | [4] [5] |
| `p_bhanu` | Bhanu, the suta of Anga | city | playable, ally | 2-18 | 1 | 28 · average · 172 | medium | black, long, tied under a cloth · moustache · turban | **suta**: whip (goad); reins; small bow; driver's dagger; lute (for songs) | quick light tenor, jokes, sings the bard verses | [OURS] The second hero: a charioteer-bard from the household of Adhiratha, so he follows Karna. The driving hero (races, chases, carrying news). After chapter 10 he always serves the Kaurava side, so the player sees both sides. | [2] [4] |
| `p_vasanti` | Vasanti, the sairandhri | city | playable, ally | 1-2, 4-6, 9-18 | 1 | 24 · slim · 162 | medium dark | long black, braided with flowers · none · own | **maid**: comb and oil case; flower garland; hidden knife; clay lamp; disguise kit | soft alto, quick; switches between court speech and village speech | [OURS] The third hero: a free hairdresser and attendant (sairandhri) of the queens, and a secret watcher (gudhapurusha) for Vidura. Stealth, disguise and talk. She sees the women's side of the story: the dice hall, Matsya, the lament on the field. [EPIC] Draupadi says a sairandhri is a free woman who works for her keep (Virata Parva). | [2] [4] |

### Kuru court and Kaurava side (25)

| id | name | faction | role | chapters | prio | age · build · cm | skin | hair · beard · head | clothes (style) and props | voice | what the epic says (and our tags) | src |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `bhishma` | Bhishma (Devavrata) | kuru | mission_giver, boss, trainer | 1-2, 4-6, 9-10, 13-14, 17 | 1 | 88 · athletic · 185 | medium light | long, white, tied at the crown · long · turban | **bhishma_white**: bow; quiver; tala palm-tree banner; conch; white turban | very deep bass, slow, measured, never hurried | [EPIC] Son of Ganga and King Shantanu; took a vow never to marry or rule. Grandsire of both sides. Commands the Kauravas on days 1-10 and falls to Arjuna, who shoots from behind Shikhandi; lies on a bed of arrows and teaches until he dies (Shanti and Anushasana Parvas). [EPIC] his banner is the tala palm. [GUESS] age about 85-90 at the war. | [1] [14] |
| `dhritarashtra` | Dhritarashtra | kuru | mission_giver | 1-2, 4, 6, 10, 13-18 | 1 | 72 · heavy · 182 | medium light | long, grey · full · crown | **royal**: carved staff; gold crown; an attendant guides his arm | deep, tired, anxious; asks many questions | [EPIC] Blind from birth: his mother Ambika shut her eyes in fear of Vyasa. King at Hastinapura; loves his son Duryodhana too much to stop him. Hears the whole war told by Sanjaya. Retires to the forest and dies in a forest fire (Ashramavasika Parva). [OURS] eyes cloudy, head turned to sounds. | [28] [29] [1] |
| `gandhari` | Gandhari | gandhara | mission_giver | 1-2, 10, 13, 17-18 | 1 | 66 · average · 166 | light | long, black going grey, under a veil · none · own | **elder_queen**: silk blindfold | low, calm; cold anger in chapter 17 | [EPIC] Princess of Gandhara, sister of Shakuni. Married the blind king and bound her own eyes with cloth for life. Mother of the hundred Kauravas. After the war she curses Krishna that his clan will die (Stri Parva) - the cause of chapter 18. | [37] [1] |
| `vidura` | Vidura | kuru | mission_giver | 1-2, 4, 6, 10-11, 13, 18 | 1 | 68 · slim · 172 | medium dark | grey, tied · long · turban | **minister**: staff; bead mala | quiet, precise; speaks in riddles when others listen | [EPIC] Son of Vyasa and a maid of the palace. Kshattri (chamberlain) of the Kuru court. Warns the Pandavas about the house of lac and sends the miner who digs the tunnel. [OURS] the handler of Vasanti and giver "V". | [2] [1] [28] |
| `satyavati` | Satyavati | kuru | ally | 1 | 3 | 85 · old · 152 | medium dark | thin, white · none · own | **mourning**: ferry oar (flashback only) | old, dry voice, short words | [EPIC] Queen mother of the Kurus, mother of Vyasa. As a girl she rowed a ferry on the river. Leaves for the forest early in the story. [OURS] prologue and flashbacks only. | [4] [1] |
| `kripa` | Kripa (Kripacharya) | kuru | trainer, mission_giver, rival | 1-3, 10, 13-18 | 1 | 78 · athletic · 174 | medium | white, top knot · long · turban | **guru**: bow; bull banner; water pot | steady, kind tenor; a teacher's patience | [EPIC] First teacher of the princes, brother-in-law of Drona. Fights for the Kauravas; his standard shows a bull. One of the three Kaurava survivors; stands at the gate during the night raid. | [11] [1] |
| `drona` | Drona (Dronacharya) | kuru | trainer, mission_giver, boss | 1-3, 5, 10, 13-15 | 1 | 85 · athletic · 176 | dark | white, hanging down to the ears · long · turban | **guru**: bow; quiver; water pot (kamandalu); altar banner | stern baritone; short orders; praises rarely | [EPIC] Brahmin master of arms who teaches the princes. Asks Ekalavya for his thumb. Takes half of Panchala from Drupada as his fee. Commands the Kauravas on days 11-15. [EPIC] described as dark, with white hair down to his ears, 85 years old, fighting like a youth (Drona Parva). Killed by Dhrishtadyumna after the false cry "Ashvatthama is dead". | [15] [16] [1] |
| `kripi` | Kripi | kuru | ally, vendor | 1, 3 | 3 | 55 · slim · 156 | medium | long, grey streaks · none · own | **village_woman**: water pot; grain basket | kind, tired voice | [EPIC] Wife of Drona, sister of Kripa, mother of Ashvatthama. [OURS] runs the kitchen of the school; gives small jobs to the boy Sainik. | [1] |
| `ashvatthama` | Ashvatthama | kuru | rival, boss | 1-3, 5, 10, 13-18 | 1 | 47 · athletic · 180 | medium dark | long, black, tied · full · short | **night**: bow; sword; gem on the forehead; lion-tail banner | harsh, bitter baritone; fast when angry | [EPIC] Son of Drona, friend of Duryodhana. A maharatha who "loves life" (Udyoga Parva grades). His standard shows a lion's tail. Leads the night raid that kills the sleeping Pandava camp, then gives up the gem on his head. [TRAD] born with the gem. [OURS] the final boss of chapter 17. | [2] [11] [1] |
| `purochana` | Purochana | kuru | rival, boss | 4 | 1 | 45 · heavy · 168 | medium | black, oiled · moustache · turban | **minister**: torch; pots of lac and ghee; builder's rod | oily, friendly tenor that hides fear | [EPIC] Duryodhana's man who builds the house of lac at Varanavata from hemp, resin, lac, ghee and fat, to burn the Pandavas. Dies in the fire himself. | [1] [3] |
| `sanjaya` | Sanjaya | kuru | mission_giver, ally, trainer | 2, 10, 13-18 | 2 | 58 · slim · 170 | medium | black and grey, long · full · turban | **suta**: reins; staff; envoy's white cloth | clear storyteller tenor; the narrator voice of the war chapters | [EPIC] Suta (charioteer-bard) and minister of Dhritarashtra. Envoy to the Pandavas at Upaplavya. Given divine sight by Vyasa so he can tell the blind king the whole war (the Gita is his report). [OURS] Bhanu's master and giver "E" on the Kaurava side. | [2] [1] |
| `yuyutsu` | Yuyutsu | kuru | ally | 1, 10, 14, 16-18 | 3 | 48 · athletic · 176 | medium light | black, tied · moustache · short | **prince**: sword; bow | serious tenor | [EPIC] Son of Dhritarashtra by a maid of the palace. [CHECK] crosses to the Pandava side just before the battle and survives. [OURS] a giver for a player who also changes sides. | [1] |
| `vikarna` | Vikarna | kuru | ally, rival | 1-2, 10, 14-15 | 2 | 46 · athletic · 177 | medium light | black, tied · moustache · crown | **prince**: mace; bow | young-sounding, honest tenor | [EPIC] The one Kaurava brother who says in the dice hall that Draupadi was not won fairly. Still fights for his brothers and dies by Bhima's hand. [CHECK] day 14. | [1] |
| `duryodhana` | Duryodhana (Suyodhana) | kuru | mission_giver, rival, boss | 1-17 | 1 | 49 · athletic · 181 | medium light | long, black, oiled · moustache · crown | **prince**: heavy mace; cobra banner; gold armlets | commanding, proud baritone; warm with friends, cutting with enemies | [EPIC] Eldest son of Dhritarashtra. Rival of the Pandavas from boyhood; makes Karna king of Anga; plans the house of lac; wins the kingdom at dice through Shakuni; refuses even five villages. Best mace fighter with Bhima, both taught by Balarama. Hides in a lake on day 18; Bhima breaks his thighs. [CHECK] serpent banner (listed in an encyclopedia, not seen in the text). | [1] [4] |
| `duhshasana` | Duhshasana | kuru | rival, boss | 1-3, 10-11, 13-16 | 1 | 48 · heavy · 178 | medium light | black, thick · full · short | **prince**: mace; sword | loud, mocking, fast | [EPIC] Second Kaurava. Drags Draupadi by the hair into the dice hall. Bhima kills him on day 17 and keeps his vow about his blood. | [1] |
| `duhshala` | Duhshala | kuru | ally | 1, 10, 18 | 3 | 44 · average · 160 | light | long black · none · own | **queen**: gold ornaments | gentle alto | [EPIC] Only daughter of Dhritarashtra and Gandhari, wife of Jayadratha. [CHECK] meets Arjuna again during the horse sacrifice in Sindhu. | [1] |
| `bhanumati` | Bhanumati, wife of Duryodhana | kuru | ally | 9-10, 17 | 3 | 40 · slim · 160 | medium light | long black, jewels · none · own | **queen**: gold ornaments | light, quick alto | [TRAD] The name Bhanumati for Duryodhana's wife comes from later retellings. [EPIC] Duryodhana's wife, mother of Lakshmana, mourns on the field (Stri Parva). | [1] |
| `lakshmana_kaurava` | Lakshmana, son of Duryodhana | kuru | rival | 13-15 | 3 | 20 · athletic · 176 | medium light | black, short · none · crown | **prince**: bow; sword | young tenor | [EPIC] Duryodhana's son, killed by Abhimanyu on day 13 inside the wheel formation. | [1] |
| `karna` | Karna (Vasusena, Radheya) | anga | mission_giver, rival, boss, trainer | 2-3, 5, 9-11, 13, 15-16 | 1 | 52 · athletic · 184 | golden | long, black, tied with gold · moustache · crown | **karna**: great bow; natural armour (kavacha) and earrings (kundala) until chapter 11; Indra's spear (Vasavi shakti); elephant-rope banner | rich, proud baritone; gentle with the poor and with Bhanu | [EPIC] Son of Kunti and the Sun, set adrift and raised by the suta Adhiratha and Radha. Born with armour and earrings, which he gives to Indra (who comes as a brahmin) for a spear that he later uses on Ghatotkacha. Made king of Anga by Duryodhana at the display of arms. His standard shows an elephant rope. Does not fight on days 1-10. Commands on days 16-17; dies when his wheel sinks. [OURS] Bhanu's lord: the heart of the Kaurava-side story. | [24] [25] [11] [1] |
| `adhiratha` | Adhiratha | anga | trainer, mission_giver | 2, 13 | 1 | 70 · slim · 168 | medium | grey, long · full · turban | **suta**: goad; reins; chariot | cracked old voice, proud of his son | [EPIC] Charioteer (suta) who finds and raises Karna; at the display of arms Karna bows to him in front of all and the princes mock his low birth. [OURS] master of the sutas and Bhanu's first teacher. | [1] [2] |
| `radha` | Radha, foster mother of Karna | anga | ally, vendor | 2, 13 | 3 | 65 · slim · 155 | medium | grey bun · none · own | **village_woman**: food bundle | soft, worried voice | [EPIC] Wife of Adhiratha; Karna is called Radheya after her. | [1] |
| `vrishasena` | Vrishasena, son of Karna | anga | rival | 13, 15-16 | 3 | 26 · athletic · 178 | golden | black, tied · moustache · short | **warrior**: bow; plough banner [CHECK] | eager tenor | [EPIC] Karna's son, killed by Arjuna on day 17 in front of his father. [CHECK] one translation puts a plough on his standard. | [11] [1] |
| `shakuni` | Shakuni | gandhara | mission_giver, rival, boss | 1-2, 4, 9-11, 13-16 | 1 | 65 · slim · 172 | fair | long, grey, oiled · full · turban | **gandhara**: bag of vibhitaka nuts (dice); staff; rings | smooth, sly tenor; laughs softly | [EPIC] Prince of Gandhara, brother of Gandhari, uncle and adviser of Duryodhana. Plays the dice for him and wins everything from Yudhishthira. A "ratha" in the warrior grades. Killed by Sahadeva on day 18. [EPIC/VEDIC] the dice are vibhitaka nuts grabbed from a heap, not cubes. [TRAD] the limp and the bone dice are from later retellings: we leave them out. | [2] [1] |
| `uluka` | Uluka, son of Shakuni | gandhara | rival, mission_giver | 13-14, 16 | 2 | 35 · slim · 174 | fair | black, oiled · moustache · turban | **gandhara**: envoy's staff; sword | insolent tenor, repeats insults word for word | [EPIC] Envoy sent by Duryodhana to the Pandavas with a spoken message of insults just before the war. Killed by Sahadeva. | [2] [1] |
| `khanaka` | The miner (khanaka) of Vidura | kuru | mission_giver, ally | 4 | 2 | 40 · average · 166 | medium dark | black, dusty · stubble · turban | **artisan**: digging stick; basket; small clay lamp | low whisper | [EPIC] Vidura sends an unnamed miner who digs the escape tunnel under the house of lac. [OURS] giver of the deed "The Tunnel". | [1] [5] |

### Pandava family (25)

| id | name | faction | role | chapters | prio | age · build · cm | skin | hair · beard · head | clothes (style) and props | voice | what the epic says (and our tags) | src |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `draupadi` | Draupadi (Krishnaa, Panchali, Yajnaseni) | panchala | mission_giver, ally | 5-18 | 1 | 40 · slim · 165 | dark | very long, dark, curly; left unbound after the dice hall · none · own | **queen**: lotus garland (bride); comb case (as sairandhri) | strong, clear alto; asks the hard questions | [EPIC] Daughter of Drupada, born from the sacrificial fire with her twin Dhrishtadyumna. Called Krishnaa for her dark skin; the Adi Parva gives her lotus eyes, copper-coloured nails, dark curly hair and the scent of the blue lotus. Wife of the five Pandavas. Dragged into the dice hall; asks whether Yudhishthira lost himself before he staked her. In Matsya she is the sairandhri Malini. Loses her five sons in the night raid. [TRAD] the unbound hair until Duhshasana's death. | [21] [2] [1] |
| `kunti` | Kunti (Pritha) | pandava | mission_giver, ally | 1-2, 4-6, 10, 13, 17-18 | 1 | 62 · average · 160 | medium | long, black going grey, uncovered or under the white cloth · none · own | **mourning**: none (widow: no jewels) | warm, firm alto; very rarely breaks | [EPIC] Mother of Yudhishthira, Bhima and Arjuna, and secretly of Karna, born before her marriage. Widow from chapter 1 (Pandu has died). Asks Karna to join his brothers before the war; he refuses. Goes to the forest with Dhritarashtra and Gandhari at the end. | [1] |
| `dhaumya` | Dhaumya | pandava | mission_giver, ally | 5-6, 9-13, 17 | 2 | 60 · slim · 168 | medium | grey, top knot · long · turban | **guru**: fire ladle; kusha grass; water pot | calm chanting tenor | [EPIC] Purohita (royal priest) of the Pandavas; goes with them into exile and performs the rites. | [2] |
| `yudhishthira` | Yudhishthira | pandava | mission_giver, ally | 1-18 | 1 | 50 · average · 176 | medium | long, black, tied; matted in exile · full · crown | **royal**: spear (shakti); conch Anantavijaya; dice (as Kanka) | calm, gentle tenor; never shouts; long pauses | [EPIC] Eldest Pandava, son of Dharma. Loses everything at dice, then answers the Yaksha's questions. In Matsya he is Kanka, a brahmin dice companion of the king. Kills Shalya on day 18. Rated a "ratha". Blows the conch Anantavijaya (Gita 1.16). Walks to the mountains with a dog that turns out to be Dharma. | [9] [2] [1] [35] |
| `bhima` | Bhima (Bhimasena, Vrikodara) | pandava | mission_giver, ally, trainer | 1-18 | 1 | 49 · athletic · 192 | medium dark | long, black, thick, tied · full · short | **warrior**: huge mace; conch Paundra; cook's ladle (as Vallabha) | booming bass; loud laugh; eats while he talks | [EPIC] Second Pandava, son of Vayu, the strongest man of the story and a "voracious eater" (Vrikodara, wolf-belly). Kills Hidimba, Baka, Jarasandha, Kichaka, Duhshasana and Duryodhana. In Matsya he is Vallabha the cook and wrestler. Blows the conch Paundra. [OURS] wrestling trainer. Build note: should use the "muscular" or "giant" body preset (see open questions). | [7] [10] [2] [1] |
| `arjuna` | Arjuna (Partha, Dhananjaya) | pandava | mission_giver, ally, trainer | 1-18 | 1 | 48 · athletic · 180 | medium dark | long, black, tied; a long braid as Brihannala · moustache · crown | **warrior**: Gandiva bow; two quivers; conch Devadatta; ape banner; chariot with white horses | clear, controlled baritone; doubts aloud before the war | [EPIC] Third Pandava, son of Indra, Drona's best pupil. Wins Draupadi at the bow contest. Burns Khandava with Krishna. In Matsya he is Brihannala, a eunuch dance teacher. His chariot has white horses and an ape on the banner; his bow is Gandiva; his conch Devadatta. Krishna drives his chariot. Kills Bhishma (with Shikhandi), Jayadratha and Karna. [GUESS] skin: dark-medium; some later texts call him dark. | [13] [14] [7] [2] [1] |
| `nakula` | Nakula | pandava | ally, trainer | 1-18 | 1 | 47 · athletic · 177 | medium light | long, black, neatly tied · moustache · short | **warrior**: sword and shield; conch Sughosha; horse whip (as Granthika) | warm tenor, easy smile | [EPIC] Fourth Pandava, twin son of Madri. In Matsya he is Granthika, keeper of the king's horses. Conquers the west in the four quarters. Blows the conch Sughosha. [TRAD] the most handsome of the brothers. [OURS] trainer for horses. | [9] [2] [1] |
| `sahadeva` | Sahadeva | pandava | ally, trainer | 1-18 | 1 | 47 · average · 174 | medium light | long, black, tied · moustache · short | **warrior**: sword and shield; conch Manipushpaka; cattle staff (as Tantripala) | quiet, thoughtful tenor | [EPIC] Youngest Pandava, twin of Nakula. In Matsya he is Tantripala, overseer of the cattle. Conquers the south. Kills Shakuni and Uluka on day 18. Blows the conch Manipushpaka. [OURS] trainer for cattle work. | [9] [2] [1] |
| `prativindhya` | Prativindhya, son of Draupadi and Yudhishthira | pandava | ally | 13-17 | 3 | 24 · athletic · 174 | medium dark | black, tied · stubble · short | **warrior**: bow; sword | young tenor | [EPIC] One of the five sons of Draupadi (Upapandavas), all rated maharathas; killed in their sleep by Ashvatthama in the night raid. [CHECK] translations differ on which son belongs to which father and on their horses (one has horses the colour of a peacock's neck). | [2] [1] [12] |
| `sutasoma` | Sutasoma, son of Draupadi and Bhima | pandava | ally | 13-17 | 3 | 23 · athletic · 175 | medium dark | black, tied · stubble · short | **warrior**: bow; sword | young tenor | [EPIC] One of the five sons of Draupadi (Upapandavas), all rated maharathas; killed in their sleep by Ashvatthama in the night raid. [CHECK] translations differ on which son belongs to which father and on their horses (one has horses the colour of a peacock's neck). | [2] [1] [12] |
| `shrutakarma` | Shrutakarma, son of Draupadi and Arjuna | pandava | ally | 13-17 | 3 | 22 · athletic · 176 | medium dark | black, tied · stubble · short | **warrior**: bow; sword | young tenor | [EPIC] One of the five sons of Draupadi (Upapandavas), all rated maharathas; killed in their sleep by Ashvatthama in the night raid. [CHECK] translations differ on which son belongs to which father and on their horses (one has horses the colour of a peacock's neck). | [2] [1] [12] |
| `shatanika` | Shatanika, son of Draupadi and Nakula | pandava | ally | 13-17 | 3 | 21 · athletic · 177 | medium dark | black, tied · stubble · short | **warrior**: bow; sword | young tenor | [EPIC] One of the five sons of Draupadi (Upapandavas), all rated maharathas; killed in their sleep by Ashvatthama in the night raid. [CHECK] translations differ on which son belongs to which father and on their horses (one has horses the colour of a peacock's neck). | [2] [1] [12] |
| `shrutasena` | Shrutasena, son of Draupadi and Sahadeva | pandava | ally | 13-17 | 3 | 20 · athletic · 178 | medium dark | black, tied · stubble · short | **warrior**: bow; sword | young tenor | [EPIC] One of the five sons of Draupadi (Upapandavas), all rated maharathas; killed in their sleep by Ashvatthama in the night raid. [CHECK] translations differ on which son belongs to which father and on their horses (one has horses the colour of a peacock's neck). | [2] [1] [12] |
| `abhimanyu` | Abhimanyu | pandava | ally, mission_giver | 9-10, 12-15 | 2 | 16 · athletic · 172 | medium | black, curly, short · none · crown | **prince**: bow; sword; chariot wheel (last fight) | young, bright tenor; fearless | [EPIC] Son of Arjuna and Subhadra; marries Uttaraa. Knows how to break into the wheel formation (chakravyuha) but not how to come out. On day 13 he enters alone, Jayadratha blocks the rescue, and several great warriors kill him together. The sources say he was sixteen. [TRAD] he fights at the end with a chariot wheel. | [26] [27] [1] |
| `hidimbi` | Hidimbi | forest | ally | 4, 15 | 2 | 28 · athletic · 182 | very dark | long, wild, black · none · own | **forest_woman**: bone and seed necklace | low, husky, direct | [EPIC] Rakshasa woman of the forest, sister of Hidimba. She falls in love with Bhima, takes a beautiful human form, and bears Ghatotkacha. [OURS] shown as a tall woman of a forest clan, not a monster. | [1] [4] |
| `hidimba` | Hidimba | forest | boss | 4 | 2 | 35 · heavy · 208 | very dark | shaved head, wild beard · full · bald | **rakshasa**: tree-branch club; bone ornaments | growling bass | [EPIC] Rakshasa chief of the forest near the burned lac house; Bhima kills him. [OURS] the first boss fight of the game (bare-hand wrestling). | [1] |
| `ghatotkacha` | Ghatotkacha | forest | ally, mission_giver | 11, 13-15 | 2 | 32 · heavy · 215 | very dark | none: a smooth round head like a pot · moustache · bald | **rakshasa**: iron mace; bells on the chariot | huge bass, laughs in battle | [EPIC] Son of Bhima and Hidimbi. The name means pot (ghata) and hairless (utkacha): a bald, pot-shaped head. Fights for the Pandavas; strongest in the night battle of day 14, when Karna kills him with Indra's spear. Rated above the maharathas. [OURS] leader of the forest night fighters. | [19] [20] [2] [1] |
| `baka` | Baka | forest | boss | 4 | 2 | 40 · heavy · 200 | very dark | shaved head, wild beard · full · bald | **rakshasa**: club; cart of food (tribute) | roaring bass | [EPIC] Rakshasa who takes a cart of food and a person every week from Ekachakra; Bhima brings the cart and kills him. [OURS] the villager Sainik pushes the cart. | [1] |
| `kirmira` | Kirmira | forest | boss | 11 | 3 | 42 · heavy · 205 | very dark | shaved head, wild beard · full · bald | **rakshasa**: club | roaring bass | [EPIC] Rakshasa, brother of Baka, who blocks the Pandavas' way into Kamyaka forest; Bhima kills him. | [1] |
| `ulupi` | Ulupi | naga | ally, mission_giver | 6, 18 | 2 | 30 · slim · 160 | medium dark | long, black, wet-looking, with pearls · none · own | **naga**: gem (nagamani); snake-shaped gold armlets | soft, slow, mysterious | [EPIC] Naga princess, daughter of Kauravya; marries Arjuna during his years of wandering and is mother of Iravan. At the horse sacrifice she brings Arjuna back to life with a gem after his son Babhruvahana strikes him down. | [42] [1] |
| `iravan` | Iravan | naga | ally | 14 | 3 | 22 · athletic · 178 | medium dark | black, tied · stubble · short | **warrior**: sword; bow | young tenor | [EPIC] Son of Arjuna and Ulupi; killed on day 8 by the rakshasa Alambusha. | [1] [42] |
| `chitrangada` | Chitrangada | manipura | ally | 6, 18 | 2 | 30 · athletic · 164 | medium | long black, high knot · none · own | **queen**: gold ornaments | clear, firm alto | [EPIC] Princess of Manipura who marries Arjuna and stays home to raise their son Babhruvahana. [TRAD] the warrior-princess look comes from Tagore's later play. | [42] |
| `babhruvahana` | Babhruvahana | manipura | boss, ally | 18 | 3 | 30 · athletic · 176 | medium | black, high knot · moustache · crown | **royal**: bow | proud young baritone | [EPIC] Son of Arjuna and Chitrangada, king of Manipura; fights his father during the horse sacrifice. | [42] [1] |
| `parikshit` | Parikshit | pandava | mission_giver | 18 | 3 | 36 · average · 176 | medium | black, tied · full · crown | **royal**: crown; bow | measured baritone | [EPIC] Son of Abhimanyu and Uttaraa, saved in the womb after Ashvatthama's weapon; crowned when the Pandavas leave on the last journey. | [1] |
| `takshaka` | Takshaka | naga | rival, mission_giver | 6, 18 | 2 | 55 · athletic · 172 | medium dark | long, black and grey · long · turban | **naga_chief**: spear; hood-shaped head jewel | hissing, slow baritone | [EPIC] King of the Nagas of Khandava. His home burns when Arjuna and Krishna burn the forest; he is away and survives, and his line keeps the grudge (his son Ashvasena; later Takshaka kills Parikshit). [OURS] a human chief of a forest people with snake emblems. | [4] [1] |

### Panchala (6)

| id | name | faction | role | chapters | prio | age · build · cm | skin | hair · beard · head | clothes (style) and props | voice | what the epic says (and our tags) | src |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `drupada` | Drupada (Yajnasena) | panchala | mission_giver, boss, ally | 3, 5-6, 9, 13-15 | 1 | 72 · heavy · 174 | medium | long, grey · full · crown | **royal**: sword; bow | proud baritone that holds a grudge | [EPIC] King of Panchala, boyhood friend then enemy of Drona. Captured by Drona's pupils and loses half his kingdom; holds a fire rite for a son to kill Drona and gets Dhrishtadyumna and Draupadi. Killed by Drona on day 15. | [1] [4] |
| `dhrishtadyumna` | Dhrishtadyumna | panchala | mission_giver, ally | 5, 9, 13-17 | 1 | 40 · athletic · 179 | medium dark | black, tied · moustache · short | **warrior**: sword; bow; commander's conch | hot-tempered tenor; short commands | [EPIC] Born from the fire with Draupadi, to kill Drona. Commander (senapati) of the Pandava army on all 18 days; an "atiratha". Beheads Drona on day 15. Killed in his sleep by Ashvatthama. [OURS] commander "S" for a Pandava-side Sainik. | [2] [1] [4] |
| `shikhandi` | Shikhandi | panchala | ally | 5, 13-17 | 2 | 44 · slim · 172 | medium | black, tied · stubble · short | **warrior**: bow | calm, measured tenor | [EPIC] Child of Drupada, born a girl and raised as a son, later a man; in most versions the rebirth of Amba, whom Bhishma wronged. Bhishma will not fight him, so Arjuna shoots from behind him on day 10. Killed in the night raid. [OURS] shown with respect: a serious soldier, never a joke. | [32] [1] |
| `satyajit` | Satyajit | panchala | boss, ally | 3, 15 | 3 | 55 · athletic · 175 | medium | grey, tied · full · turban | **warrior**: bow; spear | gruff baritone | [CHECK] Brother and general of Drupada who defends Kampilya in the teacher's-fee raid and dies guarding Yudhishthira from Drona. [OURS] boss of chapter 3 for the Sainik's levy. | [1] |
| `yudhamanyu` | Yudhamanyu | panchala | ally | 14-17 | 3 | 30 · athletic · 176 | medium | black · moustache · short | **warrior**: bow; sword | tenor | [CHECK] Panchala prince who guards a wheel of Arjuna's chariot; killed in the night raid. | [1] |
| `uttamaujas` | Uttamaujas | panchala | ally | 14-17 | 3 | 29 · athletic · 178 | medium | black · moustache · short | **warrior**: bow; sword | baritone | [CHECK] Brother of Yudhamanyu; guards the other wheel of Arjuna's chariot; killed in the night raid. | [1] |

### Vrishni league (Dwaraka) (12)

| id | name | faction | role | chapters | prio | age · build · cm | skin | hair · beard · head | clothes (style) and props | voice | what the epic says (and our tags) | src |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `subhadra` | Subhadra | vrishni | ally, mission_giver | 6, 9, 13, 15, 17-18 | 2 | 40 · average · 160 | medium light | long black · none · own | **queen**: gold ornaments | warm, quick alto | [EPIC] Sister of Krishna and Balarama, wife of Arjuna (he carries her off with Krishna's help), mother of Abhimanyu. [CHECK] some tellings say she drives the chariot herself. | [1] |
| `krishna` | Krishna (Vasudeva, Keshava) | vrishni | mission_giver, ally | 5-7, 9, 11-18 | 1 | 48 · athletic · 176 | very dark | long, black, curly; peacock feather · none · crown | **krishna**: conch Panchajanya; discus Sudarshana; mace Kaumodaki; bow Sharnga; sword Nandaka; whip and reins (as Arjuna's driver); Garuda banner | calm, warm baritone with a smile; becomes commanding without getting louder | [EPIC] Chief of the Vrishni league (not a king: Ugrasena holds the title). Cousin and friend of the Pandavas. Kills Shishupala at the rajasuya. Goes as envoy for peace. Drives Arjuna's chariot unarmed and speaks the Gita; his army fights for Duryodhana. His four horses are Saivya, Sugriva, Meghapushpa and Valahaka; his conch is Panchajanya. Shot in the foot by the hunter Jara. [EPIC] not in the dice hall (the endless cloth is disputed). [TRAD] peacock feather, beardless face, the names of his weapons (to check), Garuda banner. [OURS] realistic dark skin, not blue. | [7] [8] [33] [34] [1] [4] |
| `balarama` | Balarama (Baladeva, Sankarshana) | vrishni | mission_giver, trainer | 5-6, 9, 13, 16, 18 | 2 | 52 · heavy · 182 | fair | long, light brown-black · moustache · crown | **balarama**: plough (hala); pestle (musala); mace; drinking cup | big, warm voice; quick to anger, quick to laugh | [EPIC] Elder brother of Krishna; teaches the mace to both Bhima and Duryodhana. Refuses to fight in the war and goes on a pilgrimage along the Sarasvati; comes back for the mace duel and is angry at Bhima's low blow. Dies at Prabhasa. [TRAD] fair skin and blue cloth in paintings; plough and pestle in the earliest sculptures (2nd-1st century BCE). | [22] [23] [1] |
| `satyaki` | Satyaki (Yuyudhana) | vrishni | ally, mission_giver, trainer | 5, 9, 13-18 | 2 | 45 · athletic · 177 | medium dark | black, tied · moustache · turban | **warrior**: bow; sword | fiery tenor; loyal and quick to fight | [EPIC] Vrishni warrior on the Pandava side, rated above the maharathas. Kills Bhurishravas on day 14. One of the few survivors; dies later in the drunken fight at Prabhasa. [CHECK] pupil of Arjuna (weak source). | [39] [40] [2] [1] |
| `kritavarma` | Kritavarma | vrishni | rival, boss | 9, 13-18 | 2 | 50 · heavy · 176 | medium | black and grey · full · turban | **warrior**: bow; mace | gruff, short sentences | [EPIC] Yadava chief who brings an army to Duryodhana (with Krishna's Narayani men). An "atiratha". One of the three Kaurava survivors; guards the gate in the night raid. [CHECK] killed by Satyaki at Prabhasa. | [41] [2] [1] |
| `ugrasena` | Ugrasena | vrishni | mission_giver | 13, 18 | 3 | 85 · old · 168 | medium light | white, thin · long · crown | **royal**: staff; crown | thin, old voice | [EPIC] Holds the royal title of the Yadava league; Krishna leads as chief of the council. | [1] [4] |
| `vasudeva_elder` | Vasudeva (Anakadundubhi), father of Krishna | vrishni | ally | 18 | 3 | 85 · old · 170 | medium | white · long · turban | **minister**: staff | gentle old voice | [EPIC] Father of Krishna and Balarama; dies of grief after the end of the Yadavas (Mausala Parva). | [1] |
| `rukmini` | Rukmini | vrishni | ally | 9, 18 | 3 | 45 · slim · 162 | medium light | long black · none · own | **queen**: gold ornaments | soft, dignified | [EPIC] Princess of Vidarbha, chief wife of Krishna. [CHECK] enters the funeral fire after Krishna's death. | [3] [1] |
| `pradyumna` | Pradyumna | vrishni | ally | 9, 18 | 3 | 30 · athletic · 177 | dark | black, curly · moustache · crown | **prince**: bow | bright baritone | [EPIC] Son of Krishna and Rukmini; dies in the fight at Prabhasa. | [1] |
| `samba` | Samba | vrishni | rival | 18 | 3 | 28 · average · 175 | dark | black · stubble · short | **prince**: woman's cloth (the prank); iron pestle | mocking young tenor | [EPIC] Son of Krishna. Young Yadavas dress him as a pregnant woman to fool visiting sages, who curse him to bear an iron pestle that destroys the clan (Mausala Parva). | [1] |
| `daruka` | Daruka | vrishni | ally, trainer | 9, 13, 18 | 3 | 40 · slim · 170 | dark | black, tied · moustache · turban | **suta**: reins; whip | steady, quiet tenor | [EPIC] Krishna's charioteer. After the end at Prabhasa he carries the news to the Kurus. [OURS] a driving trainer for Bhanu. | [1] |
| `jara_hunter` | Jara the hunter | forest | ally | 18 | 3 | 40 · slim · 166 | very dark | black, tied with a cord · stubble · short | **forest**: bow; arrow with an iron tip | shaking, sorry voice | [EPIC] The hunter who mistakes Krishna's foot for a deer and shoots him. | [1] |

### Matsya (7)

| id | name | faction | role | chapters | prio | age · build · cm | skin | hair · beard · head | clothes (style) and props | voice | what the epic says (and our tags) | src |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `uttaraa` | Uttaraa, princess of Matsya | matsya | ally, mission_giver | 12-13, 15, 17-18 | 2 | 16 · slim · 156 | medium light | long black, braided · none · own | **queen**: ankle bells (dance) | young, light voice | [EPIC] Daughter of King Virata; learns dance from Brihannala (Arjuna); marries Abhimanyu; mother of Parikshit. | [1] |
| `virata` | Virata | matsya | mission_giver, ally | 12-15 | 2 | 70 · heavy · 172 | medium | grey, long · full · crown | **royal**: dice board; sword | booming, quick-tempered, then sorry | [EPIC] King of Matsya who unknowingly hosts the Pandavas in their hidden year. Strikes Kanka (Yudhishthira) with the dice in anger. Captured by Susharma and freed by Bhima. Killed by Drona on day 15. | [2] [1] [4] |
| `sudeshna` | Sudeshna | matsya | mission_giver | 12 | 2 | 50 · average · 160 | medium light | long black, jewelled · none · own | **queen**: gold ornaments | commanding alto, nervous about her brother | [EPIC] Queen of Matsya, sister of Kichaka. Takes Draupadi as her sairandhri and sends her to Kichaka's house. [OURS] Vasanti's mistress in chapter 12. | [38] [1] |
| `uttara` | Uttara (Bhuminjaya), prince of Matsya | matsya | ally, mission_giver | 12-14 | 2 | 18 · slim · 172 | medium light | black, short · none · crown | **prince**: bow; lion banner | young tenor: boastful, then scared, then brave | [EPIC] Son of Virata. Boasts he will beat the Kuru raiders, panics at the sight of their army, and becomes Arjuna's charioteer; his banner shows a lion. A "ratha". Killed on day 1 by Shalya. | [2] [14] [1] |
| `kichaka` | Kichaka | matsya | boss, rival | 12 | 2 | 40 · athletic · 186 | medium | black, oiled · moustache · turban | **warrior**: sword; gold armlets | arrogant, heavy baritone | [EPIC] Brother of Queen Sudeshna and commander of Virata's army, a suta by birth. Harasses Draupadi; Bhima kills him at night in the dancing hall. | [38] [2] [1] |
| `shveta` | Shveta, son of Virata | matsya | ally | 12, 14 | 3 | 25 · athletic · 177 | medium light | black · moustache · crown | **prince**: bow; mace | young baritone | [EPIC] Son of Virata, killed by Bhishma on day 1. | [1] |
| `jimuta` | Jimuta the wrestler | matsya | boss | 12 | 2 | 30 · heavy · 188 | medium dark | shaved head with a small tuft · moustache · bald | **wrestler**: oil; sand | bellowing bass | [EPIC] Champion wrestler at the festival of Virata; Bhima (as Vallabha) kills him in the ring. [OURS] boss of the wrestling chain in Matsya. | [2] [4] |

### Other kingdoms (17)

| id | name | faction | role | chapters | prio | age · build · cm | skin | hair · beard · head | clothes (style) and props | voice | what the epic says (and our tags) | src |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `jarasandha` | Jarasandha | magadha | boss, rival | 7 | 2 | 60 · heavy · 183 | medium dark | black and grey, oiled · full · crown | **royal**: mace; wrestling oil; a thin pale line down the middle of the body | deep, arrogant growl | [EPIC] King of Magadha, born in two halves that the rakshasa woman Jara joined (so "joined by Jara"). Keeps defeated kings captive in his hill fort. Bhima kills him in a wrestling duel of many days, tearing him in two. [OURS] the line down his body is a small visual hint of the birth story. | [30] [31] [4] [1] |
| `sahadeva_magadha` | Sahadeva, son of Jarasandha | magadha | ally | 7, 14 | 3 | 30 · average · 176 | medium dark | black · moustache · crown | **royal**: bow | careful baritone | [EPIC] Made king of Magadha after his father dies; fights for the Pandavas. | [4] |
| `shishupala` | Shishupala | chedi | rival, boss | 5, 9 | 2 | 45 · athletic · 178 | medium | black, long · moustache · crown | **royal**: sword | sneering tenor; loud in the assembly | [EPIC] King of Chedi who insults Krishna when the first honour of the rajasuya is given to him; Krishna beheads him with the discus. [TRAD] born with extra eyes and arms: we leave this out. | [1] [3] |
| `dhrishtaketu` | Dhrishtaketu | chedi | ally | 9, 13-15 | 3 | 30 · athletic · 177 | medium | black · moustache · crown | **royal**: bow | baritone | [EPIC] Son of Shishupala, king of Chedi after him; fights for the Pandavas and is killed by Drona. | [3] |
| `rukmi` | Rukmi | vidarbha | rival | 13 | 3 | 50 · heavy · 176 | medium | black and grey · full · crown | **royal**: bow | boastful baritone | [EPIC] Prince of Vidarbha, brother of Rukmini. Both sides refuse his boastful help, so he stays out of the war. | [3] |
| `shalya` | Shalya | madra | rival, boss, mission_giver | 5, 13-16 | 2 | 65 · heavy · 176 | fair | grey, long · full · crown | **royal**: spear; mace; reins (drives Karna) | sharp, sarcastic baritone | [EPIC] King of Madra, brother of Madri, uncle of the twins. Fights for Duryodhana. An "atiratha". Drives Karna's chariot on day 17 and keeps telling him he will lose. Commands on day 18; killed by Yudhishthira. [CHECK] his banner differs between translations (a goddess of the harvest, or a silver elephant). | [2] [11] [12] [1] |
| `jayadratha` | Jayadratha | sindhu | rival, boss | 5, 10-11, 13-15 | 2 | 45 · athletic · 176 | light | long black (ch11: shaved, five tufts left) · moustache · crown | **royal**: bow; silver boar banner | smooth voice that turns frightened | [EPIC] King of Sindhu, husband of Duhshala. Carries off Draupadi in the forest and is caught. Blocks the Pandavas at the wheel formation on day 13, so Abhimanyu dies alone. Arjuna vows to kill him before sunset on day 14 and does. His standard is a silver boar. [CHECK] the Pandavas shave his head leaving five tufts. | [11] [1] [3] |
| `susharma` | Susharma | trigarta | rival, boss, mission_giver | 12-15 | 2 | 55 · heavy · 174 | light | black and grey, long · full · turban | **warrior**: sword; bow; oath cloth of the sworn band | rough highland voice | [EPIC] King of Trigarta. Raids the cattle of Matsya and captures Virata. His sworn band, the Samshaptakas, vow to kill Arjuna or die and draw him away from Drona's attacks. [OURS] giver for a Kaurava-side Sainik in chapters 11-12. | [4] [2] [1] |
| `bhagadatta` | Bhagadatta | pragjyotisha | boss, rival | 8-9, 14-15 | 2 | 90 · average · 170 | medium | long, white · long · crown | **royal**: elephant goad; spear; cloth band holding up his eyelids; the elephant Supratika | creaking old voice, without fear | [EPIC] Very old king of Pragjyotisha, master of the war elephant Supratika. So old that he ties up his eyelids with a cloth band in battle; Arjuna cuts the band and kills him on day 12. [CHECK] fights Arjuna in the north during the four quarters. | [17] [18] [3] [1] |
| `bahlika` | Bahlika | bahlika | rival | 10, 13-15 | 3 | 95 · old · 168 | light | white, thin · long · crown | **royal**: mace | thin, sharp old voice | [CHECK] The oldest warrior on the field, uncle of Bhishma; killed by Bhima. | [1] |
| `bhurishravas` | Bhurishravas | bahlika | rival | 5, 13-15 | 3 | 55 · athletic · 178 | light | black and grey · full · crown | **royal**: sword; bow | noble baritone | [EPIC] Son of Somadatta of the Bahlika line. On day 14 he is about to kill Satyaki when Arjuna cuts off his arm; he sits down to die and Satyaki beheads him (a broken rule of war). | [1] |
| `somadatta` | Somadatta | bahlika | rival | 5, 13-15 | 3 | 75 · old · 172 | light | white · long · crown | **royal**: bow | old baritone | [CHECK] Father of Bhurishravas; fights for the Kauravas and dies in the night battle. | [1] |
| `sudakshina` | Sudakshina of Kamboja | kamboja | rival, vendor | 8-9, 13-15 | 3 | 40 · athletic · 180 | fair | long, brown-black · full · turban | **gandhara**: bow; woollen cloak | deep northern voice | [EPIC] King of the Kambojas, rated a "ratha". The Kambojas bring horses, skins and woollen blankets as tribute. [OURS] horse vendor in chapters 8-9. | [2] |
| `vinda` | Vinda of Avanti | avanti | rival | 13-15 | 3 | 40 · athletic · 177 | medium | black · moustache · crown | **royal**: bow; mace | baritone | [EPIC] Prince of Avanti on the Kaurava side, with his brother Anuvinda. | [3] |
| `anuvinda` | Anuvinda of Avanti | avanti | rival | 13-15 | 3 | 38 · athletic · 176 | medium | black · moustache · crown | **royal**: bow; mace | baritone | [EPIC] Prince of Avanti, brother of Vinda. | [3] |
| `shrutayu_kalinga` | Shrutayu, king of Kalinga | kalinga | boss | 14 | 3 | 50 · heavy · 175 | medium dark | black · full · crown | **royal**: spear; war elephant | shouting baritone | [EPIC] On day 2 Bhima destroys the Kalinga army. [CHECK] the king's name. [OURS] elephant boss of the day-2 mission. | [1] |
| `alambusha` | Alambusha | forest | boss | 14-15 | 3 | 35 · heavy · 205 | very dark | shaved head, wild beard · full · bald | **rakshasa**: club; bow | growl | [EPIC] Rakshasa fighting for the Kauravas; kills Iravan on day 8; later killed by Ghatotkacha. | [1] |

### Forest peoples, sages and others (10)

| id | name | faction | role | chapters | prio | age · build · cm | skin | hair · beard · head | clothes (style) and props | voice | what the epic says (and our tags) | src |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `vyasa` | Vyasa (Krishna Dvaipayana) | sages | mission_giver, ally | 1, 4, 10, 13, 17-18 | 2 | 95 · old · 168 | very dark | matted grey locks piled on the head (jata) · long · turban | **ascetic**: staff; water pot; deer skin | very deep, slow, ancient; gives no comfort, only truth | [EPIC] The sage who composes the epic and is grandfather of both houses. "Krishna" means dark: he is dark-skinned and rough-looking; Ambika closed her eyes and Ambalika turned pale when they saw him. Appears at key moments to advise. | [28] [29] [1] |
| `ekalavya` | Ekalavya | forest | ally, trainer, rival | 1, 8-9 | 1 | 16 · athletic · 168 | very dark | long, black, tied with a vine · none · short | **forest**: bow; clay figure of Drona; hunting dog | quiet, respectful; few words | [EPIC] Nishada prince whom Drona refuses to teach. He makes a clay figure of Drona and teaches himself until he shoots better than Arjuna; the dog of the royal hunt finds him. Drona asks for his right thumb as the teacher's fee and he gives it. [OURS] returns in chapters 8-9 as a grown king who shoots with his fingers. | [1] [2] [4] |
| `hiranyadhanus` | Hiranyadhanus | forest | mission_giver | 1 | 3 | 50 · athletic · 170 | very dark | grey, tied · full · turban | **forest**: bow; feather headband | deep, slow | [CHECK] King of the Nishadas, father of Ekalavya. | [1] |
| `maya` | Maya the builder | forest | mission_giver, vendor | 6-7 | 2 | 55 · average · 168 | medium | black and grey, tied · full · turban | **artisan**: measuring rod; plumb line; drawings scratched on a board | fast, excited, full of numbers | [EPIC] The Asura master-builder whom Arjuna spares in the Khandava fire. In thanks he builds the hall of Indraprastha in fourteen months, with a floor that looks like water. [OURS] giver "B" for builders in chapter 7. | [3] [1] |
| `chitrasena` | Chitrasena the Gandharva | gandharva | boss, ally | 11 | 3 | 35 · athletic · 178 | light | long, black, with flowers · moustache · crown | **gandharva**: bow; lute | musical, amused baritone | [EPIC] Chief of the Gandharvas who captures Duryodhana during the cattle expedition; the Pandavas make him let him go. [OURS] a hill clan of musicians and fighters. | [1] |
| `the_kirata` | The Kirata hunter | sages | boss | 11 | 3 | 40 · athletic · 186 | very dark | matted, piled high · full · turban | **forest**: bow; boar carcass | deep, calm, amused | [EPIC] Shiva comes as a Kirata (mountain hunter) and fights Arjuna over a boar both shot; Arjuna loses and receives the Pashupata weapon. [OURS] the game never says who he is; only the music changes. | [1] |
| `yaksha` | The Yaksha of the lake | sages | boss | 11 | 3 | 60 · slim · 200 | medium dark | long white · long · own | **ascetic**: a crane perched near him | echoing voice from the water | [EPIC] A voice at a forest lake that strikes down four brothers who drink without answering, then asks Yudhishthira questions about Dharma. [OURS] mostly a voice and a crane; the body is seen once. | [1] |
| `parashurama` | Parashurama | sages | trainer | 2, 13 | 3 | 90 · athletic · 186 | medium light | matted white locks · long · turban | **ascetic**: axe (parashu); bow | harsh, deep; old fury | [EPIC] The brahmin warrior-sage who teaches Karna (who hides that he is not a brahmin) and later curses him to forget the weapon when he needs it most. [OURS] seen only in Bhanu's memories of Karna. | [2] [1] |
| `indra_brahmin` | The begging brahmin (Indra in disguise) | sages | rival | 11 | 3 | 60 · slim · 174 | light | grey, top knot · full · turban | **guru**: begging bowl; staff | humble voice with something hidden | [EPIC] Indra, father of Arjuna, comes to Karna as a brahmin and asks for his armour and earrings; Karna cuts them off and gives them, and gets a spear that can kill once. | [24] [25] |
| `ekachakra_brahmin` | The brahmin of Ekachakra | city | mission_giver | 4 | 3 | 50 · slim · 166 | medium | grey, top knot · full · turban | **guru**: water pot | worried, kind | [EPIC] The poor brahmin who houses Kunti and her sons in Ekachakra; his family is next to be sent to Baka. | [1] |

### Our own characters: givers, friends, rivals, wanderers (31)

| id | name | faction | role | chapters | prio | age · build · cm | skin | hair · beard · head | clothes (style) and props | voice | what the epic says (and our tags) | src |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `o_armoury_master` | Shanku, armoury master of the school (giver A) | city | mission_giver, trainer | 1-3 | 1 | 55 · heavy · 170 | medium | grey, short · full · turban | **guard**: bundle of bows; wooden bird target; staff | gravel voice, shouts, secretly kind | [OURS] Not in the epic. Gives the first missions of the game (ch01_school_of_arms). Teaches the boy Sainik to carry, fetch and shoot. | [5] [4] |
| `o_arena_master` | Vegavat, master of the arena (giver R) | city | mission_giver, vendor | 2-3, 6, 9-10 | 1 | 45 · heavy · 174 | medium light | black, oiled · moustache · turban | **suta**: staff of office; tally sticks | showman's loud tenor | [OURS] Not in the epic. Runs chariot races, wrestling and contests; pays prize gold. | [5] [4] |
| `o_bhadra` | Bhadra, captain of the levy (giver S) | kuru | mission_giver, trainer | 3, 5, 8, 11, 13-16 | 1 | 50 · athletic · 174 | medium | black and grey, short · moustache · turban | **warrior**: spear; drum stick; scar across the arm | barking bass orders | [OURS] Not in the epic. The Sainik's first commander: levy (ch3), tribute column (ch8), cattle camp (ch11, Kaurava side) and his division on the Kuru side in the war. Can die on day 15. | [5] [4] |
| `o_suketu` | Suketu, Panchala captain (giver S, Pandava side) | panchala | mission_giver | 13-17 | 2 | 42 · athletic · 176 | medium dark | black, tied · full · turban | **warrior**: bow; conch | firm tenor | [OURS] Not in the epic. Division leader under Dhrishtadyumna if the Sainik chose the Pandava side. | [5] [4] |
| `o_sumukha` | Sumukha, steward of Vidura (giver V) | kuru | mission_giver | 4, 10, 13 | 2 | 48 · slim · 168 | medium | grey, top knot · stubble · turban | **minister**: lamp; bunch of keys | whispering, nervous | [OURS] Not in the epic. Gives the secret work of Vidura; finds the miner in chapter 4. | [5] [4] |
| `o_krita` | Krita, keeper of the dice (giver D) | kuru | mission_giver, vendor | 2, 9-11 | 2 | 52 · heavy · 166 | medium light | bald on top, long at the back · moustache · bald | **minister**: heap of vibhitaka nuts; counting board | soft, greedy chuckle | [OURS] Not in the epic. The akshavapa of the dice hall (a real court office). Runs the dice activity and the hall on the day of the great game. | [2] [5] |
| `o_dirghabahu` | Dirghabahu, captain of a visiting king (giver K) | kosala | mission_giver | 5 | 3 | 40 · athletic · 178 | medium | black · full · turban | **guard**: spear | proud baritone | [OURS] Not in the epic. Captain of the king of Kosala at the svayamvara; the Sainik serves as his retainer. | [5] [4] |
| `o_vishvaka` | Vishvaka, Pandava builder (giver B) | pandava | mission_giver, vendor | 6-7, 9, 11 | 2 | 40 · average · 170 | medium dark | black, tied · full · turban | **artisan**: measuring cord; adze | cheerful worker's voice | [OURS] Not in the epic. Foreman of the walls of Indraprastha and of Maya's hall; later the Pandava-side helper in exile. | [5] [4] |
| `o_nila` | Nila, Nishada tracker (giver N, companion) | forest | mission_giver, ally | 6-8, 11-12, 14-15, 17-18 | 2 | 20 · athletic · 160 | very dark | long, black, tied with a vine · none · own | **forest_woman**: bow; skinning knife; dog | low, few words, dry humour | [OURS] Not in the epic. The Nishada tracker from the missions document: guide in the forest and a companion in deeds. Friend of Ekalavya's people. | [5] [4] |
| `o_shona` | Shona, Magadha contact (giver M) | magadha | mission_giver, vendor | 7 | 3 | 35 · average · 158 | medium dark | long black bun · none · own | **village_woman**: jar of sura; keys of the hill gate | warm, low, careful | [OURS] Not in the epic. Sells sura near the hill gate of Girivraja and knows the paths over the five hills. | [5] [4] |
| `o_sudatta` | Sudatta, gate steward (giver G) | pandava | mission_giver | 9 | 3 | 50 · average · 170 | medium | grey · full · turban | **minister**: staff of the gate | formal, polite | [OURS] Not in the epic. Runs the gates, guests and gifts at the rajasuya. | [5] [4] |
| `o_matsya_chamberlain` | Vrishabha, chamberlain of Matsya (giver M) | matsya | mission_giver | 12 | 3 | 60 · slim · 168 | medium | white · full · turban | **minister**: staff | fussy, old | [OURS] Not in the epic. Hires guards and herdsmen for Virata's palace. | [5] [4] |
| `o_dridha` | Dridha, captain of the envoys' escort (giver E) | city | mission_giver | 13 | 3 | 45 · athletic · 178 | medium | black · moustache · turban | **guard**: spear; white envoy flag | calm, low | [OURS] Not in the epic. Leads the escorts of Sanjaya and Krishna on the envoys' roads (deed "The Envoy's Road"). | [5] [4] |
| `o_bahu` | Bahu, captain of the Kuru cattle camp (giver S, Kaurava side) | kuru | mission_giver | 11-12 | 3 | 45 · heavy · 172 | medium light | black · full · turban | **guard**: spear; horn | loud and lazy | [OURS] Not in the epic. Kaurava-side giver in the forest years and the raid on Matsya. | [5] [4] |
| `o_ashvajit` | Ashvajit, captain of the horse escort (giver H) | pandava | mission_giver | 18 | 3 | 50 · athletic · 176 | medium | grey · full · turban | **warrior**: spear; horse whip | steady baritone | [OURS] Not in the epic. Leads the guard that follows the sacrificial horse for a year. | [5] [4] |
| `o_kshema` | Kshema, the Sainik's friend | kuru | ally | 1-16 | 2 | 25 · average · 170 | medium dark | black, short · stubble · turban | **guard**: spear; hide shield | loud, joking tenor | [OURS] Not in the epic. Childhood friend and fellow foot soldier (like Lamar in GTA V). Can die on day 13 outside the wheel, depending on choices. | [5] [4] |
| `o_gauri` | Gauri, the Sainik's mother | kuru | ally, vendor | 1-18 | 2 | 50 · slim · 155 | medium dark | long, grey streaks, bun · none · own | **village_woman**: potter's wheel; water pot | gentle, worried, teasing | [OURS] Not in the epic. A potter widow at the edge of Hastinapura; the Sainik's home and save point. Sells pots. | [4] |
| `o_sharada` | Sharada, head of the palace attendants | kuru | mission_giver, trainer | 1-2, 4, 10, 13, 17 | 2 | 55 · average · 158 | medium | grey, in a bun · none · own | **elder_queen**: keys; hair oil | dry, sharp alto | [OURS] Not in the epic. Vasanti's teacher in hairdressing, manners and listening. | [5] [4] |
| `o_dyuman` | Dyuman, Bhanu's father | anga | ally, trainer | 2-3, 10, 16 | 3 | 62 · slim · 168 | medium | grey, long · full · turban | **suta**: goad; old lute | cracked, warm | [OURS] Not in the epic. An old suta who drove for Adhiratha; teaches Bhanu the songs. | [5] [4] |
| `o_ashu` | Ashu, rival charioteer | gandhara | rival | 2-3, 6, 9-10, 13 | 2 | 24 · slim · 170 | light | black, oiled · moustache · turban | **suta**: whip | cocky tenor | [OURS] Not in the epic. Drives Gandhara horses for Shakuni's stable; Bhanu's rival in every race. | [5] [4] |
| `o_kanaka` | Kanaka, spy of Shakuni | gandhara | rival, boss | 4, 9-13 | 2 | 40 · slim · 170 | light | black · moustache · turban | **gandhara**: dice bag; poison vial; many disguises | smooth, many accents | [OURS] Not in the epic. Vasanti's rival: a Gandhara watcher who works for Shakuni. | [2] [5] |
| `o_w_singing_suta` | Ruru, the singing suta | city | ally, mission_giver | 2-18 | 3 | 60 · slim · 168 | medium | grey · full · turban | **suta**: lute; staff | distinct, memorable voice (wanderers need character) | [OURS] Not in the epic. Wanderer chain (3-5 missions). Collects stories for his songs; pays for news of great deeds. | [5] |
| `o_w_gambler` | Kitava, the gambler | city | ally, mission_giver | 2-12 | 3 | 40 · slim · 168 | medium | long black · full · turban | **minister**: empty purse; nuts for dice | distinct, memorable voice (wanderers need character) | [OURS] Not in the epic. Wanderer chain (3-5 missions). Has lost everything at dice; echo of the gambler's lament (Rigveda 10.34). | [5] |
| `o_w_nishada_boy` | Shabara, the Nishada boy | city | ally, mission_giver | 6-12 | 3 | 13 · slim · 150 | very dark | long black · none · turban | **forest**: small bow | distinct, memorable voice (wanderers need character) | [OURS] Not in the epic. Wanderer chain (3-5 missions). Wants to learn the bow but no school will take him (echo of Ekalavya). | [5] |
| `o_w_ascetic` | The wandering ascetic | city | ally, mission_giver | 3-18 | 3 | 70 · old · 168 | dark | grey · long · turban | **ascetic**: staff; water pot | distinct, memorable voice (wanderers need character) | [OURS] Not in the epic. Wanderer chain (3-5 missions). Asks riddles of Dharma (echo of the Yaksha). | [5] |
| `o_w_horse_trader` | Paktha, horse trader from Gandhara | city | ally, mission_giver | 3-13 | 3 | 45 · heavy · 168 | fair | long black · full · turban | **gandhara**: halter ropes; woollen cloak | distinct, memorable voice (wanderers need character) | [OURS] Not in the epic. Wanderer chain (3-5 missions). Sells north-western horses, some of them stolen. | [5] |
| `o_w_cowherd_widow` | Yamuna, the cowherd widow | city | ally, mission_giver | 3-12 | 3 | 38 · slim · 158 | medium dark | long black · none · own | **mourning**: cattle staff | distinct, memorable voice (wanderers need character) | [OURS] Not in the epic. Wanderer chain (3-5 missions). Raiders took her husband's cattle. | [5] |
| `o_w_old_charioteer` | Sumantu, the old charioteer | city | ally, mission_giver | 6-16 | 3 | 68 · old · 168 | medium | grey · long · turban | **suta**: broken whip | distinct, memorable voice (wanderers need character) | [OURS] Not in the epic. Wanderer chain (3-5 missions). Lost his master in a raid; wants one last race. | [5] |
| `o_w_smith_daughter` | Ayasi, the smith's daughter | city | ally, mission_giver | 3-15 | 3 | 22 · athletic · 158 | medium dark | long black · none · own | **village_woman**: hammer; tongs | distinct, memorable voice (wanderers need character) | [OURS] Not in the epic. Wanderer chain (3-5 missions). Runs the forge alone; iron is new and costly. | [5] |
| `o_w_naga_refugee` | Arbuda, the Naga refugee | city | ally, mission_giver | 6-18 | 3 | 35 · slim · 168 | medium dark | long black · full · turban | **naga_chief**: bundle; snake amulet | distinct, memorable voice (wanderers need character) | [OURS] Not in the epic. Wanderer chain (3-5 missions). His village burned at Khandava; later he repays. | [5] |
| `o_w_physician` | Bhishak, the physician | city | ally, mission_giver | 2-18 | 3 | 55 · slim · 168 | medium | grey · full · turban | **guru**: herb bag; grinding stone | distinct, memorable voice (wanderers need character) | [OURS] Not in the epic. Wanderer chain (3-5 missions). A healer who gathers herbs; carries the wounded. | [5] |

### Looks (outfit and age stages) of the main cast

Each look is a slot set (01-characters-tech.md, part 2.2) on the same body, not a new character.

| id | looks |
|---|---|
| `p_sainik` | boy armoury hand, age 14 (ch1-2); recruit, age 17 (ch3-5); soldier (ch6-13); war veteran with scars (ch14-17); grey elder, age 60 (ch18) |
| `p_bhanu` | young driver, age 18 (ch2-5); race champion (ch6-10); Karna's second driver (ch11-16); old bard (ch18) |
| `p_vasanti` | girl helper, age 12 (ch1-2); attendant (ch4-10); spy in disguise: ascetic, merchant wife, nun (any chapter); mourning white (ch17); head of attendants (ch18) |
| `bhishma` | regent in his 50s (ch1 flashback, grey beard); elder (ch1-13); war (armour, white); on the bed of arrows (ch14-17) |
| `dhritarashtra` | king (ch1-13); old king listening to Sanjaya (ch14-16); forest hermit (ch18) |
| `gandhari` | queen with blindfold (all); mourning white (ch17); forest hermit (ch18) |
| `vidura` | chamberlain (ch1-13); forest ascetic, thin (ch18) |
| `kunti` | young widow, age 35 (ch1-5); elder (ch6-17); forest hermit (ch18) |
| `kripa` | teacher (ch1-13); war (ch14-17) |
| `drona` | teacher, age 60 (ch1-5); old teacher (ch10-13); war commander (ch14-15) |
| `ashvatthama` | student boy (ch1-3); warrior (ch5-16); night raider, dark cloth (ch17); wanderer without the gem, wound on the forehead (ch18 cameo) |
| `sanjaya` | envoy (ch13); narrator at the king's side (ch14-16) |
| `vikarna` | prince (ch1-10); war (ch14-15) |
| `duryodhana` | boy prince (ch1-3); crown prince (ch4-13); war commander-king (ch14-16); broken on the lake shore (ch17) |
| `duhshasana` | boy (ch1-3); prince (ch10-13); war (ch14-16) |
| `karna` | young challenger with golden armour, age 20 (ch2-5); king of Anga (ch9-11); without armour, scar on the chest (ch13-16) |
| `adhiratha` | old suta (ch2); very old (ch13) |
| `shakuni` | court adviser (ch1-13); war (ch14-16) |
| `uluka` | envoy (ch13); war (ch14-16) |
| `yudhishthira` | student (ch1-3); crown prince (ch4-8); emperor at the rajasuya (ch9); exile in bark cloth (ch11); Kanka the brahmin (ch12); war (ch14-16); old king (ch18) |
| `bhima` | boy (ch1-3); young giant (ch4-9); exile (ch11); Vallabha the cook (ch12); war, blood-marked (ch14-17) |
| `arjuna` | student (ch1-3); brahmin disguise (ch5); prince (ch6-9); exile hunter (ch11); Brihannala, woman's dress and bangles (ch12); war (ch14-16); horse escort (ch18) |
| `nakula` | student (ch1-3); prince (ch4-10); Granthika the horse-keeper (ch12); war (ch14-16) |
| `sahadeva` | student (ch1-3); prince (ch4-10); Tantripala the cattle overseer (ch12); war (ch14-16) |
| `draupadi` | bride, age 18 (ch5); queen (ch6-9); dice hall, one cloth, hair loose (ch10); exile (ch11); Malini the sairandhri (ch12); war camp (ch13-16); mourning (ch17) |
| `abhimanyu` | child (ch9-10); bridegroom (ch12); war (ch14-15) |
| `subhadra` | young bride (ch6); queen (ch9-13); mourning (ch15-17) |
| `hidimbi` | forest woman (ch4); mourning mother (ch15) |
| `ghatotkacha` | young giant (ch11); war (ch13-15) |
| `ulupi` | princess (ch6); queen (ch18) |
| `chitrangada` | princess (ch6); queen mother (ch18) |
| `uttaraa` | dance pupil (ch12); young widow (ch15-17); queen mother (ch18) |
| `drupada` | king, age 45 (ch3); father of the bride (ch5); old ally (ch13-15) |
| `dhrishtadyumna` | prince, age 18 (ch5); commander (ch13-16) |
| `shikhandi` | young prince (ch5); war (ch13-16) |
| `krishna` | young chief (ch5-9); envoy (ch13); charioteer (ch14-16); old chief (ch18) |
| `balarama` | young chief (ch5-9); pilgrim (ch13); judge at the duel (ch16); old (ch18) |
| `satyaki` | young (ch5-9); war (ch13-16); old (ch18) |
| `kritavarma` | war (ch13-17); old (ch18) |
| `virata` | king (ch12); old ally (ch13-15) |
| `uttara` | prince (ch12); war (ch14) |
| `shishupala` | suitor at the svayamvara (ch5); king at the rajasuya (ch9) |
| `shalya` | king (ch5, ch13); war (ch14-16) |
| `jayadratha` | king (ch5-10); shamed, shaved head (ch11); war (ch14-15) |
| `susharma` | raider king (ch12); war (ch14-15) |
| `bhagadatta` | tributary king (ch8-9); war on the elephant (ch14-15) |
| `ekalavya` | youth (ch1); adult king without a thumb, age 35 (ch8-9) |
| `takshaka` | chief (ch6); old, in the epilogue (ch18) |
| `maya` | refugee (ch6); master builder (ch7) |
| `o_bhadra` | captain (ch3-13); war (ch14-16) |
| `o_vishvaka` | builder (ch6-9); exile (ch11) |
| `o_kshema` | boy (ch1-2); soldier (ch3-16) |
| `o_gauri` | mother (ch1-13); old (ch14-18) |
| `o_kanaka` | courtier (all); disguised ascetic; disguised merchant |

---

## Part 4 · Ambient people (our "peds")

### 4.1 How it works [OURS]

- Same system as GTA (01-characters-tech.md, part 1.3 and 2.2): one shared skeleton, component slots, many textures.
- **Names:** `<kind>_<sex>_<age>_<region>_<role>_<nn>`, for example `a_m_y_kuru_farmer_03`. The JSON lists the
  *types*; each type has `variants` (different heads, bodies and clothes) and can appear in every region of `regions`.
- **Kingdom colours.** Like gang colours in GTA, every kingdom has its colours on sash, turban border and banner. One
  variant in 12 colour sets gives 12 different-looking people. This is cheap (a texture tint) and helps the player read
  "who is who" in a crowd and in battle.
- **Population.** Which types appear where and when is the `population.json` of 01-characters-tech.md (2.4), with 12 time
  slots of two hours. Scenarios (`WORLD_HUMAN_`-style points) are listed per type (`scenarios`).
- **Women, children and old people** are in every group where they would really be. The army is men only (the epic does not
  show women soldiers), but camp followers, mourners and refugees include women and children.
- **Styles.** `farmer`, `porter`, `merchant`, `townsman` are the `TOWN` styles of `pipeline/extras.py`; the others are
  `wardrobe.STYLES` or the new styles of Part 6 (given as `style_spec`).

| kingdom (region id) | colours [OURS] | special people |
|---|---|---|
| Kuru, Hastinapura (`kuru`) | crimson and gold | the school, the dice hall, the hundred brothers |
| Pandava, Indraprastha (`indraprastha`) | white and sky blue | builders, Maya's hall |
| Panchala (`panchala`) | saffron and green | river people of the Ganga |
| Matsya (`matsya`) | leaf green and cream | cowherds, wrestlers |
| Vrishni, Dwaraka (`vrishni`) | yellow and dark blue | sailors, Narayani cowherd soldiers |
| Magadha (`magadha`) | indigo and black | wrestlers, the hill fort |
| Gandhara (`gandhara`) | brown, ochre, wool | horse traders |
| Madra (`madra`) | white and silver | |
| Sindhu (`sindhu`) | sky blue and silver | Abhira raiders in chapter 18 |
| Trigarta (`trigarta`) | grey and red | the sworn band |
| Anga (`anga`) | gold and orange (the Sun) | Karna's men, Bhanu's family |
| Chedi (`chedi`) | purple and gold | |
| forest, villages | undyed earth colours | Nishadas, Nagas, Kiratas, forest clans |

### 4.2 Ambient types

#### Town and village (18 types, 125 variants)

| id | type | sex | ages | where | variants | style | props | scenarios | job | from ch. | prio | notes | src |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `a_farmer` | Farmer | male | young, middle, old | cities and villages | 10 | farmer | wooden plough, sickle, grain bundle | PLOUGH_FIELD, CARRY_BUNDLE, SIT_SHADE | - | 1 | 1 | [EPIC/HIST] rice, barley, wheat, sesame, beans are grown. [OURS] most common man outside the walls. | [2] [44] |
| `a_farmwoman` | Farm woman | female | young, middle, old | cities and villages | 10 | village_woman | basket, winnowing fan, water pot | WINNOW_GRAIN, CARRY_POT_HEAD | - | 1 | 1 | [OURS] works fields, threshes, carries water. | [2] |
| `a_porter` | Porter | male | young, middle | all cities | 6 | porter | shoulder pole, bundle | CARRY_BUNDLE | - | 1 | 1 | [OURS] carries goods at gates and river steps. | [4] |
| `a_merchant` | Merchant (vaidehaka) | male | middle, old | all cities | 8 | merchant | balance scales, cloth bale, gold weights | SELL_FROM_MAT, TALK_GROUP | - | 1 | 1 | [EPIC/HIST] no coins: trade in cattle, grain, gold by weight (nishka). Weights, not coins. | [2] |
| `a_townsman` | Townsman | male | young, middle, old | all cities | 12 | townsman | walking stick, shoulder cloth | TALK_GROUP, SIT_STEPS, WALK | - | 1 | 1 | [OURS] general crowd. Kingdom colours on sash and turban. | [4] |
| `a_townswoman` | Townswoman | female | young, middle, old | all cities | 12 | village_woman | water pot, basket, child on the hip | CARRY_POT_HEAD, TALK_GROUP | - | 1 | 1 | [OURS] general crowd. | [4] |
| `a_child` | Child | both | child | everywhere | 12 | porter | wooden toy cart, ball, stick | PLAY_RUN, PLAY_GAME | - | 1 | 1 | [OURS] children need their own small skeleton scale (height 110-150 cm: outside the 120 cm test floor for the smallest, so they stay ambient, not roster). | [4] |
| `a_elder` | Old person | both | old | everywhere | 8 | townsman | staff, shawl | SIT_STEPS, SIT_SHADE | - | 1 | 1 | [OURS] slow walk style (100STYLE "old"). | [4] |
| `a_water_carrier` | Water carrier | both | young, middle | everywhere | 6 | porter | two pots on a pole, clay jar | CARRY_POT_HEAD, FILL_AT_WELL | - | 1 | 1 | [OURS] | [4] |
| `a_garland_seller` | Flower and garland seller (malakara) | female | young, middle | all cities | 4 | village_woman | garlands, flower basket | SELL_FROM_MAT | - | 1 | 2 | [GUESS] garland makers fit the period; garlands appear at the svayamvara. | [1] |
| `a_milk_seller` | Milk and ghee seller (gopi) | female | young, middle | cities and villages | 4 | village_woman | milk pot, ghee jar | CARRY_POT_HEAD, SELL_FROM_MAT | - | 1 | 2 | [EPIC/HIST] milk products, cattle wealth. | [2] [43] |
| `a_cook` | Cook | male | young, middle | all cities | 4 | porter | ladle, pot | COOK_FIRE | - | 1 | 2 | [EPIC] Bhima works as the royal cook Vallabha; cooks are listed occupations. | [2] |
| `a_barber` | Barber | male | middle, old | all cities | 3 | townsman | razor, mirror of polished metal | SHAVE_CLIENT | - | 1 | 3 | [EPIC] barber is a listed occupation. | [2] |
| `a_washer` | Washerman / washerwoman | both | young, middle | cities and villages | 6 | porter | cloth bundle, beating stone | WASH_CLOTH_RIVER | - | 1 | 2 | [EPIC] washerman is a listed occupation. | [2] |
| `a_sweeper` | Sweeper | both | young, middle, old | all cities | 4 | porter | broom | SWEEP | - | 1 | 3 | [OURS] | [4] |
| `a_mendicant` | Beggar / wandering mendicant | male | middle, old | everywhere | 6 | ascetic | bowl, staff | BEG, SIT_SHADE | - | 1 | 2 | [OURS] the "atithi" guest random event. | [5] |
| `a_dice_player` | Dice player | male | young, middle | all cities | 6 | townsman | vibhitaka nuts | PLAY_DICE | aksha | 2 | 1 | [VEDIC] dice of vibhitaka nuts; Rigveda 10.34. | [2] |
| `a_drinker` | Sura drinker | male | young, middle | all cities | 4 | townsman | clay cup | DRINK_SIT, BRAWL | - | 1 | 3 | [EPIC/HIST] sura is grain beer. | [2] |

#### Learning (7 types, 33 variants)

| id | type | sex | ages | where | variants | style | props | scenarios | job | from ch. | prio | notes | src |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `a_brahmin_student` | Brahmin student (brahmachari) | male | child, young | everywhere | 6 | guru | staff, deer skin, alms bowl | CHANT_GROUP, BEG | - | 1 | 1 | [EPIC] students live with the teacher and tend cattle and fire. | [2] |
| `a_priest` | Priest at the fire (ritvik / purohita) | male | middle, old | everywhere | 6 | guru | ladle, ghee pot, kusha grass | PRAY_FIRE | - | 1 | 1 | [HIST] worship is fire sacrifice in the open, no temples, no idols. | [1] |
| `a_ascetic` | Ascetic (tapasa) | both | middle, old | everywhere | 6 | ascetic | water pot, staff, bark cloth | MEDITATE, BATHE_RIVER | - | 1 | 2 | [EPIC] forest hermitages (ashramas). | [2] |
| `a_physician` | Physician (bhishaj) | male | middle, old | all cities | 3 | guru | herb bag | TREAT_WOUNDED | - | 1 | 2 | [VEDIC] bhishaj is a known occupation. | [2] |
| `a_bard` | Bard (suta / magadha singer) | male | young, middle, old | all cities | 4 | suta | lute (vina) | SING_GROUP | - | 1 | 2 | [EPIC] sutas and magadhas sing the deeds of kings. [GUESS] instrument shapes. | [2] |
| `a_musician` | Drummer and musician | both | young, middle | all cities | 4 | townsman | drum, flute, conch | PLAY_MUSIC | - | 1 | 2 | [OURS] festivals. | [5] |
| `a_dancer` | Dancer (nartaki) | female | young | all cities | 4 | queen | ankle bells | DANCE | - | 1 | 2 | [EPIC] Arjuna as Brihannala teaches dance to the women of Matsya. | [2] |

#### Crafts (9 types, 37 variants)

| id | type | sex | ages | where | variants | style | props | scenarios | job | from ch. | prio | notes | src |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `s_rathakara` | Chariot-maker (rathakara) | male | young, middle, old | all cities | 4 | artisan | wheel, adze | HAMMER_WHEEL | rathakara | 3 | 1 | [VEDIC] honoured craft, a ratnin in some lists. | [2] [4] |
| `s_karmara` | Smith (karmara) | male | young, middle | all cities | 4 | artisan | hammer, tongs, bellows | HAMMER_ANVIL | karmara | 3 | 1 | [ARCH] iron arrowheads and spearheads at Hastinapura and Atranjikhera; copper still common. | [2] [4] |
| `s_takshan` | Carpenter (takshan) | male | young, middle | all cities | 4 | artisan | adze, saw | CARVE_WOOD | - | 1 | 2 | [VEDIC] takshan. | [2] |
| `s_potter` | Potter (kulala) | both | young, middle, old | cities and villages | 6 | artisan | wheel, Painted Grey Ware bowls | THROW_POT | - | 1 | 1 | [ARCH] Painted Grey Ware pottery. | [2] [44] |
| `s_weaver` | Weaver | both | young, middle | cities and villages | 6 | village_woman | loom, thread | LOOM | - | 1 | 2 | [VEDIC] weaving; [CHECK] the word vaya. | [2] |
| `s_leatherworker` | Leather worker | male | young, middle | all cities | 3 | artisan | hide, awl | WORK_LEATHER | - | 1 | 3 | [HIST] leatherworkers among craft groups. | [2] |
| `s_bowyer` | Bow-maker and arrow-maker | male | middle, old | all cities | 4 | artisan | bow staves, feathers, arrowheads | FLETCH_ARROWS | - | 1 | 2 | [GUESS] needed by any army of archers. | [2] |
| `s_goldsmith` | Goldsmith | male | middle, old | all cities | 3 | merchant | small hammer, nishka necklaces | WORK_GOLD | - | 1 | 3 | [VEDIC] nishka and rukma ornaments. | [2] |
| `s_basket_maker` | Basket and mat maker | female | young, middle, old | cities and villages | 3 | village_woman | reeds | WEAVE_BASKET | - | 1 | 3 | [OURS] | [4] |

#### River (3 types, 18 variants)

| id | type | sex | ages | where | variants | style | props | scenarios | job | from ch. | prio | notes | src |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `s_navika` | Ferryman (navika) | male | young, middle, old | cities and villages | 4 | porter | oar, pole | ROW_BOAT | navika | 1 | 1 | [EPIC] Satyavati rows a ferry. | [2] [4] |
| `s_fisher` | Fisher (dhivara) | both | young, middle | cities and villages | 6 | porter | net, fish basket | CAST_NET | - | 1 | 2 | [EPIC] Satyavati is raised by a fisher chief. | [2] |
| `a_bather` | Bather at the river steps | both | young, middle, old | cities and villages | 8 | porter | water pot, wet cloth | BATHE_RIVER, PRAY_SUN | - | 1 | 2 | [HIST] tirthas are bathing places. | [1] |

#### Herders and roads (12 types, 58 variants)

| id | type | sex | ages | where | variants | style | props | scenarios | job | from ch. | prio | notes | src |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `s_gopa` | Cattle guard (gopa) | male | young, middle | cities and villages | 6 | farmer | staff, spear, horn | HERD_CATTLE, MILK_COW | gopa | 1 | 1 | [EPIC] cattle raids in Matsya. | [2] [4] |
| `s_ashvapala` | Horse-keeper (ashvapala) | male | young, middle | all cities | 4 | suta | brush, halter | GROOM_HORSE | ashva | 3 | 1 | [EPIC] Nakula as Granthika. | [2] [4] |
| `s_mahout` | Elephant keeper (mahout) | male | young, middle, old | kuru, indraprastha, panchala, matsya, magadha, vrishni, gandhara, madra, sindhu, trigarta, anga, chedi, forest | 4 | porter | goad (ankusha), rope | RIDE_ELEPHANT, WASH_ELEPHANT | - | 1 | 2 | [EPIC] elephant-keeper is a listed occupation. [HIST] war elephants in this period are uncertain. | [2] |
| `s_shepherd` | Shepherd and goatherd | both | child, young, middle | cities and villages | 4 | farmer | crook | HERD_SHEEP | - | 1 | 3 | [ARCH] sheep and goat bones at PGW sites. | [43] |
| `s_hunter` | Hunter (vyadha) | male | young, middle | forest, villages | 4 | forest | bow, net, dogs | HUNT_TRACK | mrigaya | 1 | 2 | [EPIC] royal hunts. | [2] [4] |
| `s_cart_driver` | Bullock-cart driver | male | young, middle, old | cities and villages | 6 | farmer | goad | DRIVE_CART | - | 1 | 1 | [HIST] carts at about 3 km/h. | [1] |
| `a_caravan` | Caravan merchant and guard (sarthavaha) | male | young, middle | cities and villages | 6 | merchant | pack bundles, spear | TRAVEL_CARAVAN, CAMP_FIRE | - | 3 | 2 | [LATER] caravan leader in Arthashastra and Buddhist stories. | [2] |
| `a_pilgrim` | Pilgrim to the bathing places | both | middle, old | cities and villages | 6 | ascetic | staff, water pot | WALK_PILGRIM, BATHE_RIVER | - | 8 | 2 | [EPIC] tour of the sacred fords. | [5] |
| `a_horse_trader` | Horse trader of the north-west | male | middle | gandhara, kamboja, kuru | 4 | gandhara | woollen blanket, halters | LEAD_HORSES | - | 2 | 2 | [EPIC] Kamboja tribute of horses, skins and woollen blankets. | [2] |
| `a_sea_trader` | Sailor and sea trader of Dwaraka | male | young, middle | vrishni | 4 | porter | rope, bale | LOAD_BOAT | - | 13 | 3 | [GUESS] Dwaraka is a sea city. | [3] |
| `a_bandit` | Road robber | male | young, middle | villages, forest | 6 | night | club, knife, face cloth | AMBUSH | - | 1 | 2 | [OURS] random events at crossings. | [5] |
| `a_abhira` | Abhira raider | male | young, middle | sindhu, villages | 4 | forest | staff, bow | AMBUSH | - | 18 | 3 | [EPIC] Abhiras rob Arjuna's column of refugees from Dwaraka. | [1] |

#### Court (14 types, 79 variants)

| id | type | sex | ages | where | variants | style | props | scenarios | job | from ch. | prio | notes | src |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `s_palace_guard` | Palace guard | male | young, middle | all cities | 12 | guard | spear, hide shield | GUARD_STAND, GUARD_PATROL | - | 1 | 1 | [GUESS] gate guards and watchmen. | [5] |
| `s_doorkeeper` | Doorkeeper (dvarapala / pratihari) | both | middle | all cities | 4 | guard | staff of office | GUARD_STAND | - | 1 | 2 | [EPIC] doorkeepers at the hall. | [4] |
| `s_minister` | Minister (amatya) | male | middle, old | all cities | 6 | minister | staff, mala | TALK_GROUP, WALK | - | 1 | 2 | [EPIC] court officers. | [2] |
| `s_courier` | Courier (palagala) | male | young | all cities | 3 | guard | white cloth of message | RUN_MESSAGE | palagala | 1 | 1 | [VEDIC] the palagala is a ratnin; messages are spoken. | [2] [4] |
| `s_herald` | Herald (suta of the court) | male | middle | all cities | 3 | suta | conch, staff | ANNOUNCE | - | 1 | 2 | [EPIC] sutas announce and carry news. | [2] |
| `s_attendant` | Palace attendant (dasi) | female | young, middle | all cities | 8 | maid | fan (chamara), tray, lamp | FAN_ROYAL, CARRY_TRAY | - | 1 | 1 | [EPIC] Vidura is the son of a palace maid. | [28] |
| `s_sairandhri` | Hairdresser (sairandhri) | female | young, middle | all cities | 3 | maid | comb, oil | DRESS_HAIR | - | 4 | 2 | [EPIC] Draupadi's disguise in Matsya. | [2] |
| `s_old_chamberlain` | Old chamberlain of the women's quarters (kanchuki) | male | old | all cities | 2 | minister | cane | GUARD_STAND | - | 1 | 3 | [LATER] the word is from later drama; we use the role. | [2] |
| `s_malla` | Wrestler (malla) | male | young, middle | all cities | 6 | wrestler | oil, clubs for training | WRESTLE_TRAIN | malla | 2 | 1 | [EPIC] wrestling at festivals. | [2] [4] |
| `s_royal_cook` | Royal cook | male | middle | all cities | 3 | porter | big pot | COOK_FIRE | - | 1 | 3 | [EPIC] Vallabha. | [2] |
| `s_vassal_king` | Visiting king and his retinue | male | young, middle, old | all cities | 10 | royal | crown, gift bundles, umbrella (chhatra) | WALK_PROCESSION | - | 5 | 2 | [EPIC] kings at the svayamvara and the rajasuya bring tribute. Kingdom colours make 10 bodies look like 40 kings. | [2] [1] |
| `s_queen_attendants` | Noble lady | female | young, middle, old | all cities | 8 | queen | ornaments | TALK_GROUP, WALK_PROCESSION | - | 1 | 2 | [OURS] women of the court. | [4] |
| `s_spy` | Secret watcher in disguise (gudhapurusha) | both | young, middle | everywhere | 8 | townsman | disguise sets: student, lapsed ascetic, householder, merchant, ascetic, nun, assassin, poisoner | WATCH, FOLLOW | gudha | 4 | 2 | [LATER] the eight spy types of Arthashastra 1.11-12, used as a game system. One body, eight slot sets. | [2] |
| `s_tax_collector` | Collector of the king's share (bhagadugha) and escort | male | middle | cities and villages | 3 | minister | tally sticks, grain measure | COLLECT_SHARE | bali | 4 | 2 | [VEDIC] bali and bhaga. | [2] [4] |

#### Army (16 types, 107 variants)

| id | type | sex | ages | where | variants | style | props | scenarios | job | from ch. | prio | notes | src |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `s_padati` | Foot soldier (padati) | male | young, middle | all cities | 12 | guard | spear, hide shield, dagger | MARCH, GUARD_STAND, FIGHT | - | 3 | 1 | [EPIC] a patti = 1 chariot, 1 elephant, 3 horse, 5 foot. 12 variants x kingdom colours. | [2] [4] |
| `s_archer` | Foot archer | male | young, middle | all cities | 8 | warrior | bow, quiver | SHOOT_LINE | - | 3 | 1 | [EPIC/HIST] bow and iron-tipped arrows. | [2] |
| `s_swordsman` | Sword and shield man | male | young, middle | all cities | 6 | warrior | sword, shield | FIGHT | - | 3 | 2 | [HIST] sword, dagger, axe in the period. | [2] |
| `s_rathin` | Chariot warrior (rathin) | male | young, middle | all cities | 6 | prince | bow, banner | RIDE_CHARIOT | - | 3 | 1 | [EPIC] chariot archers are the elite; grades ardharathi to maharathi. | [2] [4] |
| `s_sarathi` | Charioteer (sarathi) | male | young, middle | all cities | 6 | suta | reins, goad | DRIVE_CHARIOT | suta | 2 | 1 | [EPIC] drivers must not be struck (rules of war). | [2] |
| `s_cavalry` | Horseman (no stirrups) | male | young, middle | all cities | 6 | guard | lance, sword | RIDE_HORSE | - | 3 | 2 | [HIST] no stirrups or built saddles yet: a cloth pad only. | [1] |
| `s_elephant_crew` | War-elephant crew (mahout and two fighters) | male | young, middle | all cities | 4 | guard | goad, javelins, bow | RIDE_ELEPHANT | - | 8 | 2 | [EPIC] fourfold army; Bhagadatta's elephant. [HIST] massed war elephants this early are uncertain. | [2] [17] |
| `s_standard_bearer` | Standard bearer | male | young, middle | all cities | 3 | guard | banner pole | MARCH | - | 3 | 2 | [EPIC] every great warrior has his own standard. | [11] |
| `s_drummer` | Drummer and conch blower | male | young, middle | all cities | 4 | guard | war drum, conch | PLAY_DRUM | - | 3 | 2 | [EPIC] they must not be struck (rules of war). | [2] |
| `s_stretcher` | Stretcher bearer and torch bearer | male | young, middle | all cities | 4 | porter | stretcher, torch | CARRY_WOUNDED, HOLD_TORCH | - | 14 | 2 | [OURS] Sainik roles in ch14-15. | [4] |
| `s_camp_follower` | Camp follower (cook, water, smith, washer) | both | young, middle, old | all cities | 8 | porter | pots, firewood | COOK_FIRE, CARRY_BUNDLE | - | 13 | 2 | [OURS] the war camp hub. | [5] |
| `s_samshaptaka` | Sworn band of Trigarta (samshaptaka) | male | young, middle | trigarta | 6 | warrior | sword, bow, oath cloth | FIGHT | - | 12 | 2 | [EPIC] vow to kill Arjuna or die. | [4] [1] |
| `s_narayani` | Narayani soldier (Vrishni cowherd army) | male | young, middle | vrishni | 6 | guard | staff, spear, sling | FIGHT, MARCH | - | 13 | 2 | [EPIC] Krishna's army that fights for Duryodhana. | [1] [41] |
| `c_kaurava_brother` | A son of Dhritarashtra (the hundred) | male | middle | kuru | 12 | prince | mace, bow | RIDE_CHARIOT, FIGHT | - | 1 | 2 | [EPIC] the hundred brothers. Named variants (to check): Durmukha, Vivimshati, Chitrasena, Durmarshana, Jaya, Sulochana... built as 12 bodies with name tags. | [1] |
| `a_widow` | Mourner and war widow | female | young, middle, old | all cities | 8 | mourning | lamp, water pot | MOURN, WALK_SLOW | - | 17 | 2 | [EPIC] the women's lament (Stri Parva). | [1] |
| `a_refugee` | Refugee | both | child, young, middle, old | cities and villages | 8 | porter | bundles, cart | WALK_SLOW, CAMP_FIRE | - | 17 | 3 | [EPIC] the column from Dwaraka. | [1] |

#### Forest peoples (5 types, 32 variants)

| id | type | sex | ages | where | variants | style | props | scenarios | job | from ch. | prio | notes | src |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `a_nishada` | Nishada hunter-gatherer | both | child, young, middle, old | forest | 8 | forest | bow, net, honey pot | HUNT_TRACK, CAMP_FIRE | - | 1 | 1 | [EPIC] Ekalavya's people. [HIST] reading them as real tribes is interpretation. | [2] [4] |
| `a_naga` | Naga villager | both | child, young, middle, old | forest, khandava | 8 | naga_chief | snake amulets, fish trap | FISH, CAMP_FIRE | - | 6 | 2 | [EPIC] their homes burn at Khandava. [OURS] snake emblems, river people. | [4] |
| `a_kirata` | Kirata mountain hunter | both | young, middle | himalaya, pragjyotisha | 6 | forest | bow, fur | HUNT_TRACK | - | 8 | 3 | [EPIC] Kiratas of the hills; Shiva appears as one. | [2] |
| `a_rakshasa_clan` | Forest clan warrior ("rakshasa") | both | young, middle | forest | 6 | rakshasa | club, bone ornaments | CAMP_FIRE, FIGHT_NIGHT | - | 4 | 2 | [OURS] realistic reading: big forest warriors who fight at night, like Ghatotkacha's men. | [2] |
| `a_gandharva` | Gandharva hill musician | both | young, middle | himalaya | 4 | gandharva | lute, bow | PLAY_MUSIC | - | 11 | 3 | [OURS] Chitrasena's people. | [1] |

---

## Part 5 · Animals

**[OURS]** Animals are central: cattle are wealth, horses pull the chariots, elephants make up a quarter of the fourfold
army in the epic. Like RDR2, the player's horse has a bond (feed, brush, calm). The `rig` column says which shared animal
skeleton each one uses (quadruped, bird, snake, crocodile, fish, turtle): one skeleton per family, many bodies, like the
human plan. Animal lists for the period come from the bones found at Painted Grey Ware sites [ARCH]: humped cattle,
buffalo, sheep, goat, pig, dog, cat, ass, horse, and wild nilgai, chital, sambar, four-horned antelope, blackbuck,
gazelle, wild pig, hare, fox, leopard, rhinoceros and palm cat [43] [44] [45].

| id | animal | kind | roles | where | variants | rig | prio | notes | src |
|---|---|---|---|---|---|---|---|---|---|
| `horse_chariot` | Chariot horse | domestic | draught, mount, combat | everywhere | 12 | quadruped | 1 | [EPIC] two- and four-horse chariots; horses from the north-west (Kamboja, Sindhu). Coats: white, grey, bay, chestnut, black, dun, dappled ("like deer"), plus banner colours on the harness. [ARCH] horse bones at Hastinapura. Like RDR2 (19 breeds) we plan 4 breeds x 3 coats. | [2] [43] [12] [56] |
| `horse_riding` | Riding horse (no stirrups) | domestic | mount | everywhere | 6 | quadruped | 1 | [HIST] cloth pad, no stirrups, no built saddle. Bond system like RDR2 (feed, brush, calm). | [1] [57] |
| `horse_arjuna` | The white horses of Arjuna's chariot | named | draught, story | pandava | 4 | quadruped | 2 | [EPIC] Arjuna is "the one with white horses". | [13] |
| `horse_krishna` | Saivya, Sugriva, Meghapushpa, Valahaka | named | draught, story | vrishni | 4 | quadruped | 2 | [EPIC] Krishna's four horses, each a different coat colour. | [33] [34] |
| `horse_ashvamedha` | The sacrificial horse | named | story | everywhere | 1 | quadruped | 2 | [EPIC] roams free for a year with Arjuna's escort (chapter 18). | [1] |
| `pony_hill` | Hill pony | domestic | mount, pack | trigarta, himalaya, gandhara | 3 | quadruped | 3 | [GUESS] | [3] |
| `donkey` | Donkey (ass) | domestic | pack | cities and villages | 3 | quadruped | 2 | [ARCH] ass among PGW domestic animals (one study). | [44] |
| `camel` | Camel | domestic | pack | gandhara, sindhu, madra | 2 | quadruped | 3 | [CHECK] camels in north-west caravans; rare, uncertain for the period. | [3] |
| `ox_draught` | Draught ox (humped zebu bullock) | domestic | draught | cities and villages | 6 | quadruped | 1 | [ARCH] humped cattle (zebu) in very large numbers at Hastinapura; pulls carts and ploughs. | [43] |
| `cow` | Cow and calf (zebu) | domestic | ambient, wealth, raid | cities and villages | 8 | quadruped | 1 | [EPIC] cattle are wealth; cattle raids. Herds of 20-200 use cheap crowd animation. | [43] [2] |
| `bull` | Bull (breeding bull) | domestic | ambient, random_event | cities and villages | 2 | quadruped | 2 | [OURS] the runaway bull random event. [EPIC] Kripa's banner shows a bull. | [5] [11] |
| `buffalo` | Water buffalo | domestic | draught, ambient | cities and villages | 4 | quadruped | 1 | [ARCH] buffalo bones at Hastinapura. | [43] |
| `elephant_war` | War elephant (with crew and armour) | domestic | mount, combat | kuru, indraprastha, panchala, matsya, magadha, vrishni, gandhara, madra, sindhu, trigarta, anga, chedi, pragjyotisha | 4 | quadruped | 1 | [EPIC] fourfold army; named elephants Supratika (Bhagadatta) and Ashvatthama (killed on day 15 for the false cry). [HIST] war elephant use this early is uncertain. | [17] [1] [2] |
| `elephant_work` | Working elephant | domestic | draught, ambient | kuru, indraprastha, panchala, matsya, magadha, vrishni, gandhara, madra, sindhu, trigarta, anga, chedi, forest | 3 | quadruped | 2 | [OURS] logs for the hall of Maya. | [4] |
| `elephant_supratika` | Supratika, the elephant of Bhagadatta | named | boss, story | pragjyotisha | 1 | quadruped | 2 | [EPIC] killed by Arjuna on day 12. | [17] [18] |
| `elephant_ashvatthama` | The elephant named Ashvatthama | named | story | malava | 1 | quadruped | 3 | [EPIC] Bhima kills it so the cry "Ashvatthama is dead" is half true. | [1] |
| `dog_village` | Village dog (Indian native type) | domestic | ambient | everywhere | 6 | quadruped | 1 | [ARCH] dog among PGW domestic animals. | [44] |
| `dog_hunting` | Hunting dog | domestic | companion, hunt | everywhere | 3 | quadruped | 1 | [EPIC] the dog of the royal hunt that finds Ekalavya. Companion for the Sainik (like Chop in GTA V). | [1] |
| `dog_dharma` | The dog of the last journey | named | story | himalaya | 1 | quadruped | 3 | [EPIC] follows Yudhishthira to the end and is revealed as Dharma. | [35] [36] |
| `sheep` | Sheep | domestic | ambient | cities and villages | 3 | quadruped | 2 | [ARCH] PGW sites. | [43] |
| `goat` | Goat | domestic | ambient | cities and villages | 4 | quadruped | 2 | [ARCH] PGW sites. | [43] |
| `pig` | Pig | domestic | ambient | villages | 2 | quadruped | 3 | [ARCH] pig bones with cut marks at Hastinapura. | [43] |
| `cat` | Cat | domestic | ambient | kuru, indraprastha, panchala, matsya, magadha, vrishni, gandhara, madra, sindhu, trigarta, anga, chedi | 2 | quadruped | 3 | [ARCH] cat in one PGW faunal list. | [44] |
| `junglefowl` | Red junglefowl / village hen | domestic | ambient | villages, forest | 2 | quadruped | 3 | [CHECK] domestic fowl in this period is uncertain. | [44] |
| `chital` | Spotted deer (chital) | wild | hunt, ambient | forest | 3 | quadruped | 1 | [ARCH] chital in PGW faunal lists. Most common game animal. | [44] |
| `blackbuck` | Blackbuck | wild | hunt, ambient | villages, forest | 2 | quadruped | 2 | [ARCH] PGW lists. | [44] |
| `sambar` | Sambar deer | wild | hunt | forest | 2 | quadruped | 2 | [ARCH] PGW lists. | [44] |
| `nilgai` | Nilgai (blue bull) | wild | hunt, ambient | villages, forest | 2 | quadruped | 2 | [ARCH] PGW lists. | [44] |
| `four_horned_antelope` | Four-horned antelope | wild | hunt | forest | 1 | quadruped | 3 | [ARCH] PGW lists. | [44] |
| `wild_boar` | Wild boar | wild | hunt, random_event | forest, villages | 2 | quadruped | 1 | [EPIC] Arjuna and the Kirata shoot the same boar. [ARCH] wild pig in PGW lists. | [1] [44] |
| `hare` | Hare | wild | hunt, ambient | everywhere | 1 | quadruped | 3 | [ARCH] PGW lists. | [44] |
| `tiger` | Tiger | wild | predator, hunt | forest | 2 | quadruped | 2 | [GUESS] Gangetic forests. Danger like the cougar of GTA V. | [52] |
| `lion` | Asiatic lion | wild | predator | matsya, villages | 1 | quadruped | 3 | [GUESS] lions lived in north India then. [EPIC] lion images on banners (Uttara). | [14] |
| `leopard` | Leopard | wild | predator | forest | 2 | quadruped | 2 | [ARCH] leopard in PGW lists. | [44] |
| `wolf` | Wolf | wild | predator | villages, forest | 2 | quadruped | 3 | [EPIC] Bhima's name Vrikodara means wolf-belly. | [10] |
| `jackal` | Jackal | wild | ambient, battlefield | everywhere | 2 | quadruped | 2 | [GUESS] night sound and scavenger on the battlefield. | [1] |
| `fox` | Fox | wild | ambient | villages | 1 | quadruped | 3 | [ARCH] fox in PGW lists. | [44] |
| `sloth_bear` | Sloth bear | wild | predator | forest | 1 | quadruped | 3 | [GUESS] | [3] |
| `rhinoceros` | Indian rhinoceros | wild | ambient, hunt | forest, river | 1 | quadruped | 3 | [ARCH] rhinoceros bones in a PGW faunal list. | [45] [44] |
| `rhesus_monkey` | Rhesus macaque | wild | ambient | everywhere | 2 | quadruped | 2 | [GUESS] city roofs and forests. | [3] |
| `langur` | Grey langur | wild | ambient | forest | 1 | quadruped | 3 | [GUESS] | [3] |
| `mongoose` | Mongoose | wild | ambient | cities and villages | 1 | quadruped | 3 | [GUESS] | [3] |
| `palm_civet` | Palm civet | wild | ambient | forest | 1 | quadruped | 3 | [ARCH] palm cat in a PGW list. | [44] |
| `cobra` | Cobra | wild | predator, ambient | everywhere | 2 | snake | 2 | [OURS] Naga emblem; danger in fields. | [4] |
| `python` | Rock python | wild | predator | forest | 1 | snake | 3 | [CHECK] a python seizes Bhima in the Vana Parva (King Nahusha). | [1] |
| `mugger` | Mugger crocodile | wild | predator | river | 1 | crocodile | 2 | [GUESS] rivers; danger at fords (like the GTA V shark). | [52] |
| `gharial` | Gharial | wild | ambient | river | 1 | crocodile | 3 | [GUESS] Ganga and Yamuna. | [3] |
| `river_dolphin` | Ganges river dolphin | wild | ambient | river | 1 | fish | 3 | [GUESS] seen from ferries. | [3] |
| `fish` | River fish (rohu, catfish) | wild | ambient, fishing | river | 3 | fish | 2 | [OURS] fishing job. | [2] |
| `turtle` | River turtle | wild | ambient | river | 1 | turtle | 3 | [GUESS] | [3] |
| `peacock` | Peacock and peahen | bird | ambient, collectible | everywhere | 2 | bird | 1 | [OURS] the 40 peacock feathers collectible. | [5] |
| `sarus_crane` | Sarus crane | bird | ambient | villages, river | 1 | bird | 2 | [GUESS] wetlands. | [3] |
| `heron` | Heron / crane of the lake | bird | ambient, story | river, forest | 1 | bird | 2 | [EPIC] the Yaksha speaks as a crane at the lake. | [1] |
| `parrot` | Rose-ringed parakeet | bird | ambient | everywhere | 1 | bird | 2 | [GUESS] | [3] |
| `crow` | House crow | bird | ambient, story | everywhere | 1 | bird | 1 | [EPIC] in the Sauptika Parva Ashvatthama watches an owl kill sleeping crows and gets the idea for the night raid. | [1] |
| `owl` | Owl | bird | story | forest | 1 | bird | 2 | [EPIC] the owl of the Sauptika Parva (see crow). [CHECK] exact text. | [1] |
| `kite` | Black kite | bird | ambient | kuru, indraprastha, panchala, matsya, magadha, vrishni, gandhara, madra, sindhu, trigarta, anga, chedi | 1 | bird | 2 | [GUESS] circles over markets. | [3] |
| `vulture` | Vulture | bird | battlefield | kurukshetra | 2 | bird | 2 | [GUESS] the battlefield after each day. | [1] |
| `koel` | Koel and myna | bird | ambient, sound | everywhere | 2 | bird | 3 | [GUESS] mostly sound. | [3] |
| `goose` | Bar-headed goose (hamsa) | bird | ambient | river | 1 | bird | 3 | [GUESS] hamsa is the classic bird of the poets. | [3] |
| `pigeon` | Rock pigeon | bird | ambient | kuru, indraprastha, panchala, matsya, magadha, vrishni, gandhara, madra, sindhu, trigarta, anga, chedi | 1 | bird | 3 | [GUESS] flocks for city life. | [3] |

---

## Part 6 · New clothing styles

`pipeline/wardrobe.py` has nine styles (warrior, royal, forest, night, guard, minister, guru, queen, prince). The roster
adds these. Each one is written into every character that uses it as `style_spec`, with the same keys as
`wardrobe.STYLES` (`dhoti`, `border`, `sash`, `utt`, `metal`, `bracer`, `belt`, `necklace`, `gear`, `hem`, `silk`,
`turban`, `blouse`, ...), so `char_build.style_for()` can build them today.

| style | look | used by |
|---|---|---|
| `krishna` | yellow silk (pitambara), blue sash, gold. [TRAD] yellow cloth in Harivamsa paintings | `krishna` |
| `balarama` | dark blue silk, gold. [TRAD] blue cloth in paintings | `balarama` |
| `ascetic` | bark-brown cloth, deer skin, bead mala, no metal | `vyasa`, `yaksha`, `parashurama`, `o_w_ascetic` |
| `rakshasa` | dark hide and cloth, iron, heavy mace ([OURS] forest warrior clans, not monsters) | `hidimba`, `ghatotkacha`, `baka`, `kirmira`, `alambusha` |
| `suta` | driver: mid-length dhoti, leather strap and bracers, cloth turban, whip/goad | `p_bhanu`, `sanjaya`, `adhiratha`, `daruka`, `o_arena_master`, `o_dyuman`, `o_ashu`, `o_w_singing_suta` and 1 more |
| `maid` | attendant: plain cotton sari-wrap, small blouse, no gold | `p_vasanti` |
| `elder_queen` | older royal woman: pale silk, gold border, shoulder cloth | `gandhari`, `o_sharada` |
| `mourning` | white plain cloth, no ornaments (widows, mourners) | `kunti`, `satyavati`, `o_w_cowherd_widow` |
| `naga` | teal-green silk, gold, snake-shaped ornaments ([OURS]) | `ulupi` |
| `forest_woman` | brown cloth, leather, seed beads, bow | `hidimbi`, `o_nila` |
| `village_woman` | coarse cotton, earth colours | `kripi`, `radha`, `o_shona`, `o_gauri`, `o_w_smith_daughter` |
| `gandhara` | north-west wool, brown-ochre, heavier shoulder cloth | `shakuni`, `uluka`, `sudakshina`, `o_kanaka`, `o_w_horse_trader` |
| `naga_chief` | teal cloth, gold, hood-shaped turban jewel ([OURS]) | `takshaka`, `o_w_naga_refugee` |
| `artisan` | work cloth, leather apron strap | `maya`, `khanaka`, `o_vishvaka` |
| `wrestler` | short tight loincloth, oiled skin, no ornaments | `jimuta` |
| `bhishma_white` | white cloth and white turban, steel ([CHECK] white umbrella/horses in battle descriptions) | `bhishma` |
| `karna` | gold and saffron silk, gold armour look until he gives the kavacha away | `karna` |
| `gandharva` | pale silk, violet, gold, musician-warrior ([OURS]) | `chitrasena` |

---

## Part 7 · Build order

### 7.1 The first 30 (priority 1)

**Rule [OURS]:** first everyone needed to play chapters 1-5 (the school, the arena, the teacher's fee, the house of lac,
the bride of Panchala) and every face that is on the cover: the three heroes, the five Pandavas, Draupadi, Krishna,
Karna, Duryodhana, Bhishma, Drona. `characters.txt` already says `priority 1`, so one run of the character farm builds
exactly these 30 (in two waves, because GitHub runs at most 20 jobs at once on the free plan).

| # | id | name | chapters | role |
|---|---|---|---|---|
| 1 | `p_sainik` | The Sainik (player names him) | 1-18 | playable |
| 2 | `p_bhanu` | Bhanu, the suta of Anga | 2-18 | playable, ally |
| 3 | `p_vasanti` | Vasanti, the sairandhri | 1-2, 4-6, 9-18 | playable, ally |
| 4 | `bhishma` | Bhishma (Devavrata) | 1-2, 4-6, 9-10, 13-14, 17 | mission_giver, boss, trainer |
| 5 | `dhritarashtra` | Dhritarashtra | 1-2, 4, 6, 10, 13-18 | mission_giver |
| 6 | `gandhari` | Gandhari | 1-2, 10, 13, 17-18 | mission_giver |
| 7 | `vidura` | Vidura | 1-2, 4, 6, 10-11, 13, 18 | mission_giver |
| 8 | `kunti` | Kunti (Pritha) | 1-2, 4-6, 10, 13, 17-18 | mission_giver, ally |
| 9 | `kripa` | Kripa (Kripacharya) | 1-3, 10, 13-18 | trainer, mission_giver, rival |
| 10 | `drona` | Drona (Dronacharya) | 1-3, 5, 10, 13-15 | trainer, mission_giver, boss |
| 11 | `ashvatthama` | Ashvatthama | 1-3, 5, 10, 13-18 | rival, boss |
| 12 | `purochana` | Purochana | 4 | rival, boss |
| 13 | `duryodhana` | Duryodhana (Suyodhana) | 1-17 | mission_giver, rival, boss |
| 14 | `duhshasana` | Duhshasana | 1-3, 10-11, 13-16 | rival, boss |
| 15 | `karna` | Karna (Vasusena, Radheya) | 2-3, 5, 9-11, 13, 15-16 | mission_giver, rival, boss, trainer |
| 16 | `adhiratha` | Adhiratha | 2, 13 | trainer, mission_giver |
| 17 | `shakuni` | Shakuni | 1-2, 4, 9-11, 13-16 | mission_giver, rival, boss |
| 18 | `yudhishthira` | Yudhishthira | 1-18 | mission_giver, ally |
| 19 | `bhima` | Bhima (Bhimasena, Vrikodara) | 1-18 | mission_giver, ally, trainer |
| 20 | `arjuna` | Arjuna (Partha, Dhananjaya) | 1-18 | mission_giver, ally, trainer |
| 21 | `nakula` | Nakula | 1-18 | ally, trainer |
| 22 | `sahadeva` | Sahadeva | 1-18 | ally, trainer |
| 23 | `draupadi` | Draupadi (Krishnaa, Panchali, Yajnaseni) | 5-18 | mission_giver, ally |
| 24 | `drupada` | Drupada (Yajnasena) | 3, 5-6, 9, 13-15 | mission_giver, boss, ally |
| 25 | `dhrishtadyumna` | Dhrishtadyumna | 5, 9, 13-17 | mission_giver, ally |
| 26 | `krishna` | Krishna (Vasudeva, Keshava) | 5-7, 9, 11-18 | mission_giver, ally |
| 27 | `ekalavya` | Ekalavya | 1, 8-9 | ally, trainer, rival |
| 28 | `o_armoury_master` | Shanku, armoury master of the school (giver A) | 1-3 | mission_giver, trainer |
| 29 | `o_arena_master` | Vegavat, master of the arena (giver R) | 2-3, 6, 9-10 | mission_giver, vendor |
| 30 | `o_bhadra` | Bhadra, captain of the levy (giver S) | 3, 5, 8, 11, 13-16 | mission_giver, trainer |

### 7.2 After that

| phase | what | how many | why |
|---|---|---|---|
| 2 | priority 2 characters | 42 | chapters 6-13 bosses and givers (Jarasandha, Kichaka, Shishupala, Jayadratha...), war commanders (Shalya, Bhagadatta, Shikhandi), the forest giants |
| 3 | priority 3 characters | 64 | small story parts, sons and brothers, late chapters, flashbacks |
| A1 | ambient types with priority 1 | 28 | enough for the streets of Hastinapura in chapters 1-3 |
| A2-A3 | the other ambient types | 56 | kingdoms, army, forest |
| N1 | animals with priority 1 | 12 | horse, ox, cow, buffalo, elephant, dogs, deer, boar, peacock, crow |
| N2-N3 | the other animals | 49 | wildlife and birds for life |

**Workflow notes [OURS]:**
- Characters: `characters.txt` → `priority 1`, then `priority 2`, then `all` (136 characters, under the matrix limit of 256).
- The builder does not yet read `looks`, `ambient` or `animals`. Ambient people need a new job that builds `variants`
  per type; animals need animal base meshes and rigs (not CharMorph). Both are follow-up tasks.
- Body presets: `char_build.py` also knows `muscular` and `giant`. This roster keeps to the five builds asked for; Bhima,
  Ghatotkacha, Hidimba, Baka, Kirmira, Alambusha and Jimuta would look better with those two (see Open questions).

---

## Part 8 · Rules for realism and respect [OURS]

1. **People, not monsters.** Rakshasas, Nagas, Gandharvas and Kiratas are shown as real peoples of the forest and the
   hills (tall forest warriors, river people with snake emblems, hill musicians). The board text already says "reading
   them as real forest tribes is an interpretation"; we say so in the game's codex too.
2. **No extra arms, no blue skin, no flying.** Myth is kept in the words of the story and in music and light, not in
   bodies (Shishupala's extra eyes and arms, Jarasandha's two halves: only a faint line on his body).
3. **Krishna and the sages are worshipped by many players.** Krishna is never a figure of fun, never playable, never
   killed by the player. His divine moments (the Gita, the discus) are told through Sanjaya's voice and the camera.
4. **Draupadi in the dice hall.** The scene is about injustice. No sexualised camera, no undressing shown. The question
   she asks is the heart of the scene.
5. **Shikhandi** is a serious warrior and a man in the game; the birth story is told plainly, never as a joke.
6. **Caste and birth.** The epic is harsh to Karna ("suta's son"), Vidura (son of a maid) and Ekalavya (a Nishada). The
   game shows this injustice as injustice; it never rewards the player for it.
7. **Period details.** No coins, no stirrups, no temples, no writing (from `docs/research/story.txt`). Props in the JSON
   follow this (gold by weight, nuts for dice, spoken messages).

---

## Part 9 · Open questions

1. **Three heroes or one hero with companions?** This plan says three (Part 2); doc 02 says one hero plus two companions
   in deeds. The lead must choose before mission writing goes on.
2. **Names of our heroes.** Bhanu and Vasanti are working names. A naming task may want better ones.
3. **Body presets.** Allow `muscular` and `giant` in the roster (the builder already supports them) for Bhima, Ghatotkacha
   and the forest giants?
4. **Ages.** The epic gives very few ages (Drona 85, Abhimanyu sixteen). All other ages are [GUESS]. Should a scholar check
   the main ones?
5. **[CHECK] items.** About 30 details are marked [CHECK]: they come from search extracts or memory. They must be checked
   against the full Ganguli text (Project Gutenberg [6]) or the critical edition before release.
6. **Banners.** Only some banners are confirmed (Arjuna's ape, Bhishma's palm, Karna's elephant rope, Kripa's bull,
   Ashvatthama's lion tail, Jayadratha's boar, Uttara's lion). Duryodhana's serpent and Drona's altar are from an
   encyclopedia list; Shalya's differs between translations.
7. **Licence.** The current builder uses MB-Lab bodies (AGPL). The 30 first characters should be rebuilt with MPFB2 (CC0)
   before any public release (01-characters-tech.md, 3.1).

---

## Sources

Our own files are linked as paths. Every source was read only as a search extract; "(extract)" marks hosts that are blocked here, so nobody on this computer could open them.

1. [Our research notes: story (docs/research/story.txt)](../../docs/research/story.txt)
2. [Our research notes: society (docs/research/society.txt)](../../docs/research/society.txt)
3. [Our research notes: geography (docs/research/geo.txt)](../../docs/research/geo.txt)
4. [Our design boards (design/gen_boards.py)](../../design/gen_boards.py)
5. [Our missions document (docs/design/02-missions-and-progress.md)](../../docs/design/02-missions-and-progress.md)
6. [Ganguli translation of the Mahabharata, Project Gutenberg](https://www.gutenberg.org/ebooks/7965)
7. [Bhagavad Gita 1.15 (conches), Holy Bhagavad Gita](https://www.holy-bhagavad-gita.org/chapter/1/verse/15)
8. [Bhagavad Gita 1.15, Vedabase](https://vedabase.io/en/library/bg/1/15/)
9. [Ganguli, Bhishma Parva section XXV (Gita ch. 1), conches 1.16 (extract)](https://sacred-texts.com/book/the-mahabharata-book-6-bhishma-parva/shell/section-xxv-bhagavad-gita-chapter-i)
10. [Vaniquotes, BG 1.15: Bhima "the voracious eater"](https://vaniquotes.org/wiki/Then,_Lord_Krsna_blew_His_conchshell,_called_Pancajanya;_Arjuna_blew_his,_the_Devadatta;_and_Bhima,_the_voracious_eater_and_performer_of_Herculean_tasks,_blew_his_terrific_conchshell_called_Paundram._BG_1.15_-_1972)
11. [Ganguli, Drona Parva section CIV: standards (lion tail, bull, elephant rope, silver boar) (extract)](https://sacred-texts.com/book/the-mahabharata-book-7-drona-parva/shell/section-civ)
12. [Ganguli, Drona Parva (wisdomlib copy): standards (extract)](https://www.wisdomlib.org/hinduism/book/the-mahabharata-mohan/d/doc493091.html)
13. [Puranic Encyclopaedia scan p. 60 (Arjuna: white horses, ape banner)](https://sanskrit-lexicon.uni-koeln.de/scans/PEScan/PEScanpdf/pg_060.pdf)
14. [Ganguli, Bhishma Parva section XXII (tala palm of Bhishma, ape banner) (extract)](https://www.ibiblio.org/sripedia/ebooks/mb/m06/m06022.htm)
15. [Drona Parva 124:4, Krishnakosh: Drona dark, white hair, 85 years](https://en.krishnakosh.org/krishna/Mahabharata_Drona_Parva_Chapter_124:4)
16. [Ganguli, Drona Parva section CLXXXIX (extract)](https://sacred-texts.com/hin/m07/m07189.htm)
17. [Drona Parva 29.45 (Bhagadatta's eyelids bound with cloth), Vedapath](https://vedapath.app/images/mahabharata/drona-parva/29/45)
18. [Apam Napat: Bhagadatta, king of Pragjyotisha](https://apam-napat.com/bhagadatta/)
19. [Puranic Encyclopaedia scan p. 297 (Ghatotkacha)](https://sanskrit-lexicon.uni-koeln.de/scans/PEScan/PEScanpdf/pg_297.pdf)
20. [Wisdomlib: Ghatotkaca, definitions](https://www.wisdomlib.org/definition/gha%E1%B9%ADotkaca)
21. [Manushi: Panchkanya (Adi Parva 169.44-46 on Draupadi's look)](https://www.manushi.in/wp-content/uploads/2022/11/pdfs_issues/PDF%20144/Panchkanya%2019-30.pdf)
22. [Britannica: Balarama](https://www.britannica.com/topic/Balarama)
23. [The Met: Krishna and Balarama, folio from a Harivamsa](https://metmuseum.org/art/collection/search/448185)
24. [Puranic Encyclopaedia scan p. 398 (Indra's Shakti for the armour and earrings)](https://sanskrit-lexicon.uni-koeln.de/scans/PEScan/PEScanpdf/pg_398.pdf)
25. [Mythlok: kavacha and kundala](https://mythlok.com/weapons/kavacha-and-kundala/)
26. [Hindupedia: Abhimanyu (age sixteen)](https://hindupedia.com/en/Abhimanyu_(Mahabharata))
27. [Puranic Encyclopaedia (wisdomlib): Abhimanyu, Adi Parva 67](https://www.wisdomlib.org/hinduism/compilation/puranic-encyclopaedia/d/doc241347.html)
28. [Puranic Encyclopaedia scan p. 35 (Ambika and Vyasa's dark look)](https://sanskrit-lexicon.uni-koeln.de/scans/PEScan/PEScanpdf/pg_035.pdf)
29. [Scroll.in: how Dhritarashtra, Pandu and Vidura were born](https://scroll.in/article/1060179/stories-from-the-mahabharata-how-dhritarashtra-pandu-and-vidura-were-born)
30. [Isha: Jarasandha born divided](https://isha.sadhguru.org/en/wisdom/article/mahabharat-jarasandha-born-divided)
31. [Wisdomlib: Mahabharata summary, Sabha Parva XVII (Jarasandha's birth)](https://www.wisdomlib.org/hinduism/book/mahabharata-english-summary/d/doc1345307.html)
32. [Puranic Encyclopaedia (wisdomlib): Shikhandi](https://www.wisdomlib.org/hinduism/compilation/puranic-encyclopaedia/d/doc241956.html)
33. [Udyoga Parva 83, Krishnakosh: Krishna's horses Saivya, Sugriva, Meghapushpa, Valahaka](https://en.krishnakosh.org/krishna/Mahabharata_Udyoga_Parva_Chapter_83:2)
34. [Vaniquotes: Krsna's horses](https://vaniquotes.org/wiki/Category:Krsna%27s_Horses)
35. [Matheson Trust: Yudhishthira and his dog (PDF)](https://www.themathesontrust.org/papers/hinduism/Yudhishthira%20and%20His%20Dog.pdf)
36. [LitCharts: Mahabharata ch. 17, the great journey](https://www.litcharts.com/lit/mahabharata/chapter-17-the-great-journey)
37. [VedicFeed: Gandhari](https://vedicfeed.com/gandhari-kauravas-mother/)
38. [Kichaka (encyclopedia article, extract)](https://en.wikipedia.org/wiki/Kichaka)
39. [Puranic Encyclopaedia scan p. 712 (Satyaki)](https://sanskrit-lexicon.uni-koeln.de/scans/PEScan/PEScanpdf/pg_712.pdf)
40. [Vedadhara: Satyaki, the Yadava warrior](https://www.vedadhara.com/satyaki-the-valiant-yadava-warrior-of-the-mahabharata)
41. [Puranic Encyclopaedia scan p. 437 (Kritavarma)](https://sanskrit-lexicon.uni-koeln.de/scans/PEScan/PEScanpdf/pg_437.pdf)
42. [Dolls of India library: the sons of Arjuna (Iravan, Babhruvahana)](https://dollsofindia.com/library/arjuna-sons)
43. [Lucknow University notes: Hastinapur excavation (PGW fauna)](https://www.lkouniv.ac.in/site/writereaddata/siteContent/202003281454237573durgesh_Hastinapur.pdf)
44. [UNESCO: B. B. Lal, the Painted Grey Ware culture of the Iron Age (PDF)](https://en.unesco.org/silkroad/sites/default/files/knowledge-bank-article/vol_I%20silk%20road_the%20painted%20grey%20ware%20culture%20of%20the%20iron%20age.pdf)
45. [Rhino Resource Center: PGW faunal remains incl. rhinoceros (PDF)](https://rhinoresourcecenter.com/wp-content/uploads/2006/12/1350525668.pdf)
46. [Engadget: Rockstar, GTA V multi-character approach a "leap of faith"](https://www.engadget.com/2014-01-04-rockstar-gta5s-multi-character-approach-was-a-leap-of-faith.html)
47. [Engadget: GTA V trio inspired by GTA IV DLC crossover](https://www.engadget.com/2012-11-12-grand-theft-auto-5s-trio-inspired-by-gta-4-dlc-storyline-crosso.html)
48. [MCV/Develop: "concept of masculinity" and no female GTA V lead](https://mcvuk.com/development-news/concept-of-masculinity-the-reason-behind-lack-of-female-gta-v-protagonist)
49. [Softpedia: switching characters avoids dull moments](https://news.softpedia.com/news/Moving-Between-GTA-V-s-Protagonists-Keeps-Players-Entertained-306340.shtml)
50. [PC Gamer: GTA 6 limits switching between Lucia and Jason for the story](https://www.pcgamer.com/games/grand-theft-auto/gta-6s-story-is-too-important-for-rockstar-to-let-you-swap-between-lucia-and-jason-whenever-you-want/)
51. [TweakTown: how GTA 6 character switching works](https://www.tweaktown.com/news/113383/rockstar-explains-how-gta-6-character-switching-will-work-between-jason-and-lucia/)
52. [GTA Wiki: animals in GTA V (32 animals)](https://gta.wiki/w/Animals_in_GTA_V)
53. [GTABase: GTA 5 animals guide](https://www.gtabase.com/grand-theft-auto-v/animals/)
54. [Game Informer: GTA VI includes over 170 animal species](https://gameinformer.com/exclusive/2026/09/29/exclusive-grand-theft-auto-vi-includes-over-170-animal-species)
55. [Grand Theft Wiki: Strangers and Freaks (58 missions)](https://www.grandtheftwiki.com/Strangers_and_Freaks)
56. [GTABase: Red Dead Redemption 2 horse breeds](https://gtabase.com/red-dead-redemption-2/animals/horse-breeds)
57. [TweakTown: RDR2 horses dynamic and realistic](https://www.tweaktown.com/news/63289/red-dead-redemption-2s-horses-dynamic-realistic/index.html)
58. [FiveM docs: GTA V ped models](https://docs.fivem.net/docs/game-references/ped-models/)
59. [xgamingserver: FiveM ped database (about 860 models)](https://xgamingserver.com/tools/fivem/peds)
60. [LSPDFR wiki: ped components](https://www.lcpdfr.com/wiki/lspdfr/04/modding/doc/component/)
