package app.alrafeeq;

import android.content.Context;
import android.content.SharedPreferences;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

// What happened at the last prayer times, shown on the check screen. The same store is written by
// the patched notification receiver (see scripts/patch-local-notifications.mjs).
final class AdhanLog {

    private static final int KEEP = 12;

    static void add(Context context, String what) {
        String line = new SimpleDateFormat("MM-dd HH:mm:ss", Locale.US).format(new Date()) + " " + what;
        SharedPreferences store = context.getSharedPreferences("adhan_log", Context.MODE_PRIVATE);
        String[] old = store.getString("lines", "").split("\n");
        StringBuilder all = new StringBuilder(line);
        for (int i = 0; i < old.length && i < KEEP - 1; i++) if (!old[i].isEmpty()) all.append('\n').append(old[i]);
        store.edit().putString("lines", all.toString()).apply();
    }

    static String read(Context context) {
        return context.getSharedPreferences("adhan_log", Context.MODE_PRIVATE).getString("lines", "");
    }
}
