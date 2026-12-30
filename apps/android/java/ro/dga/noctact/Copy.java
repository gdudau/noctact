package ro.dga.noctact;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.util.function.Consumer;

/** One answer of a server, which can be read while it still arrives. */
final class Copy {
  private final File file;
  private byte[] small;
  private HttpURLConnection link;
  private long size;
  private int readers;
  private boolean done, dropped;
  private String error;

  Copy(File file) {
    this.file = file;
  }

  /** Downloads the track on the thread that calls it. */
  void fill(HttpURLConnection from) throws IOException {
    synchronized (this) {
      link = from;
      if (dropped) throw new IOException("dropped");
    }
    try {
      if (Net.status(from) != 200) throw new IOException("status");
      long expected = from.getContentLengthLong();
      try (InputStream in = from.getInputStream(); OutputStream out = new FileOutputStream(file)) {
        byte[] part = new byte[65536];
        for (int length; (length = in.read(part)) >= 0; ) {
          out.write(part, 0, length);
          grow(length);
        }
      }
      if (expected >= 0 && expected != size) throw new IOException("size");
      finish();
    } finally {
      from.disconnect();
      // The file may have been made after the copy was dropped.
      if (dropped()) file.delete();
    }
  }

  void whole(byte[] data) {
    synchronized (this) {
      small = data;
      size = data.length;
    }
    finish();
  }

  private synchronized void grow(int length) throws IOException {
    if (dropped) throw new IOException("dropped");
    size += length;
    notifyAll();
  }

  private synchronized void finish() {
    done = true;
    notifyAll();
  }

  synchronized void fail(String reason) {
    if (error == null) error = reason;
    notifyAll();
  }

  synchronized boolean finished() {
    return done && error == null;
  }

  synchronized boolean busy() {
    return readers > 0;
  }

  private synchronized boolean dropped() {
    return dropped;
  }

  void drop() {
    HttpURLConnection open;
    synchronized (this) {
      dropped = true;
      open = done ? null : link;
      fail("dropped");
    }
    file.delete();
    // The answer of the server is given up on another thread, because closing it may wait.
    if (open != null) new Thread(open::disconnect).start();
  }

  private synchronized long ready(long at) throws IOException {
    try {
      while (error == null && !done && at >= size) wait();
    } catch (InterruptedException e) {
      throw new IOException("interrupted");
    }
    if (error != null) throw new IOException(error);
    return size - at;
  }

  synchronized InputStream reader(Consumer<Copy> left) {
    readers++;
    return new Reader(left);
  }

  private void leave(Consumer<Copy> left) {
    synchronized (this) {
      if (--readers > 0) return;
    }
    if (left != null) left.accept(this);
  }

  private final class Reader extends InputStream {
    private final Consumer<Copy> left;
    private RandomAccessFile disk;
    private long at;
    private boolean closed;

    Reader(Consumer<Copy> left) {
      this.left = left;
    }

    @Override public int read() throws IOException {
      byte[] one = new byte[1];
      return read(one, 0, 1) < 0 ? -1 : one[0] & 255;
    }

    @Override public int read(byte[] into, int offset, int length) throws IOException {
      if (length == 0) return 0;
      int ready = (int) Math.min(length, Copy.this.ready(at));
      if (ready <= 0) return -1;
      if (small != null) {
        System.arraycopy(small, (int) at, into, offset, ready);
      } else {
        if (disk == null) disk = new RandomAccessFile(file, "r");
        disk.readFully(into, offset, ready);
      }
      at += ready;
      return ready;
    }

    @Override public void close() throws IOException {
      if (closed) return;
      closed = true;
      if (disk != null) disk.close();
      leave(left);
    }
  }
}
