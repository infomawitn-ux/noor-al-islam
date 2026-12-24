package app.alrafeeq;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import com.capacitorjs.plugins.localnotifications.LocalNotification;
import com.capacitorjs.plugins.localnotifications.NotificationStorage;
import com.capacitorjs.plugins.localnotifications.TimedNotificationPublisher;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AdhanQueue")
public class AdhanQueuePlugin extends Plugin {

    // What the phone really has right now, for the "adhan check" screen.
    @PluginMethod
    public void status(PluginCall call) {
        Context c = getContext();
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        AudioManager audio = c.getSystemService(AudioManager.class);
        NotificationChannel channel = nm.getNotificationChannel("adhan-v4");
        JSObject r = new JSObject();
        r.put("notifications", nm.areNotificationsEnabled());
        r.put("exact", Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms());
        r.put("battery", c.getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(c.getPackageName()));
        r.put("fullScreen", Build.VERSION.SDK_INT < 34 || nm.canUseFullScreenIntent());
        r.put("channel", channel != null && channel.getImportance() >= NotificationManager.IMPORTANCE_DEFAULT && channel.getSound() != null);
        r.put("volume", audio.getStreamVolume(AudioManager.STREAM_NOTIFICATION));
        r.put("ringer", audio.getRingerMode() == AudioManager.RINGER_MODE_NORMAL);
        r.put("dnd", nm.getCurrentInterruptionFilter() > NotificationManager.INTERRUPTION_FILTER_ALL);

        // Of the alerts stored for the next day, how many still have an alarm behind them.
        NotificationStorage storage = new NotificationStorage(c);
        long now = System.currentTimeMillis();
        long next = 0;
        int expected = 0;
        int armed = 0;
        for (String key : storage.getSavedNotificationIds()) {
            LocalNotification n = storage.getSavedNotification(key);
            if (n == null || n.getId() == null || n.getSchedule() == null || n.getSchedule().getAt() == null) continue;
            long at = n.getSchedule().getAt().getTime();
            if (at <= now || at > now + 24L * 3600 * 1000) continue;
            expected++;
            PendingIntent pi = PendingIntent.getBroadcast(c, n.getId(), new Intent(c, TimedNotificationPublisher.class),
                PendingIntent.FLAG_NO_CREATE | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
            if (pi == null) continue;
            armed++;
            if (next == 0 || at < next) next = at;
        }
        r.put("expected", expected);
        r.put("armed", armed);
        r.put("nextAt", next);
        call.resolve(r);
    }

    @PluginMethod
    public void open(PluginCall call) {
        String what = call.getString("what", "");
        String pkg = getContext().getPackageName();
        Uri app = Uri.parse("package:" + pkg);
        Intent intent;
        if ("notifications".equals(what)) {
            intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg);
        } else if ("exact".equals(what) && Build.VERSION.SDK_INT >= 31) {
            intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, app);
        } else if ("fullScreen".equals(what) && Build.VERSION.SDK_INT >= 34) {
            intent = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, app);
        } else if ("sound".equals(what)) {
            intent = new Intent(Settings.ACTION_SOUND_SETTINGS);
        } else {
            intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app);
        }
        try {
            getActivity().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("could not open the settings", e);
        }
    }

    @PluginMethod
    public void set(PluginCall call) {
        try {
            AdhanRenew.save(getContext(), call.getData().toString());
            AdhanRenew.armNext(getContext());
            call.resolve();
        } catch (Exception e) {
            call.reject("could not save the adhan list", e);
        }
    }
}
