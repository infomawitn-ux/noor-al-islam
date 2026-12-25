import { t } from './i18n.js';
import { ADHAN_PRAYERS, prayerName, PRAYER_ORDER } from '../config.js';
import { fetchDay, localDay, zonedDate } from './prayer.js';
import { getSettings } from './settings.js';
import { ensureAdhanPermissions } from './permissions.js';
import { appNow, clockOffsetMs } from './clock.js';

const toMin = (hhmm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || ''); return m ? +m[1] * 60 + +m[2] : null; };

// True when the clock time of `at` falls inside the quiet window (it may wrap past midnight).
export function inQuiet(at, quiet) {
  if (!quiet?.on) return false;
  const from = toMin(quiet.from); const to = toMin(quiet.to);
  if (from == null || to == null || from === to) return false;
  const m = at.getHours() * 60 + at.getMinutes();
  return from < to ? m >= from && m < to : m >= from || m < to;
}

// opts: { alerts, pre, preBy, iqamaBy, quiet, suhoor, qiyam, imsak }
export function buildSchedule(days, now, enabled = null, opts = {}) {
  const alerts = opts.alerts || {};
  const pre = Number(opts.pre) || 0;
  const preBy = opts.preBy || {};
  const iqamaBy = opts.iqamaBy || {};
  const out = [];
  const at = (date, tz, hhmm) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
    if (!m) return null;
    return tz
      ? zonedDate(date.getFullYear(), date.getMonth() + 1, date.getDate(), 0, +m[1], +m[2], tz)
      : new Date(date.getFullYear(), date.getMonth(), date.getDate(), +m[1], +m[2]);
  };
  days.forEach(({ date, times, tz }, di) => {
    const ymd = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
    for (const name of [...ADHAN_PRAYERS, 'Sunrise']) {
      if (enabled && enabled[name] === false) continue;
      let mode = alerts[name] || (name === 'Sunrise' ? 'off' : 'adhan');
      if (mode === 'off') continue;
      if (name === 'Sunrise' && mode === 'adhan') mode = 'soft'; // sunrise never plays the adhan
      const when = at(date, tz, times?.[name]);
      if (!when || when <= now) continue;
      const quiet = inQuiet(when, opts.quiet) && !(opts.quiet.keepFajr && name === 'Fajr');
      if (quiet) mode = 'vibrate';
      const id = ymd * 10 + PRAYER_ORDER.indexOf(name);
      out.push({ id, name, at: when, mode, pre: false, screen: !!opts.screen && mode === 'adhan' && name !== 'Sunrise' });
      const preMin = preBy[name] === undefined || preBy[name] === '' ? pre : Number(preBy[name]) || 0;
      if (preMin > 0) {
        const preAt = new Date(when.getTime() - preMin * 60000);
        if (preAt > now) out.push({ id: 1000000000 + id, name, at: preAt, mode, pre: true, minutes: preMin });
      }
      const iq = Number(iqamaBy[name]) || 0;
      if (iq > 0 && name !== 'Sunrise') {
        const iqAt = new Date(when.getTime() + iq * 60000);
        out.push({ id: 2000000000 + id, name, at: iqAt, mode: quiet ? 'vibrate' : 'soft', iqama: true, minutes: iq });
      }
    }
    // Suhoor (imsak) before Fajr, and the last third of the night.
    const fajr = at(date, tz, times?.Fajr);
    if (opts.suhoor && fajr) {
      const imsakAt = new Date(fajr.getTime() - (Number(opts.imsak) || 10) * 60000);
      if (imsakAt > now) out.push({ id: ymd * 10 + 6, name: 'Imsak', at: imsakAt, mode: 'soft', night: true });
    }
    const next = days[di + 1];
    const mag = at(date, tz, times?.Maghrib);
    const nextFajr = next ? at(next.date, next.tz, next.times?.Fajr) : null;
    if (opts.qiyam && mag && nextFajr && nextFajr > mag) {
      const third = new Date(mag.getTime() + ((nextFajr - mag) * 2) / 3);
      if (third > now) out.push({ id: ymd * 10 + 7, name: 'Qiyam', at: third, mode: 'soft', night: true });
    }
  });
  return out;
}

// Android keeps a channel's sound and mute choices forever, so a new id starts clean.
export const ADHAN_CHANNEL = { id: 'adhan-v4', name: 'الأذان', importance: 5, sound: 'adhan.ogg' };
const OLD_CHANNELS = ['adhan', 'adhan-v2', 'adhan-v3'];

const CHANNELS = {
  adhan: ADHAN_CHANNEL,
  soft: { id: 'prayer-soft', name: 'تنبيه قصير', importance: 4 },
  vibrate: { id: 'prayer-vibrate', name: 'اهتزاز فقط', importance: 2 },
};
// A reminder before the prayer never plays the full adhan.
const channelFor = (it) => ((it.pre || it.iqama || it.night) && it.mode === 'adhan' ? CHANNELS.soft : CHANNELS[it.mode] || CHANNELS.adhan);

// How many days ahead alarms are set. The phone fires them even if the app is never opened again.
export const SCHEDULE_DAYS = 14;
// The list handed to Android, which keeps arming the coming days from it without the app being opened.
export const QUEUE_DAYS = 365;
// Samsung phones keep at most ~500 alarms per app.
export const MAX_ALARMS = 450;
// Fewer fetched days than this must never replace a longer schedule that is already set.
export const MIN_DAYS_TO_REPLACE = 3;

function textFor(it) {
  if (it.name === 'Imsak') return { title: t('حان وقت الإمساك'), body: t('الفجر بعد قليل') };
  if (it.name === 'Qiyam') return { title: t('الثلث الأخير من الليل'), body: t('وقت القيام والدعاء') };
  if (it.name === 'Sunrise') return { title: t('حان وقت الشروق'), body: t('انتهى وقت صلاة الفجر') };
  if (it.iqama) return { title: t('حانت إقامة صلاة {p}', { p: prayerName(it.name) }), body: t('حيّ على الصلاة') };
  if (it.pre) return { title: t('بعد {m} دقيقة: صلاة {p}', { m: it.minutes, p: prayerName(it.name) }), body: t('استعد للصلاة') };
  return { title: t('حان وقت صلاة {p}', { p: prayerName(it.name) }), body: t('حيّ على الصلاة') };
}

export function adhanExtra(prayer, screen) {
  return { adhan: true, prayer, screen: !!screen, fullScreen: !!screen, onSilent: getSettings().adhanOnSilent !== false, stop: t('إيقاف الأذان وإغلاق') };
}

async function saveQueue(days, notifications) {
  try {
    const { registerPlugin } = await import('@capacitor/core');
    await registerPlugin('AdhanQueue').set({
      days,
      notifications: notifications.map((n) => ({ ...n, schedule: { ...n.schedule, at: n.schedule.at.toISOString() } })),
    });
  } catch { /* not on Android: the alarms already set still work */ }
}

// The phone can drop set alarms (force stop, deep sleep, an update), so every start of the app sets them
// again. 'change' may ask for permissions; 'launch' stays quiet.
export function rearmReason({ force, moved, storedDay, day, armed }) {
  if (force || moved || storedDay !== day) return 'change';
  return armed ? null : 'launch';
}

export async function scheduleAdhan(lat, lon, now = appNow(), { prompt = true } = {}) {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  let exact = true;
  if (prompt) {
    if (!(await ensureAdhanPermissions(LocalNotifications))) return 0;
  } else {
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return 0;
    try { exact = (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted'; } catch { /* old Android */ }
  }
  const days = [];
  const st = getSettings();
  const span = [7, 14, 21].includes(Number(st.scheduleDays)) ? Number(st.scheduleDays) : SCHEDULE_DAYS;
  for (let i = 0; i < span; i++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    try { const r = await fetchDay(lat, lon, date); days.push({ date, times: r.times, tz: r.tz }); } catch { break; }
  }
  const build = (list) => buildSchedule(list, now, st.adhan, {
    alerts: st.alert, pre: st.preMinutes, preBy: st.preBy, iqamaBy: st.iqamaBy, quiet: st.quiet,
    suhoor: st.suhoorAlert, qiyam: st.qiyamAlert, imsak: st.imsakMinutes, screen: st.adhanScreen,
  }).sort((x, y) => x.at - y.at);
  const items = build(days).slice(0, MAX_ALARMS);
  const pending = await LocalNotifications.getPending();
  // Offline (or the service failing) must not shrink a good schedule down to one day or none.
  if (days.length < MIN_DAYS_TO_REPLACE && pending.notifications.length) return 0;
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications });
  if (!items.length) { await saveQueue(span, []); return 0; }
  for (const id of OLD_CHANNELS) await LocalNotifications.deleteChannel({ id }).catch(() => {});
  for (const c of Object.values(CHANNELS)) {
    await LocalNotifications.createChannel({ ...c, name: t(c.name), visibility: 1, vibration: true }).catch(() => {});
  }
  const toNotification = (it) => ({
      id: it.id,
      ...textFor(it),
      // the app's own player sounds the adhan (see AdhanService); this notification is its fallback
      ...(channelFor(it) === CHANNELS.adhan ? { extra: adhanExtra(it.name, it.screen) } : {}),
      channelId: channelFor(it).id,
      // asking for an exact alarm without the permission would open the phone's settings
      ...(exact ? {} : { isExactNotification: false }),
      // the phone fires by its own clock, which is the app's clock minus the correction
      schedule: { at: new Date(it.at.getTime() - clockOffsetMs()), allowWhileIdle: true },
  });
  await LocalNotifications.schedule({ notifications: items.map(toNotification) });
  // the rest of the year is worked out on the phone; opening the app refreshes it
  const later = [];
  for (let i = days.length; i < QUEUE_DAYS; i++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    try { const r = localDay(lat, lon, date, st); later.push({ date, times: r.times, tz: null }); } catch { break; }
  }
  await saveQueue(span, build([...days, ...later]).map(toNotification));
  return items.length;
}
