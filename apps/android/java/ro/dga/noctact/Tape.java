package ro.dga.noctact;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;

/** One recording in Music/NOCTACT, visible to the other applications. The page decides what the bytes are. */
final class Tape {
  private final ParcelFileDescriptor file;
  private final ContentResolver files;
  private final Uri place;
  private final FileOutputStream stream;
  private final FileChannel channel;

  Tape(Context context, String name) throws IOException {
    files = context.getContentResolver();
    ContentValues about = new ContentValues();
    about.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
    about.put(MediaStore.MediaColumns.MIME_TYPE, name.endsWith(".mp3") ? "audio/mpeg" : "audio/x-wav");
    about.put(MediaStore.MediaColumns.RELATIVE_PATH, "Music/NOCTACT");
    place = files.insert(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, about);
    file = place == null ? null : files.openFileDescriptor(place, "rw");
    if (file == null) throw new IOException(name);
    stream = new FileOutputStream(file.getFileDescriptor());
    channel = stream.getChannel();
  }

  void write(byte[] data, long position) throws IOException {
    ByteBuffer rest = ByteBuffer.wrap(data);
    while (rest.hasRemaining()) position += channel.write(rest, position);
  }

  void cut(long size) throws IOException {
    channel.truncate(size);
  }

  void flush() throws IOException {
    channel.force(false);
  }

  // A recording that could not start leaves no empty file behind.
  void drop() throws IOException {
    close();
    files.delete(place, null, null);
  }

  void close() throws IOException {
    stream.close();
    file.close();
  }
}
