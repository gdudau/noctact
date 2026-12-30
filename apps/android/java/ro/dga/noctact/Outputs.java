package ro.dga.noctact;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioDeviceInfo;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.os.Build;
import android.webkit.JavascriptInterface;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** A trial of the audio outputs. Android only promises to consider the wanted one, so it also tells where the sound went. */
final class Outputs {
  private static final int RATE = 48000;
  private static final Map<Integer, String> KINDS = Map.ofEntries(
    Map.entry(AudioDeviceInfo.TYPE_BUILTIN_SPEAKER, "speaker"), Map.entry(AudioDeviceInfo.TYPE_WIRED_HEADSET, "wired"),
    Map.entry(AudioDeviceInfo.TYPE_WIRED_HEADPHONES, "wired"), Map.entry(AudioDeviceInfo.TYPE_LINE_ANALOG, "wired"),
    Map.entry(AudioDeviceInfo.TYPE_AUX_LINE, "wired"), Map.entry(AudioDeviceInfo.TYPE_USB_DEVICE, "usb"),
    Map.entry(AudioDeviceInfo.TYPE_USB_HEADSET, "usb"), Map.entry(AudioDeviceInfo.TYPE_USB_ACCESSORY, "usb"),
    Map.entry(AudioDeviceInfo.TYPE_DOCK, "usb"), Map.entry(AudioDeviceInfo.TYPE_BLUETOOTH_A2DP, "bluetooth"),
    Map.entry(AudioDeviceInfo.TYPE_BLE_HEADSET, "bluetooth"), Map.entry(AudioDeviceInfo.TYPE_BLE_SPEAKER, "bluetooth"),
    Map.entry(AudioDeviceInfo.TYPE_HDMI, "hdmi"));

  private final Context context;
  private final AudioManager audio;
  private final Map<Integer, AudioTrack> tracks = new HashMap<>();

  Outputs(Context context) {
    this.context = context;
    audio = context.getSystemService(AudioManager.class);
  }

  /** Every output, and where the sound sent to it really goes while it plays. */
  @JavascriptInterface public synchronized String list() {
    return Native.told(() -> {
      JSONArray all = new JSONArray();
      for (AudioDeviceInfo device : audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
        if (!KINDS.containsKey(device.getType())) continue;
        AudioTrack track = tracks.get(device.getId());
        AudioDeviceInfo routed = track == null ? null : track.getRoutedDevice();
        all.put(about(device).put("playing", track != null).put("routed", routed == null ? JSONObject.NULL : about(routed)));
      }
      return all;
    });
  }

  private static JSONObject about(AudioDeviceInfo device) throws JSONException {
    return new JSONObject().put("id", device.getId()).put("name", String.valueOf(device.getProductName()))
      .put("kind", KINDS.getOrDefault(device.getType(), "other"));
  }

  @JavascriptInterface public synchronized String start(int id, int notes) {
    return Native.told(() -> {
      stop(id);
      for (AudioDeviceInfo device : audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
        if (device.getId() != id) continue;
        short[] sound = sound(notes);
        AudioTrack track = new AudioTrack.Builder().setTransferMode(AudioTrack.MODE_STATIC)
          .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
          .setAudioFormat(new AudioFormat.Builder().setSampleRate(RATE).setEncoding(AudioFormat.ENCODING_PCM_16BIT)
            .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO).build())
          .setBufferSizeInBytes(sound.length * 2).build();
        tracks.put(id, track);
        track.write(sound, 0, sound.length);
        track.setLoopPoints(0, sound.length / 2, -1);
        boolean accepted = track.setPreferredDevice(device);
        track.play();
        return accepted;
      }
      return false;
    });
  }

  /** A number of short notes, then a pause: two seconds in all. */
  private static short[] sound(int notes) {
    short[] data = new short[RATE * 2 * 2];
    int length = RATE * 3 / 20, step = RATE / 4, fade = RATE / 100;
    for (int note = 0; note < notes; note++) {
      for (int i = 0; i < length; i++) {
        double level = Math.min(1, Math.min(i, length - i) / (double) fade) * .25;
        short value = (short) (Short.MAX_VALUE * level * Math.sin(2 * Math.PI * 330 * notes * i / RATE));
        int at = 2 * (note * step + i);
        data[at] = value;
        data[at + 1] = value;
      }
    }
    return data;
  }

  @JavascriptInterface public synchronized void stop(int id) {
    AudioTrack track = tracks.remove(id);
    if (track != null) track.release();
  }

  @JavascriptInterface public String device() {
    return Native.told(() -> new JSONObject().put("model", Build.MANUFACTURER + " " + Build.MODEL)
      .put("android", Build.VERSION.RELEASE).put("rate", audio.getProperty(AudioManager.PROPERTY_OUTPUT_SAMPLE_RATE))
      .put("frames", audio.getProperty(AudioManager.PROPERTY_OUTPUT_FRAMES_PER_BUFFER)));
  }

  @JavascriptInterface public void copy(String text) {
    context.getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("NOCTACT", text));
  }

  synchronized void close() {
    for (AudioTrack track : tracks.values()) track.release();
    tracks.clear();
  }
}
