// The roofs of all buildings in one small picture: art/roofs.py asks the models where they are, so that no red wall is taken for
// a roof. It has half the size of a sheet, and each sheet with a roof has one bit of it, sixteen on a page. Sixteen bits further on lies what is painted green, so that no shutter is taken for a leaf. It waits until the first snow.
import { ImageSource, type TextureSource } from 'pixi.js';
import { sheets } from '../../art/out/roofs.json';
import address from '../../art/out/roofs.webp';

/** The number of the roofs of a sheet, from 1 on. 0 = nothing on it has a roof. */
export const roofsOf = (sheet: number) => sheets.indexOf(sheet) + 1;

let picture: ImageSource | undefined;
export function roofPicture(): TextureSource {
  if (picture) return picture;
  // Until it is unpacked there are no roofs.
  const empty = Object.assign(document.createElement('canvas'), { width: 1, height: 1 });
  const source = new ImageSource({
    resource: empty,
    scaleMode: 'nearest',
    alphaMode: 'no-premultiply-alpha',
  });
  source.autoGarbageCollect = false;
  picture = source;
  const image = new Image();
  image.onload = () => {
    source.resource = image;
    source.resize(image.width, image.height);
    source.update();
  };
  image.src = address;
  return source;
}
