// A mayor who wants people to say one thing of his town. The steward goes on with the town as before, and before each of his looks this
// one does what the guide and the panels say for his aim. He has no secret numbers, and he pays for all of it.

import type { AimId } from '../../src/data/aims';
import { BEAUTY, PIECES } from '../../src/data/beauty';
import { BUILDINGS } from '../../src/data/buildings';
import { ELITE } from '../../src/data/elite';
import { GODS, type God } from '../../src/data/gods';
import { LOAD } from '../../src/data/goods';
import { GREAT, GREAT_WORKS } from '../../src/data/greatWorks';
import { JARS, partnersOf } from '../../src/data/trade';
import { MONTH } from '../../src/data/year';
import { aimGoals } from '../../src/sim/aim';
import { beautyOf } from '../../src/sim/beauty';
import { placePiece } from '../../src/sim/beautyBuildings';
import { today } from '../../src/sim/calendar';
import { eliteSite, elitesOf, houseGoal } from '../../src/sim/elite';
import { firstCause } from '../../src/sim/eliteCause';
import { stockOf } from '../../src/sim/goods';
import { greatsOf, isFinished } from '../../src/sim/greatWorks';
import {
  doorsOf,
  gapTo,
  neighbours,
  placeProblem,
  stepsAround,
  tilesIn,
  tilesOf,
  xyOf,
} from '../../src/sim/ground';
import { isToolHidden } from '../../src/sim/hidden';
import { eatsThreeFoods } from '../../src/sim/meals';
import { giveOffering } from '../../src/sim/offerings';
import { hasRock } from '../../src/sim/quarryPlan';
import { ownShips } from '../../src/sim/ships';
import { orderHull } from '../../src/sim/slip';
import { countJobs, countWorkers } from '../../src/sim/staff';
import type { Town } from '../../src/sim/town';
import { mostLoads, ownGoods, tradeOrder } from '../../src/sim/trade';
import type { Bld, Good, Kind } from '../../src/sim/types';
import { lackingGoods, stagesOf } from '../../src/sim/works';
import { actForWork, middle, placeNear } from './bronze';
import type { Steward } from './steward';
import { openBank } from './stone';
import { buildPress, sellJars } from './vines';

const RESERVE = 150;
const one = (t: Town, kind: Kind) => t.listOf(kind, [kind])[0] as Bld | undefined;
const handsFree = (t: Town) => countWorkers(t) - countJobs(t);

/** Goods that this work still takes come from a partner, or from a workshop of the town. */
function provide(player: Steward, goods: Partial<Record<Good, number>>): boolean {
  const { t } = player;
  for (const [good, units] of Object.entries(goods) as [Good, number][]) {
    const lacks = Math.ceil((units - stockOf(t, good)) / LOAD);
    // A cart full of grain never has room for a block, so he cuts his own stone.
    const seller =
      good === 'stone' && hasRock(t) && !isToolHidden(t, 'quarry')
        ? undefined
        : partnersOf(t.map).find((partner) => mostLoads(t, partner, good, 'buy'));
    if (!seller) {
      if (lacks <= 0) continue;
      const maker = ({ wood: 'forester', clay: 'claypit', stone: 'quarry' } as Partial<Record<Good, Kind>>)[
        good
      ];
      // Nobody makes it here, and nobody who comes today sells it. At an inn others stop.
      if (!maker) {
        if (finish(player, 'gateInn', 1, xyOf(t, t.map.gate), 14)) return true;
        continue;
      }
      const isBusy = t.listOf(maker, [maker]).some(({ site }) => site);
      if (isBusy || handsFree(t) < BUILDINGS[maker].jobs || t.listOf(maker, [maker]).length > 2) continue;
      if (maker !== 'quarry') {
        if (player.buildForGuide(maker)) return true;
      } else if (!one(t, maker) && t.state.tick % MONTH < player.ways.pause && t.state.money > 300)
        try {
          openBank(t, 'quiet');
          return true;
        } catch {
          // This land has no rock that one can reach.
        }
      continue;
    }
    const { kind } = tradeOrder(t, seller, good);
    if (lacks <= 0 || kind === 'buy') continue;
    for (const partner of partnersOf(t.map))
      if (tradeOrder(t, partner, good).kind === 'sell') t.setTrade(partner, good, { kind: 'none', loads: 0 });
    for (const store of t.listOf('store', ['store'])) t.setOrder(store.id, good, { kind: 'takes', loads: 4 });
    if (!t.setTrade(seller, good, { kind: 'buy', loads: Math.ceil(units / LOAD) })) return true;
  }
  return false;
}
/** At the water, the nearest place to the homes, with as long a street as it takes. */
export function placeByWater(player: Steward, kind: Kind): boolean {
  const { t } = player;
  if (t.state.tick % (3 * MONTH) > player.ways.pause) return false;
  const [mx, my] = middle(t);
  const { size } = BUILDINGS[kind];
  const places = Array.from({ length: t.map.size ** 2 }, (_, tile) => xyOf(t, tile))
    .filter(([x, y]) => [undefined, 'street'].includes(placeProblem(t, kind, x, y)))
    .sort(([a, b], [c, d]) => Math.hypot(a - mx, b - my) - Math.hypot(c - mx, d - my));
  for (const [x, y] of places.slice(0, 120)) {
    const tiles = tilesIn(t, x, y, size);
    const gap = gapTo(t, new Set(tiles));
    if (
      !gap ||
      gap.some((at) => player.isKept(at)) ||
      t.state.money < BUILDINGS[kind].cost + gap.length * 2 + RESERVE
    )
      continue;
    if (gap.length) t.pave(gap);
    if (t.place(kind, x, y)) return true;
    if (gap.length) t.undo();
  }
  return false;
}
/** Places it, joins it to the street, and begins one stage after the other. */
export function finish(
  player: Steward,
  kind: Kind,
  stages: number,
  near?: [number, number],
  most = 40,
): boolean {
  const { t } = player;
  const b = one(t, kind);
  if (!b)
    return (
      t.state.money >= BUILDINGS[kind].cost + RESERVE &&
      (near ? !!placeNear(player, kind, near, most) : placeByWater(player, kind))
    );
  // "Waits for 3 loads of clay", while the kilns burn all that comes: they rest until the builders have it.
  const wantsClay = lackingGoods(b).some(([good]) => good === 'clay');
  for (const kiln of t.listOf('kiln', ['kiln'])) if (!!kiln.paused !== wantsClay) t.pause(kiln.id, wantsClay);
  if (b.site || b.work!.done >= stages) return false;
  if (!doorsOf(t, b).length) {
    const gap = gapTo(t, new Set(tilesOf(t, b)));
    return !!gap && t.pave(gap);
  }
  const stage = stagesOf(t, b)[b.work!.done];
  if (!stage) return false;
  if (provide(player, stage.goods)) return true;
  if (b.work!.running || t.state.money < stage.coins + RESERVE) return false;
  return !t.startStage(b.id, undefined, stage.asks?.[0]);
}
/** Who comes finds something to buy. */
export function sellToAll(t: Town): boolean {
  for (const partner of partnersOf(t.map))
    for (const good of ownGoods(t)) {
      if (
        good === 'grain' ||
        !mostLoads(t, partner, good, 'sell') ||
        tradeOrder(t, partner, good).kind !== 'none'
      )
        continue;
      if (partnersOf(t.map).some((other) => tradeOrder(t, other, good).kind === 'buy')) continue;
      if (!t.setTrade(partner, good, { kind: 'sell', loads: 1 })) return true;
    }
  return false;
}

const isOpen = (t: Town, id: string) => aimGoals(t).some((goal) => goal.id === id && goal.state === 'open');
/** A house for this god, and an offering in the half year before his feast. */
export function honour(player: Steward, god: God): boolean {
  const { t } = player;
  if (finish(player, god, 4, middle(t))) return true;
  const temple = one(t, god);
  const until = (GODS[god].feast.month - today(t).month + 12) % 12;
  return !!temple && until <= 6 && !giveOffering(t, temple.id);
}

const PLANS: Record<AimId, (player: Steward) => boolean> = {
  potters: (player) => {
    const { t } = player;
    const gate = xyOf(t, t.map.gate);
    if (finish(player, 'gateInn', 3, gate, 14) || sellToAll(t)) return true;
    if (isOpen(t, 'partners') && finish(player, 'port', 2)) return true;
    if (isOpen(t, 'feast:mercury') && honour(player, 'mercury')) return true;
    const sites = t.listOf('pottery work', ['kiln', 'claypit', 'forester']).some(({ site }) => site);
    if (!isOpen(t, 'made:pottery') || sites || t.state.money < 300 || handsFree(t) < 12) return false;
    const count = (kind: Kind) => t.listOf(kind, [kind]).length;
    if (count('kiln') < 5) return player.buildForGuide('kiln');
    if (count('claypit') < 2) return player.buildForGuide('claypit');
    return count('forester') < 2 && player.buildForGuide('forester');
  },
  quiet: (player) => {
    const { t } = player;
    if (t.state.money < 300) return false;
    if (isOpen(t, 'feast:venus') && honour(player, 'venus')) return true;
    const plain = t.state.blds.filter((b) => b.kind === 'plot' && b.live && beautyOf(t, b) < BEAUTY.fine);
    return plain.length > 0 && player.beautify(plain);
  },
  table: (player) => {
    const { t } = player;
    if (!one(t, 'winePress') && t.state.money > 300)
      if (buildPress(t, 'winePress', (tile) => !player.isKept(tile))) return true;
    for (const good of ['fish', 'beans', 'pork'] as const) {
      for (const partner of partnersOf(t.map))
        if (
          tradeOrder(t, partner, good).kind === 'sell' &&
          !t.setTrade(partner, good, { kind: 'none', loads: 0 })
        )
          return true;
      const seller = partnersOf(t.map).find((partner) => mostLoads(t, partner, good, 'buy'));
      if (seller && tradeOrder(t, seller, good).kind !== 'buy' && t.state.money > 300)
        if (!t.setTrade(seller, good, { kind: 'buy', loads: 4 })) return true;
    }
    // Only who lives in a Fine place asks for a third food: the shop brings it to those first.
    const plain = t.state.blds.filter((b) => b.kind === 'plot' && b.live && beautyOf(t, b) < BEAUTY.fine);
    if (t.state.money > 400 && plain.length && player.beautify(plain)) return true;
    const hungry = t.state.blds.filter((b) => b.kind === 'plot' && b.live && !eatsThreeFoods(b)).length;
    if (hungry < 3 || t.state.money < 300 || t.state.tick % (4 * MONTH) > player.ways.pause) return false;
    for (const kind of ['landing', 'pigs', 'granary'] as const)
      if (
        t.listOf(kind, [kind]).length < 3 &&
        handsFree(t) >= BUILDINGS[kind].jobs &&
        player.buildForGuide(kind)
      )
        return true;
    return false;
  },
  harbour: (player) => {
    const { t } = player;
    if (finish(player, 'port', 3) || sellToAll(t)) return true;
    if ((one(t, 'port')?.work?.done ?? 0) < 1) return false;
    const slip = one(t, 'slip');
    if (ownShips(t).length < 2) {
      if (!slip) return t.state.money > 400 && placeByWater(player, 'slip');
      if (!slip.site && !doorsOf(t, slip).length) {
        const gap = gapTo(t, new Set(tilesOf(t, slip)));
        return !!gap && t.pave(gap);
      }
      return (
        !slip.site && !slip.hull && (provide(player, { wood: 5 * LOAD }) || !orderHull(t, slip.id, 'barge'))
      );
    }
    // Now the chest: he builds nothing new.
    Object.assign(player.ways, { reserve: 100000, people: 0, wantsHandsome: false, hearsCouncil: false });
    return false;
  },
  families: (player) => {
    const { t } = player;
    const presses = ['winePress', 'olivePress'] as const;
    for (const press of presses)
      if (!one(t, press) && t.state.money > 300 && buildPress(t, press, (tile) => !player.isKept(tile))) {
        sellJars(t);
        return true;
      }
    // Some loads of each stay in the town for the servants.
    for (const good of [...JARS, 'cloth', 'pottery'] as const)
      for (const partner of partnersOf(t.map)) {
        const order = tradeOrder(t, partner, good);
        if (order.kind === 'sell' && order.loads < 3) t.setTrade(partner, good, { kind: 'sell', loads: 3 });
      }
    if (elitesOf(t).length < 2) return t.state.money > BUILDINGS.elite.cost + 200 && placeHouse(player);
    for (const b of elitesOf(t)) {
      if (b.site) continue;
      const cause = firstCause(t, b, houseGoal(t, b));
      if (!cause || cause.isFine) continue;
      if (cause.lens === 'beauty' && decorate(player, b)) return true;
      const [tool] = cause.tools ?? [];
      if (!tool || tool === 'street' || tool === 'plot') continue;
      if (['fountain', 'shrine', 'baths'].includes(tool)) {
        if (beside(player, b, tool as Kind)) return true;
        // No free place at a street: he lays one.
        const pays = t.state.tick % MONTH < player.ways.pause && t.state.money > BUILDINGS.baths.cost + 250;
        if (tool === 'baths' && pays && placeNear(player, 'baths', [b.x, b.y], 12)) return true;
      } else if (
        t.state.tick % (6 * MONTH) < player.ways.pause &&
        handsFree(t) >= BUILDINGS[tool as Kind].jobs
      )
        if (player.buildForGuide(tool as Kind)) return true;
    }
    return false;
  },
  work: (player) => {
    const { t } = player;
    // The one with the smallest bill that this land knows, and then the next one. A tomb wants a great family first.
    const [kind] = GREAT_WORKS.filter(
      (one) =>
        one !== 'roundTomb' &&
        GREAT[one].maps.includes(t.map.key) &&
        !greatsOf(t).some((b) => b.kind === one && isFinished(b)),
    ).sort((a, b) => billOf(a) - billOf(b));
    return actForWork(player, kind, true);
  },
};
const billOf = (kind: (typeof GREAT_WORKS)[number]) =>
  GREAT[kind].stages.reduce((sum, { coins }) => sum + coins, 0);

/** A corner with neighbours for the morning, without carts and smoke, the nearest to the other homes. */
function placeHouse(player: Steward): boolean {
  const { t } = player;
  // To look everywhere takes long, so he walks round once in three months.
  if (t.state.tick % (3 * MONTH) > player.ways.pause) return false;
  const homes = t.listOf('plot', ['plot']).filter((home) => home.live);
  const places: { x: number; y: number; far: number }[] = [];
  for (let tile = 0; tile < t.map.size ** 2; tile++) {
    const [x, y] = xyOf(t, tile);
    const problem = placeProblem(t, 'elite', x, y);
    if (problem && problem !== 'street') continue;
    if (tilesIn(t, x, y, BUILDINGS.elite.size).some((at) => player.isKept(at))) continue;
    const far =
      homes.map((home) => Math.hypot(home.x - x - 1, home.y - y - 1)).sort((a, b) => a - b)[7] ?? 99;
    if (far < 18) places.push({ x, y, far });
  }
  // A great domus wants warm baths within a short walk, so he begins beside those of the town.
  const warm = new Set(
    t
      .listOf('all baths', ['baths', 'largeBaths'])
      .flatMap((b) => [...stepsAround(t, doorsOf(t, b), ELITE.near - 3).keys()]),
  );
  const isWarm = ({ x, y }: { x: number; y: number }) =>
    tilesIn(t, x - 1, y - 1, BUILDINGS.elite.size + 2).some((at) => warm.has(at));
  const nearest = places.sort((a, b) => Number(isWarm(b)) - Number(isWarm(a)) || a.far - b.far);
  for (const { x, y } of nearest.slice(0, 300)) {
    const gap = gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS.elite.size)));
    if (!gap || gap.length > 12 || (gap.length && !t.pave(gap))) continue;
    const { people, isBusy, smoke } = eliteSite(t, x, y);
    if (people >= ELITE.clients * 10 && !isBusy && !smoke && t.place('elite', x, y)) return true;
    if (gap.length) t.undo();
  }
  return false;
}
/** One piece near this house, the cheapest for its points. */
function decorate(player: Steward, b: Bld): boolean {
  const { t } = player;
  const before = beautyOf(t, b);
  let best: { kind: keyof typeof PIECES; tile: number; worth: number } | undefined;
  for (const [kind, { size, coins, joins, earned }] of Object.entries(PIECES) as [
    keyof typeof PIECES,
    (typeof PIECES)[keyof typeof PIECES],
  ][]) {
    if (earned || joins === 'wall' || t.state.money - coins < RESERVE) continue;
    let looks = 0;
    for (let y = b.y - 3; y < b.y + 7 && looks < 5; y++)
      for (let x = b.x - 3; x < b.x + 7 && looks < 5; x++) {
        const tile = y * t.map.size + x;
        if (tilesIn(t, x, y, size).some((at) => player.isKept(at)) || !placePiece(t, kind, tile)) continue;
        looks++;
        const more = beautyOf(t, b) - before;
        t.undo();
        if (more > 0 && (!best || more / (coins + 15) > best.worth))
          best = { kind, tile, worth: more / (coins + 15) };
      }
  }
  return !!best && !!placePiece(t, best.kind, best.tile);
}
/** What the house asks for, within its steps. */
function beside(player: Steward, b: Bld, kind: Kind): boolean {
  const { t } = player;
  if (t.state.money - BUILDINGS[kind].cost < RESERVE) return false;
  const { size } = BUILDINGS[kind];
  for (const door of stepsAround(t, doorsOf(t, b), 12).keys())
    for (const next of neighbours(t, door)) {
      const [x, y] = xyOf(t, next);
      for (const [i, j] of [
        [x, y],
        [x - size + 1, y - size + 1],
      ])
        if (
          !tilesIn(t, i, j, size).some((at) => kind !== 'baths' && player.isKept(at)) &&
          t.place(kind, i, j)
        )
          return true;
    }
  return false;
}

/** One look: first his aim, and then the town. */
export function actForAim(player: Steward, id: AimId) {
  if (!PLANS[id](player)) player.act();
}
