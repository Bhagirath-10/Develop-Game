# The privacy policy

The policy itself is [privacy.html](privacy.html), in English and Hindi on one page.

## What the owner must do

1. Choose a contact address only for the game. Everyone will see it.
2. Have the Hindi half read by someone whose first language is Hindi.
3. Make the web copy: open `privacy.html` in a text editor and replace, everywhere, `{{DEVELOPER_NAME}}`, `{{CONTACT_EMAIL}}` and `{{POLICY_DATE}}` (for example `2027-02-01`). Save it under another name, outside the project.
4. Put that copy on a public web page and paste its address into the Play Console, **App content**, **Privacy policy**.
5. If the first release has no "Play together", ask for that section to be taken out first.

The copy inside the app is filled in by the workflow, from the two variables in [02-build-and-key.md](02-build-and-key.md), part C.

## What the web page must be

Google asks ([user data](https://support.google.com/googleplay/android-developer/answer/10144311), known from search results of 22 December 2026):

- a normal web page, open to everyone in every country, without signing in. Not a PDF, and not a document that visitors can change;
- a secure address (`https://`);
- it names the app or the maker, says "privacy policy", and gives a contact;
- there must **also** be a link to the policy inside the app. **This link is still missing in the game** (see [README.md](README.md), "Not finished").

Any simple web page of yours will do. Do not use this project's private repository: nobody else can open it.

## Is it true? Where we looked

| The policy says | Checked in |
|---|---|
| Saves, profiles and settings stay on the phone | `preview/src/ui/saves.js`, `profiles.js`, `settings.js`: they use only the browser store inside the app |
| The problem report stays on the phone until the player copies it or saves it to a file | `preview/src/ui/report.js` (no request in it), `DeviceBridge.about()`: model, Android version, app version, why the app last ended |
| No online backup | `android/app/src/main/AndroidManifest.xml`: `allowBackup="false"` |
| Heat and battery are read, not sent | the app's `DeviceBridge` |
| No advertising, statistics or crash reports | the list of packages in the game ([07-licences.md](07-licences.md)) has none for this; the usage counts of Android's built-in browser are switched off in `android/app/src/store/AndroidManifest.xml` |
| The store app downloads nothing | everything is in the pack; `release.yml` stops if anything is left to download |
| What "Play together" sends, and that the server keeps it in memory only | `server/sabha/` and `preview/src/net/` on the branch `multi/sabha`; `docs/design/19-multiplayer.md` |

**The preview app is different.** It downloads its extra packs from GitHub, and GitHub then sees the phone's internet address. This policy is for the store app only.

This text was written with care from the code, but not by a lawyer. Ask one if you sell the game in many countries, or if you run a public server for "Play together". Then you are responsible for what that server receives, and the company you rent it from may keep logs of its own.
