import { WATER } from '../data/irrigation';
import { STREET_COST } from '../data/rules';
import { BUILDABLE, DEEP, PAVABLE, TERRAIN } from '../data/terrain';
import { FIELD_SAYS as says, FIELD_WORDS as words } from '../data/text/fieldWater';
import { goesUnder, isWaterLand } from './aqueduct';
import { pieceAt } from './beautyLayout';
import { crossingAt, streetStep, stride } from './crossingLine';
import { type CropLoss, cropsLost, waterGives } from './ditchCrops';
import { beside, cutAt, ditchGround, dug, freshBank, plankStride, soundLine } from './ditchLine';
import { isDrySpring } from './drought';
import { fieldAt, isWatered } from './fieldLand';
import { saves } from './fieldWork';
import { canPave, cliffsOn, neighbours, tilesOf, xyOf } from './ground';
import { groveAt, isHill } from './groveLand';
import { overflow, planOf, pumpAt, survey, towerAt, waterLayout, waterNow } from './irrigation';
import { losersOf } from './land';
import { landAt } from './pitLand';
import type { Town } from './town';
import type { Ditch, Irrigation, LandShare } from './types';

export { wetTiles } from './irrigation';
export { waterNow };
export interface DitchPreview {
  why: string;
  /** One line for who digs his first one: what grows better, or what is still missing. */
  says: string;
  cost: number;
  warning: string;
  line?: Ditch;
  /** Streets that it passes under. */
  planks: number[];
  /** Flocks and herds that lose ground or their way to it. */
  loses: LandShare[];
  wet: number[];
  marsh: number[];
  /** Units a year for each farmhouse, without what its fields lose. */
  gains: Map<number, number>;
  /** Crops that go for it, and fields that it cuts off. */
  crops: Pick<CropLoss, 'under' | 'alone'>;
  /** Vines and olive trees on a hill that turns wet: they bear less then. */
  drowned: number[];
}
function taken(t: Town, tile: number) {
  return (
    t.buildingAt[tile] ||
    dug(t, tile) ||
    pieceAt(t, tile) ||
    neighbours(t, tile).some((next) => pieceAt(t, tile, next)) ||
    crossingAt(t, tile) ||
    isWaterLand(t, tile)
  );
}
/** A ditch goes under a street that passes straight over it. So every home keeps its door and its way to the gate. */
function goesUnderStreet(t: Town, line: Ditch, i: number) {
  const tile = line.tiles[i];
  const across = plankStride(t.map, line, i);
  return (
    !!across &&
    [tile - across, tile + across].every(
      (side) => t.state.roads[side] && !line.tiles.includes(side) && streetStep(t, tile, side),
    )
  );
}
function withLine(t: Town, line: Ditch) {
  const plan = planOf(t);
  const old = plan.ditches.find((d) => d.tiles[0] === line.tiles[0]);
  return {
    ...plan,
    ditches: old ? plan.ditches.map((d) => (d === old ? line : d)) : [...plan.ditches, line],
  };
}

/** Start on the water or its bank, or continue from the last cut. End in open water to drain flat marsh. */
export function previewDitch(t: Town, drag: number[]): DitchPreview {
  const no = (why: string): DitchPreview => ({
    why,
    says: '',
    cost: 0,
    warning: '',
    planks: [],
    loses: [],
    wet: [],
    marsh: [],
    gains: new Map(),
    crops: { under: [], alone: [] },
    drowned: [],
  });
  if (!t.rules.water) return no(words.closed);
  const { map } = t;
  if (
    !drag.length ||
    drag.some(
      (tile, i) =>
        !Number.isInteger(tile) ||
        tile < 0 ||
        tile >= map.size ** 2 ||
        (i && !beside(map, drag[i - 1], tile)),
    )
  )
    return no(words.line);
  const tiles = [...drag];
  const old = cutAt(t, tiles[0])?.line;
  if (old && (old.tiles.at(-1) !== tiles[0] || old.outlet !== undefined)) return no(words.taken);
  const sourceAt = (tile: number) => freshBank(map, tile) || !!towerAt(t, tile);
  const beside0 = neighbours(t, tiles[0]);
  // The river itself comes first. A pump is for land that lies above it.
  const source = old
    ? old.source
    : sourceAt(tiles[0]) || pumpAt(t, tiles[0])
      ? tiles[0]
      : (beside0.find((tile) => sourceAt(tile) && map.height[tile] >= map.height[tiles[0]]) ??
        beside0.find((tile) => pumpAt(t, tile)));
  if (source === undefined) return no(words.bank);
  if (old || tiles[0] === source) tiles.shift();
  const outlet = DEEP.includes(map.terrain[tiles.at(-1)!]) ? tiles.pop() : undefined;
  if (!tiles.length && (!old || outlet === undefined)) return no(words.line);
  if (
    new Set(tiles).size !== tiles.length ||
    tiles.some((tile) => !ditchGround(map.terrain[tile]) || taken(t, tile))
  )
    return no(words.taken);
  const line: Ditch = { source, tiles: [...(old?.tiles ?? []), ...tiles] };
  if (old?.tower || towerAt(t, source)) {
    if (!towerAt(t, source) || !overflow(t)) return no(words.bank);
    line.tower = true;
  }
  if (old?.pump !== undefined) line.pump = old.pump;
  else if (!old && pumpAt(t, source)) {
    const pump = waterOfPump(t, source);
    if (pump === undefined) return no(words.bank);
    line.pump = pump;
  }
  if (outlet !== undefined) line.outlet = outlet;
  if (!soundLine(map, line)) return no(words.slope);
  const planks = tiles.filter((tile) => t.state.roads[tile]);
  if (planks.some((tile) => !goesUnderStreet(t, line, line.tiles.indexOf(tile)))) return no(words.under);
  const cost = tiles.length * WATER.dig + planks.length * WATER.planks;
  const layout = survey(t, withLine(t, line));
  const index = layout.lines.findIndex((r) => r.line === line);
  const { supply } = waterNow(t, layout).intakes[index];
  const tilesSet = new Set(tiles);
  // A wheel that is not ready, or rests in winter, will turn when the crops need it.
  const isRunning = supply || line.pump !== undefined;
  const wet = isRunning
    ? [...layout.lines[index].ground].filter((tile) => !dug(t, tile) && !tilesSet.has(tile))
    : [];
  const marsh = [...layout.marsh].filter((tile) => !waterLayout(t).marsh.has(tile) && !drained(t, tile));
  const { units: lost, ...crops } = cropsLost(t, tiles);
  const gains = new Map([...lost].map(([farm, units]) => [farm, -units]));
  const greener = wet.filter(
    (tile) => fieldAt(t, tile) && !isWatered(t, tile) && !crops.alone.includes(tile),
  );
  for (const tile of greener) {
    const { farm, crop } = fieldAt(t, tile)!;
    if (farm) gains.set(farm, (gains.get(farm) ?? 0) + waterGives(t, crop, tile));
  }
  // A pump that nobody has staffed yet still counts: it can turn this week.
  const saved = isDrySpring(t)
    ? wet.reduce(
        (sum, tile) => sum + (fieldAt(t, tile)?.farm ? saves(t, fieldAt(t, tile)!.crop, tile) : 0),
        0,
      )
    : 0;
  return {
    why: t.state.money - cost < t.creditLimit ? words.money : '',
    says: [saved >= 1 && says.saves(saved), whatItIsFor(greener.length, gains, lost.size > 0)]
      .filter(Boolean)
      .join(' '),
    cost,
    line,
    planks,
    loses: losersOf(t, tiles),
    wet,
    marsh,
    gains,
    crops,
    drowned: wet.filter((tile) => groveAt(t, tile) && isHill(t, tile) && !isWatered(t, tile)),
    warning: marsh.length ? words.marsh : '',
  };
}

/** A ditch alone does nothing for anybody. It is told by the tiles, for that is how he lays the crops. */
function whatItIsFor(tiles: number, gains: Map<number, number>, takesCrops: boolean) {
  const units = [...gains.values()].reduce((sum, more) => sum + more, 0);
  if (takesCrops && units < 0.5) return says.less;
  // A floor of ten people eats one unit a month.
  return tiles ? says.fields(tiles, units, Math.floor(units / 12) * 10) : says.noCrop;
}
/** Fresh water beside the pump of this tile, the highest and nearest. */
function waterOfPump(t: Town, source: number) {
  const { map } = t;
  const [a, b] = xyOf(t, source);
  const far = (tile: number) => {
    const [x, y] = xyOf(t, tile);
    return Math.abs(x - a) + Math.abs(y - b);
  };
  return tilesOf(t, pumpAt(t, source)!)
    .flatMap((tile) => neighbours(t, tile))
    .filter((tile) => freshBank(map, tile) && far(tile) <= 2)
    .sort((one, other) => map.height[other] - map.height[one] || far(one) - far(other) || one - other)[0];
}

/** A ditch is taken back before the marsh was dry: the reeds and the ducks are there as before it was dug. What is a field
 * by now stays one, and so does the work of a ditch that is still there. */
function wetAgain(t: Town, before: Record<number, number>) {
  const book = t.state.freePlay!;
  const { marsh } = waterLayout(t);
  for (const tile of Object.keys(book.drained ?? {}).map(Number)) {
    if (drained(t, tile) || marsh.has(tile)) continue;
    if (before[tile]) book.drained![tile] = before[tile];
    else delete book.drained![tile];
  }
  if (book.drained && !Object.keys(book.drained).length) delete book.drained;
}

const isOpened = (t: Town, tile: number) => landAt(t, tile) === 'opened';
/** A ditch that was filled, and through which the men have cut the rock since then, never comes back, and neither does a trough
 * that drank from it. */
function withoutOpened(t: Town, plan: Irrigation): Irrigation {
  const ditches = plan.ditches.filter(({ tiles }) => !tiles.some((tile) => isOpened(t, tile)));
  const cuts = new Set(ditches.flatMap(({ tiles }) => tiles));
  const troughs = plan.troughs.filter(
    (tile) => !isOpened(t, tile) && neighbours(t, tile).some((next) => cuts.has(next)),
  );
  const isSame = ditches.length === plan.ditches.length && troughs.length === plan.troughs.length;
  return isSame ? plan : { ...plan, ditches, troughs };
}
/** He only took something away here, and nothing of it can come back. */
function isGone(t: Town, before: Irrigation | undefined, after: Irrigation) {
  if (!before) return false;
  const back = withoutOpened(t, before);
  const has = (plan: Irrigation) => plan.ditches.length + plan.troughs.length;
  return back !== before && has(before) > has(after) && has(back) <= has(after);
}

function change(
  t: Town,
  plan: Irrigation,
  cost: number,
  roads: number[] = [],
  remove = false,
  streets = roads.length > 0,
) {
  const book = t.state.freePlay!;
  const before = book.irrigation;
  const wasDrying = { ...book.drained };
  t.act(
    () => {
      book.irrigation = plan;
      t.state.money -= cost;
      for (const tile of roads) t.state.roads[tile] = remove ? 0 : 1;
    },
    () => {
      if (before) book.irrigation = withoutOpened(t, before);
      else delete book.irrigation;
      wetAgain(t, wasDrying);
    },
    undefined,
    () => isGone(t, before, plan),
  );
  t.rebuild(streets);
  return true;
}
export function digDitch(t: Town, tiles: number[], acceptDrain = false) {
  const { line, why, warning, cost, planks } = previewDitch(t, tiles);
  if (!line || why || (warning && !acceptDrain)) return false;
  // The street is the same one, but its doors and ways are read again.
  return change(t, withLine(t, line), cost, [], false, planks.length > 0);
}

export function troughProblem(t: Town, tile: number) {
  if (!t.rules.water) return words.closed;
  if (
    !Number.isInteger(tile) ||
    !BUILDABLE.includes(t.map.terrain[tile]) ||
    !neighbours(t, tile).some((next) => cutAt(t, next))
  )
    return words.trough;
  if (t.state.roads[tile] || taken(t, tile)) return words.taken;
  return t.state.money - WATER.trough < t.creditLimit ? words.money : '';
}
export function buildTrough(t: Town, tile: number) {
  if (troughProblem(t, tile)) return false;
  const plan = planOf(t);
  return change(t, { ...plan, troughs: [...plan.troughs, tile] }, WATER.trough);
}

/** Like a bridge, a cut comes out as one work. The street on its planks stays, now on firm ground: who fills a ditch does
 * not want to cut his own street. Only wet marsh cannot carry it. */
export function removeDitch(t: Town, tile: number) {
  const plan = planOf(t);
  if (plan.troughs.includes(tile))
    return change(t, { ...plan, troughs: plan.troughs.filter((i) => i !== tile) }, 0);
  const line = cutAt(t, tile)?.line;
  if (!line || !t.rules.water) return false;
  const ditches = plan.ditches.filter((d) => d !== line);
  const troughs = plan.troughs.filter((i) =>
    neighbours(t, i).some((n) => {
      const cut = cutAt(t, n);
      return cut && cut.line !== line;
    }),
  );
  return change(
    t,
    { ...plan, ditches, troughs },
    0,
    line.tiles.filter((i) => t.state.roads[i] && !PAVABLE.includes(soilAt(t, i))),
    true,
    line.tiles.some((i) => t.state.roads[i]),
  );
}

/** A plank deck is a single street tile. No high approach, timber delivery or work crew. */
export function ditchCrossings(t: Town, street: number[]) {
  const planks: number[] = [];
  const pave: number[] = [];
  let why = '';
  for (const [i, tile] of street.entries()) {
    if (
      !Number.isInteger(tile) ||
      tile < 0 ||
      tile >= t.map.size ** 2 ||
      (i && !beside(t.map, street[i - 1], tile))
    )
      why = words.cross;
    const cut = cutAt(t, tile);
    if (cut) {
      const along = stride(t.map, street[i - 1], street[i + 1]);
      if (
        !along ||
        Math.abs(along) !== plankStride(t.map, cut.line, cut.i) ||
        street[i - 1] + along !== tile ||
        cutAt(t, street[i - 1]) ||
        cutAt(t, street[i + 1])
      )
        why = words.cross;
      if (!t.state.roads[tile]) planks.push(tile);
    } else if (!t.state.roads[tile]) {
      if (!canPave(t, tile)) why = words.taken;
      else pave.push(tile);
    }
  }
  if (!why && (new Set(street).size !== street.length || cliffsOn(t, street).length || !goesUnder(t, pave)))
    why = words.cross;
  const cost = planks.length * WATER.planks + pave.length * STREET_COST;
  if (!why && t.state.money - cost < t.creditLimit) why = words.money;
  return { planks, pave, why, cost };
}
export function layPlanks(t: Town, street: number[]) {
  const { planks, pave, why, cost } = ditchCrossings(t, street);
  if (!t.rules.water || why || !planks.length) return false;
  return change(t, planOf(t), cost, [...pave, ...planks]);
}

export const drainage = (t: Town, tile: number) => t.state.freePlay?.drained?.[tile] ?? 0;
export const drained = (t: Town, tile: number) => drainage(t, tile) === WATER.drain;
export const soilAt = (t: Town, tile: number) => (drained(t, tile) ? TERRAIN.farmland : t.map.terrain[tile]);
/** A work left halfway stops drying. Finished land belongs to this town, never to the shared map. */
export function drainMonth(t: Town) {
  const book = t.state.freePlay!;
  let changed = false;
  for (const tile of waterLayout(t).marsh) {
    if (drained(t, tile)) continue;
    book.drained ??= {};
    book.drained[tile] = drainage(t, tile) + 1;
    if (drained(t, tile)) changed = true;
  }
  // The new land has room for crops, and a way for who works them.
  if (changed) t.rebuild();
}
