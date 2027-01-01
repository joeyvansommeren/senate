// A year of the annals as a picture file: the town, one line and three numbers on papyrus. It is made in the page and
// goes to the downloads of the player, and nowhere else.

import { LOAD } from '../data/goods';
import { ANNALS, number, yearName } from '../data/text';
import { annalWords } from '../sim/annals';
import { shownYear } from '../sim/calendar';
import { mapWords } from '../sim/freePlay';
import type { Town } from '../sim/town';
import type { AnnalYear } from '../sim/types';
import { nameOfYear } from './dates';
import { download } from './dom';

/** Margin around the picture. */
const EDGE = 100;
const FOOT = 250;
const LINE = { size: 38, high: 50 };
const SMALL = 28;

/** Breaks the words into lines that fit. */
export function wrap(words: string, fits: (line: string) => boolean): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of words.split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (!line || fits(longer)) line = longer;
    else {
      lines.push(line);
      line = word;
    }
  }
  return line ? [...lines, line] : lines;
}

/** The same lines, all about as long: no word stands alone below the others. */
export function balance(words: string, widthOf: (line: string) => number, width: number): string[] {
  const inWidth = (most: number) => wrap(words, (line) => widthOf(line) <= most);
  const { length } = inWidth(width);
  let [low, high] = [0, width];
  while (high - low > 4) {
    const middle = (low + high) / 2;
    if (inWidth(middle).length > length) low = middle;
    else high = middle;
  }
  return inWidth(high);
}

/** "arretium-open-19-bce.jpg" */
export const fileNameOf = (map: string, year: number) =>
  `${map}-${yearName(year)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')}.jpg`;

export async function drawPostcard(town: Town, one: AnnalYear, picture: Blob): Promise<Blob | null> {
  const photo = await createImageBitmap(picture);
  const { width, height } = photo;
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: width + 2 * EDGE, height: height + EDGE + FOOT });
  const pen = canvas.getContext('2d')!;
  const style = getComputedStyle(document.documentElement);
  const colour = (name: string) => style.getPropertyValue(`--${name}`).trim();
  pen.fillStyle = colour('papyrus');
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.strokeStyle = colour('walnut');
  pen.lineWidth = 6;
  pen.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);
  pen.strokeRect(EDGE - 2, EDGE - 2, width + 4, height + 4);
  pen.strokeStyle = colour('bronze');
  pen.lineWidth = 2;
  pen.strokeRect(34, 34, canvas.width - 68, canvas.height - 68);
  pen.drawImage(photo, EDGE, EDGE);
  photo.close();

  const font = getComputedStyle(document.body).fontFamily;
  const [left, right] = [EDGE, EDGE + width];
  const loads = Math.round(one.sold / LOAD);
  pen.textBaseline = 'alphabetic';
  pen.fillStyle = colour('ink');
  pen.font = `${LINE.size}px ${font}`;
  let y = EDGE + height + 74;
  for (const line of balance(
    annalWords(one, town.map, town.state.freePlay?.names?.family),
    (words) => pen.measureText(words).width,
    width,
  )) {
    pen.fillText(line, left, y);
    y += LINE.high;
  }
  y = canvas.height - 62;
  pen.font = `700 ${SMALL}px ${font}`;
  const place = `${mapWords(town).name}, ${nameOfYear(town, one.year)}`;
  pen.fillStyle = colour('roof-red');
  pen.fillText(place, left, y);
  pen.font = `${SMALL}px ${font}`;
  pen.fillStyle = colour('dim');
  pen.textAlign = 'right';
  const facts = [
    `${number(one.people)} ${ANNALS.people}`,
    loads > 0 && `${number(loads)} ${loads === 1 ? ANNALS.soldOne : ANNALS.sold}`,
  ];
  pen.fillText(facts.filter(Boolean).join(', '), right, y);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.93));
}

export async function savePostcard(town: Town, one: AnnalYear, picture: Blob) {
  const file = await drawPostcard(town, one, picture);
  if (!file) return;
  download(file, fileNameOf(town.map.key, shownYear(town, one.year)));
}
