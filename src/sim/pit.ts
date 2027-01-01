// The yard beside a street and the rock some steps away. Two gangs work side by side: at the rock they cut one tile after
// another, and each gives a great block. An ox cart brings it to the yard, where the block becomes smaller until two loads
// for the store are made of it. Only those loads are goods: a block on its way is work that is not done.
import { BUILDINGS } from '../data/buildings';
import { LOAD } from '../data/goods';
import { BLOCK_WORK, PIT } from '../data/rockFields';
import { BANKS, QUARRY } from '../data/stone';
import { TERRAIN } from '../data/terrain';
import { SCHEDULE } from '../data/year';
import { add, countMade } from './goods';
import { inside, tileAt, tilesIn, xyOf } from './ground';
import { goodOfYard } from './marble';
import { send, setOff } from './people';
import {
  type Field,
  floorOf,
  hasPits,
  isCovered,
  isPit,
  landAt,
  mayCut,
  nextTile,
  plannedPit,
  rockFieldsOf,
  sidesOf,
} from './pitLand';
import { spaceIn } from './stores';
import type { Town } from './town';
import { isWithin, longestWay } from './trees';
import type { Bld, Dig, Walker } from './types';
import { isOnFoot, type Ways, wayAlong, waysFrom, waysOnFoot, withoutFerries } from './ways';

/** While a block lies in the yard, this part of the crew works on it. The others go on at the rock. */
const IN_THE_YARD = 0.75;
/** The men look for the next tile only now and then. */
const LOOKS_EVERY = 10;
/** Ticks until the great block lies on the cart, and until the crane has put it down in the yard. */
const LIFTING = 2 * SCHEDULE.loading;
export const UNLOADING = 3 * SCHEDULE.loading;

const SIDE = BUILDINGS.quarry.size;
type Site = Pick<Bld, 'x' | 'y'> & Partial<Bld>;
interface Reached {
  field: Field;
  open: Set<number>;
  /** Floors that can still be cut here. */
  floors: number;
}
export interface Reach {
  ways: Ways;
  /** The nearest one first. */
  fields: Reached[];
}
const NOTHING: ReadonlySet<number> = new Set();
/** Rock at which the ways may end. */
function fieldsNear(t: Town, { x, y }: Pick<Bld, 'x' | 'y'>) {
  const far = PIT.reach + SIDE;
  return rockFieldsOf(t.map).filter(({ tiles }) =>
    tiles.some((tile) => {
      const [a, b] = [tile % t.map.size, Math.floor(tile / t.map.size)];
      return Math.abs(a - x) <= far && Math.abs(b - y) <= far;
    }),
  );
}
/** The rock that a yard at this place can cut. "taken" is land that would be built over. */
function look(t: Town, { x, y, id }: Site, taken: ReadonlySet<number>): Reach {
  const place = { id: id ?? 0, kind: 'quarry' as const, x, y };
  const close = fieldsNear(t, { x, y });
  if (!close.length) return { ways: new Map(), fields: [] };
  const ways = waysOnFoot(t, place, longestWay(PIT.reach), withoutFerries(t, taken));
  const isBeside = (tile: number) => ways.has(tile) && isWithin(t, place, tile, PIT.reach);
  const fields = close.flatMap((field) => {
    const steps = field.tiles.flatMap((tile) =>
      [tile, ...(isPit(t, tile) ? sidesOf(t.map, tile) : [])].flatMap((one) =>
        isBeside(one) ? [ways.get(one)!.steps] : [],
      ),
    );
    if (!steps.length) return [];
    const open = rockWithWay(t, field, ways, taken);
    const { floors } = plannedPit(t, field, open);
    // One pit is finished before the next one begins.
    const isBegun = floors > 0 && field.tiles.some((tile) => isPit(t, tile));
    return [{ field, open, floors, steps: Math.min(...steps) - (isBegun ? 1000 : 0) }];
  });
  return { ways, fields: fields.sort((a, b) => a.steps - b.steps || a.field.id - b.field.id) };
}
/** Rock that hangs together, and that men can enter and lift a block out of. What fields and walls shut in is for nobody, so no
 * yard counts it. */
function rockWithWay(t: Town, field: Field, ways: Ways, taken: ReadonlySet<number>) {
  const open = new Set(field.tiles.filter((tile) => isOpen(t, tile, taken)));
  const canLift = (tile: number) => ways.has(tile) && canLie(t, tile);
  const found = new Set<number>();
  const seen = new Set<number>();
  for (const first of open) {
    if (seen.has(first)) continue;
    const patch = new Set([first]);
    let hasEntry = false;
    let hasRim = false;
    // The set grows while we walk through it.
    for (const tile of patch) {
      seen.add(tile);
      const sides = sidesOf(t.map, tile);
      const isRim = sides.some(canLift);
      hasRim ||= isRim;
      hasEntry ||= ways.has(tile) || (isRim && isPit(t, tile));
      for (const side of sides) if (open.has(side)) patch.add(side);
    }
    if (hasEntry && hasRim) for (const tile of patch) found.add(tile);
  }
  return found;
}
/** Nothing of the player stands on this rock. */
const isOpen = (t: Town, tile: number, taken: ReadonlySet<number>) => landAt(t, tile, taken) !== 'held';

const known = new WeakMap<Town, { revision: number; yards: Map<number, Reach> }>();
export function reachOf(t: Town, site: Site): Reach {
  if (site.id === undefined || !t.bld(site.id))
    return look(t, site, new Set(tilesIn(t, site.x, site.y, BUILDINGS.quarry.size)));
  let now = known.get(t);
  if (now?.revision !== t.revision) {
    now = { revision: t.revision, yards: new Map() };
    known.set(t, now);
  }
  let reach = now.yards.get(site.id);
  if (!reach) {
    reach = look(t, site, NOTHING);
    now.yards.set(site.id, reach);
  }
  return reach;
}

/** The tiles that this yard still cuts one time or two. */
export function rockLeft(t: Town, site: Site): number[] {
  return reachOf(t, site).fields.flatMap(({ field, open }) => {
    const { deep } = plannedPit(t, field, open);
    return [...open].filter((tile) => (floorOf(t, tile) ?? 0) < (deep.has(tile) ? PIT.floors : 1));
  });
}

/** Loads that are not in the yard as goods yet: a block beside the pit, on the cart or under the chisel. */
const inWork = ({ loose, cart, block }: Dig) =>
  (loose === undefined ? 0 : PIT.loads) +
  (cart ? PIT.loads : 0) +
  (block === undefined ? 0 : block < BLOCK_WORK / PIT.loads ? 2 : 1);
/** Another yard cuts here too, or will do it soon. */
function yardsAt(t: Town, field: Field, site: Site) {
  const others = t
    .listOf('quarry', ['quarry'])
    .filter((b) => b.id !== site.id && reachOf(t, b).fields.some((one) => one.field === field))
    .map(({ id }) => id);
  const own = site.id ?? Number.POSITIVE_INFINITY;
  return { count: others.length + 1, before: others.filter((id) => id < own).length };
}
/** The same shape as the bank of an older quarry, so that panels, wages and forecasts ask one question. Undefined: from here
 * nobody comes to any rock, perhaps only now. */
export function pitBank(t: Town, site: Site) {
  const reach = reachOf(t, site);
  const { fields } = reach;
  const begun = (site.dig ? inWork(site.dig) : 0) + PIT.loads * orphansNear(t, reach).length;
  // Without a way to any rock a yard still works at the block that it has.
  const [near] = begun ? fieldsNear(t, site) : [];
  const now = fields.find(({ floors }) => floors) ?? fields[0] ?? (near && { field: near, floors: 0 });
  if (!now) return;
  const { rock, id } = now.field;
  /** Each field with its own rock, in the order in which they are cut. */
  const rocks = (fields.length ? fields : [now]).map((one) => ({
    rock: one.field.rock,
    left: PIT.loads * one.floors + (one === now ? begun : 0),
    perYear: BANKS[one.field.rock].perYear,
    yards: yardsAt(t, one.field, site).count,
  }));
  const left = rocks.reduce((sum, one) => sum + one.left, 0);
  const cut = fields.reduce((sum, { field }) => sum + cutFrom(t, field), 0);
  return {
    tile: id,
    rock,
    loads: left + cut,
    perYear: BANKS[rock].perYear,
    left,
    rocks,
    face: !left ? 'bare' : cut ? 'cut' : 'whole',
  };
}
/** Loads that are still in this rock, wherever a yard stands. */
export const loadsIn = (t: Town, field: Field) =>
  PIT.loads * plannedPit(t, field, new Set(field.tiles.filter((tile) => isOpen(t, tile, NOTHING)))).floors;
const cutFrom = (t: Town, { tiles }: Field) =>
  PIT.loads * tiles.reduce((sum, tile) => sum + (floorOf(t, tile) ?? 0), 0);

const oxOf = (t: Town, b: Bld) => t.state.walkers.find((w) => w.job === 'ox' && w.bld === b.id);

/** A block can lie on a street, but not where something stands or where the land is open. */
const canLie = (t: Town, tile: number) => landAt(t, tile) !== 'opened' && !isCovered(t, tile);
/** Blocks without a yard. */
const orphans = (t: Town) => (t.state.freePlay?.pit?.blocks ?? []).filter((tile) => canLie(t, tile));
const orphansNear = (t: Town, { ways }: Reach) => orphans(t).filter((tile) => ways.has(tile));
/** Loads that are still in the block of a yard. */
const underChisel = ({ block }: Dig) =>
  block === undefined ? 0 : PIT.loads - Math.floor(block / (BLOCK_WORK / PIT.loads));
/** Every load that was cut is somewhere: as a block, as goods, or written down here. */
function loseLoads(t: Town, loads: number) {
  const pit = t.state.freePlay!.pit!;
  const lost = (pit.lost ?? 0) + loads;
  if (lost) pit.lost = lost;
  else delete pit.lost;
}
/** The yard goes. A block beside the pit stays there, and so does the one that the ox carried: he puts it back. Only the block
 * under the chisel is lost. */
export function leaveBlock(t: Town, b: Bld): number | undefined {
  const { pit } = t.state.freePlay ?? {};
  if (!pit || !b.dig) return;
  putDown(t, b.dig, b);
  // Nothing is free round the pit. Then it lies where the yard stood.
  if (b.dig.cart) {
    delete b.dig.cart;
    const own = tilesIn(t, b.x, b.y, SIDE).filter((tile) => !t.state.freePlay!.pit!.blocks?.includes(tile));
    addBlock(t, own[SIDE + 1] ?? own[0]);
  }
  loseLoads(t, underChisel(b.dig));
  const { loose } = b.dig;
  if (loose !== undefined) addBlock(t, loose);
  return loose;
}
/** The cart is lost, or its yard goes: its block lies beside the pit again. The next block may lie there already. */
function putDown(t: Town, dig: Dig, b: Bld) {
  if (!dig.cart) return;
  const place = blockPlace(t, b);
  // Nothing is free in the whole land round the rock: then the block stays on the cart, and who called decides.
  if (place === undefined) return;
  delete dig.cart;
  if (dig.loose === undefined) dig.loose = place;
  else addBlock(t, place);
}
function addBlock(t: Town, place: number) {
  const pit = t.state.freePlay!.pit!;
  if (!pit.blocks?.includes(place)) pit.blocks = [...(pit.blocks ?? []), place];
}
/** Undo brings the yard back with its block. If another yard has fetched it by now, it is not there twice. */
export function takeBlockBack(t: Town, b: Bld, place: number) {
  const { pit } = t.state.freePlay ?? {};
  if (!pit) return;
  if (pit.blocks?.includes(place)) forgetBlock(t, place);
  else delete b.dig?.loose;
}
/** Undo brings a yard back that was at a tile. Others can have cut it since then, or be there now. */
export function forgetOldTile(t: Town, b: Bld) {
  if (b.dig) loseLoads(t, -underChisel(b.dig));
  const tile = b.dig?.tile;
  if (tile === undefined) return;
  const isTaken = t.state.blds.some((o) => o !== b && o.dig?.tile === tile);
  if (isTaken || !((floorOf(t, tile) ?? PIT.floors) < PIT.floors)) delete b.dig!.tile;
}
/** After each change of the layout: who builds on a block rolls it aside, so none is ever buried. And a yard whose way to its
 * block was closed takes it to another place at the rim, if there is one. */
export function rollBlocks(t: Town) {
  const { pit } = t.state.freePlay ?? {};
  if (!pit) return;
  for (const b of t.listOf('quarry', ['quarry'])) {
    const loose = b.dig?.loose;
    if (loose === undefined) continue;
    const { ways, fields } = reachOf(t, b);
    if (canLie(t, loose) && ways.has(loose)) continue;
    const lying = new Set(looseBlocks(t).map(({ tile }) => tile));
    const rims = fields.flatMap(({ field }) => rimOf(t, field, ways, lying) ?? []);
    const place =
      rims[0] ?? besideYard(t, ways, lying) ?? (canLie(t, loose) ? undefined : freeNear(t, loose, lying));
    if (place !== undefined) b.dig!.loose = place;
  }
  for (const [i, tile] of (pit.blocks ?? []).entries()) {
    if (canLie(t, tile)) continue;
    const place = freeNear(t, tile, new Set(looseBlocks(t).map((one) => one.tile)));
    if (place !== undefined) pit.blocks![i] = place;
  }
}
/** When nothing is free at the pit, a block lies near the yard, where the ox comes to it. */
function besideYard(t: Town, ways: Ways, lying: ReadonlySet<number>): number | undefined {
  let best: { tile: number; steps: number } | undefined;
  for (const [tile, way] of ways) {
    if (lying.has(tile) || !canLie(t, tile)) continue;
    const steps = way.steps + (t.state.roads[tile] ? 100 : 0);
    if (!best || steps < best.steps || (steps === best.steps && tile < best.tile)) best = { tile, steps };
  }
  return best?.tile;
}
/** As far as a block can be rolled. */
const ROLLS = 12;
/** The nearest land where a block can lie, and rather not on a street. */
function freeNear(t: Town, tile: number, lying: ReadonlySet<number>): number | undefined {
  const [x, y] = xyOf(t, tile);
  let best: { place: number; far: number } | undefined;
  for (let j = y - ROLLS; j <= y + ROLLS; j++)
    for (let i = x - ROLLS; i <= x + ROLLS; i++) {
      if (!inside(t, i, j)) continue;
      const place = tileAt(t, i, j);
      const far = Math.hypot(i - x, j - y) + (t.state.roads[place] ? 100 : 0);
      if ((best && best.far <= far) || lying.has(place) || !canLie(t, place) || !isOnFoot(t, place)) continue;
      best = { place, far };
    }
  return best?.place;
}
function forgetBlock(t: Town, place: number) {
  const { pit } = t.state.freePlay!;
  const left = pit!.blocks!.filter((tile) => tile !== place);
  if (left.length) pit!.blocks = left;
  else delete pit!.blocks;
}

/** So many tiles behind a roof or a tree are out of sight. */
const HIDES = 3;
/** Does something high stand between this tile and somebody who looks from there? */
function isHidden(t: Town, tile: number, [dx, dy]: readonly [number, number]) {
  const [x, y] = xyOf(t, tile);
  for (let i = 1; i <= HIDES; i++) {
    const [a, b] = [x + dx * i, y + dy * i];
    if (!inside(t, a, b)) return false;
    const front = tileAt(t, a, b);
    if (t.buildingAt[front] > 0 || t.map.terrain[front] === TERRAIN.wood) return true;
  }
  return false;
}
/** The map can turn. The first one is where everybody begins, and most people stay there. */
const LOOKS = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;
/** Steps that somebody walks more, so that the player sees what he does. */
function outOfSight(t: Town, tile: number) {
  const hidden = LOOKS.filter((look) => isHidden(t, tile, look)).length;
  return (isHidden(t, tile, LOOKS[0]) ? 8 : 0) + (hidden > 1 ? 20 * hidden : 0);
}
/** The land beside the pit where a block can lie and a cart can stop: near the yard, and not behind a roof. */
function rimOf(t: Town, field: Field, ways: Ways, taken: ReadonlySet<number> = NOTHING) {
  let best: { tile: number; steps: number } | undefined;
  for (const tile of field.tiles) {
    if (!isPit(t, tile)) continue;
    for (const side of sidesOf(t.map, tile)) {
      const way = ways.get(side);
      if (!way || taken.has(side) || !canLie(t, side)) continue;
      // A block on a street would stop the carts.
      const steps = way.steps + (t.state.roads[side] ? 100 : 0) + outOfSight(t, side);
      if (!best || steps < best.steps || (steps === best.steps && side < best.tile))
        best = { tile: side, steps };
    }
  }
  return best?.tile;
}

/** Tiles that somebody needs now: ways over the land, blocks that lie there, and the tile of another gang. */
function closedNow(t: Town) {
  const closed = new Set<number>(orphans(t));
  for (const { path } of t.state.walkers) for (const tile of path) closed.add(tile);
  for (const { dig } of t.listOf('quarry', ['quarry'])) {
    if (dig?.loose !== undefined) closed.add(dig.loose);
    if (dig?.tile !== undefined) closed.add(dig.tile);
  }
  return closed;
}
function chooseTile(t: Town, b: Bld) {
  const { ways, fields } = reachOf(t, b);
  const closed = closedNow(t);
  for (const { field, open, floors } of fields) {
    if (!floors) continue;
    // The first block is the great moment: they begin where the player sees it.
    const steps = (one: number) => {
      const way = ways.get(one);
      return way && way.steps + (isHidden(t, one, LOOKS[0]) ? 8 : 0);
    };
    const tile = nextTile(t, field, open, steps, closed);
    if (tile !== undefined) return tile;
  }
}
/** The turf goes, and from now on the tile belongs to the pit. */
function openTile(t: Town, b: Bld, tile: number) {
  const pit = t.state.freePlay!.pit!;
  b.dig!.tile = tile;
  if (pit.floors[tile] !== undefined) return;
  pit.floors[tile] = 0;
  pit.since[tile] = t.month();
  const field = reachOf(t, b).fields.find((one) => one.field.tiles.includes(tile))!.field;
  if (pit.first[field.id] === undefined) {
    pit.first[field.id] = tile;
    // Rain and frost have worked at the plates in the grass for a long time. The first block of a field is half loose.
    b.dig!.cut = Math.max(b.dig!.cut, Math.floor(BLOCK_WORK / 2));
  }
  // The land has another shape now: for sheep that grazed here, for the farmer's way, and for a town that is opened again.
  t.rebuild();
}
/** The block comes loose. It lies beside the pit until the cart comes. */
function finishTile(t: Town, b: Bld, dig: Dig) {
  const pit = t.state.freePlay!.pit!;
  const tile = dig.tile!;
  // Another yard, or somebody who built here, can have changed the pit since they began.
  if (!isStillThere(t, b, tile)) {
    delete dig.tile;
    return;
  }
  const place = blockPlace(t, b, tile);
  // Somebody built all round. They wait with the last wedge until there is a place for the block.
  if (place === undefined) return;
  pit.floors[tile]++;
  pit.since[tile] = t.month();
  dig.cut -= BLOCK_WORK;
  delete dig.tile;
  t.revision++;
  dig.loose = place;
}
/** Where a block of this yard can lie: beside the pit from which it came, where the ox comes to it. If nothing is free there, a
 * block that is on its way already lies near the yard. One that they still cut ("near" is its tile) waits in the rock. */
function blockPlace(t: Town, b: Bld, near?: number): number | undefined {
  const { ways, fields } = reachOf(t, b);
  const lying = new Set(looseBlocks(t).map(({ tile }) => tile));
  const own = fields.find(({ field }) => near !== undefined && field.tiles.includes(near)) ?? fields[0];
  const place = own && rimOf(t, own.field, ways, lying);
  if (place !== undefined) return place;
  return near === undefined ? besideYard(t, ways, lying) : undefined;
}

/** One tick of a yard with its crew. "hands" are the men and their helpers of the winter. */
export function stepPit(t: Town, b: Bld, hands: number) {
  b.dig ??= { cut: 0 };
  const { dig } = b;
  const ox = oxOf(t, b);
  // The way of the cart was closed, or Undo brought the yard back. The block lies beside the pit again.
  if (dig.cart && ox?.left !== HOME && ox?.left !== UNLOADS) {
    putDown(t, dig, b);
    // Nothing is free round the pit. The ox was on his way home, and his yard has room: he goes only when it is empty.
    if (dig.cart) {
      delete dig.cart;
      dig.block ??= 0;
    }
  }
  const isTimeToLook = t.state.tick % LOOKS_EVERY === 0;
  if (dig.tile !== undefined && isTimeToLook && !isStillThere(t, b, dig.tile)) delete dig.tile;
  if (dig.tile === undefined && isTimeToLook) {
    const tile = chooseTile(t, b);
    if (tile !== undefined) openTile(t, b, tile);
  }
  // Somebody left a block here. It goes first.
  if (dig.loose === undefined && !dig.cart && isTimeToLook) {
    const [found] = orphansNear(t, reachOf(t, b));
    if (found !== undefined) {
      forgetBlock(t, found);
      dig.loose = found;
    }
  }
  const isFree = !ox && !dig.cart && dig.block === undefined;
  if (dig.loose !== undefined && isFree && isTimeToLook) sendOx(t, b, dig);

  const bank = pitBank(t, b);
  if (!bank) return;
  const work = hands * bank.perYear;
  const canCut = isCutting(dig);
  // A full yard stops the chisel. The gang at the rock goes on until its next block has no place.
  const inYard =
    dig.block === undefined || !hasRoom(t, b) ? 0 : canCut ? Math.floor(work * IN_THE_YARD) : work;
  if (canCut) dig.cut += work - inYard;
  if (dig.tile !== undefined && dig.cut >= BLOCK_WORK && dig.loose === undefined) finishTile(t, b, dig);
  if (inYard) dress(t, b, dig, inYard);
}
const hasRoom = (t: Town, b: Bld) => spaceIn(t, b, goodOfYard(t, b)) >= LOAD;
/** Do they work at the next block? */
const isCutting = (dig?: Dig) => dig?.tile !== undefined && dig.cut < BLOCK_WORK;
/** So many whole months without a load, and somebody should say why. */
const RESTS = 2;
/** The first yard whose chisel waited for room so long. Only in towns with pits: nothing changes in older ones. */
export function yardAtRest(t: Town): Bld | undefined {
  if (!hasPits(t)) return;
  const { stone, marble } = t.state.flows;
  if ([stone, marble].some((flow) => flow?.made.slice(-1 - RESTS).some((units) => units))) return;
  return t
    .listOf('quarry', ['quarry'])
    .find((b) => !b.site && !b.paused && b.dig?.block !== undefined && !hasRoom(t, b));
}
/** Nobody has anything to do until a cart takes stone away. */
export const isFull = (t: Town, b: Bld) => !hasRoom(t, b) && !!b.dig && !isCutting(b.dig);

/** A yard that Undo brought back can remember a tile that is cut since then. */
function isStillThere(t: Town, b: Bld, tile: number) {
  return (
    isPit(t, tile) &&
    !t.listOf('quarry', ['quarry']).some((o) => o !== b && o.dig?.tile === tile) &&
    reachOf(t, b).fields.some(({ field, open }) => mayCut(t, field, open, tile))
  );
}
function dress(t: Town, b: Bld, dig: Dig, work: number) {
  const half = BLOCK_WORK / PIT.loads;
  const before = dig.block!;
  dig.block = before + work;
  const isLoad = Math.floor(dig.block / half) > Math.floor(before / half);
  if (!isLoad) return;
  const good = goodOfYard(t, b);
  add(b, good, LOAD);
  countMade(t, good, LOAD);
  if (dig.block >= BLOCK_WORK) delete dig.block;
  t.revision++;
}

// ---------- the ox cart ----------
function sendOx(t: Town, b: Bld, dig: Dig) {
  const { ways } = reachOf(t, b);
  // Something may have closed the old place.
  const place = ways.has(dig.loose!) && canLie(t, dig.loose!) ? dig.loose! : blockPlace(t, b);
  if (place === undefined) return;
  dig.loose = place;
  if (ways.has(place)) send(t, 'ox', b.id, wayToCrane(t, b, place) ?? wayAlong(ways, place), { place });
}
/** What "left" says: they lift the block on the cart, he drives home, the crane lifts it down. */
const LOADS = 2;
const HOME = 1;
const UNLOADS = 3;
/** The arm of the crane reaches the south side of the yard, its middle best. There the cart begins and ends its way, if it can. */
function wayToCrane(t: Town, { x, y }: Bld, place: number) {
  const { size } = BUILDINGS.quarry;
  for (const i of [1, 0, 2]) {
    if (y + size >= t.map.size) return;
    const front = tileAt(t, x + i, y + size);
    // Nobody lifts a block over a step.
    if (t.map.height[front] !== t.map.height[tileAt(t, x, y)]) continue;
    const ways = waysFrom(t, front, longestWay(PIT.reach) + 2 * size, withoutFerries(t, NOTHING));
    if (ways.has(place)) return wayAlong(ways, place);
  }
}
/** Does the cart stand where the crane reaches it? Else the block comes into the yard without it. */
export function isAtCrane(t: Town, b: Bld, tile: number) {
  const { size } = BUILDINGS.quarry;
  const [x, y] = xyOf(t, tile);
  return (
    y === b.y + size && x >= b.x && x < b.x + size && t.map.height[tile] === t.map.height[tileAt(t, b.x, b.y)]
  );
}
/** At the block, with the block on the cart, or home. True if he is done. */
export function oxArrives(t: Town, w: Walker): boolean {
  const dig = t.bld(w.bld)?.dig;
  if (!dig || (w.left === HOME && !dig.cart)) return true;
  if (w.left === HOME) {
    w.left = UNLOADS;
    w.wait = UNLOADING;
    return false;
  }
  if (w.left === UNLOADS) {
    delete dig.cart;
    dig.block = 0;
    return true;
  }
  if (w.left === undefined && dig.loose !== undefined) {
    w.left = LOADS;
    w.wait = LIFTING;
    return false;
  }
  if (dig.loose !== undefined) {
    delete dig.loose;
    dig.cart = true;
  }
  w.left = HOME;
  w.place = undefined;
  setOff(w, [...w.path].reverse(), 0);
  return false;
}

// ---------- what the yard asks and says ----------
/** Is there anything to do for the crew? "way": rock is left, but nobody can reach it. */
export function pitWork(t: Town, b: Bld): 'works' | 'bare' | 'way' {
  const reach = reachOf(t, b);
  const { ways, fields } = reach;
  const { dig } = b;
  if (dig?.block !== undefined || dig?.cart || oxOf(t, b) || orphansNear(t, reach).length) return 'works';
  if (dig?.loose !== undefined && !ways.has(dig.loose) && !fields.some(({ field }) => rimOf(t, field, ways)))
    return 'way';
  if (dig?.loose !== undefined || (dig?.tile !== undefined && isPit(t, dig.tile))) return 'works';
  const left = fields.filter(({ floors }) => floors);
  // Rock lies near, and somebody closed the way to it.
  if (!fields.length) return fieldsNear(t, b).some((field) => loadsIn(t, field)) ? 'way' : 'bare';
  if (!left.length) return fields.some(({ field }) => loadsIn(t, field)) ? 'way' : 'bare';
  const canStart = left.some(
    ({ field, open }) => nextTile(t, field, open, (one) => ways.get(one)?.steps, NOTHING) !== undefined,
  );
  return canStart ? 'works' : 'way';
}

/** Loads for each of the next months, with these hands. The walk of the ox is too short to count. */
export function pitAhead(
  t: Town,
  b: Bld,
  handsIn: (month: number) => number,
  ticksIn: (month: number) => number,
) {
  const reach = reachOf(t, b);
  const dig = b.dig ?? { cut: 0 };
  // Yards at one field share it, so that nobody sells the same stone twice.
  const fields = reach.fields.map(({ field, floors }) => {
    const { count, before } = yardsAt(t, field, b);
    return {
      perYear: BANKS[field.rock].perYear,
      floors: Math.floor((floors + count - 1 - before) / count),
    };
  });
  let { cut, block } = dig;
  // A block that lies in the land belongs to the first yard that comes to it.
  const yards = t.listOf('quarry', ['quarry']).filter((one) => one.id < b.id);
  const left = orphansNear(t, reach).filter(
    (tile) => !yards.some((one) => reachOf(t, one).ways.has(tile)),
  ).length;
  let waiting = Number(dig.loose !== undefined) + Number(!!dig.cart) + left;
  const half = BLOCK_WORK / PIT.loads;
  /** Ticks that one step of this reckoning stands for. */
  const STEP = 20;
  return (month: number) => {
    let loads = 0;
    for (let left = ticksIn(month); left > 0 && fields.length; left -= STEP) {
      const now = fields.find(({ floors }) => floors > 0) ?? fields[0];
      const work = Math.min(STEP, left) * handsIn(month) * now.perYear;
      if (block === undefined && waiting) {
        waiting--;
        block = 0;
      }
      const canCut = now.floors > 0 && waiting < 2;
      const inYard = block === undefined ? 0 : canCut ? work * IN_THE_YARD : work;
      if (canCut) cut += work - inYard;
      // Another yard may have finished the tile at which this one was.
      if (cut >= BLOCK_WORK && now.floors > 0) {
        cut -= BLOCK_WORK;
        now.floors--;
        waiting++;
      }
      if (block === undefined) continue;
      const before = block;
      block += inYard;
      loads += Math.min(PIT.loads, Math.floor(block / half)) - Math.floor(before / half);
      if (block >= BLOCK_WORK) block = undefined;
    }
    return loads;
  };
}

// ---------- for the picture ----------
/** What the yard shows. */
export function yardLook(t: Town, b: Bld) {
  const { dig } = b;
  const step = dig?.block === undefined ? PIT.steps : Math.floor((dig.block * PIT.steps) / BLOCK_WORK);
  const isWorking = b.staffed && !b.site && !b.paused;
  return {
    rock: pitBank(t, b)?.rock,
    /** Eighths of the great block that are left. 0: no block lies here. */
    block: PIT.steps - Math.min(PIT.steps, step),
    /** The men are there, the ox too, and nobody has anything to do: the stores are full. */
    rests: !b.site && !b.paused && isFull(t, b) && !oxOf(t, b) && !!pitBank(t, b)?.left,
    isDressing: isWorking && dig?.block !== undefined && hasRoom(t, b),
    /** Loads that wait for the cart to the store. */
    loads: Math.ceil(((b.stock.stone ?? 0) + (b.stock.marble ?? 0)) / LOAD),
    /** The ox stands in the yard. */
    isOxHome: !oxOf(t, b),
    /** People from the fields who help in winter, 0 to 1. */
    helpers: isWorking ? Math.min(1, (b.helpers ?? 0) / QUARRY.helpers) : 0,
  };
}
export interface Gang {
  /** The tile that they cut, and how far they are, 0 to 1. */
  tile: number;
  part: number;
  /** First channels with the pick, then wedges, then they lift the block with levers. */
  does: 'pick' | 'wedge' | 'lever';
  /** Where the men stand, the best place first. They look at "tile", or stand on it. */
  places: number[];
  men: number;
}
const MOST_MEN = 5;
/** The men at the rock. Undefined while nobody is there. */
export function gangOf(t: Town, b: Bld): Gang | undefined {
  const tile = b.dig?.tile;
  if (tile === undefined || !b.staffed || b.site || b.paused || !isCutting(b.dig)) return;
  const part = Math.min(1, b.dig!.cut / BLOCK_WORK);
  const floor = floorOf(t, tile) ?? 0;
  // They stand on the floor that is there already and cut into the wall. The first man of all stands on the rock.
  const beside = sidesOf(t.map, tile).filter((side) => side >= 0 && (floorOf(t, side) ?? 0) > floor);
  const crew = b.dig!.block === undefined || !hasRoom(t, b) ? 3 : 1;
  return {
    tile,
    part,
    does: part < 0.6 ? 'pick' : part < 0.9 ? 'wedge' : 'lever',
    places: beside.length ? [...beside, tile] : [tile],
    men: Math.min(MOST_MEN, crew + Math.ceil((b.helpers ?? 0) / 4)),
  };
}
/** The great blocks that lie beside a pit. Without "yard" they wait for the next one. */
export const looseBlocks = (t: Town): { tile: number; yard?: number }[] => [
  ...orphans(t).map((tile) => ({ tile })),
  ...t
    .listOf('quarry', ['quarry'])
    .flatMap((b) => (b.dig?.loose === undefined ? [] : [{ tile: b.dig.loose, yard: b.id }])),
];
