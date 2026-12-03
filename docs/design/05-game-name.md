# 05 · The game's name: 25 ideas, conflict checks, and our choice

**Game:** Maharathi — Path of Dharma (working title)
**Topic:** find a unique, strong name that is easy to say in India and in the rest of the world,
is tied to the Mahabharata (or to dharma, war or destiny), and is not already used by a released
or announced game, a film, or a big brand.

**Files that go with this document:**

| file | what it is |
|---|---|
| [`design/gen_boards.py`](../../design/gen_boards.py) | the 18 chapters, organisations, jobs and the warrior grades (rathi, atirathi, maharathi). The name must fit them. |
| [`docs/research/story.txt`](../research/story.txt) | our story notes |
| [`README.md`](../../README.md) | uses the working title today |

## How to read this document

| tag | meaning |
|---|---|
| **[EPIC]** | from the Mahabharata or Vedic texts (through our notes or the sources at the end) |
| **[FACT]** | found with a web search; the link is in "Sources" |
| **[GUESS]** | a reasonable guess, not proven |
| **[DESIGN]** | our own decision or opinion for the game |

**A note on the checks.** A web search can show that a name **is** taken. It cannot prove that a
name is **free**. "Nothing found" only means low risk. Before we announce the name, a trademark
lawyer must search the official registers (see Part E). Some pages could not be opened from this
session: en.wikipedia.org, wisdomlib.org, sacred-texts.com and itch.io pages (blocked by the
network). For those only the search-result text was used.

---

## Summary (read this first)

| | |
|---|---|
| **Our choice** [DESIGN] | **RATHAYUGA — Rise of a Maharathi** |
| Say it | **RUTH-uh-YOO-gah** (Hindi: रथयुग, "rath-yug") |
| Meaning | *ratha* = war chariot, *yuga* = age. **"The Age of Chariots."** |
| Why | Easy to say, sounds big ("Age of ..."), tied to the chariot warriors of the epic and to the end of an age. No game, film or brand with this name was found. |
| Backup 1 | **GANDIVA** (Arjuna's bow) |
| Backup 2 | keep **MAHARATHI** as the main word, but it has a 2008 Hindi film and a small game page with the same name |
| Working title | "Maharathi — Path of Dharma": **medium risk**. Keep "Maharathi" as the subtitle and the top rank in the game, not as the main brand. |
| Names to avoid | Dharmayuddha, Kurukshetra, Astra, Kaliyuga, Chakravyuh, Hastinapur, Bharat/Bhaarat — all already used by games (Part B). |

---

# Part A — 25 name ideas

Scores are our opinion [DESIGN], 1 (bad) to 5 (good):
**Say** = easy to say for a player in India *and* abroad. **Strong** = sounds like a big action game.
**Link** = how close it is to the Mahabharata, dharma, war or destiny.

| # | name | Devanagari | say it | meaning | where it comes from | Say | Strong | Link |
|---|---|---|---|---|---|---|---|---|
| 1 | **Maharathi** | महारथी | muh-haa-RUH-thee | "great chariot-warrior", the top warrior grade | [EPIC] Udyoga Parva grades rathi, atirathi, maharathi (our `gen_boards.py`) | 4 | 5 | 5 |
| 2 | Kurukshetra | कुरुक्षेत्र | koo-roo-SHAY-tra | "field of the Kurus", the battlefield | [EPIC] | 3 | 5 | 5 |
| 3 | Dharmayuddha | धर्मयुद्ध | dhur-ma-YOOD-dha | "righteous war" | [EPIC] the rules of fair war | 3 | 5 | 5 |
| 4 | Dharmakshetra | धर्मक्षेत्र | dhur-ma-SHAY-tra | "field of dharma" | [EPIC] first words of the Bhagavad Gita | 2 | 4 | 5 |
| 5 | Astra | अस्त्र | US-tra | divine weapon called up by a spell | [EPIC] | 5 | 4 | 4 |
| 6 | **Gandiva** | गाण्डीव | gaan-DEE-va | Arjuna's bow | [EPIC] [FACT] the bow made by Brahma | 5 | 5 | 5 |
| 7 | **Akshauhini** | अक्षौहिणी | uk-SHOW-hi-nee | the largest army unit; 18 of them fought the war | [EPIC] [FACT] 21,870 chariots, 21,870 elephants, 65,610 horses, 109,350 foot soldiers | 2 | 4 | 5 |
| 8 | **Ranakshetra** | रणक्षेत्र | run-uk-SHAY-tra | "battlefield" (general word) | Sanskrit / Hindi word | 2 | 4 | 3 |
| 9 | **Shankhnaad** | शंखनाद | shunkh-NAAD | "the blast of the conch", the call that starts a battle | [EPIC] the heroes blow their conches before the war (Gita, chapter 1) | 3 | 4 | 4 |
| 10 | Chakravyuh | चक्रव्यूह | chuck-ra-VYOOH | the wheel-shaped battle formation | [EPIC] the death of Abhimanyu | 3 | 4 | 5 |
| 11 | Vyuha | व्यूह | VYOO-ha | battle formation | [EPIC] | 3 | 3 | 4 |
| 12 | Kaliyuga | कलियुग | KUH-lee-yoo-ga | the dark age that starts after the war | [EPIC] tradition | 4 | 4 | 4 |
| 13 | Jaya | जय | JUH-ya | "victory"; the old name of the epic | [EPIC] | 5 | 3 | 4 |
| 14 | Hastinapura | हस्तिनापुर | hus-tee-NAA-poor | the Kuru capital (our first city) | [EPIC] [FACT] real town today | 3 | 3 | 5 |
| 15 | Kuru | कुरु | KOO-roo | the clan and its kingdom | [EPIC] | 5 | 2 | 4 |
| 16 | **Kurujangala** | कुरुजाङ्गल | koo-roo-JAAN-ga-la | the Kuru heartland | [EPIC] | 2 | 3 | 4 |
| 17 | Aryavarta | आर्यावर्त | aar-ya-VUR-ta | "land of the Aryas" | later texts; today a political word [GUESS: risky] | 3 | 3 | 2 |
| 18 | **Sarathi** | सारथि | SAA-ra-thee | charioteer (Krishna drives Arjuna) | [EPIC] | 5 | 3 | 4 |
| 19 | **Rathayuga** | रथयुग | RUTH-uh-YOO-gah | "the Age of Chariots" | **our new word** [DESIGN]; *ratha* = chariot, *yuga* = age [FACT] | 4 | 5 | 4 |
| 20 | **Dhanurveda** | धनुर्वेद | dhuh-noor-VAY-da | "the science of the bow" (martial arts) | later texts | 3 | 3 | 3 |
| 21 | **Yuganta** | युगान्त | yoo-GAAN-ta | "the end of an age" | [EPIC] idea; also a famous book (Part B) | 4 | 4 | 5 |
| 22 | Panchajanya | पाञ्चजन्य | paan-cha-JUN-ya | Krishna's conch | [EPIC] | 2 | 3 | 4 |
| 23 | Kshatriya | क्षत्रिय | KSHUT-ree-ya | the warrior class | [EPIC]; a caste word today [GUESS: sensitive] | 2 | 4 | 3 |
| 24 | Eighteen Days | — | — | the war lasts 18 days | [EPIC] | 5 | 3 | 4 |
| 25 | Niyati | नियति | ni-YUH-tee | "destiny, fate" | Sanskrit / Hindi word; also a common girl's name | 4 | 2 | 2 |

The **bold** names had the best scores before the conflict checks and go to Part C, together with
the working title.

---

# Part B — Names that are already taken (quick checks)

All of this is **[FACT]** from the searches; the links are in "Sources".

| name | what we searched | what we found | result |
|---|---|---|---|
| **Dharmayuddha** | "Dharmayuddha The Righteous War Steam" | *Dharmayuddha – The Righteous War*: an **open-world action RPG set during the Mahabharata**, "coming soon" on Steam (app 3029220), with "100+ divine Astras". This is our closest competitor. | **taken. Avoid also "Astra" as a main word.** |
| Kurukshetra | "Kurukshetra game Steam" | *Kurukshetra: Ascension*, card game on PC, Android and iOS (Steam 2022, more than 1 million players). A Kannada film *Kurukshetra* (2019). Board game *Ranbhoomi Kurukshetra*. An itch.io strategy game *Kurukshetra*. | taken |
| Astra | "Astra video game title Steam" | *ASTRA: Knights of Veda* (Steam 2484250), *Astra: Fading Stars* (Steam 1666490), and Dharmayuddha's "Astras" | taken |
| Kaliyuga | "Kaliyuga OR Kali Yuga video game Steam" | ***Raji: Kaliyuga***, the announced sequel to *Raji: An Ancient Epic* (Steam 4096880, coming soon) | taken |
| Raji | "Raji: An Ancient Epic" | released 2020 on Switch, PC, PS4, Xbox One; later PS5 and mobile | taken (named in the task) |
| Chakravyuh | "Chakravyuh video game mobile Steam" | an Abhimanyu boss-duel game on Steam (planned 2027) and older itch.io games | taken |
| Vyuha | "Vyuha game Steam OR app OR film" | a Windows game *Vyuha* on itch.io | taken (small) |
| Hastinapura | "Hastinapur OR Hastinapura video game" | *Legends of Hastinapur* (PC MMORPG) and *Throne of Hastinapur* (board game) | taken |
| Kuru | "Kuru video game Steam" | *Jewel of Kuru* (Steam 1370310) | taken (part of a title) |
| Dharmakshetra | "Dharmakshetra TV series OR game" | TV series (EPIC Channel 2014–15, now on Netflix and Prime Video) | taken |
| Jaya | "Jaya Mahabharata game" | no game, but Devdutt Pattanaik's well-known book *Jaya* (a retelling of the Mahabharata) and a very common name | weak, not unique |
| Eighteen Days | "18 Days Mahabharata Grant Morrison" | *18 Days*, Grant Morrison's Mahabharata comic and YouTube series (2010–2013) | taken |
| Panchajanya | "Panchjanya magazine" | *Panchjanya*, a weekly Hindi political magazine | taken, political |
| Kshatriya | "Kshatriya 1993 film" | Hindi film *Kshatriya* (1993) | taken; also a caste word |
| Aryavarta / Bharat | "Aryavarta video game OR film" | no "Aryavarta" game found, but *The Age of Bhaarat* (Tara Gaming, announced 2025, US trademark filed) was earlier called "Bharatvarsha / The Age of Bharat" | avoid: too close, and political |
| Other Mahabharata games seen | — | *Tales of the Mahabharata* (Steam 867920), *Legend of Abhimanyu* (iOS 2017), *Virbhumi* (iOS card game), *Mahabharat* games on itch.io, *Board Game Mahabharat* (Android) | so "Mahabharat" in the title is not unique |

---

# Part C — Conflict checks for the best 10 (and the working title)

Risk: **low** = nothing found in games, films or big brands. **medium** = a small or old work in
another field has the same word. **high** = a game, a big brand, or a famous work in our field.

| # | name | what we searched (web) | what we found [FACT] | risk |
|---|---|---|---|---|
| 1 | **Rathayuga** | `"Rathayuga" OR "Ratha Yuga"`, `"Rathyug" OR "Rath Yug" OR "Rathayug"`, `"Age of Chariots" game` | No use of the word at all. Only the separate words *ratha* (chariot, Ratha Yatra) and *yuga* (age). The English meaning "Age of Chariots" is only a fan mod for *Rise of Nations*. A big crypto brand **Yuga Labs** (Bored Ape) makes games, but its name is not "Rathayuga". | **low** |
| 2 | **Gandiva** | `"Gandiva" game OR film OR brand`, `"Gandiva" video game Arjuna bow mobile app`, `GANDIVA trademark justia OR uspto`, `Apache Arrow Gandiva` | A free iPhone/iPad **helper app called "Gandiva"** for the board game *Gandhi* (software, not a game). **Apache Arrow Gandiva**, a data-software part. A US trademark GANDIVA (software, 2001) was **cancelled in 2009**. A Telugu film *Gandeevadhari Arjuna* (2023) uses a longer word. No game found. | **low–medium** |
| 3 | **Maharathi** | `"Maharathi" video game`, `"Maharathi" game Google Play OR App Store OR Steam`, `Maharathi 2008 Hindi film`, `"Maharathi" trademark brand company India` | A **Hindi film *Maharathi* (2008)**, a thriller (not about the epic). An itch.io page **"Maharathi"**: a pixel-art RPG / visual novel "in development", no other details. An Indian trademark application "Almighty Maharathi" (class 1, farm chemicals, 2026). Nothing on Steam, Google Play or the App Store. | **medium** |
| 4 | **Shankhnaad** | `"Shankhnaad" OR "Shankhnad" game OR film` | A **Rajasthani film *Shankhnaad* (2019)** about the right to education. No game. | **medium–low** |
| 5 | **Akshauhini** | `"Akshauhini" game OR film OR book title`, `"Akshauhini" OR "Akshohini" game app trademark` | No game, film or book. An Indian trademark "Akshohini" for **clothing** (class 25, sarees). | **low** |
| 6 | **Ranakshetra** | `"Ranakshetra" OR "Ranakshetram" game OR film` | A **Bengali film *Ranakshetra* / *Ranokhetro* (1998)**. No game. | **medium** |
| 7 | **Dhanurveda** | `"Dhanurveda" game OR app OR film OR brand` | Nothing found. Archery games exist (*Indian Archery: War of Legends*) but with other names. | **low** |
| 8 | **Kurujangala** | `"Kurujangal" OR "Kurujangala" game OR film OR brand` | Nothing found. | **low** |
| 9 | **Sarathi** | `"Sarathi" game OR app brand India` | **Sarathi is the Government of India's driving-licence system** (sarathi.parivahan.gov.in). Very well known in India. | **high** |
| 10 | **Yuganta** | `"Yuganta" OR "Yugant" Irawati Karve book` | ***Yuganta: The End of an Epoch***, Irawati Karve's famous book **about the Mahabharata** (Sahitya Akademi Award for Marathi, 1968). | **medium–high** (same subject) |
| — | **Maharathi — Path of Dharma** (working title) | `"Path of Dharma" game`, `"Rise of a Maharathi" OR "Maharathi: Path of Dharma"` | No work with the full title. "Path of Dharma": no game; near Buddhist games (*The Eightfold Path*, *Path of Zen*) and a common phrase. "Maharathi": see row 3. | **medium** |

What we did **not** check (Part E lists them): the official trademark registers (IP India, USPTO,
EUIPO, WIPO), direct searches inside Steam, Google Play, the App Store and itch.io, web domains
and social media names.

---

# Part D — Top 5, ranked

Our ranking [DESIGN]. Scores from Part A; risk from Part C.

| rank | name | Say | Strong | Link | risk | total view |
|---|---|---|---|---|---|---|
| **1** | **RATHAYUGA** | 4 | 5 | 4 | low | best mix: unique, big, easy |
| 2 | GANDIVA | 5 | 5 | 5 | low–medium | strongest sound, but it is one hero's weapon |
| 3 | MAHARATHI | 4 | 5 | 5 | medium | best fit to our game, but not unique |
| 4 | SHANKHNAAD | 3 | 4 | 4 | medium–low | great sound idea for the logo and trailer |
| 5 | AKSHAUHINI | 2 | 4 | 5 | low | very unique, but hard to say abroad |

### 1. RATHAYUGA — "The Age of Chariots" (our choice)

- **Meaning.** *Ratha* is the war chariot; *yuga* is an age of the world [FACT]. The Kurukshetra
  war is the time of the great chariot warriors, and tradition says it ends one age (Dvapara)
  and starts the dark age (Kali) [EPIC, tradition]. So the name holds **war** (the chariot) and
  **destiny** (the turning of the age).
- **Fits our design.** The player starts as a foot soldier and climbs the chariot grades rathi →
  atirathi → maharathi (`gen_boards.py`). Chariot racing, chariot-making (rathakara) and the suta
  (charioteer) job are already in our jobs list. The whole game is about the chariot age.
- **Easy to say.** Four open syllables, like *Naruto* or *Hiroshima*. Indian players read रथयुग at
  once. Players abroad may say "RATH-a-YOO-ga" (English *th*); that is fine.
- **Strong.** It works like "Age of Empires" or "Red Dead": short, a world, not one person.
- **Conflict search.** Nothing found under any spelling (Rathayuga, Ratha Yuga, Rathyug, Rath Yug,
  Rathayug), nor the English "Age of Chariots" as a real game. Note: the crypto company Yuga Labs
  exists; our word is different, but the lawyer should look at it.
- **Weak point.** It is a new word. People do not know it yet, so the subtitle must tell the
  story (see below).

### 2. GANDIVA — Arjuna's bow

- **Meaning.** The divine bow of Arjuna [EPIC] [FACT].
- **Strong points.** Three syllables, very easy (gaan-DEE-va), sounds like a weapon, and every
  Indian player knows it.
- **Conflict search.** No game or film. An iPhone helper app is named "Gandiva" (software class),
  Apache Arrow has a software part called Gandiva, and a US software mark "GANDIVA" was cancelled
  in 2009. Risk low–medium, mainly in the software class where games are also filed.
- **Weak point.** The player is **not** Arjuna. A title named after one hero's bow promises a story
  about that hero. Better as the name of a late-game legendary item or a chapter.

### 3. MAHARATHI — the great chariot warrior

- **Meaning.** The top warrior grade in our ladder [EPIC].
- **Strong points.** Already in our files, a perfect goal for the player: "become a Maharathi".
- **Conflict search.** A 2008 Hindi film with exactly this title; a small game page "Maharathi"
  on itch.io (in development); a farm-chemicals trademark "Almighty Maharathi". Nothing on the big
  stores. Risk medium: we could not own the name alone.
- **Use.** Keep it as the **subtitle** and as the top rank in the game.

### 4. SHANKHNAAD — the blast of the conch

- **Meaning.** Before the battle the heroes blow their conches [EPIC]. A great sound for the game's
  start screen.
- **Conflict search.** A 2019 Rajasthani film with the same name; no game.
- **Weak point.** "kh" and the long "aa" are hard for many players abroad; it means a sound, not a
  world. Better used as the name of the **trailer**, the opening mission, or the sound logo.

### 5. AKSHAUHINI — the great army

- **Meaning.** The largest army unit; 18 akshauhinis fought at Kurukshetra [EPIC] [FACT].
- **Conflict search.** No game, film or book; only a clothing trademark "Akshohini".
- **Weak point.** Five syllables and "ksh": hard for most players abroad and for many children in
  India. Better as the name of the **army / war mode** in the game.

---

# Part E — Subtitle and logo

### Subtitle [DESIGN]

| option | why |
|---|---|
| **Rise of a Maharathi** (first choice) | Says the player's goal in four words: you start low and rise to the top warrior grade. Keeps the working title alive. No work with this title was found. |
| Path of Dharma | the old subtitle; calm, but common and close to Buddhist titles |
| The Eighteen Days | strong for the war chapters; but the comic *18 Days* exists |
| Age of Chariots | the English meaning; good for stores abroad as a tag line, not as a subtitle |

**Full name:** **RATHAYUGA — Rise of a Maharathi**
**Short name** (app icon, file names, social): **RATHAYUGA** (code `RY`).
**Tag line** (store page): *"One age ends. One warrior rises."* [DESIGN]

### How the logo text could look [DESIGN]

```
            ┌──────────────────────────────────────────┐
            │     R A T H A  (✺)  Y U G A              │   ← (✺) a spoked chariot wheel
            │     ───────── rise of a maharathi ─────── │   ← small, wide-spaced capitals
            └──────────────────────────────────────────┘
```

| part | idea |
|---|---|
| Main word | **RATHAYUGA** in wide-spaced capital letters with sharp, carved serifs, like letters cut in stone or cast in bronze. The letters "RATHA" and "YUGA" are split by a **spoked chariot wheel** in the middle. |
| Wheel | a simple wooden wheel with spokes, not a modern symbol; it can turn in the animated logo (the "wheel of the age"). |
| Subtitle | "RISE OF A MAHARATHI" in small, wide-spaced capitals under a thin line shaped like a drawn bowstring. |
| Hindi logo | **रथयुग** with the top line (shirorekha) drawn as a bow and arrow; same wheel. For India store pages and posters. |
| Colours | bronze and old gold (`#D8A84A`, the same gold as our design boards) on dark smoke; dust red for the war chapters. |
| App icon | the wheel alone, with an arrow through it, on dark ground. Reads well at 48 px. |
| Fonts | use free-licence fonts so we can ship them: for example **Cinzel** (Latin) and **Yatra One** or **Noto Serif Devanagari** (Hindi) from Google Fonts [GUESS: open-font licence; check each licence before use]. Later a designer can draw custom letters. |
| Sound logo | one long conch blast (*shankhnaad*) under the logo — this keeps idea #4. |

---

# Part F — What must happen before we announce the name

These steps were **not** done in this session. They are needed because a web search cannot prove
a name is free.

| step | where | why |
|---|---|---|
| 1. Official trademark search for **Rathayuga**, **रथयुग**, and the backups | IP India public search; USPTO; EUIPO; WIPO Global Brand Database | classes **9** (game software), **28** (toys, games), **41** (online game services), **42** (software as a service) |
| 2. Search inside the stores | Steam, Epic, Google Play, Apple App Store, itch.io, PlayStation, Xbox | the web search does not see every small store page |
| 3. Domains and handles | rathayuga.com / .in / .game; YouTube, X, Instagram, Discord, Reddit | the same name everywhere |
| 4. Meaning check by native speakers | Hindi, Marathi, Bengali, Tamil, Telugu, Kannada, Malayalam, Gujarati; also English slang | make sure the word has no bad or funny meaning |
| 5. A trademark lawyer | India first, then the US and EU | file the mark before the first public trailer |

If step 1 or 2 finds a conflict, move to backup 1 (**Gandiva**, after checking the software class)
and then backup 2 (**Maharathi** with a longer subtitle).

---

## Sources

Games and other titles
- [Dharmayuddha – The Righteous War, Steam store page (app 3029220)](https://store.steampowered.com/app/3029220)
- [Dharmayuddha – The Righteous War, Deku Deals](https://www.dekudeals.com/items/dharmayuddha-the-righteous-war)
- [Kurukshetra: Ascension, Steam store page](https://store.steampowered.com/app/1857540)
- [Kurukshetra: Ascension, SteamDB](https://steamdb.info/app/1857540)
- [Kurukshetra: Ascension tops 1 million players, Digit](https://www.digit.in/features/gaming/kurukshetra-ascension-tops-1-million-players-across-pc-android-and-ios-heres-why.html/amp/)
- [Kurukshetra (itch.io, Alvis Games)](https://alvisgames.itch.io/kurukshetra)
- [Kurukshetra (2019 film), Wikipedia](https://en.wikipedia.org/wiki/Kurukshetra_(2019_film)) (search result only; blocked here)
- [Ranbhoomi Kurukshetra board game, Swarajya](https://swarajyamag.com/amp/story/culture/ranbhoomi-kurukshetra-a-board-game-thats-fun-and-introduces-kids-to-the-enchanting-world-of-mahabharata)
- [Raji: An Ancient Epic released on PC, PS4, Xbox One, TechRadar](https://techradar.com/news/made-in-india-game-raji-an-ancient-epic-released-on-pc-ps4-xbox-one)
- [Raji: An Ancient Epic, PlayStation](https://www.playstation.com/en-us/games/raji-an-ancient-epic/)
- [Raji: Kaliyuga, Steam store page (app 4096880)](https://store.steampowered.com/app/4096880)
- [Rudra: A Tale of Time, Steam (app 2316820)](https://store.steampowered.com/app/2316820)
- [ASTRA: Knights of Veda, Steam (app 2484250)](https://store.steampowered.com/app/2484250/)
- [Astra: Fading Stars, Steam (app 1666490)](https://store.steampowered.com/app/1666490)
- [Chakravyuh, Steam (app 3731950)](https://store.steampowered.com/app/3731950)
- [Chakravyuh The Game, itch.io](https://darkskull58.itch.io/chakravyuh-the-game)
- [Vyuha, itch.io](https://divsource.itch.io/vyuha)
- [Legends of Hastinapur, FAQ](https://loh-website.pages.dev/faq)
- [Throne of Hastinapur, The Game Crafter](https://thegamecrafter.com/games/throne-of-hastinapur)
- [Jewel of Kuru, Steam (app 1370310)](https://store.steampowered.com/app/1370310)
- [Tales of the Mahabharata, Steam (app 867920)](https://store.steampowered.com/app/867920)
- [Legend of Abhimanyu arrives on iOS, 148Apps](https://www.148apps.com/news/3d-action-adventure-epic-legend-of-abhimanyu-arrives-on-ios-today/)
- [Virbhumi, App Store](https://apps.apple.com/in/app/virbhumi/id6503603019)
- [Board Game Mahabharat on Android, Gaming on Phone](https://gamingonphone.com/news/board-game-mahabharat-is-a-mobile-board-game-now-available-on-android)
- [Mahabharat, itch.io](https://aj-global-networks-llp.itch.io/mahabharat)
- [The Age of Bhaarat announced, Gematsu](https://www.gematsu.com/2025/05/indian-epic-action-adventure-game-the-age-of-bhaarat-announced-for-consoles-pc)
- [Amish Tripathi and Nouredine Abboud team up for "The Age of Bharat", Business Today](https://www.businesstoday.in/technology/news/story/amish-tripathi-and-nouredine-abboud-team-up-for-the-age-of-bharat-gaming-franchise-445243-2024-09-10)
- [THE AGE OF BHAARAT trademark, Justia](https://trademarks.justia.com/990/81/the-age-of-99081085.html)
- [Maharathi, itch.io page (in development)](https://sonusahani.itch.io/maharathi) — seen only in search results; the page itself is blocked here
- [Maharathi (2008 film), Bollywood Hungama review](https://www.bollywoodhungama.com/movie/maharathi/critic-review/maharathi-movie-review)
- [Maharathi (2008 film), Apple TV](https://tv.apple.com/us/movie/maharathi/umc.cmc.40ejteleo96ulxnp08ujkm2yi)
- [Almighty Maharathi, trademark application 7900815 (RegisterKaro)](https://www.registerkaro.in/trademark-search/almighty-maharathi-7900815)
- [Gandiva app, App Store](https://apps.apple.com/us/app/gandiva/id6458547701)
- [Gandeevadhari Arjuna (2023 film), Wikipedia](https://en.wikipedia.org/wiki/Gandeevadhari_Arjuna) (search result only; blocked here)
- [GANDIVA US trademark 76220859 (cancelled), Markinton](https://markinton.com/trademark/gandiva-76220859)
- [Gandiva.com, Inc. trademarks, Justia](https://trademarks.justia.com/owners/gandiva-com-inc-1052413)
- [The Gandiva Expression Compiler, Apache Arrow](https://arrow.apache.org/docs/cpp/gandiva.html)
- [Indian Archery: War of Legends, App Store](https://apps.apple.com/us/app/-/id1541153804)
- [Shankhnaad (2019 film), Moviebuff](https://assets.moviebuff.com/shankhnaad)
- [Ranokhetro / Ranakshetra (1998 film), AllMovie](https://www.allmovie.com/movie/ranokhetro-am463120)
- [Akshohini, trademark application 5277161 (RegisterKaro)](https://www.registerkaro.in/trademark-search/akshohini-5277161)
- [Sarathi, Parivahan driving-licence services, india.gov.in](https://services.india.gov.in/service/detail/driving-licence-services)
- [Yuganta: The End of an Epoch, Wikipedia](https://en.wikipedia.org/wiki/Yuganta:_The_End_of_an_Epoch) (search result only; blocked here)
- [Sahitya Akademi Awards in Marathi (Yugant, 1968), IndiaNetzone](https://www.indianetzone.com/sahitya_akademi_awards_marathi)
- [Irawati Karve, first woman to win the Marathi award (1968), Business Insider India](https://www.businessinsider.in/slideshows/these-11-indian-women-contributed-to-science-when-it-wasnt-easy-for-them/slidelist/74439340.cms)
- [Dharmakshetra (TV series), TheTVDB](https://thetvdb.com/series/dharmakshetra)
- [Dharmakshetra, Netflix](https://www.netflix.com/in/title/80102266)
- [Kshatriya (1993), TMDB](https://themoviedb.org/movie/364525-kshatriya)
- [Panchjanya (magazine), Wikipedia](https://en.wikipedia.org/wiki/Panchjanya_(magazine)) (search result only; blocked here)
- [Grant Morrison's 18 Days on YouTube, Publishers Weekly](https://www.publishersweekly.com/pw/by-topic/booknews/comics/article/58703-graphic-india-youtube-debut-grant-morrison-s-18-days.html)
- [Jaya: An Illustrated Retelling of the Mahabharata, Goodreads note](https://www.goodreads.com/notes/19199728-jaya/33596114-prashanth-mysore/f53279c7-ce62-4752-8a13-6b16dfd98304)
- [The Eightfold Path, itch.io](https://friendlyllama.itch.io/eightfold-path)
- [Path of Zen, MobyGames](https://www.mobygames.com/game/path-of-zen)
- [Age of Chariots (Rise of Nations mod), Warbirth wiki](https://warbirth.shoutwiki.com/wiki/Age_of_Chariots)
- [Yuga Labs offloads NFT games, Decrypt](https://decrypt.co/226844/bored-ape-creator-yuga-labs-offloaded-games)

Meanings of the words
- [Ratha (chariot), Wikipedia](https://en.wikipedia.org/wiki/Ratha) (search result only; blocked here)
- [Yuga (age of the world), Wikipedia](https://en.wikipedia.org/wiki/Yuga) (search result only; blocked here)
- [Dvapara Yuga, Wikipedia](https://en.wikipedia.org/wiki/Dwapara_Yuga) (search result only; blocked here)
- [Akshauhini (army unit), Wikipedia](https://en.wikipedia.org/wiki/Akshauhini) (search result only; blocked here); the numbers are also in our `design/gen_boards.py` (Adi Parva 2)
- [Gandiva (Arjuna's bow), Wikipedia](https://en.wikipedia.org/wiki/Gandiva) (search result only; blocked here)
- [Maharatha / Maharathi meaning, Hindu Blog](https://www.hindu-blog.com/2014/08/maharatha-in-war-in-mahabharata-meaning.html)
- Our own files: [`design/gen_boards.py`](../../design/gen_boards.py) (warrior grades from the Udyoga Parva, jobs, chapters)
