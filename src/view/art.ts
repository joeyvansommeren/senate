// Loads the sprite sheets that art/make.sh draws. Each sprite knows where its middle stands on the ground.

import { ImageSource, Rectangle, Sprite, Texture, type WebGLRenderer } from 'pixi.js';
import themes from '../../art/out/sheets.json';
import table from '../../art/out/sprites.json';
import { SHORE_KINDS } from '../data/shore';
import { hasOre } from '../sim/ironworks';
import { knowsWare } from '../sim/wares';
import { cutArchFront } from './archFront';
import { LEVEL } from './camera';
import '../boot/pageParts';
import { isGod } from '../data/gods';
import { type Great, isGreat } from '../data/greatWorks';
import { eventOf } from '../sim/events';
import { isFinished } from '../sim/greatWorks';
import { usesMarble } from '../sim/marble';
import { hasPits } from '../sim/pitLand';
import { canHaveClerks } from '../sim/taxes';
import type { Town } from '../sim/town';
import type { Kind } from '../sim/types';
import { artName } from './artName';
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
  // Two for each great work: see loadArtOf().
  | `${string}_${string}`;
interface Sheet {
  source: SheetSource;
  /** Missing as long as nobody asked for it. */
  loading?: Promise<void>;
  isReady: boolean;
  file?: Blob;
}
const sheets: Sheet[] = [];
function sheetAt(number: number): Sheet {
  sheets[number] ??= { source: emptySource(), isReady: false };
  return sheets[number];
}
/** Stands there until the picture is unpacked. */
function emptySource() {
  const resource = Object.assign(document.createElement('canvas'), { width: 1, height: 1 });
  const source = new SheetSource({
    resource,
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
/** From now on each sheet goes to the graphics card as soon as it is there. */
export function giveArtTo(renderer: WebGLRenderer) {
  card = renderer;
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
  const packed = new Image();
  packed.src = URL.createObjectURL(file!);
  await new Promise((resolve) => {
    packed.onload = resolve;
  });
  const pixels = source.resource;
  source.keep(packed);
  if ('close' in pixels) pixels.close();
}

async function loadSheet(sheet: Sheet, number: number) {
  const { picture, file } = await globalThis.pageParts!.takeSheet(number);
  sheet.file = file;
  sheet.source.keep(picture);
  sheet.source.update();
  sheet.isReady = true;
  giveToCard(sheet);
}
export async function loadTheme(theme: Theme) {
  const loading = themes.map((one, i) => {
    const sheet = sheetAt(i);
    if (one === theme) sheet.loading ??= loadSheet(sheet, i);
    return one === theme ? sheet.loading : undefined;
  });
  await Promise.all(loading);
}
const workTheme = (kind: Great) => artName(kind) as `${string}_${string}`;
/** The other pictures that this town may show, and no more than those. Call it when the town opens. */
export async function loadArtOf(t: Town) {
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
  // The card gives the others back. If one comes into sight all the same, it goes there again.
  for (const [i, theme] of themes.entries())
    if (!wanted.includes(theme as Theme) && sheetAt(i).isReady) sheetAt(i).source.unload();
  await Promise.all(wanted.map(loadTheme));
}
export async function loadArt() {
  await Promise.all([loadFaces(), loadGroundNoise(), loadGroundPatches(), loadTheme('town')]);
}
/** If no town called for the theme, the first picture of it does, and shows a moment later. */
function sheetOf([number]: Row) {
  const sheet = sheetAt(number);
  if (!sheet.loading) loadTheme(themes[number] as Theme);
  return sheet;
}

/** A reader may open any page before a town needs this theme. Only unpack the sheet it uses. */
export function preparePicture(name: string) {
  const [number] = rowOf(name);
  const sheet = sheetAt(number);
  sheet.loading ??= loadSheet(sheet, number);
  return sheet.loading;
}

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
    const sheet = sheetOf(row);
    texture = new Texture({
      source: sheet.source,
      dynamic: !sheet.isReady,
      frame: new Rectangle(x, y, width, height),
    });
    if (takesSnow(name)) letSnowOn(texture, row[0]);
    textures.set(name, texture);
  }
  return texture;
}

/** False as long as its sheet is not unpacked. Do not remember anything about it before that. */
const isThere = (name: string): boolean => {
  const great = readGreatName(name);
  if (great) return picturesOf(great).every(isThere);
  return missingSprites.has(name) || sheetOf(rowOf(name)).isReady;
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
  if (missing.length)
    Promise.all(missing.map(preparePicture)).then(() => {
      // The work grew on while the sheet was on its way, and nobody shows this picture any more.
      if (texture.destroyed) return;
      lay();
      texture.source.update();
      front?.lay();
    });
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
  if (!isThere(name)) {
    void preparePicture(name);
    return undefined;
  }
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

/** Changes the picture and keeps the ground point in the same place. */
export function show(s: Sprite, name: string) {
  const row = rowOf(name);
  s.texture =
    name.startsWith('smoke_') || name.startsWith('yard_smoke_work_') ? softEdge(name) : textureOf(name);
  s.pivot.set(row[5], row[6]);
  if (greats.has(name)) holdGreat(name, s);
  return s;
}
export function sprite(name: string, x = 0, y = 0) {
  const s = show(new Sprite(), name);
  s.position.set(x, y);
  return s;
}
