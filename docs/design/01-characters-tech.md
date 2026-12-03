# 01 · Characters: how Rockstar does it, and how we will do it

Game: **Maharathi - Path of Dharma** (open world, Mahabharata period, PC + Android + iOS, realistic look).

This document has five parts:

1. How Rockstar builds the characters of GTA V, Red Dead Redemption 2 (RDR2) and GTA 6.
2. For each part: what we can use for free or for little money.
3. Licences of every free tool and data set (very important before we sell the game).
4. Which game engine to use, with reasons and costs.
5. A character production pipeline that runs in Blender, headless, on GitHub Actions.

## How to read the tags

| tag | meaning |
|---|---|
| **[FACT]** | Said by Rockstar, by the tool maker, or by a trusted report. A link is in "Sources". |
| **[COMMUNITY]** | Found by modders who read the game files. Very likely true, but not said by Rockstar. |
| **[REPORTED]** | Said by the press or by analysts. Not confirmed by Rockstar. |
| **[GUESS]** | Our reasonable guess. Check it before we depend on it. |
| **[OURS]** | Our own design decision for this game. |

Note on research: some news sites (80.lv, Creative Bloq, Wccftech) could not be opened from this
computer. For those, only the search summary was read. Wikipedia was not used.

---

## Part 1 · How Rockstar builds characters

### 1.1 Short summary

| area | GTA V (2013) | RDR2 (2018) | GTA 6 (2026) |
|---|---|---|---|
| Engine | RAGE (own engine) [FACT] | RAGE [FACT] | RAGE [REPORTED] |
| Physics animation | Euphoria by NaturalMotion [FACT] | Euphoria, much extended, also for horses [FACT] | not described by Rockstar |
| Number of animations | about 55,000 [FACT] | about 300,000 [FACT] | more than 600,000 [FACT] |
| Actors | performance capture in marker suits [FACT] | 1,200 actors, about 500 did motion capture [FACT] | not published |
| Face rig | made by 3Lateral (now part of Epic) [FACT] | own facial capture (details not public) | "old-school" way, not MetaHuman, says an ex-Rockstar developer [REPORTED] |
| Clothes and people | ped "component" system: 12 slots, many meshes and textures per slot [COMMUNITY] | same idea, more parts [GUESS] | "most detailed and varied population", many body shapes [FACT] |
| Hair | textured hair cards [GUESS] | hair cards [GUESS] | strand hair on characters, reported by Digital Foundry [REPORTED] |

### 1.2 3D scanning and modelling

- Rockstar has **not** told the public how it scans actor heads. We found no trusted source that says
  GTA V or RDR2 heads were photo-scanned. [FACT: no source found]
- A fan report says Rockstar never described its photogrammetry work, and only guesses from job
  adverts. One weak source says RDR2 had a photogrammetry team for **environment** objects. [REPORTED]
- In the industry, realistic heads are usually made like this: photo scan of the actor → clean
  mesh with a fixed topology → hand-painted fixes → texture maps. [GUESS, common practice]

**For us:** we have no actors and no scanner. We start from a parametric human (MPFB2, see Part 2)
and change it with sliders and random seeds. Later, a phone photo scan (free apps exist) can be used
for a few hero faces, but this is optional.

### 1.3 The ped component system (how one model becomes thousands of people)

This is the most important idea for us. In GTA V, a "ped" (pedestrian, any person in the game) is
not one fixed model. It is built from parts. [COMMUNITY]

**Components (12 slots, numbered 0 to 11).** Each slot holds one *drawable* (a mesh) and one
*texture* (a colour version of that mesh). One drawable can have many textures. Only one drawable
per slot is on at a time. A *palette* number (0 to 3) can also change colours. [COMMUNITY]

| slot | GTA V use (modder names, they differ a little) |
|---|---|
| 0 | head (face) |
| 1 | beard / mask |
| 2 | hair |
| 3 | upper body (torso, arms) |
| 4 | legs |
| 5 | hands, bags, parachute |
| 6 | feet (shoes) |
| 7 | teeth / neck accessories |
| 8 | undershirt / accessories |
| 9 | body armour |
| 10 | decals, badges |
| 11 | jacket, tops |

**Props** are a separate list: hats (0), glasses (1), earrings (2), watch, bracelet. A prop can be
removed (value -1). Some models put jewellery in components instead of props. [COMMUNITY]

**Why this is smart:**

- 10 heads × 6 hairs × 8 tops × 8 legs × 4 textures each = many thousands of different people from
  a few dozen meshes.
- Parts under clothes are hidden, so they cost nothing.
- All parts use the same skeleton, so all animations work on all of them.

**Ped models and names.** GTA V has around 860 ped models in total (people and animals). [REPORTED,
one tool site] Ambient (street) people use names like `a_m_y_...` = ambient, male, young; `a_f_m_...`
= ambient, female, middle age; `o` = old. [COMMUNITY]

**The player's own face (GTA Online).** The online character uses a "head blend": two "parent"
faces are mixed for shape, and two for skin tone, each with a mix value from 0.0 to 1.0. On top of
that come about 20 "face features" (nose length, chin shape …, each from -1.0 to 1.0) and "head
overlays" (beard, eyebrows, ageing, make-up, and so on) with colour tints. [COMMUNITY]

### 1.4 Skeleton and rig

- All humans in one game share one skeleton, so animations can be shared. [GUESS, standard practice]
- GTA 6 adds more body sizes (height, weight, shape). Before, different builds shared animation
  sets, which limited how different they could look. Now Rockstar says animations are changed at run
  time to fit each body, so an animation for a short person still lines up for a tall one (in fights,
  in cars, with objects). Rockstar needed a dedicated team for this. [FACT, Rockstar via press]
- A patent with Rockstar's animation VP describes adapting animations to different bodies; Rockstar
  did not say it is the GTA 6 system. [REPORTED]
- Another Take-Two patent (2023) describes building movement ("locomotion") from a library of small
  animation pieces. [REPORTED]

### 1.5 Faces and performance capture

- GTA IV: facial animation by the company Image Metrics. Voice sessions also filmed the face; a head
  camera on the motion stage recorded the face together with the body. [FACT]
- GTA V: actors wore suits with markers; "everything you see us do, the characters do". [FACT]
- GTA V face rigs were made by 3Lateral, the company Epic later bought (MetaHuman comes from it). [FACT]
- "Performance capture" = body motion + face + voice recorded at the same time. [FACT]
- GTA 6: one ex-Rockstar developer thinks faces are made the "old-school way like GTA 5", not with
  MetaHuman capture. [REPORTED]

### 1.6 Motion capture amount

| game | motion capture |
|---|---|
| GTA III | about 5 days of capture [REPORTED] |
| RDR2 | about 2,200 days of recording, from 2013 [REPORTED]; 1,200 actors, about 500 of them did motion capture [FACT, Guinness]; about 500,000 lines of dialogue [REPORTED] |
| GTA 6 | more than 600,000 animations, "almost 1,000 animation sets for everyday life"; a Los Angeles team of writers, directors and producers only for NPCs [FACT/REPORTED] |

### 1.7 Euphoria (physics animation)

- Euphoria (by NaturalMotion) makes characters react with simulated muscles and balance: they try
  to stay standing, stumble, grab, fall in a different way each time. [FACT]
- First in GTA IV (2008), then Red Dead Redemption, Max Payne 3, GTA V, RDR2. [FACT]
- In RDR2 it is used for humans **and horses**, for example a rider dragged by the stirrup or caught
  under a dead horse. Rockstar says Euphoria is "just a part" of its animation system. [FACT]
- Euphoria is not something we can buy or download. [GUESS]

**For us:** every engine has ragdolls and a way to mix ragdoll with animation ("active ragdoll" /
"physical animation"). In Godot the `PhysicalBoneSimulator3D` node has an *Influence* value that
mixes animation and physics, and can simulate only some bones (for example, only the arms). [FACT]
Unity and Unreal have similar tools. This gives maybe 60 % of the Euphoria look for falls and hits.
[GUESS]

### 1.8 Crowds and ambient people

- The map is cut into **population zones**. [COMMUNITY]
- A file (`popcycle`) says, for every zone and for **12 time slots of 2 hours each**, which groups
  of people and vehicles appear and how often. [COMMUNITY]
- Another file (`popgroups`) lists which models are in each group. [COMMUNITY]
- **Scenarios** place people doing things at fixed points: `WORLD_HUMAN_SMOKING`, leaning, ATM use,
  and so on. [COMMUNITY]
- GTA 6 people react to what the player wears and does, not only to fixed routines. [REPORTED]
- In RDR2, Rockstar called the new NPC interaction system "a huge leap forward". [FACT]

### 1.9 Level of detail (LOD)

- Every open-world game shows far people with fewer triangles and smaller textures. Rockstar does
  not publish its numbers. [GUESS]
- On GTA 6 (PS5), Digital Foundry reports 1440p at 30 fps, drops on the base PS5 in busy places, and
  that a faster mode would need fewer cars and people, because the CPU is the limit. [REPORTED]
- Lesson: **the number of people on screen is limited by the CPU (animation, AI), not only by the
  graphics card.** This is even more true on phones. [GUESS]

### 1.10 Player clothing and customisation

- GTA V/Online: the same component and prop slots are used for the player. Shops sell drawables and
  textures. Faces use the head blend, features and overlays (1.3). [COMMUNITY]
- GTA 6: Digital Foundry and others reported cloth simulation, hair physics and a sweat system based
  on effort. [REPORTED]

### 1.11 Voice and lip sync

- RDR2: about 700 of the 1,200 actors share about 500,000 lines. [REPORTED]
- Main story scenes: face captured with the voice (1.5). [FACT]
- Short street lines are very likely animated automatically from the sound. [GUESS]

### 1.12 Memory budgets

- PS3: 256 MB for the game + 256 MB video memory. Xbox 360: 512 MB shared. GTA V still ran on
  them. [REPORTED]
- GTA V needed an 8 GB install on both consoles; the Xbox 360 had two discs. [FACT]
- Digital Foundry found the Xbox 360 version had problems with streaming (loading data while you
  play). [REPORTED]
- Lesson: an open world is possible in small memory **only with streaming** (load what is near,
  drop what is far) and **shared parts** (components). [GUESS]

---

## Part 2 · What we can use: Rockstar idea → our tool

| Rockstar has | We use (free or cheap) | notes |
|---|---|---|
| Head scans of actors | **MPFB2** (MakeHuman for Blender) sliders + random seeds | output is CC0, see Part 3 |
| Ped component slots | Our own **slot system** in a JSON spec (table 2.2) | `wardrobe.py` already has styles; we turn them into slots |
| Head blend + face features | MPFB2 "macro" sliders (age, weight, muscle, height, proportions) + face targets | very close to GTA's idea |
| Head overlays (beard, ageing, make-up) | Texture layers baked into the skin map: stubble, tilak, ageing, dirt, scars | cheap: no extra mesh |
| One shared skeleton | MPFB2 "game engine"-type rig, mapped to Unity Humanoid / Godot humanoid profile | check the exact rig name in MPFB2 |
| Body-size animation fit (GTA 6) | Engine retargeting + foot/hand IK | Unity Humanoid retargeting: one clip, many bodies [FACT] |
| Performance capture | Free mocap libraries (CMU, Quaternius, 100STYLE); later our own capture from video (FreeMoCap) | Part 3 |
| Face capture | ARKit-style 52 face shape keys (MPFB2 can add them) + phone face capture later | MPFB2 2.0.15 adds "faceunits" shape keys [FACT] |
| Euphoria | Engine active ragdoll | ~60 % of the effect [GUESS] |
| Population zones and 2-hour slots | Our own `population.json` (zones × 12 slots → ped groups) | table 2.4 |
| Scenarios | Our scenario points: `WORLD_HUMAN_...`-style names for our world | table 2.5 |
| LODs | Blender Decimate + `gltfpack` (meshoptimizer), or engine auto-LOD | Part 5 |
| Strand hair (GTA 6) | **Hair cards** for the game; strand hair only for portraits | our particle hair is too heavy |
| Cloth simulation | Bake the cloth shape once in Blender; in game: a few "spring bones" on the dhoti hem and the shoulder cloth | full cloth simulation on 50 people is too slow on phones [GUESS] |
| Voice + lip sync | Recorded voice + **Rhubarb Lip Sync** (MIT) → mouth shapes | Part 3 |
| Streaming + memory budget | Engine streaming + our budgets (Part 2.6) | |

### 2.1 What must change in our current character builder

These problems are in `pipeline/wardrobe.py`, `pipeline/extras.py` and `pipeline/chars/`. [FACT, read in our code]

| now | problem for a game | change to [OURS] |
|---|---|---|
| Bodies are CharMorph **MB-Lab** models (`mb_male`, `mb_female`) | MB-Lab data is **AGPL-3**, and MB-Lab says the AGPL goes on to the output models. Not safe for a sold, closed game. | Make new bodies with **MPFB2** (CC0 output). Keep MB-Lab only for test pictures. |
| Hair is **particle hair**: head 4,500 × 45 children ≈ **200,000 strands**, beard up to 4,000 × 10 = 40,000 | Fine for Cycles pictures, impossible in a game | Hair **cards** (2,000–8,000 triangles) + one hair texture atlas |
| Dhoti uses cloth simulation (`sim_dhoti`) at build time | The result is not skinned to the bones | Keep the simulation to get a nice rest shape, then **transfer bone weights** from the body and add 2–4 hem bones |
| Clothes use Subdivision + Solidify modifiers | Too many triangles | Apply at level 0–1, then decimate for LODs |
| Many materials per character (cloth, sash, gold, leather, skin, eyes …) | Many draw calls; slow on phones | **Bake to one texture set** (atlas): skin + clothes + metal in one material for street people |
| Extras are frozen meshes, no skeleton | They cannot walk | Street people keep the skeleton; use the cheap LODs instead |
| Only male bodies used for extras | Street must look real: women, children, old people | Spec has sex and age (table 2.3) |

### 2.2 Our component slots [OURS]

Same idea as GTA (1.3), but for the Mahabharata period. Names follow our design boards and
`wardrobe.py`.

| slot | name | examples (from our styles) |
|---|---|---|
| 0 | head | face variants from MPFB2 seeds |
| 1 | facial hair | none, stubble (texture only), moustache, full beard, long beard |
| 2 | hair / head cover | short, long tied (jata), rope turban (`rope_turban`), circlet/crown (`circlet`), shaved |
| 3 | upper body | bare chest, uttariya (shoulder cloth), choli (blouse), leather strap |
| 4 | lower body | dhoti/antariya: plain, bordered, silk; length by `hem` |
| 5 | waist | sash, leather belt, gold belt (kamarband) |
| 6 | arms | armlets, bracers (leather/gold), bangles |
| 7 | neck | gold necklace, rudraksha mala |
| 8 | feet | barefoot, wooden sandals (paduka), leather shoes |
| 9 | armour | kavacha (body armour), helmet |
| 10 | marks (texture layer, like GTA "overlays") | tilak, ash lines, ageing, dirt, war scars, sweat |
| 11 | back / gear | quiver and bow (`back_gear`), spear, mace, bundle, water pot |
| prop 0 | in hand | bow, spear, mace, staff, whip, umbrella (chhatra) |
| prop 1 | ears | kundala (earrings) |

Each slot has *drawables* (meshes) and each drawable has *textures* (colour sets). The colours in
`STYLES` and `TOWN` become textures of a drawable.

### 2.3 Ped types for our world [OURS]

Naming like GTA: `<kind>_<sex>_<age>_<region>_<role>`, for example `a_m_y_kuru_farmer`.

- kind: `a` ambient (street), `s` service (guards, workers with a job), `c` story character, `p` player
- sex: `m` / `f`
- age: `c` child, `y` young, `m` middle, `o` old
- region: `kuru`, `panchala`, `magadha`, `matsya`, `vrishni`, `gandhara`, `trigarta`, `forest`
  (same organisations as `design/gen_boards.py`)

| group | roles (from our jobs and organisations) |
|---|---|
| City workers | farmer, porter, merchant, townsman/townswoman, potter, weaver, water carrier, flower seller |
| Craft quarter | Rathakara (chariot-maker), Karmara (smith), carpenter, leather worker |
| River | Navika (ferryman), washer, fisher, bather |
| Animals' people | Gopa (cattle guard), Ashvapala (horse-keeper), elephant keeper |
| Court | guard, minister, Purohita (priest), Suta (charioteer-herald), Palagala (courier), Kshattri (chamberlain), dancer, musician |
| Religious | brahmin student, guru, ascetic, fire-altar helper (no temples in this period, see `design/gen_boards.py`) |
| Arena | Malla (wrestler), spectator, dice player (Aksha) |
| Army (by rank, see `RK`) | Padati (foot soldier), archer, chariot warrior, elephant rider, stretcher bearer, torch bearer |
| Forest peoples | Nishada hunter, Naga villager, guide |
| Spies | Gudhapurusha in disguise (student, merchant, ascetic: same body, different slot set) |

### 2.4 Population by zone and time [OURS]

Same as GTA `popcycle` (1.8): 12 slots of 2 hours. Example for Hastinapura:

| zone | 04–08 | 08–12 | 12–16 | 16–20 | 20–24 | 00–04 |
|---|---|---|---|---|---|---|
| River steps (ghat) | bathers, priests (many) | washers, ferrymen | ferrymen (few) | bathers, lamps | few | none |
| Market street | porters | merchants, buyers (many) | fewer (heat) | buyers (many) | guards, few | guards |
| Craft quarter | — | smiths, chariot-makers | smiths | closing | — | — |
| Palace gate | guards | guards, ministers, couriers | guards, couriers | guards | night guards | night guards |
| Fields outside walls | farmers, cattle | farmers | few | cattle return | — | — |

Each cell is a list `{group: percent}` in `population.json`.

### 2.5 Scenarios (activity points) [OURS]

`WORLD_HUMAN_` style names, placed by the city builder (`pipeline/city.py`) at fitting places:
`SIT_STEPS`, `WASH_CLOTH_RIVER`, `CARRY_POT_HEAD`, `SELL_FROM_MAT`, `HAMMER_ANVIL`, `GROOM_HORSE`,
`MILK_COW`, `GUARD_STAND`, `PRAY_FIRE`, `TALK_GROUP`, `PLAY_DICE`, `SWEEP`. Each needs 1–3 animation
loops (Part 3 says where loops come from).

### 2.6 Our budgets [GUESS, to test on real phones]

| | PC (mid GPU) | phone (2023+ mid range) |
|---|---|---|
| Hero / player LOD0 | 60,000–80,000 triangles, 4K textures, 52 face shapes | 20,000–30,000 triangles, 2K textures, 15 face shapes |
| Story character LOD0 | 40,000 triangles, 2K | 15,000, 1K |
| Street person LOD0 | 15,000–20,000 triangles, 2K atlas, 1 material | 6,000–8,000, 1K atlas |
| LOD1 / LOD2 / LOD3 | 50 % / 20 % / 5 % of LOD0 | same |
| Bones per vertex | 4 | 4 (2 for LOD2+) |
| Bones in skeleton | about 60–70 body + face shapes | same skeleton (LOD3 can skip fingers) |
| People animated near player | 80–150 | 25–40 |
| People far away | LOD3 or flat "impostor" cards | impostor cards |
| Memory for all characters loaded | about 1 GB | about 150–250 MB |
| One street person in memory | about 6–10 MB | about 2–4 MB (ASTC textures) |

---

## Part 3 · Free tools and data, with licences

**Very important: our GitHub repository is public.** Some licences allow use *inside* a game but
**forbid giving away the raw files**. Putting those files in a public repository is giving them away.
Those files must stay out of the repository (download them in the workflow from a private place, or
keep them only on the build machine). [OURS]

### 3.1 Human generators

| tool | licence | can we sell a game with it? | notes |
|---|---|---|---|
| **MPFB2** (MakeHuman plugin for Blender) | code GPLv3; bundled assets **CC0** [FACT] | **Yes.** MakeHuman says output is CC0 and can be used commercially, also in closed-source games [FACT] | Our main choice. Has rigs, proxies (other topologies), clothes, hair meshes, skins, ARKit face shape keys (2.0.15+) [FACT]. Installs as a Blender extension. |
| **CharMorph** | code GPLv3 [FACT] | **Depends on the base body** | Bases: Antonia (CC-BY), Reom (CC-BY), Vitruvian (CC0), **MB-Lab (AGPL)** [FACT] |
| **MB-Lab** | **AGPL-3** | Risky. MB-Lab says the AGPL goes from base models and database **into output models** [FACT] | This is what we use now. Use only for test pictures. |
| MetaHuman (Epic) | MetaHuman licence / Unreal EULA | Yes. Since June 2025 usable in **any engine** (Unity, Godot) and in commercial projects; free under USD 1 million revenue; above that Unreal terms; **no AI training** with them [FACT/REPORTED] | Best quality, but needs Unreal tools to create, not easy to automate on Linux runners [GUESS]. Very heavy for phones. Check the EULA before putting MetaHuman files in a public repo. |
| Blender itself | GPL | Yes, output is ours | Blender (and `bpy`) is the tool, not part of the game. |

**Decision [OURS]:** build all new characters from **MPFB2**. If we want CharMorph sliders, only use the
**Vitruvian (CC0)** or **Antonia / Reom (CC-BY, credit needed)** bases. Rebuild the six test
characters (`hero`, `minister`, `guard`, `prince`, `queen`, `guru`) from MPFB2 before any release.

### 3.2 Motion (animation) data

| source | licence | commercial game? | notes |
|---|---|---|---|
| **CMU Motion Capture Database** | free; "may include this data in commercially-sold products", **may not resell the data**, even converted [FACT] | Yes | ~2,500 clips, old skeleton, needs cleaning. Some converted copies carry other licences (one is CC BY-NC); use the original [FACT]. |
| **Quaternius Universal Animation Library** 1 and 2 | **CC0** [FACT] | Yes | 120+ / 130+ clips on one humanoid rig, ready for retargeting; free part is ~60–70 % of the pack, full pack from USD 14.99 [FACT] |
| **100STYLE** | **CC BY 4.0** [FACT] | Yes, with credit | 100 walking styles (old, proud, tired …): perfect for street variety. ~16 GB. |
| **Mixamo** (Adobe) | Adobe terms | Yes, royalty free in games [FACT] | **Cannot redistribute raw files**; no AI training [FACT/REPORTED]. Needs an Adobe ID, no automation API. → **never commit Mixamo files to the public repo.** |
| AMASS | non-commercial only [FACT] | **No** | Even though it contains CMU data. |
| LaFAN1 (Ubisoft) | CC BY-NC-ND [FACT] | **No** | |
| Bandai Namco Research Motion dataset | CC BY-NC (README) or BY-NC-ND (older news) [FACT] | **No** | Good for study only. |
| **FreeMoCap** (record our own) | software AGPLv3 [FACT] | Our recorded motions are our own data [GUESS: AGPL covers the software, not our recordings; check] | Markerless capture with normal cameras. Good for Indian-specific motions: namaste, sitting cross-legged, carrying pots on the head, wrestling, archery. |

**Plan [OURS]:** base locomotion from Quaternius (CC0) + 100STYLE (walk styles) + CMU (extra actions).
Missing period-specific actions recorded with FreeMoCap by the owner or friends.

### 3.3 Face and lip sync

| tool | licence | use |
|---|---|---|
| **MPFB2 face units** | CC0 assets | Adds 52–54 ARKit-named face shape keys (browDownLeft, eyeBlinkLeft …) to the body [FACT]. Standard names, so any face-capture app or lip-sync tool can drive them. |
| **Rhubarb Lip Sync** | MIT [FACT, from mirrors; check the main repo] | Command line: `rhubarb -o out.json voice.wav` → mouth shapes A–F (+G, H, X) over time [FACT]. Runs on Linux, so it can run in our workflow. A Blender add-on exists. |
| NVIDIA Audio2Face (open since Sept 2025) | SDK MIT, training code Apache; **model weights under NVIDIA Open Model License** [FACT] | Much better faces from audio, but needs an NVIDIA GPU. Not on our free runners. Maybe later on a rented GPU. |
| Phone face capture (ARKit apps) | app terms | Record hero face scenes later; data maps to the 52 shape keys. [GUESS] |

Lip-sync plan [OURS]: street people get Rhubarb mouth shapes (cheap, 9 shapes). Story scenes get
the full 52 shapes (phone capture or Audio2Face later).

### 3.4 Hair cards (to replace particle hair)

- Blender has particle hair and can bake images, but no full built-in hair-card pipeline. [FACT]
- **Free:** Daniel Bystedt's geometry-nodes setup turns **curve** hair into textured cards (Blender
  3.6+). [FACT] Our particle hair must first be converted to curves (Blender can do this).
- **Paid, cheap:** "Hair Card Studio (Keratin)" (USD 10, MIT licence, Blender 4.2+, makes cards,
  packs an atlas, bakes maps, exports a game pack) [FACT]; other paid add-ons exist (Fiberbake,
  "Hair Particle To Hair Card Generator").
- MPFB2 already ships **mesh hair** (CC0) that works as a starting point. [GUESS: check the quality]

How hair cards work: we make a small library (10–20 hair styles + 5 beards) **once**. For each style
we bake one "strand atlas" texture (colour, alpha, depth, flow) with Cycles. Each card is a thin
strip with a part of that texture. Colour changes are done in the shader, so one atlas serves all
hair colours. [OURS]

### 3.5 LOD and texture tools

| tool | licence | use |
|---|---|---|
| Blender **Decimate** modifier | GPL tool | Make LOD1–3 inside Blender |
| **gltfpack** / meshoptimizer | MIT (credit required) [FACT] | `-si 0.5` simplifies to 50 % triangles; quantizes vertices (`KHR_mesh_quantization`, on by default); can compress textures [FACT] |
| Godot import | MIT engine | Makes LODs **automatically** on import of glTF/.blend, using meshoptimizer; screen-size based [FACT]. Can break skinned meshes sometimes; then turn it off per mesh [FACT]. |
| Khronos glTF-Validator | Apache-2.0 [GUESS: check] | Check every output file in the workflow |
| Blender UV "Pack Islands" + Cycles bake | GPL tool | Texture atlas: all parts of one person in one texture set |

### 3.6 Cloth

- Full cloth simulation is costly on phones. [GUESS]
- Our plan: simulate in Blender once (as `sim_dhoti` does) to get the folds → apply → weight the
  cloth to the body bones → add 2–4 extra bones on the dhoti front fold, the hem and the uttariya end
  → in the game these bones swing with a simple spring ("jiggle bones"). [OURS]
- Hero characters on PC may use the engine's cloth (Unity Cloth, Unreal Chaos Cloth) for the
  uttariya. [GUESS]

---

## Part 4 · Game engine

### 4.1 What matters for us

1. Realistic look on PC **and** the same game on Android and iOS.
2. Large open world with streaming and crowds.
3. **Automation:** AI agents and GitHub Actions do most of the work. Files should be text (easy to
   read, change and merge), and builds should run on free runners (4 CPU, 16 GB RAM, 14 GB disk). [FACT for runner size]
4. Low cost now; fair cost if the game sells well.

### 4.2 Comparison

| | **Unreal Engine 5** | **Unity 6 (URP)** | **Godot 4** |
|---|---|---|---|
| Realistic look on PC | best (Lumen, Nanite, MetaHuman) | very good | good, needs more own work |
| Phones | Lumen only **experimental on high-end Android**, **not on iOS**; mobile uses a different renderer; desktop renderer on phones costs much performance [FACT]. Nanite not officially on mobile [REPORTED] | strongest mobile record; one renderer (URP) for PC and phones [GUESS, well known] | runs on phones; docs say real-time lights/GI may be too much for weak phones, use baked light [FACT] |
| Open world | World Partition streaming [FACT]; City Sample with MassAI crowds [FACT] | streaming via scenes/Addressables; crowd tools exist | no built-in world streaming; large worlds (double precision) costly on weak phones; up to about 8 km × 8 km on foot is fine with normal precision [FACT] |
| Characters | MetaHuman, Chaos Cloth, physical animation | Humanoid retargeting (one clip on many bodies) [FACT]; Animation Rigging now core [FACT] | Auto LOD on import [FACT]; ragdoll with Influence mix [FACT]; humanoid retarget [GUESS: SkeletonProfileHumanoid] |
| Text files / agents | Blueprints and maps are **binary** files: hard for agents and git [GUESS, well known] | scenes and prefabs are YAML text; C# code [GUESS, well known] | scenes `.tscn` are text; GDScript/C# [GUESS, well known] |
| Build on free GitHub runner | very hard: engine is huge, 14 GB disk [GUESS] | possible with community Docker images and a licence key [GUESS] | easy: small binary, `--headless` export [GUESS] |
| Licence cost | free until USD 1 million lifetime gross per game, then **5 %** of gross [FACT] | Personal free under USD 200,000 revenue + funds in 12 months [FACT]; Pro about **USD 2,200 per seat per year** [REPORTED]; Runtime Fee cancelled (Sept 2024) [FACT] | **free**, MIT licence, no royalty [GUESS, well known] |
| Source code | available, not open | closed | open |

Extra costs for all: Apple Developer Program about USD 99/year (needed for iOS), Google Play about
USD 25 once, a Mac for iOS builds (or macOS runners). [GUESS: check current prices]

### 4.3 Recommendation [OURS]

**Unity 6 with URP** as the game engine.

Reasons:

1. One project and one renderer for PC, Android and iOS. Unreal's best features (Lumen, Nanite)
   do not work on iOS, so with Unreal we would make two different-looking games.
2. Text-based scenes and C# suit our AI agents and GitHub workflows better than Unreal's binary
   Blueprints.
3. Free until USD 200,000 a year. After that, Pro seats cost money but there is no share of sales.
4. Humanoid retargeting lets one animation library drive all our body shapes (the GTA 6 idea).

**Second choice: Godot 4** if we want zero licence cost and the easiest automation. We would have to
write our own world streaming and crowd system, and accept a less realistic look on PC.

**Keep the door open:** our character pipeline outputs **standard glTF 2.0 (.glb)** with a standard
humanoid skeleton and ARKit face shape names. All three engines can import that. If we later move
to Unreal (for example, a PC-only "remaster"), the characters do not need to be rebuilt.

---

## Part 5 · Character production pipeline (Blender, headless, GitHub Actions)

### 5.1 Machine limits

- GitHub runner for public repos: Linux, **4 CPU, 16 GB RAM, 14 GB disk**, no GPU. [FACT]
- Free plan: up to **20 jobs at the same time**; standard runners are free for public repos. [FACT]
- Blender runs with `-b` (no window) and `-P script.py`; Cycles can render on the CPU; `--python-exit-code`
  makes a failing script fail the job. [FACT] Our repo already uses `bpy` 4.2 as a Python module
  (`requirements.txt`). [FACT]
- EEVEE needs a GPU / OpenGL. On these runners we render portraits with **Cycles on the CPU**. [GUESS]

### 5.2 Input: one character spec (JSON)

One file per character, for example `chars/specs/a_m_y_kuru_farmer_01.json`:

```json
{
  "id": "a_m_y_kuru_farmer_01",
  "kind": "ambient", "sex": "m", "age": 24, "region": "kuru", "role": "farmer",
  "seed": 1047,
  "body":  { "height": 0.45, "weight": 0.55, "muscle": 0.6, "proportions": 0.5 },
  "face":  { "random": 0.35, "features": { "nose_width": 0.2, "jaw_width": -0.1 } },
  "skin":  { "tone": 0.62, "age": 0.15, "marks": ["dirt_light"] },
  "slots": {
    "0": "head_seeded",
    "1": "stubble",
    "2": "turban_rope:white_03",
    "3": "bare",
    "4": "dhoti_plain:earth_02",
    "5": "sash:brown_01",
    "8": "barefoot",
    "11": "bundle_grain"
  },
  "face_shapes": "visemes",
  "tier": "street",
  "portrait": { "camera": "three_quarter", "light": "morning", "size": [768, 1024], "samples": 64 }
}
```

`tier` picks the budget from Part 2.6 (`hero`, `story`, `street`). `face_shapes` is `arkit52`,
`visemes` (Rhubarb shapes + blink) or `none`.

### 5.3 Output

```
out/chars/a_m_y_kuru_farmer_01/
  a_m_y_kuru_farmer_01.glb        # LOD0..LOD3 meshes, one skeleton, shape keys, PBR textures
  a_m_y_kuru_farmer_01_mobile.glb # same, smaller textures (KTX2), fewer shape keys
  portrait.jpg                    # Cycles render
  report.json                     # triangles per LOD, bones, texture sizes, checks passed
```

### 5.4 Steps

| # | step | tool | notes |
|---|---|---|---|
| 1 | **Check the spec** | Python + JSON Schema | Wrong slot names or values stop the job early. |
| 2 | **Make the body** | MPFB2 (in Blender, by script) | Set sex, age, height, weight, muscle; add face randomness from `seed`. Output CC0. |
| 3 | **Add the rig** | MPFB2 rig (game-engine type) | One skeleton for everyone. Bone names mapped to Unity Humanoid in a fixed table. |
| 4 | **Face shape keys** | MPFB2 face units | `arkit52` for heroes; for street people only jaw, blink and Rhubarb shapes. |
| 5 | **Skin texture** | Blender shader → bake (Cycles CPU) | Skin tone, ageing, overlays (slot 10: tilak, dirt, scars, stubble) baked into one colour map. Reuse `L.tune_skin` ideas. |
| 6 | **Hair and beard** | Hair-card library (made once) | Pick a card mesh from the library by slot 1/2, fit it to the head with a Shrinkwrap + Surface Deform, set colour in the material. No particle hair. |
| 7 | **Clothes** | Our `wardrobe.py` generators, game mode | Build the slot meshes (dhoti, sash, uttariya, turban …) at low subdivision; for the dhoti, simulate once then apply. |
| 8 | **Skin the clothes** | Blender Data Transfer (vertex groups from body) | Each cloth vertex gets the bone weights of the nearest body point. Add 2–4 spring bones for hem and shoulder cloth. |
| 9 | **Hide the body under clothes** | Python: delete body faces fully covered by cloth | Saves triangles, stops skin poking through (GTA does the same with components). |
| 10 | **Gear** | `back_gear`, `spear`, `mace` → separate meshes on hand/back bones | Weapons stay separate objects so the game can swap them (props). |
| 11 | **One material (atlas)** | Blender UV Pack + Cycles bake (diffuse, normal, roughness/metal/AO) | Street tier: everything in one 2K set. Hero tier: skin, eyes, hair, clothes separate (4 materials). |
| 12 | **Clean up** | Python | Apply modifiers (shape keys stop Decimate/Triangulate, so make LODs from copies without shape keys), max 4 weights per vertex, normalise, remove empty groups. |
| 13 | **LODs** | Blender Decimate on copies (LOD1 50 %, LOD2 20 %, LOD3 5 %) — or `gltfpack -si` | LOD1 keeps blink + jaw; LOD2+ no shape keys; LOD3 2 weights per vertex. Name objects `_LOD0`…`_LOD3` so engines group them. |
| 14 | **Export** | Blender glTF exporter → `.glb` | PC version with PNG/JPG; then `gltfpack` for the mobile version (quantized, KTX2 textures). |
| 15 | **Check** | glTF-Validator + our Python test | Triangle and bone budgets (Part 2.6), file size, all slots present, skeleton = standard. Writes `report.json`. |
| 16 | **Portrait** | Cycles CPU, 64 samples + denoiser | Uses LOD0 with the **strand hair** version only for pictures if wanted. About 1–4 minutes on 4 CPUs. [GUESS] |
| 17 | **Collect** | `upload-artifact`, then one publish job | Same as `render.yml`: all results to the `results` branch with a contact sheet (`pipeline/sheet.py`). |

### 5.5 Workflow shape (`.github/workflows/characters.yml`) [OURS]

Same pattern as our `render.yml`:

1. **plan** — list all changed specs in `chars/specs/` → JSON list.
2. **build** — matrix, one job per character, `max-parallel: 20`, `fail-fast: false`. Each job runs
   steps 1–16. Expected time 5–15 minutes per character. [GUESS]
3. **publish** — download all artifacts, make a contact sheet of portraits, push to `results`.

Libraries that are made **once** and cached (hair cards, cloth drawables, skin detail maps) get their
own workflow `char-library.yml`, so the per-character jobs stay short.

Animation is **not** baked into each character. Animations live in one shared library on the same
skeleton (`anim/`), built by a separate workflow (retarget CMU/Quaternius/100STYLE clips to our rig
in Blender, export `.glb` clips). Licence rule: only CC0, CC-BY and CMU data in the public repo;
**never** Mixamo raw files.

### 5.6 First milestones [OURS]

1. Rebuild `hero` from MPFB2 with hair cards, export one `.glb` with 4 LODs. Check it in Unity.
2. Make 20 street people from specs in one workflow run (tests the 20-job fan-out).
3. Retarget 10 Quaternius clips (idle, walk, run, sit, talk) to our skeleton.
4. Rhubarb lip sync on one voice line, played in the engine.
5. Phone test: 30 street people walking on a mid-range Android phone. Adjust Part 2.6 budgets.

---

## Sources

Rockstar (GTA V, RDR2, GTA 6)

- [LSPDFR wiki: ped components](https://www.lcpdfr.com/wiki/lspdfr/04/modding/doc/component/)
- [LSPDFR wiki: ped props](https://www.lcpdfr.com/wiki/lspdfr/04/modding/doc/prop/)
- [5mods wiki: Basic Ped YMT editing – components, clothes, textures](https://github-wiki-see.page/m/5mods/tutorials/wiki/Basic-Ped-YMT-Editing-%E2%80%90-Components,-Clothes,-Textures)
- [FiveM docs: ped models](https://docs.fivem.net/docs/game-references/ped-models/)
- [FiveM docs: zones](https://docs.fivem.net/docs/game-references/zones/)
- [xgamingserver: FiveM ped database (ped count, naming)](https://xgamingserver.com/tools/fivem/peds)
- [alt:V docs: ped appearance (head blend, features, overlays)](https://docs.altv.mp/gta/articles/ped/appearance.html)
- [RAGE MP wiki: setHeadBlendData](https://wiki.rage.mp/wiki/Player::setHeadBlendData)
- [Traffic Plus+ guide: popcycle.dat](https://red-ita.gitbook.io/learn-more/popcycle.dat)
- [Traffic Plus+ guide: popgroups.ymt](https://red-ita.gitbook.io/learn-more/popgroups.ymt)
- [Pastebin: community GTA V scenario list](https://pastebin.com/8pQAXyir)
- [TechRadar: Rockstar pushes in-game physics envelope (Euphoria)](https://techradar.com/news/gaming/rockstar-pushes-in-game-physics-envelope-597497)
- [Game Developer: GTA IV using NaturalMotion's Euphoria](https://gamedeveloper.com/game-platforms/product-i-grand-theft-auto-iv-i-using-naturalmotion-s-euphoria)
- [Wccftech: Rockstar evolved Euphoria in RDR2 (search summary only)](https://wccftech.com/rockstar-euphoria-evolved-rdr2/)
- [Oxford University Innovation: NaturalMotion technology](https://innovation.ox.ac.uk/?p=8954)
- [Game Developer: Gamefest – how GTA IV's Niko Bellic got animated](https://www.gamedeveloper.com/game-platforms/gamefest-how-i-gta-iv-i-s-niko-bellic-got-animated)
- [Popverse: GTA V motion capture acting](https://thepopverse.com/gaming-rockstar-grand-theft-auto-v-gta-5-motion-capture-acting)
- [Unreal Engine blog: 3Lateral and real-time facial performance](https://www.unrealengine.com/en-US/blog/digital-humans-3lateral-cracks-the-code-for-real-time-facial-performance)
- [Guinness World Records: largest cast for a videogame (RDR2)](https://www.guinnessworldrecords.com/world-records/557475-largest-cast-for-a-videogame)
- [Looper: what RDR2 looks like without special effects (2,200 days)](https://www.looper.com/664407/what-red-dead-redemption-2-looks-like-without-the-special-effects/)
- [Essentially Sports: RDR2 photogrammetry (weak source)](https://www.essentiallysports.com/esports-news-geniuses-behind-red-dead-redemption-2s-photogrammetry-mastery-made-rockstar-games-to-go-beyond-their-limits-for-the-first-time)
- [Fan report: photogrammetry use at Rockstar](https://rockstar-files.pages.dev/reports/04_technical/0330_Photogrammetry_Use.html)
- [GamingBolt: RDR2 NPC interactions "a huge leap forward"](https://gamingbolt.com/red-dead-redemption-2s-npc-interactions-are-a-huge-leap-forward-says-rockstar)
- [PC Gamer: GTA 6 has over 10 times as many animations as GTA 5](https://www.pcgamer.com/games/grand-theft-auto/thanks-to-a-dedicated-team-art-directing-every-single-npc-gta-6-has-over-10-times-as-many-unique-animations-as-gta-5/)
- [PC Gamer: GTA 6 needed a team so all body types share animations](https://www.pcgamer.com/uk/games/grand-theft-auto/gta-6-needed-a-dedicated-team-to-make-sure-all-its-different-body-types-could-share-animations-it-was-a-huge-team-effort/)
- [TweakTown: GTA 6 has the most diverse NPC population](https://www.tweaktown.com/news/113646/rockstar-says-gta-6-has-the-most-diverse-npc-population-of-any-of-its-games/index.html)
- [Kotaku: Take-Two locomotion patent](https://kotaku.com/gta-6-patent-grand-theft-auto-1850972511)
- [TechRadar: ex-Rockstar developer on GTA 6 faces](https://techradar.com/gaming/gaming-industry/exclusive-ex-rockstar-dev-gives-us-the-inside-scoop-on-what-gta-6s-extended-look-reveals-about-its-protagonists-jason-duval-is-a-robot-a-terminator)
- [GamesRadar: GTA 6 trailer 2 cloth animation](https://www.gamesradar.com/games/grand-theft-auto/my-new-favorite-detail-in-gta-6-trailer-2-is-best-in-class-cloth-animation-that-rivals-an-acclaimed-scene-from-the-last-of-us-2)
- [gHacks: GTA 6 release date November 19, 2026](https://www.ghacks.net/2025/11/07/grand-theft-auto-vi-release-delayed-to-november-19-2026/)
- [Notebookcheck: GTA 6 day-one sales](https://www.notebookcheck.net/GTA-6-shatters-records-with-3-79-billion-in-day-one-sales-dwarfing-early-forecasts.1456802.0.html)
- [VGTimes: Digital Foundry on GTA 6 characters and hair](https://vgtimes.com/gaming-news/166313-digital-foundry-says-gta-6-looks-far-beyond-gta-5-but-ps5-has-trade-offs.html)
- [TweakTown: Digital Foundry GTA 6 resolution and frame rate](https://www.tweaktown.com/news/114763/)
- [Push Square: "most impressive real-time rendering"](https://www.pushsquare.com/news/2026/08/tech-experts-call-gta-6-the-most-impressive-example-of-real-time-rendering-weve-ever-seen)
- [Liberty City: Digital Foundry on GTA 6 trailer 2 (hair cost)](https://libertycity.net/news/gta-6/8997-digital-foundry-analyzes-gta-6s-second.html)
- [GamingBolt: what Rockstar did with 256 MB (last-gen memory)](https://gamingbolt.com/its-amazing-to-look-back-at-what-rockstar-did-with-256mb-of-memory-farewell-gta-5-on-last-gen)
- [GameSpot: GTA V mandatory install and two Xbox 360 discs](https://www.gamespot.com/articles/grand-theft-auto-v-features-mandatory-install-and-two-xbox-360-discs/1100-6410978/)
- [GameSpot: GTA V pushes Xbox 360 and PS3 to the limits](https://www.gamespot.com/articles/gtav-pushes-xbox-360-ps3-to-the-limits-says-rockstar/1100-6413030/)
- [CinemaBlend: Digital Foundry on GTA 5 streaming on Xbox 360](https://cinemablend.com/games/Digital-Foundry-Confirms-GTA-5-Framerate-Asset-Issues-Xbox-360-PS3-59165.html)

Human generators and licences

- [MakeHuman: licence explanation](https://static.makehumancommunity.org/about/license.html)
- [MPFB2 on GitHub](https://github.com/makehumancommunity/mpfb2)
- [MPFB on Blender Extensions](https://extensions.blender.org/add-ons/mpfb/)
- [MPFB 2.0.15 release notes (face units)](https://static.makehumancommunity.org/mpfb/releases/release_2015.html)
- [MPFB docs: rigging mesh assets](https://static.makehumancommunity.org/mpfb/docs/rigging_mesh_assets.html)
- [CG Channel: MPFB 2](https://www.cgchannel.com/2025/03/check-out-open-source-blender-character-generation-plugin-mpfb-2)
- [CharMorph documentation](https://charmorph-docs.readthedocs.io/en/main/Introduction.html)
- [CG Channel: CharMorph](https://www.cgchannel.com/2025/03/check-out-new-open-source-3d-character-generator-charmorph/)
- [MB-Lab documentation: licence](https://mb-lab-docs.readthedocs.io/en/latest/license.html)
- [MetaHuman licence](https://www.metahuman.com/en-US/license)
- [CG Channel: you can now use MetaHumans in Unity or Godot](https://www.cgchannel.com/2025/06/you-can-now-sell-metahumans-or-use-them-in-unity-or-godot/)
- [Digital Production: MetaHumans ready for Unity, Godot and Fab](https://digitalproduction.com/2025/06/05/metahumans-graduate-ready-for-unity-godot-and-the-fab-cash-register/)

Motion data

- [CMU Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu/resources.php)
- [AMASS licence](https://amass.is.tue.mpg.de/license.html)
- [100STYLE dataset](https://ianxmason.github.io/100style)
- [LaFAN1 dataset page](https://astro.paperswithcode.com/dataset/lafan1)
- [Bandai Namco Research Motion dataset README](https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset/blob/master/README.md)
- [Automaton: Bandai Namco motion datasets](https://automaton-media.com/en/news/20220430-12213/)
- [Quaternius: Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html)
- [Quaternius: Universal Animation Library 2](https://quaternius.com/packs/universalanimationlibrary2.html)
- [OpenGameArt: Universal Animation Library (CC0)](https://opengameart.org/content/universal-animation-library)
- [FreeMoCap on PyPI](https://pypi.org/project/freemocap)
- [Adobe: Mixamo FAQ](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html)
- [Adobe community: Mixamo licensing FAQ](https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775)

Face, lip sync, hair, LOD

- [Rhubarb Lip Sync (mirror with README)](https://github.com/meshonline/rhubarb-lip-sync)
- [Rhubarb Lip Sync WASM README (MIT note)](https://unpkg.com/rhubarb-lip-sync-wasm@0.1.8/README.md)
- [Blender Rhubarb lip sync add-on](https://github.com/scaredyfish/blender-rhubarb-lipsync)
- [NVIDIA: Audio2Face open source](https://developer.nvidia.com/blog/nvidia-open-sources-audio2face-animation-model)
- [CG Channel: Daniel Bystedt's free hair-cards add-on](https://www.cgchannel.com/?p=156171)
- [Superhive: Hair Card Studio (Keratin)](https://superhivemarket.com/products/hair-card-studio)
- [Superhive: Hair Particle To Hair Card Generator](https://superhivemarket.com/products/hair-particle-to-card-generator-for-blender)
- [gltfpack README (meshoptimizer)](https://raw.githubusercontent.com/zeux/meshoptimizer/master/gltf/README.md)
- [meshoptimizer releases](https://github.com/zeux/meshoptimizer/releases)
- [Godot docs: mesh LOD](https://docs.godotengine.org/en/stable/tutorials/3d/mesh_lod.html)

Engines

- [Epic docs: Lumen on mobile](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-lumen-global-illumination-on-mobile-in-unreal-engine)
- [Epic docs: rendering features for mobile games](https://dev.epicgames.com/documentation/unreal-engine/rendering-features-for-mobile-games-in-unreal-engine)
- [Epic docs: City Sample (MassAI crowds, World Partition)](https://dev.epicgames.com/documentation/en-us/unreal-engine/city-sample-project-unreal-engine-demonstration)
- [Unreal forum: Nanite and Lumen on mobile](https://forums.unrealengine.com/t/how-to-optimize-performance-with-nanite-and-lumen-in-unreal-engine-5-for-mobile-games/2508247)
- [Qualcomm: Unreal Engine 5 content at 30 fps on Snapdragon](https://www.qualcomm.com/developer/blog/2026/01/run-unreal-engine-5-content-30fps-snapdragon-mobile)
- [PC Gamer: no Unreal royalties on the first USD 1M](https://pcgamer.com/unreal-engine-games-no-longer-owe-royalties-on-their-first-dollar1m-in-revenue)
- [Unity: cancelling the Runtime Fee](https://unity.com/blog/unity-is-canceling-the-runtime-fee)
- [Unity: plan pricing and packaging updates](https://unity.com/blog/news/plan-pricing-and-packaging-updates)
- [Unity: pricing updates (Personal USD 200K)](https://unity.com/products/pricing-updates)
- [Unity manual: retargeting humanoid animations](https://docs.unity3d.com/Manual/Retargeting.html)
- [Godot docs: large world coordinates](https://docs.godotengine.org/en/stable/tutorials/physics/large_world_coordinates.html)
- [Godot docs: optimizing 3D performance](https://docs.godotengine.org/en/4.5/tutorials/performance/optimizing_3d_performance.html)
- [Godot docs: ragdoll system](https://docs.godotengine.org/en/stable/tutorials/physics/ragdoll_system.html)

Build machines

- [GitHub docs: GitHub-hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
- [GitHub docs: Actions usage limits and billing](https://docs.github.com/en/actions/reference/usage-limits-billing-and-administration)
- [GitHub blog: runners double the power for open source](https://github.blog/2024-01-17-github-hosted-runners-double-the-power-for-open-source/)
- [Blender manual: command line arguments](https://docs.blender.org/manual/en/dev/advanced/command_line/arguments.html)
- [Blender manual: rendering from the command line](https://docs.blender.org/manual/en/dev/advanced/command_line/render.html)
