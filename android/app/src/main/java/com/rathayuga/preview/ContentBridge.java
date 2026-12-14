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
    private static Thread worker;

    /** The packs of this APK (null when it has none: a build with everything inside). */
    static synchronized ContentPacks start(Context c) {
        if (packs != null) return packs;
        final Context app = c.getApplicationContext();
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

    private final ContentPacks own;

    ContentBridge(ContentPacks p) { own = p; }

    @JavascriptInterface
    public String state() { return own == null ? "{\"online\":false,\"packs\":[]}" : own.stateJson(); }
}
