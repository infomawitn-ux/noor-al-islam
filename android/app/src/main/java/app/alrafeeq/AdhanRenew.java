package app.alrafeeq;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.UserManager;
import android.util.AtomicFile;
import com.capacitorjs.plugins.localnotifications.LocalNotification;
import com.capacitorjs.plugins.localnotifications.LocalNotificationManager;
import com.capacitorjs.plugins.localnotifications.NotificationStorage;
import com.getcapacitor.CapConfig;
import com.getcapacitor.JSObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashSet;
import org.json.JSONArray;
import org.json.JSONObject;

// Keeps the adhan going without the app being opened: the app stores a year of alerts, and this
// arms the coming days from that list twice a day, after a restart and after an app update.
public class AdhanRenew extends BroadcastReceiver {

    private static final long DAY = 24L * 3600 * 1000;
    private static final int MAX_ALARMS = 450;

    private static AtomicFile file(Context context) {
        return new AtomicFile(new File(context.getFilesDir(), "adhan-queue.json"));
    }

    static void save(Context context, String json) throws IOException {
        AtomicFile f = file(context);
        FileOutputStream out = f.startWrite();
        try {
            out.write(json.getBytes(StandardCharsets.UTF_8));
            f.finishWrite(out);
        } catch (IOException e) {
            f.failWrite(out);
            throw e;
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        UserManager um = context.getSystemService(UserManager.class);
        if (um != null && !um.isUserUnlocked()) return;
        topUp(context);
        armNext(context);
    }

    static void topUp(Context context) {
        try {
            JSONObject queue = new JSONObject(new String(file(context).readFully(), StandardCharsets.UTF_8));
            JSONArray all = queue.getJSONArray("notifications");
            long now = System.currentTimeMillis();
            long limit = now + queue.optInt("days", 14) * DAY;
            NotificationStorage storage = new NotificationStorage(context);
            ArrayList<LocalNotification> due = new ArrayList<>();
            HashSet<String> stored = new HashSet<>(storage.getSavedNotificationIds());
            // the list is sorted by time
            for (int i = 0; i < all.length() && due.size() < MAX_ALARMS; i++) {
                LocalNotification n = LocalNotification.Companion.buildNotificationFromJSObject(
                    JSObject.fromJSONObject(all.getJSONObject(i)));
                Date at = n.getSchedule() == null ? null : n.getSchedule().getAt();
                if (at == null) continue;
                if (at.getTime() > limit) break;
                if (at.getTime() > now) due.add(n);
                else if (at.getTime() < now - 2 * DAY && stored.contains(String.valueOf(n.getId()))) storage.deleteNotification(String.valueOf(n.getId()));
            }
            if (due.isEmpty()) return;
            storage.appendNotifications(due);
            new LocalNotificationManager(storage, null, context, CapConfig.loadDefault(context)).schedule(null, due);
        } catch (Exception e) {
            // no list yet, or unreadable: the app writes a new one the next time it is opened
        }
    }

    static void armNext(Context context) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        PendingIntent next = PendingIntent.getBroadcast(context, 1, new Intent(context, AdhanRenew.class),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + DAY / 2, next);
    }
}
