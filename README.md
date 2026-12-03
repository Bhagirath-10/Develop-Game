# Develop-Game

**Maharathi — Path of Dharma**: an open-world game idea based on the Mahabharata.
This repository holds the tools that make the realistic 3D pictures of the game world
(the city of Hastinapura, its streets, people and maps), the game design screens, and the
research notes. It is not a playable game yet.

## What is here

| folder | what it is |
|---|---|
| `pipeline/` | Blender (Python) code that builds the whole city and renders pictures |
| `pipeline/tex/`, `pipeline/tree/`, `pipeline/chars/` | free textures, tree models and human models (licences in [ASSETS.md](ASSETS.md)) |
| `design/` | generators of the design screens (organisations, jobs, levels, city boards) |
| `docs/research/` | research notes: geography, story, society |
| `tests/` | automatic checks |
| `.github/workflows/` | the two workflows below |

## Workflows

### 1. Tests (`.github/workflows/tests.yml`)

Runs on every push and pull request.

1. **Fast checks**: every script compiles, `render.txt` is valid, every texture and its
   licence line is in the repository, the design screens are written.
2. **Blender check**: builds the whole city and renders three small pictures (from the air,
   top-down map, street with one character), then checks the pixels.

### 2. Render pictures (`.github/workflows/render.yml`) — for speed

One computer needs 3 to 15 minutes per picture. This workflow renders **every line of
`render.txt` on its own GitHub runner at the same time**, so ten pictures take about as long
as one.

1. Change `render.txt` on a branch and push.
2. Wait for the run "Render pictures" on the Actions page.
3. The pictures are on the branch **`results`**, folder `renders/`, with a contact sheet.

A line of `render.txt`:

```
name | script | SETTINGS
```

`script` is `city_shot.py` (city, no close-up people) or `street.py` (street with the
characters). Main settings: `W H` size, `SPP` quality (samples), `CAM` and `TGT` camera place
and target, `LENS`, `ELEV` and `AZ` sun height and direction, `SUN` and `SKY` light strength,
`KELVIN` sun colour, `AIR` haze, `EXP` exposure, `NCAST` number of characters (street only).

## Run on your own computer

Needs Python 3.11.

```bash
pip install -r requirements.txt
```

```bash
python tests/test_static.py
```

```bash
python pipeline/run_shot.py aerial
```

The picture is written to `pipeline/out/`.
