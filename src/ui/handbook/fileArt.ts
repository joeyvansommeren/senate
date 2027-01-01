// The separate book needs no map or graphics card. Only unpack the sheets a reader actually visits.
import palette from '../../../art/out/palette.json';
import type { SheetPicture } from '../../boot/pageParts';
import type { bookParts } from './bookArt';

declare const BOOK_ART: {
  parts: Record<string, ReturnType<typeof bookParts>>;
  rows: Record<string, number[]>;
  ground: number[];
  PATCH: number;
  TILE_X: number;
  TILE_Y: number;
};
const { parts, rows, ground, PATCH, TILE_X, TILE_Y } = BOOK_ART;

export { PATCH, TILE_X, TILE_Y };
export const groundPalette = () => ground;

const sheets = new Map<number, Promise<SheetPicture>>();
function sheet(id: number) {
  if (!sheets.has(id))
    sheets.set(
      id,
      globalThis.pageParts!.takeSheet(id).then(({ picture }) => picture),
    );
  return sheets.get(id)!;
}

async function picture(key: string) {
  const pieces = parts[key].map(({ name, at, tint }) => {
    const [id, x, y, w, h, footX, footY] = rows[name];
    return { sheet: sheet(id), x, y, w, h, u: at[0] - footX, v: at[1] - footY, tint };
  });
  const left = -Math.min(...pieces.map((p) => p.u));
  const top = -Math.min(...pieces.map((p) => p.v));
  const width = left + Math.max(...pieces.map((p) => p.u + p.w));
  const height = top + Math.max(...pieces.map((p) => p.v + p.h));
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const pen = canvas.getContext('2d')!;
  const part = document.createElement('canvas');
  const brush = part.getContext('2d', { willReadFrequently: true })!;
  for (const { sheet, x, y, w, h, u, v, tint } of pieces) {
    part.width = w;
    part.height = h;
    brush.drawImage(await sheet, x, y, w, h, 0, 0, w, h);
    const pixels = brush.getImageData(0, 0, w, h);
    const { data } = pixels;
    for (let i = 0; i < data.length; i += 4) {
      data.set(palette[data[i]], i);
      if (tint !== undefined) for (let c = 0; c < 3; c++) data[i + c] *= ((tint >> (16 - 8 * c)) & 255) / 255;
    }
    brush.putImageData(pixels, 0, 0);
    pen.drawImage(part, left + u, top + v);
  }
  return { url: canvas.toDataURL(), width, height, left, top };
}

const pictures = new Map<string, ReturnType<typeof picture>>();
export function bookPicture(name: string, _isOpen: () => boolean) {
  if (!pictures.has(name)) pictures.set(name, picture(name));
  return pictures.get(name)!;
}
