// A quarry in the hand. White rings show every face that can be cut, on the map and on the small map. Over a face the yard
// lies ready with the street that it needs, and a card beside it says the price, the stone, and at most one bad thing.

import { BUILDINGS } from '../data/buildings';
import { PIT } from '../data/rockFields';
import { IRON_WORDS } from '../data/text/iron';
import { COAST_WORDS, FISH_WORDS } from '../data/text/shore';
import { QUARRY_CARD as words } from '../data/text/stone';
import { coastFronts, hasCoastTool } from '../sim/coastSites';
import { goodBanks } from '../sim/fishBanks';
import { tilesIn, xyOf } from '../sim/ground';
import { orePlaces } from '../sim/ironworks';
import { hasPits } from '../sim/pitLand';
import {
  bestFaces,
  buildQuarry,
  facesAround,
  fieldsNow,
  proposeQuarry,
  type QuarryPlan,
  yardNear,
} from '../sim/quarryPlan';
import { missOnlyQuiet } from '../sim/quiet';
import type { Town } from '../sim/town';
import type { Kind } from '../sim/types';
import { LEVEL, type Point, project, TILE_X } from '../view/camera';
import { $, html, paint, setHidden } from './dom';
import { commands, game, hideCard } from './game';
import { svg } from './icons';
import { isInSight, onScreen } from './look';
import { placeCard } from './mapCard';
import { riverNote } from './river';

let plan: QuarryPlan | undefined;
/** What the last answer was about. */
let asked = '';
export function dropQuarry() {
  if (plan) hideCard();
  plan = undefined;
  asked = '';
}

/** So many tiles from the pointer a player still sees the rock on a small window. */
const IN_SIGHT = 14;
function isNearAny(tile: number, tiles: number[]) {
  const [x, y] = xyOf(game.town, tile);
  return tiles.some((one) => {
    const [a, b] = xyOf(game.town, one);
    return Math.hypot(a - x, b - y) <= IN_SIGHT;
  });
}

let best = { town: undefined as unknown, revision: -1, faces: [] as number[] };
/** The pointer is over this tile. Gives the words for the pointer when there is no face near it. */
export function holdQuarry(tile: number): string {
  const { town, view } = game;
  const { hints } = view;
  if (best.town !== town || best.revision !== town.revision)
    best = { town, revision: town.revision, faces: bestFaces(town) };
  hints.faces = [...new Set([...best.faces, ...facesAround(town, tile)])];
  const isPit = hasPits(town);
  const all = isPit ? fieldsNow(town).flatMap(({ tiles }) => tiles) : [];
  if (isPit) hints.rock = { near: [], far: all };
  const yard = yardNear(town, tile);
  const [x0, y0] = xyOf(town, tile);
  const half = Math.floor(BUILDINGS.quarry.size / 2);
  hints.ghost = { kind: 'quarry', x: Math.max(0, x0 - half), y: Math.max(0, y0 - half), bad: true };
  if (!yard) {
    dropQuarry();
    // Farther away the button at the edge of the screen says where the rock is.
    if (isPit && all.length) return isNearAny(tile, all) ? words.findRock(PIT.reach) : '';
    if (isPit) return words.none;
    return hints.faces.length ? words.find : words.none;
  }
  const now = [yard.x, yard.y, town.revision, Math.floor(town.state.money)].join();
  if (now !== asked) plan = proposeQuarry(town, yard.x, yard.y);
  asked = now;
  if (!plan) return words.none;
  const { x, y, street, dusty, noisy, stone } = plan;
  if (isPit) hints.rock = { near: stone, far: all.filter((one) => !stone.includes(one)) };
  hints.ghost = { kind: 'quarry', x, y, bad: !!plan.problem || plan.short > 0 };
  hints.streets = street.length ? street : undefined;
  hints.loses = [...new Set([...dusty, ...noisy])];
  paintCard(plan);
  return plan.problem || (plan.short ? words.short(plan.short) : '');
}

/** Only the worst thing. A reader of five warnings reads none. */
function wrong({ problem, short, hasStore, buildsStore, freeHands, dusty, noisy }: QuarryPlan) {
  const { jobs } = BUILDINGS.quarry;
  if (problem) return problem;
  if (short) return words.short(short);
  if (!hasStore) return buildsStore ? words.storeSite : words.noStore;
  if (freeHands < jobs) return words.hands(jobs, freeHands);
  return dusty.length + noisy.length ? words.hurts(dusty.length, noisy.length) : '';
}
/** Hands come back when the fields rest, so without them the reason to build stays on the card. */
const isGoodPlace = ({ problem, short, hasStore, dusty, noisy }: QuarryPlan) =>
  !problem && !short && hasStore && !dusty.length && !noisy.length;
function paintCard(p: QuarryPlan) {
  const box = $('crossing');
  box.hidden = false;
  box.classList.remove('pinned');
  box.setAttribute('aria-label', words.label);
  const waiting = missOnlyQuiet(game.town).length;
  const bad = wrong(p);
  paint(
    box,
    html(
      `<div class="price"><h2>${svg('crane')}${words.coins(p.coins)}</h2>`,
      p.street.length > 0 && `<span class="dim">${words.street(p.street.length)}</span>`,
      '</div>',
      riverNote([{ kind: 'quarry', x: p.x, y: p.y }]),
      `<p><b>${p.rocks.map(({ rock, left }) => words.bank(rock, left)).join('<br>')}</b><br>${words.yearly(p.yearly, p.years)}</p>`,
      isGoodPlace(p) && `<p>${waiting ? words.quiet(waiting) : words.uses}</p>`,
      bad && `<p class="warn">${bad}</p>`,
    ),
  );
}

/** The click. True if it stands there now. */
export function placeQuarry(): number {
  const { town } = game;
  const b = plan && buildQuarry(town, plan);
  if (!b) return 0;
  dropQuarry();
  return b.id;
}

/** Coins come, and somebody else takes the free hands, while the player looks. */
export function refreshQuarryCard() {
  const { town } = game;
  if (plan && !asked.endsWith([town.revision, Math.floor(town.state.money)].join())) commands.lookNow();
}

/** So far from the edge of the screen the button stays, and from the panels that lie on the map. */
const GAP = 12;
const PANELS = ['bar', 'notice', 'guide', 'plans', 'tools', 'small'];
const wayTo = $('rock-way');
let shownWay = '';
/** With the yard in the hand and no rock on the screen, with a port and no good water, or with a landing and no good bank, a button at the edge says where the nearest one is, and goes there. */
function placeRockWay() {
  const { town, view } = game;
  const isOre = game.tool === 'ironworks';
  const isCoast = hasCoastTool(town, game.tool);
  const isLanding = game.tool === 'landing';
  const way = rockOutOfSight(
    isLanding
      ? goodBanks(town).map((tile) => [tile])
      : isCoast
        ? coastFronts(town, game.tool as Kind)
        : isOre
          ? oreTiles(town)
          : rockTilesNow(town),
  );
  setHidden(wayTo, !way);
  if (!way) return;
  const text = `${(isCoast || isLanding) && game.tool} ${isOre} ${way.tile}/${way.tiles}`;
  if (text !== shownWay) {
    shownWay = text;
    wayTo.dataset.place = String(way.tile);
    wayTo.innerHTML = `${svg(isCoast || isLanding ? 'water' : 'rockField')}${(isLanding ? FISH_WORDS : isCoast ? COAST_WORDS : isOre ? IRON_WORDS : words).way(way.tiles)}<span class="arrow">${svg('next')}</span>`;
  }
  const { width, height } = wayTo.getBoundingClientRect();
  const { width: wide, height: high } = view.app.screen;
  const keep = (n: number, most: number) => Math.min(Math.max(n, GAP), most - GAP);
  const [x, y] = freeSpot(
    [keep(way.at[0] - width / 2, wide - width), keep(way.at[1] - height / 2, high - height)],
    width,
    height,
  );
  wayTo.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  const turn = Math.atan2(way.at[1] - y - height / 2, way.at[0] - x - width / 2);
  (wayTo.lastElementChild as HTMLElement).style.transform = `rotate(${turn.toFixed(2)}rad)`;
}
/** The nearest place to this one where the button covers no panel. Beside one panel another one can lie, so all sides of all of
 * them are tried. */
function freeSpot(wish: Point, width: number, height: number): Point {
  const { width: wide, height: high } = game.view.app.screen;
  const panels = PANELS.map((id) => $(id)?.getBoundingClientRect()).filter((one) => one?.width);
  const isFree = (x: number, y: number) =>
    x >= GAP &&
    y >= GAP &&
    x + width <= wide - GAP &&
    y + height <= high - GAP &&
    panels.every((p) => x + width <= p.left || x >= p.right || y + height <= p.top || y >= p.bottom);
  const across = [wish[0], ...panels.flatMap((p) => [p.left - width - GAP, p.right + GAP])];
  const down = [wish[1], ...panels.flatMap((p) => [p.top - height - GAP, p.bottom + GAP])];
  let best = wish;
  let least = Number.POSITIVE_INFINITY;
  for (const x of across)
    for (const y of down) {
      const far = Math.hypot(x - wish[0], y - wish[1]);
      if (far < least && isFree(x, y)) [best, least] = [[x, y], far];
    }
  return best;
}
/** The rock that is nearest to the middle of the screen, if none can be seen. */
/** For the yard in the hand, and for the ironworks: groups of tiles. The nearest of them counts. */
const rockTilesNow = (t: Town) =>
  game.tool === 'quarry' && hasPits(t) ? fieldsNow(t).map(({ tiles }) => tiles) : [];
const oreTiles = (t: Town) => orePlaces(t).map(({ x, y, size }) => tilesIn(t, x, y, size));
function rockOutOfSight(groups: number[][]): { tile: number; tiles: number; at: Point } | undefined {
  const { view } = game;
  const { width, height } = view.app.screen;
  let best: { tile: number; at: Point; far: number } | undefined;
  for (const tiles of groups)
    for (const tile of tiles) {
      if (isInSight(tile)) return;
      const at = onScreen(tile);
      const far = Math.hypot(at[0] - width / 2, 2 * (at[1] - height / 2));
      if (!best || far < best.far) best = { tile, at, far };
    }
  // The picture of a tile is half as high as it is wide, so this is the length of the way over the land.
  return (
    best && { ...best, tiles: Math.max(1, Math.round(best.far / (TILE_X * Math.SQRT2 * view.world.scale.x))) }
  );
}

/** In each picture. */
export function placeQuarryCard() {
  placeRockWay();
  if (!plan) return;
  const { town, view } = game;
  const { x, y } = plan;
  const { size } = BUILDINGS.quarry;
  const up = town.map.height[y * town.map.size + x] * LEVEL;
  const { world } = view;
  const points = [
    [0, 0],
    [size, 0],
    [0, size],
    [size, size],
    [size / 2, size / 2],
  ].map(([a, b]): Point => {
    const [px, py] = project(view, town, x + a, y + b, up);
    return [world.x + px * world.scale.x, world.y + py * world.scale.y];
  });
  placeCard(points, false, HALF_YARD * world.scale.x);
}
/** Pixels from the pointer to the side of the yard, with some space. */
const HALF_YARD = 130;
