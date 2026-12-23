// "Open now" from OpenStreetMap opening_hours, plus the search for the duty pharmacy.
// Only the common forms are read; anything else is 'unknown' rather than a guess. Public holidays are not known.
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const DAY = '(?:Su|Mo|Tu|We|Th|Fr|Sa|PH)';
const RULE = new RegExp(`^(${DAY}(?:-${DAY})?(?:\\s*,\\s*${DAY}(?:-${DAY})?)*)?\\s*(.*)$`);

function daysOf(sel) {
  if (!sel) return [0, 1, 2, 3, 4, 5, 6];
  const out = [];
  for (const part of sel.split(',')) {
    const [a, b] = part.trim().split('-');
    if (a === 'PH') continue;
    const from = DAYS.indexOf(a);
    const to = b ? DAYS.indexOf(b) : from;
    if (to < 0) return null;
    for (let d = from; ; d = (d + 1) % 7) { out.push(d); if (d === to) break; }
  }
  return out;
}

function rangesOf(text) {
  if (/^(off|closed)$/i.test(text)) return [];
  const out = [];
  for (const r of text.split(',')) {
    const m = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/.exec(r.trim());
    if (!m) return null;
    const from = +m[1] * 60 + +m[2];
    let to = +m[3] * 60 + +m[4];
    if (to <= from) to += 1440;
    out.push([from, to]);
  }
  return out;
}

// -> seven lists of [from, to] minutes (Sunday first), or null when the text is not understood.
function week(value) {
  const text = String(value || '').trim();
  if (!text) return null;
  if (text === '24/7') return DAYS.map(() => [[0, 1440]]);
  const days = DAYS.map(() => []);
  for (const rule of text.split(';')) {
    // ", Sa 09:00-12:00" after a time adds to the week; "Mo, We" is a list of days
    const parts = rule.split(new RegExp(`(?<=\\d|off|closed)\\s*,\\s*(?=${DAY}\\b)`));
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i].trim();
      if (!part) continue;
      const [, sel, rest] = RULE.exec(part);
      const list = daysOf(sel);
      const ranges = rangesOf(rest.trim());
      if (!list || !ranges) return null;
      for (const d of list) days[d] = i ? [...days[d], ...ranges] : ranges;
    }
  }
  return days;
}

export function openState(value, now = new Date()) {
  const w = week(value);
  if (!w) return 'unknown';
  const d = now.getDay();
  const m = now.getHours() * 60 + now.getMinutes();
  const open = w[d].some(([a, b]) => m >= a && m < b) || w[(d + 6) % 7].some(([, b]) => m + 1440 < b);
  return open ? 'open' : 'closed';
}

export function alwaysOpen(value) {
  return !!week(value)?.every((r) => r.some(([a, b]) => a === 0 && b >= 1440));
}

// Country code -> [language, words for "duty pharmacy"].
const DUTY = {
  IT: ['it', 'farmacia di turno'], FR: ['fr', 'pharmacie de garde'], BE: ['fr', 'pharmacie de garde'], CH: ['de', 'Notfallapotheke'],
  DE: ['de', 'Notdienst Apotheke'], AT: ['de', 'Apotheken Notdienst'], ES: ['es', 'farmacia de guardia'], PT: ['pt', 'farmácia de serviço'],
  BR: ['pt', 'farmácia de plantão'], TR: ['tr', 'nöbetçi eczane'], NL: ['nl', 'dienstapotheek'],
  MA: ['fr', 'pharmacie de garde'], TN: ['fr', 'pharmacie de garde'], DZ: ['fr', 'pharmacie de garde'], SN: ['fr', 'pharmacie de garde'],
  // the Arabic words are search terms, not interface text, hence the escapes ("duty pharmacy")
  ...Object.fromEntries(['EG', 'SA', 'JO', 'IQ', 'KW', 'QA', 'AE', 'OM', 'BH', 'LB', 'SY', 'PS', 'LY', 'SD', 'YE'].map((c) => [c, ['ar', '\u0635\u064a\u062f\u0644\u064a\u0629 \u0645\u0646\u0627\u0648\u0628\u0629']])),
};

export function dutySearch(code, city) {
  const [lang, words] = DUTY[String(code || '').toUpperCase()] || ['en', 'duty pharmacy'];
  const query = `${words} ${city || ''}`.trim();
  return { lang, query, url: `https://www.google.com/search?q=${encodeURIComponent(query)}` };
}
