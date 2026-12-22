# Phone test of the Android preview app (run 51)

Android 14, versionName=113.0.5672.136, emulator with software graphics (no GPU), so the frame rate is far below a real phone's.

Result: **passed** in 231 s

| check | result | detail |
|---|---|---|
| the app starts (process and WebView up) | pass | `{"pid": "3754", "sock": "webview_devtools_remote_3754"}` |
| the game page is open in the app | pass | `{"seconds": 8, "url": "https://appassets.androidplatform.net/index.html", "restarted": false}` |
| the game loads inside the app | pass | `{"seconds": 66, "ready": true, "frames": 27, "errors": []}` |
| time to the title recorded (before everything was loaded) | pass | `{"title_ms": 37352, "all_ms": 53636, "marks": {"script": 2571, "manifest": 4384, "start_tiles": 8642, "hero": 8646, "mission": 12766, "compiled": 18431, "booted` |
| no errors while loading | pass | `[]` |
| the first pack plays; the page asks the app about the rest (offline: it waits) | pass | `{"split": true, "bridge": true, "ready": false, "online": false, "packs": ["world:waiting", "people:waiting"], "tiles": ["t_08_09", "t_08_10", "t_09_10"]}` |
| the phone layout is on (touch buttons, no keyboard help) | pass | `{"coarse": false, "maxTouchPoints": 5, "help": "none"}` |
| frames keep coming (not frozen) | pass | `{"frames_in_20s": 50, "fps": 1.8556697204804853, "tier": "phone", "why": "phone: Android Emulator OpenGL ES Translator (Google SwiftShader)"}` |
| the page picked the phone tier by itself | pass | `{"tier": "phone", "auto": true, "why": "phone: Android Emulator OpenGL ES Translator (Google SwiftShader)", "cap": 30, "buffer": [667, 300], "pixelRatio": 0.73}` |
| first launch: a tap on Play on "Who is playing?" goes to the title | pass | `{"button": true, "after": "title"}` |
| a tap on the title opens the main menu | pass | `{"before": "title", "after": "menu"}` |
| the main menu rows are on screen ("New game" shown) | pass | `{"shown": true, "opacity": 1, "text": "New game", "waited_s": 1}` |
| Settings > Show performance shows the readout (FPS, tier, draws, GPU, load times) | pass | `{"on": true, "shown": true, "text": "RATHAYUGA performance\nFPS 4.0  frame 248.3 ms (worst 1050)\nJS 27.4 ms/frame (worst 449)  cap 30\ntier phone \u00b7 phone-` |
| a drag on the left half walks the hero | pass | `{"moved_m": 74.42, "from": [8.68, 9.28], "to": [8.68, 9.354421684100524], "fps": 5.1428600816343435}` |
| a drag on the right half turns the camera | pass | `{"turned_rad": 1.317}` |
| the hero's touch buttons are on screen (Sneak) | pass | `{"shown": true, "x": 1989.75, "y": 963.375}` |
| tapping Sneak crouches the hero, tapping again stands him up | pass | `{"after_first_tap": true, "after_second_tap": false}` |
| the 3D graphics are still running (WebGL context not lost) | pass | `{"lost": false}` |
| no errors while playing | pass | `[]` |
| the app did not crash | pass | `{"other_apps": ["com.android.systemui"]}` |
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

**the end of the test**

![04_end.png](04_end.png)

