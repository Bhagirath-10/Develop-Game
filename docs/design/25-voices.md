# Voices: every line is spoken

The owner, 30 December 2026: "give sound and voice, now only text". Every line that a person says in the game is now said aloud, in the
chosen language, in a voice that belongs to that person.

## In short

- About 5,880 lines in English and 5,870 in Hindi (missions, tales, the opening, the endings, the talk of the town).
- They are recorded beforehand with an open voice model, **Kokoro-82M** (Apache License 2.0), on GitHub's machines. No account, no
  paid service, no network while playing.
- The phone downloads only the chosen language, in six packs, the first chapters first.
- A line without a recording is said by the phone's own voice; if the phone has none, the text stands alone as before.
- 40 main people have a voice of their own; the other 400 share 71 voices, never two of the same talk.

## What was compared (30 December 2026)

| Program | Hindi | Indian English | Licence, and where it was read | Taken? |
|---|---|---|---|---|
| Kokoro-82M v1.0 | 4 voices, tried | by mixing (below) | Model and voices Apache-2.0: LICENSE inside the archive `kokoro-multi-lang-v1_0.tar.bz2` of the sherpa-onnx project; README of github.com/hexgrad/kokoro: "With Apache-licensed weights, Kokoro can be deployed anywhere from production environments to personal projects" | **yes** |
| Piper | 3 voices, not tried | none | The voices decide: `pratham` and `priyamvada` are CC BY-NC-SA 4.0 (their MODEL_CARD), so not for a sold game; `rohan` has a licence of IIT Madras that could not be read here. The project itself says "intended for personal use and text to speech research only" (docs/VOICES.md) | no |
| Indic Parler-TTS | yes, not tried | yes, not tried | Apache-2.0, but it is given out only after signing in on Hugging Face, and needs a graphics card for 14 hours of speech | no |
| AI4Bharat Indic-TTS | yes, not tried | yes, not tried | Code MIT (LICENSE on GitHub); the licence of its training voices was not found | later, perhaps |
| Meta MMS | yes, not tried | none | CC BY-NC: not for a sold game | no |
| Android's own voice | on most phones | on most phones | part of the phone | as a stand-in |

Programs used only while making: onnxruntime (MIT), misaki (Apache-2.0), spaCy (MIT), espeak-ng (GPL-3: a tool, nothing of it is in the
recordings), and for the checks Whisper (MIT) and Meta's omnilingual ASR (Apache-2.0).

**What the owner should read once before the first sale:** the model's own page and its VOICES.md on huggingface.co/hexgrad/Kokoro-82M.
This machine cannot open that site, so they were not read here. The README says that part of the training was "synthetic training data",
that is, speech made by other programs. The voices `af_sky` and `ff_siwis` are not used: the first name was once argued about because of
a real actress, the second was trained on recordings that ask to be named. No recording of a real person was given to the program:
new voices are made only by mixing the model's own.

## How a voice is made

`game/characters/voices.json`, one line a voice:

- `tone`: whose sound (a mix of the model's voices).
- `manner`: whose way of speaking. Mostly the Hindi voices, so that English also has an Indian melody.
- `size`: under 1 a bigger, deeper body; over 1 a smaller one (a child 1.15).
- `pace`: how fast. Old kings and the storyteller are slow.
- `phone`: the pitch when the phone's own voice stands in.

`speakers` in the same file says who has which voice. A list is a voice that grows older: the hero is a boy in chapters 1 and 2, a youth to
chapter 5, a man to 17 and grey in 18. To change somebody's voice, change his line, run
`python3 pipeline/voices/cast_voices.py --check`, and start the workflow: only his lines are made again.

`accent`: `light`, `medium` (now) or `full`: how Indian the English is. A program that listens understood all three.

`game/characters/say_names.json` is the pronunciation list: about 380 names and words, each with its Devanagari spelling. An English line
says "Dhritarashtra" as Hindi says धृतराष्ट्र. `preview/test_voices.mjs` fails when a name in a line is not on the list.

## In the game (`preview/src/audio/spoken.js`)

- The voice starts with the line and stops when the player taps on. The line stands as long as the voice needs, and never so short that
  it cannot be read.
- It comes from where the person stands. The storyteller and the hero himself speak close by.
- Music, birds, the crowd and the clatter step back while somebody speaks. His jaw moves with the sound.
- What is in brackets, "(from the river steps)", is never read out.
- One voice at a time: a line over somebody's head in the street is silent while a talk goes on.
- Settings > Sound: "Voices" on or off, "Voice volume".
- Nothing waits for a file: a line stands at most 1.2 seconds longer for one that is still being read, then the talk goes on.
- Letters, hints, menus and toasts are not read out. Lines with a blank ("The {place}: 40 paces north") have no recording: the phone's own
  voice says them.

## The files

A recording is named by its voice, its language and its words (`preview/src/audio/spoken_key.js`). A changed line therefore has no
recording until the next run, and never says the old words. Opus, mono, 24 kbit/s, about 3 kB a second. Worked out from the first 68
recordings (30 Dec 2026): English about 7 hours and 80 MB, Hindi about 9 hours and 95 MB; only the chosen language is downloaded. The true
numbers stand in `voices.txt` after the first full run.

`preview/voice_lines.mjs` makes the list; `pipeline/voices/make_voices.py` the recordings; `check_voices.py` checks them; `pack_voices.py`
packs them. The workflow **Voices** (`.github/workflows/voices.yml`) does all of it:

1. `what = samples`: six lines in both languages to listen to.
2. `what = lines`, `publish` on, from the branch `game-pipeline`: every new or changed line; the packs go to the release `voices`.
3. The next Android build takes the list from there.

## What the machine checks prove, and what not

They find a recording that is too short or too long for its words, has a hole, is too quiet, or is clipped; and a line in which a listening
program does not find the words again. They do **not** say whether a voice is pleasant, fits the person, or sounds natural, and the
listening programs do not know the old names well. A person has to listen: the workflow writes `to_listen_to.json`, the lines to begin with.
