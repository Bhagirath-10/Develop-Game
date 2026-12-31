package com.rathayuga.preview;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.res.AssetFileDescriptor;
import android.content.res.AssetManager;
import android.util.Log;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.os.SystemClock;
import android.view.Display;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * The browser preview (preview/site, built by the "Review preview" workflow) played full screen in a WebView.
 * The page and every model, texture and data file are read from the APK's assets/site/ folder and served on a
 * private https address, so fetch() and ES modules work as on a web server and the page never goes to the network.
 * The APK holds the first pack (the cold open, chapter 1 and the town around the school); the rest is fetched once in
 * the background by ContentPacks into the app's own files and served from there the same way (doc 18 MO4).
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    private WebView web;
    private SaveFiles files;          // the player's saves in a file of his own, and back (doc 21 M6)
    private SpeechBridge speech;      // the phone's own voice
    private ContentPacks packs;       // the rest of the files (null: all inside the APK)
    private boolean front;            // the game is on the screen
    private boolean renew;            // the page was ended while the game was behind another app: a new one when he comes back
    private static int lost;          // how often Android ended the page (its own process) in a short time, and when the last time was
    private static long lostAt;
    private static boolean fresh;     // the next page takes the place of one that was ended

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)   // draw under the camera notch too (no black strip)
            getWindow().getAttributes().layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        // test builds: the phone test (android/test/) reads the page through the WebView's devtools socket
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        steadyDisplay();
        packs = ContentBridge.start(this);   // the first launch starts fetching the rest, in the background
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        // "Play together" (docs/design/19-multiplayer.md): plain ws:// is shut. NetBridge below opens it only while the
        // player joins a Sabha at a home-network address; an internet server must be wss://, which this never stops.
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        // every page is the game's own, from the APK: no Safe Browsing look-ups (they start a service and check each
        // navigation, for nothing here)
        s.setSafeBrowsingEnabled(false);
        // the page's own text sizes hold: the phone's font size, up to twice as large, cut the words on the round buttons.
        // The page is told of it (DeviceBridge, "font") and starts with its own large text instead (ui/settings.js).
        s.setTextZoom(100);
        // a game, not a page: no zoom (a WebView that may zoom waits on every tap to see whether a second one follows),
        // nothing drawn ahead off screen, no scroll bars or overscroll glow on a drag
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setOffscreenPreRaster(false);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        // drawn by the GPU as part of the window (the default): a hardware or software layer of its own would add a
        // copy of every frame
        web.setLayerType(View.LAYER_TYPE_NONE, null);
        // the game's renderer process stays at the important priority while the game is in front
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true);
        web.setBackgroundColor(0xFF1B140D);
        web.setWebViewClient(new WebViewClient() {
            // The WebView calls this on one of its own background threads (never the UI thread), and reads the stream
            // it gets back there too, piece by piece: a big model is streamed, not read whole first, and the UI thread
            // (touches, the window) is never held up by the files.
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (!HOST.equals(u.getHost())) return blocked();
                return serve(u.getPath());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return !HOST.equals(req.getUrl().getHost());   // stay inside the game: no outside pages
            }

            // The page runs in a process of its own, and Android ends that one first when the phone's memory is full. Without this the whole
            // app closed. A new page takes its place and goes on from the last save (preview/src/ui/comeback.js, ?back=).
            @Override
            @android.annotation.TargetApi(Build.VERSION_CODES.O)
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail d) {
                Log.w("RathayugaWeb", "the page was ended " + (d.didCrash() ? "(crash)" : "(memory)"));
                pageGone(view);
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {   // the page's console in logcat (tag RathayugaWeb)
                Log.i("RathayugaWeb", m.messageLevel() + " " + m.message() + " [" + m.sourceId() + ":" + m.lineNumber() + "]");
                return true;
            }

            @Override   // the page's file input ("From a file" on the Load screen)
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                files.open(callback);
                return true;
            }
        });
        files = new SaveFiles(this, result -> runOnUiThread(() -> {
            if (web != null) web.evaluateJavascript("window.__rathayugaFile && window.__rathayugaFile('" + result + "')", null);
        }));
        web.addJavascriptInterface(files, "RathayugaFiles");
        // the phone's heat and battery for the page's quality (window.RathayugaDevice.state(), DeviceBridge; doc 18 MO3);
        // only the game's own page is ever loaded (other hosts are blocked above)
        web.addJavascriptInterface(new DeviceBridge(this), "RathayugaDevice");
        // how far the rest of the files are (window.RathayugaContent.state(), preview/src/ui/content.js)
        web.addJavascriptInterface(new ContentBridge(packs), "RathayugaContent");
        // plain ws:// for a home-network address only (window.RathayugaNet.home(host), preview/src/net/sabha_net.js)
        web.addJavascriptInterface(new NetBridge(), "RathayugaNet");
        // the phone's own voice for a line that has no recording (window.RathayugaVoice, SpeechBridge; preview/src/audio/spoken.js)
        speech = new SpeechBridge(this);
        web.addJavascriptInterface(speech, "RathayugaVoice");
        setContentView(web);
        // A controller (doc 18 MO7): the WebView hands a pad's buttons and sticks to the page's Gamepad API, but only
        // the events of the view that has the focus. It takes the focus at once, so a pad works before the first touch.
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        web.requestFocus();
        hideBars();
        // a saved page comes back after Android closed the app in the background; with nothing to bring back, start the game
        int back = fresh ? lost : 0;
        fresh = false;
        if (state == null || back > 0 || web.restoreState(state) == null || web.getUrl() == null) {
            // test builds only: extra page settings from the launch (am start --es query "q=low&pr=0.5"), used by the
            // phone test on an emulator without a GPU
            String q = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0 ? getIntent().getStringExtra("query") : null;
            web.loadUrl("https://" + HOST + "/index.html" + query(q, back));
        }
    }

    // the page's settings: those of a test build's launch, and how often the page has been ended (0: a usual start)
    static String query(String test, int back) {
        String q = test != null && test.matches("[A-Za-z0-9=&._-]*") ? test : "";
        if (back > 0) q += (q.isEmpty() ? "" : "&") + "back=" + back;
        return q.isEmpty() ? "" : "?" + q;
    }

    // ended again within ten minutes: once more (the page then comes back in its lightest form)
    static int lostAgain(int before, long sinceMs) { return sinceMs < 10 * 60_000 ? before + 1 : 1; }

    private void pageGone(WebView view) {
        if (web != view) return;
        web = null;
        if (view.getParent() instanceof ViewGroup) ((ViewGroup) view.getParent()).removeView(view);
        view.destroy();
        long now = SystemClock.elapsedRealtime();
        lost = lostAgain(lost, now - lostAt);
        lostAt = now;
        fresh = true;
        if (front) recreate(); else renew = true;
    }

    // Android asks for memory: the page lets go what nobody needs now (preview/src/ui/comeback.js)
    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        if (web != null) web.evaluateJavascript("window.__rathayugaMemory && window.__rathayugaMemory(" + level + ")", null);
    }

    // The page draws at most 30 frames a second on a phone (preview/src/render/quality.js): ask for a 60 Hz screen on
    // phones that run at 90 or 120 Hz (fewer wake-ups for the same picture, a steady every-other-refresh pace), and for
    // the sustained performance mode where the phone has one (clocks it can hold without heating up and throttling).
    private void steadyDisplay() {
        WindowManager.LayoutParams lp = getWindow().getAttributes();
        Display d = getWindowManager().getDefaultDisplay();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && d != null) {
            Display.Mode cur = d.getMode(), best = null;
            for (Display.Mode m : d.getSupportedModes()) {
                if (m.getPhysicalWidth() != cur.getPhysicalWidth() || m.getPhysicalHeight() != cur.getPhysicalHeight()) continue;
                if (Math.abs(m.getRefreshRate() - 60f) < 1f) best = m;
            }
            if (best != null) lp.preferredDisplayModeId = best.getModeId();
        }
        lp.preferredRefreshRate = 60f;
        getWindow().setAttributes(lp);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            if (pm != null && pm.isSustainedPerformanceModeSupported()) getWindow().setSustainedPerformanceMode(true);
        }
    }

    /** Play together: a plain ws:// connection only to a home-network address; for any other host it is shut again. */
    final class NetBridge {
        @JavascriptInterface
        public boolean home(String host) {
            final boolean ok = homeHost(host);
            runOnUiThread(() -> {
                if (web != null) web.getSettings().setMixedContentMode(ok ? WebSettings.MIXED_CONTENT_ALWAYS_ALLOW : WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            });
            return ok;
        }
    }

    // this phone, or a private address: 10/8, 172.16/12, 192.168/16, 169.254/16. Never a name (it can point anywhere)
    // and only the plain form with four numbers. The same rule as homeHost in preview/src/net/sabha_net.js.
    static boolean homeHost(String host) {
        if (host == null) return false;
        if (host.equals("localhost") || host.equals("[::1]")) return true;
        if (!host.matches("(0|[1-9][0-9]{0,2})(\\.(0|[1-9][0-9]{0,2})){3}")) return false;
        String[] p = host.split("\\.");
        int[] n = new int[4];
        for (int i = 0; i < 4; i++) { n[i] = Integer.parseInt(p[i]); if (n[i] > 255) return false; }
        return n[0] == 127 || n[0] == 10 || (n[0] == 172 && n[1] >= 16 && n[1] <= 31) || (n[0] == 192 && n[1] == 168) || (n[0] == 169 && n[1] == 254);
    }

    private WebResourceResponse serve(String path) {
        if (path == null || path.isEmpty() || path.equals("/")) path = "/index.html";
        if (path.contains("..")) return blocked();
        try {
            String file = "site" + path;
            // ACCESS_STREAMING: read front to back once (no seeking), the cheapest way for the asset manager
            InputStream in = getAssets().open(file, AssetManager.ACCESS_STREAMING);
            String mime = mime(path);
            boolean text = mime.startsWith("text/") || mime.endsWith("javascript") || mime.endsWith("json");
            WebResourceResponse r = new WebResourceResponse(mime, text ? "utf-8" : null, in);
            Map<String, String> h = new HashMap<>();
            h.put("Access-Control-Allow-Origin", "*");
            h.put("Cache-Control", "no-cache");
            // the size of a file stored as it is in the APK (images, fonts: build.gradle noCompress), so the page
            // knows it up front; the zipped ones (models, JSON, JS) are streamed without it
            long len = storedLength(file);
            if (len >= 0) h.put("Content-Length", Long.toString(len));
            r.setResponseHeaders(h);
            return r;
        } catch (IOException e) {
            return fromPacks(path);
        }
    }

    // a file of the rest (downloaded by ContentPacks into the app's files), when it is in
    private WebResourceResponse fromPacks(String path) {
        File f = packs == null ? null : packs.find(path);
        if (f == null) f = ContentBridge.voiceFile(path);      // a spoken line
        if (f != null) {
            try {
                String mime = mime(path);
                boolean text = mime.startsWith("text/") || mime.endsWith("javascript") || mime.endsWith("json");
                WebResourceResponse r = new WebResourceResponse(mime, text ? "utf-8" : null, new FileInputStream(f));
                Map<String, String> h = new HashMap<>();
                h.put("Access-Control-Allow-Origin", "*");
                h.put("Cache-Control", "no-cache");
                h.put("Content-Length", Long.toString(f.length()));
                r.setResponseHeaders(h);
                return r;
            } catch (IOException e) {
                // gone meanwhile: not found
            }
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
    }

    private long storedLength(String file) {
        try (AssetFileDescriptor fd = getAssets().openFd(file)) {
            return fd.getLength();
        } catch (IOException e) {
            return -1;   // compressed in the APK: no file descriptor, no size known without reading it
        }
    }

    private static WebResourceResponse blocked() {
        return new WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", null, new ByteArrayInputStream(new byte[0]));
    }

    private static String mime(String p) {
        String f = p.toLowerCase();
        if (f.endsWith(".html")) return "text/html";
        if (f.endsWith(".js") || f.endsWith(".mjs")) return "text/javascript";
        if (f.endsWith(".css")) return "text/css";
        if (f.endsWith(".json") || f.endsWith(".map")) return "application/json";
        if (f.endsWith(".glb")) return "model/gltf-binary";
        if (f.endsWith(".gltf")) return "model/gltf+json";
        if (f.endsWith(".bin")) return "application/octet-stream";
        if (f.endsWith(".png")) return "image/png";
        if (f.endsWith(".jpg") || f.endsWith(".jpeg")) return "image/jpeg";
        if (f.endsWith(".webp")) return "image/webp";
        if (f.endsWith(".ktx2")) return "image/ktx2";
        if (f.endsWith(".svg")) return "image/svg+xml";
        if (f.endsWith(".ogg")) return "audio/ogg";
        if (f.endsWith(".mp3")) return "audio/mpeg";
        if (f.endsWith(".wav")) return "audio/wav";
        if (f.endsWith(".woff2")) return "font/woff2";
        if (f.endsWith(".gz")) return "application/gzip";
        return "application/octet-stream";
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }

    // a pad's event while something else has the focus (after a dialog of the system, say): the WebView takes it back
    private static boolean fromPad(int source) {
        return (source & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD
                || (source & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK
                || (source & InputDevice.SOURCE_DPAD) == InputDevice.SOURCE_DPAD;
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        if (web != null && fromPad(e.getSource()) && !web.hasFocus()) web.requestFocus();
        return super.dispatchKeyEvent(e);
    }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent e) {
        if (web != null && fromPad(e.getSource()) && !web.hasFocus()) {
            web.requestFocus();
            if (web.dispatchGenericMotionEvent(e)) return true;
        }
        return super.dispatchGenericMotionEvent(e);
    }

    // Back (the phone's gesture or key, or a pad's B that the page has not taken yet: Android turns an unused B into
    // Back) is the game's own back: it closes a panel or pauses play (preview/src/ui/ui.js osBack). Only where the page
    // has nothing to go back to (the title, the first screen) is the app put away, as Android does; never a quit in the
    // middle of play.
    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("!!(window.__rathayugaBack && window.__rathayugaBack())", v -> {
            if (!"true".equals(v)) moveTaskToBack(true);
        });
    }

    // back from one of Android's file pickers (SaveFiles)
    @SuppressWarnings("deprecation")
    @Override
    protected void onActivityResult(int request, int code, Intent data) {
        if (!files.result(request, code, data)) super.onActivityResult(request, code, data);
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) { hideBars(); if (web != null && !web.hasFocus()) web.requestFocus(); }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    // put away (home button, a call, the screen off): the game writes its suspend save first (preview/src/ui/resume.js;
    // the page's own visibilitychange may come too late or not at all once the WebView is paused), then the WebView
    // stops its timers
    @Override
    protected void onPause() {
        front = false;
        if (web != null) web.evaluateJavascript("window.__rathayugaSuspend && window.__rathayugaSuspend()", null);
        super.onPause();
        if (web != null) web.onPause();
        if (speech != null) speech.stop();
    }

    @Override
    protected void onResume() {
        super.onResume();
        front = true;
        if (web != null) web.onResume();
        else if (renew) { renew = false; recreate(); }
    }

    @Override
    protected void onDestroy() { WebView w = web; web = null; if (w != null) w.destroy(); if (speech != null) speech.close(); super.onDestroy(); }
}
