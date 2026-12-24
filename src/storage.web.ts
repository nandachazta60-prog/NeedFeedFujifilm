// Penyimpanan browser: IndexedDB, dengan salinan di memori agar tetap jalan bila diblokir.
const mem = new Map<string, string>();
let db: IDBDatabase | null = null;

const run = (mode: IDBTransactionMode, fn: (s: IDBObjectStore) => void) =>
  new Promise<void>((resolve, reject) => {
    if (!db) return resolve();
    const tx = db.transaction('kv', mode);
    fn(tx.objectStore('kv'));
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(new Error('Penyimpanan browser penuh'));
  });

export async function init() {
  try {
    db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('selaras', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('kv');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    await run('readonly', (s) => {
      const cursor = s.openCursor();
      cursor.onsuccess = () => {
        const c = cursor.result;
        if (c) { mem.set(String(c.key), c.value); c.continue(); }
      };
    });
  } catch { db = null; }
}
export async function put(name: string, value: string) {
  mem.set(name, value);
  await run('readwrite', (s) => s.put(value, name));
}
export async function read(name: string) {
  const v = mem.get(name);
  if (v === undefined) throw new Error('Foto tidak ditemukan');
  return v;
}
export const uri = (name: string) => `data:image/jpeg;base64,${mem.get(name) ?? ''}`;
export async function remove(name: string) {
  mem.delete(name);
  await run('readwrite', (s) => s.delete(name));
}
export const loadState = async () => mem.get('feed.json') ?? null;
export const saveState = (json: string) => put('feed.json', json);
