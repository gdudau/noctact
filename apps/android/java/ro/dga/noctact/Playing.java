package ro.dga.noctact;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.IBinder;
import android.os.PowerManager;

/** While a deck plays, Android must not stop the application, even with the screen off. */
public class Playing extends Service {
  private static final String CHANNEL = "playing";
  private PowerManager.WakeLock awake;

  @Override public int onStartCommand(Intent intent, int flags, int id) {
    NotificationManager board = getSystemService(NotificationManager.class);
    board.createNotificationChannel(new NotificationChannel(CHANNEL, getString(R.string.channel), NotificationManager.IMPORTANCE_LOW));
    PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, Console.class), PendingIntent.FLAG_IMMUTABLE);
    Notification note = new Notification.Builder(this, CHANNEL).setSmallIcon(R.drawable.sign)
      .setContentTitle(getString(R.string.playing)).setContentIntent(open).setOngoing(true).build();
    startForeground(1, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
    if (awake == null) {
      awake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "noctact:playing");
      awake.acquire();
    }
    return START_NOT_STICKY;
  }

  @Override public void onDestroy() {
    if (awake != null) awake.release();
    super.onDestroy();
  }

  // Swiping the application away ends the music too.
  @Override public void onTaskRemoved(Intent intent) {
    stopSelf();
  }

  @Override public IBinder onBind(Intent intent) {
    return null;
  }
}
