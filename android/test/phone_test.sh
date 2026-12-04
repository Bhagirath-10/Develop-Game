#!/usr/bin/env bash
# Runs inside the emulator step of .github/workflows/android.yml: install the APK, start it, run the phone test,
# keep the logs. The result code goes to $OUT/code; the workflow fails the job on it after the pictures are kept.
set -u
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
adb install -r -g "$APK" 2>&1 | tail -2
adb logcat -c
# low tier, half resolution, no shadows: software graphics on the emulator draw well under 1 frame a second at full
# settings, slow enough for Android to call the app frozen. A real phone uses the page's own settings.
adb shell am start -W -n com.rathayuga.preview/.MainActivity --es query "q=low\&pr=0.5\&shadows=0"
node android/test/phone_check.mjs "$OUT"
echo $? > "$OUT/code"
adb logcat -d > "$OUT/logcat.txt" || true
grep -E "RathayugaWeb|chromium|AndroidRuntime" "$OUT/logcat.txt" | tail -300 > "$OUT/console.txt" || true
exit 0
