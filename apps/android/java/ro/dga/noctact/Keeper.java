package ro.dga.noctact;

import android.annotation.SuppressLint;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.net.HttpURLConnection;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Consumer;
import org.json.JSONObject;

/** A page that is never shown. It holds the passwords and tokens of the servers, away from the interface. */
final class Keeper {
  private static final int LARGEST = 4 * 1024 * 1024;
  private static final int GOODBYE = 4000;
  private static final String CLOSED = "{\"error\":\"closed\"}";
  private final Context context;
  private final Vault vault;
  private final Remote remote;
  private final Runnable changed;
  private final Handler screen = new Handler(Looper.getMainLooper());
  private final ExecutorService workers = Executors.newCachedThreadPool();
  private final Map<Integer, Consumer<String>> waiting = new ConcurrentHashMap<>();
  private final Map<Integer, HttpURLConnection> links = new ConcurrentHashMap<>();
  // Questions asked before the page has loaded. Only the main thread uses these.
  private List<String> early = new ArrayList<>();
  private WebView page;
  private int last;

  @SuppressLint("SetJavaScriptEnabled")
  Keeper(Context context, Pages pages, Remote remote, Runnable changed) {
    this.context = context.getApplicationContext();
    this.remote = remote;
    this.changed = changed;
    vault = new Vault(this.context);
    page = new WebView(this.context);
    page.getSettings().setJavaScriptEnabled(true);
    page.getSettings().setAllowFileAccess(false);
    page.getSettings().setAllowContentAccess(false);
    page.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        return pages.answer(request);
      }
      @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        return true;
      }
      // The console opens both pages again.
      @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        end();
        return true;
      }
    });
    page.addJavascriptInterface(new Door(), "noctactKeeper");
    page.loadUrl(Pages.KEEPER);
  }

  /** The answer is a JSON object with a value or an error. */
  void ask(String channel, String args, Consumer<String> answer) {
    screen.post(() -> {
      if (page == null) {
        answer.accept(CLOSED);
        return;
      }
      int id = ++last;
      waiting.put(id, answer);
      say("noctactAsk(" + id + "," + JSONObject.quote(channel) + "," + args + ")");
    });
  }

  private void say(String code) {
    if (early != null) early.add(code);
    else if (page != null) page.evaluateJavascript(code, null);
  }

  /** Sessions that are not saved are closed on their servers first, if they answer in time. */
  void close() {
    ask("stop", "[]", answer -> screen.post(this::end));
    screen.postDelayed(this::end, GOODBYE);
  }

  private void end() {
    if (page == null) return;
    page.destroy();
    page = null;
    workers.shutdownNow();
    links.values().forEach(link -> new Thread(link::disconnect).start());
    waiting.values().forEach(answer -> answer.accept(CLOSED));
    waiting.clear();
  }

  private final class Door {
    @JavascriptInterface public void ready() {
      screen.post(() -> {
        List<String> all = early;
        early = null;
        if (all != null) all.forEach(Keeper.this::say);
      });
    }

    @JavascriptInterface public void reply(int id, String answer) {
      Consumer<String> asked = waiting.remove(id);
      if (asked != null) asked.accept(answer);
    }

    @JavascriptInterface public void changed() {
      changed.run();
    }

    @JavascriptInterface public void http(int id, String text) {
      workers.execute(() -> {
        String answer = Native.told(() -> {
          JSONObject request = new JSONObject(text);
          HttpURLConnection link = Net.open(request.getString("url"), request.getJSONObject("headers"));
          links.put(id, link);
          return Net.exchange(link, request, LARGEST);
        });
        links.remove(id);
        screen.post(() -> say("noctactHttp(" + id + "," + answer + ")"));
      });
    }

    @JavascriptInterface public void stop(int id) {
      HttpURLConnection link = links.remove(id);
      if (link != null) workers.execute(link::disconnect);
    }

    @JavascriptInterface public void open(String url) {
      if (!url.startsWith("https://")) return;
      try {
        context.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
      } catch (ActivityNotFoundException e) {
        // There is no browser. The sign-in can be cancelled from the settings.
      }
    }

    @JavascriptInterface public void clear(String account) {
      remote.clear(account);
    }

    @JavascriptInterface public String hash(String text) {
      return Vault.hash(text);
    }

    @JavascriptInterface public String load(String name) {
      return Native.told(() -> vault.load(name));
    }

    @JavascriptInterface public String save(String name, String text) {
      return Native.told(() -> vault.save(name, text));
    }

    @JavascriptInterface public String move(String from, String to) {
      return Native.told(() -> vault.move(from, to));
    }

    @JavascriptInterface public String erase(String name) {
      return Native.told(() -> vault.erase(name));
    }

    @JavascriptInterface public String seal(String text) {
      return Native.told(() -> Vault.seal(text));
    }

    @JavascriptInterface public String unseal(String text) {
      return Native.told(() -> Vault.unseal(text));
    }
  }
}
