# Rathayuga review preview: run 51

**Preview, not the game.** A browser viewer and walker of the pipeline tiles and characters (see `preview/README.md`).

Branch `game-pipeline`, commit `428ccdf495`. Test: **passed**. Load 7.943 s, 0.1 FPS (software WebGL, no GPU), walked 5.54 m.

| check | result | detail |
|---|---|---|
| webgl available | pass | `"WebGL 2.0 (OpenGL ES 3.0 Chromium) / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)"` |
| page loaded without errors | pass | `[]` |
| quality tier medium in use | pass | `{"tier": "medium", "auto": false, "why": "url", "log": ["start medium (url)"], "shadows": true, "fps": 0.13852526008117558, "ground": {"grass": 443, "stone": 31` |
| hero stands on the ground or a floor at the start | pass | `{"y": 4.6335649490356445, "floor": 4.6335649490356445, "ground": 4.6335649490356445}` |
| people placed | pass | `["Bhishma", "Bhanu", "Vasanti"]` |
| Bhishma stands on the ground | pass | `{"y": 4.636294928083089, "ground": 4.636294928083089}` |
| Bhanu stands on the ground | pass | `{"y": 4.647617552091447, "ground": 4.647617552091447}` |
| Vasanti stands on the ground | pass | `{"y": 4.643612208197226, "ground": 4.643612208197226}` |
| hero moved forward while W was held | pass | `{"metres": 5.54, "fps": 0.1, "blocked": ""}` |
| hero still on the ground after walking | pass | `{"y": 4.6312721325259325, "floor": 4.6312721325259325, "ground": 4.631272132525908}` |
| sound: the audio context runs after the first key press | pass | `"running"` |
| sound: footsteps played while walking | pass | `{"context": "running", "step": "grass", "counts": {"step_hero": 7, "mynah": 2, "crowd": 1, "music_soft": 16, "music_pulse": 2, "music_drive": 1, "music_battle":` |
| tiles t_08_09 and t_09_09 meet (ground height step at x = 9 km) | pass | `{"worst_m": 0.004}` |
| street life: village props drawn round the walker in a market street | pass | `{"props": 385, "propModels": 39, "animals": 16, "animalModels": 7, "x_km": 8.987, "y_km": 9.335}` |
| street life: village animals (cattle, goats, dogs, hens) near the walker, playing their clips | pass | `{"props": 385, "propModels": 39, "animals": 16, "animalModels": 7, "x_km": 8.987, "y_km": 9.335}` |
| sound: an ambience bed for the place and hour (a town murmur in the market street) | pass | `{"bed": "town:afternoon", "beds": {"wind": 0.35, "leaves": 0, "river": 0, "town": 1, "crickets": 0, "cicadas": 0.05}, "voices": 4, "counts": {"step_hero": 7, "m` |
| sound: voices stay within the limit | pass | `{"voices": 4, "max": 22}` |
| no console errors | pass | `[]` |

## Screenshots

**low flight over the start, from the south-west**

![aerial.png](screens/aerial.png)

**both tiles from above, looking north**

![overview.png](screens/overview.png)

**third person, behind the hero at the start**

![hero.png](screens/hero.png)

**close-up of Bhishma**

![npc.png](screens/npc.png)

**close-up of Bhanu**

![npc2.png](screens/npc2.png)

**mid-walk, third person**

![walking.png](screens/walking.png)

**mid-walk, seen from the side (legs and arms swing)**

![walk_side.png](screens/walk_side.png)

**after 3 s of walking**

![after_walk.png](screens/after_walk.png)

**morning: low gold sun from the east, dust in the air**

![morning.png](screens/morning.png)

**evening: low orange sun from the west, long shadows**

![evening.png](screens/evening.png)

**standing at the border of the two tiles, looking east**

![seam.png](screens/seam.png)

**a market street of Hastinapura: stalls, pots, carts, sacks and animals near the walker**

![street.png](screens/street.png)

## Screens round the world (test_screens.mjs): **passed**

**desktop**: 58 checks, 0 failed

desktop: loading screen at start: wheel, bar and a rotating tip

![01_loading.png](menus/01_loading.png)

desktop: title over the live world, the camera slowly circling at golden hour

![02_title.png](menus/02_title.png)

desktop: main menu

![03_main_menu.png](menus/03_main_menu.png)

desktop: chapters: all eighteen, story missions of chapter 1, the playable one marked

![04_chapters.png](menus/04_chapters.png)

desktop: a later chapter: its missions shown as not in this preview

![05_chapters_later.png](menus/05_chapters_later.png)

desktop: settings from the main menu

![06_settings.png](menus/06_settings.png)

desktop: settings in Hindi

![07_settings_hindi.png](menus/07_settings_hindi.png)

desktop: credits

![08_credits.png](menus/08_credits.png)

desktop: load game before any save

![09_load_empty.png](menus/09_load_empty.png)

desktop: opening, shot 1: Hastinapura from over the Ganga, the first narration line

![10_intro_1.png](menus/10_intro_1.png)

desktop: opening, shot 2: the palace

![11_intro_2.png](menus/11_intro_2.png)

desktop: in play after the opening (the mission has begun)

![12_play.png](menus/12_play.png)

desktop: pause menu over the frozen world

![13_pause.png](menus/13_pause.png)

desktop: pause map: built tiles, the player arrow, blips

![14_map.png](menus/14_map.png)

desktop: pause map zoomed in, a way mark set

![15_map_zoomed.png](menus/15_map_zoomed.png)

desktop: pause map zoomed out: the heartland, land not yet open hatched

![16_map_wide.png](menus/16_map_wide.png)

desktop: journal (Smriti): the mission, objectives, what was said, missions by chapter

![17_journal.png](menus/17_journal.png)

desktop: settings in the pause

![18_pause_settings.png](menus/18_pause_settings.png)

desktop: Show performance on: FPS, frame time, tier, drawing size, draws, GPU, memory, load times

![19_perf.png](menus/19_perf.png)

desktop: save screen: own saves and a slot for a new one

![20_save.png](menus/20_save.png)

desktop: the save with its picture

![21_saved.png](menus/21_saved.png)

desktop: quit to title asks first

![22_quit_confirm.png](menus/22_quit_confirm.png)

desktop: main menu with Continue

![23_main_menu_continue.png](menus/23_main_menu_continue.png)

desktop: loading a save, with a tip

![24_loading_continue.png](menus/24_loading_continue.png)

desktop: play again after Continue

![25_continued.png](menus/25_continued.png)

desktop: load screen with saves

![26_load.png](menus/26_load.png)

desktop: play after a second Continue: no mission start card

![27_continued_again.png](menus/27_continued_again.png)

**phone**: 63 checks, 0 failed

phone: loading screen at start: wheel, bar and a rotating tip

![01_loading.png](menus/phone/01_loading.png)

phone: title over the live world, the camera slowly circling at golden hour

![02_title.png](menus/phone/02_title.png)

phone: main menu

![03_main_menu.png](menus/phone/03_main_menu.png)

phone: chapters: all eighteen, story missions of chapter 1, the playable one marked

![04_chapters.png](menus/phone/04_chapters.png)

phone: a later chapter: its missions shown as not in this preview

![05_chapters_later.png](menus/phone/05_chapters_later.png)

phone: settings from the main menu

![06_settings.png](menus/phone/06_settings.png)

phone: settings in Hindi

![07_settings_hindi.png](menus/phone/07_settings_hindi.png)

phone: credits

![08_credits.png](menus/phone/08_credits.png)

phone: load game before any save

![09_load_empty.png](menus/phone/09_load_empty.png)

phone: opening, shot 1: Hastinapura from over the Ganga, the first narration line

![10_intro_1.png](menus/phone/10_intro_1.png)

phone: opening, shot 2: the palace

![11_intro_2.png](menus/phone/11_intro_2.png)

phone: in play after the opening (the mission has begun)

![12_play.png](menus/phone/12_play.png)

phone: pause menu over the frozen world

![13_pause.png](menus/phone/13_pause.png)

phone: pause map: built tiles, the player arrow, blips

![14_map.png](menus/phone/14_map.png)

phone: pause map zoomed in, a way mark set

![15_map_zoomed.png](menus/phone/15_map_zoomed.png)

phone: pause map zoomed out: the heartland, land not yet open hatched

![16_map_wide.png](menus/phone/16_map_wide.png)

phone: journal (Smriti): the mission, objectives, what was said, missions by chapter

![17_journal.png](menus/phone/17_journal.png)

phone: settings in the pause

![18_pause_settings.png](menus/phone/18_pause_settings.png)

phone: Show performance on: FPS, frame time, tier, drawing size, draws, GPU, memory, load times

![19_perf.png](menus/phone/19_perf.png)

phone: save screen: own saves and a slot for a new one

![20_save.png](menus/phone/20_save.png)

phone: the save with its picture

![21_saved.png](menus/phone/21_saved.png)

phone: quit to title asks first

![22_quit_confirm.png](menus/phone/22_quit_confirm.png)

phone: main menu with Continue

![23_main_menu_continue.png](menus/phone/23_main_menu_continue.png)

phone: loading a save, with a tip

![24_loading_continue.png](menus/phone/24_loading_continue.png)

phone: play again after Continue

![25_continued.png](menus/phone/25_continued.png)

phone: load screen with saves

![26_load.png](menus/phone/26_load.png)

phone: play after a second Continue: no mission start card

![27_continued_again.png](menus/phone/27_continued_again.png)

## Walk it yourself

The built page is in `site/`. Download this branch, then serve the folder and open it:

```bash
git clone --depth 1 -b results-preview https://github.com/Bhagirath-10/Develop-Game.git preview-results
cd preview-results/site && python3 -m http.server 8765    # then open http://127.0.0.1:8765/
```

To keep this branch under 50 MB, the page here leaves out (the screenshots and the test above had them all;
build the preview locally to walk everything, see `preview/README.md`):

- character arjuna (11.5 MB)
- character bhima (11.8 MB)
- character bhishma (14.1 MB)
- character drona (13.2 MB)
- character duryodhana (11.8 MB)
- character kripa (14.5 MB)
- character o_armoury_master (13.0 MB)
- character o_bahu (12.4 MB)
- character p_bhanu (11.8 MB)
- character p_vasanti (14.9 MB)
- character yudhishthira (11.1 MB)
- tile t_09_10 (1.6 MB)
- tile t_08_10 (1.6 MB)
- tile t_09_09 (62.3 MB)

Still over 50 MB, so these files were removed as well: **the page on this branch cannot load them** and will
show a load error; use the screenshots, or build the preview locally:

- `site/assets/tiles/t_08_09/t_08_09_static_pbr.glb (31.8 MB)`
- `site/assets/tiles/t_08_09/t_08_09_static.glb (19.8 MB)`
- `site/assets/chars/p_sainik/p_sainik.glb (10.1 MB)`
- `site/assets/trees/trees.glb (8.0 MB)`
- `site/assets/animals/cow.glb (1.5 MB)`
- `site/assets/animals/bullock.glb (1.4 MB)`
- `site/assets/animals/horse.glb (1.4 MB)`
- `site/assets/animals/calf.glb (1.2 MB)`
- `site/assets/animals/dog.glb (1.1 MB)`
- `site/assets/animals/goat.glb (1.0 MB)`
- `site/assets/tiles/t_08_09/t_08_09_terrain.glb (0.9 MB)`
- `site/assets/props/stall_vegetables.glb (0.8 MB)`
- `site/assets/props/stall_pottery.glb (0.7 MB)`
- `site/assets/props/stall_metalware.glb (0.7 MB)`
- `site/assets/animals/chicken.glb (0.7 MB)`
- `site/assets/props/cart_spoked.glb (0.6 MB)`
- `site/assets/props/cart_solid.glb (0.5 MB)`
- `site/assets/props/stall_cloth.glb (0.5 MB)`
- `site/assets/props/well.glb (0.5 MB)`
- `site/assets/props/pot_group.glb (0.2 MB)`
- `site/assets/props/cloth_line.glb (0.2 MB)`
- `site/assets/props/dung_wall.glb (0.2 MB)`
- `site/assets/props/tree_platform.glb (0.2 MB)`
- `site/assets/props/hearth.glb (0.2 MB)`
- `site/assets/props/charpai.glb (0.2 MB)`
- `site/assets/props/shrine.glb (0.2 MB)`
- `site/assets/props/weapon_rack.glb (0.2 MB)`
- `site/assets/props/straw_heap.glb (0.1 MB)`
- `site/assets/props/sacks.glb (0.1 MB)`
- `site/assets/props/basket_stack.glb (0.1 MB)`
- `site/assets/props/archery_target.glb (0.1 MB)`
- `site/assets/props/dung_cakes_drying.glb (0.1 MB)`
- `site/assets/props/pot_stack.glb (0.1 MB)`
- `site/assets/props/grain_drying_mat.glb (0.1 MB)`
- `site/assets/props/grain_basket.glb (0.1 MB)`
- `site/assets/props/firewood_stack.glb (0.1 MB)`
- `site/assets/props/dung_cake_stack.glb (0.1 MB)`
- `site/assets/props/chicken_coop.glb (0.1 MB)`
- `site/assets/props/hitching_rail.glb (0.1 MB)`
- `site/assets/props/fence_wattle.glb (0.1 MB)`
- `site/assets/props/storage_jar.glb (0.1 MB)`
- `site/assets/props/tether_post.glb (0.1 MB)`
- `site/assets/props/water_pot.glb (0.1 MB)`
- `site/assets/props/winnowing_tray.glb (0.1 MB)`
- `site/assets/props/yoke.glb (0.1 MB)`
- `site/assets/props/grindstone.glb (0.1 MB)`
- `site/assets/props/fodder_trough.glb (0.1 MB)`
- `site/assets/props/mortar_pestle.glb (0.0 MB)`
- `site/assets/props/fence_rail.glb (0.0 MB)`
- `site/assets/props/stool.glb (0.0 MB)`
- `site/assets/props/water_trough.glb (0.0 MB)`
