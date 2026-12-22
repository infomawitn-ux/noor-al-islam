import { t } from './i18n.js';
import { ADHAN_PRAYERS, prayerName, PRAYER_ORDER } from '../config.js';
import { fetchDay, zonedDate } from './prayer.js';
import { getSettings } from './settings.js';
import { ensureAdhanPermissions } from './permissions.js';
import { appNow, clockOffsetMs } from './clock.js';

export function buildSchedule(days, now, enabled = null, opts = {}) {
  const alerts = opts.alerts || {};
  const pre = Number(opts.pre) || 0;
  const out = [];
  for (const { date, times, tz } of days) {
    const ymd = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
    for (const name of ADHAN_PRAYERS) {
      if (enabled && enabled[name] === false) continue;
      const mode = alerts[name] || 'adhan';
      if (mode === 'off') continue;
      const m = /^(\d{1,2}):(\d{2})$/.exec(times?.[name] || '');
      if (!m) continue;
      const at = tz
        ? zonedDate(date.getFullYear(), date.getMonth() + 1, date.getDate(), 0, +m[1], +m[2], tz)
        : new Date(date.getFullYear(), date.getMonth(), date.getDate(), +m[1], +m[2]);
      if (at <= now) continue;
      const id = ymd * 10 + PRAYER_ORDER.indexOf(name);
      out.push({ id, name, at, mode, pre: false });
      if (pre > 0) {
        const preAt = new Date(at.getTime() - pre * 60000);
        if (preAt > now) out.push({ id: 1000000000 + id, name, at: preAt, mode, pre: true, minutes: pre });
      }
    }
  }
  return out;
}

// Android keeps a channel's sound and mute choices forever, so a new id starts clean.
export const ADHAN_CHANNEL = { id: 'adhan-v3', name: 'الأذان', importance: 5, sound: 'adhan.ogg' };
const OLD_CHANNELS = ['adhan', 'adhan-v2'];

const CHANNELS = {
  adhan: ADHAN_CHANNEL,
  soft: { id: 'prayer-soft', name: 'تنبيه قصير', importance: 4 },
  vibrate: { id: 'prayer-vibrate', name: 'اهتزاز فقط', importance: 2 },
};
// A reminder before the prayer never plays the full adhan.
const channelFor = (it) => (it.pre && it.mode === 'adhan' ? CHANNELS.soft : CHANNELS[it.mode] || CHANNELS.adhan);

// How many days ahead alarms are set. The phone fires them even if the app is never opened again.
export const SCHEDULE_DAYS = 14;
// Fewer fetched days than this must never replace a longer schedule that is already set.
export const MIN_DAYS_TO_REPLACE = 3;

export async function scheduleAdhan(lat, lon, now = appNow()) {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  if (!(await ensureAdhanPermissions(LocalNotifications))) return 0;
  const days = [];
  for (let i = 0; i < SCHEDULE_DAYS; i++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    try { const r = await fetchDay(lat, lon, date); days.push({ date, times: r.times, tz: r.tz }); } catch { break; }
  }
  const st = getSettings();
  const items = buildSchedule(days, now, st.adhan, { alerts: st.alert, pre: st.preMinutes });
  const pending = await LocalNotifications.getPending();
  // Offline (or the service failing) must not shrink a good schedule down to one day or none.
  if (days.length < MIN_DAYS_TO_REPLACE && pending.notifications.length) return 0;
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications });
  if (!items.length) return 0;
  for (const id of OLD_CHANNELS) await LocalNotifications.deleteChannel({ id }).catch(() => {});
  for (const c of Object.values(CHANNELS)) {
    await LocalNotifications.createChannel({ ...c, name: t(c.name), visibility: 1, vibration: true }).catch(() => {});
  }
  await LocalNotifications.schedule({
    notifications: items.map((it) => ({
      id: it.id,
      title: it.pre ? t('بعد {m} دقيقة: صلاة {p}', { m: it.minutes, p: prayerName(it.name) }) : t('حان وقت صلاة {p}', { p: prayerName(it.name) }),
      body: it.pre ? t('استعد للصلاة') : t('حيّ على الصلاة'),
      channelId: channelFor(it).id,
      // the phone fires by its own clock, which is the app's clock minus the correction
      schedule: { at: new Date(it.at.getTime() - clockOffsetMs()), allowWhileIdle: true },
    })),
  });
  return items.length;
}
