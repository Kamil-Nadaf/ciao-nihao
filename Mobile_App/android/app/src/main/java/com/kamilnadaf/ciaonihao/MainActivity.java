package com.kamilnadaf.ciaonihao;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.speech.tts.TextToSpeech;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.*;
import java.util.*;
import org.json.JSONArray;
import org.json.JSONObject;

/** Shows the live website, so the app is always as new as the last push. assets/native.js links the pages to Android. */
public class MainActivity extends Activity {
  static final int FILE = 11, SLOW_MS = 12000;
  static MainActivity live;            // the running screen, for the media controls

  String site, script;
  boolean early;                       // native.js is run by the web view before the page's own scripts
  FrameLayout root;
  WebView w;
  View cover;
  TextView msg;
  ProgressBar spin;
  Button retry;
  boolean failed;
  ValueCallback<Uri[]> fileCb;
  TextToSpeech tts;
  volatile boolean ttsReady;
  final Handler main = new Handler(Looper.getMainLooper());
  final Runnable slow = () -> { msg.setText("Slow connection. Still trying…"); retry.setVisibility(View.VISIBLE); };

  /* ---------- what the pages can ask Android to do ---------- */
  class Bridge {
    OutputStream out;
    Uri uri;
    File file;

    @JavascriptInterface public String platform() { return "android"; }

    @JavascriptInterface public void setReminder(boolean on, int h, int m, String title, String body) {
      getSharedPreferences("rem", MODE_PRIVATE).edit().putBoolean("on", on).putInt("h", h).putInt("m", m).putString("title", "Ciao Nihao").putString("body", body).apply();
      if (on) askPermission();
      ReminderReceiver.schedule(MainActivity.this);
    }
    @JavascriptInterface public void testNotification(String title, String body) {
      askPermission();
      ReminderReceiver.show(MainActivity.this, "Ciao Nihao", body);
    }

    @JavascriptInterface public void media(String json) {
      try { JSONObject o = new JSONObject(json); main.post(() -> PlayerService.update(MainActivity.this, o)); } catch (Exception ignored) { }
    }

    @JavascriptInterface public String voices() {
      JSONArray a = new JSONArray();
      if (ttsReady) try { for (Locale l : tts.getAvailableLanguages()) a.put(l.toLanguageTag()); } catch (Exception ignored) { }
      return a.toString();
    }
    @JavascriptInterface public void say(String text, String lang, float rate) {
      if (!ttsReady) return;
      tts.setLanguage(Locale.forLanguageTag(lang.replace('_', '-')));
      tts.setSpeechRate(rate);
      tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "w");
    }
    @JavascriptInterface public void hush() { if (ttsReady) tts.stop(); }

    @JavascriptInterface public void copy(String t) {
      main.post(() -> ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Ciao Nihao", t)));
    }

    @JavascriptInterface public void bars(String color) { main.post(() -> paintBars(color)); }

    /* files arrive in pieces, because one long text would use too much memory */
    @JavascriptInterface public boolean fileStart(String name, String type) {
      name = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", " ").trim();
      try {
        if (Build.VERSION.SDK_INT >= 29) {
          ContentValues v = new ContentValues();
          v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
          v.put(MediaStore.MediaColumns.MIME_TYPE, type);
          v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
          v.put(MediaStore.MediaColumns.IS_PENDING, 1);
          uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
          out = getContentResolver().openOutputStream(uri);
        } else {
          file = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), name);
          out = new FileOutputStream(file);
        }
        return out != null;
      } catch (Exception e) { return false; }
    }
    @JavascriptInterface public boolean filePart(String b64) {
      try { out.write(Base64.decode(b64, Base64.DEFAULT)); return true; } catch (Exception e) { return false; }
    }
    @JavascriptInterface public void fileEnd(boolean ok) {
      try { if (out != null) out.close(); } catch (Exception e) { ok = false; }
      if (uri != null) {
        if (ok) { ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.IS_PENDING, 0); getContentResolver().update(uri, v, null, null); }
        else getContentResolver().delete(uri, null, null);
      } else if (!ok && file != null) file.delete();
      String said = !ok ? "Could not save the file" : uri != null ? "Saved in Downloads" : "Saved in " + file.getParent();
      out = null; uri = null; file = null;
      main.post(() -> Toast.makeText(MainActivity.this, said, Toast.LENGTH_LONG).show());
    }
  }

  /* ---------- screen ---------- */
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    live = this;
    site = getString(R.string.site);
    script = readAsset("native.js");
    root = new FrameLayout(this);
    setContentView(root);
    makeWeb();
    makeCover();
    if (b != null && b.getString("url", "").startsWith(site)) open(b.getString("url")); else open(site);
    tts = new TextToSpeech(getApplicationContext(), s -> { ttsReady = s == TextToSpeech.SUCCESS; if (ttsReady) js("__cn.voices()"); });
  }

  void makeWeb() {
    w = new WebView(this);
    w.setBackgroundColor(getColor(R.color.bg));
    root.addView(w, 0, new FrameLayout.LayoutParams(-1, -1));
    WebSettings s = w.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    w.addJavascriptInterface(new Bridge(), "HSKNative");
    Uri u = Uri.parse(site);
    early = false;
    try {
      if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
        WebViewCompat.addDocumentStartJavaScript(w, script, Collections.singleton(u.getScheme() + "://" + u.getHost()));
        early = true;
      }
    } catch (RuntimeException | LinkageError ignored) { }        // an old web view: onPageStarted below does it
    w.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if (r.getUrl().toString().startsWith(site)) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception ignored) { }
        return true;
      }
      @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap i) { if (!early) v.evaluateJavascript(script, null); }
      @Override public void onPageCommitVisible(WebView v, String url) { if (!failed) uncover(); }
      @Override public void onPageFinished(WebView v, String url) { if (!failed) uncover(); }
      @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) fail(); }
      @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse e) { if (r.isForMainFrame() && e.getStatusCode() >= 400) fail(); }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {      // Android took the memory back: start the page again
        PlayerService.stop(MainActivity.this);
        root.removeView(w); w.destroy(); makeWeb(); open(site);
        return true;
      }
    });
    w.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (fileCb != null) fileCb.onReceiveValue(null);
        fileCb = cb;
        try { startActivityForResult(p.createIntent(), FILE); } catch (Exception e) { fileCb = null; return false; }
        return true;
      }
    });
  }

  /* shown while the page loads, and when there is no connection */
  void makeCover() {
    LinearLayout l = new LinearLayout(this);
    l.setOrientation(LinearLayout.VERTICAL);
    l.setGravity(Gravity.CENTER);
    l.setBackgroundColor(getColor(R.color.bg));
    l.setClickable(true);
    int dp = Math.round(getResources().getDisplayMetrics().density);
    l.setPadding(32 * dp, 0, 32 * dp, 0);
    ImageView i = new ImageView(this);
    i.setImageResource(R.mipmap.ic_launcher);
    l.addView(i, new LinearLayout.LayoutParams(88 * dp, 88 * dp));
    msg = new TextView(this);
    msg.setTextSize(16); msg.setTextColor(getColor(R.color.ink)); msg.setGravity(Gravity.CENTER); msg.setPadding(0, 20 * dp, 0, 20 * dp);
    l.addView(msg, new LinearLayout.LayoutParams(-1, -2));
    spin = new ProgressBar(this);
    l.addView(spin, new LinearLayout.LayoutParams(36 * dp, 36 * dp));
    retry = new Button(this);
    retry.setText("Try again"); retry.setAllCaps(false);
    retry.setOnClickListener(v -> open(site));
    l.addView(retry, new LinearLayout.LayoutParams(-2, -2));
    cover = l;
    root.addView(cover, new FrameLayout.LayoutParams(-1, -1));
  }
  void open(String url) {
    failed = false;
    msg.setText("Loading…"); spin.setVisibility(View.VISIBLE); retry.setVisibility(View.GONE); cover.setVisibility(View.VISIBLE);
    main.removeCallbacks(slow); main.postDelayed(slow, SLOW_MS);
    w.loadUrl(url);
  }
  void uncover() { main.removeCallbacks(slow); cover.setVisibility(View.GONE); }
  void fail() {
    failed = true;
    main.removeCallbacks(slow);
    msg.setText("Could not reach the app's website.\nCheck the internet connection. After it has opened once, it also starts offline.");
    spin.setVisibility(View.GONE); retry.setVisibility(View.VISIBLE); cover.setVisibility(View.VISIBLE);
  }
  @SuppressWarnings("deprecation")
  void paintBars(String color) {
    int c;
    try { c = Color.parseColor(color); } catch (Exception e) { return; }
    boolean light = Color.red(c) * .299 + Color.green(c) * .587 + Color.blue(c) * .114 > 150;
    getWindow().setStatusBarColor(c);
    int f = light ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR : 0;
    if (Build.VERSION.SDK_INT >= 26) { getWindow().setNavigationBarColor(c); if (light) f |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR; }
    getWindow().getDecorView().setSystemUiVisibility(f);
  }

  void js(String code) { main.post(() -> { if (w != null) w.evaluateJavascript("window.__cn&&" + code, null); }); }

  void askPermission() {
    if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
      runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 5));
  }
  String readAsset(String n) {
    try (InputStream i = getAssets().open(n); ByteArrayOutputStream o = new ByteArrayOutputStream()) {
      byte[] b = new byte[8192]; int k;
      while ((k = i.read(b)) > 0) o.write(b, 0, k);
      return o.toString("UTF-8");
    } catch (IOException e) { throw new IllegalStateException(e); }
  }

  /* The web view is not paused in the background, so Listen keeps playing with the screen locked. */
  @Override protected void onStart() { super.onStart(); js("__cn.resume()"); }
  @Override protected void onActivityResult(int req, int res, Intent d) {
    if (req == FILE && fileCb != null) { fileCb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, d)); fileCb = null; }
    else super.onActivityResult(req, res, d);
  }
  @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); if (w.getUrl() != null) o.putString("url", w.getUrl()); }
  @Override public void onBackPressed() {
    if (cover.getVisibility() == View.VISIBLE) { moveTaskToBack(true); return; }
    w.evaluateJavascript("!!(window.__cn&&__cn.back())", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
  }
  @Override protected void onDestroy() {
    if (live == this) live = null;
    PlayerService.stop(this);
    main.removeCallbacksAndMessages(null);
    if (tts != null) tts.shutdown();
    root.removeView(w); w.destroy();
    super.onDestroy();
  }
}
