# 17 · Unreal Engine 5.5: the game project in `unreal/`

The owner chose **Unreal Engine 5** for the game. This document describes Phase 1: the Unreal 5.5 C++
project in `unreal/`, how the farm's outputs get into it, the workflow `unreal.yml` that builds it, the
one-time steps only the owner can do, and the plan for porting the Unity C# code.

Written on 2026-12-04. The project was written **without an Unreal Engine** (the writing session could not
download one). Everything was checked by `tests/test_unreal.py` (static checks, no engine). **The first real
compile happens in the first CI run that has the engine token** (see "What is checked where").

Numbering: this is **doc 17**, the next free number after 16 (`16-player-feedback.md`).

## Decision

| question | answer |
|---|---|
| engine | **Unreal Engine 5.5** (C++ module `Rathayuga`, Blueprints only for content later) |
| replaces | doc 14's Unity 6 URP plan. `unity/` stays in the repository, marked **superseded** (`unity/README.md`). Its C# code and `engine-tests/` remain the reference for the port and keep checking the game data in `tests.yml` until the port is done. |
| why | PC look (Lumen, Nanite, virtual shadow maps, TSR) close to GTA VI / RDR2 without writing our own renderer; Large World Coordinates (no floating origin code); Android and iOS from the same project; Epic ships Linux engine images, so CI can compile and package without the owner's PC. |
| PC | Windows DX12 SM6 (Linux Vulkan SM6 for CI and Steam Deck later): Lumen GI + reflections, Nanite, virtual shadow maps, TSR |
| phones | Android arm64, Vulkan with OpenGL ES 3.1 fallback, ASTC textures, min SDK 26 (Android 8), target SDK 36; mobile renderer with forward shading and MSAA, no Lumen / VSM / distance fields |
| iOS | later: needs a Mac and an Apple developer account (owner step 5) |
| package name | `com.rathayuga.game` (**placeholder**, owner step 6) |

## Project layout

```
unreal/
  Rathayuga.uproject              UE 5.5, module Rathayuga, plugins EnhancedInput, Interchange, Niagara, Python, Editor Scripting
  Config/
    DefaultEngine.ini             maps, game mode, renderer (Lumen, Nanite, VSM, TSR, mobile), Windows/Linux RHIs, Android, iOS
    DefaultGame.ini               project id, packaging (IoStore, map to cook, GameData staged), game mode and character tuning
    DefaultInput.ini              Enhanced Input classes, virtual sticks for touch
    DefaultEditor.ini             Python plugin
    DefaultDeviceProfiles.ini     Android, Android_Low, Android_High, Windows, Linux scalability
    Android/AndroidEngine.ini     phone renderer switches
  Source/
    Rathayuga.Target.cs           Game target
    RathayugaEditor.Target.cs     Editor target
    Rathayuga/
      Rathayuga.Build.cs, Rathayuga.h/.cpp        module, log category, RathayugaPlatform::IsPhoneTier / WantsTouchControls
      RathayugaCoords.h/.cpp                      world km <-> Unreal cm, tiles, glTF axes, placements
      RathayugaDataSubsystem.h/.cpp               game/ JSON (roster, regions, locations, missions) as a game-instance subsystem
      RathayugaTileStreamerLogic.h/.cpp           the ring/hysteresis/pin/cap rules (plain C++, port of TileStreamer.cs)
      RathayugaTileStreamer.h/.cpp                actor: loads tile data assets asynchronously, spawns/destroys tile actors
      RathayugaTileData.h/.cpp                    data asset of one tile (ground, town, colliders, instances, trees, props, animals)
      RathayugaTileActor.h/.cpp                   builds a tile from its data asset (static meshes, HISM instances, animals)
      RathayugaHeroData.h/.cpp                    data asset of the playable hero (mesh, clips, axis fix)
      RathayugaCharacter.h/.cpp                   third-person hero: spring arm, walk 5 km/h, run 15 km/h, aim, shoot, interact
      RathayugaInput.h/.cpp                       Enhanced Input actions and mappings, built in code (keyboard/mouse + gamepad)
      SRathayugaTouchControls.h/.cpp              Slate touch buttons USE, SHOOT, RUN, AIM (sticks from the virtual joysticks)
      RathayugaPlayerController.h/.cpp            adds the touch buttons on touch devices
      RathayugaGameMode.h/.cpp                    spawns streamer + environment, places the player, smoke test
      RathayugaShots.h/.cpp                       screenshot mode for CI (-RathayugaShots=<dir>): fixed views, report.json
      RathayugaEnvironment.h/.cpp                 sun, sky atmosphere, sky light, height fog
      RathayugaInteractable.h/.cpp                interface for things the player can use
      Tests/                                      automation tests Rathayuga.* (19)
  Scripts/
    fetch_assets.py               CI: newest pipeline artifacts of the other workflows -> pipeline/out
    prepare_assets.py             pipeline/out -> a clean import bundle (bundle.json + simple glbs), no engine needed
    import_assets.py              inside the editor: bundle -> materials, meshes, data assets, map L_Hastinapura (idempotent)
    sync_game_data.py             game/ -> Content/GameData (minified JSON, staged into packages); --check
    check_test_report.py          reads the automation report, fails on a failed test or too few tests
    shots_summary.py              CI pictures: attempts, pictures and the settings the game reported -> README, report.json
    ci_docker.sh                  runs one command inside the engine container
  Content/Rathayuga/Maps/         L_Hastinapura.umap (made by import_assets.py, not committed)
```

Not committed (`unreal/.gitignore`): `Binaries/`, `Intermediate/`, `Saved/`, `DerivedDataCache/`,
`Content/GameData/`, `Content/Rathayuga/Imported/`, the generated map. The game's content is always rebuilt
from the farm's outputs, so the repository stays text only.

## Coordinates

One world unit system for everything, written in `RathayugaCoords.h` and mirrored in `import_assets.py`:

| what | rule |
|---|---|
| world | kilometres from the map's south-west corner, `x_km` east, `y_km` north, `z_m` up (doc 04, `regions.json`) |
| Unreal | centimetres, X forward, Y right, Z up (left-handed) |
| origin | world (8, 8) km = Unreal (0, 0, 0), the same origin as `regions.json` `map.origin` |
| world -> Unreal | `X = (x_km - 8) * 100000`, `Y = -(y_km - 8) * 100000`, `Z = z_m * 100` (north is -Y) |
| tile `t_XX_YY` | 1 km square; its south-west corner is at `X = (XX - 8) * 1e5`, `Y = -(YY - 8) * 1e5`; it covers X 0..+1e5, Y -1e5..0 from there |
| glTF -> Unreal | position `(x, y, z) m -> (x, z, y) * 100 cm` (glTF z = south = Unreal +Y); rotation quaternion `(x, y, z, w) -> (-x, -z, -y, w)` |
| placements | `rot` radians about up; Unreal yaw = `-rot` in degrees; `rot = 0` faces south (+Y) |
| floating origin | **not needed**: Unreal 5 uses double precision (Large World Coordinates). The 16 x 16 km map is far inside its range. `FloatingOrigin.cs` is not ported. |

Start point: the school of arms in Hastinapura, world (8.68, 9.28) km, the same as the review preview
(`preview/build_assets.py`). The ground height there comes from the tile at import time.

**Import axis check.** glTF importers differ in axis and unit handling. `import_assets.py` measures the
imported ground of the first tile and compares it with the expected box (X 0..1e5, Y -1e5..0). It finds a
yaw in 90° steps and a scale (1, 100 or 0.01), stores it in each tile data asset (`ImportFix*`), and the
tile actor applies `Fix * Placement` to every instance. A ground that comes in re-centred or on its side is
reported as an error, not guessed.

## Streaming

**Why not World Partition.** Our world is made of 1 km tiles that the farm builds one by one, and the
missions pin tiles (doc 14, B6.5). World Partition wants the whole world as actors in one editor map and
its own grid; every farm rebuild would mean re-saving thousands of external actors. Instead each tile is
**one data asset** loaded by path, and a small streamer decides which tiles are near:

| tier | ring | tiles kept at most | pins | who |
|---|---|---|---|---|
| phone | 3 x 3 (radius 1) | 15 | 4 | Android, iOS, or `-RathayugaPhone` |
| pc | 5 x 5 (radius 2) | 35 | 8 | everything else, or `-RathayugaPc` |

Rules (ported from `TileStreamer.cs`, same test cases): load the ring nearest first; unload only 250 m
beyond the ring edge (hysteresis); a teleport unloads the old area at once; tiles the map does not have are
never requested; pinned tiles stay; above the cap the farthest unpinned tiles go first. Loading uses
`UAssetManager::GetStreamableManager().RequestAsyncLoad`; a tile whose data asset is missing is remembered
and not requested again. Tiles already placed in the map are adopted, not spawned twice.

A tile actor builds: the ground (one mesh, one material slot per ground layer), the town (one mesh,
flattened from the farm's GPU instances), invisible colliders, hierarchical instanced meshes for trees and
props (cull distance shorter on phones), and animals (skeletal meshes playing their loop; 40 on phones,
150 on PC per tile at most).

## Rendering and platforms

- **PC**: Lumen GI and reflections, Nanite on (the import turns it on for ground and town meshes), virtual
  shadow maps, TSR, no static lighting, filmic tonemapper. One movable sun with sky atmosphere and a
  real-time sky light (`RathayugaEnvironment`), height fog.
- **Phones**: the mobile renderer (forward, MSAA). `AndroidEngine.ini` and the `Android` device profile
  turn off Lumen, virtual shadows and distance fields, shorten view distance to 0.6 and use two cascades.
  `Android_Low` and `Android_High` move that down and up. The game code also picks the phone tier (smaller
  ring, fewer animals, shorter culling).
- **Android packaging**: arm64 only, Vulkan + GLES 3.1, ASTC, sensor landscape, min SDK 26, target SDK 36.
- **Game data in packages**: `sync_game_data.py` copies `game/` minified into `Content/GameData`, staged as
  plain files in every package (`DirectoriesToAlwaysStageAsUFS`). The mission files shrink from 152 MB to
  about 5 MB because many are padded with whitespace.

## Input

All actions are Enhanced Input actions made in C++ (`RathayugaInput.cpp`), so there are no binary
`.uasset` input files to keep in git:

| action | keyboard / mouse | gamepad | touch |
|---|---|---|---|
| Move | W A S D | left stick | left virtual stick |
| Look | mouse | right stick | right virtual stick |
| Run (hold) | Left Shift | left shoulder | RUN (toggles) |
| Run toggle | Caps Lock | left stick click | — |
| Interact | E | face button left (X / Square) | USE |
| Aim (hold) | right mouse | left trigger | AIM (hold) |
| Shoot | left mouse | right trigger | SHOOT |
| Jump | Space | face button bottom (A / Cross) | — |

Touch controls show on Android and iOS, or anywhere with `-RathayugaTouch`.

## Character

`ARathayugaCharacter`: third-person camera on a spring arm (4.2 m, shoulder offset, a little longer and a
wider field of view when running, 2.2 m and 70° when aiming), walk **5 km/h** and run **15 km/h** like the
preview, interact trace 2.5 m, shot trace 50 m (events `OnShot` / `OnInteracted` for Blueprints). It waits
without falling until the ground below has loaded. The hero's mesh and clips come from the data asset
`DA_Hero` (idle, walk, run, bow hold, bow release, picked by speed); without it a capsule still walks, so
the game always starts. Speeds and camera numbers are `Config` properties in `DefaultGame.ini`.

## Asset flow

```
farm workflows (world.yml, characters.yml, preview.yml)          artifacts: tile-*, preview-tile-*, world-textures,
        |                                                                   char-files-*, preview-char-*, preview-props, preview-animals
        v
fetch_assets.py  (newest, not expired)  ->  pipeline/out/          missing pieces are built in the same job with Blender
        v
prepare_assets.py (numpy, no engine)    ->  bundle/ + bundle.json
        v
import_assets.py  (inside UnrealEditor-Cmd, Python)  ->  /Game/Rathayuga/Imported/... + map L_Hastinapura
```

**prepare_assets.py** turns the farm's glbs into what any importer reads well: per tile one ground glb
(one slot per layer, base first), one town glb (GPU instances and quantized positions baked in, flat
normals, 8-bit vertex colours) and one collider glb; props split into LOD0 / LOD1; animals without the
LOD1 mesh; trees as one glb per part; the hero glb as is; all materials in one table in `bundle.json`.

**import_assets.py** (idempotent: every run deletes `/Game/Rathayuga/Imported` and the map and makes them again from the bundle; nothing else is touched):
1. master materials `M_RY_Surface`, `M_RY_TerrainLayer` (masked with temporal dither on the vertex alpha,
   a small lift so layers do not flicker) and `M_RY_Foliage`, then one material instance per bundle material;
2. trees, props, animals (skeletal meshes and their clips), each file in its own folder;
3. tiles: meshes, the axis check, one `DA_<tile>` data asset per tile;
4. the hero: mesh, clips, `DA_Hero`;
5. the map `L_Hastinapura`: environment, streamer, player start at the school of arms, the tiles placed.

It writes `Saved/RathayugaImport/report.json` (what was made, warnings, errors). `RATHAYUGA_BUNDLE` points
to the bundle; `RATHAYUGA_NO_MAP=1` skips the map.

To run it on your own PC with Unreal 5.5 installed:

```
python3 unreal/Scripts/prepare_assets.py --src pipeline/out --trees preview/site/assets/trees --tiles t_08_09,t_09_09 --hero p_sainik --out bundle
python3 unreal/Scripts/sync_game_data.py --src game --dst unreal/Content/GameData
set RATHAYUGA_BUNDLE=<full path>\bundle
UnrealEditor-Cmd.exe unreal\Rathayuga.uproject -run=pythonscript -script=<full path>\unreal\Scripts\import_assets.py
```

## CI: `.github/workflows/unreal.yml`

Starts **by hand only** (inputs: tiles, hero, Android yes/no, a different engine image): no push, no pull request, no
schedule. Every job carries the same public-only gate as the other workflows, so the private repository never runs it.
After a change in `unreal/`, run `python3 tests/test_unreal.py` yourself.

**The engine's source stays private.** Epic's licence limits who may see it, and the logs, summaries and artifacts of a
public repository are open to everyone. Compilers quote the lines around an error and the engine's assertions quote the
expression that failed, so everything the engine tools say passes `unreal/Scripts/public_log.py` (inside `ci_docker.sh`).
It shows exit codes, errors in our own files (file, line, the compiler's sentence; a name only when it stands in our own
line), where our files led to an error inside the engine, our own log lines (`LogRathayuga`, the import script), test
results and plain reasons (disk full, no memory, a crash). The rest is counted, not shown. No step reads or lists the
engine's files, and its logs and its test report page are not uploaded. Never add a step that does, not even to look
something up: do that on your own machine. To see a full message, build there too (`ci_docker.sh` hides nothing outside
GitHub's machines; on Windows see `unreal/Saved/Logs`).

| job | runs on | does |
|---|---|---|
| `static` | ubuntu-latest | `python3 tests/test_unreal.py`: all static checks (below). No engine. |
| `check` | ubuntu-latest | Is the secret `EPIC_GHCR_TOKEN` set? If not: a **notice** and the engine jobs are **skipped** (the run stays green). Decides Linux/Android targets and whether the Windows job may run. |
| `assets` | ubuntu-latest | `fetch_assets.py` gets the newest farm outputs; what is missing (tiles, props, animals, hero, textures) is built here with Blender; preview trees; `prepare_assets.py` -> artifact `unreal-input-assets`. |
| `linux` (matrix `linux`, `android`) | ubuntu-latest, or the variable `UE_LINUX_RUNNER` | Frees disk, logs in to `ghcr.io` with the token (stdin), pulls `ghcr.io/epicgames/unreal-engine:dev-slim-5.5.x`, compiles `RathayugaEditor` and `Rathayuga`, imports the assets and builds the map, runs `Automation RunTests Rathayuga` headless (linux leg), packages Linux and starts it headless for a 90 s smoke test, packages the Android APK (android leg, only if the image has the Android platform; else a notice). Caches the derived data. |
| `pictures` | ubuntu-latest (no container, no GPU) | Only when the linux leg made the package, or by hand with `pictures_from_run` (the package of an earlier run, no rebuild). Installs Xvfb and Mesa's software Vulkan (lavapipe), starts the packaged game in the screenshot mode (below) with `-SkipVulkanProfileCheck -AllowCPUDevices`, pushes the pictures, the game's report, each attempt's log tail and a README to the branch `results-unreal`, artifact `unreal-pictures`. No picture is a warning, not a failure (see Risks). |
| `windows` | `[self-hosted, windows, unreal]` | Only when `UE_WINDOWS_RUNNER` is `true` **and** the owner (or `UE_WINDOWS_ALLOWED_ACTOR`) started the run by hand. Compile, import, tests, Win64 Development + Shipping packages, smoke test. |

Artifacts: `rathayuga-linux.tar`, `rathayuga-android-arm64.apk`, `rathayuga-win64.zip`,
`unreal-test-reports` (test results, smoke result, import report), `unreal-test-reports-windows` and
`unreal-pictures` (pictures, reports, log excerpts).

### Pictures

The runners have no GPU, so the job `pictures` renders the packaged Linux game on the CPU with Mesa's Vulkan driver
lavapipe, in a virtual X screen (Xvfb) at 1280x720:

    xvfb-run Linux/Rathayuga.sh -RathayugaShots=<dir> -RathayugaShotsWarmup=40 -RathayugaShotsFrames=24
        -RathayugaShotsMaxMinutes=45 -vulkan -ResX=1280 -ResY=720 -windowed -ExecCmds="sg.* ..." -unattended -nosound

`ARathayugaShotDirector` (`RathayugaShots.h`, spawned by the game mode only with `-RathayugaShots`) waits until the hero
stands on the ground, no tile is pending, every tile actor is built and nothing is loading; lets 40 frames pass
(pipeline compiles, Lumen, TSR, exposure); then for each view places the camera, sets the sun, waits 24 frames, saves
a screenshot without UI (`FScreenshotRequest`) and waits for the file; it writes `report.json` after every view (views,
camera, sun, frame times, graphics API, device, feature level, the `sg.*`, Lumen, Nanite, shadow, AA and screen
percentage settings as the engine has them) and quits. Views: the hero's follow camera at the school of arms; a 3/4
view from 30 m over the school to the houses; street level in the main street of Hastinapura; the town from 230 m;
the 3/4 view again with a low evening sun.

Attempts, each only if the one before did not get every picture: 1. `lumen_medium`: `sg.*` medium, GI and
reflections high (the lowest levels that keep Lumen on), screen percentage 100; 2. `basic_sm5`: no Lumen (screen-space
reflections), no virtual shadow maps, no Nanite, `-sm5`; 3. `offscreen_sm5` (only if 1 and 2 made none): as 2 with
`-RenderOffscreen` instead of the X screen. The README on `results-unreal` names the attempt and the settings every
picture used, and why an attempt made fewer or none (from the game's report and log); the lavapipe device and its
features (`vulkaninfo`) are recorded there too. Linux packages carry Vulkan SM5 shaders next to SM6 for this
(`DefaultEngine.ini`): lavapipe may lack features SM6 needs.

### What is checked where

| checked by `tests/test_unreal.py` (no engine) | needs the first engine run |
|---|---|
| `.uproject` JSON, plugins; Build.cs / Target.cs class names, module names, UE 5.5 build settings | that the C++ compiles and links (UHT, includes, API names of UE 5.5) |
| every .cpp has its .h and includes it first; `#pragma once`; one `GENERATED_BODY` per reflected type; `.generated.h` last; exported classes; balanced braces | that the automation tests pass in the engine |
| automation test names unique, all `Rathayuga.*`, editor context, inside `WITH_DEV_AUTOMATION_TESTS`; all `TileStreamerTests.cs` cases mirrored | that Interchange imports the glbs with the axes and names `import_assets.py` expects |
| config sections and values (maps, game mode, Lumen, Nanite, VSM, TSR, Android SDKs, ASTC, arm64, device profiles, packaging); `Config` keys exist as `Config` properties | that the map builds and the packaged game starts (smoke test) |
| input: every action has keyboard/mouse and gamepad keys; touch buttons; virtual sticks; every action bound | look on screen, frame rate on phones |
| walk/run speeds and start point agree with the preview; origin agrees with `regions.json` | that the Android toolchain accepts target SDK 36 |
| every property `import_assets.py` sets exists in the C++ data assets; asset paths agree | |
| workflow: the exact gate on every job, started by hand only, Windows only by the owner, the token only via stdin, no other secrets, artifact names, nothing of the engine's source in a log or artifact | |
| Python scripts compile; shell syntax; `prepare_assets.py` on a synthetic tile (quantized positions, node transform, GPU instances, layers, start height); import helpers; game data sync | |
| no tokens or e-mail addresses in `unreal/`, the workflow or this document | |

## Owner steps

Only the owner can do these. Steps 1 and 2 turn on the engine jobs; until then the workflow runs only the
static checks and says so in a notice.

1. **Epic account and the Unreal source access.** Sign in at epicgames.com, open *Account → Apps and
   Accounts → Connections*, connect the GitHub account **Bhagirath-10**. GitHub then sends an invitation to
   the **EpicGames** organization (by e-mail and on github.com/EpicGames): **accept it**. This gives access to
   the engine source and the engine container images.
2. **Token for the engine images.** On GitHub: *Settings → Developer settings → Personal access tokens →
   Tokens (classic) → Generate new token (classic)*, scope **`read:packages`** only, a sensible expiry.
   In this repository: *Settings → Secrets and variables → Actions → New repository secret*, name
   **`EPIC_GHCR_TOKEN`**, value the token. Never paste the token anywhere else.
   Optional variable `EPIC_GHCR_USER` if the token belongs to a different GitHub account than the
   repository owner.
3. **Windows builds (optional).** Either:
   - **your own Windows PC as a self-hosted runner**: install Unreal 5.5 (Epic Games Launcher), Visual
     Studio 2022 with the "Game development with C++" workload, Python 3.11; then *Settings → Actions →
     Runners → New self-hosted runner → Windows*, follow the commands, and give it the labels
     `self-hosted`, `windows`, `unreal`. Add the repository **variable** `UE_WINDOWS_RUNNER` = `true`.
     If Unreal is not in `C:\Program Files\Epic Games\UE_5.5`, set the variable `UE_ROOT_WIN` to its folder.
     The job runs only when you start the workflow by hand (*Actions → Unreal → Run workflow*); to let one
     other account start it, set `UE_WINDOWS_ALLOWED_ACTOR` to that account name;
   - or a **paid larger GitHub-hosted Windows runner** (*Settings → Actions → Runners*, organization
     plans) with Unreal installed by a setup step. Not set up here, because installing the engine on every
     run takes long and needs the Epic launcher or source build.
4. **Bigger Linux runner (optional).** If the free runner runs out of disk or time, create a larger
   GitHub-hosted Linux runner and set the variable `UE_LINUX_RUNNER` to its label.
5. **iOS (later).** Needs a Mac with Xcode (as a self-hosted runner or by hand) and a paid Apple developer
   account for signing. Not in this workflow.
6. **Package name.** `com.rathayuga.game` is a placeholder. Before the first Google Play upload, choose the
   final name (it can never change after the first upload) and put it in `DefaultEngine.ini`
   (`PackageName`) and the iOS bundle id.

## Porting plan (Unity C# -> Unreal C++)

Phase 1 (this change) ported what the walking game needs: world coordinates (`WorldPos`, `Vec3d`), the data
loaders for roster, regions, locations and mission headers (`GameData`, `Roster`, `LocationDb`,
`WorldMap`), and the tile streamer rules (`TileStreamer`). `FloatingOrigin` is not needed.

Order for the rest (C# lines today, rough C++ size):

| step | C# (unity/Assets/Rathayuga/Code/Runtime) | lines | Unreal shape |
|---|---|---|---|
| 2 | Core: `GameClock`, `SeededRandom`, `EventBus`, `Services`/`ServiceHub` | ~1,450 | game-instance subsystems; `EventBus` -> multicast delegates; services -> subsystems |
| 3 | Data: `ItemDb`, `MountDb`, rest of `Roster` / `DataJson` | ~830 | into `FRathayugaGameData` |
| 4 | World: `Population`, `WeatherTable`, `KingdomDb` | ~1,000 | world subsystem + data |
| 5 | Missions: `MissionDb`, `MissionRunner`, `ConditionEval`, `ActionExec`, objectives, triggers, dialogue, `JourneySkip` | ~5,400 | plain C++ core (testable without a world) + a world subsystem that ticks it |
| 6 | Save: codec, canonical JSON, migrations, slots, validator, stores | ~1,900 | plain C++ + `USaveGame`-free file store (our own JSON format stays) |

Tests move with their code. `engine-tests/` (dotnet, 6,800 lines) maps to automation tests:

| engine-tests | Unreal test group |
|---|---|
| `Core/FloatingOriginTests` | dropped (Large World Coordinates); `Rathayuga.Coords.*` covers the conversions |
| `World/TileStreamerTests` | `Rathayuga.TileStreamer.*` (**done**, same cases) |
| `World/LocationDbTests`, `WorldMapTests` | `Rathayuga.Data.*` (**started**: real files, location formats) |
| `Core/*` (clock, event bus, services) | `Rathayuga.Core.*` |
| `Data/*` (items, mounts, roster) | `Rathayuga.Data.*` |
| `World/PopulationTests`, `WeatherAndKingdomTests` | `Rathayuga.World.*` |
| `Missions/*` incl. `SchoolOfArms`, `FailRetry`, `Replay`, `JourneySkip`, `ObjectiveTypes` (with `FakeWorld`) | `Rathayuga.Missions.*` (a fake world in C++) |
| `Save/*` | `Rathayuga.Save.*` |
| `Robot/MissionRobot` (plays every mission) | `Rathayuga.Robot.*`, a complex automation test over all mission files |

When a group is ported and green in CI, its C# folder is no longer the reference; when all are ported,
`tests.yml` can stop running `dotnet test engine-tests` (a separate change, by the owner's choice).

## Risks

| risk | what happens | what we do |
|---|---|---|
| **The first compile will have errors.** About 4,900 lines of C++ were written without a compiler. | the `linux` job fails at "Compile" | the static test catches the usual slips (names, pairs, generated headers, braces); the rest are fixed from the CI log in one or two rounds |
| **Engine image size and disk.** The 5.5 dev images are large (tens of GB); a free runner has ~14 GB free on `/` and more on `/mnt`. | pull or build runs out of space | the job deletes unused tools and moves docker data to `/mnt`; it tries the slim image first; else set `UE_LINUX_RUNNER` (owner step 4) |
| **Android may be missing from Epic's Linux image.** | no APK | the job checks and skips Android with a notice; build the APK on the Windows runner or give an image with Android (`ue_image` input) |
| **Target SDK 36 vs the UE 5.5 Android toolchain.** UE 5.5 was made for SDK 34/35. | Gradle or the manifest step may refuse 36 | for test builds set `TargetSDKVersion=35`; Google Play needs 36 for uploads from 31 August 2026, which may need UE 5.6+ or a Gradle override |
| **Interchange axes and asset names.** Importers differ in axis, unit and naming. | meshes turned, scaled or not found | the axis check measures and corrects or reports; assets are found by class inside their own folder, not by name |
| **Shader compile time vs the 6 h job limit.** The first cook compiles many shaders. | timeout | derived data is cached between runs (`actions/cache`); only 2 tiles by default; a bigger runner if needed |
| **Self-hosted runner security.** A public repository with a self-hosted runner can run strangers' code. | someone's pull request runs on the owner's PC | no pull request triggers at all; the Windows job runs only when started by hand by the owner (or one allowed account) and only with `UE_WINDOWS_RUNNER=true` |
| **Mission files padded with whitespace** (152 MB in `game/missions`). | big packages | `sync_game_data.py` minifies (152 MB -> 5.4 MB); the files in `game/` were not changed |
| **Software rendering for the pictures.** lavapipe runs on the runner's CPU. Found in December 2026 (UE 5.5.4, Mesa 26.2 lavapipe): the engine skips CPU devices unless `-AllowCPUDevices` (VulkanRHI.cpp); with it the game starts, then lavapipe crashes inside `vkCreateComputePipelines` on the engine's first compute shader (a UAV clear), also with PSO precaching, pipeline caches, 16-bit ops, robust buffer access and async compute off; the SM5 path stops on an incomplete default material. | no Unreal pictures from GitHub's runners | the job reports it as a warning with the log tails; real pictures need a GPU: a self-hosted Linux runner with a GPU (`UE_LINUX_RUNNER`) or the owner's Windows machine (`UE_WINDOWS_RUNNER`). The compile, the 19 automation tests, the cook and the `-nullrhi` smoke test still prove the build. |
| **Farm artifacts expire** (kept a few days). | nothing to import | the `assets` job builds what is missing with Blender (slower) |
| **Doc number.** The task named doc 20; the next free number was 17. | — | this document is 17 |
