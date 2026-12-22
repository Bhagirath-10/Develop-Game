#!/usr/bin/env bash
# Runs inside the emulator step of .github/workflows/android.yml: install the APK, start it, run the phone test,
# keep the logs. The result code goes to $OUT/code; the workflow fails the job on it after the pictures are kept.
# The store build (release.yml) is tested by the same script: APP_ID=<its id>, WHOLE=1 (nothing is downloaded later), and a
# set of split APKs (.apks, made by bundletool from the app bundle) that BUNDLETOOL=<bundletool.jar> installs as the store does.
set -u
export APP_ID=${APP_ID:-com.rathayuga.preview}
export WHOLE=${WHOLE:-0}
APK=${1:-out/rathayuga-preview.apk}
OUT=${2:-phone}
mkdir -p "$OUT"
adb wait-for-device
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
adb shell getprop ro.build.version.release > "$OUT/android_version.txt"
adb shell dumpsys package com.google.android.webview | grep -m1 versionName > "$OUT/webview_version.txt" || true
# a player sees Android's one-time "Viewing full screen" tip once; the test marks it as seen so it does not cover the game
adb shell settings put secure immersive_mode_confirmations confirmed
# the emulator has no GPU: hide "isn't responding" boxes of background apps (the launcher) that would swallow the
# touches. (hide_error_dialogs is not used: with it Android closes a slow foreground app instead of waiting.)
adb shell settings put global anr_show_background 0
# the home-screen app (launcher) stalls on the GPU-less emulator and its "isn't responding" box covers the game: the
# test does not need it, so it is switched off for the test (the app is started directly with am start)
for l in com.google.android.apps.nexuslauncher com.android.launcher3; do adb shell pm disable-user --user 0 "$l" >/dev/null 2>&1 || true; done
case "$APK" in
  *.apks) java -jar "$BUNDLETOOL" install-apks --apks="$APK" 2>&1 | tail -2; adb shell pm path "$APP_ID" | tee "$OUT/installed.txt" ;;
  *) adb install -r -g "$APK" 2>&1 | tail -2 ;;
esac
# the first run without a network (doc 18 MO4): the APK's first pack must play by itself; the rest would come from the
# release, where this build's packs are only put after this test passed (adb itself does not use the phone's network)
adb shell svc wifi disable || true
adb shell svc data disable || true
adb logcat -c
# no page settings: the app starts as a player's does, and the page picks its quality tier itself (the phone tier on
# every phone, the emulator's software graphics included); phone_check.mjs checks that it did
adb shell am start -W -n "$APP_ID/com.rathayuga.preview.MainActivity"
node android/test/phone_check.mjs "$OUT"
code=$?
# the pictures must show a drawn world, not an empty page: the middle of each game picture must not be one flat colour
python3 - "$OUT" <<'PY' || code=1
import json, sys, os
from PIL import Image, ImageStat
out = sys.argv[1]; rep = json.load(open(os.path.join(out, 'report.json')))
bad = []
for s in rep.get('shots', []):
    if s['file'].startswith('00_'):
        continue
    im = Image.open(os.path.join(out, s['file'])).convert('RGB'); w, h = im.size
    sd = sum(ImageStat.Stat(im.crop((w // 6, h // 4, w * 5 // 6, h * 3 // 4))).stddev) / 3
    s['detail_stddev'] = round(sd, 1)
    if sd < 8:
        bad.append('%s (%.1f)' % (s['file'], sd))
ok = not bad
rep['checks'].append({'name': 'the pictures show the 3D world (not an empty screen)', 'ok': ok, 'detail': bad or 'all drawn'})
rep['ok'] = rep['ok'] and ok
json.dump(rep, open(os.path.join(out, 'report.json'), 'w'), indent=1)
print(('PASS' if ok else 'FAIL') + ' the pictures show the 3D world', bad)
sys.exit(0 if ok else 1)
PY
echo $code > "$OUT/code"
adb logcat -d > "$OUT/logcat.txt" || true
grep -E "RathayugaWeb|chromium|AndroidRuntime" "$OUT/logcat.txt" | tail -300 > "$OUT/console.txt" || true
exit 0
