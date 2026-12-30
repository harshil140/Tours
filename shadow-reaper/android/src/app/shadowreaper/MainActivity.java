package app.shadowreaper;

import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;

/** The whole game is one web page from assets/, shown full screen. */
public class MainActivity extends Activity {
    // never resolved: every request is answered here, so the game works without internet
    private static final String HOME = "https://shadowreaper.invalid/";

    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(0xff07060d);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setBlockNetworkLoads(true);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        web.setWebViewClient(new Pages());
        setContentView(web);
        web.loadUrl(HOME);
        immersive();
    }

    private void immersive() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) immersive();
    }

    /** Leaving the app pauses the fight and silences it. */
    @Override
    protected void onPause() {
        web.evaluateJavascript("(function(){var g=window.shadowReaper;if(!g)return;g.pause();if(g.audio.ctx)g.audio.ctx.suspend()})()", null);
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        web.evaluateJavascript("(function(){var g=window.shadowReaper;if(g&&g.audio.ctx)g.audio.ctx.resume()})()", null);
    }

    /** Back pauses, then steps back through the menus; only the title screen leaves. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript(
            "(function(){var g=window.shadowReaper;if(!g)return false;"
            + "if(g.state==='play'){g.pause();return true}"
            + "if(g.ui.paused){g.ui.unpause();return true}"
            + "var b=document.querySelector('#screen.on [data-act=menu]');if(b){b.click();return true}"
            + "return g.state==='cards'})()",
            new ValueCallback<String>() {
                @Override
                public void onReceiveValue(String went) {
                    if (!"true".equals(went)) finish();
                }
            });
    }

    private class Pages extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!u.toString().startsWith(HOME)) return null;
            try {
                if (u.getPath().equals("/")) return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html"));
            } catch (Exception e) {
                android.util.Log.w("ShadowReaper", e);
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
        }

        // no @Override: this signature is from API 24, newer than the jar we compile against
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            return !r.getUrl().toString().startsWith(HOME);
        }
    }
}
