package date.ayanami.soe;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.res.AssetFileDescriptor;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * The game as an Android app: the site's page in a window of its own, with the game's files inside.
 *
 * The page is the site's folder (web/), packed as the app's assets, and the app answers the page's requests
 * from them (serve) under one address that never changes: what the page keeps (saves, settings, the album) is
 * kept by address. No server runs and nothing is fetched from the network. The page knows it is in the app by
 * the name the app adds to the browser's (NAME), and opens on the game itself (web/js/game.js, inApp).
 *
 * What a browser does for the page and a bare WebView does not is done here: the whole screen, links opened in
 * the phone's browser, and Back.
 */
public class MainActivity extends Activity {
    /** The page's address. Google keeps this name for apps that serve their own files; no site answers at it. */
    private static final String HOST = "appassets.androidplatform.net";
    private static final String ORIGIN = "https://" + HOST;
    /** Where releases are (the same as the Windows app's): the newest one's tag is its version. */
    private static final String RELEASES = "https://github.com/waifwu/EvaSecret/releases";
    private static final String APK = RELEASES + "/latest/download/SecretOfEvangelion.apk";
    /** What the page knows the app by (web/index.html and web/js/game.js, inApp). */
    private static final String NAME = "SecretOfEvangelionApp";

    private static final long DAY = 24L * 60 * 60 * 1000;

    private static final Map<String, String> TYPES = new HashMap<>();
    static {
        TYPES.put("html", "text/html");
        TYPES.put("css", "text/css");
        TYPES.put("js", "text/javascript");
        TYPES.put("mjs", "text/javascript");
        TYPES.put("json", "application/json");
        TYPES.put("woff2", "font/woff2");
        TYPES.put("ttf", "font/ttf");
        TYPES.put("txt", "text/plain");
        TYPES.put("webp", "image/webp");
        TYPES.put("png", "image/png");
        TYPES.put("jpg", "image/jpeg");
        TYPES.put("jpeg", "image/jpeg");
        TYPES.put("gif", "image/gif");
        TYPES.put("svg", "image/svg+xml");
        TYPES.put("ico", "image/x-icon");
        TYPES.put("webm", "video/webm");
        TYPES.put("mp4", "video/mp4");
        TYPES.put("flac", "audio/flac");
        TYPES.put("ogg", "audio/ogg");
        TYPES.put("opus", "audio/ogg");
        TYPES.put("mp3", "audio/mpeg");
        TYPES.put("wav", "audio/wav");
    }

    private FrameLayout root;
    private WebView web;
    private String version = "";

    /** The page's own whole-screen view, while it has one (the game's frame, as Full Screen has it). */
    private View whole;
    private WebChromeClient.CustomViewCallback wholeDone;
    /** The app's claim on Back (takeBack): an OnBackInvokedCallback, which Android has from 13 on. */
    private Object onBack;
    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        try {
            version = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (PackageManager.NameNotFoundException e) {
            // its own name is always found
        }

        Window window = getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); // auto mode is watched, not touched
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams p = window.getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(p);
        }

        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        // The window is the whole screen, the camera's cutout included. The page is kept out of the cutout by the same
        // width on both sides, and on top and bottom, so that the game stays in the middle of the screen and the cutout
        // in the black beside it. Kept out on its side alone, the game sat off the middle, away from the camera. The page
        // is not told of the cutout: it would keep out of it a second time (web/style.css, body), off the middle again.
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return insets;
            DisplayCutout cut = insets.getDisplayCutout();
            int sides = cut == null ? 0 : Math.max(cut.getSafeInsetLeft(), cut.getSafeInsetRight());
            int ends = cut == null ? 0 : Math.max(cut.getSafeInsetTop(), cut.getSafeInsetBottom());
            v.setPadding(sides, ends, sides, ends);
            return Build.VERSION.SDK_INT >= Build.VERSION_CODES.R ? WindowInsets.CONSUMED : insets.consumeDisplayCutout().consumeSystemWindowInsets();
        });
        setContentView(root);
        wholeScreen();

        boolean debug = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        WebView.setWebContentsDebuggingEnabled(debug);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                   // the saves and the settings
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true);                     // the page's own <meta name="viewport"> is kept to
        s.setTextZoom(100);                             // the page's sizes are the game's, whatever the phone's text size
        s.setSupportZoom(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSafeBrowsingEnabled(false);                // every page is the app's own
        s.setUserAgentString(s.getUserAgentString() + " " + NAME + "/" + version);
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Chrome());
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        takeBack();

        web.loadUrl(ORIGIN + "/");
        lookForNewer();
    }

    // ---------------------------------------------------------------- the window

    /** No status bar and no navigation bar: a swipe from the edge shows them for a moment. */
    private void wholeScreen() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false);
            WindowInsetsController c = window.getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            window.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        if (has) wholeScreen(); // a dialog or the keyboard brought the bars back
    }

    /** Out of sight, the page is told so: it brings its pause menu up and is silent until it is back (web/js/game.js, visibilitychange). */
    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        wholeScreen();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            root.removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    // ---------------------------------------------------------------- Back

    /**
     * Back is the page's first: in the game it is Esc (web/js/game.js, appback). Before the game is up the page
     * leaves it, and the app steps aside as Back does, still running.
     */
    private void back() {
        if (web == null) {
            moveTaskToBack(true);
            return;
        }
        web.evaluateJavascript("!document.dispatchEvent(new Event('appback', { cancelable: true }))", (taken) -> {
            if (!"true".equals(taken)) moveTaskToBack(true);
        });
    }

    /**
     * Makes Back the app's before anything else's. The page's whole-screen view (Chrome, onShowCustomView)
     * would take Back for itself and only leave the whole screen; so the app asks for Back ahead of it,
     * and asks again each time that view is put up, the last to ask being the first to get it.
     */
    private void takeBack() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return; // before Android 13: dispatchKeyEvent
        OnBackInvokedDispatcher all = getOnBackInvokedDispatcher();
        if (onBack != null) all.unregisterOnBackInvokedCallback((OnBackInvokedCallback) onBack);
        OnBackInvokedCallback mine = this::back;
        onBack = mine;
        all.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_OVERLAY, mine);
    }

    /** Before Android 13, Back is a key, and it is taken here, before any view sees it. */
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getKeyCode() == KeyEvent.KEYCODE_BACK) {
            if (event.getAction() == KeyEvent.ACTION_UP && !event.isCanceled()) back();
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    // ---------------------------------------------------------------- the page's requests

    /**
     * Answers a request of the page from the app's assets, as a server would: the file, a part of it, or 404.
     *
     * A part (a Range request, which a sound or a film played from its address makes) is half the WebView's work: given
     * the file from its start, it goes to the part's first byte itself and sets Content-Length. What it
     * leaves to the app is to stop at the part's last byte (Upto), and to say that this is a part: 206 and
     * Content-Range, without which the page takes the answer for the whole file.
     */
    private WebResourceResponse serve(WebResourceRequest request) {
        Uri url = request.getUrl();
        if (!"https".equals(url.getScheme()) || !HOST.equals(url.getHost())) return refuse(403, "Forbidden");
        String method = request.getMethod();
        if (!"GET".equals(method) && !"HEAD".equals(method)) return refuse(405, "Method Not Allowed");

        String path = url.getPath(); // decoded: %20 is a space again
        if (path == null || path.isEmpty()) path = "/";
        if (path.endsWith("/")) path += "index.html";
        path = path.substring(1);
        // nothing but a plain path below the assets
        if (path.contains("\\") || path.contains("//") || ("/" + path + "/").contains("/../") || ("/" + path + "/").contains("/./")) {
            return refuse(404, "Not Found");
        }
        int dot = path.lastIndexOf('.');
        String type = dot > path.lastIndexOf('/') ? TYPES.get(path.substring(dot + 1).toLowerCase(Locale.ROOT)) : null;
        if (type == null) type = "application/octet-stream";
        String charset = type.startsWith("text/") || type.equals("application/json") ? "utf-8" : null;

        Map<String, String> headers = new HashMap<>();
        headers.put("Accept-Ranges", "bytes");
        headers.put("Cache-Control", "no-cache");
        try {
            // every file is stored whole in the app (build.gradle, noCompress), so it has a place and a length
            AssetFileDescriptor file = getAssets().openFd(path);
            long size = file.getLength();
            String range = header(request, "Range");
            long[] part = range == null ? null : rangeOf(range, size);
            if (range != null && part == null) {
                file.close();
                headers.put("Content-Range", "bytes */" + size);
                return new WebResourceResponse(type, charset, 416, "Range Not Satisfiable", headers, none());
            }
            if (part != null) headers.put("Content-Range", "bytes " + part[0] + "-" + part[1] + "/" + size);
            InputStream body;
            if ("HEAD".equals(method)) {
                file.close();
                headers.put("Content-Length", String.valueOf(part == null ? size : part[1] - part[0] + 1));
                body = none();
            } else {
                // from the file's start: the WebView goes to the part's first byte itself
                body = part == null ? file.createInputStream() : new Upto(file.createInputStream(), part[1] + 1);
            }
            return part == null
                    ? new WebResourceResponse(type, charset, 200, "OK", headers, body)
                    : new WebResourceResponse(type, charset, 206, "Partial Content", headers, body);
        } catch (IOException e) {
            return refuse(404, "Not Found"); // no such file
        }
    }

    private static String header(WebResourceRequest request, String name) {
        Map<String, String> all = request.getRequestHeaders();
        if (all == null) return null;
        for (Map.Entry<String, String> h : all.entrySet()) {
            if (name.equalsIgnoreCase(h.getKey())) return h.getValue();
        }
        return null;
    }

    /** The first and last byte a Range header asks for, of a file of `size` bytes; null where it asks for none of it. */
    static long[] rangeOf(String header, long size) {
        String h = header.trim();
        if (!h.startsWith("bytes=") || h.indexOf(',') >= 0) return null;
        String spec = h.substring(6).trim();
        int dash = spec.indexOf('-');
        if (dash < 0) return null;
        String a = spec.substring(0, dash).trim();
        String b = spec.substring(dash + 1).trim();
        try {
            long first;
            long last;
            if (a.isEmpty()) { // the last b bytes
                if (b.isEmpty()) return null;
                long n = Long.parseLong(b);
                if (n <= 0) return null;
                first = Math.max(0, size - n);
                last = size - 1;
            } else {
                first = Long.parseLong(a);
                last = b.isEmpty() ? size - 1 : Math.min(Long.parseLong(b), size - 1);
            }
            return first < 0 || first > last || first >= size ? null : new long[] { first, last };
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static InputStream none() {
        return new ByteArrayInputStream(new byte[0]);
    }

    private static WebResourceResponse refuse(int status, String reason) {
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        return new WebResourceResponse("text/plain", "utf-8", status, reason, headers, none());
    }

    /** A stream's first `left` bytes and no more: a file up to the last byte a Range asks for. */
    private static final class Upto extends FilterInputStream {
        private long left;

        Upto(InputStream in, long left) {
            super(in);
            this.left = left;
        }

        @Override
        public int read() throws IOException {
            if (left <= 0) return -1;
            int b = in.read();
            if (b >= 0) left--;
            return b;
        }

        @Override
        public int read(byte[] to, int off, int len) throws IOException {
            if (left <= 0) return -1;
            int n = in.read(to, off, (int) Math.min(len, left));
            if (n > 0) left -= n;
            return n;
        }

        @Override
        public long skip(long n) throws IOException {
            long done = in.skip(Math.min(n, left));
            if (done > 0) left -= done;
            return done;
        }

        @Override
        public int available() throws IOException {
            return (int) Math.min(in.available(), left);
        }

        @Override
        public boolean markSupported() {
            return false;
        }
    }

    private final class Pages extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            return serve(request); // never null: null would send the request to the network
        }

        /** The window shows the game's page and nothing else: a link to anywhere else opens in the phone's browser. */
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if ("https".equals(url.getScheme()) && HOST.equals(url.getHost())) return false;
            if ("https".equals(url.getScheme()) || "http".equals(url.getScheme())) open(url);
            return true;
        }

        /** The page's process was ended (the phone was short of memory, or it crashed): the app starts the page again. */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (web != null) {
                root.removeView(web);
                web.destroy();
                web = null;
            }
            whole = null;
            wholeDone = null;
            recreate();
            return true;
        }
    }

    private void open(Uri url) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, url));
        } catch (ActivityNotFoundException e) {
            // no browser on the phone: the link opens nothing
        }
    }

    private final class Chrome extends WebChromeClient {
        /** The page takes the whole screen (the pause menu's FULL SCREEN): its view goes over the page. */
        @Override
        public void onShowCustomView(View view, CustomViewCallback done) {
            if (whole != null) {
                done.onCustomViewHidden();
                return;
            }
            whole = view;
            wholeDone = done;
            root.addView(view, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            wholeScreen();
            view.post(MainActivity.this::takeBack); // once the view has asked for Back itself
        }

        @Override
        public void onHideCustomView() {
            if (whole == null) return;
            root.removeView(whole);
            whole = null;
            if (wholeDone != null) wholeDone.onCustomViewHidden();
            wholeDone = null;
            wholeScreen();
        }

        /** Nothing is drawn where a film has not started yet (a WebView draws a grey play button there). */
        @Override
        public Bitmap getDefaultVideoPoster() {
            return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888);
        }
    }

    // ---------------------------------------------------------------- a newer version

    /**
     * Asks GitHub for the newest release and, if it is newer than this app, says so, with a button that
     * downloads it in the phone's browser. Android lets an app from outside a store be replaced only by the
     * player, who opens the downloaded file; nothing is installed from here. Asked at most once a day.
     */
    private void lookForNewer() {
        SharedPreferences kept = getPreferences(MODE_PRIVATE);
        if (System.currentTimeMillis() - kept.getLong("asked", 0) < DAY) return;
        new Thread(() -> {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(RELEASES + "/latest").openConnection();
                c.setInstanceFollowRedirects(false);
                c.setRequestMethod("HEAD");
                c.setConnectTimeout(10000);
                c.setReadTimeout(10000);
                String to = c.getHeaderField("Location"); // .../releases/tag/v1.2.3
                c.disconnect();
                int at = to == null ? -1 : to.lastIndexOf("/tag/v");
                if (at < 0) return;
                String newest = to.substring(at + 6);
                if (newer(newest, version)) {
                    runOnUiThread(() -> tell(newest)); // which notes the day once the player has been told
                } else {
                    // asked and answered: not again today. (Without this every start of an app that is up to
                    // date asked anew.)
                    kept.edit().putLong("asked", System.currentTimeMillis()).apply();
                }
            } catch (IOException | RuntimeException e) {
                // no connection: nothing to tell
            }
        }).start();
    }

    /** True where version `a` (1.2.3) is later than `b`. */
    static boolean newer(String a, String b) {
        String[] x = a.split("\\.");
        String[] y = b.split("\\.");
        try {
            for (int i = 0; i < Math.max(x.length, y.length); i++) {
                int p = i < x.length ? Integer.parseInt(x[i]) : 0;
                int q = i < y.length ? Integer.parseInt(y[i]) : 0;
                if (p != q) return p > q;
            }
        } catch (NumberFormatException e) {
            // not a version the app knows how to read: not said to be newer
        }
        return false;
    }

    private void tell(String newest) {
        if (isFinishing() || isDestroyed()) return;
        getPreferences(MODE_PRIVATE).edit().putLong("asked", System.currentTimeMillis()).apply();
        new AlertDialog.Builder(this)
                .setTitle(getString(R.string.update_title, newest))
                .setMessage(getString(R.string.update_text, version))
                .setPositiveButton(R.string.update_get, (d, w) -> open(Uri.parse(APK)))
                .setNegativeButton(R.string.update_later, null)
                .show();
    }
}
