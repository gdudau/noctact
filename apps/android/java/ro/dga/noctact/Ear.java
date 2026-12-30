package ro.dga.noctact;

import android.media.AudioFormat;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.os.Process;
import android.os.SystemClock;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Decodes a part of a track for the analysis: 16 bits, one channel, 12 kHz, the same as FFmpeg gives on a computer. */
final class Ear {
  private static final int SPAN = 90;
  private static final long SECOND = 1000000;
  private static final long PATIENCE = 60000;
  private static final long STEP = 10000;
  private final ExecutorService worker = Executors.newSingleThreadExecutor();

  /** The answer is read while the track is still decoded. */
  InputStream open(String path) {
    Copy copy = new Copy(null);
    InputStream reader = copy.reader(null);
    worker.execute(() -> {
      // The sound that is heard now comes first.
      Process.setThreadPriority(Process.THREAD_PRIORITY_BACKGROUND);
      try {
        copy.whole(decode(path));
      } catch (IOException | RuntimeException e) {
        copy.fail(String.valueOf(e.getMessage()));
      }
    });
    return reader;
  }

  private static byte[] decode(String path) throws IOException {
    MediaExtractor file = new MediaExtractor();
    MediaCodec codec = null;
    try {
      file.setDataSource(path);
      MediaFormat format = sound(file);
      long length = format.containsKey(MediaFormat.KEY_DURATION) ? format.getLong(MediaFormat.KEY_DURATION) : 0;
      // Intros often hold only drums, so a long track is heard from its first third.
      long start = Math.max(0, (length - SPAN * SECOND) / 3);
      if (start > 0) file.seekTo(start, MediaExtractor.SEEK_TO_CLOSEST_SYNC);
      codec = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME));
      codec.configure(format, null, null, 0);
      codec.start();
      return read(file, codec);
    } finally {
      if (codec != null) codec.release();
      file.release();
    }
  }

  private static MediaFormat sound(MediaExtractor file) throws IOException {
    for (int i = 0; i < file.getTrackCount(); i++) {
      MediaFormat format = file.getTrackFormat(i);
      String type = format.getString(MediaFormat.KEY_MIME);
      if (type == null || !type.startsWith("audio/")) continue;
      file.selectTrack(i);
      return format;
    }
    throw new IOException("no sound");
  }

  private static byte[] read(MediaExtractor file, MediaCodec codec) throws IOException {
    MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
    long limit = SystemClock.elapsedRealtime() + PATIENCE;
    Thin thin = null;
    for (boolean fed = false; ; ) {
      if (SystemClock.elapsedRealtime() > limit) throw new IOException("time");
      if (!fed) fed = feed(file, codec);
      int at = codec.dequeueOutputBuffer(info, STEP);
      // It is told before the first sound, and again if it changes.
      if (at == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) thin = follow(thin, codec.getOutputFormat());
      if (at < 0) continue;
      ByteBuffer data = codec.getOutputBuffer(at);
      if (data != null && info.size > 0) {
        if (thin == null) thin = follow(null, codec.getOutputFormat());
        data.position(info.offset).limit(info.offset + info.size);
        thin.add(data.order(ByteOrder.nativeOrder()));
      }
      codec.releaseOutputBuffer(at, false);
      boolean ended = (info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0;
      if (ended || thin != null && thin.full()) {
        if (thin == null) throw new IOException("silence");
        return thin.result();
      }
    }
  }

  private static boolean feed(MediaExtractor file, MediaCodec codec) {
    int at = codec.dequeueInputBuffer(STEP);
    if (at < 0) return false;
    ByteBuffer room = codec.getInputBuffer(at);
    int size = room == null ? -1 : file.readSampleData(room, 0);
    if (size < 0) {
      codec.queueInputBuffer(at, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM);
      return true;
    }
    codec.queueInputBuffer(at, 0, size, file.getSampleTime(), 0);
    file.advance();
    return false;
  }

  private static Thin follow(Thin old, MediaFormat format) {
    int rate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE), channels = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
    int kind = format.containsKey(MediaFormat.KEY_PCM_ENCODING) ? format.getInteger(MediaFormat.KEY_PCM_ENCODING)
      : AudioFormat.ENCODING_PCM_16BIT;
    if (old != null) {
      old.change(rate, channels, kind);
      return old;
    }
    return new Thin(SPAN, rate, channels, kind);
  }
}
