package com.rathayuga.preview;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.function.BooleanSupplier;
import java.util.function.Consumer;
import java.util.function.Predicate;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * The rest of the game's files (doc 18 MO4): the APK holds the first pack (the cold open, chapter 1 and the town around
 * the school); the other tiles, characters, props and animals are fetched once, in the background, on first play, from
 * the release of the public repository (preview/pack_split.mjs makes the packs, .github/workflows/android.yml uploads
 * them), and kept in the app's own files. MainActivity serves them to the page on the same private https address as
 * the APK's files, so after that the game needs no network again.
 *
 * Plain Java (no Android classes), so preview/test_download.mjs runs this very code on a desktop JVM against a local
 * server. One pack at a time, in order:
 *   - downloaded to content/&lt;id&gt;-&lt;hash&gt;.part, resumed with an HTTP Range request after a dropped connection;
 *   - checked: its size and SHA-256 must be the ones written into the APK (assets/content.txt), else it is thrown away;
 *   - unpacked into content/&lt;id&gt;-&lt;hash&gt;.tmp/ (names with ".." or a leading "/" refused), marked done, then
 *     renamed to content/&lt;id&gt;-&lt;hash&gt;/ in one step: a pack is either all there or not used at all;
 *   - offline or after a failure: waits (5 s, doubling up to 2 min) and tries again while the app is open.
 * The spoken lines (assets/voice/voices.txt, .github/workflows/voices.yml) are a second list of the same kind in a folder of its
 * own, of which only the chosen language is fetched (wanted, now).
 * Folders of packs the APK no longer names (an older build) are deleted.
 */
public final class ContentPacks {
    static final class Pack {
        final String id, sha, url;
        final long bytes;
        final File dir, part, tmp;
        volatile String state = "waiting";
        volatile long got;
        volatile String error;

        Pack(File root, String id, long bytes, String sha, String url) {
            this.id = id; this.bytes = bytes; this.sha = sha; this.url = url;
            String key = id + "-" + sha.substring(0, 12);
            dir = new File(root, key); part = new File(root, key + ".part"); tmp = new File(root, key + ".tmp");
        }
        boolean ready() { return "ready".equals(state); }
    }

    final File root;
    final List<Pack> packs = new ArrayList<>();
    private final Consumer<String> log;
    private volatile boolean online;
    /** Which packs this player needs (the voices of his language only, ContentBridge) and which of them may be fetched now. */
    volatile Predicate<String> wanted = (id) -> true, now = (id) -> true;

    /** list: the APK's assets/content.txt (one line a pack: id, bytes, sha256, url; tab-separated; # comments). */
    public ContentPacks(File root, InputStream list, Consumer<String> log) throws IOException {
        this.root = root; this.log = log;
        root.mkdirs();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(list, StandardCharsets.UTF_8))) {
            for (String line; (line = r.readLine()) != null; ) {
                if (line.isEmpty() || line.startsWith("#")) continue;
                String[] f = line.split("\t");
                if (f.length < 4 || !f[0].matches("[a-z0-9_]+") || !f[2].matches("[0-9a-f]{64}") || !safe(f[3])) continue;
                packs.add(new Pack(root, f[0], Long.parseLong(f[1]), f[2], f[3]));
            }
        }
        for (Pack p : packs) {
            if (new File(p.dir, ".done").isFile()) { p.state = "ready"; p.got = p.bytes; }
            else if (p.part.isFile()) p.got = Math.min(p.part.length(), p.bytes);     // a part from last time: resumed
        }
        cleanup();
    }

    /** Packs come over https only; plain http only from this same machine (the desktop test, preview/test_download.mjs). */
    static boolean safe(String url) { return url.startsWith("https://") || url.matches("http://127\\.0\\.0\\.1:[0-9]+/.*"); }

    public boolean allReady() { for (Pack p : packs) if (!p.ready() && wanted.test(p.id)) return false; return true; }

    /** A file of a pack that is in, for a page path such as /assets/chars/karna/karna.glb; null if none has it. */
    public File find(String path) {
        if (path == null || path.contains("..") || path.contains("\\")) return null;
        String rel = path.startsWith("/") ? path.substring(1) : path;
        if (rel.isEmpty() || rel.startsWith(".")) return null;
        for (Pack p : packs) {
            if (!p.ready()) continue;
            File f = new File(p.dir, rel);
            if (f.isFile()) return f;
        }
        return null;
    }

    /** For the page (window.RathayugaContent.state(), src/ui/content.js): every pack's state and bytes so far. */
    public String stateJson() {
        StringBuilder b = new StringBuilder("{\"online\":").append(online).append(",\"packs\":[");
        for (int i = 0; i < packs.size(); i++) {
            Pack p = packs.get(i);
            if (i > 0) b.append(',');
            b.append("{\"id\":\"").append(p.id).append("\",\"state\":\"").append(p.state).append("\",\"got\":").append(p.got)
                    .append(",\"bytes\":").append(p.bytes);
            if (p.error != null) b.append(",\"error\":\"").append(p.error.replaceAll("[^A-Za-z0-9 .:_/-]", "")).append('"');
            b.append('}');
        }
        return b.append("]}").toString();
    }

    /** Fetches every pack that is not in yet; returns when all are in (or the thread is interrupted). */
    public void run(BooleanSupplier isOnline) {
        long wait = 5000;
        while (!allReady() && !Thread.currentThread().isInterrupted()) {
            online = isOnline.getAsBoolean();
            boolean failed = false;
            if (online) {
                for (Pack p : packs) {
                    if (p.ready() || !wanted.test(p.id) || !now.test(p.id)) continue;
                    try {
                        fetch(p);
                        wait = 5000;
                    } catch (IOException | RuntimeException e) {
                        p.state = "waiting"; p.error = String.valueOf(e.getMessage());
                        log.accept("pack " + p.id + ": " + p.error);
                        failed = true;
                        break;                       // in order: the next pack after this one is in
                    }
                }
            }
            if (allReady()) break;
            try {
                Thread.sleep(online && failed ? wait : 5000);
            } catch (InterruptedException e) {
                return;
            }
            if (failed) wait = Math.min(wait * 2, 120000);
        }
        online = isOnline.getAsBoolean();
    }

    private void fetch(Pack p) throws IOException {
        if (!p.part.isFile() || p.part.length() != p.bytes) download(p);
        p.state = "checking";
        if (p.part.length() != p.bytes || !p.sha.equals(sha256(p.part))) {
            p.part.delete();
            throw new IOException("the downloaded file is not the expected one (size or SHA-256)");
        }
        unpack(p);
        p.part.delete();
        p.state = "ready"; p.got = p.bytes; p.error = null;
        log.accept("pack " + p.id + " in: " + p.dir);
    }

    private void download(Pack p) throws IOException {
        long have = p.part.isFile() ? p.part.length() : 0;
        if (have > p.bytes) { p.part.delete(); have = 0; }
        p.state = "downloading"; p.got = have;
        HttpURLConnection c = (HttpURLConnection) URI.create(p.url).toURL().openConnection();
        try {
            c.setInstanceFollowRedirects(true);   // a release file redirects to GitHub's file store
            c.setConnectTimeout(20000);
            c.setReadTimeout(30000);
            c.setRequestProperty("User-Agent", "rathayuga-preview-app");
            c.setRequestProperty("Accept", "application/octet-stream");
            if (have > 0) c.setRequestProperty("Range", "bytes=" + have + "-");
            int code = c.getResponseCode();
            if (code == 416) { p.part.delete(); throw new IOException("HTTP 416 (the part kept does not fit): starting again"); }
            if (code != 200 && code != 206) throw new IOException("HTTP " + code);
            String range = c.getHeaderField("Content-Range");
            boolean append = code == 206 && have > 0 && range != null && range.startsWith("bytes " + have + "-");
            if (!append) have = 0;
            p.got = have;
            byte[] buf = new byte[64 * 1024];
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(p.part, append)) {
                for (int n; (n = in.read(buf)) > 0; ) {
                    out.write(buf, 0, n);
                    p.got += n;
                    if (p.got > p.bytes) throw new IOException("more bytes than expected");
                }
            }
        } finally {
            c.disconnect();
        }
        if (p.part.length() != p.bytes) throw new IOException("the connection ended early (" + p.part.length() + " of " + p.bytes + " bytes): resuming");
    }

    private void unpack(Pack p) throws IOException {
        deleteTree(p.tmp);
        p.tmp.mkdirs();
        String top = p.tmp.getCanonicalPath() + File.separator;
        byte[] buf = new byte[64 * 1024];
        try (ZipInputStream z = new ZipInputStream(new FileInputStream(p.part))) {
            for (ZipEntry e; (e = z.getNextEntry()) != null; ) {
                String n = e.getName();
                if (n.startsWith("/") || n.contains("..") || n.contains("\\")) throw new IOException("bad name in the pack: " + n);
                File f = new File(p.tmp, n);
                if (!f.getCanonicalPath().startsWith(top)) throw new IOException("bad name in the pack: " + n);
                if (e.isDirectory()) { f.mkdirs(); continue; }
                f.getParentFile().mkdirs();
                try (OutputStream out = new FileOutputStream(f)) {
                    for (int k; (k = z.read(buf)) > 0; ) out.write(buf, 0, k);
                }
            }
        }
        try (OutputStream o = new FileOutputStream(new File(p.tmp, ".done"))) { o.write(p.sha.getBytes(StandardCharsets.UTF_8)); }
        deleteTree(p.dir);
        if (!p.tmp.renameTo(p.dir)) throw new IOException("could not move the pack into place");
    }

    // folders and parts of packs this APK does not name (an older build's)
    private void cleanup() {
        Set<String> keep = new HashSet<>();
        for (Pack p : packs) { keep.add(p.dir.getName()); keep.add(p.part.getName()); }
        File[] all = root.listFiles();
        if (all == null) return;
        for (File f : all) if (!keep.contains(f.getName())) deleteTree(f);
    }

    static void deleteTree(File f) {
        File[] in = f.listFiles();
        if (in != null) for (File c : in) deleteTree(c);
        f.delete();
    }

    static String sha256(File f) throws IOException {
        try (InputStream in = new FileInputStream(f)) {
            MessageDigest d = MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[64 * 1024];
            for (int n; (n = in.read(buf)) > 0; ) d.update(buf, 0, n);
            StringBuilder s = new StringBuilder();
            for (byte x : d.digest()) s.append(String.format("%02x", x));
            return s.toString();
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IOException(e);
        }
    }
}
