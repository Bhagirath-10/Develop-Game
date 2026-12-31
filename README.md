# Phone test of the Android preview app (run 20)

Android 14, versionName=113.0.5672.136, emulator with software graphics (no GPU), so the frame rate is far below a real phone's.

Result: **passed** in 449 s

| check | result | detail |
|---|---|---|
| the app starts (process and WebView up) | pass | `{"pid": "4085", "sock": "webview_devtools_remote_4085"}` |
| the game page is open in the app | pass | `{"seconds": 5, "url": "https://appassets.androidplatform.net/index.html", "restarted": false}` |
| the game loads inside the app | pass | `{"seconds": 179, "ready": true, "frames": 34, "errors": []}` |
| time to the title recorded (before everything was loaded) | pass | `{"title_ms": 97875, "all_ms": 165193, "marks": {"script": 2986, "manifest": 5045, "start_tiles": 16520, "land": 19365, "hero": 19505, "mission": 22124, "compile` |
| no errors while loading | pass | `[]` |
| the first pack plays; the page asks the app about the rest (offline: it waits) | pass | `{"split": true, "bridge": true, "ready": false, "online": false, "packs": ["world:waiting", "town:waiting", "people1:waiting", "people2:waiting", "people3:waiti` |
| the phone layout is on (touch buttons, no keyboard help) | pass | `{"coarse": false, "maxTouchPoints": 5, "help": "none"}` |
| frames keep coming (not frozen) | pass | `{"frames_in_20s": 23, "fps": 1.6438351660725752, "tier": "phone", "why": "phone: Android Emulator OpenGL ES Translator (Google SwiftShader)"}` |
| the page picked the phone tier by itself | pass | `{"tier": "phone", "auto": true, "why": "phone: Android Emulator OpenGL ES Translator (Google SwiftShader)", "cap": 30, "buffer": [1120, 505], "pixelRatio": 1.22` |
| first launch: a tap on Play on "Who is playing?" goes to the title | pass | `{"button": true, "after": "title"}` |
| a tap on the title opens the main menu | pass | `{"before": "title", "after": "menu"}` |
| the main menu rows are on screen ("New game" shown) | pass | `{"shown": true, "opacity": 1, "text": "New game", "waited_s": 2}` |
| Settings > Show performance shows the readout (FPS, tier, draws, GPU, load times) | pass | `{"on": true, "shown": true, "text": "RATHAYUGA performance\nFPS 1.1  frame 951.4 ms (worst 3650)\nJS 130.1 ms/frame (worst 3484)  cap 30\ntier phone \u00b7 phon` |
| a drag on the left half walks the hero | pass | `{"moved_m": 15.57, "from": [8.68, 9.28], "to": [8.68, 9.295565006599999], "fps": 1.3953491617091227}` |
| a drag on the right half turns the camera | pass | `{"turned_rad": 1.317}` |
| the hero's touch buttons are on screen (Sneak) | pass | `{"shown": true, "x": 1989.75, "y": 963.375}` |
| tapping Sneak crouches the hero, tapping again stands him up | pass | `{"after_first_tap": true, "after_second_tap": false}` |
| To a file: Android's own picker opens, and the saves are written where it says | pass | `{"saved_at": "2026-12-31T04:22:39.432Z", "button": true, "picker": true, "save": {"x": 927.5, "y": 2274, "text": "SAVE"}, "said": "Your saves are in the file.",` |
| From a file: the file is picked in Android's own picker, and the deleted save is back | pass | `{"gone": null, "picker": true, "file": {"x": 346.5, "y": 1186.5, "text": "rathayuga-saves-2026-12-31.json"}, "ask": "Replace saves with the file?", "done": "Sav` |
| the 3D graphics are still running (WebGL context not lost) | pass | `{"lost": false}` |
| no errors while playing | pass | `[]` |
| the app did not crash | pass | `{"other_apps": ["com.android.systemui"]}` |
| the report knows the phone and the app version | pass | `"{\"model\":\"Google sdk_gphone64_x86_64\",\"android\":\"14\",\"sdk\":34,\"version\":\"0.1.20\",\"ended\":[]}"` |
| killed while playing: after the new start the report says so | pass | `{"was": {"fault": 1, "crash": 0, "freeze": 12, "slow": 1, "long": 0, "notes": 0}, "now": {"fault": 1, "crash": 1, "freeze": 12, "slow": 1, "long": 0, "notes": 0` |
| the pictures show the 3D world (not an empty screen) | pass | `"all drawn"` |

**the app just after the game loaded**

![01_loaded.png](01_loaded.png)

**first launch: who is playing**

![01a_who.png](01a_who.png)

**the main menu after a tap on the title**

![01b_menu.png](01b_menu.png)

**Settings with the performance readout switched on**

![01c_perf.png](01c_perf.png)

**walking: a finger held on the left half of the screen**

![02_walking.png](02_walking.png)

**after turning the camera with a drag on the right half**

![03_looked.png](03_looked.png)

**the hero sneaking after a tap on Sneak**

![03b_sneak.png](03b_sneak.png)

**the saves came back from the file**

![05_saves_back.png](05_saves_back.png)

**the end of the test**

![04_end.png](04_end.png)

