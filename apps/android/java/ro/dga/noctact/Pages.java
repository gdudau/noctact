package ro.dga.noctact;

import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Answers every request of the page: its own files, the sound and the covers. Those of the servers come through Remote. */
final class Pages {
  // Google keeps this address free for files inside applications, so it never belongs to a real server.
  private static final String HOST = "appassets.androidplatform.net";
  static final String HOME = "https://" + HOST + "/apps/android/index.html";
  static final String KEEPER = "https://" + HOST + "/apps/android/keeper.html";
  private static final int COVER = 240;
  private static final Map<String, String> TYPES = Map.ofEntries(
    Map.entry("html", "text/html"), Map.entry("js", "text/javascript"), Map.entry("css", "text/css"),
    Map.entry("json", "application/json"), Map.entry("svg", "image/svg+xml"), Map.entry("png", "image/png"),
    Map.entry("woff2", "font/woff2"), Map.entry("mp3", "audio/mpeg"), Map.entry("wav", "audio/wav"),
    Map.entry("flac", "audio/flac"), Map.entry("ogg", "audio/ogg"), Map.entry("oga", "audio/ogg"),
    Map.entry("opus", "audio/ogg"), Map.entry("m4a", "audio/mp4"), Map.entry("aac", "audio/aac"),
    Map.entry("webm", "audio/webm"));
  private final AssetManager assets;
  private final Store store;
  private final Remote remote;
  private final Ear ear = new Ear();

  Pages(AssetManager assets, Store store, Remote remote) {
    this.assets = assets;
    this.store = store;
    this.remote = remote;
  }

  WebResourceResponse answer(WebResourceRequest request) {
    Uri address = request.getUrl();
    // The sound that the page keeps in memory has its own addresses.
    if ("blob".equals(address.getScheme()) || "data".equals(address.getScheme())) return null;
    if (!HOST.equals(address.getHost())) return missing();
    List<String> parts = address.getPathSegments();
    try {
      if (parts.size() > 4 && parts.get(0).equals("media") && parts.get(1).equals("remote")) {
        // The kind of the sound is found from its content. What the server says is not known yet.
        boolean cover = parts.get(3).equals("cover");
        return found(cover ? "image/jpeg" : "application/octet-stream", remote.open(parts.subList(2, parts.size())), null);
      }
      if (parts.size() == 3 && parts.get(0).equals("media")) {
        String path = store.path(parts.get(2));
        if (path == null) return missing();
        if (parts.get(1).equals("heard")) return found("application/octet-stream", ear.open(path), null);
        return parts.get(1).equals("art") ? art(path) : sound(new File(path));
      }
      String file = String.join("/", parts);
      return found(type(file), assets.open("www/" + file), null);
    } catch (IOException | RuntimeException e) {
      return missing();
    }
  }

  private static WebResourceResponse sound(File file) throws IOException {
    return found(type(file.getName()), new FileInputStream(file), file.length());
  }

  private static WebResourceResponse art(String path) {
    byte[] data = Music.picture(path);
    if (data == null) return missing();
    BitmapFactory.Options options = new BitmapFactory.Options();
    options.inJustDecodeBounds = true;
    BitmapFactory.decodeByteArray(data, 0, data.length, options);
    options.inSampleSize = Math.max(1, Integer.highestOneBit(Math.max(1, Math.min(options.outWidth, options.outHeight) / COVER)));
    options.inJustDecodeBounds = false;
    Bitmap picture = BitmapFactory.decodeByteArray(data, 0, data.length, options);
    if (picture == null) return missing();
    ByteArrayOutputStream small = new ByteArrayOutputStream();
    picture.compress(Bitmap.CompressFormat.JPEG, 85, small);
    return found("image/jpeg", new ByteArrayInputStream(small.toByteArray()), (long) small.size());
  }

  private static String type(String name) {
    return TYPES.getOrDefault(name.substring(name.lastIndexOf('.') + 1).toLowerCase(), "application/octet-stream");
  }

  private static WebResourceResponse found(String type, InputStream body, Long size) {
    Map<String, String> headers = new HashMap<>();
    headers.put("X-Content-Type-Options", "nosniff");
    headers.put("Cache-Control", type.startsWith("image/") ? "private, max-age=86400" : "no-store");
    if (size != null) headers.put("Content-Length", size.toString());
    boolean text = type.startsWith("text/") || type.endsWith("json");
    return new WebResourceResponse(type, text ? "utf-8" : null, 200, "OK", headers, body);
  }

  private static WebResourceResponse missing() {
    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
  }
}
