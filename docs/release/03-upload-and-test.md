# Uploading and testing

## What the owner must do

1. Create the app in the Play Console (part A).
2. Upload the file for a few people you know: the internal test (part B).
3. Fill in the store page and the forms ([05-store-texts.md](05-store-texts.md), [06-forms.md](06-forms.md)).
4. Start asking people early: you need **at least 12 testers** who stay for **14 days in a row**. Ask 20.
5. Run the closed test, listen to the testers and upload repairs (part C).
6. Ask for production access and publish (part D).

The names of the buttons may be a little different in the Play Console. Rules read on 22 December 2026; see [01-play-store.md](01-play-store.md) for how.

## A. Create the app

1. Play Console, **Create app**.
2. Name: `Rathayuga: Rise of a Maharathi`. Default language: English. Type: **Game**.
3. **Free or paid: decide now.** Once offered for free, it can never be paid.
4. Accept the declarations after reading them.
5. When asked about signing, keep **Play App Signing** with a key made by Google.

## B. Internal test

For a few people you know. It starts within hours, and the forms need not all be ready.

1. **Testing**, **Internal testing**, **Create new release**.
2. Upload `rathayuga-1.0.N.aab`. The first upload fixes the app id `com.rathayuga.game` **for ever**.
3. Write a line about what is new. Save, review, start.
4. **Testers**: make a list with their Google addresses and send them the link.
5. Let them try on real phones, also cheap and old ones:
   - Does it start with the network switched off?
   - Is it smooth? Does the phone get hot?
   - Do the Back button and turning the phone behave?
   - Is a saved game still there after an update?
   - Is the Hindi right?

Google also tests each upload on its own phones and shows a **pre-launch report**. Read it. If "Play together" is in, it may warn about unencrypted lines (cleartext). That is known: the game allows them only to addresses in your home network.

## C. Closed test

A personal account opened after 13 November 2023 must do this before the game can be public ([rule](https://support.google.com/googleplay/android-developer/answer/14151465) (s)):

- at least **12 testers** who have joined,
- for **14 days without a break**. If someone leaves, his days do not count,
- and they should really play. Google asks about it later.

Steps: **Testing**, **Closed testing**, make a track, upload or promote the same file, add the testers, send the link. All forms must be filled in first, and Google reviews the release.

Good places to ask: friends, family, a college, a Mahabharata reading group. **Do not buy testers.** Services that sell them can cost you the account.

Write down what testers said and what you changed. You need it in part D.

## D. Going public

1. On the Dashboard choose **Apply for production**.
2. Answer the questions: how you found testers, what they said, what you changed. Be honest and exact.
3. Google usually answers within 7 days. If the answer is no, it says why; test on and ask again.
4. **Production**, **Create new release**: use the same file the testers played.
5. Choose the countries. Start with a **staged rollout** of 10 or 20 percent, watch for some days, then go to 100.

## E. Every update

1. Make a new file with "Release bundle". The version code rises by itself.
2. Give it to the internal testers first.
3. If the game now stores or sends something new: change [privacy.html](privacy.html) and the Data safety form **first**.
4. If there is new violence, gambling or contact between players: fill in the age rating again.
5. Once a year Google raises the Android level that apps must be made for. Then a programmer must change `targetSdk` in `android/app/build.gradle` and test again.
