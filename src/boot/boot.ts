// The code of the game and its pictures stand in the page as text: see bytes.ts and build.ts. This program stands behind them
// and is not packed. While the code is unpacked, the pictures that every town needs get ready beside the page, and the
// patterns of the land too (patterns.ts), so that the game waits for nothing.

import { PAGE_OPEN } from '../data/text/page-open';
import { fromText, partSum } from './bytes';
import { renameAll } from './oldName';
import { PACKED_PICTURE_ERROR, type PackedSheet, type PageParts, type SheetPicture } from './pageParts';
import { problem as reportProblem } from './problems';

/** Takes a part out of the page. Its text is not needed any more after that. */
function take(name: string) {
  const element = document.querySelector<HTMLElement>(`script[data-part="${name}"]`);
  if (!element) throw new Error(`The page has no part "${name}"`);
  const text = element.textContent!;
  const size = Number(element.dataset.size);
  element.remove();
  if (!Number.isSafeInteger(size) || size <= 0 || size > (text.length * 14) / 8)
    throw new Error(`The size of "${name}" is invalid`);
  const bytes = fromText(text, size);
  if (partSum(bytes) !== Number(element.dataset.sum)) throw new Error(`The part "${name}" is damaged`);
  return bytes;
}

/** Chrome and Edge unpack a bitmap beside the page and give it to the graphics card as it is, which saves a quarter of the
 * start. Safari and Firefox unpack a bitmap in the page itself, and there an image is quicker. */
const isChromium = 'userAgentData' in navigator;
async function unpack(file: Blob): Promise<SheetPicture> {
  if (isChromium && typeof createImageBitmap === 'function') return createImageBitmap(file);
  const picture = new Image();
  const url = URL.createObjectURL(file);
  try {
    picture.src = url;
    await picture.decode();
    return picture;
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function readSheet(number: number): Promise<PackedSheet> {
  const name = `sheet${number}`;
  try {
    const file = new Blob([take(name)], { type: 'image/webp' });
    return { picture: await unpack(file), file };
  } catch (problem) {
    document.getElementById('packed-picture-problem')!.hidden = false;
    const error = new Error(`Could not read "${name}"`, { cause: problem });
    error.name = PACKED_PICTURE_ERROR;
    reportProblem('picture', error);
    throw error;
  }
}
/** The sheets that every town needs, until the game takes them. */
const first = new Map<number, Promise<PackedSheet>>();
function takeSheet(number: number) {
  const sheet = first.get(number) ?? readSheet(number);
  first.delete(number);
  return sheet;
}

async function startGame() {
  const stage = document.getElementById('stage')!;
  let inflate: DecompressionStream;
  try {
    inflate = new DecompressionStream('deflate-raw');
  } catch {
    stage.textContent = PAGE_OPEN.oldBrowser;
    return;
  }
  const packed = new Blob([take('code')]).stream().pipeThrough(inflate);
  const code = document.createElement('script');
  code.type = 'module';
  code.textContent = await new Response(packed).text();
  document.body.append(code);
}

renameAll();
globalThis.pageParts = { takeSheet, unpack, ...globalThis.patterns } satisfies PageParts;
startGame().catch((problem) => {
  document.getElementById('stage')!.textContent = PAGE_OPEN.damagedCode;
  reportProblem('window', problem);
});
// A reader of the book needs no landscape, and unpacks only the sheets of the pages that it opens.
if (globalThis.patterns)
  for (const element of document.querySelectorAll<HTMLElement>('script[data-first]')) {
    const number = Number(element.dataset.part!.replace('sheet', ''));
    const sheet = readSheet(number);
    // The game hears of it when it takes the sheet.
    sheet.catch(() => {});
    first.set(number, sheet);
  }
