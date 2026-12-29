package com.sudokusnap.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Display;
import android.view.View;
import android.view.WindowManager;
import android.provider.MediaStore;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.util.Collections;

/** The whole screen is one page from the app's own assets under a private address. Nothing is ever fetched from outside, and no photo ever leaves the phone. */
public class GameActivity extends Activity {
    static final String HOST = "sudokusnap.app.invalid";
    WebView web;
    ValueCallback<Uri[]> waiting; /* the page that asked for a picture */
    Uri shot, sent; /* a photo being taken; a picture another app has sent */
    int count;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        take(getIntent());
        try { /* draw beside the camera hole too (Android 9 and later; 1 is SHORT_EDGES) */
            WindowManager.LayoutParams p = getWindow().getAttributes();
            WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, 1);
            getWindow().setAttributes(p);
        } catch (Exception older) { /* no camera holes there */ }
        smoothest();
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(246, 241, 231));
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
        s.setAllowContentAccess(true); /* the pictures the player picks */
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) { return serve(q.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return !HOST.equals(Uri.parse(url).getHost()); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> back, FileChooserParams q) {
                if (waiting != null) waiting.onReceiveValue(null);
                waiting = back;
                try {
                    if (q.isCaptureEnabled()) {
                        File f = Photos.file(GameActivity.this); f.delete();
                        shot = Uri.parse("content://" + Photos.NAME + "/photo.jpg");
                        Intent c = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, shot).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        c.setClipData(android.content.ClipData.newRawUri("", shot));
                        startActivityForResult(c, 1);
                    } else startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), 2);
                } catch (Exception none) { waiting = null; back.onReceiveValue(null); }
                return true;
            }
        });
        web.addJavascriptInterface(new Phone(), "Phone"); /* only the game's own page is ever shown here */
        setContentView(web);
        fullScreen();
        web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override protected void onActivityResult(int which, int how, Intent data) {
        ValueCallback<Uri[]> w = waiting; waiting = null; if (w == null) return;
        Uri u = how != RESULT_OK ? null : which == 1 ? shot : data == null ? null : data.getData();
        w.onReceiveValue(u == null ? null : new Uri[] { u });
    }

    /** Another app shares a picture with us. */
    void take(Intent i) {
        if (i == null || !Intent.ACTION_SEND.equals(i.getAction())) return;
        Object u = i.getParcelableExtra(Intent.EXTRA_STREAM);
        if (u instanceof Uri && "content".equals(((Uri) u).getScheme())) { sent = (Uri) u; count++; }
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); take(i); if (sent != null) web.evaluateJavascript("SU.App.shared()", null); }

    /** What the page may ask of the phone: is there a picture for me? Asked once, answered once. */
    final class Phone {
        int told;
        @android.webkit.JavascriptInterface public String shared() { if (sent == null || told == count) return ""; told = count; return String.valueOf(count); }
    }

    /** One file of the game, or null for blob: and data: addresses, which the page makes itself. */
    WebResourceResponse serve(Uri u) {
        if (!"https".equals(u.getScheme()) && !"http".equals(u.getScheme())) return null;
        String path = u.getPath() == null ? "" : u.getPath().replaceFirst("^/", "");
        if (HOST.equals(u.getHost()) && path.startsWith("shared/") && sent != null) try {
            return new WebResourceResponse("image/jpeg", null, getContentResolver().openInputStream(sent));
        } catch (Exception gone) { /* below */ }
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
        web.evaluateJavascript("!!(globalThis.SU && SU.App && SU.App.back && SU.App.back())", new ValueCallback<String>() {
            @Override public void onReceiveValue(String handled) { if (!"true".equals(handled)) moveTaskToBack(true); }
        });
    }
}
