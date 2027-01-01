// Until 31 December 2026 the game had another name, and so had all that it keeps in the browser. This runs before anything is
// read: what still has the old name gets the new one. What has the new name already is newer, and is left alone.
import { problem } from './problems';

const OLD = 'emperor-';
const NEW = 'senate-';

function move(store: Storage, key: string, now: string) {
  const value = store.getItem(key);
  if (value === null || store.getItem(now) !== null) return;
  // A full browser has no room for both. So the old one goes first, and comes back when the new one does not fit.
  store.removeItem(key);
  try {
    store.setItem(now, value);
  } catch (error) {
    store.setItem(key, value);
    throw error;
  }
}
/** The saves, the settings and the last report. */
export function renameSaves(store: Storage) {
  const old = Array.from({ length: store.length }, (_, i) => store.key(i)!).filter((key) =>
    key.startsWith(OLD),
  );
  const taken = new Set<string>();
  // A town from a file lies in a set of its own, and a key points to it. Where a town stands already, the set would come without its
  // key, and the next cleaning would delete it. So that town goes aside, where the player finds it.
  for (const key of old.filter((one) => one.startsWith(`${OLD}place-`))) {
    const name = key.slice(`${OLD}place-`.length);
    if (['place-', 'save-'].every((start) => store.getItem(NEW + start + name) === null)) continue;
    const set = `${OLD}set-${store.getItem(key)}-`;
    move(store, set + name, `${NEW}aside-${name}-20261231-old`);
    for (const one of old) if (one === key || one.startsWith(set)) taken.add(one);
  }
  for (const key of old) if (!taken.has(key)) move(store, key, NEW + key.slice(OLD.length));
}
export function renameAll() {
  try {
    renameSaves(localStorage);
  } catch (error) {
    problem('storage', error);
  }
}

/** The database with the old name, or null if there is none. Looking for it must not make one. */
const openOld = (name: string) =>
  new Promise<IDBDatabase | null>((resolve) => {
    const request = indexedDB.open(name);
    request.onupgradeneeded = () => request.transaction!.abort();
    request.onsuccess = () => resolve(request.result);
    request.onerror = (e) => {
      e.preventDefault();
      resolve(null);
    };
    request.onblocked = () => resolve(null);
  });

/** Brings the pictures of the annals over, once. The old database goes only when all of them are safe in the new one. */
export async function bringPictures(to: IDBDatabase, store: string) {
  const name = OLD + to.name.slice(NEW.length);
  const old = await openOld(name);
  if (!old) return;
  try {
    if (old.objectStoreNames.contains(store)) {
      const rows = await new Promise<unknown[]>((resolve, reject) => {
        const all = old.transaction(store).objectStore(store).getAll();
        all.onsuccess = () => resolve(all.result);
        all.onerror = () => reject(all.error);
      });
      await new Promise<void>((resolve, reject) => {
        const move = to.transaction(store, 'readwrite');
        move.oncomplete = () => resolve();
        move.onabort = () => reject(move.error);
        const into = move.objectStore(store);
        for (const row of rows) {
          // A picture that was made under the new name is newer.
          const adding = into.add(row);
          adding.onerror = (e) => {
            if (adding.error?.name !== 'ConstraintError') return;
            e.preventDefault();
            e.stopPropagation();
          };
        }
      });
    }
    old.close();
    indexedDB.deleteDatabase(name);
  } catch (error) {
    old.close();
    problem('storage', error);
  }
}
