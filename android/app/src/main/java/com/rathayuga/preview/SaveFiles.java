package com.rathayuga.preview;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * The player's saves in a file of his own, and back (docs/design/21-open-world-bugs.md M6): the saves live inside the
 * app, so removing it lost them all. Android's own pickers ask where the file goes and which one is read: the app gets
 * that one file and nothing else, so it needs no storage permission.
 *   To a file    the page calls window.RathayugaFiles.save(name, text) (preview/src/ui/saves_safe.js). The text waits
 *                in the app's cache while the picker is open (Android may close the app meanwhile), is written to the
 *                chosen file and read back; a file that did not come out whole is deleted again.
 *   From a file  the page's own file input: MainActivity hands its request to open() below. The page checks what is in
 *                the file and touches no save before all of it is good.
 * How it went is told to the page: window.__rathayugaFile('saved' | 'cancelled' | 'failed' | 'too_big').
 */
final class SaveFiles {
    static final int SAVE = 7101, OPEN = 7102;          // the two pickers' request codes
    static final int MAX_BYTES = 16 * 1024 * 1024;      // the page's storage holds about 5 million characters
    private static final String TAG = "RathayugaWeb";

    /** Says a word to the page (on any thread). */
    interface Page { void tell(String result); }

    private final Activity activity;
    private final Page page;
    private final File staged;
    private boolean saving;                              // a picker for "To a file" is open
    private ValueCallback<Uri[]> chooser;                // the page's file input, waiting for a file

    SaveFiles(Activity activity, Page page) {
        this.activity = activity;
        this.page = page;
        staged = new File(activity.getCacheDir(), "saves_out.json");
    }

    /** From the page (the WebView's bridge thread). 'asked': the picker opens; else why not. */
    @JavascriptInterface
    public String save(String name, String text) {
        if (text == null || text.isEmpty()) return "failed";
        if (text.length() > MAX_BYTES) return "too_big";
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > MAX_BYTES) return "too_big";
        synchronized (this) {
            if (saving) return "busy";
            saving = true;
        }
        try (OutputStream out = new FileOutputStream(staged)) {
            out.write(bytes);
        } catch (IOException e) {
            Log.w(TAG, "saves to a file: " + e);
            done();
            return "failed";
        }
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/json").putExtra(Intent.EXTRA_TITLE, cleanName(name));
        activity.runOnUiThread(() -> {
            try {
                activity.startActivityForResult(i, SAVE);
            } catch (ActivityNotFoundException e) {      // a device without the files app
                done();
                page.tell("failed");
            }
        });
        return "asked";
    }

    /** The page's file input (WebChromeClient.onShowFileChooser, UI thread). */
    void open(ValueCallback<Uri[]> callback) {
        if (chooser != null) chooser.onReceiveValue(null);
        chooser = callback;
        // files apps name the type of a .json differently; what is in it is checked by the page
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                .putExtra(Intent.EXTRA_MIME_TYPES, new String[] {"application/json", "text/json", "text/plain", "application/octet-stream"});
        try {
            activity.startActivityForResult(i, OPEN);
        } catch (ActivityNotFoundException e) {
            give(null);
            page.tell("failed");
        }
    }

    /** From MainActivity.onActivityResult. True: it was one of ours. */
    boolean result(int request, int code, Intent data) {
        if (request != SAVE && request != OPEN) return false;
        Uri uri = code == Activity.RESULT_OK && data != null ? data.getData() : null;
        // only what a picker gives: a document of another app, never a path
        if (uri != null && !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) uri = null;
        final Uri u = uri;
        if (request == SAVE) {
            if (u == null) { done(); page.tell("cancelled"); return true; }
            new Thread(() -> { boolean ok = write(u); done(); page.tell(ok ? "saved" : "failed"); }, "saves-out").start();
        } else if (u == null) {
            give(null);
        } else {
            // (asked on a thread of its own: the file may lie in a cloud)
            new Thread(() -> {
                boolean big = size(u) > MAX_BYTES;
                activity.runOnUiThread(() -> { give(big ? null : new Uri[] {u}); if (big) page.tell("too_big"); });
            }, "saves-in").start();
        }
        return true;
    }

    private void give(Uri[] uris) {
        ValueCallback<Uri[]> c = chooser;
        chooser = null;
        if (c != null) c.onReceiveValue(uris);           // (null after Android restarted the app: the player asks again)
    }

    private void done() {
        if (staged.exists() && !staged.delete()) Log.w(TAG, "saves to a file: the copy in the cache stays");
        synchronized (this) { saving = false; }
    }

    // the staged text into the chosen file, and read back: is it all there, and nothing after it?
    private boolean write(Uri uri) {
        ContentResolver r = activity.getContentResolver();
        try {
            if (!staged.isFile()) return false;
            try (InputStream in = new FileInputStream(staged); OutputStream out = target(r, uri)) {
                if (out == null) return false;
                byte[] buf = new byte[65536];
                for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            }
            try (InputStream a = new FileInputStream(staged); InputStream b = r.openInputStream(uri)) {
                if (b != null && same(a, b)) return true;
            }
            Log.w(TAG, "saves to a file: it did not come out whole");
        } catch (IOException | RuntimeException e) {     // (a files app may answer with any of them)
            Log.w(TAG, "saves to a file: " + e);
        }
        try {
            DocumentsContract.deleteDocument(r, uri);
        } catch (FileNotFoundException | RuntimeException e) {
            // it cannot be deleted: the page would refuse it
        }
        return false;
    }

    // "wt" empties a file that was there; a files app that does not know it gets "w" (what is left over is found above)
    private static OutputStream target(ContentResolver r, Uri uri) throws IOException {
        try {
            return r.openOutputStream(uri, "wt");
        } catch (FileNotFoundException | RuntimeException e) {
            return r.openOutputStream(uri, "w");
        }
    }

    static boolean same(InputStream a, InputStream b) throws IOException {
        byte[] x = new byte[65536], y = new byte[65536];
        while (true) {
            int n = fill(a, x), m = fill(b, y);
            if (n != m) return false;
            for (int i = 0; i < n; i++) if (x[i] != y[i]) return false;
            if (n < x.length) return true;
        }
    }

    private static int fill(InputStream in, byte[] buf) throws IOException {
        int at = 0;
        for (int n; at < buf.length && (n = in.read(buf, at, buf.length - at)) > 0; ) at += n;
        return at;
    }

    // the size the files app names; -1: not known (the page looks at it again before it reads the file)
    private long size(Uri uri) {
        try (Cursor c = activity.getContentResolver().query(uri, new String[] {OpenableColumns.SIZE}, null, null, null)) {
            return c != null && c.moveToFirst() && !c.isNull(0) ? c.getLong(0) : -1;
        } catch (RuntimeException e) {
            return -1;
        }
    }

    static String cleanName(String name) {
        String n = name == null ? "" : name.replaceAll("[^A-Za-z0-9._-]", "").replaceAll("^\\.+", "");
        if (n.endsWith(".json")) n = n.substring(0, n.length() - 5);
        if (n.length() > 60) n = n.substring(0, 60);
        return (n.isEmpty() ? "rathayuga-saves" : n) + ".json";
    }
}
