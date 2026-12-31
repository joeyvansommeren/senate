// The pictures of the annals. They lie in the database of the browser and not beside the saves: so a full storage of
// pictures can never take the place of a town. A browser that keeps nothing, for example in a private window, still
// has them until the page closes. Nothing here throws an error, and nothing leaves this computer.
import { bringPictures } from '../boot/oldName';
import { problem } from '../boot/problems';
import { PICTURES_KEPT } from '../data/annals';
import type { Frame } from '../view/snapshot';

export interface AnnalPicture {
  /** The name of the game, see gameIdOf() in saves.ts. */
  game: string;
  year: number;
  picture: Blob;
  /** The same, as large as a stamp. */
  small: Blob;
  /** What it shows, the rank of the town and its age. Pictures from before the frames have none of these. */
  frame?: Frame;
  rank?: number;
  tick?: number;
}

const DATABASE = 'senate-annals';
/** Towns that came from a file, and all further towns of a place, have a database of their own. An older version of the game does
 * not know them, and it throws away all pictures in the first one that belong to nobody it knows. */
const FROM_FILES = 'senate-annals-files';
const STORE = 'pictures';
/** With this begins the number of a town whose pictures lie in the second one. */
export const FILE_NUMBER = 'file';
const databaseOf = (game: string) => (game.startsWith(FILE_NUMBER) ? FROM_FILES : DATABASE);
/** All pictures of one game stand together. */
const rowsOf = (game: string) =>
  IDBKeyRange.bound([game, Number.NEGATIVE_INFINITY], [game, Number.POSITIVE_INFINITY]);

/** What the database did not take. */
const memory = new Map<string, AnnalPicture>();
const nameOf = (game: string, year: number) => `${game} ${year}`;

const opened = new Map<string, Promise<IDBDatabase | null>>();
/** Null if this browser has no database for us. */
function open(name: string) {
  const known = opened.get(name);
  if (known) return known;
  const now = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: ['game', 'year'] });
      request.onsuccess = () => {
        const { result } = request;
        // The browser may close it, or a newer version of the game may want it. The next question opens it again.
        const forget = () => {
          result.close();
          opened.delete(name);
        };
        result.onversionchange = forget;
        result.onclose = forget;
        void bringPictures(result, STORE).then(() => resolve(result));
      };
      request.onerror = () => {
        problem('storage', request.error);
        resolve(null);
      };
      request.onblocked = () => resolve(null);
    } catch (error) {
      problem('storage', error);
      resolve(null);
    }
  });
  opened.set(name, now);
  return now;
}

/** Does one thing with the database. Gives "failed" if that is not possible. */
async function ask<T>(
  name: string,
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | 'failed'> {
  const database = await open(name);
  if (!database) return 'failed';
  return new Promise((resolve) => {
    let transaction: IDBTransaction | undefined;
    try {
      transaction = database.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      // Only the end of the whole transaction says that a picture is really there.
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => {
        problem('storage', transaction?.error);
        resolve('failed');
      };
      // All of it or nothing: what was deleted for a picture that did not come stays.
      transaction.onerror = (e) => {
        e.preventDefault();
        transaction?.abort();
      };
    } catch (error) {
      problem('storage', error);
      try {
        transaction?.abort();
      } catch {
        // It never began, or is over already.
      }
      resolve('failed');
    }
  });
}

/** Pictures that are too many. The first year always stays, and then the last ones. */
export function surplusOf(years: number[]): number[] {
  const [, ...rest] = [...years].sort((a, b) => a - b);
  return rest.slice(0, Math.max(0, rest.length - (PICTURES_KEPT - 1)));
}

/** Keeps a picture. It takes the place of an older one of the same year: after "Back to 1 January" that year came again.
 * An old picture goes only in the same step in which the new one is safe. */
export async function keepPicture(one: AnnalPicture) {
  const { game, year } = one;
  const years = [...new Set([...(await yearsOf(game)), year])].sort((a, b) => a - b);
  const surplus = surplusOf(years);
  const putInPlaceOf = (old: number[]) =>
    ask(databaseOf(game), 'readwrite', (store) => {
      for (const gone of old) if (gone !== year) store.delete([game, gone]);
      return store.put(one);
    });
  let done = await putInPlaceOf(surplus);
  // No room: it takes the place of the oldest picture but the first.
  const oldest = years.slice(1).find((other) => other !== year && !surplus.includes(other));
  if (done === 'failed' && oldest !== undefined) done = await putInPlaceOf([...surplus, oldest]);
  if (done !== 'failed') {
    memory.delete(nameOf(game, year));
    return;
  }
  memory.set(nameOf(game, year), one);
  const inMemory = [...memory.values()].filter((other) => other.game === game);
  for (const gone of surplusOf(inMemory.map((other) => other.year))) memory.delete(nameOf(game, gone));
}
async function drop(game: string, year: number) {
  memory.delete(nameOf(game, year));
  await ask(databaseOf(game), 'readwrite', (store) => store.delete([game, year]));
}

/** The years with a picture in the database: those that are still there tomorrow. */
export const keptYears = (game: string) => yearsOf(game);
async function yearsOf(game: string): Promise<number[]> {
  const keys = await ask(databaseOf(game), 'readonly', (store) => store.getAllKeys(rowsOf(game)));
  return keys === 'failed' ? [] : (keys as [string, number][]).map(([, year]) => year);
}

/** All pictures of a game. */
export const picturesOf = async (game: string) => (await readPictures(game)).pictures;
/** The same, and if the database gave an answer: no pictures and no answer are not the same. */
export async function readPictures(game: string): Promise<{ pictures: AnnalPicture[]; isWhole: boolean }> {
  const found = await ask<AnnalPicture[]>(databaseOf(game), 'readonly', (store) =>
    store.getAll(rowsOf(game)),
  );
  const kept =
    found === 'failed' ? [] : found.filter((one) => one.picture instanceof Blob && one.small instanceof Blob);
  const others = [...memory.values()].filter((one) => one.game === game);
  // What is in the memory is newer.
  const pictures = [...kept.filter(({ year }) => !others.some((one) => one.year === year)), ...others];
  return { pictures, isWhole: found !== 'failed' && kept.length === found.length };
}

/** Forgets the pictures of games that have no save any more. */
export async function dropOthers(games: string[]) {
  for (const name of [DATABASE, FROM_FILES]) {
    const keys = await ask(name, 'readonly', (store) => store.getAllKeys());
    if (keys === 'failed') continue;
    for (const [game, year] of keys as [string, number][]) if (!games.includes(game)) await drop(game, year);
  }
}
