// Fingers on the map. A mouse shows what a click would do before the click. A finger cannot, so its first tap only puts a shade there, with
// the price or the reason why not. A tap on the shade or on the button beside it builds, and a tap elsewhere or a drag moves it. Streets, fields, walls
// and rows keep their drag, and nothing of it is built before the finger goes up. Two fingers only move and zoom the map.
//
// Everything a finger decides is then done by pointer.ts as with a mouse: "press", "move" and "lift" are its button.
import { BUILDINGS } from '../data/buildings';
import { isOblong, sidesOf } from '../data/footprint';
import { STREET_COST } from '../data/rules';
import { TOUCH } from '../data/text/touch';
import { priceAt, xyOf } from '../sim/ground';
import type { Kind } from '../sim/types';
import { groundAt, type Point, project } from '../view/camera';
import { turnBuildingInHand } from './aim';
import { turnBlockInHand } from './blockTool';
import { $, html, onAction, paint, setHidden } from './dom';
import { brushPrice } from './fieldTool';
import { commands, game, LOOK_AGAIN } from './game';
import { liftCard } from './mapCard';
import { laysStone } from './paving';
import { isBuilding } from './tools';

/** What pointer.ts does for a finger. */
export interface Hands {
  press(at: Point): void;
  move(at: Point): void;
  lift(at: Point): void;
  /** Shows what a click here would do. */
  hover(at: Point): void;
  /** The finger is gone, and what it showed too. */
  leave(): void;
  /** A card on the map waits for an answer: a bridge, a tower or a marsh. */
  isWaiting(): boolean;
  /** A finger may not begin now: a screen is open, or it moves the small map. */
  isBusy(): boolean;
  /** Draws this row before it is there. Undefined: this tool has no rows. */
  drawRow(path: Point[]): void;
  buildRow(path: Point[]): void;
  /** Two fingers begin: a fight lets go too. */
  letGo(): void;
  mapMoved(): void;
  holdsBlock(): boolean;
}
let hands: Hands;

/** Pixels that a finger may tremble before a tap becomes a drag. */
const TREMBLE = 9;
/** A finger that rests so long is no first half of two fingers: what it points at shows. */
const RESTS = 140;
/** Pixels between a finger and the words above it. */
const ABOVE = 46;
/** A target for a finger is at least so large: 44 points, as Apple asks. */
const TARGET = 44;
/** So long the reason stays after a drag that built nothing. */
const REASON = 3500;

/** One finger with a tool in the hand. "waits": nobody knows yet if it is a tap, a drag or the first one of two. */
let finger:
  | {
      id: number;
      from: Point;
      now: Point;
      kind: 'waits' | 'stroke' | 'row' | 'shade' | 'pan';
      grab: Point;
      path: Point[];
    }
  | undefined;
let restTimer = 0;
let reasonTimer = 0;
let isPair = false;
/** One of two fingers that lay on the button has not pressed it. */
let pairEnded = Number.NEGATIVE_INFINITY;
const wasPair = () => isPair || performance.now() - pairEnded < RESTS;
/** The shade that waits for its second tap, by its place in the picture, so that it stays there when the map moves. */
let held: { at: Point; tool: string; turn: number; side?: Side; buttons?: Point } | undefined;
/** The last one who touched the map was a finger. */
let isFinger = false;
export const isTouch = () => isFinger;
/** While a finger is down there is no button with the price, so the words say it. */
export const saysPrice = () => !!finger;

const STROKES = [
  'street',
  'ditch',
  'townWall',
  'townFence',
  'field',
  'square',
  'garden',
  'avenue',
  'border',
  'round',
  'district',
];
const isStroke = (tool: string) => STROKES.includes(tool) || (tool === 'copy' && !hands.holdsBlock());
/** A tap with these costs nothing, or opens a card that asks. */
const isDirect = (tool: string) =>
  ['aqueduct', 'round', 'district'].includes(tool) || (tool === 'copy' && !hands.holdsBlock());

const onMap = ([x, y]: Point): Point => {
  const { world } = game.view;
  return [(x - world.x) / world.scale.x, (y - world.y) / world.scale.y];
};
const inWindow = ([x, y]: Point): Point => {
  const { world } = game.view;
  return [world.x + x * world.scale.x, world.y + y * world.scale.y];
};
const far = ([a, b]: Point, [c, d]: Point) => Math.hypot(a - c, b - d);

// ---------- the shade ----------
function hold(at: Point) {
  held = { at: onMap(at), tool: game.tool, turn: game.view.turn };
  // The price goes from the words to the button.
  game.hover = LOOK_AGAIN;
  hands.hover(at);
}
/** A shade waits for its second tap, and no finger is on the map. */
export const holdsShade = () => !!held && !finger && !isPair;
/** Nothing waits any more. */
export function dropShade() {
  if (!held) return;
  held = undefined;
  setHidden($('shade'), true);
  hands.leave();
}
/** The ground under a building, in the window. */
function boxOf({ x: left, y: top, ...b }: { x: number; y: number; kind?: Kind; front?: number }): Box {
  const { town, view } = game;
  const [wide, deep] = b.kind ? sidesOf({ kind: b.kind, front: b.front }) : [1, 1];
  const up = groundAt(town, left, top);
  const points = [
    [left, top],
    [left + wide, top],
    [left, top + deep],
    [left + wide, top + deep],
  ].map(([x, y]) => inWindow(project(view, town, x, y, up)));
  const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}
/** The box of the shade in the window: its ground, and a little of what stands on it. */
function shadeBox() {
  const { view } = game;
  const { ghost, ghosts } = view.hints;
  const [x, y] = inWindow(held!.at);
  const all = ghost ? [ghost] : (ghosts ?? []);
  const room = TARGET / 2;
  if (!all.length) return { left: x - room, right: x + room, top: y - room, bottom: y + room };
  const boxes = all.map(boxOf);
  return {
    left: Math.min(...boxes.map((one) => one.left)),
    right: Math.max(...boxes.map((one) => one.right)),
    top: Math.min(...boxes.map((one) => one.top)) - 30 * view.world.scale.x,
    bottom: Math.max(...boxes.map((one) => one.bottom)),
  };
}
/** With the whole picture of what would stand there: a statue is higher than its ground. */
function tallBox(): Box {
  const box = shadeBox();
  const { ghost } = game.view.layers;
  if (!ghost.children.length) return box;
  const { minX, maxX, minY, maxY } = ghost.getBounds();
  return {
    left: Math.min(box.left, minX),
    right: Math.max(box.right, maxX),
    top: Math.min(box.top, minY),
    bottom: Math.max(box.bottom, maxY),
  };
}
function isOnShade([x, y]: Point) {
  if (!held) return false;
  const { left, right, top, bottom } = shadeBox();
  return x >= left && x <= right && y >= top && y <= bottom;
}
/** The click that the first tap only showed. */
function confirm() {
  if (!held) return;
  const at = inWindow(held.at);
  const before = game.town.revision;
  held = undefined;
  hands.press(at);
  if (game.drag) hands.lift(at);
  settle(at, before);
}
onAction({
  'build-shade': () => wasPair() || confirm(),
  'turn-shade': () => wasPair() || turn(),
});

/** After a click or a drag: what stays on the map? */
function settle(at: Point, before: number) {
  if (hands.isWaiting()) return;
  const { tool, town } = game;
  if (tool === 'copy' && hands.holdsBlock()) return hold(at);
  const tip = $('tip');
  if (town.revision !== before || tip.hidden || !tip.classList.contains('bad')) return hands.leave();
  // Nothing was built. The words say why, until the next touch.
  clearTimeout(reasonTimer);
  reasonTimer = window.setTimeout(() => !finger && !held && hands.leave(), REASON);
}

// ---------- one finger ----------
const placeOf = (e: PointerEvent): Point => [e.clientX, e.clientY];
/** True if this was a finger with a tool in the hand, so that nobody else answers. */
export function fingerDown(e: PointerEvent): boolean {
  isFinger = e.pointerType === 'touch';
  liftCard(isFinger);
  if (!isFinger) {
    dropShade();
    return false;
  }
  if (isPair || finger) {
    breakOff();
    return true;
  }
  if (game.tool === 'hand') return false;
  if (hands.isBusy()) return true;
  clearTimeout(reasonTimer);
  const at = placeOf(e);
  finger = { id: e.pointerId, from: at, now: at, kind: 'waits', grab: [0, 0], path: [at] };
  restTimer = window.setTimeout(() => {
    if (finger?.kind === 'waits' && !held && !hands.isWaiting() && !isDirect(game.tool)) hands.hover(at);
  }, RESTS);
  return true;
}
export function fingerMove(e: PointerEvent): boolean {
  if (e.pointerType !== 'touch') {
    if (held) dropShade();
    return false;
  }
  if (isPair) return true;
  if (!finger) return game.tool !== 'hand';
  if (e.pointerId !== finger.id) return true;
  const at = placeOf(e);
  if (finger.kind === 'waits') {
    if (far(at, finger.from) <= TREMBLE) return true;
    clearTimeout(restTimer);
    beginDrag(finger);
  }
  const { kind, grab, path, now } = finger;
  finger.now = at;
  if (kind === 'pan') {
    const { world } = game.view;
    world.position.set(world.x + at[0] - now[0], world.y + at[1] - now[1]);
  } else if (kind === 'stroke') hands.move(at);
  else if (kind === 'shade') hands.hover([at[0] + grab[0], at[1] + grab[1]]);
  else {
    // A quick finger jumps over tiles. The row has no gaps.
    const last = path.at(-1)!;
    const steps = Math.ceil(far(last, at) / 12);
    for (let i = 1; i <= steps; i++)
      path.push([last[0] + ((at[0] - last[0]) * i) / steps, last[1] + ((at[1] - last[1]) * i) / steps]);
    hands.drawRow(path);
  }
  return true;
}
function beginDrag(one: NonNullable<typeof finger>) {
  const { tool } = game;
  // While a bridge waits for an answer there is nothing to draw, but one may look around.
  if (hands.isWaiting()) {
    one.kind = 'pan';
    return;
  }
  if (held && isOnShade(one.from) && !isStroke(tool)) {
    const [x, y] = inWindow(held.at);
    one.grab = [x - one.from[0], y - one.from[1]];
    one.kind = 'shade';
  } else one.kind = isStroke(tool) ? 'stroke' : isRow(tool) ? 'row' : 'shade';
  held = undefined;
  setHidden($('shade'), true);
  if (one.kind === 'stroke') hands.press(one.from);
}
let isRow: (tool: string) => boolean = () => false;
export function fingerUp(e: PointerEvent): boolean {
  if (e.pointerType !== 'touch') return false;
  if (isPair || !finger || finger.id !== e.pointerId) return isPair || game.tool !== 'hand';
  clearTimeout(restTimer);
  const { kind, from, grab, path } = finger;
  finger = undefined;
  if (kind === 'pan') return true;
  const at = placeOf(e);
  const before = game.town.revision;
  if (kind === 'stroke') hands.lift(at);
  else if (kind === 'row') hands.buildRow(path);
  else if (kind === 'shade') {
    hold([at[0] + grab[0], at[1] + grab[1]]);
    return true;
  } else if (hands.isWaiting()) {
    // On the bridge it builds. Beside it is a no, and begins nothing new.
    hands.press(from);
    if (game.drag) hands.letGo();
    return true;
  } else if (isDirect(game.tool)) {
    hands.press(from);
    if (game.drag) hands.lift(from);
  } else if (isOnShade(from)) {
    if (canBuild()) confirm();
    else hold(inWindow(held!.at));
    return true;
  } else {
    hold(from);
    return true;
  }
  settle(at, before);
  return true;
}
/** A second finger came, or the system took the first one away. Nothing was built yet, and nothing will be. */
function breakOff() {
  clearTimeout(restTimer);
  const was = finger;
  finger = undefined;
  if (was && was.kind !== 'waits' && !hands.isWaiting()) hands.letGo();
  if (held) hands.hover(inWindow(held.at));
  else if (was && !hands.isWaiting()) hands.leave();
}
export function fingerLost(e: Event) {
  if (e instanceof PointerEvent && e.pointerId === finger?.id) breakOff();
}

// ---------- two fingers ----------
function wirePair(canvas: HTMLCanvasElement) {
  let distance = 0;
  let middle: Point = [0, 0];
  const read = ([a, b]: TouchList) => {
    distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    middle = [(a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2];
  };
  // The button of the shade lies on the map, so one of the two fingers may land on it.
  const isMap = ({ target }: Touch) => target === canvas || $('shade').contains(target as Node);
  const areTwo = (touches: TouchList) => touches.length === 2 && [...touches].every(isMap);
  document.addEventListener('touchstart', ({ touches }) => {
    distance = 0;
    if (!areTwo(touches) || hands.isBusy()) return;
    isPair = true;
    // Neither finger should finish a street, select a building or ask for its card.
    breakOff();
    // A fight has its own finger, and lets go too.
    if (!held && !hands.isWaiting()) hands.letGo();
    read(touches);
  });
  document.addEventListener('touchmove', ({ touches }) => {
    if (!distance || !areTwo(touches) || hands.isBusy()) return;
    const [before, [x, y]] = [distance, middle];
    read(touches);
    if (!distance) return;
    const { world } = game.view;
    world.position.set(world.x + middle[0] - x, world.y + middle[1] - y);
    game.view.zoom(distance / before, ...middle);
    if (!held) hands.mapMoved();
  });
  const end = ({ touches }: TouchEvent) => {
    distance = 0;
    if (touches.length) return;
    if (isPair) pairEnded = performance.now();
    isPair = false;
    if (held) hands.hover(inWindow(held.at));
  };
  document.addEventListener('touchend', end);
  document.addEventListener('touchcancel', end);
}
export function wireTouch(canvas: HTMLCanvasElement, what: Hands, rows: (tool: string) => boolean) {
  hands = what;
  isRow = rows;
  wirePair(canvas);
}

// ---------- the words and the button ----------
const SIDE = 8;
const roomNow = () => ({
  right: $('tools').getBoundingClientRect().left - SIDE,
  top: $('bar').getBoundingClientRect().bottom + SIDE,
  floor: ($('plans').getBoundingClientRect().top || innerHeight) - SIDE,
});
const between = (n: number, least: number, most: number) =>
  Math.max(least, Math.min(n, Math.max(least, most)));
/** Where the words stand for a finger: above it, or beside it where there is no room above. Undefined for a mouse. */
export function wordsAt(width: number, height: number): Point | undefined {
  if (!isFinger) return undefined;
  const { right, top } = roomNow();
  if (!finger) return held ? undefined : [between(innerWidth / 2 - width / 2, SIDE, right - width), top];
  const [x, y] = finger.now;
  const above = y - ABOVE - height;
  if (above >= top) return [between(x - width / 2, SIDE, right - width), above];
  const left = x - ABOVE - width;
  return [left >= SIDE ? left : x + ABOVE, top];
}

function buttonWords() {
  const { town, tool, view } = game;
  const { ghost } = view.hints;
  const isCard = !$('crossing').hidden || !$('block').hidden;
  if (tool === 'remove') return TOUCH.remove;
  if (tool === 'field') return brushPrice() ? TOUCH.sowFor(brushPrice()) : TOUCH.sow;
  if (isBuilding(tool) && ghost && !isCard && BUILDINGS[tool].cost)
    return TOUCH.buildFor(priceAt(town, tool, ghost.x, ghost.y));
  if (tool === 'street' && view.hints.streets && !isCard) return TOUCH.buildFor(STREET_COST);
  return TOUCH.build;
}
/** Can the second tap do what the shade shows? */
function canBuild() {
  const { ghost, ghosts, design } = game.view.hints;
  // Of a block one home may stay out, and the rest is built: the card says which.
  if (game.tool === 'copy') return !!design && !design.bad;
  const { squares } = game.view.marks;
  // Over what grows there already nothing is free and nothing is wrong, and a tap would do nothing.
  if ((squares.size || game.tool === 'field') && !game.view.marks.hasFreeSquare) return false;
  if (ghost) return !ghost.bad;
  if (ghosts?.length) return !ghosts.some(({ bad }) => bad);
  if (design) return !design.bad;
  // What lies there already costs nothing and brings nothing.
  if (game.tool === 'street' && !laysStone()) return !!game.view.hints.streets && $('tip').hidden;
  return game.tool === 'remove' || !$('tip').classList.contains('bad') || $('tip').hidden;
}
/** A long building and a copied block have sides. The mouse turns them with R. */
const canTurn = () => {
  const { tool } = game;
  return tool === 'copy' ? hands.holdsBlock() : isBuilding(tool) && isOblong(tool);
};
function turn() {
  if (!held) return;
  // It is turned more than once, so the button stays under the finger.
  const { left, top } = $('shade').getBoundingClientRect();
  held.buttons = onMap([left, top]);
  if (game.tool === 'copy') turnBlockInHand();
  else if (turnBuildingInHand()) commands.lookNow();
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
/** What the tool points at: the homes with a tick or a cross, and good land. */
function markedBoxes(): Box[] {
  const { town, view } = game;
  const { marks = [], loses = [], spares = [], better = [], faces = [], ways = [] } = view.hints;
  const homes = [...new Set([...marks, ...loses, ...spares])].flatMap((id) => town.bld(id) ?? []);
  return [
    ...homes.map(boxOf),
    ...[...better, ...faces, ...ways.flat()].map((tile) => {
      const [x, y] = xyOf(town, tile);
      return boxOf({ x, y });
    }),
  ];
}
const SIDES = ['below', 'above', 'right', 'left'] as const;
type Side = (typeof SIDES)[number];
/** The button stands next to the shade and the words behind it, so that it keeps its place when the words change. */
function layOut(
  side: Side,
  shade: Box,
  words: Point,
  buttons: Point,
): { words: Point; buttons: Point; all: Box } {
  const { right, top, floor } = roomNow();
  const [w, h] = words;
  const [bw, bh] = buttons;
  const gap = h && bh ? SIDE : 0;
  const wide = Math.max(w, bw);
  const high = h + gap + bh;
  const [x, y] = [(shade.left + shade.right) / 2, (shade.top + shade.bottom) / 2];
  const left =
    side === 'right' ? shade.right + SIDE : side === 'left' ? shade.left - SIDE - wide : x - wide / 2;
  const from =
    side === 'below' ? shade.bottom + SIDE : side === 'above' ? shade.top - SIDE - high : y - high + bh / 2;
  const a = between(left, SIDE, right - wide);
  const b = between(from, top, floor - high);
  const isButtonFirst = side === 'below';
  return {
    buttons: [a + (wide - bw) / 2, isButtonFirst ? b : b + h + gap],
    words: [a + (wide - w) / 2, isButtonFirst ? b + bh + gap : b],
    all: { left: a, right: a + wide, top: b, bottom: b + high },
  };
}
/** The side that hides the least: the shade itself first, then how many of what the tool marks, then the panels. */
function bestSide(shade: Box, words: Point, buttons: Point): Side {
  const marked = markedBoxes();
  const panels = ['guide', 'subject-list', 'notice', 'crossing', 'block', 'info'].flatMap((id) =>
    $(id).hidden ? [] : [$(id).getBoundingClientRect() as Box],
  );
  const cost = (side: Side) => {
    const { all } = layOut(side, shade, words, buttons);
    const hidden = marked.reduce((sum, one) => {
      const part = overlap(all, one);
      return part ? sum + 100 + part / 100 : sum;
    }, 0);
    const over = overlap(all, shade);
    return (
      (over > 1 ? 10_000 + over : 0) + hidden + panels.reduce((sum, one) => sum + overlap(all, one), 0) / 100
    );
  };
  const costs = new Map(SIDES.map((side) => [side, cost(side)]));
  return [...SIDES].sort((a, b) => costs.get(a)! - costs.get(b)!)[0];
}

/** In each picture: the words and the buttons go with the shade. */
export function placeShade() {
  const box = $('shade');
  if (held && (held.tool !== game.tool || held.turn !== game.view.turn)) dropShade();
  const isIdle = !!held && !finger && !isPair;
  const [builds, turns] = [isIdle && canBuild(), isIdle && canTurn()];
  setHidden(box, !builds && !turns);
  if (!held || finger) return;
  // While two fingers look around the button keeps its place in the page: one of them may have begun on it.
  if (!box.hidden)
    paint(
      box,
      html(
        turns && `<button data-do="turn-shade">${TOUCH.turn}</button>`,
        builds && `<button class="main" data-do="build-shade">${buttonWords()}</button>`,
      ),
    );
  const tip = $('tip');
  const words: Point = tip.hidden ? [0, 0] : [tip.offsetWidth, tip.offsetHeight];
  const buttons: Point = box.hidden ? [0, 0] : [box.offsetWidth, box.offsetHeight];
  const shade = tallBox();
  const isHidden = (side: Side) => overlap(layOut(side, shade, words, buttons).all, shade) > 1;
  // It keeps its side as long as the shade stays there. Only when the map moved and it would lie on the shade it looks again.
  if (!isPair && (!held.side || isHidden(held.side))) held.side = bestSide(shade, words, buttons);
  const at = layOut(held.side ?? 'below', shade, words, buttons);
  if (held.buttons) {
    const [x, y] = inWindow(held.buttons);
    const [dx, dy] = [x - at.buttons[0], y - at.buttons[1]];
    at.buttons = [x, y];
    at.words = [at.words[0] + dx, at.words[1] + dy];
  }
  tip.style.left = `${Math.round(at.words[0])}px`;
  tip.style.top = `${Math.round(at.words[1])}px`;
  box.style.transform = `translate(${Math.round(at.buttons[0])}px,${Math.round(at.buttons[1])}px)`;
}
