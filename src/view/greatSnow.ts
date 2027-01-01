// Snow on a great work. Its picture is laid on a canvas from patches, so the program for the sheets in snow.ts never sees it. Here
// the same patches are laid once more as masks, which say for each pixel what kind of face it is, and then the canvas turns white.
// art/great_snow.py draws the masks: one file for each work, half the size of its pictures. It is read at the first snow.

import { FILES, SMALL_FIRST } from './greatSnowFiles';
import { PictureFile } from './pictureFiles';
import { MOST_TONE, snowDice, snowDrift, snowOn, TONES } from './snow';

export const canTakeSnow = (work: string) => !!FILES[work];

/** Kinds of faces. */
const STONE = 1;
const GROUND = 2;
const CLOTH = 3;
const LEAVES = 4;
/** On a large plane each pixel knows when its snow goes: 0 is the last. Ten of them for stone and roofs, and then ten for the ground. */
const PLANES = 10;
export const SNOW_STEPS = 10;
/** One number and the next one on the sheet of masks. */
const STEP = 8;

interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}
/** The masks of one work: one byte for each pixel, because the largest sheet has ten million. */
interface Shapes {
  kinds: Uint8Array;
  width: number;
}
const masksOf = new Map<string, Shapes>();
const winters = new Map<string, Pixels>();
/** Unpacks the picture at this address. */
async function pixelsAt(url: string): Promise<Pixels> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const { width, height } = image;
  const pen = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')!;
  pen.drawImage(image, 0, 0);
  return { data: pen.getImageData(0, 0, width, height).data, width, height };
}
const files = new Map<string, PictureFile[]>();
/** The mask of this work, and its winter. They follow the one rule of pictureFiles.ts: extrasOf() in art.ts says which towns need them. */
export function masksFor(work: string): PictureFile[] {
  let own = files.get(work);
  if (!own) {
    const { sheet, winterSheet } = FILES[work]!;
    own = [
      new PictureFile(sheet, async (url) => {
        const { data, width, height } = await pixelsAt(url);
        const kinds = new Uint8Array(width * height).map((_, i) => Math.round(data[i * 4] / STEP));
        masksOf.set(work, { kinds, width });
      }),
    ];
    if (winterSheet)
      own.push(
        new PictureFile(winterSheet, async (url) => {
          winters.set(work, await pixelsAt(url));
        }),
      );
    files.set(work, own);
  }
  return own;
}
/** They go when no snow lies any more and the leaves are back. Their files stay. */
export function forgetMasks() {
  for (const file of [...files.values()].flat()) file.isInPlace = false;
  masksOf.clear();
  winters.clear();
}
export const masksKept = () => masksOf.size + winters.size;
/** A giant begins as this work, and its first state is the picture of it. */
export const smallBefore = (work: string) => SMALL_FIRST[work];

/** Turns a picture into its mask: the first colour of each pixel is its kind, and what is empty stays empty. */
export function asKinds(work: string, name: string, { data, width, height }: Pixels) {
  const small = SMALL_FIRST[work];
  const own = small && name.startsWith(`gwf_${small}_`) ? small : work;
  const shapes = masksOf.get(own);
  const [left, top, wide, high, fromX, fromY] = FILES[own]!.masks[name] ?? [0, 0, 0, 0, 0, 0];
  for (let y = 0, i = 0; y < height; y++) {
    const b = (y - fromY) >> 1;
    const row = shapes && b >= 0 && b < high ? (top + b) * shapes.width + left : -1;
    for (let x = 0; x < width; x++, i += 4) {
      if (!data[i + 3]) continue;
      const a = (x - fromX) >> 1;
      data[i] = row >= 0 && a >= 0 && a < wide ? shapes!.kinds[row + a] : 0;
      data[i + 1] = data[i + 2] = 0;
      data[i + 3] = 255;
    }
  }
}

type Foot = [x: number, y: number];
/** Calls for each pixel of a box that lies on the picture, and says where on the picture that is. */
function each(
  size: { width: number; height: number },
  [x0, y0]: Foot,
  [wide, high]: [number, number],
  todo: (to: number, x: number, y: number) => void,
) {
  for (let y = Math.max(0, -y0); y < Math.min(high, size.height - y0); y++)
    for (let x = Math.max(0, -x0); x < Math.min(wide, size.width - x0); x++)
      todo((y0 + y) * size.width + x0 + x, x, y);
}
/** A finished work in the picture: from this side, with its foot here. "isBuilt" asks if what stands on this pixel in the end is there. */
export interface WinterAt {
  work: string;
  side: number;
  foot: Foot;
  isBuilt?: (at: number) => boolean;
}
/** Lays the winter on the picture of the finished work: no sail, and no leaves. */
export function layWinter({ work, side, foot: [footX, footY], isBuilt }: WinterAt, summer: Pixels) {
  const place = FILES[work]!.winter?.[side];
  const pictures = winters.get(work);
  if (!place || !pictures) return;
  const [left, top, wide, high, fromX, fromY] = place;
  each(summer, [footX + fromX, footY + fromY], [wide, high], (at, x, y) => {
    const from = ((top + y) * pictures.width + left + x) * 4;
    if (!pictures.data[from + 3] || isBuilt?.(at) === false) return;
    // Pink: nothing is there any more.
    const isGone = pictures.data[from] === 255 && !pictures.data[from + 1] && pictures.data[from + 2] === 255;
    for (let c = 0; c < 4; c++) summer.data[at * 4 + c] = isGone ? 0 : pictures.data[from + c];
  });
}
/** The same on its mask. Where the sail hung, snow lies now. */
export function layWinterKinds(
  { work, side, foot: [footX, footY], isBuilt }: WinterAt,
  size: { width: number; height: number },
  kinds: Uint8Array,
) {
  const { winter, masks } = FILES[work]!;
  const place = winter?.[side];
  const mask = masks[`winter_${side}`];
  const shapes = masksOf.get(work);
  const pictures = winters.get(work);
  if (!place || !mask || !shapes || !pictures) return;
  const [left, top, wide, high, fromX, fromY, maskX, maskY] = place;
  each(size, [footX + fromX, footY + fromY], [wide, high], (at, x, y) => {
    if (pictures.data[((top + y) * pictures.width + left + x) * 4 + 3] && isBuilt?.(at) !== false)
      kinds[at] = 0;
  });
  const [a, b, w, h, x, y] = mask;
  each(size, [footX + maskX + x, footY + maskY + y], [w * 2, h * 2], (at, px, py) => {
    const kind = shapes.kinds[(b + (py >> 1)) * shapes.width + a + (px >> 1)];
    if (kind && isBuilt?.(at) !== false) kinds[at] = kind;
  });
}

const MOST_ON_GROUND = 4;
/** So much of a cloth is white at most: it hangs, and the wind shakes it. */
const ON_CLOTH = 0.35;
/** These rows turn white. The same rules as in snow.ts: closed patches that grow and melt from their edge, clumps on leaves, and a rim under the open sky. */
export function whiten({ data, width }: Pixels, kinds: Uint8Array, snow: number, from: number, to: number) {
  const isSky = (i: number) => i < 0 || data[i + 3] === 0;
  const row = width * 4;
  const step = Math.round(snow * SNOW_STEPS);
  for (let y = from, i = from * row; y < to; y++)
    for (let x = 0; x < width; x++, i += 4) {
      if (data[i + 3] !== 255) continue;
      const kind = kinds[i >> 2];
      let tone = -1;
      if (kind >= PLANES) {
        if (kind % SNOW_STEPS < step) tone = snowOn([data[i], data[i + 1], data[i + 2], 255]).tone;
        if (kind >= 2 * PLANES) tone = Math.min(tone, MOST_ON_GROUND);
      } else if (kind === STONE || kind === GROUND) {
        if (snowDrift(x, y) < snow * 1.01) {
          tone = snowOn([data[i], data[i + 1], data[i + 2], 255]).tone;
          // Paving is paler than grass, and still its snow is no whiter than that of the land beside it.
          if (kind === GROUND) tone = Math.min(tone, MOST_ON_GROUND);
        }
      } else if (kind === CLOTH) {
        if (snowDrift(x, y) < snow * ON_CLOTH) tone = MOST_TONE - 1;
      } else if (kind === LEAVES) {
        const isOnTop = isSky(i - 5 * row);
        if (snowDice(Math.floor((x + ((y >> 1) % 2)) / 3), y >> 1) < snow * (isOnTop ? 0.8 : 0.42))
          tone = isOnTop ? 4 : 3;
        else
          for (const [c, pale] of [153, 162, 153].entries()) data[i + c] += (pale - data[i + c]) * 0.5 * snow;
      } else if (isSky(i - row) && snowDrift(x, y) < snow) tone = 4;
      else if (isSky(i - 2 * row) && snowDrift(x, y) < snow * 0.6) tone = 3;
      if (tone >= 0) for (let c = 0; c < 3; c++) data[i + c] = TONES[tone][c];
    }
}
