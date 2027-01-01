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
import { GREAT_WORKS, type Great, isGreat } from '../data/greatWorks';
import { SHORE_KINDS } from '../data/shore';
import { eventOf } from '../sim/events';
import { isFinished } from '../sim/greatWorks';
import { hasOre } from '../sim/ironworks';
import { usesMarble } from '../sim/marble';
import { hasPits } from '../sim/pitLand';
import { canHaveClerks } from '../sim/taxes';
import type { Town } from '../sim/town';
import type { Kind } from '../sim/types';
import { knowsWare } from '../sim/wares';
import { cutArchFront } from './archFront';
import { artName, isPictureOf } from './artName';
import { LEVEL } from './camera';
import { hasFieldWater } from './ditchLook';
import {
  answersOf,
  bareFrom,
  finishedOf,
  GREAT_LIMITS,
  type GreatName,
  kitAt,
  type Layer,
  layOf,
  newLayers,
  pixelsBetween,
  readGreatName,
  tableOf,
  withOther,
} from './greatParts';
import { loadGroundNoise } from './groundNoise';
import { loadGroundPatches } from './groundPatches';
import { type PartsTable, picturesIn } from './partsTable';
import { rockNumber, rocksOf } from './rockKinds';
import { loadFaces } from './rocks';
import { inColours, letSnowOn, SheetSource } from './sheetBatcher';
import { takesSnow } from './snow';
import { drawStandIn } from './standin';

type Row = [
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

// ---------- sheets ----------
/** Sheets of one theme lie together: see THEMES in art/pack.py. The town is there from the start. The others wait in the
 * page as text, and cost no time and no memory before a town needs them. */
type Theme =
  | 'town'
  | 'large'
  | 'fire'
  | 'free'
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
  /** Who goes on as soon as it is there, also after a second try. */
  waiting: (() => void)[];
  /** Pictures that were shown before the sheet came. The sprites listen to them for the news. */
  early: Texture[];
}
type Asker = () => boolean;
/** Milliseconds. A panel that is open asks more often than this. */
const ASKS_FOR = 1000;
const sheets: Sheet[] = [];
function sheetAt(number: number): Sheet {
  sheets[number] ??= {
    source: emptySource(),
    isReady: false,
    waiting: [],
    shownBy: new Map(),
    askedAt: -ASKS_FOR,
    askers: new Set(),
    early: [],
  };
  return sheets[number];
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
export function giveArtTo(renderer: WebGLRenderer, stage: Container) {
  card = renderer;
  scene = stage;
  for (const sheet of sheets) if (sheet?.isReady) giveToCard(sheet);
}
/** Milliseconds. The start has better things to do, and still reads the land. */
const FORGETS_AFTER = 1000;
function giveToCard(sheet: Sheet) {
  if (!card) return;
  card.texture.initSource(sheet.source);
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
  for (let box: Container | null = s; box; box = box.parent) {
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
/** Time stands still as long as this is true. The complete game never waits. What is damaged there stays so, and the page says it. */
export const waitsForArt = () => !globalThis.pageParts!.isWhole && missingFor('town').length > 0;
/** Something in sight did not come, and the player can try again. */
export const isArtLate = () =>
  !globalThis.pageParts!.isWhole &&
  [...missingFor('town'), ...missingFor('hand')].some((number) => sheets[number].lateAt !== undefined);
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
  for (const goOn of sheet.waiting.splice(0)) goOn();
  giveToCard(sheet);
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
/** The themes of all pictures that this town may show, and no more than those. */
export function themesOf(t: Town): Theme[] {
  const { state, rules } = t;
  const wanted: Theme[] = ['town'];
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
  if (stands(['slip', 'port']) || state.freePlay?.ships) wanted.push('port');
  if (stands(SHORE_KINDS)) wanted.push('shore');
  if (stands(['gateInn'])) wanted.push('inn');
  if (hasOre(t)) wanted.push('iron');
  if (knowsWare(t, 'iron')) wanted.push('ironbars');
  if ((['salt', 'sauce', 'shellfish'] as const).some((good) => knowsWare(t, good))) wanted.push('catch');
  // Its first temple for one of the eight calls for these: most towns have none for years.
  if (state.blds.some(({ kind }) => isGod(kind))) wanted.push('gods');
  // Each great work has sheets of its own, and all of them share the kit while they are built.
  for (const b of state.blds)
    if (isGreat(b.kind)) wanted.push(workTheme(b.kind), ...(isFinished(b) ? [] : ['great_kit' as const]));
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
    isReady: () => numbers.every((number) => sheetAt(number).isReady),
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
  hold.ready = load(numbers, isHeld);
  return hold;
}
const holds = new Set<ArtHold>();
const holdsOf = new WeakMap<ArtHold, number[]>();
export const isArtHere = (t: Town) =>
  globalThis.pageParts!.isWhole || sheetsOfTown(t).every(globalThis.pageParts!.isHere);
/** From 0 to 1. */
export const shareOfArt = (t: Town) => globalThis.pageParts!.shareOf(sheetsOfTown(t));
/** This town is on the screen now. Call it after the old one has left. */
export function showArtOf(t: Town) {
  townNow = t;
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
    const early = new Set(sheet.early.splice(0));
    for (const [name, texture] of textures)
      if (early.has(texture)) {
        textures.delete(name);
        texture.destroy();
      }
  }
  // The largest works of the last town, as numbers.
  wholes.clear();
  laid = undefined;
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

/** Calls for it, and goes on when it is there. */
const untilThere = (name: string) =>
  new Promise<void>((done) => {
    const sheet = sheetOf(name, rowOf(name));
    if (sheet.isReady) done();
    else sheet.waiting.push(done);
  });

/** Pictures that art/ has not drawn. The game never stops on a missing picture. */
export const missingSprites = new Set<string>();
export const hasArt = (name: string) => name in rows && !missingSprites.has(name);

function rowOf(name: string): Row {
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

function textureOf(name: string) {
  const great = readGreatName(name);
  if (great) return greatTexture(name, great);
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
    if (takesSnow(name)) letSnowOn(texture, row[0]);
    textures.set(name, texture);
  }
  return texture;
}

/** False as long as its sheet is not unpacked. Do not remember anything about it before that. */
const isThere = (name: string): boolean => {
  const great = readGreatName(name);
  if (great) return picturesOf(great).every(isThere);
  return missingSprites.has(name) || sheetOf(name, rowOf(name)).isReady;
};

// ---------- a great work, laid from its patches ----------
/** All that its picture is made of now. A patch that makes pixels empty is not there for every answer. */
const layersThere = (great: GreatName) =>
  layOf(tableOf(great.kind), great).filter((layer) => !('clears' in layer) || hasArt(layer.picture));
function picturesOf(great: GreatName): string[] {
  const table = tableOf(great.kind);
  const names = layersThere(great).flatMap((layer) => ('picture' in layer ? [layer.picture] : []));
  if (!table.finished || great.look === 's') return names;
  const others = (great.others ?? []).flatMap((name) =>
    ['gwx', 'gwa'].map((what) => `${what}_${table.name}_${name}_0_${great.side % table.sides}`),
  );
  return [...names, ...Object.values(finishedOf(table, great)), ...others.filter(hasArt)];
}
/** All pictures of one work and one side have the same size, so the work never moves while it grows. */
const greatRows = new Map<string, Row>();
function greatRow({ kind, side }: GreatName): Row {
  const key = `${kind} ${side}`;
  let row = greatRows.get(key);
  if (!row) {
    const table = tableOf(kind);
    const turn = side % table.sides;
    const plain = picturesIn(table, turn, answersOf(kind))
      .filter((name) => !/^gw[ps]_/.test(name))
      .map((picture) => ({ picture, x: 0, y: 0 }));
    const kit = [
      ...Object.values(table.beside).flatMap((one) => one.kit),
      ...table.rest.beside,
      ...table.rest.over.flatMap((one) => one.kit),
    ].map((one) => kitAt(one, turn));
    const boxes = [...plain, ...kit].map(({ picture, x, y }) => ({ box: rowOf(picture), x, y }));
    const left = Math.max(...boxes.map(({ box, x }) => box[5] - x));
    const up = Math.max(...boxes.map(({ box, y }) => box[6] - y));
    const right = Math.max(...boxes.map(({ box, x }) => box[3] - box[5] + x));
    const down = Math.max(...boxes.map(({ box, y }) => box[4] - box[6] + y));
    row = [0, 0, 0, left + right, up + down, left, up];
    greatRows.set(key, row);
  }
  return row;
}
/** The newest ones, the oldest first. A work that grows leaves its old pictures behind, and the card must not keep them. */
const greats = new Map<string, Texture>();
/** The sprites that got such a picture from show(). One that has another picture by now, or is gone, holds nothing any more. */
const shownBy = new Map<string, Set<Sprite>>();
function holdGreat(name: string, s: Sprite) {
  const own = shownBy.get(name) ?? new Set();
  shownBy.set(name, own.add(s));
  for (const one of own) if (one.destroyed || one.texture !== s.texture) own.delete(one);
}
const isShown = (name: string, texture: Texture) =>
  [...(shownBy.get(name) ?? [])].some((one) => !one.destroyed && one.texture === texture);
/** The finished work and its map, as numbers. Two are enough: one town builds one work at a time. */
const wholes = new Map<
  string,
  { width: number; height: number; all: Uint8ClampedArray; states: Uint8ClampedArray }
>();
function wholeOf(table: PartsTable, great: GreatName) {
  const { picture, map } = finishedOf(table, great);
  const key = [picture, ...(great.others ?? [])].join();
  let whole = wholes.get(key);
  const end = `0_${great.side % table.sides}`;
  const changes = (great.others ?? []).map((name) => ({
    since: table.others![name],
    goes: `gwx_${table.name}_${name}_${end}`,
    comes: `gwa_${table.name}_${name}_${end}`,
  }));
  if (whole || ![picture, map, ...changes.flatMap(({ goes, comes }) => [goes, comes])].every(isThere))
    return whole;
  const { pen, width, height } = drawAlone(picture);
  const all = pen.getImageData(0, 0, width, height).data;
  const states = drawAlone(map, true).pen.getImageData(0, 0, width, height).data;
  whole = { width, height, all, states };
  const row = rowOf(picture);
  const pixels = (name: string) => {
    const own = drawAlone(name);
    const { data } = own.pen.getImageData(0, 0, own.width, own.height);
    const [, , , , , x, y] = rowOf(name);
    return { data, width: own.width, at: [row[5] - x, row[6] - y] as [number, number] };
  };
  for (const { since, goes, comes } of changes)
    whole = withOther(
      whole,
      since,
      hasArt(goes) ? pixels(goes) : NOTHING,
      hasArt(comes) ? pixels(comes) : NOTHING,
    );
  wholes.set(key, whole);
  for (const old of wholes.keys()) if (wholes.size > 2) wholes.delete(old);
  return whole;
}
const NOTHING = { data: new Uint8ClampedArray(), width: 1, at: [0, 0] as [number, number] };
/** Works of which some pictures are still on their way. */
const unlaid = new Map<string, string[]>();
/** The last work that was laid, without what lies over it. The next state only adds a patch to it. */
let laid: { key: string; canvas: HTMLCanvasElement; layers: Layer[] } | undefined;
/** The whole work in one picture. It gives the same in a town that was just opened, where it is laid from the first patch on. */
function greatTexture(name: string, great: GreatName): Texture {
  const known = greats.get(name);
  if (known) return known;
  const [, , , width, height, footX, footY] = greatRow(great);
  const paper = () => Object.assign(document.createElement('canvas'), { width, height });
  const canvas = paper();
  const table = tableOf(great.kind);
  const names = picturesOf(great);
  const finished = finishedOf(table, great).picture;
  const draw = (pen: CanvasRenderingContext2D, layers: Layer[]) => {
    const at = (picture: string, x = 0, y = 0): [number, number] => {
      const row = rowOf(picture);
      return [footX - row[5] + x, footY - row[6] + y];
    };
    for (const layer of layers) {
      if ('picture' in layer) {
        if (!isThere(layer.picture)) continue;
        pen.globalCompositeOperation = layer.clears ? 'destination-out' : 'source-over';
        pen.drawImage(drawAlone(layer.picture).canvas, ...at(layer.picture, layer.x, layer.y));
        pen.globalCompositeOperation = 'source-over';
        continue;
      }
      const whole = wholeOf(table, great);
      if (!whole) continue;
      const alone = Object.assign(document.createElement('canvas'), {
        width: whole.width,
        height: whole.height,
      });
      const one = alone.getContext('2d')!;
      const put = (from: number, to: number, clears = false) => {
        const some = one.createImageData(whole.width, whole.height);
        some.data.set(pixelsBetween(whole.all, whole.states, { from, to }));
        one.putImageData(some, 0, 0);
        pen.globalCompositeOperation = clears ? 'destination-out' : 'source-over';
        pen.drawImage(alone, ...at(finished));
        pen.globalCompositeOperation = 'source-over';
      };
      const bare = bareFrom(table);
      if (bare === undefined || layer.from >= bare || layer.to < bare) put(layer.from, layer.to);
      else {
        put(layer.from, bare - 1);
        put(bare - 1, bare, true);
        put(bare, layer.to);
      }
    }
  };
  const lay = () => {
    const pen = canvas.getContext('2d')!;
    pen.clearRect(0, 0, width, height);
    if (great.look === 's') return drawStakes(pen, footX, footY, great);
    const all = layersThere(great);
    const isOver = (layer: Layer) => 'over' in layer;
    const layers = all.filter((layer) => !isOver(layer));
    const isWhole = names.every(isThere);
    const key = `${great.kind} ${great.side} ${great.answer} ${great.others}`;
    let more = isWhole && laid?.key === key ? newLayers(laid.layers, layers) : undefined;
    if (!more) {
      laid = { key, canvas: paper(), layers: [] };
      more = layers;
    }
    draw(laid!.canvas.getContext('2d')!, more);
    laid!.layers = layers;
    pen.drawImage(laid!.canvas, 0, 0);
    draw(pen, all.filter(isOver));
    // A sheet is still on its way: nothing may build on this.
    if (!isWhole) laid = undefined;
  };
  lay();
  const texture = new Texture({ source: new ImageSource({ resource: canvas, scaleMode: 'nearest' }) });
  // Its sheet comes when the first picture asks for it.
  const front = great.kind === 'greatArch' ? archFront(canvas, great.side, [footX, footY]) : undefined;
  if (front) fronts.set(name, front.texture);
  const missing = names.filter((one) => !isThere(one));
  if (missing.length) {
    unlaid.set(name, missing);
    Promise.all(missing.map(untilThere)).then(() => {
      unlaid.delete(name);
      // The work grew on while the sheet was on its way, and nobody shows this picture any more.
      if (texture.destroyed) return;
      lay();
      texture.source.update();
      front?.lay();
    });
  }
  greats.set(name, texture);
  for (const [old, gone] of greats) {
    if (greats.size <= GREAT_LIMITS.picturesKept) break;
    // A finished work asks for its picture once and never again. So its age says nothing.
    if (old === name || isShown(old, gone)) continue;
    greats.delete(old);
    shownBy.delete(old);
    const before = fronts.get(old);
    fronts.delete(old);
    // Whoever still shows it changes to the new one in this frame.
    setTimeout(() => {
      gone.destroy(true);
      before?.destroy(true);
    }, FORGETS_AFTER);
  }
  return texture;
}
const fronts = new Map<string, Texture>();
/** What of this picture lies before the people who go through it. Undefined for a work that nobody goes through. */
export const frontOf = (name: string) => fronts.get(name);
function archFront(whole: HTMLCanvasElement, side: number, [x, y]: [number, number]) {
  const canvas = Object.assign(document.createElement('canvas'), {
    width: whole.width,
    height: whole.height,
  });
  const pen = canvas.getContext('2d')!;
  const texture = new Texture({ source: new ImageSource({ resource: canvas, scaleMode: 'nearest' }) });
  const lay = () => {
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(whole, 0, 0);
    cutArchFront(pen, x, y, side);
    texture.source.update();
  };
  lay();
  return { texture, lay };
}
/** The bits of the left, the front, the right and the back corner: see cornersUp() in greatParts.ts. */
const STAKES_AT = [1, 8, 4, 2];
/** Four stakes and a cord. The grass goes on between them. */
function drawStakes(
  pen: CanvasRenderingContext2D,
  x: number,
  y: number,
  { kind, corners: up = 0 }: GreatName,
) {
  const [wide, deep] = tableOf(kind).size;
  const [a, b] = [wide / 2 - 0.12, deep / 2 - 0.12];
  const corners = [
    [-a, -b],
    [a, -b],
    [a, b],
    [-a, b],
  ].map(([i, j], k) => [
    Math.round(x + (i + j) * 40),
    Math.round(y + (i - j) * 20) - (up & STAKES_AT[k] ? LEVEL : 0),
  ]);
  const line = (from: number[], to: number[], colour: string, up: number) => {
    pen.fillStyle = colour;
    const steps = Math.max(Math.abs(to[0] - from[0]), 1);
    for (let i = 0; i <= steps; i++) {
      const part = i / steps;
      // It hangs a little between two stakes.
      const sag = Math.sin(Math.PI * part) * 3;
      pen.fillRect(
        Math.round(from[0] + (to[0] - from[0]) * part),
        Math.round(from[1] + (to[1] - from[1]) * part - up + sag),
        1,
        1,
      );
    }
  };
  for (const [i, corner] of corners.entries()) {
    const next = corners[(i + 1) % 4];
    line(corner, next, 'rgba(40, 32, 22, 0.35)', -1);
    line(corner, next, '#efe6cf', 11);
  }
  for (const [px, py] of corners) {
    pen.fillStyle = '#4c3a28';
    pen.fillRect(px - 1, py - 15, 3, 16);
    pen.fillStyle = '#c9a877';
    pen.fillRect(px - 1, py - 15, 2, 15);
    pen.fillStyle = '#b5533f';
    pen.fillRect(px + 1, py - 15, 5, 4);
  }
}

/** The pixels of a picture in its colours, and where its foot is. Undefined as long as its sheet is packed: then it is asked for. */
export function pixelsOf(name: string) {
  if (!isThere(name)) return undefined;
  const row = rowOf(name);
  return { ...drawAlone(name), x: row[5], y: row[6] };
}

export interface PagePicture {
  url: string;
  width: number;
  height: number;
}
const pagePictures = new Map<string, PagePicture>();
/** This picture on a canvas of its own, in its colours. With "raw" it keeps the numbers of the sheet: that is how a map is read. */
function drawAlone(name: string, raw = false) {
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
export function pictureOf(name: string): PagePicture {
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
  key: string,
  parts: { name: string; at: [x: number, y: number]; tint?: number }[],
): PagePicture {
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
export function isSolidAt(name: string, x: number, y: number): boolean {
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
export function show(s: Sprite, name: string) {
  const row = rowOf(name);
  s.texture =
    name.startsWith('smoke_') || name.startsWith('yard_smoke_work_') ? softEdge(name) : textureOf(name);
  s.pivot.set(row[5], row[6]);
  if (greats.has(name)) {
    holdGreat(name, s);
    for (const one of unlaid.get(name) ?? []) waitFor(one, s);
  } else if (!missingSprites.has(name)) waitFor(name, s);
  return s;
}
export function sprite(name: string, x = 0, y = 0) {
  const s = show(new Sprite(), name);
  s.position.set(x, y);
  return s;
}
