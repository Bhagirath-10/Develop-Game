# The Play Store: account, cost and rules

## What the owner must do

1. Decide: personal or organisation account.
2. Have ready: a photo ID in your legal name, a credit or debit card, an Android phone, and an e-mail address that players may see.
3. Open the account at [play.google.com/console](https://play.google.com/console) and pay US$25, once.
4. Finish the identity check, and the phone check with the Play Console app.
5. Read "What we could not confirm" at the end, and check those points in the Play Console.

All rules here were read on **22 December 2026**. Google changes them often. The pages on developer.android.com were opened and read. The pages on support.google.com could not be opened from here; what we say about them comes from search results that quote them. They are marked with (s). Open those links yourself before you rely on them.

## The account

| | Personal | Organisation |
|---|---|---|
| Cost | US$25 once | US$25 once |
| You need | ID in your legal name, a real Android phone | A registered firm and its D-U-N-S number |
| Players see | **Your legal name**, your country, the contact e-mail. **Your full address too, if you earn money with the app** | The firm's legal name, address, D-U-N-S number, e-mail and phone |
| Before the first public release | A closed test: 12 testers, 14 days in a row | No such rule found |

- The fee is not paid back if your ID is refused. Prepaid cards are not taken. ([account](https://support.google.com/googleplay/android-developer/answer/6112435) (s), [what is needed and shown](https://support.google.com/googleplay/android-developer/answer/13628312) (s))
- The rule about 12 testers is for personal accounts opened after 13 November 2023. ([testing](https://support.google.com/googleplay/android-developer/answer/14151465) (s))
- Turn on two-step sign-in for this Google account. Whoever gets into it can publish in your name.

## Free or paid

An app that was once offered for free can never be changed to paid. Paid to free is possible. ([prices](https://support.google.com/googleplay/android-developer/answer/6334373) (s))

If you sell the game, Google keeps a part of each sale. We did not check today's share, taxes or payment rules. Ask an accountant.

## Technical rules, and how the game meets them

| Rule | The game |
|---|---|
| New apps must be made for Android 16 (API 36) since 31 August 2026. ([target API](https://developer.android.com/google/play/requirements/target-sdk)) | The store build is made for API 36. The preview app stays at 35. |
| New apps are uploaded as an app bundle (`.aab`), not an APK. ([app bundle](https://developer.android.com/guide/app-bundle)) | The release workflow makes an `.aab`. |
| Every upload needs a higher version code. | It counts the minutes since 1 January 2026, so it rises by itself. |
| The upload must be signed with your key. ([signing](https://developer.android.com/studio/publish/app-signing)) | See [02-build-and-key.md](02-build-and-key.md). |

## Size limits, and why the game files are in an asset pack

| Part | Limit | |
|---|---|---|
| The app itself | 200 MB | About 1 MB: our files are not in it |
| One asset pack | 1.5 GB | The whole game is in one pack, `page` |
| App and packs installed together | 4 GB | |

Sources: [sizes](https://support.google.com/googleplay/android-developer/answer/9859372) (s), [Play Asset Delivery](https://developer.android.com/guide/playcore/asset-delivery), [upload](https://developer.android.com/studio/publish/upload-bundle).

**Is Play Asset Delivery needed? Yes.** That is Google's way to send large game files along with an app. The reasons:

- The preview app downloads its extra packs from GitHub. Those files are deleted 14 days after their last use. A store app would break when they go.
- The game with all its people may be larger than the 200 MB the app itself may have.
- With an "install-time" pack, Google Play installs everything at once. The game then never downloads anything, and works without a network from the first start.

The store app therefore does not contact GitHub at all. (Downloading data files from elsewhere is not forbidden as such. Downloading *program code* from elsewhere is. The preview's packs hold only data.)

A phone needs about twice the size of the pack as free space while it installs. The workflow warns if the download is over 200 MB: that is allowed, but many people will then wait for Wi-Fi.

## The developer check for apps outside the store

From 30 September 2026 Android phones in Brazil, Indonesia, Singapore and Thailand ask that the maker of an app is registered. The rest of the world is to follow in 2027. ([guide](https://developer.android.com/developer-verification/guides), [questions](https://developer.android.com/developer-verification/faq))

- An app from your Play account is covered by that account.
- The **preview APK**, which people install by hand, is not. Later it will be harder to install. There is a free account for up to 50 devices, and a longer way for people who insist.
- We found no date for India.

## Rules on content

| Subject | What the rule says | The game |
|---|---|---|
| Violence ([content](https://support.google.com/googleplay/android-developer/answer/9878810) (s)) | Fighting in a made-up game is usually allowed; needless cruelty is not | Fights with no blood drawn. See [06-forms.md](06-forms.md) |
| Hate (same page) | Nothing that attacks people for their religion, caste-like group, skin colour and so on | See "The religious subject" in [06-forms.md](06-forms.md) |
| Gambling ([gambling](https://support.google.com/googleplay/android-developer/answer/9877032) (s)) | Real money: strict rules | No real money. Dice and bets with game coins only |
| India's online gaming law of 2025, in force since 1 May 2026 ([Google's page](https://support.google.com/googleplay/android-developer/answer/6223646) (s)) | "Online money games" are forbidden in India | No stakes, nothing to buy, nothing to win. We believe it is not one. A lawyer can confirm this |
| What players say to each other ([user content](https://support.google.com/googleplay/android-developer/answer/9876937) (s)) | Accepted rules, a report button, a way to block | Only matters with "Play together". **Not ready**, see [06-forms.md](06-forms.md) |
| Privacy ([user data](https://support.google.com/googleplay/android-developer/answer/10144311) (s)) | A policy on the web **and** in the app, always | Page ready; the link in the game is missing |

All policies: [play.google.com/about/developer-content-policy](https://play.google.com/about/developer-content-policy/).

## What we could not confirm

- Special rules for accounts in India (tax number, papers).
- Google's share of sales, and the taxes on it.
- A rule made just for gods or holy figures in games. We found none; the general rules apply.
- Whether India's data protection rules (children's part expected from May 2027; there a child is anyone under 18) touch "Play together". Ask a lawyer before you run a public server.
- Whether the new age laws in some states of the USA ask something of this game (Texas now, others in 2027). If you do not sell there at first, you gain time.
- Whether other countries ask for a rating or licence of their own for games.
