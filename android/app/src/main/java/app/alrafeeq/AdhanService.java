package app.alrafeeq;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.IntentFilter;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.VolumeProvider;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;
import org.json.JSONObject;

// Plays the adhan itself, like an alarm clock, so nothing that happens to a notification can cut it.
public class AdhanService extends Service {

    static final String STOP = "app.alrafeeq.ADHAN_STOP";
    private static final String CHANNEL = "adhan-playing";
    private static final int ID = 4201;

    private static boolean active;
    private static boolean fajr; // Fajr has its own recording, with "prayer is better than sleep"
    private static MediaPlayer player;
    // The volume buttons turn the adhan itself up and down; the phone's alarm setting is left alone.
    private static final float[] GAINS = {0f, 0.1f, 0.25f, 0.5f, 1f};
    private static int level = GAINS.length - 1;
    private static VolumeProvider volume;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private MediaSession keys;
    private BroadcastReceiver controls;
    private long adjustedAt;

    static boolean isActive() {
        return active;
    }

    static boolean isFajr() {
        return fajr;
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
        fajr = "Fajr".equals(extra.optString("prayer"));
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
            .setDeleteIntent(stop)
            .addAction(0, stopLabel, stop)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE);
        if (extra.optBoolean("screen", false)) b.setFullScreenIntent(open, true);

        ServiceCompat.startForeground(this, ID, b.build(),
            Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0);
        active = true;
        play(extra.optBoolean("onSilent", false));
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
            player.setDataSource(this, Uri.parse("android.resource://" + getPackageName() + "/" + (fajr ? R.raw.adhan_fajr : R.raw.adhan)));
            player.setOnCompletionListener(p -> {
                AdhanLog.add(this, "finished");
                end();
            });
            player.prepare();
            level = GAINS.length - 1;
            player.start();
            listen(onSilent);
            AdhanLog.add(this, "playing, alarm volume " + audio.getStreamVolume(AudioManager.STREAM_ALARM) + "/" + audio.getStreamMaxVolume(AudioManager.STREAM_ALARM));
        } catch (Exception e) {
            AdhanLog.add(this, "player error: " + e);
            end();
        }
    }

    static void adjust(int direction) {
        if (!active || player == null || direction == 0) return;
        level = Math.max(0, Math.min(GAINS.length - 1, level + Integer.signum(direction)));
        player.setVolume(GAINS[level], GAINS[level]);
        if (volume != null) volume.setCurrentVolume(level);
    }

    // While it sounds, the volume buttons turn it down or up, wherever the user is.
    private void listen(boolean onSilent) {
        deafen();
        keys = new MediaSession(this, "adhan");
        keys.setCallback(new MediaSession.Callback() {}, handler); // without one Android drops the presses
        keys.setPlaybackState(new PlaybackState.Builder().setState(PlaybackState.STATE_PLAYING, 0, 1f).build());
        volume = new VolumeProvider(VolumeProvider.VOLUME_CONTROL_RELATIVE, GAINS.length - 1, level) {
            @Override
            public void onAdjustVolume(int direction) {
                adjust(direction);
            }
        };
        keys.setPlaybackToRemote(volume);
        keys.setActive(true);
        // for phones that change a volume instead of asking the session, and for a switch to silent
        controls = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (isInitialStickyBroadcast()) return;
                if (AudioManager.RINGER_MODE_CHANGED_ACTION.equals(intent.getAction())) {
                    int mode = intent.getIntExtra(AudioManager.EXTRA_RINGER_MODE, AudioManager.RINGER_MODE_NORMAL);
                    if (mode != AudioManager.RINGER_MODE_NORMAL) silence("silenced: phone switched to silent");
                } else {
                    // the alarm stream is heard as it is; a press that moved another one is applied here
                    int stream = intent.getIntExtra("android.media.EXTRA_VOLUME_STREAM_TYPE", -1);
                    int change = intent.getIntExtra("android.media.EXTRA_VOLUME_STREAM_VALUE", 0)
                        - intent.getIntExtra("android.media.EXTRA_PREV_VOLUME_STREAM_VALUE", 0);
                    long now = SystemClock.elapsedRealtime(); // one press can change several streams at once
                    if (stream != AudioManager.STREAM_ALARM && change != 0 && now - adjustedAt > 150) {
                        adjustedAt = now;
                        adjust(change);
                    }
                }
            }
        };
        IntentFilter filter = new IntentFilter("android.media.VOLUME_CHANGED_ACTION");
        filter.addAction(AudioManager.RINGER_MODE_CHANGED_ACTION);
        ContextCompat.registerReceiver(this, controls, filter, ContextCompat.RECEIVER_EXPORTED);
    }

    private void silence(String why) {
        if (!active) return;
        AdhanLog.add(this, why);
        end();
    }

    private void deafen() {
        if (keys != null) {
            keys.release();
            keys = null;
            volume = null;
        }
        if (controls != null) {
            unregisterReceiver(controls);
            controls = null;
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
        deafen();
        release();
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        active = false;
        deafen();
        release();
        super.onDestroy();
    }
}
