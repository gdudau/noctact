package ro.dga.noctact;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Environment;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** What the page may ask from Android. Short questions are answered at once, the others through answer(). */
final class Native {
  interface Work {
    Object run() throws Exception;
  }

  private final Activity activity;
  private final WebView page;
  private final Store store;
  private final Keeper keeper;
  private final ExecutorService worker = Executors.newSingleThreadExecutor();
  private final List<Integer> waiting = new ArrayList<>();
  private Tape tape;

  Native(Activity activity, WebView page, Store store, Keeper keeper) {
    this.activity = activity;
    this.page = page;
    this.store = store;
    this.keeper = keeper;
  }

  static String told(Work work) {
    try {
      return new JSONObject().put("value", work.run()).toString();
    } catch (Exception e) {
      return "{\"error\":" + JSONObject.quote(String.valueOf(e.getMessage())) + "}";
    }
  }

  void later(int id, Work work) {
    worker.execute(() -> {
      String answer = told(work);
      page.post(() -> page.evaluateJavascript("noctactAnswer(" + id + "," + answer + ")", null));
    });
  }

  @JavascriptInterface public String sql(String text, String values, boolean rows) {
    return told(() -> rows ? store.rows(text, new JSONArray(values)) : store.run(text, new JSONArray(values)));
  }

  /** The accounts of the music servers live in a page of their own. */
  @JavascriptInterface public void connect(int id, String channel, String args) {
    // This one gives the token, so it belongs to the native side.
    if (channel.equals("locate") || channel.equals("stop")) return;
    try {
      String checked = new JSONArray(args).toString();
      keeper.ask(channel, checked, answer ->
        page.post(() -> page.evaluateJavascript("noctactAnswer(" + id + "," + answer + ")", null)));
    } catch (JSONException e) {
      // The page always sends a list.
    }
  }

  // The first question of this kind asks the person for permission.
  @JavascriptInterface public void music(int id) {
    activity.runOnUiThread(() -> {
      if (allowed()) {
        later(id, () -> Music.list(activity));
        return;
      }
      waiting.add(id);
      List<String> names = new ArrayList<>(List.of(permission()));
      if (Build.VERSION.SDK_INT >= 33) names.add(Manifest.permission.POST_NOTIFICATIONS);
      activity.requestPermissions(names.toArray(new String[0]), 1);
    });
  }

  private static String permission() {
    return Build.VERSION.SDK_INT >= 33 ? Manifest.permission.READ_MEDIA_AUDIO : Manifest.permission.READ_EXTERNAL_STORAGE;
  }

  private boolean allowed() {
    return activity.checkSelfPermission(permission()) == PackageManager.PERMISSION_GRANTED;
  }

  void permitted(int code) {
    List<Integer> ids = new ArrayList<>(waiting);
    waiting.clear();
    for (int id : ids) later(id, () -> allowed() ? Music.list(activity) : JSONObject.NULL);
  }

  @JavascriptInterface public void tags(int id, String path) {
    later(id, () -> Music.tags(path));
  }

  /** Android itself does not read the tempo and the key. The page looks for them in these bytes. */
  @JavascriptInterface public void part(int id, String path, double at, int length) {
    later(id, () -> Base64.encodeToString(Music.part(path, (long) at, length), Base64.NO_WRAP));
  }

  @JavascriptInterface public void lost(int id, String paths) {
    later(id, () -> {
      JSONArray all = new JSONArray(paths), lost = new JSONArray();
      for (int i = 0; i < all.length(); i++) if (!new File(all.getString(i)).exists()) lost.put(i);
      return lost;
    });
  }

  @JavascriptInterface public void playing(boolean on) {
    Intent service = new Intent(activity, Playing.class);
    try {
      if (on) activity.startForegroundService(service);
      else activity.stopService(service);
    } catch (RuntimeException e) {
      // Started from the background, for example by a headset. The music plays, only without the protection.
    }
  }

  @JavascriptInterface public double room() {
    return Environment.getExternalStorageDirectory().getUsableSpace();
  }

  @JavascriptInterface public synchronized String record(String name) {
    return told(() -> {
      stop();
      tape = new Tape(activity, name);
      return true;
    });
  }

  @JavascriptInterface public synchronized String write(String data, double position) {
    return told(() -> {
      tape.write(Base64.decode(data, Base64.DEFAULT), (long) position);
      return true;
    });
  }

  @JavascriptInterface public synchronized String seal(double size) {
    return told(() -> {
      if (size >= 0) tape.cut((long) size);
      tape.flush();
      return true;
    });
  }

  @JavascriptInterface public synchronized String end(boolean keep) {
    return told(() -> {
      Tape old = tape;
      if (!keep && old != null) {
        tape = null;
        old.drop();
      }
      stop();
      return true;
    });
  }

  private void stop() throws IOException {
    Tape old = tape;
    tape = null;
    if (old != null) old.close();
  }

  synchronized void close() {
    worker.shutdown();
    activity.stopService(new Intent(activity, Playing.class));
    try {
      stop();
    } catch (IOException e) {
      // What was written so far stays in the file.
    }
  }
}
