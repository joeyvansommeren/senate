// The code of the game and its pictures stand in the page as text: see bytes.ts and build.ts. On a website they lie in files beside
// a small page: see parts.ts. This program stands behind them and is not packed. While the code is unpacked, the pictures that every
// town needs get ready beside the page, and the patterns of the land too (patterns.ts), so that the game waits for nothing.

import { PAGE_OPEN } from '../data/text/page-open';
import { renameAll } from './oldName';
import { PACKED_PICTURE_ERROR, type PackedSheet, type PageParts, type SheetPicture } from './pageParts';
import { comesFromFile, isWhole, shareOf, take } from './parts';
import { problem as reportProblem } from './problems';

/** Chrome and Edge unpack a bitmap beside the page and give it to the graphics card as it is, which saves a quarter of the
 * start. Safari and Firefox unpack a bitmap in the page itself, and there an image is quicker. */
const isChromium = 'userAgentData' in navigator;
async function unpackNow(file: Blob): Promise<SheetPicture> {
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
/** An unpacked sheet takes 16 MB until the graphics card has it. So never more than two at a time. */
const AT_ONCE = 2;
let busy = 0;
const inLine: (() => void)[] = [];
async function unpack(file: Blob): Promise<SheetPicture> {
  if (busy === AT_ONCE) await new Promise<void>((go) => inLine.push(go));
  else busy++;
  try {
    // A computer with little memory may refuse once.
    return await unpackNow(file).catch(async () => {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return unpackNow(file);
    });
  } finally {
    // The next one takes this place.
    const next = inLine.shift();
    if (next) next();
    else busy--;
  }
}

/** Files that are on their way, or here. Each one stays until it is unpacked: nobody can fetch it a second time. */
const files = new Map<string, Promise<Blob>>();
function fileOf(name: string) {
  let file = files.get(name);
  if (!file) {
    file = take(name).then((bytes) => new Blob([bytes], { type: 'image/webp' }));
    files.set(name, file);
    // The next one who asks tries again.
    file.catch(() => files.delete(name));
  }
  return file;
}
/** On a website the game itself says what is missing, because it can ask for it again. */
function failed(name: string, problem: unknown) {
  if (isWhole) document.getElementById('packed-picture-problem')!.hidden = false;
  const error = new Error(`Could not read "${name}"`, { cause: problem });
  error.name = PACKED_PICTURE_ERROR;
  reportProblem('picture', error);
  return error;
}
async function readSheet(number: number): Promise<PackedSheet> {
  const name = `sheet${number}`;
  try {
    const file = await fileOf(name);
    const picture = await unpack(file);
    files.delete(name);
    return { picture, file };
  } catch (problem) {
    throw failed(name, problem);
  }
}
/** A picture that is no sheet: see src/view/pictureFiles.ts. The browser unpacks it where it is used. */
const takePicture = (name: string) =>
  fileOf(name).catch((problem) => {
    throw failed(name, problem);
  });
/** The sheets that every town needs, until the game takes them. */
const first = new Map<number, Promise<PackedSheet>>();
function takeSheet(number: number) {
  const sheet = first.get(number) ?? readSheet(number);
  first.delete(number);
  return sheet;
}

/** Without its code or its first pictures there is no game. */
function sayNotHere() {
  const stage = document.getElementById('stage')!;
  if (isWhole) {
    stage.textContent = PAGE_OPEN.damagedCode;
    return;
  }
  const again = Object.assign(document.createElement('button'), { textContent: PAGE_OPEN.again });
  again.addEventListener('click', () => location.reload());
  const box = Object.assign(document.createElement('div'), { className: 'box' });
  box.setAttribute('role', 'alert');
  box.append(Object.assign(document.createElement('p'), { textContent: PAGE_OPEN.notHere }), again);
  stage.replaceChildren(box);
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
  const packed = new Blob([await take('code')]).stream().pipeThrough(inflate);
  const code = document.createElement('script');
  code.type = 'module';
  code.textContent = await new Response(packed).text();
  document.body.append(code);
}

renameAll();
globalThis.pageParts = {
  takeSheet,
  takePicture,
  unpack,
  isWhole,
  isHere: (number) => !comesFromFile(`sheet${number}`),
  shareOf,
  ...globalThis.patterns,
} satisfies PageParts;
startGame().catch((problem) => {
  sayNotHere();
  reportProblem('window', problem);
});
// A reader of the book needs no landscape, and unpacks only the sheets of the pages that it opens.
if (globalThis.patterns)
  for (const element of document.querySelectorAll<HTMLElement>('script[data-first]')) {
    const number = Number(element.dataset.part!.replace('sheet', ''));
    const sheet = readSheet(number);
    // The game hears of it when it takes the sheet.
    sheet.catch(sayNotHere);
    first.set(number, sheet);
  }
