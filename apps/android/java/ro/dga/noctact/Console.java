package ro.dga.noctact;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** The only window. It shows the same interface as on a computer, from the files inside the application. */
public class Console extends Activity {
  // The interface uses functions that older versions do not have.
  private static final int OLDEST = 116;
  // Before this one, a jump inside an MP3 file lands up to one frame, 26 ms, away from the wanted place.
  private static final int EXACT = 152;
  private WebView page;
  private Store store;
  private Native host;
  private Keeper keeper;
  private Midi midi;
  private Outputs outputs;
  private Lists lists;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    PackageInfo engine = WebView.getCurrentWebViewPackage();
    int version = engine == null ? 0 : major(engine.versionName);
    if (version < OLDEST) {
      new AlertDialog.Builder(this).setMessage(R.string.old).setPositiveButton(android.R.string.ok, null)
        .setOnDismissListener(dialog -> finish()).show();
      return;
    }
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    boolean debug = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    WebView.setWebContentsDebuggingEnabled(debug);
    store = new Store(this);
    open();
    if (version < EXACT) {
      new AlertDialog.Builder(this).setMessage(R.string.late).setPositiveButton(android.R.string.ok, null).show();
    }
  }

  private static int major(String version) {
    try {
      return Integer.parseInt(version.split("\\.")[0]);
    } catch (RuntimeException e) {
      return 0;
    }
  }

  private void open() {
    page = new WebView(this) {
      // A page that knows it is hidden slows its clocks down, and AutoMix would miss the beat with the screen off.
      @Override protected void onWindowVisibilityChanged(int visibility) {
        super.onWindowVisibilityChanged(View.VISIBLE);
      }
    };
    page.setBackgroundColor(getColor(R.color.night));
    page.setOverScrollMode(View.OVER_SCROLL_NEVER);
    WebSettings settings = page.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setMediaPlaybackRequiresUserGesture(false);
    settings.setUseWideViewPort(true);
    settings.setLoadWithOverviewMode(true);
    settings.setSupportZoom(false);
    settings.setTextZoom(100);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    WebView console = page;
    Remote remote = new Remote(this);
    Pages pages = new Pages(getAssets(), store, remote);
    keeper = new Keeper(this, pages, remote, () -> console.post(() -> console.evaluateJavascript("noctactChanged()", null)));
    remote.use(keeper);
    page.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        return pages.answer(request);
      }
      @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        return !request.getUrl().toString().startsWith(Pages.HOME);
      }
      // Without this answer Android would close the whole application together with the page.
      @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        host.close();
        keeper.close();
        midi.close();
        outputs.close();
        view.destroy();
        open();
        return true;
      }
    });
    host = new Native(this, page, store, keeper);
    page.addJavascriptInterface(host, "noctactHost");
    lists = new Lists(this, host);
    page.addJavascriptInterface(lists, "noctactLists");
    midi = new Midi(this, page);
    page.addJavascriptInterface(midi, "noctactMidi");
    outputs = new Outputs(this);
    page.addJavascriptInterface(outputs, "noctactOutputs");
    setContentView(page);
    page.loadUrl(Pages.HOME);
  }

  @Override public void onWindowFocusChanged(boolean focused) {
    super.onWindowFocusChanged(focused);
    WindowInsetsController bars = getWindow().getInsetsController();
    if (!focused || bars == null) return;
    getWindow().setDecorFitsSystemWindows(false);
    bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    bars.hide(WindowInsets.Type.systemBars());
  }

  @Override public void onRequestPermissionsResult(int code, String[] names, int[] answers) {
    if (host != null) host.permitted(code);
  }

  @Override protected void onActivityResult(int code, int result, Intent data) {
    if (lists != null) lists.chosen(code, result == RESULT_OK && data != null ? data.getData() : null);
  }

  /** Back closes what is open above the console. Otherwise the console leaves the screen and the music goes on. */
  @Override public void onBackPressed() {
    if (page == null) {
      super.onBackPressed();
      return;
    }
    page.evaluateJavascript("!!document.querySelector('dialog[open],:popover-open')", open -> {
      if (!"true".equals(open)) {
        moveTaskToBack(true);
        return;
      }
      page.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_ESCAPE));
      page.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_ESCAPE));
    });
  }

  @Override protected void onDestroy() {
    if (host != null) host.close();
    if (keeper != null) keeper.close();
    if (midi != null) midi.close();
    if (outputs != null) outputs.close();
    if (page != null) page.destroy();
    if (store != null) store.close();
    super.onDestroy();
  }
}
