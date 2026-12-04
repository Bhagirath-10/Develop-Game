# unity/ — superseded

**This Unity 6 (URP) project is superseded by the Unreal Engine 5.5 project in [`../unreal/`](../unreal/)**
(decision and plan: [docs/design/17-unreal-engine.md](../docs/design/17-unreal-engine.md)).

Nothing here is deleted yet, because:

- the C# code in `Assets/Rathayuga/Code/Runtime/` (core, data, world, missions, save) is the **reference for the
  port to C++** (doc 17, "Porting plan");
- `engine-tests/` (dotnet) still tests this C# code against the real `game/` data in `tests.yml`, and its cases are
  being moved to Unreal automation tests (`Rathayuga.*`).

Do not add new features here. New work goes into `unreal/`. When every part is ported and its tests run in
Unreal, this folder can be removed (the owner's decision).
