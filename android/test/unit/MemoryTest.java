package com.rathayuga.preview;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import android.app.ActivityManager;
import android.content.Context;

import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.Shadows;
import org.robolectric.annotation.Config;

/**
 * What the page is told of the phone's memory (DeviceBridge), and what the new page is told after Android ended the old one for its
 * memory (MainActivity.onRenderProcessGone). The page's side: preview/test_memory.mjs. Run by gradle testDebugUnitTest (android.yml).
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34, manifest = Config.NONE)
public class MemoryTest {
    @Test public void thePageIsToldOfTheMemory() throws Exception {
        Context c = RuntimeEnvironment.getApplication();
        ActivityManager.MemoryInfo i = new ActivityManager.MemoryInfo();
        i.totalMem = 2800L * 1024 * 1024; i.lowMemory = true;
        ActivityManager m = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        Shadows.shadowOf(m).setMemoryInfo(i); Shadows.shadowOf(m).setIsLowRamDevice(true);
        JSONObject o = new JSONObject(new DeviceBridge(c).state());
        assertEquals(2800, o.getInt("ram_mb")); assertTrue(o.getBoolean("low_ram")); assertTrue(o.getBoolean("mem_low")); assertTrue(o.has("heap_mb"));
        assertTrue("what it said before is still there", o.has("headroom") && o.has("saver") && o.has("sdk"));
    }

    @Test public void theNumbersAsText() throws Exception {
        JSONObject o = new JSONObject("{\"a\":1" + DeviceBridge.memoryJson(3L * 1024 * 1024 * 1024, false, 256, false) + "}");
        assertEquals(3072, o.getInt("ram_mb")); assertEquals(256, o.getInt("heap_mb")); assertFalse(o.getBoolean("low_ram")); assertFalse(o.getBoolean("mem_low"));
    }

    @Test public void theNewPageKnowsThatTheOldOneWasEnded() {
        assertEquals("", MainActivity.query(null, 0));
        assertEquals("?back=1", MainActivity.query(null, 1));
        assertEquals("?q=low&pr=0.5&back=2", MainActivity.query("q=low&pr=0.5", 2));
        assertEquals("a launch with something else in it is not used", "?back=1", MainActivity.query("<x>", 1));
    }

    @Test public void onlySoonAfterEachOtherCounts() {
        assertEquals(1, MainActivity.lostAgain(0, 90_000_000L));
        assertEquals(2, MainActivity.lostAgain(1, 60_000L));
        assertEquals(1, MainActivity.lostAgain(3, 11 * 60_000L));
    }
}
