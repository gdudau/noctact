package ro.dga.noctact;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;

/** Playlist files. The person chooses each one in the window of Android, so no permission is needed. */
final class Lists {
  private static final int OPEN = 2;
  private static final int CREATE = 3;
  private static final int LARGEST = 8 * 1024 * 1024;
  private static final String STORAGE = "com.android.externalstorage.documents";
  private static final String DOWNLOADS = "com.android.providers.downloads.documents";

  private final Activity activity;
  private final Native host;
  private int waiting;
  private volatile Uri target;
  private Uri late;
  private int lateCode;

  Lists(Activity activity, Native host) {
    this.activity = activity;
    this.host = host;
  }

  /** Programs name the type of these files in many ways, so all files can be chosen. */
  @JavascriptInterface public void open(int id) {
    show(id, OPEN, new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*"));
  }

  /** With a more exact type, Android could add a second extension to the name. */
  @JavascriptInterface public void create(int id, String name) {
    show(id, CREATE, new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/octet-stream")
      .putExtra(Intent.EXTRA_TITLE, name));
  }

  @JavascriptInterface public void save(int id, String text) {
    host.later(id, () -> {
      Uri file = target;
      target = null;
      if (file == null) throw new IOException("ENOENT");
      try (OutputStream out = activity.getContentResolver().openOutputStream(file, "wt")) {
        if (out == null) throw new IOException("ENOENT");
        out.write(text.getBytes(StandardCharsets.UTF_8));
      }
      return true;
    });
  }

  private void show(int id, int code, Intent intent) {
    // Next to the music the paths can be short, and the folder can be moved as a whole.
    intent.addCategory(Intent.CATEGORY_OPENABLE)
      .putExtra(DocumentsContract.EXTRA_INITIAL_URI, DocumentsContract.buildDocumentUri(STORAGE, "primary:Music"));
    activity.runOnUiThread(() -> {
      nothing();
      waiting = id;
      try {
        activity.startActivityForResult(intent, code);
      } catch (ActivityNotFoundException e) {
        waiting = 0;
        host.later(id, () -> {
          throw new IOException("ENOENT");
        });
      }
    });
  }

  private void nothing() {
    int id = waiting;
    waiting = 0;
    if (id != 0) host.later(id, () -> JSONObject.NULL);
  }

  void chosen(int code, Uri file) {
    if (file == null) {
      nothing();
      return;
    }
    if (waiting == 0) {
      late = file;
      lateCode = code;
      return;
    }
    int id = waiting;
    waiting = 0;
    answer(id, code, file);
  }

  /** With little memory, Android closes the console under its window. The file chosen meanwhile waits here for the new page. */
  @JavascriptInterface public void late(int id) {
    activity.runOnUiThread(() -> {
      Uri file = late;
      late = null;
      if (file == null) host.later(id, () -> JSONObject.NULL);
      else answer(id, lateCode, file);
    });
  }

  private void answer(int id, int code, Uri file) {
    host.later(id, () -> {
      JSONObject about = about(file);
      if (code == OPEN) about.put("data", Base64.encodeToString(read(file), Base64.NO_WRAP));
      else target = file;
      return about;
    });
  }

  private byte[] read(Uri file) throws IOException {
    try (InputStream in = activity.getContentResolver().openInputStream(file)) {
      if (in == null) throw new IOException("ENOENT");
      byte[] data = in.readNBytes(LARGEST + 1);
      if (data.length > LARGEST) throw new IOException("EFBIG");
      return data;
    }
  }

  private JSONObject about(Uri file) throws JSONException {
    String name = null;
    try (Cursor cursor = activity.getContentResolver().query(file, new String[] {OpenableColumns.DISPLAY_NAME}, null, null, null)) {
      if (cursor != null && cursor.moveToFirst()) name = cursor.getString(0);
    }
    if (name == null) name = "Playlist.m3u8";
    String path = path(file, name);
    return new JSONObject().put("name", name).put("path", path == null ? JSONObject.NULL : path);
  }

  /** Where the file is, if its address tells. It is never opened through this path. */
  private String path(Uri file, String name) {
    if (!DocumentsContract.isDocumentUri(activity, file)) return null;
    String id = DocumentsContract.getDocumentId(file), root = Environment.getExternalStorageDirectory().getPath();
    if (DOWNLOADS.equals(file.getAuthority())) {
      return id.startsWith("raw:") ? id.substring(4) : root + "/" + Environment.DIRECTORY_DOWNLOADS + "/" + name;
    }
    int colon = id.indexOf(':');
    if (!STORAGE.equals(file.getAuthority()) || colon < 0) return null;
    String volume = id.substring(0, colon);
    return (volume.equals("primary") ? root : "/storage/" + volume) + "/" + id.substring(colon + 1);
  }
}
