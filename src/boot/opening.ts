// The first thing on the page. On a website the game arrives in parts, and this bar shows how much of it is here: of the page
// itself, or of the files beside a small page. From a disk all of it is there at once, and nobody sees the bar: it waits a moment before it shows (index.html).
import './pageParts';

const box = document.getElementById('opening')!;
const bar = box.querySelector<HTMLElement>('[role=progressbar]')!;
const total = Number(box.dataset.total);
/** The parts are files, and the page has only their names. */
const isSmall = 'files' in box.dataset;
/** Taken parts leave the page, so what was once here is remembered. */
const arrived = new Map<string, number>();

function look() {
  if ('game' in window) return box.remove();
  // The words of the other parts say what is wrong. No bar may stand beside them.
  if (document.getElementById('stage')!.textContent) return box.remove();
  for (const { dataset } of document.querySelectorAll<HTMLElement>('script[data-part]'))
    arrived.set(dataset.part!, Number(dataset.size));
  const ofPage = Math.min(1, [...arrived.values()].reduce((sum, size) => sum + size, 0) / total);
  const share = isSmall ? (globalThis.pageParts?.shareOf() ?? 0) : ofPage;
  bar.style.setProperty('--share', String(share));
  bar.setAttribute('aria-valuenow', String(Math.round(share * 100)));
  setTimeout(look, 100);
}
look();
