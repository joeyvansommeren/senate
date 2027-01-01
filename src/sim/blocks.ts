import { PIECES } from '../data/beauty';
import { FIRST_PIPE_TAKES } from '../data/bigTown';
import { BUILDINGS } from '../data/buildings';
import { CROPS } from '../data/fields';
import { FORESTER } from '../data/goods';
import { ROUND_MAX_STEPS } from '../data/rules';
import { BLOCK } from '../data/text/blocks';
import { CROP_NAMES } from '../data/text/fields';
import { BUILDING_NAMES, PIECE_NAMES, PLACE_PROBLEMS } from '../data/text/rules';
import { hasFirstPipe, outsideArches, waterFor } from './aqueduct';
import { buildDesign, checkDesign, costOf } from './beautyBuildings';
import { care, publicWater } from './beautyCare';
import { type PieceSite, pieceTiles } from './beautyLayout';
import { sitesFor } from './beautySites';
import { type Block, frameBlock, type Site, turnBlock } from './blockFrame';
import { blockReach, type Reach } from './blockReach';
import { crossingAt, streetStep } from './crossingLine';
import { isField } from './fieldLand';
import { canSow, sowFields } from './fields';
import { godRefusal } from './gods';
import {
  canPave,
  distancesFrom,
  doorsAt,
  neighbours,
  placeProblem,
  streetReason,
  tileAt,
  tilesIn,
  towerReaches,
  wrongGround,
  xyOf,
} from './ground';
import { planRounds, roundSteps, turnsOnFerry } from './rounds';
import { isMooring } from './shoreSide';
import { siteTicks } from './sites';
import { newBuilding, type Town } from './town';
import type { Bld, FieldCrop, Kind } from './types';
import { waterSupply } from './works';

/** Does this tile, old or new, lead to the gate when the new street lies there? */
function joinedStreets(t: Town, roads: Set<number>) {
  const old = distancesFrom(t, t.map.gate);
  const isOld = (tile: number) => !!t.state.roads[tile] && old.steps[tile] >= 0;
  const joined = new Set<number>();
  const next = [...roads].filter((tile) =>
    neighbours(t, tile).some((n) => isOld(n) && streetStep(t, n, tile)),
  );
  // The list grows while we walk.
  for (const tile of next) {
    if (joined.has(tile)) continue;
    joined.add(tile);
    for (const n of neighbours(t, tile))
      if (!joined.has(n) && (roads.has(n) || t.state.roads[n]) && streetStep(t, tile, n)) next.push(n);
  }
  return (tile: number) => isOld(tile) || joined.has(tile);
}

/** Intersect the drawing with this ground. An old street joins it for free. */
export function proposeBlock(t: Town, block: Block, at: number, turns = 0) {
  if (
    !t.rules.blocks ||
    !t.state.freePlay ||
    !Number.isInteger(at) ||
    at < 0 ||
    at >= t.map.size ** 2 ||
    ![0, 1, 2, 3].includes(turns)
  )
    return null;
  const move = turnBlock(t, block, at, turns);
  const skipped = block.skipped.slice();
  // The card names each missing crop once, but the drawing needs every missing tile.
  const refused: number[] = [];
  function skip(what: string, why: string, tile: number, kind?: Kind) {
    skipped.push({ what, why, tile, ...(kind && { kind }) });
  }
  const candidates: number[] = [];
  for (const old of block.roads) {
    const tile = move(old);
    if (tile < 0) skip(BLOCK.street, PLACE_PROBLEMS.outside, tile);
    else if (crossingAt(t, tile)) skip(BLOCK.street, BLOCK.crossing, tile);
    else if (!t.state.roads[tile]) {
      if (canPave(t, tile) && !isField(t, tile)) candidates.push(tile);
      else skip(BLOCK.street, streetReason(t, tile), tile);
    }
  }
  const roads = new Set(outsideArches(t, candidates));
  for (const tile of candidates) if (!roads.has(tile)) skip(BLOCK.street, PLACE_PROBLEMS.taken, tile);
  for (const { tile } of skipped) if (tile !== undefined && tile >= 0) refused.push(tile);
  const buildings: Site[] = [];
  /** Of the drawing: where each building stands now, if it fits. */
  const placed: (Site | undefined)[] = [];
  let left = Math.max(0, waterSupply(t) - publicWater(t));
  let water = 0;
  let short = false;
  for (const b of block.buildings) {
    const { kind } = b;
    placed.push(undefined);
    const tile = move(tileAt(t, b.x, b.y), BUILDINGS[kind].size);
    const [x, y] = xyOf(t, tile);
    const problem = placeProblem(t, kind, x, y, undefined, roads);
    const units = waterFor(t, kind, x, y);
    const name = BUILDING_NAMES[kind];
    if (
      problem === 'dry' ||
      problem === 'tower' ||
      problem === 'water' ||
      ((!problem || problem === 'money') && units > left)
    )
      short = true;
    if (problem === 'terrain' && (kind === 'farm' || kind === 'beans')) skip(name, BLOCK.field, tile, kind);
    else if (problem === 'terrain')
      skip(name, wrongGround(t, tilesIn(t, x, y, BUILDINGS[kind].size)), tile, kind);
    else if (problem === 'trees')
      skip(name, PLACE_PROBLEMS.trees(FORESTER.trees, FORESTER.within), tile, kind);
    else if (problem === 'godPlaces' || problem === 'godWants')
      skip(name, godRefusal(t, { kind, x, y }, problem), tile, kind);
    else if (problem && problem !== 'money' && problem !== 'water')
      skip(name, PLACE_PROBLEMS[problem], tile, kind);
    else if (units > left) skip(name, PLACE_PROBLEMS.water(units, left), tile, kind);
    else {
      const site = { kind, x, y };
      buildings.push(site);
      placed[placed.length - 1] = site;
      left -= units;
      water += units;
    }
  }
  const available = left - care(t).used;
  let gardenWater = 0;
  const pieces: PieceSite[] = [];
  for (const p of block.pieces) {
    const tile = move(p.tile, PIECES[p.kind].size);
    const site = { kind: p.kind, tile, across: p.across === undefined ? undefined : move(p.across) };
    const problem = sitesFor(t, [site], roads);
    if (problem) {
      skip(PIECE_NAMES[p.kind], problem, tile);
      if (tile >= 0) refused.push(...pieceTiles(t, site).filter((one) => one >= 0));
    } else {
      pieces.push(site);
      if (PIECES[p.kind].water) {
        const position = xyOf(t, tile);
        gardenWater += hasFirstPipe(t, 'gardens', ...position)
          ? FIRST_PIPE_TAKES.gardens
          : PIECES[p.kind].water;
        if (!towerReaches(t, ...position)) short = true;
      }
    }
  }
  // Around a new farmhouse the same crops, where the ground lets them grow. What does not fit is told once for each crop.
  const covered = new Set([
    ...roads,
    ...buildings.flatMap(({ kind, x, y }) => tilesIn(t, x, y, BUILDINGS[kind].size)),
    ...pieces.flatMap((p) => (p.across === undefined ? pieceTiles(t, p) : [])),
  ]);
  const fields: { tile: number; crop: FieldCrop }[] = [];
  const poor = new Map<FieldCrop, number>();
  for (const { tile: old, crop, farm } of block.fields) {
    const tile = move(old);
    if (!placed[farm]) {
      if (tile >= 0) refused.push(tile);
      continue;
    }
    if (tile >= 0 && !covered.has(tile) && canSow(t, crop, tile)) fields.push({ tile, crop });
    else {
      if (tile >= 0) refused.push(tile);
      if (!poor.has(crop)) poor.set(crop, tile);
    }
  }
  for (const [crop, tile] of poor) skip(CROP_NAMES[crop], BLOCK.crop, tile);
  const rounds: number[][] = [];
  for (const original of block.rounds) {
    const walk = original.map((i) => move(i));
    const broken = walk.find(
      (tile, i) =>
        !(roads.has(tile) || t.state.roads[tile]) || !streetStep(t, tile, walk[(i + 1) % walk.length]),
    );
    if (broken !== undefined || turnsOnFerry(t, walk)) skip(BLOCK.round, BLOCK.broken, broken ?? walk[0]);
    else if (roundSteps(t, walk) > ROUND_MAX_STEPS) skip(BLOCK.round, BLOCK.far, walk[0]);
    else if (
      t.state.beats.some(
        (b) => b.tiles.length === walk.length && b.tiles.every((tile, i) => tile === walk[i]),
      )
    )
      skip(BLOCK.round, BLOCK.duplicate, walk[0]);
    else rounds.push(walk);
  }
  const design = { roads: [...roads], pieces };
  const cost = costOf(t, design);
  cost.water = water + gardenWater;
  for (const b of buildings) cost.coins += BUILDINGS[b.kind].cost;
  for (const { crop } of fields) cost.coins += CROPS[crop].coins;
  const checked = roads.size || pieces.length ? checkDesign(t, design) : undefined;
  const lack = Math.ceil(cost.coins - (t.state.money - t.creditLimit));
  const empty = !checked && !buildings.length && !rounds.length;
  const problem = empty
    ? BLOCK.empty
    : lack > 0
      ? BLOCK.short(lack)
      : typeof checked === 'string'
        ? checked
        : (checked?.shortage ?? '');
  const plots = buildings.filter((b) => b.kind === 'plot');
  const homes = plots.length;
  const served = blockReach(t, buildings, roads, rounds);
  const reach: Reach = Object.fromEntries([...served].map(([key, some]) => [key, some.size]));
  const without = (key: 'water' | 'food') => plots.filter((_, i) => !served.get(key)?.has(i));
  const joined = joinedStreets(t, roads);
  const lost = plots.filter(
    ({ kind, x, y }) => !doorsAt(t, x, y, BUILDINGS[kind].size, roads).some((door) => joined(door)),
  );
  return {
    from: block.from,
    to: block.to,
    at,
    turns,
    ...design,
    buildings,
    rounds,
    fields,
    refused,
    skipped,
    cost,
    homes,
    reach,
    /** Plots that no street joins to the gate: no family finds them. */
    lost,
    /** Plots without water, and those that no food hawker passes. */
    dry: without('water'),
    hungry: without('food'),
    waterEnough: !short && gardenWater <= available && (reach.water ?? 0) >= homes,
    problem,
  };
}
export type BlockPlan = NonNullable<ReturnType<typeof proposeBlock>>;

/** What is built and what it costs. Coins come, homes grow and wells fill while the player looks: that is no other plan. */
const whatIsBuilt = ({ roads, pieces, buildings, rounds, fields, cost }: BlockPlan) =>
  JSON.stringify([roads, pieces, buildings, rounds, fields, cost]);
/** Re-read both places before paying. A change of fit must first appear under the pointer. */
export function buildBlock(t: Town, plan: BlockPlan) {
  if (plan.problem) return false;
  const frame = frameBlock(t, plan.from, plan.to);
  const now = frame && proposeBlock(t, frame, plan.at, plan.turns);
  if (!now || now.problem || whatIsBuilt(now) !== whatIsBuilt(plan)) return false;
  const { roads, pieces, buildings, rounds, fields } = now;
  t.beginStroke();
  try {
    if ((roads.length || pieces.length) && !buildDesign(t, now)) return false;
    if (buildings.length || rounds.length) {
      // One rebuild for all the doors. Do not generate an automatic round over the one the player drew.
      const fresh: Bld[] = [];
      t.act(() => {
        for (const { kind, x, y } of buildings) {
          const b = newBuilding(t.state.next++, kind, x, y);
          if (t.rules.coast && isMooring(kind)) b.roomy = true;
          fresh.push(b);
          b.site = siteTicks(t, kind);
          t.state.blds.push(b);
          t.state.money -= BUILDINGS[kind].cost;
        }
        for (const tiles of rounds) t.state.beats.push({ id: t.state.next++, tiles, broken: false });
      });
      t.rebuild();
      giveRounds(t, fresh);
    }
    for (const crop of new Set(fields.map((field) => field.crop)))
      sowFields(
        t,
        crop,
        fields.filter((field) => field.crop === crop).map(({ tile }) => tile),
      );
    return true;
  } finally {
    t.endStroke();
  }
}

/** A hawker without a street to walk gets one, as when you place his shop by hand. */
function giveRounds(t: Town, fresh: Bld[]) {
  for (const { id, kind, x, y } of fresh) {
    const b = t.bld(id);
    if (!b || !BUILDINGS[kind].rounds || kind === 'marketHall' || b.beats.length) continue;
    const walk = planRounds(t, kind, x, y).fresh;
    if (!walk || walk.length < 2) continue;
    t.act(() => {
      t.state.beats.push({ id: t.state.next++, tiles: walk, broken: false });
    });
    t.rebuild();
  }
}
