// On a website the pictures of a town come when it needs them. A town that is not here yet never takes the place of the one on the
// screen, and time stands still while the town on the screen waits. The complete game has everything and never comes here.
import { box } from '../blackbox/box';
import { LATE } from '../data/text/late';
import { PAGE_OPEN } from '../data/text/page-open';
import type { Town } from '../sim/town';
import { type ArtHold, bringArt, holdArt, isArtHere, isArtLate, shareOfArt, waitsForArt } from '../view/art';
import { $, onAction, paint, setHidden } from './dom';
import { closeScreen, isOpen, refreshScreens, showScreen } from './screens';

/** The town that somebody wants to open, and how it goes on then. */
let wanted: { town: Town; goOn: () => void; isLate: boolean; hold?: ArtHold } | undefined;
/** The pictures of the town that he opens now. They stay until that town calls for them itself. */
let held: ArtHold | undefined;

/** False if the pictures of this town must come first. When they are here, "goOn" does the whole thing again. Until then nothing may
 * have happened: no save, and no other town on the screen. Minutes may pass, and another window may play in them. So "goOn" reads
 * the save once more, and asks again about a loss that the player did not agree to. test/open-towns.test.ts knows all the ways. */
export function isPainted(whose: Town | (() => Town | null), goOn: () => void): boolean {
  if (globalThis.pageParts?.isWhole) return true;
  const town = typeof whose === 'function' ? whose() : whose;
  if (!town || isArtHere(town)) return true;
  giveUp();
  wanted = { town, goOn, isLate: false };
  said = undefined;
  showScreen({
    id: 'late',
    label: LATE.title,
    html: lateHtml,
    escape: giveUp,
    stopsClock: true,
  });
  void bring();
  return false;
}
async function bring() {
  const mine = wanted;
  if (!mine) return;
  mine.isLate = false;
  refreshScreens();
  try {
    mine.hold?.letGo();
    mine.hold = holdArt(mine.town);
    await mine.hold.ready;
  } catch {
    mine.isLate = true;
    if (mine === wanted) refreshScreens();
    return;
  }
  // He went back, or chose another town since then.
  if (mine !== wanted) return;
  letGoOfTown();
  held = mine.hold;
  mine.hold = undefined;
  giveUp();
  if (isOpen('title')) mine.goOn();
  else box.guard('action', () => box.change(mine.goOn));
}
/** The town is on the screen, or something else happened in its place. */
export function letGoOfTown() {
  held?.letGo();
  held = undefined;
}
function giveUp() {
  wanted?.hold?.letGo();
  wanted = undefined;
  closeScreen('late');
}

/** What the last press on Save did. */
let said: string | undefined;
const buttons = (canSave: boolean, more = '') =>
  `<div class="buttons"><button class="main" data-do="late-again">${LATE.again}</button>${canSave ? `<button data-do="late-save">${LATE.save}</button>` : ''}${more}</div>${said ? `<p>${said}</p>` : ''}`;
function lateHtml() {
  const back = `<button data-do="late-back">${LATE.back}</button>`;
  if (wanted?.isLate)
    return `<h1>${LATE.lateTitle}</h1><p>${LATE.stays}</p>${buttons(!isOpen('title'), back)}`;
  const share = wanted ? shareOfArt(wanted.town) : 1;
  return `<h1>${LATE.title}</h1><div class="coming" role="progressbar" aria-label="${PAGE_OPEN.opening}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(share * 100)}" style="--share:${share.toFixed(3)}"></div><div class="buttons">${back}</div>`;
}

/** Most pictures are here before anybody can read a word about them. */
const SAY_AFTER = 800;
let since = 0;
/** The same for the town on the screen: something in it, or in the hand of the player, needs a picture that is not here. */
export function refreshLate(now: number) {
  const waits = waitsForArt() && !isOpen('title');
  // What he has in his hand may be missing too, and the town goes on.
  const isLate = isArtLate() && !isOpen('title');
  if (!waits) {
    since = 0;
    if (!wanted) said = undefined;
  } else since ||= now;
  const shows = isLate || (waits && now - since > SAY_AFTER);
  const sign = $('late');
  setHidden(sign, !shows);
  if (shows)
    paint(
      sign,
      isLate ? `<p>${waits ? LATE.late : LATE.inHand}</p>${buttons(waits)}` : `<p>${LATE.waits}</p>`,
    );
  // An open page of the ledger ends above it, so that it covers no word.
  document.body.style.setProperty('--sign', shows ? `${sign.offsetHeight + 24}px` : '0px');
}

export function wireLate(save: () => boolean) {
  const again = () => {
    said = undefined;
    if (wanted) void bring();
    else bringArt(true);
  };
  onAction({
    'late-again': again,
    'late-save': () => {
      said = save() ? LATE.saved : LATE.notSaved;
      refreshScreens();
    },
    'late-back': giveUp,
  });
  // Nobody has to press anything when the connection comes back.
  addEventListener('online', () => {
    if (wanted?.isLate || isArtLate()) again();
  });
}

/** The title shows the last town if its pictures are here soon: after an earlier visit they are. */
const SOON = 1500;
export async function inTime(town: Town) {
  held = holdArt(town);
  if (isArtHere(town)) return held.ready;
  await Promise.race([held.ready.catch(() => {}), new Promise((resolve) => setTimeout(resolve, SOON))]);
}
