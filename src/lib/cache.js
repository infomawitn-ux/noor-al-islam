const PREFIX = 'rf:';

export function cacheSet(key, value, ttlMs) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ v: value, exp: Date.now() + ttlMs }));
  } catch { /* storage full or unavailable */ }
}

function read(key) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function cacheGet(key, now = Date.now()) {
  const e = read(key);
  return e && e.exp > now ? e.v : null;
}

export function cacheGetStale(key) {
  const e = read(key);
  return e ? e.v : null;
}
