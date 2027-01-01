// The one way to a part of the game: its code or a sheet of pictures. The complete game carries each part in the page as text.
// The small page of the website names a file for it in data-file. Both say how many bytes it has and what their sum is.
import { fromText, partSum } from './bytes';

const partAt = (name: string) => document.querySelector<HTMLElement>(`script[data-part="${name}"]`);
/** Bytes of each part that has a file. */
const sizes = new Map<string, number>();
/** What the page needs before it can begin. */
const begins = new Set<string>();
for (const { dataset } of document.querySelectorAll<HTMLElement>('script[data-file]')) {
  sizes.set(dataset.part!, Number(dataset.size));
  if ('first' in dataset || dataset.part === 'code') begins.add(dataset.part!);
}
export const isWhole = !sizes.size;
/** Is this part still to be fetched? */
export const comesFromFile = (name: string) => !!partAt(name)?.dataset.file;

/** Takes a part out of the page. Its text is not needed any more after that. A file stays in the list until all of it is here. */
export async function take(name: string): Promise<Uint8Array<ArrayBuffer>> {
  const element = partAt(name);
  if (!element) throw new Error(`The page has no part "${name}"`);
  if (element.dataset.file) return fetchPart(name, element);
  const text = element.textContent!;
  const size = Number(element.dataset.size);
  element.remove();
  if (!Number.isSafeInteger(size) || size <= 0 || size > (text.length * 14) / 8)
    throw new Error(`The size of "${name}" is invalid`);
  return checked(name, element, fromText(text, size));
}
function checked(name: string, { dataset }: HTMLElement, bytes: Uint8Array<ArrayBuffer>) {
  if (bytes.length !== Number(dataset.size) || partSum(bytes) !== Number(dataset.sum))
    throw new Error(`The part "${name}" is damaged`);
  return bytes;
}

/** Milliseconds before the second and the third try. */
const WAITS = [700, 2500];
/** A connection that says nothing for so long is dead. */
const QUIET = 20_000;
/** Bytes of each part that are here. */
const here = new Map<string, number>();
async function fetchPart(name: string, element: HTMLElement) {
  for (let tries = 0; ; tries++)
    try {
      const bytes = checked(name, element, await fetchOnce(name, element, tries > 0));
      element.remove();
      return bytes;
    } catch (problem) {
      here.delete(name);
      if (tries === WAITS.length) throw problem;
      await new Promise((resolve) => setTimeout(resolve, WAITS[tries]));
    }
}
async function fetchOnce(name: string, { dataset }: HTMLElement, isAgain: boolean) {
  const size = Number(dataset.size);
  const stop = new AbortController();
  let silence: ReturnType<typeof setTimeout> | undefined;
  const listen = () => {
    clearTimeout(silence);
    silence = setTimeout(() => stop.abort(), QUIET);
  };
  listen();
  try {
    // The browser keeps a file for a year, also a damaged one. So a second try goes round what it keeps.
    const answer = await fetch(dataset.file!, { signal: stop.signal, cache: isAgain ? 'reload' : 'default' });
    if (!answer.ok || !answer.body) throw new Error(`The file of "${name}" is not there: ${answer.status}`);
    const bytes = new Uint8Array(size);
    let at = 0;
    const reader = answer.body.getReader();
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
      listen();
      if (at + next.value.length > size) throw new Error(`The file of "${name}" is too long`);
      bytes.set(next.value, at);
      at += next.value.length;
      here.set(name, at);
    }
    if (at < size) throw new Error(`The file of "${name}" broke off`);
    return bytes;
  } finally {
    clearTimeout(silence);
    // What is still on its way after a fault is of no use.
    stop.abort();
  }
}

/** How much of these parts is here, from 0 to 1. Without names: of all that the page needs before it can begin. */
export function shareOf(sheets?: number[]) {
  let all = 0;
  let there = 0;
  for (const name of sheets?.map((number) => `sheet${number}`) ?? begins) {
    all += sizes.get(name) ?? 0;
    there += here.get(name) ?? 0;
  }
  return all ? there / all : 1;
}
