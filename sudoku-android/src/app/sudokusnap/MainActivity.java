package app.sudokusnap;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.InputStream;

/** The whole app is one web page from assets/, plus what only the phone can do. */
public class MainActivity extends Activity {
    // never resolved: every request is answered here, so the app works without internet
    private static final String HOME = "https://sudokusnap.invalid/";
    private static final int FILE = 1;

    private WebView web;
    private ValueCallback<Uri[]> waiting;
    private boolean camera;
    private Uri shared;
    private int sharedCount;
    private boolean sharedUnread;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        take(getIntent());
        web = new WebView(this);
        web.setBackgroundColor(0xfff6f1e7);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setBlockNetworkLoads(true);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Phone(), "Phone");
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Chooser());
        setContentView(web);
        web.loadUrl(HOME);
    }

    /** Remembers a picture another app shared with us. */
    private boolean take(Intent i) {
        if (i == null || !Intent.ACTION_SEND.equals(i.getAction())) return false;
        Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
        if (u == null || !"content".equals(u.getScheme())) return false;
        shared = u;
        sharedCount++;
        sharedUnread = true;
        return true;
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        // the page asks for shared pictures when it starts
        if (take(i)) web.reload();
    }

    private class Phone {
        @JavascriptInterface
        public String shared() {
            if (!sharedUnread) return "";
            sharedUnread = false;
            return String.valueOf(sharedCount);
        }
    }

    private class Pages extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!u.toString().startsWith(HOME)) return null;
            String path = u.getPath();
            try {
                if (path.equals("/")) return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html"));
                if (path.equals("/shared/" + sharedCount) && shared != null) {
                    InputStream in = getContentResolver().openInputStream(shared);
                    String type = getContentResolver().getType(shared);
                    return new WebResourceResponse(type == null ? "image/jpeg" : type, null, in);
                }
            } catch (Exception e) {
                android.util.Log.w("SudokuSnap", e);
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
        }

        // no @Override: this signature is from API 24, newer than the jar we compile against
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            return !r.getUrl().toString().startsWith(HOME);
        }
    }

    private class Chooser extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (waiting != null) waiting.onReceiveValue(null);
            waiting = cb;
            camera = p.isCaptureEnabled();
            try {
                Intent i;
                if (camera) {
                    ShotProvider.file(MainActivity.this).delete();
                    i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                    i.putExtra(MediaStore.EXTRA_OUTPUT, ShotProvider.URI);
                    i.setClipData(ClipData.newRawUri("photo", ShotProvider.URI));
                    i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                } else {
                    i = new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE);
                }
                startActivityForResult(i, FILE);
            } catch (Exception e) {
                waiting = null;
                return false;
            }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != FILE || waiting == null) return;
        Uri[] out = null;
        if (result == RESULT_OK) {
            if (camera) {
                if (ShotProvider.file(this).length() > 0) out = new Uri[] { ShotProvider.URI };
            } else if (data != null && data.getData() != null) {
                out = new Uri[] { data.getData() };
            }
        }
        waiting.onReceiveValue(out);
        waiting = null;
    }

    /** Back goes to the start screen first, and only from there leaves the app. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript(
            "(function(){var b=document.querySelector('[data-a=home]');if(!b)return false;b.click();return true})()",
            new ValueCallback<String>() {
                @Override
                public void onReceiveValue(String went) {
                    if (!"true".equals(went)) finish();
                }
            });
    }
}
