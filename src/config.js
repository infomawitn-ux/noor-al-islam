import { t } from './lib/i18n.js';
export const PRAYER_ORDER = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
export const PRAYER_NAMES_AR = {
  Fajr: 'الفجر',
  Sunrise: 'الشروق',
  Dhuhr: 'الظهر',
  Asr: 'العصر',
  Maghrib: 'المغرب',
  Isha: 'العشاء',
};
// Prayers that trigger an adhan (sunrise does not).
export const prayerName = (p) => t(PRAYER_NAMES_AR[p]);
export const ADHAN_PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
// Verified in Task 7.
export const LIVE_STREAM_URL = 'https://www.youtube.com/embed/live_stream?channel=UCos52azQNBgW63_9uDJoPDA';
