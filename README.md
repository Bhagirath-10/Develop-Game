# Phone test of the Android preview app (run 17)

Android 14, versionName=113.0.5672.136, emulator with software graphics (no GPU), so the frame rate is far below a real phone's.

Result: **passed** in 189 s

| check | result | detail |
|---|---|---|
| the app starts (process and WebView up) | pass | `{"pid": "3854", "sock": "webview_devtools_remote_3854"}` |
| the game page is open in the app | pass | `{"seconds": 2, "url": "https://appassets.androidplatform.net/index.html", "restarted": false}` |
| the game loads inside the app | pass | `{"seconds": 94, "ready": true, "frames": 4, "errors": []}` |
| no errors while loading | pass | `[]` |
| the phone layout is on (touch buttons, no keyboard help) | pass | `{"coarse": false, "maxTouchPoints": 5, "help": "none"}` |
| frames keep coming (not frozen) | pass | `{"frames_in_20s": 27, "fps": 1.7647058823529411, "tier": "phone", "why": "phone: Android Emulator OpenGL ES Translator (Google SwiftShader)"}` |
| the page picked the phone tier by itself | pass | `{"tier": "phone", "auto": true, "why": "phone: Android Emulator OpenGL ES Translator (Google SwiftShader)", "cap": 30, "buffer": [1116, 502], "pixelRatio": 1.22` |
| a tap on the title opens the main menu | pass | `{"before": "title", "after": "menu"}` |
| the main menu rows are on screen ("New game" shown) | pass | `{"shown": true, "opacity": 1, "text": "New game", "waited_s": 2}` |
| a drag on the left half walks the hero | pass | `{"moved_m": 8.99, "from": [8.68, 9.28], "to": [8.68, 9.28898756442294], "fps": 1.7391304347826086}` |
| a drag on the right half turns the camera | pass | `{"turned_rad": 1.317}` |
| the RUN button is on screen | pass | `{"shown": true, "x": 2275.999969482422, "y": 840.5000381469727, "text": "RUN"}` |
| tapping RUN switches to running | pass | `{"before": "RUN", "after": "WALK"}` |
| the 3D graphics are still running (WebGL context not lost) | pass | `{"lost": false}` |
| no errors while playing | pass | `[]` |
| the app did not crash | pass | `{"other_apps": ["com.android.systemui"]}` |
| the pictures show the 3D world (not an empty screen) | pass | `"all drawn"` |

**the app just after the game loaded**

![01_loaded.png](01_loaded.png)

**the main menu after a tap on the title**

![01b_menu.png](01b_menu.png)

**walking: a finger held on the left half of the screen**

![02_walking.png](02_walking.png)

**after turning the camera with a drag on the right half**

![03_looked.png](03_looked.png)

**the end of the test**

![04_end.png](04_end.png)

