package app.alrafeeq;

import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import androidx.core.content.ContextCompat;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Tells the web code whether Android lets this app show a full-screen alert, and opens the page where the user allows it.
@CapacitorPlugin(name = "AdhanScreen")
public class AdhanScreenPlugin extends Plugin {

    @PluginMethod
    public void status(PluginCall call) {
        boolean allowed = true;
        if (Build.VERSION.SDK_INT >= 34) {
            NotificationManager nm = getContext().getSystemService(NotificationManager.class);
            allowed = nm != null && nm.canUseFullScreenIntent();
        }
        JSObject res = new JSObject();
        res.put("allowed", allowed);
        call.resolve(res);
    }

    // The preview button: the same player and page as a real prayer time.
    @PluginMethod
    public void play(PluginCall call) {
        JSObject extra = new JSObject();
        extra.put("onSilent", true);
        extra.put("open", true);
        extra.put("stop", call.getString("stop", "■"));
        try {
            ContextCompat.startForegroundService(getContext(), new Intent(getContext(), AdhanService.class)
                .putExtra("extra", extra.toString()).putExtra("title", call.getString("title", "")));
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    // After the adhan: give up the lock screen, so the phone can switch its screen off again.
    @PluginMethod
    public void leave(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            getActivity().setShowWhenLocked(false);
            getActivity().setTurnScreenOn(false);
            KeyguardManager keyguard = getContext().getSystemService(KeyguardManager.class);
            if (keyguard != null && keyguard.isKeyguardLocked()) getActivity().moveTaskToBack(true);
            call.resolve();
        });
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        String pkg = getContext().getPackageName();
        Intent intent;
        if (Build.VERSION.SDK_INT >= 34) {
            intent = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + pkg));
        } else {
            intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg);
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("settings page unavailable");
        }
    }
}
