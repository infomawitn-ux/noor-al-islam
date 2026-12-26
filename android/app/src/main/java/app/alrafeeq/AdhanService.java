package app.alrafeeq;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import org.json.JSONObject;

// Plays the adhan itself, like an alarm clock, so nothing that happens to a notification can cut it.
public class AdhanService extends Service {

    static final String STOP = "app.alrafeeq.ADHAN_STOP";
    private static final String CHANNEL = "adhan-playing";
    private static final int ID = 4201;

    private static boolean active;
    private static MediaPlayer player;
    private final Handler handler = new Handler(Looper.getMainLooper());

    static boolean isActive() {
        return active;
    }

    // Milliseconds into the recording, or -1 when nothing is sounding.
    static int position() {
        try {
            return player == null ? -1 : player.getCurrentPosition();
        } catch (IllegalStateException e) {
            return -1;
        }
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || STOP.equals(intent.getAction())) {
            AdhanLog.add(this, "stopped by button");
            end();
            return START_NOT_STICKY;
        }
        JSONObject extra;
        try {
            extra = new JSONObject(intent.getStringExtra("extra"));
        } catch (Exception e) {
            extra = new JSONObject();
        }
        String title = intent.getStringExtra("title");
        String stopLabel = extra.optString("stop", "■");

        NotificationManager nm = getSystemService(NotificationManager.class);
        NotificationChannel channel = new NotificationChannel(CHANNEL, getString(R.string.app_name), NotificationManager.IMPORTANCE_HIGH);
        channel.setSound(null, null);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(channel);

        Intent screen = new Intent(this, AdhanActivity.class)
            .putExtra("title", title).putExtra("stop", stopLabel).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent open = PendingIntent.getActivity(this, ID, screen, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stop = PendingIntent.getService(this, ID, new Intent(this, AdhanService.class).setAction(STOP),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(getApplicationInfo().icon)
            .setContentTitle(title)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setContentIntent(open)
            .addAction(0, stopLabel, stop)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE);
        if (extra.optBoolean("screen", false)) b.setFullScreenIntent(open, true);

        ServiceCompat.startForeground(this, ID, b.build(),
            Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0);
        active = true;
        play(extra.optBoolean("onSilent", true));
        if (active && extra.optBoolean("open", false)) startActivity(screen); // the app is on screen
        return START_NOT_STICKY;
    }

    private void play(boolean onSilent) {
        release();
        handler.removeCallbacksAndMessages(null);
        AudioManager audio = getSystemService(AudioManager.class);
        if (!onSilent && audio.getRingerMode() != AudioManager.RINGER_MODE_NORMAL) {
            AdhanLog.add(this, "no sound: phone silent and the user chose silence");
            handler.postDelayed(this::end, 60_000); // the user wants a silent phone to stay silent
            return;
        }
        try {
            player = new MediaPlayer();
            player.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
            player.setWakeMode(getApplicationContext(), PowerManager.PARTIAL_WAKE_LOCK);
            player.setDataSource(this, Uri.parse("android.resource://" + getPackageName() + "/" + R.raw.adhan));
            player.setOnCompletionListener(p -> {
                AdhanLog.add(this, "finished");
                end();
            });
            player.prepare();
            player.start();
            AdhanLog.add(this, "playing, alarm volume " + audio.getStreamVolume(AudioManager.STREAM_ALARM) + "/" + audio.getStreamMaxVolume(AudioManager.STREAM_ALARM));
        } catch (Exception e) {
            AdhanLog.add(this, "player error: " + e);
            end();
        }
    }

    private static void release() {
        if (player != null) {
            player.release();
            player = null;
        }
    }

    private void end() {
        active = false;
        handler.removeCallbacksAndMessages(null);
        release();
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        active = false;
        release();
        super.onDestroy();
    }
}
