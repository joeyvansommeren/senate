// From points to picture files, beside the game: a worker does it, so that no picture of the game waits. A browser that
// allows no worker does it here, a little later than the rest.
import { pictureFrom } from './pictureWorker';

export interface Developed {
  picture: Blob;
  /** The same, as large as a stamp. */
  small: Blob;
}
interface Order {
  points: Uint8ClampedArray<ArrayBuffer>;
  width: number;
  height: number;
  /** The width of the stamp, and the part of the picture that it shows: a whole town on a stamp is a few red dots. */
  stamp: number;
  shows: number;
  quality: number;
}

/** This function runs in the worker too, as text. So it may use nothing from outside but what it is given. */
async function develop(
  { points, width, height, stamp, shows, quality }: Order,
  newCanvas: (width: number, height: number) => OffscreenCanvas | HTMLCanvasElement,
  toFile: (canvas: never, quality: number) => Promise<Blob | null>,
) {
  const whole = newCanvas(width, height);
  const pen = whole.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  pen.putImageData(new ImageData(points, width, height), 0, 0);
  const small = newCanvas(stamp, Math.round((stamp * height) / width));
  const smallPen = small.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  smallPen.imageSmoothingQuality = 'high';
  const [across, down] = [width * shows, height * shows];
  const [left, top] = [(width - across) / 2, (height - down) / 2];
  smallPen.drawImage(whole, left, top, across, down, 0, 0, small.width, small.height);
  return { picture: await toFile(whole as never, quality), small: await toFile(small as never, quality) };
}

const TYPE = 'image/jpeg';
const WORKER = `
const develop = ${develop};
onmessage = async ({ data }) => {
  // Nobody outside hears an error in here, so it goes out as an answer.
  try {
    postMessage(await develop(data, (w, h) => new OffscreenCanvas(w, h), (c, quality) => c.convertToBlob({ type: '${TYPE}', quality })));
  } catch (error) {
    postMessage(error instanceof Error ? error : new Error());
  }
};`;

async function here(order: Order): Promise<Developed | null> {
  const files = await develop(
    order,
    (width, height) => Object.assign(document.createElement('canvas'), { width, height }),
    (canvas: HTMLCanvasElement, quality) => new Promise((resolve) => canvas.toBlob(resolve, TYPE, quality)),
  );
  return files.picture && files.small ? (files as Developed) : null;
}
/** Null if this browser makes no files of pictures. */
export async function developPicture(order: Order): Promise<Developed | null> {
  try {
    const made = await pictureFrom<Developed | null>(WORKER, order);
    if (made?.picture && made.small) return made;
  } catch {
    // A browser may refuse workers for a file on disk.
  }
  return here(order).catch(() => null);
}
