// A player of free play who does what the sign writer says, and chooses one of the things that he offers.
import { BUILDINGS } from '../../src/data/buildings';
import { LOAD } from '../../src/data/goods';
import { FREE_HUNGER, FREE_STREET, FREE_STREET_OVER } from '../../src/data/text/freePlay';
import { WINTER_WORDS } from '../../src/data/text/levels';
import { WAIT_WORDS } from '../../src/data/text/story';
import { MONTH } from '../../src/data/year';
import { buildDesign, type Design } from '../../src/sim/beautyBuildings';
import { type Proposal, previewBeauty, proposeGarden } from '../../src/sim/beautyPlans';
import { layFarm } from '../../src/sim/fields';
import {
  doorsAt,
  doorsOf,
  isJoined,
  neighbours,
  placeProblem,
  stepsAround,
  tileAt,
  tilesOf,
  xyOf,
} from '../../src/sim/ground';
import { homesOf } from '../../src/sim/hawkers';
import { yieldAt } from '../../src/sim/land';
import { FOODS } from '../../src/sim/meals';
import { paveWithStone } from '../../src/sim/paving';
import { buildQuarry, proposeQuarry, yardNear } from '../../src/sim/quarryPlan';
import { remedyFor, sendersPast } from '../../src/sim/quiet';
import { sideStreet, wayOut } from '../../src/sim/rankActs';
import { homesOn, planRounds } from '../../src/sim/rounds';
import { buildAgain } from '../../src/sim/ruins';
import { newStreetTo, streetWays } from '../../src/sim/spots';
import { guide } from '../../src/sim/story';
import type { Town } from '../../src/sim/town';
import { answerOrder, orderOfYear } from '../../src/sim/townOrder';
import { tradeRows } from '../../src/sim/trade';
import type { Bld, Good, GuideStep, Kind } from '../../src/sim/types';
import { stagesOf } from '../../src/sim/works';
import { fillFarm, followLesson } from './farmer';
import { whoSells } from './steward';

const kindOf = (t: Town, kind: Kind) => t.state.blds.find((b) => b.kind === kind)!;
const familyTile = (t: Town) => t.map.places.family ?? t.map.gate;
const far = (t: Town, a: number, b: number) => {
  const [[ax, ay], [bx, by]] = [xyOf(t, a), xyOf(t, b)];
  return Math.hypot(ax - bx, ay - by);
};

/** A street from the gate along its row, and one side street. */
export function firstStreets(t: Town, length = 26) {
  const [x0, y0] = xyOf(t, t.map.gate);
  const way = x0 < t.map.size / 2 ? 1 : -1;
  const free = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < t.map.size && y < t.map.size ? [tileAt(t, x, y)] : [];
  t.pave(Array.from({ length }, (_, i) => free(x0 + way * i, y0)).flat());
  t.pave(Array.from({ length: 8 }, (_, i) => free(x0 + way * 20, y0 + i + 1)).flat());
}

/** Before the click a tick marks each home that walks to this place. So he takes no place without a tick on the home that
 * asks for it. */
function servesHomeAt(t: Town, kind: Kind, near: number) {
  const home = t.bld(t.buildingAt[near]);
  const { reach, size } = BUILDINGS[kind];
  if (!reach || home?.kind !== 'plot') return () => true;
  const doors = doorsOf(t, home);
  const ways = stepsAround(t, doors, reach);
  return (x: number, y: number) => {
    return doorsAt(t, x, y, size).some((door) => ways.has(door));
  };
}

/** On the page one choice stands for a good: who chooses to buy it sells it no longer. A town that did both would be refused. */
function buy(t: Town, good: Good, loads: number) {
  for (const row of tradeRows(t))
    if (row.good === good && row.way === 'sell' && row.order.kind === 'sell')
      t.setTrade(row.partner, good, { kind: 'none', loads: 0 });
  t.setTrade(whoSells(t, good)!, good, { kind: 'buy', loads });
}

type IsFree = (x: number, y: number) => boolean;
const anywhere: IsFree = () => true;
/** The nearest place to this tile where the building may stand and does its work. A careful player says what he keeps free. */
export function placeNear(t: Town, kind: Kind, near: number, isFree = anywhere): Bld | null {
  const serves = servesHomeAt(t, kind, near);
  let best: { x: number; y: number; value: number } | undefined;
  for (let tile = 0; tile < t.map.terrain.length; tile++) {
    const [x, y] = xyOf(t, tile);
    if (placeProblem(t, kind, x, y)) continue;
    if (!serves(x, y) || !isFree(x, y)) continue;
    const gives = yieldAt(t, kind, x, y);
    const value = far(t, tile, near) - (gives ? gives.units / 4 : 0);
    if (!best || value < best.value) best = { x, y, value };
  }
  return best ? click(t, kind, best.x, best.y) : null;
}

/** A food shop whose round passes most homes that no round feeds now. A player sees them as ticks. */
function placeShop(t: Town, kind: 'food' | 'goods', near: number): Bld | null {
  const wanted = t.buildingAt[near];
  const fed = new Set(kindsWith(t, kind).flatMap((shop) => homesOf(t, shop).map((home) => home.id)));
  let best: { x: number; y: number; value: number } | undefined;
  for (let tile = 0; tile < t.map.terrain.length; tile++) {
    const [x, y] = xyOf(t, tile);
    if (far(t, tile, near) > 14 || placeProblem(t, kind, x, y)) continue;
    const { beats, fresh } = planRounds(t, kind, x, y);
    const homes = homesOn(t, fresh ?? beats.flatMap((beat) => beat.tiles));
    const isRight = kind === 'food' || homes.has(wanted);
    const value = [...homes].filter((id) => isRight && !fed.has(id)).length - far(t, tile, near) / 100;
    if (!best || value > best.value) best = { x, y, value };
  }
  return best && best.value > 0 ? click(t, kind, best.x, best.y) : null;
}
/** A watch near this roof whose round really passes its door. */
export function placeWatch(t: Town, roof: Bld, kept: Set<number>): Bld | null {
  const near = tileAt(t, roof.x, roof.y);
  const doors = doorsOf(t, roof);
  let best: { x: number; y: number; value: number } | undefined;
  for (let tile = 0; tile < t.map.terrain.length; tile++) {
    const [x, y] = xyOf(t, tile);
    const value = far(t, tile, near);
    if (value > 14 || (best && value >= best.value) || placeProblem(t, 'watch', x, y)) continue;
    if (tilesOf(t, { kind: 'watch', x, y }).some((one) => kept.has(one))) continue;
    const { beats, fresh } = planRounds(t, 'watch', x, y);
    const walked = fresh ?? beats.flatMap((beat) => beat.tiles);
    if (doors.some((door) => walked.includes(door))) best = { x, y, value };
  }
  return best ? t.place('watch', best.x, best.y) : null;
}
const kindsWith = (t: Town, kind: Kind) => t.state.blds.filter((b) => b.kind === kind);

/** The way over the land from the nearest street to each tile that a street can reach. */
function waysFromStreets(t: Town) {
  const before = new Map<number, number>();
  const queue = t.state.roads.flatMap((road, tile) => (road ? [tile] : []));
  for (const tile of queue) before.set(tile, tile);
  for (const tile of queue)
    for (const next of neighbours(t, tile)) {
      if (before.has(next) || t.buildingAt[next] || !isPavable(t, next)) continue;
      if (Math.abs(t.map.height[next] - t.map.height[tile]) > 1) continue;
      before.set(next, tile);
      queue.push(next);
    }
  const wayTo = (end: number) => {
    const tiles = [end];
    while (before.get(tiles[0]) !== tiles[0]) tiles.unshift(before.get(tiles[0])!);
    return tiles;
  };
  return { reached: queue, wayTo };
}
/** Joins this building to the streets. */
export function connect(t: Town, b: Bld) {
  // Only streets that reach the gate count: a piece that lies loose beside the house joins it to nothing.
  const ways = streetWays(t);
  const sides = [...new Set(tilesOf(t, b).flatMap((tile) => neighbours(t, tile)))];
  const [end] = sides
    .filter(
      (tile) => ways.tiles.has(tile) && Math.abs(t.map.height[tile] - t.map.height[tileAt(t, b.x, b.y)]) <= 1,
    )
    .sort((a, b) => ways.tiles.get(a)! - ways.tiles.get(b)!);
  if (end !== undefined && ways.tiles.get(end)) t.pave(newStreetTo(t, ways, end));
}
/** What he says when only a street is missing at the marker. */
const STREET_FIRST = FREE_STREET('').split('.')[0];
const STREET_OVER = FREE_STREET_OVER('').split('.')[0];
/** Draws a street to the marker, as he says, also through a ford. */
function streetToMarker(t: Town, marker: number) {
  const ways = streetWays(t);
  return ways.tiles.has(marker) && t.pave(newStreetTo(t, ways, marker));
}
/** As one click in the game: a farmhouse comes with its first field. */
export const click = (t: Town, kind: Kind, x: number, y: number) =>
  kind === 'farmhouse' ? layFarm(t, x, y) : t.place(kind, x, y);
/** Draws a street to a place near this tile, and puts the building at its end. */
export function reachAndPlace(t: Town, kind: Kind, goal: number, isFree = anywhere): Bld | null {
  const { size } = BUILDINGS[kind];
  const { reached, wayTo } = waysFromStreets(t);
  reached.sort((a, b) => far(t, a, goal) - far(t, b, goal));
  for (const end of reached.slice(0, 400)) {
    const isPaved = t.pave(wayTo(end));
    const serves = servesHomeAt(t, kind, goal);
    const b = besides(t, kind, size, end, (x, y) => serves(x, y) && isFree(x, y));
    if (b) return b;
    if (isPaved) t.undo();
  }
  return null;
}
const isPavable = (t: Town, tile: number) => [0, 4, 5, 6, 8, 9, 11].includes(t.map.terrain[tile]);
function besides(t: Town, kind: Kind, size: number, end: number, serves: (x: number, y: number) => boolean) {
  const [ex, ey] = xyOf(t, end);
  for (let y = ey - size; y <= ey + 1; y++)
    for (let x = ex - size; x <= ex + 1; x++) {
      if (x < 0 || y < 0 || x + size > t.map.size || y + size > t.map.size) continue;
      if (!doorsAt(t, x, y, size).includes(end) || placeProblem(t, kind, x, y)) continue;
      if (serves(x, y)) return click(t, kind, x, y);
    }
  return null;
}

/** Drags a small garden from the marker. */
export function plantGarden(t: Town, corner: number, build?: (plan: Proposal) => boolean) {
  const [x, y] = xyOf(t, corner);
  const plan = proposeGarden(t, corner, tileAt(t, x + 2, y + 2), 'formal');
  return !plan.problem && (build ? build(plan) : !!buildDesign(t, plan));
}
export interface FreeLog {
  /** Each new task with its month. */
  tasks: { month: number; id: string; text: string }[];
  /** What the guide said, without the task. */
  built: Kind[];
  /** The task for which he found no place. */
  failed?: string;
}
/** Plays so many months. "offer" is the number of the offer that he takes. */
export function playFree(t: Town, months: number, offer = 0, eachMonth?: (log: FreeLog) => void): FreeLog {
  const log: FreeLog = { tasks: [], built: [] };
  const end = t.state.tick + months * MONTH;
  while (t.state.tick < end && !t.state.freePlay!.ruined) {
    followGuide(t, offer, log);
    t.step();
    if (t.state.tick % MONTH === 0) eachMonth?.(log);
  }
  return log;
}
export function followGuide(t: Town, offer: number, log: FreeLog, buildGarden?: (plan: Proposal) => boolean) {
  if (t.state.tick % 100) return;
  // The one thing that still asks for him after the first Decent home.
  if (orderOfYear(t)?.state === 'asked') answerOrder(t, true);
  // "Sow millet", says the button under the notice.
  followLesson(t);
  const now = guide(t);
  if (!now) return;
  if (now.task !== log.tasks.at(-1)?.text) log.tasks.push({ month: t.month(), id: now.id, text: now.task });
  // What found no place now finds none in five seconds either.
  if (now.task === log.failed && t.state.tick % 2000) return;
  doTask(t, now, offer, log, buildGarden);
}
/** One task of the sign writer, as somebody does it who reads the words and uses the button below them. */
export function doTask(
  t: Town,
  now: GuideStep,
  offer: number,
  log: FreeLog,
  buildGarden?: (plan: Proposal) => boolean,
) {
  const build = (kind: Kind, near: number) => {
    const b =
      (((kind === 'food' || kind === 'goods') && placeShop(t, kind, near)) || placeNear(t, kind, near)) ??
      reachAndPlace(t, kind, near);
    if (b) log.built.push(kind);
    log.failed = b ? undefined : now.task;
  };
  if (now.id === 'make-room') {
    if (!t.remove(now.place!)) log.failed = now.task;
    return;
  }
  if (now.id === 'build-again') {
    const b = buildAgain(t, t.buildingAt[now.place!]);
    if (b) log.built.push(b.kind);
    else log.failed = now.task;
    return;
  }
  if (now.id === 'street-water') {
    // One fountain less is a choice between homes: he leaves that to the town.
    const tower = now.tool ? t.place('aqueduct', ...xyOf(t, now.place!)) : t.bld(t.buildingAt[now.place!]);
    if (tower?.kind !== 'aqueduct') {
      log.failed = now.task;
      return;
    }
    const { asks } = stagesOf(t, tower)[tower.work!.done];
    if (t.startStage(tower.id, undefined, asks && 'baths')) log.failed = now.task;
    return;
  }
  if (now.id === 'street-fetch' && now.place !== undefined && now.good) {
    t.setOrder(t.buildingAt[now.place], now.good, { kind: 'fetches', loads: 2 });
    return;
  }
  if (now.id === 'street-hands') {
    const order = [...t.state.freePlay!.staffOrder];
    const i = order.indexOf('services');
    if (i > 0 && order[i - 1] === 'workshops') {
      [order[i], order[i - 1]] = [order[i - 1], order[i]];
      t.setStaffOrder(order);
    } else log.failed = now.task;
    return;
  }
  if (now.place !== undefined && now.id === 'street-stone') {
    if (!paveWithStone(t, [now.place])) log.failed = now.task;
    return;
  }
  if (now.place !== undefined && now.id === 'good-street') {
    if (now.tool === 'quarry') {
      const yard = yardNear(t, now.place);
      const plan = yard && proposeQuarry(t, yard.x, yard.y);
      if (plan && buildQuarry(t, plan)) log.built.push('quarry');
      else log.failed = now.task;
      return;
    }
    if (now.tool === 'remove') {
      if (!t.remove(now.place)) log.failed = now.task;
      return;
    }
    if (now.tool === 'paving' || now.tool === 'urn' || now.tool === 'herbs' || now.tool === 'offering') {
      const design: Design = { pieces: [{ kind: now.tool, tile: now.place }], roads: [] };
      const built = buildGarden ? buildGarden(previewBeauty(t, design)) : buildDesign(t, design);
      if (!built) log.failed = now.task;
      return;
    }
  }
  if (now.tool === 'garden') {
    // He plants one, and looks at it for a month.
    if (t.state.tick % MONTH >= 100) return;
    if (!plantGarden(t, now.place!, buildGarden)) log.failed = now.task;
    return;
  }
  if (now.id === 'way-out') {
    if (!t.pave(wayOut(t) ?? [])) log.failed = now.task;
    return;
  }
  if (now.id === 'side-street' || now.id === 'street-for') {
    // As a person does: the shortest new street to the marker.
    const line = now.id === 'side-street' ? sideStreet(t) : newStreetTo(t, streetWays(t), now.place!);
    if (!t.pave(line ?? [])) log.failed = now.task;
    return;
  }
  // "Draw them a shorter street": the marker stands on its first tile, and the plan of the carts shows the rest.
  if (now.id === 'rank-quiet' && now.tool === 'street') {
    const remedy = sendersPast(t)
      .map(({ id }) => remedyFor(t, id))
      .find((one) => one?.what === 'street' && one.tiles[0] === now.place);
    if (remedy?.what !== 'street' || !t.pave(remedy.tiles)) log.failed = now.task;
    return;
  }
  if (now.offers?.length) {
    // He chooses his work, and for the winter he takes the first thing that he hears.
    const { tool, place } = now.offers[now.id === 'land' ? offer % now.offers.length : 0];
    // The marker is the good place. Only when it is not joined to a street he looks for another one near it.
    const [x, y] = xyOf(t, place);
    const b = click(t, tool as Kind, x, y);
    if (b) connect(t, b);
    if (b || reachAndPlace(t, tool as Kind, place)) log.built.push(tool as Kind);
    else log.failed = now.task;
    return;
  }
  // What rested because he said so works again when he says so.
  if (now.task === WAIT_WORDS.paused) {
    // The one at the marker, and not each other one that rests for a good reason.
    const one = now.place === undefined ? undefined : t.bld(t.buildingAt[now.place]);
    for (const b of one?.paused ? [one] : t.state.blds) if (b.paused) t.pause(b.id, false);
  }
  const cutOff = () =>
    t.state.blds.find((b) => b.kind !== 'plot' && !isJoined(t, [t.map.gate], doorsOf(t, b)));
  if (now.tool === 'field') {
    if (!fillFarm(t, t.bld(t.buildingAt[now.place!])!)) log.failed = now.task;
  } else if (now.id === 'street') {
    firstStreets(t);
    connect(t, kindOf(t, 'family'));
  } else if (
    now.tool === 'street' &&
    [STREET_FIRST, STREET_OVER].some((words) => now.task.startsWith(words))
  ) {
    if (!streetToMarker(t, now.place!)) log.failed = now.task;
  } else if (now.id === 'cutOff') connect(t, cutOff()!);
  else if (now.tool === 'street')
    connect(t, now.id === 'conduit' ? kindOf(t, 'conduit') : (cutOff() ?? kindOf(t, 'family')));
  else if (now.id === 'trade')
    for (const { partner, good, way } of tradeRows(t)) {
      if (way === 'sell' && good !== 'grain') t.setTrade(partner, good, { kind: 'sell', loads: 1 });
    }
  else if (
    (now.id === 'earn' || (now.id === 'debt' && t.state.freePlay?.rank === 3 && !now.good)) &&
    !now.tool &&
    now.place !== undefined
  ) {
    const b = t.bld(t.buildingAt[now.place])!;
    t.pause(b.id, !b.paused);
  } else if (now.id === 'earn' && !now.tool) {
    // "Sell more in the ledger": all that lies there and is not needed. Nobody can spare food while homes are hungry.
    const isHungry = t.state.blds.some((b) => b.live && b.hungry > 0);
    for (const { partner, good, way, order, stock, kept } of tradeRows(t))
      if (
        way === 'sell' &&
        order.kind === 'none' &&
        stock - kept >= LOAD &&
        !(isHungry && FOODS.includes(good))
      )
        t.setTrade(partner, good, { kind: 'sell', loads: 1 });
  } else if (now.tool && now.tool in BUILDINGS) build(now.tool as Kind, now.place ?? familyTile(t));
  else if (now.good && now.good !== 'grain' && now.task.includes('Sell your'))
    for (const { partner, good, way } of tradeRows(t)) {
      if (way === 'sell' && good === now.good) t.setTrade(partner, good, { kind: 'sell', loads: 1 });
    }
  else if (now.good && now.task.startsWith('Stop selling'))
    for (const { partner, good } of tradeRows(t)) {
      if (good === now.good) t.setTrade(partner, good, { kind: 'none', loads: 0 });
    }
  else if (now.good && now.task.includes('Stop buying')) {
    for (const { partner, good, way } of tradeRows(t))
      if (good === now.good && way === 'buy') t.setTrade(partner, good, { kind: 'none', loads: 0 });
  } else if (now.good && now.good !== 'grain') {
    for (const { partner, good } of tradeRows(t))
      if (good === now.good) t.setTrade(partner, good, { kind: 'none', loads: 0 });
    buy(t, now.good, 6);
  } else if (now.good === 'grain') {
    // "Buy grain under 10."
    const [, told] = now.task.match(/under (\d+)/) ?? [];
    const untilHarvest = now.task === FREE_HUNGER.until || now.task === WINTER_WORDS.harvest;
    const loads = told ? Number(told) : untilHarvest ? 8 : 4;
    buy(t, 'grain', loads);
  }
  if (now.id === 'conduit') t.startStage(kindOf(t, 'conduit').id);
}
