# Mission robot report

Written by `engine-tests/Robot/MissionRobotTests.cs` on every `dotnet test` run. **Do not edit by hand.**

The robot (`engine-tests/Robot/MissionRobot.cs`) plays every file in `game/missions/` headless in a
`FakeWorld`: it sets up `availability.requires` (flags, passed missions, chapter, hero, hours),
starts the mission, and drives each objective like a player (walks, greets, picks up, knocks down,
escorts, wins minigames and races, waits out timers). Variant *k* takes the *k*-th reply in every
choice conversation (and the *k*-th deed approach); a mission is played once per reply of its widest
choice (at most 4 times). A mission with a `dharma_at_most` gate is played once more as a **Cruel** hero
(Dharma set to the lowest `dharma_at_most` value of the file, replies that only low Dharma offers taken).
The `loc_` places are laid out on a 12 m grid.

Result of a mission: **exception** if any play threw (the only thing that fails the test), else **stuck** if
any play got stuck, else **passed** if any play passed (a reply may fail a mission on purpose), else **failed**.

## Summary

| result | missions |
|---|---|
| passed | 223 |
| stuck | 1 |
| failed | 1 |
| exception | 0 |
| **total** | **225** |

547 plays in all. Plays that did not pass: 5.

## Mission-data problems

None found.

## All missions

| mission | kind | result | stage | detail |
|---|---|---|---|---|
| ch01_ekalavya | story | passed | report | v0 passed (outcome stayed_with_ekalavya) in 185 s, 14 stages — other plays: v1 passed |
| ch01_iron_for_the_smith | story | passed | report | v0 passed (outcome full_weight) in 90 s, 9 stages — other plays: v1 passed |
| ch01_raising_the_arena | story | passed | go_home | v0 passed (outcome the_kings_field) in 167 s, 13 stages — other plays: v1 passed; v2 passed |
| ch01_school_of_arms | story | passed | the_shove | v0 passed (outcome honest_boy) in 86 s, 7 stages — other plays: v1 passed |
| ch01_teacher_in_the_river | story | passed | return_pot | v0 passed (outcome told_truth) in 140 s, 12 stages — other plays: v1 passed |
| ch02_crowd_guard | story | passed | the_stranger | v0 passed (outcome gentle_guard) in 315 s, 9 stages — other plays: v1 passed |
| ch02_karnas_challenge | story | passed | lamps | v0 passed (outcome sang) in 142 s, 9 stages — other plays: v1 passed; v2 passed |
| ch02_race_for_anga | story | passed | karna_word | v0 passed (outcome won_fair) in 96 s, 9 stages — other plays: v1 passed |
| ch02_sons_of_the_reins | story | passed | drive_karna | v0 passed (outcome beat_ashu) in 109 s, 9 stages — other plays: v1 passed |
| ch02_the_dice_hall | story | passed | news | v0 passed (outcome exposed_the_cheat) in 180 s, 12 stages — other plays: v1 passed; v2 passed |
| ch03_karnas_charge | story | passed | blame | v0 passed (outcome silent) in 212 s, 7 stages — other plays: v1 passed |
| ch03_march_of_the_levy | story | passed | to_camp | v0 passed (outcome merciful) in 391 s, 9 stages — other plays: v1 passed; v2 passed |
| ch03_the_new_border | story | passed | standard | v0 passed (outcome peaceful_crossing) in 251 s, 9 stages — other plays: v1 passed |
| ch03_the_second_assault | story | passed | stop_looters | v0 passed (outcome kept_hands_clean) in 238 s, 7 stages — other plays: v1 passed; v2 passed; cruel passed |
| ch03_wheels_for_the_levy | story | passed | answer | v0 passed (outcome plain) in 80 s, 5 stages — other plays: v1 passed; v2 passed |
| ch03_word_to_hastinapura | story | passed | say_it | v0 passed (outcome true_word) in 119 s, 7 stages — other plays: v1 passed |
| ch04_ashes_of_varanavata | story | passed | report | v0 passed (outcome plain) in 148 s, 5 stages — other plays: v1 passed |
| ch04_deed_the_tunnel | deed | passed | be_seen | v0 passed (outcome unseen) in 156 s, 7 stages — other plays: v1 passed |
| ch04_deed_tunnel_scout | deed | passed | choose_way | v0 passed (outcome planned) in 98 s, 4 stages — other plays: v1 passed |
| ch04_escort_to_varanavata | story | passed | contact | v0 passed (outcome paid_by_purochana) in 123 s, 7 stages — other plays: v1 passed |
| ch04_horses_for_varanavata | story | passed | gate | v0 passed (outcome steady) in 100 s, 7 stages — other plays: v1 passed |
| ch04_prep_digging_tools | prep | passed | carry | v0 passed (outcome done) in 64 s, 5 stages — other plays: v1 passed |
| ch04_prep_guard_watches | prep | passed | report | v0 passed (outcome done) in 66 s, 4 stages |
| ch04_prep_hide_the_boat | prep | passed | back | v0 passed (outcome trusted) in 50 s, 5 stages — other plays: v1 passed; v2 passed |
| ch04_purochanas_mule_car | story | passed | home | v0 passed (outcome told) in 139 s, 6 stages — other plays: v1 passed |
| ch04_the_buyers_of_lac | story | passed | to_vidura | v0 passed (outcome clean) in 79 s, 7 stages — other plays: v1 passed |
| ch04_the_cart_for_baka | story | passed | home | v0 passed (outcome secret_kept) in 150 s, 8 stages — other plays: v1 passed; v2 passed |
| ch04_words_in_a_strange_tongue | story | passed | join_train | v0 passed (outcome suspicious) in 136 s, 6 stages |
| ch05_a_stall_in_the_market | story | stuck | market | v0 stuck: sell (wait): to loc_kampilya_market — other plays: v1 stuck at market: sell (wait): to loc_kampilya_market |
| ch05_fodder_at_kampilya | story | passed | answer | v0 passed (outcome plain) in 87 s, 6 stages — other plays: v1 passed; v2 passed |
| ch05_karna_at_the_bow | story | passed | night_fire | v0 passed (outcome true_song) in 295 s, 9 stages — other plays: v1 passed; v2 passed |
| ch05_the_bow_contest | story | passed | aftermath | v0 passed (outcome with_the_kings) in 279 s, 10 stages — other plays: v1 passed |
| ch05_the_kings_camp | story | passed | the_herald | v0 passed (outcome shared_well) in 174 s, 8 stages — other plays: v1 passed |
| ch05_the_potters_guests | story | passed | report | v0 passed (outcome kept_the_door) in 145 s, 8 stages — other plays: v1 passed |
| ch05_word_of_the_bride | story | passed | the_hall | v0 passed (outcome secret_kept) in 190 s, 8 stages — other plays: v1 passed |
| ch06_a_bride_comes_to_hastinapura | story | passed | rooms | v0 passed (outcome plain) in 60 s, 5 stages — other plays: v1 passed; v2 passed |
| ch06_colts_for_the_race | story | passed | cool_down | v0 passed (outcome plain) in 50 s, 6 stages — other plays: v1 passed; v2 passed |
| ch06_measuring_the_city | story | passed | report | v0 passed (outcome kept_boundary) in 150 s, 9 stages — other plays: v1 passed |
| ch06_picket_at_the_fire | story | passed | report | v0 passed (outcome spared) in 258 s, 9 stages — other plays: v1 passed |
| ch06_prep_dugouts_for_the_nagas | prep | passed | the_ford | v0 passed (outcome done) in 14 s, 2 stages |
| ch06_race_of_the_new_city | story | passed | the_report | v0 passed (outcome told_true) in 164 s, 7 stages — other plays: v1 passed |
| ch06_the_half_kingdom | story | passed | report | v0 passed (outcome gold_weighed) in 138 s, 6 stages — other plays: v1 passed; v2 passed |
| ch06_warn_the_naga_village | story | passed | nila_asks | v0 passed (outcome gap_kept) in 158 s, 8 stages — other plays: v1 passed |
| ch07_deed_captive_kings | deed | passed | freedom | v0 passed (outcome clean_hands) in 302 s, 10 stages — other plays: v1 passed |
| ch07_deed_captive_kings_scout | deed | passed | choose_way | v0 passed (outcome planned) in 158 s, 6 stages — other plays: v1 passed |
| ch07_gifts_for_the_hall | story | passed | report | v0 passed (outcome told_all) in 159 s, 9 stages — other plays: v1 passed |
| ch07_prep_gate_servant | prep | passed | back_to_shona | v0 passed (outcome won_in_ring) in 107 s, 6 stages — other plays: v1 passed |
| ch07_prep_hill_paths | prep | passed | down_by_dawn | v0 passed (outcome spared_leopard) in 50 s, 5 stages |
| ch07_prep_snataka_garb | prep | passed | carry_home | v0 passed (outcome clean) in 66 s, 3 stages — other plays: v1 passed |
| ch07_the_freed_kings | story | passed | the_hall | v0 passed (outcome took_ring) in 222 s, 8 stages — other plays: v1 passed |
| ch07_the_old_singer | story | passed | the_contest | v0 passed (outcome plain) in 60 s, 5 stages — other plays: v1 passed; v2 passed |
| ch07_the_road_to_girivraja | story | passed | past_the_scouts | v0 passed (outcome merciful) in 162 s, 8 stages — other plays: v1 passed; v2 passed |
| ch07_timber_for_the_hall | story | passed | beam_thieves | v0 passed (outcome honest_hands) in 138 s, 8 stages — other plays: v1 passed |
| ch08_prep_salt_for_the_hill_lord | prep | passed | the_salt | v0 passed (outcome done) in 18 s, 2 stages |
| ch08_the_abhira_wells | story | passed | abhira_tribute | v0 passed (outcome done) in 176 s, 10 stages — other plays: v1 passed |
| ch08_the_elephant_king | story | passed | load_tribute | v0 passed (outcome merciful) in 216 s, 9 stages — other plays: v1 passed; v2 passed |
| ch08_the_kamboja_horses | story | passed | home | v0 passed (outcome plain) in 64 s, 5 stages — other plays: v1 passed |
| ch08_the_lame_relay_horse | story | passed | settle | v0 passed (outcome paid) in 76 s, 7 stages — other plays: v1 passed; v2 passed |
| ch08_the_nishada_king | story | passed | return_cart | v0 passed (outcome forest_justice) in 228 s, 9 stages — other plays: v1 passed; v2 passed |
| ch08_the_treasure_home | story | passed | home_to_gauri | v0 passed (outcome caught_the_watcher) in 270 s, 12 stages — other plays: v1 passed; v2 passed |
| ch08_the_tribute_column | story | passed | night_raid | v0 passed (outcome fair_dealing) in 122 s, 9 stages — other plays: v1 passed; v2 passed; v3 passed |
| ch08_the_western_march | story | passed | horses_home | v0 passed (outcome spared_youth) in 170 s, 6 stages — other plays: v1 passed; v2 passed |
| ch08_word_from_anga | story | passed | report | v0 passed (outcome straight) in 112 s, 6 stages — other plays: v1 passed |
| ch09_gates_of_the_rajasuya | story | passed | report | v0 passed (outcome kings_gate) in 190 s, 10 stages — other plays: v1 passed |
| ch09_the_crystal_floor | story | passed | the_dice_keeper | v0 passed (outcome shielded) in 181 s, 6 stages — other plays: v1 passed; v2 passed |
| ch09_the_first_honour | story | passed | the_crowning | v0 passed (outcome kept_peace) in 274 s, 9 stages — other plays: v1 passed; v2 passed |
| ch09_the_ladies_of_chedi | story | passed | crowning | v0 passed (outcome plain) in 54 s, 5 stages — other plays: v1 passed; v2 passed |
| ch09_the_steward_of_the_sacrifice | story | passed | store | v0 passed (outcome plain) in 101 s, 7 stages — other plays: v1 passed; v2 passed |
| ch09_the_tribute_count | story | passed | report | v0 passed (outcome plain) in 106 s, 7 stages — other plays: v1 passed |
| ch09_whispers_in_the_camps | story | passed | report | v0 passed (outcome clean) in 162 s, 8 stages — other plays: v1 passed |
| ch10_cushions_for_the_new_hall | story | passed | cushions | v0 passed (outcome plain) in 58 s, 6 stages — other plays: v1 passed; v2 passed |
| ch10_the_doorkeeper | story | passed | courier_chase | v0 passed (outcome barred) in 400 s, 9 stages — other plays: v1 passed |
| ch10_the_eve_of_the_game | story | passed | report | v0 passed (outcome silent) in 130 s, 7 stages — other plays: v1 passed |
| ch10_the_invitation | story | passed | ride_ahead | v0 passed (outcome done) in 144 s, 7 stages — other plays: v1 passed; v2 passed |
| ch10_the_jackal_in_the_fire_house | story | passed | fresh_wrap | v0 passed (outcome done) in 146 s, 7 stages |
| ch10_the_pale_prince | story | passed | to_vidura | v0 passed (outcome clean) in 144 s, 8 stages — other plays: v1 passed |
| ch10_the_road_to_exile | story | passed | into_the_forest | v0 passed (outcome pandava_side) in 256 s, 9 stages — other plays: v1 passed |
| ch10_the_second_summons | story | passed | the_share | v0 passed (outcome took) in 206 s, 8 stages — other plays: v1 passed |
| ch11_karnas_conquest | story | passed | home | v0 passed (outcome harsh) in 114 s, 8 stages — other plays: v1 passed |
| ch11_kirmiras_road_p | story | passed | the_hermitage | v0 passed (outcome spared) in 347 s, 9 stages — other plays: v1 passed; v2 passed |
| ch11_shadow_on_the_forest_road_k | story | passed | report | v0 passed (outcome honest_eyes) in 234 s, 9 stages — other plays: v1 passed; v2 passed |
| ch11_the_armour_and_the_earrings | story | passed | evening | v0 passed (outcome song_on_the_steps) in 311 s, 8 stages — other plays: v1 passed; v2 passed |
| ch11_the_cattle_expedition | story | passed | the_ask | v0 passed (outcome humble) in 237 s, 9 stages — other plays: v1 passed |
| ch11_the_gandharva_grove | story | passed | p_end | v0 passed (outcome plain) in 206 s, 9 stages — other plays: v1 passed; v2 passed |
| ch11_the_golden_plough | story | passed | to_vidura | v0 passed (outcome clean) in 122 s, 7 stages — other plays: v1 passed |
| ch11_the_kings_regret | story | passed | the_sage | v0 passed (outcome friend_kept) in 169 s, 6 stages — other plays: v1 passed |
| ch11_the_sindhu_kings_raid | story | passed | judgment | v0 passed (outcome plain) in 261 s, 8 stages |
| ch11_the_womens_carts | story | passed | rumour_run | v0 passed (outcome plain) in 71 s, 6 stages — other plays: v1 passed; v2 passed |
| ch11_vidura_sent_away | story | passed | getting_out | v0 passed (outcome done) in 122 s, 4 stages |
| ch12_deed_herds_of_matsya | deed | passed | drive_home | v0 passed (outcome herd_whole) in 297 s, 7 stages — other plays: v1 passed |
| ch12_deed_herds_scout | deed | passed | report | v0 passed (outcome plain) in 156 s, 6 stages — other plays: v1 passed |
| ch12_prep_chariot_wheels | prep | passed | done_talk | v0 passed (outcome plain) in 84 s, 5 stages |
| ch12_prep_drums_and_torches | prep | passed | rehearse | v0 passed (outcome plain) in 65 s, 4 stages — other plays: v1 passed |
| ch12_prep_the_stable_gate | prep | passed | the_gate | v0 passed (outcome plain) in 92 s, 4 stages — other plays: v1 passed |
| ch12_the_blood_on_the_dice | story | passed | thrones | v0 passed (outcome stays) in 358 s, 8 stages — other plays: v1 passed |
| ch12_the_cattle_raid | story | passed | report | v0 passed (outcome done) in 214 s, 6 stages — other plays: v1 passed; v2 passed |
| ch12_the_festival_of_brahma | story | passed | p_secret | v0 passed (outcome plain) in 160 s, 9 stages — other plays: v1 passed |
| ch12_the_new_sairandhri | story | passed | night | v0 passed (outcome kanaka_far) in 214 s, 9 stages — other plays: v1 passed |
| ch12_the_night_watch | story | passed | dawn | v0 passed (outcome kept_the_gandharva) in 177 s, 9 stages — other plays: v1 passed; v2 passed |
| ch12_the_northern_raid | story | passed | drive_home | v0 passed (outcome plain) in 104 s, 6 stages |
| ch12_the_queens_brother | story | passed | bath | v0 passed (outcome plain) in 63 s, 4 stages — other plays: v1 passed; v2 passed |
| ch12_the_spies_return | story | passed | council | v0 passed (outcome boy_taken) in 121 s, 7 stages — other plays: v1 passed |
| ch12_thirteen_days | story | passed | back | v0 passed (outcome plain) in 70 s, 6 stages — other plays: v1 passed; v2 passed |
| ch12_wine_from_kichakas_house | story | passed | empty_hall | v0 passed (outcome offered) in 266 s, 7 stages — other plays: v1 passed |
| ch13_deed_envoys_road | deed | passed | to_the_city | v0 passed (outcome bloodless) in 264 s, 6 stages — other plays: v1 passed; v2 passed |
| ch13_deed_envoys_road_scout | deed | passed | vrikasthala | v0 passed (outcome clean) in 154 s, 5 stages — other plays: v1 passed |
| ch13_kuntis_message | story | passed | the_steps | v0 passed (outcome done) in 64 s, 7 stages — other plays: v1 passed |
| ch13_prep_check_fords | prep | passed | the_watcher | v0 passed (outcome plain) in 82 s, 4 stages — other plays: v1 passed |
| ch13_prep_escort_riders | prep | passed | talk_riders | v0 passed (outcome plain) in 49 s, 4 stages — other plays: v1 passed |
| ch13_prep_fresh_horses | prep | passed | relay | v0 passed (outcome plain) in 144 s, 4 stages — other plays: v1 passed; v2 passed |
| ch13_sanjayas_embassy_k | story | passed | assembly | v0 passed (outcome plain) in 158 s, 6 stages — other plays: v1 passed |
| ch13_sanjayas_embassy_p | story | passed | farewell | v0 passed (outcome plain) in 268 s, 8 stages — other plays: v1 passed; v2 passed |
| ch13_the_camp_ditches_k | story | passed | karna_tent | v0 passed (outcome done) in 186 s, 8 stages — other plays: v1 passed; v2 passed |
| ch13_the_camp_ditches_p | story | passed | dawn | v0 passed (outcome plain) in 193 s, 7 stages — other plays: v1 passed; v2 passed |
| ch13_the_envoys_road_k | story | passed | the_message | v0 passed (outcome done) in 243 s, 7 stages — other plays: v1 passed; v2 passed |
| ch13_the_mother_at_the_river | story | passed | the_last | v0 passed (outcome silent_driver) in 236 s, 7 stages — other plays: v1 passed |
| ch13_the_plot_in_the_hall | story | passed | alibi | v0 passed (outcome told_gandhari) in 230 s, 8 stages — other plays: v1 passed |
| ch13_the_two_guests_at_dwaraka | story | passed | home | v0 passed (outcome plain) in 271 s, 9 stages — other plays: v1 passed; v2 passed |
| ch13_the_wedding_at_upaplavya | story | passed | bride | v0 passed (outcome plain) in 46 s, 5 stages — other plays: v1 passed |
| ch14_linen_for_the_field | story | failed | tear | v0 failed `carts_left`: Dusk came, and the carts left for Kurukshetra without the bandages. (when {"type":"timer_expired","timer":"dusk"}); replies c_weaver=no_side — other plays: v1 failed `carts_left` at tear; v2 failed `carts_left` at tear |
| ch14_the_eighth_day_k | story | passed | sunset | v0 passed (outcome done) in 222 s, 5 stages — other plays: v1 passed; v2 passed |
| ch14_the_eighth_day_p | story | passed | sunset | v0 passed (outcome done) in 108 s, 7 stages — other plays: v1 passed; v2 passed |
| ch14_the_first_morning_k | story | passed | sunset | v0 passed (outcome done) in 365 s, 10 stages — other plays: v1 passed; v2 passed |
| ch14_the_first_morning_p | story | passed | sunset | v0 passed (outcome done) in 323 s, 11 stages — other plays: v1 passed |
| ch14_the_grandsires_secret_k | story | passed | bed | v0 passed (outcome done) in 428 s, 6 stages — other plays: v1 passed; v2 passed |
| ch14_the_grandsires_secret_p | story | passed | bed | v0 passed (outcome done) in 456 s, 9 stages — other plays: v1 passed; v2 passed |
| ch14_the_healers_for_the_grandsire | story | passed | the_wounded | v0 passed (outcome done) in 122 s, 7 stages — other plays: v1 passed |
| ch14_the_idle_chariot | story | passed | to_bhishma | v0 passed (outcome done) in 86 s, 6 stages — other plays: v1 passed |
| ch14_the_kalinga_day | story | passed | evening | v0 passed (outcome plain) in 98 s, 8 stages — other plays: v1 passed; v2 passed |
| ch14_the_news_at_night | story | passed | gandhari | v0 passed (outcome done) in 202 s, 6 stages — other plays: v1 passed; v2 passed |
| ch15_a_draught_for_the_king | story | passed | king | v0 passed (outcome plain) in 66 s, 5 stages — other plays: v1 passed; v2 passed |
| ch15_ashvatthama_is_dead_k | story | passed | dusk | v0 passed (outcome held) in 260 s, 8 stages — other plays: v1 passed |
| ch15_ashvatthama_is_dead_p | story | passed | dusk | v0 passed (outcome plain) in 286 s, 7 stages — other plays: v1 passed; v2 passed |
| ch15_karna_takes_the_field | story | passed | dusk | v0 passed (outcome driver_carried) in 246 s, 9 stages — other plays: v1 passed; v2 passed |
| ch15_outside_the_wheel_k | story | passed | camp_news | v0 passed (outcome refused_ring) in 344 s, 7 stages — other plays: v1 passed; v2 passed |
| ch15_outside_the_wheel_p | story | passed | vow | v0 passed (outcome kept_peace) in 312 s, 9 stages — other plays: v1 passed; v2 passed |
| ch15_the_elephant_screen_k | story | passed | dusk | v0 passed (outcome spared) in 248 s, 9 stages — other plays: v1 passed; v2 passed |
| ch15_the_elephant_screen_p | story | passed | dusk | v0 passed (outcome spared) in 320 s, 7 stages — other plays: v1 passed; v2 passed |
| ch15_the_horse_lines_at_night | story | passed | bind | v0 passed (outcome plain) in 64 s, 5 stages — other plays: v1 passed; v2 passed |
| ch15_the_needles_eye | story | passed | sunset | v0 passed (outcome done) in 113 s, 5 stages |
| ch15_the_night_of_torches | story | passed | after | v0 passed (outcome plain) in 184 s, 5 stages — other plays: v1 passed; v2 passed |
| ch15_word_for_the_house_of_vidura | story | passed | return | v0 passed (outcome told_all) in 155 s, 7 stages — other plays: v1 passed |
| ch16_kripas_counsel | story | passed | report | v0 passed (outcome plain) in 38 s, 4 stages — other plays: v1 passed; v2 passed |
| ch16_shalya_takes_the_reins | story | passed | charge | v0 passed (outcome plain) in 165 s, 7 stages — other plays: v1 passed; v2 passed |
| ch16_the_arrow_carrier_k | story | passed | tent | v0 passed (outcome plain) in 172 s, 6 stages — other plays: v1 passed |
| ch16_the_arrow_carrier_p | story | passed | tent | v0 passed (outcome plain) in 122 s, 7 stages — other plays: v1 passed; v2 passed |
| ch16_the_road_of_the_women | story | passed | palace | v0 passed (outcome plain) in 223 s, 10 stages — other plays: v1 passed |
| ch16_the_search_at_the_lake_k | story | passed | friend | v0 passed (outcome kshema_home) in 428 s, 11 stages — other plays: v1 passed; v2 passed |
| ch16_the_search_at_the_lake_p | story | passed | dusk | v0 passed (outcome kshema_home) in 318 s, 7 stages — other plays: v1 passed; v2 passed |
| ch16_the_sunken_wheel | story | passed | camp | v0 passed (outcome kept) in 206 s, 7 stages — other plays: v1 passed |
| ch16_water_for_the_womens_tents | story | passed | stores | v0 passed (outcome plain) in 82 s, 4 stages — other plays: v1 passed; v2 passed |
| ch17_deed_night_raid | deed | passed | p_news | v0 passed (outcome mercy) in 177 s, 6 stages — other plays: v1 passed; v2 passed; v3 passed |
| ch17_deed_night_raid_scout | deed | passed | p_report | v0 passed (outcome pandava) in 70 s, 4 stages |
| ch17_fuel_for_the_pyres | story | passed | names | v0 passed (outcome plain) in 54 s, 5 stages — other plays: v1 passed; v2 passed |
| ch17_prep_the_ditch_gap | prep | passed | k_back | v0 passed (outcome staked) in 20 s, 3 stages — other plays: v1 passed |
| ch17_prep_the_sleeping_watch | prep | passed | k_back | v0 passed (outcome done) in 29 s, 3 stages — other plays: v1 passed; v2 passed |
| ch17_the_blind_kings_road_k | story | passed | the_meeting | v0 passed (outcome done) in 160 s, 6 stages — other plays: v1 passed |
| ch17_the_guest_by_night | story | passed | report | v0 passed (outcome done) in 148 s, 7 stages — other plays: v1 passed |
| ch17_the_jewel_p | story | passed | the_jewel | v0 passed (outcome done) in 234 s, 7 stages — other plays: v1 passed; v2 passed |
| ch17_the_last_chariot | story | passed | the_king | v0 passed (outcome done) in 111 s, 4 stages |
| ch17_the_owl_and_the_crows | story | passed | the_dawn | v0 passed (outcome hid_groom) in 332 s, 7 stages — other plays: v1 passed; v2 passed |
| ch17_the_women_on_the_field | story | passed | the_curse | v0 passed (outcome done) in 180 s, 6 stages — other plays: v1 passed; v2 passed |
| ch17_water_for_karna | story | passed | the_rites | v0 passed (outcome done) in 128 s, 7 stages — other plays: v1 passed |
| ch18_a_month_by_the_ganga | story | passed | gandhari | v0 passed (outcome plain) in 58 s, 5 stages — other plays: v1 passed; v2 passed |
| ch18_the_caravan_from_dwaraka | story | passed | the_departure | v0 passed (outcome ending_soldier) in 358 s, 7 stages — other plays: v1 passed; v2 passed; cruel passed |
| ch18_the_forest_fire | story | passed | farewell | v0 passed (outcome done) in 214 s, 6 stages — other plays: v1 passed |
| ch18_the_old_kings_gifts | story | passed | the_ghat | v0 passed (outcome done) in 128 s, 7 stages — other plays: v1 passed; v2 passed |
| ch18_the_old_kings_vow | story | passed | beds | v0 passed (outcome plain) in 51 s, 4 stages — other plays: v1 passed; v2 passed |
| ch18_the_son_at_manipura | story | passed | the_gem | v0 passed (outcome done) in 146 s, 8 stages — other plays: v1 passed; v2 passed |
| ch18_the_song_for_karna | story | passed | after | v0 passed (outcome plain) in 67 s, 6 stages — other plays: v1 passed; v2 passed |
| ch18_the_turning_of_the_sun | story | passed | the_offer | v0 passed (outcome kept) in 347 s, 5 stages — other plays: v1 passed |
| ch18_the_white_horse | story | passed | sindhu | v0 passed (outcome done) in 223 s, 6 stages — other plays: v1 passed; v2 passed |
| side_act_archery_contest | activity | passed | results | v0 passed (outcome silver) in 54 s, 6 stages — other plays: v1 passed |
| side_act_chariot_race | activity | passed | results | v0 passed (outcome won) in 38 s, 5 stages — other plays: v1 passed |
| side_act_prayaschitta | activity | passed | the_gift | v0 passed (outcome tirtha) in 68 s, 5 stages — other plays: v1 passed; cruel passed |
| side_act_raivataka_road_race | activity | passed | end_two | v0 passed (outcome helped) in 66 s, 7 stages — other plays: v1 passed |
| side_act_wrestling_bout | activity | passed | done | v0 passed (outcome champion) in 52 s, 8 stages — other plays: v1 passed |
| side_act_wrestling_by_the_river | activity | passed | hill_after | v0 passed (outcome hill) in 27 s, 4 stages — other plays: v1 passed; v2 passed |
| side_courier_palace | job | passed | return | v0 passed (outcome honest) in 28 s, 7 stages — other plays: v1 passed |
| side_job_gate_steward | job | passed | end | v0 passed (outcome quiet) in 76 s, 9 stages — other plays: v1 passed; v2 passed |
| side_job_gopa | job | passed | bring_in | v0 passed (outcome all_home) in 108 s, 5 stages |
| side_job_gudhapurusha | job | passed | report | v0 passed (outcome plain) in 80 s, 5 stages — other plays: v1 passed; v2 passed |
| side_job_navika | job | passed | paid | v0 passed (outcome kind) in 59 s, 4 stages — other plays: v1 passed |
| side_job_palagala_relay | job | passed | answer | v0 passed (outcome perfect) in 7 s, 5 stages |
| side_job_patti_drill | job | passed | after | v0 passed (outcome first) in 62 s, 7 stages — other plays: v1 passed; v2 passed |
| side_job_suta_driver | job | passed | drive_back | v0 passed (outcome steady) in 74 s, 6 stages — other plays: v1 passed |
| side_job_virata_night_watch | job | passed | report | v0 passed (outcome mare) in 72 s, 9 stages — other plays: v1 passed; v2 passed |
| side_job_water_after_sunset | job | passed | pots_end | v0 passed (outcome youth) in 121 s, 8 stages — other plays: v1 passed; v2 passed |
| side_job_wheels_before_dawn | job | passed | done | v0 passed (outcome father) in 90 s, 9 stages — other plays: v1 passed; v2 passed |
| side_re_atithi_guest | random_event | passed | hide_him | v0 passed (outcome welcomed) in 84 s, 5 stages — other plays: v1 passed; v2 passed |
| side_re_cattle_thief | random_event | passed | calf_home | v0 passed (outcome other) in 48 s, 4 stages — other plays: v1 passed; v2 passed |
| side_re_deer_on_the_field | random_event | passed | end_free | v0 passed (outcome free) in 24 s, 4 stages — other plays: v1 passed |
| side_re_deserter | random_event | passed | river_path | v0 passed (outcome hid_k) in 31 s, 2 stages — other plays: v1 passed; v2 passed |
| side_re_dice_cheat | random_event | passed | return | v0 passed (outcome exposed) in 22 s, 4 stages — other plays: v1 passed; v2 passed |
| side_re_eyes_of_the_road | random_event | passed | inside | v0 passed (outcome truth) in 64 s, 6 stages — other plays: v1 passed |
| side_re_flood_at_the_ferry | random_event | passed | landing | v0 passed (outcome plain) in 4 s, 5 stages |
| side_re_funeral_wood | random_event | passed | rites | v0 passed (outcome done) in 32 s, 4 stages — other plays: v1 passed; v2 passed |
| side_re_loose_horse | random_event | passed | lead | v0 passed (outcome returned) in 18 s, 4 stages — other plays: v1 passed |
| side_re_lost_child | random_event | passed | together | v0 passed (outcome done) in 32 s, 4 stages — other plays: v1 passed |
| side_re_pot_thief | random_event | passed | pot_back | v0 passed (outcome to_watch) in 18 s, 4 stages — other plays: v1 passed; v2 passed |
| side_re_runaway_bull | random_event | passed | lead_home | v0 passed (outcome done) in 52 s, 3 stages — other plays: v1 passed; v2 passed |
| side_re_stuck_wheel | random_event | passed | thanks | v0 passed (outcome done) in 28 s, 4 stages — other plays: v1 passed; v2 passed |
| side_re_supper_for_the_wrong_side | random_event | passed | cook | v0 passed (outcome shared) in 47 s, 4 stages — other plays: v1 passed; v2 passed |
| side_re_sura_brawl | random_event | passed | settle | v0 passed (outcome calmed) in 16 s, 3 stages — other plays: v1 passed |
| side_re_wounded_traveller | random_event | passed | deliver | v0 passed (outcome delivered) in 96 s, 5 stages — other plays: v1 passed; v2 passed |
| side_tale_banyan_vow | wanderer | passed | dawn | v0 passed (outcome carried) in 84 s, 6 stages — other plays: v1 passed |
| side_tale_churning_rope | wanderer | passed | share | v0 passed (outcome shared) in 68 s, 7 stages — other plays: v1 passed |
| side_tale_garland_witness | wanderer | passed | court | v0 passed (outcome before_court) in 58 s, 6 stages — other plays: v1 passed |
| side_tale_half_cloth | wanderer | passed | home | v0 passed (outcome brought_home) in 76 s, 6 stages — other plays: v1 passed |
| side_w_ascetic | wanderer | passed | parting | v0 passed (outcome some_wise) in 120 s, 7 stages — other plays: v1 passed; v2 passed |
| side_w_dead_mans_bundle | wanderer | passed | close | v0 passed (outcome witness) in 110 s, 9 stages — other plays: v1 passed; v2 passed |
| side_w_fire_from_the_hearth | wanderer | passed | new_fire | v0 passed (outcome fire) in 76 s, 8 stages — other plays: v1 passed; v2 passed |
| side_w_first_furrow | wanderer | passed | hearth_new | v0 passed (outcome ploughshare) in 94 s, 10 stages — other plays: v1 passed; v2 passed |
| side_w_gambler | wanderer | passed | the_wife | v0 passed (outcome to_wife) in 99 s, 6 stages — other plays: v1 passed; v2 passed |
| side_w_horse_trader | wanderer | passed | deliver | v0 passed (outcome returned) in 104 s, 6 stages — other plays: v1 passed |
| side_w_last_deer | wanderer | passed | fire | v0 passed (outcome spared) in 70 s, 8 stages — other plays: v1 passed; v2 passed |
| side_w_mare_that_stays | wanderer | passed | handed | v0 passed (outcome stayed) in 104 s, 9 stages — other plays: v1 passed; v2 passed |
| side_w_midwife | wanderer | passed | end_keeper | v0 passed (outcome keeper) in 114 s, 8 stages — other plays: v1 passed; v2 passed |
| side_w_nishada_boy | wanderer | passed | home | v0 passed (outcome fought) in 124 s, 6 stages — other plays: v1 passed |
| side_w_old_charioteer | wanderer | passed | after_truth | v0 passed (outcome truth) in 124 s, 9 stages — other plays: v1 passed |
| side_w_physician | wanderer | passed | done_here | v0 passed (outcome reported) in 90 s, 7 stages — other plays: v1 passed; v2 passed |
| side_w_singing_suta | wanderer | passed | paid | v0 passed (outcome stole) in 136 s, 7 stages — other plays: v1 passed |
| side_w_snake_catcher | wanderer | passed | back | v0 passed (outcome keeper) in 96 s, 9 stages — other plays: v1 passed; v2 passed |
| side_w_the_old_envoy | wanderer | passed | farewell | v0 passed (outcome stood) in 93 s, 7 stages — other plays: v1 passed; v2 passed |
| side_w_two_bowls | wanderer | passed | table_end | v0 passed (outcome table) in 90 s, 8 stages — other plays: v1 passed; v2 passed |

## Hero balance

Story missions by the hero the player plays (`player.start_as`); doc 16 MC4 aims at 40 / 30 / 30.
"One path" leaves out the `_p` copy of each mission the Kaurava and Pandava paths both have (counts the `_k` one).

| hero | all story missions | % | one path | % |
|---|---|---|---|---|
| p_sainik | 61 | 42.1 | 51 | 37.8 |
| p_bhanu | 43 | 29.7 | 43 | 31.9 |
| p_vasanti | 41 | 28.3 | 41 | 30.4 |

## Low-Dharma plays

Missions with a `dharma_at_most` gate, played as a Cruel hero. "reached" lists what only low Dharma opens
and this play really got to (the availability gate, a reply, an outcome).

| mission | Dharma at start | Dharma at end | result | reached |
|---|---|---|---|---|
| ch03_the_second_assault | -21 | -29 | cruel passed (outcome looted) in 236 s, 6 stages | reply c_loot=take_all |
| ch18_the_caravan_from_dwaraka | -21 | -21 | cruel passed (outcome ending_shadow) in 358 s, 7 stages | outcome ending_shadow |
| side_act_prayaschitta | -21 | -13 | cruel passed (outcome tirtha) in 68 s, 5 stages | availability {"type":"dharma_at_most","value":-21} (open) |

## Robot assumptions

Things a real world would do that the FakeWorld does not model; the robot did them and noted it.
Look at them when a mission behaves differently in the game.

- **ch01_ekalavya**: escort lead_princes: 'npc_arjuna' has no walk_to task; robot led it to loc_ekalavya_ground (assumed it follows the player)
- **ch01_raising_the_arena**: collect grab_ropes: target 'obj_pole_rope' is not spawned by the mission; picked up as a world-tagged group
- **ch01_teacher_in_the_river**: escort save_bather: 'obj_swept' has no walk_to task; robot led it to loc_hastina_steps (assumed it follows the player); escort save_swept: 'obj_third' has no walk_to task; robot led it to loc_hastina_steps (assumed it follows the player)
- **ch02_crowd_guard**: escort bring_child: 'obj_child' has no walk_to task; robot led it to loc_arena_stands (assumed it follows the player)
- **ch02_karnas_challenge**: escort bring_father: 'npc_adhiratha' has no walk_to task; robot led it to loc_arena (assumed it follows the player)
- **ch03_karnas_charge**: follow follow_karna: 'npc_karna' has no walk_to task; robot led it to loc_kampilya_gate (assumed it follows the player)
- **ch03_march_of_the_levy**: escort escort_carts: 'obj_grain_carts' has no walk_to task; robot led it to loc_doab_waystation (assumed it follows the player); defeat drive_off: count 4 is more than the 1 spawned 'obj_panchala_scouts'; robot assumed the world sends more of them; escort reach_camp: 'obj_grain_carts' has no walk_to task; robot led it to loc_levy_camp (assumed it follows the player)
- **ch03_the_new_border**: escort escort_ferry: 'obj_drona_carts' has no walk_to task; robot led it to loc_kampilya_landing (assumed it follows the player); defeat beat_off: count 5 is more than the 1 spawned 'obj_panchala_loyalists'; robot assumed the world sends more of them; escort escort_city: 'obj_drona_carts' has no walk_to task; robot led it to loc_ahichchhatra (assumed it follows the player); defeat take_boats: count 3 is more than the 1 spawned 'obj_ferrymen'; robot assumed the world sends more of them
- **ch03_the_second_assault**: defeat clear_gate: count 6 is more than the 1 spawned 'obj_gate_guards'; robot assumed the world sends more of them; defend hold: target 'obj_levy_line' is not spawned by the mission (nothing to lose); defend keep_line: target 'obj_levy_line' is not spawned by the mission (nothing to lose)
- **ch04_deed_the_tunnel**: wait switch: switched hero to p_vasanti; wait switch_back: switched hero to p_sainik; escort lead_wood: 'obj_pandava_family' has no walk_to task; robot led it to loc_vidura_boat_landing (assumed it follows the player)
- **ch04_deed_tunnel_scout**: wait switch: switched hero to p_vasanti; wait switch_back: switched hero to p_sainik
- **ch04_escort_to_varanavata**: escort escort: 'obj_pandava_carts' has no walk_to task; robot led it to loc_hindon_ford (assumed it follows the player); escort through_crowd: 'obj_pandava_carts' has no walk_to task; robot led it to loc_lac_house (assumed it follows the player)
- **ch04_prep_guard_watches**: follow tail: 'npc_s_palace_guard' has no walk_to task; robot led it to loc_purochana_post (assumed it follows the player)
- **ch04_the_buyers_of_lac**: collect follow: target 'obj_lac_trail' is not spawned by the mission; picked up as a world-tagged group
- **ch04_the_cart_for_baka**: escort to_forest: 'obj_baka_cart' has no walk_to task; robot led it to loc_baka_lair (assumed it follows the player)
- **ch04_words_in_a_strange_tongue**: follow follow_cart: 'obj_kunti_cart' has no walk_to task; robot led it to loc_great_banyan_kuru (assumed it follows the player)
- **ch05_fodder_at_kampilya**: collect follow_straw: target 'obj_dropped_straw' is not spawned by the mission; picked up as a world-tagged group
- **ch05_the_bow_contest**: defeat break_line: count 4 is more than the 1 spawned 'obj_panchala_guards'; robot assumed the world sends more of them; escort save_boy: 'obj_lost_boy' has no walk_to task; robot led it to loc_field_east_gate (assumed it follows the player); escort lead_out: 'npc_a_priest' has no walk_to task; robot led it to loc_field_east_gate (assumed it follows the player)
- **ch05_the_kings_camp**: escort escort: 'obj_gift_cart_1' has no walk_to task; robot led it to loc_kings_camp_kampilya (assumed it follows the player)
- **ch06_colts_for_the_race**: escort lead_colts: 'npc_s_ashvapala' has no walk_to task; robot led it to loc_arena_road_start (assumed it follows the player)
- **ch06_measuring_the_city**: escort escort_column: 'obj_settler_carts' has no walk_to task; robot led it to loc_hindon_ford (assumed it follows the player); defeat drive_off_robbers: count 5 is more than the 1 spawned 'obj_ford_bandits'; robot assumed the world sends more of them
- **ch06_warn_the_naga_village**: escort lead_out: 'obj_naga_families' has no walk_to task; robot led it to loc_serpent_pool (assumed it follows the player)
- **ch07_deed_captive_kings**: defeat stop_jailers: count 4 is more than the 2 spawned 'obj_jailers'; robot assumed the world sends more of them; wait switch: switched hero to p_bhanu
- **ch07_deed_captive_kings_scout**: collect learn_places: target 'obj_city_sights' is not spawned by the mission; picked up as a world-tagged group; collect learn_paths: target 'obj_goat_paths' is not spawned by the mission; picked up as a world-tagged group; follow follow_shona: 'npc_o_shona' has no walk_to task; robot led it to loc_girivraja (assumed it follows the player)
- **ch07_prep_hill_paths**: follow follow_nila: 'npc_o_nila' has no walk_to task; robot led it to loc_chaityaka_goat_path (assumed it follows the player)
- **ch07_the_road_to_girivraja**: escort escort_shona: 'npc_o_shona' has no walk_to task; robot led it to loc_east_grama (assumed it follows the player); defeat beat_robbers: count 5 is more than the 1 spawned 'obj_robbers'; robot assumed the world sends more of them; escort reach_gate: 'npc_o_shona' has no walk_to task; robot led it to loc_east_gate (assumed it follows the player)
- **ch07_timber_for_the_hall**: collect clear_rocks: target 'obj_fallen_rocks' is not spawned by the mission; picked up as a world-tagged group
- **ch08_the_abhira_wells**: follow follow_nakula: 'npc_nakula' has no walk_to task; robot led it to loc_sarasvati_tirtha_1 (assumed it follows the player)
- **ch08_the_elephant_king**: follow turn_elephant: 'npc_s_mahout' has no walk_to task; robot led it to loc_kheda_stockade (assumed it follows the player)
- **ch08_the_kamboja_horses**: escort lead_home: 'npc_s_ashvapala' has no walk_to task; robot led it to loc_royal_stables (assumed it follows the player)
- **ch08_the_nishada_king**: escort lead_across: 'obj_pearl_cart' has no walk_to task; robot led it to loc_ravine_ruts (assumed it follows the player); defeat storm_gully: count 8 is more than the 3 spawned 'npc_a_bandit'; robot assumed the world sends more of them
- **ch08_the_treasure_home**: escort escort_road: 'obj_treasure_carts' has no walk_to task; robot led it to loc_ip_royal_road (assumed it follows the player); wait switch: switched hero to p_bhanu; wait switch_sainik: switched hero to p_sainik
- **ch08_the_tribute_column**: escort lead_column: 'obj_column_carts' has no walk_to task; robot led it to loc_yamuna_upper_ford (assumed it follows the player)
- **ch08_the_western_march**: defeat down_guards: count 3 is more than the 1 spawned 'npc_x_trigarta_guard'; robot assumed the world sends more of them; escort drive_ponies: 'obj_hill_ponies' has no walk_to task; robot led it to loc_kshetra_grama (assumed it follows the player); defeat break_gate: count 6 is more than the 1 spawned 'npc_x_trigarta_guard'; robot assumed the world sends more of them; escort walk_elder: 'npc_x_abhira_elder' has no walk_to task; robot led it to loc_prasthala (assumed it follows the player)
- **ch09_gates_of_the_rajasuya**: escort lead_elephants: 'obj_tribute_elephants' has no walk_to task; robot led it to loc_elephant_lines (assumed it follows the player); defeat stop_brawl: count 4 is more than the 2 spawned 'obj_chedi_men'; robot assumed the world sends more of them
- **ch09_the_crystal_floor**: follow follow_prince: 'npc_duryodhana' has no walk_to task; robot led it to loc_hall_crystal_floor (assumed it follows the player)
- **ch09_the_first_honour**: escort walk_prince: 'npc_dhrishtaketu' has no walk_to task; robot led it to loc_sadas_door (assumed it follows the player); collect douse_fires: target 'obj_cook_fires' is not spawned by the mission; picked up as a world-tagged group
- **ch09_the_ladies_of_chedi**: escort walk_boy: 'npc_x_chedi_boy' has no walk_to task; robot led it to loc_chedi_ladies_tent (assumed it follows the player); escort walk_lady: 'npc_x_chedi_lady' has no walk_to task; robot led it to loc_rajasuya_sadas (assumed it follows the player)
- **ch09_the_tribute_count**: deliver load_wool: the world gave item_trade_wool_blanket at the pick-up place loc_ip_ghat (params pick-up, not run by the engine); deliver load_pearls: the world gave item_trade_pearls at the pick-up place loc_ip_ghat (params pick-up, not run by the engine)
- **ch10_the_invitation**: escort escort_vidura: 'obj_vidura_chariot' has no walk_to task; robot led it to loc_hindon_ford (assumed it follows the player); escort to_camp: 'obj_vidura_chariot' has no walk_to task; robot led it to loc_varanavata (assumed it follows the player); escort to_hall: 'obj_vidura_chariot' has no walk_to task; robot led it to loc_maya_sabha (assumed it follows the player)
- **ch10_the_jackal_in_the_fire_house**: collect bring_kusha: target 'obj_dry_kusha' is not spawned by the mission; picked up as a world-tagged group; escort lead_gandhari: 'npc_gandhari' has no walk_to task; robot led it to loc_sabha_hall (assumed it follows the player)
- **ch10_the_road_to_exile**: defeat break_it_up: count 5 is more than the 2 spawned 'jeerers'; robot assumed the world sends more of them
- **ch11_karnas_conquest**: defeat break_line: count 4 is more than the 1 spawned 'npc_x_ford_spearman'; robot assumed the world sends more of them
- **ch11_kirmiras_road_p**: escort walk_column: 'obj_exile_carts' has no walk_to task; robot led it to loc_pramana_banyan (assumed it follows the player); escort to_kamyaka: 'obj_exile_carts' has no walk_to task; robot led it to loc_kamyaka_forest_road (assumed it follows the player); defeat down_warriors: count 4 is more than the 1 spawned 'obj_clan'; robot assumed the world sends more of them
- **ch11_shadow_on_the_forest_road_k**: follow keep_distance: 'obj_exile_carts' has no walk_to task; robot led it to loc_pramana_banyan (assumed it follows the player)
- **ch11_the_armour_and_the_earrings**: deliver physician: the world gave item_herb_paste at the pick-up place loc_physician_lane (params pick-up, not run by the engine)
- **ch11_the_gandharva_grove**: follow follow_arjuna: 'obj_arjuna_chariot' has no walk_to task; robot led it to loc_gandharva_grove (assumed it follows the player); defeat hold_flank: count 8 is more than the 1 spawned 'npc_a_gandharva'; robot assumed the world sends more of them; escort ladies: 'obj_ladies_carts' has no walk_to task; robot led it to loc_kaurava_cattle_camp (assumed it follows the player); escort ladies_quiet: 'obj_ladies_carts' has no walk_to task; robot led it to loc_kaurava_cattle_camp (assumed it follows the player)
- **ch11_the_kings_regret**: follow tail: 'npc_o_kanaka' has no walk_to task; robot led it to loc_shakuni_house (assumed it follows the player)
- **ch11_the_sindhu_kings_raid**: defeat footmen: count 10 is more than the 1 spawned 'npc_s_padati'; robot assumed the world sends more of them; escort lead_horses: 'obj_sindhu_chariot' has no walk_to task; robot led it to loc_exile_ashrama (assumed it follows the player)
- **ch11_the_womens_carts**: escort lead_carts: 'npc_s_cart_driver' has no walk_to task; robot led it to loc_pramana_banyan (assumed it follows the player); escort to_camp: 'npc_s_cart_driver' has no walk_to task; robot led it to loc_kaurava_cattle_camp (assumed it follows the player); escort home: 'npc_s_cart_driver' has no walk_to task; robot led it to loc_hastinapura_palace_gate (assumed it follows the player)
- **ch12_deed_herds_of_matsya**: defeat riders: count 12 is more than the 1 spawned 'npc_s_samshaptaka'; robot assumed the world sends more of them; escort home: 'npc_cow' has no walk_to task; robot led it to loc_matsya_ghosha_1 (assumed it follows the player); defeat stragglers: count 6 is more than the 1 spawned 'npc_s_samshaptaka'; robot assumed the world sends more of them
- **ch12_the_cattle_raid**: follow follow: 'npc_uttara' has no walk_to task; robot led it to loc_shami_tree (assumed it follows the player)
- **ch12_the_new_sairandhri**: follow caravan: 'obj_cloth_caravan' has no walk_to task; robot led it to loc_viratanagara (assumed it follows the player); follow see_off: 'npc_o_kanaka' has no walk_to task; robot led it to loc_virata_east_gate (assumed it follows the player)
- **ch12_the_night_watch**: defeat hold: count 3 is more than the 1 spawned 'npc_x_kichaka_kinsman'; robot assumed the world sends more of them; follow follow_bier: 'obj_bier' has no walk_to task; robot led it to loc_virata_shmashana (assumed it follows the player); escort other_road: 'npc_draupadi' has no walk_to task; robot led it to loc_sudeshna_quarters (assumed it follows the player)
- **ch12_wine_from_kichakas_house**: deliver salve: the world gave item_herb_paste at the pick-up place loc_virata_kitchen_garden (params pick-up, not run by the engine); escort girls: 'obj_dancing_girls' has no walk_to task; robot led it to loc_sudeshna_quarters (assumed it follows the player)
- **ch13_deed_envoys_road**: defeat hired: count 8 is more than the 1 spawned 'npc_x_hired_ferryhand'; robot assumed the world sends more of them; escort ferry_over: 'obj_krishna_chariot' has no walk_to task; robot led it to loc_ip_ghat (assumed it follows the player); escort escort_city: 'obj_krishna_chariot' has no walk_to task; robot led it to loc_hastinapura_west_gate (assumed it follows the player); escort lead_ford: 'obj_krishna_chariot' has no walk_to task; robot led it to loc_khandava_far_bank (assumed it follows the player); escort track: 'obj_krishna_chariot' has no walk_to task; robot led it to loc_hindon_ford (assumed it follows the player)
- **ch13_kuntis_message**: escort lead_kunti: 'npc_kunti' has no walk_to task; robot led it to loc_karna_prayer_place (assumed it follows the player)
- **ch13_prep_fresh_horses**: collect inspect: target 'obj_sound_horse' is not spawned by the mission; picked up as a world-tagged group; defeat riders: count 3 is more than the 1 spawned 'npc_x_ashu_rider'; robot assumed the world sends more of them
- **ch13_sanjayas_embassy_k**: escort ride_night: 'obj_sanjaya_chariot' has no walk_to task; robot led it to loc_envoy_road_thicket (assumed it follows the player); defeat dasyus: count 6 is more than the 1 spawned 'npc_x_dasyu'; robot assumed the world sends more of them; escort to_palace: 'npc_sanjaya' has no walk_to task; robot led it to loc_kings_chamber (assumed it follows the player)
- **ch13_sanjayas_embassy_p**: escort bring_in: 'obj_sanjaya_chariot' has no walk_to task; robot led it to loc_upaplavya_gate (assumed it follows the player); defeat hold_line: count 5 is more than the 1 spawned 'npc_x_angry_soldier'; robot assumed the world sends more of them; escort escort_out: 'obj_sanjaya_chariot' has no walk_to task; robot led it to loc_envoy_road_thicket (assumed it follows the player); defeat dasyus: count 6 is more than the 1 spawned 'npc_x_dasyu'; robot assumed the world sends more of them; escort to_border: 'obj_sanjaya_chariot' has no walk_to task; robot led it to loc_matsya_border_stone (assumed it follows the player)
- **ch13_the_camp_ditches_k**: escort logs: 'npc_elephant_war' has no walk_to task; robot led it to loc_kaurava_camp_ditch (assumed it follows the player); escort ride_out: 'npc_uluka' has no walk_to task; robot led it to loc_pandava_camp_ditch (assumed it follows the player); escort ride_back: 'npc_uluka' has no walk_to task; robot led it to loc_kaurava_camp (assumed it follows the player)
- **ch13_the_camp_ditches_p**: defeat bank_slip_foes: count 3 is more than the 1 spawned 'obj_mudslide_diggers'; robot assumed the world sends more of them; escort escort_out: 'npc_uluka' has no walk_to task; robot led it to loc_pandava_camp_ditch (assumed it follows the player)
- **ch13_the_envoys_road_k**: escort escort: 'obj_sanjaya_chariot' has no walk_to task; robot led it to loc_ip_ferry (assumed it follows the player); defeat river_toughs_foes: count 3 is more than the 1 spawned 'obj_ghat_toughs'; robot assumed the world sends more of them; escort reach: 'obj_sanjaya_chariot' has no walk_to task; robot led it to loc_upaplavya_gate (assumed it follows the player)
- **ch13_the_mother_at_the_river**: follow follow_krishna: 'obj_krishna_chariot' has no walk_to task; robot led it to loc_karna_krishna_halt (assumed it follows the player)
- **ch13_the_plot_in_the_hall**: escort lead_queen: 'npc_gandhari' has no walk_to task; robot led it to loc_sabha_women_gallery (assumed it follows the player)
- **ch14_linen_for_the_field**: defeat the_door_foes: count 2 is more than the 1 spawned 'obj_cloth_thieves'; robot assumed the world sends more of them
- **ch14_the_eighth_day_k**: defeat riders: count 6 is more than the 1 spawned 'npc_a_naga'; robot assumed the world sends more of them; defeat gap_foes: count 4 is more than the 1 spawned 'obj_naga_breakers'; robot assumed the world sends more of them
- **ch14_the_eighth_day_p**: defeat gandhara: count 8 is more than the 1 spawned 'obj_gandhara_horse'; robot assumed the world sends more of them; escort body: 'obj_iravan_bier' has no walk_to task; robot led it to loc_vajra_slot_p (assumed it follows the player)
- **ch14_the_first_morning_k**: defeat followers: count 10 is more than the 1 spawned 'obj_enemy_foot'; robot assumed the world sends more of them; defeat the_line_foes: count 4 is more than the 1 spawned 'obj_line_breakers'; robot assumed the world sends more of them
- **ch14_the_first_morning_p**: defeat advance: count 12 is more than the 1 spawned 'obj_enemy_foot'; robot assumed the world sends more of them; escort prince: 'obj_stretcher' has no walk_to task; robot led it to loc_vajra_slot_p (assumed it follows the player); defeat breach_foes: count 4 is more than the 1 spawned 'obj_madra_foot'; robot assumed the world sends more of them
- **ch14_the_grandsires_secret_k**: defeat raiders: count 4 is more than the 1 spawned 'obj_left_raiders'; robot assumed the world sends more of them
- **ch14_the_grandsires_secret_p**: escort lead: 'krishna' has no walk_to task; robot led it to loc_bhishma_tent_k (assumed it follows the player)
- **ch14_the_healers_for_the_grandsire**: defeat the_rush_foes: count 3 is more than the 1 spawned 'obj_desperate_wounded'; robot assumed the world sends more of them; escort lead_surgeons: 'npc_x_arrow_surgeon' has no walk_to task; robot led it to loc_bed_of_arrows (assumed it follows the player)
- **ch14_the_idle_chariot**: defeat looters: count 2 is more than the 1 spawned 'npc_x_field_looter'; robot assumed the world sends more of them
- **ch14_the_news_at_night**: escort escort: 'sanjaya' has no walk_to task; robot led it to loc_kings_chamber (assumed it follows the player)
- **ch15_ashvatthama_is_dead_k**: defeat driver_guard: count 3 is more than the 1 spawned 'obj_driver_hunters'; robot assumed the world sends more of them; defeat foot: count 10 is more than the 2 spawned 'npc_s_padati'; robot assumed the world sends more of them
- **ch15_ashvatthama_is_dead_p**: defeat foot_guard: count 8 is more than the 1 spawned 'npc_s_elephant_crew'; robot assumed the world sends more of them
- **ch15_karna_takes_the_field**: deliver bundles: the world gave item_arrow_bundles_6 at the pick-up place loc_field_arrow_carts_k (params pick-up, not run by the engine); escort carry_driver: 'npc_x_panchala_driver' has no walk_to task; robot led it to loc_field_pandava_front (assumed it follows the player)
- **ch15_outside_the_wheel_k**: defeat footmen: count 12 is more than the 1 spawned 'obj_pandava_foot'; robot assumed the world sends more of them; defeat mace_foes: count 4 is more than the 1 spawned 'obj_bhima_men'; robot assumed the world sends more of them; escort let_pass: 'npc_s_stretcher' has no walk_to task; robot led it to loc_field_middle (assumed it follows the player)
- **ch15_outside_the_wheel_p**: defeat shields: count 8 is more than the 1 spawned 'obj_sindhu_wall'; robot assumed the world sends more of them; escort pull_wounded: 'npc_s_padati' has no walk_to task; robot led it to loc_field_middle (assumed it follows the player); escort carry_home: 'npc_s_stretcher' has no walk_to task; robot led it to loc_pandava_camp (assumed it follows the player)
- **ch15_the_elephant_screen_k**: follow keep_legs: 'npc_elephant_supratika' has no walk_to task; robot led it to loc_field_middle (assumed it follows the player); defeat axemen: count 10 is more than the 1 spawned 'obj_pandava_axes'; robot assumed the world sends more of them; escort bear_king: 'npc_s_stretcher' has no walk_to task; robot led it to loc_kaurava_camp (assumed it follows the player)
- **ch15_the_elephant_screen_p**: defeat drivers: count 4 is more than the 1 spawned 'npc_s_rathin'; robot assumed the world sends more of them; defeat foot_guard: count 8 is more than the 1 spawned 'npc_s_elephant_crew'; robot assumed the world sends more of them; escort carry_wounded: 'npc_s_stretcher' has no walk_to task; robot led it to loc_pandava_healers (assumed it follows the player)
- **ch15_the_horse_lines_at_night**: escort lead_horses: 'npc_s_ashvapala' has no walk_to task; robot led it to loc_hiranvati (assumed it follows the player)
- **ch15_the_night_of_torches**: follow night_drive: 'npc_karna' has no walk_to task; robot led it to loc_field_middle (assumed it follows the player); escort pull_men: 'npc_s_padati' has no walk_to task; robot led it to loc_kaurava_camp (assumed it follows the player)
- **ch16_shalya_takes_the_reins**: follow follow: 'npc_karna' has no walk_to task; robot led it to loc_field_middle (assumed it follows the player)
- **ch16_the_arrow_carrier_k**: deliver runs: the world gave item_arrow_bundles_6 at the pick-up place loc_field_arrow_carts_k (params pick-up, not run by the engine); defeat cart_fire_foes: count 4 is more than the 1 spawned 'obj_cart_raiders'; robot assumed the world sends more of them
- **ch16_the_arrow_carrier_p**: escort patti_runs: 'npc_s_padati' has no walk_to task; robot led it to loc_field_middle (assumed it follows the player); deliver runs: the world gave item_arrow_bundles_6 at the pick-up place loc_field_arrow_carts_p (params pick-up, not run by the engine); escort rear: 'npc_nakula' has no walk_to task; robot led it to loc_field_arrow_carts_p (assumed it follows the player); escort escort_king: 'npc_yudhishthira' has no walk_to task; robot led it to loc_pandava_camp (assumed it follows the player); defeat riders: count 6 is more than the 1 spawned 'npc_s_cavalry'; robot assumed the world sends more of them
- **ch16_the_road_of_the_women**: escort lead: 'obj_ox_carts' has no walk_to task; robot led it to loc_road_hastina_kurukshetra_mid (assumed it follows the player); defeat raid_foes: count 3 is more than the 1 spawned 'obj_road_bandits'; robot assumed the world sends more of them; escort bring: 'npc_vidura' has no walk_to task; robot led it to loc_hastinapura_west_gate (assumed it follows the player); escort to_queen: 'npc_bhanumati' has no walk_to task; robot led it to loc_gandhari_quarters (assumed it follows the player)
- **ch16_the_search_at_the_lake_k**: follow charge: 'npc_shalya' has no walk_to task; robot led it to loc_field_middle (assumed it follows the player); escort drag: 'npc_s_padati' has no walk_to task; robot led it to loc_dvaipayana_lake (assumed it follows the player); defeat pursuers: count 6 is more than the 1 spawned 'npc_s_cavalry'; robot assumed the world sends more of them; defeat last_stand_foes: count 4 is more than the 2 spawned 'obj_pandava_riders'; robot assumed the world sends more of them; follow to_lake: 'npc_kripa' has no walk_to task; robot led it to loc_dvaipayana_lake (assumed it follows the player); defeat catch_them: count 2 is more than the 1 spawned 'npc_s_hunter'; robot assumed the world sends more of them; follow crowd: 'npc_s_camp_follower' has no walk_to task; robot led it to loc_samantapanchaka (assumed it follows the player)
- **ch16_the_search_at_the_lake_p**: defeat foot: count 12 is more than the 2 spawned 'npc_s_padati'; robot assumed the world sends more of them; follow walk: 'npc_yudhishthira' has no walk_to task; robot led it to loc_samantapanchaka (assumed it follows the player)
- **ch16_the_sunken_wheel**: escort sainik_escort_k: 'npc_p_sainik' has no walk_to task; robot led it to loc_field_kaurava_front (assumed it follows the player)
- **ch16_water_for_the_womens_tents**: escort lead_maids: 'npc_s_queen_attendants' has no walk_to task; robot led it to loc_hiranvati (assumed it follows the player); escort back_up: 'npc_s_queen_attendants' has no walk_to task; robot led it to loc_kaurava_women_quarter (assumed it follows the player); defeat jars_foes: count 2 is more than the 1 spawned 'obj_water_grabbers'; robot assumed the world sends more of them
- **ch17_deed_night_raid**: escort lead_out: 'npc_s_camp_follower' has no walk_to task; robot led it to loc_hiranvati (assumed it follows the player); escort wounded: world NPC npc_s_padati (not spawned) assumed to arrive with the player; escort ride: 'npc_x_dd_charioteer' has no walk_to task; robot led it to loc_oghavati_bank (assumed it follows the player)
- **ch17_prep_the_sleeping_watch**: escort drag: 'npc_x_conch_blower' has no walk_to task; robot led it to loc_pandava_gate_reeds (assumed it follows the player)
- **ch17_the_blind_kings_road_k**: escort widows: 'npc_a_widow' has no walk_to task; robot led it to loc_hastinapura_palace_gate (assumed it follows the player); escort king: 'npc_dhritarashtra' has no walk_to task; robot led it to loc_hastinapura_palace_gate (assumed it follows the player); escort lead: 'npc_dhritarashtra' has no walk_to task; robot led it to loc_kurujangala_road_shrine (assumed it follows the player); defeat road_bandits_foes: count 4 is more than the 1 spawned 'obj_shrine_bandits'; robot assumed the world sends more of them
- **ch17_the_guest_by_night**: escort lead: 'npc_krishna' has no walk_to task; robot led it to loc_gandhari_quarters (assumed it follows the player); escort torch: 'npc_daruka' has no walk_to task; robot led it to loc_hastinapura_west_gate (assumed it follows the player)
- **ch17_the_jewel_p**: follow keep_up: 'npc_bhima' has no walk_to task; robot led it to loc_ganga_hermitage_ford (assumed it follows the player); escort students: 'npc_a_brahmin_student' has no walk_to task; robot led it to loc_ganga_hermitage_ford (assumed it follows the player); escort escort_home: 'npc_bhima' has no walk_to task; robot led it to loc_oghavati_bank (assumed it follows the player)
- **ch17_the_last_chariot**: defeat jackals: count 3 is more than the 1 spawned 'npc_jackal'; robot assumed the world sends more of them; defeat strippers_foes: count 3 is more than the 1 spawned 'obj_king_strippers'; robot assumed the world sends more of them
- **ch17_the_women_on_the_field**: escort walk: 'npc_gandhari' has no walk_to task; robot led it to loc_field_middle (assumed it follows the player); escort bhanumati: 'npc_bhanumati' has no walk_to task; robot led it to loc_samantapanchaka (assumed it follows the player)
- **ch17_water_for_karna**: defeat wood_thieves_foes: count 2 is more than the 1 spawned 'obj_wood_thieves'; robot assumed the world sends more of them; escort widows: 'npc_x_karna_widow' has no walk_to task; robot led it to loc_ganga_rites_ghat (assumed it follows the player)
- **ch18_the_caravan_from_dwaraka**: escort vasanti_houses: 'npc_a_child' has no walk_to task; robot led it to loc_dwaraka_causeway (assumed it follows the player)
- **ch18_the_forest_fire**: escort lead: 'npc_dhritarashtra' has no walk_to task; robot led it to loc_hastinapura_west_gate (assumed it follows the player); follow follow: 'npc_vidura' has no walk_to task; robot led it to loc_vidura_tree (assumed it follows the player); escort lead_escape: 'npc_sanjaya' has no walk_to task; robot led it to loc_gangadvara_ghat (assumed it follows the player); escort cow: 'npc_cow' has no walk_to task; robot led it to loc_gangadvara_ghat (assumed it follows the player)
- **ch18_the_old_kings_gifts**: escort lead_carts: 'obj_gift_carts' has no walk_to task; robot led it to loc_ganga_rites_ghat (assumed it follows the player); defeat grabbers_foes: count 2 is more than the 1 spawned 'obj_gift_grabbers'; robot assumed the world sends more of them
- **ch18_the_turning_of_the_sun**: escort bier: 'obj_bhishma_bier' has no walk_to task; robot led it to loc_ganga_rites_ghat (assumed it follows the player)
- **ch18_the_white_horse**: follow follow: 'npc_horse_ashvamedha' has no walk_to task; robot led it to loc_kurujangala_marsh (assumed it follows the player); defeat hold: count 10 is more than the 1 spawned 'obj_trigartas'; robot assumed the world sends more of them
- **side_job_gate_steward**: escort walk: 'npc_x_old_hunter' has no walk_to task; robot led it to loc_gift_cook_fires (assumed it follows the player)
- **side_job_gopa**: escort drive_out: 'obj_kuru_herd' has no walk_to task; robot led it to loc_kuru_pasture (assumed it follows the player); escort home: 'obj_kuru_herd' has no walk_to task; robot led it to loc_kuru_goshtha (assumed it follows the player)
- **side_job_navika**: escort board: 'npc_a_pilgrim' has no walk_to task; robot led it to loc_hastina_ferry (assumed it follows the player); collect swimmer: target 'obj_goat_swimming' is not spawned by the mission; picked up as a world-tagged group
- **side_job_patti_drill**: escort last_man: 'npc_x_young_farmer' has no walk_to task; robot led it to loc_parade_ground_far (assumed it follows the player)
- **side_job_virata_night_watch**: escort see: 'npc_x_hungry_boy' has no walk_to task; robot led it to loc_virata_east_gate (assumed it follows the player)
- **side_job_wheels_before_dawn**: escort walk: 'npc_x_young_wheelwright' has no walk_to task; robot led it to loc_kaurava_stores (assumed it follows the player)
- **side_re_cattle_thief**: escort calf: 'obj_calf' has no walk_to task; robot led it to loc_kuru_goshtha (assumed it follows the player)
- **side_re_deer_on_the_field**: defeat dogs: count 3 is more than the 1 spawned 'npc_jackal'; robot assumed the world sends more of them
- **side_re_deserter**: escort lead: 'npc_x_young_deserter' has no walk_to task; robot led it to loc_kshetra_river_path (assumed it follows the player); escort walk: 'npc_x_young_deserter' has no walk_to task; robot led it to loc_own_camp_gate (assumed it follows the player)
- **side_re_eyes_of_the_road**: escort arena: 'npc_x_blind_soldier' has no walk_to task; robot led it to loc_arena_gate (assumed it follows the player); escort door: 'npc_x_blind_soldier' has no walk_to task; robot led it to loc_suta_quarter (assumed it follows the player)
- **side_re_flood_at_the_ferry**: escort people: 'npc_a_farmer' has no walk_to task; robot led it to loc_ganga_sandbar_hastina (assumed it follows the player); escort cow: 'obj_family_cow' has no walk_to task; robot led it to loc_hastina_ferry (assumed it follows the player)
- **side_re_loose_horse**: escort stable: 'npc_x_bay_mare' has no walk_to task; robot led it to loc_gandhara_stable (assumed it follows the player)
- **side_re_lost_child**: escort take_him: 'npc_x_lost_boy' has no walk_to task; robot led it to loc_ganga_eastern_steps (assumed it follows the player)
- **side_re_runaway_bull**: escort lead: 'npc_bull' has no walk_to task; robot led it to loc_milk_sellers_yard (assumed it follows the player)
- **side_re_wounded_traveller**: escort to_station: 'npc_x_wounded_courier' has no walk_to task; robot led it to loc_doab_waystation (assumed it follows the player)
- **side_tale_banyan_vow**: escort lead: 'npc_x_tale_revati_wife' has no walk_to task; robot led it to loc_forest_stream_crossing (assumed it follows the player); escort carry_him: 'npc_x_tale_dhruva_woodcutter' has no walk_to task; robot led it to loc_pramana_banyan (assumed it follows the player); escort bring_hermit: 'npc_x_tale_hermit' has no walk_to task; robot led it to loc_forest_stream_crossing (assumed it follows the player)
- **side_tale_garland_witness**: escort bring: 'npc_x_tale_milk_woman' has no walk_to task; robot led it to loc_sabha_hall_door (assumed it follows the player)
- **side_tale_half_cloth**: escort bring: 'npc_x_tale_vasuka_groom' has no walk_to task; robot led it to loc_lodging_lane_well (assumed it follows the player)
- **side_w_ascetic**: escort walk: 'npc_o_w_ascetic' has no walk_to task; robot led it to loc_hastina_steps (assumed it follows the player)
- **side_w_dead_mans_bundle**: escort walk: 'npc_x_wounded_soldier' has no walk_to task; robot led it to loc_lodging_lane_well (assumed it follows the player)
- **side_w_fire_from_the_hearth**: escort out: 'npc_x_potter_mother' has no walk_to task; robot led it to loc_kshetra_grama (assumed it follows the player)
- **side_w_first_furrow**: escort furrow_shoulders: 'npc_x_village_potter' has no walk_to task; robot led it to loc_potters_field_end (assumed it follows the player)
- **side_w_gambler**: escort drive: 'obj_kitava_cows' has no walk_to task; robot led it to loc_kumbha_grama (assumed it follows the player)
- **side_w_midwife**: escort walk_pushkala: 'npc_x_pushkala' has no walk_to task; robot led it to loc_hastina_shmashana (assumed it follows the player); escort walk_on: 'npc_x_pushkala' has no walk_to task; robot led it to loc_hastina_ghat (assumed it follows the player)
- **side_w_nishada_boy**: escort escort: 'npc_o_w_nishada_boy' has no walk_to task; robot led it to loc_nishada_village (assumed it follows the player)
- **side_w_physician**: escort cart: 'obj_handcart' has no walk_to task; robot led it to loc_physician_lane (assumed it follows the player)
- **side_w_the_old_envoy**: escort lane: 'npc_x_old_priest' has no walk_to task; robot led it to loc_market_lane (assumed it follows the player); escort to_well: 'npc_x_old_priest' has no walk_to task; robot led it to loc_lodging_lane_well (assumed it follows the player); escort west: 'npc_x_old_priest' has no walk_to task; robot led it to loc_hastinapura_west_gate (assumed it follows the player)
- **side_w_two_bowls**: escort lead: 'npc_x_soldier_mother' has no walk_to task; robot led it to loc_reed_hut (assumed it follows the player); escort walk: 'npc_x_young_deserter' has no walk_to task; robot led it to loc_kshetra_river_path (assumed it follows the player)

