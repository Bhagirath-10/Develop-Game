# Publishing Rathayuga in the Google Play Store

This folder is for the owner. It is written for someone who is not a programmer.

**Nothing has been published.** No account was opened, no key was made and no money was spent. You decide every step.

## What the owner must do

1. **Answer the questions** in the table below. Three answers can never be changed later: the app id, free or paid, and who owns the account.
2. **Open a Play Console account.** It costs US$25 once. See [01-play-store.md](01-play-store.md).
3. **Make your signing key** and keep two safe copies. See [02-build-and-key.md](02-build-and-key.md), part B.
4. **Put the key, the maker's name and a contact address into GitHub.** Same page, part C.
5. **Put the privacy policy on a public web page.** See [04-privacy.md](04-privacy.md).
6. **Start the workflow "Release bundle"** and download the file it makes. See [02-build-and-key.md](02-build-and-key.md), part D.
7. **Upload it for a few people you know** (internal test). See [03-upload-and-test.md](03-upload-and-test.md).
8. **Fill in the store page and the forms** with [05-store-texts.md](05-store-texts.md) and [06-forms.md](06-forms.md).
9. **Run the closed test.** A new personal account needs at least 12 testers for 14 days in a row.
10. **Ask for production access**, and publish only when you want to.

Allow about two months from opening the account to the first public release. That is our guess: the checks by Google take a different time for everyone.

## Questions for you

| Question | Our suggestion | Can it change later? |
|---|---|---|
| Is the app id `com.rathayuga.game` right? Players hardly see it. | Yes. | **Never** after the first upload. |
| Personal or organisation account? | Organisation, if you have a registered firm: your own name is then not shown, and the 12 tester rule is not for you. Otherwise personal. | Hard to change. |
| Free or paid? | Think first. If you may ever want a price, do not start as free. | Free can **never** become paid. |
| Is "Play together" in the first release? | No. Add it in an update, after players can report and block others in the game (see [06-forms.md](06-forms.md)). | Yes |
| Which ages? | 16 and over. The game shows killing. | Yes |
| Which countries? | Start with India, then add more. | Yes |
| Which contact address will players see? | A new address only for the game, not your own. | Yes |
| Where will the privacy page be? | Any simple public web page of yours. | Yes |
| May the two photos of unknown origin be replaced? | Yes, before the first sale ([07-licences.md](07-licences.md)). | Yes |
| Will a trademark lawyer check the name Rathayuga? | Yes, before you spend money on the name. Our web search found no other use, but that is no proof ([docs/design/05-game-name.md](../design/05-game-name.md)). | Costly |

## The pages

| Page | What it is for |
|---|---|
| [01-play-store.md](01-play-store.md) | The account, its cost, the store's rules and size limits, with links |
| [02-build-and-key.md](02-build-and-key.md) | The signing key and how to make the file for the store |
| [03-upload-and-test.md](03-upload-and-test.md) | Uploading, test groups, going public |
| [04-privacy.md](04-privacy.md) | The privacy policy: what to fill in, where to put it |
| [privacy.html](privacy.html) | The privacy policy itself, in English and Hindi |
| [05-store-texts.md](05-store-texts.md) | Name, descriptions and pictures for the store page |
| [06-forms.md](06-forms.md) | Answers for Data safety, age rating, target age, and the religious subject |
| [07-licences.md](07-licences.md) | Everything other people made that is in the game |

## Not finished

These things must be done in the game before it goes to the store. They are outside the release setup.

- **No link to the privacy policy in the game.** The store asks for one inside the app. The file is already in the store app as `privacy.html`; the Settings or Credits page must open it, and `licences.txt` beside it.
- **The game still calls itself a preview** on its title page and in the credits.
- **The Hindi of the menus has not been checked** by a translator (the file says so itself). The Hindi in this folder also needs a reader whose first language is Hindi.
- **A blow of the player can touch Krishna.** He flinches and the player loses Dharma. For many people this would be an insult: blows at him, and best at all the elders and women of the epic, should do nothing at all.
- **One mission is not in Hindi:** 43 texts of "The School of Arms" (chapter 1) have only English. The store text promises both languages.
- **"Play together" has no report button** and no rules that players accept.
- **The store pictures are missing:** the wide banner and the screenshots ([05-store-texts.md](05-store-texts.md)).

These things could not be tried here:

- **The workflow "Release bundle" has never run.** Its steps were checked one by one with test files and a throwaway key. The real Android build tools could not be downloaded here, so expect that the first run may need a small repair.
- **The game has not been played as the store app,** nor on Android 16. The workflow does this by itself, on Android 14 and 16, before it signs anything.
- **The size of the store app is not known.** The workflow shows it and stops if a limit is broken.
