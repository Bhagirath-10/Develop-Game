package com.rathayuga.preview;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.After;
import org.junit.Before;
import org.junit.Test;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Scanner;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/**
 * The packs of the spoken lines (ContentPacks with wanted and now, as ContentBridge sets them): only the chosen language
 * is fetched, its first part before the world is in and the others after it, and the other language when the player
 * changes to it. Plain Java against a server on this machine. Run by gradle testDebugUnitTest (android.yml).
 */
public class VoicePacksTest {
    private ServerSocket server;                      // (Android's class path for tests has no ready-made server)
    private final Map<String, byte[]> zips = new HashMap<>();
    private final List<String> asked = Collections.synchronizedList(new ArrayList<>());
    private File root;
    private byte[] list;
    private volatile String lang = "";
    private volatile boolean world;

    @Before
    public void start() throws Exception {
        root = Files.createTempDirectory("voices").toFile();
        server = new ServerSocket(0, 20, InetAddress.getByName("127.0.0.1"));
        StringBuilder txt = new StringBuilder("# id, bytes, sha256, url\n");
        for (String id : new String[] {"voice_en_1", "voice_en_2", "voice_hi_1", "voice_hi_2"}) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            try (ZipOutputStream z = new ZipOutputStream(b)) {
                z.putNextEntry(new ZipEntry("assets/voice/" + id + ".ogg"));
                z.write(id.getBytes(StandardCharsets.UTF_8));
            }
            byte[] zip = b.toByteArray();
            File f = new File(root, "x"); Files.write(f.toPath(), zip);
            txt.append(id).append('\t').append(zip.length).append('\t').append(ContentPacks.sha256(f)).append("\thttp://127.0.0.1:")
                    .append(server.getLocalPort()).append('/').append(id).append(".zip\n");
            f.delete();
            zips.put(id, zip);
        }
        Thread t = new Thread(() -> {
            while (!server.isClosed()) try (Socket c = server.accept()) {
                String id = new Scanner(c.getInputStream(), "UTF-8").nextLine().split(" ")[1].replaceAll("^/|[.]zip$", "");
                asked.add(id);
                byte[] b = zips.get(id); OutputStream o = c.getOutputStream();
                o.write(("HTTP/1.1 200 OK\r\nContent-Length: " + b.length + "\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.UTF_8));
                o.write(b); o.flush();
            } catch (java.io.IOException e) { /* closed */ }
        });
        t.setDaemon(true); t.start();
        list = txt.toString().getBytes(StandardCharsets.UTF_8);
    }

    @After
    public void stop() throws Exception { server.close(); ContentPacks.deleteTree(root); }

    private ContentPacks packs() throws Exception {
        ContentPacks p = new ContentPacks(root, new ByteArrayInputStream(list), (s) -> { });
        p.wanted = (id) -> !lang.isEmpty() && id.startsWith("voice_" + lang + "_");
        p.now = (id) -> id.endsWith("_1") || world;
        return p;
    }

    private static void until(java.util.function.BooleanSupplier ok) throws Exception {
        for (int i = 0; i < 300 && !ok.getAsBoolean(); i++) Thread.sleep(50);
        assertTrue(ok.getAsBoolean());
    }

    @Test(timeout = 60000)
    public void onlyTheChosenLanguageAndItsFirstPartFirst() throws Exception {
        ContentPacks p = packs();
        assertTrue("no language chosen: nothing is to be fetched", p.allReady());
        lang = "hi";
        assertFalse(p.allReady());
        Thread t = new Thread(() -> p.run(() -> true)); t.setDaemon(true); t.start();
        until(() -> p.find("/assets/voice/voice_hi_1.ogg") != null);
        Thread.sleep(400);
        assertEquals("the second part waits for the world", Collections.singletonList("voice_hi_1"), new ArrayList<>(asked));
        world = true;
        until(p::allReady);
        t.join(8000);
        assertFalse("done: the thread ends", t.isAlive());
        assertEquals(2, asked.size());
        assertNull("English was not asked for", p.find("/assets/voice/voice_en_1.ogg"));
        assertNotNull(p.find("/assets/voice/voice_hi_2.ogg"));
        assertArrayEquals("voice_hi_2".getBytes(StandardCharsets.UTF_8), Files.readAllBytes(p.find("/assets/voice/voice_hi_2.ogg").toPath()));
        // the player changes to English: that is fetched too, what is in stays
        lang = "en";
        assertFalse(p.allReady());
        p.run(() -> true);
        assertEquals(4, asked.size());
        assertNotNull(p.find("/assets/voice/voice_hi_1.ogg"));
        // the next start: all there, nothing is asked again
        assertTrue(packs().allReady());
        assertEquals(4, asked.size());
    }
}
