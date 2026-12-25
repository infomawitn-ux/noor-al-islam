// Patches the Capacitor local-notifications plugin for the adhan. Runs after every `npm install`
// (see package.json "postinstall"); safe to run twice.
//  1. a notification whose `extra.fullScreen` is true is posted as an alarm-style full-screen intent;
//  2. opening the app from it does not remove it, because its sound is the adhan itself.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const FILE = 'node_modules/@capacitor/local-notifications/android/src/main/kotlin/com/capacitorjs/plugins/localnotifications/LocalNotificationManager.kt';

const PATCHES = [
  {
    mark: 'Noor al-Islam patch',
    find: '        mBuilder.setContentIntent(pendingIntent)\n',
    put: `        mBuilder.setContentIntent(pendingIntent)
        // Noor al-Islam patch: \`extra.fullScreen\` shows the app over the lock screen like an alarm.
        val extraJson = localNotification.extra as? org.json.JSONObject
        if (extraJson?.optBoolean("fullScreen", false) == true) {
            mBuilder.setFullScreenIntent(pendingIntent, true)
            mBuilder.setCategory(NotificationCompat.CATEGORY_ALARM)
            mBuilder.setPriority(NotificationCompat.PRIORITY_MAX)
        }
`,
  },
  {
    mark: 'Mishkat patch: keep the adhan sounding',
    find: '        dismissVisibleNotification(notificationId)\n\n        dataJson.put("actionId", menuAction)\n',
    put: `        // Mishkat patch: keep the adhan sounding. The full-screen launch arrives here like a tap,
        // and removing the notification would cut its sound. A real tap still auto-cancels it.
        val opened = data.getStringExtra(NOTIFICATION_OBJ_INTENT_KEY)
        val fullScreen = try {
            opened != null && JSONObject(opened).optJSONObject("extra")?.optBoolean("fullScreen", false) == true
        } catch (e: JSONException) {
            false
        }
        if (!fullScreen) dismissVisibleNotification(notificationId)

        dataJson.put("actionId", menuAction)
`,
  },
];

if (!existsSync(FILE)) { console.log('local-notifications not installed, nothing to patch'); process.exit(0); }
let src = readFileSync(FILE, 'utf8');
const crlf = src.includes('\r\n');
if (crlf) src = src.replace(/\r\n/g, '\n');
for (const { mark, find, put } of PATCHES) {
  if (src.includes(mark)) continue;
  if (!src.includes(find)) { console.error(`local-notifications changed: no anchor for "${mark}"`); process.exit(1); }
  src = src.replace(find, () => put);
}
writeFileSync(FILE, crlf ? src.replace(/\n/g, '\r\n') : src);
console.log('local-notifications patched');
