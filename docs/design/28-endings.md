# 28 · Many endings, decided by the whole game

The owner, 30 December 2026: in GTA the finished story has many endings, they are all different, and the whole game decides which. We want
the same. This is the plan. No game code is changed by it. Everything called "now" was read or counted in the code of `f50b426d`.

## In short

- **Now** the story has 231 choices and 4 endings. Only 6 choices touch an ending directly. The four endings share one last mission and
  differ in one picture, six or seven cards and an outfit. Two of our three heroes never decide anything about the end.
- **Plan**: 14 endings. 8 for the Sainik (one of them needs all three friends), 3 for Bhanu, 3 for Vasanti. A player sees **three in one
  play**: one for each hero. Each has its own last mission, place, people, last picture, music, last words and life afterwards.
- **The rule**: 6 threads (Mercy, Word, Gold, Home, Banner, Fame) and 4 friendships run through the whole game. Each ending is a door that
  needs two threads or more. The last question only offers doors that are already open.
- **Proof**: a trial with 5,200 made-up plays, on the real choices of the real missions: every ending is reached, on both sides of the war;
  the most common takes 42 % of its hero's plays. (The players are invented by a program. They are not testers.)
- **Going back**: a page shows endings found and not found, tells which chapter to go back to, and never touches the player's own save.
- **Old saves** work: 228 of the 230 choices that are used in goals can be read again from flags that every old save has.
- 16 build packages of 2 to 4 hours, about 720 new spoken lines in each language.

---

# Part 1 · What we have

## 1.1 How an ending is chosen today

`game/missions/ch18_the_caravan_from_dwaraka.json` is the last mission. Its results are tried in this order:

| ending | comes when |
|---|---|
| `shadow`, The Man at the Gate | the bad choice at the night raid, **or** Dharma −21 or less, **or** he walks out on the road with Dharma 20 or less and Pandava respect under 50 |
| `dharma`, The Master of Arms | Dharma 21 or more, he does not go home, and the good choice at the night raid (or Pandava 50 and Kuru 60) |
| `kuru`, The Last Kuru Spear | he does not go home, and he fought for the Kauravas (or: walks to the school with Kuru respect 60) |
| `soldier`, The Potter's Wheel | everything else |

The last question ("Walk to the old school", "Walk home", "Walk out of the gate, after them") comes in the last minute and weighs a lot.
Then: one spoken line, a posed scene with 6 or 7 cards (`endings.js`, `endings_words.js`, `ending_scene.js`), credits, "Your path"
(`ui/story.js`), "Endings found n / 4" (`endcards.js`), and the save of the last evening to try again (`ui/eve.js`).

## 1.2 The choices, counted

306 choices with 825 answers in all missions; **231 of them in the story**: the Sainik 122, Vasanti 58, Bhanu 51. The whole table is in
the appendix. One play meets about 200 of them (200 on the Pandava side, 203 on the Kaurava side).

| what the answers change | of 231 |
|---|---|
| Dharma, by any amount | 196 |
| Dharma by 8 or more | 38 |
| somebody's respect | 85 (Pandavas or Kurus: 69) |
| gold | 50 |
| how this same mission plays on | 39 |
| the result of this mission | 114 |
| something in a later mission | 20 |
| a later person who says it aloud ("remembered") | 9 |
| a letter, a street or a card | 12 |
| **an ending, directly** | **6** (a player meets three: the side in ch 10, one night choice in ch 17, the last question) |
| nothing at all | 2 (`ch08_the_tribute_column` fire, `ch10_the_invitation` fire) |
| **nothing but numbers** | **50** |
| **nothing beyond numbers, a medal or the result of the same mission** | **167 (72 %)** |

Choices set 457 flags. 29 of them are read by another mission. 156 are read by nobody.

**What this means for the player**

1. **Bhanu's 51 and Vasanti's 58 choices never reach an ending.** Dharma, respect and money belong to each hero alone, and the end counts
   only the Sainik's. Bhanu can betray Karna and nothing follows but a number.
2. **Dharma has no bottom and no top.** The kindest play ends near +319, the cruellest near −315, but the names of the bands stop at ±61.
   So after chapter 8 no single deed can move a player any more. The slow way back to 0 of document 02 was never built.
3. **Kuru respect 60, asked for by two endings, cannot be reached from the story.** The most we found is 57, with the worst answers on the
   Kaurava side. `test_endings.mjs` passes because it sets 70 by hand.
4. **The first answer is the good one** in 126 of 196 choices. Who only taps the first answer gets the best ending.
5. **The game forgets.** The list "Your path" keeps 120 choices (`campaign.js`), a play has about 200. The first eighty are gone by the end.
   Their flags stay, so nothing is lost for this plan.
6. **Kshema's death is never shown.** If he is told to stay on the last evening, a flag says he is in danger, and no mission reads it. He
   just is not there, and one card says "Kshema did not come home".
7. A trial of random plays (2,000 a side; medals and side work left out): Pandava side: soldier 41 %, shadow 30, dharma 29, kuru 0.
   Kaurava side: shadow 30, dharma 30, soldier 25, kuru 15.

## 1.3 How different the four endings are

| | played | seen | words | afterwards |
|---|---|---|---|---|
| all four | the same mission: Dwaraka, the sea, the Abhira raid, Indraprastha, the farewell | one posed picture each (school yard, palace gate, potter's yard, field at night), then the same morning wall with another bird | 4 main cards, 2 or 3 more by friendship and cost | the same quiet, duller town for everybody; another outfit |

So: four texts, one ending. That is what the owner feels. What is good and stays: the farewell of the Pandavas with the dog, the caravan
that cannot be saved, Kripa's words about the night, the bird, the cards about the cost.

---

# Part 2 · What others do

**How sure is this?** Searching worked; opening the pages did not (the network of this session blocks them all). So each line rests on the
search tool's extract of the linked page. Nothing here was read in full. Where sites disagree, it is said.
From memory, not looked up today, so to be checked by the builder of that mission: Subhadra left in charge and Kripa as Parikshit's teacher
(Mahaprasthanika 1), Ashvatthama's curse (Sauptika 16), Kunti's words about Karna (Stri 27), the later books in which the Ganga takes Hastinapura.

## 2.1 Games

| game | what decides | what is different | what players say |
|---|---|---|---|
| **GTA IV** | one late choice, Deal or Revenge ([1](https://gta.wiki/w/Endings_in_GTA_IV), [2](https://www.grandtheftwiki.com/Endings_in_GTA_IV)) | another last mission, another dead friend | remembered because it costs somebody |
| **GTA V** | a call at the end: A, B or C | A and B take a hero away for good | C is so clearly best that the others feel fake; "rushed" ([1](https://www.shamusyoung.com/twentysidedtale/?p=43521), [2](https://godisageek.com/2013/10/opinion-grand-theft-auto-vs-rockstar-laziest/), [3](https://vandal.elespanol.com/en/grand-theft-auto-v/gta-5-endings.html)) |
| **GTA VI** (out since November 2026) | the bond of Jason and Lucia, a criminal profile of each, the family's savings, a deal, and a last choice ([1](https://www.pcgamer.com/au/games/grand-theft-auto/gta-6-endings/), [2](https://videogameschronicle.com/guide/gta-6-all-endings-explained-how-to-get-every-ending), [3](https://www.gtabase.com/gta-6/articles/gta-6-endings-explained)). Sites count 6, 8 or up to 13 variants | who lives, who is alone, who is caught | praised: the whole game counts. Hated: the profile "punishes you for playing it like GTA", bad ends lock early ([1](https://kotaku.com/grand-theft-auto-6-good-ending-reaction-jason-lucia-2001010327), [2](https://www.esquireindia.co.in/tech-and-auto/gaming/gta-6-endings-how-to-get-the-good-one-and-what-shapes-jason-and-lucias-fate-reddit-frowns)); **afterwards the player is put back before the last mission and the world is the same for all** ([1](https://geekvibesnation.com/gta-6-postgame-ending-free-roam/), [2](https://powerupgaming.co.uk/2026/11/30/gta-6-players-dont-know-what-to-do-after-finishing-the-game/)) |
| **RDR2** | honour high or low, and help John or take the money ([1](https://www.thegamer.com/red-dead-redemption-2-honor-changes-story/), [2](https://segmentnext.com/red-dead-redemption-2-endings/)) | the way he dies, the light, the animal, the words on the grave ([3](https://gamerant.com/red-dead-redemption-2-every-grave-meaning/)) | loved: signs all along (a deer or a wolf in his dreams), greetings, prices |
| **Witcher 3** | five small talks with Ciri, good in three | whether she lives, and as what; many states of the world ([1](https://www.pcgamer.com/all-witcher-3-endings-ciri-blood-and-wine-how-many/)) | loved: a snowball fight counts. Hated: nobody told them ("unfairly obscure" [1](https://www.gog.com/forum/the_witcher_3_wild_hunt/spoilers_the_dialogues_that_affect_the_ending_are_unfairly_obscure), "I accidentally got the worst ending" [2](https://kotaku.com/i-accidentally-got-the-worst-ending-in-the-witcher-3-1793040692)) |
| **Ghost of Tsushima** | one choice: spare or kill ([1](https://kotaku.com/lets-talk-about-ghost-of-tsushimas-ending-1844534753)) | one scene, a colour of armour | loved because neither is right and both hurt |
| **Mass Effect 2** | who is loyal, what was prepared, who gets which job ([1](https://en.wikipedia.org/wiki/Suicide_Mission_(Mass_Effect_2)), [2](https://www.pcgamer.com/uk/great-moments-in-pc-gaming-the-suicide-mission-in-mass-effect-2)) | who comes out alive, seen while playing | the best loved of all: the end is **played** with what you built |
| **Mass Effect 3** | three buttons at the end | the colour of the light | an uproar: the end ignored the game ([1](https://en.wikipedia.org/wiki/Mass_Effect_3_ending_controversy), [2](https://kotaku.com/mass-effect-3s-ending-disrespects-its-most-invested-pla-5898743)) |
| **Baldur's Gate 3** | many | first almost nothing after the last fight; half a year later a party of all friends with 3,589 lines ([1](https://kotaku.com/baldurs-gate-3-bg3-new-ending-epilogue-patch-5-1851063292), [2](https://gosugamers.net/news/70164-baldur-s-gate-3-patch-5-adds-epilogue-with-3-589-lines-of-new-dialogue)) | people want to meet their friends once more |
| **Detroit** | every scene | who lives, who wins | after each scene a tree with the paths taken and the closed ones, and "play from here" ([1](https://www.playstationlifestyle.net/2019/07/15/detroit-become-human-flowchart/amp/)); some find it breaks the story ([2](https://www.techradar.com/news/detroit-become-human-review-brilliant-and-flawed)) |
| **Undertale** | whom you kill, over the whole game ([1](https://undertale.wiki/w/Ending)) | other fights, other bosses, a call that names who lived | loved: the game knows; a way to the best end is offered after the first |

A study with players (Fendt and others, 2012) found that **a clear line right after a choice** gives almost the same feeling of power as
real branches ([paper](https://www.cs.uky.edu/~sgware/reading/papers/fendt2012achieving.pdf)). No good numbers were found on how many
players play a second time, so we must not count on it.

**Rules we take from this**

1. The end is played, not read. (Mass Effect 2, GTA IV)
2. Small human deeds count, and the game says so. (Witcher 3 without its mistake)
3. A closing door is announced. Nobody lands in a dark end by surprise.
4. No end is clearly "the right one". Each costs something.
5. Playing wild in the streets alone does not ruin the story. It costs, it can be made good. (the complaint about GTA VI)
6. The world afterwards is different for each end. **GTA VI does not do this. Here we can be better than GTA.**
7. You meet your friends once more.
8. To see another end you go back to a chapter, not to the start.

Older research of this project: `18-gta-research.md` part 5 (CE1 to CE7).

## 2.2 How the epic ends for its people

| parva | what happens | our endings |
|---|---|---|
| Stri | the women on the field; fires for thousands who have nobody, built of wood, broken chariots and arms ([26](https://www.ibiblio.org/sripedia/ebooks/mb/m11/m11026.htm)); Kunti says who Karna was | the names of the dead |
| Shanti | Yudhishthira does not want to be king; rites for each dead kinsman, gifts to widows and children ([42](https://mahabharataonline.com/translation/mahabharata_12a042.php)) | the village of widows |
| Ashvamedhika | the horse; and a mongoose, half of gold, who laughs at the great sacrifice: a poor family's handful of barley was worth more ([90](https://sacred-texts.com/hin/m14/m14092.htm)) | the rich man |
| Ashramavasika | the old king, Gandhari and Kunti go to the forest and die in a fire; Vyasa calls the dead out of the Ganga for one night, and some widows go with them ([overview](https://en.wikipedia.org/wiki/Ashramavasika_Parva)) | the house of names |
| Mausala | the Yadavas kill each other, the sea takes Dwaraka, Arjuna cannot save the caravan; the rest settle in other places, Vajra at Indraprastha ([7](https://www.ibiblio.org/sripedia/ebooks/mb/m16/m16007.htm)) | the raid at the barley wall |
| Mahaprasthanika | Parikshit is king at Hastinapura; the five and Draupadi walk north, a dog follows; they fall one by one ([overview](https://en.wikipedia.org/wiki/Mahaprasthanika_Parva)) | the last road |
| Svargarohana | Yudhishthira finds his enemy in heaven and his own in hell, and stays with his own ([overview](https://en.wikipedia.org/wiki/Svargarohana_Parva)) | no "good people win": every end has its cost |

**Must stay true:** who wins the war; every death of a named hero; Ashvatthama's curse; Dwaraka under the sea; the caravan robbed; the walk
to the north and who falls; Parikshit king (his own death by Takshaka comes long after our story).
**May be ours:** the Sainik, Bhanu, Vasanti, Gauri, Kshema, Nila, Ashu, Kanaka, Shanku, Sharada, Dyuman, Ruru, the wanderers, the villages, the
school, an unnamed enemy, a lost letter. Everything invented below is marked **[ours]**.

---

# Part 3 · The rule

## 3.1 The threads

Each hero has his own threads. The friendships are shared. Names are short because they stand on a phone.

| thread | high means | low means | fed by |
|---|---|---|---|
| **Mercy** (दया) | he spares, carries, gives water | he kills who cannot fight | prisoners, wounded, the night raid; people killed in the streets |
| **Word** (वचन) | he says what is, and keeps promises | he lies, swears falsely | reports, witnesses, secrets, oaths; bought or frightened witnesses |
| **Gold** (लोभ) | he takes and sells | he refuses and gives | bribes, loot, prices, theft, alms |
| **Home** (घर) | he stands by small people | he presses them | Gauri, villages, ferrymen, widows, wanderers, side work |
| **Banner** (ध्वज) | he does what his lord needs | he goes his own way | orders, oaths, his own side's respect |
| **Fame** (कीर्ति) | people know his face | nobody does | races, contests, gold medals, stones, tales (`kirti.js`, without its story part) |
| friends | Kshema, Nila, Ashu, and "the three" (the heroes among themselves) | | 21 choices, side work with them |

Banner, Word and Mercy pull against each other on purpose. A loyal man must lie at times; a kind one must disobey. That is what makes
different endings, and it is the question of the epic.

**Dharma stays as it is**: the wheel, the prices, the greetings. It no longer decides the end alone, because it mixes everything into one
number. It gets a floor and a ceiling (±100), so it can move again.

## 3.2 How much a choice counts

- Each answer gives 0, 1, 2 or 3 points up or down on at most two threads, three for a few. The first proposal for all 231 choices stands in the appendix. 187 of
  them feed a thread or a friendship; the rest are matters of taste and stay free. Two exceptions are heavier: the night raid (Mercy +4 or −6).
- **The value of a thread is a share, not a sum:** `10 × points / the most points these choices could have given`, at least 12 below the line. So it runs from −10
  to +10, a new mission never breaks the balance, and an old save with fewer choices is measured fairly.
- **Streets and side work** are added after that, with a cap, so they colour the story and never drown it:

| deed | thread | each | at most |
|---|---|---|---|
| a person or a guard killed who did not fight | Mercy | −0.5 | −4 |
| alms, helped on the street, a prayer | Mercy | +0.1 | +1.5 |
| the atonement at the river (`side_act_prayaschitta`) | Mercy | half of the street part is wiped out | once a chapter |
| theft / a stolen horse | Gold | +0.3 / +0.5 | +3 |
| alms, money sent home | Gold | −0.1 / −0.3 | −1.5 |
| a wanderer, a job or an event of the small people finished | Home | +0.3 | +3 |
| a witness bought or frightened | Word | −0.3 | −1 |
| races, contests, gold medals, star stones, tales | Fame | by `kirti.js` | 0 to 10 |

So a player who likes chaos in the streets loses at most 4 points of Mercy, can win half back, and is not thrown into the dark end by it alone.

- **How full or empty the purse is does not count.** Being rich is no sin; how he got it is.

How often each thread is asked (number of choices):

| | Mercy | Word | Gold | Home | Banner |
|---|---|---|---|---|---|
| Sainik | 44 | 30 | 18 | 24 | 21 (one in ch 1 to 10, the rest after he takes a side) |
| Bhanu | 8 | 19 | 11 | 7 | 11 |
| Vasanti | **3** | 27 | 7 | 12 | **2** |

Thin places, to be filled by package E3 and by the big missions: Vasanti's Mercy and Banner; the Sainik's Banner on the **Pandava** side
(there are orders to follow there, but few answers that show it).

## 3.3 The doors

A door is open when all its needs are met. At the end the **three strongest open doors** are offered; if only one is open there is no question.
The numbers are the first setting, tried in part 6.

| door | hero | needs | in words |
|---|---|---|---|
| `dharma` | S | Mercy ≥ 4, Word ≥ 3 | spared men, told the truth |
| `kuru` | S | Banner ≥ 1.5, Word ≥ −3, and Fame ≥ 3 (or Banner ≥ 6) | did his duty and is known for it |
| `soldier` | S | Home ≥ 2, Mercy > −3; also when nothing else is open | never forgot where he came from |
| `widows` | S | Home ≥ 7, Gold ≤ −3, Mercy ≥ 2 | gave to the small people again and again |
| `ferry` | S | Gold ≥ 3, and Word ≤ 1 or Home ≤ 1 | took, and lied or pressed people for it |
| `shadow` | S | Mercy ≤ −3, and Word ≤ 0 or Home ≤ 0 | killed the helpless. **Shuts all doors but `ferry`** |
| `dogroad` (hidden) | S | Mercy ≥ 6, Word ≥ 6, Gold ≤ −5, Fame ≤ 6, and he walks out on the road | wants nothing and shows nothing |
| `lamps` (hidden) | all | the three ≥ 6, Nila ≥ 5, Kshema ≥ 0, Fame ≥ 4, no dark door for any hero | all friends kept |
| `song` | B | Word ≥ 4, Mercy ≥ 2 | sang it as it was |
| `race` | B | Ashu ≥ −3, and Fame ≥ 5 or Word < 4; also when nothing else is open | lived for the road |
| `golden` | B | Word ≤ 1 and (Gold ≥ 3 or Banner ≥ 5), or Word ≤ −4. **Shuts the others** | sang what was paid for |
| `names` | V | Mercy + Home ≥ 8, Gold ≤ 2 | cared for the women nobody counts |
| `keys` | V | Word ≥ 4; also when nothing else is open | true to the house |
| `seller` | V | Gold ≥ 3 and Word ≤ 4, or Word ≤ −3. **Shuts the others** | everything had a price |

Fair by rule:

- **No last button alone.** The last question chooses among open doors and opens none (only `dogroad` also asks for the road, after three
  other needs). The rule has no other place where the last answer is read.
- **A door that was named to the player stays.** At the third song (ch 17, see 3.4) the game says which doors stand open. From then on such
  a door stays open unless a dark one opens after it.
- **The night of blood is not enough to be damned.** Today one choice at the raid gives the dark end. In the plan it costs 6 points of
  Mercy. A kind man who fails once gets his own end, with a scar in it: Kripa names it, and one card.

## 3.4 Where the player feels it

Four kinds of signs. All of them name a deed, none shows a number.

1. **Right after a choice** that gives 2 points or more: a small leaf at the edge for two seconds, without sound of its own: "Gauri will hear of
   this." At most one in a mission. (Fendt: this is half of the feeling.)
2. **At the end of each chapter**: one palm leaf on the chapter card, one tap, never more than three lines: what people say of this hero, in
   words for his two strongest threads. "They say: he takes gold, but he does not strike a man who lies down."
3. **People who name it**, one mission or more later. Nine exist. The plan adds 15, so that every thread is met three times before chapter 17:

| thread | early (ch 4 to 9) | middle (ch 10 to 13) | war (ch 14 to 17) |
|---|---|---|---|
| Mercy | the herdsman of ch 3 comes back in ch 5; the robber of ch 7 in ch 8 (**exist**) | ch 11: forest people leave food on his path, or their huts are empty when he comes | ch 14, the evening truce: an enemy hands him water first, or nobody comes near him |
| Word | ch 9: the captain takes his report at once, or asks a second man too | ch 13: the envoy says "I ask no oath of you", or makes him swear aloud | ch 15: his men believe his call, or wait for another |
| Gold | ch 4 and 8: men offer him bribes openly because he is known to take, or stop trying | ch 13: Kanaka's price for him goes up, or he says "you are not for sale, I was told" | ch 16: his own men hide the loot from him, or share with him |
| Home | ch 8: Gauri's roof is mended or still leaks (seen) | ch 11 and 13: her letter (**exists**, gets two versions) | ch 14: linen comes from the potters' village with his name on it, or none |
| Banner | - | ch 11: he is given the lead of the patti, or walks at the end | ch 14: the captain gives him the banner to hold, or never turns to him |
| Fame | the crier and the greetings (**exist**) | ch 12: boys play at being him; a stranger wants to fight him | ch 16: an enemy asks his name before the fight |
| Kshema | ch 9: he laughs with him, or sits elsewhere | ch 11: he asks for his help, or does not | ch 15 (**exists**), ch 17: found wounded and carried out, or found dead |
| Nila | ch 6 and 8 (**exist** in part) | ch 11: she shows the path, or he must find it | ch 17: she brings word of the night, or nobody does |
| the three | ch 4: what Bhanu told Vasanti saves her a walk into danger, or not | ch 11: one signal is enough, or none comes | ch 17: a lamp in the window, or a dark one |

   Bhanu and Vasanti: Karna's own words to Bhanu in ch 8, 11 and 15 have two forms by Word; Vidura's to Vasanti in ch 6, 11 and 13 by Word and Gold.

4. **Ruru's unfinished song.** The singer who tells our story meets the hero three times: end of ch 10, end of ch 13, dawn after the night of
   ch 17. A fire, two minutes, no fight. He sings two verses made of real deeds, then says where the song is going: "If I had to end it
   tonight, it would end at a locked door, with gold on both sides." The second time he also tells what would turn it: "There is still a man
   by the river who waits for his horse." That is the warning: **a dark door is named at the first song where it leads, again at the second,
   and at the third together with the way out** (the atonement, giving back). The songs can be skipped and heard again on "Your path".

---

# Part 4 · The fourteen endings

**When they are played.** Bhanu's last mission comes after Manipura (the horse sacrifice), Vasanti's after the forest fire, the Sainik's
after the farewell at the west gate. So chapter 18 has three ends, each some minutes apart in story and each with another taste, and the
last is the biggest. The caravan and the farewell stay as they are; only the last question changes.

All last missions use what the game can do today: the goals `defend`, `escort`, `follow`, `defeat`, `survive`, `race`, `drive_chariot`,
`hit_targets`, `recite`, `reach_unseen`, `deliver`, `collect`, `minigame`, `choose`, and places that exist in `locations.json`. Length: 8 to 12 minutes.
**One new model** is worth making (a mongoose, see `ferry`); everything else is there: the grey hero in four dresses, old Gauri, old Kripa, the young
king, children, widows, students.

## The Sainik

### 1 · `dharma` · The Master of Arms · good, quiet
- **Last mission "The Last Lesson"**, at the school of arms. A young man comes with a broken bow. His grandfather was the prisoner of the night
  raid (or the enemy he spared most lately; the game takes a real one). He has come to kill the old man, or to learn; he does not know. The player
  teaches four boys: stance, breath, three arrows (`hit_targets`). At night robbers of the road, bold since the caravan, come for the
  school's weapons. The boys hold the kennels, the kitchen and the gate where the player puts them (`choose` for each, `defend`): the right boy in
  the right place comes out unhurt. **Win with no one killed** and the young man puts the string on the bow himself.
- **There:** old Shanku with his oil, the four boys, the young man. **Missing:** Kshema if he died; his place on the wall stays free.
- **Last picture:** dawn, he opens the school's gate. A line of children. The first is a Nishada boy who holds up both hands, all ten fingers. (Ekalavya, chapter 1.)
- **Music:** a slow mridanga, flute in the morning raga, one bell. **Last words:** "He taught them to keep the rules when nobody looks." · "उसने सिखाया: नियम तब भी निभाओ जब कोई न देखे।"
- **Afterwards:** he lives at the school. Boys run after him. A lesson each morning (archery and wrestling with students, a new order each day). The Nishada boy gets better week by week.
- **Cost:** he will send some of these boys to war one day. One card says so. **[ours]**

### 2 · `kuru` · The Last Kuru Spear · bitter
- **Last mission "The Boy King's First Road"**, palace gate, royal road, west gate. Parikshit rides out for the first time as king. The Sainik walks at
  the wheel (`escort` through the crowd, eyes on hands and roofs). Three signs: a man who does not cheer, a cart that is too heavy, a
  dog that will not pass a door. The grandson of a fallen Trigarta wants the king dead. Chase over the market (`follow`, `defeat`). He is
  a boy of fifteen. The king asks: "What do you do with such a one?" The answer follows from what the Sainik did with such boys before; the player says it aloud (`recite`).
- **There:** Parikshit, Kripa, the guards. **Missing:** his whole patti; he says their names while he walks the round.
- **Last picture:** night, rain, the gate. One lamp, one old man upright with his spear. The young guard brings him a cloak, stands beside him and says nothing.
- **Music:** the dundubhi alone, far apart, like a watch. **Last words:** "Asked which side was right, he said: ask which was kind." · "पूछा गया, कौन सही था? वह बोला: पूछो, दयालु कौन था।"
- **Afterwards:** free way into the palace, guards greet with the spear, night watch as paid work, the king's rides through the city to protect.
- **Cost:** no house of his own. Gauri's kiln is cold. Truth to the epic: Parikshit is king and Kripa his teacher (Mahaprasthanika 1). The attack is **[ours]**.

### 3 · `soldier` · The Potter's Wheel · warm and sad
- **Last mission "The Water Comes"**, the potters' village. The Ganga rises in the night. No enemy. Wake the village, carry (children, the
  blind neighbour, the seed corn), pull the ox out of the mud, cut a boat free, save the kiln or the neighbour's cow: there is time for one. Last: Gauri will not leave her wheel. He
  carries mother or wheel through the water; then goes back for the other as the bank breaks (`survive`).
- **There:** Gauri, very old; the children; Kshema if he lives, grumbling and strong. If he is dead, his mother.
- **Last picture:** morning mud. The wheel turns again, his hands and hers on the same wet clay. The pot is crooked. A child laughs.
- **Music:** none at first, only the wheel; then a flute. **Last words:** "His pots were crooked. Nobody in the village drank from any other." · "उसके घड़े टेढ़े बनते। पर गाँव में सब उन्हीं से पानी पीते।"
- **Afterwards:** home is the village. He makes pots (small game) and sells them; the village is rebuilt house by house as he plays on.
- **Cost:** he left the city's boys without a teacher. Later books tell that the Ganga took Hastinapura generations afterwards; this small flood is **[ours]** and points to it.

### 4 · `widows` · The Barley Wall · good, the great fight
- **Last mission "The Barley Wall"**, field village by Kurukshetra. The village of the widows of his patti. (He gave it to them in ch 18, or he gives it now.) It is harvest. The men who robbed the
  caravan have smelled it. Two days: teach ten women sling and stake (`hit_targets`), choose who holds the well, the store and the gap (Nila, Kshema, Ayasi the smith's daughter, the deserter he hid: **only those who are his friends come**),
  dig, soak the thatch. Then the night: 25 riders in three waves with fire. Who stands in the wrong place is hurt.
- **There:** everybody he ever helped who can hold a stick. **Missing:** everybody he failed, and the women say so.
- **Last picture:** sunrise on a black field with one green strip. Women cut barley with weapons beaten into sickles. He is asleep against the wall.
- **Music:** dhol from far, then women's voices without instruments. **Last words:** "The king gave him a village. He gave it back to the dead men's wives." · "राजा ने उसे गाँव दिया। उसने वह मरे साथियों की स्त्रियों को दे दिया।"
- **Afterwards:** the village grows (roofs, a school, a gate); raids to beat off now and then; bread and a bed for nothing.
- **Cost:** he owns nothing, and two of the women do not rise. Ground in the epic: gifts to widows (Shanti 42), the robbers of the caravan (Mausala 7). The fight is **[ours]**.

### 5 · `ferry` · The Lord of the Ferry · dark, with a bite
- **Last mission "The Toll"**, the Hastinapura ferry. He owns the boats now, the grain store and eleven men with sticks. A dry year. The player plays it: takes tolls from three
  people at the water. The third is somebody from his own past who cannot pay (Kshema's mother, or the boy Shabara grown up). Then a feast in his house for the great of the town. At
  night the hungry come over the wall. **He wins. It is easy.** His men are strong. In the store he finds what they came for: one sack.
- **There:** guests who laugh at every word he says. **Missing:** every friend. Gauri's seat is laid and empty.
- **Last picture:** the mongoose, half of it gold, rolls in the spilled rice of the great feast, looks at its other side, still brown, and leaves through the gate. He sits alone with the lamp.
- **Music:** the feast's drums stop in the middle of a bar. **Last words:** "He had grain for a hundred years, and he counted it every night." · "उसके पास सौ बरस का अन्न था। वह हर रात उसे गिनता।"
- **Afterwards:** the big house, toll money every day, the best horse, a guard that walks with him; people bow and spit. At any time he can open the
  store: then the money stops, the greetings change, and the page of endings says "and one day he opened the door". (Not another ending: a way back.)
- **Ground:** the half-golden mongoose of Ashvamedhika 90. New model: `mongoose`, small, one coat with two colours, through the workflow "Build characters" (`characters.yml`,
  animals by `pipeline/animals.py`). Without it: Ruru tells of it and only the small prints stand in the rice.

### 6 · `shadow` · The Man at the Gate · darkest
- **Last mission "The Night That Came Back"**, west gate, empty field of the Pandava camp. He comes home and doors close, one after another, along the
  road he walked in chapter 1. Someone follows him. In the old camp the sons and grandsons of those he killed wait: **as many as he killed helpless men in the story, up to seven**, each says one
  name. He can fight them (they are not good at it, and that is the worst of it) or put the spear down. Both lead to the same field, not to the same card.
- **There:** those he hurt. Far off, for one breath, a tall man with a wound on his forehead walks past and does not turn his head. (Ashvatthama's curse, Sauptika 16.)
- **Missing:** everybody. Gauri's bowl of rice stands on the step in the last street.
- **Last picture:** the field at night from high above, one small fire; the fire goes out.
- **Music:** a low heartbeat, then crickets. **Last words:** "Ruru made songs of many men of that war. Of him, none." · "रुरु ने उस युद्ध के बहुत लोगों पर गीत बनाए। उस पर एक भी नहीं।"
- **Afterwards:** the hut on the field; streets empty when he comes, the watch looks twice, nobody trades by day. But the river stays open to him: seven deeds of atonement, one for each name. After the seventh one
  door in the city opens. (Not another ending: hope.)

### 7 · `dogroad` · The Dog's Road · hidden, strange
- **How the player hears of it:** at the third song Ruru says: "There is an end I do not know. Nobody came back from it to tell me." And a dog follows this hero through the streets from then on.
- **Last mission "Seven Tracks"**. At the west gate everybody turns back. He does not. He walks behind the six and the dog, far off, so that they do not see him. No map, no marker, no weapon:
  only tracks on the road (`follow`, the tracking game): six people and a dog. He reads what they left behind: a ring at a shrine, a mace laid in the grass, a comb. (No rule is broken: they had given everything away.) He may
  give each a place or keep it. At Gangadvara, where the river leaves the hills, Yudhishthira waits on a stone and speaks with him, once, a few lines. Then: "This part of the road is not yours." The tracks go on into the white. He stays.
- **There:** Yudhishthira and the dog. **Missing:** all others; he does not learn who fell. Neither do we show it.
- **Last picture:** a hut at the last well, smoke, snow light. A pilgrim comes down the hill, thirsty. The old man gives him water and asks nothing.
- **Music:** wind and one string. **Last words:** "Go back, said the king. So he went back a little way, and stayed." · "राजा ने कहा, लौट जाओ। वह थोड़ा लौटा, और वहीं ठहर गया।"
- **Afterwards:** the hut at Gangadvara is his home, travellers bring stories (small tasks), the dog of the streets lives there too. In Hastinapura people ask each other where he went.
- **Ground:** Mahaprasthanika 1 to 3. That someone followed part of the way is **[ours]**; that nobody saw them fall is kept.

### 8 · `lamps` · Three Lamps · hidden, the most fun
- **How the player hears of it:** at the third song all three sit at the fire, if they are friends.
- **Last mission "One Last Deed"**: a raid with all three heroes, like the great deeds before, played with the switch of heroes. The palace stewards have written the list of the dead of the war on
  palm leaves: kings and lords only. The leaves with the foot soldiers, the drivers and the maids lie in the storehouse and will be burned to make room. The three old friends steal them. Vasanti gets the key
  (`reach_unseen`), the Sainik makes a noise where there should be none and is far too old for this (`survive`, funny), Bhanu drives, with Ashu if they made peace. Chase through the night city; nobody is hurt; one wheel comes off.
- **There:** the three, Nila with the boats, Kshema or his mother, Ashu. **Missing:** nobody who could be here.
- **Last picture:** the river steps at night. They read the names in turn and set a lamp on the water for each. The names are real: the people of this player's game who died. The camera goes up until the river is a road of lights.
- **Music:** the title's melody, for the first time with a voice. **Last words:** "They read until morning. Then they were hungry, and they laughed, and went to look for breakfast." · "वे सुबह तक नाम पढ़ते रहे। फिर भूख लगी, वे हँसे, और नाश्ता ढूँढ़ने चले।"
- **Afterwards:** the three can be met together in free roam, ride along when called, and comment. Small raids for fun.
- **Ground:** the giving of water to all the dead (Stri 26 and 27). The theft is **[ours]**.

## Bhanu

### 9 · `song` · The Song of Karna · good, proud
- **Last mission "The Song on the Road"**. Bhanu drives from halt to halt: the relay at the doab, the sutas' quarter, the river steps where Karna prayed. At each he sings one verse (`recite`), and **the verse is what the player saw and did**: the driver he lifted,
  the secret he kept, the race. Men who want one song only, that of the winners, cut his road (`drive_chariot`, chase), break the lute, and the last verse has to be sung without it.
- **There:** Karna's last son Vrishaketu (from later tellings; he is in our game already), old Radha's neighbours, drivers. **Missing:** Karna; the place beside Bhanu on the chariot is left free on purpose.
- **Last picture:** dawn, the river, a crowd stands in the water to the knee as Karna did, and somebody else begins the first verse. Bhanu only listens.
- **Music:** his song, once with lute, once with voices alone. **Last words:** "They still sing it. They have forgotten who made it. He would like that." · "लोग आज भी गाते हैं। किसने बनाया, भूल गए। उसे यही अच्छा लगता।"
- **Afterwards:** people hum it in the streets; he sings for bread at every halt; the winners' men trouble him now and then.
- **Cost:** he gives up the good place at court.

### 10 · `golden` · The Golden Seat · dark
- **Last mission "The Better Song"**. Bhanu has a seat of gold in the hall and a song in which Karna is a fool. An old driver in the market sings it differently. Bhanu is asked to make him quiet: follow him, take the lute, or pay him.
  He is a friend of Bhanu's father Dyuman; he taught Bhanu his first song. Then the feast: the player sings the false song (`recite`), and **the right words stand there too and can be picked; each time the hall goes cold**.
- **There:** lords who clap. **Missing:** Vasanti gets up and leaves. Ashu is at the door and shakes his head.
- **Last picture:** the empty hall after the feast, the golden seat, he tries the old tune softly and does not remember the second line.
- **Music:** loud court music, then the tune that breaks off. **Last words:** "It was the most famous song in Hastinapura. Nobody cried at it." · "हस्तिनापुर का सबसे प्रसिद्ध गीत। उसे सुनकर कोई रोया नहीं।"
- **Afterwards:** a town house and a gold chariot; drivers do not greet him. He can go to the river steps and look for the second line (a small search; found, he sings it at the steps, once).

### 11 · `race` · The Last Race · light and warm
- **Last mission "Two Old Fools"**. Ashu, grey and with a bad knee, bets his last mare that he was always better. Night before: find a wheel, calm the horses, tell lies about the old days. Then the arena road from chapter 2, two old drivers and six young ones (`race`). In the last bend Ashu's strap
  goes: the same strap as in ch 2, by chance or not, as the player did then. Win, or turn back for him.
- **There:** the sons of the reins, children on the walls; the more Fame, the fuller. **Missing:** Karna's seat.
- **Last picture:** both on one chariot, going much too slowly, quarrelling, into the evening dust.
- **Music:** hooves and dhol, then a fast small flute. **Last words:** "They raced every winter. Nobody ever agreed on who won." · "वे हर जाड़े दौड़ते। कौन जीता, इस पर कभी एक मत नहीं हुए।"
- **Afterwards:** a stable of his own, young drivers to teach, harder races with higher stakes on all race roads.
- **Cost:** nobody hears Karna's true story from him. One card.

## Vasanti

### 12 · `keys` · The Keeper of the Keys · good, tense
- **Last mission "One Last Door"**, the palace at night. Subhadra gives her the keys of the women's house. In the same night a smell in a milk jug: somebody will not have a child of this house grow old. Kanaka is back, old and in another dress. The palace in the dark is hers: she knows every
  stair (`reach_unseen`, listen, compare three stories: who lies?), and locks doors one by one until he stands in the long corridor with no way out. No fight.
- **There:** Subhadra, Uttaraa, the maids of whom she trained some, Sharada's old comb. **Missing:** Gandhari, Kunti, Vidura.
- **Last picture:** every lamp goes out behind her, door by door, and one girl walks beside her and learns the sound of each key.
- **Music:** the small sounds of keys, a vina. **Last words:** "No one wrote her name. But for thirty years nobody in that house was afraid at night." · "किसी ने उसका नाम नहीं लिखा। पर तीस बरस उस घर में रात को कोई नहीं डरा।"
- **Afterwards:** the palace is open to her everywhere; small riddles of the house; girls to train who then report from all over the city.
- **Cost:** the house stays a house of walls. Subhadra and Parikshit: Mahaprasthanika 1. The plot is **[ours]**.

### 13 · `names` · The House of Names · good, a wonder
- **Last mission "The Night of the River"**. She opens Vidura's empty house to women who have nobody. An old one asks her: "Is it true? That night?" And we play it, sixteen years after the war: Vyasa steps into the Ganga and calls, and **the dead come out of the water**, whole, without anger, friend and enemy together. Vasanti leads
  seven women through that crowd with one lamp and finds for each the one man (`collect`, by what the women told her: a scar, a song, a walk). She meets one of her own: whom this player lost. Before dawn they go back. Some women go with them. She stands at the edge.
- **There:** all the dead of this player's game. **Missing:** those who still live.
- **Last picture:** the house at noon, children on the stairs, on the white wall hundreds of names in red clay. A girl who cannot write yet puts her hand beside them.
- **Music:** water, then all voices on one note, then nothing. **Last words:** "The kings had pillars of stone. The others had this wall." · "राजाओं के पास पत्थर के खंभे थे। बाकी सबके पास यह दीवार थी।"
- **Afterwards:** the house is a place in the city: people come and ask for somebody; searches over the whole map; each found name is painted.
- **Ground:** Ashramavasika, the night of the dead, and that some widows followed. The house is **[ours]**. To be told gently: the women who go are seen from behind, in light, no word that praises it.

### 14 · `seller` · The Seller of Secrets · dark, cold
- **Last mission "The Price of a Name"**. Kanaka is dead or gone, and his chair is free. Three buyers in one evening want the same thing: the name of the woman who once watched for Vidura. She plays them against each other (`choose`, `minigame`), and to win she must sell someone else for it: one of three
  girls who trusted her. Then she sits behind the screen. The next morning somebody brings a girl of twelve with quick eyes. "What does she cost?"
- **There:** Kanaka's ring on her hand. **Missing:** Bhanu will not take the way through this lane any more; one letter comes back unopened.
- **Last picture:** through the holes of the screen: a girl washes a cup, listens, and does not look up, as Vasanti did for thirty years. We see it from the other side now.
- **Music:** one drop of water, again and again. **Last words:** "She knew everything about everyone. Nobody could have said one thing about her." · "वह सबके बारे में सब जानती थी। उसके बारे में कोई एक बात न बता सकता।"
- **Afterwards:** she can buy the secret of any person on the street, prices of guards are known, watchers follow her too. She can let the girls go, one by one; each costs her a piece of the web.

## 4.1 How they differ, at one look

| | play | place | taste | hero's life afterwards |
|---|---|---|---|---|
| dharma | teach, then hold the school | school | quiet, good | teacher |
| kuru | walk beside a king, find the killer | royal road, gate | bitter | guard |
| soldier | save a village from water | potters' village | warm, sad | potter |
| widows | train and defend | field village | great fight | among the women |
| ferry | take, feast, win too easily | ferry, big house | dark, biting | rich and alone |
| shadow | closed doors, names in the dark | field of the camp | darkest | outcast, a way back |
| dogroad | follow tracks without a marker | road north, Gangadvara | strange, still | keeper of a well |
| lamps | raid with three heroes | storehouse, night city, river | funny, then deep | the three together |
| song | drive and sing | halts, river steps | proud | wandering singer |
| golden | silence a man, sing a lie | market, hall | dark | court singer |
| race | race | arena road | light | stable |
| keys | hunt without a fight | palace at night | tense | keeper |
| names | find the dead by a lamp | Ganga, Vidura's house | wonder | house of the lost |
| seller | bargain | lane, screen | cold | web of watchers |

**The heroes meet in each other's ends.** The Sainik's last picture has Bhanu and Vasanti in it as their own ends left them: the singer hums,
the golden one sends a gift and does not come, the keeper brings a key. That gives 8 × 3 × 3 = 72 states with 14 endings built. (A count of states, not of endings. We will not advertise 72.)

---

# Part 5 · What is shown, and going back

## 5.1 When an ending comes

1. The last mission ends in the last picture, without a cut to a menu. Two spoken last lines.
2. **"How it came to this"**: three deeds of this player, newest last, in the words of the choice he tapped, with the chapter's small picture: "Chapter 3. You let the herdsman run." "Chapter 8. You gave Gauri
   half your pay." "Chapter 17. You pulled out the stakes." Taken from the threads the door needs, the heaviest first (today's `becauseExtra` in `endings.js` grows into this).
3. One card of the cost, one of the friend, one for each other hero, the bird of the morning. At most six cards; a tap goes on.
4. Credits, which can be skipped, over the new free roam.
5. "Also open to you: The Potter's Wheel. Play it now?" **Doors that were open and not taken can be played at once.** Nobody has to play ten hours again for an end he had earned.

## 5.2 The page of endings (`Your path` → `Endings`)

- Three rows of pictures, one for each hero. Found: the player's own last picture, the date, his three deeds. Not found: a dark picture with one line of a hint, no name ("Somebody waits at a well"). The two hidden ones are shown as "?"
  only after five endings are found, so nobody hunts for what he was not told of.
- Found n of 14. One small thing for each (an outfit, a lute, a cart, a key ring); nothing that makes him stronger. All 14: the title picture shows the lamps.
- Tap on a dark one: **"The road turned in chapter 8."** The game reckons this for this player: the latest chapter from which that door can still be opened with his earlier answers. Under it two hints in words: "Say what you saw. Take no gold for it."

## 5.3 Going back without losing anything

- "Go back to chapter 8" makes a full copy of the present game first (slot `kept`), then loads his own save of that chapter (`chapter_01` to `chapter_18` exist) into a **second game** with its own autosave (`again`) and its own chapter saves (`again_NN`). His own slots are never written while he is in it. A small sign "Second road" stands in the menu.
- "Return to my story" is always there and loads `kept`. Endings found on the second road count for the profile.
- In the second game told scenes can be skipped, finished missions of other heroes that do not feed the wished door can be passed over ("as last time"), and answers given last time carry a small mark. So going back from chapter 10 is an evening, not a week.
- The present "eve of the last day" (`eve.js`) stays as the nearest of these points.

How far back is needed? 40 trial players, each tried again from a chapter with nine ways to play (share of players who could still open the door; Pandava side / Kaurava side):

| door | from ch 3 | ch 6 | ch 10 | ch 13 | ch 15 |
|---|---|---|---|---|---|
| dharma | 100 / 100 | 100 / 95 | 65 / 90 | 40 / 60 | 40 / 60 |
| kuru | 100 / 100 | 100 / 100 | 100 / 95 | 35 / 95 | 25 / 50 |
| soldier | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 95 | 85 / 95 |
| shadow | 100 / 100 | 100 / 100 | 100 / 65 | 55 / 25 | 45 / 25 |
| ferry | 100 / 100 | 65 / 40 | 40 / 10 | 40 / 5 | 35 / 5 |
| widows | 100 / 100 | 65 / 95 | 35 / 60 | 35 / 60 | 35 / 60 |
| dogroad | 60 / 70 | 50 / 60 | 35 / 60 | 35 / 60 | 35 / 60 |
| lamps | 100 / 100 | 35 / 75 | 30 / 50 | 20 / 40 | 20 / 35 |
| song | 100 / 100 | 100 / 100 | 65 / 85 | 45 / 75 | 40 / 70 |
| race | 100 / 100 | 100 / 100 | 100 / 100 | 90 / 100 | 70 / 95 |
| golden | 100 / 100 | 100 / 100 | 65 / 35 | 65 / 30 | 60 / 25 |
| keys | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 | 70 / 95 |
| names | 100 / 100 | 100 / 100 | 100 / 100 | 80 / 95 | 55 / 80 |
| seller | 100 / 100 | 100 / 100 | 100 / 100 | 80 / 40 | 50 / 30 |

So for most doors chapter 10, the dice, is the place to go back to: good, because the other side of the war starts there too. For greed it is chapter 3 to 6.

## 5.4 Old saves and the four old endings

| save | what happens |
|---|---|
| in the middle of the story | threads are reckoned once from the flags (228 of 230 choices can be told apart by flags alone), the choice list, and the counters of the streets. Nothing is asked, nothing lost |
| after Manipura or after the forest fire, not finished | the last missions of Bhanu and Vasanti appear as open missions, and the caravan does not wait for them (flag `ch18.old_path`) |
| finished | his ending stays found under its name and counts as one of the 14. The other heroes' last missions open at once, and so do the doors of the Sainik that are open by the new rule. So an old player gets two to four new missions as a gift |
| finished with `kuru` or `dharma` by the old rule, but the door is shut by the new one | the old result stands; its new last mission can be played anyway |

The ids `dharma`, `kuru`, `soldier`, `shadow` stay. Titles, cards, outfits and scenes stay; the scene of each becomes its last picture (the school gate, the palace gate, the wheel, the field). The list in the
browser (`rathayuga.endings.v1`) keeps its form; only the filter in `campaign.js` learns ten more ids. An older app that reads the new list ignores what it does not know.

---

# Part 6 · Does it work? Counting

A script played the choices of all 172 missions of the main line with the points of the appendix and the doors of 3.3: 13 kinds of players, 200 plays each, on both sides, with street deeds and side work drawn at random.
**These players are invented.** They show what the rule can do, not what people will do. The size of each kind is a guess. The script stands outside the repository; package E2 builds the real one.

Share of plays that reach the ending, in % of the plays of that hero, if the player takes any of the open doors:

| kind of player (weight) | dharma | kuru | soldier | shadow | ferry | widows | dogroad | lamps | song | race | golden | keys | names | seller |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| random (14) | <1 | 17 | 81 | <1 | <1 | · | · | 1 | 2 | 85 | 13 | 60 | 21 | 19 |
| first answer (10) | · | 12 | 65 | · | · | 24 | · | · | 76 | 24 | · | 50 | 50 | · |
| kindest (10) | 31 | · | 10 | · | · | 33 | 6 | 19 | 78 | 22 | · | 50 | 50 | · |
| mostly kind (20) | 33 | 1 | 18 | · | · | 33 | 5 | 10 | 75 | 25 | · | 51 | 49 | · |
| mostly hard (9) | · | · | · | 50 | 50 | · | · | · | · | <1 | 100 | · | · | 100 |
| cruel (4) | · | · | · | 50 | 50 | · | · | · | · | · | 100 | · | · | 100 |
| greedy, not cruel (7) | 9 | 6 | 38 | · | 45 | · | · | 2 | · | 98 | 2 | 46 | · | 54 |
| gives all away (4) | 15 | 1 | 39 | · | · | 41 | <1 | 4 | 35 | 65 | <1 | 19 | 81 | · |
| loyal soldier (6) | 21 | 42 | 26 | · | · | 1 | <1 | 10 | 72 | 28 | · | 80 | 20 | · |
| keeps his word (4) | 49 | 6 | 28 | · | · | 1 | 1 | 14 | 77 | 23 | · | 75 | 25 | · |
| liar, soft heart (3) | · | · | 100 | · | · | · | · | · | · | 50 | 50 | · | 44 | 56 |
| home first (4) | · | 3 | 95 | · | <1 | · | · | 1 | · | 63 | 37 | 27 | 60 | 13 |
| soft but half loyal (5) | · | 23 | 47 | · | 30 | · | · | · | · | 57 | 43 | 14 | 3 | 83 |
| **all, Pandava side** | **16** | **5** | **41** | **7** | **11** | **14** | **2** | **5** | **39** | **41** | **20** | **42** | **33** | **26** |
| **all, Kaurava side** | **13** | **12** | **36** | **7** | **11** | **14** | **2** | **6** | **40** | **40** | **20** | **42** | **32** | **26** |

What it shows:

- **Every ending is reached, on both sides of the war.** With the right answers from chapter 3 on, 13 of the 14 can be reached by every trial player on both sides (table in 5.3); `dogroad` by 60 to 70 % of them.
- **None takes most players.** Highest: `soldier` 41 %, `keys` 42 %, `race` 41 % of their hero's plays. These three are also the doors for "nothing else is open". Only a player who answers by chance lands in `soldier` most of the time (81 %).
- **The hidden two are rare**: `lamps` 5 to 6 %, `dogroad` 2 %.
- **63 % of plays have two or three open doors at the end**: there is a real last question in most plays, and it only offers what was earned.
- **The end is visible early.** The door that is strongest at the end was already open: after ch 10 in 79 % of plays (Sainik), 89 % (Bhanu), 59 % (Vasanti); after ch 13 in 93, 99, 83 %; after ch 17 in 98, 100, 96 %. So the three songs can tell the truth.
- **A single answer rarely decides, but it can.** 90 plays, every answer changed one at a time: in 38 % of the Sainik's plays (Bhanu 20 %, Vasanti 34 %) there was at least one answer somewhere in the game that alone would have shut the strongest door. That is
  the player who stands close to the edge; on average 4 other answers in the Sainik's whole game were such. This is why a named door stays open (3.3).

What it does not show: medals and counters were left out; the points are a first draft made by rule (size of the Dharma, gold and respect of the answer) with the thread chosen by hand; Fame is a guess from side work.

**Weak spots seen in the trial, for package E3**: `kuru` on the Pandava side only 5 % (too few answers about duty there); Vasanti's ends hang on 7 answers about gold; a "liar with a soft heart" always ends at the potter's wheel, which is fine once, dull twice.

---

# Part 7 · The checker

`tests/check_endings.py` (package E2): plain Python, no browser, under 60 seconds, in the normal test run.

**Reads:** all missions (order, hero, side, choices, `requires`, what each answer sets), `game/world/threads.json` (points for each answer), `game/world/endings.json` (doors as data, not code), the caps of 3.2.

**Plays:** the main line in order for both sides, as (a) the 13 kinds of players, 200 plays each with a fixed seed, (b) for each door a searching player who picks at every choice the answer best for that door, (c) the first answer only, the last answer only,
(d) wild in the streets but good in the story, and the reverse.

**Fails when**

1. an answer in a story mission has no line in `threads.json` (or "none, on purpose"), or a line names an answer that does not exist;
2. a door is reached by no searching player on one of the sides;
3. a door takes more than 50 % of its hero's plays in the mix, or 100 % of "first answer only";
4. a door can be opened or shut by changing only the last question (except the road for `dogroad`);
5. one choice gives more than 6 points, or street deeds alone move a thread by more than 4;
6. a thread is named fewer than three times between ch 4 and ch 17 on a side (it reads the `signs` list, each with mission and stage, and looks whether they exist);
7. a dark door can be the strongest at the end without having been named at two songs;
8. for the "wild in the streets, good in the story" player a dark door is the only open one;
9. an ending has no last mission, picture, last words (English and Hindi), afterwards entry, hint, or "go back" chapter.

**Prints** the table above and the ten answers that weigh most. The same rule runs in the game (`doors.js`); a test plays 50 fixed plays through both and compares, so Python and JavaScript cannot drift apart.

---

# Part 8 · Build packages

Size: hours for one builder. "Lines" are new spoken lines in English; the same number in Hindi. New lines are recorded by the workflow "Voices" after the texts are final, once for all packages.

| # | package | own files | h | lines | tests |
|---|---|---|---|---|---|
| **E1** | **The threads.** Count points from choices, flags, street deeds; keep every choice in a short list without the limit of 120; Dharma held within ±100; old saves reckoned once; ten more ids in ENDING_IDS | new `preview/src/game/threads.js`, `game/world/threads.json` (from the appendix), `preview/test_threads.mjs`; `campaign.js` | 3 | 0 | an old save of ch 5, ch 12, ch 18 and a finished one give the same threads as a fresh play with the same answers |
| **E2** | **The doors and the checker** | new `preview/src/game/doors.js`, `game/world/endings.json`, `tests/check_endings.py`, `preview/test_doors.mjs` | 4 | 0 | part 7; 50 plays the same in both languages of code |
| **E3** | **Repairing the choices**: Banner for the Pandava side (6 answers), Mercy and Banner for Vasanti (6 new or changed choices), the two choices that do nothing, the good answer not always first | the mission files of ch 8 to 16 it names at its start (list to the lead) | 4 | 30 | checker without weak spots; all missions still play |
| **E4** | **Signs without voice**: the leaf after a choice, the palm leaf at the end of a chapter, the streets (bribes offered or not, forest huts, boys who copy him) | new `preview/src/game/signs.js`, `signs_words.js`, `preview/test_signs.mjs`; a line each in `memory.js`, `echoes.js` | 3 | 0 | at most one leaf in a mission; nothing during a fight; 390 px wide screen |
| **E5** | **Ruru's unfinished song and 15 people who remember**, with Kshema found on the field after the night | new missions `ch10_song_at_the_river`, `ch13_song_before_the_war`, `ch17_song_at_dawn`; stages in the missions that name the payoffs; `tests/test_game_data.py` (limit of 12 payoffs to 40) | 4 | 110 | each verse has a play in which it is heard; songs can be skipped |
| **E6** | **The page of endings and going back** | new `preview/src/ui/endings_page.js`, `again.js`, `again_words.js`, `preview/test_again.mjs`; `eve.js`, `saves_safe.js` (slot names), `ui.js` | 4 | 0 | play in the second game, die, close the app, come back: the first save is the same byte for byte |
| **E7** | Last missions `dharma` and `soldier` | `game/missions/ch18_end_the_last_lesson.json`, `ch18_end_the_water_comes.json` | 4 | 75 | each played by the robot to the end; the picture seen on a phone size |
| **E8** | Last missions `kuru` and `shadow` | `ch18_end_the_boy_kings_first_road.json`, `ch18_end_the_night_that_came_back.json` | 4 | 65 | the same; `shadow` with 0, 3 and 7 names |
| **E9** | Last missions `widows` and `ferry`, the mongoose | `ch18_end_the_barley_wall.json`, `ch18_end_the_toll.json`; `pipeline/animals.py` (one entry) | 4 | 80 | the same; `widows` with all friends and with none |
| **E10** | Last missions `dogroad` and `lamps` | `ch18_end_seven_tracks.json`, `ch18_end_one_last_deed.json` | 4 | 75 | the same; change of hero in `lamps` |
| **E11** | Bhanu: `song` and `race` | `ch18_end_the_song_on_the_road.json`, `ch18_end_two_old_fools.json` | 4 | 75 | the same; every verse has a play |
| **E12** | The dark two: `golden` and `seller` | `ch18_end_the_better_song.json`, `ch18_end_the_price_of_a_name.json` | 4 | 65 | the same |
| **E13** | Vasanti: `keys` and `names` | `ch18_end_one_last_door.json`, `ch18_end_the_night_of_the_river.json` | 4 | 65 | the same; the night on a weak phone |
| **E14** | **Last pictures, music, cards**: 14 scenes, 8 short melodies from the sounds we have, "how it came to this", the last words | `ending_scene.js`, `endings.js`, `endings_words.js`, `strings.js` (ENDINGS), `story.js`, `audio/music.js` (stings) | 4 | 30 | each picture on 390 × 844 and 844 × 390: no head behind a text, nobody inside a wall |
| **E15** | **Afterwards**: home, dress, greetings, work, who stands where, for each ending; the way back out of the four dark ones | new `preview/src/game/afterwards.js`, `afterwards_words.js`, `game/world/afterwards.json`, `preview/test_afterwards.mjs`; `endcards.js` | 4 | 40 | after each ending ten minutes of free roam without a fault; the old quiet mood still there |
| **E16** | **Joining**: the last question of the caravan offers open doors, order of ch 18, old saves, "n / 14" everywhere, old tests brought up; then the whole of it played | `ch18_the_caravan_from_dwaraka.json`, `test_endings.mjs`, `test_endcards.mjs`, `test_last_scene.mjs` | 4 | 10 | the ten old saves; three full plays by the robot (kind, greedy, cruel) |

Together about 62 hours of building, some 720 lines.

**Order**

1. **First, at once:** E1, E2, E6, E14 (pictures and words can start before the missions). E1 and E2 meet only in the two JSON files, whose form is below.
2. **Then, all at once** (each has its own mission files): E7, E8, E9, E10, E11, E12, E13, and E4, E15.
3. **Then:** E5 and E3, after the plan "big missions" has said which old missions it changes, because they touch mission files. E5 before E3, or with two lists that share no file.
4. **Last, alone:** E16. Then the workflow "Voices", then a run of all missions.

If only half can be built: E1, E2, E7, E8, E9, E11, E13, E14, E16. That gives 10 endings (without `dogroad`, `lamps`, `golden`, `seller`), about 35 hours. The doors that are not built stay out of `endings.json`.

**Form of the data** (so that E1, E2 and the mission builders do not wait for each other)

```json
// game/world/threads.json: mission → conversation → answer → points; three = the heroes among themselves
{ "ch03_march_of_the_levy": { "c_prisoner": { "spare": {"mercy": 2}, "kill": {"mercy": -3} } } }
// game/world/endings.json: a door; "all": every line must hold; "any": one of them
{ "id": "dharma", "hero": "p_sainik", "mission": "ch18_end_the_last_lesson",
  "all": [["mercy", ">=", 4], ["word", ">=", 3]], "strength": ["mercy", "word"], "hint": {"en": "…", "hi": "…"},
  "signs": [{"thread": "mercy", "mission": "ch05_the_potters_guests", "stage": "…"}] }
```

A last mission starts like every other (`availability.requires` a flag `door.<id>`, set by `doors.js`). It ends with `ending.<hero> = <id>`; the Sainik's also sets the old `ending` and `game.complete`. "Play it also" only sets another door flag.

**On small phones:** near the camera at most 6 whole people, the rest as the simple crowd the town already uses; the riders of `widows` in waves of 8; the dead of `names` and the crowd of `song` as 24 to 40 plain figures in mist or against the light; no new city piece.
One last mission is loaded at a time. Weight of all together: 14 mission files, one small animal, the voices of about 720 lines in the language chosen.

---

# Part 9 · Where this meets the big missions (`26-big-missions.md`)

That document did not exist when this one was written. The two must agree on:

1. **Every choice in a big mission gets its line in `threads.json`.** A big mission should have two or three choices of weight 2 or 3. Wanted most: Banner for the Pandava side, Mercy and Banner for Vasanti, Gold after chapter 10.
2. **The chapter's end card** has room for the palm leaf (three lines). One card, not two.
3. **Chapters 10, 13 and 17** end with a song of two minutes at the river. The big mission of these chapters stops before it.
4. **Chapter 17**: the night raid stays the heaviest choice. If it grows, Kshema must be in it when he was told to stay.
5. **Chapter 18**: the caravan and the farewell stay the great common end. The last missions of Bhanu and Vasanti lie between Manipura, the forest fire and the caravan. If chapter 18 gets a big mission, it should be the caravan itself, not a new one after it.
6. **Who touches an old mission file**: big missions first, then E3 and E5.
7. **Friends**: when Kshema, Nila or Ashu ride along in a big mission, the result may give one point of friendship, with a line in the same file.
8. **Names of new flags**: `door.*`, `ending.*`, `again.*`, `song.*` belong to this plan.

# Part 10 · Open and unsure

1. **How real players spread is unknown.** The mix is a guess. After the first ten people have played, set the numbers in `endings.json` again. Nothing else must change for that.
2. The points in the appendix are a proposal made partly by rule. The builder of E1 reads each line once with the text of the answer beside it.
3. Free roam as an old man: the game after the end is played with the grey Sainik. Whether players want the young one back is a question for the owner. (Going back to a chapter gives him.)
4. The page of endings makes a full copy of the save. How much room the browser store has left on a small phone with 18 chapter saves was not measured. E6 measures first; if it is tight, the second game keeps no chapter saves of its own.
5. `names` shows women who follow the dead into the river. It is in the epic. If the owner does not want it in a game for everybody, they can simply go home at dawn; the mission works without it.
6. The three heroes' ages after thirty-six years are kept as loose as the game keeps them now (grey, about sixty).
7. Not done: no build, no browser test, no test of the repository was run for this plan. No web page could be opened, only search extracts read.

---

# Appendix · Every choice of the main story

231 choices. Hero: S the Sainik, B Bhanu, V Vasanti. Answers: Dharma first, then respect and gold; (0) gives no number. **At once**: play = the same mission goes on differently, result = its result, medal, skill, answer = somebody replies.
**Later**: what another mission, a person or a letter makes of it. **Ending today**: "Dharma only" = through the one number of the Sainik. **Threads**: the points proposed in 3.2 (missions of one side: for that side).
The conversation's name is `c_` + the second name; missions carry `chNN_` before the name.

| ch | hero | mission | choice | answers | at once | later | ending today | threads (plan) |
|---|---|---|---|---|---|---|---|---|
| 1 | S | ekalavya | after | stay (+5, forest +1); go (0) | play, result | someone names it | Dharma only | stay: Mercy +2, Home +2, Nila +1 |
| 1 | S | iron_for_the_smith | offer | refuse (+3); accept (−5, gold +1); shame (+4) | result, answer | - | Dharma only | refuse: Word +2, Gold −1; accept: Word −2, Gold +2; shame: Word +2, Gold −1 |
| 1 | S | raising_the_arena | seats | fetch_vidura (+5, kuru +1); move (−5, pandava −1, gold +1); ignore (0) | play, result | - | Dharma only | fetch_vidura: Gold −1; move: Gold +2 |
| 1 | S | school_of_arms | retainer | refuse (+5); sell (−5, kuru +1, pandava −1, gold +1) | play, result, answer | - | Dharma only | refuse: Word +2, Gold −1; sell: Word −2, Gold +2 |
| 1 | S | teacher_in_the_river | rumour | truth (+3); lie (−8, kuru +1, pandava −1, gold +2) | result, answer | - | Dharma only | truth: Word +2, Gold −1; lie: Word −3, Gold +2 |
| 2 | S | crowd_guard | stranger | step_aside (0); ask_name (0) | answer | letters or streets | no | - |
| 2 | B | karnas_challenge | answer | sing (+3, city +1); silent (0); curse (−3, kuru +1, pandava −1) | result, medal, skill, answer | - | no | curse: Banner +1 |
| 2 | B | race_for_anga | revenge | leave_it (+3); cut_strap (−8); warn_groom (+4) | result | - | no | leave_it: Mercy +2, Ashu +1; cut_strap: Mercy −3, Ashu −3; warn_groom: Mercy +2, Ashu +2 |
| 2 | B | sons_of_the_reins | after_race | own_fault (+1); blame_ashu (0) | skill, answer | - | no | own_fault: Word +1, Ashu +1; blame_ashu: Ashu −1 |
| 2 | S | the_dice_hall | hand | expose (+5, city +1); palm_nut (−10); buy_back (gold −2); pledge (0) | play, result, skill, answer | letters or streets | Dharma only | expose: Word +2; palm_nut: Word −3 |
| 2 | S | the_dice_hall | watchman | truth (+2); nuts (−2) | - | - | Dharma only | truth: Word +1; nuts: Word −1 |
| 3 | B | karnas_charge | blame | truth (+3, kuru −1, city +1); silent (0); blame_ashu (−5, gandhara −1, kuru +1) | result | - | no | truth: Word +2, Ashu +1; blame_ashu: Word −2, Ashu −1 |
| 3 | S | march_of_the_levy | prisoner | spare (+3); release (+2, kuru −1, panchala +1); kill (−10) | result | someone names it | Dharma only | spare: Mercy +2; release: Mercy +1; kill: Mercy −3 |
| 3 | S | the_new_border | ferrymen | pay (+2, gold −2); persuade (+3, panchala +1); threaten (−5, panchala −1) | play, result, medal | - | Dharma only | pay: Home +1; persuade: Home +2; threaten: Home −2 |
| 3 | S | the_second_assault | loot | stop (+5); help (+6, panchala +1); share (−5, gold +2); take_all (−8, gold +4) | play, result | - | Dharma only | stop: Mercy +2, Gold −1, Kshema +1; help: Mercy +2, Gold −1, Kshema +1; share: Mercy −2, Gold +2, Kshema −1; take_all: Mercy −3, Gold +2 |
| 3 | B | wheels_for_the_levy | karna | duty (+1); grudge (0); glory (kuru +1) | skill | - | no | glory: Banner +1 |
| 3 | B | word_to_hastinapura | trade | keep_word (+3); sell_word (−15, gandhara +1, gold +4) | play, result | letters or streets | no | keep_word: Word +2, Gold −1; sell_word: Word −3, Gold +2 |
| 4 | V | ashes_of_varanavata | kanaka | wail (0); accuse (gandhara −1); lead_away (0) | medal | - | no | - |
| 4 | V | ashes_of_varanavata | report | name_bhanu (kuru +1); keep_bhanu (+2); no_one (0) | result | - | no | name_bhanu: Three −2; keep_bhanu: Word +1, Three +2 |
| 4 | S | deed_tunnel_scout | choose_way | under_earth (0); by_river (0) | - | ch04_deed_the_tunnel, ch04_prep_digging_tools, ch04_prep_hide_the_boat | no | - |
| 4 | S | escort_to_varanavata | purochana | accept (−5, gold +2); double (+2, gold +2); refuse (+2) | result | - | Dharma only | accept: Word −2, Gold +2; double: Word +1, Gold +2; refuse: Word +1 |
| 4 | B | horses_for_varanavata | groom | master (kuru +1); steward (+1) | result, skill | - | no | steward: Home +1 |
| 4 | B | horses_for_varanavata | pair | steady (+1); fast (0) | result, skill | - | no | - |
| 4 | S | prep_digging_tools | watchman | drink (0); wait (0); knock_out (−3) | play, medal, skill | - | Dharma only | knock_out: Home −2 |
| 4 | S | prep_hide_the_boat | fisher | trust (+2); pay (gold −1); threaten (−3) | result | - | Dharma only | trust: Home +1; threaten: Home −2 |
| 4 | B | purochanas_mule_car | vasanti | tell (+5, gandhara −1); silent (0) | result, answer | ch04_ashes_of_varanavata, ch04_words_in_a_strange_tongue | no | tell: Word +2, Three +2 |
| 4 | V | the_buyers_of_lac | seller | comb (0); pay (+1, gold −1); mend (+3) | medal, skill | - | no | pay: Home +1; mend: Home +2 |
| 4 | V | the_buyers_of_lac | vidura | truth (+2); no_one (0) | - | - | no | truth: Word +1 |
| 4 | S | the_cart_for_baka | secret | keep_secret (+3, pandava +1); boast (−3); tell (−5, pandava −2) | result | - | Dharma only | keep_secret: Word +2; boast: Word −2; tell: Word −2 |
| 4 | V | words_in_a_strange_tongue | distract | braid (0); spill (0); purse (−2) | result, medal, skill | - | no | - |
| 5 | V | a_stall_in_the_market | headman | pay (gold −1); gossip (0); garland (+1) | medal, skill | - | no | garland: Home +1 |
| 5 | B | fodder_at_kampilya | seller | haggle (0); pay (gold −1); threaten (−2) | medal, skill | - | no | threaten: Home −1 |
| 5 | B | fodder_at_kampilya | karna | rise (kuru +1); wait (0); song (+1) | skill | - | no | rise: Banner +1 |
| 5 | B | karna_at_the_bow | song | true_song (+4); cheat_song (−6, kuru +1); no_song (0) | result, skill, answer | - | no | true_song: Word +2; cheat_song: Word −2 |
| 5 | S | the_bow_contest | order | follow (−5, panchala −2); shield (+6, panchala +1) | play, result, answer | - | Dharma only | follow: Mercy −2; shield: Mercy +2 |
| 5 | S | the_kings_camp | terms | share (+3, panchala +1); kosala_first (−2, gold +1); lots (+4, panchala +1) | result, answer | - | Dharma only | share: Home +2; kosala_first: Home −1; lots: Home +2 |
| 5 | V | the_potters_guests | kanaka | mislead (0); only_jasmine (+3); sell (−15, gandhara +1, gold +2) | play, result, medal, skill, answer | - | no | only_jasmine: Word +2, Gold −1; sell: Word −3, Gold +2 |
| 5 | V | the_potters_guests | bhima_asks | garland (0); kitchen (+1) | - | - | no | kitchen: Word +1 |
| 5 | V | word_of_the_bride | sharada | keep (+3); tell (−5) | result, medal, answer | - | no | keep: Word +2; tell: Word −2 |
| 6 | V | a_bride_comes_to_hastinapura | draupadi | elders (+1); warn (pandava +1); everyone (−1) | skill | - | no | elders: Word +1; everyone: Word −1 |
| 6 | B | colts_for_the_race | groom | refuse (+2); buy (−3, gold −1); report (0) | play, result, medal, skill | - | no | refuse: Mercy +1; buy: Mercy −2 |
| 6 | S | measuring_the_city | quarrel | boundary (+5, forest +2); bargain (+3, forest +1, pandava +1); drive_off (−5, forest −2, pandava +1); walk_together (+6, forest +2) | result, skill, answer | - | Dharma only | boundary: Home +2, Nila +1; bargain: Home +2, Nila +1; drive_off: Home −2; walk_together: Home +2 |
| 6 | S | picket_at_the_fire | family | let_pass (+8, forest +2); the_gap (+8, forest +3); obey (−12, pandava +1, forest −3) | play, result, medal, answer | - | Dharma only | let_pass: Mercy +3, Nila +2; the_gap: Mercy +3, Nila +2; obey: Mercy −3, Nila −2 |
| 6 | B | race_of_the_new_city | report | plain_truth (+4); flatter (−6, kuru +1, gold +2) | result, answer | - | no | plain_truth: Word +2, Gold −1; flatter: Word −2, Gold +2 |
| 6 | V | the_half_kingdom | gold | to_vidura (+3); skim (−5, gold +3); leave (0) | result, medal, skill | - | no | to_vidura: Word +2, Gold −1; skim: Word −2, Gold +2 |
| 6 | S | warn_the_naga_village | headman | whole_truth (+3); only_run (0) | answer | - | Dharma only | whole_truth: Word +2 |
| 6 | S | warn_the_naga_village | secret | keep (+5, forest +2); report (−5, forest −2, pandava +1) | result, answer | ch06_picket_at_the_fire | Dharma only | keep: Word +2, Home +2, Nila +2; report: Word −2, Home −2, Nila −2 |
| 7 | S | deed_captive_kings_scout | plan | snataka (0); hills (0) | - | ch07_deed_captive_kings, ch07_prep_hill_paths, ch07_prep_snataka_garb | no | - |
| 7 | B | gifts_for_the_hall | report | tell_all (kuru +2); tell_little (+2); counsel (+4, kuru +1) | result, answer | - | no | tell_all: Banner +2; counsel: Banner +1 |
| 7 | B | prep_gate_servant | servant | bout (0); bribe (−2, gold −2); stories (0) | play, result | - | no | bribe: Home −1 |
| 7 | S | prep_snataka_garb | washer | buy_new (+2, gold −2); take_priests (−5) | result, medal | - | Dharma only | buy_new: Gold −1, Home +1; take_priests: Home −2 |
| 7 | S | prep_snataka_garb | garlands | pay (+1, gold -1.2); wedding (gold -0.4); snatch (−4) | medal | - | Dharma only | pay: Gold −1, Home +1; wedding: Gold −1; snatch: Home −2 |
| 7 | B | the_freed_kings | ring | take (gold +8); refuse (+4) | result | - | no | take: Gold +3; refuse: Gold −1 |
| 7 | B | the_old_singer | end_verse | bhishma (+1); arena (kuru +1); open (0) | medal, skill | - | no | arena: Banner +1 |
| 7 | S | the_road_to_girivraja | mercy | spare (+5); bind (+3, city +1); strike (−10); feed_village (+6) | result, answer | someone names it | Dharma only | spare: Mercy +2; bind: Mercy +2; strike: Mercy −3; feed_village: Mercy +2 |
| 7 | S | timber_for_the_hall | merchant | refuse (+4); report_him (+3, pandava +1); sell (−6, gold +3) | result | - | Dharma only | refuse: Word +2, Gold −1; report_him: Word +2, Gold −1; sell: Word −2, Gold +2 |
| 8 | S | the_abhira_wells | well | dig (+4); pay (+2, gold −2); force (−5) | play | - | Dharma only | dig: Home +2; pay: Home +1; force: Home −2 |
| 8 | S | the_elephant_king | wounded | carry (+5); water (+1); loot (−10, gold +3) | play, result, medal | - | Dharma only | carry: Mercy +2, Gold −1; water: Mercy +1; loot: Mercy −3, Gold +2 |
| 8 | B | the_kamboja_horses | trader | haggle (0); pay (0); lean (−2) | play, result, medal, skill | - | no | lean: Home −1 |
| 8 | B | the_lame_relay_horse | master | own_purse (+2, gold −3); prince (kuru −1); kanaka (−3) | result, medal | - | no | own_purse: Word +1, Gold −2; kanaka: Word −2 |
| 8 | S | the_nishada_king | plan | loud (0); quiet (0); remember (+1) | play | - | Dharma only | - |
| 8 | S | the_nishada_king | chief | forest_law (+3); sahadeva_law (+1); kill (−10) | result | - | Dharma only | forest_law: Mercy +2; sahadeva_law: Mercy +1; kill: Mercy −3 |
| 8 | S | the_treasure_home | kanaka_ask | help (−5); count (+1); warn (+3) | play, result | - | Dharma only | help: Word −2; count: Word +1; warn: Word +2, Gold −1 |
| 8 | S | the_treasure_home | gauri | give_half (+3, gold −5); give_little (+1, gold −1); keep (0) | medal | - | Dharma only | give_half: Gold −2, Home +2; give_little: Gold −1, Home +1 |
| 8 | S | the_tribute_column | oxen | pay (+3, gold −8); lend (+2, pandava +1); seize (−8, city −1); plough_first (+4, pandava +1) | result, answer | - | Dharma only | pay: Gold −2, Home +2; lend: Home +1; seize: Home −3; plough_first: Gold −1, Home +2 |
| 8 | S | the_tribute_column | fire | north (0); east (0); south (0); west (0) | answer | - | no | - |
| 8 | S | the_western_march | youth | spare (+3); bind (0); beat (−5) | result | - | Dharma only | spare: Mercy +2; beat: Mercy −2 |
| 8 | S | the_western_march | parley_oath | promise (+2); threaten (−2) | result | - | Dharma only | promise: Word +1; threaten: Word −1 |
| 8 | B | word_from_anga | report | plain_truth (+3, kuru +1); proud_telling (kuru +2); hide_it (−6) | result, answer | - | no | plain_truth: Word +2, Banner +1; proud_telling: Banner +2; hide_it: Word −2 |
| 9 | S | gates_of_the_rajasuya | quarrel | calm (+2); priests_first (+3); chedi_first (0); name_both (+3) | play, medal, skill, answer | - | Dharma only | - |
| 9 | S | gates_of_the_rajasuya | ekalavya | kings_gate (+5, forest +1); back_gate (−5, forest −1) | result, answer | - | Dharma only | kings_gate: Home +2, Nila +1; back_gate: Home −2, Nila −1 |
| 9 | B | the_crystal_floor | choice | shield_him (+3); look_down (0); laugh (−4, kuru −1) | result, answer | - | no | laugh: Banner −1 |
| 9 | B | the_crystal_floor | herd | wait (+4); through (−6) | answer | - | no | wait: Home +2; through: Home −2 |
| 9 | S | the_first_honour | captain | words (+2); threat (0) | medal, answer | - | Dharma only | words: Mercy +1 |
| 9 | S | the_first_honour | groom | stop (+6, pandava −1); look_away (−3); hold_arms (−10, pandava +1) | result, answer | - | Dharma only | stop: Mercy +2, Kshema +1; look_away: Mercy −2, Kshema −1; hold_arms: Mercy −3, Kshema −1 |
| 9 | V | the_ladies_of_chedi | lady | truth (+1); kind (0); silent (0) | medal, skill | - | no | truth: Word +1 |
| 9 | V | the_steward_of_the_sacrifice | cook | report (kuru +1); silent (−1); ask (+2) | skill | - | no | silent: Word −1; ask: Word +1 |
| 9 | B | the_tribute_count | kanaka | refuse (+3); sell (−5); false_sum (−2) | result | - | no | refuse: Word +2, Gold −1; sell: Word −2; false_sum: Word −1 |
| 9 | B | the_tribute_count | report | truth (+3); soothe (+2, kuru +1); feed_it (−6, kuru +1) | result, answer | - | no | truth: Word +2; soothe: Word +1, Banner +1; feed_it: Word −2, Banner +1 |
| 9 | V | whispers_in_the_camps | guard | comb_box (0); charm (0) | skill, answer | - | no | - |
| 9 | V | whispers_in_the_camps | ask | gossip (0); leave_it (0) | medal, answer | - | no | - |
| 9 | V | whispers_in_the_camps | report | all (0); enough (0) | skill, answer | - | no | - |
| 10 | B | cushions_for_the_new_hall | weaver | own_coin (+2, gold −2); steward (0); order (−2) | medal, skill | - | no | own_coin: Gold −1, Home +1; order: Home −1 |
| 10 | S | the_doorkeeper | door | bar (+8, kuru −2, pandava +1); aside (−2) | play, result, answer | someone names it | Dharma only | bar: Mercy +3; aside: Mercy −1 |
| 10 | S | the_doorkeeper | runner | let_go (+3, kuru −1); hold (kuru +1) | play, answer | - | Dharma only | let_go: Mercy +2, Banner +1; hold: Banner −1 |
| 10 | V | the_eve_of_the_game | report | keep_silent (kuru +1); warn_queen (+3) | play, result, answer | - | no | keep_silent: Banner +1; warn_queen: Word +2 |
| 10 | S | the_invitation | fire | no (0); yes (0); go_not_play (0) | answer | - | no | - |
| 10 | V | the_pale_prince | carpenter | admire (0); ask_when (0); slow_him (+2) | skill | - | no | - |
| 10 | V | the_pale_prince | vidura | comfort (0); the_nuts (0) | skill | - | no | - |
| 10 | S | the_road_to_exile | stone | stop_him (+3); let_him (−2) | play, medal, answer | - | Dharma only | stop_him: Mercy +2; let_him: Mercy −1 |
| 10 | S | the_road_to_exile | choice | pandava (+5, pandava +3, kuru −2); kaurava (kuru +3, pandava −2, gold +20) | play, result, answer | 42 missions; letters or streets | yes | the side of the war |
| 10 | B | the_second_summons | share | take (−8, gold +15); refuse (+5) | result, answer | - | no | take: Gold +3; refuse: Gold −1 |
| 11 | B | karnas_conquest | terms | all (−3, gold +10); fair (+1, gold +4); seed (+3, gold +2) | result, medal | - | no | all: Gold +3, Home −2; fair: Gold +2, Home +1; seed: Gold +2, Home +2 |
| 11 | S | kirmiras_road_p | fleeing | bind_arm (+4, forest +1); let_go (+1); finish (−8, forest −2) | result | - | Dharma only | bind_arm: Mercy +2; let_go: Mercy +1; finish: Mercy −3 |
| 11 | S | shadow_on_the_forest_road_k | guest | share (+3); share_tell (+5); chase (−4) | medal | - | Dharma only | share: Home +2; share_tell: Home +2; chase: Home −2 |
| 11 | S | shadow_on_the_forest_road_k | clansman | let_pass (+3, forest +1); take_him (−3, kuru +1, forest −2) | - | - | Dharma only | let_pass: Mercy +2; take_him: Mercy −2, Banner +1 |
| 11 | S | shadow_on_the_forest_road_k | report | truth (+3); please (−5, kuru +1, gold +3); facts (0) | result, skill | - | Dharma only | truth: Word +2, Gold −1; please: Word −2, Gold +2, Banner +1 |
| 11 | B | the_armour_and_the_earrings | knife | turn_crowd (+2); cloth (+2); stop (0) | result, skill | - | no | - |
| 11 | B | the_cattle_expedition | boys | race (0); no (0) | play | - | no | - |
| 11 | B | the_cattle_expedition | ask | kneel (+4); proud (0); women (+2) | result | - | no | kneel: Word +2; women: Word +1 |
| 11 | V | the_golden_plough | boy | tell (+1); share (−8, gold +6); put_back (+3, gold −1) | result, medal | - | no | tell: Home +1; share: Gold +2, Home −3; put_back: Gold −1, Home +2 |
| 11 | V | the_golden_plough | vidura | honest (0); the_boy (+1); lie (−2) | - | - | no | the_boy: Word +1; lie: Word −1 |
| 11 | V | the_kings_regret | bhanu | trust (0); pay (gold −2); threat (−2) | result, medal, skill | - | no | trust: Three +1; pay: Gold −1; threat: Three −2 |
| 11 | S | the_sindhu_kings_raid | k_choice | tell_priest (+8, kuru −1); stand_aside (−3); hold_horses (−10, kuru +1) | play, result | - | Dharma only | tell_priest: Mercy +3, Banner −1; stand_aside: Mercy −2; hold_horses: Mercy −3, Banner +1 |
| 11 | V | the_womens_carts | women | truth (+2); friends (0); nothing (0) | medal, skill | - | no | truth: Word +1 |
| 12 | S | deed_herds_of_matsya | k_whisper | sent (−3, kuru +1); ranks (+4) | play, medal | - | Dharma only | sent: Word −2, Banner +1; ranks: Word +2 |
| 12 | S | deed_herds_scout | k_runner | warn (−4, kuru +1); silent (+3) | result | ch12_deed_herds_of_matsya | Dharma only | warn: Home −2, Banner +1; silent: Home +2 |
| 12 | S | deed_herds_scout | plan | pursuit (0); stampede (0) | - | ch12_deed_herds_of_matsya, ch12_prep_chariot_wheels, ch12_prep_drums_and_torches | no | - |
| 12 | S | prep_chariot_wheels | k_count | tell (−3, kuru +1); keep (+2) | - | ch12_deed_herds_of_matsya | Dharma only | tell: Word −2, Banner +1; keep: Word +1 |
| 12 | S | prep_drums_and_torches | cowherds | wrestle (0); speak (0); pay (0) | play, result, medal, skill | - | no | - |
| 12 | S | prep_drums_and_torches | k_drums | tell (−4, kuru +1); lie (+2) | - | ch12_deed_herds_of_matsya | Dharma only | tell: Word −2, Banner +1; lie: Word +1 |
| 12 | V | prep_the_stable_gate | keys | queen (0); trade (0); lift (0) | play, medal, skill | - | no | - |
| 12 | V | the_blood_on_the_dice | door | queen (0); truth (+2) | skill | - | no | truth: Word +1 |
| 12 | V | the_blood_on_the_dice | kanaka | lead_out (0); watch (0) | play, medal | - | no | - |
| 12 | V | the_blood_on_the_dice | choice | stay (pandava +1); return (kuru +1) | result | - | no | - |
| 12 | B | the_cattle_raid | after | loyal (0); honest (+2); silent (0) | - | ch12_the_northern_raid | no | honest: Word +1 |
| 12 | S | the_festival_of_brahma | p_loud | laugh (gold −1); calm (+1); threat (−3) | result, medal, skill | - | Dharma only | calm: Word +1; threat: Word −2 |
| 12 | S | the_festival_of_brahma | k_report | name_him (−5, kuru +1); a_cook (+2); nothing (+4, kuru −1) | result | - | Dharma only | name_him: Word −2, Banner +1; a_cook: Word +1; nothing: Word +2, Banner −1 |
| 12 | V | the_new_sairandhri | malini | sister (+3); bow (0) | medal | - | no | sister: Home +2 |
| 12 | V | the_new_sairandhri | kanaka | east (0); dice (0); say_nothing (0) | result, medal, skill | - | no | - |
| 12 | S | the_night_watch | resist | block (+5); wake (+3); aside (−4) | play, medal | - | Dharma only | block: Mercy +2; wake: Mercy +2; aside: Mercy −2 |
| 12 | S | the_night_watch | p_question | gandharva (+2); dark (0) | result | - | Dharma only | gandharva: Word +1 |
| 12 | S | the_night_watch | k_ford | confirm (−5, kuru +2); gandharva (+2) | result | - | Dharma only | confirm: Word −2, Banner +2; gandharva: Word +1 |
| 12 | V | the_queens_brother | ask | gandharvas (0); nobody (+1); queen (0) | medal, skill | - | no | nobody: Word +1 |
| 12 | B | the_spies_return | boy | take (−2); let_go (+1); ride_home (+3, gold −2) | result, medal | - | no | take: Mercy −1; let_go: Mercy +1; ride_home: Mercy +2 |
| 12 | B | the_spies_return | asked | ready (kuru +1); doubt (+1) | - | - | no | ready: Banner +1; doubt: Word +1 |
| 12 | V | thirteen_days | queen | plain (+1); calm (0); fear (0) | medal, skill | - | no | plain: Word +1 |
| 12 | V | wine_from_kichakas_house | offer | go_instead (+3); speak_up (+4, matsya −1); silent (0) | result, medal, skill | - | no | go_instead: Mercy +2; speak_up: Mercy +2 |
| 13 | S | deed_envoys_road | kanaka | to_vidura (+3, kuru +1); let_go (0); beat (−5) | skill | - | Dharma only | to_vidura: Mercy +2; beat: Mercy −2 |
| 13 | S | deed_envoys_road_scout | plan | kings_road (0); hidden_road (0) | - | ch13_deed_envoys_road | no | - |
| 13 | V | kuntis_message | question | ask (0); why (0) | skill | - | no | - |
| 13 | V | kuntis_message | adhiratha | flowers (0); coin (−1, gold −1); truth (+3) | result, medal, skill | - | no | coin: Word −1; truth: Word +2 |
| 13 | V | kuntis_message | steps | go (0); wait_top (+1) | - | - | no | wait_top: Home +1 |
| 13 | S | prep_check_fords | watcher | bind (0); lie (gold −1); free (+2) | result, skill | - | Dharma only | free: Mercy +1 |
| 13 | S | prep_escort_riders | pick | fast (0); honest (+1); trap (0) | result, medal, skill | - | Dharma only | honest: Word +1 |
| 13 | B | prep_fresh_horses | choice | tell_karna (0); tell_dridha (+2, city +1); bury (0) | - | - | no | tell_karna: Ashu −1; tell_dridha: Word +1; bury: Ashu +1 |
| 13 | S | sanjayas_embassy_k | dridha | yes (+3); ask_leave (kuru +1) | - | ch13_deed_envoys_road_scout | Dharma only | yes: Home +2; ask_leave: Banner +1 |
| 13 | S | sanjayas_embassy_p | kanaka | refuse (+3); report (+2, pandava +1); sell (−5, gold +10) | result, skill | - | Dharma only | refuse: Word +2, Gold −1; report: Word +1; sell: Word −2, Gold +3 |
| 13 | S | sanjayas_embassy_p | farewell | alive (0); leave (+1); nothing (0) | - | - | Dharma only | leave: Home +1 |
| 13 | S | the_camp_ditches_k | bhanu | pride (0); truth (+1); cold (0) | skill, answer | - | Dharma only | truth: Word +1, Three +1; cold: Three −1 |
| 13 | S | the_camp_ditches_p | water | turns (+2); rank (panchala +1, matsya −1); joke (0) | skill | - | Dharma only | - |
| 13 | S | the_camp_ditches_p | uluka_you | calm (+2); silent (0); threat (−2) | medal, skill | - | Dharma only | calm: Mercy +1; threat: Mercy −1 |
| 13 | S | the_camp_ditches_p | boy | captive (pandava +1); send_home (+3, pandava −1) | result, medal | - | Dharma only | send_home: Mercy +2 |
| 13 | S | the_envoys_road_k | ferry | honest (+2); pay (gold −1); threat (−5, pandava −1) | skill | ch13_sanjayas_embassy_k | Dharma only | honest: Home +1; threat: Home −2 |
| 13 | S | the_envoys_road_k | jeers | calm (+2); proud (kuru +1); silent (0) | skill | ch13_sanjayas_embassy_k | Dharma only | proud: Banner +1 |
| 13 | B | the_mother_at_the_river | drive | silent (0); ask (0) | result, answer | - | no | - |
| 13 | B | the_mother_at_the_river | lady | let_pass (0); ask_first (0) | skill, answer | - | no | - |
| 13 | V | the_plot_in_the_hall | satyaki | all (0); names (0) | medal, answer | - | no | - |
| 13 | V | the_plot_in_the_hall | question | truth (+3); half (0) | result, skill, answer | - | no | truth: Word +2 |
| 13 | B | the_two_guests_at_dwaraka | ashu | refuse (+3); warn (+5, pandava +1); cut (−10, gold +4) | result, medal | - | no | refuse: Mercy +2, Gold −1, Ashu +1; warn: Mercy +2, Gold −1; cut: Mercy −3, Gold +2, Ashu −2 |
| 13 | B | the_two_guests_at_dwaraka | karna | truth (0); comfort (kuru +1); daruka (0) | skill | - | no | comfort: Banner +1 |
| 13 | V | the_wedding_at_upaplavya | bride | honest (+1); comfort (0) | skill | - | no | honest: Word +1 |
| 14 | V | linen_for_the_field | weaver | no_side (+2); double (gold −2); order (−2) | skill | - | no | no_side: Home +1; double: Gold −1; order: Home −1 |
| 14 | S | the_eighth_day_k | dusk | help (+3); point (+1); turn_away (0) | medal, skill | - | Dharma only | help: Mercy +2; point: Mercy +1 |
| 14 | S | the_eighth_day_p | dusk | help (+3); point (+1); turn_away (0) | medal, skill | - | Dharma only | help: Mercy +2; point: Mercy +1 |
| 14 | S | the_first_morning_k | yuyutsu_k | let_go (+2); curse (kuru +1); salute (+1, kuru −1) | - | - | Dharma only | let_go: Mercy +1; curse: Banner +1; salute: Mercy +1, Banner −1 |
| 14 | S | the_first_morning_k | roll | search (+2); rite (0) | medal | - | Dharma only | search: Mercy +1 |
| 14 | S | the_first_morning_k | pressure | to_banner (0); to_line (0) | play | - | no | - |
| 14 | S | the_first_morning_p | hold_men | hold (+2); pray (+1) | skill | - | Dharma only | - |
| 14 | S | the_first_morning_p | roll | search (+2); rite (0) | medal | - | Dharma only | search: Mercy +1 |
| 14 | S | the_first_morning_p | pressure | to_dhruva (0); to_prong (0) | play | - | no | - |
| 14 | S | the_grandsires_secret_k | choice | keep (+4); report (−2, kuru +1) | medal, answer | - | Dharma only | report: Banner +1 |
| 14 | S | the_grandsires_secret_k | leave | bow (+2); earth (+1); go (0) | medal | - | Dharma only | bow: Word +1; earth: Word +1 |
| 14 | S | the_grandsires_secret_p | leave | bow (+2); earth (+1); go (0) | medal | - | Dharma only | bow: Word +1; earth: Word +1 |
| 14 | V | the_healers_for_the_grandsire | gold | pay (+1); skim (−8, gold +6); to_tents (+3) | result, medal, skill | - | no | pay: Mercy +1; skim: Mercy −3, Gold +2; to_tents: Mercy +2, Gold −1 |
| 14 | B | the_idle_chariot | wounded | water (+1); strip (−8, gold +8); carry (+4) | result, medal | - | no | water: Mercy +1; strip: Mercy −3, Gold +3; carry: Mercy +2, Gold −1 |
| 14 | B | the_kalinga_day | report | all (0); comfort (0); driver (0) | skill, answer | - | no | - |
| 14 | V | the_news_at_night | maids | work (0); pray (+2); hush (0) | medal, skill | - | no | pray: Home +1 |
| 14 | V | the_news_at_night | queen_choice | self (+1); sharada (0) | answer | - | no | self: Word +1 |
| 14 | S | side_re_deserter | found | hide (+4); persuade (+3); hand_in (−2); look_away (+1) | play, result, medal, skill | side_w_two_bowls | Dharma only | hide: Mercy +2; persuade: Mercy +2; hand_in: Mercy −1; look_away: Mercy +1 |
| 14 | S | side_re_supper_for_the_wrong_side | boy | eat (+2); carry (+2); send (−2) | play, result, medal | - | Dharma only | eat: Home +1; carry: Home +1; send: Home −1 |
| 15 | V | a_draught_for_the_king | king | sanjaya (0); lions (0); truth (+2) | medal, skill | - | no | truth: Word +1 |
| 15 | S | ashvatthama_is_dead_k | narayana | hold (+5, kuru −1); charge (−10, kuru +1) | result, medal | - | Dharma only | hold: Mercy +2, Banner −1; charge: Mercy −3, Banner +1 |
| 15 | S | ashvatthama_is_dead_p | cry | shout (−5, pandava +1); whole (+3, pandava −1); silent (+1) | result, medal | - | Dharma only | shout: Word −2, Banner +1; whole: Word +2, Banner −1; silent: Word +1 |
| 15 | B | karna_takes_the_field | driver | carry (+5); leave (+1); spoil (−10, gold +6); carry_both (+6) | play, result, medal, skill, answer | someone names it | no | carry: Mercy +2, Gold −1; leave: Mercy +1; spoil: Mercy −3, Gold +2; carry_both: Mercy +2, Gold −1 |
| 15 | S | outside_the_wheel_k | ring | refuse (+5, kuru −1); call (+3); hold (−5, kuru +1) | result, medal, skill | - | Dharma only | refuse: Mercy +2, Banner −1, Kshema +1; call: Mercy +2, Kshema +1; hold: Mercy −2, Banner +1, Kshema −1 |
| 15 | S | outside_the_wheel_k | jeer | guard (+5); words (+1); ignore (−5) | medal, skill | - | Dharma only | guard: Mercy +2; words: Mercy +1; ignore: Mercy −2 |
| 15 | S | outside_the_wheel_p | jeer | silent (+3); words (+1); strike (−8) | result, medal, skill | - | Dharma only | silent: Mercy +2; words: Mercy +1; strike: Mercy −3 |
| 15 | S | the_elephant_screen_k | mercy | lift (+3); bind (+2, kuru +1); kill (−10) | result, medal, skill | - | Dharma only | lift: Mercy +2, Kshema +1; bind: Mercy +1, Banner +1, Kshema +1; kill: Mercy −3, Kshema −1 |
| 15 | S | the_elephant_screen_p | mercy | spare (+3); bind (+2, pandava +1); kill (−10) | result, medal | - | Dharma only | spare: Mercy +2, Kshema +1; bind: Mercy +1, Banner +1, Kshema +1; kill: Mercy −3, Kshema −1 |
| 15 | B | the_horse_lines_at_night | stray | treat (+3); keep (kuru +1); cooks (−3) | medal | - | no | treat: Mercy +2; cooks: Mercy −2 |
| 15 | B | the_night_of_torches | after | army (0); arjuna (0); silent (0) | result, skill, answer | - | no | - |
| 15 | V | word_for_the_house_of_vidura | widow | kind (+2); truth (+1); hush (0) | - | - | no | kind: Word +1; truth: Word +1 |
| 15 | V | word_for_the_house_of_vidura | kunti | all (+2); soft (−2) | result, skill, answer | - | no | all: Word +1; soft: Word −1 |
| 16 | V | kripas_counsel | queen | all (+1); fight (0); spare (0) | medal, skill | - | no | all: Word +1 |
| 16 | B | shalya_takes_the_reins | shalya | respect (+2); sharp (0); silent (0) | result, skill, answer | - | no | - |
| 16 | S | the_arrow_carrier_k | gossip | calm (+2); block (0); insult (−3) | result, medal, skill | - | Dharma only | calm: Word +1; insult: Word −2 |
| 16 | S | the_arrow_carrier_p | gossip | deny (+3); silent (+1); tell (−8, pandava −1) | result, medal, skill | - | Dharma only | deny: Word +2; silent: Word +1; tell: Word −3 |
| 16 | V | the_road_of_the_women | yuyutsu | reason (0); queen (0); bribe (−2) | medal, skill, answer | - | no | - |
| 16 | V | the_road_of_the_women | deserters | shame (+3); food (+2); forest (0); name_villages (+4) | play, result, skill | - | no | shame: Mercy +2, Home +2; food: Mercy +1, Home +1; name_villages: Mercy +2, Home +2 |
| 16 | S | the_search_at_the_lake_k | hunters | let_go (+3, kuru −1); catch (+1); kill (−15) | medal, skill | - | Dharma only | let_go: Mercy +2; catch: Mercy +1; kill: Mercy −3 |
| 16 | S | the_search_at_the_lake_k | kshema | go (0); stay (0) | result | letters or streets | no | go: Kshema +1 |
| 16 | S | the_search_at_the_lake_p | hunters | pay (+2, gold −5); promise (0); threaten (−5) | medal, skill | - | Dharma only | pay: Gold −2, Home +1; threaten: Home −2 |
| 16 | S | the_search_at_the_lake_p | jeer | stop (+5); ignore (0); join (−8) | medal | - | Dharma only | stop: Mercy +2; join: Mercy −3 |
| 16 | S | the_search_at_the_lake_p | kshema | go (0); stay (0) | result | letters or streets | no | go: Kshema +1 |
| 16 | B | the_sunken_wheel | secret | keep (+5); tell (−10) | result, medal, answer | - | no | keep: Word +2; tell: Word −3 |
| 16 | V | water_for_the_womens_tents | widow | let_go (+2); stay (0); ask_queen (0) | medal, skill | - | no | let_go: Home +1 |
| 17 | S | deed_night_raid | post | p_gate (0); p_lines (0); k_gate (0); k_ditch (0) | - | letters or streets | no | - |
| 17 | S | deed_night_raid | p_prisoner | protect (+10, pandava −1); stand_by (−8); strike (−25); give_water (+12, pandava −1) | result, answer | ch18_the_caravan_from_dwaraka; someone names it; letters or streets | yes | protect: Mercy +4; stand_by: Mercy −3; strike: Mercy −6; give_water: Mercy +4 |
| 17 | S | deed_night_raid | k_gate | refuse (+10, kuru −2); stand_by (−8); strike (−25); shield_him (+12, kuru −2) | result, answer | ch18_the_caravan_from_dwaraka; someone names it; letters or streets | yes | refuse: Mercy +4; stand_by: Mercy −3; strike: Mercy −6; shield_him: Mercy +4 |
| 17 | S | deed_night_raid | k_ditch | let_go (+10); turn_back (−15); strike (−25) | result, answer | ch18_the_caravan_from_dwaraka; someone names it; letters or streets | yes | let_go: Mercy +4; turn_back: Mercy −3; strike: Mercy −6 |
| 17 | S | deed_night_raid | k_staked | pull (+8); stand (−15) | result, skill, answer | ch18_the_caravan_from_dwaraka; someone names it; letters or streets | yes | pull: Mercy +4; stand: Mercy −3 |
| 17 | S | deed_night_raid_scout | k_report | tell (−3, kuru +1); keep (+3) | answer | - | Dharma only | tell: Word −2, Banner −1; keep: Word +2 |
| 17 | V | fuel_for_the_pyres | widow | search (+2); name (+1); plain (0) | medal, skill | - | no | search: Home +1; name: Home +1 |
| 17 | S | prep_the_ditch_gap | looter | feed (+3); chase (0) | - | - | Dharma only | feed: Home +2 |
| 17 | S | prep_the_ditch_gap | k_stakes | stake (−6, kuru +1); leave (+4) | result, answer | ch17_deed_night_raid | Dharma only | stake: Mercy −2, Banner +1; leave: Mercy +2 |
| 17 | S | prep_the_sleeping_watch | k_conch | kill (−20); bind (0); wake (+5) | play, skill, answer | - | Dharma only | kill: Mercy −3; wake: Mercy +2 |
| 17 | S | the_blind_kings_road_k | spear | lay_down (+2, pandava +2); keep (kuru +2) | answer | - | Dharma only | - |
| 17 | V | the_guest_by_night | gate | vidura (0); truth (0) | skill, answer | - | no | - |
| 17 | V | the_guest_by_night | vidura | all (+2); spare (0) | - | - | no | all: Word +1 |
| 17 | S | the_jewel_p | road | worse (0); kill (0); enough (+2) | - | - | Dharma only | enough: Mercy +1 |
| 17 | B | the_owl_and_the_crows | speak | speak (+3); silent (0) | skill, answer | - | no | speak: Word +2 |
| 17 | B | the_owl_and_the_crows | runner | hide (+8); call (−12); away (0) | result, skill, answer | - | no | hide: Mercy +3; call: Mercy −3 |
| 17 | V | the_women_on_the_field | looter | food (+3); guards (−2); let_go (0) | skill | - | no | food: Home +2; guards: Home −1 |
| 17 | B | water_for_karna | brother | truth (+3); secret (kuru +1) | skill, answer | - | no | truth: Word +2; secret: Banner +1 |
| 18 | V | a_month_by_the_ganga | gandhari | little (+1); forest (0); king (0) | skill | - | no | little: Word +1 |
| 18 | S | the_caravan_from_dwaraka | chase | chase (0); hold (0) | answer | - | no | - |
| 18 | S | the_caravan_from_dwaraka | three | school (0); home (0); road (0) | result | letters or streets | yes | picks among open doors only |
| 18 | V | the_forest_fire | tell | exact (+3); soft (−3) | skill, answer | - | no | exact: Word +2; soft: Word −2 |
| 18 | V | the_old_kings_gifts | bhima | saw (0); silent (0); mother (+3) | medal, skill | - | no | mother: Word +2 |
| 18 | V | the_old_kings_gifts | gifts | list (0); widows (+2); pocket (−8, gold +5) | result, medal | - | no | widows: Home +1; pocket: Gold +2, Home −3 |
| 18 | V | the_old_kings_vow | queen | rite (+1); stay (0); follow (kuru +1) | skill | - | no | follow: Banner +1 |
| 18 | B | the_son_at_manipura | song | son (0); mothers (0); karna (+1) | - | - | no | karna: Word +1 |
| 18 | B | the_song_for_karna | song | gift (+2); vow (0); victory (pandava +1) | medal, skill | - | no | gift: Word +1 |
| 18 | S | the_turning_of_the_sun | offer | keep (0); give (+8, kuru +1) | result, answer | - | Dharma only | give: Gold −1, Home +3 |
| 18 | S | the_white_horse | village | pay (+3, gold −3); explain (0); force (−5) | skill, answer | - | Dharma only | pay: Gold −2, Home +2; force: Home −2 |
| 18 | S | the_white_horse | wounded | free (+3); captive (0) | - | - | Dharma only | free: Mercy +2 |
| 18 | S | side_re_deer_on_the_field | boy | barley (+3); goat (+4, gold −2); shoot (0) | play, result, medal | - | Dharma only | barley: Home +2; goat: Home +2 |
| 18 | S | side_re_eyes_of_the_road | river | truth (0); soft (0) | result, medal | - | no | - |
| 18 | S | side_re_eyes_of_the_road | arena | truth (+1); soft (0) | result, medal | - | Dharma only | truth: Word +1 |
| 18 | S | side_re_eyes_of_the_road | door | tell (+2); hand (+2) | medal | - | no | - |
