import com.rathayuga.preview.ContentPacks;

import java.io.File;
import java.io.FileInputStream;

/**
 * The app's downloader (android/app/.../ContentPacks.java) on a desktop JVM, for preview/test_download.mjs:
 *   java -cp <classes> ContentPacksRun <content.txt> <files dir> <online flag file>
 * "Online" while the flag file exists (as Android's network state). Prints the state for the page every 200 ms
 * ("STATE {json}") and "DONE" when every pack is in.
 */
public class ContentPacksRun {
    public static void main(String[] a) throws Exception {
        File flag = new File(a[2]);
        ContentPacks c = new ContentPacks(new File(a[1]), new FileInputStream(a[0]), (s) -> System.out.println("LOG " + s));
        Thread t = new Thread(() -> c.run(flag::exists), "packs");
        t.setDaemon(true);
        t.start();
        while (true) {
            System.out.println("STATE " + c.stateJson());
            System.out.flush();
            if (!t.isAlive()) break;
            Thread.sleep(200);
        }
        System.out.println("STATE " + c.stateJson());
        System.out.println(c.allReady() ? "DONE" : "STOPPED");
    }
}
