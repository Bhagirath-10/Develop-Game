# What other people made, and its licences

## What the owner must do

1. Allow the two photos marked **replace** to be exchanged before the first sale.
2. Never let the game's people be built with anything but `mpfb` (see "Not in the game").
3. Ask for a link to `licences.txt` in the credits. Some licences ask that their text goes with every copy. The workflow already puts the file into the store app.

**In short: everything in the game may be used in a game that is sold.** Checked on 22 December 2026 in the packages and at their sources, not from memory.

## Program parts inside the game

| Part | Version | Licence |
|---|---|---|
| three.js (3D drawing) | 0.169.0 | MIT |
| three-mesh-bvh | 0.8.3 | MIT |
| n8ao (soft shadows) | 1.10.3 | ISC in its package file, CC0 in its licence file. Both are free |
| postprocessing | 6.37.8 | Zlib |
| meshoptimizer | 1.3.0 | MIT |

`node licences.mjs --list` in `preview/` reads this list from the finished game itself. It stops the release if a part with a licence we have not allowed comes in.

## The spoken lines

| Part | Licence |
|---|---|
| The recordings, made with the voice model Kokoro-82M v1.0 and its own voices | Apache License 2.0 (model and voices) |

The recordings are ours to sell with the game. The model itself is not in the game. How they are made, what was compared, and what the owner should still read once: [the design page on voices](../design/25-voices.md).

## Letters

| Font | Licence |
|---|---|
| Noto Sans Devanagari 5.3.0 | SIL Open Font License 1.1 |
| Tiro Devanagari Hindi 5.3.0 | SIL Open Font License 1.1 |

May be used in a sold game; the font alone may not be sold.

## Pictures and models

| What | From | Licence | |
|---|---|---|---|
| Bodies of the people | MPFB2 and MakeHuman data | CC0 | fine |
| Plaster, timber, straw | ambientCG | CC0 | fine |
| Tree shapes, leaves | ez-tree, Daniel Greenheck | MIT | fine |
| Bark | ambientCG, by way of ez-tree | CC0 | fine |
| Sand (`sand.jpg`) and wool (`wool.jpg`) | computed by the project's own program, `pipeline/make_tex.py`; no photo in them (they took the place of two photos whose photographer nobody knew) | ours | fine |
| Clothes, towns, animals, props, movements | made for this game | ours | fine |
| Music and sounds | made by the game's own program, no recordings | ours | fine |

## Tools: used to make the game, not inside it

esbuild (MIT), glTF-Transform (MIT), sharp (Apache 2.0), Blender (GPL), MPFB2's program (GPL), MakeHuman's program (AGPL), Poly Haven sky pictures for test renders (CC0), Gradle and Google's Android tools. The licences of these programs do not touch what is made with them.

## Not in the game, and it must stay out

`pipeline/chars/` also holds bodies made with **CharMorph / MB-Lab**. Their licence, AGPL, could force you to give away the source of the whole game. The game page does not use them: `page_build.py` builds the people with `BODY_BACKEND=mpfb`, and that is the default in `char_build.py` too. Only somebody who asks for `BODY_BACKEND=charmorph` gets them; never do that for the game's people.

## The epic itself

The Mahabharata is thousands of years old and free for all. **Translations are not all free.** Ours was written new for the game; the old English translation by Ganguli, which our notes cite, is out of copyright. Do not copy sentences from modern translations or from television series.
