package app.alrafeeq;

import android.app.DownloadManager;
import android.content.Context;
import android.net.Uri;
import android.os.Environment;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Downloads the new APK with Android's own download manager (progress notification; tapping the finished
// notification opens the installer). Works even where the WebView cannot download files.
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {
    private static final String ALLOWED = "https://github.com/infomawitn-ux/noor-al-islam/";

    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !url.startsWith(ALLOWED)) {
            call.reject("url not allowed");
            return;
        }
        try {
            DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
            r.setTitle("Noor al-Islam");
            r.setDescription("Update");
            r.setMimeType("application/vnd.android.package-archive");
            r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "Noor-al-Islam.apk");
            DownloadManager dm = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
            dm.enqueue(r);
            call.resolve();
        } catch (Exception e) {
            call.reject("download failed: " + e.getMessage());
        }
    }
}
