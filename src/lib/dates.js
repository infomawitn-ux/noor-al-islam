export function formatGregorian(d) {
  return new Intl.DateTimeFormat('ar-u-nu-latn', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(d);
}

export function formatHijri(h) {
  return `${h.day} ${h.monthAr} ${h.year} هـ`;
}
