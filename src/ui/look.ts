// "Show me": moves the map to a place and marks it. The map moves only when the player asks.
import { BUILDINGS } from '../data/buildings';
import { tileAt } from '../sim/ground';
import type { Bld, Need } from '../sim/types';
import { LEVEL, type Point, project, type Rect } from '../view/camera';
import type { Lens } from '../view/view';
import { $ } from './dom';
import { commands, game } from './game';

/** The marker leaves by itself after so many milliseconds. */
const MARK_TIME = 12000;
let leaves = 0;

/** Where the middle of this tile is on the screen. */
export function onScreen(tile: number): Point {
  const { town, view } = game;
  const { size, height } = town.map;
  const { x, y, scale } = view.world;
  const [px, py] = project(
    view,
    town,
    (tile % size) + 0.5,
    Math.floor(tile / size) + 0.5,
    height[tile] * LEVEL,
  );
  return [x + px * scale.x, y + py * scale.y];
}
/** The bars lie so far over the edges of the map. */
const UNDER_BARS = { side: 24, top: 80, bottom: 80 };
/** Can the player see this tile? Without a room: anywhere on the screen, although a card may cover it. */
export function isInSight(tile: number, room?: Rect) {
  const [x, y] = onScreen(tile);
  if (room) return x > room.left && x < room.right && y > room.top && y < room.bottom;
  const { width, height } = game.view.app.screen;
  const { side, top, bottom } = UNDER_BARS;
  return x > side && x < width - side && y > top && y < height - bottom;
}
/** The part of the screen that no panel covers. */
export function freeRoom(): Rect {
  const side = (id: string) => ($(id).hidden ? undefined : $(id).getBoundingClientRect());
  const isLeft = $('info').classList.contains('left');
  // A tall cabinet holds the guide on the right, above the map. Only a separate guide takes room on the left.
  const folded = $('guide').querySelector('.guide-fold[aria-expanded=false]')?.getClientRects().length;
  const guide = folded ? undefined : side('guide');
  const left = (isLeft && side('info')?.right) || (guide?.left === 0 ? guide.right : 0);
  const right = (!isLeft && side('info')?.left) || side('tools')!.left;
  return { left, right, top: side('bar')!.bottom, bottom: side('plans')!.top };
}
export function freeMiddle(): Point {
  const { left, right, top, bottom } = freeRoom();
  return [(left + right) / 2, (top + bottom) / 2];
}

export function showPlace(tile: number) {
  const { view, town } = game;
  const b = town.bld(town.buildingAt[tile]);
  view.goTo(town, b ? middleTile(b) : tile, freeMiddle());
  view.mark(tile);
  clearTimeout(leaves);
  leaves = window.setTimeout(hideMark, MARK_TIME);
}
/** The chosen building has its own mark. It comes to a free place, so its panel can stay on the right. */
export function showBuilding(b: Bld) {
  hideMark();
  $('info').classList.remove('left');
  game.view.goTo(game.town, middleTile(b), freeMiddle());
}
/** Needs with a plan of their own. */
const PLAN_OF: Partial<Record<Need, Lens>> = { quiet: 'busy', pleasant: 'beauty', fine: 'beauty' };
/** Shows these homes in the plan that says most about what they need. Only they have a sign. */
export function showHomes(ids: number[], need: Need) {
  const { town, view } = game;
  const homes = ids.map((id) => town.bld(id)).filter((b) => b !== undefined);
  if (!homes.length) return;
  commands.showPlan(PLAN_OF[need] ?? 'missing', { ids, need });
  const sum = (side: 'x' | 'y') => homes.reduce((all, b) => all + b[side], 0) / homes.length;
  const [x, y] = [sum('x'), sum('y')];
  // The home nearest to the middle, so that the screen never shows an empty field between two streets.
  const [middle] = [...homes].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
  hideMark();
  view.goTo(town, middleTile(middle), freeMiddle());
}
function middleTile(b: Bld) {
  const half = Math.floor(BUILDINGS[b.kind].size / 2);
  return tileAt(game.town, b.x + half, b.y + half);
}
export const hideMark = () => game.view.unmark();
