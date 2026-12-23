package com.rathayuga.preview;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.Bundle;
import android.os.Looper;
import android.os.ParcelFileDescriptor;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileNotFoundException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * SaveFiles (doc 21 M6) against Android's own classes, no phone: the intents it sends, the file it writes through a
 * files app, and what it does when that goes wrong. Run by gradle testDebugUnitTest (android.yml).
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34, manifest = Config.NONE)
public class SaveFilesTest {
    /** A files app with one document; it can cut the file off, leave old bytes, refuse "wt", or name a size. */
    public static class Docs extends ContentProvider {
        static File file; static boolean noWt, refuse; static Long size; static int deleted;
        @Override public boolean onCreate() { return true; }
        @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
            if (refuse) throw new FileNotFoundException("no");
            if (mode.startsWith("w")) {
                if (noWt && mode.contains("t")) throw new IllegalArgumentException("mode " + mode);
                return ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_WRITE_ONLY | ParcelFileDescriptor.MODE_CREATE
                        | (mode.contains("t") ? ParcelFileDescriptor.MODE_TRUNCATE : 0));
            }
            return ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY);
        }
        @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) {
            MatrixCursor c = new MatrixCursor(new String[] {"_size"}); c.addRow(new Object[] {size}); return c;
        }
        @Override public Bundle call(String method, String arg, Bundle extras) {
            if (method.contains("deleteDocument")) deleted++;
            return new Bundle();
        }
        @Override public String getType(Uri u) { return "application/json"; }
        @Override public Uri insert(Uri u, ContentValues v) { return null; }
        @Override public int delete(Uri u, String s, String[] a) { return 0; }
        @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
    }

    static final Uri DOC = Uri.parse("content://docs.test/document/1");
    final List<String> told = new ArrayList<>();
    Activity act; SaveFiles files; File staged;

    @Before public void setUp() throws Exception {
        org.robolectric.shadows.ShadowLog.stream = System.out;
        Robolectric.setupContentProvider(Docs.class, "docs.test");
        act = Robolectric.buildActivity(Activity.class).setup().get();
        files = new SaveFiles(act, r -> { synchronized (told) { told.add(r); } });
        staged = new File(act.getCacheDir(), "saves_out.json");
        Docs.file = File.createTempFile("doc", ".json"); Docs.noWt = Docs.refuse = false; Docs.size = null; Docs.deleted = 0;
    }
    void idle() { shadowOf(Looper.getMainLooper()).idle(); }
    String word() throws Exception {
        for (int i = 0; i < 200; i++) { idle(); synchronized (told) { if (!told.isEmpty()) return told.remove(0); } Thread.sleep(10); }
        return null;
    }
    static Intent picked(Uri u) { return new Intent().setData(u); }
    static final String TEXT = "{\"a\":\"हस्तिनापुर\"}";

    @Test public void toAFile() throws Exception {
        assertEquals("asked", files.save("rathayuga-saves.json", TEXT)); idle();
        Intent i = shadowOf(act).getNextStartedActivityForResult().intent;
        assertEquals(Intent.ACTION_CREATE_DOCUMENT, i.getAction());
        assertEquals("rathayuga-saves.json", i.getStringExtra(Intent.EXTRA_TITLE));
        assertEquals("busy", files.save("b.json", "{}"));
        assertTrue(files.result(SaveFiles.SAVE, Activity.RESULT_OK, picked(DOC)));
        assertEquals("saved", word());
        assertEquals(TEXT, new String(Files.readAllBytes(Docs.file.toPath()), StandardCharsets.UTF_8));
        assertFalse(staged.exists());
        assertEquals("asked", files.save("b.json", "{}"));
    }
    @Test public void overAnOldLongerFile() throws Exception {
        Files.write(Docs.file.toPath(), new byte[500]);
        files.save("a", TEXT); idle(); files.result(SaveFiles.SAVE, Activity.RESULT_OK, picked(DOC));
        assertEquals("saved", word());
        assertEquals(TEXT.getBytes(StandardCharsets.UTF_8).length, Docs.file.length());
    }
    @Test public void aFilesAppThatLeavesOldBytesIsFoundOut() throws Exception {
        Files.write(Docs.file.toPath(), new byte[500]); Docs.noWt = true;
        files.save("a", TEXT); idle(); files.result(SaveFiles.SAVE, Activity.RESULT_OK, picked(DOC));
        assertEquals("failed", word());
    }
    @Test public void aFilesAppThatRefuses() throws Exception {
        Docs.refuse = true;
        files.save("a", TEXT); idle(); files.result(SaveFiles.SAVE, Activity.RESULT_OK, picked(DOC));
        assertEquals("failed", word()); assertFalse(staged.exists());
        assertEquals("asked", files.save("a", TEXT));
    }
    @Test public void cancelled() throws Exception {
        files.save("a", TEXT); idle(); files.result(SaveFiles.SAVE, Activity.RESULT_CANCELED, null);
        assertEquals("cancelled", word()); assertFalse(staged.exists());
        assertEquals("asked", files.save("a", TEXT));
    }
    @Test public void aPathIsNotADocument() throws Exception {
        files.save("a", TEXT); idle(); files.result(SaveFiles.SAVE, Activity.RESULT_OK, picked(Uri.fromFile(new File("/data/x"))));
        assertEquals("cancelled", word());
    }
    @Test public void androidClosedTheAppMeanwhile() throws Exception {
        files.save("a", TEXT); idle();
        SaveFiles again = new SaveFiles(act, r -> { synchronized (told) { told.add(r); } });
        assertTrue(again.result(SaveFiles.SAVE, Activity.RESULT_OK, picked(DOC)));
        assertEquals("saved", word());
        assertEquals(TEXT, new String(Files.readAllBytes(Docs.file.toPath()), StandardCharsets.UTF_8));
        assertTrue(again.result(SaveFiles.OPEN, Activity.RESULT_OK, picked(DOC)));       // no input waits: nothing happens
        Thread.sleep(100); idle();
    }
    @Test public void tooBig() {
        char[] c = new char[SaveFiles.MAX_BYTES + 1]; Arrays.fill(c, 'a');
        assertEquals("too_big", files.save("a", new String(c)));
        c = new char[SaveFiles.MAX_BYTES / 2]; Arrays.fill(c, 'ह');                      // three bytes each
        assertEquals("too_big", files.save("a", new String(c)));
        assertEquals("failed", files.save("a", "")); assertEquals("failed", files.save("a", null));
        assertNull(shadowOf(act).getNextStartedActivityForResult());
    }
    Uri[] got; int calls;
    void open() { files.open(u -> { got = u; calls++; }); }
    void until(int n) throws Exception { for (int i = 0; i < 200 && calls < n; i++) { idle(); Thread.sleep(10); } assertEquals(n, calls); }
    @Test public void fromAFile() throws Exception {
        open(); Intent i = shadowOf(act).getNextStartedActivityForResult().intent;
        assertEquals(Intent.ACTION_OPEN_DOCUMENT, i.getAction());
        assertNotNull(i.getStringArrayExtra(Intent.EXTRA_MIME_TYPES));
        files.result(SaveFiles.OPEN, Activity.RESULT_OK, picked(DOC)); until(1);
        assertArrayEquals(new Uri[] {DOC}, got);
        open(); files.result(SaveFiles.OPEN, Activity.RESULT_CANCELED, null); until(2); assertNull(got);
        Docs.size = SaveFiles.MAX_BYTES + 1L; open(); files.result(SaveFiles.OPEN, Activity.RESULT_OK, picked(DOC)); until(3);
        assertNull(got); assertEquals("too_big", word());
        open(); open(); until(4); assertNull(got);                                        // asked twice: the first gets its answer
        assertFalse(files.result(1, Activity.RESULT_OK, null));
    }
    @Test public void names() {
        assertEquals("rathayuga-saves.json", SaveFiles.cleanName(null));
        assertEquals("rathayuga-saves.json", SaveFiles.cleanName("///"));
        assertEquals("x.json", SaveFiles.cleanName("../x.json"));
        assertEquals(65, SaveFiles.cleanName(new String(new char[300]).replace('\0', 'a')).length());
    }
    @Test public void sameBytes() throws Exception {
        byte[] a = new byte[70000], b = a.clone(); b[69999] = 1;
        assertTrue(SaveFiles.same(new ByteArrayInputStream(a), new ByteArrayInputStream(a.clone())));
        assertFalse(SaveFiles.same(new ByteArrayInputStream(a), new ByteArrayInputStream(b)));
        assertFalse(SaveFiles.same(new ByteArrayInputStream(a), new ByteArrayInputStream(new byte[69999])));
    }
}
