package app.alrafeeq;

import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Downloads the new APK once with Android's own download manager, reports how far it is, and opens the
// installer when it is there. Asking again for the same version never starts a second download.
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {
    private static final String ALLOWED = "https://github.com/infomawitn-ux/noor-al-islam/";
    private static final String APK = "application/vnd.android.package-archive";

    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url");
        String version = call.getString("version", "");
        if (url == null || !url.startsWith(ALLOWED)) {
            call.reject("url not allowed");
            return;
        }
        try {
            DownloadManager dm = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
            SharedPreferences store = getContext().getSharedPreferences("app_update", Context.MODE_PRIVATE);
            long id = store.getLong("id", -1);
            if (id != -1 && version.equals(store.getString("version", ""))) {
                int status = 0;
                int percent = 0;
                try (Cursor c = dm.query(new DownloadManager.Query().setFilterById(id))) {
                    if (c != null && c.moveToFirst()) {
                        status = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                        long done = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                        long total = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                        if (total > 0) percent = (int) (done * 100 / total);
                    }
                }
                if (status == DownloadManager.STATUS_PENDING || status == DownloadManager.STATUS_RUNNING || status == DownloadManager.STATUS_PAUSED) {
                    reply(call, "running", percent);
                    return;
                }
                if (status == DownloadManager.STATUS_SUCCESSFUL) {
                    Uri file = dm.getUriForDownloadedFile(id);
                    if (file != null) {
                        getContext().startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(file, APK)
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK));
                        reply(call, "ready", 100);
                        return;
                    }
                }
                if (status == DownloadManager.STATUS_FAILED) {
                    dm.remove(id);
                    store.edit().clear().apply();
                    call.reject("download failed");
                    return;
                }
            }
            // an older version's file, or one the user deleted
            if (id != -1) dm.remove(id);
            DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
            r.setTitle("Mishkat");
            r.setDescription("Update");
            r.setMimeType(APK);
            r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "Noor-al-Islam.apk");
            store.edit().putLong("id", dm.enqueue(r)).putString("version", version).apply();
            reply(call, "started", 0);
        } catch (Exception e) {
            call.reject("download failed: " + e.getMessage());
        }
    }

    private static void reply(PluginCall call, String state, int percent) {
        JSObject res = new JSObject();
        res.put("state", state);
        res.put("percent", percent);
        call.resolve(res);
    }
}
