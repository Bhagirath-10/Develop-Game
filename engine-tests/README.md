# engine-tests — tests for the game code, without Unity

The game code in `unity/Assets/Rathayuga/Code/Runtime/` is **plain C#** (no `UnityEngine`), so it
also builds with the normal .NET tools. This folder tests it with **xunit** and the **real JSON
files** in `game/`. See doc 14 B2 (folders) and Part C lanes B and C.

## Run

```
cd <repository root>          # the folder that holds game/
dotnet test engine-tests
```

Needs the .NET 8 SDK. The first run downloads the packages from nuget.org.
Short output: `dotnet test engine-tests 2>&1 | tail -n 15`.

## What is in here

| file | what it is |
|---|---|
| `Rathayuga.Core.Tests.csproj` | the test project (net8.0, xunit, Newtonsoft.Json 13.0.3). It compiles **every** `.cs` file under `unity/Assets/Rathayuga/Code/Runtime/` straight in, so a new file there is tested at once |
| `runtime-check/Rathayuga.Runtime.Check.csproj` | builds the same Runtime files again for **.NET Standard 2.1 with C# 9** — what Unity 6 uses. It has no tests; the build fails if the code uses an API or a language feature that Unity does not have. The test project builds it first |
| `TestPaths.cs` | finds the repository root (walks up to the folder that holds `game/world`) and gives `TestPaths.Data`, a shared `GameData` over `game/` |
| `Core/` | tests of `Rathayuga.Core`: WorldPos, FloatingOrigin, GameClock, EventBus, GameData, SeededRandom, ServiceHub |
| `Data/` | tests of `Rathayuga.Data`: ItemDb, MountDb, Roster (real `game/items`, `game/characters` files) |
| `World/` | tests of `Rathayuga.World`: WorldMap, LocationDb, Population, WeatherTable, KingdomDb, TileStreamer |
| `Missions/` | tests of `Rathayuga.Missions`: every mission file loads, all handler types exist, `ch01_school_of_arms` played to PASSED, fail / retry / skip / quit. `FakeWorld.cs` is the test double for the world, NPCs, inventory, HUD and save |
| `Robot/` | the **mission robot**: `MissionRobot` plays every mission file headless in a `FakeWorld` like a player (sets up the requirements, walks, greets, picks up, fights, escorts, wins minigames, answers choices — one play per reply) and `MissionRobotTests` writes `robot-report.md` (passed / stuck / failed / exception per mission, with mission-data problems and suggested fixes). That test fails **only** when the engine throws; stuck and failed missions are listed, not test failures. Trace one mission: `ROBOT_MISSION=<id> ROBOT_VARIANT=0 dotnet test --filter RobotDebug --logger "console;verbosity=detailed"`. `ROBOT_REAL_PLACES=1` uses `locations.json` instead of the 12 m grid (noisier: NPC routes and travel are not modelled) |
| `Save/` | tests of `Rathayuga.Save`: canonical JSON and checksum (equal to Python's), save files, slots, file stores, SaveService write / load / fallback order |

CI runs all of it as the job `engine-core` in `.github/workflows/tests.yml`.

Put the tests of an area in a folder with the area's name (`World/`, `Missions/`, `Save/` …) and use
the namespace `Rathayuga.Tests.<Area>`.

## Rules for the Runtime code (so it builds in Unity AND here)

1. No `UnityEngine` / `UnityEditor`. Use `Rathayuga.Core.Vec3d` and `WorldPos` instead of `Vector3`.
2. C# 9 at most, .NET Standard 2.1 APIs only (the check project enforces both).
3. JSON with Newtonsoft (`JObject` / `JToken`). Load data files with `GameData`
   (`hub.Data.LoadObject("world/regions.json")`), never with `File` directly, because in Unity the
   data comes from TextAssets.
4. Random numbers only from `IRandom` (`SeededRandom`), never `System.Random` or `UnityEngine.Random`.
5. Unity-only glue (MonoBehaviours) goes in a sub folder named `Unity/`
   (for example `Runtime/World/Unity/TileStreamerBehaviour.cs`). Those folders are left out of this
   build.

## Open questions (for the lead)

- **Time skip speed.** `weather.json` `time_skip_speed` is 60, but doc 13 B1 says that is "one game
  hour in 1 real second". At 2 real seconds per game minute, 60× gives one game hour in **2** real
  seconds; one hour per second needs 120×. The code uses the number in `weather.json` (`TimeScale`).
- **Day of the season in the save.** The save keeps `world.day`, `world.minute` and `world.season`
  but not how many days of the season have passed. After a load the clock counts the season from the
  last day 1, 9, 17 … (`GameClock.Restore`). Adding `world.season_day` to `save.schema.json` would make
  it exact.
- **Start origin as numbers.** The start origin (8, 8) km is read from the *text* of
  `regions.json` `map.origin.unity`. A number pair `map.origin.unity_origin_km: [8, 8]` would be safer;
  the code already reads it first if it is there.
