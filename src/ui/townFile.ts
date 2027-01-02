// Towns as one file on the disk, and back. The file begins with a line that names it, then comes the list of all parts with
// their length and their sum, and then the parts, one behind the other: so a file that was cut or changed is found before
// anything of it is used. This only knows the form. disk.ts knows the towns of this browser.
import { isFrame } from './annalFrame';
import type { AnnalPicture } from './annalPictures';

/** The saves of one town, as they lie in the browser, and the pictures of its years. */
export interface FileTown {
  saves: { name: string; text: string }[];
  pictures: Omit<AnnalPicture, 'game'>[];
  /** The browser did not give the pictures when the file was made. */
  lacksPictures?: true;
}
export interface TownFile {
  towns: FileTown[];
  /** The lamps and the best numbers, by their key. */
  marks: Record<string, string>;
}
/** Another file, one that lost a piece, or one from a newer version of the game. */
export type FileProblem = 'other' | 'broken' | 'version';

const NAME = 'senate-towns';
/** Files from before 31 December 2026. */
const OLD_NAME = 'emperor-towns';
const VERSION = 1;
/** Nobody has a list or a save of this size. Whoever sends one wants to fill the memory. */
const LONGEST = { file: 1_000_000_000, line: 64, list: 5_000_000, save: 5_000_000, picture: 5_000_000 };
const MOST = { towns: 60, saves: 60, pictures: 100, pixels: 2400 };
/** The reader has a fixed limit. A browser can hold more towns now that one map may have many. Two that belong together stand beside each
 * other in the list, and never come into two files. */
export function townGroups<T>(towns: T[], belong: (one: T, next: T) => boolean = () => false): T[][] {
  const groups = [];
  for (let i = 0, end = 0; i < towns.length; i = end) {
    end = Math.min(i + MOST.towns, towns.length);
    if (end < towns.length && belong(towns[end - 1], towns[end])) end--;
    groups.push(towns.slice(i, end));
  }
  return groups;
}

/** The only kind that the game makes: see darkroom.ts. */
const PICTURE = 'image/jpeg';

interface Part {
  bytes: number;
  sum: number;
}
interface List {
  marks: Record<string, string>;
  towns: {
    saves: (Part & { name: string })[];
    pictures: { year: number; about: object; picture: Part; small: Part }[];
    lacksPictures?: true;
  }[];
}

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let sum = n;
  for (let i = 0; i < 8; i++) sum = sum & 1 ? 0xedb88320 ^ (sum >>> 1) : sum >>> 1;
  return sum;
});
/** CRC-32: it finds a changed or a missing piece. It is no seal, so what comes out is still checked like any save. */
function sumOf(bytes: Uint8Array): number {
  let sum = 0xffffffff;
  for (const byte of bytes) sum = TABLE[(sum ^ byte) & 255] ^ (sum >>> 8);
  return (sum ^ 0xffffffff) >>> 0;
}
const sumOfBlob = async (blob: Blob) => sumOf(new Uint8Array(await blob.arrayBuffer()));

/** One picture after the other, so that fifty large ones do not lie in the memory twice. */
export async function packTowns({ towns, marks }: TownFile): Promise<Blob> {
  const parts: Blob[] = [];
  const add = async (blob: Blob): Promise<Part> => {
    parts.push(blob);
    return { bytes: blob.size, sum: await sumOfBlob(blob) };
  };
  const list: List = { marks, towns: [] };
  for (const { saves, pictures, lacksPictures } of towns) {
    const town: List['towns'][number] = { saves: [], pictures: [], ...(lacksPictures && { lacksPictures }) };
    for (const { name, text } of saves) town.saves.push({ name, ...(await add(new Blob([text]))) });
    for (const { year, picture, small, ...about } of pictures)
      town.pictures.push({
        year,
        about,
        picture: await add(picture),
        small: await add(small),
      });
    list.towns.push(town);
  }
  const text = new Blob([JSON.stringify(list)]);
  return new Blob([`${NAME} ${VERSION} ${text.size} ${await sumOfBlob(text)}\n`, text, ...parts], {
    type: 'application/octet-stream',
  });
}

const isCount = (n: unknown, most: number) => Number.isSafeInteger(n) && Number(n) >= 0 && Number(n) <= most;

/** Width and height of a JPEG stand in its first pieces, so nobody has to unfold a picture to learn that it is too large. */
function sizeOf(bytes: Uint8Array): [width: number, height: number] | undefined {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined;
  for (let at = 2; at + 9 < bytes.length; ) {
    if (bytes[at] !== 0xff) return undefined;
    const kind = bytes[at + 1];
    const two = (from: number) => bytes[from] * 256 + bytes[from + 1];
    // The frame, in all its forms. C4, C8 and CC are tables.
    if (kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind)) return [two(at + 7), two(at + 5)];
    at += 2 + two(at + 2);
  }
  return undefined;
}
const hasDoubles = (list: unknown[]) => new Set(list).size !== list.length;

/** Nothing in the file is taken on trust. */
export async function unpackTowns(file: Blob): Promise<TownFile | FileProblem> {
  let start: string;
  try {
    start = await file.slice(0, LONGEST.line).text();
  } catch {
    return 'broken';
  }
  const end = start.indexOf('\n');
  const name = [NAME, OLD_NAME].find((one) => start.startsWith(`${one} `));
  if (!name) return 'other';
  const header = /^([1-9]\d*) ([1-9]\d*) (\d+)$/.exec(start.slice(name.length + 1, end));
  if (end < 0 || !header) return 'broken';
  const [, version, bytes, sum] = header;
  if (Number(version) > VERSION) return 'version';
  if (file.size > LONGEST.file) return 'broken';
  let at = end + 1;
  /** The next piece, if it is there and whole. */
  const take = async (part: Part, most: number, type = '') => {
    if (!isCount(part.bytes, most) || at + part.bytes > file.size) throw new Error('cut');
    const piece = file.slice(at, at + part.bytes, type);
    at += part.bytes;
    const inside = new Uint8Array(await piece.arrayBuffer());
    if (sumOf(inside) !== part.sum) throw new Error('changed');
    return { piece, inside };
  };
  const read = async (part: Part, most: number) => new TextDecoder().decode((await take(part, most)).inside);
  const draw = async (part: Part) => {
    const { piece, inside } = await take(part, LONGEST.picture, PICTURE);
    const size = sizeOf(inside);
    if (!size || size.some((n) => n < 1 || n > MOST.pixels)) throw new Error('no picture');
    return piece;
  };
  try {
    const list: List = JSON.parse(await read({ bytes: Number(bytes), sum: Number(sum) }, LONGEST.list));
    const towns: FileTown[] = [];
    if (list.towns.length > MOST.towns) throw new Error('too many');
    for (const { saves, pictures, lacksPictures } of list.towns) {
      const town: FileTown = { saves: [], pictures: [], ...(lacksPictures === true && { lacksPictures }) };
      if (saves.length > MOST.saves || pictures.length > MOST.pictures) throw new Error('too many');
      if (hasDoubles(saves.map(({ name }) => name)) || hasDoubles(pictures.map(({ year }) => year)))
        throw new Error('twice');
      for (const save of saves)
        town.saves.push({ name: String(save.name), text: await read(save, LONGEST.save) });
      for (const { year, about, picture, small } of pictures) {
        if (!Number.isInteger(year)) throw new Error('no year');
        const { rank, tick, frame } = about as Partial<AnnalPicture>;
        town.pictures.push({
          year,
          ...(Number.isFinite(rank) && { rank }),
          ...(Number.isFinite(tick) && { tick }),
          ...(isFrame(frame) && { frame }),
          picture: await draw(picture),
          small: await draw(small),
        });
      }
      towns.push(town);
    }
    // Something behind the last part does not belong to it.
    if (at !== file.size) throw new Error('longer');
    const marks = Object.entries(list.marks ?? {}).filter(
      ([key, mark]) => /^(plate|best)-[\w-]+(\/[\w-]+)?$/.test(key) && typeof mark === 'string',
    );
    return { towns, marks: Object.fromEntries(marks) };
  } catch {
    return 'broken';
  }
}
