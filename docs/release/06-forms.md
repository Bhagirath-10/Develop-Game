# The forms: data, age rating, target age, and respect for the subject

## What the owner must do

1. Decide whether "Play together" is in the release. Many answers depend on it.
2. Fill in **App content** in the Play Console with the answers below. You sign for them, so check that they are true for the version you upload.
3. For the age rating, answer what is in the game, not what you hope for. Wrong answers can get the game removed.
4. Choose the ages 16 and over as target.
5. Let two or three people who know the Mahabharata well play the game before it is public (see "The religious subject").

The order and the wording of the questions may differ in the Play Console. Rules were read on 22 December 2026 from search results that quote Google's pages; the links are beside each part.

## 1. Data safety

[Google's page](https://support.google.com/googleplay/android-developer/answer/10787469). "Collect" there means: the data leaves the phone.

### Without "Play together"

| Question | Answer |
|---|---|
| Does the app collect or share user data? | **No.** Everything stays on the phone |

The privacy policy is needed all the same.

### With "Play together"

| Question | Answer | Why |
|---|---|---|
| Does the app collect or share user data? | **Yes** | a name and the hero's moves go to a server |
| Which kinds? | **Personal info, Name** and **App activity, Other actions** | the player's name is made up, but it can be a real one, so we say it |
| Collected or shared? | Collected. Not shared | the player himself types the server and joins |
| Kept only for a moment ("ephemeral")? | **Yes**, if the server is ours | our server keeps it in memory only while people play |
| Must the player give it? | **No, optional** | the whole story works without it |
| What for? | **App functionality** | |
| Is all data encrypted on the way? | **No** | on the internet always, but not inside a home Wi-Fi |
| Can players ask to delete it? | There is nothing kept to delete. If the form insists on yes or no: **No** | no accounts |

If you want to answer "Yes" to encryption, the unencrypted home connection must be taken out of the store app.

## 2. Age rating (IARC)

[How it works](https://globalratings.com/how-iarc-works/), [Google's page](https://support.google.com/googleplay/android-developer/answer/9898843). It is free, and one form gives the ratings for all countries. Category: **Game**.

| Subject | Answer | What is really in the game |
|---|---|---|
| Violence against people | **Yes** | Fights with sword, spear, mace, bow and hands against realistic people. War battles |
| Can the player kill? | **Yes** | Also silently from behind |
| Killing the helpless | **Yes** | In chapter 17, the night raid, the player can choose to kill sleeping, bound or unarmed people, or to spare them. Killing costs Dharma. He can also attack people in the street; that is a crime in the game |
| Blood | **Not shown. Told in words** | No blood is drawn in the fights. Bodies lie on the ground. People speak of blood and wounds |
| Torn-off limbs, gore | **Not shown** | Beheadings in the war are part of the story. Check chapter 15 with your own eyes before you answer |
| Violence against women | **Yes, in the story** | Draupadi is dragged into the hall and humiliated. Kichaka harasses and strikes her. The game condemns it |
| Sexual content, nakedness | **No** nakedness, no sex | The attempt to pull off Draupadi's cloth fails. Kichaka's harassment is told. If there is a question on sexual violence or threat, say **yes, mentioned** |
| Bad language | **No** | |
| Alcohol | **Yes, mentioned and shown** | A sura house, drunken men, a jar used to put a guard to sleep. The hero drinks only water |
| Tobacco, drugs | **No** | |
| Fear | **Mild** | Rakshasas, night scenes, a burning house |
| Gambling with real money | **No** | |
| Gambling as a theme, or simulated | **Yes** | The dice game of the epic. The player throws dice in two missions, and can bet game coins on his own contests. Coins cannot be bought or changed into money |
| Purchases, chance boxes | **No** | |
| Players in contact | **Yes, if "Play together" is in** | They see each other's names and ready-made messages. No free chat, no voice |
| Shares the player's place with others | **No** | |

**What to expect:** about 16 (Europe) and Teen or Mature (USA). This is our guess. The bets may raise it in some countries. If a rating looks wrong, the e-mail with the certificate has a link to ask again.

Fill the form in again when something in this table changes. The design plans small spots of blood for later (`docs/design/08`, C16): that would be such a change.

## 3. Target age and content

[Target age](https://support.google.com/googleplay/android-developer/answer/9867159), [Families](https://support.google.com/googleplay/android-developer/answer/9893335).

| Question | Answer |
|---|---|
| Target age | **16-17 and 18 and over.** Nothing below |
| Could the store page attract children? | **No.** Keep it so: no cartoon pictures, no school words |
| Teacher Approved, Designed for Families | **No** |

If you choose any age under 13, the strict Families rules apply. The Mahabharata is told to children, so someone will ask you for this. This game is not made for them.

In India's new data rules a child is anyone under 18. The store app without "Play together" sends no data. With it, ask a lawyer.

## 4. Other declarations

| Question | Answer |
|---|---|
| Ads | No |
| Advertising ID | Not used |
| App access: is anything behind a sign-in? | No, everything is open |
| Government app, news, health, financial features | No to all |
| Gambling app | No |

## 5. If "Play together" is in the release

The player names are seen by others. Google's rules on [user content](https://support.google.com/googleplay/android-developer/answer/9876937) then very probably apply. We found no text that says so for names alone, so we take the safe reading.

| Google asks | In the game |
|---|---|
| Players accept rules before they take part | **Missing** |
| A report button for players | **Missing** |
| A way to block someone | Partly: "Do not disturb", and the maker of a room can send someone away. A player cannot hide one other player |
| Bad content is kept out | A word filter for names; no free chat |

**Our advice: leave "Play together" out of the first release,** add what is missing, then bring it in an update. A public server also costs money each month (`docs/design/19-multiplayer.md`).

## 6. The religious subject

For many millions of people the Mahabharata is holy. Krishna is worshipped as God, and the Bhagavad Gita is part of this story. This is the greatest strength of the game and its greatest risk.

**What the store says.** We found no rule only for gods or holy figures. The general rules count: nothing that insults or attacks people for their religion, caste or skin colour, and no making money from real tragedies ([content rules](https://support.google.com/googleplay/android-developer/answer/9878810)). Players can report the game, and Google can take it down while it looks.

**What the law says.** India has a law against insulting religious feelings on purpose. Other countries have such laws too. We are not lawyers; have one look at the game before it is public.

**What has happened to others.** In 2012 Hindu groups protested against the online game Smite, because players controlled gods such as Kali as fighters ([report](https://www.eurasiareview.com/27062012-hindus-upset-at-online-video-game-using-kali-and-other-gods-as-combat-tools/)).

**What we do in the game, and what must stay so:**

- The player is a person we invented. He never plays Krishna or any god.
- Krishna is never an enemy in any mission. **But a blow of the player can still touch him:** he then flinches, like anyone in the street, and the player loses Dharma. This must be repaired before release (see [README.md](README.md), "Not finished").
- What comes from the epic and what we invented is marked in our notes, and the store text says that we invented things.
- Both sides of the war have good and bad people. No people, tribe or caste as a whole is shown as bad.
- Draupadi's humiliation is shown as a crime, not for thrills.
- Holy words and places are not used as jokes, prizes or things to buy.

**What we ask you to do:**

1. Let two or three readers who know the Mahabharata well look at these before release: the dice hall (chapter 10), Krishna and the Gita (chapters 13 and 14), Karna and Ekalavya (caste), the forest people and the rakshasas, the night raid (chapter 17).
2. Sell no holy figures, and make no advertisement in which a god fights.
3. Be ready to answer kindly and quickly when someone is hurt. Say what the epic tells, what we invented, and that you will look at it. Do not argue.
4. Do not release on a day of mourning or near a tense court case or election about religion.
