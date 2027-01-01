// Large texts and sound files kept on the phone (IndexedDB). localStorage holds only about 5 MB,
// and once it is full nothing else can be saved, so whole books do not belong there.
const NAME = 'mishkat';
const TABLE = 'kv';
const memory = new Map(); // where there is no IndexedDB (tests, very old web views)
let opening = null;

function database() {
  if (!globalThis.indexedDB) return Promise.resolve(null);
  opening ??= new Promise((resolve) => {
    const req = globalThis.indexedDB.open(NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(TABLE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
  return opening;
}

async function run(mode, work) {
  const db = await database();
  if (!db) return undefined;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(TABLE, mode);
    const req = work(tx.objectStore(TABLE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export async function storeGet(key) {
  return (await database()) ? run('readonly', (s) => s.get(key)) : memory.get(key);
}
export async function storeSet(key, value) {
  if (await database()) await run('readwrite', (s) => s.put(value, key));
  else memory.set(key, value);
}
export async function storeKeys(prefix) {
  const all = (await database()) ? await run('readonly', (s) => s.getAllKeys()) : [...memory.keys()];
  return all.filter((k) => String(k).startsWith(prefix));
}
export async function storeDelete(prefix) {
  const keys = await storeKeys(prefix);
  if (await database()) { for (const k of keys) await run('readwrite', (s) => s.delete(k)); } else keys.forEach((k) => memory.delete(k));
}
export const storeClear = () => storeDelete('');

// Versions up to 1.0.60 kept tafsirs and translations in localStorage: move them and free the room.
export async function moveLargeCache() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (!/^rf:(tafsir2:|qe:(?!list$))/.test(key)) continue;
      try {
        const old = JSON.parse(localStorage.getItem(key));
        if (key.startsWith('rf:tafsir2:')) await storeSet(`tafsir1:${key.slice('rf:tafsir2:'.length)}`, old.v);
        else await storeSet(key.slice(3), { at: 0, v: old.v });
        localStorage.removeItem(key);
      } catch { /* leave that one where it is */ }
    }
  } catch { /* storage unavailable */ }
}
