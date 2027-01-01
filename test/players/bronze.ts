// The mayor of a town who wants one great work, the bronze or the temple. The steward runs the town. He himself only does what the panel of the work says:
// a camp, a street, the good that is lacking, the next stage. He keeps no secret numbers and buys nothing twice.

import { BUILDINGS } from '../../src/data/buildings';
import { isOblong, sidesOf, sizeOf } from '../../src/data/footprint';
import { LOAD } from '../../src/data/goods';
import { GREAT, type Great } from '../../src/data/greatWorks';
import { partnersOf } from '../../src/data/trade';
import { MONTH } from '../../src/data/year';
import { waterFor } from '../../src/sim/aqueduct';
import { publicWater } from '../../src/sim/beautyCare';
import { stockOf } from '../../src/sim/goods';
import { campNear, greatsOf, isFinished, restOf, whyNotBegin } from '../../src/sim/greatWorks';
import { doorsOf, gapTo, placeProblem, tileAt, tilesIn, tilesOf } from '../../src/sim/ground';
import { countPeople } from '../../src/sim/homes';
import { quarryWait } from '../../src/sim/quarry';
import type { Town } from '../../src/sim/town';
import { mostLoads, tradeOrder } from '../../src/sim/trade';
import type { Bld, Good, Kind } from '../../src/sim/types';
import { waterSupply } from '../../src/sim/works';
import type { Steward } from './steward';
import { openBank } from './stone';
import { buildPress } from './vines';

/** Coins that stay in the chest when he begins a stage or buys for it. */
const RESERVE = 150;
/** The nearest free place around the middle of the homes, on nobody's plan, with a short street to it. */
export function placeNear(
  player: Steward,
  kind: Kind,
  [cx, cy]: [number, number],
  most = 40,
): Bld | undefined {
  const { t } = player;
  const longest = Math.max(...sidesOf({ kind }));
  // A long one may lie either way.
  const fronts = isOblong(kind) ? [0, 1] : [0];
  for (let r = 0; r < most; r++)
    for (let y = cy - r; y <= cy + r; y++)
      for (let x = cx - r; x <= cx + r; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
        for (const front of fronts) {
          const why = placeProblem(t, kind, x, y, undefined, undefined, front);
          if (why && why !== 'street') continue;
          const tiles = tilesIn(t, x, y, sizeOf({ kind, front }));
          if (tiles.some((tile) => player.isKept(tile))) continue;
          const gap = gapTo(t, new Set(tiles));
          if (!gap || gap.length > (longest > 5 ? 30 : 12) || gap.some((tile) => player.isKept(tile)))
            continue;
          if (gap.length) t.pave(gap);
          const b = t.place(kind, x, y, undefined, front);
          if (b) return b;
        }
      }
  return undefined;
}
export function middle(t: Town): [number, number] {
  const homes = t.state.blds.filter((b) => b.kind === 'plot' && b.live);
  const mean = (side: 'x' | 'y') => Math.round(homes.reduce((sum, b) => sum + b[side], 0) / homes.length);
  return [mean('x'), mean('y')];
}
/** Loads of this good that all stages still to come will take. */
const stillNeeds = (b: Bld, good: Good) =>
  (GREAT[b.kind as Great].stages.slice(b.work!.done).reduce((sum, { goods }) => sum + (goods[good] ?? 0), 0) -
    (b.work!.got[good] ?? 0)) /
  LOAD;

/** Stakes and a cord, long before he can begin: a large town has no such ground left. */
export const stake = (player: Steward, kind: Great) =>
  greatsOf(player.t).some((b) => b.kind === kind) || !!placeNear(player, kind, middle(player.t));
/** One thing at a time, before the steward does his. True if he did something. With "saves" the steward buys nothing that can wait
 * while the town still needs coins for a quarry. */
export function actForWork(player: Steward, kind: Great, saves = false): boolean {
  const { t } = player;
  const b = greatsOf(t).find((one) => one.kind === kind);
  if (!b) return !!placeNear(player, kind, middle(t));
  if (isFinished(b)) return false;
  const { money } = t.state;
  if (!campNear(t, b))
    return (
      money >= BUILDINGS.camp.cost + RESERVE &&
      // "Too far from the stakes" says the tool.
      !!placeNear(player, 'camp', [b.x, b.y], 20)
    );
  if (!doorsOf(t, b).length) {
    const gap = gapTo(t, new Set(tilesOf(t, b)));
    return !!gap && t.pave(gap);
  }
  // What comes by cart, a few loads a year. A temple also wants wine and oil for its opening.
  for (const good of ['bronze', 'marble', 'stone', 'brick', 'wine', 'oil'] as const) {
    const seller = partnersOf(t.map).find((one) => mostLoads(t, one, good, 'buy'));
    if (!seller || !stillNeeds(b, good)) continue;
    // What lies in the stores counts, and an own quarry gives stone for less.
    const own =
      good === 'stone' &&
      t.listOf('quarry', ['quarry']).some((yard) => yard.site || quarryWait(t, yard).why !== 'land')
        ? Number.POSITIVE_INFINITY
        : 0;
    const lacks = Math.max(0, Math.ceil(stillNeeds(b, good) - own));
    const order = tradeOrder(t, seller, good);
    const wanted = money > RESERVE + 150 ? Math.min(lacks, mostLoads(t, seller, good, 'buy')) : 0;
    if ((order.kind === 'buy' ? order.loads : 0) === wanted) continue;
    // "A town buys stone or sells it, never both."
    for (const other of partnersOf(t.map))
      if (wanted && tradeOrder(t, other, good).kind === 'sell')
        t.setTrade(other, good, { kind: 'none', loads: 0 });
    for (const store of t.listOf('store', ['store']))
      t.setOrder(store.id, good, { kind: 'takes', loads: Math.max(1, lacks) });
    if (t.setTrade(seller, good, wanted ? { kind: 'buy', loads: wanted } : { kind: 'none', loads: 0 }))
      continue;
    return true;
  }
  const lacksStone = stillNeeds(b, 'stone') * LOAD > stockOf(t, 'stone');
  // A rock of 16 loads or so ends. A temple may need a second one.
  const wantsQuarry =
    lacksStone &&
    t.listOf('quarry', ['quarry']).every((yard) => !yard.site && quarryWait(t, yard).why === 'land');
  player.ways.reserve = RESERVE + (saves && wantsQuarry ? BUILDINGS.quarry.cost : 0);
  // He walks round the land for a new bank or a hill once a month, not each time he looks at the panel.
  const looksRound = t.state.tick % MONTH < player.ways.pause;
  if (wantsQuarry && looksRound && money >= BUILDINGS.quarry.cost + RESERVE) {
    try {
      openBank(t, 'quiet');
    } catch {
      // This land has no more.
      return false;
    }
    return true;
  }
  // The panel offers the brickyard when bricks are late, and says early that nobody sells wine or oil.
  const yards = t.listOf('brickyard', ['brickyard']).length;
  if (!yards && restOf(t, b)?.good === 'brick' && money >= BUILDINGS.brickyard.cost + RESERVE)
    return !!placeNear(player, 'brickyard', middle(t));
  if (b.work!.done && looksRound && money >= 500)
    for (const [good, press] of [
      ['wine', 'winePress'],
      ['oil', 'olivePress'],
    ] as const)
      if (stillNeeds(b, good) && !t.listOf(press, [press]).length)
        if (buildPress(t, press, (tile) => !player.isKept(tile))) return true;
  const { asks } = GREAT[kind].stages[b.work!.done];
  // "Needs 6 water. 2 left": a small fountain goes, and the wall takes its homes.
  if (kind === 'fountainWall' && !b.work!.running && looksRound) {
    const left = waterSupply(t) - publicWater(t);
    const small = t
      .listOf('fountain', ['fountain'])
      .sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y))[0];
    if (left < waterFor(t, kind, b.x, b.y) && b.work!.done && small)
      return t.remove(tileAt(t, small.x, small.y));
  }
  if (b.work!.running || money < RESERVE || whyNotBegin(t, b, asks?.[0])) return false;
  return !t.startStage(b.id, undefined, asks?.[0]);
}
export const isTimeFor = (t: Town, people: number) => countPeople(t) >= people;
