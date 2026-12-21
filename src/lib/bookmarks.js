// Bookmarked ayahs (by global number) and the last place read, kept on the device.
const KEY = 'rf:quran';

function read() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return { bookmarks: Array.isArray(v.bookmarks) ? v.bookmarks : [], lastRead: v.lastRead || null }; }
  catch { return { bookmarks: [], lastRead: null }; }
}
function write(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage unavailable */ } }

export const getBookmarks = () => read().bookmarks;
export const isBookmarked = (g) => read().bookmarks.includes(g);

export function toggleBookmark(g) {
  const v = read();
  const i = v.bookmarks.indexOf(g);
  if (i >= 0) v.bookmarks.splice(i, 1); else v.bookmarks.push(g);
  v.bookmarks.sort((a, b) => a - b);
  write(v);
  return i < 0;
}
export function clearBookmarks() { const v = read(); v.bookmarks = []; write(v); }

export const getLastRead = () => read().lastRead;
export function setLastRead(place) { const v = read(); v.lastRead = place; write(v); }
