// The two ready-made downloads offered on the home screen: what is in each, and fetching what is missing.
export const PACKS = { basic: ['muyassar', 'shafii'], full: ['muyassar', 'shafii', 'hanafi', 'hanbali', 'maliki'] };

// api: src/lib/offline.js, plus translation() -> the chosen translation or null, and sura(key, n)
export async function packItems(kind, api) {
  const meaning = await api.translation().catch(() => null);
  const books = PACKS[kind].map((id) => ({ mb: api.SIZE_MB[id], has: () => api.hasTafsir(id), get: (p) => api.downloadTafsir(id, p) }));
  return meaning
    ? [{ mb: api.SIZE_MB.translation, has: () => api.hasTranslation(meaning.key), get: (p) => api.downloadTranslation(meaning.key, api.sura, p) }, ...books]
    : books;
}

export const packSize = (items) => items.reduce((sum, i) => sum + i.mb, 0);
export const hasPack = async (items) => (await Promise.all(items.map((i) => i.has()))).every(Boolean);

// progress counts megabytes, so a small book does not look like a big step
export async function downloadPack(items, onProgress) {
  const total = packSize(items);
  let done = 0;
  for (const item of items) {
    if (!(await item.has())) await item.get((p) => onProgress?.(Math.round(((done + (item.mb * p) / 100) / total) * 100)));
    done += item.mb;
    onProgress?.(Math.round((done / total) * 100));
  }
}
