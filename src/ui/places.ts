// Where the saves of a town lie. In the beginning that is "save-" and their name. A town that comes from a file gets a set of keys
// of its own, and only when all of them are there and open, one small key turns the place to that set. So a crash at any moment
// leaves the town of before or the new one, and never half of each. What lay there under "save-" is not touched.
import { box } from '../blackbox/box';
import { loadTown, readStamp } from '../sim/save';
import { cardOf, isOneGame } from './saveCard';
import {
  freeSave,
  hasTail,
  isAt,
  type MainSave,
  plainName,
  type SaveName,
  savesOf,
  townOf,
} from './saveNames';

/** The memory of the browser. A test brings its own. */
export interface Store {
  get(key: string): string | null;
  set(key: string, value: string): boolean;
  remove(key: string): void;
  keys(start: string): string[];
}
const SET = 'set-';
const PLACE = 'place-';

/** The key of this save now. */
export function keyOf(store: Store, name: SaveName) {
  const set = store.get(PLACE + townOf(name));
  return set ? `${SET}${set}-${name}` : `save-${name}`;
}

// ---------- many towns at one place ----------
/** All towns of free play on this map that have a save, the oldest first, also those that he removed. The keys are the list. */
export function townsOn(store: Store, mapKey: string): MainSave[] {
  const first = freeSave(mapKey);
  const further = ['save-', PLACE].flatMap((start) =>
    store.keys(`${start}${first}.`).map((key) => key.slice(start.length) as MainSave),
  );
  return [first, ...[...new Set(further)].sort()].filter((name) => store.get(keyOf(store, name)));
}
/** A small number for a text. */
function sumOf(text: string) {
  let sum = 0;
  for (let i = 0; i < text.length; i++) sum = (Math.imul(sum, 31) + text.charCodeAt(i)) | 0;
  return (sum >>> 0).toString(36);
}
const GONE = 'gone-';
/** He removed this town. Nothing of it is deleted: one small key hides it. An older version of the game may play it on, and then
 * its text is another one, and it is there again. */
export function hideTown(store: Store, name: MainSave, date = new Date()): boolean {
  const text = store.get(keyOf(store, name));
  return !!text && store.set(GONE + name, `${sumOf(text)} ${dayOf(date)}`);
}
export const showTown = (store: Store, name: MainSave) => store.remove(GONE + name);
/** The day on which he removed it, or nothing if it is there. */
export function hiddenOn(store: Store, name: MainSave): { month: number; day: number } | undefined {
  const [sum, day = ''] = store.get(GONE + name)?.split(' ') ?? [];
  if (!sum || sum !== sumOf(store.get(keyOf(store, name)) ?? '')) return undefined;
  return { month: Number(day.slice(4, 6)), day: Number(day.slice(6)) };
}
/** Deletes a town for good. Only one that he removed before, and never one with a name that an older version of the game knows.
 * The town itself goes last, so after a crash it is still in the list, and he can do it again. */
export function deleteTown(store: Store, name: MainSave): boolean {
  if (!hasTail(name) || !hiddenOn(store, name)) return false;
  const set = store.get(PLACE + name);
  for (const one of savesOf(name).reverse()) store.remove(keyOf(store, one));
  if (set) store.remove(FROM + set);
  store.remove(PLACE + name);
  store.remove(GONE + name);
  return true;
}

// ---------- room ----------
const TRIES = 'room-test';
/** Is there room for so many characters more? Only the browser knows, so it tries. */
export function hasRoom(store: Store, length: number): boolean {
  const fits = store.set(TRIES, 'x'.repeat(length));
  store.remove(TRIES);
  return fits;
}
/** A crash in that moment leaves the test behind, and then it takes the room itself. */
export const forgetTest = (store: Store) => store.remove(TRIES);

// ---------- where a town from a file came from ----------
/** A town from a file gets a new number. The one that it had there stays beside it, so that the same file does not bring the town
 * a second time after he played it on. */
const FROM = 'from-';
export function originsOf(store: Store, id: string): string[] {
  const all: string[] = [];
  for (let was = store.get(FROM + id); was && !all.includes(was); was = store.get(FROM + was)) all.push(was);
  return all;
}

// ---------- put aside ----------
const ASIDE = 'aside-';
/** 20261228 */
const dayOf = (date: Date) =>
  String(date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate());
export interface Aside {
  key: string;
  name: SaveName;
  /** The month, 1 to 12, and the day on which it was put aside. */
  month: number;
  day: number;
}
/** What was put aside, of all saves or of this one. */
export const asides = (store: Store, name?: SaveName): Aside[] =>
  store.keys(ASIDE).flatMap((key) => {
    const [, of, month, day] = /^aside-(.+)-\d{4}(\d\d)(\d\d)-\w+$/.exec(key) ?? [];
    return of && (!name || of === name)
      ? [{ key, name: of as SaveName, month: Number(month), day: Number(day) }]
      : [];
  });
/** Keeps this text of a save beside the others. False if there is no room for it. */
export function keepAside(store: Store, name: SaveName, text: string, date = new Date()): boolean {
  if (asides(store, name).some(({ key }) => store.get(key) === text)) return true;
  const key = `${ASIDE}${name}-${dayOf(date)}-${sumOf(text)}`;
  return store.set(key, text) && store.get(key) === text;
}
/** Imports and copies can fail before the player reaches Continue. Only record the result. */
export function readStoredTown(text: string) {
  const started = performance.now();
  const read = loadTown(text, (error) => box.problem('load', error));
  box.note('load', read.town ? 'ok' : read.problem);
  box.slow('load', started);
  return read;
}

/** A save that does not open now may open in a later version of the game. So nothing takes its place before a copy of it lies
 * aside, and that copy stays. False if there is no room for it. */
export function putAside(store: Store, name: SaveName): boolean {
  const text = store.get(keyOf(store, name));
  if (!text) return true;
  const { town } = readStoredTown(text);
  return (town && isAt(name, town)) || keepAside(store, name, text);
}

/** The town of this place and one that lies aside change places. January, the last rank and the ends of episodes stay as they
 * are. Both towns are there at every moment. False if there is no room: then all is as it was. */
export function exchange(store: Store, name: MainSave, key: string): boolean {
  const text = store.get(key);
  const there = store.get(keyOf(store, name));
  if (!text) return false;
  const { town } = readStoredTown(text);
  if (!town || !isAt(name, town)) return false;
  // The January beside it may carry a later count, and then the town could not write its next one.
  const counts = savesOf(name).map((one) => readStamp(store.get(keyOf(store, one)) ?? '')?.revision ?? 0);
  const save = JSON.parse(text);
  const goesIn = JSON.stringify({ ...save, revision: Math.max(save.revision ?? 0, ...counts) });
  const known = new Set(asides(store, name).map((one) => one.key));
  const isKept = !there || keepAside(store, name, there);
  if (isKept && store.set(keyOf(store, name), goesIn)) {
    store.remove(key);
    return true;
  }
  // A copy that serves nobody only takes room.
  for (const one of asides(store, name)) if (!known.has(one.key)) store.remove(one.key);
  return false;
}

/** Puts these saves in the place of a town. They get a new number, so that their later years and their pictures never mix with
 * those of the town from which the file was made. False if they do not open or have no room: then all is as it was. */
export const putTown = (
  store: Store,
  place: MainSave,
  saves: { name: string; text: string }[],
  id: string,
  isCopy = false,
) => putTowns(store, [{ place, saves, id }], isCopy);
/** The same for towns that belong together. Every set is written and read back before the first place turns to its own. */
export function putTowns(
  store: Store,
  towns: { place: MainSave; saves: { name: string; text: string }[]; id: string }[],
  isCopy = false,
): boolean {
  const before = towns.map(({ place }) => store.get(PLACE + place));
  const areThere = towns.every((town) => writeSet(store, town, isCopy));
  const turned = areThere ? towns.filter(({ place, id }) => store.set(PLACE + place, id)) : [];
  if (turned.length === towns.length) {
    for (const old of before) if (old) dropSet(store, old);
    return true;
  }
  towns.forEach(({ place, id }, i) => {
    if (turned.some((one) => one.id === id))
      if (before[i]) store.set(PLACE + place, before[i]);
      else store.remove(PLACE + place);
    dropSet(store, id);
  });
  return false;
}
/** Writes the set of one town beside what lies in its place. */
function writeSet(
  store: Store,
  { place, saves, id }: { place: MainSave; saves: { name: string; text: string }[]; id: string },
  isCopy: boolean,
): boolean {
  const list = savesOf(place).flatMap((name) => {
    // In a file no town has a tail, and here it may get one.
    const text = saves.find((one) => one.name === plainName(name))?.text;
    const read = text ? readStoredTown(text) : undefined;
    return text && read?.town && isAt(name, read.town) ? [{ name, text, card: cardOf(text)! }] : [];
  });
  if (list[0]?.name !== place) return false;
  const { card: first } = list[0];
  const was = first.game;
  const isThere = list.every((one) => {
    // January or the end of an episode may be of another game. They keep the number of that one.
    const text =
      one.name === place || isOneGame(first, one.card)
        ? JSON.stringify({ ...JSON.parse(one.text), town: id })
        : one.text;
    const key = `${SET}${id}-${one.name}`;
    return store.set(key, text) && store.get(key) === text && !!readStoredTown(text).town;
  });
  // The set of before goes at the end, so what does not open in it must be safe first.
  const isNoted = isThere && (isCopy || !was || store.set(FROM + id, was));
  return isNoted && savesOf(place).every((name) => putAside(store, name));
}
/** The saves in this file that do not come with its town: they do not open, or nothing proves that they are of the same game. */
export function notWith(place: MainSave, saves: { name: string; text: string }[]): SaveName[] {
  const textOf = (name: SaveName) => saves.find((one) => one.name === plainName(name))?.text;
  const first = cardOf(textOf(place) ?? '');
  return savesOf(place)
    .slice(1)
    .filter((name) => {
      const text = textOf(name);
      if (!text) return false;
      const { town } = readStoredTown(text);
      return !town || !isAt(name, town) || !first || !isOneGame(first, cardOf(text)!);
    });
}
function dropSet(store: Store, id: string) {
  store.remove(FROM + id);
  for (const key of store.keys(`${SET}${id}-`)) store.remove(key);
}
/** What an attempt left behind that never came to its end. Only for the window that has the lock: another one may be in the
 * middle of its work. */
export function cleanSets(store: Store) {
  // Read the places and their sets together. A failed first list must not orphan every set in a second one.
  const keys = store.keys('');
  const used = new Set(keys.filter((key) => key.startsWith(PLACE)).map((key) => store.get(key)));
  if (used.has(null) || used.has('')) return;
  for (const key of keys)
    if ((key.startsWith(SET) || key.startsWith(FROM)) && !used.has(key.split('-')[1])) store.remove(key);
}
