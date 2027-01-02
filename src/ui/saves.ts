// Reading and writing of the saves: who may write, and what happens when that does not work. Their names are in saveNames.ts,
// and where each of them lies in places.ts. Story and free play never write over each other.
// The same browser may show the game in two windows. Only one of them plays: see oneWindow.ts. And a window that finds a
// revision that it does not know leaves the save alone.
import { box } from '../blackbox/box';
import { FREE_MAPS } from '../data/maps';
import { farMaps, isMapHere } from '../data/maps/far';
import { hasScenario, scenarioOf } from '../data/scenarios';
import { namesFrom } from '../sim/names';
import { loadTown, readStamp, type SaveProblem, saveTown } from '../sim/save';
import type { Town } from '../sim/town';
import { FILE_NUMBER } from './annalPictures';
import { storage } from './game';
import { hasLocks, isAway } from './oneWindow';
import {
  asides,
  forgetTest,
  hiddenOn,
  hideTown,
  keepAside,
  keyOf,
  originsOf,
  putAside,
  putTowns,
  townsOn,
} from './places';
import { cardOf, cardOfTown, isPair, isSameEpisode, isSameTale } from './saveCard';
import {
  endSave,
  freeSave,
  furtherSave,
  hasTail,
  isAt,
  isJanuary,
  isMain,
  type JanuarySave,
  januaryOf,
  type MainSave,
  PLACES_OF_TOWNS,
  placeOf,
  plainName,
  type RankSave,
  rankOfSave,
  type SaveName,
  sagaSave,
  savesOf,
  townOf,
} from './saveNames';

export {
  endSave,
  freeSave,
  type MainSave,
  plainName,
  type SaveName,
  sagaSave,
  scenarioSave,
  startOf,
} from './saveNames';

/** The text that lies in this place. Null if there is none. */
const textAt = (name: SaveName) => storage.get(keyOf(storage, name));

/** The save of the town that was played last. "Continue" on the title opens it. */
const LAST = 'last-save';
/** The towns of free play, the last played one first. Without it they only stand in another order. */
const ORDER = 'last-order';
function lastOrder(): string[] {
  const order = storage.getJson<unknown>(ORDER);
  return Array.isArray(order) ? order.filter((name) => typeof name === 'string') : [];
}
export function playsNow(name: MainSave) {
  storage.set(LAST, name);
  const order = lastOrder();
  if (order[0] !== name) storage.set(ORDER, JSON.stringify([name, ...order.filter((one) => one !== name)]));
}
/** The towns that he sees on this map, the last played one first. */
export function freeTowns(mapKey: string): MainSave[] {
  const order = lastOrder();
  const place = (name: string) => (order.includes(name) ? order.indexOf(name) : order.length);
  return townsOn(storage, mapKey)
    .filter((name) => !hiddenOn(storage, name))
    .sort((a, b) => place(a) - place(b));
}
/** Out of the lists, and nothing of it is deleted. The note about it needs a little room, and in a full browser the order of the
 * towns gives it that. False if there is still none. */
export function removeTown(name: MainSave): boolean {
  if (hideTown(storage, name)) return true;
  storage.remove(ORDER);
  return hideTown(storage, name);
}
/** The numbers of the game that lies here: its own, and those that it had in the files from which it came. */
export function numbersOf(name: MainSave): string[] {
  const id = readStamp(saveThere(name))?.town;
  return id ? [id, ...originsOf(storage, id)] : [];
}
/** Does nothing lie here? If the browser refuses the read, nobody knows, and then this is no empty place. */
export function isEmptyAt(name: SaveName): boolean {
  const set = storage.look(`place-${townOf(name)}`);
  return set !== undefined && storage.look(set ? `set-${set}-${name}` : `save-${name}`) === null;
}
/** The same town at the same moment, whatever the number of its save is. */
const stateOf = (text: string) => text.slice(text.indexOf('"state":'));
/** Whether this save, another day of this game, or neither lies in this browser. A file may have more than the browser: a January or a first
 * day that is missing here. Then it is worth opening, although the town itself is the same. */
export function fileStatus(name: MainSave, text: string, file: readonly SaveText[] = []) {
  const hasAll = (place: MainSave) =>
    savesOf(place).every((one) => {
      const other = one === place ? text : file.find((save) => save.name === plainName(one))?.text;
      return !other || stateOf(textAt(one) ?? '') === stateOf(other);
    });
  if (!name.startsWith('free-')) {
    if (!saveThere(name)) return isEmptyAt(name) ? 'missing' : 'known';
    return hasAll(name) ? 'here' : 'known';
  }
  // A copy shares its founding day and, until someone plays it, its entire state. Only its number is different.
  const card = cardOf(text);
  let known = false;
  for (const one of townsOn(storage, plainName(name).slice('free-'.length))) {
    const there = cardOf(saveThere(one));
    const isIt = card?.game
      ? numbersOf(one).includes(card.game)
      : card?.start !== undefined && there?.start === card.start;
    if (stateOf(saveThere(one)) === stateOf(text) && (isIt || !card?.game)) {
      if (!hiddenOn(storage, one) && hasAll(one)) return 'here';
      known = true;
    } else if (isIt) known = true;
  }
  return known ? 'known' : 'missing';
}
/** Those that he removed. */
export const hiddenTowns = () =>
  FREE_MAPS.flatMap(({ key }) => townsOn(storage, key)).flatMap((name) => {
    const on = hiddenOn(storage, name);
    return on ? [{ name, ...on }] : [];
  });
/** The map of the town that was played last, if it lies outside Italy. */
export function lastFarMap() {
  const last = storage.get(LAST);
  return farMaps.find((key) => last && plainName(last as MainSave) === freeSave(key));
}
/** Every town that can go on, and every place without one. A land outside Italy counts from the moment at which he plays there. */
const allTowns = (): MainSave[] =>
  [
    ...PLACES_OF_TOWNS,
    ...farMaps.filter((key) => isMapHere(key) || key === lastFarMap()).map(freeSave),
  ].flatMap((name) => (name.startsWith('free-') ? freeTowns(name.slice('free-'.length)) : [name]));
/** Where a new town on this map goes. It never meets another one: the first has the name of the place, and each further one a
 * tail that nobody has. The tails stand in the order in which the towns came. */
export function newPlace(mapKey: string): MainSave {
  const first = freeSave(mapKey);
  // The browser may refuse the read. That is no empty place, and a further one is never wrong.
  const isEmpty = storage.look(`place-${first}`) === null && storage.look(`save-${first}`) === null;
  return isEmpty ? first : furtherSave(mapKey, newId());
}
export function lastSave(): MainSave {
  const all = allTowns();
  const last = all.find((name) => name === storage.get(LAST));
  return goesOnAt([last, ...all].find((name) => name && saveThere(name)) ?? 'game');
}

// ---------- the two towns of a saga ----------
/** The two places of this saga, his own first. Undefined for every other save. */
function pairOf(name: MainSave): [home: MainSave, away: MainSave] | undefined {
  const [, id] = /^scenario-saga-(.+?)(?:-away)?$/.exec(name) ?? [];
  return id ? [sagaSave(id), sagaSave(id, true)] : undefined;
}
/** The save of the other town that belongs to this one. Undefined if it has none, or if the two are from different lives. "open" is the town
 * of this name on the screen: its own save may be missing, when the browser has no room for it. */
export function partnerOf(name: MainSave, open?: Town): MainSave | undefined {
  const [home, away] = pairOf(name) ?? [];
  if (!home || !away) return undefined;
  const card = (one: MainSave) => (open && one === name ? cardOfTown(open, '') : cardOf(saveThere(one)));
  const [own, other] = [card(home), card(away)];
  return own && other && isPair(own, other) ? (name === home ? away : home) : undefined;
}
/** Where the saga of this save goes on: in the other town as long as the player is there. His own stands still until he comes home. An old
 * other town may still lie there from another life. Without his own town the other one is all that there is. */
export function goesOnAt(name: MainSave): MainSave {
  const [home, away] = pairOf(name) ?? [];
  if (!home || !away) return name;
  return partnerOf(home) || (!saveThere(home) && saveThere(away)) ? away : home;
}
/** The save of his own town, if he is in the other one now. */
export function homeThatWaits(name: MainSave): MainSave | undefined {
  const [home, away] = pairOf(name) ?? [];
  return home && away && goesOnAt(home) === away && partnerOf(away) ? home : undefined;
}
/** Is this his own town, while he is in the other one? Nobody may play it on then: the way home would not find it again. */
export function isLeft(town: Town): boolean {
  const name = mainSaveOf(town);
  const [home, away] = pairOf(name) ?? [];
  if (!away || name !== home || !town.state.freePlay?.saga?.parted) return false;
  const other = cardOf(saveThere(away));
  return !!other && isPair(cardOfTown(town, ''), other);
}
/** He goes on in his own town after all. The other one is put aside, and can be taken back from there. False if there is no room. */
export function leaveOther(home: Town): boolean {
  if (!isLeft(home)) return true;
  const [, away] = pairOf(mainSaveOf(home))!;
  if (!keepAside(storage, away, saveThere(away))) return false;
  storage.remove(keyOf(storage, away));
  return true;
}
export type Found = { town: Town } | { town: null; problem: SaveProblem | 'missing' };

/** What this window knows about the save of a town. */
interface Papers {
  /** The save in which it goes on. More than one town may lie at its place. */
  name?: MainSave;
  /** The same for all saves of one game. */
  id: string;
  revision: number;
  /** The text of the save that this town may write over. Empty if it has no place there. */
  replaces: string;
  /** Known only for text this window wrote from the town itself. */
  savedTick?: number;
  /** Notices that nobody saw yet when it was saved. */
  waiting: string[];
}
const papers = new WeakMap<Town, Papers>();
const NO_PAPERS: Papers = { id: '', revision: 0, replaces: '', waiting: [] };
const papersOf = (town: Town) => papers.get(town) ?? NO_PAPERS;
export const mainSaveOf = (town: Town): MainSave => papersOf(town).name ?? placeOf(town);
export const januarySaveOf = (town: Town): JanuarySave => januaryOf(mainSaveOf(town));
export const rankSaveOf = (town: Town): RankSave => rankOfSave(mainSaveOf(town));
/** The text in each place that opened in this window, or that it wrote. */
const opened = new Map<SaveName, string>();

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** The text of the save that lies there now. Empty if there is none. */
export const saveThere = (name: MainSave = 'game') => textAt(name) ?? '';
/** The same for every save of a town: its January, or the first day of its episode. */
export const textThere = (name: SaveName) => textAt(name) ?? '';

export function findSave(name: SaveName): Found {
  const start = performance.now();
  try {
    const found = readAt(name);
    if (found.town || found.problem !== 'missing') box.note('load', found.town ? 'ok' : found.problem);
    return found;
  } catch (error) {
    box.problem('load', error);
    return { town: null, problem: 'damaged' };
  } finally {
    box.slow('load', start);
  }
}
function readAt(name: SaveName): Found {
  const text = textAt(name);
  if (!text) return { town: null, problem: 'missing' };
  const found = loadTown(text, (error) => box.problem('load', error));
  if (!found.town) return found;
  if (!isAt(name, found.town)) return { town: null, problem: 'damaged' };
  opened.set(name, text);
  const { town: id, revision, waiting } = found.stamp;
  // A save from before the ids gets a new one, so nothing else counts as the same game.
  papers.set(found.town, {
    name: townOf(name),
    id: id || newId(),
    revision,
    waiting,
    replaces: isMain(name) ? text : '',
  });
  return found;
}
export const readSave = (name: SaveName) => findSave(name).town;
export interface WayBack {
  town: Town;
  /** The damaged text over which it would go. */
  over: string;
  /** The episode of a saga in which that month lies, and if it is one before the last. */
  episode?: string;
  isOlder: boolean;
}
/** The last 1 January of this town, if the town itself is damaged. Only of the same game and the same saga or story, and only an earlier
 * day: after he opened a town that was put aside, a later January may still be there. Where only an older episode is left, it says so. */
export function wayBack(name: MainSave): WayBack | null {
  const over = saveThere(name);
  const january = textAt(januaryOf(name)) ?? '';
  const [damaged, then] = [cardOf(over), cardOf(january)];
  if (!damaged?.game || !then) return null;
  // Without the name of its map only its place says on which land it stood. January must be at home there: see readSave().
  const last = { ...damaged, map: damaged.map || then.map };
  if (then.game !== last.game || then.revision > last.revision) return null;
  if (!isSameTale(last, then)) return null;
  const town = readSave(januaryOf(name));
  // What is damaged may be the story itself. Then the rules took it out of the town, and it is no way back into it.
  if (!town || town.state.freePlay?.saga?.book.id !== then.episode) return null;
  if (last.tick !== undefined && town.state.tick > last.tick) return null;
  const episode = then.episode && hasScenario(then.episode) ? scenarioOf(then.episode).name : undefined;
  return { town, over, ...(episode && { episode }), isOlder: !isSameEpisode(last, then) };
}

// ---------- which town may write ----------
/** The player chose this new game: it takes the place of the save that is there now. A new town of free play gets a place of its
 * own: see newPlace(). */
export function claimSave(town: Town, name = placeOf(town)) {
  // An older version of the game never sees a town with a tail, so it may not find its pictures either.
  const id = (hasTail(name) ? FILE_NUMBER : '') + newId();
  papers.set(town, { ...NO_PAPERS, name, id, replaces: saveThere(name) });
}
/** The town of January goes on in the place of the present one. */
export const passSave = (from: Town, to: Town) =>
  papers.set(to, { ...papersOf(from), waiting: papersOf(to).waiting });
/** This town goes on in its place, and the later one that lies there is put aside. False if there is no room for that, or if another
 * text lies there than the one that he saw. */
export function goOnHere(town: Town, over?: string): boolean {
  const name = mainSaveOf(town);
  const there = saveThere(name);
  if (over !== undefined && there !== over) return false;
  if (there && !keepAside(storage, name, there)) return false;
  const { revision } = readStamp(there) ?? NO_PAPERS;
  papers.set(town, {
    ...papersOf(town),
    revision: Math.max(revision, papersOf(town).revision),
    replaces: there,
    savedTick: undefined,
  });
  return true;
}
/** The town of this window goes aside, before another one comes on the screen. */
export const leaveAside = (town: Town, waiting: string[]) =>
  keepAside(storage, mainSaveOf(town), textOf(town, waiting));
/** Is this save of this game, whatever its moment? */
export const isOfGame = (save: Town, town: Town) =>
  !!papersOf(town).id && papersOf(save).id === papersOf(town).id;
/** Is this save an earlier moment of this town? */
export function isSameGame(save: Town, town: Town) {
  const [old, now] = [papersOf(save), papersOf(town)];
  return !!now.id && old.id === now.id && old.revision <= now.revision && save.state.tick <= town.state.tick;
}
/** The name of this game: the same for all its saves. Its pictures in annalPictures.ts carry it too. */
export const gameIdOf = (town: Town) => papersOf(town).id;
/** The names of all games that still have a save here. Undefined if one of the saves cannot be read: then nobody knows
 * whose pictures may go. */
export function savedGames(): string[] | undefined {
  const games: string[] = [];
  const keys = storage.list('');
  if (!keys) return undefined;
  for (const key of keys) {
    const aside = key.startsWith('aside-');
    if (!aside && !key.startsWith('save-') && !key.startsWith('set-')) continue;
    const text = storage.look(key);
    if (text === undefined) return undefined;
    const stamp = readStamp(text ?? '');
    // What lies aside may be half a text for ever.
    if (!stamp && !aside) return undefined;
    if (stamp?.town) games.push(stamp.town);
  }
  return games;
}
/** False if another window plays this town, or wrote the save after this one. */
export function ownsSave(town: Town) {
  if (isAway()) return false;
  const name = mainSaveOf(town);
  // An empty place belongs to a new town, never to an old window left open after Delete.
  return saveThere(name) === papersOf(town).replaces && !hiddenOn(storage, name) && !isLeft(town);
}
/** He removed or deleted this town in another window. Nothing is left here that could go on. */
export function isGone(town: Town) {
  const name = mainSaveOf(town);
  return !!papersOf(town).replaces && (isEmptyAt(name) || !!hiddenOn(storage, name));
}
/** Somebody else wrote here since then, or removed it. A window that only looks on is another thing: it can still take the town over. */
export const isOvertaken = (town: Town) =>
  saveThere(mainSaveOf(town)) !== papersOf(town).replaces || isGone(town);
/** The only place that decides if a save may be written or replaced. The two other saves belong to the game: only the
 * town that owns the game writes them, and never over a later moment of itself. */
function mayWrite(name: SaveName, town: Town) {
  // No town lies where another one belongs, whoever asked for it.
  if (!ownsSave(town) || townOf(name) !== mainSaveOf(town) || !isAt(name, town)) return false;
  if (isMain(name)) return name === mainSaveOf(town);
  const { story } = town.state;
  if (name.startsWith('end-') && !(story?.ended && name === endSave(story.episode))) return false;
  const there = readStamp(textAt(name) ?? '');
  const { id, revision } = papersOf(town);
  return there?.town !== id || there.revision <= revision;
}
export const waitingIn = (town: Town) => papersOf(town).waiting;

// ---------- writing ----------
const isRankSave = (name: SaveName) => name.startsWith('rank-');
/** The towns at their last rank are only for a picture. If the browser is full, they make room for the game itself. */
function setText(name: SaveName, text: string) {
  // What opened in this window, or came from it, needs no second look.
  if (opened.get(name) !== textAt(name) && !putAside(storage, name)) return false;
  const key = keyOf(storage, name);
  if (storage.set(key, text)) return true;
  if (isRankSave(name)) return false;
  forgetTest(storage);
  for (const town of FREE_MAPS.flatMap((map) => townsOn(storage, map.key))) {
    const rank = keyOf(storage, rankOfSave(town));
    if (loadTown(storage.get(rank) ?? '').town) storage.remove(rank);
  }
  return storage.set(key, text);
}
/** Why the last save of each name did not work. */
const problems = new Map<SaveName, 'elsewhere' | 'older' | 'stays' | 'failed'>();
/** The other window was asked for this town, and could not save it. */
export const staysThere = (name: MainSave) => problems.set(name, 'stays');
export const forgetProblems = () => problems.clear();
export const savingProblem = () => [...problems.values()][0];

/** The town of this moment, for a save that perhaps has no room before next month. */
export function textOf(town: Town, waiting: string[]) {
  const { id, revision } = papersOf(town);
  return saveTown(town, { town: id, revision, waiting });
}
/** True if it is saved now. "waiting" are the notices that nobody has seen yet, and "kept" is the text of an earlier day. */
export function writeSave(name: SaveName, town: Town, waiting: string[], kept?: string): boolean {
  const start = performance.now();
  let saved = false;
  try {
    if (!box.maySave(town)) return false;
    saved = writeAt(name, town, waiting, kept);
    return saved;
  } catch (error) {
    box.problem('save', error);
    problems.set(name, 'failed');
    return false;
  } finally {
    box.note('save', saved ? 'ok' : 'failed');
    box.slow('save', start);
  }
}
function writeAt(name: SaveName, town: Town, waiting: string[], kept?: string): boolean {
  problems.delete(name);
  if (!mayWrite(name, town)) {
    const main = mainSaveOf(town);
    const removed = (papersOf(town).replaces && !saveThere(main)) || hiddenOn(storage, main);
    problems.set(name, removed ? 'failed' : !hasLocks() || isAway() ? 'elsewhere' : 'older');
    return false;
  }
  const { id, revision, replaces, savedTick } = papersOf(town);
  // If replay also failed, the start of the month can be older than a manual save.
  if (isMain(name) && box.needsTrial(town) && savedTick !== undefined && savedTick > town.state.tick) {
    problems.set(name, 'failed');
    return false;
  }
  // A later tick always changes the text. In the same tick a player can still build or read a notice.
  if (
    isMain(name) &&
    (savedTick === undefined || savedTick === town.state.tick) &&
    replaces &&
    replaces === saveThere(name)
  )
    if (textOf(town, waiting) === replaces) return true;
  const next = isMain(name) ? revision + 1 : revision;
  const text = kept ?? saveTown(town, { town: id, revision: next, waiting });
  // January is the way back when something is wrong. It never gives its place to a town that would not open.
  // After recovery check the first replacement just as strictly as January. A failed trial
  // (including the original fault in the next fifty ticks) leaves the previous save intact.
  if (
    (isJanuary(name) || (isMain(name) && box.needsTrial(town))) &&
    !loadTown(text, (error) => box.problem('save', error)).town
  ) {
    problems.set(name, 'failed');
    return false;
  }
  // A paused player can build and save at the very tick we rolled back to. Passing that
  // tick again does not restore the work. Keep the saved version before replacing it.
  const rollback = box.rolledBackTo(town);
  if (isMain(name) && rollback !== undefined && savedTick !== undefined && rollback <= savedTick) {
    if (town.state.tick === savedTick || !keepAside(storage, name, replaces)) {
      problems.set(name, 'failed');
      return false;
    }
  }
  if (!setText(name, text)) {
    // Without this one only a picture is an older one.
    if (!isRankSave(name)) problems.set(name, 'failed');
    return false;
  }
  opened.set(name, text);
  if (isMain(name)) {
    box.saved(town);
    papers.set(town, {
      ...papersOf(town),
      revision: next,
      replaces: text,
      savedTick: kept === undefined ? town.state.tick : undefined,
    });
  }
  return true;
}

/** Gives a town that nobody plays now another name. An empty one gives the name of the place back. */
export function renameTown(name: MainSave, words: string): boolean {
  const town = readSave(name);
  const free = town?.state.freePlay;
  if (!town || !free) return false;
  const names = namesFrom(free.names?.family ?? '', words);
  if (names) free.names = names;
  else delete free.names;
  return writeSave(name, town, waitingIn(town));
}

// ---------- one town as a whole, for a file on the disk ----------
export interface SaveText {
  name: string;
  text: string;
}
/** All saves of a town for a file, without the tail of its name, also those that do not open. The town that is played comes from the memory: the browser may be full. */
export function wholeTown(name: MainSave, open?: { town: Town; waiting: string[] }): SaveText[] {
  return savesOf(name).flatMap((one) => {
    const text = open && one === name ? textOf(open.town, open.waiting) : textAt(one);
    const aside = asides(storage, one).map(({ key }) => ({ name: key, text: storage.get(key) ?? '' }));
    return [...(text ? [{ name: plainName(one), text }] : []), ...aside];
  });
}
/** The towns that he has. */
export const usedPlaces = () => allTowns().filter((name) => wholeTown(name).length > 0);
/** Puts a town from a file in this place, with a number of its own. Gives that number, or an empty text if it has no room. A copy
 * is another town from then on, so it does not remember from which one it came. */
export function openWhole(name: MainSave, saves: SaveText[], isCopy = false): string {
  return openTogether([{ name, saves }], isCopy)[0] ?? '';
}
/** The same for towns that belong together: all of them, or none. Gives their numbers in the same order. */
export function openTogether(towns: { name: MainSave; saves: SaveText[] }[], isCopy = false): string[] {
  const all = towns.map(({ name, saves }) => ({ place: name, saves, id: FILE_NUMBER + newId() }));
  return putTowns(storage, all, isCopy) ? all.map(({ id }) => id) : [];
}
/** The lamps and the best numbers. */
export const allMarks = () =>
  Object.fromEntries(
    ['plate-', 'best-'].flatMap((start) => storage.keys(start).map((key) => [key, storage.get(key) ?? ''])),
  );
/** Lamps that burned there burn here too. Of the best numbers only those that are missing come in. */
export function addMarks(marks: Record<string, string>) {
  for (const [key, text] of Object.entries(marks)) {
    let mark: unknown;
    try {
      mark = JSON.parse(text);
    } catch {
      continue;
    }
    if (key.startsWith('plate-') && Array.isArray(mark))
      writePlate(key.slice('plate-'.length), mark.map(Boolean));
    else if (key.startsWith('best-') && !storage.get(key) && mark && typeof mark === 'object')
      storage.set(key, text);
  }
}

// ---------- what stays after an episode ----------
/** Which lamps on the plate burn: first the main goal, then the small goals. An episode has it under its number, a scenario
 * under its name. */
export type Plate = boolean[];
export function readPlate(play: number | string): Plate | undefined {
  const plate = storage.getJson<Plate>(`plate-${play}`);
  return Array.isArray(plate) ? plate : undefined;
}
/** Of more roads: the plate of one that was won, or else of one that was played. */
export function plateOf(plays: (number | string)[]): Plate | undefined {
  const all = plays.map(readPlate).filter((plate) => !!plate);
  return all.find(([isWon]) => isWon) ?? all[0];
}
/** A lamp that burned once stays lit, also when you play the episode again. */
export function writePlate(play: number | string, now: Plate) {
  const old = readPlate(play);
  // A plate from a file may have fewer lamps than this one, or more.
  const lamps = Math.max(now.length, old?.length ?? 0);
  storage.set(
    `plate-${play}`,
    JSON.stringify(Array.from({ length: lamps }, (_, i) => !!now[i] || !!old?.[i])),
  );
}

/** The best numbers of this player, by their ids. */
export function readBest(play: number | string): Record<string, number> {
  const best = storage.getJson<Record<string, number>>(`best-${play}`) ?? {};
  return Object.fromEntries(Object.entries(best).filter(([, value]) => Number.isFinite(value)));
}
export function writeBest(
  play: number | string,
  numbers: { id: string; value: number; lessIsBetter: boolean }[],
) {
  const best = readBest(play);
  for (const { id, value, lessIsBetter } of numbers) {
    const old = best[id] ?? value;
    best[id] = lessIsBetter ? Math.min(old, value) : Math.max(old, value);
  }
  storage.set(`best-${play}`, JSON.stringify(best));
}
