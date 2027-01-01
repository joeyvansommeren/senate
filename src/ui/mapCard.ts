// The card that stands beside what the player draws on the map: a bridge, or the line of an aqueduct. While he looks for a
// place it follows the pointer. When it waits for his choice it stays at its place on the map.
import type { Point } from '../view/camera';
import { $ } from './dom';
import { game } from './game';

/** Beside this point of the screen. When the card waits, the point moves with the map. */
let anchor = { x: 0, y: 0, turn: 0, scale: 1 };
const isWaiting = () => !!(game.crossing?.isPinned || game.aqueduct?.isPinned || game.ditch?.isPinned);

/** The pointer moved while the card follows it. */
export function moveCard(x: number, y: number) {
  if (isWaiting()) return;
  anchor = { x, y, turn: game.view.turn, scale: game.view.world.scale.x };
}
/** From now on it waits here. */
export function pinCard(x: number, y: number) {
  const { world, turn } = game.view;
  anchor = { x: x - world.x, y: y - world.y, turn, scale: world.scale.x };
}
/** The keyboard goes with the choice, so that a screen reader says it and Enter never pays for something unseen. When the
 * card goes away the page has the keyboard again: see hideCard(). */
export const focusChoice = () =>
  $('crossing').querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true });

/** The corners of the pointer at which the card may stand. */
const CORNERS: Point[] = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
];
const BESIDE = 22;
/** A finger hides more than a mouse, and the hand below it hides the rest. So for a finger the card stands above it. */
let forFinger = false;
export function liftCard(isFinger: boolean) {
  forFinger = isFinger;
  if (isFinger) corner = CORNERS[2];
}
const FINGER = 46;
/** So near to the middle of the ghost the card hides it. */
const HIDES = 34;
/** So many more points of the ghost must come free before the card goes to another corner. */
const WORTH_A_JUMP = 2;
/** The corner that the card has. It keeps it as long as it hides nothing. */
let corner = CORNERS[0];

/** In each picture. "points" lie on the ghost, in pixels of the screen: the card never hides them if it can. "beside" are the
 * pixels between the pointer and the card. */
export function placeCard(points: Point[], isPinned: boolean, beside = BESIDE) {
  const { world, turn } = game.view;
  // After a turn or a new size the old point means nothing: then the card stands at the end of the ghost.
  const isTurned = isPinned && (anchor.turn !== turn || anchor.scale !== world.scale.x);
  if (isTurned) pinCard(...points.at(-1)!);
  const [x, y] = isPinned ? [world.x + anchor.x, world.y + anchor.y] : [anchor.x, anchor.y];
  const aside = forFinger ? Math.max(beside, FINGER) : beside;
  const box = $('crossing');
  const { offsetWidth: w, offsetHeight: h } = box;
  const right = $('tools').getBoundingClientRect().left - 8 - w;
  const top = $('bar').getBoundingClientRect().bottom + 8;
  const floor = $('plans').getBoundingClientRect().top || innerHeight;
  const place = ([dx, dy]: Point) => ({
    left: Math.max(8, Math.min(right, dx > 0 ? x + aside : x - aside - w)),
    top: Math.max(top, Math.min(floor - 8 - h, dy > 0 ? y + BESIDE : y - (forFinger ? FINGER : BESIDE) - h)),
  });
  const all = [...points, [x, y] as Point];
  const hidden = (at: Point) => {
    const { left, top } = place(at);
    return all.filter(
      ([px, py]) =>
        px > left - HIDES && px < left + w + HIDES && py > top - HIDES / 2 && py < top + h + HIDES,
    ).length;
  };
  // It does not jump away from a hand that comes for it.
  if (!isPinned || isTurned) {
    const best = CORNERS.filter(([, dy]) => !forFinger || dy < 0).sort((a, b) => hidden(a) - hidden(b))[0];
    if (hidden(corner) - hidden(best) >= WORTH_A_JUMP) corner = best;
  }
  const at = place(corner);
  box.style.transform = `translate(${Math.round(at.left)}px,${Math.round(at.top)}px)`;
}
