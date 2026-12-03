# 07 · Decisions (lead)

The owner asked the lead to manage the project and decide open questions. These are the answers to
the questions in [00-review.md](00-review.md) part 6. Each can be changed later; the date is the
day of the decision.

| # | question | decision (2026-12-03) | why |
|---|---|---|---|
| 1 | One hero or three? | **Three playable heroes** with GTA V switching: the Sainik (`p_sainik`), Bhanu the suta (`p_bhanu`, Kaurava side), Vasanti the sairandhri (`p_vasanti`, the court). Missions use `player.start_as` = hero id. | The owner wants a game "same as GTA"; three heroes show both camps and the palace in every playthrough (doc 03 Part 2). |
| 2 | Name | **RATHAYUGA — Rise of a Maharathi** as the working title. "Maharathi" stays as the top warrior grade and the subtitle. | Doc 05: no conflict found in searches. **Before any public announcement a trademark lawyer must search the official registers** (doc 05 Part F). |
| 3 | Public or private repository | The project now lives in **`4BornGithub/Mahabharat-Game`, a private repository** (it started in the public `Develop-Game`). No secret is used. | Owner's rule: **GitHub Actions run only in a public repository.** Every job of every workflow has the condition "repository is public", so in this private repository nothing runs and no Actions minutes are used. The farms run when the same code is in a public repository. Rule kept: nothing with a licence that forbids sharing (no Mixamo, no MetaHuman source) goes into the repository, artifacts or releases. |
| 4 | Engine | **Unity 6, URP** (doc 01 Part 4). Godot 4 stays the second choice. | One renderer for PC, Android and iOS; text scenes; our pipeline stays engine-neutral (glTF). |
| 5 | Id rules | Mission NPCs: `npc_<roster id>`; one-mission extras `npc_x_<name>` spawned from an ambient type; speakers also `hero`, `narrator` or a hero id. Places: a `game/world/locations.json` file will map `loc_<id>` to a POI or settlement plus an offset. One kingdom list joins org, faction, colours and regions. Jobs use the prefix `job_`, side content `side_`. | Proposals of 00-review part 3, taken as they are. |
| 6 | Character bodies | Game characters move to **MPFB2 (CC0 output)**; CharMorph/MB-Lab (AGPL) only for test pictures. | Doc 01 Part 3 licence finding. |
