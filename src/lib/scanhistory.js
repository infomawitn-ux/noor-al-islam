// Last scanned products, kept on the device only.
const KEY = 'rf:scanhistory';
const MAX = 30;

function read() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage unavailable */ } };

export const getHistory = () => read();
export function addHistory(p, level) {
  const list = read().filter((x) => x.barcode !== p.barcode);
  list.unshift({ barcode: p.barcode, name: p.name, brand: p.brand || '', level: level || null });
  write(list.slice(0, MAX));
}
export const clearHistory = () => write([]);
