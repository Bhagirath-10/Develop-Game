# Assets and their licences

Everything in `pipeline/*.py`, `design/`, `tests/` and `docs/` was written for this project.
The files below come from other free projects.

## Photo textures (`pipeline/tex/`)

| file | from | licence |
|---|---|---|
| `PaintedPlaster017_Color.jpg` | ambientCG, "Painted Plaster 017" (resized to 2048x1024) | CC0 1.0 |
| `Wood049_Color.jpg` | ambientCG, "Wood 049" | CC0 1.0 |
| `WoodFloor050_Color.jpg` | ambientCG, "Wood Floor 050" | CC0 1.0 |
| `industrial_sunset_puresky_2k.hdr` | Poly Haven, "Industrial Sunset (Pure Sky)" | CC0 1.0 |
| `sand_albedo.jpg` | copied from the Godot demo projects repository (godotengine/godot-demo-projects, MIT) | as stated in that repository; check before selling a game |
| `wool_albedo.jpg` | copied from the Godot demo projects repository (converted from PNG) | as stated in that repository; check before selling a game |

## Trees (`pipeline/tree/`)

| file | from | licence |
|---|---|---|
| `tree_*.json.gz` | tree shapes made with ez-tree (dgreenheck/ez-tree) by `gen.mjs` | MIT (the tool); the shapes are its output |
| `tex/leaf_ash.png`, `tex/leaf_oak.png`, `tex/leaf_aspen.png` | leaf pictures shipped inside the ez-tree package | MIT package |
| `tex/oak_*.jpg`, `tex/willow_*.jpg` | bark textures shipped inside the ez-tree package (from ambientCG) | CC0 1.0 |

## Characters (`pipeline/chars/*.blend`)

The human models were made with the Blender add-on CharMorph and its MB-Lab based characters.
The models and their skin and eye textures in `pipeline/chars/db/` (copied from the CharMorph
character database) are under **AGPL-3.0**; the licence text is in
`pipeline/chars/db/LICENSE-characters.txt`. They are fine for these test pictures, but a game
that is sold needs its own characters (or a licence check) before release.
