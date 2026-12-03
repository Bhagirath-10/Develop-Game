# 14 · Engine plan: the Unity 6 URP project

**RATHAYUGA — Rise of a Maharathi.** This document is the plan for the game program itself: how the
Unity project is laid out, how the files from our Blender pipeline get into it, how the world streams
around the player on phones and PCs, how the mission files run, how saving hooks in, how the project is
built on GitHub, and the **first playable milestone**:

> Walk around Hastinapura tiles `t_08_09` and `t_09_09` as the Sainik and play `ch01_school_of_arms`.

It agrees with: doc 07 (decisions: Unity 6 URP, three heroes, public repository), doc 01 (character
budgets, engine choice), doc 02 B11/B14 (checkpoints, the mission runner), doc 04 C3/C7/C8 (tiles,
floating origin, build rings), doc 06 (GitHub farm), doc 08 C12.7 (battle caps), doc 09 C14 (mount
budgets), doc 10 C17 (items in Unity), doc 11 C11/C18 (save file, input), doc 12 C18/C19 (crowd caps).

---

## How to read this document

| tag | meaning |
|---|---|
| **[GTA]** | how GTA V, RDR2 or GTA VI does it (from a source; "search extract" = only the search engine's summary could be read) |
| **[EPIC]** | a fact of the epic or the period (few here; this is a technical document) |
| **[TECH]** | a technical fact: checked in **our own repository files**, or in the documentation of Unity, GameCI, GitHub, Google or Apple. (It was [ARCH] here before doc 15; the other documents use [ARCH] for archaeology.) |
| **[GUESS]** | an estimate. It must be measured on real devices or real builds |
| **[DESIGN]** | our decision. It can change |

Words used often:

| word | meaning |
|---|---|
| **tile** | one 1 km × 1 km square of the map, built by `pipeline/tile_build.py` (doc 04 C3) |
| **ring** | the square of tiles loaded around the player: 3 × 3 on phones, 5 × 5 on PC |
| **streaming** | loading what is near and dropping what is far, while the game runs |
| **floating origin** | moving the whole world back near the point (0, 0, 0) so 32-bit numbers stay exact |
| **instancing** | drawing many copies of one model (for example 3,000 trees) in a few draw calls |
| **draw call** | one order from the CPU to the graphics chip to draw something; too many make the CPU slow |
| **Addressables** | Unity's system for loading assets by name from packed files ("bundles") |
| **asmdef** | a Unity file that makes a folder of C# code its own compiled part (faster compiles, clear borders) |
| **GameCI** | free community tools that run Unity inside Docker on GitHub Actions |
| **edit-mode / play-mode test** | Unity tests without / with the game running |

---

## Quick summary

| topic | decision [DESIGN] |
|---|---|
| Engine version | **Unity 6.3 LTS** (`6000.3.x`), supported until December 2027 [TECH]. Exact patch pinned in `ProjectVersion.txt` |
| Render pipeline | **URP**, **Forward+** path; **GPU Resident Drawer** on PC and Vulkan/Metal phones |
| Project place | `unity/` folder in this repository; all C# under `unity/Assets/Rathayuga/Code/` in 3 asmdefs |
| Data | `game/**/*.json` stays the **only source**; an editor step copies it in. Nothing is typed twice |
| Pipeline outputs | not in git. They come from **GitHub Releases** as zip packs, pinned in `unity/content.lock.json` |
| World tile | 1 tile = 1 Addressable prefab: terrain mesh (rebuilt from the `.glb` heights) + static mesh + `TileData` (instances, markers) |
| Streaming | phones 3 × 3 tiles, PC 5 × 5; load at the ring, unload 250 m later (no flicker at edges); a tile must be ready in **≤ 30 s** on a phone |
| Far land | one low "far world" mesh of the whole map + landmark proxies (city walls, palace) like GTA's SLOD |
| Floating origin | Unity X east, Z north, Y up, 1 unit = 1 m. Origin starts at (8 km, 8 km) as `regions.json` says; it **moves by whole kilometres when the player is 2 km from it** |
| Trees | GPU-instanced, culled on the GPU, 3 levels: mesh → low mesh → card; colliders only near the player |
| Buildings | phase 1: merged static mesh per tile from Blender; phase 2: kit prefabs placed from `_placements.json` |
| Addressables | one group per region (26) + far realms + `Core`; one bundle per tile; labels `region:`, `tile:`, `chapter:` |
| Missions | C# runner exactly as doc 02 B14: database, trigger manager (1 Hz), state machine, condition and action registries |
| Save | doc 11 C11.5 file; the runner writes the `checkpoint` slot on checkpoint stages; positions saved in **world km**, never Unity units |
| Phones | 30 fps; use about **65 %** of the 33.3 ms frame (≈ 22 ms) so the phone stays cool [TECH: Unity guidance] |
| Quality tiers | 5 tiers: Phone Low / Phone Mid (target) / Phone High / PC Mid / PC High |
| CI build | GameCI `unity-builder` and `unity-test-runner` in a new `unity.yml`; **needs 3 licence secrets**, which conflicts with doc 07 decision 3 ("no secret") — **owner must decide** |
| First playable | about **220 agent-hours** in 4 lanes, about **3 weeks** of calendar time [GUESS]; step list in Part C |

---

# Part A — How Rockstar does it

## A1. The map is cut into placed lists and shared models (GTA V)

- **[GTA]** GTA V keeps the map in two kinds of files. A **YTYP** file defines the *models* (the
  "archetypes": a lamp post, a house, a tree). A **YMAP** file is a *list of placed entities*: which
  archetype stands where. A manifest file forces some YTYP files to load because the entities in a
  YMAP need them. (search extract, alt:V game files reference)
- **[GTA]** Every far object has cheaper stand-ins: **HD → LOD → SLOD1 … SLOD4** ("super LOD"). Map
  makers who add land to GTA V split their files **by place and by LOD level**, so only the models
  needed near the player load, and they cluster entities so that one YMAP does not cover a huge area.
  They also tune the distance where LOD switches to SLOD1 to save drawing time. (search extract,
  GTA5-Mods map pages)
- **Lesson [DESIGN]:** this is exactly our split. `_placements.json` is our YMAP (what stands
  where), our kit prefabs and tree models are our YTYPs (shared models), and our far-world mesh with
  landmark proxies is our SLOD.

## A2. The player chooses how far and how full (GTA V PC)

- **[GTA]** The PC version has sliders for **Distance Scaling** (how far objects, vehicles and people
  are shown and at what detail), **Extended Distance Scaling** (more distance; costs much speed),
  **Population Density** and **Population Variety** (how many and how many different people and
  cars), and an on/off **High Detail Streaming While Flying**. Guides say the population sliders cost
  little, while Extended Distance Scaling costs a lot. ([NVIDIA guide](https://www.nvidia.com/en-us/geforce/news/grand-theft-auto-v-pc-graphics-and-performance-guide/),
  [PC Gamer](https://www.pcgamer.com/gta-5-pc-graphics-options-in-full), user reports on Steam)
- **Lesson [DESIGN]:** our quality tiers (B11) expose the same four knobs: view distance, extra
  distance, crowd density (doc 12 C18 already has the 50–100 % slider), crowd variety.

## A3. Trees and grass are the expensive part (RDR2)

- **[GTA]** RDR2 on PC has a **Geometry LOD** slider with 5 steps and a **Grass LOD** slider with 10
  steps. "Tree Quality" also changes **how far trees are drawn**. Digital Foundry lists tree quality
  and grass LOD among the costly settings. ([Overclock3D](https://overclock3d.net/reviews/software/red-dead-redemption-2-pc-performance-review-and-optimisation-guide/2/),
  [GamingBolt](https://gamingbolt.com/red-dead-redemption-2-pc-tech-analysis-comparison-with-ps4-pro-and-more/amp),
  DF summary reposted on [NeoGAF](https://www.neogaf.com/threads/red-dead-redemption-2-all-settings-explained-by-df.1510327/); search extracts)
- **Lesson [DESIGN]:** our forests have up to **3,500 trees per km²** (`BIOMES` in
  `pipeline/tile_build.py` [TECH]). Trees get their own instanced renderer with three distances per
  tier (B7). Grass is a separate, cheaper layer that phones can switch off.

## A4. Streaming speed is limited by the storage (GTA V on Xbox 360)

- **[GTA]** GTA V on Xbox 360 came on two discs, an "install" disc and a "play" disc. Rockstar advised
  **not** to install the play disc: the game streams from the hard disk and the DVD **at the same
  time**, and putting both on one disk slowed reads and caused missing objects and late textures
  (Digital Foundry, reported by [Engadget](https://www.engadget.com/2013/09/16/rockstar-doesnt-recommend-installing-gta5-play-disc-on-360/)
  and [CinemaBlend](https://cinemablend.com/games/Digital-Foundry-Confirms-GTA-5-Framerate-Asset-Issues-Xbox-360-PS3-59165.html)).
- **Lesson [DESIGN]:** streaming must be planned against **read speed and time**, not only memory.
  We size each tile bundle so that it loads in time even when the player rides at full gallop (B6).

## A5. GTA VI (released 19 November 2026)

- **[GTA]** Digital Foundry: GTA VI renders at about **1440p internally and targets 30 fps** on PS5
  and PS5 Pro; the base PS5 drops to about **23–24 fps** in heavy action (explosions). The reason given
  is the **CPU**, not the graphics chip. ([TweakTown](https://www.tweaktown.com/news/114763/gta-6-deemed-the-single-most-visually-striking-game-of-the-generation-by-tech-experts/index.html),
  [TweakTown](https://tweaktown.com/news/114764/gta-6-struggles-to-hold-30-fps-on-base-ps5-more-often-than-expected),
  [Push Square](https://pushsquare.com/news/2026/11/gta-6-base-ps5-performance-suffers-minor-and-sustained-frame-rate-drops-but-its-unwavering-on-ps5-pro); search extracts)
- **[GTA]** Sony promoted "near-instant" loading from the PS5's fast SSD. A leak (not confirmed) said
  about **40 %** of large buildings and all small shops can be entered.
  ([Dexerto](https://www.dexerto.com/gta/sony-says-gta-6-will-play-better-on-playstation-5-with-near-instant-loading-times-3379114/),
  [TweakTown leak report](https://www.tweaktown.com/news/102501/gta-6-leaks-you-can-enter-40-of-buildings-while-all-smaller-shops-be-entered-destroyed/index.html))
- **Lesson [DESIGN]:** even Rockstar on a console is **CPU-bound** with dense crowds. On a phone this is
  much stronger, so our frame budget (B11) gives fixed CPU slices to AI, animation and physics, and
  doc 12's caps (32 people with full AI on phones) are hard limits.

## A6. Mission scripts are separate programs (GTA V / RDR2)

- **[GTA]** Doc 02 A14 already covers this: each mission is its own script; one mission runs at a
  time; the world keeps running around it. Our runner (B9) follows doc 02 B14 with data files instead
  of compiled scripts.

## A7. Lessons in one table

| Rockstar idea | our version |
|---|---|
| YMAP = placed list, YTYP = shared models | `_placements.json` + kit prefabs / tree library |
| HD → LOD → SLOD chain | mesh → low mesh → card; far-world mesh + landmark proxies |
| Distance and population sliders | 5 quality tiers + crowd density / variety sliders |
| Streaming limited by storage speed | tile bundles sized to load in ≤ 30 s on a phone at gallop speed |
| CPU is the limit (GTA VI 30 fps) | fixed CPU slices per frame; doc 12 caps are hard |
| One mission script at a time | one `MissionRunner`, data-driven |

---

# Part B — Our design

## B1. Version, packages and settings [DESIGN]

| item | choice | why |
|---|---|---|
| Editor | **Unity 6.3 LTS** (`6000.3.x`) | the newest LTS; Unity 6.0 LTS support ends in October 2026 [TECH] |
| Pipeline | URP, **Forward+** | many small lights (lamps, fires) without extra passes; needed for the GPU Resident Drawer [TECH] |
| Graphics APIs | Windows: DX12 then Vulkan; Android: **Vulkan only**; iOS: Metal | the GPU Resident Drawer needs compute shaders and does **not** work on OpenGL ES [TECH] |
| Scripting | IL2CPP on all players, .NET Standard 2.1 | needed for iOS; faster on Android |
| Serialization | Force Text, visible meta files | scenes and prefabs stay readable YAML for agents (doc 01 4.3) |
| Packages | URP, Addressables, Input System, AI Navigation, Animation Rigging, Cinemachine 3, Splines, Localization, Newtonsoft JSON, glTFast, Burst, Collections, Mathematics, Adaptive Performance, Test Framework | each is named in docs 09–12 or below; versions are the ones that ship with 6000.3 and are locked in `packages-lock.json` |
| Not used | Unity Terrain (for now), DOTS/Entities, Asset Store packs in git | Terrain: our tiles already are meshes (B4). DOTS: too big a change for agents now. Asset Store files may not be shared in a public repository [GUESS: check each EULA] |

## B2. Folder layout [DESIGN]

The Unity project lives in a new folder `unity/` at the repository root. The pipeline and data stay
where they are.

```
develop-game/
  game/                         JSON data: missions, world, items, ui, save schema  (the only source)
  pipeline/                     Blender + Python builders (tiles, characters, trees)
  tests/                        pure-Python tests (run before any Unity job)
  unity/                        ← open this folder in Unity Hub
    content.lock.json           which Release packs this project uses (tag + sha256 per pack)
    Assets/
      AddressableAssetsData/    Addressables settings and groups (text)
      Rathayuga/
        Code/
          Runtime/              Rathayuga.Runtime.asmdef
            Core/               Boot, ServiceHub, EventBus, GameClock, WorldPos, FloatingOrigin
            World/              TileStreamer, TileRuntime, InstanceRenderer, FarWorld, LocationDb
            Characters/         PlayerController, CameraRig, NpcFactory, NpcTasks, Awareness
            Missions/           MissionDb, TriggerManager, MissionRunner, Conditions/, Actions/, Objectives/
            Minigames/          Archery (first), later Recite, Dice, Wrestling …
            Save/               SaveService, Snapshot, Migrators
            UI/                 HUD, Subtitles, FailScreen, MiniMap
            Data/               ItemDef, MountDef, HeroDef (ScriptableObject types)
          Editor/               Rathayuga.Editor.asmdef
            Import/             DataImporter, TileImporter, CharacterPostprocessor, TreeLibraryImporter
            Build/              BuildScript (command-line entry for CI), AddressablesSetup
          Tests/
            EditMode/           Rathayuga.Tests.EditMode.asmdef
            PlayMode/           Rathayuga.Tests.PlayMode.asmdef
        Art/                    Materials/World (remap table targets), Shaders, Kits, SetPieces
        Prefabs/
        Scenes/                 Boot.unity, World.unity, Dev_FirstPlayable.unity
        Settings/               URP assets per tier, renderers, volume profiles, input actions (generated)
        Data/Generated/         ← gitignored: copied from game/ by DataImporter
        Imported/               ← gitignored: pipeline packs unzipped here (Tiles/, Characters/, Trees/, Anims/)
    Packages/                   manifest.json, packages-lock.json
    ProjectSettings/
    .gitignore                  Library/ Temp/ Logs/ Builds/ UserSettings/ Imported/ Data/Generated/
tools/unity/fetch_content.py    downloads and checks the packs named in content.lock.json
```

Rules:

1. **One source.** `game/` JSON is copied into `Data/Generated/` as TextAssets by the menu
   *Rathayuga → Import data* (and by CI). Hand edits there are lost on the next import.
2. **No big binaries in git.** Tiles, characters, trees and animation clips come from **GitHub
   Releases** (each file under 2 GiB, no traffic limit [TECH, doc 06 1.8]). We do **not** use Git
   LFS: the free plan gives 10 GiB download per month, and every CI clone counts [TECH, doc 06 1.8].
3. **Hand-made art** (kit textures, UI icons) is small, CC0 or our own, and may go in git if each file is
   under 1 MB; bigger files go to a Release pack too.
4. **Code boundaries:** Runtime never references Editor; Missions talk to World and Characters only
   through interfaces in Core (`IWorld`, `INpcService`, `IInventory`, `ISaveService`). This keeps agent
   work in separate folders, so many agents can work at once without merge fights.

## B3. Coordinates and the floating origin [DESIGN]

Three coordinate systems meet. One table fixes them:

| system | units and axes | used by |
|---|---|---|
| **World** | `x_km` east, `y_km` north from the south-west corner; height `z_m` | `regions.json`, `locations.json`, the save file (`position.x_km`, `y_km`, `z_m`) [TECH] |
| **Tile-local** | metres from the tile's south-west corner: `pos[0]` east, `pos[1]` north; `rot` in radians, counter-clockwise seen from above (Blender, Z up) | `_placements.json` [TECH: `tile_build.py`] |
| **Unity** | metres; **X east, Z north, Y up**; relative to the current origin `O` (whole km) | everything at run time |

Formulas:

```
unity.x = x_km * 1000 - O.x_km * 1000          unity.z = y_km * 1000 - O.y_km * 1000          unity.y = z_m
from a tile:  x_km = tile.x + pos[0]/1000      y_km = tile.y + pos[1]/1000
yaw_deg (Unity, about +Y) = -rot * 57.29578    (Blender turns counter-clockwise, Unity turns clockwise)
```

- **Start:** `O = (8, 8)` km, so `unity.x = (x_km − 8) × 1000`, exactly the rule in `regions.json`
  `map.origin.unity` [TECH]. The heartland centre is Unity (0, 0).
- **Shift rule:** when the player is more than **2,000 m** from `O` on X or Z, `O` moves to the
  whole kilometre under the player. Everything at the root of the scene moves by the same whole-km
  amount. At 2 km from the origin a 32-bit float still has steps of about 0.25 mm, so nothing shakes
  [TECH: float32 spacing at 2,048 is 2,048 × 2⁻²³ ≈ 0.00024 m].
- **One shift costs one frame.** Budget: ≤ 5 ms on Phone Mid [GUESS]. It runs: move root
  transforms → `Physics.SyncTransforms()` → move world-space particles → re-add each tile's NavMesh
  data at its new place → send `OriginShifted(delta)` on the event bus. At sprint speed (56-60 km/h,
  doc 09 C2) a shift happens about every 2 minutes.
- **`WorldPos` type:** a struct of two `double` km values + `float` height. Missions, saves and
  locations only ever store `WorldPos`; only `FloatingOrigin.ToUnity()` / `FromUnity()` convert.
- **Turn check [TECH, to verify in step B4]:** placements have no "forward" convention written down.
  The importer test places the two gates of `t_08_09` and checks that each gate opening lines up with
  the road pieces of the static mesh. If they are 90° or 180° off, one constant `KitYawOffsetDeg` per
  kit is set; no other code changes.

## B4. How pipeline outputs come in

### B4.1 What the tile builder makes today [TECH, read from `pipeline/tile_build.py` and its outputs]

| file | content (checked on `t_08_09`, `t_09_09`) | problem for the engine |
|---|---|---|
| `<id>_terrain.glb` | **only the ground**: one mesh, 101 × 101 points (10 m grid), `POSITION` + `NORMAL`, **no UVs, no materials** (`export_materials='NONE'`), 0.37 MB. Heights of Hastinapura 3.8–5.4 m | no UVs and no ground-paint weights (the `f_plain`, `f_forest` … attributes are not exported) |
| `<id>_placements.json` | `tile`, `bbox_km`, `biome`, `size_m` 1000, `grid_m` 10, `edges` (4 × 101 heights), `trees` (`pos`, `z`, `size`, `model` 0–6, `rot`), `buildings` (`kind` = `gate` / `palace` / `town_block` with a `box` / `hut` / `round_hut` / `tent`, `pos`, `rot`), `fields` (`pos`, `size`, `rot`), `settlements` (`id`, `pos`, `radius`), `roads` (**only id, class, piece count**), `markers` (POIs with **`pos_km` in world km**) 31–36 KB | walls, road strips and the river surface are **built in Blender but not exported**; buildings have **no height** (`z`); `town_block` is only a lot box, the houses inside are not listed |
| `<id>_map.jpg`, `_view.jpg`, `<id>.json` | pictures and an info line (`t_08_09`: 291 trees, 97 buildings, 126 s to build) | — |

Two more facts:

- `regions.json` `map.heightmap` says **1,025 samples per tile (513 on phones)**, but the builder makes
  **101** (10 m) [TECH]. 10 m is enough for the first playable; finer ground needs a pipeline change.
- The **school of arms** POI (8.7, 9.3 km) lies inside the city radius, and **four 55 × 55 m town
  blocks** are built on it (`t_08_09` boxes around local (700, 300)) [TECH]. The set piece for
  `ch01_school_of_arms` needs that ground cleared.

### B4.2 Pipeline changes needed (requests to the pipeline owner) [DESIGN]

| # | change in `tile_build.py` / `city.py` | why | effort [GUESS] |
|---|---|---|---|
| P1 | also export **`<id>_static.glb`**: the merged meshes Blender already builds (`mb.build(M)`: walls, gates, palace, houses of the lots, roads, river strip, fields), **one object per material name**, with UVs | gives the full look at once; one draw call per material | 3 h |
| P2 | add `z` (ground height) to every building and field; add `walls` (start, end, height) and `doors` (enterable, kit) to placements | gameplay needs them (cover, doors, AI paths) | 2 h |
| P3 | POIs get `clear_radius_m` (school of arms: **90 m**); `settlement_plan` skips lots inside it | room for hand-made set pieces | 2 h |
| P4 | export **`<id>_ground.png`**: 128 × 128 RGBA weights of plain / forest / dry / rock (sand = 1 − sum) | ground painting in Unity without re-coding `ground_weights` in C# | 2 h |
| P5 | new `pipeline/tree_export.py`: the 7 tree models of `real.tree_lib()` (+ bush) as `trees.glb` with LOD0, LOD1 and a card per model | the instanced tree renderer needs them | 6 h |
| P6 | later: 513 / 1,025 height grids as 16-bit `.r16`, as doc 04 C3 plans | finer ground for PC | 4 h |

### B4.3 Tile importer in Unity (`TileImporter`, editor) [DESIGN]

For each tile folder in `Imported/Tiles/<id>/`:

1. **Terrain:** read the `POSITION` data of `_terrain.glb` **ourselves** (it is a plain 101 × 101 grid:
   glTF x = east, glTF −z = north [TECH: bounds x 0…1000, z −1000…0]) into a `float[101,101]` height
   grid. Build the Unity mesh from that grid with UVs, plus a 51 × 51 copy for far use. Reading the
   heights directly avoids any doubt about how a glTF importer turns axes (UnityGLTF flips X
   [TECH]; glTFast's rule must be checked).
2. **Edge check:** compare the grid border with `edges` in the placements (must be equal to 0.001 m).
   Fail the import if not. This is the same check `world_stitch.py` does.
3. **Static mesh:** import `_static.glb` with glTFast; **remap materials by name** to our URP
   materials (`wall_brick`, `thatch`, `road`, `river`, `crop` … in `Art/Materials/World/`), because
   Blender node materials do not survive glTF export.
4. **Colliders:** terrain `MeshCollider` from the 101 × 101 grid (20,000 triangles); static mesh:
   `MeshCollider` in phase 1, simple box proxies per building in phase 2.
5. **`TileData` ScriptableObject:** tree instances (position, yaw, scale, model), building and field
   records, settlements, markers (converted from world km to tile metres), road ids.
6. **NavMesh:** bake one `NavMeshData` per tile at import (AI Navigation package). City tiles: agent
   radius 0.35 m.
7. **Prefab:** `Tile_<id>` = terrain + static mesh + colliders + NavMesh + `TileRuntime` (holds
   `TileData`). It is marked Addressable as `tile/<id>` in the region's group.

### B4.4 Characters (`CharacterPostprocessor`, editor) [DESIGN]

Today `char_build.py` exports one `.glb` per character [TECH]. Checked on `bhima.glb`: **5.3 MB,
205,476 triangles, one skin with 930 joints** (the whole Rigify control rig), **no textures** (procedural
Blender materials), **no LODs**. That is far over doc 01 2.6 (phone hero LOD0 20,000–30,000 triangles,
about 60–70 bones).

So a **game export** step is needed in the pipeline (new script, not in this document's job):

| step | rule (from doc 01 Part 5) |
|---|---|
| skeleton | deform bones only (`DEF-*`, about 60–70) or the MPFB2 game-engine rig; one fixed bone-name → Unity Humanoid table |
| textures | bake to one atlas: 2K (PC hero) / 1K (phone); street people 1K / 512 |
| LODs | `_LOD0` … `_LOD3` at 100 / 50 / 20 / 5 % |
| file for Unity | **FBX** from the same Blender scene, because Unity builds a **Humanoid Avatar** from its own model importer; the `.glb` stays the engine-neutral archive (doc 01 4.3) [GUESS: glTFast cannot make a Humanoid Avatar; check] |
| check | `report.json` with triangles per LOD, bone count, texture sizes; the CI test fails over budget |

In Unity the postprocessor sets: rig = Humanoid with our avatar mapping, `LODGroup` from the `_LOD`
names (screen sizes 0.5 / 0.2 / 0.06 / 0.01 [GUESS]), materials to `Rathayuga/CharacterLit`, and
marks the prefab Addressable as `char/<roster id>`.

**Animations:** CC0 clips (Quaternius, doc 01 3.2) retargeted to our skeleton in Blender, imported as
Humanoid clips: idle, walk, run, sprint, carry-walk, crouch-walk, pick up, bow draw / hold / release,
talk idle, namaskara. **Never Mixamo** (doc 07 decision 3).

## B5. Content transport: from the GitHub farm to the project [DESIGN]

```
world.yml / characters.yml (doc 06)          nightly "pack" job                       Unity side
  tile jobs → artifacts (14 days)   ──►   zip per region + per character set  ──►   tools/unity/fetch_content.py
                                            → GitHub Release  content-YYYYMMDD         reads unity/content.lock.json
                                            + manifest.json (file, sha256, size)       unzips into Assets/Rathayuga/Imported/
```

- **Pack names:** `tiles_<region>.zip` (e.g. `tiles_hastinapura.zip`), `chars_<set>.zip`
  (`chars_ch01.zip`), `trees.zip`, `anims_core.zip`.
- **Pinning:** `content.lock.json` names the Release tag and the sha256 of every pack. A build is
  repeatable; changing content is a one-line pull request.
- **Why Releases:** artifacts expire (our world workflow keeps them 14 days [TECH: `world.yml`]), and
  the full tile set (1–3 GB, doc 04 C5) is too big for a git branch.

## B6. World streaming [DESIGN]

### B6.1 Rings

| | Phone (all tiers) | PC |
|---|---|---|
| active ring (full detail, collision, NavMesh, people) | **3 × 3** tiles | **5 × 5** tiles |
| load when a tile centre is within (Chebyshev distance to the player) | 1.5 km | 2.5 km |
| unload when it is beyond | **1.75 km** | **2.75 km** |
| tiles in memory at most (active + waiting to unload) | **15** | **35** |
| full detail is guaranteed to at least | 1.0 km in every direction | 2.0 km |
| beyond the ring | far-world mesh + landmark proxies, fog | same, longer view |
| camera far plane | 3 km (fog from 1.2 km) | 8 km (fog from 3 km) |

### B6.2 Time to load

The fastest the player moves is a gallop sprint on the Gandhara racer: 54 km/h + 12% = **60.5 km/h =
16.8 m/s** (doc 09 C2-C3; the Sindhu reference horse sprints at 56 km/h); a chariot on a road is
40 km/h. With a 3 × 3 ring, a new row of tiles starts loading when the player enters a tile, and the
player needs to cross **1 km** before reaching it: **60 s** at the fastest sprint (64 s on a Sindhu
horse), **90 s** by chariot. (Fixed by the systems review, doc 15: the text said 56 km/h was the top.)

| rule | value |
|---|---|
| a tile must be fully ready after the request | **≤ 30 s** on Phone Mid (half the worst-case time) [DESIGN] |
| bundle size per tile (compressed, LZ4) | wild 2–4 MB, farmland 4–6 MB, city 10–20 MB (doc 04 C3) |
| main-thread work to switch a tile on | sliced over frames, **≤ 2 ms per frame** (phone) / 1 ms (PC) |
| order | 1. the tile the player stands in; 2. tiles ahead in the direction of travel; 3. the rest |
| a tile that is still loading | its far-world piece stays visible; if the player reaches it anyway (teleport, fast travel), show a short fade |
| fast travel / hero switch | fade out, load the 3 × 3 or 5 × 5 ring at the target, fade in; target ≤ 8 s on Phone Mid [GUESS] |

### B6.3 What a tile holds, and when parts switch on

| part | distance from the player (phone / PC) |
|---|---|
| terrain full mesh + colliders + NavMesh | whole active ring |
| static mesh (buildings, walls, roads) | whole active ring; URP LOD to a low copy beyond 400 / 1,000 m |
| trees | see B7 |
| people, animals, traffic | doc 12 C18 (`near_m` 90 / 150, `mid_m` 300 / 600, `far_m` 800 / 1,500) |
| interiors | loaded on demand when the player is within 30 m of the door [DESIGN] |

### B6.4 Far land (our SLOD) [DESIGN]

- `world_stitch.py` (doc 04 C5) also writes a **far-world mesh** of the whole map: 50 m grid on PC
  (440 × 320 points for 22 × 16 km), 100 m on phones, cut into 4 × 4 km chunks, coloured from the
  stitched top-down map picture.
- **Landmark proxies:** a few hundred triangles each, for the things you must see from far: city walls
  and gates, palaces, the great banyan, Kurukshetra camps (from chapter 13). 1 draw call per chunk.

### B6.5 Missions pin tiles

A mission can **pin** a tile (`TileStreamer.Pin(tileId, owner)`) so its NPCs and props exist even if the
player is 1.5 km away. The runner pins the tiles of the current stage's locations and unpins in
CLEANUP. At most 4 pins on a phone [DESIGN].

## B7. Instancing trees and buildings [DESIGN]

### B7.1 Trees

Trees are **not** GameObjects. A forest tile has up to 3,500 trees; 25 PC tiles would be 87,500
objects.

| part | how |
|---|---|
| data | `TileData.trees`: position, yaw, scale, model (0–6) → one `GraphicsBuffer` per tile |
| drawing | one `Graphics.RenderMeshIndirect` per (model, LOD) for all loaded tiles; a compute shader culls by camera and distance and writes the counts |
| levels | LOD0 mesh → LOD1 low mesh → card (a flat picture that turns to the camera) |
| colliders | a pool of capsule colliders (trunk) moved onto the nearest trees within **40 m** (phone) / 60 m (PC) |
| wind | vertex shader sway, one global wind value from the weather (doc 12) |
| shadows | LOD0 and LOD1 only; cards never cast shadows |

Distances per tier (where each level ends):

| tier | LOD0 | LOD1 | card | grass |
|---|---|---|---|---|
| Phone Low | 40 m | 120 m | 400 m | off |
| Phone Mid | 60 m | 180 m | 700 m | 30 m |
| Phone High | 80 m | 250 m | 1,000 m | 50 m |
| PC Mid | 120 m | 400 m | 2,000 m | 80 m |
| PC High | 200 m | 700 m | 3,000 m | 120 m |

### B7.2 Buildings

| phase | how | draw calls per city tile [GUESS] |
|---|---|---|
| **1 (first playable)** | `_static.glb` merged by material (P1): the town looks exactly like the Blender pictures | 20–40 |
| **2** | kit prefabs (wall piece, gate, hut, round hut, tent, house kinds) placed from placements; the **GPU Resident Drawer** batches the same meshes automatically [TECH: needs Forward+, SRP Batcher, compute; not GLES] | 30–60, with LODs and doors |

Phase 2 is needed for doors, interiors (doc 04 A4), damage and chapter states (burned Khandava), so
the kit list is designed now: `kit_wall_brick`, `kit_wall_timber`, `kit_gate`, `kit_house_{poor,mid,rich}_{a..d}`,
`kit_hut`, `kit_round_hut`, `kit_tent`, `kit_palace_*`, `kit_stall`, `kit_well`, `kit_shrine`.

**Phone warning:** the GPU Resident Drawer saves CPU time but adds a little GPU work, more so on
low-end phones [TECH]. Phone Low therefore keeps it **off** and uses plain SRP-Batcher drawing.

## B8. Addressables per region [DESIGN]

| group | contents | packing | delivered |
|---|---|---|---|
| `Core` | boot, UI, the 3 heroes, shared materials and kits, tree library, animation clips, all mission JSON (1.5 MB today [TECH]), localisation tables | together by label | in the app (base) |
| `Region_hastinapura` … one per region (26) | the region's tile prefabs, region-only kits and set pieces, region NPC prefabs | **one bundle per tile** + one shared bundle per region | Android: asset packs; PC: on disk |
| `Far_magadha`, `Far_anarta`, `Far_gandhara` | far-realm tiles | one bundle per tile | on demand |
| `FarWorld` | far-world chunks and landmark proxies | together | in the app |
| `Chars_story` | story characters by chapter | one bundle per character | with their first chapter |

- **Addresses:** `tile/t_08_09`, `char/p_sainik`, `mission/ch01_school_of_arms`, `setpiece/school_of_arms`.
- **Labels:** `region:hastinapura`, `tile`, `chapter:1` … `chapter:18`, `missions`. The game pre-loads
  `chapter:N` + 1 in the background after a chapter starts (doc 04 B9 says which areas open when).
- **Scenes vs prefabs:** tiles are **prefabs**, not scenes. Addressable scenes always get their own
  bundle and scene loading has frame spikes [TECH: Addressables manual]; prefabs can be built in time
  slices.
- **Sizes [GUESS]:** 304 tiles × about 6 MB ≈ 1.8 GB, characters about 0.4 GB (phone), animations
  0.3 GB, voice and music 1–2 GB → **3–4 GB** for the whole phone game.
- **Android:** Google Play allows a **200 MB** base module (compressed) and up to **4 GB** of
  fast-follow and on-demand asset packs [TECH]. Plan: base = `Core` + `FarWorld`; install-time pack =
  ring 1 (Hastinapura, hunting forest, Nishada forest; chapters 1–2); fast-follow = ring 2; on-demand =
  ring 3 and far realms.
- **iOS:** downloads over mobile data above **200 MB** ask the user (the user can change it) [TECH, 2019
  report]. Plan: the same split with Apple's on-demand resources or our own download screen — open
  question 4.
- **PC:** everything on disk; no download at run time.

## B9. The mission runner in C# [DESIGN, follows doc 02 B14]

### B9.1 What it must cover

Counted over the 48 files in `game/missions/` [TECH]:

| kind | how many different | all values |
|---|---|---|
| actions (`do`) | **26** | `spawn_npc` (410 uses), `set_flag` (320), `play_dialogue`, `set_time`, `spawn_prop`, `play_cutscene`, `set_npc_task`, `add_dharma`, `start_timer`, `stop_timer`, `show_hint`, `add_standing`, `give_item`, `set_blip`, `take_item`, `add_nishka`, `fade_out`, `fade_in`, `add_skill_xp`, `send_message`, `set_weather`, `unlock_mission`, `open_area`, `set_kings_men`, `add_counter`, `despawn` |
| objective types | **18** | `watch_cutscene`, `choose`, `go_to`, `collect`, `talk_to`, `deliver`, `reach_unseen`, `drive_chariot`, `escort`, `wait`, `defeat`, `follow`, `defend`, `minigame`, `recite`, `race`, `survive`, `hit_targets` |
| condition types | about **19** | `flag`, `not`, `all`, `any`, `npc_hurt_by_player` (194 uses), `counter_at_least`, `timer_expired`, `player_dead`, `entity_destroyed`, `distance_greater`, `distance_less`, `npc_dead`, `skill_at_least`, `mission_passed`, `kings_men_at_least`, `objective_done`, `has_item`, `approach_is`, `nishka_at_least`, `message_received` |
| triggers | 4 | `enter_blip` (38), `talk_to_npc`, `message_received`, `mission_passed` |
| minigames | 7 | `recite_message` (9), `wheel_fitting`, `archery`, `dice`, `tracking`, `wrestling`, `forge` |

### B9.2 Classes

| class | job | notes |
|---|---|---|
| `MissionDb` | loads every `mission/*` TextAsset (label `missions`) with Newtonsoft into a `JObject` + a typed header (`id`, `kind`, `chapter`, `giver`, `availability`, `trigger`) | checks references at load: every `next`, `start_stage`, `conversation`, `then`, `timer`, `location` exists; schema itself is checked in CI by Python |
| `TriggerManager` | every **1 s**: for each mission not passed, evaluate `availability` (conditions, `hours`, `max_kings_men`), show/hide its blip, listen for its trigger | game clock: 1 game hour = 2 real minutes (doc 12) |
| `MissionRunner` | the state machine of doc 02 B14: IDLE → STARTING → STAGE(s) → FAILED / PASSED → CLEANUP | only one mission at a time |
| `ConditionEval` | `Dictionary<string, Func<JObject, MissionCtx, bool>>`, one entry per condition type | a missing type is a **load error**, not a silent false |
| `ActionExec` | `Dictionary<string, Action<JObject, MissionCtx>>`, one per `do` | async actions (cutscene, fade) return a handle the stage waits on |
| `ObjectiveTracker` | one small class per objective type, fed by the event bus | `hud` text shown through Localization keys (`key`, falls back to `en`) |
| `EventBus` | typed events: `NpcHurt`, `ItemPicked`, `AreaEntered`, `DialogueFinished`, `MinigameResult`, `OriginShifted` … | same bus as the witness loop of doc 12 C19 |
| `CleanupList` | every entity a mission spawns | `cleanup.keep` survives (e.g. `bird_target`) |
| `MissionCtx` | the mission's local ids → runtime objects (`"arjuna"` → the spawned NPC), timers, counters, flags, warned-fail timers | written into the checkpoint |

`spawn_npc` goes through `NpcFactory`: roster id (`npc_drona`) → Addressable `char/drona` if it exists,
else the `model` archetype (`guru`, `prince`, `guard`) with a random look. Locations go through
`LocationDb` (`game/world/locations.json`, doc 07 decision 5: `loc_<id>` → POI or settlement + offset)
→ `WorldPos` → Unity.

### B9.3 Frame cost

| part | budget (phone) |
|---|---|
| condition checks of the running stage + global fails, every frame | ≤ 0.3 ms |
| trigger manager (1 Hz, spread over frames) | ≤ 0.2 ms per frame |
| whole mission system | **≤ 1 ms** of the 2 ms "gameplay" slice (B11.2) |

## B10. The save hook [DESIGN, follows doc 11 C11]

| moment | who calls | slot |
|---|---|---|
| a stage with `checkpoint: true` starts | `MissionRunner` → `SaveService.WriteCheckpoint(ctx)` | `checkpoint` (`body.missions.active`: id, `checkpoint_stage`, timers, counters, flags) |
| mission passed (after rewards) | `MissionRunner` → `SaveService.AutoSave()` | `auto_1..3` rotating |
| every 8 real minutes when safe; entering a home; after fast travel | `SaveService` itself | `auto_*` |
| app goes to background (phones) | `OnApplicationPause(true)` | `suspend` (≤ 150 ms on the main thread) |
| sleep at a home | home interaction | `manual_01..16` |

- **Snapshot:** each system implements `ISaveable.Capture(SaveBody)` / `Restore(SaveBody)`. Hero
  positions are written as `position.x_km / y_km / z_m / heading_deg` through `FloatingOrigin.FromUnity`,
  so a save never depends on where the origin was.
- **Writing:** snapshot on the main thread (≤ 150 ms), then on a worker thread: canonical JSON → SHA-256
  of `body` → gzip → `.tmp` → rename old to `.bak` → rename `.tmp`; files in
  `Application.persistentDataPath/saves/`, extension `.rysave` (doc 11 C11.5).
- **Unknown fields are kept:** the loaded body stays as a `JObject`; systems write into it; nothing
  they do not know is dropped.
- **Test:** an edit-mode test loads `game/save/example_save.json`, checks it against
  `save.schema.json` rules that matter at run time, saves it again and compares the canonical body
  and checksum.

## B11. Quality tiers and mobile budgets

### B11.1 Tiers [DESIGN; device lists GUESS]

| tier | example devices | fps | render scale | ring | shadows | GPU Resident Drawer | crowd (doc 12 C18) | memory budget |
|---|---|---|---|---|---|---|---|---|
| **Phone Low** | Android with 4 GB RAM and Vulkan; iPhone 11–12 | 30 | 0.65 | 3 × 3 | 1 cascade, 35 m | off | phone caps × 0.7 (22 full AI) | **1.2 GB** |
| **Phone Mid** (target) | 2023+ mid range, 6–8 GB | 30 | 0.8 | 3 × 3 | 1 cascade, 50 m | on | phone caps (32 full AI) | **1.8 GB** |
| **Phone High** | 2024+ flagships, iPhone 15 Pro and newer | 30 (60 optional) | 0.9 | 3 × 3 | 2 cascades, 80 m | on | phone caps + more far cards | 2.5 GB |
| **PC Mid** | 6-core CPU, GTX 1660 / RTX 2060 class, 16 GB | 60 | 1.0 at 1080p | 5 × 5 | 3 cascades, 150 m | on | PC caps (120 full AI) | 6 GB RAM, 4 GB VRAM |
| **PC High** | RTX 3070 class and up | 60 | 1.0 at 1440p | 5 × 5 | 4 cascades, 250 m | on + GPU occlusion | PC caps, slider to 100 % | 8 GB RAM, 6 GB VRAM |

- Phones choose a tier at first start from a short benchmark (3 s) and the device's RAM; the player
  can change it. **Adaptive Performance** reports heat, and the game lowers render scale first, then
  grass, then crowd, before the phone slows itself [TECH: Adaptive Performance reports thermal state].
- **Lighting:** one real-time sun from the game clock; sky light; no baked lightmaps (the world is
  too big and streams). SSAO and screen-space shadows on PC only.

### B11.2 Frame budget on Phone Mid (30 fps)

Unity's guidance: use about **65 %** of the frame so the phone can cool — **22 ms** of the 33.3 ms
[TECH].

| CPU slice | ms |
|---|---|
| rendering (culling, draw submission) | 7.0 |
| population AI (doc 12 C18 says 3.0) | 3.0 |
| animation (32 full + 80 simple people) | 3.0 |
| physics (50 Hz, doc 09 C14) | 2.0 |
| gameplay: missions, combat, mounts | 2.0 |
| streaming (B6.2) | 2.0 |
| UI and audio | 1.5 |
| weather (doc 13 B10 says ≤ 0.8 on phones; added by doc 15) | 0.8 |
| spare | 0.7 |
| **total** | **22.0** |

### B11.3 Scene budgets [GUESS, to measure in step D2]

| | Phone Low | Phone Mid | PC Mid |
|---|---|---|---|
| batches (draw calls) | 200 | 300 | 2,000 |
| SetPass calls (shader changes) | 50 | 80 | 300 |
| visible triangles | 400,000 | 700,000 | 4,000,000 |
| texture memory | 350 MB | 600 MB | 2.5 GB |
| characters loaded (doc 01 2.6) | 120 MB | 200 MB | 1 GB |
| world tiles in memory | 15 × 15 MB | 15 × 20 MB | 35 × 30 MB |

A common rule of thumb is that more than about 100 SetPass calls on a phone means batching is broken
(search extract, a third-party article; not Unity's own number).

Per-object budgets stay as in doc 01 2.6 (people) and doc 09 C14 (horses, chariots, carts, boats,
elephants), and battle caps as in doc 08 C12.7 (120 / 32 fighters).

## B12. Building the Unity project on GitHub Actions

### B12.1 Licence: the open question [TECH + DESIGN]

GameCI's documentation says [TECH]:

| licence | GitHub secrets |
|---|---|
| **Personal** (free) | `UNITY_LICENSE` (the whole `.ulf` file made by Unity Hub → Licenses → Add → "Get a free personal license"), `UNITY_EMAIL`, `UNITY_PASSWORD` |
| **Pro / Plus** | `UNITY_SERIAL`, `UNITY_EMAIL`, `UNITY_PASSWORD`; return the seat in Unity Hub before the first CI run |

More facts [TECH]: Unity no longer supports *manual* activation of Personal licences (Unity forum,
Unity manual); the `.ulf` file is made by signing in to Unity Hub on a real computer. Personal is free
while revenue and funding stay under USD 200,000 in 12 months (doc 01 4.2).

**Conflict:** doc 07 decision 3 says "No secret is used". A Unity build cannot run without one of the
two secret sets. **Proposal [DESIGN]:**

1. The owner makes a **separate Unity account** only for CI, activates a Personal licence in Unity
   Hub once, and adds the three secrets.
2. `unity.yml` runs builds **only** on push to the default branch, on `workflow_dispatch` and from the
   nightly — never on `pull_request` from forks. GitHub does not give secrets to workflows started from
   forks [GUESS, well-known GitHub behaviour; check docs], and this keeps the secret away from strangers' code.
3. Until the secrets exist, `unity.yml` runs only the Python checks (a C# compile check also needs the
   editor's DLLs, so it needs the licence too). The owner builds locally in the meantime.

### B12.2 The workflow `unity.yml` [DESIGN]

```
jobs:
  data:      ubuntu-latest   python tests/ (missions, save, world, items …), ~2 min
  content:   ubuntu-latest   fetch_content.py → upload "unity-content" artifact (1 day)
  test:      ubuntu-latest   game-ci/unity-test-runner: edit-mode + play-mode, ~25 min
  build:     matrix [StandaloneWindows64, StandaloneLinux64, Android]   game-ci/unity-builder, ~40–90 min
  ios:       later: build the Xcode project on Linux, then xcodebuild on macos-latest (5 macOS jobs at once on Free)
```

| rule | value | basis |
|---|---|---|
| actions | `game-ci/unity-test-runner`, `game-ci/unity-builder` (v4 or newer) | [TECH: GameCI docs] |
| Unity version | `unityVersion: auto` reads `ProjectSettings/ProjectVersion.txt` | [TECH] |
| Library cache | `actions/cache` on `unity/Library`, key = platform + hash of `Assets/**`, `Packages/**`, `ProjectSettings/**`; GameCI says this can speed builds by more than 50 % | [TECH] |
| cache size | the repository has **10 GB** of cache for all workflows (doc 06 1.8); one Library is 2–5 GB [GUESS] → cache **Windows and Android only** | [DESIGN] |
| disk | runners have 14 GB; GameCI's own example frees disk space before Android builds (`jlumbroso/free-disk-space`) | [TECH] |
| Android | `androidExportType: androidAppBundle`; keystore as 4 more secrets later (Play upload), a debug key until then | [TECH: GameCI inputs] |
| shared memory | Unity 6.6+ needs 1 GiB shared memory in Docker (GameCI sets it); 6.3 does not | [TECH] |
| share of the 20 runners | `max-parallel: 3` (doc 06 Part 5 shares the 20 runners between farms) | [DESIGN] |
| results | Windows zip and Android AAB as artifacts (7 days); the weekly release of doc 06 4.7 attaches them | [DESIGN] |
| time | first build 60–90 min; with a warm cache 20–40 min (doc 06 Part 11 says 30–90) | [GUESS] |

### B12.3 Tests in Unity [DESIGN]

| test | kind | checks |
|---|---|---|
| `WorldPosTests` | edit | km ↔ Unity both ways, origin shift keeps world positions |
| `TileImportTests` | edit | grid edges equal `edges`; gate turn check (B3); tree count equals placements |
| `MissionDbTests` | edit | all 48 missions load; every action, objective, condition and trigger type has a handler (lists of B9.1) |
| `SaveRoundTripTests` | edit | `example_save.json` → load → save → same canonical body and checksum |
| `StreamingTests` | play | walk a bot in a straight line at 16.8 m/s (the fastest sprint) across 4 tiles: no frame without ground under the player; tile ready ≤ 30 s |
| `Ch01Tests` | play | a bot plays `ch01_school_of_arms` with scripted inputs to PASSED, both choices |

---

# Part C — The first playable milestone

## C1. Goal and definition of done [DESIGN]

> Walk around Hastinapura tiles `t_08_09` and `t_09_09` as the Sainik and play `ch01_school_of_arms`.

Done means all of these are true:

1. CI makes a **Windows build** and an **Android build** of `Dev_FirstPlayable` (if the licence secrets
   exist; otherwise local builds by the owner).
2. The game starts at dawn (06:00) with `prologue.done = true` (the mission needs that flag [TECH]) near
   the school of arms (8.68, 9.28 km).
3. The Sainik walks, runs, sprints and carries; the camera follows. He can walk anywhere on the two
   tiles (2 km × 1 km): the city streets, the walls and gates, the palace (outside), the ghat and the
   Ganga bank. A low wall of fog and an invisible fence stop him at the outer edge.
4. Walking to the east edge of `t_09_09` (x = 10 km, 2 km from the start origin) **shifts the origin**
   once without a visible jump.
5. `ch01_school_of_arms` runs from the blip to PASSED: intro cutscene → carry the bows (no running) →
   place the bird unseen (detect meter 1.5 s) → the test cutscene → 12 arrows in 150 s → 3 hits of 5 →
   report and the retainer's choice. Both choices give their outcome. Fails (seen, too slow, out of
   arrows, left the school, hurt a teacher) show the reason and **Retry from checkpoint** works.
6. Quitting at a checkpoint and choosing **Continue** brings the player back to that checkpoint.
7. On one Phone Mid device: **30 fps held for 10 minutes** in the city with the mission NPCs and 20
   simple townsfolk; memory under **1.8 GB**.

Not in the milestone: combat, mounts, other heroes, interiors, the market, the king's men, voice.

## C2. What is missing today [TECH]

| needed by ch01 | state today |
|---|---|
| tiles `t_08_09`, `t_09_09` | **built** (`pipeline/out/world/`), but terrain only; no static mesh (P1); school ground covered by 4 town blocks (P3) |
| the Sainik `p_sainik` | in the roster (176 cm, athletic, warrior style); **not built yet**; no game export (B4.4) |
| mission NPCs | `drona`, `kripa`, `arjuna`, `yudhishthira`, `duryodhana`, `bhima`, `armoury_master` are in the roster; `bhima` and `yudhishthira` have been built; **`kaurava_retainer` is not in the roster** (the data test fails on it; until fixed, the `guard` archetype) |
| items | `item_bow_bundle`, `item_wooden_bird`, `item_practice_bow`, `item_reed_arrows_5` exist in `game/items/items.json` |
| locations | `loc_school_armoury`, `loc_school_range`, `loc_school_tree_target`, `loc_hastinapura_school` — **no `game/world/locations.json` yet** (doc 00 3.2, doc 07 decision 5) |
| set piece | none: range, armoury hut, the target tree, hedges, a cart, straw targets, practice arrows |
| animations | none in the repository |
| Unity project | none |

## C3. Step list [DESIGN; hours are GUESS for one AI agent with review by the lead]

Four lanes run **in parallel** (different folders, so agents do not collide). "Needs" lists the steps
that must be finished first.

### Lane A — pipeline (Python / Blender, runs on the GitHub farm)

| step | work | needs | hours |
|---|---|---|---|
| A1 | `tile_build.py`: export `_static.glb` (P1) and heights/walls/doors in placements (P2) | — | 5 |
| A2 | POI `clear_radius_m` + skip lots (P3); rebuild the two tiles (+ `t_08_08`, `t_09_08` as spares) on `world.yml` | A1 | 3 |
| A3 | `tree_export.py` (P5): 7 trees + bush, LOD0/LOD1/card | — | 6 |
| A4 | character **game export**: deform skeleton + Humanoid bone table, texture bake, LODs, FBX, `report.json` budget test; run for `p_sainik` | — | 20 |
| A5 | game export for the 8 mission NPCs (`characters.yml`, 8 jobs in parallel) | A4 | 3 + 1 h CI |
| A6 | animation set: retarget ~12 CC0 clips to our skeleton | A4 (skeleton) | 14 |
| A7 | `game/world/locations.json` + schema + test, with the 4 school locations (offsets from the `school_of_arms` POI) — **if the data team has not done it** | — | 3 |
| A8 | pack job: zips + `manifest.json` to Release `content-YYYYMMDD`; `tools/unity/fetch_content.py` | A2, A3, A5, A6 | 5 |
| | **lane total** | | **≈ 60** |

### Lane B — Unity foundation

| step | work | needs | hours |
|---|---|---|---|
| B1 | create `unity/` (6000.3 LTS, URP, Forward+), packages, player settings (IL2CPP, Vulkan/Metal), asmdefs, `.gitignore`, 5 URP tier assets | — | 5 |
| B2 | Core: Boot scene, ServiceHub, EventBus, GameClock (48 min day), `WorldPos`, `FloatingOrigin` + edit tests | B1 | 7 |
| B3 | `DataImporter` (game JSON → TextAssets, `ItemDef`s) and `LocationDb` | B1, A7 | 4 |
| B4 | `TileImporter` (B4.3) + material remap table + edge and gate tests | B2, A1 | 10 |
| B5 | `TileStreamer` + Addressables groups for Hastinapura + far-world placeholder (flat, map-coloured) + edge fence | B4 | 9 |
| B6 | tree instance renderer (indirect draw, GPU cull, 3 levels, collider pool) | B4, A3 | 10 |
| B7 | `CharacterPostprocessor` (Humanoid, LODGroup, materials) | B1, A4 | 5 |
| B8 | player controller (CharacterController, walk 5 / run 15–18 km/h per doc 09 C2, carry = walk only), Cinemachine 3 camera, Input System actions generated from `ui.json` `OnFoot` + `Global`, touch stick | B7, A6 | 12 |
| | **lane total** | | **≈ 62** |

### Lane C — gameplay for ch01

| step | work | needs | hours |
|---|---|---|---|
| C1 | mission core: `MissionDb`, `TriggerManager`, `MissionRunner`, `ConditionEval`, `ActionExec`, `CleanupList`, all-handlers test (handlers ch01 does not use are stubs that log "not yet") | B2, B3 | 16 |
| C2 | ch01 handlers: objectives `watch_cutscene`, `deliver`, `reach_unseen`, `collect`, `hit_targets`, `talk_to`, `choose`; NPC tasks `train_archery`, `idle`; simple cutscene player (camera shots + subtitled lines from `dialogue`) | C1, B8 | 20 |
| C3 | awareness (detect meter, view cone 90°, 25 m, cover tags `hedge`, `cart`, `tree`) — first piece of doc 08 C8.2 | C2 | 6 |
| C4 | archery minigame: draw, hold, release, 15 m straw targets, wind 0.1, counter `hits` (doc 08 C3) | B8 | 8 |
| C5 | set piece `setpiece/school_of_arms` from kit pieces (range 40 × 25 m, armoury hut, target tree, hedges, cart, 3 straw targets) | A2, B4 | 8 |
| C6 | `SaveService`: checkpoint, auto after pass, suspend, Continue; round-trip test | C1 | 8 |
| C7 | minimal HUD: objective line, timer, 3 blips on a simple mini-map from the tile pictures, warning text, fail screen (Retry / Skip after 3 / Quit), medal list on pass | C1 | 10 |
| | **lane total** | | **≈ 76** |

### Lane D — build, device test, integration

| step | work | needs | hours |
|---|---|---|---|
| D1 | `unity.yml` (B12.2) + owner adds the 3 licence secrets (owner: about 30 min) | B1 | 6 |
| D2 | phone test on one mid Android: profiler captures, fix the top 3 costs, set Phone Mid numbers in B11 from measurements | B6, C5 | 8 |
| D3 | integration pass: play the whole mission 5 times, fix, record a video for the owner | all | 8 |
| | **lane total** | | **≈ 22** |

### C4. Total and calendar [GUESS]

| | value |
|---|---|
| work | **≈ 220 agent-hours** (lanes A 60, B 62, C 76, D 22) |
| longest chain | A4 → A6 → B8 → C2 → C3 → D3 ≈ 20 + 14 + 12 + 20 + 6 + 8 = **80 h** |
| calendar with 4 lanes in parallel and lead review | **about 3 weeks** |
| biggest risks | (1) the character game export (930-joint Rigify rig, no baked textures) — A4 may take twice as long; (2) the CI licence decision; (3) phone performance of the merged static city mesh |

Order of the first week: A1, A3, A4, A7, B1, B2 start on day 1 — they need nothing else.

---

## Comparison: GTA V, RDR2, GTA VI and us

| topic | GTA V | RDR2 | GTA VI | RATHAYUGA |
|---|---|---|---|---|
| map pieces | YMAP lists + YTYP models, LOD → SLOD1–4 | same engine family (RAGE) | upgraded RAGE | placements + kits, mesh → low → card, far-world mesh |
| streaming storage | disc + HDD on 360 | HDD / SSD | fast SSD, "near-instant" loads (Sony) | phone flash; 1 km tiles ready in ≤ 30 s |
| frame rate | 30 on old consoles | 30 on consoles | 30 on PS5 and Pro (CPU limit) | 30 phones, 60 PC |
| detail knobs | distance, extended distance, population sliders | geometry LOD 5 steps, grass LOD 10 steps, tree quality | — | 5 tiers + crowd sliders |
| missions | compiled scripts, one at a time | same | — | JSON files, one C# runner |
| engine | own (RAGE) | own (RAGE) | own (RAGE) | Unity 6.3 LTS, URP |

---

## Open questions

1. **Licence secrets.** May the CI use three Unity secrets (Personal licence of a separate account)?
   Without them no Unity build runs on GitHub (B12.1). This changes doc 07 decision 3.
2. **FBX for characters.** Is it acceptable that Unity gets FBX files (for the Humanoid avatar) while
   `.glb` stays the archive? Or should we try a glTF importer with avatar support first?
3. **Height resolution.** `regions.json` promises 1,025 / 513 samples per tile; the builder makes 101.
   Is 10 m ground good enough until ring 1, or do we change the builder now (P6)?
4. **iOS delivery.** Apple on-demand resources, our own download screen, or the whole game in the app?
   (The phone game will be about 3–4 GB, B8.)
5. **Minimum phone.** Vulkan-only Android and iPhone 11 as the floor (Phone Low) — acceptable for the
   Indian market, where many phones are older? Dropping Vulkan-only would also drop the GPU Resident
   Drawer on those phones.
6. **Kaurava retainer.** `npc_kaurava_retainer` is used in three chapter-1 missions (`ch01_school_of_arms`,
   `ch01_raising_the_arena`, `ch01_teacher_in_the_river`) and `tests/test_game_data.py` fails on it today
   [TECH]. Because he comes back (and turns hostile in an outcome), we propose a **roster entry**, not an
   `npc_x_` extra. Who adds it?
7. **Unity version moves.** Unity 6.7 LTS is "coming soon" [TECH]. Do we stay on 6.3 LTS until the first
   public build (support to December 2027)?
8. **Who owns `locations.json`?** It blocks C1/C2 of the milestone; the data team (task 6) or lane A?

---

## Status: engine core (code)

*Written 2026-12-03. This is what exists as code today, not a plan.*

All of this is **plain C#** (no `UnityEngine`, C# 9, .NET Standard 2.1) under
`unity/Assets/Rathayuga/Code/Runtime/<Area>/`, namespace `Rathayuga.<Area>`. The same files build in
Unity and in dotnet. `engine-tests/` (xunit) tests them with the **real** `game/` JSON files:
**201 tests pass, 5 are skipped** (they wait for `locations.json` and `kingdoms.json`). The build also
compiles every file once more for .NET Standard 2.1 / C# 9, so an API Unity lacks breaks the build.
CI runs it as the job **engine-core** in `.github/workflows/tests.yml` (no Blender, no Unity).

### What exists in code now

| area | files | what works |
|---|---|---|
| **Core** (lane B2) | `WorldPos`, `Vec3d`, `FloatingOrigin`, `GameClock`, `EventBus`, `ServiceHub`, `Services`, `GameData`, `SeededRandom` | world km ↔ local metres (B3), origin shift, 48-minute day, typed events, service interfaces, data loading, deterministic random |
| **Data** (B3) | `DataJson`, `ItemDb`, `MountDb`, `Roster` | items and shops (prices, opening hours), mounts and speeds, characters / ambient / animals, npc id rules of decision 5 |
| **World** (B3, B5 logic) | `WorldMap`, `LocationDb`, `Population`, `WeatherTable`, `KingdomDb`, `TileStreamer` | tiles, regions, places, roads; `loc_` → position; crowd tables per zone and 2-hour slot; weather picks and temperature; tile load/unload plan with 250 m hysteresis and mission pins (phone 3×3, PC 5×5) |
| **Missions** (C1, C2 logic) | `MissionDb`, `MissionRunner`, `TriggerManager`, `ConditionEval`, `ActionExec`, `ObjectiveTracker`, 18 objective types, `SubtitleDialoguePlayer`, `MissionCtx`, `CleanupList`, `MissionLog`, `FlagStore` | **every mission file loads with 0 errors**; all 29 condition types, 30 actions, 18 objective types and 8 trigger types of the schema; checkpoints, warn-first fails, retry, skip after 3 fails, quit, pass with medals / outcomes / rewards; `ch01_school_of_arms` plays from start to PASSED in a test (both choices) |
| **Save** (C6 logic, B10) | `CanonicalJson`, `SaveSlots`, `FileStores`, `SaveBody`, `SaveFile`, `SaveCodec`, `SaveMigrations`, `SaveValidator`, `SaveService`, `Saveables` | canonical JSON + SHA-256 equal to Python's (checked on `example_save.json`); gzip files; write `.tmp` → `.bak` → slot; load slot → `.bak` → newest autosave; 3 rotating autosaves, checkpoint and suspend slots; migrator chain |

The test double `engine-tests/Missions/FakeWorld.cs` stands in for the world, NPCs, inventory, HUD,
save and hero progress, and records every call.

### What is stubbed or missing

- **No Unity glue yet**: no MonoBehaviour calls `MissionRunner.Tick`, `TriggerManager.Tick`,
  `TileStreamer.Update` or the dialogue player every frame; no `IWorld` / `INpcService` / `IInventory` /
  `IHud` in Unity; no Boot scene.
- Optional services fall back to simple behaviour: fades are instant, weather / messenger / minigame
  requests are only events or log lines, text is always English.
- Not built: awareness (detect meter, lane C3, so nothing sends `WatcherAlert`), the archery minigame
  (C4), NPC movement for follow / escort, outfit and hero switch, `lock_area`, king's men limits during
  a mission, cutscene camera and voice.
- Save: no thumbnails, no cloud saves, no worker thread, and only the clock has Capture/Restore so far.
- Data files that do not exist yet: `game/world/locations.json` (missions use about 230 `loc_` ids)
  and `game/world/kingdoms.json`; their readers use a guessed format. 9 item ids used by missions are
  not in `items.json` yet.

### Next steps

1. **Unity project (B1)**: create the project, packages (URP, Input System, Cinemachine,
   `com.unity.nuget.newtonsoft-json`), and the `Rathayuga.Runtime` asmdef that already sits next to
   the code.
2. **Unity glue (MonoBehaviours)** in `Runtime/<Area>/Unity/` folders (dotnet leaves those out):
   `GameBoot` (fills the `ServiceHub`, loads data from TextAssets), `MissionDriver` (ticks the runner,
   triggers and dialogue), `TileStreamerBehaviour` (carries out a `StreamPlan` with Addressables),
   `SaveDriver` (suspend on pause, snapshot on the main thread, write on a worker), and Unity
   versions of `IWorld`, `INpcService`, `IInventory` and `IHud`.
3. **Scenes**: `Boot`, `Dev_FirstPlayable` with tiles `t_08_09` and `t_09_09` and the school of arms
   set piece.
4. **Edit-mode tests in Unity** (B12.3): load `example_save.json` and compare the checksum on device;
   all missions load.
5. Data: write `locations.json` (open question 8) and `kingdoms.json`, then remove the skips.

---

## Sources

### Rockstar games
- [alt:V — GTA game files reference (YMAP, YTYP, YMF)](https://docs.altv.mp/gta/articles/references/game-files.html) (search extract)
- [GTA5-Mods — Project Forest (YMAP): LOD/SLOD split and clustering](https://www.gta5-mods.com/maps/project-wood) (search extract)
- [GTA5-Mods — MapLoader Pro](https://el.gta5-mods.com/scripts/maploader-pro) (search extract)
- [NVIDIA — Grand Theft Auto V PC Graphics & Performance Guide](https://www.nvidia.com/en-us/geforce/news/grand-theft-auto-v-pc-graphics-and-performance-guide/) (search extract)
- [PC Gamer — GTA 5 PC graphics options in full](https://www.pcgamer.com/gta-5-pc-graphics-options-in-full) (search extract)
- [Steam Community — GTA V settings discussion](https://steamcommunity.com/app/271590/discussions/0/611703999967486724) (search extract)
- [Engadget — Rockstar doesn't recommend installing GTA5 "Play" disc on 360](https://www.engadget.com/2013/09/16/rockstar-doesnt-recommend-installing-gta5-play-disc-on-360/) (search extract)
- [CinemaBlend — Digital Foundry confirms GTA 5 frame-rate and asset issues](https://cinemablend.com/games/Digital-Foundry-Confirms-GTA-5-Framerate-Asset-Issues-Xbox-360-PS3-59165.html) (search extract)
- [Overclock3D — RDR2 PC performance review and optimisation guide](https://overclock3d.net/reviews/software/red-dead-redemption-2-pc-performance-review-and-optimisation-guide/2/) (search extract)
- [GamingBolt — RDR2 PC tech analysis](https://gamingbolt.com/red-dead-redemption-2-pc-tech-analysis-comparison-with-ps4-pro-and-more/amp) (search extract)
- [NeoGAF — "RDR2 all settings explained by DF"](https://www.neogaf.com/threads/red-dead-redemption-2-all-settings-explained-by-df.1510327/) (search extract)
- [PC Gamer — RDR2 settings guide](https://www.pcgamer.com/au/red-dead-redemption-2-settings-guide-system-requirements-performance-tweaks-benchmarks-and-more/) (search extract)
- [TweakTown — GTA 6 "most visually striking game of the generation" (Digital Foundry)](https://www.tweaktown.com/news/114763/gta-6-deemed-the-single-most-visually-striking-game-of-the-generation-by-tech-experts/index.html) (search extract)
- [TweakTown — GTA 6 struggles to hold 30 fps on base PS5](https://tweaktown.com/news/114764/gta-6-struggles-to-hold-30-fps-on-base-ps5-more-often-than-expected) (search extract)
- [Push Square — GTA 6 base PS5 performance](https://pushsquare.com/news/2026/11/gta-6-base-ps5-performance-suffers-minor-and-sustained-frame-rate-drops-but-its-unwavering-on-ps5-pro) (search extract)
- [Dexerto — Sony: GTA 6 near-instant loading on PS5](https://www.dexerto.com/gta/sony-says-gta-6-will-play-better-on-playstation-5-with-near-instant-loading-times-3379114/) (search extract)
- [TweakTown — GTA 6 leak: 40 % of buildings enterable](https://www.tweaktown.com/news/102501/gta-6-leaks-you-can-enter-40-of-buildings-while-all-smaller-shops-be-entered-destroyed/index.html) (search extract)

### Unity, GameCI, GitHub, stores
- [GameCI documentation — GitHub activation (source file)](https://raw.githubusercontent.com/game-ci/documentation/main/docs/03-github/02-activation.mdx)
- [GameCI documentation — GitHub builder (source file)](https://raw.githubusercontent.com/game-ci/documentation/main/docs/03-github/04-builder.mdx)
- [Unity Discussions — Unity no longer supports manual activation of Personal licenses](https://discussions.unity.com/t/unity-no-longer-supports-manual-activation-of-personal-licenses/926760) (search extract)
- [Unity Manual — Manual activation guide (6000.6)](https://docs.unity3d.com/6000.6/Documentation/Manual/ManualActivationGuide.html) (search extract)
- [game-ci/unity-license-activate](https://www.github.com/game-ci/unity-license-activate) (search extract)
- [Unity blog — Unity 6.3 LTS is now available](https://unity.com/blog/unity-6-3-lts-is-now-available) (search extract)
- [Unity — Unity 6 support and releases](https://unity.com/releases/unity-6/support) (search extract)
- [Unity Manual — GPU Resident Drawer (6000.3)](https://docs.unity3d.com/6000.3/Documentation/Manual/urp/gpu-resident-drawer.html) (search extract)
- [Unity Manual — GPU Resident Drawer performance (6000.6)](https://docs.unity3d.com/Manual/urp/gpu-resident-drawer-performance.html) (search extract)
- [Unity Manual — Reduce rendering work on the CPU in URP](https://docs.unity3d.com/Manual/urp/reduce-rendering-work-on-cpu.html) (search extract)
- [Unity — Mobile game optimization tips, part 2](https://unity.com/how-to/mobile-game-optimization-tips-part-2) (search extract)
- [Unity blog — Tips on profiling, memory and code architecture (65 % frame budget)](https://unity.com/blog/games/optimize-your-mobile-game-performance-tips-on-profiling-memory-and-code-architecture-from) (search extract)
- [Unity Manual — Adaptive Performance: CPU and GPU performance control](https://docs.unity.com/en-us/engine/6000.3/manual/analysis/runtime-performance-scaling/adaptive-performance/performance-optimization-strategies/cpu-gpu-performance-control) (search extract)
- [Unity Addressables — Load a scene (2.7)](https://docs.unity3d.com/Packages/com.unity.addressables@2.7/manual/LoadingScenes.html) (search extract)
- [Meta — Unity sample: asset streaming with Addressables](https://developers.meta.com/vr/documentation/unity/unity-sample-asset-streaming) (search extract)
- [Unity glTFast — features (6.7)](https://docs.unity3d.com/Packages/com.unity.cloud.gltfast@6.7/manual/features.html) (search extract)
- [UnityGLTF (Khronos) — coordinate conversion inverts X](https://github.com/prefrontalcortex/UnityGLTF) (search extract)
- [Outlook India Respawn — Optimizing your Unity game (SetPass rule of thumb)](https://respawn.outlookindia.com/gaming/gaming-guides/optimizing-your-unity-game-12-techniques-for-better-performance) (search extract)
- [Google Play Console Help — app size limits and asset packs](https://support.google.com/googleplay/android-developer/answer/9859372) (search extract)
- [MacRumors — App Store cellular download limit raised to 200 MB](https://www.macrumors.com/2019/05/31/app-store-download-limit-upped-to-200mb/) (search extract)

### Our own files
- [`pipeline/tile_build.py`](../../pipeline/tile_build.py), outputs in `pipeline/out/world/t_08_09/`, `t_09_09/`
- [`pipeline/char_build.py`](../../pipeline/char_build.py), [`pipeline/body_mpfb.py`](../../pipeline/body_mpfb.py), output `pipeline/out/chars/bhima/bhima.glb`
- [`game/world/regions.json`](../../game/world/regions.json), [`game/missions/ch01_school_of_arms.json`](../../game/missions/ch01_school_of_arms.json), [`game/schema/save.schema.json`](../../game/schema/save.schema.json), [`game/ui/ui.json`](../../game/ui/ui.json), [`game/items/items.json`](../../game/items/items.json)
- [`.github/workflows/world.yml`](../../.github/workflows/world.yml)
- Docs [00](00-review.md), [01](01-characters-tech.md), [02](02-missions-and-progress.md), [04](04-world-map.md), [06](06-github-farm.md), [07](07-decisions.md), [08](08-combat.md), [09](09-mounts-and-vehicles.md), [10](10-items-and-shops.md), [11](11-hud-save-controls.md), [12](12-living-world.md)
