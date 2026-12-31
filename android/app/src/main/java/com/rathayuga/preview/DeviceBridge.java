package com.rathayuga.preview;

import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.Context;
import android.os.BatteryManager;
import android.os.Build;
import android.os.PowerManager;
import android.os.SystemClock;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * What the page asks the phone about its heat and battery (preview/src/render/thermal.js, doc 18 MO3), as
 * window.RathayugaDevice.state(): one small JSON object, read by the page every two seconds.
 *   headroom  PowerManager.getThermalHeadroom(10): 0 cool .. 1 the phone starts to throttle (more is hotter);
 *             -1 when not known (before Android 11, or the phone gives no value)
 *   status    PowerManager.getCurrentThermalStatus(): 0 none, 1 light, 2 moderate, 3 severe, 4 critical, 5 emergency,
 *             6 shutdown (0 before Android 10)
 *   saver     the battery saver is on (PowerManager.isPowerSaveMode())
 *   font      the font size set on the phone (1 normal, up to 2): from 1.15 on a new player starts with large text
 *   ram_mb    the phone's memory in MB, as the system counts it (a phone of 3 GB: about 2800); 0 when not known
 *   low_ram   Android calls this a phone with little memory (Android Go); heap_mb: what it lets one app's own code hold
 *   mem_low   the phone is short of memory now: the page lets go what it can (preview/src/ui/comeback.js)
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
                + ",\"sdk\":" + Build.VERSION.SDK_INT + memory() + "}";
    }

    private String memory() {
        try {
            ActivityManager m = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
            if (m == null) return "";
            ActivityManager.MemoryInfo i = new ActivityManager.MemoryInfo();
            m.getMemoryInfo(i);
            return memoryJson(i.totalMem, m.isLowRamDevice(), m.getMemoryClass(), i.lowMemory);
        } catch (RuntimeException e) {
            return "";   // a phone that does not answer: the page goes by the browser's rounded number
        }
    }

    static String memoryJson(long totalBytes, boolean lowRam, int heapMb, boolean lowNow) {
        return ",\"ram_mb\":" + totalBytes / (1024 * 1024) + ",\"low_ram\":" + lowRam + ",\"heap_mb\":" + heapMb + ",\"mem_low\":" + lowNow;
    }

    /**
     * For the problem report (preview/src/ui/report.js): the app's version, the phone's model and Android version, and
     * why Android says the app ended the last times (from Android 11 on). No name, number or account of anybody.
     */
    @JavascriptInterface
    public String about() {
        JSONObject o = new JSONObject();
        try {
            o.put("model", Build.MANUFACTURER + " " + Build.MODEL).put("android", Build.VERSION.RELEASE).put("sdk", Build.VERSION.SDK_INT);
            try {
                o.put("version", context.getPackageManager().getPackageInfo(context.getPackageName(), 0).versionName);
            } catch (android.content.pm.PackageManager.NameNotFoundException e) {
                o.put("version", "?");
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) o.put("ended", ends());
        } catch (JSONException | RuntimeException e) {
            // what is known so far is told
        }
        return o.toString();
    }

    @android.annotation.TargetApi(Build.VERSION_CODES.R)
    private JSONArray ends() throws JSONException {
        JSONArray a = new JSONArray();
        ActivityManager m = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
        if (m == null) return a;
        for (ApplicationExitInfo x : m.getHistoricalProcessExitReasons(context.getPackageName(), 0, 6)) {
            a.put(new java.text.SimpleDateFormat("MM-dd HH:mm:ss", java.util.Locale.ROOT).format(new java.util.Date(x.getTimestamp()))
                    + " " + why(x.getReason()) + " " + x.getPss() / 1024 + " MB");
        }
        return a;
    }

    static String why(int reason) {
        switch (reason) {
            case 1: return "closed itself";              // ApplicationExitInfo.REASON_EXIT_SELF and so on
            case 2: return "stopped by a signal";
            case 3: return "phone out of memory";
            case 4: return "app crash";
            case 5: return "native crash";
            case 6: return "did not answer";
            case 7: return "did not start";
            case 9: return "used too much";
            case 10: case 11: return "closed by the user";
            default: return "reason " + reason;
        }
    }
}
