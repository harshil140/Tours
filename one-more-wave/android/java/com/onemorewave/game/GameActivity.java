package com.onemorewave.game;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Display;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

/** The whole screen is the game: index.html and its pictures, served from the app's own assets under a private address. Nothing is ever fetched from outside. */
public class GameActivity extends Activity {
    static final String HOST = "onemorewave.game.invalid";
    WebView web;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        try { /* draw beside the camera hole too (Android 9 and later; 1 is SHORT_EDGES) */
            WindowManager.LayoutParams p = getWindow().getAttributes();
            WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, 1);
            getWindow().setAttributes(p);
        } catch (Exception older) { /* no camera holes there */ }
        smoothest();
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(19, 18, 26));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(new View.OnLongClickListener() { @Override public boolean onLongClick(View v) { return true; } });
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100); /* the system font size must not break the panels */
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) { return serve(q.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return !HOST.equals(Uri.parse(url).getHost()); }
        });
        web.addJavascriptInterface(new Phone(), "Phone"); /* only the game's own page is ever shown here */
        setContentView(web);
        fullScreen();
        web.loadUrl("https://" + HOST + "/index.html");
    }

    /** What the page may ask of the phone: to lie sideways for a land made for that, and to be free again afterwards. */
    final class Phone {
        @android.webkit.JavascriptInterface public void turn(final boolean sideways) {
            runOnUiThread(new Runnable() { @Override public void run() {
                setRequestedOrientation(sideways ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : android.content.pm.ActivityInfo.SCREEN_ORIENTATION_FULL_USER);
            } });
        }
    }

    /** One file of the game, or null for blob: and data: addresses, which the page makes itself. */
    WebResourceResponse serve(Uri u) {
        if (!"https".equals(u.getScheme()) && !"http".equals(u.getScheme())) return null;
        String path = u.getPath() == null ? "" : u.getPath().replaceFirst("^/", "");
        if (HOST.equals(u.getHost())) try {
            String type = path.endsWith(".html") ? "text/html" : path.endsWith(".json") ? "application/json" : "image/webp";
            return new WebResourceResponse(type, path.endsWith(".webp") ? null : "utf-8", getAssets().open(path));
        } catch (IOException missing) { /* below */ }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    /** Many phones hold unknown apps at 60 pictures a second; ask for the fastest mode the screen has at its present size. */
    void smoothest() {
        Display d = getWindowManager().getDefaultDisplay();
        Display.Mode best = d.getMode();
        for (Display.Mode m : d.getSupportedModes())
            if (m.getPhysicalWidth() == best.getPhysicalWidth() && m.getPhysicalHeight() == best.getPhysicalHeight() && m.getRefreshRate() > best.getRefreshRate()) best = m;
        WindowManager.LayoutParams p = getWindow().getAttributes();
        p.preferredDisplayModeId = best.getModeId();
        getWindow().setAttributes(p);
    }

    void fullScreen() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
    @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) fullScreen(); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    /** Back closes a window or opens the pause menu; from the title it leaves the game running in the background. */
    @Override public void onBackPressed() {
        web.evaluateJavascript("!!(globalThis.OMW && OMW.App && OMW.App.back && OMW.App.back())", new ValueCallback<String>() {
            @Override public void onReceiveValue(String handled) { if (!"true".equals(handled)) moveTaskToBack(true); }
        });
    }
}
