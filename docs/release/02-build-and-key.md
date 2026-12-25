# The signing key and the file for the store

## What the owner must do

1. Make the key on your own computer (part B). Never let anyone else make it.
2. Keep two copies of the key file and its password in two safe places.
3. Put the key into GitHub, in a protected environment (part C).
4. Start the workflow "Release bundle" (part D) and download the file.

**Never send the key file or its password to anyone, and never put them in a chat, an e-mail or the project's files.** We never need to see them.

## A. What happens, in short

There are two apps, made from the same game:

| | Preview app | Store app |
|---|---|---|
| Workflow | `android.yml`, unchanged | `release.yml`, "Release bundle" |
| App id | `com.rathayuga.preview` | `com.rathayuga.game` |
| Signed with | a new test key each time | **your** key |
| Game files | partly downloaded later | all inside |
| For | trying things out | the Play Store |

Both can be on one phone. They do not share saved games.

The workflow "Release bundle" has four jobs:

1. **key**: is your key there? If not, everything else is skipped with the message "No release bundle was made". That is not an error.
2. **build**: takes a tested game page and makes a test app from it.
3. **phone**: installs it on an Android 14 and an Android 16 test phone, without a network, and plays it.
4. **bundle**: only if both phones passed: signs the real file with your key and checks it.

It publishes nothing. At the end there is a file for you to download.

## B. Making the key

This is your **upload key**. It proves to Google that an upload comes from you. Google keeps a second key of its own, with which it signs the app for the players. If you lose your upload key, Google can accept a new one; that takes some days ([how](https://support.google.com/googleplay/android-developer/answer/7384423#reset)).

You need the program `keytool`. It comes with Java: install "Temurin 17" from [adoptium.net](https://adoptium.net).

1. Open a terminal (Windows: PowerShell) in a folder that is **not** synchronised to a cloud and not in the project.
2. Copy this as one line and press Enter:

   ```
   keytool -genkeypair -keystore rathayuga-upload.p12 -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10950 -dname "CN=Rathayuga"
   ```

3. It asks for a password, twice. Take a new one of at least 20 letters and digits, best made by a password manager. You will not see it while you type.
4. The folder now holds `rathayuga-upload.p12`. That is your key.

Two things must stay as they are: the name `upload`, because the workflow looks for it, and `CN=Rathayuga`. That name can be read by everyone who has the app file, so do not write your own name there.

**Keep it safe:** put the file on two USB sticks in two places, and the password in a password manager. Do not keep both together.

## C. Putting it into GitHub

This is done once, in the **public** repository, where the workflows run. Secrets there cannot be read by visitors, and GitHub shows them to nobody again, not even to you.

First turn the key file into text, because a secret can only be text:

- Windows (PowerShell): `[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\rathayuga-upload.p12")) | Set-Clipboard`
- Mac: `base64 -i rathayuga-upload.p12 | pbcopy`
- Linux: `base64 -w0 rathayuga-upload.p12` and copy what it prints

It is now in your clipboard. Then:

1. On GitHub, open the public repository, **Settings**, **Environments**, **New environment**. Name: `play-release`.
2. Under **Deployment branches and tags** choose **Selected branches**, and add only the branch from which releases are made. **This is important:** without it, a workflow on any test branch could use your key.
3. Under **Environment secrets** add:
   - `RATHAYUGA_KEYSTORE_B64`: paste the long text
   - `RATHAYUGA_KEYSTORE_PASSWORD`: the password
4. Under **Environment variables** add:
   - `DEVELOPER_NAME`: the maker's name, as it will stand in the store. Not allowed in it: `<` `>` `&` `|` `\`
   - `CONTACT_EMAIL`: the address for players

The two variables are **not** secret. They can be read in the public log and in the app's privacy policy. Do not use a private address.

Then copy something else, so that the key is no longer in your clipboard.

You may also set "Required reviewers" to yourself. GitHub then asks you before the key is used, twice in each run.

## D. Making the file

Once, first: the file `.github/workflows/release.yml` must be on the public repository's main branch (its "default" branch). Only then does GitHub show the button.

1. In the public repository open **Actions** and choose a **Review preview** run that passed and is not older than 7 days. Its number is at the end of the web address: `.../actions/runs/`**`1234567890`**.
2. Open **Actions**, **Release bundle**, **Run workflow**.
3. Choose the release branch, paste the number, and enter a version such as `1.0`. Players will see `1.0.` and the number of the run.
4. Wait. We guess an hour or two; it has never run yet.
5. Look at the pictures in `release-phone-test-34` and `release-phone-test-36`. **Do not skip this.** A passed test does not prove that the game looks right.
6. Under **Artifacts** download `rathayuga-release`. It is deleted after 7 days. Inside the zip is `rathayuga-1.0.N.aab`.

The repository is public, so any signed-in visitor can download that file too during those days. The key is not in it.

Next: [03-upload-and-test.md](03-upload-and-test.md).

## If something goes wrong

| Message | What to do |
|---|---|
| No release bundle was made | The two secrets are missing, or the run is on a branch the environment does not allow |
| the variable DEVELOPER_NAME (or CONTACT_EMAIL) is not set | Part C, step 4 |
| ... is not base64 text | Make the text from the key file again and paste all of it |
| the key does not open | Wrong password, or the key was made without `-alias upload` |
| run ... is not a "Review preview" run, or did not pass | Take the number of a passing "Review preview" run |
| Artifact not found | That run is older than 7 days. Run the preview again |
| the tested commit is older than the release setup | Test a newer version of the game first |
| the pack is over the store's 1.5 GB | The game files must be split into two packs. That is work for a programmer |

If you think someone has seen your key or password: delete the two secrets in GitHub at once, and ask Google for an upload key reset.
