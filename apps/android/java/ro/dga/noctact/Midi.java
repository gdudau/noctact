package ro.dga.noctact;

import android.content.Context;
import android.content.pm.PackageManager;
import android.media.midi.MidiDevice;
import android.media.midi.MidiDeviceInfo;
import android.media.midi.MidiInputPort;
import android.media.midi.MidiManager;
import android.media.midi.MidiOutputPort;
import android.media.midi.MidiReceiver;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** The controllers. Their bytes go to the page as they are: what a button means is decided there. */
final class Midi extends MidiManager.DeviceCallback {
  private final WebView page;
  private final MidiManager manager;
  private final Handler screen = new Handler(Looper.getMainLooper());
  // Only the main thread changes the devices.
  private final Map<Integer, MidiDevice> devices = new HashMap<>();
  private final Map<String, MidiOutputPort> heard = new HashMap<>();
  private final Map<String, MidiInputPort> lamps = new HashMap<>();
  // A wheel sends hundreds of messages in a second. They wait here and go to the page together.
  private JSONArray news = new JSONArray();
  private boolean started, closed;

  Midi(Context context, WebView page) {
    this.page = page;
    boolean known = context.getPackageManager().hasSystemFeature(PackageManager.FEATURE_MIDI);
    manager = known ? context.getSystemService(MidiManager.class) : null;
  }

  /** False when Android has no MIDI on this device. The controllers follow through noctactPorts. */
  @JavascriptInterface public boolean start() {
    if (manager == null) return false;
    screen.post(() -> {
      if (closed) return;
      if (!started) {
        started = true;
        manager.registerDeviceCallback(this, screen);
        for (MidiDeviceInfo info : manager.getDevices()) onDeviceAdded(info);
      }
      tell();
    });
    return true;
  }

  @JavascriptInterface public void send(String port, String data) {
    byte[] bytes = Base64.decode(data, Base64.DEFAULT);
    screen.post(() -> {
      MidiInputPort lamp = lamps.get(port);
      try {
        if (lamp != null) lamp.send(bytes, 0, bytes.length);
      } catch (IOException e) {
        // It was unplugged. Android tells about it separately.
      }
    });
  }

  @Override public void onDeviceAdded(MidiDeviceInfo info) {
    int id = info.getId();
    if (closed || devices.containsKey(id)) return;
    manager.openDevice(info, device -> {
      if (device == null) return;
      if (closed || devices.containsKey(id)) {
        shut(device);
        return;
      }
      devices.put(id, device);
      // Android names the ports from the side of the controller: what it puts out is heard here.
      for (int i = 0; i < info.getOutputPortCount(); i++) {
        MidiOutputPort port = device.openOutputPort(i);
        if (port == null) continue;
        String key = id + ":" + i;
        port.connect(new MidiReceiver() {
          @Override public void onSend(byte[] data, int offset, int count, long time) {
            hear(key, Base64.encodeToString(data, offset, count, Base64.NO_WRAP));
          }
        });
        heard.put(key, port);
      }
      for (int i = 0; i < info.getInputPortCount(); i++) {
        // Nothing when another application holds it. The buttons still work, without their lights.
        MidiInputPort port = device.openInputPort(i);
        if (port != null) lamps.put(id + ":" + i, port);
      }
      tell();
    }, screen);
  }

  @Override public void onDeviceRemoved(MidiDeviceInfo info) {
    MidiDevice device = devices.remove(info.getId());
    if (device == null) return;
    String own = info.getId() + ":";
    heard.keySet().removeIf(key -> key.startsWith(own));
    lamps.keySet().removeIf(key -> key.startsWith(own));
    shut(device);
    tell();
  }

  private synchronized void hear(String port, String data) {
    if (news.length() == 0) screen.post(this::deliver);
    news.put(port).put(data);
  }

  private void deliver() {
    JSONArray all;
    synchronized (this) {
      all = news;
      news = new JSONArray();
    }
    say("noctactHeard(" + all + ")");
  }

  private static String name(MidiDeviceInfo info) {
    Bundle about = info.getProperties();
    String name = about.getString(MidiDeviceInfo.PROPERTY_NAME), product = about.getString(MidiDeviceInfo.PROPERTY_PRODUCT);
    return name != null && !name.isBlank() ? name.trim() : product != null ? product.trim() : "";
  }

  private void tell() {
    JSONArray all = new JSONArray();
    try {
      for (MidiDevice device : devices.values()) {
        String own = device.getInfo().getId() + ":";
        all.put(new JSONObject().put("name", name(device.getInfo()))
          .put("inputs", keys(heard, own)).put("outputs", keys(lamps, own)));
      }
    } catch (JSONException e) {
      return;
    }
    say("noctactPorts(" + all + ")");
  }

  private static JSONArray keys(Map<String, ?> ports, String own) {
    List<String> keys = new ArrayList<>();
    for (String key : ports.keySet()) if (key.startsWith(own)) keys.add(key);
    keys.sort(null);
    return new JSONArray(keys);
  }

  private void say(String code) {
    if (!closed) page.evaluateJavascript(code, null);
  }

  private static void shut(MidiDevice device) {
    try {
      device.close();
    } catch (IOException e) {
      // It is already gone.
    }
  }

  /** Called on the main thread, before the page is destroyed. */
  void close() {
    closed = true;
    if (started) manager.unregisterDeviceCallback(this);
    devices.values().forEach(Midi::shut);
    devices.clear();
    heard.clear();
    lamps.clear();
  }
}
