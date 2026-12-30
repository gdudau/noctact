package ro.dga.noctact;

import android.media.AudioFormat;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** Makes the decoded sound thinner: one channel at 12 kHz, after everything above that was removed. */
final class Thin {
  private static final int RATE = 12000;
  private static final double EDGE = 5000;
  // A Butterworth filter of the eighth order, in four steps.
  private static final double[] SHAPE = {.50979558, .60134489, .89997622, 2.5629154};
  private final ByteBuffer out;
  private final double[] b0 = new double[4], a1 = new double[4], a2 = new double[4];
  private final double[] one = new double[4], two = new double[4];
  private int channels, kind;
  private double step, wait, before;

  Thin(int seconds, int rate, int channels, int kind) {
    out = ByteBuffer.allocate(seconds * RATE * 2).order(ByteOrder.LITTLE_ENDIAN);
    change(rate, channels, kind);
  }

  void change(int rate, int channels, int kind) {
    this.channels = Math.max(1, channels);
    this.kind = kind;
    step = (double) rate / RATE;
    double k = Math.tan(Math.PI * Math.min(EDGE, rate * .45) / rate);
    for (int i = 0; i < 4; i++) {
      double scale = 1 + k / SHAPE[i] + k * k;
      b0[i] = k * k / scale;
      a1[i] = 2 * (k * k - 1) / scale;
      a2[i] = (1 - k / SHAPE[i] + k * k) / scale;
    }
  }

  private int width() {
    switch (kind) {
      case AudioFormat.ENCODING_PCM_8BIT: return 1;
      case AudioFormat.ENCODING_PCM_24BIT_PACKED: return 3;
      case AudioFormat.ENCODING_PCM_32BIT:
      case AudioFormat.ENCODING_PCM_FLOAT: return 4;
      default: return 2;
    }
  }

  private double sample(ByteBuffer data) {
    switch (kind) {
      case AudioFormat.ENCODING_PCM_8BIT: return ((data.get() & 255) - 128) / 128.;
      case AudioFormat.ENCODING_PCM_24BIT_PACKED:
        return ((data.get() & 255) | (data.get() & 255) << 8 | data.get() << 16) / 8388608.;
      case AudioFormat.ENCODING_PCM_32BIT: return data.getInt() / 2147483648.;
      case AudioFormat.ENCODING_PCM_FLOAT: return data.getFloat();
      default: return data.getShort() / 32768.;
    }
  }

  void add(ByteBuffer data) {
    int frame = width() * channels;
    while (data.remaining() >= frame && !full()) {
      double sum = 0;
      for (int i = 0; i < channels; i++) sum += sample(data);
      double value = smooth(sum / channels);
      // The new samples fall between the old ones.
      for (; wait < 1 && !full(); wait += step) write(before + (value - before) * wait);
      wait -= 1;
      before = value;
    }
  }

  private double smooth(double value) {
    for (int i = 0; i < 4; i++) {
      double next = b0[i] * value + one[i];
      one[i] = 2 * b0[i] * value - a1[i] * next + two[i];
      two[i] = b0[i] * value - a2[i] * next;
      value = next;
    }
    return value;
  }

  private void write(double value) {
    out.putShort((short) Math.max(-32768, Math.min(32767, Math.round(value * 32767))));
  }

  boolean full() {
    return out.remaining() < 2;
  }

  byte[] result() {
    return java.util.Arrays.copyOf(out.array(), out.position());
  }
}
