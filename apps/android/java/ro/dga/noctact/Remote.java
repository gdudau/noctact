package ro.dga.noctact;

import android.content.Context;
import android.util.LruCache;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** The tracks and covers of the servers. A track is downloaded once, for the player and for its analysis. */
final class Remote {
  private static final int KEPT = 12;
  private static final int COVER = 2 * 1024 * 1024;
  private final File folder;
  private final ExecutorService tracks = Executors.newCachedThreadPool();
  private final ExecutorService pictures = Executors.newFixedThreadPool(6);
  private final Map<String, Copy> copies = new LinkedHashMap<>(16, .75f, true);
  // The tracks of an album usually share a picture.
  private final LruCache<String, byte[]> covers = new LruCache<>(8 * 1024 * 1024) {
    @Override protected int sizeOf(String address, byte[] data) {
      return data.length;
    }
  };
  private Keeper keeper;
  private int count;

  Remote(Context context) {
    folder = new File(context.getCacheDir(), "remote");
    folder.mkdirs();
    // Left by a crash.
    File[] old = folder.listFiles();
    if (old != null) for (File file : old) file.delete();
  }

  synchronized void use(Keeper keeper) {
    this.keeper = keeper;
  }

  /** The parts are: account, session, track. For a picture, "cover" comes after the account. */
  synchronized InputStream open(List<String> parts) throws IOException {
    boolean cover = parts.get(1).equals("cover");
    String account = parts.get(0), track = String.join("/", parts.subList(cover ? 2 : 1, parts.size()));
    String key = account + "/" + track;
    Copy copy = cover ? null : copies.get(key);
    if (copy == null) {
      copy = new Copy(new File(folder, ++count + ".part"));
      if (!cover) copies.put(key, copy);
      ask(copy, account, track, cover);
      trim();
    }
    return copy.reader(cover ? null : this::left);
  }

  private void ask(Copy copy, String account, String track, boolean cover) {
    JSONArray args = new JSONArray().put(account).put(track).put(cover);
    if (keeper == null) copy.fail("closed");
    else keeper.ask("locate", args.toString(), answer -> (cover ? pictures : tracks).execute(() -> {
      try {
        JSONObject place = new JSONObject(answer).getJSONObject("value");
        if (cover) copy.whole(picture(place));
        else copy.fill(link(place));
      } catch (IOException | JSONException | RuntimeException e) {
        copy.fail(String.valueOf(e.getMessage()));
      }
    }));
  }

  private static HttpURLConnection link(JSONObject place) throws IOException, JSONException {
    HttpURLConnection link = Net.open(place.getString("url"), place.getJSONObject("headers"));
    link.setRequestProperty("Accept", "*/*");
    link.setRequestProperty("Accept-Encoding", "identity");
    return link;
  }

  private byte[] picture(JSONObject place) throws IOException, JSONException {
    String address = place.getString("url");
    byte[] known = covers.get(address);
    if (known != null) return known;
    HttpURLConnection link = link(place);
    try {
      String type = Net.status(link) == 200 ? link.getContentType() : null;
      if (type == null || !type.startsWith("image/")) throw new IOException("picture");
      byte[] data = Net.body(link.getInputStream(), COVER);
      covers.put(address, data);
      return data;
    } finally {
      link.disconnect();
    }
  }

  /** Nobody reads this copy now. A track taken off the deck is not downloaded to the end. */
  private synchronized void left(Copy copy) {
    if (copy.finished()) trim();
    else if (copies.values().remove(copy)) copy.drop();
  }

  private void trim() {
    Iterator<Copy> oldest = copies.values().iterator();
    while (copies.size() > KEPT && oldest.hasNext()) {
      Copy copy = oldest.next();
      if (copy.busy()) continue;
      oldest.remove();
      copy.drop();
    }
  }

  /** Nothing remains from an account that was closed. An empty name means all of them. */
  synchronized void clear(String account) {
    covers.evictAll();
    copies.entrySet().removeIf(entry -> {
      if (!account.isEmpty() && !entry.getKey().startsWith(account + "/")) return false;
      entry.getValue().drop();
      return true;
    });
  }
}
