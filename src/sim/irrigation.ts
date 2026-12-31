// The land that a ditch wets, and who lives from it. A ditch at a river or a lake always has water. One from an aqueduct has
// water while the town leaves some over.
import { TOWER_STAGE } from '../data/bigTown';
import { WATER } from '../data/irrigation';
import { TERRAIN } from '../data/terrain';
import { ditchGround, drains, dug } from './ditchLine';
import { inside, neighbours, tilesOf, waterUsed, xyOf } from './ground';
import type { Town } from './town';
import type { Bld, Ditch, Irrigation } from './types';
import type { Place } from './ways';
import { waterSupply } from './works';

/** A ditch, the land that it wets, and the troughs beside it. */
type Reach = { line: Ditch; ground: Set<number>; troughs: number[] };
export interface Water {
  /** Each ditch, and if water comes into it now. */
  intakes: { line: Ditch; supply: boolean }[];
  /** Those that are full. */
  troughs: Set<number>;
  /** The land that is green now. */
  wet: Set<number>;
  /** Green without any pump. */
  steady: Set<number>;
  /** Green as soon as each pump that stands here has its people. Who works there now makes no difference. */
  offered: Set<number>;
  /** That, and the land of a pump that is still being built, waits for its people or rests in winter. */
  promised: Set<number>;
  /** The pumps that turned when somebody asked: when one stops, all this is old. */
  turning: string;
}
interface Layout {
  revision: number;
  lines: Reach[];
  plan: Irrigation;
  now?: Water;
  marsh: Set<number>;
  /** The tile of each pump that fills a ditch. */
  pumped: number[];
}
const empty: Irrigation = { ditches: [], troughs: [] };
export function planOf(t: Town) {
  return t.rules.water ? (t.state.freePlay?.irrigation ?? empty) : empty;
}

/** The land that this ditch wets. A ledge above the channel stays dry. */
export function wetStrip(t: Town, line: Ditch) {
  const { height, size, terrain } = t.map;
  const ground = new Set<number>();
  for (const tile of line.tiles) {
    const [x, y] = xyOf(t, tile);
    for (let i = -WATER.reach; i <= WATER.reach; i++) {
      const across = WATER.reach - Math.abs(i);
      for (let j = -across; j <= across; j++) {
        const next = tile + i * size + j;
        if (inside(t, x + j, y + i) && height[next] <= height[tile] && ditchGround(terrain[next]))
          ground.add(next);
      }
    }
  }
  return ground;
}

export function survey(t: Town, plan: Irrigation): Layout {
  const marsh = new Set<number>();
  const lines = plan.ditches.map((line) => {
    const ground = wetStrip(t, line);
    if (drains(t.map, line))
      for (const tile of ground) if (t.map.terrain[tile] === TERRAIN.marsh) marsh.add(tile);
    const cuts = new Set(line.tiles);
    const troughs = plan.troughs.filter((tile) => neighbours(t, tile).some((next) => cuts.has(next)));
    return { line, ground, troughs };
  });
  const pumped = plan.ditches.filter(({ pump }) => pump !== undefined).map(({ source }) => source);
  return { revision: t.revision, plan, lines, pumped, marsh };
}
const known = new WeakMap<Town, Layout>();
export function waterLayout(t: Town) {
  let layout = known.get(t);
  const plan = planOf(t);
  if (!layout || layout.revision !== t.revision || layout.plan !== plan) {
    layout = survey(t, plan);
    known.set(t, layout);
  }
  return layout;
}

export function overflow(t: Town) {
  return Math.max(0, waterSupply(t) - waterUsed(t));
}
export function towerAt(t: Town, tile: number) {
  const b = t.bld(t.buildingAt[tile]);
  return b?.kind === 'aqueduct' && b.work!.done >= TOWER_STAGE ? b : undefined;
}

export function pumpAt(t: Town, tile: number) {
  const b = t.bld(t.buildingAt[tile]);
  return b?.kind === 'pump' ? b : undefined;
}
const turns = (b: Bld | undefined) => !!b && !b.site && !b.paused && b.staffed;

/** Which ditches have water now, and what they fill and wet. */
export function waterNow(t: Town, layout = waterLayout(t)): Water {
  // Many ask this for each field. So only the ditches with a pump are looked at again.
  const turning = layout.pumped
    .map((source) => {
      const pump = pumpAt(t, source);
      return pump && !pump.paused ? 1 + Number(turns(pump)) : 0;
    })
    .join();
  if (layout.now?.turning === turning) return layout.now;
  const spare = layout.lines.some(({ line }) => line.tower) && overflow(t) > 0;
  const troughs = new Set<number>();
  const intakes = layout.lines.map(({ line, troughs: own }) => {
    const supply =
      line.pump === undefined
        ? !line.tower || (spare && !!towerAt(t, line.source))
        : turns(pumpAt(t, line.source));
    if (supply) for (const tile of own) troughs.add(tile);
    return { line, supply };
  });
  const [wet, promised] = [new Set<number>(), new Set<number>()];
  const [steady, offered] = [new Set<number>(), new Set<number>()];
  for (const [i, { line, supply }] of intakes.entries()) {
    const pump = line.pump === undefined ? undefined : pumpAt(t, line.source);
    if (!supply && (!pump || pump.paused)) continue;
    for (const tile of layout.lines[i].ground) {
      if (dug(t, tile)) continue;
      promised.add(tile);
      if (supply) wet.add(tile);
      if (!pump) steady.add(tile);
      if (!pump?.site) offered.add(tile);
    }
  }
  layout.now = { intakes, troughs, wet, steady, offered, promised, turning };
  return layout.now;
}

/** The green land. */
export const wetTiles = (t: Town) => waterNow(t).wet;

/** A sheepfold has to stand beside a full trough. Oaks for pigs stay as they were. */
export function atTrough(t: Town, fold: Place) {
  if (fold.kind !== 'sheep' || !t.state.freePlay?.irrigation?.troughs.length) return false;
  const { troughs } = waterNow(t);
  return tilesOf(t, fold).some((tile) => neighbours(t, tile).some((next) => troughs.has(next)));
}
