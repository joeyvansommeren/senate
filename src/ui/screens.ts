// Screens that lie over the map: title, cards, ledger, report. The last one opened is on top.
// The browser keeps the keyboard inside the top one.
import { box as boxLog } from '../blackbox/box';
import { CLOSE } from '../data/text';
import { $, blurInside, paint } from './dom';
import { commands, dropDrag, game } from './game';
import { svg } from './icons';

export interface Screen {
  id: string;
  /** For a screen reader. */
  label: string;
  html: () => string;
  /** Escape. Without this the player must choose a button. */
  escape?: () => void;
  /** A click beside the screen is the same as Escape. */
  light?: boolean;
  /** Time stands still. */
  stopsClock?: boolean;
  /** Only the map stays visible behind it. */
  hidesPanels?: boolean;
}

/** The cross in the corner of a screen. */
export const closeButton = (id: string) =>
  `<button class="flat icon close" data-do="close-screen" data-screen="${id}" aria-label="${CLOSE}">${svg('close')}</button>`;

const stack: { screen: Screen; box: HTMLDialogElement }[] = [];

export function showScreen(screen: Screen) {
  boxLog.note('screen', screen.id);
  // A dialog remembers where to return the keyboard. Never give it a search that is going away.
  commands.closeFind();
  closeScreen(screen.id);
  if (game.drag) dropDrag();
  const box = document.createElement('dialog');
  box.id = `screen-${screen.id}`;
  box.className = 'screen';
  box.tabIndex = -1;
  box.setAttribute('aria-label', screen.label);
  box.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    // Holding the key that answered one question must not answer the next.
    if (e.repeat && (e.key === 'Enter' || e.key === 'Escape')) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      screen.escape?.();
    }
    if (e.key === 'Enter' && e.target === box) {
      // Else the same Enter also presses the button behind that gets the keyboard back, and the question opens again.
      e.preventDefault();
      box.querySelector<HTMLButtonElement>('button.main')?.click();
    }
  });
  // The browser has its own Escape, for a moment in which no element has the keyboard.
  box.addEventListener('cancel', (e) => {
    e.preventDefault();
    screen.escape?.();
  });
  // It may also close the box without a question. Then the screen does what Escape does, or comes back.
  box.addEventListener('close', () => {
    if (!stack.some((open) => open.box === box)) return;
    screen.escape?.();
    if (!stack.some((open) => open.box === box)) return;
    box.showModal();
    box.focus();
  });
  if (screen.light) {
    // A finger presses first and clicks when it goes up. A sheet that is gone by then lets that click through to what lies under it.
    let isPressed = false;
    box.addEventListener('pointerdown', (e) => {
      isPressed = isBeside(box, e);
    });
    box.addEventListener('pointercancel', () => {
      isPressed = false;
    });
    box.addEventListener('click', (e) => {
      // The click of a key has no place, and counts no presses.
      const closes = isPressed && e.detail > 0 && isBeside(box, e);
      isPressed = false;
      if (closes) screen.escape?.();
    });
  }
  document.body.appendChild(box);
  stack.push({ screen, box });
  paint(box, screen.html());
  box.showModal();
  box.focus(); // the screen itself takes the keyboard, so that no button looks chosen before you do anything
  markPage();
}
function isBeside(box: HTMLElement, e: MouseEvent) {
  const { left, right, top, bottom } = box.getBoundingClientRect();
  return e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom;
}

export function closeScreen(id: string) {
  const at = stack.findIndex(({ screen }) => screen.id === id);
  if (at < 0) return;
  boxLog.note('close', id);
  const [{ box }] = stack.splice(at, 1);
  box.close();
  box.remove();
  keepKeyboard();
  markPage();
}
/** A button that you pressed may be gone or switched off now. The keyboard then goes to the top screen, and not to
 * the page behind it: there no key would work, also not Escape. */
function keepKeyboard() {
  const box = stack.at(-1)?.box;
  const now = document.activeElement;
  if (box && !(now && box.contains(now) && !now.matches(':disabled'))) box.focus();
}
export function closeAllScreens() {
  for (const { screen } of [...stack]) closeScreen(screen.id);
}

export const isOpen = (id?: string) => stack.some(({ screen }) => !id || screen.id === id);
export const isOnTop = (id: string) => stack.at(-1)?.screen.id === id;
export const clockStops = () => stack.some(({ screen }) => screen.stopsClock);
export function refreshScreens() {
  for (const { screen, box } of stack) paint(box, screen.html());
  keepKeyboard();
}

/** While this is true only the map shows, for example for the calm view at the end of an episode. */
let calm = false;
export const isCalm = () => calm;
export function setCalm(on: boolean) {
  calm = on;
  markPage();
}
function markPage() {
  const isCalm = calm || stack.some(({ screen }) => screen.hidesPanels);
  if (isCalm) blurInside($('hud'));
  document.body.classList.toggle('calm', isCalm);
  // Signs and labels are part of the panels, although they stand on the map.
  const { signs, labels, top } = game.view.layers;
  for (const layer of [signs, labels, top]) layer.visible = !isCalm;
}
