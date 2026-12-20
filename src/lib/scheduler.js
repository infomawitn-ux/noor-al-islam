import { t } from './i18n.js';
import { ADHAN_PRAYERS, prayerName, PRAYER_ORDER } from '../config.js';
import { fetchDay, zonedDate } from './prayer.js';
import { getSettings } from './settings.js';
import { ensureAdhanPermissions } from './permissions.js';

export function buildSchedule(days, now, enabled = null) {
  const out = [];
  for (const { date, times, tz } of days) {
    const ymd = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
    for (const name of ADHAN_PRAYERS) {
      if (enabled && enabled[name] === false) continue;
      const m = /^(\d{1,2}):(\d{2})$/.exec(times?.[name] || '');
      if (!m) continue;
      const at = tz
        ? zonedDate(date.getFullYear(), date.getMonth() + 1, date.getDate(), 0, +m[1], +m[2], tz)
        : new Date(date.getFullYear(), date.getMonth(), date.getDate(), +m[1], +m[2]);
      if (at <= now) continue;
      out.push({ id: ymd * 10 + PRAYER_ORDER.indexOf(name), name, at });
    }
  }
  return out;
}

export async function scheduleAdhan(lat, lon, now = new Date()) {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  if (!(await ensureAdhanPermissions(LocalNotifications))) return 0;
  const days = [];
  for (let i = 0; i < 7; i++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    try { const r = await fetchDay(lat, lon, date); days.push({ date, times: r.times, tz: r.tz }); } catch { break; }
  }
  const items = buildSchedule(days, now, getSettings().adhan);
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications });
  if (!items.length) return 0;
  await LocalNotifications.createChannel({
    id: 'adhan-v2', name: t('الأذان'), importance: 5, visibility: 1, vibration: true, sound: 'adhan.ogg',
  }).catch(() => {});
  await LocalNotifications.schedule({
    notifications: items.map((it) => ({
      id: it.id,
      title: t('حان وقت صلاة {p}', { p: prayerName(it.name) }),
      body: t('حيّ على الصلاة'),
      channelId: 'adhan-v2',
      schedule: { at: it.at, allowWhileIdle: true },
    })),
  });
  return items.length;
}
