import { describe, it, expect, beforeEach, vi } from 'vitest';
import { t, currentLang, isRtl, dateLocale, applyLang } from '../src/lib/i18n.js';
import { setSetting } from '../src/lib/settings.js';

describe('i18n core', () => {
  beforeEach(() => { localStorage.clear(); vi.unstubAllGlobals(); });

  it('uses the phone language when it is supported', () => {
    vi.stubGlobal('navigator', { language: 'fr-FR' });
    expect(currentLang()).toBe('fr');
    vi.stubGlobal('navigator', { language: 'ar-MA' });
    expect(currentLang()).toBe('ar');
  });
  it('falls back to English for unsupported phone languages', () => {
    vi.stubGlobal('navigator', { language: 'sv-SE' });
    expect(currentLang()).toBe('en');
    vi.stubGlobal('navigator', { language: 'it-IT' });
    expect(currentLang()).toBe('it');
    vi.stubGlobal('navigator', { language: 'ur-PK' });
    expect(isRtl()).toBe(true);
  });
  it('an explicit choice wins over the phone language', () => {
    vi.stubGlobal('navigator', { language: 'fr-FR' });
    setSetting('lang', 'ar');
    expect(currentLang()).toBe('ar');
    expect(isRtl()).toBe(true);
  });
  it('arabic returns the key untouched and fills parameters', () => {
    setSetting('lang', 'ar');
    expect(t('الفجر')).toBe('الفجر');
    expect(t('{n} آية', { n: 7 })).toBe('7 آية');
  });
  it('missing translations fall back to the arabic key', () => {
    setSetting('lang', 'en');
    expect(t('نص لا ترجمة له')).toBe('نص لا ترجمة له');
  });
  it('sets document direction and language', () => {
    setSetting('lang', 'fr'); applyLang();
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('fr');
    setSetting('lang', 'ar'); applyLang();
    expect(document.documentElement.dir).toBe('rtl');
  });
  it('date locales', () => {
    setSetting('lang', 'en'); expect(dateLocale()).toBe('en');
    setSetting('lang', 'ar'); expect(dateLocale()).toBe('ar-u-nu-latn');
  });
});

import fs from 'node:fs';
import path from 'node:path';
import en from '../src/i18n/en.js';
import fr from '../src/i18n/fr.js';

function arabicKeys() {
  const out = new Set();
  const walk = (d) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) { if (f.name !== 'i18n') walk(p); continue; }
      if (!p.endsWith('.js') || p.endsWith(path.join('lib', 'i18n.js'))) continue;
      for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
        for (const m of line.matchAll(/'((?:[^'\\\n]|\\.)*[\u0600-\u06FF](?:[^'\\\n]|\\.)*)'/g)) {
          if (!m[1].startsWith('nwr[') && !m[1].startsWith('<') && m[1] !== 'ص') out.add(m[1].replace(/\\'/g, "'"));
        }
      }
    }
  };
  walk(path.resolve(__dirname, '../src'));
  return [...out];
}

describe('translation coverage', () => {
  const keys = arabicKeys();
  it('finds the source strings', () => expect(keys.length).toBeGreaterThan(200));
  it('English has every string', () => expect(keys.filter((k) => !en[k])).toEqual([]));
  it('French has every string', () => expect(keys.filter((k) => !fr[k])).toEqual([]));
  it('keeps {placeholders} in every translation', () => {
    for (const k of keys.filter((x) => /\{\w+\}/.test(x))) {
      const ph = k.match(/\{\w+\}/g).sort().join();
      expect(en[k].match(/\{\w+\}/g)?.sort().join(), k).toBe(ph);
      expect(fr[k].match(/\{\w+\}/g)?.sort().join(), k).toBe(ph);
    }
  });
});

describe('every added language is complete', () => {
  it.each(['it', 'es', 'de', 'tr', 'id', 'ur', 'ru', 'pt', 'bn', 'fa', 'ms', 'zh', 'sw', 'ha'])('%s has every string with its placeholders', async (lang) => {
    const dict = (await import(`../src/i18n/${lang}.js`)).default;
    expect(arabicKeys().filter((k) => !dict[k])).toEqual([]);
    for (const k of arabicKeys()) expect((dict[k].match(/\{\w+\}/g) || []).sort().join(), k).toBe((k.match(/\{\w+\}/g) || []).sort().join());
    expect(Object.values(dict).join()).not.toContain('حرام');
  });
});

describe('Persian keeps the Gregorian month names of its calendar grid', () => {
  it('does not switch to the solar months', () => {
    expect(new Intl.DateTimeFormat('fa-u-nu-latn-ca-gregory', { month: 'long' }).format(new Date(2026, 0, 15))).toBe('ژانویه');
  });
});

describe('language switch effects', () => {
  beforeEach(() => localStorage.clear());
  it('formats units, time and weather per language', async () => {
    const { formatTime, formatTemp } = await import('../src/lib/settings.js');
    const { formatDistance } = await import('../src/lib/geo.js');
    const { weatherText } = await import('../src/lib/weather.js');
    const { prayerName } = await import('../src/config.js');
    setSetting('timeFormat', '12'); setSetting('tempUnit', 'F');
    setSetting('lang', 'en');
    expect(formatTime('13:05')).toBe('1:05 PM');
    expect(formatTemp(0)).toBe('32°F');
    expect(formatDistance(2500)).toBe('2.5 km');
    expect(weatherText(0)).toBe('Clear');
    expect(prayerName('Maghrib')).toBe('Maghrib');
    setSetting('lang', 'fr');
    expect(weatherText(95)).toBe('Orage');
    expect(prayerName('Sunrise')).toBe('Lever du soleil');
    setSetting('lang', 'ar');
    expect(formatTime('13:05')).toBe('1:05 م');
    expect(weatherText(0)).toBe('صافٍ');
  });
  it('the settings screen offers the three languages and switching redraws it', async () => {
    const { mountSettings } = await import('../src/ui/settings.js');
    const { getSettings, setAdhan, appVersion } = await import('../src/lib/settings.js');
    const root = document.createElement('div');
    mountSettings(root, { getSettings, setSetting, setAdhan, onChange: async () => {}, notif: null, searchCity: async () => [], saveLocation() {}, useGps: async () => ({}), getLabel: () => '', version: appVersion() });
    const sel = root.querySelector('select[data-set=lang]');
    expect([...sel.options].map((o) => o.value)).toEqual(['auto', 'ar', 'en', 'fr', 'it', 'es', 'de', 'tr', 'id', 'ur', 'ru', 'pt', 'bn', 'fa', 'ms', 'zh', 'sw', 'ha']);
    sel.value = 'en';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 0));
    expect(root.textContent).toContain('App language');
    expect(root.textContent).toContain('Display and units');
  });
});
