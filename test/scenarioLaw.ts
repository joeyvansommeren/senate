// A goal follows the town while the book is open. The count on the last page must survive later work.
import { LOAD } from '../src/data/goods';
import { MEALS, SETTLE_MONTHS } from '../src/data/homes';
import { hasLocalGoals } from '../src/data/scenarios';
import { PAVING } from '../src/data/stone';
import { BENCH_STEPS } from '../src/data/supper';
import { WEATHER_AT } from '../src/data/weather';
import { MONTH } from '../src/data/year';
import { onFerry } from '../src/sim/crossingLine';
import { lowGround } from '../src/sim/flood';
import { doorsAt, doorsOf, linked, neighbours, pathBetween, tilesOf, xyOf } from '../src/sim/ground';
import { countPromises } from '../src/sim/promises';
import { bookOf, playOf, scenarioGoals } from '../src/sim/scenario';
import type { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import type { Law } from './law';

function storedLoads(t: Town, stores: Bld[]) {
  const { going } = countPromises(t.state.walkers);
  return (good: 'wine' | 'oil' | 'grain') => {
    let units = 0;
    for (const store of stores)
      units += Math.max(0, (store.stock[good] ?? 0) - (going.get(store.id)?.[good] ?? 0));
    return Math.floor(units / LOAD);
  };
}

// Count from the plant towards the two-by-two homes. A diagonal leaves two steps to the nearest tile.
function weddingCount(t: Town, homes: Bld[]) {
  const windows = new Set<number>();
  for (const [tile, grove] of Object.entries(t.state.freePlay!.groves ?? {})) {
    if (!grove.press) continue;
    const [x, y] = xyOf(t, Number(tile));
    for (const h of homes) {
      const dx = Math.max(h.x - x, 0, x - h.x - 1);
      const dy = Math.max(h.y - y, 0, y - h.y - 1);
      if (dx + dy === 1) windows.add(h.id);
    }
  }
  const loads = storedLoads(
    t,
    t.state.blds.filter((b) => b.kind === 'store'),
  );
  return { lampHomes: windows.size, wineStored: loads('wine'), oilStored: loads('oil') };
}

function coinCount(t: Town, answers: string[]) {
  const free = t.state.freePlay!;
  const sold = (free.annals ?? []).reduce((n, year) => n + year.sold, free.trade.paid ?? 0);
  const woolPaid = Math.floor(sold / LOAD);
  const receipts: Record<string, number> = {
    'doors/open': 2,
    'road/send': 2,
    'pledge/half': 4,
    'pledge/full': 8,
  };
  return {
    woolPaid,
    struck: Number(free.coin?.state === 'struck'),
    bags: answers.reduce((n, a) => n + (receipts[a] ?? 0), woolPaid),
  };
}

// Walk out from each seat separately. Two benches sharing a door still have just one family there.
function checkSupper(t: Town, settled: Bld[]) {
  const street = new Set<number>();
  function walk(tile: number, left: number) {
    street.add(tile);
    const cost = onFerry(t, tile) ? 2 : 1;
    if (left >= cost)
      for (const next of neighbours(t, tile)) if (linked(t, tile, next)) walk(next, left - cost);
  }
  for (const p of t.state.freePlay!.pieces ?? [])
    if (p.kind === 'bench') for (const tile of doorsAt(t, ...xyOf(t, p.tile), 1)) walk(tile, BENCH_STEPS);
  const edge = bookOf(t)!.answers.includes('street/edge');
  const homes = t.state.blds.filter((b) => b.kind === 'plot' && b.live && b.got.food > 0);
  return {
    oldHomes: t.state.blds.filter((b) => b.kind === 'plot' && b.live && b.y < xyOf(t, t.map.gate)[1]).length,
    beerTables: settled.filter(
      (b) =>
        b.beer &&
        b.got.food > 0 &&
        (!edge || b.y > xyOf(t, t.map.gate)[1]) &&
        doorsOf(t, b).some((d) => street.has(d)),
    ).length,
    breadHomes: homes.filter(
      (b) => (b.meals ?? []).slice(-MEALS.kept).filter((meal) => meal === 'bread').length >= MEALS.bread,
    ).length,
  };
}

function winterCounts(t: Town) {
  const low = lowGround(t.map);
  const stores = t.state.blds.filter((b) => {
    if (b.kind !== 'granary' || b.site || b.paused || !b.staffed) return false;
    if (tilesOf(t, b).some((tile) => low.has(tile))) return false;
    return pathBetween(t, [t.map.gate], doorsOf(t, b), true);
  });
  return {
    dryGrain: storedLoads(t, stores)('grain'),
    floodsPast: [9, 21].filter((month) => t.state.tick >= month * MONTH + WEATHER_AT).length,
  };
}

export const LOCAL_COUNT: Law<{ last?: string }> = {
  name: 'the local goals count the town until the last day',
  when: 'step',
  isFor(t) {
    const def = playOf(t)?.def;
    return !!def && hasLocalGoals(def);
  },
  begin: () => ({}),
  *wrong(t, kept) {
    const book = bookOf(t)!;
    if (book.result) {
      const now = JSON.stringify(scenarioGoals(t));
      kept.last ??= now;
      if (now !== kept.last) yield 'the count changed after the last day';
      return;
    }
    const { def } = playOf(t)!;
    const stage = t.state.blds.find((b) => b.kind === 'theatre')?.theatre;
    const settled = t.state.blds.filter(
      (b) => b.kind === 'plot' && b.live && b.q >= 1 && b.calm >= SETTLE_MONTHS,
    );
    const counts: Record<string, number> = {
      ...(def.features?.includes('vines') && weddingCount(t, settled)),
      ...(def.features?.includes('coin') && coinCount(t, book.answers)),
      ...(t.rules.beer && checkSupper(t, settled)),
      ...(def.features?.includes('flood') && winterCounts(t)),
      shows: stage?.shown ?? 0,
      audience: stage?.last?.locals ?? 0,
      fishSent: Math.floor((book.sent.fish ?? 0) / LOAD),
      cartRoad: Number(def.cartTo !== undefined && !!pathBetween(t, [t.map.gate], [def.cartTo], true)),
      islandHomes: settled.filter(
        (b) =>
          b.got.food > 0 &&
          t.state.blds.some(
            (well) =>
              well.kind === 'well' &&
              well.id === b.at.water &&
              doorsOf(t, well).some((d) => d === def.cartTo),
          ),
      ).length,
      pavedHomes: settled.filter((b) => doorsOf(t, b).some((d) => t.state.roads[d] === PAVING.level)).length,
    };
    for (const [i, goal] of scenarioGoals(t).entries()) {
      const name = def.goals[i].measure;
      if (!Object.hasOwn(counts, name)) continue;
      const n = counts[name];
      if (goal.now !== (goal.atMost ? n : Math.min(n, goal.of)))
        yield `${goal.text} shows ${goal.now} while the town has ${n}`;
    }
  },
};
