// Loads the sprite sheets that art/make.sh draws. Each sprite knows where its middle stands on the ground.

import { ImageSource, Rectangle, Sprite, Texture, type WebGLRenderer } from 'pixi.js';
import themes from '../../art/out/sheets.json';
import table from '../../art/out/sprites.json';
import { SHORE_KINDS } from '../data/shore';
import { hasOre } from '../sim/ironworks';
import { knowsWare } from '../sim/wares';
import '../boot/pageParts';
import { isGod } from '../data/gods';
import { eventOf } from '../sim/events';
import { hasPits } from '../sim/pitLand';
import { canHaveClerks } from '../sim/taxes';
import type { Town } from '../sim/town';
import type { Kind } from '../sim/types';
import { hasFieldWater } from './ditchLook';
import { loadGroundNoise } from './groundNoise';
import { loadGroundPatches } from './groundPatches';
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
  | `stone${number}`;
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
const isThere = (name: string) => missingSprites.has(name) || sheetOf(rowOf(name)).isReady;

export interface PagePicture {
  url: string;
  width: number;
  height: number;
}
const pagePictures = new Map<string, PagePicture>();
/** This picture on a canvas of its own, in its colours. */
function drawAlone(name: string) {
  const { frame, source } = textureOf(name);
  const { x, y, width, height } = frame;
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  pen.drawImage(source.resource, x, y, width, height, 0, 0, width, height);
  if (source instanceof SheetSource) {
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
  return s;
}
export function sprite(name: string, x = 0, y = 0) {
  const s = show(new Sprite(), name);
  s.position.set(x, y);
  return s;
}
