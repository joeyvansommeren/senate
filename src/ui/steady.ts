// At speed 10 the ledger changes four times a second. Under a moving pointer its rows keep their places, so that a click
// goes to the row that the player saw: numbers go on, what is gone turns grey, and what is new waits for a moment.
import { blurInside, matchNode } from './dom';

/** Somebody who moves the pointer is on his way to a row. Who rests for so long only reads. */
const ON_THE_WAY = 3000;
let movedAt = Number.NEGATIVE_INFINITY;

export function watchPointer(box: HTMLElement) {
  box.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') movedAt = performance.now();
  });
  // The answer to a click comes at once.
  for (const done of ['click', 'pointerleave']) box.addEventListener(done, letGo, true);
}
export const letGo = () => {
  movedAt = Number.NEGATIVE_INFINITY;
};
const isOnTheWay = () => performance.now() - movedAt < ON_THE_WAY;

/** What a row is about, without its numbers. Two rows about the same thing count on. */
function rowsOf(page: Element): Map<string, HTMLElement> {
  const rows = new Map<string, HTMLElement>();
  for (const row of page.querySelectorAll<HTMLElement>('tr')) {
    const { key, id, good } = row.dataset;
    const name = key ?? id ?? good ?? row.querySelector('th, td')?.textContent?.replace(/[\d.,]+/g, '');
    let one = `${row.className.replace(' gone', '')} ${name}`;
    while (rows.has(one)) one += '+';
    rows.set(one, row);
  }
  return rows;
}

/** True if the rows of this page had to wait. Then only what stands there already is made new. */
export function keepRows(page: Element | null, wanted: Element | null): boolean {
  if (!page || !wanted || !isOnTheWay()) return false;
  if (page.getAttribute('data-key') !== wanted.getAttribute('data-key')) return false;
  const [now, next] = [rowsOf(page), rowsOf(wanted)];
  if ([...now.keys()].join('\n') === [...next.keys()].join('\n')) return false;
  for (const [name, row] of now) {
    const other = next.get(name);
    if (other) matchNode(row, other);
    else {
      blurInside(row);
      row.classList.add('gone');
      row.inert = true;
    }
  }
  return true;
}
