// The shield of a band. The sheet has one pale shield for all of them, and warShields.json says which numbers of the palette are its field
// and where its sign lies. Here each band gets its colour and its sign, once for each picture that shows. They share a few pages, so that
// a whole fight still goes to the card in one piece.
import { ImageSource, Rectangle, type Sprite, Texture } from 'pixi.js';
import palette from '../../../art/out/palette.json';
import { SIGNS } from '../../data/look';
import { numbersOf } from '../art';
import shields from '../warShields.json';
import { MARKS } from './marks';

const FIELD = new Set(shields.FIELD);
/** [x, y, pixels that a row climbs in a hundred], for each picture and each side. 0: no sign shows. */
const PLACES = shields.signs as unknown as Record<string, (number[] | 0)[][]>;
const PAGE = 512;
interface Page {
  source: ImageSource;
  pen: CanvasRenderingContext2D;
  /** Where the next one goes, and how high this row is. */
  x: number;
  y: number;
  high: number;
}
const pages: Page[] = [];
const drawn = new Map<string, { texture: Texture; anchorX: number; anchorY: number }>();

function roomFor(width: number, height: number): Page {
  let page = pages.at(-1);
  if (page && page.x + width > PAGE) Object.assign(page, { x: 0, y: page.y + page.high, high: 0 });
  if (!page || page.y + height > PAGE) {
    const canvas = Object.assign(document.createElement('canvas'), { width: PAGE, height: PAGE });
    page = {
      source: new ImageSource({ resource: canvas, scaleMode: 'nearest' }),
      pen: canvas.getContext('2d')!,
      x: 0,
      y: 0,
      high: 0,
    };
    pages.push(page);
  }
  page.high = Math.max(page.high, height);
  return page;
}
const rgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
/** The light of a pixel stays, and only the colour changes. */
const lightOf = (n: number) => {
  const [red, green, blue] = palette[n];
  return (0.3 * red + 0.59 * green + 0.11 * blue) / 235;
};

function draw(name: string, sign: number) {
  const picture = numbersOf(name);
  if (!picture) return undefined;
  const { numbers, width, height, anchorX, anchorY } = picture;
  const { colour, mark } = SIGNS[sign % SIGNS.length];
  const [field, dots] = [rgb(colour), rgb(mark)];
  const image = new ImageData(width, height);
  const paint = (i: number, tone: number[], light: number, alpha: number) => {
    for (let c = 0; c < 3; c++) image.data[4 * i + c] = Math.min(255, Math.round(tone[c] * light));
    image.data[4 * i + 3] = alpha;
  };
  numbers.forEach((n, i) => {
    if (FIELD.has(n)) paint(i, field, lightOf(n), 255);
    else paint(i, palette[n], 1, palette[n][3]);
  });
  // "Pshield_levy_ready_0_1": the picture 0 of "levy_ready", side 1.
  const parts = name.slice('Pshield_'.length).split('_');
  const side = Number(parts.pop());
  const frame = Number(parts.pop());
  const at = PLACES[parts.join('_')]?.[frame]?.[side];
  if (at) {
    const rows = MARKS[sign % MARKS.length];
    rows.forEach((row, j) => {
      [...row].forEach((dot, k) => {
        if (dot !== '#') return;
        const x = anchorX + at[0] + k - 3;
        const y = anchorY + at[1] + j - 3 - Math.round(((k - 3) * at[2]) / 100);
        const i = y * width + x;
        // Only on the field, so that a sign never lies on the rim or beside the shield.
        if (x >= 0 && x < width && FIELD.has(numbers[i]))
          paint(i, dots, Math.min(1, lightOf(numbers[i]) + 0.15), 255);
      });
    });
  }
  return keep(image, anchorX, anchorY);
}
function keep(image: ImageData, anchorX: number, anchorY: number) {
  const { width, height } = image;
  const page = roomFor(width + 1, height + 1);
  page.pen.putImageData(image, page.x, page.y);
  page.source.update();
  const texture = new Texture({ source: page.source, frame: new Rectangle(page.x, page.y, width, height) });
  page.x += width + 1;
  return { texture, anchorX, anchorY };
}

/** False as long as the sheet is not unpacked: then the picture of the sheet shows for a moment. */
export function showShield(body: Sprite, name: string, sign: number): boolean {
  const key = `${name} ${sign}`;
  let one = drawn.get(key);
  if (!one) {
    one = draw(name, sign);
    if (!one) return false;
    drawn.set(key, one);
  }
  body.texture = one.texture;
  body.pivot.set(one.anchorX, one.anchorY);
  return true;
}
/** For a check: sheets on the card. */
export const shieldSheets = () => pages.length;
/** The fight is over, or another town has other bands. Nothing of this stays on the card. */
export function forgetShields() {
  if (!pages.length) return;
  for (const { texture } of drawn.values()) texture.destroy();
  for (const { source } of pages) source.destroy();
  drawn.clear();
  pages.length = 0;
}
