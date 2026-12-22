# Every mission, played by the test autopilot

[run](https://github.com/Bhagirath-10/Develop-Game/actions/runs/50937060077), game-pipeline @ 428ccdf495, 2026-12-22 04:14 UTC, 12 shard(s), quality low, at most 360 s per mission.

The browser preview (preview/) plays each mission of game/missions/ from its start to MISSION PASSED with a bot
(preview/src/game/autopilot.js) that only goes through the real mission rules (preview/src/game/mission.js, a port of the
C# runner): it walks or rides to places, talks, picks the first answer, skips cutscenes, fights through the health model,
shoots the real arrows, plays the minigames. Places and people that are not built yet get stand-ins (flat ground, a body of
the same sex); those are listed apart from the logic results. Only page errors (script errors, missing files) fail the run.

**208 missions: 208 passed.**

## Since the previous run

- newly passing (1): `ch10_the_eve_of_the_game`
- no mission stopped passing

## By kind

| kind | missions | passed | failed | softlock | timeout | error | page_error | not_run |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| activity | 4 | 4 |  |  |  |  |  |  |
| deed | 10 | 10 |  |  |  |  |  |  |
| job | 6 | 6 |  |  |  |  |  |  |
| prep | 16 | 16 |  |  |  |  |  |  |
| random_event | 13 | 13 |  |  |  |  |  |  |
| story | 146 | 146 |  |  |  |  |  |  |
| wanderer | 13 | 13 |  |  |  |  |  |  |

## What stops the missions that do not pass

The objective each one was on when it stopped (failed, softlock or out of time):

- nothing: every mission passed

Test setup: 195 missions were started with what the story before them gives (earlier missions counted as
passed, flags set; listed per mission as "prereqs" in results.json), since each mission is played alone.

## Stand-ins (content not built yet, not a logic failure)

<details><summary>Places not built (flat stand-in ground): 277</summary>

| | why | missions |
|---|---|---:|
| `loc_field_middle` | not built (tile t_03_12): flat stand-in ground | 18 |
| `loc_kaurava_camp` | not built (tile t_04_12): flat stand-in ground | 15 |
| `loc_pandava_camp` | not built (tile t_02_11): flat stand-in ground | 11 |
| `loc_karna_tent` | not built (tile t_04_12): flat stand-in ground | 10 |
| `loc_varanavata` | not built (tile t_07_09): flat stand-in ground | 9 |
| `loc_maya_sabha` | not built (tile t_05_07): flat stand-in ground | 8 |
| `loc_field_pandava_front` | not built (tile t_03_11): flat stand-in ground | 8 |
| `loc_hindon_ford` | not built (tile t_07_09): flat stand-in ground | 7 |
| `loc_magadha_grama` | not built (tile t_21_12): flat stand-in ground | 7 |
| `loc_kshetra_grama` | not built (tile t_03_11): flat stand-in ground | 7 |
| `loc_kaurava_council_tent` | not built (tile t_04_12): flat stand-in ground | 7 |
| `loc_kurukshetra_middle` | not built (tile t_03_12): flat stand-in ground | 7 |
| `loc_field_kaurava_front` | not built (tile t_04_12): flat stand-in ground | 7 |
| `loc_lac_house` | not built (tile t_07_09): flat stand-in ground | 6 |
| `loc_indraprastha` | not built (tile t_05_06): flat stand-in ground | 6 |
| `loc_ip_ferry` | not built (tile t_06_07): flat stand-in ground | 6 |
| `loc_sudeshna_quarters` | not built (tile t_01_02): flat stand-in ground | 6 |
| `loc_upaplavya_gate` | not built (tile t_03_03): flat stand-in ground | 6 |
| `loc_levy_camp` | not built (tile t_11_04): flat stand-in ground | 5 |
| `loc_hiranvati` | not built (tile t_02_12): flat stand-in ground | 5 |
| `loc_samantapanchaka` | not built (tile t_03_12): flat stand-in ground | 5 |
| `loc_arena_road_start` | not built (tile t_09_08): flat stand-in ground | 4 |
| `loc_arena_road_post` | not built (tile t_09_08): flat stand-in ground | 4 |
| `loc_kampilya_ferry` | not built (tile t_13_03): flat stand-in ground | 4 |
| `loc_doab_relay` | not built (tile t_08_06): flat stand-in ground | 4 |
| `loc_lac_house_inner` | not built (tile t_07_09): flat stand-in ground | 4 |
| `loc_ip_ghat` | not built (tile t_06_06): flat stand-in ground | 4 |
| `loc_kuru_goshtha` | not built (tile t_08_08): flat stand-in ground | 4 |
| `loc_viratanagara` | not built (tile t_01_02): flat stand-in ground | 4 |
| `loc_virata_palace_gate` | not built (tile t_01_02): flat stand-in ground | 4 |
| `loc_virata_kitchen` | not built (tile t_01_02): flat stand-in ground | 4 |
| `loc_pandava_council_tent` | not built (tile t_02_11): flat stand-in ground | 4 |
| `loc_bed_of_arrows` | not built (tile t_03_11): flat stand-in ground | 4 |
| `loc_field_south_flank` | not built (tile t_03_11): flat stand-in ground | 4 |
| `loc_pandava_camp_gate` | not built (tile t_02_11): flat stand-in ground | 4 |
| `loc_arena_road_stand` | not built (tile t_09_08): flat stand-in ground | 3 |
| `loc_doab_waystation` | not built (tile t_09_06): flat stand-in ground | 3 |
| `loc_miner_hut` | not built (tile t_07_09): flat stand-in ground | 3 |
| `loc_kampilya_steps` | not built (tile t_13_03): flat stand-in ground | 3 |
| `loc_kampilya_market` | not built (tile t_13_02): flat stand-in ground | 3 |
| `loc_svayamvara_field` | not built (tile t_13_02): flat stand-in ground | 3 |
| `loc_potter_house` | not built (tile t_12_03): flat stand-in ground | 3 |
| `loc_ip_moat` | not built (tile t_05_06): flat stand-in ground | 3 |
| `loc_settlers_grama` | not built (tile t_05_05): flat stand-in ground | 3 |
| `loc_khandava_reed_ford` | not built (tile t_06_08): flat stand-in ground | 3 |
| `loc_girivraja_gate` | not built (tile t_19_13): flat stand-in ground | 3 |
| `loc_hot_springs` | not built (tile t_20_13): flat stand-in ground | 3 |
| `loc_cattle_fair` | not built (tile t_06_11): flat stand-in ground | 3 |
| `loc_doab_station_well` | not built (tile t_09_06): flat stand-in ground | 3 |
| `loc_rajasuya_gate` | not built (tile t_06_06): flat stand-in ground | 3 |
| `loc_cook_lines_ip` | not built (tile t_05_06): flat stand-in ground | 3 |
| `loc_vidura_lodging_ip` | not built (tile t_05_06): flat stand-in ground | 3 |
| `loc_kaurava_cattle_camp` | not built (tile t_04_07): flat stand-in ground | 3 |
| `loc_relay_station_kj` | not built (tile t_07_11): flat stand-in ground | 3 |
| `foe:riders` | defeat riders: its foes stood 3424 m away; brought to 20 m from the player | 3 |
| `loc_pandava_camp_ditch` | not built (tile t_02_11): flat stand-in ground | 3 |
| `loc_vajra_slot_p` | not built (tile t_02_11): flat stand-in ground | 3 |
| `loc_bhishma_division_slot_k` | not built (tile t_04_12): flat stand-in ground | 3 |
| `loc_bhishma_tent_k` | not built (tile t_04_12): flat stand-in ground | 3 |
| `loc_kaurava_women_quarter` | not built (tile t_05_12): flat stand-in ground | 3 |
| `loc_kaurava_stores` | not built (tile t_05_12): flat stand-in ground | 3 |
| `loc_pandava_horse_lines` | not built (tile t_02_11): flat stand-in ground | 3 |
| `loc_pandava_gate_reeds` | not built (tile t_02_11): flat stand-in ground | 3 |
| `loc_raiders_banyan` | not built (tile t_05_13): flat stand-in ground | 3 |
| `loc_kurukshetra_meeting_ground` | not built (tile t_03_12): flat stand-in ground | 3 |
| `loc_hastina_shmashana` | not built (tile t_09_08): flat stand-in ground | 3 |
| `loc_deer_meadow` | not built (tile t_08_11): flat stand-in ground | 2 |
| `loc_arena_road` | not built (tile t_09_08): flat stand-in ground | 2 |
| `loc_kampilya_gate` | not built (tile t_12_03): flat stand-in ground | 2 |
| `loc_kampilya_streets` | not built (tile t_12_03): flat stand-in ground | 2 |
| `loc_kampilya` | not built (tile t_13_03): flat stand-in ground | 2 |
| `loc_earth_ditch` | not built (tile t_07_09): flat stand-in ground | 2 |
| `loc_tunnel_mouth` | not built (tile t_07_09): flat stand-in ground | 2 |
| `loc_purochana_post` | not built (tile t_07_09): flat stand-in ground | 2 |
| `loc_kuru_pasture` | not built (tile t_07_08): flat stand-in ground | 2 |
| `loc_kuru_camp_kampilya` | not built (tile t_14_02): flat stand-in ground | 2 |
| `loc_kings_camp_well` | not built (tile t_13_02): flat stand-in ground | 2 |
| `loc_kings_camp_kampilya` | not built (tile t_13_02): flat stand-in ground | 2 |
| `loc_girivraja_stable_yard` | not built (tile t_20_13): flat stand-in ground | 2 |
| `loc_wrestling_pit` | not built (tile t_20_14): flat stand-in ground | 2 |
| `loc_prison_grate` | not built (tile t_19_14): flat stand-in ground | 2 |
| `loc_captive_kings` | not built (tile t_19_14): flat stand-in ground | 2 |
| `loc_girivraja` | not built (tile t_20_14): flat stand-in ground | 2 |
| `loc_hall_crystal_floor` | not built (tile t_05_07): flat stand-in ground | 2 |
| `loc_hall_lotus_pool` | not built (tile t_05_07): flat stand-in ground | 2 |
| `loc_east_arrival` | not built (tile t_18_12): flat stand-in ground | 2 |
| `loc_east_grama` | not built (tile t_15_02): flat stand-in ground | 2 |
| `loc_east_gate` | not built (tile t_15_00): flat stand-in ground | 2 |
| `loc_kshetra_grain_bin` | not built (tile t_03_10): flat stand-in ground | 2 |
| `loc_abhira_ghosha` | not built (tile t_01_12): flat stand-in ground | 2 |
| `loc_doab_road_bend` | not built (tile t_07_07): flat stand-in ground | 2 |
| `loc_ghosha_1` | not built (tile t_06_12): flat stand-in ground | 2 |
| `loc_rajasuya_ground` | not built (tile t_05_06): flat stand-in ground | 2 |
| `loc_rajasuya_sadas` | not built (tile t_05_06): flat stand-in ground | 2 |
| `loc_chedi_camp` | not built (tile t_05_06): flat stand-in ground | 2 |
| `loc_kings_camps_ip` | not built (tile t_05_06): flat stand-in ground | 2 |
| `loc_chedi_ladies_tent` | not built (tile t_05_06): flat stand-in ground | 2 |
| `loc_tribute_store` | not built (tile t_05_06): flat stand-in ground | 2 |
| `loc_kamyaka_forest_road` | not built (tile t_02_09): flat stand-in ground | 2 |
| `loc_kirmira_glade` | not built (tile t_01_08): flat stand-in ground | 2 |
| `loc_exile_ashrama` | not built (tile t_01_09): flat stand-in ground | 2 |
| `loc_dvaita_lake` | not built (tile t_03_08): flat stand-in ground | 2 |
| `loc_dvaita_ashrama` | not built (tile t_03_08): flat stand-in ground | 2 |
| `loc_kuru_pasture_barley` | not built (tile t_07_08): flat stand-in ground | 2 |
| `loc_matsya_ghosha_1` | not built (tile t_03_01): flat stand-in ground | 2 |
| `loc_virata_palace` | not built (tile t_01_02): flat stand-in ground | 2 |
| `loc_raiders_pass` | not built (tile t_00_06): flat stand-in ground | 2 |
| `loc_virata_east_gate` | not built (tile t_02_02): flat stand-in ground | 2 |
| `loc_virata_sabha` | not built (tile t_01_02): flat stand-in ground | 2 |
| `loc_virata_sura_house` | not built (tile t_02_02): flat stand-in ground | 2 |
| `loc_kuru_camp_matsya` | not built (tile t_02_03): flat stand-in ground | 2 |
| `loc_matsya_north_pastures` | not built (tile t_02_03): flat stand-in ground | 2 |
| `loc_dance_hall` | not built (tile t_01_02): flat stand-in ground | 2 |
| `loc_virata_kitchen_garden` | not built (tile t_01_02): flat stand-in ground | 2 |
| `loc_vrikasthala_pavilions` | not built (tile t_06_07): flat stand-in ground | 2 |
| `loc_vrikasthala` | not built (tile t_07_08): flat stand-in ground | 2 |
| `loc_envoy_road_thicket` | not built (tile t_03_04): flat stand-in ground | 2 |
| `foe:dasyus` | defeat dasyus: its foes stood 1466 m away; brought to 20 m from the player | 2 |
| `loc_upaplavya_hall` | not built (tile t_03_03): flat stand-in ground | 2 |
| `loc_upaplavya_guest_house` | not built (tile t_03_03): flat stand-in ground | 2 |
| `loc_dwaraka_west_arrival` | not built (tile t_21_08): flat stand-in ground | 2 |
| `loc_krishna_house_dwaraka` | not built (tile t_19_08): flat stand-in ground | 2 |
| `loc_gandhara_horse_k` | not built (tile t_04_12): flat stand-in ground | 2 |
| `loc_naga_horse_p` | not built (tile t_02_11): flat stand-in ground | 2 |
| `loc_kaurava_healers` | not built (tile t_04_12): flat stand-in ground | 2 |
| `foe:foot` | defeat foot: its foes stood 1446 m away; brought to 20 m from the player | 2 |
| `loc_field_north_flank` | not built (tile t_03_13): flat stand-in ground | 2 |
| `loc_field_arrow_carts_k` | not built (tile t_04_12): flat stand-in ground | 2 |
| `loc_chakravyuha_mouth` | not built (tile t_03_12): flat stand-in ground | 2 |
| `loc_chakravyuha_inner` | not built (tile t_03_12): flat stand-in ground | 2 |
| `loc_pandava_healers` | not built (tile t_01_11): flat stand-in ground | 2 |
| `loc_jayadratha_rear` | not built (tile t_04_12): flat stand-in ground | 2 |
| `loc_dvaipayana_lake` | not built (tile t_04_13): flat stand-in ground | 2 |
| `loc_dvaipayana_reeds` | not built (tile t_04_13): flat stand-in ground | 2 |
| `loc_pandava_cook_lines` | not built (tile t_02_11): flat stand-in ground | 2 |
| `loc_oghavati_bank` | not built (tile t_00_11): flat stand-in ground | 2 |
| `loc_ditch_drain` | not built (tile t_02_11): flat stand-in ground | 2 |
| `loc_kurukshetra_pyre_grounds` | not built (tile t_02_12): flat stand-in ground | 2 |
| `loc_shmashana_woodpile` | not built (tile t_09_08): flat stand-in ground | 2 |
| `loc_deer_meadow_netline` | not built (tile t_08_11): flat stand-in ground | 1 |
| `loc_ekalavya_ground` | not built (tile t_08_12): flat stand-in ground | 1 |
| `loc_kampilya_well` | not built (tile t_12_03): flat stand-in ground | 1 |
| `loc_ahi_road_grove` | not built (tile t_13_06): flat stand-in ground | 1 |
| `foe:beat_off` | defeat beat_off: its foes stood 2962 m away; brought to 20 m from the player | 1 |
| `loc_ahichchhatra` | not built (tile t_13_08): flat stand-in ground | 1 |
| `loc_ahi_rampart` | not built (tile t_13_08): flat stand-in ground | 1 |
| `foe:clear_gate` | defeat clear_gate: its foes stood 1639 m away; brought to 20 m from the player | 1 |
| `loc_pashupati_festival` | not built (tile t_07_09): flat stand-in ground | 1 |
| `loc_builders_yard` | not built (tile t_07_09): flat stand-in ground | 1 |
| `loc_reed_bed_hindon` | not built (tile t_07_08): flat stand-in ground | 1 |
| `loc_ekachakra` | not built (tile t_09_05): flat stand-in ground | 1 |
| `loc_baka_lair` | not built (tile t_09_04): flat stand-in ground | 1 |
| `loc_baka_ridge` | not built (tile t_09_04): flat stand-in ground | 1 |
| `loc_archery_range_p` | not built (tile t_12_02): flat stand-in ground | 1 |
| `loc_kosala_seat` | not built (tile t_13_02): flat stand-in ground | 1 |
| `loc_ganga_grama_s` | not built (tile t_14_04): flat stand-in ground | 1 |
| `loc_khandava_edge` | not built (tile t_05_08): flat stand-in ground | 1 |
| `loc_khandava_firebreak` | not built (tile t_05_08): flat stand-in ground | 1 |
| `loc_maya_escape` | not built (tile t_06_10): flat stand-in ground | 1 |
| `loc_ip_race_line` | not built (tile t_04_06): flat stand-in ground | 1 |
| `loc_khandava_overlook` | not built (tile t_06_09): flat stand-in ground | 1 |
| `loc_naga_village` | not built (tile t_05_09): flat stand-in ground | 1 |
| `loc_fire_start` | not built (tile t_05_08): flat stand-in ground | 1 |
| `loc_serpent_pool` | not built (tile t_05_10): flat stand-in ground | 1 |
| `loc_prison_door` | not built (tile t_19_14): flat stand-in ground | 1 |
| `loc_vaihara_lookout` | not built (tile t_19_14): flat stand-in ground | 1 |
| `loc_hall_painted_door` | not built (tile t_05_07): flat stand-in ground | 1 |
| `loc_chaityaka_goat_path` | not built (tile t_19_14): flat stand-in ground | 1 |
| `loc_chaityaka_peak` | not built (tile t_19_15): flat stand-in ground | 1 |
| `loc_chaityaka_inner_slope` | not built (tile t_19_14): flat stand-in ground | 1 |
| `loc_doab_tank` | not built (tile t_08_05): flat stand-in ground | 1 |
| `loc_hall_council_door` | not built (tile t_05_07): flat stand-in ground | 1 |
| `loc_ridge_quarry_camp` | not built (tile t_04_06): flat stand-in ground | 1 |
| `loc_hall_scaffold` | not built (tile t_05_07): flat stand-in ground | 1 |
| `loc_sarasvati_tirtha_1` | not built (tile t_01_12): flat stand-in ground | 1 |
| `loc_kheda_camp` | not built (tile t_13_14): flat stand-in ground | 1 |
| `loc_rhino_grass` | not built (tile t_12_15): flat stand-in ground | 1 |
| `loc_terai_grama` | not built (tile t_15_14): flat stand-in ground | 1 |
| `loc_kheda_stockade` | not built (tile t_13_14): flat stand-in ground | 1 |
| `loc_charmanvati_ford` | not built (tile t_11_00): flat stand-in ground | 1 |
| `loc_gharial_bank` | not built (tile t_10_00): flat stand-in ground | 1 |
| `loc_ravine_ruts` | not built (tile t_11_00): flat stand-in ground | 1 |
| `loc_robber_fort` | not built (tile t_13_00): flat stand-in ground | 1 |
| `loc_nishada_fire` | not built (tile t_13_01): flat stand-in ground | 1 |
| `loc_robber_fort_pens` | not built (tile t_13_00): flat stand-in ground | 1 |
| `foe:storm_gully` | defeat storm_gully: its foes stood 193 m away; brought to 20 m from the player | 1 |
| `loc_ip_royal_road` | not built (tile t_05_07): flat stand-in ground | 1 |
| `loc_ip_rooftop` | not built (tile t_05_07): flat stand-in ground | 1 |
| `loc_ip_treasury` | not built (tile t_05_07): flat stand-in ground | 1 |
| `loc_yamuna_upper_ford` | not built (tile t_06_12): flat stand-in ground | 1 |
| `loc_prasthala_goat_path` | not built (tile t_01_15): flat stand-in ground | 1 |
| `loc_prasthala_side_gate` | not built (tile t_01_15): flat stand-in ground | 1 |
| `loc_prasthala` | not built (tile t_01_15): flat stand-in ground | 1 |
| `loc_elephant_lines` | not built (tile t_06_06): flat stand-in ground | 1 |
| `loc_hall_steps` | not built (tile t_05_07): flat stand-in ground | 1 |
| `loc_sadas_door` | not built (tile t_05_06): flat stand-in ground | 1 |
| `loc_tribute_paddock` | not built (tile t_05_06): flat stand-in ground | 1 |
| `loc_chedi_council_tent` | not built (tile t_05_06): flat stand-in ground | 1 |
| `loc_kamyaka_pool` | not built (tile t_00_09): flat stand-in ground | 1 |
| `loc_kamyaka_watch_tree` | not built (tile t_02_08): flat stand-in ground | 1 |
| `loc_dvaita_pastures` | not built (tile t_04_08): flat stand-in ground | 1 |
| `loc_gandharva_grove` | not built (tile t_03_08): flat stand-in ground | 1 |
| `loc_nilgai_plain` | not built (tile t_00_07): flat stand-in ground | 1 |
| `loc_sindhu_road_kamyaka` | not built (tile t_00_10): flat stand-in ground | 1 |
| `loc_banganga_ford` | not built (tile t_02_02): flat stand-in ground | 1 |
| `loc_trigarta_night_camp` | not built (tile t_00_06): flat stand-in ground | 1 |
| `loc_virata_ratha_shala` | not built (tile t_01_02): flat stand-in ground | 1 |
| `loc_west_gate` | not built (tile t_01_01): flat stand-in ground | 1 |
| `loc_matsya_ghosha_2` | not built (tile t_01_00): flat stand-in ground | 1 |
| `loc_virata_ashvashala` | not built (tile t_01_02): flat stand-in ground | 1 |
| `loc_shami_tree` | not built (tile t_02_02): flat stand-in ground | 1 |
| `loc_virata_arena` | not built (tile t_01_01): flat stand-in ground | 1 |
| `loc_virata_shmashana` | not built (tile t_01_02): flat stand-in ground | 1 |
| `loc_kichaka_house` | not built (tile t_01_02): flat stand-in ground | 1 |
| `foe:hired` | defeat hired: its foes stood 4749 m away; brought to 20 m from the player | 1 |
| `foe:traitor` | defeat traitor: its foes stood 4749 m away; brought to 20 m from the player | 1 |
| `loc_ferry_watchers_camp` | not built (tile t_06_07): flat stand-in ground | 1 |
| `loc_khandava_far_bank` | not built (tile t_06_08): flat stand-in ground | 1 |
| `foe:catch` | defeat catch: its foes stood 358 m away; brought to 20 m from the player | 1 |
| `loc_upaplavya_parade_ground` | not built (tile t_03_02): flat stand-in ground | 1 |
| `loc_matsya_border_stone` | not built (tile t_04_05): flat stand-in ground | 1 |
| `loc_kaurava_camp_ditch` | not built (tile t_04_12): flat stand-in ground | 1 |
| `loc_karna_krishna_halt` | not built (tile t_07_09): flat stand-in ground | 1 |
| `foe:reeds` | defeat reeds: its foes stood 572 m away; brought to 20 m from the player | 1 |
| `loc_west_road_relay` | not built (tile t_00_00): flat stand-in ground | 1 |
| `loc_krishna_house_door` | not built (tile t_19_08): flat stand-in ground | 1 |
| `loc_dwaraka_stables` | not built (tile t_18_08): flat stand-in ground | 1 |
| `loc_balarama_house_dwaraka` | not built (tile t_18_08): flat stand-in ground | 1 |
| `loc_shakuni_tent` | not built (tile t_04_12): flat stand-in ground | 1 |
| `foe:followers` | defeat followers: its foes stood 714 m away; brought to 20 m from the player | 1 |
| `foe:advance` | defeat advance: its foes stood 1265 m away; brought to 20 m from the player | 1 |
| `loc_kalinga_king_chariot` | not built (tile t_04_11): flat stand-in ground | 1 |
| `loc_garuda_right_wing_k` | not built (tile t_04_11): flat stand-in ground | 1 |
| `loc_garuda_right_wing_rear_k` | not built (tile t_04_12): flat stand-in ground | 1 |
| `loc_kshetra_river_path` | not built (tile t_02_11): flat stand-in ground | 1 |
| `foe:foot_guard` | defeat foot_guard: its foes stood 850 m away; brought to 20 m from the player | 1 |
| `loc_arrow_bed` | not built (tile t_03_11): flat stand-in ground | 1 |
| `foe:footmen` | defeat footmen: its foes stood 217 m away; brought to 20 m from the player | 1 |
| `foe:drivers` | defeat drivers: its foes stood 854 m away; brought to 20 m from the player | 1 |
| `foe:cover` | defeat cover: its foes stood 1519 m away; brought to 20 m from the player | 1 |
| `loc_field_arrow_carts_p` | not built (tile t_02_11): flat stand-in ground | 1 |
| `loc_road_hastina_kurukshetra_mid` | not built (tile t_07_11): flat stand-in ground | 1 |
| `loc_hunters_hut` | not built (tile t_04_13): flat stand-in ground | 1 |
| `loc_karna_arjuna_ground` | not built (tile t_03_11): flat stand-in ground | 1 |
| `loc_sunken_wheel_ground` | not built (tile t_03_11): flat stand-in ground | 1 |
| `loc_dhrishtadyumna_tent` | not built (tile t_02_11): flat stand-in ground | 1 |
| `loc_draupadeya_tents` | not built (tile t_02_11): flat stand-in ground | 1 |
| `loc_kurujangala_road_shrine` | not built (tile t_06_12): flat stand-in ground | 1 |
| `loc_duryodhana_practice_yard` | not built (tile t_04_12): flat stand-in ground | 1 |
| `loc_ganga_hermitage_ford` | not built (tile t_09_11): flat stand-in ground | 1 |
| `loc_vyasa_ganga_hermitage` | not built (tile t_09_12): flat stand-in ground | 1 |
| `foe:jackals` | defeat jackals: its foes stood 1199 m away; brought to 20 m from the player | 1 |
| `loc_karna_fall` | not built (tile t_03_11): flat stand-in ground | 1 |
| `loc_dwaraka_assembly` | not built (tile t_18_07): flat stand-in ground | 1 |
| `loc_dwaraka_sea_gate` | not built (tile t_18_08): flat stand-in ground | 1 |
| `loc_dwaraka_causeway` | not built (tile t_18_07): flat stand-in ground | 1 |
| `loc_west_road_five_rivers` | not built (tile t_00_11): flat stand-in ground | 1 |
| `loc_gangadvara_forest` | not built (tile t_11_14): flat stand-in ground | 1 |
| `loc_elders_hermitage` | not built (tile t_11_14): flat stand-in ground | 1 |
| `loc_vidura_tree` | not built (tile t_11_14): flat stand-in ground | 1 |
| `loc_gangadvara_ghat` | not built (tile t_10_15): flat stand-in ground | 1 |
| `loc_east_road_escort_camp` | not built (tile t_15_01): flat stand-in ground | 1 |
| `loc_manipura_river_ford` | not built (tile t_21_13): flat stand-in ground | 1 |
| `loc_manipura_gate` | not built (tile t_21_13): flat stand-in ground | 1 |
| `loc_manipura_field` | not built (tile t_21_13): flat stand-in ground | 1 |
| `loc_kurujangala_marsh` | not built (tile t_06_11): flat stand-in ground | 1 |
| `loc_kurujangala_horse_village` | not built (tile t_07_12): flat stand-in ground | 1 |
| `loc_trigarta_pass_road` | not built (tile t_02_15): flat stand-in ground | 1 |
| `foe:hold` | defeat hold: its foes stood 5832 m away; brought to 20 m from the player | 1 |
| `loc_sindhu_border_camp` | not built (tile t_21_00): flat stand-in ground | 1 |
| `loc_ganga_far_landing` | not built (tile t_10_09): flat stand-in ground | 1 |
| `loc_ganga_sandbar_hastina` | not built (tile t_09_08): flat stand-in ground | 1 |
| `loc_doab_grama_2` | not built (tile t_08_06): flat stand-in ground | 1 |
| `loc_doab_cobra_path` | not built (tile t_09_07): flat stand-in ground | 1 |
| `loc_nishada_village` | not built (tile t_11_12): flat stand-in ground | 1 |
| `foe:fists` | defeat fists: its foes stood 3036 m away; brought to 20 m from the player | 1 |
| `foe:robbers` | defeat robbers: its foes stood 1004 m away; brought to 20 m from the player | 1 |

</details>

<details><summary>People not built (stand-in body): 377</summary>

| | why | missions |
|---|---|---:|
| `o_kshema` | not built: stand-in body p_bhanu | 49 |
| `s_padati` | not built: stand-in body arjuna | 47 |
| `karna` | not built: stand-in body bhishma | 45 |
| `vidura` | not built: stand-in body arjuna | 34 |
| `krishna` | not built: stand-in body yudhishthira | 34 |
| `a_townsman` | not built: stand-in body duryodhana | 26 |
| `draupadi` | not built: stand-in body p_vasanti | 26 |
| `nakula` | not built: stand-in body kripa | 25 |
| `o_kanaka` | not built: stand-in body duryodhana | 25 |
| `dhritarashtra` | not built: stand-in body duryodhana | 21 |
| `kunti` | not built: stand-in body p_vasanti | 20 |
| `sahadeva` | not built: stand-in body arjuna | 20 |
| `o_sumukha` | not built: stand-in body yudhishthira | 20 |
| `s_palace_guard` | not built: stand-in body kripa | 20 |
| `o_bhadra` | not built: stand-in body kripa | 19 |
| `a_physician` | not built: stand-in body o_bahu | 16 |
| `shakuni` | not built: stand-in body duryodhana | 16 |
| `o_nila` | not built: stand-in body p_vasanti | 16 |
| `s_cavalry` | not built: stand-in body o_bahu | 15 |
| `s_karmara` | not built: stand-in body o_armoury_master | 14 |
| `gandhari` | not built: stand-in body p_vasanti | 14 |
| `a_cook` | not built: stand-in body bhima | 13 |
| `a_horse_trader` | not built: stand-in body drona | 13 |
| `ashvatthama` | not built: stand-in body o_bahu | 13 |
| `o_sharada` | not built: stand-in body p_vasanti | 13 |
| `s_ashvapala` | not built: stand-in body o_armoury_master | 13 |
| `duhshasana` | not built: stand-in body kripa | 11 |
| `s_archer` | not built: stand-in body arjuna | 11 |
| `o_suketu` | not built: stand-in body o_armoury_master | 11 |
| `a_priest` | not built: stand-in body o_armoury_master | 10 |
| `o_ashu` | not built: stand-in body arjuna | 10 |
| `s_sarathi` | not built: stand-in body kripa | 10 |
| `sanjaya` | not built: stand-in body o_armoury_master | 10 |
| `shalya` | not built: stand-in body yudhishthira | 9 |
| `a_widow` | not built: stand-in body p_vasanti | 9 |
| `horse_chariot` | not built: stand-in body drona | 8 |
| `a_townswoman` | not built: stand-in body p_vasanti | 8 |
| `s_queen_attendants` | not built: stand-in body p_vasanti | 8 |
| `a_farmer` | not built: stand-in body arjuna | 8 |
| `dhaumya` | not built: stand-in body bhishma | 8 |
| `s_old_chamberlain` | not built: stand-in body kripa | 8 |
| `kritavarma` | not built: stand-in body kripa | 8 |
| `s_rathin` | not built: stand-in body drona | 7 |
| `s_doorkeeper` | not built: stand-in body drona | 7 |
| `o_vishvaka` | not built: stand-in body bhishma | 7 |
| `o_shona` | not built: stand-in body p_vasanti | 7 |
| `virata` | not built: stand-in body duryodhana | 7 |
| `o_dridha` | not built: stand-in body drona | 7 |
| `s_navika` | not built: stand-in body o_bahu | 6 |
| `s_herald` | not built: stand-in body kripa | 6 |
| `o_gauri` | not built: stand-in body p_vasanti | 6 |
| `o_arena_master` | not built: stand-in body o_bahu | 6 |
| `s_attendant` | not built: stand-in body p_vasanti | 6 |
| `drupada` | not built: stand-in body arjuna | 6 |
| `a_rakshasa_clan` | not built: stand-in body bhishma | 6 |
| `dhrishtadyumna` | not built: stand-in body bhishma | 6 |
| `s_courier` | not built: stand-in body p_bhanu | 6 |
| `horse_riding` | not built: stand-in body duryodhana | 6 |
| `satyaki` | not built: stand-in body drona | 6 |
| `o_dyuman` | not built: stand-in body bhima | 5 |
| `o_krita` | not built: stand-in body p_bhanu | 5 |
| `khanaka` | not built: stand-in body arjuna | 5 |
| `a_nishada` | not built: stand-in body drona | 5 |
| `s_vassal_king` | not built: stand-in body o_bahu | 5 |
| `balarama` | not built: stand-in body duryodhana | 5 |
| `a_bandit` | not built: stand-in body kripa | 5 |
| `o_w_physician` | not built: stand-in body bhima | 5 |
| `s_mahout` | not built: stand-in body o_bahu | 5 |
| `s_gopa` | not built: stand-in body p_bhanu | 5 |
| `vyasa` | not built: stand-in body drona | 5 |
| `sudeshna` | not built: stand-in body p_vasanti | 5 |
| `uttara` | not built: stand-in body bhishma | 5 |
| `uttaraa` | not built: stand-in body p_vasanti | 5 |
| `daruka` | not built: stand-in body yudhishthira | 5 |
| `yuyutsu` | not built: stand-in body drona | 5 |
| `s_stretcher` | not built: stand-in body bhima | 5 |
| `s_takshan` | not built: stand-in body o_bahu | 4 |
| `adhiratha` | not built: stand-in body o_bahu | 4 |
| `s_spy` | not built: stand-in body drona | 4 |
| `purochana` | not built: stand-in body arjuna | 4 |
| `a_garland_seller` | not built: stand-in body p_vasanti | 4 |
| `a_naga` | not built: stand-in body p_bhanu | 4 |
| `s_malla` | not built: stand-in body duryodhana | 4 |
| `s_drummer` | not built: stand-in body drona | 4 |
| `cow` | not built: stand-in body p_bhanu | 4 |
| `bhagadatta` | not built: stand-in body duryodhana | 4 |
| `a_child` | not built: stand-in body o_bahu | 4 |
| `s_cart_driver` | not built: stand-in body o_armoury_master | 4 |
| `jayadratha` | not built: stand-in body o_armoury_master | 4 |
| `elephant_war` | not built: stand-in body kripa | 4 |
| `bhanumati` | not built: stand-in body p_vasanti | 4 |
| `s_hunter` | not built: stand-in body yudhishthira | 4 |
| `ekalavya` | not built: stand-in body kripa | 3 |
| `a_elder` | not built: stand-in body kripa | 3 |
| `a_drinker` | not built: stand-in body p_bhanu | 3 |
| `x_captive_king` | not in the roster: stand-in body duryodhana | 3 |
| `o_w_singing_suta` | not built: stand-in body p_bhanu | 3 |
| `a_merchant` | not built: stand-in body o_bahu | 3 |
| `x_abhira_elder` | not in the roster: stand-in body bhishma | 3 |
| `s_elephant_crew` | not built: stand-in body o_armoury_master | 3 |
| `o_sudatta` | not built: stand-in body bhima | 3 |
| `x_chedi_captain` | not in the roster: stand-in body duryodhana | 3 |
| `x_pandava_soldier` | not in the roster: stand-in body bhishma | 3 |
| `vikarna` | not built: stand-in body kripa | 3 |
| `jackal` | not built: stand-in body drona | 3 |
| `a_brahmin_student` | not built: stand-in body bhishma | 3 |
| `a_mendicant` | not built: stand-in body arjuna | 3 |
| `vrishasena` | not built: stand-in body o_bahu | 3 |
| `x_gopa_dhenuka` | not in the roster: stand-in body duryodhana | 3 |
| `o_matsya_chamberlain` | not built: stand-in body yudhishthira | 3 |
| `kichaka` | not built: stand-in body o_bahu | 3 |
| `s_minister` | not built: stand-in body p_bhanu | 3 |
| `shikhandi` | not built: stand-in body duryodhana | 3 |
| `s_camp_follower` | not built: stand-in body drona | 3 |
| `o_ashvajit` | not built: stand-in body yudhishthira | 3 |
| `x_head_boatman` | not in the roster: stand-in body bhima | 3 |
| `dog_hunting` | not built: stand-in body o_bahu | 2 |
| `chital` | not built: stand-in body bhishma | 2 |
| `a_porter` | not built: stand-in body yudhishthira | 2 |
| `kripi` | not built: stand-in body p_vasanti | 2 |
| `mugger` | not built: stand-in body p_bhanu | 2 |
| `x_cutpurse` | not in the roster: stand-in body yudhishthira | 2 |
| `x_dice_cheat` | not in the roster: stand-in body o_bahu | 2 |
| `satyajit` | not built: stand-in body p_bhanu | 2 |
| `x_vidura_boatman` | not in the roster: stand-in body arjuna | 2 |
| `o_dirghabahu` | not built: stand-in body bhishma | 2 |
| `s_potter` | not built: stand-in body o_bahu | 2 |
| `x_gandhara_groom` | not in the roster: stand-in body bhima | 2 |
| `maya` | not built: stand-in body yudhishthira | 2 |
| `x_gate_servant` | not in the roster: stand-in body o_bahu | 2 |
| `sahadeva_magadha` | not built: stand-in body p_bhanu | 2 |
| `a_washer` | not built: stand-in body kripa | 2 |
| `a_abhira` | not built: stand-in body p_bhanu | 2 |
| `o_w_horse_trader` | not built: stand-in body kripa | 2 |
| `x_kamboja_groom` | not in the roster: stand-in body bhishma | 2 |
| `shishupala` | not built: stand-in body kripa | 2 |
| `x_chedi_lady` | not in the roster: stand-in body p_vasanti | 2 |
| `x_pratikamin` | not in the roster: stand-in body bhishma | 2 |
| `kirmira` | not built: stand-in body arjuna | 2 |
| `c_kaurava_brother` | not built: stand-in body yudhishthira | 2 |
| `a_gandharva` | not built: stand-in body drona | 2 |
| `x_gandharva_captain` | not in the roster: stand-in body bhima | 2 |
| `s_samshaptaka` | not built: stand-in body yudhishthira | 2 |
| `susharma` | not built: stand-in body drona | 2 |
| `x_hired_ferryhand` | not in the roster: stand-in body duryodhana | 2 |
| `x_hired_leader` | not in the roster: stand-in body duryodhana | 2 |
| `x_rider_suvarna` | not in the roster: stand-in body bhima | 2 |
| `x_vrikasthala_headman` | not in the roster: stand-in body kripa | 2 |
| `x_kanaka_watcher` | not in the roster: stand-in body bhishma | 2 |
| `x_relay_keeper` | not in the roster: stand-in body o_armoury_master | 2 |
| `x_dasyu` | not in the roster: stand-in body duryodhana | 2 |
| `x_dasyu_chief` | not in the roster: stand-in body arjuna | 2 |
| `uluka` | not built: stand-in body kripa | 2 |
| `iravan` | not built: stand-in body p_bhanu | 2 |
| `alambusha` | not built: stand-in body bhima | 2 |
| `x_enemy_searcher` | not in the roster: stand-in body arjuna | 2 |
| `ghatotkacha` | not built: stand-in body duryodhana | 2 |
| `shveta` | not built: stand-in body duryodhana | 2 |
| `abhimanyu` | not built: stand-in body bhima | 2 |
| `x_kaurava_jeerer` | not in the roster: stand-in body bhima | 2 |
| `elephant_supratika` | not built: stand-in body drona | 2 |
| `subhadra` | not built: stand-in body p_vasanti | 2 |
| `horse_ashvamedha` | not built: stand-in body o_bahu | 2 |
| `a_pilgrim` | not built: stand-in body drona | 2 |
| `wolf` | not built: stand-in body bhima | 2 |
| `x_young_suta` | not in the roster: stand-in body o_armoury_master | 2 |
| `x_iron_thief` | not in the roster: stand-in body drona | 1 |
| `x_iron_runner` | not in the roster: stand-in body drona | 1 |
| `a_bather` | not built: stand-in body bhima | 1 |
| `x_brawler` | not in the roster: stand-in body yudhishthira | 1 |
| `a_dice_player` | not built: stand-in body bhishma | 1 |
| `x_wheelwright` | not in the roster: stand-in body bhishma | 1 |
| `x_stable_master` | not in the roster: stand-in body o_armoury_master | 1 |
| `x_pin_groom` | not in the roster: stand-in body bhishma | 1 |
| `x_reed_fisher` | not in the roster: stand-in body p_bhanu | 1 |
| `x_lac_seller` | not in the roster: stand-in body p_vasanti | 1 |
| `x_lac_buyer` | not in the roster: stand-in body p_bhanu | 1 |
| `x_store_keeper` | not in the roster: stand-in body bhishma | 1 |
| `ekachakra_brahmin` | not built: stand-in body o_armoury_master | 1 |
| `baka` | not built: stand-in body arjuna | 1 |
| `x_market_headman` | not in the roster: stand-in body drona | 1 |
| `x_flower_girl` | not in the roster: stand-in body p_vasanti | 1 |
| `x_fodder_seller` | not in the roster: stand-in body duryodhana | 1 |
| `x_kosala_groom` | not in the roster: stand-in body duryodhana | 1 |
| `a_bard` | not built: stand-in body bhishma | 1 |
| `model market_gossip` | no roster id: stand-in body o_bahu | 1 |
| `dog_village` | not built: stand-in body bhishma | 1 |
| `x_townswoman` | not in the roster: stand-in body p_vasanti | 1 |
| `jarasandha` | not built: stand-in body p_bhanu | 1 |
| `x_old_jailer` | not in the roster: stand-in body drona | 1 |
| `x_leopard` | not in the roster: stand-in body yudhishthira | 1 |
| `x_lute_mender` | not in the roster: stand-in body o_armoury_master | 1 |
| `x_young_elephant` | not in the roster: stand-in body p_bhanu | 1 |
| `x_wounded_mahout` | not in the roster: stand-in body bhima | 1 |
| `x_horse_boy` | not in the roster: stand-in body bhishma | 1 |
| `x_relay_master` | not in the roster: stand-in body p_bhanu | 1 |
| `gharial` | not built: stand-in body o_bahu | 1 |
| `x_robber_chief` | not in the roster: stand-in body p_bhanu | 1 |
| `x_trigarta_guard` | not in the roster: stand-in body o_armoury_master | 1 |
| `x_trigarta_lord` | not in the roster: stand-in body duryodhana | 1 |
| `x_trigarta_youth` | not in the roster: stand-in body o_armoury_master | 1 |
| `pony_hill` | not built: stand-in body bhima | 1 |
| `elephant_work` | not built: stand-in body duryodhana | 1 |
| `model brawler` | no roster id: stand-in body bhishma | 1 |
| `x_ip_gate_guard` | not in the roster: stand-in body bhima | 1 |
| `x_tribute_bearer` | not in the roster: stand-in body drona | 1 |
| `x_gate_cutpurse` | not in the roster: stand-in body yudhishthira | 1 |
| `dhrishtaketu` | not built: stand-in body drona | 1 |
| `x_hothead` | not in the roster: stand-in body o_bahu | 1 |
| `x_chedi_groom` | not in the roster: stand-in body p_bhanu | 1 |
| `x_head_cook` | not in the roster: stand-in body yudhishthira | 1 |
| `x_cook_son` | not in the roster: stand-in body drona | 1 |
| `x_storekeeper` | not in the roster: stand-in body kripa | 1 |
| `s_tax_collector` | not built: stand-in body duryodhana | 1 |
| `x_weaver` | not in the roster: stand-in body duryodhana | 1 |
| `x_hall_steward` | not in the roster: stand-in body arjuna | 1 |
| `x_young_courier` | not in the roster: stand-in body o_armoury_master | 1 |
| `donkey` | not built: stand-in body bhima | 1 |
| `crow` | not built: stand-in body o_armoury_master | 1 |
| `x_fire_priest` | not in the roster: stand-in body p_bhanu | 1 |
| `x_master_carpenter` | not in the roster: stand-in body o_bahu | 1 |
| `x_kaurava_retainer_balcony` | not in the roster: stand-in body kripa | 1 |
| `x_angry_potter` | not in the roster: stand-in body duryodhana | 1 |
| `x_ford_spearman` | not in the roster: stand-in body kripa | 1 |
| `x_ford_chief` | not in the roster: stand-in body o_bahu | 1 |
| `x_pandava_rear_guard` | not in the roster: stand-in body o_armoury_master | 1 |
| `x_hungry_brahmin_boy` | not in the roster: stand-in body duryodhana | 1 |
| `x_fleeing_clansman` | not in the roster: stand-in body p_bhanu | 1 |
| `indra_brahmin` | not built: stand-in body kripa | 1 |
| `radha` | not built: stand-in body p_vasanti | 1 |
| `x_old_kuru_minister` | not in the roster: stand-in body kripa | 1 |
| `x_lake_runner` | not in the roster: stand-in body duryodhana | 1 |
| `chitrasena` | not built: stand-in body bhima | 1 |
| `x_master_goldsmith` | not in the roster: stand-in body duryodhana | 1 |
| `x_goldsmith_boy` | not in the roster: stand-in body arjuna | 1 |
| `s_goldsmith` | not built: stand-in body duryodhana | 1 |
| `x_gold_buyer` | not in the roster: stand-in body o_armoury_master | 1 |
| `x_gandhara_guard` | not in the roster: stand-in body arjuna | 1 |
| `x_dhatreyika` | not in the roster: stand-in body p_vasanti | 1 |
| `x_queens_attendant` | not in the roster: stand-in body p_vasanti | 1 |
| `shatanika` | not built: stand-in body kripa | 1 |
| `x_wheelwright_tvashta` | not in the roster: stand-in body duryodhana | 1 |
| `x_gopala_wrestler` | not in the roster: stand-in body kripa | 1 |
| `x_stablemaster_kalaka` | not in the roster: stand-in body drona | 1 |
| `jimuta` | not built: stand-in body yudhishthira | 1 |
| `x_kuru_horse_trader` | not in the roster: stand-in body arjuna | 1 |
| `x_cloth_merchants_wife` | not in the roster: stand-in body p_vasanti | 1 |
| `x_old_guard_danda` | not in the roster: stand-in body duryodhana | 1 |
| `x_kichaka_kinsman` | not in the roster: stand-in body arjuna | 1 |
| `x_matsya_cowherd` | not in the roster: stand-in body arjuna | 1 |
| `x_kuru_stranger` | not in the roster: stand-in body o_armoury_master | 1 |
| `x_kichaka_retainer` | not in the roster: stand-in body drona | 1 |
| `x_firesetter` | not in the roster: stand-in body o_bahu | 1 |
| `x_nishada_boatman` | not in the roster: stand-in body bhima | 1 |
| `x_rider_bhadrasena` | not in the roster: stand-in body o_armoury_master | 1 |
| `x_ashu_rider` | not in the roster: stand-in body duryodhana | 1 |
| `x_angry_soldier` | not in the roster: stand-in body o_armoury_master | 1 |
| `x_pandava_rider` | not in the roster: stand-in body bhishma | 1 |
| `x_matsya_water_carrier` | not in the roster: stand-in body bhishma | 1 |
| `x_panchala_water_carrier` | not in the roster: stand-in body bhima | 1 |
| `x_kaurava_counter` | not in the roster: stand-in body p_bhanu | 1 |
| `x_ferryman_ip` | not in the roster: stand-in body p_bhanu | 1 |
| `x_ip_townsfolk` | not in the roster: stand-in body drona | 1 |
| `s_narayani` | not built: stand-in body o_armoury_master | 1 |
| `x_pandava_driver` | not in the roster: stand-in body duryodhana | 1 |
| `x_weaver_woman` | not in the roster: stand-in body p_vasanti | 1 |
| `x_cloth_snatcher` | not in the roster: stand-in body bhima | 1 |
| `x_cart_master` | not in the roster: stand-in body drona | 1 |
| `x_gaja_of_gandhara` | not in the roster: stand-in body bhishma | 1 |
| `x_hothead_spearman` | not in the roster: stand-in body kripa | 1 |
| `x_arrow_surgeon` | not in the roster: stand-in body drona | 1 |
| `x_prince_steward` | not in the roster: stand-in body duryodhana | 1 |
| `x_field_looter` | not in the roster: stand-in body bhishma | 1 |
| `x_wounded_pandava` | not in the roster: stand-in body duryodhana | 1 |
| `x_kalinga_rathin` | not in the roster: stand-in body arjuna | 1 |
| `shrutayu_kalinga` | not built: stand-in body duryodhana | 1 |
| `x_young_deserter` | not in the roster: stand-in body kripa | 1 |
| `x_kaurava_runner_k` | not in the roster: stand-in body duryodhana | 1 |
| `x_panchala_driver` | not in the roster: stand-in body bhima | 1 |
| `x_runner_kuru` | not in the roster: stand-in body p_bhanu | 1 |
| `x_sumitra` | not in the roster: stand-in body bhima | 1 |
| `x_pinned_padati` | not in the roster: stand-in body p_bhanu | 1 |
| `x_pragjyotisha_boy` | not in the roster: stand-in body duryodhana | 1 |
| `x_horse_vaidya` | not in the roster: stand-in body duryodhana | 1 |
| `x_camp_groom` | not in the roster: stand-in body o_armoury_master | 1 |
| `x_kaurava_lookout` | not in the roster: stand-in body bhima | 1 |
| `x_madra_guard` | not in the roster: stand-in body drona | 1 |
| `x_curious_soldier` | not in the roster: stand-in body yudhishthira | 1 |
| `x_wounded_runner` | not in the roster: stand-in body drona | 1 |
| `x_camp_guard_k` | not in the roster: stand-in body drona | 1 |
| `x_hunter_chief` | not in the roster: stand-in body arjuna | 1 |
| `x_pandava_looter` | not in the roster: stand-in body drona | 1 |
| `x_young_widow` | not in the roster: stand-in body p_vasanti | 1 |
| `x_gate_watchman` | not in the roster: stand-in body kripa | 1 |
| `x_dd_charioteer` | not in the roster: stand-in body kripa | 1 |
| `x_kaurava_prisoner` | not in the roster: stand-in body p_bhanu | 1 |
| `x_unknown_widow` | not in the roster: stand-in body p_vasanti | 1 |
| `x_conch_blower` | not in the roster: stand-in body drona | 1 |
| `ox_draught` | not built: stand-in body o_armoury_master | 1 |
| `horse_krishna` | not built: stand-in body o_bahu | 1 |
| `x_west_gatekeeper` | not in the roster: stand-in body drona | 1 |
| `x_ford_headman` | not in the roster: stand-in body bhishma | 1 |
| `x_panchala_groom` | not in the roster: stand-in body kripa | 1 |
| `vulture` | not built: stand-in body arjuna | 1 |
| `x_field_widow_looter` | not in the roster: stand-in body p_vasanti | 1 |
| `x_karna_widow` | not in the roster: stand-in body p_vasanti | 1 |
| `vasudeva_elder` | not built: stand-in body drona | 1 |
| `rukmini` | not built: stand-in body p_vasanti | 1 |
| `dog_dharma` | not built: stand-in body drona | 1 |
| `parikshit` | not built: stand-in body arjuna | 1 |
| `x_old_treasurer` | not in the roster: stand-in body bhima | 1 |
| `x_gift_steward` | not in the roster: stand-in body kripa | 1 |
| `x_vrishaketu` | not in the roster: stand-in body arjuna | 1 |
| `babhruvahana` | not built: stand-in body p_bhanu | 1 |
| `ulupi` | not built: stand-in body p_vasanti | 1 |
| `chitrangada` | not built: stand-in body p_vasanti | 1 |
| `x_hall_bard` | not in the roster: stand-in body drona | 1 |
| `x_road_widow` | not in the roster: stand-in body p_vasanti | 1 |
| `a_ascetic` | not built: stand-in body kripa | 1 |
| `x_barley_headman` | not in the roster: stand-in body p_bhanu | 1 |
| `x_trigarta_prince` | not in the roster: stand-in body arjuna | 1 |
| `x_sindhu_rider` | not in the roster: stand-in body p_bhanu | 1 |
| `duhshala` | not built: stand-in body p_vasanti | 1 |
| `x_sindhu_grandson` | not in the roster: stand-in body o_armoury_master | 1 |
| `x_herd_chief_vatsa` | not in the roster: stand-in body o_bahu | 1 |
| `a_water_carrier` | not built: stand-in body o_bahu | 1 |
| `s_shepherd` | not built: stand-in body arjuna | 1 |
| `x_ghosha_chief` | not in the roster: stand-in body arjuna | 1 |
| `x_atithi_pilgrim` | not in the roster: stand-in body p_bhanu | 1 |
| `x_goshtha_headman` | not in the roster: stand-in body yudhishthira | 1 |
| `x_cattle_thief` | not in the roster: stand-in body bhishma | 1 |
| `x_young_trader` | not in the roster: stand-in body drona | 1 |
| `x_mourning_son` | not in the roster: stand-in body o_armoury_master | 1 |
| `x_stable_boy` | not in the roster: stand-in body arjuna | 1 |
| `x_bay_mare` | not in the roster: stand-in body o_armoury_master | 1 |
| `x_lost_boy` | not in the roster: stand-in body bhima | 1 |
| `x_bathing_mother` | not in the roster: stand-in body p_vasanti | 1 |
| `x_well_woman` | not in the roster: stand-in body p_vasanti | 1 |
| `x_pot_thief` | not in the roster: stand-in body duryodhana | 1 |
| `a_milk_seller` | not built: stand-in body p_vasanti | 1 |
| `bull` | not built: stand-in body arjuna | 1 |
| `x_sura_seller` | not in the roster: stand-in body kripa | 1 |
| `x_drunk_carter` | not in the roster: stand-in body arjuna | 1 |
| `x_drunk_porter` | not in the roster: stand-in body o_bahu | 1 |
| `x_wounded_courier` | not in the roster: stand-in body bhishma | 1 |
| `x_station_keeper` | not in the roster: stand-in body yudhishthira | 1 |
| `x_tale_revati_wife` | not in the roster: stand-in body p_vasanti | 1 |
| `x_tale_dhruva_woodcutter` | not in the roster: stand-in body bhishma | 1 |
| `x_tale_priest` | not in the roster: stand-in body arjuna | 1 |
| `x_tale_boatman` | not in the roster: stand-in body drona | 1 |
| `x_tale_malini_mother` | not in the roster: stand-in body p_vasanti | 1 |
| `x_tale_milk_woman` | not in the roster: stand-in body p_vasanti | 1 |
| `x_tale_merchant_son` | not in the roster: stand-in body p_bhanu | 1 |
| `x_tale_madhavi_wife` | not in the roster: stand-in body p_vasanti | 1 |
| `x_tale_dicer` | not in the roster: stand-in body duryodhana | 1 |
| `x_tale_vasuka_groom` | not in the roster: stand-in body o_bahu | 1 |
| `o_w_ascetic` | not built: stand-in body yudhishthira | 1 |
| `cobra` | not built: stand-in body p_bhanu | 1 |
| `o_w_gambler` | not built: stand-in body o_bahu | 1 |
| `x_dhanaka_winner` | not in the roster: stand-in body duryodhana | 1 |
| `x_kitava_wife` | not in the roster: stand-in body p_vasanti | 1 |
| `x_panchala_charioteer` | not in the roster: stand-in body o_bahu | 1 |
| `x_pushkala` | not in the roster: stand-in body yudhishthira | 1 |
| `x_ferry_boy` | not in the roster: stand-in body kripa | 1 |
| `x_pyre_robber` | not in the roster: stand-in body bhima | 1 |
| `x_ghat_neighbours` | not in the roster: stand-in body kripa | 1 |
| `x_ferryman` | not in the roster: stand-in body arjuna | 1 |
| `o_w_nishada_boy` | not built: stand-in body duryodhana | 1 |
| `x_dhruvaka` | not in the roster: stand-in body o_armoury_master | 1 |
| `sloth_bear` | not built: stand-in body p_bhanu | 1 |
| `x_porter_nanda` | not in the roster: stand-in body kripa | 1 |
| `x_sura_keeper` | not in the roster: stand-in body bhishma | 1 |
| `x_nagadatta` | not in the roster: stand-in body drona | 1 |
| `x_shmashana_keeper` | not in the roster: stand-in body o_bahu | 1 |
| `x_potters_mourners` | not in the roster: stand-in body drona | 1 |
| `x_kumbhaka` | not in the roster: stand-in body o_armoury_master | 1 |
| `x_kumbhaka_boy` | not in the roster: stand-in body kripa | 1 |

</details>

<details><summary>Props without a model (a box): 186</summary>

| | why | missions |
|---|---|---:|
| `horse_riding_bay` | no model in the preview: a box | 10 |
| `litter_with_great_mace` | no model in the preview: a box | 4 |
| `ox_cart_column_x6` | no model in the preview: a box | 4 |
| `rope_barrier_posts` | no model in the preview: a box | 3 |
| `standard_kuru` | no model in the preview: a box | 3 |
| `reed_bundle_x6` | no model in the preview: a box | 3 |
| `tent_pole_group_6` | no model in the preview: a box | 3 |
| `campfire_small` | no model in the preview: a box | 3 |
| `suta_wounded` | no model in the preview: a box | 3 |
| `field_stone_group_12` | no model in the preview: a box | 2 |
| `thorn_bush_group_4` | no model in the preview: a box | 2 |
| `sal_post_tall` | no model in the preview: a box | 2 |
| `fodder_bundles` | no model in the preview: a box | 2 |
| `spade_iron_x3` | no model in the preview: a box | 2 |
| `pot_rice_x6` | no model in the preview: a box | 2 |
| `garland_baskets` | no model in the preview: a box | 2 |
| `earth_basket_pile` | no model in the preview: a box | 2 |
| `dugout_boats_3` | no model in the preview: a box | 2 |
| `gate_markers_4` | no model in the preview: a box | 2 |
| `horse_string_x6` | no model in the preview: a box | 2 |
| `campfire_large` | no model in the preview: a box | 2 |
| `drying_line_white_cloth` | no model in the preview: a box | 2 |
| `sal_beam_fallen` | no model in the preview: a box | 2 |
| `salve_pot` | no model in the preview: a box | 2 |
| `ford_stake_line` | no model in the preview: a box | 2 |
| `bed_of_arrows` | no model in the preview: a box | 2 |
| `chakravyuha_rings` | no model in the preview: a box | 2 |
| `broken_chariot_wheel_gold` | no model in the preview: a box | 2 |
| `oath_fire_group_6` | no model in the preview: a box | 2 |
| `chariot_wheel_sunk` | no model in the preview: a box | 2 |
| `drain_choked_with_earth` | no model in the preview: a box | 2 |
| `ferry_boat_small` | no model in the preview: a box | 2 |
| `net_post_group_3` | no model in the preview: a box | 1 |
| `clay_figure_drona` | no model in the preview: a box | 1 |
| `neem_tree_group` | no model in the preview: a box | 1 |
| `river_boat_cargo` | no model in the preview: a box | 1 |
| `fire_altar_square` | no model in the preview: a box | 1 |
| `log_raft` | no model in the preview: a box | 1 |
| `kamandalu_floating` | no model in the preview: a box | 1 |
| `gold_jar_grain_garlands` | no model in the preview: a box | 1 |
| `torch_bearers_line` | no model in the preview: a box | 1 |
| `axle_pin_pair` | no model in the preview: a box | 1 |
| `axle_pin` | no model in the preview: a box | 1 |
| `harness_parts_4` | no model in the preview: a box | 1 |
| `vibhitaka_nut_heap` | no model in the preview: a box | 1 |
| `ox_cart_grain_x3` | no model in the preview: a box | 1 |
| `ox_cart_household_x2` | no model in the preview: a box | 1 |
| `spare_wheel` | no model in the preview: a box | 1 |
| `linchpin_bundle` | no model in the preview: a box | 1 |
| `basket_earth_full_x8` | no model in the preview: a box | 1 |
| `group_pandavas_kunti` | no model in the preview: a box | 1 |
| `water_jar_x3` | no model in the preview: a box | 1 |
| `ox_cart_royal_x3` | no model in the preview: a box | 1 |
| `basket_earth_x2` | no model in the preview: a box | 1 |
| `boat_sail_small` | no model in the preview: a box | 1 |
| `mule_car_closed` | no model in the preview: a box | 1 |
| `jar_sealed_x6` | no model in the preview: a box | 1 |
| `market_stall_empty` | no model in the preview: a box | 1 |
| `clue_marker_group_3` | no model in the preview: a box | 1 |
| `buffalo_x2` | no model in the preview: a box | 1 |
| `flower_baskets` | no model in the preview: a box | 1 |
| `yantra_target_copy` | no model in the preview: a box | 1 |
| `royal_seat_kosala` | no model in the preview: a box | 1 |
| `ferry_raft_large` | no model in the preview: a box | 1 |
| `royal_tent_kosala` | no model in the preview: a box | 1 |
| `gossip_group_market` | no model in the preview: a box | 1 |
| `mud_wall_low` | no model in the preview: a box | 1 |
| `thatch_eaves_dark` | no model in the preview: a box | 1 |
| `settler_cart_column_4` | no model in the preview: a box | 1 |
| `boundary_peg_set_8` | no model in the preview: a box | 1 |
| `brush_stretch_8` | no model in the preview: a box | 1 |
| `barley_fields_edge` | no model in the preview: a box | 1 |
| `escort_group_2` | no model in the preview: a box | 1 |
| `fish_net_x3` | no model in the preview: a box | 1 |
| `look_point` | no model in the preview: a box | 1 |
| `hall_pillar` | no model in the preview: a box | 1 |
| `horse_gandhara_saddled` | no model in the preview: a box | 1 |
| `naga_family_groups_4` | no model in the preview: a box | 1 |
| `goat_pen_pair` | no model in the preview: a box | 1 |
| `fire_front_west` | no model in the preview: a box | 1 |
| `bronze_key_ring` | no model in the preview: a box | 1 |
| `cell_door_x6` | no model in the preview: a box | 1 |
| `cairn_spot_x5` | no model in the preview: a box | 1 |
| `neem_branch_low_x3` | no model in the preview: a box | 1 |
| `lute` | no model in the preview: a box | 1 |
| `riding_horse_x2` | no model in the preview: a box | 1 |
| `dressed_stone_block_x6` | no model in the preview: a box | 1 |
| `salt_cake_stack_x4` | no model in the preview: a box | 1 |
| `well_silted` | no model in the preview: a box | 1 |
| `water_jar_x6` | no model in the preview: a box | 1 |
| `calf_scattered_x5` | no model in the preview: a box | 1 |
| `ghee_jar_x10` | no model in the preview: a box | 1 |
| `tribute_chest_x5` | no model in the preview: a box | 1 |
| `gourd_targets_x5` | no model in the preview: a box | 1 |
| `ox_cart_column_x6_garlanded` | no model in the preview: a box | 1 |
| `ox_cart_wheel_off` | no model in the preview: a box | 1 |
| `barley_sack_x8` | no model in the preview: a box | 1 |
| `campfire_column` | no model in the preview: a box | 1 |
| `hill_fort_gate_open` | no model in the preview: a box | 1 |
| `food_baskets` | no model in the preview: a box | 1 |
| `carpet_rolls` | no model in the preview: a box | 1 |
| `war_kit_bundle` | no model in the preview: a box | 1 |
| `deadwood_pile_x6` | no model in the preview: a box | 1 |
| `cart_torch_x3` | no model in the preview: a box | 1 |
| `pilgrim_group_x3` | no model in the preview: a box | 1 |
| `tack_set_x3` | no model in the preview: a box | 1 |
| `cattle_herd_x4` | no model in the preview: a box | 1 |
| `rope_bonds_x6` | no model in the preview: a box | 1 |
| `goldsmith_scales` | no model in the preview: a box | 1 |
| `plough_gold` | no model in the preview: a box | 1 |
| `goad_on_peg_x3` | no model in the preview: a box | 1 |
| `trail_sign_x2` | no model in the preview: a box | 1 |
| `thorn_pen` | no model in the preview: a box | 1 |
| `chariot_war_x6_dusty` | no model in the preview: a box | 1 |
| `oil_press_shop` | no model in the preview: a box | 1 |
| `wheel_spare_x2` | no model in the preview: a box | 1 |
| `drum_cattle_x5` | no model in the preview: a box | 1 |
| `conch_on_altar` | no model in the preview: a box | 1 |
| `bend_marker_x3` | no model in the preview: a box | 1 |
| `sura_jar` | no model in the preview: a box | 1 |
| `gate_bar_heavy` | no model in the preview: a box | 1 |
| `garland_post_x6` | no model in the preview: a box | 1 |
| `dice_board_gold` | no model in the preview: a box | 1 |
| `herd_group_x4` | no model in the preview: a box | 1 |
| `weapons_wrapped_bundle` | no model in the preview: a box | 1 |
| `lamp_post_x4` | no model in the preview: a box | 1 |
| `bier_torch_procession` | no model in the preview: a box | 1 |
| `rope_bonds_x1` | no model in the preview: a box | 1 |
| `herb_bunches` | no model in the preview: a box | 1 |
| `water_jars_hot` | no model in the preview: a box | 1 |
| `horse_dead` | no model in the preview: a box | 1 |
| `girls_group_x6` | no model in the preview: a box | 1 |
| `oil_lamp` | no model in the preview: a box | 1 |
| `cloth_bolts` | no model in the preview: a box | 1 |
| `store_shelf_jars` | no model in the preview: a box | 1 |
| `body_on_bier_banner` | no model in the preview: a box | 1 |
| `clay_lamps_with_oil` | no model in the preview: a box | 1 |
| `honey_jar` | no model in the preview: a box | 1 |
| `funeral_pyre_royal` | no model in the preview: a box | 1 |
| `broken_chariot_group_8` | no model in the preview: a box | 1 |
| `wounded_soldier_group_4` | no model in the preview: a box | 1 |
| `torch_ring_tent` | no model in the preview: a box | 1 |
| `fire_pot_group_4` | no model in the preview: a box | 1 |
| `torch_bundle_pile` | no model in the preview: a box | 1 |
| `clay_lamp_group_4` | no model in the preview: a box | 1 |
| `oil_jar` | no model in the preview: a box | 1 |
| `harness_marker_x4` | no model in the preview: a box | 1 |
| `bow_vijaya` | no model in the preview: a box | 1 |
| `rice_sacks` | no model in the preview: a box | 1 |
| `tent_fire_x4` | no model in the preview: a box | 1 |
| `camp_fire_three_places` | no model in the preview: a box | 1 |
| `ghee_and_sandalwood` | no model in the preview: a box | 1 |
| `sharpened_stakes_bundle` | no model in the preview: a box | 1 |
| `iron_statue_bhima` | no model in the preview: a box | 1 |
| `clay_lamps_x6` | no model in the preview: a box | 1 |
| `ashvatthama_jewel` | no model in the preview: a box | 1 |
| `lake_clear_spot` | no model in the preview: a box | 1 |
| `owl_and_crows_roost` | no model in the preview: a box | 1 |
| `field_dead_covered_x5` | no model in the preview: a box | 1 |
| `broken_chariot_wood_x6` | no model in the preview: a box | 1 |
| `pyre_empty` | no model in the preview: a box | 1 |
| `caravan_carts_x40` | no model in the preview: a box | 1 |
| `forest_fruit_x8` | no model in the preview: a box | 1 |
| `forest_fire_front` | no model in the preview: a box | 1 |
| `gift_bundle_cloth_gold` | no model in the preview: a box | 1 |
| `kusha_bundles` | no model in the preview: a box | 1 |
| `listeners_mats_x5` | no model in the preview: a box | 1 |
| `bier_silk_garlands` | no model in the preview: a box | 1 |
| `straw_target_x5` | no model in the preview: a box | 1 |
| `gourd_on_rope` | no model in the preview: a box | 1 |
| `wooden_bird_target` | no model in the preview: a box | 1 |
| `cow_herd_x12` | no model in the preview: a box | 1 |
| `cow_x2` | no model in the preview: a box | 1 |
| `goat_x4` | no model in the preview: a box | 1 |
| `horse_riding` | no model in the preview: a box | 1 |
| `calf` | no model in the preview: a box | 1 |
| `cow` | no model in the preview: a box | 1 |
| `firewood_bundle` | no model in the preview: a box | 1 |
| `cow_x3` | no model in the preview: a box | 1 |
| `horse_riding_x6_halters` | no model in the preview: a box | 1 |
| `gourd_target_x3` | no model in the preview: a box | 1 |
| `chital_buck` | no model in the preview: a box | 1 |
| `dog_hunting_x2` | no model in the preview: a box | 1 |
| `harness_parts_3` | no model in the preview: a box | 1 |
| `lute_seven_string` | no model in the preview: a box | 1 |
| `cobra_black` | no model in the preview: a box | 1 |

</details>

<details><summary>Preview systems that stand in for the game's: 49</summary>

| | why | missions |
|---|---|---:|
| `vehicle` | no driving or riding: drive_chariot puts the player on the vehicle, which moves with him | 41 |
| `race` | race: the rivals are timed (route length / their speed), the player wins by reaching each mark of the route first | 22 |
| `minigame:wheel_fitting` | minigame wheel_fitting: preview timing stand-in (stop the marker in the zone, best of 3) | 13 |
| `minigame:tracking` | minigame tracking: preview timing stand-in (stop the marker in the zone, best of 3) | 10 |
| `minigame:wrestling` | minigame wrestling: preview timing stand-in (stop the marker in the zone, best of 3) | 7 |
| `switch` | hero switch: only the hero id changes (the body stays the same) | 4 |
| `minigame:dice` | minigame dice: preview timing stand-in (stop the marker in the zone, best of 3) | 2 |
| `targets:shoot` | hit_targets shoot: 'obj_turning_target' is shot as straw butts 25 m in front of the player | 2 |
| `minigame:chariot_race` | minigame chariot_race: preview timing stand-in (stop the marker in the zone, best of 3) | 2 |
| `targets:shot` | hit_targets shot: 'undefined' is shot as straw butts 15 m in front of the player | 2 |
| `collect:arm` | collect arm: 'item_shield_hide' is not a spawned thing and has no place: pickups put next to the player | 2 |
| `deliver:runs` | deliver runs: item_arrow_bundles_6 is picked up at loc_field_arrow_carts_k (preview pickup) | 2 |
| `collect:pick_neem` | collect pick_neem: 'item_neem_leaves' is not a spawned thing and has no place: pickups put next to the player | 1 |
| `collect:load_bars` | collect load_bars: 'item_iron_bar' is not a spawned thing and has no place: pickups put next to the player | 1 |
| `minigame:forge` | minigame forge: preview timing stand-in (stop the marker in the zone, best of 3) | 1 |
| `collect:grab_ropes` | collect grab_ropes: 'obj_pole_rope' is not a spawned thing and has no place: pickups put next to the player | 1 |
| `missing:straw_targets` | hit_targets: 'straw_targets' was never spawned by the mission | 1 |
| `collect:load_things` | collect load_things: 'item_consecration_things' is not a spawned thing and has no place: pickups put next to the player | 1 |
| `collect:take_pin` | collect take_pin: 'item_axle_pin' is not a spawned thing and has no place: pickups put next to the player | 1 |
| `missing:obj_levy_line` | defend: 'obj_levy_line' was never spawned by the mission | 1 |
| `minigame:lift_heavy` | minigame lift_heavy: preview timing stand-in (stop the marker in the zone, best of 3) | 1 |
| `group:obj_market_gossips` | talk_to listen: group 'obj_market_gossips' is the world's (not spawned by the mission): 3 stand-in people for 3 | 1 |
| `collect:learn_places` | collect learn_places: 'obj_city_sights' is not a spawned thing and has no place: pickups put next to the player | 1 |
| `collect:learn_paths` | collect learn_paths: 'obj_goat_paths' is not a spawned thing and has no place: pickups put next to the player | 1 |
| `lead:turn_elephant` | follow turn_elephant: npc_s_mahout has no pace in the data; the preview leads it at 5.8 m/s to beat the stage timer | 1 |
| `recite:recite_tally` | recite recite_tally: no words in the file (params.words / message_text / message_flag): placeholder words | 1 |
| `group:obj_brawlers` | defeat stop_brawl: group 'obj_brawlers' is the world's (not spawned by the mission): 4 stand-in fighter(s) for 4 | 1 |
| `deliver:load_wool` | deliver load_wool: item_trade_wool_blanket is picked up at loc_ip_ghat (preview pickup) | 1 |
| `deliver:load_pearls` | deliver load_pearls: item_trade_pearls is picked up at loc_ip_ghat (preview pickup) | 1 |
| `recite:tally` | recite tally: no words in the file (params.words / message_text / message_flag): placeholder words | 1 |
| `collect:fruit` | collect fruit: 'item_fruit_bilva' is not a spawned thing and has no place: pickups put next to the player | 1 |
| `recite:signals` | recite signals: no words in the file (params.words / message_text / message_flag): placeholder words | 1 |
| `collect:fire` | collect fire: 'item_water_jar' is not a spawned thing and has no place: pickups put next to the player | 1 |
| `targets:pegs` | hit_targets pegs: 'obj_straw_men' is shot as straw butts 15 m in front of the player | 1 |
| `collect:inspect` | collect inspect: 'obj_sound_horse' is not a spawned thing and has no place: pickups put next to the player | 1 |
| `collect:tools` | collect tools: 'item_spade_bundle' is not a spawned thing and has no place: pickups put next to the player | 1 |
| `targets:hits` | hit_targets hits: 'obj_chariot' is shot as straw butts 15 m in front of the player | 1 |
| `deliver:bundles` | deliver bundles: item_arrow_bundles_6 is picked up at loc_field_arrow_carts_k (preview pickup) | 1 |
| `collect:horses` | collect horses: 'item_horse_salve' is not a spawned thing and has no place: pickups put next to the player | 1 |
| `collect:torches` | collect torches: 'item_torch' is not a spawned thing and has no place: pickups put next to the player | 1 |
| `collect:light` | collect light: 'item_torch' is not a spawned thing and has no place: pickups put next to the player | 1 |
| `recite:blow` | recite blow: no words in the file (params.words / message_text / message_flag): placeholder words | 1 |
| `world:npc_s_padati` | world person npc_s_padati (escort) placed by the preview at loc_hiranvati | 1 |
| `recite:sing` | recite sing: no words in the file (params.words / message_text / message_flag): placeholder words | 1 |
| `recite:learn` | recite learn: no words in the file (params.words / message_text / message_flag): placeholder words | 1 |
| `collect:swimmer` | collect swimmer: 'obj_goat_swimming' is not a spawned thing and has no place: pickups put next to the player | 1 |
| `world:npc_horse_riding` | world person npc_horse_riding (talk_to) placed by the preview near the player | 1 |
| `targets:show` | hit_targets show: 'obj_gourd_targets' is shot as straw butts 25 m in front of the player | 1 |
| `collect:neem` | collect neem: 'item_neem_leaves' is not a spawned thing and has no place: pickups put next to the player | 1 |

</details>

## Chapter 1 (5: 5 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| The Dog and the Archer<br>`ch01_ekalavya` | story | passed |  | 3 places, 4 people, 3 props | 92 s<br>630 game s | <a href="shots/ch01_ekalavya_1_start.jpg"><img src="shots/ch01_ekalavya_1_start.jpg" width="150" title="started (start blip (E)), stage lead_dog"></a> <a href="shots/ch01_ekalavya_2_mid.jpg"><img src="shots/ch01_ekalavya_2_mid.jpg" width="150" title="stage bring_princes: skipping null"></a> <a href="shots/ch01_ekalavya_4_end.jpg"><img src="shots/ch01_ekalavya_4_end.jpg" width="150" title="passed: stage report - talk_master: talking to npc_o_armoury_master"></a> |
| Iron for the Smith<br>`ch01_iron_for_the_smith` | story | passed |  | 8 people, 1 props | 91 s<br>212 game s | <a href="shots/ch01_iron_for_the_smith_1_start.jpg"><img src="shots/ch01_iron_for_the_smith_1_start.jpg" width="150" title="started (start blip (E)), stage through_market"></a> <a href="shots/ch01_iron_for_the_smith_2_mid.jpg"><img src="shots/ch01_iron_for_the_smith_2_mid.jpg" width="150" title="stage ambush: cart_to_lane 6 m to go"></a> <a href="shots/ch01_iron_for_the_smith_4_end.jpg"><img src="shots/ch01_iron_for_the_smith_4_end.jpg" width="150" title="passed: stage report - skipping null"></a> |
| Raising the Arena<br>`ch01_raising_the_arena` | story | passed |  | 11 people, 5 props | 95 s<br>762 game s | <a href="shots/ch01_raising_the_arena_1_start.jpg"><img src="shots/ch01_raising_the_arena_1_start.jpg" width="150" title="started (start blip (E)), stage measure"></a> <a href="shots/ch01_raising_the_arena_2_mid.jpg"><img src="shots/ch01_raising_the_arena_2_mid.jpg" width="150" title="stage raise_pavilion: waiting for the stage to end"></a> <a href="shots/ch01_raising_the_arena_4_end.jpg"><img src="shots/ch01_raising_the_arena_4_end.jpg" width="150" title="passed: stage go_home - greet_mother: talking to npc_o_gauri"></a> |
| The School of Arms<br>`ch01_school_of_arms` | story | passed |  |  | 131 s<br>26 game s | <a href="shots/ch01_school_of_arms_1_start.jpg"><img src="shots/ch01_school_of_arms_1_start.jpg" width="150" title="started (start blip (E)), stage set_target"></a> <a href="shots/ch01_school_of_arms_2_mid.jpg"><img src="shots/ch01_school_of_arms_2_mid.jpg" width="150" title="stage set_target: place_bird: creeping unseen, 45 m to go"></a> <a href="shots/ch01_school_of_arms_4_end.jpg"><img src="shots/ch01_school_of_arms_4_end.jpg" width="150" title="passed: stage report - talk_master: talking to npc_o_armoury_master"></a> |
| The Teacher in the River<br>`ch01_teacher_in_the_river` | story | passed |  | 4 people, 1 props | 157 s<br>32 game s | <a href="shots/ch01_teacher_in_the_river_1_start.jpg"><img src="shots/ch01_teacher_in_the_river_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage carry"></a> <a href="shots/ch01_teacher_in_the_river_2_mid.jpg"><img src="shots/ch01_teacher_in_the_river_2_mid.jpg" width="150" title="stage chase_pot: skipping null"></a> <a href="shots/ch01_teacher_in_the_river_4_end.jpg"><img src="shots/ch01_teacher_in_the_river_4_end.jpg" width="150" title="passed: stage return_pot - skipping null"></a> |

## Chapter 2 (5: 5 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| Guard at the Gate<br>`ch02_crowd_guard` | story | passed |  | 10 people, 1 props | 156 s<br>191 game s | <a href="shots/ch02_crowd_guard_1_start.jpg"><img src="shots/ch02_crowd_guard_1_start.jpg" width="150" title="started (start blip (E)), stage gate_watch"></a> <a href="shots/ch02_crowd_guard_2_mid.jpg"><img src="shots/ch02_crowd_guard_2_mid.jpg" width="150" title="stage drona_enters: clear_way 1 m to go"></a> <a href="shots/ch02_crowd_guard_4_end.jpg"><img src="shots/ch02_crowd_guard_4_end.jpg" width="150" title="passed: stage the_stranger - skipping c_stranger"></a> |
| The Challenge of Karna<br>`ch02_karnas_challenge` | story | passed |  | 6 people, 2 props | 161 s<br>22 game s | <a href="shots/ch02_karnas_challenge_1_start.jpg"><img src="shots/ch02_karnas_challenge_1_start.jpg" width="150" title="started (direct (trigger mission_passed)), stage find_adhiratha"></a> <a href="shots/ch02_karnas_challenge_2_mid.jpg"><img src="shots/ch02_karnas_challenge_2_mid.jpg" width="150" title="stage find_adhiratha: bring_father: waiting for npc_adhiratha"></a> <a href="shots/ch02_karnas_challenge_4_end.jpg"><img src="shots/ch02_karnas_challenge_4_end.jpg" width="150" title="passed: stage lamps - skipping null"></a> |
| The Race on the Arena Road<br>`ch02_race_for_anga` | story | passed |  | 4 places, 7 people, 2 props | 181 s<br>441 game s | <a href="shots/ch02_race_for_anga_1_start.jpg"><img src="shots/ch02_race_for_anga_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage night_check"></a> <a href="shots/ch02_race_for_anga_2_mid.jpg"><img src="shots/ch02_race_for_anga_2_mid.jpg" width="150" title="stage slip_out: skipping c_revenge"></a> <a href="shots/ch02_race_for_anga_4_end.jpg"><img src="shots/ch02_race_for_anga_4_end.jpg" width="150" title="passed: stage karna_word - talk_karna: talking to npc_karna"></a> |
| Sons of the Reins<br>`ch02_sons_of_the_reins` | story | passed |  | 1 places, 5 people, 1 props | 120 s<br>120 game s | <a href="shots/ch02_sons_of_the_reins_1_start.jpg"><img src="shots/ch02_sons_of_the_reins_1_start.jpg" width="150" title="started (start blip (E)), stage ashu"></a> <a href="shots/ch02_sons_of_the_reins_2_mid.jpg"><img src="shots/ch02_sons_of_the_reins_2_mid.jpg" width="150" title="stage ashu: race_ashu mark 1/1 680 m to go"></a> <a href="shots/ch02_sons_of_the_reins_4_end.jpg"><img src="shots/ch02_sons_of_the_reins_4_end.jpg" width="150" title="passed: stage drive_karna - skipping null"></a> |
| Nuts in the Dice Hall<br>`ch02_the_dice_hall` | story | passed |  | 5 people, 1 props | 154 s<br>9 game s | <a href="shots/ch02_the_dice_hall_1_start.jpg"><img src="shots/ch02_the_dice_hall_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage play"></a> <a href="shots/ch02_the_dice_hall_2_mid.jpg"><img src="shots/ch02_the_dice_hall_2_mid.jpg" width="150" title="stage shakuni: take_spear: talking to npc_o_kshema"></a> <a href="shots/ch02_the_dice_hall_4_end.jpg"><img src="shots/ch02_the_dice_hall_4_end.jpg" width="150" title="passed: stage news - skipping null"></a> |

## Chapter 3 (6: 6 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| The First Charge<br>`ch03_karnas_charge` | story | passed |  | 4 places, 8 people | 54 s<br>131 game s | <a href="shots/ch03_karnas_charge_1_start.jpg"><img src="shots/ch03_karnas_charge_1_start.jpg" width="150" title="started (direct (trigger talk_to_npc)), stage drive_in"></a> <a href="shots/ch03_karnas_charge_2_mid.jpg"><img src="shots/ch03_karnas_charge_2_mid.jpg" width="150" title="stage the_streets: follow_karna: following npc_karna"></a> <a href="shots/ch03_karnas_charge_4_end.jpg"><img src="shots/ch03_karnas_charge_4_end.jpg" width="150" title="passed: stage blame - skipping c_blame"></a> |
| March of the Levy<br>`ch03_march_of_the_levy` | story | passed |  | 2 places, 3 people, 1 props | 76 s<br>257 game s | <a href="shots/ch03_march_of_the_levy_1_start.jpg"><img src="shots/ch03_march_of_the_levy_1_start.jpg" width="150" title="started (start blip (E)), stage march"></a> <a href="shots/ch03_march_of_the_levy_2_mid.jpg"><img src="shots/ch03_march_of_the_levy_2_mid.jpg" width="150" title="stage march: escort_carts 186 m to go"></a> <a href="shots/ch03_march_of_the_levy_4_end.jpg"><img src="shots/ch03_march_of_the_levy_4_end.jpg" width="150" title="passed: stage to_camp - report_tally: talking to npc_o_bhadra"></a> |
| The New Border<br>`ch03_the_new_border` | story | passed |  | 6 places, 7 people, 2 props | 61 s<br>243 game s | <a href="shots/ch03_the_new_border_1_start.jpg"><img src="shots/ch03_the_new_border_1_start.jpg" width="150" title="started (start blip (E)), stage to_ferry"></a> <a href="shots/ch03_the_new_border_2_mid.jpg"><img src="shots/ch03_the_new_border_2_mid.jpg" width="150" title="stage ambush: cross: waiting"></a> <a href="shots/ch03_the_new_border_4_end.jpg"><img src="shots/ch03_the_new_border_4_end.jpg" width="150" title="passed: stage standard - skipping null"></a> |
| Behind the Mace<br>`ch03_the_second_assault` | story | passed |  | 5 places, 8 people | 47 s<br>243 game s | <a href="shots/ch03_the_second_assault_1_start.jpg"><img src="shots/ch03_the_second_assault_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage the_gate"></a> <a href="shots/ch03_the_second_assault_2_mid.jpg"><img src="shots/ch03_the_second_assault_2_mid.jpg" width="150" title="stage hold_the_line: fighting npc_s_padati (hp -2)"></a> <a href="shots/ch03_the_second_assault_4_end.jpg"><img src="shots/ch03_the_second_assault_4_end.jpg" width="150" title="passed: stage surrender - skipping c_loot"></a> |
| Wheels for the Levy<br>`ch03_wheels_for_the_levy` | story | passed |  | 2 people, 2 props | 76 s<br>22 game s | <a href="shots/ch03_wheels_for_the_levy_1_start.jpg"><img src="shots/ch03_wheels_for_the_levy_1_start.jpg" width="150" title="started (start blip (E)), stage fit"></a> <a href="shots/ch03_wheels_for_the_levy_2_mid.jpg"><img src="shots/ch03_wheels_for_the_levy_2_mid.jpg" width="150" title="stage fit: fit_wheel: waiting"></a> <a href="shots/ch03_wheels_for_the_levy_4_end.jpg"><img src="shots/ch03_wheels_for_the_levy_4_end.jpg" width="150" title="passed: stage answer - skipping null"></a> |
| Word to Hastinapura<br>`ch03_word_to_hastinapura` | story | passed |  | 2 places, 8 people | 122 s<br>71 game s | <a href="shots/ch03_word_to_hastinapura_1_start.jpg"><img src="shots/ch03_word_to_hastinapura_1_start.jpg" width="150" title="started (start blip (E)), stage learn_message"></a> <a href="shots/ch03_word_to_hastinapura_2_mid.jpg"><img src="shots/ch03_word_to_hastinapura_2_mid.jpg" width="150" title="stage race_south: skipping null"></a> <a href="shots/ch03_word_to_hastinapura_4_end.jpg"><img src="shots/ch03_word_to_hastinapura_4_end.jpg" width="150" title="passed: stage say_it - waiting for the stage to end"></a> |

## Chapter 4 (12: 12 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| Ashes of Varanavata<br>`ch04_ashes_of_varanavata` | story | passed |  | 3 places, 10 people | 135 s<br>112 game s | <a href="shots/ch04_ashes_of_varanavata_1_start.jpg"><img src="shots/ch04_ashes_of_varanavata_1_start.jpg" width="150" title="started (direct (trigger mission_passed)), stage cover_miner"></a> <a href="shots/ch04_ashes_of_varanavata_2_mid.jpg"><img src="shots/ch04_ashes_of_varanavata_2_mid.jpg" width="150" title="stage road_home: hold_kanaka: holding on (90 / 90 s)"></a> <a href="shots/ch04_ashes_of_varanavata_4_end.jpg"><img src="shots/ch04_ashes_of_varanavata_4_end.jpg" width="150" title="passed: stage report - to_vidura_room: talking to npc_vidura"></a> |
| The Tunnel<br>`ch04_deed_the_tunnel` | deed | passed |  | 6 places, 10 people, 3 props | 77 s<br>61 game s | <a href="shots/ch04_deed_the_tunnel_1_start.jpg"><img src="shots/ch04_deed_the_tunnel_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage the_plan"></a> <a href="shots/ch04_deed_the_tunnel_2_mid.jpg"><img src="shots/ch04_deed_the_tunnel_2_mid.jpg" width="150" title="stage forest_path: switch_back: waiting"></a> <a href="shots/ch04_deed_the_tunnel_4_end.jpg"><img src="shots/ch04_deed_the_tunnel_4_end.jpg" width="150" title="passed: stage be_seen - waiting for the stage to end"></a> |
| The Tunnel: Scouting<br>`ch04_deed_tunnel_scout` | deed | passed<br>after 1 retry |  | 6 places, 5 people | 124 s<br>68 game s | <a href="shots/ch04_deed_tunnel_scout_1_start.jpg"><img src="shots/ch04_deed_tunnel_scout_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage outside"></a> <a href="shots/ch04_deed_tunnel_scout_2_mid.jpg"><img src="shots/ch04_deed_tunnel_scout_2_mid.jpg" width="150" title="stage outside: skipping null"></a> <a href="shots/ch04_deed_tunnel_scout_3_fail.jpg"><img src="shots/ch04_deed_tunnel_scout_3_fail.jpg" width="150" title="mission failed at stage inside"></a> <a href="shots/ch04_deed_tunnel_scout_4_end.jpg"><img src="shots/ch04_deed_tunnel_scout_4_end.jpg" width="150" title="passed: stage choose_way - skipping c_choose_way"></a> |
| Escort to Varanavata<br>`ch04_escort_to_varanavata` | story | passed |  | 5 places, 7 people, 1 props | 87 s<br>205 game s | <a href="shots/ch04_escort_to_varanavata_1_start.jpg"><img src="shots/ch04_escort_to_varanavata_1_start.jpg" width="150" title="started (start blip (E)), stage the_road"></a> <a href="shots/ch04_escort_to_varanavata_2_mid.jpg"><img src="shots/ch04_escort_to_varanavata_2_mid.jpg" width="150" title="stage welcome: escort 15 m to go"></a> <a href="shots/ch04_escort_to_varanavata_4_end.jpg"><img src="shots/ch04_escort_to_varanavata_4_end.jpg" width="150" title="passed: stage contact - meet: a quick run unseen, 6 m to go"></a> |
| Horses for Varanavata<br>`ch04_horses_for_varanavata` | story | passed |  | 1 places, 3 people, 1 props | 143 s<br>23 game s | <a href="shots/ch04_horses_for_varanavata_1_start.jpg"><img src="shots/ch04_horses_for_varanavata_1_start.jpg" width="150" title="started (start blip (E)), stage stables"></a> <a href="shots/ch04_horses_for_varanavata_2_mid.jpg"><img src="shots/ch04_horses_for_varanavata_2_mid.jpg" width="150" title="stage judge: check_axles: waiting"></a> <a href="shots/ch04_horses_for_varanavata_4_end.jpg"><img src="shots/ch04_horses_for_varanavata_4_end.jpg" width="150" title="passed: stage gate - skipping null"></a> |
| The Tunnel: Iron Spades<br>`ch04_prep_digging_tools` | prep | passed |  | 3 places, 2 people, 2 props | 99 s<br>67 game s | <a href="shots/ch04_prep_digging_tools_1_start.jpg"><img src="shots/ch04_prep_digging_tools_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage the_yard"></a> <a href="shots/ch04_prep_digging_tools_2_mid.jpg"><img src="shots/ch04_prep_digging_tools_2_mid.jpg" width="150" title="stage wait_sleep: reach_yard: a quick run unseen, 8 m to go"></a> <a href="shots/ch04_prep_digging_tools_4_end.jpg"><img src="shots/ch04_prep_digging_tools_4_end.jpg" width="150" title="passed: stage carry - only optional objectives open"></a> |
| The Tunnel: The Guards' Watches<br>`ch04_prep_guard_watches` | prep | passed |  | 2 places, 4 people | 49 s<br>49 game s | <a href="shots/ch04_prep_guard_watches_1_start.jpg"><img src="shots/ch04_prep_guard_watches_1_start.jpg" width="150" title="started (direct (trigger talk_to_npc)), stage eavesdrop"></a> <a href="shots/ch04_prep_guard_watches_2_mid.jpg"><img src="shots/ch04_prep_guard_watches_2_mid.jpg" width="150" title="stage eavesdrop: listen_fire: waiting"></a> <a href="shots/ch04_prep_guard_watches_4_end.jpg"><img src="shots/ch04_prep_guard_watches_4_end.jpg" width="150" title="passed: stage report - listen_fire: waiting"></a> |
| The Tunnel: The Boat in the Reeds<br>`ch04_prep_hide_the_boat` | prep | passed |  | 4 places, 4 people, 2 props | 112 s<br>18 game s | <a href="shots/ch04_prep_hide_the_boat_1_start.jpg"><img src="shots/ch04_prep_hide_the_boat_1_start.jpg" width="150" title="started (direct (trigger talk_to_npc)), stage row"></a> <a href="shots/ch04_prep_hide_the_boat_2_mid.jpg"><img src="shots/ch04_prep_hide_the_boat_2_mid.jpg" width="150" title="stage hide: row_up: a quick run unseen, 8 m to go"></a> <a href="shots/ch04_prep_hide_the_boat_4_end.jpg"><img src="shots/ch04_prep_hide_the_boat_4_end.jpg" width="150" title="passed: stage back - skipping c_fisher"></a> |
| Purochana's Mule Car<br>`ch04_purochanas_mule_car` | story | passed |  | 2 places, 3 people, 2 props | 80 s<br>2 game s | <a href="shots/ch04_purochanas_mule_car_4_end.jpg"><img src="shots/ch04_purochanas_mule_car_4_end.jpg" width="150" title="passed: stage home - skipping null"></a> |
| The Buyers of Lac<br>`ch04_the_buyers_of_lac` | story | passed |  | 12 people, 2 props | 101 s<br>452 game s | <a href="shots/ch04_the_buyers_of_lac_1_start.jpg"><img src="shots/ch04_the_buyers_of_lac_1_start.jpg" width="150" title="started (start blip (E)), stage follow_buyer"></a> <a href="shots/ch04_the_buyers_of_lac_2_mid.jpg"><img src="shots/ch04_the_buyers_of_lac_2_mid.jpg" width="150" title="stage the_wall: follow: following npc_x_lac_buyer"></a> <a href="shots/ch04_the_buyers_of_lac_4_end.jpg"><img src="shots/ch04_the_buyers_of_lac_4_end.jpg" width="150" title="passed: stage to_vidura - skipping c_vidura"></a> |
| The Cart for Baka<br>`ch04_the_cart_for_baka` | story | passed |  | 3 places, 7 people, 2 props | 51 s<br>384 game s | <a href="shots/ch04_the_cart_for_baka_1_start.jpg"><img src="shots/ch04_the_cart_for_baka_1_start.jpg" width="150" title="started (direct (trigger message_received)), stage push"></a> <a href="shots/ch04_the_cart_for_baka_2_mid.jpg"><img src="shots/ch04_the_cart_for_baka_2_mid.jpg" width="150" title="stage push: to_forest 1330 m to go"></a> <a href="shots/ch04_the_cart_for_baka_4_end.jpg"><img src="shots/ch04_the_cart_for_baka_4_end.jpg" width="150" title="passed: stage home - skipping c_secret"></a> |
| Words in a Strange Tongue<br>`ch04_words_in_a_strange_tongue` | story | passed |  | 8 people | 127 s<br>400 game s | <a href="shots/ch04_words_in_a_strange_tongue_1_start.jpg"><img src="shots/ch04_words_in_a_strange_tongue_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage find_kanaka"></a> <a href="shots/ch04_words_in_a_strange_tongue_2_mid.jpg"><img src="shots/ch04_words_in_a_strange_tongue_2_mid.jpg" width="150" title="stage find_kanaka: skipping c_distract"></a> <a href="shots/ch04_words_in_a_strange_tongue_4_end.jpg"><img src="shots/ch04_words_in_a_strange_tongue_4_end.jpg" width="150" title="passed: stage join_train - follow_cart: following obj_kunti_cart"></a> |

## Chapter 5 (7: 7 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| A Stall in the Market<br>`ch05_a_stall_in_the_market` | story | passed |  | 3 places, 3 people, 1 props | 99 s<br>46 game s | <a href="shots/ch05_a_stall_in_the_market_1_start.jpg"><img src="shots/ch05_a_stall_in_the_market_1_start.jpg" width="150" title="started (start blip (E)), stage flowers"></a> <a href="shots/ch05_a_stall_in_the_market_2_mid.jpg"><img src="shots/ch05_a_stall_in_the_market_2_mid.jpg" width="150" title="stage flowers: weave: waiting"></a> <a href="shots/ch05_a_stall_in_the_market_4_end.jpg"><img src="shots/ch05_a_stall_in_the_market_4_end.jpg" width="150" title="passed: stage market - sell: waiting"></a> |
| Fodder at Kampilya<br>`ch05_fodder_at_kampilya` | story | passed |  | 3 places, 3 people, 1 props | 67 s<br>23 game s | <a href="shots/ch05_fodder_at_kampilya_1_start.jpg"><img src="shots/ch05_fodder_at_kampilya_1_start.jpg" width="150" title="started (start blip (E)), stage camp"></a> <a href="shots/ch05_fodder_at_kampilya_2_mid.jpg"><img src="shots/ch05_fodder_at_kampilya_2_mid.jpg" width="150" title="stage camp: water: waiting"></a> <a href="shots/ch05_fodder_at_kampilya_4_end.jpg"><img src="shots/ch05_fodder_at_kampilya_4_end.jpg" width="150" title="passed: stage answer - skipping null"></a> |
| Karna at the Bow<br>`ch05_karna_at_the_bow` | story | passed |  | 2 places, 4 people | 71 s<br>140 game s | <a href="shots/ch05_karna_at_the_bow_1_start.jpg"><img src="shots/ch05_karna_at_the_bow_1_start.jpg" width="150" title="started (start blip (E)), stage hold_horses"></a> <a href="shots/ch05_karna_at_the_bow_2_mid.jpg"><img src="shots/ch05_karna_at_the_bow_2_mid.jpg" width="150" title="stage hold_horses: skipping null"></a> <a href="shots/ch05_karna_at_the_bow_4_end.jpg"><img src="shots/ch05_karna_at_the_bow_4_end.jpg" width="150" title="passed: stage night_fire - skipping c_song"></a> |
| The Bow of Drupada<br>`ch05_the_bow_contest` | story | passed |  | 4 places, 12 people, 2 props | 78 s<br>103 game s | <a href="shots/ch05_the_bow_contest_1_start.jpg"><img src="shots/ch05_the_bow_contest_1_start.jpg" width="150" title="started (start blip (E)), stage hold_the_crowd"></a> <a href="shots/ch05_the_bow_contest_2_mid.jpg"><img src="shots/ch05_the_bow_contest_2_mid.jpg" width="150" title="stage the_contest: hold: holding on (90 / 90 s)"></a> <a href="shots/ch05_the_bow_contest_4_end.jpg"><img src="shots/ch05_the_bow_contest_4_end.jpg" width="150" title="passed: stage aftermath - back_to_camp: talking to npc_o_dirghabahu"></a> |
| The Kings' Camp<br>`ch05_the_kings_camp` | story | passed |  | 5 places, 7 people, 3 props | 72 s<br>85 game s | <a href="shots/ch05_the_kings_camp_1_start.jpg"><img src="shots/ch05_the_kings_camp_1_start.jpg" width="150" title="started (start blip (E)), stage cross_river"></a> <a href="shots/ch05_the_kings_camp_2_mid.jpg"><img src="shots/ch05_the_kings_camp_2_mid.jpg" width="150" title="stage raise_tents: escort 5 m to go"></a> <a href="shots/ch05_the_kings_camp_4_end.jpg"><img src="shots/ch05_the_kings_camp_4_end.jpg" width="150" title="passed: stage the_herald - report: talking to npc_o_dirghabahu"></a> |
| The Potter's Guests<br>`ch05_the_potters_guests` | story | passed |  | 3 places, 9 people, 2 props | 95 s<br>452 game s | <a href="shots/ch05_the_potters_guests_1_start.jpg"><img src="shots/ch05_the_potters_guests_1_start.jpg" width="150" title="started (direct (trigger message_received)), stage follow_bhima"></a> <a href="shots/ch05_the_potters_guests_2_mid.jpg"><img src="shots/ch05_the_potters_guests_2_mid.jpg" width="150" title="stage at_the_wall: follow: following npc_bhima: a quick run unseen, 2 m to go"></a> <a href="shots/ch05_the_potters_guests_4_end.jpg"><img src="shots/ch05_the_potters_guests_4_end.jpg" width="150" title="passed: stage report - tell_steward: talking to npc_o_sumukha"></a> |
| Word of the Bride<br>`ch05_word_of_the_bride` | story | passed<br>after 1 retry |  | 3 places, 10 people, 1 props | 84 s<br>881 game s | <a href="shots/ch05_word_of_the_bride_1_start.jpg"><img src="shots/ch05_word_of_the_bride_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage shadow_prince"></a> <a href="shots/ch05_word_of_the_bride_3_fail.jpg"><img src="shots/ch05_word_of_the_bride_3_fail.jpg" width="150" title="mission failed at stage listen"></a> <a href="shots/ch05_word_of_the_bride_2_mid.jpg"><img src="shots/ch05_word_of_the_bride_2_mid.jpg" width="150" title="stage overheard: eaves: a quick run unseen, 3 m to go"></a> <a href="shots/ch05_word_of_the_bride_4_end.jpg"><img src="shots/ch05_word_of_the_bride_4_end.jpg" width="150" title="passed: stage the_hall - skipping null"></a> |

## Chapter 6 (8: 8 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| A Bride Comes to Hastinapura<br>`ch06_a_bride_comes_to_hastinapura` | story | passed |  | 4 people, 1 props | 74 s<br>3 game s | <a href="shots/ch06_a_bride_comes_to_hastinapura_4_end.jpg"><img src="shots/ch06_a_bride_comes_to_hastinapura_4_end.jpg" width="150" title="passed: stage rooms - dress_hair: talking to npc_draupadi"></a> |
| Colts for the Race<br>`ch06_colts_for_the_race` | story | passed |  | 2 places, 3 people | 110 s<br>17 game s | <a href="shots/ch06_colts_for_the_race_1_start.jpg"><img src="shots/ch06_colts_for_the_race_1_start.jpg" width="150" title="started (start blip (E)), stage cool_down"></a> <a href="shots/ch06_colts_for_the_race_2_mid.jpg"><img src="shots/ch06_colts_for_the_race_2_mid.jpg" width="150" title="stage cool_down: rub_down: waiting"></a> <a href="shots/ch06_colts_for_the_race_4_end.jpg"><img src="shots/ch06_colts_for_the_race_4_end.jpg" width="150" title="passed: stage cool_down - rub_down: waiting"></a> |
| Measuring the City<br>`ch06_measuring_the_city` | story | passed |  | 4 places, 8 people, 3 props | 50 s<br>391 game s | <a href="shots/ch06_measuring_the_city_1_start.jpg"><img src="shots/ch06_measuring_the_city_1_start.jpg" width="150" title="started (start blip (E)), stage road_south"></a> <a href="shots/ch06_measuring_the_city_2_mid.jpg"><img src="shots/ch06_measuring_the_city_2_mid.jpg" width="150" title="stage arrive: fighting npc_a_bandit (hp -2)"></a> <a href="shots/ch06_measuring_the_city_4_end.jpg"><img src="shots/ch06_measuring_the_city_4_end.jpg" width="150" title="passed: stage report - back_to_vishvaka: talking to npc_o_vishvaka"></a> |
| Picket at the Fire<br>`ch06_picket_at_the_fire` | story | passed |  | 4 places, 7 people, 3 props | 43 s<br>203 game s | <a href="shots/ch06_picket_at_the_fire_1_start.jpg"><img src="shots/ch06_picket_at_the_fire_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage sparks"></a> <a href="shots/ch06_picket_at_the_fire_2_mid.jpg"><img src="shots/ch06_picket_at_the_fire_2_mid.jpg" width="150" title="stage the_family: skipping null"></a> <a href="shots/ch06_picket_at_the_fire_4_end.jpg"><img src="shots/ch06_picket_at_the_fire_4_end.jpg" width="150" title="passed: stage report - to_vishvaka: talking to npc_o_vishvaka"></a> |
| Warn the Naga Village: Dugouts<br>`ch06_prep_dugouts_for_the_nagas` | prep | passed |  | 2 places, 1 people, 2 props | 87 s<br>55 game s | <a href="shots/ch06_prep_dugouts_for_the_nagas_1_start.jpg"><img src="shots/ch06_prep_dugouts_for_the_nagas_1_start.jpg" width="150" title="started (start blip (E)), stage the_ford"></a> <a href="shots/ch06_prep_dugouts_for_the_nagas_2_mid.jpg"><img src="shots/ch06_prep_dugouts_for_the_nagas_2_mid.jpg" width="150" title="stage the_ford: take_dugouts 191 m to go"></a> <a href="shots/ch06_prep_dugouts_for_the_nagas_4_end.jpg"><img src="shots/ch06_prep_dugouts_for_the_nagas_4_end.jpg" width="150" title="passed: stage the_ford - take_dugouts 7 m to go"></a> |
| The Race of the New City<br>`ch06_race_of_the_new_city` | story | passed |  | 4 places, 6 people, 2 props | 121 s<br>720 game s | <a href="shots/ch06_race_of_the_new_city_1_start.jpg"><img src="shots/ch06_race_of_the_new_city_1_start.jpg" width="150" title="started (start blip (E)), stage inspect"></a> <a href="shots/ch06_race_of_the_new_city_2_mid.jpg"><img src="shots/ch06_race_of_the_new_city_2_mid.jpg" width="150" title="stage inspect: skipping null"></a> <a href="shots/ch06_race_of_the_new_city_4_end.jpg"><img src="shots/ch06_race_of_the_new_city_4_end.jpg" width="150" title="passed: stage the_report - skipping null"></a> |
| The Half Kingdom<br>`ch06_the_half_kingdom` | story | passed |  | 8 people, 2 props | 168 s<br>254 game s | <a href="shots/ch06_the_half_kingdom_1_start.jpg"><img src="shots/ch06_the_half_kingdom_1_start.jpg" width="150" title="started (direct (trigger message_received)), stage follow_kanaka"></a> <a href="shots/ch06_the_half_kingdom_2_mid.jpg"><img src="shots/ch06_the_half_kingdom_2_mid.jpg" width="150" title="stage follow_kanaka: tail: following npc_o_kanaka: a quick run unseen, 8 m to go"></a> <a href="shots/ch06_the_half_kingdom_4_end.jpg"><img src="shots/ch06_the_half_kingdom_4_end.jpg" width="150" title="passed: stage report - tell_vidura: talking to npc_vidura"></a> |
| Warn the Naga Village<br>`ch06_warn_the_naga_village` | story | passed<br>after 1 retry |  | 5 places, 3 people, 4 props | 94 s<br>1176 game s | <a href="shots/ch06_warn_the_naga_village_1_start.jpg"><img src="shots/ch06_warn_the_naga_village_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage nila_comes"></a> <a href="shots/ch06_warn_the_naga_village_3_fail.jpg"><img src="shots/ch06_warn_the_naga_village_3_fail.jpg" width="150" title="mission failed at stage into_the_forest"></a> <a href="shots/ch06_warn_the_naga_village_2_mid.jpg"><img src="shots/ch06_warn_the_naga_village_2_mid.jpg" width="150" title="stage gather: speak_elder: talking to npc_a_naga"></a> <a href="shots/ch06_warn_the_naga_village_4_end.jpg"><img src="shots/ch06_warn_the_naga_village_4_end.jpg" width="150" title="passed: stage nila_asks - skipping c_secret"></a> |

## Chapter 7 (10: 10 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| The Captive Kings<br>`ch07_deed_captive_kings` | deed | passed |  | 8 places, 11 people, 2 props | 91 s<br>162 game s | <a href="shots/ch07_deed_captive_kings_1_start.jpg"><img src="shots/ch07_deed_captive_kings_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage the_plan"></a> <a href="shots/ch07_deed_captive_kings_2_mid.jpg"><img src="shots/ch07_deed_captive_kings_2_mid.jpg" width="150" title="stage the_fall: take_keys: seen already (ch07.jailer_woke), going on 2 m to go"></a> <a href="shots/ch07_deed_captive_kings_4_end.jpg"><img src="shots/ch07_deed_captive_kings_4_end.jpg" width="150" title="passed: stage freedom - skipping null"></a> |
| The Captive Kings: Eyes on Girivraja<br>`ch07_deed_captive_kings_scout` | deed | passed |  | 6 places, 7 people | 72 s<br>187 game s | <a href="shots/ch07_deed_captive_kings_scout_1_start.jpg"><img src="shots/ch07_deed_captive_kings_scout_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage climb"></a> <a href="shots/ch07_deed_captive_kings_scout_2_mid.jpg"><img src="shots/ch07_deed_captive_kings_scout_2_mid.jpg" width="150" title="stage survey: reach_lookout: a quick run unseen, 6 m to go"></a> <a href="shots/ch07_deed_captive_kings_scout_4_end.jpg"><img src="shots/ch07_deed_captive_kings_scout_4_end.jpg" width="150" title="passed: stage choose_way - skipping c_plan"></a> |
| Gifts for the Hall<br>`ch07_gifts_for_the_hall` | story | passed |  | 6 places, 6 people | 107 s<br>9 game s | <a href="shots/ch07_gifts_for_the_hall_1_start.jpg"><img src="shots/ch07_gifts_for_the_hall_1_start.jpg" width="150" title="started (start blip (E)), stage the_wonders"></a> <a href="shots/ch07_gifts_for_the_hall_2_mid.jpg"><img src="shots/ch07_gifts_for_the_hall_2_mid.jpg" width="150" title="stage the_wonders: see_door 17 m to go"></a> <a href="shots/ch07_gifts_for_the_hall_4_end.jpg"><img src="shots/ch07_gifts_for_the_hall_4_end.jpg" width="150" title="passed: stage report - skipping c_report"></a> |
| The Captive Kings: A Friend at the Gate<br>`ch07_prep_gate_servant` | prep | passed |  | 4 places, 4 people, 1 props | 53 s<br>10 game s | <a href="shots/ch07_prep_gate_servant_1_start.jpg"><img src="shots/ch07_prep_gate_servant_1_start.jpg" width="150" title="started (start blip (E)), stage bout"></a> <a href="shots/ch07_prep_gate_servant_2_mid.jpg"><img src="shots/ch07_prep_gate_servant_2_mid.jpg" width="150" title="stage bout: skipping null"></a> <a href="shots/ch07_prep_gate_servant_4_end.jpg"><img src="shots/ch07_prep_gate_servant_4_end.jpg" width="150" title="passed: stage back_to_shona - skipping null"></a> |
| The Captive Kings: Goat Paths by Night<br>`ch07_prep_hill_paths` | prep | passed |  | 4 places, 3 people, 2 props | 88 s<br>211 game s | <a href="shots/ch07_prep_hill_paths_1_start.jpg"><img src="shots/ch07_prep_hill_paths_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage set_out"></a> <a href="shots/ch07_prep_hill_paths_2_mid.jpg"><img src="shots/ch07_prep_hill_paths_2_mid.jpg" width="150" title="stage drum_fire: waiting for the stage to end"></a> <a href="shots/ch07_prep_hill_paths_4_end.jpg"><img src="shots/ch07_prep_hill_paths_4_end.jpg" width="150" title="passed: stage down_by_dawn - keep_off: holding on (45 / 45 s)"></a> |
| The Captive Kings: White Cloth and Garlands<br>`ch07_prep_snataka_garb` | prep | passed |  | 4 places, 5 people, 1 props | 65 s<br>21 game s | <a href="shots/ch07_prep_snataka_garb_1_start.jpg"><img src="shots/ch07_prep_snataka_garb_1_start.jpg" width="150" title="started (start blip (E)), stage carry_home"></a> <a href="shots/ch07_prep_snataka_garb_2_mid.jpg"><img src="shots/ch07_prep_snataka_garb_2_mid.jpg" width="150" title="stage carry_home: bring_bundle: creeping unseen, 46 m to go"></a> <a href="shots/ch07_prep_snataka_garb_4_end.jpg"><img src="shots/ch07_prep_snataka_garb_4_end.jpg" width="150" title="passed: stage carry_home - bring_bundle: a quick run unseen, 5 m to go"></a> |
| The Freed Kings<br>`ch07_the_freed_kings` | story | passed |  | 6 places, 6 people, 1 props | 35 s<br>74 game s | <a href="shots/ch07_the_freed_kings_1_start.jpg"><img src="shots/ch07_the_freed_kings_1_start.jpg" width="150" title="started (start blip (E)), stage the_ferry"></a> <a href="shots/ch07_the_freed_kings_2_mid.jpg"><img src="shots/ch07_the_freed_kings_2_mid.jpg" width="150" title="stage fever_night: calm_horse: waiting"></a> <a href="shots/ch07_the_freed_kings_4_end.jpg"><img src="shots/ch07_the_freed_kings_4_end.jpg" width="150" title="passed: stage the_hall - skipping null"></a> |
| The Old Singer<br>`ch07_the_old_singer` | story | passed |  | 3 people, 1 props | 94 s<br>32 game s | <a href="shots/ch07_the_old_singer_1_start.jpg"><img src="shots/ch07_the_old_singer_1_start.jpg" width="150" title="started (start blip (E)), stage learn"></a> <a href="shots/ch07_the_old_singer_2_mid.jpg"><img src="shots/ch07_the_old_singer_2_mid.jpg" width="150" title="stage learn: learn_verses: waiting"></a> <a href="shots/ch07_the_old_singer_4_end.jpg"><img src="shots/ch07_the_old_singer_4_end.jpg" width="150" title="passed: stage learn - learn_verses: waiting"></a> |
| The Road to Girivraja<br>`ch07_the_road_to_girivraja` | story | passed |  | 6 places, 3 people, 2 props | 90 s<br>118 game s | <a href="shots/ch07_the_road_to_girivraja_1_start.jpg"><img src="shots/ch07_the_road_to_girivraja_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage door_guard"></a> <a href="shots/ch07_the_road_to_girivraja_2_mid.jpg"><img src="shots/ch07_the_road_to_girivraja_2_mid.jpg" width="150" title="stage night_camp: escort_shona 20 m to go"></a> <a href="shots/ch07_the_road_to_girivraja_4_end.jpg"><img src="shots/ch07_the_road_to_girivraja_4_end.jpg" width="150" title="passed: stage the_valley - skipping null"></a> |
| Timber for the Hall<br>`ch07_timber_for_the_hall` | story | passed |  | 4 places, 5 people, 3 props | 114 s<br>29 game s | <a href="shots/ch07_timber_for_the_hall_1_start.jpg"><img src="shots/ch07_timber_for_the_hall_1_start.jpg" width="150" title="started (start blip (E)), stage the_beam"></a> <a href="shots/ch07_timber_for_the_hall_2_mid.jpg"><img src="shots/ch07_timber_for_the_hall_2_mid.jpg" width="150" title="stage the_beam: reach_beam 21 m to go"></a> <a href="shots/ch07_timber_for_the_hall_4_end.jpg"><img src="shots/ch07_timber_for_the_hall_4_end.jpg" width="150" title="passed: stage the_merchant - report: talking to npc_o_vishvaka"></a> |

## Chapter 8 (10: 10 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| The Hill Fort: Salt for the Hill Lord<br>`ch08_prep_salt_for_the_hill_lord` | prep | passed |  | 2 places, 1 people, 1 props | 27 s<br>2 game s | <a href="shots/ch08_prep_salt_for_the_hill_lord_4_end.jpg"><img src="shots/ch08_prep_salt_for_the_hill_lord_4_end.jpg" width="150" title="passed: stage the_salt - back_to_elder: talking to npc_x_abhira_elder"></a> |
| The Abhira Wells<br>`ch08_the_abhira_wells` | story | passed |  | 3 places, 8 people, 4 props | 62 s<br>31 game s | <a href="shots/ch08_the_abhira_wells_1_start.jpg"><img src="shots/ch08_the_abhira_wells_1_start.jpg" width="150" title="started (start blip (E)), stage ride_west"></a> <a href="shots/ch08_the_abhira_wells_2_mid.jpg"><img src="shots/ch08_the_abhira_wells_2_mid.jpg" width="150" title="stage abhira_camp: follow_nakula: following npc_nakula"></a> <a href="shots/ch08_the_abhira_wells_4_end.jpg"><img src="shots/ch08_the_abhira_wells_4_end.jpg" width="150" title="passed: stage abhira_tribute - skipping null"></a> |
| The Elephant King<br>`ch08_the_elephant_king` | story | passed |  | 4 places, 11 people, 2 props | 76 s<br>376 game s | <a href="shots/ch08_the_elephant_king_1_start.jpg"><img src="shots/ch08_the_elephant_king_1_start.jpg" width="150" title="started (start blip (E)), stage hold_the_line"></a> <a href="shots/ch08_the_elephant_king_2_mid.jpg"><img src="shots/ch08_the_elephant_king_2_mid.jpg" width="150" title="stage runaway: skipping null"></a> <a href="shots/ch08_the_elephant_king_4_end.jpg"><img src="shots/ch08_the_elephant_king_4_end.jpg" width="150" title="passed: stage load_tribute - report: talking to npc_o_bhadra"></a> |
| The Kamboja Horses<br>`ch08_the_kamboja_horses` | story | passed |  | 1 places, 7 people | 80 s<br>94 game s | <a href="shots/ch08_the_kamboja_horses_1_start.jpg"><img src="shots/ch08_the_kamboja_horses_1_start.jpg" width="150" title="started (start blip (E)), stage fair"></a> <a href="shots/ch08_the_kamboja_horses_2_mid.jpg"><img src="shots/ch08_the_kamboja_horses_2_mid.jpg" width="150" title="stage fair: look_teeth: waiting"></a> <a href="shots/ch08_the_kamboja_horses_4_end.jpg"><img src="shots/ch08_the_kamboja_horses_4_end.jpg" width="150" title="passed: stage home - lead_home 3 m to go"></a> |
| The Lame Relay Horse<br>`ch08_the_lame_relay_horse` | story | passed |  | 3 places, 3 people, 1 props | 89 s<br>28 game s | <a href="shots/ch08_the_lame_relay_horse_1_start.jpg"><img src="shots/ch08_the_lame_relay_horse_1_start.jpg" width="150" title="started (start blip (E)), stage relay"></a> <a href="shots/ch08_the_lame_relay_horse_2_mid.jpg"><img src="shots/ch08_the_lame_relay_horse_2_mid.jpg" width="150" title="stage relay: treat_leg: waiting"></a> <a href="shots/ch08_the_lame_relay_horse_4_end.jpg"><img src="shots/ch08_the_lame_relay_horse_4_end.jpg" width="150" title="passed: stage settle - skipping null"></a> |
| The Nishada King<br>`ch08_the_nishada_king` | story | passed |  | 7 places, 11 people, 3 props | 61 s<br>189 game s | <a href="shots/ch08_the_nishada_king_1_start.jpg"><img src="shots/ch08_the_nishada_king_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage the_crossing"></a> <a href="shots/ch08_the_nishada_king_2_mid.jpg"><img src="shots/ch08_the_nishada_king_2_mid.jpg" width="150" title="stage loud_way: skipping c_plan"></a> <a href="shots/ch08_the_nishada_king_4_end.jpg"><img src="shots/ch08_the_nishada_king_4_end.jpg" width="150" title="passed: stage return_cart - report_sahadeva: talking to npc_sahadeva"></a> |
| All Roads Home<br>`ch08_the_treasure_home` | story | passed |  | 6 places, 14 people, 2 props | 87 s<br>84 game s | <a href="shots/ch08_the_treasure_home_1_start.jpg"><img src="shots/ch08_the_treasure_home_1_start.jpg" width="150" title="started (start blip (E)), stage the_procession"></a> <a href="shots/ch08_the_treasure_home_2_mid.jpg"><img src="shots/ch08_the_treasure_home_2_mid.jpg" width="150" title="stage switch_back: skipping c_kanaka_ask"></a> <a href="shots/ch08_the_treasure_home_4_end.jpg"><img src="shots/ch08_the_treasure_home_4_end.jpg" width="150" title="passed: stage home_to_gauri - skipping c_gauri"></a> |
| The Tribute Column<br>`ch08_the_tribute_column` | story | passed |  | 6 places, 8 people, 4 props | 71 s<br>187 game s | <a href="shots/ch08_the_tribute_column_1_start.jpg"><img src="shots/ch08_the_tribute_column_1_start.jpg" width="150" title="started (start blip (E)), stage the_ford"></a> <a href="shots/ch08_the_tribute_column_2_mid.jpg"><img src="shots/ch08_the_tribute_column_2_mid.jpg" width="150" title="stage the_ford: lead_column 665 m to go"></a> <a href="shots/ch08_the_tribute_column_4_end.jpg"><img src="shots/ch08_the_tribute_column_4_end.jpg" width="150" title="passed: stage camp_fire - skipping c_fire"></a> |
| The Hill Fort<br>`ch08_the_western_march` | story | passed |  | 5 places, 9 people, 1 props | 29 s<br>164 game s | <a href="shots/ch08_the_western_march_1_start.jpg"><img src="shots/ch08_the_western_march_1_start.jpg" width="150" title="started (start blip (E)), stage the_hill_fort"></a> <a href="shots/ch08_the_western_march_4_end.jpg"><img src="shots/ch08_the_western_march_4_end.jpg" width="150" title="passed: stage horses_home - report_bhadra: talking to npc_o_bhadra"></a> |
| Word from Anga<br>`ch08_word_from_anga` | story | passed |  | 4 places, 4 people | 64 s<br>78 game s | <a href="shots/ch08_word_from_anga_1_start.jpg"><img src="shots/ch08_word_from_anga_1_start.jpg" width="150" title="started (start blip (E)), stage the_race"></a> <a href="shots/ch08_word_from_anga_2_mid.jpg"><img src="shots/ch08_word_from_anga_2_mid.jpg" width="150" title="stage the_race: race_home mark 1/3 185 m to go"></a> <a href="shots/ch08_word_from_anga_4_end.jpg"><img src="shots/ch08_word_from_anga_4_end.jpg" width="150" title="passed: stage report - skipping c_report"></a> |

## Chapter 9 (7: 7 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| The Gates of the Rajasuya<br>`ch09_gates_of_the_rajasuya` | story | passed |  | 3 places, 20 people | 106 s<br>133 game s | <a href="shots/ch09_gates_of_the_rajasuya_1_start.jpg"><img src="shots/ch09_gates_of_the_rajasuya_1_start.jpg" width="150" title="started (start blip (E)), stage the_elephants"></a> <a href="shots/ch09_gates_of_the_rajasuya_2_mid.jpg"><img src="shots/ch09_gates_of_the_rajasuya_2_mid.jpg" width="150" title="stage brawl: skipping c_quarrel"></a> <a href="shots/ch09_gates_of_the_rajasuya_4_end.jpg"><img src="shots/ch09_gates_of_the_rajasuya_4_end.jpg" width="150" title="passed: stage report - to_sudatta: talking to npc_o_sudatta"></a> |
| The Crystal Floor<br>`ch09_the_crystal_floor` | story | passed |  | 5 places, 5 people | 133 s<br>15 game s | <a href="shots/ch09_the_crystal_floor_1_start.jpg"><img src="shots/ch09_the_crystal_floor_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage the_floor"></a> <a href="shots/ch09_the_crystal_floor_2_mid.jpg"><img src="shots/ch09_the_crystal_floor_2_mid.jpg" width="150" title="stage the_door: skipping c_choice"></a> <a href="shots/ch09_the_crystal_floor_4_end.jpg"><img src="shots/ch09_the_crystal_floor_4_end.jpg" width="150" title="passed: stage the_dice_keeper - tell_krita: talking to npc_o_krita"></a> |
| The First Honour<br>`ch09_the_first_honour` | story | passed |  | 6 places, 13 people | 76 s<br>93 game s | <a href="shots/ch09_the_first_honour_1_start.jpg"><img src="shots/ch09_the_first_honour_1_start.jpg" width="150" title="started (start blip (E)), stage hold_the_door"></a> <a href="shots/ch09_the_first_honour_2_mid.jpg"><img src="shots/ch09_the_first_honour_2_mid.jpg" width="150" title="stage the_end: hold: holding on (90 / 90 s)"></a> <a href="shots/ch09_the_first_honour_4_end.jpg"><img src="shots/ch09_the_first_honour_4_end.jpg" width="150" title="passed: stage the_crowning - to_sudatta: talking to npc_o_sudatta"></a> |
| The Ladies of Chedi<br>`ch09_the_ladies_of_chedi` | story | passed |  | 4 places, 2 people, 1 props | 67 s<br>91 game s | <a href="shots/ch09_the_ladies_of_chedi_1_start.jpg"><img src="shots/ch09_the_ladies_of_chedi_1_start.jpg" width="150" title="started (start blip (E)), stage crowning"></a> <a href="shots/ch09_the_ladies_of_chedi_2_mid.jpg"><img src="shots/ch09_the_ladies_of_chedi_2_mid.jpg" width="150" title="stage crowning: walk_lady 317 m to go"></a> <a href="shots/ch09_the_ladies_of_chedi_4_end.jpg"><img src="shots/ch09_the_ladies_of_chedi_4_end.jpg" width="150" title="passed: stage crowning - walk_lady 5 m to go"></a> |
| The Steward of the Sacrifice<br>`ch09_the_steward_of_the_sacrifice` | story | passed |  | 4 places, 4 people | 86 s<br>156 game s | <a href="shots/ch09_the_steward_of_the_sacrifice_1_start.jpg"><img src="shots/ch09_the_steward_of_the_sacrifice_1_start.jpg" width="150" title="started (start blip (E)), stage cooks"></a> <a href="shots/ch09_the_steward_of_the_sacrifice_2_mid.jpg"><img src="shots/ch09_the_steward_of_the_sacrifice_2_mid.jpg" width="150" title="stage tail: count_pots: waiting"></a> <a href="shots/ch09_the_steward_of_the_sacrifice_4_end.jpg"><img src="shots/ch09_the_steward_of_the_sacrifice_4_end.jpg" width="150" title="passed: stage store - hear_storekeeper: talking to npc_x_storekeeper"></a> |
| The Tribute Count<br>`ch09_the_tribute_count` | story | passed |  | 4 places, 7 people | 42 s<br>5 game s | <a href="shots/ch09_the_tribute_count_4_end.jpg"><img src="shots/ch09_the_tribute_count_4_end.jpg" width="150" title="passed: stage report - skipping c_report"></a> |
| Whispers in the Camps<br>`ch09_whispers_in_the_camps` | story | passed |  | 5 places, 7 people | 99 s<br>88 game s | <a href="shots/ch09_whispers_in_the_camps_1_start.jpg"><img src="shots/ch09_whispers_in_the_camps_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage to_the_camp"></a> <a href="shots/ch09_whispers_in_the_camps_2_mid.jpg"><img src="shots/ch09_whispers_in_the_camps_2_mid.jpg" width="150" title="stage the_council: skipping c_ask"></a> <a href="shots/ch09_whispers_in_the_camps_4_end.jpg"><img src="shots/ch09_whispers_in_the_camps_4_end.jpg" width="150" title="passed: stage report - skipping c_report"></a> |

## Chapter 10 (8: 8 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| Cushions for the New Hall<br>`ch10_cushions_for_the_new_hall` | story | passed |  | 3 people, 1 props | 108 s<br>22 game s | <a href="shots/ch10_cushions_for_the_new_hall_1_start.jpg"><img src="shots/ch10_cushions_for_the_new_hall_1_start.jpg" width="150" title="started (start blip (E)), stage hall"></a> <a href="shots/ch10_cushions_for_the_new_hall_2_mid.jpg"><img src="shots/ch10_cushions_for_the_new_hall_2_mid.jpg" width="150" title="stage hall: lay_carpets 9 m to go"></a> <a href="shots/ch10_cushions_for_the_new_hall_4_end.jpg"><img src="shots/ch10_cushions_for_the_new_hall_4_end.jpg" width="150" title="passed: stage cushions - set_cushions: waiting"></a> |
| The Doorkeeper<br>`ch10_the_doorkeeper` | story | passed |  | 15 people | 157 s<br>163 game s | <a href="shots/ch10_the_doorkeeper_1_start.jpg"><img src="shots/ch10_the_doorkeeper_1_start.jpg" width="150" title="started (start blip (E)), stage the_crowd"></a> <a href="shots/ch10_the_doorkeeper_2_mid.jpg"><img src="shots/ch10_the_doorkeeper_2_mid.jpg" width="150" title="stage the_usher: skipping null"></a> <a href="shots/ch10_the_doorkeeper_4_end.jpg"><img src="shots/ch10_the_doorkeeper_4_end.jpg" width="150" title="passed: stage the_runner - skipping c_runner"></a> |
| The Eve of the Game<br>`ch10_the_eve_of_the_game` | story | passed<br>after 2 retries |  | 11 people | 202 s<br>190 game s | <a href="shots/ch10_the_eve_of_the_game_1_start.jpg"><img src="shots/ch10_the_eve_of_the_game_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage into_the_hall"></a> <a href="shots/ch10_the_eve_of_the_game_2_mid.jpg"><img src="shots/ch10_the_eve_of_the_game_2_mid.jpg" width="150" title="stage into_the_hall: serve_queen: talking to npc_draupadi"></a> <a href="shots/ch10_the_eve_of_the_game_3_fail.jpg"><img src="shots/ch10_the_eve_of_the_game_3_fail.jpg" width="150" title="mission failed at stage into_the_hall"></a> <a href="shots/ch10_the_eve_of_the_game_4_end.jpg"><img src="shots/ch10_the_eve_of_the_game_4_end.jpg" width="150" title="passed: stage report - skipping c_report"></a> |
| The Invitation<br>`ch10_the_invitation` | story | passed |  | 4 places, 4 people, 2 props | 55 s<br>267 game s | <a href="shots/ch10_the_invitation_1_start.jpg"><img src="shots/ch10_the_invitation_1_start.jpg" width="150" title="started (start blip (E)), stage the_road"></a> <a href="shots/ch10_the_invitation_2_mid.jpg"><img src="shots/ch10_the_invitation_2_mid.jpg" width="150" title="stage the_ford: escort_vidura 20 m to go"></a> <a href="shots/ch10_the_invitation_4_end.jpg"><img src="shots/ch10_the_invitation_4_end.jpg" width="150" title="passed: stage ride_ahead - tell_sumukha: talking to npc_o_sumukha"></a> |
| The Jackal in the Fire-House<br>`ch10_the_jackal_in_the_fire_house` | story | passed |  | 13 people | 102 s<br>63 game s | <a href="shots/ch10_the_jackal_in_the_fire_house_1_start.jpg"><img src="shots/ch10_the_jackal_in_the_fire_house_1_start.jpg" width="150" title="started (direct (trigger mission_passed)), stage the_corridors"></a> <a href="shots/ch10_the_jackal_in_the_fire_house_2_mid.jpg"><img src="shots/ch10_the_jackal_in_the_fire_house_2_mid.jpg" width="150" title="stage the_corridors: to_gandhari: creeping unseen, 39 m to go"></a> <a href="shots/ch10_the_jackal_in_the_fire_house_4_end.jpg"><img src="shots/ch10_the_jackal_in_the_fire_house_4_end.jpg" width="150" title="passed: stage fresh_wrap - fetch_wrap: picking up (1 left)"></a> |
| The Pale Prince<br>`ch10_the_pale_prince` | story | passed |  | 8 people | 187 s<br>122 game s | <a href="shots/ch10_the_pale_prince_1_start.jpg"><img src="shots/ch10_the_pale_prince_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage listen"></a> <a href="shots/ch10_the_pale_prince_2_mid.jpg"><img src="shots/ch10_the_pale_prince_2_mid.jpg" width="150" title="stage shakuni_house: stand: waiting"></a> <a href="shots/ch10_the_pale_prince_4_end.jpg"><img src="shots/ch10_the_pale_prince_4_end.jpg" width="150" title="passed: stage to_vidura - skipping c_vidura"></a> |
| The Road to Exile<br>`ch10_the_road_to_exile` | story | passed |  | 19 people | 192 s<br>229 game s | <a href="shots/ch10_the_road_to_exile_1_start.jpg"><img src="shots/ch10_the_road_to_exile_1_start.jpg" width="150" title="started (start blip (E)), stage the_walk"></a> <a href="shots/ch10_the_road_to_exile_2_mid.jpg"><img src="shots/ch10_the_road_to_exile_2_mid.jpg" width="150" title="stage the_mother: skipping null"></a> <a href="shots/ch10_the_road_to_exile_4_end.jpg"><img src="shots/ch10_the_road_to_exile_4_end.jpg" width="150" title="passed: stage into_the_forest - skipping null"></a> |
| The Second Summons<br>`ch10_the_second_summons` | story | passed |  | 1 places, 11 people | 134 s<br>37 game s | <a href="shots/ch10_the_second_summons_1_start.jpg"><img src="shots/ch10_the_second_summons_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage the_chase"></a> <a href="shots/ch10_the_second_summons_2_mid.jpg"><img src="shots/ch10_the_second_summons_2_mid.jpg" width="150" title="stage the_message: skipping null"></a> <a href="shots/ch10_the_second_summons_4_end.jpg"><img src="shots/ch10_the_second_summons_4_end.jpg" width="150" title="passed: stage the_share - skipping c_share"></a> |

## Chapter 11 (11: 11 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| The Conquest of the Quarters<br>`ch11_karnas_conquest` | story | passed |  | 1 places, 6 people, 1 props | 103 s<br>11 game s | <a href="shots/ch11_karnas_conquest_1_start.jpg"><img src="shots/ch11_karnas_conquest_1_start.jpg" width="150" title="started (start blip (E)), stage break_line"></a> <a href="shots/ch11_karnas_conquest_2_mid.jpg"><img src="shots/ch11_karnas_conquest_2_mid.jpg" width="150" title="stage break_line: fighting npc_x_ford_spearman (hp 32)"></a> <a href="shots/ch11_karnas_conquest_4_end.jpg"><img src="shots/ch11_karnas_conquest_4_end.jpg" width="150" title="passed: stage home - skipping null"></a> |
| Kirmira's Road<br>`ch11_kirmiras_road_p` | story | passed |  | 4 places, 12 people, 2 props | 144 s<br>517 game s | <a href="shots/ch11_kirmiras_road_p_1_start.jpg"><img src="shots/ch11_kirmiras_road_p_1_start.jpg" width="150" title="started (start blip (E)), stage with_the_exiles"></a> <a href="shots/ch11_kirmiras_road_p_2_mid.jpg"><img src="shots/ch11_kirmiras_road_p_2_mid.jpg" width="150" title="stage forest_road: skipping null"></a> <a href="shots/ch11_kirmiras_road_p_4_end.jpg"><img src="shots/ch11_kirmiras_road_p_4_end.jpg" width="150" title="passed: stage the_hermitage - waiting for the stage to end"></a> |
| Shadow on the Forest Road<br>`ch11_shadow_on_the_forest_road_k` | story | passed |  | 4 places, 10 people, 1 props | 103 s<br>988 game s | <a href="shots/ch11_shadow_on_the_forest_road_k_1_start.jpg"><img src="shots/ch11_shadow_on_the_forest_road_k_1_start.jpg" width="150" title="started (start blip (E)), stage shadow"></a> <a href="shots/ch11_shadow_on_the_forest_road_k_2_mid.jpg"><img src="shots/ch11_shadow_on_the_forest_road_k_2_mid.jpg" width="150" title="stage hungry_guest: creep_close: a quick run unseen, 25 m to go"></a> <a href="shots/ch11_shadow_on_the_forest_road_k_4_end.jpg"><img src="shots/ch11_shadow_on_the_forest_road_k_4_end.jpg" width="150" title="passed: stage report - skipping null"></a> |
| The Armour and the Earrings<br>`ch11_the_armour_and_the_earrings` | story | passed |  | 8 people | 174 s<br>101 game s | <a href="shots/ch11_the_armour_and_the_earrings_1_start.jpg"><img src="shots/ch11_the_armour_and_the_earrings_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage to_the_river"></a> <a href="shots/ch11_the_armour_and_the_earrings_2_mid.jpg"><img src="shots/ch11_the_armour_and_the_earrings_2_mid.jpg" width="150" title="stage the_brahmin: hold_back: holding on (90 / 90 s)"></a> <a href="shots/ch11_the_armour_and_the_earrings_4_end.jpg"><img src="shots/ch11_the_armour_and_the_earrings_4_end.jpg" width="150" title="passed: stage evening - skipping null"></a> |
| The Cattle Expedition<br>`ch11_the_cattle_expedition` | story | passed |  | 4 places, 9 people, 2 props | 59 s<br>17 game s | <a href="shots/ch11_the_cattle_expedition_1_start.jpg"><img src="shots/ch11_the_cattle_expedition_1_start.jpg" width="150" title="started (start blip (E)), stage count_the_herds"></a> <a href="shots/ch11_the_cattle_expedition_2_mid.jpg"><img src="shots/ch11_the_cattle_expedition_2_mid.jpg" width="150" title="stage the_wheel: skipping null"></a> <a href="shots/ch11_the_cattle_expedition_4_end.jpg"><img src="shots/ch11_the_cattle_expedition_4_end.jpg" width="150" title="passed: stage the_ask - skipping null"></a> |
| The Gandharva Grove<br>`ch11_the_gandharva_grove` | story | passed |  | 4 places, 6 people, 1 props | 64 s<br>724 game s | <a href="shots/ch11_the_gandharva_grove_1_start.jpg"><img src="shots/ch11_the_gandharva_grove_1_start.jpg" width="150" title="started (direct (trigger mission_passed)), stage p_march"></a> <a href="shots/ch11_the_gandharva_grove_4_end.jpg"><img src="shots/ch11_the_gandharva_grove_4_end.jpg" width="150" title="passed: stage p_end - skipping null"></a> |
| The Golden Plough<br>`ch11_the_golden_plough` | story | passed |  | 1 places, 13 people, 2 props | 153 s<br>177 game s | <a href="shots/ch11_the_golden_plough_1_start.jpg"><img src="shots/ch11_the_golden_plough_1_start.jpg" width="150" title="started (start blip (E)), stage weighing"></a> <a href="shots/ch11_the_golden_plough_2_mid.jpg"><img src="shots/ch11_the_golden_plough_2_mid.jpg" width="150" title="stage weighing: watch_scales: waiting"></a> <a href="shots/ch11_the_golden_plough_4_end.jpg"><img src="shots/ch11_the_golden_plough_4_end.jpg" width="150" title="passed: stage to_vidura - skipping c_vidura"></a> |
| Shakuni's Plot<br>`ch11_the_kings_regret` | story | passed |  | 9 people, 1 props | 94 s<br>213 game s | <a href="shots/ch11_the_kings_regret_1_start.jpg"><img src="shots/ch11_the_kings_regret_1_start.jpg" width="150" title="started (start blip (E)), stage kanaka_walks"></a> <a href="shots/ch11_the_kings_regret_2_mid.jpg"><img src="shots/ch11_the_kings_regret_2_mid.jpg" width="150" title="stage tell_vidura: window: a quick run unseen, 3 m to go"></a> <a href="shots/ch11_the_kings_regret_4_end.jpg"><img src="shots/ch11_the_kings_regret_4_end.jpg" width="150" title="passed: stage the_sage - skipping null"></a> |
| The Sindhu King's Raid<br>`ch11_the_sindhu_kings_raid` | story | passed |  | 3 places, 9 people | 53 s<br>420 game s | <a href="shots/ch11_the_sindhu_kings_raid_1_start.jpg"><img src="shots/ch11_the_sindhu_kings_raid_1_start.jpg" width="150" title="started (start blip (E)), stage p_hunt"></a> <a href="shots/ch11_the_sindhu_kings_raid_2_mid.jpg"><img src="shots/ch11_the_sindhu_kings_raid_2_mid.jpg" width="150" title="stage p_bring_back: skipping null"></a> <a href="shots/ch11_the_sindhu_kings_raid_4_end.jpg"><img src="shots/ch11_the_sindhu_kings_raid_4_end.jpg" width="150" title="passed: stage judgment - skipping null"></a> |
| The Women's Carts<br>`ch11_the_womens_carts` | story | passed |  | 1 places, 4 people | 204 s<br>438 game s | <a href="shots/ch11_the_womens_carts_1_start.jpg"><img src="shots/ch11_the_womens_carts_1_start.jpg" width="150" title="started (start blip (E)), stage out"></a> <a href="shots/ch11_the_womens_carts_2_mid.jpg"><img src="shots/ch11_the_womens_carts_2_mid.jpg" width="150" title="stage out: lead_carts 903 m to go"></a> <a href="shots/ch11_the_womens_carts_4_end.jpg"><img src="shots/ch11_the_womens_carts_4_end.jpg" width="150" title="passed: stage camp - home 7 m to go"></a> |
| The King's Regret<br>`ch11_vidura_sent_away` | story | passed |  | 7 people | 205 s<br>61 game s | <a href="shots/ch11_vidura_sent_away_1_start.jpg"><img src="shots/ch11_vidura_sent_away_1_start.jpg" width="150" title="started (start blip (E)), stage ladies_hair"></a> <a href="shots/ch11_vidura_sent_away_2_mid.jpg"><img src="shots/ch11_vidura_sent_away_2_mid.jpg" width="150" title="stage to_vidura: work: waiting"></a> <a href="shots/ch11_vidura_sent_away_4_end.jpg"><img src="shots/ch11_vidura_sent_away_4_end.jpg" width="150" title="passed: stage kings_night - creep: a quick run unseen, 4 m to go"></a> |

## Chapter 12 (15: 15 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| The Herds of Matsya<br>`ch12_deed_herds_of_matsya` | deed | passed |  | 3 places, 10 people | 75 s<br>145 game s | <a href="shots/ch12_deed_herds_of_matsya_1_start.jpg"><img src="shots/ch12_deed_herds_of_matsya_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage ride_out"></a> <a href="shots/ch12_deed_herds_of_matsya_2_mid.jpg"><img src="shots/ch12_deed_herds_of_matsya_2_mid.jpg" width="150" title="stage susharma: hold: holding on (120 / 120 s)"></a> <a href="shots/ch12_deed_herds_of_matsya_4_end.jpg"><img src="shots/ch12_deed_herds_of_matsya_4_end.jpg" width="150" title="passed: stage drive_home - skipping null"></a> |
| The Herds of Matsya: Scouting<br>`ch12_deed_herds_scout` | deed | passed |  | 3 places, 6 people, 2 props | 82 s<br>7 game s | <a href="shots/ch12_deed_herds_scout_1_start.jpg"><img src="shots/ch12_deed_herds_scout_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage trail"></a> <a href="shots/ch12_deed_herds_scout_2_mid.jpg"><img src="shots/ch12_deed_herds_scout_2_mid.jpg" width="150" title="stage count: ridge: to a hidden spot 50 m out"></a> <a href="shots/ch12_deed_herds_scout_4_end.jpg"><img src="shots/ch12_deed_herds_scout_4_end.jpg" width="150" title="passed: stage report - tantipala: talking to npc_sahadeva"></a> |
| Dry Wheels<br>`ch12_prep_chariot_wheels` | prep | passed |  | 4 places, 3 people, 3 props | 45 s<br>4 game s | <a href="shots/ch12_prep_chariot_wheels_4_end.jpg"><img src="shots/ch12_prep_chariot_wheels_4_end.jpg" width="150" title="passed: stage done_talk - skipping null"></a> |
| Drums and Torches<br>`ch12_prep_drums_and_torches` | prep | passed |  | 2 places, 5 people, 3 props | 67 s<br>10 game s | <a href="shots/ch12_prep_drums_and_torches_1_start.jpg"><img src="shots/ch12_prep_drums_and_torches_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage wrestle"></a> <a href="shots/ch12_prep_drums_and_torches_2_mid.jpg"><img src="shots/ch12_prep_drums_and_torches_2_mid.jpg" width="150" title="stage gather: skipping null"></a> <a href="shots/ch12_prep_drums_and_torches_4_end.jpg"><img src="shots/ch12_prep_drums_and_torches_4_end.jpg" width="150" title="passed: stage rehearse - waiting for the stage to end"></a> |
| The Stable Gate<br>`ch12_prep_the_stable_gate` | prep | passed |  | 3 places, 5 people, 2 props | 94 s<br>27 game s | <a href="shots/ch12_prep_the_stable_gate_1_start.jpg"><img src="shots/ch12_prep_the_stable_gate_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage the_key"></a> <a href="shots/ch12_prep_the_stable_gate_2_mid.jpg"><img src="shots/ch12_prep_the_stable_gate_2_mid.jpg" width="150" title="stage stablemaster: find_old: talking to npc_s_old_chamberlain"></a> <a href="shots/ch12_prep_the_stable_gate_4_end.jpg"><img src="shots/ch12_prep_the_stable_gate_4_end.jpg" width="150" title="passed: stage the_gate - return_key: a quick run unseen, 2 m to go"></a> |
| Blood on the Dice<br>`ch12_the_blood_on_the_dice` | story | passed |  | 5 places, 11 people, 2 props | 57 s<br>157 game s | <a href="shots/ch12_the_blood_on_the_dice_1_start.jpg"><img src="shots/ch12_the_blood_on_the_dice_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage watch_him"></a> <a href="shots/ch12_the_blood_on_the_dice_2_mid.jpg"><img src="shots/ch12_the_blood_on_the_dice_2_mid.jpg" width="150" title="stage watch_him: two_days: holding on (0 / 150 s)"></a> <a href="shots/ch12_the_blood_on_the_dice_4_end.jpg"><img src="shots/ch12_the_blood_on_the_dice_4_end.jpg" width="150" title="passed: stage thrones - skipping c_choice"></a> |
| The Cattle Raid<br>`ch12_the_cattle_raid` | story | passed |  | 3 places, 7 people, 2 props | 83 s<br>95 game s | <a href="shots/ch12_the_cattle_raid_1_start.jpg"><img src="shots/ch12_the_cattle_raid_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage round_up"></a> <a href="shots/ch12_the_cattle_raid_2_mid.jpg"><img src="shots/ch12_the_cattle_raid_2_mid.jpg" width="150" title="stage the_prince: waiting for the stage to end"></a> <a href="shots/ch12_the_cattle_raid_4_end.jpg"><img src="shots/ch12_the_cattle_raid_4_end.jpg" width="150" title="passed: stage report - skipping c_after"></a> |
| The Festival of Brahma<br>`ch12_the_festival_of_brahma` | story | passed |  | 1 places, 8 people | 67 s<br>13 game s | <a href="shots/ch12_the_festival_of_brahma_1_start.jpg"><img src="shots/ch12_the_festival_of_brahma_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage p_hire"></a> <a href="shots/ch12_the_festival_of_brahma_2_mid.jpg"><img src="shots/ch12_the_festival_of_brahma_2_mid.jpg" width="150" title="stage jimuta: skipping null"></a> <a href="shots/ch12_the_festival_of_brahma_4_end.jpg"><img src="shots/ch12_the_festival_of_brahma_4_end.jpg" width="150" title="passed: stage p_secret - skipping null"></a> |
| The New Sairandhri<br>`ch12_the_new_sairandhri` | story | passed |  | 4 places, 9 people, 1 props | 46 s<br>169 game s | <a href="shots/ch12_the_new_sairandhri_1_start.jpg"><img src="shots/ch12_the_new_sairandhri_1_start.jpg" width="150" title="started (start blip (E)), stage the_road"></a> <a href="shots/ch12_the_new_sairandhri_2_mid.jpg"><img src="shots/ch12_the_new_sairandhri_2_mid.jpg" width="150" title="stage rumours: caravan: following obj_cloth_caravan"></a> <a href="shots/ch12_the_new_sairandhri_4_end.jpg"><img src="shots/ch12_the_new_sairandhri_4_end.jpg" width="150" title="passed: stage night - skipping null"></a> |
| The Night Watch<br>`ch12_the_night_watch` | story | passed |  | 5 places, 4 people, 3 props | 44 s<br>712 game s | <a href="shots/ch12_the_night_watch_1_start.jpg"><img src="shots/ch12_the_night_watch_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage the_hall"></a> <a href="shots/ch12_the_night_watch_2_mid.jpg"><img src="shots/ch12_the_night_watch_2_mid.jpg" width="150" title="stage cremation_ground: follow_bier: following obj_bier"></a> <a href="shots/ch12_the_night_watch_4_end.jpg"><img src="shots/ch12_the_night_watch_4_end.jpg" width="150" title="passed: stage dawn - skipping null"></a> |
| The Conch at the Shami Tree<br>`ch12_the_northern_raid` | story | passed |  | 2 places, 4 people | 108 s<br>15 game s | <a href="shots/ch12_the_northern_raid_1_start.jpg"><img src="shots/ch12_the_northern_raid_1_start.jpg" width="150" title="started (start blip (E)), stage the_sleep"></a> <a href="shots/ch12_the_northern_raid_2_mid.jpg"><img src="shots/ch12_the_northern_raid_2_mid.jpg" width="150" title="stage the_sleep: wake: waiting"></a> <a href="shots/ch12_the_northern_raid_4_end.jpg"><img src="shots/ch12_the_northern_raid_4_end.jpg" width="150" title="passed: stage drive_home - skipping null"></a> |
| The Queen's Brother<br>`ch12_the_queens_brother` | story | passed |  | 3 places, 3 people, 2 props | 97 s<br>22 game s | <a href="shots/ch12_the_queens_brother_1_start.jpg"><img src="shots/ch12_the_queens_brother_1_start.jpg" width="150" title="started (start blip (E)), stage bath"></a> <a href="shots/ch12_the_queens_brother_2_mid.jpg"><img src="shots/ch12_the_queens_brother_2_mid.jpg" width="150" title="stage bath: dress_hair: waiting"></a> <a href="shots/ch12_the_queens_brother_4_end.jpg"><img src="shots/ch12_the_queens_brother_4_end.jpg" width="150" title="passed: stage bath - dress_hair: waiting"></a> |
| The Spies Return<br>`ch12_the_spies_return` | story | passed |  | 1 places, 5 people, 1 props | 66 s<br>3 game s | <a href="shots/ch12_the_spies_return_4_end.jpg"><img src="shots/ch12_the_spies_return_4_end.jpg" width="150" title="passed: stage council - skipping c_asked"></a> |
| Thirteen Days<br>`ch12_thirteen_days` | story | passed |  | 4 places, 4 people | 64 s<br>21 game s | <a href="shots/ch12_thirteen_days_1_start.jpg"><img src="shots/ch12_thirteen_days_1_start.jpg" width="150" title="started (start blip (E)), stage kitchen"></a> <a href="shots/ch12_thirteen_days_2_mid.jpg"><img src="shots/ch12_thirteen_days_2_mid.jpg" width="150" title="stage kitchen: to_garden: creeping unseen, 45 m to go"></a> <a href="shots/ch12_thirteen_days_4_end.jpg"><img src="shots/ch12_thirteen_days_4_end.jpg" width="150" title="passed: stage back - skipping c_queen"></a> |
| Wine from Kichaka's House<br>`ch12_wine_from_kichakas_house` | story | passed |  | 6 places, 9 people, 1 props | 88 s<br>136 game s | <a href="shots/ch12_wine_from_kichakas_house_1_start.jpg"><img src="shots/ch12_wine_from_kichakas_house_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage the_order"></a> <a href="shots/ch12_wine_from_kichakas_house_2_mid.jpg"><img src="shots/ch12_wine_from_kichakas_house_2_mid.jpg" width="150" title="stage the_court: waiting for the stage to end"></a> <a href="shots/ch12_wine_from_kichakas_house_4_end.jpg"><img src="shots/ch12_wine_from_kichakas_house_4_end.jpg" width="150" title="passed: stage empty_hall - girls 6 m to go"></a> |

## Chapter 13 (15: 15 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| The Envoy's Road<br>`ch13_deed_envoys_road` | deed | passed |  | 7 places, 14 people, 4 props | 92 s<br>217 game s | <a href="shots/ch13_deed_envoys_road_1_start.jpg"><img src="shots/ch13_deed_envoys_road_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage the_plan"></a> <a href="shots/ch13_deed_envoys_road_2_mid.jpg"><img src="shots/ch13_deed_envoys_road_2_mid.jpg" width="150" title="stage vrikasthala_bhanu: ferry_over 10 m to go"></a> <a href="shots/ch13_deed_envoys_road_4_end.jpg"><img src="shots/ch13_deed_envoys_road_4_end.jpg" width="150" title="passed: stage to_the_city - escort_city 15 m to go"></a> |
| The Envoy's Road: Riding Ahead<br>`ch13_deed_envoys_road_scout` | deed | passed |  | 6 places, 6 people, 4 props | 71 s<br>23 game s | <a href="shots/ch13_deed_envoys_road_scout_1_start.jpg"><img src="shots/ch13_deed_envoys_road_scout_1_start.jpg" width="150" title="started (start blip (E)), stage the_ferry"></a> <a href="shots/ch13_deed_envoys_road_scout_2_mid.jpg"><img src="shots/ch13_deed_envoys_road_scout_2_mid.jpg" width="150" title="stage watchers: waiting for the stage to end"></a> <a href="shots/ch13_deed_envoys_road_scout_4_end.jpg"><img src="shots/ch13_deed_envoys_road_scout_4_end.jpg" width="150" title="passed: stage vrikasthala - headman: talking to npc_x_vrikasthala_headman"></a> |
| The Mother's Message<br>`ch13_kuntis_message` | story | passed |  | 7 people, 1 props | 113 s<br>24 game s | <a href="shots/ch13_kuntis_message_1_start.jpg"><img src="shots/ch13_kuntis_message_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage the_question"></a> <a href="shots/ch13_kuntis_message_2_mid.jpg"><img src="shots/ch13_kuntis_message_2_mid.jpg" width="150" title="stage suta_quarter: skipping c_question"></a> <a href="shots/ch13_kuntis_message_4_end.jpg"><img src="shots/ch13_kuntis_message_4_end.jpg" width="150" title="passed: stage the_steps - skipping c_steps"></a> |
| The Envoy's Road: Marking the Ford<br>`ch13_prep_check_fords` | prep | passed |  | 3 places, 5 people, 2 props | 77 s<br>49 game s | <a href="shots/ch13_prep_check_fords_1_start.jpg"><img src="shots/ch13_prep_check_fords_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage stakes"></a> <a href="shots/ch13_prep_check_fords_2_mid.jpg"><img src="shots/ch13_prep_check_fords_2_mid.jpg" width="150" title="stage stakes: skipping c_wade"></a> <a href="shots/ch13_prep_check_fords_4_end.jpg"><img src="shots/ch13_prep_check_fords_4_end.jpg" width="150" title="passed: stage the_watcher - fighting npc_x_kanaka_watcher (hp -2)"></a> |
| The Envoy's Road: Riders for the Escort<br>`ch13_prep_escort_riders` | prep | passed |  | 1 places, 4 people, 3 props | 28 s<br>5 game s | <a href="shots/ch13_prep_escort_riders_4_end.jpg"><img src="shots/ch13_prep_escort_riders_4_end.jpg" width="150" title="passed: stage talk_riders - talk_bhadrasena: talking to npc_x_rider_bhadrasena"></a> |
| The Envoy's Road: Fresh Horses<br>`ch13_prep_fresh_horses` | prep | passed |  | 2 places, 5 people, 1 props | 90 s<br>96 game s | <a href="shots/ch13_prep_fresh_horses_1_start.jpg"><img src="shots/ch13_prep_fresh_horses_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage night_drive"></a> <a href="shots/ch13_prep_fresh_horses_2_mid.jpg"><img src="shots/ch13_prep_fresh_horses_2_mid.jpg" width="150" title="stage night_drive: fighting npc_x_ashu_rider (hp 66)"></a> <a href="shots/ch13_prep_fresh_horses_4_end.jpg"><img src="shots/ch13_prep_fresh_horses_4_end.jpg" width="150" title="passed: stage relay - skipping c_choice"></a> |
| The Night Road<br>`ch13_sanjayas_embassy_k` | story | passed |  | 3 places, 7 people, 1 props | 72 s<br>532 game s | <a href="shots/ch13_sanjayas_embassy_k_1_start.jpg"><img src="shots/ch13_sanjayas_embassy_k_1_start.jpg" width="150" title="started (start blip (E)), stage night_road"></a> <a href="shots/ch13_sanjayas_embassy_k_2_mid.jpg"><img src="shots/ch13_sanjayas_embassy_k_2_mid.jpg" width="150" title="stage kings_call: to_palace 1 m to go"></a> <a href="shots/ch13_sanjayas_embassy_k_4_end.jpg"><img src="shots/ch13_sanjayas_embassy_k_4_end.jpg" width="150" title="passed: stage assembly - guard_door: holding on (61 / 60 s)"></a> |
| The Envoy in Upaplavya<br>`ch13_sanjayas_embassy_p` | story | passed |  | 6 places, 9 people, 2 props | 93 s<br>662 game s | <a href="shots/ch13_sanjayas_embassy_p_1_start.jpg"><img src="shots/ch13_sanjayas_embassy_p_1_start.jpg" width="150" title="started (start blip (E)), stage meet_envoy"></a> <a href="shots/ch13_sanjayas_embassy_p_2_mid.jpg"><img src="shots/ch13_sanjayas_embassy_p_2_mid.jpg" width="150" title="stage hall_door: protect: holding on (75 / 75 s)"></a> <a href="shots/ch13_sanjayas_embassy_p_4_end.jpg"><img src="shots/ch13_sanjayas_embassy_p_4_end.jpg" width="150" title="passed: stage farewell - to_border 15 m to go"></a> |
| The Palisade of Eleven Armies<br>`ch13_the_camp_ditches_k` | story | passed |  | 5 places, 11 people, 2 props | 103 s<br>309 game s | <a href="shots/ch13_the_camp_ditches_k_1_start.jpg"><img src="shots/ch13_the_camp_ditches_k_1_start.jpg" width="150" title="started (start blip (E)), stage palisade"></a> <a href="shots/ch13_the_camp_ditches_k_2_mid.jpg"><img src="shots/ch13_the_camp_ditches_k_2_mid.jpg" width="150" title="stage uluka_ride: guard_tent: holding on (50 / 50 s)"></a> <a href="shots/ch13_the_camp_ditches_k_4_end.jpg"><img src="shots/ch13_the_camp_ditches_k_4_end.jpg" width="150" title="passed: stage karna_tent - bhanu: talking to npc_p_bhanu"></a> |
| Ditches by the Hiranvati<br>`ch13_the_camp_ditches_p` | story | passed |  | 4 places, 17 people, 3 props | 89 s<br>304 game s | <a href="shots/ch13_the_camp_ditches_p_1_start.jpg"><img src="shots/ch13_the_camp_ditches_p_1_start.jpg" width="150" title="started (start blip (E)), stage uluka"></a> <a href="shots/ch13_the_camp_ditches_p_2_mid.jpg"><img src="shots/ch13_the_camp_ditches_p_2_mid.jpg" width="150" title="stage uluka: guard_tent: holding on (2 / 50 s)"></a> <a href="shots/ch13_the_camp_ditches_p_4_end.jpg"><img src="shots/ch13_the_camp_ditches_p_4_end.jpg" width="150" title="passed: stage dawn - skipping null"></a> |
| Sanjaya's Embassy<br>`ch13_the_envoys_road_k` | story | passed |  | 3 places, 6 people, 1 props | 77 s<br>198 game s | <a href="shots/ch13_the_envoys_road_k_1_start.jpg"><img src="shots/ch13_the_envoys_road_k_1_start.jpg" width="150" title="started (start blip (E)), stage ride_out"></a> <a href="shots/ch13_the_envoys_road_k_2_mid.jpg"><img src="shots/ch13_the_envoys_road_k_2_mid.jpg" width="150" title="stage ferry: escort 15 m to go"></a> <a href="shots/ch13_the_envoys_road_k_4_end.jpg"><img src="shots/ch13_the_envoys_road_k_4_end.jpg" width="150" title="passed: stage the_message - skipping null"></a> |
| The Mother at the River<br>`ch13_the_mother_at_the_river` | story | passed |  | 2 places, 8 people, 1 props | 168 s<br>257 game s | <a href="shots/ch13_the_mother_at_the_river_1_start.jpg"><img src="shots/ch13_the_mother_at_the_river_1_start.jpg" width="150" title="started (start blip (E)), stage farewell"></a> <a href="shots/ch13_the_mother_at_the_river_2_mid.jpg"><img src="shots/ch13_the_mother_at_the_river_2_mid.jpg" width="150" title="stage the_bank: skipping c_drive"></a> <a href="shots/ch13_the_mother_at_the_river_4_end.jpg"><img src="shots/ch13_the_mother_at_the_river_4_end.jpg" width="150" title="passed: stage the_last - skipping null"></a> |
| The Plot in the Hall<br>`ch13_the_plot_in_the_hall` | story | passed |  | 14 people, 1 props | 155 s<br>168 game s | <a href="shots/ch13_the_plot_in_the_hall_1_start.jpg"><img src="shots/ch13_the_plot_in_the_hall_1_start.jpg" width="150" title="started (start blip (E)), stage to_gandhari"></a> <a href="shots/ch13_the_plot_in_the_hall_2_mid.jpg"><img src="shots/ch13_the_plot_in_the_hall_2_mid.jpg" width="150" title="stage follow: skipping null"></a> <a href="shots/ch13_the_plot_in_the_hall_4_end.jpg"><img src="shots/ch13_the_plot_in_the_hall_4_end.jpg" width="150" title="passed: stage alibi - hair: waiting"></a> |
| The Two Guests at Dwaraka<br>`ch13_the_two_guests_at_dwaraka` | story | passed |  | 6 places, 7 people | 116 s<br>29 game s | <a href="shots/ch13_the_two_guests_at_dwaraka_1_start.jpg"><img src="shots/ch13_the_two_guests_at_dwaraka_1_start.jpg" width="150" title="started (start blip (E)), stage race"></a> <a href="shots/ch13_the_two_guests_at_dwaraka_2_mid.jpg"><img src="shots/ch13_the_two_guests_at_dwaraka_2_mid.jpg" width="150" title="stage race: race_gate mark 1/1 174 m to go"></a> <a href="shots/ch13_the_two_guests_at_dwaraka_4_end.jpg"><img src="shots/ch13_the_two_guests_at_dwaraka_4_end.jpg" width="150" title="passed: stage home - skipping c_karna"></a> |
| The Wedding at Upaplavya<br>`ch13_the_wedding_at_upaplavya` | story | passed |  | 3 places, 3 people, 1 props | 67 s<br>12 game s | <a href="shots/ch13_the_wedding_at_upaplavya_1_start.jpg"><img src="shots/ch13_the_wedding_at_upaplavya_1_start.jpg" width="150" title="started (start blip (E)), stage bride"></a> <a href="shots/ch13_the_wedding_at_upaplavya_2_mid.jpg"><img src="shots/ch13_the_wedding_at_upaplavya_2_mid.jpg" width="150" title="stage bride: last_flower: waiting"></a> <a href="shots/ch13_the_wedding_at_upaplavya_4_end.jpg"><img src="shots/ch13_the_wedding_at_upaplavya_4_end.jpg" width="150" title="passed: stage bride - last_flower: waiting"></a> |

## Chapter 14 (12: 12 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| Linen for the Field<br>`ch14_linen_for_the_field` | story | passed |  | 5 people, 1 props | 157 s<br>28 game s | <a href="shots/ch14_linen_for_the_field_1_start.jpg"><img src="shots/ch14_linen_for_the_field_1_start.jpg" width="150" title="started (start blip (E)), stage tear"></a> <a href="shots/ch14_linen_for_the_field_2_mid.jpg"><img src="shots/ch14_linen_for_the_field_2_mid.jpg" width="150" title="stage tear: tear_strips: waiting"></a> <a href="shots/ch14_linen_for_the_field_4_end.jpg"><img src="shots/ch14_linen_for_the_field_4_end.jpg" width="150" title="passed: stage tear - tear_strips: waiting"></a> |
| The Eighth Day (The Horse of Gandhara)<br>`ch14_the_eighth_day_k` | story | passed |  | 6 places, 11 people, 1 props | 73 s<br>96 game s | <a href="shots/ch14_the_eighth_day_k_1_start.jpg"><img src="shots/ch14_the_eighth_day_k_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage charge"></a> <a href="shots/ch14_the_eighth_day_k_2_mid.jpg"><img src="shots/ch14_the_eighth_day_k_2_mid.jpg" width="150" title="stage charge: skipping c_charge"></a> <a href="shots/ch14_the_eighth_day_k_4_end.jpg"><img src="shots/ch14_the_eighth_day_k_4_end.jpg" width="150" title="passed: stage sunset - skipping c_dusk"></a> |
| The Eighth Day (Iravan's Charge)<br>`ch14_the_eighth_day_p` | story | passed |  | 5 places, 9 people, 2 props | 49 s<br>92 game s | <a href="shots/ch14_the_eighth_day_p_1_start.jpg"><img src="shots/ch14_the_eighth_day_p_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage charge"></a> <a href="shots/ch14_the_eighth_day_p_2_mid.jpg"><img src="shots/ch14_the_eighth_day_p_2_mid.jpg" width="150" title="stage break_horse: waiting for the stage to end"></a> <a href="shots/ch14_the_eighth_day_p_4_end.jpg"><img src="shots/ch14_the_eighth_day_p_4_end.jpg" width="150" title="passed: stage sunset - skipping c_dusk"></a> |
| The First Morning (Under the Grandsire)<br>`ch14_the_first_morning_k` | story | passed |  | 4 places, 10 people, 2 props | 56 s<br>248 game s | <a href="shots/ch14_the_first_morning_k_1_start.jpg"><img src="shots/ch14_the_first_morning_k_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage dawn"></a> <a href="shots/ch14_the_first_morning_k_2_mid.jpg"><img src="shots/ch14_the_first_morning_k_2_mid.jpg" width="150" title="stage the_walk: hold: waiting"></a> <a href="shots/ch14_the_first_morning_k_4_end.jpg"><img src="shots/ch14_the_first_morning_k_4_end.jpg" width="150" title="passed: stage sunset - skipping c_roll"></a> |
| The First Morning (With the Sons of Pandu)<br>`ch14_the_first_morning_p` | story | passed |  | 5 places, 9 people, 3 props | 80 s<br>187 game s | <a href="shots/ch14_the_first_morning_p_1_start.jpg"><img src="shots/ch14_the_first_morning_p_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage dawn"></a> <a href="shots/ch14_the_first_morning_p_2_mid.jpg"><img src="shots/ch14_the_first_morning_p_2_mid.jpg" width="150" title="stage the_walk: hold: waiting"></a> <a href="shots/ch14_the_first_morning_p_4_end.jpg"><img src="shots/ch14_the_first_morning_p_4_end.jpg" width="150" title="passed: stage sunset - skipping c_roll"></a> |
| The Grandsire's Secret (The Night Guard)<br>`ch14_the_grandsires_secret_k` | story | passed |  | 5 places, 9 people, 1 props | 104 s<br>270 game s | <a href="shots/ch14_the_grandsires_secret_k_1_start.jpg"><img src="shots/ch14_the_grandsires_secret_k_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage day9"></a> <a href="shots/ch14_the_grandsires_secret_k_2_mid.jpg"><img src="shots/ch14_the_grandsires_secret_k_2_mid.jpg" width="150" title="stage the_visit: watch: waiting"></a> <a href="shots/ch14_the_grandsires_secret_k_4_end.jpg"><img src="shots/ch14_the_grandsires_secret_k_4_end.jpg" width="150" title="passed: stage bed - ring: holding on (60 / 60 s)"></a> |
| The Grandsire's Secret (The Torch)<br>`ch14_the_grandsires_secret_p` | story | passed |  | 6 places, 9 people, 1 props | 90 s<br>279 game s | <a href="shots/ch14_the_grandsires_secret_p_1_start.jpg"><img src="shots/ch14_the_grandsires_secret_p_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage day9"></a> <a href="shots/ch14_the_grandsires_secret_p_2_mid.jpg"><img src="shots/ch14_the_grandsires_secret_p_2_mid.jpg" width="150" title="stage the_tent: lead 7 m to go"></a> <a href="shots/ch14_the_grandsires_secret_p_4_end.jpg"><img src="shots/ch14_the_grandsires_secret_p_4_end.jpg" width="150" title="passed: stage bed - ring: holding on (60 / 60 s)"></a> |
| The Healers for the Grandsire<br>`ch14_the_healers_for_the_grandsire` | story | passed |  | 2 places, 8 people, 1 props | 148 s<br>416 game s | <a href="shots/ch14_the_healers_for_the_grandsire_1_start.jpg"><img src="shots/ch14_the_healers_for_the_grandsire_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage store_room"></a> <a href="shots/ch14_the_healers_for_the_grandsire_2_mid.jpg"><img src="shots/ch14_the_healers_for_the_grandsire_2_mid.jpg" width="150" title="stage to_camp: waiting for the stage to end"></a> <a href="shots/ch14_the_healers_for_the_grandsire_4_end.jpg"><img src="shots/ch14_the_healers_for_the_grandsire_4_end.jpg" width="150" title="passed: stage the_wounded - skipping null"></a> |
| The Idle Chariot<br>`ch14_the_idle_chariot` | story | passed |  | 4 places, 8 people, 1 props | 103 s<br>9 game s | <a href="shots/ch14_the_idle_chariot_1_start.jpg"><img src="shots/ch14_the_idle_chariot_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage the_field"></a> <a href="shots/ch14_the_idle_chariot_2_mid.jpg"><img src="shots/ch14_the_idle_chariot_2_mid.jpg" width="150" title="stage the_field: skipping c_vikarna"></a> <a href="shots/ch14_the_idle_chariot_4_end.jpg"><img src="shots/ch14_the_idle_chariot_4_end.jpg" width="150" title="passed: stage to_bhishma - skipping null"></a> |
| The Kalinga Day<br>`ch14_the_kalinga_day` | story | passed |  | 5 places, 8 people, 1 props | 78 s<br>8 game s | <a href="shots/ch14_the_kalinga_day_1_start.jpg"><img src="shots/ch14_the_kalinga_day_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage the_order"></a> <a href="shots/ch14_the_kalinga_day_2_mid.jpg"><img src="shots/ch14_the_kalinga_day_2_mid.jpg" width="150" title="stage clash: skipping null"></a> <a href="shots/ch14_the_kalinga_day_4_end.jpg"><img src="shots/ch14_the_kalinga_day_4_end.jpg" width="150" title="passed: stage evening - skipping null"></a> |
| The News at Night<br>`ch14_the_news_at_night` | story | passed |  | 8 people, 1 props | 168 s<br>86 game s | <a href="shots/ch14_the_news_at_night_1_start.jpg"><img src="shots/ch14_the_news_at_night_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage whispers"></a> <a href="shots/ch14_the_news_at_night_2_mid.jpg"><img src="shots/ch14_the_news_at_night_2_mid.jpg" width="150" title="stage gate: light: waiting"></a> <a href="shots/ch14_the_news_at_night_4_end.jpg"><img src="shots/ch14_the_news_at_night_4_end.jpg" width="150" title="passed: stage gandhari - skipping null"></a> |
| The Boy in the Empty House<br>`side_re_deserter` | random_event | passed |  | 3 places, 2 people | 95 s<br>315 game s | <a href="shots/side_re_deserter_1_start.jpg"><img src="shots/side_re_deserter_1_start.jpg" width="150" title="started (direct (trigger random_spawn; not available: {&quot;type&quot;:&quot;chapter_at_least&quot;,&quot;value&quot;:14})), stage found"></a> <a href="shots/side_re_deserter_2_mid.jpg"><img src="shots/side_re_deserter_2_mid.jpg" width="150" title="stage river_path: bin 3 m to go"></a> <a href="shots/side_re_deserter_4_end.jpg"><img src="shots/side_re_deserter_4_end.jpg" width="150" title="passed: stage river_path - lead 5 m to go"></a> |

## Chapter 15 (12: 12 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| A Draught for the King<br>`ch15_a_draught_for_the_king` | story | passed |  | 7 people, 1 props | 117 s<br>29 game s | <a href="shots/ch15_a_draught_for_the_king_1_start.jpg"><img src="shots/ch15_a_draught_for_the_king_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage physician"></a> <a href="shots/ch15_a_draught_for_the_king_2_mid.jpg"><img src="shots/ch15_a_draught_for_the_king_2_mid.jpg" width="150" title="stage physician: down_stair 19 m to go"></a> <a href="shots/ch15_a_draught_for_the_king_4_end.jpg"><img src="shots/ch15_a_draught_for_the_king_4_end.jpg" width="150" title="passed: stage king - skipping null"></a> |
| A Hundred Paces (Kaurava side)<br>`ch15_ashvatthama_is_dead_k` | story | passed |  | 7 places, 11 people | 106 s<br>371 game s | <a href="shots/ch15_ashvatthama_is_dead_k_1_start.jpg"><img src="shots/ch15_ashvatthama_is_dead_k_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage dawn"></a> <a href="shots/ch15_ashvatthama_is_dead_k_2_mid.jpg"><img src="shots/ch15_ashvatthama_is_dead_k_2_mid.jpg" width="150" title="stage ride_back: find: talking to npc_ashvatthama"></a> <a href="shots/ch15_ashvatthama_is_dead_k_4_end.jpg"><img src="shots/ch15_ashvatthama_is_dead_k_4_end.jpg" width="150" title="passed: stage dusk - skipping null"></a> |
| Ashvatthama Is Dead (Pandava side)<br>`ch15_ashvatthama_is_dead_p` | story | passed |  | 6 places, 10 people, 1 props | 88 s<br>210 game s | <a href="shots/ch15_ashvatthama_is_dead_p_1_start.jpg"><img src="shots/ch15_ashvatthama_is_dead_p_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage dawn"></a> <a href="shots/ch15_ashvatthama_is_dead_p_2_mid.jpg"><img src="shots/ch15_ashvatthama_is_dead_p_2_mid.jpg" width="150" title="stage cry: path: holding on (45 / 45 s)"></a> <a href="shots/ch15_ashvatthama_is_dead_p_4_end.jpg"><img src="shots/ch15_ashvatthama_is_dead_p_4_end.jpg" width="150" title="passed: stage dusk - skipping null"></a> |
| Karna Takes the Field<br>`ch15_karna_takes_the_field` | story | passed |  | 7 places, 6 people, 1 props | 51 s<br>1214 game s | <a href="shots/ch15_karna_takes_the_field_1_start.jpg"><img src="shots/ch15_karna_takes_the_field_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage blessing"></a> <a href="shots/ch15_karna_takes_the_field_2_mid.jpg"><img src="shots/ch15_karna_takes_the_field_2_mid.jpg" width="150" title="stage first_charge: skipping null"></a> <a href="shots/ch15_karna_takes_the_field_4_end.jpg"><img src="shots/ch15_karna_takes_the_field_4_end.jpg" width="150" title="passed: stage dusk - skipping null"></a> |
| The Door of the Wheel (Kaurava side)<br>`ch15_outside_the_wheel_k` | story | passed |  | 5 places, 10 people, 3 props | 52 s<br>456 game s | <a href="shots/ch15_outside_the_wheel_k_1_start.jpg"><img src="shots/ch15_outside_the_wheel_k_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage breach"></a> <a href="shots/ch15_outside_the_wheel_k_2_mid.jpg"><img src="shots/ch15_outside_the_wheel_k_2_mid.jpg" width="150" title="stage hold_door: close 6 m to go"></a> <a href="shots/ch15_outside_the_wheel_k_4_end.jpg"><img src="shots/ch15_outside_the_wheel_k_4_end.jpg" width="150" title="passed: stage camp_news - skipping null"></a> |
| Outside the Wheel (Pandava side)<br>`ch15_outside_the_wheel_p` | story | passed |  | 5 places, 10 people, 3 props | 83 s<br>474 game s | <a href="shots/ch15_outside_the_wheel_p_1_start.jpg"><img src="shots/ch15_outside_the_wheel_p_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage charge"></a> <a href="shots/ch15_outside_the_wheel_p_2_mid.jpg"><img src="shots/ch15_outside_the_wheel_p_2_mid.jpg" width="150" title="stage outside: push: holding on (120 / 120 s)"></a> <a href="shots/ch15_outside_the_wheel_p_4_end.jpg"><img src="shots/ch15_outside_the_wheel_p_4_end.jpg" width="150" title="passed: stage vow - guard_tent: holding on (30 / 30 s)"></a> |
| The Elephant of Pragjyotisha (Kaurava side)<br>`ch15_the_elephant_screen_k` | story | passed |  | 5 places, 10 people, 1 props | 125 s<br>1678 game s | <a href="shots/ch15_the_elephant_screen_k_1_start.jpg"><img src="shots/ch15_the_elephant_screen_k_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage screen"></a> <a href="shots/ch15_the_elephant_screen_k_2_mid.jpg"><img src="shots/ch15_the_elephant_screen_k_2_mid.jpg" width="150" title="stage bhima: fighting npc_s_padati (hp -2)"></a> <a href="shots/ch15_the_elephant_screen_k_4_end.jpg"><img src="shots/ch15_the_elephant_screen_k_4_end.jpg" width="150" title="passed: stage dusk - skipping null"></a> |
| The Elephant of Pragjyotisha (Pandava side)<br>`ch15_the_elephant_screen_p` | story | passed |  | 6 places, 11 people, 2 props | 85 s<br>507 game s | <a href="shots/ch15_the_elephant_screen_p_1_start.jpg"><img src="shots/ch15_the_elephant_screen_p_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage hold_gap"></a> <a href="shots/ch15_the_elephant_screen_p_2_mid.jpg"><img src="shots/ch15_the_elephant_screen_p_2_mid.jpg" width="150" title="stage elephant: hold: holding on (120 / 120 s)"></a> <a href="shots/ch15_the_elephant_screen_p_4_end.jpg"><img src="shots/ch15_the_elephant_screen_p_4_end.jpg" width="150" title="passed: stage dusk - report: talking to npc_o_suketu"></a> |
| The Horse Lines at Night<br>`ch15_the_horse_lines_at_night` | story | passed |  | 3 places, 4 people, 1 props | 75 s<br>74 game s | <a href="shots/ch15_the_horse_lines_at_night_1_start.jpg"><img src="shots/ch15_the_horse_lines_at_night_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage river"></a> <a href="shots/ch15_the_horse_lines_at_night_2_mid.jpg"><img src="shots/ch15_the_horse_lines_at_night_2_mid.jpg" width="150" title="stage river: skipping c_river"></a> <a href="shots/ch15_the_horse_lines_at_night_4_end.jpg"><img src="shots/ch15_the_horse_lines_at_night_4_end.jpg" width="150" title="passed: stage bind - bind: waiting"></a> |
| The Needle's Eye<br>`ch15_the_needles_eye` | story | passed |  | 3 places, 4 people | 91 s<br>142 game s | <a href="shots/ch15_the_needles_eye_1_start.jpg"><img src="shots/ch15_the_needles_eye_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage horses"></a> <a href="shots/ch15_the_needles_eye_2_mid.jpg"><img src="shots/ch15_the_needles_eye_2_mid.jpg" width="150" title="stage horses: skipping c_horses"></a> <a href="shots/ch15_the_needles_eye_4_end.jpg"><img src="shots/ch15_the_needles_eye_4_end.jpg" width="150" title="passed: stage sunset - resupply 8 m to go"></a> |
| The Night of Torches<br>`ch15_the_night_of_torches` | story | passed |  | 5 places, 4 people, 1 props | 54 s<br>244 game s | <a href="shots/ch15_the_night_of_torches_1_start.jpg"><img src="shots/ch15_the_night_of_torches_1_start.jpg" width="150" title="started (start blip (E)), stage torches"></a> <a href="shots/ch15_the_night_of_torches_2_mid.jpg"><img src="shots/ch15_the_night_of_torches_2_mid.jpg" width="150" title="stage the_dart: night_drive: following npc_karna"></a> <a href="shots/ch15_the_night_of_torches_4_end.jpg"><img src="shots/ch15_the_night_of_torches_4_end.jpg" width="150" title="passed: stage after - skipping null"></a> |
| Word for the House of Vidura<br>`ch15_word_for_the_house_of_vidura` | story | passed |  | 6 people, 1 props | 202 s<br>55 game s | <a href="shots/ch15_word_for_the_house_of_vidura_1_start.jpg"><img src="shots/ch15_word_for_the_house_of_vidura_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage slip_out"></a> <a href="shots/ch15_word_for_the_house_of_vidura_2_mid.jpg"><img src="shots/ch15_word_for_the_house_of_vidura_2_mid.jpg" width="150" title="stage servants_door: corridor: a quick run unseen, 5 m to go"></a> <a href="shots/ch15_word_for_the_house_of_vidura_4_end.jpg"><img src="shots/ch15_word_for_the_house_of_vidura_4_end.jpg" width="150" title="passed: stage return - back_in: a quick run unseen, 5 m to go"></a> |

## Chapter 16 (9: 9 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| Kripa's Counsel<br>`ch16_kripas_counsel` | story | passed |  | 3 places, 2 people, 1 props | 66 s<br>30 game s | <a href="shots/ch16_kripas_counsel_1_start.jpg"><img src="shots/ch16_kripas_counsel_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage oil"></a> <a href="shots/ch16_kripas_counsel_2_mid.jpg"><img src="shots/ch16_kripas_counsel_2_mid.jpg" width="150" title="stage oil: skipping c_council"></a> <a href="shots/ch16_kripas_counsel_4_end.jpg"><img src="shots/ch16_kripas_counsel_4_end.jpg" width="150" title="passed: stage report - skipping c_queen"></a> |
| Shalya Takes the Reins<br>`ch16_shalya_takes_the_reins` | story | passed |  | 4 places, 6 people, 1 props | 80 s<br>291 game s | <a href="shots/ch16_shalya_takes_the_reins_1_start.jpg"><img src="shots/ch16_shalya_takes_the_reins_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage harness"></a> <a href="shots/ch16_shalya_takes_the_reins_2_mid.jpg"><img src="shots/ch16_shalya_takes_the_reins_2_mid.jpg" width="150" title="stage duhshasana: follow: following npc_karna"></a> <a href="shots/ch16_shalya_takes_the_reins_4_end.jpg"><img src="shots/ch16_shalya_takes_the_reins_4_end.jpg" width="150" title="passed: stage charge - skipping null"></a> |
| The Arrow Carrier (Kaurava side)<br>`ch16_the_arrow_carrier_k` | story | passed |  | 7 places, 8 people | 69 s<br>46 game s | <a href="shots/ch16_the_arrow_carrier_k_1_start.jpg"><img src="shots/ch16_the_arrow_carrier_k_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage carry"></a> <a href="shots/ch16_the_arrow_carrier_k_2_mid.jpg"><img src="shots/ch16_the_arrow_carrier_k_2_mid.jpg" width="150" title="stage spare: runs: picking up item_arrow_bundles_6"></a> <a href="shots/ch16_the_arrow_carrier_k_4_end.jpg"><img src="shots/ch16_the_arrow_carrier_k_4_end.jpg" width="150" title="passed: stage tent - guard: holding on (40 / 40 s)"></a> |
| The Arrow Carrier (Pandava side)<br>`ch16_the_arrow_carrier_p` | story | passed |  | 6 places, 9 people | 54 s<br>940 game s | <a href="shots/ch16_the_arrow_carrier_p_1_start.jpg"><img src="shots/ch16_the_arrow_carrier_p_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage carry"></a> <a href="shots/ch16_the_arrow_carrier_p_2_mid.jpg"><img src="shots/ch16_the_arrow_carrier_p_2_mid.jpg" width="150" title="stage spare: runs: picking up item_arrow_bundles_6"></a> <a href="shots/ch16_the_arrow_carrier_p_4_end.jpg"><img src="shots/ch16_the_arrow_carrier_p_4_end.jpg" width="150" title="passed: stage tent - turn_away: talking to npc_s_padati"></a> |
| The Road of the Women<br>`ch16_the_road_of_the_women` | story | passed |  | 3 places, 12 people | 81 s<br>519 game s | <a href="shots/ch16_the_road_of_the_women_1_start.jpg"><img src="shots/ch16_the_road_of_the_women_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage gather"></a> <a href="shots/ch16_the_road_of_the_women_2_mid.jpg"><img src="shots/ch16_the_road_of_the_women_2_mid.jpg" width="150" title="stage deserters: lead 25 m to go"></a> <a href="shots/ch16_the_road_of_the_women_4_end.jpg"><img src="shots/ch16_the_road_of_the_women_4_end.jpg" width="150" title="passed: stage palace - to_queen 1 m to go"></a> |
| The Search at the Lake (Kaurava side)<br>`ch16_the_search_at_the_lake_k` | story | passed |  | 7 places, 12 people | 107 s<br>1634 game s | <a href="shots/ch16_the_search_at_the_lake_k_1_start.jpg"><img src="shots/ch16_the_search_at_the_lake_k_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage shalya"></a> <a href="shots/ch16_the_search_at_the_lake_k_2_mid.jpg"><img src="shots/ch16_the_search_at_the_lake_k_2_mid.jpg" width="150" title="stage reeds: to_lake: following npc_kripa"></a> <a href="shots/ch16_the_search_at_the_lake_k_4_end.jpg"><img src="shots/ch16_the_search_at_the_lake_k_4_end.jpg" width="150" title="passed: stage friend - skipping c_kshema"></a> |
| The Search at the Lake (Pandava side)<br>`ch16_the_search_at_the_lake_p` | story | passed |  | 8 places, 10 people | 105 s<br>1093 game s | <a href="shots/ch16_the_search_at_the_lake_p_1_start.jpg"><img src="shots/ch16_the_search_at_the_lake_p_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage shalya"></a> <a href="shots/ch16_the_search_at_the_lake_p_2_mid.jpg"><img src="shots/ch16_the_search_at_the_lake_p_2_mid.jpg" width="150" title="stage water: skipping c_hunters"></a> <a href="shots/ch16_the_search_at_the_lake_p_4_end.jpg"><img src="shots/ch16_the_search_at_the_lake_p_4_end.jpg" width="150" title="passed: stage dusk - skipping c_kshema"></a> |
| The Sunken Wheel<br>`ch16_the_sunken_wheel` | story | passed |  | 6 places, 5 people, 2 props | 88 s<br>171 game s | <a href="shots/ch16_the_sunken_wheel_1_start.jpg"><img src="shots/ch16_the_sunken_wheel_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage duel_ground"></a> <a href="shots/ch16_the_sunken_wheel_2_mid.jpg"><img src="shots/ch16_the_sunken_wheel_2_mid.jpg" width="150" title="stage take_home: skipping null"></a> <a href="shots/ch16_the_sunken_wheel_4_end.jpg"><img src="shots/ch16_the_sunken_wheel_4_end.jpg" width="150" title="passed: stage camp - skipping c_secret"></a> |
| Water for the Women's Tents<br>`ch16_water_for_the_womens_tents` | story | passed |  | 3 places, 3 people, 1 props | 66 s<br>57 game s | <a href="shots/ch16_water_for_the_womens_tents_1_start.jpg"><img src="shots/ch16_water_for_the_womens_tents_1_start.jpg" width="150" title="started (start blip (E)), stage river"></a> <a href="shots/ch16_water_for_the_womens_tents_2_mid.jpg"><img src="shots/ch16_water_for_the_womens_tents_2_mid.jpg" width="150" title="stage river: lead_maids 191 m to go"></a> <a href="shots/ch16_water_for_the_womens_tents_4_end.jpg"><img src="shots/ch16_water_for_the_womens_tents_4_end.jpg" width="150" title="passed: stage stores - meet_widow: talking to npc_x_young_widow"></a> |

## Chapter 17 (12: 12 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| The Night Raid<br>`ch17_deed_night_raid` | deed | passed |  | 9 places, 13 people, 2 props | 92 s<br>540 game s | <a href="shots/ch17_deed_night_raid_1_start.jpg"><img src="shots/ch17_deed_night_raid_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage p_gate_watch"></a> <a href="shots/ch17_deed_night_raid_2_mid.jpg"><img src="shots/ch17_deed_night_raid_2_mid.jpg" width="150" title="stage p_news: skipping c_p_prisoner"></a> <a href="shots/ch17_deed_night_raid_4_end.jpg"><img src="shots/ch17_deed_night_raid_4_end.jpg" width="150" title="passed: stage p_news - ride 10 m to go"></a> |
| The Night Raid: The Last Evening<br>`ch17_deed_night_raid_scout` | deed | passed |  | 8 places, 6 people, 1 props | 52 s<br>10 game s | <a href="shots/ch17_deed_night_raid_scout_1_start.jpg"><img src="shots/ch17_deed_night_raid_scout_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage p_ride_out"></a> <a href="shots/ch17_deed_night_raid_scout_2_mid.jpg"><img src="shots/ch17_deed_night_raid_scout_2_mid.jpg" width="150" title="stage p_report: waiting for the stage to end"></a> <a href="shots/ch17_deed_night_raid_scout_4_end.jpg"><img src="shots/ch17_deed_night_raid_scout_4_end.jpg" width="150" title="passed: stage p_report - report: talking to npc_o_suketu"></a> |
| Fuel for the Pyres<br>`ch17_fuel_for_the_pyres` | story | passed |  | 2 places, 3 people, 1 props | 92 s<br>27 game s | <a href="shots/ch17_fuel_for_the_pyres_1_start.jpg"><img src="shots/ch17_fuel_for_the_pyres_1_start.jpg" width="150" title="started (start blip (E)), stage names"></a> <a href="shots/ch17_fuel_for_the_pyres_2_mid.jpg"><img src="shots/ch17_fuel_for_the_pyres_2_mid.jpg" width="150" title="stage names: learn_names: waiting"></a> <a href="shots/ch17_fuel_for_the_pyres_4_end.jpg"><img src="shots/ch17_fuel_for_the_pyres_4_end.jpg" width="150" title="passed: stage names - meet_widow: talking to npc_x_unknown_widow"></a> |
| The Gap in the Ditch<br>`ch17_prep_the_ditch_gap` | prep | passed |  | 3 places, 3 people, 2 props | 51 s<br>19 game s | <a href="shots/ch17_prep_the_ditch_gap_1_start.jpg"><img src="shots/ch17_prep_the_ditch_gap_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage k_creep"></a> <a href="shots/ch17_prep_the_ditch_gap_2_mid.jpg"><img src="shots/ch17_prep_the_ditch_gap_2_mid.jpg" width="150" title="stage k_back: skipping c_k_stakes"></a> <a href="shots/ch17_prep_the_ditch_gap_4_end.jpg"><img src="shots/ch17_prep_the_ditch_gap_4_end.jpg" width="150" title="passed: stage k_back - word: talking to npc_kritavarma"></a> |
| The Sleeping Watch<br>`ch17_prep_the_sleeping_watch` | prep | passed |  | 3 places, 2 people | 74 s<br>37 game s | <a href="shots/ch17_prep_the_sleeping_watch_1_start.jpg"><img src="shots/ch17_prep_the_sleeping_watch_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage k_conch"></a> <a href="shots/ch17_prep_the_sleeping_watch_2_mid.jpg"><img src="shots/ch17_prep_the_sleeping_watch_2_mid.jpg" width="150" title="stage k_back: find: a quick run unseen, 6 m to go"></a> <a href="shots/ch17_prep_the_sleeping_watch_4_end.jpg"><img src="shots/ch17_prep_the_sleeping_watch_4_end.jpg" width="150" title="passed: stage k_back - back: a quick run unseen, 15 m to go"></a> |
| The Blind King's Road<br>`ch17_the_blind_kings_road_k` | story | passed |  | 4 places, 17 people, 1 props | 91 s<br>60 game s | <a href="shots/ch17_the_blind_kings_road_k_1_start.jpg"><img src="shots/ch17_the_blind_kings_road_k_1_start.jpg" width="150" title="started (start blip (E)), stage the_road"></a> <a href="shots/ch17_the_blind_kings_road_k_2_mid.jpg"><img src="shots/ch17_the_blind_kings_road_k_2_mid.jpg" width="150" title="stage the_three: citizens: talking to npc_a_townsman"></a> <a href="shots/ch17_the_blind_kings_road_k_4_end.jpg"><img src="shots/ch17_the_blind_kings_road_k_4_end.jpg" width="150" title="passed: stage the_meeting - skipping null"></a> |
| The Guest by Night<br>`ch17_the_guest_by_night` | story | passed |  | 15 people, 1 props | 92 s<br>570 game s | <a href="shots/ch17_the_guest_by_night_1_start.jpg"><img src="shots/ch17_the_guest_by_night_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage lamps"></a> <a href="shots/ch17_the_guest_by_night_2_mid.jpg"><img src="shots/ch17_the_guest_by_night_2_mid.jpg" width="150" title="stage the_door: lead 1 m to go"></a> <a href="shots/ch17_the_guest_by_night_4_end.jpg"><img src="shots/ch17_the_guest_by_night_4_end.jpg" width="150" title="passed: stage report - skipping c_vidura"></a> |
| The Jewel of Drona's Son<br>`ch17_the_jewel_p` | story | passed |  | 4 places, 10 people, 1 props | 51 s<br>262 game s | <a href="shots/ch17_the_jewel_p_1_start.jpg"><img src="shots/ch17_the_jewel_p_1_start.jpg" width="150" title="started (start blip (E)), stage the_queen"></a> <a href="shots/ch17_the_jewel_p_2_mid.jpg"><img src="shots/ch17_the_jewel_p_2_mid.jpg" width="150" title="stage the_village: keep_up: following npc_bhima"></a> <a href="shots/ch17_the_jewel_p_4_end.jpg"><img src="shots/ch17_the_jewel_p_4_end.jpg" width="150" title="passed: stage the_jewel - escort_home 15 m to go"></a> |
| The Last Chariot<br>`ch17_the_last_chariot` | story | passed |  | 4 places, 5 people, 1 props | 93 s<br>10 game s | <a href="shots/ch17_the_last_chariot_1_start.jpg"><img src="shots/ch17_the_last_chariot_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage to_lake"></a> <a href="shots/ch17_the_last_chariot_2_mid.jpg"><img src="shots/ch17_the_last_chariot_2_mid.jpg" width="150" title="stage to_lake: waiting for the stage to end"></a> <a href="shots/ch17_the_last_chariot_4_end.jpg"><img src="shots/ch17_the_last_chariot_4_end.jpg" width="150" title="passed: stage the_king - fill_pot: picking up (1 left)"></a> |
| The Owl and the Crows<br>`ch17_the_owl_and_the_crows` | story | passed |  | 4 places, 4 people, 1 props | 83 s<br>216 game s | <a href="shots/ch17_the_owl_and_the_crows_1_start.jpg"><img src="shots/ch17_the_owl_and_the_crows_1_start.jpg" width="150" title="started (start blip (E)), stage the_watch"></a> <a href="shots/ch17_the_owl_and_the_crows_2_mid.jpg"><img src="shots/ch17_the_owl_and_the_crows_2_mid.jpg" width="150" title="stage council: watch: waiting"></a> <a href="shots/ch17_the_owl_and_the_crows_4_end.jpg"><img src="shots/ch17_the_owl_and_the_crows_4_end.jpg" width="150" title="passed: stage the_dawn - skipping null"></a> |
| The Women on the Field<br>`ch17_the_women_on_the_field` | story | passed |  | 4 places, 14 people, 1 props | 98 s<br>1195 game s | <a href="shots/ch17_the_women_on_the_field_1_start.jpg"><img src="shots/ch17_the_women_on_the_field_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage the_field"></a> <a href="shots/ch17_the_women_on_the_field_2_mid.jpg"><img src="shots/ch17_the_women_on_the_field_2_mid.jpg" width="150" title="stage the_looter: water 4 m to go"></a> <a href="shots/ch17_the_women_on_the_field_4_end.jpg"><img src="shots/ch17_the_women_on_the_field_4_end.jpg" width="150" title="passed: stage the_curse - skipping null"></a> |
| Water for Karna<br>`ch17_water_for_karna` | story | passed |  | 4 places, 6 people, 3 props | 71 s<br>34 game s | <a href="shots/ch17_water_for_karna_1_start.jpg"><img src="shots/ch17_water_for_karna_1_start.jpg" width="150" title="started (start blip (E)), stage the_order"></a> <a href="shots/ch17_water_for_karna_2_mid.jpg"><img src="shots/ch17_water_for_karna_2_mid.jpg" width="150" title="stage to_the_pyre: waiting for the stage to end"></a> <a href="shots/ch17_water_for_karna_4_end.jpg"><img src="shots/ch17_water_for_karna_4_end.jpg" width="150" title="passed: stage the_rites - skipping null"></a> |

## Chapter 18 (9: 9 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| A Month by the Ganga<br>`ch18_a_month_by_the_ganga` | story | passed |  | 2 people, 1 props | 168 s<br>22 game s | <a href="shots/ch18_a_month_by_the_ganga_1_start.jpg"><img src="shots/ch18_a_month_by_the_ganga_1_start.jpg" width="150" title="started (start blip (E)), stage camp"></a> <a href="shots/ch18_a_month_by_the_ganga_2_mid.jpg"><img src="shots/ch18_a_month_by_the_ganga_2_mid.jpg" width="150" title="stage camp: fetch_water: waiting"></a> <a href="shots/ch18_a_month_by_the_ganga_4_end.jpg"><img src="shots/ch18_a_month_by_the_ganga_4_end.jpg" width="150" title="passed: stage gandhari - go_gandhari: talking to npc_gandhari"></a> |
| The Caravan from Dwaraka<br>`ch18_the_caravan_from_dwaraka` | story | passed |  | 6 places, 14 people, 1 props | 82 s<br>269 game s | <a href="shots/ch18_the_caravan_from_dwaraka_1_start.jpg"><img src="shots/ch18_the_caravan_from_dwaraka_1_start.jpg" width="150" title="started (direct (trigger message_received)), stage the_sea"></a> <a href="shots/ch18_the_caravan_from_dwaraka_2_mid.jpg"><img src="shots/ch18_the_caravan_from_dwaraka_2_mid.jpg" width="150" title="stage shore_road: vasanti_houses 25 m to go"></a> <a href="shots/ch18_the_caravan_from_dwaraka_4_end.jpg"><img src="shots/ch18_the_caravan_from_dwaraka_4_end.jpg" width="150" title="passed: stage the_departure - skipping c_three"></a> |
| The Forest Fire<br>`ch18_the_forest_fire` | story | passed |  | 4 places, 7 people, 2 props | 159 s<br>582 game s | <a href="shots/ch18_the_forest_fire_1_start.jpg"><img src="shots/ch18_the_forest_fire_1_start.jpg" width="150" title="started (start blip (E)), stage leaving"></a> <a href="shots/ch18_the_forest_fire_2_mid.jpg"><img src="shots/ch18_the_forest_fire_2_mid.jpg" width="150" title="stage vidura_walks: fire: waiting"></a> <a href="shots/ch18_the_forest_fire_4_end.jpg"><img src="shots/ch18_the_forest_fire_4_end.jpg" width="150" title="passed: stage farewell - skipping null"></a> |
| The Old King's Gifts<br>`ch18_the_old_kings_gifts` | story | passed |  | 7 people, 1 props | 103 s<br>261 game s | <a href="shots/ch18_the_old_kings_gifts_1_start.jpg"><img src="shots/ch18_the_old_kings_gifts_1_start.jpg" width="150" title="started (start blip (E)), stage listen"></a> <a href="shots/ch18_the_old_kings_gifts_2_mid.jpg"><img src="shots/ch18_the_old_kings_gifts_2_mid.jpg" width="150" title="stage listen: stand: waiting"></a> <a href="shots/ch18_the_old_kings_gifts_4_end.jpg"><img src="shots/ch18_the_old_kings_gifts_4_end.jpg" width="150" title="passed: stage the_ghat - skipping c_gifts"></a> |
| The Old King's Vow<br>`ch18_the_old_kings_vow` | story | passed |  | 2 people, 1 props | 158 s<br>22 game s | <a href="shots/ch18_the_old_kings_vow_1_start.jpg"><img src="shots/ch18_the_old_kings_vow_1_start.jpg" width="150" title="started (start blip (E)), stage beds"></a> <a href="shots/ch18_the_old_kings_vow_2_mid.jpg"><img src="shots/ch18_the_old_kings_vow_2_mid.jpg" width="150" title="stage beds: make_beds: waiting"></a> <a href="shots/ch18_the_old_kings_vow_4_end.jpg"><img src="shots/ch18_the_old_kings_vow_4_end.jpg" width="150" title="passed: stage beds - make_beds: waiting"></a> |
| The Son at Manipura<br>`ch18_the_son_at_manipura` | story | passed |  | 4 places, 8 people | 27 s<br>3 game s | <a href="shots/ch18_the_son_at_manipura_4_end.jpg"><img src="shots/ch18_the_son_at_manipura_4_end.jpg" width="150" title="passed: stage the_gem - skipping c_song"></a> |
| The Song for Karna<br>`ch18_the_song_for_karna` | story | passed |  | 2 people | 89 s<br>23 game s | <a href="shots/ch18_the_song_for_karna_1_start.jpg"><img src="shots/ch18_the_song_for_karna_1_start.jpg" width="150" title="started (direct (trigger enter_blip)), stage hall"></a> <a href="shots/ch18_the_song_for_karna_2_mid.jpg"><img src="shots/ch18_the_song_for_karna_2_mid.jpg" width="150" title="stage song: tune: waiting"></a> <a href="shots/ch18_the_song_for_karna_4_end.jpg"><img src="shots/ch18_the_song_for_karna_4_end.jpg" width="150" title="passed: stage after - skipping null"></a> |
| The Turning of the Sun<br>`ch18_the_turning_of_the_sun` | story | passed |  | 2 places, 10 people, 2 props | 98 s<br>467 game s | <a href="shots/ch18_the_turning_of_the_sun_1_start.jpg"><img src="shots/ch18_the_turning_of_the_sun_1_start.jpg" width="150" title="started (start blip (E)), stage the_road"></a> <a href="shots/ch18_the_turning_of_the_sun_2_mid.jpg"><img src="shots/ch18_the_turning_of_the_sun_2_mid.jpg" width="150" title="stage the_bed: grief: talking to npc_x_road_widow"></a> <a href="shots/ch18_the_turning_of_the_sun_4_end.jpg"><img src="shots/ch18_the_turning_of_the_sun_4_end.jpg" width="150" title="passed: stage the_offer - skipping c_offer"></a> |
| The White Horse<br>`ch18_the_white_horse` | story | passed |  | 5 places, 11 people | 78 s<br>169 game s | <a href="shots/ch18_the_white_horse_1_start.jpg"><img src="shots/ch18_the_white_horse_1_start.jpg" width="150" title="started (start blip (E)), stage wander"></a> <a href="shots/ch18_the_white_horse_2_mid.jpg"><img src="shots/ch18_the_white_horse_2_mid.jpg" width="150" title="stage village: marsh: holding on (60 / 60 s)"></a> <a href="shots/ch18_the_white_horse_4_end.jpg"><img src="shots/ch18_the_white_horse_4_end.jpg" width="150" title="passed: stage sindhu - fight: holding on (90 / 90 s)"></a> |

## Side missions (35: 35 passed)

| mission | kind | result | where it stopped / why | stand-ins | time | pictures |
|---|---|---|---|---|---:|---|
| Archery Contest at the School Range<br>`side_act_archery_contest` | activity | passed |  | 2 people, 3 props | 139 s<br>9 game s | <a href="shots/side_act_archery_contest_1_start.jpg"><img src="shots/side_act_archery_contest_1_start.jpg" width="150" title="started (start blip (E)), stage swing"></a> <a href="shots/side_act_archery_contest_2_mid.jpg"><img src="shots/side_act_archery_contest_2_mid.jpg" width="150" title="stage swing: skipping null"></a> <a href="shots/side_act_archery_contest_4_end.jpg"><img src="shots/side_act_archery_contest_4_end.jpg" width="150" title="passed: stage results - prize: talking to npc_o_armoury_master"></a> |
| Chariot Race on the Arena Road<br>`side_act_chariot_race` | activity | passed |  | 3 places, 4 people | 104 s<br>404 game s | <a href="shots/side_act_chariot_race_1_start.jpg"><img src="shots/side_act_chariot_race_1_start.jpg" width="150" title="started (direct (trigger enter_blip; not available: {&quot;type&quot;:&quot;chapter_at_least&quot;,&quot;value&quot;:3} {&quot;type&quot;:&quot;nishka_at_least&quot;,&quot;value&quot;:1})), stage race"></a> <a href="shots/side_act_chariot_race_2_mid.jpg"><img src="shots/side_act_chariot_race_2_mid.jpg" width="150" title="stage race: skipping c_entry"></a> <a href="shots/side_act_chariot_race_4_end.jpg"><img src="shots/side_act_chariot_race_4_end.jpg" width="150" title="passed: stage results - prize: talking to npc_o_arena_master"></a> |
| Prayaschitta<br>`side_act_prayaschitta` | activity | passed |  | 2 people | 108 s<br>45 game s | <a href="shots/side_act_prayaschitta_1_start.jpg"><img src="shots/side_act_prayaschitta_1_start.jpg" width="150" title="started (direct (trigger enter_blip; not available: {&quot;type&quot;:&quot;dharma_at_most&quot;,&quot;value&quot;:-21})), stage stand_in_water"></a> <a href="shots/side_act_prayaschitta_2_mid.jpg"><img src="shots/side_act_prayaschitta_2_mid.jpg" width="150" title="stage the_gift: stand: waiting"></a> <a href="shots/side_act_prayaschitta_4_end.jpg"><img src="shots/side_act_prayaschitta_4_end.jpg" width="150" title="passed: stage the_gift - skipping c_gift"></a> |
| Wrestling in the Sand Ring<br>`side_act_wrestling_bout` | activity | passed |  | 3 people | 176 s<br>13 game s | <a href="shots/side_act_wrestling_bout_1_start.jpg"><img src="shots/side_act_wrestling_bout_1_start.jpg" width="150" title="started (direct (trigger enter_blip; not available: {&quot;type&quot;:&quot;chapter_at_least&quot;,&quot;value&quot;:2})), stage bout1"></a> <a href="shots/side_act_wrestling_bout_2_mid.jpg"><img src="shots/side_act_wrestling_bout_2_mid.jpg" width="150" title="stage bout2: skipping c_go_on_1"></a> <a href="shots/side_act_wrestling_bout_4_end.jpg"><img src="shots/side_act_wrestling_bout_4_end.jpg" width="150" title="passed: stage done - purse: talking to npc_o_arena_master"></a> |
| Palagala: The Chamberlain's Word<br>`side_courier_palace` | job | passed |  | 3 people | 119 s<br>8 game s | <a href="shots/side_courier_palace_1_start.jpg"><img src="shots/side_courier_palace_1_start.jpg" width="150" title="started (direct (trigger talk_to_npc)), stage learn_message"></a> <a href="shots/side_courier_palace_2_mid.jpg"><img src="shots/side_courier_palace_2_mid.jpg" width="150" title="stage at_the_steps: waiting for the stage to end"></a> <a href="shots/side_courier_palace_4_end.jpg"><img src="shots/side_courier_palace_4_end.jpg" width="150" title="passed: stage return - skipping null"></a> |
| Gopa: A Day with the Herd<br>`side_job_gopa` | job | passed |  | 3 places, 2 people, 2 props | 87 s<br>635 game s | <a href="shots/side_job_gopa_1_start.jpg"><img src="shots/side_job_gopa_1_start.jpg" width="150" title="started (direct (trigger talk_to_npc)), stage take_herd"></a> <a href="shots/side_job_gopa_2_mid.jpg"><img src="shots/side_job_gopa_2_mid.jpg" width="150" title="stage graze: drive_out 35 m to go"></a> <a href="shots/side_job_gopa_4_end.jpg"><img src="shots/side_job_gopa_4_end.jpg" width="150" title="passed: stage bring_in - count: talking to npc_x_herd_chief_vatsa"></a> |
| Gudhapurusha: Ears in the Lanes<br>`side_job_gudhapurusha` | job | passed |  | 4 people | 116 s<br>163 game s | <a href="shots/side_job_gudhapurusha_1_start.jpg"><img src="shots/side_job_gudhapurusha_1_start.jpg" width="150" title="started (direct (trigger talk_to_npc; not available: {&quot;type&quot;:&quot;chapter_at_least&quot;,&quot;value&quot;:4})), stage listen"></a> <a href="shots/side_job_gudhapurusha_2_mid.jpg"><img src="shots/side_job_gudhapurusha_2_mid.jpg" width="150" title="stage listen: well: creeping unseen, 39 m to go"></a> <a href="shots/side_job_gudhapurusha_4_end.jpg"><img src="shots/side_job_gudhapurusha_4_end.jpg" width="150" title="passed: stage report - skipping c_names"></a> |
| Navika: Three Loads Across<br>`side_job_navika` | job | passed |  | 1 places, 5 people, 2 props | 70 s<br>1 game s | <a href="shots/side_job_navika_4_end.jpg"><img src="shots/side_job_navika_4_end.jpg" width="150" title="passed: stage paid - pay: talking to npc_x_head_boatman"></a> |
| Palagala: The Relay Ride<br>`side_job_palagala_relay` | job | passed |  | 2 places, 4 people, 1 props | 78 s<br>9 game s | <a href="shots/side_job_palagala_relay_1_start.jpg"><img src="shots/side_job_palagala_relay_1_start.jpg" width="150" title="started (direct (trigger talk_to_npc; not available: {&quot;type&quot;:&quot;chapter_at_least&quot;,&quot;value&quot;:3})), stage ride_two"></a> <a href="shots/side_job_palagala_relay_2_mid.jpg"><img src="shots/side_job_palagala_relay_2_mid.jpg" width="150" title="stage ride_two: skipping null"></a> <a href="shots/side_job_palagala_relay_4_end.jpg"><img src="shots/side_job_palagala_relay_4_end.jpg" width="150" title="passed: stage answer - skipping null"></a> |
| Suta: The Minister's Dawn Bath<br>`side_job_suta_driver` | job | passed |  | 7 people | 103 s<br>44 game s | <a href="shots/side_job_suta_driver_1_start.jpg"><img src="shots/side_job_suta_driver_1_start.jpg" width="150" title="started (direct (trigger talk_to_npc; not available: {&quot;type&quot;:&quot;chapter_at_least&quot;,&quot;value&quot;:2})), stage bath"></a> <a href="shots/side_job_suta_driver_2_mid.jpg"><img src="shots/side_job_suta_driver_2_mid.jpg" width="150" title="stage bath: wait: waiting"></a> <a href="shots/side_job_suta_driver_4_end.jpg"><img src="shots/side_job_suta_driver_4_end.jpg" width="150" title="passed: stage drive_back - skipping c_ashu"></a> |
| A Guest at the Door<br>`side_re_atithi_guest` | random_event | passed |  | 1 places, 2 people | 51 s<br>1 game s | <a href="shots/side_re_atithi_guest_4_end.jpg"><img src="shots/side_re_atithi_guest_4_end.jpg" width="150" title="passed: stage story - skipping null"></a> |
| Thief at the Pens<br>`side_re_cattle_thief` | random_event | passed |  | 1 places, 3 people, 1 props | 38 s<br>2 game s | <a href="shots/side_re_cattle_thief_4_end.jpg"><img src="shots/side_re_cattle_thief_4_end.jpg" width="150" title="passed: stage calf_home - calf 1 m to go"></a> |
| The Third Nut<br>`side_re_dice_cheat` | random_event | passed |  | 2 people | 67 s<br>1 game s | <a href="shots/side_re_dice_cheat_4_end.jpg"><img src="shots/side_re_dice_cheat_4_end.jpg" width="150" title="passed: stage return - trader: talking to npc_x_young_trader"></a> |
| Flood at the Ferry<br>`side_re_flood_at_the_ferry` | random_event | passed |  | 1 places, 2 people, 2 props | 61 s<br>1 game s | <a href="shots/side_re_flood_at_the_ferry_4_end.jpg"><img src="shots/side_re_flood_at_the_ferry_4_end.jpg" width="150" title="passed: stage landing - thanks: talking to npc_x_head_boatman"></a> |
| Wood for the Pyre<br>`side_re_funeral_wood` | random_event | passed |  | 2 places, 1 people, 1 props | 40 s<br>1 game s | <a href="shots/side_re_funeral_wood_4_end.jpg"><img src="shots/side_re_funeral_wood_4_end.jpg" width="150" title="passed: stage rites - skipping null"></a> |
| The Bay Mare<br>`side_re_loose_horse` | random_event | passed |  | 2 people | 165 s<br>22 game s | <a href="shots/side_re_loose_horse_1_start.jpg"><img src="shots/side_re_loose_horse_1_start.jpg" width="150" title="started (direct (trigger random_spawn)), stage lead"></a> <a href="shots/side_re_loose_horse_2_mid.jpg"><img src="shots/side_re_loose_horse_2_mid.jpg" width="150" title="stage lead: stable 38 m to go"></a> <a href="shots/side_re_loose_horse_4_end.jpg"><img src="shots/side_re_loose_horse_4_end.jpg" width="150" title="passed: stage lead - stable 1 m to go"></a> |
| The Child on the Steps<br>`side_re_lost_child` | random_event | passed |  | 2 people | 143 s<br>27 game s | <a href="shots/side_re_lost_child_1_start.jpg"><img src="shots/side_re_lost_child_1_start.jpg" width="150" title="started (direct (trigger random_spawn)), stage find"></a> <a href="shots/side_re_lost_child_2_mid.jpg"><img src="shots/side_re_lost_child_2_mid.jpg" width="150" title="stage find: take_him 34 m to go"></a> <a href="shots/side_re_lost_child_4_end.jpg"><img src="shots/side_re_lost_child_4_end.jpg" width="150" title="passed: stage together - skipping null"></a> |
| The Copper Pot<br>`side_re_pot_thief` | random_event | passed |  | 2 people | 59 s<br>1 game s | <a href="shots/side_re_pot_thief_4_end.jpg"><img src="shots/side_re_pot_thief_4_end.jpg" width="150" title="passed: stage pot_back - return_pot: talking to npc_x_well_woman"></a> |
| Runaway Bull<br>`side_re_runaway_bull` | random_event | passed |  | 7 people | 175 s<br>72 game s | <a href="shots/side_re_runaway_bull_1_start.jpg"><img src="shots/side_re_runaway_bull_1_start.jpg" width="150" title="started (direct (trigger random_spawn)), stage lead_home"></a> <a href="shots/side_re_runaway_bull_2_mid.jpg"><img src="shots/side_re_runaway_bull_2_mid.jpg" width="150" title="stage lead_home: lead 130 m to go"></a> <a href="shots/side_re_runaway_bull_4_end.jpg"><img src="shots/side_re_runaway_bull_4_end.jpg" width="150" title="passed: stage lead_home - lead 1 m to go"></a> |
| A Wheel in the Mud<br>`side_re_stuck_wheel` | random_event | passed |  | 1 places, 1 people | 42 s<br>2 game s | <a href="shots/side_re_stuck_wheel_4_end.jpg"><img src="shots/side_re_stuck_wheel_4_end.jpg" width="150" title="passed: stage thanks - skipping c_thanks"></a> |
| Sura and Fists<br>`side_re_sura_brawl` | random_event | passed |  | 3 people | 40 s<br>1 game s | <a href="shots/side_re_sura_brawl_4_end.jpg"><img src="shots/side_re_sura_brawl_4_end.jpg" width="150" title="passed: stage settle - seller: talking to npc_x_sura_seller"></a> |
| The Wounded Traveller<br>`side_re_wounded_traveller` | random_event | passed |  | 2 places, 3 people | 54 s<br>55 game s | <a href="shots/side_re_wounded_traveller_1_start.jpg"><img src="shots/side_re_wounded_traveller_1_start.jpg" width="150" title="started (direct (trigger random_spawn; not available: {&quot;type&quot;:&quot;chapter_at_least&quot;,&quot;value&quot;:2})), stage carry"></a> <a href="shots/side_re_wounded_traveller_2_mid.jpg"><img src="shots/side_re_wounded_traveller_2_mid.jpg" width="150" title="stage message: to_station 5 m to go"></a> <a href="shots/side_re_wounded_traveller_4_end.jpg"><img src="shots/side_re_wounded_traveller_4_end.jpg" width="150" title="passed: stage deliver - skipping c_message"></a> |
| The Banyan Vow<br>`side_tale_banyan_vow` | wanderer | passed |  | 2 people | 162 s<br>245 game s | <a href="shots/side_tale_banyan_vow_1_start.jpg"><img src="shots/side_tale_banyan_vow_1_start.jpg" width="150" title="started (direct (trigger talk_to_npc)), stage forest"></a> <a href="shots/side_tale_banyan_vow_2_mid.jpg"><img src="shots/side_tale_banyan_vow_2_mid.jpg" width="150" title="stage carry: skipping c_found"></a> <a href="shots/side_tale_banyan_vow_4_end.jpg"><img src="shots/side_tale_banyan_vow_4_end.jpg" width="150" title="passed: stage dawn - skipping null"></a> |
| The Churning Rope<br>`side_tale_churning_rope` | wanderer | passed |  | 2 people | 163 s<br>21 game s | <a href="shots/side_tale_churning_rope_1_start.jpg"><img src="shots/side_tale_churning_rope_1_start.jpg" width="150" title="started (direct (trigger talk_to_npc)), stage pull"></a> <a href="shots/side_tale_churning_rope_2_mid.jpg"><img src="shots/side_tale_churning_rope_2_mid.jpg" width="150" title="stage pull: heave: waiting"></a> <a href="shots/side_tale_churning_rope_4_end.jpg"><img src="shots/side_tale_churning_rope_4_end.jpg" width="150" title="passed: stage share - skipping c_share"></a> |
| The Garland Witness<br>`side_tale_garland_witness` | wanderer | passed |  | 3 people | 178 s<br>166 game s | <a href="shots/side_tale_garland_witness_1_start.jpg"><img src="shots/side_tale_garland_witness_1_start.jpg" width="150" title="started (direct (trigger talk_to_npc)), stage to_door"></a> <a href="shots/side_tale_garland_witness_2_mid.jpg"><img src="shots/side_tale_garland_witness_2_mid.jpg" width="150" title="stage to_door: bring 216 m to go"></a> <a href="shots/side_tale_garland_witness_4_end.jpg"><img src="shots/side_tale_garland_witness_4_end.jpg" width="150" title="passed: stage court - skipping null"></a> |
| The Half Cloth<br>`side_tale_half_cloth` | wanderer | passed |  | 7 people | 177 s<br>346 game s | <a href="shots/side_tale_half_cloth_1_start.jpg"><img src="shots/side_tale_half_cloth_1_start.jpg" width="150" title="started (direct (trigger talk_to_npc)), stage walk_home"></a> <a href="shots/side_tale_half_cloth_2_mid.jpg"><img src="shots/side_tale_half_cloth_2_mid.jpg" width="150" title="stage walk_home: bring 462 m to go"></a> <a href="shots/side_tale_half_cloth_4_end.jpg"><img src="shots/side_tale_half_cloth_4_end.jpg" width="150" title="passed: stage home - skipping null"></a> |
| Questions at the Well<br>`side_w_ascetic` | wanderer | passed |  | 3 places, 3 people | 138 s<br>61 game s | <a href="shots/side_w_ascetic_1_start.jpg"><img src="shots/side_w_ascetic_1_start.jpg" width="150" title="started (direct (trigger enter_area; not available: {&quot;type&quot;:&quot;chapter_at_least&quot;,&quot;value&quot;:3})), stage questions"></a> <a href="shots/side_w_ascetic_2_mid.jpg"><img src="shots/side_w_ascetic_2_mid.jpg" width="150" title="stage questions: rope: picking up (1 left)"></a> <a href="shots/side_w_ascetic_4_end.jpg"><img src="shots/side_w_ascetic_4_end.jpg" width="150" title="passed: stage parting - skipping null"></a> |
| The Gambler's Lament<br>`side_w_gambler` | wanderer | passed |  | 1 places, 3 people, 1 props | 132 s<br>249 game s | <a href="shots/side_w_gambler_1_start.jpg"><img src="shots/side_w_gambler_1_start.jpg" width="150" title="started (direct (trigger enter_area; not available: {&quot;type&quot;:&quot;chapter_at_least&quot;,&quot;value&quot;:2})), stage play"></a> <a href="shots/side_w_gambler_2_mid.jpg"><img src="shots/side_w_gambler_2_mid.jpg" width="150" title="stage herd: waiting for the stage to end"></a> <a href="shots/side_w_gambler_4_end.jpg"><img src="shots/side_w_gambler_4_end.jpg" width="150" title="passed: stage the_wife - skipping c_wife"></a> |
| Horses from the North<br>`side_w_horse_trader` | wanderer | passed |  | 2 places, 5 people, 1 props | 119 s<br>46 game s | <a href="shots/side_w_horse_trader_1_start.jpg"><img src="shots/side_w_horse_trader_1_start.jpg" width="150" title="started (direct (trigger talk_to_npc; not available: {&quot;type&quot;:&quot;chapter_at_least&quot;,&quot;value&quot;:4})), stage the_road"></a> <a href="shots/side_w_horse_trader_2_mid.jpg"><img src="shots/side_w_horse_trader_2_mid.jpg" width="150" title="stage the_road: wolves: holding on (4 / 45 s)"></a> <a href="shots/side_w_horse_trader_4_end.jpg"><img src="shots/side_w_horse_trader_4_end.jpg" width="150" title="passed: stage deliver - count: talking to npc_s_ashvapala"></a> |
| The Midwife's Fee<br>`side_w_midwife` | wanderer | passed |  | 1 places, 5 people | 93 s<br>237 game s | <a href="shots/side_w_midwife_1_start.jpg"><img src="shots/side_w_midwife_1_start.jpg" width="150" title="started (direct (trigger enter_area; not available: {&quot;type&quot;:&quot;chapter_at_least&quot;,&quot;value&quot;:2})), stage road"></a> <a href="shots/side_w_midwife_2_mid.jpg"><img src="shots/side_w_midwife_2_mid.jpg" width="150" title="stage door: walk_on 8 m to go"></a> <a href="shots/side_w_midwife_4_end.jpg"><img src="shots/side_w_midwife_4_end.jpg" width="150" title="passed: stage end_keeper - skipping null"></a> |
| A Bow for Shabara<br>`side_w_nishada_boy` | wanderer | passed<br>after 1 retry |  | 3 places, 3 people, 3 props | 115 s<br>151 game s | <a href="shots/side_w_nishada_boy_1_start.jpg"><img src="shots/side_w_nishada_boy_1_start.jpg" width="150" title="started (direct (trigger enter_area; not available: {&quot;type&quot;:&quot;chapter_at_least&quot;,&quot;value&quot;:6})), stage lesson"></a> <a href="shots/side_w_nishada_boy_3_fail.jpg"><img src="shots/side_w_nishada_boy_3_fail.jpg" width="150" title="mission failed at stage lesson"></a> <a href="shots/side_w_nishada_boy_2_mid.jpg"><img src="shots/side_w_nishada_boy_2_mid.jpg" width="150" title="stage track: watch_him: waiting"></a> <a href="shots/side_w_nishada_boy_4_end.jpg"><img src="shots/side_w_nishada_boy_4_end.jpg" width="150" title="passed: stage home - elder: talking to npc_a_nishada"></a> |
| Dhruvaka's Last Race<br>`side_w_old_charioteer` | wanderer | passed |  | 2 places, 4 people, 1 props | 156 s<br>191 game s | <a href="shots/side_w_old_charioteer_1_start.jpg"><img src="shots/side_w_old_charioteer_1_start.jpg" width="150" title="started (direct (trigger enter_area; not available: {&quot;type&quot;:&quot;chapter_at_least&quot;,&quot;value&quot;:2})), stage to_line"></a> <a href="shots/side_w_old_charioteer_2_mid.jpg"><img src="shots/side_w_old_charioteer_2_mid.jpg" width="150" title="stage ashu: waiting for the stage to end"></a> <a href="shots/side_w_old_charioteer_4_end.jpg"><img src="shots/side_w_old_charioteer_4_end.jpg" width="150" title="passed: stage after_truth - skipping null"></a> |
| The Healer's Basket<br>`side_w_physician` | wanderer | passed |  | 3 people | 74 s<br>373 game s | <a href="shots/side_w_physician_1_start.jpg"><img src="shots/side_w_physician_1_start.jpg" width="150" title="started (direct (trigger talk_to_npc; not available: {&quot;type&quot;:&quot;chapter_at_least&quot;,&quot;value&quot;:4})), stage gather"></a> <a href="shots/side_w_physician_2_mid.jpg"><img src="shots/side_w_physician_2_mid.jpg" width="150" title="stage set_leg: skipping null"></a> <a href="shots/side_w_physician_4_end.jpg"><img src="shots/side_w_physician_4_end.jpg" width="150" title="passed: stage done_here - thanks: talking to npc_o_w_physician"></a> |
| The Song Needs Witnesses<br>`side_w_singing_suta` | wanderer | passed |  | 1 places, 7 people, 1 props | 72 s<br>42 game s | <a href="shots/side_w_singing_suta_1_start.jpg"><img src="shots/side_w_singing_suta_1_start.jpg" width="150" title="started (direct (trigger talk_to_npc; not available: {&quot;type&quot;:&quot;chapter_at_least&quot;,&quot;value&quot;:3})), stage the_song"></a> <a href="shots/side_w_singing_suta_2_mid.jpg"><img src="shots/side_w_singing_suta_2_mid.jpg" width="150" title="stage the_song: listen: waiting"></a> <a href="shots/side_w_singing_suta_4_end.jpg"><img src="shots/side_w_singing_suta_4_end.jpg" width="150" title="passed: stage paid - thank: talking to npc_o_w_singing_suta"></a> |
| The Snake in the Pyre Wood<br>`side_w_snake_catcher` | wanderer | passed |  | 2 places, 5 people, 1 props | 142 s<br>23 game s | <a href="shots/side_w_snake_catcher_1_start.jpg"><img src="shots/side_w_snake_catcher_1_start.jpg" width="150" title="started (start blip (E)), stage listen"></a> <a href="shots/side_w_snake_catcher_2_mid.jpg"><img src="shots/side_w_snake_catcher_2_mid.jpg" width="150" title="stage listen: creep_close: creeping unseen, 44 m to go"></a> <a href="shots/side_w_snake_catcher_4_end.jpg"><img src="shots/side_w_snake_catcher_4_end.jpg" width="150" title="passed: stage back - tell_nagadatta: talking to npc_x_nagadatta"></a> |

---

Per mission (results.json): start mode, stages reached, objectives, fails with reasons, choices taken, skipped road km,
teleports, the stand-ins and the autopilot log. Run it yourself: `cd preview && npm run build && MISSIONS=<id> node test_all_missions.mjs`.
