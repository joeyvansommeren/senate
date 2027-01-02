// The roofs of all buildings in one small picture: art/roofs.py asks the models where they are, so that no red wall is taken for
// a roof. It has half the size of a sheet, and each sheet with a roof has one bit of it, sixteen on a page. Sixteen bits further on lies what is painted green, so that no shutter is taken for a leaf. It waits until the first snow.
import { ImageSource, type TextureSource } from 'pixi.js';
import { sheets } from '../../art/out/roofs.json';
import address from '../../art/out/roofs.webp';
import type { MapDef } from '../sim/types';
import { PictureFile } from './pictureFiles';

/** The roofs of a land outside Italy, which lie below those of Italy as soon as they come: see lands.ts. */
export interface Roofs {
  address: string;
  sheets: number[];
}
const all = [...sheets];
/** The number of the roofs of a sheet, from 1 on. 0 = nothing on it has a roof. */
export const roofsOf = (sheet: number) => all.indexOf(sheet) + 1;

let picture: ImageSource | undefined;
/** Until it is unpacked there are no roofs, and no town with snow goes on: see extrasOf() in art.ts. */
function emptyPicture() {
  const empty = Object.assign(document.createElement('canvas'), { width: 1, height: 1 });
  const source = new ImageSource({
    resource: empty,
    scaleMode: 'nearest',
    alphaMode: 'no-premultiply-alpha',
  });
  source.autoGarbageCollect = false;
  return source;
}
/** That of Italy, and below it that of another land. */
const pages: HTMLImageElement[] = [];
const fileOf = (from: string, place: number) =>
  new PictureFile(from, async (url) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    pages[place] = image;
    const [italy, far] = pages;
    // The one that comes last lays them together.
    if (!italy) return;
    picture ??= emptyPicture();
    picture.resource = far ? below(italy, far) : italy;
    picture.resize(italy.width, italy.height + (far?.height ?? 0));
    picture.update();
  });
function below(italy: HTMLImageElement, far: HTMLImageElement) {
  const paper = Object.assign(document.createElement('canvas'), {
    width: italy.width,
    height: italy.height + far.height,
  });
  const pen = paper.getContext('2d')!;
  pen.drawImage(italy, 0, 0);
  pen.drawImage(far, 0, italy.height);
  return paper;
}
export const roofs = fileOf(address, 0);
/** Nothing as long as no town outside Italy was open. */
export let farRoofs: PictureFile | undefined;
export function addRoofs({ address, sheets }: Roofs) {
  all.push(...sheets);
  farRoofs = fileOf(address, 1);
}
let mapNow: Pick<MapDef, 'land'> = {};
/** The town on the screen lies on this map. */
export const snowsIn = (map: Pick<MapDef, 'land'>) => {
  mapNow = map;
};
/** The files that snow on this map needs. */
export const roofsFor = ({ land }: Pick<MapDef, 'land'>) => (land && farRoofs ? [roofs, farRoofs] : [roofs]);
/** For each picture with snow in it. */
export function roofPicture(): TextureSource {
  for (const file of roofsFor(mapNow)) if (!file.isInPlace) file.bring().catch(() => {});
  picture ??= emptyPicture();
  return picture;
}
