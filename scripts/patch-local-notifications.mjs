// Patches the Capacitor local-notifications plugin for the adhan. Runs after every `npm install`
// (see package.json "postinstall"); safe to run twice.
//  1. a notification whose `extra.fullScreen` is true is posted as an alarm-style full-screen intent;
//  2. opening the app from it does not remove it, because its sound is the adhan itself;
//  3. a notification whose `extra.adhan` is true starts the app's own adhan player instead.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const DIR = 'node_modules/@capacitor/local-notifications/android/src/main/kotlin/com/capacitorjs/plugins/localnotifications';

const PATCHES = [
  {
    file: 'LocalNotificationManager.kt',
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
    file: 'LocalNotificationManager.kt',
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
  {
    file: 'TimedNotificationPublisher.kt',
    mark: 'Mishkat patch: the app plays the adhan',
    find: '        notificationManager.notify(id, notification)\n',
    put: `        // Mishkat patch: the app plays the adhan itself; the notification is only the fallback.
        val extra = notificationJson?.optJSONObject("extra")
        if (extra?.optBoolean("adhan", false) == true) {
            val service = Intent().setClassName(context.packageName, "app.alrafeeq.AdhanService")
                .putExtra("extra", extra.toString())
                .putExtra("title", notificationJson.optString("title"))
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(service)
                else context.startService(service)
                return
            } catch (e: Exception) {
                Logger.error(Logger.tags("LN"), "Could not start the adhan player", e)
            }
        }
        notificationManager.notify(id, notification)
`,
  },
  {
    file: 'TimedNotificationPublisher.kt',
    mark: 'Mishkat patch: log fired',
    find: '        if (extra?.optBoolean("adhan", false) == true) {\n',
    put: `        // Mishkat patch: log fired
        val viaPlayer = extra?.optBoolean("adhan", false) == true
        val channel = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) notification.channelId else null
        if (viaPlayer || channel?.startsWith("adhan") == true) adhanLog(context, "fired id=$id player=$viaPlayer")
        if (extra?.optBoolean("adhan", false) == true) {
`,
  },
  {
    file: 'TimedNotificationPublisher.kt',
    mark: 'Mishkat patch: log failure',
    find: '                Logger.error(Logger.tags("LN"), "Could not start the adhan player", e)\n',
    put: `                Logger.error(Logger.tags("LN"), "Could not start the adhan player", e)
                // Mishkat patch: log failure
                adhanLog(context, "start failed: \${e.javaClass.simpleName} \${e.message?.take(160)}")
`,
  },
  {
    file: 'TimedNotificationPublisher.kt',
    mark: 'Mishkat patch: log store',
    find: '    private fun rescheduleNotificationIfNeeded(',
    put: `    // Mishkat patch: log store (read by app.alrafeeq.AdhanLog)
    private fun adhanLog(context: Context, what: String) {
        val line = SimpleDateFormat("MM-dd HH:mm:ss", java.util.Locale.US).format(Date()) + " " + what
        val store = context.getSharedPreferences("adhan_log", Context.MODE_PRIVATE)
        val old = (store.getString("lines", "") ?: "").split("\\n").filter { it.isNotEmpty() }.take(11)
        store.edit().putString("lines", (listOf(line) + old).joinToString("\\n")).apply()
    }

    private fun rescheduleNotificationIfNeeded(`,
  },
];

if (!existsSync(DIR)) { console.log('local-notifications not installed, nothing to patch'); process.exit(0); }
for (const { file, mark, find, put } of PATCHES) {
  const path = `${DIR}/${file}`;
  if (!existsSync(path)) { console.error(`local-notifications changed: ${file} is gone`); process.exit(1); }
  let src = readFileSync(path, 'utf8');
  if (src.includes(mark)) continue;
  const crlf = src.includes('\r\n');
  if (crlf) src = src.replace(/\r\n/g, '\n');
  if (!src.includes(find)) { console.error(`local-notifications changed: no anchor for "${mark}"`); process.exit(1); }
  src = src.replace(find, () => put);
  writeFileSync(path, crlf ? src.replace(/\n/g, '\r\n') : src);
}
console.log('local-notifications patched');
