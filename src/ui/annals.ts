// The annals: each June the browser takes one picture of the town, and the ledger shows the years as a book. The line and
// the numbers come on the first of January. They belong to the town, see src/sim/annals.ts.

import { LATE_PICTURE, PICTURE_MONTH } from '../data/annals';
import { LOAD } from '../data/goods';
import { ANNALS, familyYear, number } from '../data/text';
import { annalDate, annalWords } from '../sim/annals';
import { today } from '../sim/calendar';
import { countPeople } from '../sim/homes';
import { rankOf } from '../sim/rank';
import type { Town } from '../sim/town';
import type { AnnalYear } from '../sim/types';
import { rectOfTown } from '../view/buildings';
import { groundAt, project } from '../view/camera';
import { placeOfStone } from '../view/scenery';
import {
  beginSnapshot,
  canSnapshot,
  closeEye,
  closeEyeNow,
  endSnapshot,
  type Frame,
  newEye,
  prepareSnapshot,
  type Snapshot,
  stepSnapshot,
} from '../view/snapshot';
import type { View } from '../view/view';
import { frameWithStone, nextFrame } from './annalFrame';
import { type AnnalPicture, dropOthers, keepPicture, picturesOf, surplusOf } from './annalPictures';
import { sealHtml } from './coinPictures';
import { developPicture } from './darkroom';
import { nameOfYear } from './dates';
import { asText, html, onAction } from './dom';
import { plateEntry } from './extraPlate';
import { commands, game } from './game';
import type { PageHtml } from './ledger';
import { sayNow } from './notices';
import { savePostcard } from './postcard';
import { gameIdOf, ownsSave, savedGames } from './saves';
import { isOpen } from './screens';

/** Pixels of a picture, and of the stamp below it. */
const WIDTH = 1200;
const HEIGHT = 750;
const STAMP = 144;
const STAMP_SHOWS = 0.62;
const QUALITY = 0.86;

const annalsOf = (town: Town): AnnalYear[] => town.state.freePlay?.annals ?? [];
export const hasAnnals = () => annalsOf(game.town).length > 0;

// ---------- the pictures of this town ----------
interface Kept extends AnnalPicture {
  url: string;
  smallUrl: string;
}
/** The pictures of the open town, by their year. Undefined until the browser has looked for them. */
let kept: Map<number, Kept> | undefined;
let keptFor: Town | undefined;
/** Has the player heard that there is a book? */
let written = 0;

/** The picture that is being taken. */
interface Work {
  year: number;
  shot: Snapshot;
  taken?: { tick: number; rank: number };
}
let work: Work | undefined;
/** Years whose picture is being made into a file, or could not be. */
let given = new Set<number>();
/** Views that have done their work, and go away bit by bit. */
const closing: View[] = [];

function letGo(year: number) {
  const old = kept?.get(year);
  if (old) for (const url of [old.url, old.smallUrl]) URL.revokeObjectURL(url);
  kept?.delete(year);
}
function show(one: AnnalPicture) {
  letGo(one.year);
  kept?.set(one.year, {
    ...one,
    url: URL.createObjectURL(one.picture),
    smallUrl: URL.createObjectURL(one.small),
  });
}
function stopWork() {
  if (!work) return;
  endSnapshot(game.view, work.shot);
  closing.push(work.shot.eye);
  work = undefined;
}
/** Another town opens. */
export function forgetAnnals() {
  for (const { url, smallUrl } of kept?.values() ?? [])
    for (const one of [url, smallUrl]) URL.revokeObjectURL(one);
  stopWork();
  for (const eye of closing.splice(0)) closeEyeNow(eye);
  kept = undefined;
  keptFor = undefined;
  given = new Set();
  ready = [];
  chosen = undefined;
}
async function lookForPictures(town: Town) {
  keptFor = town;
  written = annalsOf(town).length;
  const own = gameIdOf(town);
  const found = await picturesOf(own);
  if (keptFor !== town) return;
  kept = new Map();
  // After "Back to 1 January" the later pictures show a town that never was.
  for (const one of found) if ((one.tick ?? 0) <= town.state.tick) show(one);
  if (kept.size) commands.refresh();
  // The towns that nobody can open any more. Who cannot read the saves throws nothing away.
  setTimeout(() => {
    const games = savedGames();
    if (games) dropOthers([own, ...games]);
  }, 3000);
}

/** The years that have a picture, for automatic checks. */
export const picturedYears = () => [...(kept?.keys() ?? [])];

/** The year that wants its picture now, or soon. "isNow" is false as long as only its land gets ready. */
function wantedNow(town: Town): { year: number; isNow: boolean } | undefined {
  if (!kept) return undefined;
  const { month, year } = today(town);
  if (month === PICTURE_MONTH || month === PICTURE_MONTH - 1)
    return kept.has(year) || given.has(year) || !countPeople(town)
      ? undefined
      : { year, isNow: month === PICTURE_MONTH };
  const last = annalsOf(town).at(-1)?.year;
  const isLate = month <= LATE_PICTURE && last === year - 1 && !kept.has(last) && !given.has(last);
  return isLate ? { year: last, isNow: true } : undefined;
}

/** Once in each refresh. */
export function watchAnnals() {
  const { town } = game;
  if (!town.state.freePlay || isOpen('title')) return;
  if (keptFor !== town) lookForPictures(town);
  const { length } = annalsOf(town);
  if (length === 1 && !written) sayNow(ANNALS.begun, { page: 'annals', words: ANNALS.open });
  written = length;
}

/** Call this in each picture of the game, before the game draws its own. */
export function stepAnnals(now: number, part: number, stamp: string) {
  const { view, town } = game;
  if (closing.length && closeEye(view, closing[0])) closing.shift();
  // Once the last piece is on the card, only the read and file remain. A turn of the month
  // must not discard June's picture while the card is busy.
  const wanted = work?.taken ? { year: work.year, isNow: true } : wantedNow(town);
  if (work && work.year !== wanted?.year) stopWork();
  if (keptFor !== town || !canSnapshot(view)) {
    stopWork();
    return;
  }
  if (!wanted || closing.length) return;
  if (!work) {
    const eye = newEye(view);
    work = { year: wanted.year, shot: beginSnapshot(eye, frameFor(town, eye), WIDTH, HEIGHT) };
  }
  const { shot } = work;
  if (!wanted.isNow) {
    prepareSnapshot(view, town, shot);
    // The land is there. The player gets the time back until June.
    return;
  }
  if (!shot.whole) {
    // Since May the town may have grown.
    const frame = frameFor(town, shot.eye);
    if (frame.scale !== shot.frame.scale || frame.x !== shot.frame.x || frame.y !== shot.frame.y)
      work.shot = beginSnapshot(shot.eye, frame, WIDTH, HEIGHT);
  }
  const points = stepSnapshot(view, town, work.shot, now, part, stamp);
  if (!work.shot.parts.length) work.taken ??= { tick: town.state.tick, rank: rankOf(town) };
  if (!points) return;
  const { frame } = work.shot;
  const taken = work.taken!;
  stopWork();
  given.add(wanted.year);
  develop(town, points, { year: wanted.year, frame, ...taken });
}
/** Nearly the frame of the last picture. After a new rank it tries to show the stone at the gate. */
function frameFor(town: Town, eye: View): Frame {
  const last = [...(kept?.values() ?? [])].sort((a, b) => a.year - b.year).at(-1);
  const homes = rectOfTown(eye, town);
  if (rankOf(town) <= (last?.rank ?? 0)) return nextFrame(homes, last?.frame, WIDTH, HEIGHT);
  const [x, y] = placeOfStone(eye, town);
  const [px, py] = project(eye, town, x, y, groundAt(town, x, y));
  const stone = { left: px, right: px, top: py, bottom: py };
  return frameWithStone(homes, stone, last?.frame, WIDTH, HEIGHT);
}

/** From points to a file. The browser does the slow part beside the game. */
async function develop(
  town: Town,
  points: Uint8ClampedArray,
  about: Pick<AnnalPicture, 'year' | 'frame' | 'rank' | 'tick'>,
) {
  const files = await developPicture({
    points: points as Uint8ClampedArray<ArrayBuffer>,
    width: WIDTH,
    height: HEIGHT,
    stamp: STAMP,
    shows: STAMP_SHOWS,
    quality: QUALITY,
  });
  if (!files) return;
  const one: AnnalPicture = { game: gameIdOf(town), ...about, ...files };
  if (keptFor === town) {
    show(one);
    commands.refresh();
  }
  // Another window went on with this town. The pictures belong to the town that is saved, and this one is only on the
  // screen.
  if (ownsSave(town)) await keepPicture(one);
  // The page keeps no more than the browser does.
  if (keptFor === town) for (const year of surplusOf([...(kept?.keys() ?? [])])) letGo(year);
}

// ---------- the page ----------
/** The year that is open. Without a choice it is the last one. */
let chosen: number | undefined;
const placeOf = (annals: AnnalYear[]) => {
  const at = annals.findIndex(({ year }) => year === chosen);
  return at < 0 ? annals.length - 1 : at;
};

/** The pictures beside the open one, ready to be shown at once: the arrow keys turn the years into a film. */
let ready: HTMLImageElement[] = [];
/** Years before and after the open one. */
const READY = 4;
function prepareFilm(annals: AnnalYear[], at: number) {
  const urls = annals
    .slice(Math.max(0, at - READY), at + READY + 1)
    .flatMap(({ year }) => kept?.get(year)?.url ?? []);
  const old = new Map(ready.map((image) => [image.src, image]));
  ready = urls.map((url) => {
    const image = old.get(url) ?? Object.assign(new Image(), { src: url });
    // A picture that does not open shows its empty frame, and nothing else goes wrong.
    if (!old.has(url)) image.decode().catch(() => {});
    return image;
  });
}
/** Turns to another year. At the first and the last one it stays. */
export function turnYear(by: 1 | -1) {
  const annals = annalsOf(game.town);
  const next = annals[placeOf(annals) + by];
  if (!next) return;
  chosen = next.year;
  commands.refresh();
}

/** The family may have asked years before the player came back to the notice. */
export function choosePlateYear() {
  const gift = game.town.state.freePlay?.bench;
  if (gift) chosen = annalDate(gift.offered).year - 1;
}

export function annalsPage(): PageHtml {
  const annals = annalsOf(game.town);
  const at = placeOf(annals);
  const one = annals[at];
  if (!one) return { says: ANNALS.empty, body: '' };
  prepareFilm(annals, at);
  const name = nameOfYear(game.town, one.year);
  const picture = kept?.get(one.year);
  const loads = Math.round(one.sold / LOAD);
  return {
    says: name,
    body: html(
      // It keeps its place, so that the keyboard keeps its own.
      `<button data-do="save-annal"${picture ? '' : ' disabled'}>${ANNALS.save}</button>`,
      plateEntry(one.year, at === annals.length - 1),
      '<section class="annal">',
      picture
        ? `<img src="${picture.url}" decoding="sync" alt="${ANNALS.picture(name)}">`
        : `<small class="frame">${ANNALS.noPicture}</small>`,
      `<p>${asText(annalWords(one, game.town.map, game.town.state.freePlay?.names?.family))}</p>`,
      one.household && `<p>${familyYear(one.household)}</p>`,
      `<dl><div><dd>${number(one.people)}</dd><dt>${ANNALS.people}</dt></div>`,
      `<div><dd>${one.coins < 0 ? '−' : ''}${number(Math.abs(one.coins))}</dd><dt>${ANNALS.coins}</dt></div>`,
      `<div><dd>${number(loads)}</dd><dt>${loads === 1 ? ANNALS.soldOne : ANNALS.sold}</dt></div></dl>${sealHtml(one.year)}</section>`,
      `<ol class="stamps" aria-label="${ANNALS.years}">${annals.map((year, i) => stampHtml(year, i === at)).join('')}</ol>`,
    ),
  };
}
function stampHtml({ year }: AnnalYear, isNow: boolean) {
  const small = kept?.get(year)?.smallUrl;
  return html(
    `<li><button data-do="annal" data-year="${year}" aria-pressed="${isNow}" aria-label="${nameOfYear(game.town, year)}" title="${nameOfYear(game.town, year)}">`,
    small ? `<img src="${small}" alt="">` : `<span>${nameOfYear(game.town, year)}</span>`,
    '</button></li>',
  );
}

onAction({
  annal: (button) => {
    chosen = Number(button.dataset.year);
    commands.refresh();
  },
  'save-annal': () => {
    const annals = annalsOf(game.town);
    const one = annals[placeOf(annals)];
    const picture = one && kept?.get(one.year);
    if (picture) savePostcard(game.town, one, picture.picture);
  },
});
