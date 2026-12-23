package app.alrafeeq;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AdhanScreenPlugin.class);
        registerPlugin(AppUpdatePlugin.class);
        registerPlugin(AdhanQueuePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        showOverLockScreenIfFromAlert(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        showOverLockScreenIfFromAlert(intent);
    }

    // Only when the app was opened by one of its own prayer alerts: show over the lock screen and wake the screen.
    private void showOverLockScreenIfFromAlert(Intent intent) {
        if (intent != null && intent.hasExtra("LocalNotificationId")) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }
    }
}
