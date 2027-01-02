// A small town at the water that knows raids, on a map of the game so that it can be saved: homes, stores, a yard, a ship shed, a quay and a
// landing, all ready and joined by streets, and the houses that arm a band of spears.
import { BUILDINGS } from '../../src/data/buildings';
import type { WarHull } from '../../src/data/hulls';
import { FREE_MAPS } from '../../src/data/maps';
import { PAVABLE } from '../../src/data/terrain';
import { MONTH } from '../../src/data/year';
import { today } from '../../src/sim/calendar';
import { goodWater } from '../../src/sim/coast';
import { neighbours, placeProblem, tilesIn, xyOf } from '../../src/sim/ground';
import { Town } from '../../src/sim/town';
import type { Band, Bld, Kind, MapDef, WarSetting } from '../../src/sim/types';
import { formBand } from '../../src/sim/war/bands';
import { newWarBook } from '../../src/sim/war/book';
import { setAboard } from '../../src/sim/war/fleet';
import { openWares } from '../../src/sim/wares';
import { add } from '../god-town';

export const MOUTH = FREE_MAPS.find(({ key }) => key === 'river-mouth')!;
export const LAKE = FREE_MAPS.find(({ key }) => key === 'comum')!;

/** A street from this building to the next one that is there already, over dry ground. */
function join(t: Town, b: Bld): boolean {
  const own = new Set(tilesIn(t, b.x, b.y, BUILDINGS[b.kind].size));
  const before = new Map<number, number>();
  const list = [...own].flatMap((tile) => neighbours(t, tile)).filter((tile) => !own.has(tile));
  const isFree = (tile: number) => !t.buildingAt[tile] && PAVABLE.includes(t.map.terrain[tile]);
  for (const tile of list) if (isFree(tile) && !before.has(tile)) before.set(tile, tile);
  for (const [tile] of before) {
    if (t.state.roads[tile]) {
      for (let at = tile; ; at = before.get(at)!) {
        t.state.roads[at] = 1;
        if (before.get(at) === at) break;
      }
      t.rebuild(true);
      return true;
    }
    for (const next of neighbours(t, tile))
      if (
        !before.has(next) &&
        (isFree(next) || t.state.roads[next]) &&
        t.map.height[next] === t.map.height[tile]
      )
        before.set(next, tile);
  }
  return false;
}
/** The free place of this kind that lies nearest to a tile. */
export function near(t: Town, kind: Kind, [x, y]: readonly [number, number], more: Partial<Bld> = {}): Bld {
  const { size } = t.map;
  const isCoast = kind === 'slip' || kind === 'shipshed';
  const places: (readonly [number, number])[] = isCoast
    ? [...goodWater(t, kind)]
    : Array.from({ length: size * size }, (_, tile) => xyOf(t, tile));
  places.sort((a, b) => Math.abs(a[0] - x) + Math.abs(a[1] - y) - Math.abs(b[0] - x) - Math.abs(b[1] - y));
  const isFree = ([a, b]: readonly [number, number]) => {
    const why = placeProblem(t, kind, a, b);
    return why === undefined || why === 'street' || why === 'trees';
  };
  for (const place of places.filter(isFree)) {
    const b = add(t, kind, place[0], place[1], more);
    if (join(t, b)) return b;
    t.state.blds = t.state.blds.filter((one) => one !== b);
    t.rebuild();
  }
  throw new Error(`No place for a ${kind}`);
}

export interface SeaTown {
  t: Town;
  slip: Bld;
  shed: Bld;
  store: Bld;
  quay: Bld;
  landing: Bld;
  homes: Bld[];
}
export function seaTown(setting: WarSetting = 'raids', map: MapDef = MOUTH): SeaTown {
  const t = new Town(map, 'freePlay');
  Object.assign(t.state.freePlay!, { card: -1, rank: 2, war: newWarBook(setting) });
  t.state.money = 100000;
  const gate = xyOf(t, t.map.gate);
  const [shore] = [...goodWater(t, 'shipshed')]
    .filter(([x, y]) => placeProblem(t, 'shipshed', x, y) === 'street')
    .sort(
      (a, b) =>
        Math.abs(a[0] - gate[0]) +
        Math.abs(a[1] - gate[1]) -
        Math.abs(b[0] - gate[0]) -
        Math.abs(b[1] - gate[1]),
    );
  const shed = near(t, 'shipshed', shore, { staffed: true });
  const slip = near(t, 'slip', shore, { staffed: true });
  const quay = near(t, 'quay', shore, { staffed: true });
  const landing = near(t, 'landing', shore, { staffed: true });
  const store = near(t, 'store', shore, {
    staffed: true,
    stock: { wood: 200, cloth: 40, iron: 60, ...(t.rules.brick && { bronze: 20 }) },
    orders: { wood: { kind: 'takes', loads: 20 } },
  });
  near(t, 'granary', shore, { staffed: true, stock: { grain: 500 } });
  for (const kind of ['armoury', 'shieldshop', 'warsmithy', 'drillfield'] as const) near(t, kind, shore);
  const homes = Array.from({ length: 26 }, () =>
    near(t, 'plot', shore, { live: true, floors: 4, q: 1, hungry: -1000 }),
  );
  // The largest ship takes more wood than one store holds.
  near(t, 'store', shore, { staffed: true, stock: { wood: 400 } });
  openWares(t, ['iron', 'salt']);
  t.rebuild();
  t.clearUndo();
  return { t, slip, shed, store, quay, landing, homes };
}
/** So many months, in which nobody moves away or is hungry. */
export function live(t: Town, months: number, until: () => unknown = () => false) {
  for (let i = 0; i < months * MONTH && !until(); i++) {
    if (t.state.tick % MONTH === 0) {
      t.state.coins = { ...t.state.coins, sold: new Array(12).fill(100) };
      for (const b of t.state.blds)
        if (b.kind === 'plot' && b.id) Object.assign(b, { live: true, floors: 4, hungry: -1000 });
    }
    t.step();
  }
}
export const untilMonth = (t: Town, month: number) =>
  live(t, 13, () => today(t).month === month && t.state.tick % MONTH > 60);
/** A ship that lies in the shed since today. */
export function giveShip({ t, shed }: Pick<SeaTown, 't' | 'shed'>, kind: WarHull) {
  const ship = { id: t.state.next++, kind, since: t.month(), home: shed.id };
  t.state.freePlay!.ships = [...(t.state.freePlay!.ships ?? []), ship];
  return ship;
}
/** A band of spears with everything, and it serves on the ships. */
export function giveMarines(t: Town): Band {
  const band = formBand(t, 'spearman')!;
  Object.assign(band, { arms: { shields: band.men.length, blades: band.men.length }, drill: 4 });
  setAboard(t, band.id, true);
  return band;
}
