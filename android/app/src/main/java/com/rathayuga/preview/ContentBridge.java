package com.rathayuga.preview;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.util.Log;
import android.webkit.JavascriptInterface;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;

/**
 * The rest of the game's files on the phone (ContentPacks, doc 18 MO4): one downloader for the app's whole life (it
 * outlives the activity when Android makes that again), started at the first launch; and what the page asks about it,
 * window.RathayugaContent.state() (preview/src/ui/content.js): {"online":bool,"packs":[{"id","state","got","bytes"}]},
 * read about once a second until every pack is in. Called on the WebView's bridge thread.
 */
final class ContentBridge {
    private static ContentPacks packs;
    private static Thread worker, speaker;
    private static ContentPacks voices;             // the spoken lines (null: none, or all inside the APK)
    private static volatile String lang = "";       // whose voices are fetched: "en", "hi", or none
    private static volatile boolean mobile;        // the player lets the voices come over mobile data too (Settings, Sound)
    private static Context context;

    /** The packs of this APK (null when it has none: a build with everything inside). */
    static synchronized ContentPacks start(Context c) {
        if (packs != null) return packs;
        final Context app = context = c.getApplicationContext();
        try (InputStream list = app.getAssets().open("site/assets/voice/voices.txt")) {
            voices = new ContentPacks(new File(app.getFilesDir(), "voices"), list, (s) -> Log.i("RathayugaVoices", s));
            voices.wanted = (id) -> !lang.isEmpty() && id.startsWith("voice_" + lang + "_");
            // the first part (the opening, chapters 1 and 2, the town) at once, the others after the world is in
            voices.now = (id) -> id.endsWith("_1") || packs == null || packs.allReady();
        } catch (IOException e) {
            voices = null;         // no voices in this build: the phone's own voice, or the text alone
        }
        try (InputStream list = app.getAssets().open("site/assets/content.txt")) {
            packs = new ContentPacks(new File(app.getFilesDir(), "content"), list, (s) -> Log.i("RathayugaContent", s));
        } catch (IOException e) {
            return null;           // no list in the APK: everything is inside
        }
        if (!packs.allReady()) {
            worker = new Thread(() -> packs.run(() -> online(app)), "content-packs");
            worker.setDaemon(true);
            worker.setPriority(Thread.MIN_PRIORITY);    // the game's own threads first
            worker.start();
        }
        return packs;
    }

    /** A file of the spoken lines that are in, or null. */
    static File voiceFile(String path) { ContentPacks v = voices; return v == null ? null : v.find(path); }

    private static synchronized void fetchVoices(String l) {
        lang = l;
        if (voices == null || voices.allReady() || (speaker != null && speaker.isAlive())) return;
        final ContentPacks v = voices; final Context app = context;
        speaker = new Thread(() -> v.run(() -> online(app) && (mobile || free(app))), "voice-packs");
        speaker.setDaemon(true);
        speaker.setPriority(Thread.MIN_PRIORITY);
        speaker.start();
    }

    private static boolean online(Context c) {
        try {
            ConnectivityManager cm = (ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
            Network n = cm == null ? null : cm.getActiveNetwork();
            NetworkCapabilities nc = n == null ? null : cm.getNetworkCapabilities(n);
            return nc != null && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (RuntimeException e) {
            return true;           // not known: try
        }
    }

    /** A network that costs nothing by the megabyte (Wi-Fi at home; a phone used as a hotspot does not count). */
    private static boolean free(Context c) {
        try {
            ConnectivityManager cm = (ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
            return cm != null && !cm.isActiveNetworkMetered();
        } catch (RuntimeException e) {
            return false;          // not known: wait
        }
    }

    private final ContentPacks own;

    ContentBridge(ContentPacks p) { own = p; }

    @JavascriptInterface
    public String state() { return own == null ? "{\"online\":false,\"packs\":[]}" : own.stateJson(); }

    /** The page says which language is spoken ("en" or "hi"; anything else: none is fetched). preview/src/audio/spoken.js */
    @JavascriptInterface
    public void voices(String l) { fetchVoices("en".equals(l) || "hi".equals(l) ? l : ""); }

    /** May the voices come over mobile data? (no, until the player says so: about 80 MB) */
    @JavascriptInterface
    public void voicesMobile(boolean yes) { mobile = yes; }

    /** As state(), for the packs of the spoken lines ("online": false also while they wait for Wi-Fi). */
    @JavascriptInterface
    public String voiceState() { ContentPacks v = voices; return v == null ? "{\"online\":false,\"packs\":[]}" : v.stateJson(); }
}
