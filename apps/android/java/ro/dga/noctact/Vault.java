package ro.dga.noctact;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** The saved accounts: small private files, and a key that never leaves the Android Keystore. */
final class Vault {
  private static final String KEY = "noctact.connections";
  private static final String KIND = "AES/GCM/NoPadding";
  private static final int NONCE = 12;
  private final File folder;

  Vault(Context context) {
    folder = new File(context.getFilesDir(), "connections");
  }

  private File at(String name) {
    if (!name.matches("[a-z][a-z0-9.-]{0,80}")) throw new IllegalArgumentException("name");
    return new File(folder, name);
  }

  String load(String name) throws IOException {
    return new String(Files.readAllBytes(at(name).toPath()), StandardCharsets.UTF_8);
  }

  boolean save(String name, String text) throws IOException {
    Files.createDirectories(folder.toPath());
    Files.write(at(name).toPath(), text.getBytes(StandardCharsets.UTF_8));
    return true;
  }

  boolean move(String from, String to) throws IOException {
    Files.move(at(from).toPath(), at(to).toPath(), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    return true;
  }

  boolean erase(String name) throws IOException {
    return Files.deleteIfExists(at(name).toPath());
  }

  private static SecretKey key() throws GeneralSecurityException, IOException {
    KeyStore store = KeyStore.getInstance("AndroidKeyStore");
    store.load(null);
    SecretKey known = (SecretKey) store.getKey(KEY, null);
    if (known != null) return known;
    KeyGenerator maker = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
    maker.init(new KeyGenParameterSpec.Builder(KEY, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .setKeySize(256).build());
    return maker.generateKey();
  }

  static String seal(String text) throws GeneralSecurityException, IOException {
    Cipher cipher = Cipher.getInstance(KIND);
    cipher.init(Cipher.ENCRYPT_MODE, key());
    byte[] nonce = cipher.getIV(), body = cipher.doFinal(text.getBytes(StandardCharsets.UTF_8));
    byte[] all = Arrays.copyOf(nonce, nonce.length + body.length);
    System.arraycopy(body, 0, all, nonce.length, body.length);
    return Base64.encodeToString(all, Base64.NO_WRAP);
  }

  static String unseal(String text) throws GeneralSecurityException, IOException {
    byte[] all = Base64.decode(text, Base64.NO_WRAP);
    Cipher cipher = Cipher.getInstance(KIND);
    cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, all, 0, NONCE));
    return new String(cipher.doFinal(all, NONCE, all.length - NONCE), StandardCharsets.UTF_8);
  }

  static String hash(String text) {
    try {
      StringBuilder hex = new StringBuilder();
      for (byte part : MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8)))
        hex.append(String.format("%02x", part));
      return hex.toString();
    } catch (GeneralSecurityException e) {
      throw new IllegalStateException(e);
    }
  }
}
