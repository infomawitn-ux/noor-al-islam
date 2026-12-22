// Adds full-screen (over the lock screen) support to the Capacitor local-notifications plugin:
// a notification whose `extra.fullScreen` is true is posted as an alarm-style full-screen intent.
// Runs after every `npm install` (see package.json "postinstall"); safe to run twice.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const FILE = 'node_modules/@capacitor/local-notifications/android/src/main/kotlin/com/capacitorjs/plugins/localnotifications/LocalNotificationManager.kt';
const MARK = 'Noor al-Islam patch';
const ANCHOR = '        mBuilder.setContentIntent(pendingIntent)\n';
const ADD = `        // ${MARK}: \`extra.fullScreen\` shows the app over the lock screen like an alarm.
        val extraJson = localNotification.extra as? org.json.JSONObject
        if (extraJson?.optBoolean("fullScreen", false) == true) {
            mBuilder.setFullScreenIntent(pendingIntent, true)
            mBuilder.setCategory(NotificationCompat.CATEGORY_ALARM)
            mBuilder.setPriority(NotificationCompat.PRIORITY_MAX)
        }
`;

if (!existsSync(FILE)) { console.log('local-notifications not installed, nothing to patch'); process.exit(0); }
let src = readFileSync(FILE, 'utf8');
const crlf = src.includes('\r\n');
if (crlf) src = src.replace(/\r\n/g, '\n');
if (src.includes(MARK)) { console.log('local-notifications already patched'); process.exit(0); }
if (!src.includes(ANCHOR)) { console.error('local-notifications changed: patch anchor not found'); process.exit(1); }
src = src.replace(ANCHOR, ANCHOR + ADD);
writeFileSync(FILE, crlf ? src.replace(/\n/g, '\r\n') : src);
console.log('local-notifications patched');
