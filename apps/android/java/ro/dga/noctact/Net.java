package ro.dga.noctact;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import org.json.JSONException;
import org.json.JSONObject;

/** The only class that talks to the network. The addresses were already checked by the page of the connections. */
final class Net {
  private static final int PATIENCE = 15000;
  private static final String HOME = "localhost|\\[::1]|127\\..+|10\\..+|192\\.168\\..+|172\\.(1[6-9]|2\\d|3[01])\\..+";

  private Net() {}

  static HttpURLConnection open(String address, JSONObject headers) throws IOException, JSONException {
    URL url = new URL(address);
    // Without encryption only inside the house, the same rule as in network.cjs.
    boolean home = url.getProtocol().equals("http") && url.getHost().matches(HOME);
    if (!home && !url.getProtocol().equals("https")) throw new IOException("address");
    HttpURLConnection link = (HttpURLConnection) url.openConnection();
    link.setConnectTimeout(PATIENCE);
    link.setReadTimeout(PATIENCE);
    link.setUseCaches(false);
    // Another address could receive the token.
    link.setInstanceFollowRedirects(false);
    for (Iterator<String> names = headers.keys(); names.hasNext(); ) {
      String name = names.next();
      link.setRequestProperty(name, headers.getString(name));
    }
    return link;
  }

  static int status(HttpURLConnection link) throws IOException {
    int status = link.getResponseCode();
    if (status < 100 || status >= 300 && status < 400) throw new IOException("status " + status);
    return status;
  }

  static byte[] body(InputStream from, int largest) throws IOException {
    ByteArrayOutputStream all = new ByteArrayOutputStream();
    if (from == null) return new byte[0];
    try (InputStream stream = from) {
      byte[] part = new byte[16384];
      for (int length; (length = stream.read(part)) >= 0; ) {
        all.write(part, 0, length);
        if (all.size() > largest) throw new IOException("size");
      }
    }
    return all.toByteArray();
  }

  static JSONObject exchange(HttpURLConnection link, JSONObject request, int largest) throws IOException, JSONException {
    try {
      link.setRequestMethod(request.getString("method"));
      if (request.has("body")) {
        link.setDoOutput(true);
        try (OutputStream out = link.getOutputStream()) {
          out.write(request.getString("body").getBytes(StandardCharsets.UTF_8));
        }
      }
      int status = status(link);
      byte[] data = body(status < 400 ? link.getInputStream() : link.getErrorStream(), largest);
      return new JSONObject().put("status", status).put("text", new String(data, StandardCharsets.UTF_8));
    } finally {
      link.disconnect();
    }
  }
}
