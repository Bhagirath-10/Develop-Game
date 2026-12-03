# Rathayuga review preview (browser)

A small web page to **see and walk the real pipeline outputs**: the world tiles made by
`pipeline/tile_build.py` and the characters made by `pipeline/char_build.py`.
It is a review tool for the owner and testers. **It is not the game** (the game is made in Unity,
see `docs/design/14-engine-plan.md`), and the page says so on screen.

## What you see

- Every built tile near the start, at its true world place (1 km tiles, floating origin as in doc 14 B3).
  Tiles next to you load by themselves as you walk (only tiles that have been built).
- The ground mesh exactly as exported (`<id>_terrain.glb`), coloured by the ground kinds of `tile_build.py`.
- Walls, gates, palace, houses, huts, roads, river surface and fields. `tile_build.py` builds these in Blender
  but only exports the bare ground (doc 14 B4.1, request P1), so `build_assets.py` runs **the same layout code
  with the same seeds** (`tile_build.settlement_plan`, `city.py` builders) without Blender and writes
  `<id>_static.glb`. The colours are the `city.py` palettes, with the photo textures of `real.py`
  (plaster, timber, straw, sand) projected from the position.
- Trees from `<id>_placements.json`: the real tree models of `pipeline/tree/` near you (up to 140 m),
  simple shapes further away.
- The hero (the Sainik if built, else the first character) and up to 6 other built characters standing
  near the start with their names. The characters have no animations yet; the page swings the legs and arms
  in code so the hero can walk.
- Sky, sun with shadows, haze; HUD with tile id, position in km, speed, FPS; a small map from the tile renders.

## Run it on your computer

Needs Python 3 with `numpy` and `Pillow`, and Node.js 18 or newer. From the repository root:

```bash
# 1. build some tiles and characters (Blender as a Python module, see pipeline/), for example:
cd pipeline
GRID_M=10 SPP=8 python tile_build.py t_08_09
GRID_M=10 SPP=8 python tile_build.py t_09_09
BODY_BACKEND=mpfb CLOTH_SIM=0 python char_build.py p_sainik
cd ..

# 2. collect them for the page (writes preview/site/assets/)
python3 preview/build_assets.py              # all built tiles, or name some: ... t_08_09 t_09_09

# 3. bundle the page and serve it
cd preview
npm ci
npm run build
npm run serve                                # then open http://127.0.0.1:8765/
```

Use the same `GRID_M` for neighbouring tiles, or their edges will not meet exactly.

## Controls

| | keyboard / mouse | phone |
|---|---|---|
| walk | `W A S D` or arrows | drag on the left half of the screen |
| run | hold `Shift` (5 / 15 km/h, doc 09) | `RUN` button |
| fast review travel | `F` (56 km/h, flies over walls) | — |
| look | drag with the mouse, wheel to zoom | drag on the right half |
| views | `O` overview, `V` low flight, `N` next person, `Esc` back | — |
| other | `T` time of day, `L` names on/off | — |

Page options: `?q=low` (no shadows, for slow computers), `?shadows=0`, `?hero=bhima`, `?tiles=t_08_09,t_09_09`.

## Automatic test

```bash
cd preview && npm run build && node test_preview.mjs
```

It starts a small web server, opens the page in headless Chromium (Playwright), waits for the world,
takes screenshots (`out/aerial.png`, `overview.png`, `hero.png`, `npc.png`, `walking.png`, `walk_side.png`,
`seam.png`), holds `W` for 3 s and checks that the hero moved and is still on the ground, that the people
stand on the ground, that the two tiles meet at x = 9 km, and that there are no console errors.
Results: `out/report.json` (FPS, errors, positions). It exits with 1 when a check fails.
With software WebGL (no GPU) expect about 1 FPS; the checks allow for that.

## Files

- `build_assets.py` — collects tiles and characters from `pipeline/out/` into `site/assets/` + `manifest.json`
- `src/main.js` — page start, sky and light, walking, camera, HUD, minimap, test hooks
- `src/world.js` — tiles: ground, static town mesh, trees (near and far), floating origin, ground height
- `src/people.js` — characters: colours, arm pose, rigid clothes hung on bones, walk cycle, name tags
- `src/materials.js` — town and ground materials (box-projected photo textures)
- `site/index.html` — the page; `serve.mjs` — tiny static server; `test_preview.mjs` — the automatic test
