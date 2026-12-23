package com.rathayuga.preview;

import android.content.Context;
import android.os.BatteryManager;
import android.os.Build;
import android.os.PowerManager;
import android.os.SystemClock;
import android.webkit.JavascriptInterface;

/**
 * What the page asks the phone about its heat and battery (preview/src/render/thermal.js, doc 18 MO3), as
 * window.RathayugaDevice.state(): one small JSON object, read by the page every two seconds.
 *   headroom  PowerManager.getThermalHeadroom(10): 0 cool .. 1 the phone starts to throttle (more is hotter);
 *             -1 when not known (before Android 11, or the phone gives no value)
 *   status    PowerManager.getCurrentThermalStatus(): 0 none, 1 light, 2 moderate, 3 severe, 4 critical, 5 emergency,
 *             6 shutdown (0 before Android 10)
 *   saver     the battery saver is on (PowerManager.isPowerSaveMode())
 *   font      the font size set on the phone (1 normal, up to 2): from 1.15 on a new player starts with large text
 *   battery   the charge in percent (-1 not known); charging: on the charger
 * Called on the WebView's own bridge thread, never the UI thread. Android answers the headroom with NaN when it is
 * asked more often than about once a second, so it is asked at most every 2 s here and the last value kept between.
 */
final class DeviceBridge {
    private final PowerManager power;
    private final BatteryManager battery;
    private final Context context;
    private long headroomAt = -10_000;
    private float headroom = -1f;

    DeviceBridge(Context c) {
        context = c;
        power = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        battery = (BatteryManager) c.getSystemService(Context.BATTERY_SERVICE);
    }

    @JavascriptInterface
    public synchronized String state() {
        int status = 0;
        boolean saver = false;
        if (power != null) {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) status = power.getCurrentThermalStatus();
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    long now = SystemClock.elapsedRealtime();
                    if (now - headroomAt >= 2000) {
                        headroomAt = now;
                        float h = power.getThermalHeadroom(10);
                        if (!Float.isNaN(h)) headroom = h;
                    }
                }
                saver = power.isPowerSaveMode();
            } catch (RuntimeException e) {
                // a phone that does not answer: the page goes by its frame times
            }
        }
        int level = -1;
        boolean charging = false;
        if (battery != null) {
            try {
                level = battery.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
                if (level < 0 || level > 100) level = -1;
                charging = battery.isCharging();
            } catch (RuntimeException e) {
                level = -1;
            }
        }
        float font = context.getResources().getConfiguration().fontScale;
        return "{\"headroom\":" + (headroom >= 0 ? String.format(java.util.Locale.ROOT, "%.3f", headroom) : "-1")
                + ",\"status\":" + status + ",\"saver\":" + saver + ",\"battery\":" + level + ",\"charging\":" + charging
                + ",\"font\":" + String.format(java.util.Locale.ROOT, "%.2f", font > 0 ? font : 1f)
                + ",\"sdk\":" + Build.VERSION.SDK_INT + "}";
    }
}
