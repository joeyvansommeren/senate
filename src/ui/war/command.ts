// How a player leads: he takes a band, presses where it shall stand, and drags to where it shall look. The same with a mouse, with one
// finger and with the keyboard. While he thinks, the fight waits.
import { box as boxLog } from '../../blackbox/box';
import { FINE } from '../../data/war/rules';
import { fightOf, giveBack, hasBegun, mayStand, sendAt, sendBand, tellBands } from '../../sim/war/battle';
import { landOf } from '../../sim/war/field';
import {
  AHEAD,
  type Fight,
  type FightBand,
  filesOf,
  isThere,
  type Look,
  lookTo,
  type Manner,
  nearestFoe,
} from '../../sim/war/fight';
import { pointUnder } from '../../view/camera';
import { onAction } from '../dom';
import { commands, game } from '../game';

/** The number of the band in the fight. */
let chosen: number | undefined;
export const chosenBand = () => chosen;
/** Called when something changed that the bar shows. */
let changed = () => {};
export const onCommand = (then: () => void) => {
  changed = then;
};

interface Drag {
  pointer: number;
  kind: 'pan' | 'band' | 'place';
  x: number;
  y: number;
  worldX: number;
  worldY: number;
  moved: boolean;
  /** One of theirs lay under the pointer when it began. */
  foe?: number;
}
let drag: Drag | undefined;
/** Pixels until a press becomes a drag, and until a drag shows a front. */
const [MOVES, TURNS] = [6, 22];
/** A finger trembles more than a mouse, and that is no order to go one step to the side. */
const movesOf = ({ pointerType }: PointerEvent) => (pointerType === 'touch' ? 2 * MOVES : MOVES);
/** A finger or a pointer hits the men and not only their feet: so many pixels higher. */
const BODY = 16;

const hint = () => game.view.orders;
export function forgetCommand() {
  chosen = undefined;
  drag = undefined;
  game.view.orders = {};
}
/** No number: nobody is chosen. */
export function chooseBand(at: number | undefined) {
  const f = fightOf(game.town);
  chosen = at !== undefined && f?.bands[at]?.side === 0 && isThere(f.bands[at]) ? at : undefined;
  game.view.orders = { chosen };
  // He thinks, and nobody hurries him.
  if (chosen !== undefined && game.speed) commands.setSpeed(0);
  changed();
}

// ---------- what lies under the pointer ----------
/** In sixteenths of a tile, in the middle of the field if the pointer is beside the map. */
function placeAt(screenX: number, screenY: number): [number, number] | undefined {
  const { x, y, tile } = pointUnder(game.view, game.town, screenX, screenY);
  return tile < 0 ? undefined : [Math.round(x * FINE), Math.round(y * FINE)];
}
function bandAt(f: Fight, screenX: number, screenY: number): number | undefined {
  const land = landOf(game.town, f);
  // From far away a band is small, and a finger is not.
  const thumb = game.view.world.scale.x < 1 ? 0.6 : 0;
  let best: { at: number; far: number } | undefined;
  for (const up of [0, BODY]) {
    const place = placeAt(screenX, screenY + up);
    if (!place) continue;
    f.bands.forEach((b, at) => {
      if (!isThere(b)) return;
      const [ax, ay] = AHEAD[b.look];
      const [dx, dy] = [(place[0] - b.x) / FINE, (place[1] - b.y) / FINE];
      const [right, ahead] = [Math.abs(-ay * dx + ax * dy), Math.abs(ax * dx + ay * dy)];
      const far = right + ahead;
      if (right > filesOf(land, b) * 0.3 + thumb || ahead > 1.1 + thumb || (best && best.far <= far)) return;
      best = { at, far };
    });
  }
  return best?.at;
}
/** Towards the one who is nearest to that place. */
function frontAt(f: Fight, b: FightBand, x: number, y: number): Look {
  const near = nearestFoe(f.bands, { ...b, x, y });
  return near ? lookTo(x, y, near.x, near.y, b.look) : b.look;
}
function showGhost(x: number, y: number, look: Look) {
  const f = fightOf(game.town);
  const b = chosen === undefined ? undefined : f?.bands[chosen];
  if (!f || !b) return;
  game.view.orders = { chosen, ghost: { x, y, look, isBad: !mayStand(game.town, b, x, y) } };
}
function send() {
  const { ghost } = hint();
  if (ghost && chosen !== undefined) {
    const at = chosen;
    boxLog.change(() => sendBand(game.town, at, ghost.x, ghost.y, ghost.look));
  }
  game.view.orders = { chosen };
  changed();
}

// ---------- the pointer ----------
/** Each gives true when the fight takes the event. */
export function fightDown(e: PointerEvent): boolean {
  const f = fightOf(game.town);
  if (!f) return false;
  // The second finger belongs to nobody.
  if (drag) return true;
  const { world, app } = game.view;
  const at = f.winner === undefined ? bandAt(f, e.clientX, e.clientY) : undefined;
  const isOurs = at !== undefined && f.bands[at].side === 0;
  const isPan = e.button !== 0 || e.ctrlKey || (!isOurs && chosen === undefined);
  app.canvas.setPointerCapture(e.pointerId);
  drag = {
    pointer: e.pointerId,
    kind: isPan ? 'pan' : isOurs ? 'band' : 'place',
    x: e.clientX,
    y: e.clientY,
    worldX: world.x,
    worldY: world.y,
    moved: false,
    ...(!isOurs && at !== undefined && { foe: at }),
  };
  if (drag.kind === 'band' && at !== chosen) {
    chooseBand(at);
    drag.moved = true;
  }
  if (drag.kind === 'place' && drag.foe === undefined) ghostFrom(e);
  return true;
}
/** Where the finger went down stands the middle of the band. From there he drags to where it looks. */
function ghostFrom(e: PointerEvent) {
  const f = fightOf(game.town);
  const b = chosen === undefined ? undefined : f?.bands[chosen];
  const from = drag && placeAt(drag.x, drag.y);
  if (!f || !b || !drag || !from) return;
  const to = placeAt(e.clientX, e.clientY);
  const isTurn = to && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > TURNS;
  showGhost(...from, isTurn ? lookTo(...from, ...to, b.look) : frontAt(f, b, ...from));
}
export function fightMove(e: PointerEvent): boolean {
  const f = fightOf(game.town);
  if (!f) return false;
  if (!drag) {
    // Who has a band in his hand sees whom he would go at.
    const at = chosen === undefined ? undefined : bandAt(f, e.clientX, e.clientY);
    const target = at !== undefined && f.bands[at].side === 1 ? at : undefined;
    if (hint().target !== target) game.view.orders = { chosen, target };
    game.view.app.canvas.style.cursor = at === undefined ? '' : 'pointer';
    return true;
  }
  if (drag.pointer !== e.pointerId) return true;
  const isFar = Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > movesOf(e);
  if (drag.kind === 'pan') {
    if (isFar) drag.moved = true;
    if (drag.moved)
      game.view.world.position.set(drag.worldX + e.clientX - drag.x, drag.worldY + e.clientY - drag.y);
  } else if (drag.kind === 'place') {
    if (drag.foe === undefined) ghostFrom(e);
  } else if (isFar && chosen !== undefined) {
    // He takes the band itself and puts it down somewhere else.
    const to = placeAt(e.clientX, e.clientY);
    if (to) showGhost(...to, frontAt(f, f.bands[chosen], ...to));
  }
  return true;
}
export function fightUp(e: PointerEvent): boolean {
  if (!fightOf(game.town)) return false;
  if (!drag || drag.pointer !== e.pointerId) return true;
  const { kind, moved, foe } = drag;
  const isClick = Math.hypot(e.clientX - drag.x, e.clientY - drag.y) <= movesOf(e);
  drag = undefined;
  if (kind === 'place' && foe !== undefined && chosen !== undefined) {
    const at = chosen;
    boxLog.change(() => sendAt(game.town, at, foe));
    game.view.orders = { chosen };
    changed();
  } else if (kind === 'pan') {
    if (isClick && !moved) chooseBand(undefined);
  } else if (hint().ghost) send();
  // A second press on the same band lets it go.
  else if (kind === 'band' && isClick && !moved) chooseBand(undefined);
  return true;
}
export function dropFightDrag() {
  if (!drag) return;
  drag = undefined;
  game.view.orders = { chosen };
}

// ---------- the keyboard ----------
const MANNER_KEYS: Record<string, Manner> = { h: 'hold', a: 'go', s: 'shields', b: 'back' };
/** Steps of the ghost for an arrow, on the screen: right-up and so on would be two tiles at once, so each arrow goes along one side. */
const STEPS: Record<string, Look> = { arrowdown: 0, arrowleft: 1, arrowup: 2, arrowright: 3 };
/** The tools and the pages of the town wait until it is over. */
const SHUT = ['r', 'x', 'd', 'l', 'c', 'n', 't', 'i', 'g'];
/** True when the fight takes this key. "code" is its place: on a Belgian or French keyboard the first row gives & and é without Shift. */
export function fightKey(key: string, code: string): boolean {
  const f = fightOf(game.town);
  if (!f) return false;
  const ours = f.bands.flatMap((b, i) => (b.side === 0 && isThere(b) ? [i] : []));
  const number = Number(/^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1]);
  if (number) {
    chooseBand(ours[number - 1]);
    return true;
  }
  if (key in MANNER_KEYS) {
    tell(MANNER_KEYS[key]);
    return true;
  }
  const b = chosen === undefined ? undefined : f.bands[chosen];
  if (!b) return SHUT.includes(key);
  const from = hint().ghost ?? { x: b.x, y: b.y, look: b.look };
  if (key in STEPS) {
    const [dx, dy] = AHEAD[((STEPS[key] - game.view.turn + 4) % 4) as Look];
    showGhost(from.x + dx * FINE, from.y + dy * FINE, from.look);
    return true;
  }
  if (key === 'q' || key === 'e') {
    showGhost(from.x, from.y, ((from.look + (key === 'e' ? 1 : 3)) % 4) as Look);
    return true;
  }
  if (key === 'enter' && hint().ghost) {
    send();
    return true;
  }
  if (key === 'escape') {
    if (hint().ghost) game.view.orders = { chosen };
    else chooseBand(undefined);
    return true;
  }
  return SHUT.includes(key);
}

// ---------- the words ----------
/** At this one of theirs: the chosen band, or all of ours. */
export function goAt(foe: number) {
  const f = fightOf(game.town);
  if (!f) return;
  const ours =
    chosen === undefined ? f.bands.flatMap((b, i) => (b.side || !isThere(b) ? [] : [i])) : [chosen];
  boxLog.change(() => {
    for (const at of ours) sendAt(game.town, at, foe);
  });
  game.view.orders = { chosen };
  changed();
}
function tell(manner: Manner) {
  boxLog.change(() => tellBands(game.town, manner, chosen));
  game.view.orders = { chosen };
  changed();
}
export const isPlacing = () => {
  const f = fightOf(game.town);
  return !!f && !hasBegun(f);
};
onAction({
  'choose-band': ({ dataset }) => {
    const at = Number(dataset.band);
    chooseBand(at === chosen ? undefined : at);
  },
  'tell-band': ({ dataset }) => tell(dataset.manner as Manner),
  'captain-leads': () => {
    giveBack(game.town, chosen);
    game.view.orders = { chosen };
    changed();
  },
});
