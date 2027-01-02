// Loads the sprite sheets that art/make.sh draws. Each sprite knows where its middle stands on the ground.

import {
  type Container,
  ImageSource,
  Rectangle,
  Sprite,
  Texture,
  type TextureSource,
  type WebGLRenderer,
} from 'pixi.js';
import themes from '../../art/out/sheets.json';
import table from '../../art/out/sprites.json';
import type { SheetPicture } from '../boot/pageParts';
import { isGod } from '../data/gods';
import { isBlock } from '../data/goods';
import { GREAT_WORKS, type Great, isGiant, isGreat } from '../data/greatWorks';
import { SHORE_KINDS } from '../data/shore';
import { PARTNER_DEFS } from '../data/trade';
import { eventOf } from '../sim/events';
import { hasFields } from '../sim/fieldLand';
import { smallOf } from '../sim/giants';
import { isFinished } from '../sim/greatWorks';
import { hasOre } from '../sim/ironworks';
import { usesMarble } from '../sim/marble';
import { hasPits } from '../sim/pitLand';
import { canHaveClerks } from '../sim/taxes';
import type { Town } from '../sim/town';
import type { Bld, Kind, Walker } from '../sim/types';
import { knowsWare } from '../sim/wares';
import { isSnowNear, snowNow } from '../sim/weather';
import { artName, isPictureOf } from './artName';
import { hasFieldWater } from './ditchLook';
import { readGreatName } from './greatParts';
import {
  forgetUnseen,
  greatPicture,
  greatRow,
  greatSources,
  type Piece,
  picturesOf,
  pictureToShow,
  sourcesInSight,
  worksSeen,
} from './greatPicture';
import { canTakeSnow, masksFor } from './greatSnow';
import { loadGroundNoise } from './groundNoise';
import { loadGroundPatches } from './groundPatches';
import { type FarLand, landOf } from './lands';
import type { PictureFile } from './pictureFiles';
import { rockNumber, rocksOf } from './rockKinds';
import { loadFaces } from './rocks';
import { inColours, letSnowOn, SheetSource } from './sheetBatcher';
import { onlyRoofs, takesSnow } from './snow';
import { roofsFor, snowsIn } from './snowRoofs';
import { drawStandIn } from './standin';
import { warThemes } from './war/pictures';

export type Row = [
  sheet: number,
  x: number,
  y: number,
  width: number,
  height: number,
  anchorX: number,
  anchorY: number,
];

const rows = table as unknown as Record<string, Row>;
const textures = new Map<string, Texture>();

// ---------- the land ----------
/** Where the town lies that is drawn now. The whole game names its pictures as in Italy, and here they become those of this land. */
let land: FarLand | undefined;
const here = (name: string) => (land ? land.nameOf(name) : name);
/** Draws with the pictures of this town. A photo may be of another one than the town on the screen. */
export function drawIn(t: Town, draw: () => void) {
  const before = land;
  land = landOf(t.map);
  try {
    draw();
  } finally {
    land = before;
  }
}

// ---------- sheets ----------
/** Sheets of one theme lie together: see THEMES in art/pack.py. The town is there from the start. The others wait in the
 * page as text, and cost no time and no memory before a town needs them. */
type Theme =
  | 'town'
  // These six were a part of "town" until January 2027. A pack from before has no sheets of their own for them.
  | 'soon'
  | 'lateHomes'
  | 'temple'
  | 'oldFarms'
  | 'river'
  | 'later'
  | 'large'
  | 'fire'
  | 'free'
  | 'north'
  | 'aqueduct'
  | 'fields'
  | 'beer'
  | 'groves'
  | 'pit'
  | 'mint'
  | 'clerks'
  | 'silver'
  | 'bricks'
  | 'gold'
  | 'patron'
  | 'elite'
  | 'gods'
  | 'water'
  | 'war'
  | 'walls'
  | 'horses'
  | 'warships'
  | 'port'
  | 'shore'
  | 'inn'
  | 'iron'
  | 'ironbars'
  | 'catch'
  | 'theatre'
  | 'stone'
  | `stone${number}`
  // Two for each great work: see themesOf().
  | `${string}_${string}`;
interface Sheet {
  source: SheetSource;
  /** Missing as long as nobody asked for it. */
  loading?: Promise<void>;
  isReady: boolean;
  file?: Blob;
  /** Its file did not come, or the browser could not unpack it. This was the moment, and a new try waits a little. */
  lateAt?: number;
  /** When somebody asked for a picture of it the last time who is no sprite: a panel, which asks again as long as it is open. */
  askedAt: number;
  /** Who waits for all of it, as long as this is true. */
  askers: Set<Asker>;
  /** Sprites that show a picture of it, or wait for it in a picture that is laid from more sheets, each with that picture. */
  shownBy: Map<Sprite, Texture>;
  /** Pictures that were shown before the sheet came. The sprites listen to them for the news. */
  early: Texture[];
}
type Asker = () => boolean;
/** Milliseconds. A panel that is open asks more often than this. */
const ASKS_FOR = 1000;
const sheets: Sheet[] = [];
function sheetAt(number: number): Sheet {
  if (sheets[number]) return sheets[number];
  const sheet: Sheet = {
    source: emptySource(),
    isReady: false,
    shownBy: new Map(),
    askedAt: -ASKS_FOR,
    askers: new Set(),
    early: [],
  };
  sheets[number] = sheet;
  numbers.set(sheet.source, number);
  return sheet;
}
/** Stands there until the picture is unpacked. */
const emptyPaper = () => Object.assign(document.createElement('canvas'), { width: 1, height: 1 });
function emptySource() {
  const source = new SheetSource({
    resource: emptyPaper(),
    scaleMode: 'nearest',
    // One number for each pixel: see sheetBatcher.ts.
    format: 'r8unorm',
    // The colours of the palette are multiplied already.
    alphaMode: 'premultiplied-alpha',
  });
  // The game itself says which sheets go.
  source.autoGarbageCollect = false;
  return source;
}

let card: WebGLRenderer | undefined;
let scene: Container | undefined;
/** The sheets and other sources of every sprite in this box. */
function sourcesIn(box: Container, found = new Set<TextureSource>()) {
  if (box instanceof Sprite) found.add(box.texture.source);
  for (const child of box.children) sourcesIn(child, found);
  return found;
}
/** From now on each sheet goes to the graphics card as soon as it is there. */
export function giveArtTo(renderer?: WebGLRenderer, stage?: Container) {
  card = renderer;
  scene = stage;
  for (const sheet of sheets) if (sheet?.isReady) keepOnCard(sheet);
}
/** Milliseconds. The start has better things to do, and still reads the land. */
const FORGETS_AFTER = 1000;
/** Not only with the frame that needs it. */
export const giveToCard = (source: TextureSource) => card?.texture.initSource(source);
function keepOnCard(sheet: Sheet) {
  if (!card) return;
  // Those of a great work wait until a sprite needs them: see stepCard().
  if (!isOfWorks(sheets.indexOf(sheet))) giveToCard(sheet.source);
  setTimeout(() => forgetPixels(sheet), FORGETS_AFTER);
}
/** The page forgets the pixels and keeps the packed file. When the card loses its pictures, or a panel wants one, the
 * browser unpacks it again. */
async function forgetPixels({ source, file }: Sheet) {
  const pixels = source.resource;
  // Another town has come since then, and did not want this sheet.
  if (isEmpty(source)) return;
  const packed = new Image();
  packed.src = URL.createObjectURL(file!);
  await new Promise((resolve) => {
    packed.onload = resolve;
  });
  if (source.resource !== pixels) return URL.revokeObjectURL(packed.src);
  source.keep(packed);
  if ('close' in pixels) pixels.close();
}
const isEmpty = ({ resource }: SheetSource) => resource instanceof HTMLCanvasElement;
/** Nothing of this sheet stays but its packed file: not on the card, and not in the page. The next one who asks for a picture of it
 * waits a moment, as at the first time. Nothing on the screen may show it now. */
function rest(number: number) {
  const sheet = sheetAt(number);
  const { source } = sheet;
  const old = source.resource;
  sheet.isReady = false;
  sheet.loading = undefined;
  source.unload();
  source.keep(emptyPaper());
  source.update();
  if ('close' in old) old.close();
  else if (old instanceof HTMLImageElement) URL.revokeObjectURL(old.src);
  // A new one hears when the sheet is back. An old one would not tell its sprite.
  for (const [name, texture] of textures)
    if (texture.source === source) {
      textures.delete(name);
      texture.destroy();
    }
}

// ---------- the sheets of the great works on the card ----------
// The page lays most pictures of a great work together by itself, and the card never draws from those sheets. It draws the shades and
// the day of the circus, and of them only the state and the side of this moment. So their sheets go to the card when something in the
// town shows one of their pictures, or would after a turn of the map, and they come back when nothing has done that for a while.
/** Not the garden walls, "gwall". */
const IS_WORK = /^gw[a-z]?_/;
/** The sheets that hold pictures of the great works and little else. */
let workSheets: Set<number> | undefined;
function isOfWorks(number: number) {
  if (!workSheets) {
    const own = new Set<string>(['great_kit', ...GREAT_WORKS.map(workTheme)]);
    workSheets = new Set(themes.flatMap((theme, i) => (own.has(theme) ? i : [])));
    for (const [name, [i]] of Object.entries(rows))
      if (IS_WORK.test(name) && themes[i].includes('_')) workSheets.add(i);
  }
  return workSheets.has(number);
}
const isOnCard = (source: TextureSource) =>
  !!card &&
  !source.destroyed &&
  !!(source as unknown as { _gpuData: Record<number, unknown> })._gpuData[card.uid];
/** Milliseconds between two looks at the whole town, and how long a sheet stays that nobody needs any more. */
const LOOKS_EACH = 5000;
const STAYS = 60_000;
/** A picture may take so long before another sheet goes along with it: that takes about 5 ms. */
const QUIET_FRAME = 8;
let lookedAt = 0;
/** The sheets of the great works, and the canvases on which the page lays them: see greatPicture.ts. One rule says for both what the card
 * holds: who is in sight, and what would be after a turn of the map. */
const neededAt = new Map<TextureSource, number>();
/** Unpacked beside the page, and ready for the next quiet picture. */
let next: { number: number; pixels: SheetPicture } | undefined;
let isUnpacking = false;
/** The same picture from all four sides. */
const sidesOf = (name: string) => [0, 1, 2, 3].map((side) => name.replace(/_\d(_s)?$/, `_${side}$1`));
/** Call it at the end of each picture, which began at "begun". */
export function stepCard(begun: number) {
  const now = performance.now();
  if (!card || !scene) return;
  if (next && now - begun < QUIET_FRAME) {
    const { number, pixels } = next;
    next = undefined;
    const sheet = sheets[number];
    if (sheet.isReady && !isOnCard(sheet.source)) {
      // From the unpacked pixels it takes a fifth of the time. The packed file stays for a lost card and for the page.
      const packed = sheet.source.resource;
      sheet.source.keep(pixels);
      card.texture.initSource(sheet.source);
      sheet.source.keep(packed);
    }
    if ('close' in pixels) pixels.close();
  }
  if (now - lookedAt > LOOKS_EACH) {
    lookedAt = now;
    const all = [...(workSheets ?? [])].flatMap((number) => sheets[number]?.source ?? []);
    // The card took it by itself, for a picture that is drawn in strips or stood in sight before this look.
    for (const source of [...all, ...greatSources()])
      if (isOnCard(source) && !neededAt.has(source)) neededAt.set(source, now);
    for (const source of sourcesInSight()) neededAt.set(source, now);
    for (const { source, name } of worksIn(scene)) {
      const number = numbers.get(source);
      if (number !== undefined && isOfWorks(number)) neededAt.set(source, now);
      if (name)
        for (const side of sidesOf(name)) if (rows[side]) neededAt.set(sheetAt(rows[side][0]).source, now);
    }
    for (const [source, at] of neededAt) {
      if (now - at < STAYS) continue;
      neededAt.delete(source);
      if (isOnCard(source)) source.unload();
    }
  }
  if (next || isUnpacking) return;
  for (const [source] of neededAt) {
    const number = numbers.get(source);
    if (number === undefined) {
      if (source.destroyed || isOnCard(source) || now - begun > QUIET_FRAME) continue;
      giveToCard(source);
      return;
    }
    const sheet = sheetAt(number);
    if (!sheet.isReady || !sheet.file || isOnCard(source)) continue;
    isUnpacking = true;
    globalThis
      .pageParts!.unpack(sheet.file)
      .then((pixels) => {
        next = { number, pixels };
      })
      // Then the card unpacks it itself, with the picture that needs it.
      .catch(() => neededAt.delete(source))
      .finally(() => {
        isUnpacking = false;
      });
    return;
  }
}
/** The names of the pictures of great works that a sprite shows by itself. */
const workNames = new WeakMap<Texture, string>();
/** The number of each sheet by its source: a strip of a picture knows only that. */
const numbers = new WeakMap<TextureSource, number>();
/** What is in sight in this box now. A work beside the window is hidden, and needs nothing. */
function worksIn(box: Container, found = new Map<Texture, { source: TextureSource; name?: string }>()) {
  if (!box.visible) return found.values();
  if (box instanceof Sprite && box.texture.source instanceof SheetSource)
    found.set(box.texture, { source: box.texture.source, name: workNames.get(box.texture) });
  for (const child of box.children) worksIn(child, found);
  return found.values();
}
/** A piece of the picture of "body" stands in its place: see strips.ts. While its sheet is on its way the town waits for the piece. */
export function showsPieceOf(body: Sprite, piece: Sprite) {
  const number = numbers.get(body.texture.source);
  if (number !== undefined && !sheets[number].isReady) sheets[number].shownBy.set(piece, piece.texture);
}

// ---------- who needs a sheet ----------
/** The layer of what the player has in his hand. */
export const IN_HAND = 'in the hand';
/** The town on the screen, and the sheets of its themes at this moment of it. */
let townNow: Town | undefined;
let needs: { at: string; sheets: number[] } = { at: '', sheets: [] };
function needsOfTown() {
  if (!townNow) return [];
  const at = `${townNow.revision} ${Math.floor(townNow.state.tick / 60)}`;
  if (needs.at !== at) needs = { at, sheets: sheetsOfTown(townNow) };
  return needs.sheets;
}
/** Where somebody sees this sprite now, if anywhere. */
function placeOf(s: Sprite, picture: Texture): 'town' | 'hand' | undefined {
  if (s.destroyed || s.texture !== picture || !s.parent) return undefined;
  return placeOfBox(s);
}
function placeOfBox(from: Container): 'town' | 'hand' | undefined {
  for (let box: Container | null = from; box; box = box.parent) {
    if (!box.visible) return undefined;
    if (box.label === IN_HAND) return 'hand';
  }
  return 'town';
}
/** Is this sheet in sight there, or would it be? */
function isSeen({ shownBy }: Sheet, place: 'town' | 'hand') {
  for (const [s, picture] of shownBy) {
    if (s.destroyed || s.texture !== picture) shownBy.delete(s);
    else if (placeOf(s, picture) === place) return true;
  }
  return false;
}
/** What the town on the screen needs and has not. Nobody keeps a list of wishes: a temple that is gone again, or that leaves the hand,
 * needs nothing from that moment on. The complete game unpacks a theme with its first picture, so there only what is in sight counts. */
function missingFor(place: 'town' | 'hand'): number[] {
  const own = place === 'town' && !globalThis.pageParts!.isWhole ? needsOfTown() : [];
  const missing = own.filter((number) => !sheetAt(number).isReady);
  for (const [number, sheet] of sheets.entries())
    if (sheet && !sheet.isReady && sheet.shownBy.size && !missing.includes(number) && isSeen(sheet, place))
      missing.push(number);
  return missing;
}
/** Does anybody need this sheet now: the town, the hand, a panel, a page of the handbook, a photo, or a town that is about to open? */
function isWanted(number: number) {
  const sheet = sheetAt(number);
  return (
    needsOfTown().includes(number) ||
    isSeen(sheet, 'town') ||
    isSeen(sheet, 'hand') ||
    performance.now() - sheet.askedAt < ASKS_FOR ||
    [...sheet.askers].some((isWaiting) => isWaiting())
  );
}
/** For automatic checks: is any sheet still being fetched or unpacked? */
export const isArtComing = () => sheets.some((sheet) => sheet?.loading && !sheet.isReady);
/** Pictures that are no sheets and that this town needs now, or within a month: those of the snow. They come ahead, and a town that opens
 * waits for all of them. */
function extrasOf(t?: Town): PictureFile[] {
  if (!t || !isSnowNear(t)) return [];
  // A giant shows the small work that it was as long as it grows.
  const works = t.state.blds.flatMap((b) =>
    isGreat(b.kind) ? [b.kind, ...(isFinished(b) ? [] : [smallOf(b.kind) ?? b.kind])] : [],
  );
  return [...roofsFor(t.map), ...masksOf(works.map(artName))];
}
const masksOf = (works: string[]) => [...new Set(works)].filter(canTakeSnow).flatMap(masksFor);
const areExtrasHere = (t?: Town) => extrasOf(t).every(({ isInPlace }) => isInPlace);
/** Those without which the picture of this moment is wrong: snow lies now, and a great work counts only as long as somebody sees it in the
 * town. So no preview, no town of before and nothing that only comes ahead stops the clock. */
const missingNow = (): PictureFile[] =>
  townNow && snowNow(townNow) > 0
    ? [
        ...roofsFor(townNow.map),
        ...masksOf(worksSeen(({ parent }) => !!parent && placeOfBox(parent) === 'town')),
      ].filter((one) => !one.isInPlace)
    : [];
/** Time stands still as long as this is true. The complete game never waits. What is damaged there stays so, and the page says it. */
export const waitsForArt = () =>
  !globalThis.pageParts!.isWhole && (missingFor('town').length > 0 || missingNow().length > 0);
/** Something in sight did not come, and the player can try again. */
export const isArtLate = () =>
  !globalThis.pageParts!.isWhole &&
  (missingNow().some(({ isLate }) => isLate) ||
    [...missingFor('town'), ...missingFor('hand')].some((number) => sheets[number].lateAt !== undefined));
/** Milliseconds until a sheet that did not come is asked for once more without a word of the player. */
const TRIES_AFTER = 10_000;
const mayAsk = ({ loading, lateAt }: Sheet) =>
  !loading &&
  (lateAt === undefined || (!globalThis.pageParts!.isWhole && performance.now() - lateAt > TRIES_AFTER));
/** Calls for all that is missing. "isAgain": the player asks, so now. */
export function bringArt(isAgain = false) {
  const missing = [...missingFor('town'), ...missingFor('hand')].filter(
    (number) => mayAsk(sheets[number]) || (isAgain && !sheets[number].loading),
  );
  if (missing.length) load(missing).catch(() => {});
  if (!globalThis.pageParts!.isWhole)
    for (const file of extrasOf(townNow)) file.bring(isAgain).catch(() => {});
}

async function loadSheet(sheet: Sheet, number: number) {
  const parts = globalThis.pageParts!;
  let picture: SheetPicture;
  try {
    if (sheet.file) picture = await parts.unpack(sheet.file);
    else {
      const taken = await parts.takeSheet(number);
      sheet.file = taken.file;
      picture = taken.picture;
    }
  } catch (problem) {
    sheet.lateAt = performance.now();
    sheet.loading = undefined;
    throw problem;
  }
  sheet.lateAt = undefined;
  if (!isWanted(number)) {
    // Its file stays, so it is quickly there when somebody needs it after all.
    sheet.loading = undefined;
    if ('close' in picture) picture.close();
    return;
  }
  sheet.source.keep(picture);
  sheet.shownBy.clear();
  sheet.source.update();
  // That was the only news. Pixi lets each sprite listen to such a picture, and a sprite that is gone never stops: so thousands of
  // dead plants stayed in memory until the page was closed.
  for (const texture of sheet.early.splice(0)) {
    texture.dynamic = false;
    texture.removeAllListeners('update');
  }
  sheet.isReady = true;
  keepOnCard(sheet);
}
/** "isWaiting": as long as this is true somebody needs them, also if nothing in the town does. */
async function load(numbers: number[], isWaiting: Asker = () => false) {
  for (const number of numbers) sheetAt(number).askers.add(isWaiting);
  try {
    await Promise.all(
      numbers.map((number) => {
        const sheet = sheetAt(number);
        sheet.loading ??= loadSheet(sheet, number);
        return sheet.loading;
      }),
    );
  } finally {
    for (const number of numbers) sheetAt(number).askers.delete(isWaiting);
  }
}
/** On a website: brings the files of these themes, one theme after the other, before anybody needs them. Nothing waits for them, and
 * what does not come is asked for again by the town that needs it. */
export async function fetchAhead(...ahead: Theme[]) {
  if (globalThis.pageParts!.isWhole) return;
  for (const theme of ahead) await load(sheetsOf(theme)).catch(() => {});
}
/** Before a town needs it. */
export const loadTheme = (theme: Theme) => load(sheetsOf(theme), () => true);
const workTheme = (kind: Great) => artName(kind) as `${string}_${string}`;
const themeSheets = new Map<Theme, number[]>();
/** Follows the pictures, and not only the names of the sheets. Two great works may share a picture, and then it lies with the
 * first of them. Sheets that the build left out have no pictures here: see tools/neededSheets.ts. */
function sheetsOf(theme: Theme) {
  let numbers = themeSheets.get(theme);
  if (!numbers) {
    const isWork = GREAT_WORKS.some((kind) => workTheme(kind) === theme);
    const found = new Set<number>();
    for (const [name, [number]] of Object.entries(rows))
      if (themes[number] === theme || (isWork && isPictureOf(name, theme))) found.add(number);
    numbers = [...found].sort((a, b) => a - b);
    themeSheets.set(theme, numbers);
  }
  return numbers;
}
/** The village behind the title. All that it shows lies in "town", so that the title waits for nothing else. */
const backdrops = new WeakSet<Town>();
export function asBackdrop(t: Town) {
  backdrops.add(t);
  return t;
}
/** From this quality on a home may get the best one next, or its third floor. */
const LATE_HOME = { quality: 2, floors: 2 };
const CLOTH = ['wool', 'cloth'] as const;
/** Anywhere in the town, and greens on a cart: these loads have their pictures in the same theme. */
const hasCloth = ({ state: { blds, walkers } }: Town) =>
  blds.some(({ stock }) => CLOTH.some((good) => stock?.[good])) ||
  walkers.some(({ carry }) => carry === 'wool' || carry === 'cloth' || carry === 'vegetables');
/** They draw blocks along the streets and to a giant, and the sheaves of a farm of the old kind. */
const hasOxen = ({ state: { blds, walkers } }: Town) =>
  walkers.some(({ job, carry }) => job === 'ox' || (job === 'cart' && isBlock(carry))) ||
  blds.some(({ kind, work }) => kind === 'farm' || (isGiant(kind) && !!work?.running));
/** Too large for a river, and sent by a partner. Our own ships are in the book of ships. */
const isSeaShip = ({ trip }: Walker) => !!trip && !!PARTNER_DEFS[trip.partner].vessel;
/** The themes of all pictures that this town may show, and no more than those. */
export function themesOf(t: Town): Theme[] {
  const { state, rules } = t;
  if (backdrops.has(t)) return ['town'];
  // Sites, second porters, herds: every town meets them in its first months.
  const wanted: Theme[] = ['town', 'soon'];
  if (t.map.land) wanted.push(t.map.land);
  const has = (...kinds: Kind[]) => state.blds.some(({ kind }) => kinds.includes(kind));
  // One step before the first home needs them.
  const isLate = ({ q = 0, floors = 0 }: Bld) => q >= LATE_HOME.quality || floors >= LATE_HOME.floors;
  if (state.blds.some((b) => b.kind === 'plot' && isLate(b))) wanted.push('lateHomes');
  if (has('temple')) wanted.push('temple');
  // A town has farms of the old kind or farmhouses, never both.
  if (!hasFields(t)) wanted.push('oldFarms');
  // A ship that is on her way home sails on when her quay is gone.
  const sailing = state.walkers.filter(({ job }) => job === 'barge');
  if (has('landing', 'quay', 'slip', 'port') || sailing.length) wanted.push('river');
  // Wool and cloth stay on the shelves and on the way when the weaver is gone.
  if (has('baths', 'weaver', 'watch', 'sheep') || hasCloth(t)) wanted.push('later');
  // With the next pack it lies in "soon", and then this asks for nothing more.
  if (hasOxen(t)) wanted.push(themes[rowOf('Poxcart_0_0')[0]] as Theme);
  if (state.freePlay) wanted.push('free');
  if (rules.fire) wanted.push('fire');
  if (rules.bigTown) wanted.push('aqueduct');
  if (hasFieldWater(t)) wanted.push('water');
  // Its first press calls for its pictures itself. Wine and oil may also come to a town that sold its press.
  if (state.freePlay?.groves || state.blds.some((b) => b.kind === 'winePress' || b.kind === 'olivePress'))
    wanted.push('groves');
  if (rules.beer || eventOf(t, 'brewer')?.state === 'said') wanted.push('beer');
  // Nearly every new town has a farmhouse in its first year.
  if (rules.fields) wanted.push('fields');
  // Each map has one or two of the four rocks, and needs no picture of the others.
  if (rules.stone) wanted.push('stone', ...rocksOf(t.map).map((rock): Theme => `stone${rockNumber(rock)}`));
  // It cuts its rock from the land, and an ox drags its trees home.
  if (hasPits(t)) wanted.push('pit');
  // Its first market hall or its first large baths call for their pictures themselves.
  const isLarge = ({ kind }: { kind: Kind }) => kind === 'marketHall' || kind === 'largeBaths';
  if ([...state.blds, ...(state.freePlay?.ruins ?? [])].some(isLarge)) wanted.push('large');
  // The same for the first theatre and the mint: most towns get theirs late.
  if (state.blds.some(({ kind }) => kind === 'theatre')) wanted.push('theatre');
  if (state.blds.some(({ kind }) => kind === 'mint')) wanted.push('mint');
  // As soon as the town may have the house, or may strike silver.
  if (canHaveClerks(t)) wanted.push('clerks');
  if (rules.minting) wanted.push('silver');
  // The brickyard, the camp, its masters, and every load of bricks or bronze.
  if (rules.brick) wanted.push('bricks');
  // Blocks of marble, from the day on which somebody orders the first one.
  if (usesMarble(t) && !wanted.includes('stone3')) wanted.push('stone3');
  if (state.blds.some(({ kind }) => kind === 'goldWasher')) wanted.push('gold');
  // One family has a town house, and what it gives stays when the house is gone.
  if (state.blds.some((b) => b.kind === 'patron' || b.kind === 'elite' || b.portico !== undefined))
    wanted.push('patron');
  // Its first rich plot calls for them itself: the houses, and the people at their doors.
  if (state.blds.some(({ kind }) => kind === 'elite')) wanted.push('elite');
  // The yards and the port at the water, the inn, the shore, the ore in the land, and the goods that they bring.
  const stands = (kinds: readonly Kind[]) => state.blds.some(({ kind }) => kinds.includes(kind));
  if (stands(['slip', 'port']) || state.freePlay?.ships || sailing.some(isSeaShip)) wanted.push('port');
  if (stands(SHORE_KINDS)) wanted.push('shore');
  if (stands(['gateInn'])) wanted.push('inn');
  if (hasOre(t)) wanted.push('iron');
  if (knowsWare(t, 'iron')) wanted.push('ironbars');
  if ((['salt', 'sauce', 'shellfish'] as const).some((good) => knowsWare(t, good))) wanted.push('catch');
  // Its first temple for one of the eight calls for these: most towns have none for years.
  if (state.blds.some(({ kind }) => isGod(kind))) wanted.push('gods');
  // Only a town that knows raids has bands, and shops that make arms.
  wanted.push(...warThemes(t));
  // Each great work has sheets of its own, and all of them share the kit while they are built.
  for (const b of state.blds)
    if (isGreat(b.kind)) {
      wanted.push(workTheme(b.kind), ...(isFinished(b) ? [] : ['great_kit' as const]));
      // A giant begins as the small work that it grew from.
      const small = isFinished(b) ? undefined : smallOf(b.kind);
      if (small) wanted.push(workTheme(small));
    }
  return wanted;
}
const sheetsOfTown = (t: Town) => [...new Set(themesOf(t).flatMap(sheetsOf))];
export interface ArtHold {
  /** Everything that these towns may show is on the card. */
  ready: Promise<void>;
  isReady(): boolean;
  /** Nobody needs it any more. What nothing on the screen shows goes at once. */
  letGo(): void;
}
/** For who shows a town soon, or only once: a town that is about to open, a photo, a town on the map of Italy. */
export function holdArt(...towns: Town[]): ArtHold {
  const numbers = [...new Set(towns.flatMap(sheetsOfTown))];
  const isHeld = () => holds.has(hold);
  const hold: ArtHold = {
    ready: Promise.resolve(),
    isReady: () => numbers.every((number) => sheetAt(number).isReady) && towns.every(areExtrasHere),
    letGo() {
      if (!holds.delete(hold)) return;
      const shown = scene ? sourcesIn(scene) : new Set();
      for (const number of numbers) {
        const sheet = sheetAt(number);
        const isNeeded = isWanted(number) || [...holds].some((one) => holdsOf.get(one)?.includes(number));
        if (sheet.isReady && !isNeeded && !shown.has(sheet.source)) rest(number);
      }
    },
  };
  holds.add(hold);
  holdsOf.set(hold, numbers);
  hold.ready = Promise.all([
    load(numbers, isHeld),
    ...towns.flatMap(extrasOf).map((file) => file.bring(true)),
  ]).then(() => {});
  return hold;
}
const holds = new Set<ArtHold>();
const holdsOf = new WeakMap<ArtHold, number[]>();
export const isArtHere = (t: Town) =>
  globalThis.pageParts!.isWhole || (sheetsOfTown(t).every(globalThis.pageParts!.isHere) && areExtrasHere(t));
/** From 0 to 1. */
export const shareOfArt = (t: Town) => globalThis.pageParts!.shareOf(sheetsOfTown(t));
/** This town is on the screen now. Call it after the old one has left. */
export function showArtOf(t: Town) {
  townNow = t;
  land = landOf(t.map);
  snowsIn(t.map);
  needs.at = '';
  const wanted = needsOfTown();
  load(wanted).catch(() => {});
  const held = [...holds].flatMap((hold) => holdsOf.get(hold)!);
  for (const number of themes.keys())
    if (sheets[number]?.isReady && !wanted.includes(number) && !held.includes(number)) rest(number);
  // Sprites of the last town that wait for a sheet which may never come now. They are gone, and nothing may keep them.
  for (const sheet of sheets) {
    if (!sheet || sheet.isReady) continue;
    sheet.shownBy.clear();
    // A panel of the last town may have asked a moment ago. What the new one wants, it asks for itself.
    sheet.askedAt = -ASKS_FOR;
    const early = new Set(sheet.early.splice(0));
    for (const [name, texture] of textures)
      if (early.has(texture)) {
        textures.delete(name);
        texture.destroy();
      }
  }
  // And the great works of the last town are of no use here.
  forgetUnseen();
}
export async function loadArt() {
  await Promise.all([loadFaces(), loadGroundNoise(), loadGroundPatches(), loadTheme('town')]);
}
/** If no town called for the theme, the first picture of it does, and shows a moment later. */
function sheetOf(name: string, [number]: Row, isSprite = false) {
  const sheet = sheetAt(number);
  if (sheet.isReady) return sheet;
  if (!isSprite) sheet.askedAt = performance.now();
  if (!mayAsk(sheet)) return sheet;
  const work = GREAT_WORKS.find((kind) => isPictureOf(name, artName(kind)));
  load(sheetsOf(work ? workTheme(work) : (themes[number] as Theme))).catch(() => {});
  return sheet;
}

/** A reader may open any page before a town needs this theme. Only unpack the sheet it uses, and only as long as he reads there. */
export function preparePicture(name: string, isWaiting: Asker) {
  const [number] = rowOf(name);
  return sheetAt(number).isReady ? Promise.resolve() : load([number], isWaiting);
}

/** Sheets that the browser unpacked beside the page before the page reads from them. */
const unpacked = new WeakMap<object, { isDone: boolean }>();
export function isUnpacked(name: string) {
  const sheet: unknown = sheetAt(rowOf(name)[0]).source.resource;
  if (missingSprites.has(name) || !(sheet instanceof HTMLImageElement)) return true;
  let now = unpacked.get(sheet);
  if (!now) {
    const fresh = { isDone: false };
    now = fresh;
    unpacked.set(sheet, now);
    const done = () => {
      fresh.isDone = true;
    };
    sheet.decode().then(done, done);
  }
  return now.isDone;
}
/** Pictures that art/ has not drawn. The game never stops on a missing picture. */
export const missingSprites = new Set<string>();
export const hasArt = (name: string) => here(name) in rows && !missingSprites.has(here(name));

export function rowOf(of: string): Row {
  const name = here(of);
  const great = readGreatName(name);
  if (great) return greatRow(great);
  rows[name] ??= standIn(name);
  return rows[name];
}
function standIn(name: string): Row {
  missingSprites.add(name);
  const { canvas, footX, footY } = drawStandIn(name);
  textures.set(name, new Texture({ source: new ImageSource({ resource: canvas, scaleMode: 'nearest' }) }));
  return [0, 0, 0, canvas.width, canvas.height, footX, footY];
}

/** Pixels from the ground point up to the top of the picture. */
export const heightOf = (name: string) => rowOf(name)[6];

function textureOf(of: string) {
  const name = here(of);
  const great = readGreatName(name);
  if (great) return greatPicture(name).texture;
  const row = rowOf(name);
  let texture = textures.get(name);
  if (!texture) {
    const [, x, y, width, height] = row;
    // A sprite drawn before the sheet arrives must hear about its new size, even when the map is still.
    const sheet = sheetOf(name, row);
    texture = new Texture({
      source: sheet.source,
      dynamic: !sheet.isReady,
      frame: new Rectangle(x, y, width, height),
    });
    if (!sheet.isReady) sheet.early.push(texture);
    if (takesSnow(name)) letSnowOn(texture, row[0], onlyRoofs(name));
    textures.set(name, texture);
  }
  return texture;
}

/** False as long as its sheet is not unpacked. Do not remember anything about it before that. */
export const isThere = (name: string): boolean => {
  const great = readGreatName(name);
  if (great) return picturesOf(great).every(isThere);
  return missingSprites.has(here(name)) || sheetOf(name, rowOf(name)).isReady;
};

/** The pixels of a picture in its colours, and where its foot is. Undefined as long as its sheet is packed: then it is asked for. */
export function pixelsOf(name: string) {
  if (!isThere(name)) return undefined;
  const row = rowOf(name);
  return { ...drawAlone(name), x: row[5], y: row[6] };
}

/** The palette numbers of a picture, pixel for pixel. Undefined as long as its sheet is not unpacked. */
export function numbersOf(name: string) {
  if (!(here(name) in rows) || !isThere(name)) return undefined;
  const row = rowOf(name);
  const { frame, source } = textureOf(name);
  const { x, y, width, height } = frame;
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  pen.drawImage(source.resource, x, y, width, height, 0, 0, width, height);
  const { data } = pen.getImageData(0, 0, width, height);
  const numbers = Uint8Array.from({ length: width * height }, (_, i) => data[4 * i]);
  return { numbers, width, height, anchorX: row[5], anchorY: row[6] };
}

export interface PagePicture {
  url: string;
  width: number;
  height: number;
}
const pagePictures = new Map<string, PagePicture>();
/** This picture on a canvas of its own, in its colours. With "raw" it keeps the numbers of the sheet: that is how a map is read. */
export function drawAlone(name: string, raw = false): Piece {
  const { frame, source } = textureOf(name);
  const { x, y, width, height } = frame;
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  pen.drawImage(source.resource, x, y, width, height, 0, 0, width, height);
  if (!raw && source instanceof SheetSource) {
    const numbers = pen.getImageData(0, 0, width, height);
    pen.putImageData(inColours(numbers), 0, 0);
  }
  return { canvas, pen, width, height };
}
/** The same picture for a panel, which is a part of the page and not of the map. */
export function pictureOf(of: string): PagePicture {
  const name = here(of);
  let picture = pagePictures.get(name);
  if (!picture) {
    const { canvas, width, height } = drawAlone(name);
    picture = { url: canvas.toDataURL(), width, height };
    if (isThere(name)) pagePictures.set(name, picture);
  }
  return picture;
}

/** The same picture with a colour over it, as the tint of a sprite. */
function inColour(picture: HTMLCanvasElement, tint?: number) {
  if (tint === undefined) return picture;
  const { width, height } = picture;
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const pen = canvas.getContext('2d')!;
  pen.drawImage(picture, 0, 0);
  pen.globalCompositeOperation = 'multiply';
  pen.fillStyle = `#${tint.toString(16).padStart(6, '0')}`;
  pen.fillRect(0, 0, width, height);
  // Only where the picture was.
  pen.globalCompositeOperation = 'destination-in';
  pen.drawImage(picture, 0, 0);
  return canvas;
}

/** A picture for a panel that is made of parts, from back to front. "at" is the ground point of each one. */
export function pictureOfAll(
  what: string,
  parts: { name: string; at: [x: number, y: number]; tint?: number }[],
): PagePicture {
  const key = land ? `far ${what}` : what;
  const old = pagePictures.get(key);
  if (old) return old;
  const boxes = parts.map(({ name, tint, at: [x, y] }) => {
    const [, , , width, height, anchorX, anchorY] = rowOf(name);
    return { name, tint, left: x - anchorX, top: y - anchorY, width, height };
  });
  const left = Math.min(...boxes.map((box) => box.left));
  const top = Math.min(...boxes.map((box) => box.top));
  const width = Math.max(...boxes.map((box) => box.left + box.width)) - left;
  const height = Math.max(...boxes.map((box) => box.top + box.height)) - top;
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const pen = canvas.getContext('2d')!;
  for (const box of boxes)
    pen.drawImage(inColour(drawAlone(box.name).canvas, box.tint), box.left - left, box.top - top);
  const picture = { url: canvas.toDataURL(), width, height };
  if (parts.every(({ name }) => isThere(name))) pagePictures.set(key, picture);
  return picture;
}

/** The pictures of boats, to find out what lies under the pointer: 4 numbers for each pixel. */
const pixels = new Map<string, Uint8ClampedArray>();
/** Fainter than this is only the shade on the water. */
const SOLID = 128;
/** Is there something of this picture at "x, y", counted from its ground point? */
export function isSolidAt(of: string, x: number, y: number): boolean {
  const name = here(of);
  const row = rowOf(name);
  const { width, height } = textureOf(name).frame;
  const [px, py] = [Math.round(x + row[5]), Math.round(y + row[6])];
  if (px < 0 || py < 0 || px >= width || py >= height) return false;
  let data = pixels.get(name);
  if (!data) {
    data = drawAlone(name).pen.getImageData(0, 0, width, height).data;
    if (isThere(name)) pixels.set(name, data);
  }
  return data[(py * width + px) * 4 + 3] >= SOLID;
}

// Fire and the farm oven have separate frames and sometimes
// a roof in front. Keep the artist's cutout and feather just its visible edge.
const vapour = new Map<string, Texture>();
function softEdge(name: string) {
  if (!isThere(name)) return textureOf(name);
  const cached = vapour.get(name);
  if (cached) return cached;
  const { canvas, pen, width, height } = drawAlone(name);
  const image = pen.getImageData(0, 0, width, height);
  const original = image.data.slice();
  const oven = name.startsWith('yard_');
  const radius = oven ? 2 : Math.max(1, Math.round(width / 4));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4 + 3;
      if (!original[i]) continue;
      let density = 0;
      for (let row = Math.max(0, y - radius); row <= Math.min(height - 1, y + radius); row++)
        for (let col = Math.max(0, x - radius); col <= Math.min(width - 1, x + radius); col++)
          density += original[(row * width + col) * 4 + 3];
      const cover = density / (255 * (2 * radius + 1) ** 2);
      image.data[i] *= cover ** 2 * (oven ? (y + 1) / height : 1);
    }
  }
  pen.putImageData(image, 0, 0);
  const texture = new Texture({ source: new ImageSource({ resource: canvas, scaleMode: 'nearest' }) });
  vapour.set(name, texture);
  return texture;
}

/** This sprite has an empty picture until the sheet of "name" is there, also if somebody else asked for that sheet first. */
function waitFor(name: string, s: Sprite) {
  const row = rowOf(name);
  if (sheetAt(row[0]).isReady) return;
  // First the sprite, then the question: what comes at once must find it.
  sheetAt(row[0]).shownBy.set(s, s.texture);
  sheetOf(name, row, true);
}
/** Changes the picture and keeps the ground point in the same place. */
export function show(s: Sprite, of: string) {
  const name = here(of);
  const row = rowOf(name);
  const picture = readGreatName(name) && pictureToShow(name);
  const isSoft = name.startsWith('smoke_') || name.startsWith('yard_smoke_work_');
  s.texture = picture ? picture.texture : isSoft ? softEdge(name) : textureOf(name);
  s.pivot.set(row[5], row[6]);
  if (IS_WORK.test(name) && !workNames.has(s.texture)) {
    workNames.set(s.texture, name);
    // Something new: the other sides follow in the next quiet pictures.
    lookedAt = 0;
  }
  if (picture) {
    picture.hold(s);
    for (const one of picture.missing) waitFor(one, s);
  } else if (!missingSprites.has(name)) waitFor(name, s);
  return s;
}
export function sprite(name: string, x = 0, y = 0) {
  const s = show(new Sprite(), name);
  s.position.set(x, y);
  return s;
}
