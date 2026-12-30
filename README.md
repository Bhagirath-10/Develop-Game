# Mahabharat-Game

> **Branches:** `main` = finished, tested work (ready to use).  `dev` = work in progress; parts are
> merged into `main` when they pass the tests.  (Moved here from the earlier repository `Develop-Game`;
> the full history came along.)
>
> **Workflows run only in a public repository.** This repository is private, so no workflow job runs
> here (every job checks that the repository is public). The farms run where the code is public.

**RATHAYUGA — Rise of a Maharathi** (working title; before, "Maharathi — Path of Dharma"):
an open-world game in the world of the Mahabharata, planned like GTA V / RDR2 / GTA VI.
This repository holds the **content farm**: tools that build the world map tiles, the
characters and realistic pictures on GitHub Actions in parallel, the game data (missions,
characters, world map) and the research and design documents.
**It is not a playable game yet**: the game project is starting in Unreal Engine 5.5 in `unreal/`
(see [docs/design/17-unreal-engine.md](docs/design/17-unreal-engine.md)); the earlier Unity project in `unity/` is superseded.

## What is here

| folder | what it is |
|---|---|
| `docs/design/` | design documents 00–07: review, characters tech, missions and progress, roster, world map, name, GitHub farm, decisions |
| `docs/research/` | research notes: geography, story, society |
| `game/` | game data: `missions/` (mission files), `schema/` (their format), `characters/roster.json`, `world/regions.json` |
| `pipeline/` | Blender (Python) builders: city, streets, characters (`char_build.py`), world tiles (`tile_build.py`) |
| `pipeline/tex/`, `pipeline/tree/`, `pipeline/chars/` | free textures, tree models and human models (licences in [ASSETS.md](ASSETS.md)) |
| `design/` | generators of the design screens |
| `unreal/` | the game: Unreal Engine 5.5 C++ project, import scripts (doc 17) |
| `unity/` | superseded Unity project, kept as the reference for the port |
| `tests/` | automatic checks |
| `.github/workflows/` | the workflows below |

## Workflows (the farm)

Every farm has three steps: **plan** (one job makes the list) → **one job per piece**, many at
the same time → **publish** (one job writes the pictures and a report to its own results branch).

| workflow | starts when | builds | results branch |
|---|---|---|---|
| `tests.yml` | every push | fast checks (scripts, textures, missions, roster, world data), then a Blender check | — |
| `render.yml` | `render.txt` changes | one job per picture of `render.txt` | `results` |
| `characters.yml` | `characters.txt` changes | one job per character (`priority 1`, `ids a,b`, `all`) | `results-characters` |
| `world.yml` | `world.txt` changes | one job per 1 km map tile (`chapter 1`, `settlement hastinapura`, `region a`, `tiles a,b`, `all`), then one stitched world map with an edge check | `results-world` |
| `preview.yml` | `preview/` changes, by hand, or from `nightly.yml` | the browser review preview (a viewer and walker, not the game): one job per tile and per character, then `build_assets.py`, the page bundle and a headless Chromium screenshot and walk test (`preview/test_preview.mjs`) | `results-preview` |
| `unreal.yml` | `unreal/` changes, or by hand | static checks; with the owner's engine token: compile, import, automation tests, Linux / Android packages; Windows only on the owner's own runner, by hand (doc 17) | — (artifacts) |
| `catalogue.yml` | called, or by hand | one page with all counts, the character sheet, the world map and the pictures | `results-catalogue` |
| `nightly.yml` | every night (once on the default branch), `nightly.txt` changes, or by hand | the whole chain: tests → world + characters side by side → review preview → pictures → catalogue | all of the above |

To build something: change the request file (`world.txt`, `characters.txt`, `render.txt`,
`nightly.txt`) on a branch and push, then open the results branch.

A line of `render.txt`: `name | script | SETTINGS` — `script` is `city_shot.py` (city) or
`street.py` (street with characters); settings: `W H` size, `SPP` samples, `CAM`/`TGT` camera,
`LENS`, `ELEV`/`AZ` sun, `SUN`/`SKY` light, `KELVIN`, `AIR` haze, `EXP`, `NCAST`.

## Run on your own computer

Needs Python 3.11.

```bash
pip install -r requirements.txt
```

```bash
python tests/test_static.py
```

```bash
python pipeline/tile_build.py t_09_09
```

```bash
python pipeline/run_shot.py aerial
```

Output goes to `pipeline/out/`.
