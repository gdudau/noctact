package ro.dga.noctact;

import android.content.Context;
import android.database.Cursor;
import android.media.MediaMetadataRetriever;
import android.provider.MediaStore;
import java.io.IOException;
import java.io.RandomAccessFile;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** The music that Android already knows on this device, its card and its USB drives. */
final class Music {
  private static final int LARGEST = 4 * 1024 * 1024;

  private Music() {}

  static JSONArray list(Context context) throws JSONException {
    JSONArray files = new JSONArray();
    String[] fields = {MediaStore.Audio.Media.DATA, MediaStore.Audio.Media.SIZE, MediaStore.Audio.Media.DATE_MODIFIED};
    // Ringtones and voice messages are left out.
    try (Cursor cursor = context.getContentResolver().query(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, fields,
        MediaStore.Audio.Media.IS_MUSIC + "!=0", null, MediaStore.Audio.Media.DATA)) {
      while (cursor != null && cursor.moveToNext()) {
        if (cursor.getString(0) == null) continue;
        files.put(new JSONObject().put("path", cursor.getString(0)).put("size", cursor.getLong(1))
          .put("modified", cursor.getLong(2) * 1000));
      }
    }
    return files;
  }

  static JSONObject tags(String path) throws IOException, JSONException {
    try (MediaMetadataRetriever file = new MediaMetadataRetriever()) {
      file.setDataSource(path);
      return new JSONObject().put("title", text(file, MediaMetadataRetriever.METADATA_KEY_TITLE))
        .put("artist", text(file, MediaMetadataRetriever.METADATA_KEY_ARTIST))
        .put("album", text(file, MediaMetadataRetriever.METADATA_KEY_ALBUM))
        .put("duration", text(file, MediaMetadataRetriever.METADATA_KEY_DURATION))
        .put("cover", file.getEmbeddedPicture() != null);
    }
  }

  private static Object text(MediaMetadataRetriever file, int key) {
    String value = file.extractMetadata(key);
    return value == null || value.isBlank() ? JSONObject.NULL : value.trim();
  }

  /** Shorter than asked at the end of the file. */
  static byte[] part(String path, long at, int length) throws IOException {
    try (RandomAccessFile file = new RandomAccessFile(path, "r")) {
      byte[] data = new byte[(int) Math.max(0, Math.min(Math.min(length, LARGEST), file.length() - at))];
      file.seek(at);
      file.readFully(data);
      return data;
    }
  }

  static byte[] picture(String path) {
    try (MediaMetadataRetriever file = new MediaMetadataRetriever()) {
      file.setDataSource(path);
      return file.getEmbeddedPicture();
    } catch (IOException | RuntimeException e) {
      return null;
    }
  }
}
