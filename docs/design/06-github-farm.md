# 06 · The GitHub farm: building game content in parallel on GitHub Actions

Game: **Maharathi - Path of Dharma** (open world, Mahabharata period, PC + Android + iOS, realistic look).

This repository is **public**. GitHub gives public repositories free computers ("runners") for
GitHub Actions. We use them as a free **content farm**: many computers work at the same time, each
one builds one piece of the game (one character, a few map tiles, one picture), and one last job
collects everything.

This document has these parts:

1. GitHub Actions facts (limits, sizes, prices), with sources.
2. What the facts mean for us: the rules of the farm.
3. What we already have.
4. The full set of workflows, one by one (trigger, inputs, matrix, outputs, time, size).
5. How the 20 free computers are shared.
6. Change detection: build only what changed.
7. Publishing results safely.
8. Avoiding rate limits.
9. Security and clean logs.
10. Time and size budget.
11. Later farms.
12. Build order.

This is a **design only**. No workflow file is written or changed by this document.

## How to read the tags

| tag | meaning |
|---|---|
| **[FACT]** | Said by GitHub (docs, changelog, blog). A link is in "Sources". |
| **[CHECK]** | We believe this is how GitHub works, but we could not open the GitHub page from here. Check it on the live page before we depend on it. |
| **[REPORTED]** | Said by a third-party site, not by GitHub. |
| **[GUESS]** | Our reasonable guess (times, sizes). Measure it in the first runs. |
| **[OURS]** | Our own design decision. |

Note on research: `docs.github.com` and `github.blog` could **not be opened** from this computer
(blocked by the network here). All GitHub facts below come from **search-engine summaries of those
GitHub pages**. The links in "Sources" point to the real GitHub pages, so the owner can open them and
check. Numbers on GitHub pages change often; check the live page before a big decision.

---

## Part 1 · GitHub Actions facts

### 1.1 Computers (runners)

| item | value | tag | source |
|---|---|---|---|
| Standard runner for a **public** repo (`ubuntu-latest`, x64) | **4 CPU, 16 GB RAM, 14 GB SSD** | [FACT] | [S2], [S3] |
| Since 2024, public repos get 4-CPU Linux/Windows runners (before: 2 CPU) | doubled power for open source | [FACT] | [S3] |
| Linux **arm64** runners (`ubuntu-24.04-arm`) for public repos | free, 4 CPU, 16 GB RAM, 14 GB SSD; generally available since August 2025 | [FACT] | [S4] |
| Labels | `ubuntu-latest`, `ubuntu-24.04`, `ubuntu-22.04`; `ubuntu-26.04` also listed | [FACT] | [S2] |
| GPU | none on standard runners. Blender renders with **Cycles on the CPU**. | [FACT] / [OURS] | [S2] |
| Our Blender (`bpy` 4.2 from PyPI) on arm64 | not checked if a Linux arm64 wheel exists. Until checked, Blender jobs use x64. | [GUESS] | — |

### 1.2 Price and minutes

| item | value | tag | source |
|---|---|---|---|
| Standard GitHub-hosted runners in **public** repos | **free, no minute limit** | [FACT] | [S5], [S6] |
| 2026 price change | hosted runner prices cut on 1 January 2026; public repos stay free | [FACT] | [S6], [S7] |
| Fee for self-hosted runners (announced for March 2026) | postponed after protests; final terms not clear | [REPORTED] | [S8], [S9] |
| Larger runners (more CPU) | **paid**, also in public repos | [FACT] | [S5] |
| Allowed use | runners may be used only for "production, testing, deployment, or publication of the software project" of the repo. No mining, no serverless hosting. | [FACT] | [S10] |

Our farm builds the game of this repository (characters, map, pictures, data checks). That is
"production" of our project. We must **not** use the farm for anything unrelated. [OURS]

### 1.3 How many jobs at the same time

| plan | jobs at the same time (standard runners) | macOS jobs | tag | source |
|---|---|---|---|---|
| Free | **20** | 5 | [FACT] | [S1], [S11] |
| Pro | 40 | 5 | [FACT] | [S1], [S11] |
| Team | 60 | 5 | [FACT] | [S1], [S11] |
| Enterprise | 500 | 50 | [FACT] | [S1] |

- The limit is **shared by all repositories of the account**. If another repository of the same
  account runs jobs, our farm gets fewer computers. [FACT] [S12]
- Jobs over the limit **wait in a queue**. They do not fail. [FACT] [S11]
- The arm64 runners count in the same total of 20. [CHECK] (the docs say "total concurrent jobs")

### 1.4 Time limits

| item | value | tag | source |
|---|---|---|---|
| One job | at most **6 hours**, then it is stopped and fails | [FACT] | [S1] |
| One workflow run | at most **35 days** (running + waiting + approval) | [FACT] | [S1] |
| Re-runs of one workflow run | at most **50** (full and partial re-runs together) | [FACT] | [S13] |
| Queued workflow runs | 500 runs per 10 seconds per repository; over that, new runs are dropped | [FACT] (seen on the Enterprise Server page) | [S14] |
| Workflow trigger events | 1,500 events per 10 seconds per repository | [FACT] | [S14] |

### 1.5 Matrix, job outputs, reusable workflows

| item | value | tag | source |
|---|---|---|---|
| Matrix size | at most **256 jobs** per matrix ("per workflow run" in the docs wording) | [FACT] | [S1], [S15] |
| Dynamic matrix | a first job writes a JSON list to `$GITHUB_OUTPUT`; a later job uses `matrix: ${{ fromJSON(needs.plan.outputs.x) }}` | [FACT] | [S15] |
| `max-parallel` | limits how many jobs of one matrix run at once | [FACT] | [S15] |
| `fail-fast` | when true, one failed job cancels the others; we always set `false` | [FACT] / [OURS] | [S15] |
| Job outputs | at most **1 MB per job**, **50 MB per workflow run** | [FACT] | [S16] |
| Reusable workflows (`on: workflow_call`) | up to **10 levels** deep, up to **50 called workflows** per run (since November 2025) | [FACT] | [S17], [S18] |

### 1.6 Concurrency groups

| item | value | tag | source |
|---|---|---|---|
| Classic behaviour | one run in progress + one waiting per group; a newer waiting run replaces the older waiting run | [FACT] | [S19] |
| `cancel-in-progress: true` | a new run cancels the running one | [FACT] | [S19] |
| New in May 2026 | `queue: max` keeps up to **100** waiting runs per group, in order; only when `cancel-in-progress` is false or not set | [FACT] | [S20] |
| Trap | with the classic behaviour, `cancel-in-progress: false` still **drops** older waiting runs | [REPORTED] | [S21] |
| Same group name in a caller and in a called workflow | can block or cancel itself ("deadlock") | [CHECK] | — |

### 1.7 Triggers

| item | value | tag | source |
|---|---|---|---|
| Push made with `GITHUB_TOKEN` | does **not** start other workflows (stops endless loops). Only `workflow_dispatch` and `repository_dispatch` still start runs. | [FACT] | [S22] |
| Scheduled workflows in a public repo | **switched off after 60 days without repository activity**; must be switched on again by hand | [FACT] | [S23] |
| Scheduled runs | can be late at busy times; the start of every hour is busy; in very busy times a run can be dropped | [REPORTED] (quoting GitHub docs) | [S24] |
| Scheduled runs use which branch | the default branch | [CHECK] | — |
| "Run workflow" button (`workflow_dispatch`) | shown only for workflow files on the default branch | [CHECK] | — |

### 1.8 Storage: artifacts, cache, repository, LFS, releases, Pages

| item | value | tag | source |
|---|---|---|---|
| Artifact retention | default **90 days** for public repos; can be 1–90 days; `retention-days` per upload | [FACT] | [S25], [S26] |
| Artifacts v4 | an artifact cannot be changed after upload; **each job must use its own artifact name**; download many with `pattern:` + `merge-multiple: true` | [FACT] | [S27], [S28] |
| Artifacts per job | at most **500** | [FACT] | [S28] |
| Artifact storage quota | 500 MB (Free plan) is listed; it is not clear from what we read whether public repos count. We believe public repos are free. | [CHECK] | [S5] |
| Cache | **10 GB per repository free**; more is possible at $0.07 per GB per month | [FACT] | [S29] |
| Cache retention | entries not used for **7 days** are removed (can be set up to 90 days for public repos) | [FACT] | [S29], [S30] |
| Cache scope | a run can use caches from its own branch and from the default branch | [CHECK] | — |
| One file in git | blocked over **100 MiB** | [FACT] | [S31] |
| One push | at most **2 GB** | [FACT] | [S32] |
| Repository size | keep it small; GitHub's limit page lists a recommended size of 10 GB on disk (older pages said under 1 GB ideal, under 5 GB strongly recommended) | [FACT] | [S32] |
| Pushes | recommended at most **6 pushes per minute** per repository | [FACT] | [S32] |
| Git LFS on the Free plan | **10 GiB storage + 10 GiB download per month**; over the download limit without a payment method, LFS is switched off until next month | [FACT] | [S33] |
| Release files | each file **under 2 GiB**; no limit on the total size or on download traffic | [FACT] | [S31] |
| Release files per release | 1,000 | [REPORTED] | [S34] |
| GitHub Pages | site at most **1 GB**; soft limit **100 GB traffic per month**; deploy times out after 10 minutes | [FACT] | [S35] |

### 1.9 API rate limits

| item | value | tag | source |
|---|---|---|---|
| `GITHUB_TOKEN` | **1,000 REST requests per hour per repository** | [FACT] | [S1], [S36] |
| Secondary limits (all tokens) | at most 100 requests at the same time; at most **80 "create content" requests per minute** and **500 per hour** | [FACT] | [S36] |
| When hit | answer 403 or 429; wait before trying again | [FACT] | [S36] |

---

## Part 2 · What the facts mean for us: the rules of the farm [OURS]

1. **Free, but 20 computers.** On the Free plan we get 20 jobs at the same time, shared with every
   other repository of the account. Every workflow sets `max-parallel` so that two farms never fight
   for all 20. Part 5 gives the shares.
2. **One job = one piece, small and repeatable.** One character, one pack of map tiles, one
   picture. A job takes 5 to 40 minutes. `timeout-minutes` is always set (never near 6 hours).
3. **Matrix ≤ 256.** The plan job always checks the size. When there are more pieces (304 map
   tiles, 489 street-people variants), the plan job puts several pieces into one job ("packs").
4. **Plan → farm → publish.** Every farm workflow has the same three steps, like `render.yml` now:
   a **plan** job makes the list (JSON), the **matrix** jobs build, and **one publish job** collects.
5. **Only the publish job writes.** Matrix jobs have `contents: read`. They only upload artifacts.
   Only the one publish job of each workflow has `contents: write` and pushes once.
6. **Each farm has its own results branch.** `results` (pictures), `results-characters`,
   `results-world`, `results-catalogue`. Two farms never push to the same branch.
7. **Pictures in git, big files outside git.** Small JPG pictures and reports go to results
   branches. Big files (`.glb`, `.blend`, tile data) go to **artifacts** (short retention) and once a
   week to a **GitHub Release** (zip bundles). Never to git, **never to Git LFS** (see rule 8).
8. **No Git LFS.** Each matrix job checks out the repository. With LFS, 136 character jobs × 77 MB
   of human models (`pipeline/chars/`) = about 10 GB of LFS download in **one** run: the whole
   free month. The models stay in plain git as now. [GUESS for the arithmetic; FACT for the limit]
9. **Build only what changed.** The plan job compares a hash of each piece (its data + the builder
   code) with the hashes of the last good build (Part 6). A night with no changes ends in 2 minutes.
10. **Chains use `workflow_call`, not pushes.** A push made by a workflow does not start other
    workflows [S22]. So the nightly workflow **calls** the farm workflows (reusable workflows).
11. **Few API calls.** Matrix jobs make no `gh api` calls. One push per farm. Release files are
    zipped into about 40 bundles, not 400 single files (Part 8).
12. **Clean public logs.** No secret is needed at all: only the built-in `GITHUB_TOKEN`. Inputs go
    through `env:`, never straight into `run:` lines. No `set -x` in publish steps (Part 9).

---

## Part 3 · What we already have

| file | what it does today | what this design adds |
|---|---|---|
| `.github/workflows/tests.yml` | on push / pull request: fast checks (scripts compile, `render.txt`, textures + licences, design screens, **missions vs JSON schema**, roster planning), then a Blender smoke test (city + 3 small pictures) | `workflow_call` so the nightly can call it; a small tile smoke test; the game-data step moves to `data.yml` |
| `.github/workflows/render.yml` | `render.txt` changes → plan (`run_shot.py --list`) → one job per picture (`max-parallel: 20`) → publish to branch `results` (folder `renders/`, contact sheet, README) | `workflow_call` with an input file name, so the nightly can render its own list |
| `.github/workflows/characters.yml` | `characters.txt` changes → plan (`char_plan.py`: `priority N`, `ids a,b`, `all`; refuses more than 256) → one job per character (CharMorph from a pinned commit, cached) → publish pictures + catalogue to `results-characters`; `.glb`/`.blend` as 14-day artifacts | `workflow_call` with an `ids` input; change detection; street-people set; small pictures |
| `pipeline/run_shot.py` | reads `render.txt` (`name \| script \| KEY=VALUE`), checks names, scripts and settings (blocks `PATH`, `LD_*`, `GITHUB*` …), runs one picture, writes `<name>.jpg` + `<name>.txt` (time) | an env setting `RENDER_FILE` to read another list (for the nightly) |
| `pipeline/char_plan.py` | picks character ids | `--changed manifest.json` mode |
| `pipeline/tile_build.py` | builds one 1 km tile from `regions.json` (terrain `.glb`, placements JSON, top-down map picture, low flying view, info JSON with build seconds); fixed seeds | `world_plan.py` (packs), `world_stitch.py` (edge checks + whole map) |
| `game/` data | 136 characters, 84 street-people types (489 variants), 61 animal types (141 variants); 26 regions, **304 tiles** (cost 1: 178, cost 2: 97, cost 3: 20, cost 4: 9); 2 missions + schema | schemas for roster, regions and dialogue checks |

Gaps found while reading [OURS]:

- `tests.yml` and `render.yml` both run on the same push when `render.txt` and code change; this is
  fine, but both use `ubuntu-latest`. We should pin `ubuntu-24.04` in Blender jobs so that a new
  runner image does not break builds without warning.
- `characters.yml` already lists `results-world` in `branches-ignore`, so the branch name is
  reserved. `world.yml` does not exist yet.
- Missions keep their dialogue inside the mission file (`dialogue` list). There is no separate
  dialogue file yet. The data checks must cover both: dialogue inside missions now, and later
  `game/dialogue/*.json` for street talk ("barks") and phone/letter messages.

---

## Part 4 · The workflow set

### 4.0 Overview [OURS]

| # | file | name on the Actions page | new? | jobs at once (max) | one run (full) |
|---|---|---|---|---|---|
| 1 | `characters.yml` | Build characters | exists, extend | 20 alone, 9 in the nightly | 136 jobs, ~1 h alone |
| 2 | `world.yml` | Build world tiles | **new** | 20 alone, 10 in the nightly | ~118 jobs, ~3 h alone |
| 3 | `data.yml` | Check game data | **new** | 1 | 1 job, 1–2 min |
| 4 | `render.yml` | Render pictures | exists, extend | 20 | 1 job per picture |
| 5 | `catalogue.yml` | Catalogue | **new** | 1 | 1 job, ~5 min |
| 6 | `nightly.yml` | Nightly farm | **new** | 20 in total | all of the above in order |
| 7 | `tests.yml` | Tests | exists, extend | 3 | ~25 min |

The chain inside `nightly.yml`:

```
               ┌───────────── tests (static + smoke) ─────────────┐
 plan-all ──►  ├── data (missions, dialogue, roster, regions)      │
 (what changed)│                                                   ▼
               ├─► characters (heroes) ─► characters (street people) ─┐
               ├─► world (tile packs) ─► stitch ──────────────────────┤
               │                                                      ▼
               └──────────────────────────────────────────► render (beauty shots)
                                                                      ▼
                                                           catalogue ─► pack (weekly release)
```

Every farm workflow keeps working **alone** (push of its request file, or the "Run workflow"
button), and can also be **called** by the nightly. Same code, two ways in.

Common rules for every job [OURS]:

- `runs-on: ubuntu-24.04` (Blender jobs) or `ubuntu-latest` (light jobs).
- `timeout-minutes` set on every job.
- Setup steps as today: `actions/setup-python` with `cache: pip` (keeps the `bpy` wheel), the apt
  libraries for Blender, CharMorph from the `actions/cache` entry.
- Upload with `actions/upload-artifact@v4`, one unique name per job, `retention-days` set.

---

### 4.1 Build characters (`characters.yml`) — extend

**What it does.** Builds each chosen character from `game/characters/roster.json` on its own
runner: body (CharMorph), skin, clothes (`wardrobe.py`), hair, `.glb`, portrait + full-body picture.

**Triggers.**

| trigger | when |
|---|---|
| `push` (paths: `characters.txt`) | owner changes the request on a branch (as today) |
| `workflow_dispatch` (input `request`) | "Run workflow" button (as today) |
| `workflow_call` | **new**: from the nightly |

**Inputs (new, for `workflow_call` and `workflow_dispatch`).**

| input | type | default | meaning |
|---|---|---|---|
| `request` | string | `''` | as today: `priority 1`, `ids bhima,kunti`, `all`, or empty = `characters.txt` |
| `ids` | string (JSON list) | `''` | the nightly passes the exact list; when set, the plan job skips `char_plan.py` |
| `set` | string | `heroes` | `heroes` = `characters` of the roster; `street` = the 84 `ambient` types (each job builds all variants of one type) |
| `max_parallel` | number | `20` | the nightly passes 9 |
| `keep_blend` | boolean | `false` | upload `.blend` files too (big; only when the owner wants to open them) |
| `publish` | boolean | `true` | push pictures to `results-characters` |

**Jobs.**

| job | runs on | matrix | does |
|---|---|---|---|
| `plan` | ubuntu-latest, 5 min | — | list of ids (≤ 256), output `ids` |
| `build` | ubuntu-24.04, 60 min | `id: fromJSON(needs.plan.outputs.ids)`, `fail-fast: false`, `max-parallel: inputs.max_parallel` | builds one character (or one street type with all its variants) |
| `publish` | ubuntu-latest, 10 min | — | downloads `char-pics-*`, makes the catalogue (`char_catalogue.py`), pushes to `results-characters` |

**Outputs.**

| what | where | kept |
|---|---|---|
| portrait + full body (JPG, made small: max 640 × 960), info JSON, `sheet.jpg`, `README.md` table | branch `results-characters` (`characters/` and `street/` folders) | until the next run replaces it |
| `.glb` | artifact `char-files-<id>` | 7 days in the nightly, 14 days by hand |
| `.blend` | artifact `char-blend-<id>` | only with `keep_blend`, 3 days |
| `.glb` bundles | weekly GitHub Release (4.7) | until the owner deletes |

**Time and size [GUESS; measure].**

| set | jobs | per job | runner minutes | alone (20 at once) | in nightly (9 at once) |
|---|---|---|---|---|---|
| heroes (all 136) | 136 | 3 min setup + 4–8 min build | ~1,200 | ~1 h | ~2.2 h |
| heroes, priority 1 (30) | 30 | same | ~300 | ~20 min | ~35 min |
| street (84 types, 489 variants) | 84 | 3 min + ~6 variants × 2–3 min | ~1,700 | ~1.5 h | ~3 h |

Sizes per hero: `.glb` 15–40 MB, `.blend` 50–150 MB, pictures 0.2–0.5 MB after shrinking [GUESS].
Branch `results-characters` for all heroes + one contact sheet per street type: ~80–120 MB.

Work needed in the builder before `set: street` works: `char_build.py` must build an ambient type
with its variants (seeded faces, outfit colours from the type). [OURS]

---

### 4.2 Build world tiles (`world.yml`) — new

**What it does.** Builds the open-world map tile by tile (doc 04, Part C): terrain `.glb`, placement
list, top-down map picture and a low view for every 1 km tile of `game/world/regions.json`, then
joins all map pictures into one world map and checks the tile edges.

**Why packs and not one job per tile.** There are **304 tiles**, more than the 256 matrix limit.
Setup (Python, Blender, apt) takes about 3 minutes per job; 304 jobs would waste ~15 runner-hours on
setup alone. So `world_plan.py` puts tiles into **packs** of about the same work, using the
`build_cost` of each tile (1 to 4). [OURS]

- Pack size: total cost ≤ 4. Costs today: 178 × 1 + 97 × 2 + 20 × 3 + 9 × 4 = **468 units**.
- First-fit packing gives about **118 packs**: 9 packs of one cost-4 tile, 20 packs of a cost-3 +
  a cost-1 tile, ~49 packs of two cost-2 tiles, ~40 packs of four cost-1 tiles.
- After the first runs, the plan job uses the **measured** seconds of each tile (`<tile>.json`
  already has `seconds`; the catalogue keeps them in `timings.json`) and aims at ~30 minutes per pack.
- Tiles of one pack are neighbours when possible (same region), so the pictures and logs are easy
  to read.

**Triggers.**

| trigger | when |
|---|---|
| `push` (paths: `world.txt`) | owner changes the request on a branch; same idea as `characters.txt` |
| `workflow_dispatch` (input `request`) | button |
| `workflow_call` | from the nightly |

A line of `world.txt` (new file, one line):

```
ring 0 | ring 1 | ring 2 | region hastinapura,khandava | tiles t_08_09,t_08_10 | all
```

Rings are the build order of doc 04 (C8): ring 0 = 4 test tiles, ring 1 ≈ 25 tiles, ring 2 ≈ 150,
ring 3 = all 304.

**Inputs.**

| input | type | default | meaning |
|---|---|---|---|
| `request` | string | `''` | as in `world.txt` |
| `packs` | string (JSON) | `''` | the nightly passes ready packs: `[{"id":"p001","tiles":"t_08_09 t_08_10"}, …]` |
| `quality` | string | `full` | `preview` = `GRID_M=50 SPP=8` (fast check), `full` = normal settings |
| `max_parallel` | number | `20` | the nightly passes 10 |
| `publish` | boolean | `true` | push to `results-world` |

**Jobs.**

| job | runs on | matrix | does |
|---|---|---|---|
| `plan` | ubuntu-latest, 10 min | — | `world_plan.py`: chosen tiles → packs (≤ 256), output `packs`; later also the global maps (rivers, roads, height) as artifact `world-plan` |
| `tiles` | ubuntu-24.04, 90 min | `pack: fromJSON(needs.plan.outputs.packs)`, `fail-fast: false`, `max-parallel` | runs `tile_build.py` for each tile of the pack, one after another; removes temporary files after each tile (disk is 14 GB) |
| `stitch` | ubuntu-latest, 20 min | — | `world_stitch.py`: equal heights on shared edges, roads and rivers continuous, points of interest on land; joins `<tile>_map.jpg` into `world_map.jpg` |
| `publish` | ubuntu-latest, 10 min | — | map pictures + report to `results-world` |

**Outputs.**

| what | where | kept |
|---|---|---|
| `world_map.jpg` (whole map, ~8,000 px wide [GUESS]), small tile pictures (512 px), `report.md` (edge checks, counts, times), `tiles.json` | branch `results-world` | replaced by the next run, merged with unchanged tiles (Part 7) |
| `<tile>_terrain.glb`, `<tile>_placements.json` | artifact `tile-files-<pack>` | 7 days |
| tile data bundles (one zip per region) | weekly GitHub Release | until the owner deletes |

**Time and size [GUESS; measure].**

| request | packs | per pack | runner minutes | alone (20 at once) | nightly (10 at once) |
|---|---|---|---|---|---|
| ring 0 (4 tiles) | 1–2 | 20–35 min | ~50 | ~35 min | ~35 min |
| ring 1 (~25 tiles) | ~10 | 20–35 min | ~300 | ~35 min | ~35 min |
| all 304 tiles | ~118 | 20–35 min | ~3,200 | ~2.8 h | ~5.5 h |

Doc 04 guesses 2–20 MB per tile on disk (wild to city). Today's `tile_build.py` uses a 20 m grid and
writes much smaller files. Pictures on the branch: ~304 × 2 × 60–80 KB ≈ 40–50 MB + the world map.

---

### 4.3 Check game data (`data.yml`) — new

**What it does.** Checks all game data with JSON Schema and with our own rules. No Blender. One
small job.

**Why one job and not a matrix.** The checks take seconds; a runner needs ~20 seconds to start.
A matrix would be slower. If we later have more than ~2,000 data files, split by chapter
(18 jobs). [OURS]

**Triggers.** `push` and `pull_request` with paths `game/**`, `tests/test_game_data.py`;
`workflow_call` (nightly and `tests.yml`); `workflow_dispatch`.

**Inputs.** None needed. (`strict: boolean` = treat notes as failures, default `false`.)

**Checks.**

| data | check |
|---|---|
| `game/missions/*.json` | valid against `game/schema/mission.schema.json` (JSON Schema 2020-12, as `test_game_data.py` does today); id = file name; stage graph whole (start exists, every `next`, branch `goto` and choice `then` exists, every stage reachable); chapters 1–18 |
| dialogue (inside missions today; later `game/dialogue/*.json`) | every conversation used by a stage or action exists; every speaker is `npc_<roster id>`, `hero` or `narrator` (mission-only extras need a rule, see `00-review.md`); every line has an id that is unique in the whole game (for voice files and subtitles); subtitle length ≤ 2 lines of ~42 characters; choices point to existing conversations; no empty lines |
| `game/characters/roster.json` | new `character.schema.json`; ids unique; every character can be planned (`char_build.plan`, as `test_characters.py` does) |
| `game/world/regions.json` | new `world.schema.json`; 304 tiles cover the map with no gaps or overlaps; every tile's region exists; every settlement inside its region's box; activity totals match `map.totals` |
| cross checks | every mission giver, location and NPC exists in roster/regions; every chapter 1–18 has at least one story mission (note only, until all are written) |

**Outputs.**

| what | where |
|---|---|
| short report (ok / failed / notes) | the run page (`$GITHUB_STEP_SUMMARY`) |
| `data-report.json` + `voice_lines.csv` (every line: id, speaker, text, mission) — the script for voice recording | artifact `data-report`, 30 days; the catalogue copies the report |

**Time.** 1–2 minutes. One runner.

---

### 4.4 Render pictures (`render.yml`) — exists, small extension

Stays as it is. Additions [OURS]:

- `workflow_call` with input `file` (default `render.txt`). The nightly passes `render-nightly.txt`:
  a fixed list of ~10 "beauty shots" (city aerial, street, map, one view per finished ring), so the
  owner sees progress every morning.
- `run_shot.py` reads the list from the env setting `RENDER_FILE` (only names inside the repository
  root, ending in `.txt`; checked like the other settings).
- Input `max_parallel` (default 20).
- Pictures and the contact sheet go to `results` as today.

**Time.** 3 + (3–15) minutes per picture; 10 pictures ≈ 20 minutes with 10 runners.

---

### 4.5 Catalogue (`catalogue.yml`) — new

**What it does.** Collects the results of all farms into **one page** the owner opens every morning.

**Triggers.** `workflow_call` (end of the nightly), `workflow_dispatch`.

**Job.** One job, ubuntu-latest, 10 minutes, `contents: write`.

1. Fetch the branches `results`, `results-characters`, `results-world` (depth 1, read only).
2. Download the artifacts `data-report` and the run's timings.
3. Write the page and push it to the branch **`results-catalogue`**:

```
results-catalogue/
  README.md          # the page: GitHub shows it on the branch
  manifest.json      # hash of every built piece (for change detection, Part 6)
  timings.json       # seconds per character, per tile, per picture (for packing)
  status.json        # failed pieces of the last run (the next run tries them first)
  history.csv        # one line per night: counts, failures, total runner minutes
```

The page (`README.md`) has these sections:

| section | shows |
|---|---|
| Today | date, run number, branch, commit; ok / failed counts per farm; links to the run |
| Characters | the contact sheet; table: portrait, name, faction, chapters, `.glb` size, build time, status |
| Street people | one contact sheet per type |
| World | `world_map.jpg`; ring progress (tiles done / total); table per region |
| Pictures | the beauty shots |
| Missions | table: id, chapter, kind, stages, conversations, voice lines, schema ok |
| Budget | runner minutes of the night, repository size, artifact and release sizes |

Pictures are **linked** from the other results branches, not copied, so the catalogue branch stays
tiny. The links are full addresses built from `GITHUB_REPOSITORY`, for example
`https://raw.githubusercontent.com/<repo>/results-characters/characters/<id>_portrait.jpg`.

Optional later: publish the same page to **GitHub Pages** (limit 1 GB [S35]). Not needed now: the
README on the branch is enough. [OURS]

---

### 4.6 Nightly farm (`nightly.yml`) — new

**What it does.** Runs everything in the right order, once a night, building only what changed.

**Triggers.**

| trigger | value | why |
|---|---|---|
| `schedule` | `cron: '41 20 * * *'` (once a day, at minute 41, not at :00) | busy at the start of every hour [S24] |
| `workflow_dispatch` | inputs below | run by hand |
| `push` (paths: `nightly.txt`) | change the file on a branch | to test the whole chain on a branch **before** it is on the default branch (schedules and the button only work from the default branch [CHECK]) |

Merging `nightly.yml` into the default branch needs the owner's approval, as every merge. [OURS]

**Inputs.**

| input | type | default | meaning |
|---|---|---|---|
| `scope` | choice `changed` / `all` / `failed` | `changed` | `all` = rebuild everything; `failed` = only what failed last night (`status.json`) |
| `parts` | string | `data,characters,street,world,render` | which farms to run |
| `release` | boolean | `false` | make the weekly release now (normally Sundays) |

**Concurrency.** `group: nightly`, `cancel-in-progress: false`, `queue: max` [S20]. A second night
waits; it never kills a half-done farm. The called workflows use **different** group names
(`characters-…`, `world-…`), never `nightly`.

**Jobs.**

| job | uses | needs | parallel | does |
|---|---|---|---|---|
| `plan-all` | own job, 5 min | — | 1 | reads `manifest.json` from `results-catalogue`; computes hashes; outputs `heroes`, `street`, `packs`, `renders` (JSON lists) and `any` (true/false). Writes the plan to the run summary. |
| `tests` | `./.github/workflows/tests.yml` | — | up to 2 | static checks + smoke |
| `data` | `./.github/workflows/data.yml` | `plan-all` | 1 | data checks |
| `heroes` | `./.github/workflows/characters.yml` with `ids`, `set: heroes`, `max_parallel: 9` | `plan-all`, `data` | 9 | if list not empty |
| `street` | same with `set: street`, `max_parallel: 9` | `heroes` | 9 | street people after heroes |
| `world` | `./.github/workflows/world.yml` with `packs`, `max_parallel: 10` | `plan-all`, `data` | 10 | tiles + stitch + publish |
| `render` | `./.github/workflows/render.yml` with `file: render-nightly.txt` | `world`, `street` | up to 20 | beauty shots on the new state |
| `catalogue` | `./.github/workflows/catalogue.yml` | all above, `if: !cancelled()` | 1 | the morning page |
| `pack` | own job, 30 min | `catalogue`; Sundays or `release: true` | 1 | weekly release (4.7) |

If `data` fails, no farm starts (bad data would make bad content). If one character fails, the
others still publish (`fail-fast: false`; publish runs with `if: !cancelled()`), and the failure is
listed in `status.json`.

Called workflows: 6 per run, nesting 2 levels; the limits are 50 and 10 [S17]. Job outputs: the
largest list (packs) is ~10 KB; the limit is 1 MB per job [S16].

**60-day rule.** The schedule is switched off after 60 days without activity in the repository
[S23]. We do not know if pushes by the workflow itself count as activity [CHECK]. The catalogue
shows the date of the last night; if it is old, the owner switches the workflow on again.

---

### 4.7 Weekly release (job `pack` of the nightly)

**What it does.** Puts the big game files where the game engine project can download them.

- Release tag `content-YYYY-MM-DD`, marked "pre-release", notes = the catalogue summary.
- Files are **zip bundles**, not single files: `characters-<faction>.zip` (about 25),
  `street.zip`, `world-<region>.zip` (26), `manifest.json`. About 55 files. Each must be under
  2 GiB [S31]; we keep each under 1.5 GB.
- Bundles come from the artifacts of the last builds. Pieces not rebuilt this week are taken from
  the previous release (download, then upload again), so every release is complete.
- Uses `gh release create` and `gh release upload` with `GITHUB_TOKEN`, `contents: write`.
  ~60 create-content requests: under the 80 per minute limit [S36].

**Deleting old releases** is hard to undo, so the workflow **never deletes**. The owner removes old
releases by hand (or we add a separate button-only workflow later, after the owner agrees). [OURS]

---

### 4.8 Tests (`tests.yml`) — extend

Stays as it is, with these changes [OURS]:

| change | why |
|---|---|
| add `workflow_call` | the nightly calls it |
| the "Game data" step calls `data.yml` (or keeps the step and `data.yml` reuses the same scripts) | one place for data checks |
| new job `tile-smoke` (needs `static`): builds one cost-1 tile with `GRID_M=50 SPP=8`, checks the files exist and the map picture is not blank | catches a broken `tile_build.py` before the 118-job farm runs |
| unit tests for `world_plan.py` (packing ≤ 256, every tile once, cost ≤ 4) and `char_plan.py --changed` | pure Python, seconds |

Jobs: `static` (10 min) → `smoke` (45 min) and `tile-smoke` (30 min) in parallel. 3 runners at most.
Triggers stay: every push (except results branches and docs) and pull request.

---

## Part 5 · Sharing the 20 computers

Free plan: 20 jobs at the same time for the **whole account** [S12]. If the account's other
repositories run workflows at night, we get fewer; the queue waits, nothing fails.

**Nightly plan [OURS]:**

| time from start | running | runners |
|---|---|---|
| 0–2 min | `plan-all`, `tests/static` | 2 |
| 2–4 min | `data` | 1–2 |
| 4 min – end of smoke | `smoke` + `tile-smoke` (tests) | 2 |
| 4 min – ~2.5 h | heroes (9) + world (10) | 19 |
| ~2.5 h – ~5.5 h | street (9) + world (10) | 19 |
| after world + street | render (up to 10) | 10 |
| end | catalogue, pack | 1 |

**Alone (by hand)** a farm may use all 20 (`max_parallel` default 20).

**Faster options (cost money; the owner decides):**

| option | effect |
|---|---|
| GitHub Pro plan | 40 jobs at the same time [S1] → full rebuild in about half the time |
| Larger runners | more CPU per job, but paid even for public repos [S5] |
| Self-hosted runner (owner's own PC) | no 20 limit for that PC; fee rules for 2026 unclear [S8] [S9]; and a public repo with a self-hosted runner is a security risk (anyone's pull request could run code on it) — **not recommended** |

We do **not** split the farm over extra accounts to get more free computers. [OURS]

---

## Part 6 · Change detection: build only what changed [OURS]

`plan-all` (and each farm's `plan` job when run alone with `request: changed`) computes a **hash**
for every piece:

| piece | hash of |
|---|---|
| hero / street type | its roster entry (sorted JSON) + `char_build.py`, `wardrobe.py`, `extras.py`, `lib_outfit.py`, `lib_scene.py`, `dressing.py` + `CHARMORPH_SHA` + `CHARMORPH_DB_SHA` |
| tile | its tile entry + its region entry + the `features` (rivers, roads, gates) that touch it + `tile_build.py`, `city.py`, `lib_scene.py` + tree and texture file list |
| picture | its `render-nightly.txt` line + the scripts it runs |

The hashes of the last **good** build are in `manifest.json` on `results-catalogue`. A piece is built
when its hash is new, or when it failed last time. A change to a builder script rebuilds every piece
of that kind (correct: the output may change).

Example nights [GUESS]:

| change | rebuilt | wall time |
|---|---|---|
| nothing | nothing (plan + catalogue) | ~5 min |
| 3 roster entries | 3 heroes | ~15 min |
| a road moved in one region | ~10–20 tiles (~6–10 packs) | ~40 min |
| `wardrobe.py` changed | all 136 heroes + 84 street types | ~5 h |
| `tile_build.py` changed | all 304 tiles | ~3–5.5 h |

---

## Part 7 · Publishing results safely [OURS]

1. **One publish job per workflow.** Matrix jobs only upload artifacts. 136 jobs pushing to one
   branch would collide and would hit the push and content-creation limits [S32] [S36].
2. **One branch per farm.** No two workflows write the same branch.
3. **Merge, then one commit.** The publish job fetches the current results branch, lays the new
   pictures over it (unchanged pieces stay), writes the README, and pushes **one new commit without
   history** (`git init` + one commit, as today). The branch never grows a long history.
   Same pictures give the same git objects, so unchanged pictures cost no new space.
4. **No race.** Each publish job has its own concurrency group, for example
   `publish-results-world`, `cancel-in-progress: false`. And it pushes with
   `--force-with-lease=<branch>:<sha it fetched>`: if someone else pushed in between, the push
   fails instead of losing their work; the job then fetches again and retries once.
5. **Small pictures only in git.** Thumbnails 512–960 px, JPEG quality ~85, 50–300 KB. Full-size
   pictures stay in artifacts. Force-pushed old commits may stay in GitHub's storage for some time
   [GUESS], so the catalogue tracks the repository size every night (one API call:
   `GET /repos/{owner}/{repo}`, field `size`).
6. **Results branches never start workflows.** Every workflow has
   `branches-ignore: [results, results-characters, results-world, results-catalogue]` (and pushes
   with `GITHUB_TOKEN` do not start workflows anyway [S22]).
7. **Permissions.** Workflow default `permissions: contents: read`. Only publish/catalogue/pack jobs
   get `contents: write`. No other permission is needed.
8. **Pull requests.** On `pull_request`, only tests and data checks run; nothing is published.
   Never use `pull_request_target` with a checkout of the pull request's code.

If one day the owner wants the outputs **private**, use the same split as the owner's other
project: workflows stay in the public repository, outputs are pushed to a private repository with
a token secret (never printed). Not needed now: everything here is meant to be public.

---

## Part 8 · Avoiding rate limits [OURS]

| risk | limit | what we do |
|---|---|---|
| REST calls with `GITHUB_TOKEN` | 1,000 per hour per repository [S36] | no `gh api` in matrix jobs; one catalogue call per night |
| Content creation (pushes, releases, comments) | 80 per minute, 500 per hour [S36] | ≤ 5 pushes per night; release files bundled (~55 uploads) |
| Pushes | recommended ≤ 6 per minute per repo [S32] | one push per farm |
| Downloads from github.com (CharMorph) by 136 jobs | not a documented limit for us, but heavy | pinned commits in `actions/cache` (as today); only a cache miss clones |
| PyPI / apt mirrors | — | `setup-python` pip cache; apt installs only 8 small libraries |
| Cache size | 10 GB free, unused entries removed after 7 days [S29] | one cache key per tool version (CharMorph, pip); the nightly keeps them warm; expected total < 3 GB [GUESS] |
| Re-runs | 50 per run [S13] | do not re-run a big run many times; use `scope: failed` in a new run |
| Many workflow runs at once | 500 runs per 10 s [S14] | farms are one run each with a matrix inside, never one run per piece |
| Scheduled run late or dropped | busy at :00 [S24] | minute 41; the morning page shows the date of the last night |

If a call does get 403/429, wait and try again once with a pause (60 s), then fail clearly.

---

## Part 9 · Security and clean logs [OURS]

- **No secrets.** All farms use only the built-in `GITHUB_TOKEN`. CharMorph, PyPI and apt are
  public.
- **The token is never printed.** It is passed as `env: GH_TOKEN` and used inside the push URL, as
  today; GitHub masks it in logs. No `set -x`, no `env` dumps, no `git remote -v` in publish steps.
- **Inputs through `env:`.** Never `run: python x.py ${{ inputs.request }}` (script injection).
  Always `env: REQUEST: ${{ inputs.request }}` and `"$REQUEST"`, as `characters.yml` does today.
- **Inputs are checked by Python first** (`char_plan.py`, `world_plan.py`, `run_shot.py`): only
  allowed words, ids from the data, no paths outside the repo.
- **Third-party actions.** Only GitHub's own actions (`actions/checkout`, `setup-python`, `cache`,
  `upload-artifact`, `download-artifact`). Pin them to a full commit SHA in a later clean-up.
- **Public logs.** Logs and artifacts of a public repository can be seen by anyone. Nothing personal
  goes into data files, logs, commit messages or pictures.

---

## Part 10 · Time and size budget

### 10.1 Full rebuild of everything (once, or after a builder change) [GUESS]

| farm | jobs | runner minutes |
|---|---|---|
| tests + data | 4 | ~80 |
| heroes | 136 | ~1,200 |
| street people | 84 | ~1,700 |
| world | ~118 | ~3,200 |
| render (10 shots) | 10 | ~120 |
| catalogue + pack | 2 | ~40 |
| **total** | **~354** | **~6,300 (~105 runner-hours)** |

With 19–20 computers busy: **about 5.5–6 hours** wall time. Fits in one night. Free on a public repo.
With the Pro plan (40): about 3 hours.

### 10.2 Storage [GUESS]

| where | what | size |
|---|---|---|
| repository (main code) | code + textures + trees + human models | ~90 MB today |
| `results` | ~10–20 pictures | ~10 MB |
| `results-characters` | heroes + street sheets | ~80–120 MB |
| `results-world` | map + tile pictures | ~50–70 MB |
| `results-catalogue` | text files | < 1 MB |
| artifacts (7-day retention) | `.glb`, tile files | ~5–8 GB at the peak after a full rebuild |
| cache | pip + CharMorph | < 3 GB (limit 10 GB) |
| one weekly release | all bundles | ~4–8 GB (no total limit; each file < 2 GiB) |

Keep the whole repository (all branches) well under the recommended size [S32].

---

## Part 11 · Later farms (same pattern) [OURS]

| farm | matrix | per job | notes |
|---|---|---|---|
| animals | 61 types | ~10–20 min | needs a quadruped builder first |
| settlements preview | one per city/village (about 100) | ~10 min | `city.py` split into plan + build (doc 04, C4) |
| chapter layers | one per chapter state (Khandava burned, war camps, Dwaraka flooded …) | ~20–40 min | layers of existing tiles |
| animation clips | one per clip pack | ~5 min | retarget free clips to our skeleton (doc 01, 5.5) |
| LOD + phone versions | one per bundle | ~5 min | `gltfpack` → smaller `.glb` with KTX2 textures |
| interiors | one per room kit | ~10 min | 1,546 modular interiors (doc 04) |
| voice line list → lip sync | one per chapter (18) | ~5 min | Rhubarb on recorded lines (doc 01) |
| game builds (Unity) | per platform | 30–90 min | needs an engine licence secret; iOS needs macOS runners (5 at once) [S1]; much later |

---

## Part 12 · Build order [OURS]

| step | what | check |
|---|---|---|
| 1 | `data.yml` (moves the data step out of `tests.yml`); schemas for roster and regions | runs green on the current data |
| 2 | `world_plan.py` + `world.yml`, request `ring 0` (4 tiles) | 1 pack, map pictures on `results-world` |
| 3 | `world_stitch.py`, then `ring 1` (~25 tiles) | edges equal, world map picture |
| 4 | `workflow_call` + `ids`/`max_parallel` inputs in `characters.yml` and `render.yml`; `tests.yml` callable | each still works alone |
| 5 | `catalogue.yml` + `manifest.json` | page on `results-catalogue` |
| 6 | `nightly.yml`, first tested on a branch with `nightly.txt` | whole chain once, `scope: all` for ring 1 + priority 1 |
| 7 | owner approves the merge to the default branch; schedule starts | first real night |
| 8 | street-people set; weekly release | first `content-…` release |
| 9 | rings 2 and 3, all heroes | full map |

Each step goes on a feature branch, is tested, and is merged only after the owner approves.

---

## Open questions

1. Does the account run other workflows at night (they share the 20 computers)? If yes, lower our
   `max_parallel` or pick another hour.
2. Are artifacts of public repositories free of the 500 MB Free-plan storage quota? (We believe
   yes; check the billing page [S5].)
3. Is the Pro plan (40 computers) worth it later, when full rebuilds become common?
4. Should the morning page also be on GitHub Pages, or is the branch README enough?
5. How many weekly releases to keep (they are never deleted automatically)?
6. Does the `bpy` wheel exist for Linux arm64? If yes, light Blender jobs could also use arm64
   runners (same 20-job total, so no speed gain; only useful if x64 queues are long).
7. Real times: the first runs must measure setup time, minutes per character, per tile cost unit,
   and sizes. All [GUESS] numbers in Parts 4, 6 and 10 must be replaced by measured ones.

---

## Sources

All GitHub pages below were read only through search-engine summaries (`docs.github.com` and
`github.blog` were blocked here). Open them to check the current numbers.

- [S1] GitHub Docs, "Actions limits": [link](https://docs.github.com/en/actions/reference/limits)
- [S2] GitHub Docs, "Supported runners and hardware resources": [link](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
- [S3] GitHub Blog, "GitHub-hosted runners: Double the power for open source" (January 2024): [link](https://github.blog/news-insights/product-news/github-hosted-runners-double-the-power-for-open-source/)
- [S4] GitHub Changelog, "arm64 hosted runners for public repositories are now generally available" (7 August 2025): [link](https://github.blog/changelog/2025-08-07-arm64-hosted-runners-for-public-repositories-are-now-generally-available/)
- [S5] GitHub Docs, "How use of GitHub Actions is measured" (billing): [link](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
- [S6] GitHub Changelog, "Reduced pricing for GitHub-hosted runners usage" (1 January 2026): [link](https://github.blog/changelog/2026-01-01-reduced-pricing-for-github-hosted-runners-usage/)
- [S7] GitHub Resources, "Pricing changes for GitHub Actions" (2026): [link](https://resources.github.com/actions/2026-pricing-changes-for-github-actions/)
- [S8] GitHub Changelog, "Update to GitHub Actions pricing" (16 December 2025): [link](https://github.blog/changelog/2025-12-16-coming-soon-simpler-pricing-and-a-better-experience-for-github-actions/)
- [S9] Gigazine, report on GitHub delaying the self-hosted runner fee (December 2025): [link](https://gigazine.net/gsc_news/en/20251219-github-actions-pricing-change)
- [S10] GitHub Docs, "GitHub Terms for Additional Products and Features" (Actions section): [link](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features)
- [S11] GitHub Docs, "About billing for GitHub Actions" / usage limits: [link](https://docs.github.com/en/actions/reference/usage-limits-billing-and-administration)
- [S12] GitHub Changelog, "GitHub Actions: update to job concurrency usage limits" (2019, limit shared by all repositories of an account): [link](https://github.blog/changelog/2019-10-28-github-actions-update-to-job-concurrency-usage-limits)
- [S13] GitHub Changelog, "Actions workflows are limited to 50 reruns" (10 April 2026): [link](https://github.blog/changelog/2026-04-10-actions-workflows-are-limited-to-50-reruns/)
- [S14] GitHub Docs, "Actions limits" (Enterprise Server 3.23 page, queued workflow runs and trigger events): [link](https://docs.github.com/en/enterprise-server@3.23/actions/reference/limits)
- [S15] GitHub Docs, "Running variations of jobs in a workflow" (matrix, `fromJSON`, `max-parallel`, `fail-fast`): [link](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/run-job-variations)
- [S16] GitHub Docs, "Passing information between jobs" (job outputs 1 MB / 50 MB): [link](https://docs.github.com/pt/enterprise-cloud@latest/actions/writing-workflows/choosing-what-your-workflow-does/passing-information-between-jobs)
- [S17] GitHub Changelog, "New releases for GitHub Actions – November 2025" (10 nested levels, 50 called workflows): [link](https://github.blog/changelog/2025-11-06-new-releases-for-github-actions-november-2025)
- [S18] GitHub Docs, "Reusable workflows" reference: [link](https://docs.github.com/en/actions/reference/workflows-and-actions/reusing-workflow-configurations)
- [S19] GitHub Docs, "Control workflow concurrency": [link](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)
- [S20] GitHub Changelog, "GitHub Actions concurrency groups now allow larger queues" (7 May 2026): [link](https://github.blog/changelog/2026-05-07-github-actions-concurrency-groups-now-allow-larger-queues)
- [S21] DEV Community, "GitHub Actions concurrency trap: cancel-in-progress false still drops queued runs": [link](https://dev.to/kanta13jp1/github-actions-concurrency-trap-cancel-in-progress-false-still-drops-queued-runs-5hg3)
- [S22] GitHub Docs, "Triggering a workflow" (events made with `GITHUB_TOKEN`): [link](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow)
- [S23] GitHub Docs, "Disabling and enabling a workflow" (60-day rule for schedules in public repos): [link](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows)
- [S24] HackerNoon, "Your GitHub Actions cron job can disappear without failing" (quotes GitHub's schedule notes): [link](https://hackernoon.com/your-github-actions-cron-job-can-disappear-without-failing)
- [S25] GitHub Docs, "Storing workflow data as artifacts": [link](https://docs.github.com/en/actions/guides/storing-workflow-data-as-artifacts)
- [S26] GitHub Docs, "Configuring the retention period for GitHub Actions artifacts and logs": [link](https://docs.github.com/en/enterprise-cloud@latest/organizations/managing-organization-settings/configuring-the-retention-period-for-github-actions-artifacts-and-logs-in-your-organization)
- [S27] GitHub Changelog, "GitHub Actions – Artifacts v4 is now Generally Available": [link](https://github.blog/changelog/2023-12-14-github-actions-artifacts-v4-is-now-generally-available/)
- [S28] `actions/upload-artifact` README (limits: immutable artifacts, 500 per job): [link](https://raw.githubusercontent.com/actions/upload-artifact/main/README.md)
- [S29] GitHub Changelog, "GitHub Actions cache size can now exceed 10 GB per repository" (20 November 2025): [link](https://github.blog/changelog/2025-11-20-github-actions-cache-size-can-now-exceed-10-gb-per-repository/)
- [S30] GitHub Changelog, "New date for enforcement of cache eviction policy" (29 September 2025): [link](https://github.blog/changelog/2025-09-29-new-date-for-enforcement-of-cache-eviction-policy/)
- [S31] GitHub Docs, "About large files on GitHub" (100 MiB file limit, release files under 2 GiB): [link](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)
- [S32] GitHub Docs, "Repository limits" (size, push 2 GB, pushes per minute): [link](https://docs.github.com/pt/enterprise-cloud@latest/repositories/creating-and-managing-repositories/repository-limits)
- [S33] GitHub Docs, "Git LFS" billing (10 GiB storage and bandwidth on Free): [link](https://docs.github.com/en/billing/concepts/product-billing/git-lfs)
- [S34] Fast.io, "GitHub Release File Size Limit" (third party; 1,000 files per release): [link](https://fast.io/resources/github-release-file-size-limit.md)
- [S35] GitHub Docs, "GitHub Pages limits": [link](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
- [S36] GitHub Docs, "Rate limits for the REST API": [link](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)

Project files read for this design: `README.md`, `ASSETS.md`, `.github/workflows/tests.yml`,
`.github/workflows/render.yml`, `.github/workflows/characters.yml`, `pipeline/run_shot.py`,
`pipeline/char_plan.py`, `pipeline/char_build.py`, `pipeline/char_catalogue.py`,
`pipeline/tile_build.py`, `tests/test_game_data.py`, `tests/test_characters.py`,
`game/characters/roster.json`, `game/world/regions.json`, `game/schema/mission.schema.json`,
`docs/design/01-characters-tech.md` (Part 5), `docs/design/04-world-map.md` (Part C).
