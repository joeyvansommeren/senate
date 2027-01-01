// Inclusive tile numbers, in either direction. A proposal is also a Design, so a panel can
// change any piece and ask for another preview before it sends the order to buildDesign.
import { AVENUE, type BeautyWord, type PieceKind } from '../data/beauty';
import { BUILDABLE, DEEP, TERRAIN } from '../data/terrain';
import { BEAUTY_PROBLEMS, PLACE_PROBLEMS, PLEASANT_REPORT } from '../data/text/rules';
import { isWaterLand } from './aqueduct';
import { beautyOf, beautyWord, careChanged, conditionOf, piecesChanged } from './beauty';
import { checkDesign, costOf, type Design } from './beautyBuildings';
import { gardenJobs } from './beautyCare';
import { type PieceSite, pieceAt, piecesOf } from './beautyLayout';
import { sitesFor } from './beautySites';
import { crossingAt, streetStep } from './crossingLine';
import { inside, neighbours, streetReason, tileAt, xyOf } from './ground';
import { shareWorkers } from './staff';
import { Town } from './town';
import type { BeautyBuilding } from './types';

interface Change {
  id: number;
  from: BeautyWord;
  to: BeautyWord;
}

export interface Proposal extends Design {
  cost: ReturnType<typeof costOf>;
  problem: string;
  /** Extra jobs and pieces left without care, even when the town can pay. */
  hands: number;
  dry: number;
  untended: number;
  changes: Change[];
  /** Homes that gain Beauty, including those that keep the same word. */
  improved: number;
  pointsGained: number;
  pleasant: number;
  /** Homes that stay Plain, but want less now. */
  closer: number;
  report: string;
}

export function previewBeauty(t: Town, design: Design, problem = ''): Proposal {
  const result: Proposal = {
    ...design,
    problem,
    cost: costOf(t, design),
    hands: 0,
    dry: 0,
    untended: 0,
    changes: [],
    improved: 0,
    pointsGained: 0,
    pleasant: 0,
    closer: 0,
    report: '',
  };
  if (problem) return result;
  const checked = checkDesign(t, design);
  if (typeof checked === 'string') return { ...result, problem: checked };

  result.problem = checked.shortage;
  const added = checked.pieces.map((p, i) => ({ id: t.state.next + i, ...p }));
  const homes = t.state.blds.filter((b) => b.kind === 'plot' && b.live);
  const pointsIn = (town: Town) => homes.map((home) => beautyOf(town, home));
  const before = pointsIn(t);
  const jobs = gardenJobs(t);
  const after = withPieces(t, added, checked.roads, (town) => {
    result.hands = gardenJobs(town) - jobs;
    for (const p of added) {
      const condition = conditionOf(town, p);
      if (condition === 'dry') result.dry++;
      else if (condition !== 'kept') result.untended++;
    }
    return pointsIn(town);
  });
  homes.forEach(({ id }, i) => {
    if (after[i] > before[i]) {
      result.improved++;
      result.pointsGained += after[i] - before[i];
    }
    const [from, to] = [beautyWord(before[i]), beautyWord(after[i])];
    if (from === to) {
      if (from === 'Plain' && after[i] > before[i]) result.closer++;
      return;
    }
    result.changes.push({ id, from, to });
    if (from === 'Plain') result.pleasant++;
  });
  result.report = PLEASANT_REPORT(result.pleasant);
  return result;
}

/** Asks the real rules how the town would be with these pieces. No time passes, no goods move and nothing can be undone. */
export function withPieces<T>(
  t: Town,
  added: BeautyBuilding[],
  roads: Set<number>,
  look: (town: Town) => T,
): T {
  if (roads.size) {
    // New streets can move cart ways and open a shrine, so they need a town of their own.
    const state = structuredClone(t.state);
    // Its own pieces, so that a gardener of the copy leaves no trace here.
    state.freePlay!.pieces = [...(state.freePlay!.pieces ?? []), ...added];
    for (const tile of roads) state.roads[tile] = 1;
    const copy = new Town(t.map, state);
    shareWorkers(copy);
    return look(copy);
  }
  // The pointer moves often, and a copy of a large town takes too long: the pieces stand there for a moment.
  const free = t.state.freePlay!;
  const { pieces, gardeners, pay } = free;
  const all = [...piecesOf(t), ...added];
  Object.assign(free, { pieces: all, pay: { ...pay } });
  piecesChanged(t, added, []);
  const seen = look(t);
  free.pieces = pieces;
  piecesChanged(t, [], added);
  // Gardeners change their work only when all workers are shared again, and not because somebody looked.
  Object.assign(free, { gardeners, pay });
  careChanged(t);
  return seen;
}

const empty = (): Design => ({ pieces: [], roads: [] });
const failed = (t: Town, problem: string) => previewBeauty(t, empty(), problem);
const valid = (t: Town, i: number) => Number.isInteger(i) && i >= 0 && i < t.map.size ** 2;
type SquareStyle = 'open' | 'shaded' | 'sacred';
type GardenStyle = 'formal' | 'orchard' | 'water' | 'courtyard';
/** A path after each two tiles of bed, counted from the basin, so that no bed is larger than two by two. */
const BED = 2;

export const proposeSquare = (t: Town, from: number, to: number, style: SquareStyle = 'open') =>
  rectangle(t, from, to, style);
export const proposeGarden = (t: Town, from: number, to: number, style: GardenStyle = 'formal') =>
  rectangle(t, from, to, style);

function rectangle(t: Town, from: number, to: number, style: SquareStyle | GardenStyle) {
  if (!valid(t, from) || !valid(t, to)) return failed(t, PLACE_PROBLEMS.outside);
  const [a, b] = xyOf(t, from),
    [c, d] = xyOf(t, to);
  const left = Math.min(a, c),
    right = Math.max(a, c),
    top = Math.min(b, d),
    bottom = Math.max(b, d);
  const middle = Math.floor((left + right) / 2),
    row = Math.floor((top + bottom) / 2);
  const large = right - left >= 2 && bottom - top >= 2;
  const court = style === 'courtyard';
  const garden = style === 'formal' || style === 'orchard' || style === 'water' || court;
  const design = empty();
  // Bring the path to the nearest street on the perimeter, or to the south side of a garden in open land.
  let entrance = tileAt(t, middle, bottom),
    nearest = Number.POSITIVE_INFINITY;
  if (garden && (large || court)) {
    for (let y = top; y <= bottom; y++)
      for (let x = left; x <= right; x++) {
        if (x !== left && x !== right && y !== top && y !== bottom) continue;
        const tile = tileAt(t, x, y);
        const distance = Math.abs(x - middle) + Math.abs(y - row);
        if (distance >= nearest || !available(t, tile)) continue;
        if (neighbours(t, tile).some((i) => t.state.roads[i])) {
          entrance = tile;
          nearest = distance;
        }
      }
  }
  const [doorX, doorY] = xyOf(t, entrance);
  const path = new Set<number>();
  // Start at the pool, turn once, then go straight through the hedge.
  let x = middle,
    y = row;
  const vertical = doorY === top || doorY === bottom;
  while (x !== doorX || y !== doorY) {
    const across = vertical ? x !== doorX : y === doorY;
    if (across) x += Math.sign(doorX - x);
    else y += Math.sign(doorY - y);
    path.add(tileAt(t, x, y));
  }
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      const tile = tileAt(t, x, y);
      if (pieceAt(t, tile) || t.buildingAt[tile] || crossingAt(t, tile) || isWaterLand(t, tile)) continue;
      // The river or an old tree at the edge leaves a hole, and does not forbid the whole garden.
      if (!t.state.roads[tile] && !BUILDABLE.includes(t.map.terrain[tile])) continue;
      const edgeX = x === left || x === right,
        edgeY = y === top || y === bottom;
      const centre = x === middle && y === row;
      const distance = Math.abs(x - middle) + Math.abs(y - row);
      let kind: PieceKind;
      if (t.state.roads[tile]) kind = 'paving';
      else if (garden) {
        if (!large) kind = court ? (path.has(tile) || tile === entrance ? 'paving' : 'roses') : 'herbs';
        else if (centre) kind = 'pool';
        else if (!court && (edgeX || edgeY)) kind = path.has(tile) ? 'paving' : 'hedge';
        else if (style === 'water' && distance === 1) kind = 'pool';
        else if (path.has(tile)) kind = 'paving';
        else if (style === 'orchard') kind = 'fruitPot';
        else {
          // The beds of a courtyard go on up to its wall. In a garden the hedge takes the last tile.
          const rim = court ? 0 : 1;
          const besideX = x === left + rim || x === right - rim,
            besideY = y === top + rim || y === bottom - rim;
          kind = inBeds(x - middle, y - row, besideX, besideY);
        }
      } else {
        if (!large) kind = 'paving';
        else if (edgeX && edgeY) kind = style === 'shaded' ? 'plane' : 'urn';
        else if (centre) kind = style === 'sacred' ? 'crossroads' : style === 'shaded' ? 'plane' : 'urn';
        else if ((edgeX && y === row) || (edgeY && x === middle)) kind = 'bench';
        else kind = 'paving';
      }
      design.pieces.push({ kind, tile });
    }
  if (!design.pieces.length && !court)
    return failed(t, crossingAt(t, to) || t.state.roads[to] ? PLACE_PROBLEMS.taken : streetReason(t, to));
  if (court) design.pieces.push(...wallsAround(t, { left, right, top, bottom }, entrance));
  const plan = previewBeauty(t, design);
  if (!plan.dry || style === 'water') return plan;
  // Without water a clipped bush is a better middle than a dry basin.
  for (const p of design.pieces) if (p.kind === 'pool') p.kind = 'clippedBird';
  return previewBeauty(t, design);
}

/** A painted wall on the outer sides of these tiles, with an opening before the path, towards the street if there is one. The
 * wall leaves a hole where none can stand, for example at the river. */
function wallsAround(
  t: Town,
  { left, right, top, bottom }: { left: number; right: number; top: number; bottom: number },
  entrance: number,
) {
  const walls: { tile: number; across: number }[] = [];
  const add = (x: number, y: number, dx: number, dy: number) => {
    if (!inside(t, x, y) || !inside(t, x + dx, y + dy)) return;
    const [a, b] = [tileAt(t, x, y), tileAt(t, x + dx, y + dy)];
    walls.push({ tile: Math.min(a, b), across: Math.max(a, b) });
  };
  for (let x = left; x <= right; x++) {
    add(x, top, 0, -1);
    add(x, bottom, 0, 1);
  }
  for (let y = top; y <= bottom; y++) {
    add(left, y, -1, 0);
    add(right, y, 1, 0);
  }
  const openings = walls.filter(({ tile, across }) => tile === entrance || across === entrance);
  const outside = ({ tile, across }: (typeof walls)[number]) => (tile === entrance ? across : tile);
  // At a corner two walls touch the entrance, and only one of them opens. In open land that is the one on the south side.
  const opening = openings.find((wall) => t.state.roads[outside(wall)]) ?? openings.at(-1);
  return walls
    .filter((wall) => wall !== opening && canWall(t, wall.tile, wall.across))
    .map((wall) => ({ kind: 'paintedWall' as const, ...wall }));
}
function canWall(t: Town, tile: number, across: number) {
  const site = { kind: 'paintedWall' as const, tile, across };
  return !sitesFor(t, [site], new Set());
}

/** Paths cross at the basin and divide the garden in four parts. Opposite parts have the same plants. */
function inBeds(dx: number, dy: number, besideX: boolean, besideY: boolean): PieceKind {
  const plants = dx > 0 === dy > 0 ? 'herbs' : 'roses';
  // A tree in a pot ends the view along a path. The way from the street stays open.
  if (!dx || !dy) return (dx ? besideX : besideY) && Math.abs(dx + dy) > 1 ? 'fruitPot' : 'paving';
  const [wayX, wayY] = [!(dx % (BED + 1)), !(dy % (BED + 1))];
  if ((wayX && !besideX) || (wayY && !besideY)) return 'paving';
  // Beside the hedge a border with the other plants takes the place of a path.
  if (wayX && wayY) return 'fruitPot';
  if (wayX || wayY) return plants === 'herbs' ? 'roses' : 'herbs';
  return plants;
}

function available(t: Town, tile: number) {
  return (
    !t.state.roads[tile] &&
    !t.buildingAt[tile] &&
    !pieceAt(t, tile) &&
    !isWaterLand(t, tile) &&
    BUILDABLE.includes(t.map.terrain[tile])
  );
}

function line(t: Town, from: number, to: number) {
  if (!valid(t, from) || !valid(t, to)) return PLACE_PROBLEMS.outside;
  const [x, y] = xyOf(t, from),
    [u, v] = xyOf(t, to);
  if (x !== u && y !== v) return BEAUTY_PROBLEMS.straight;
  const step = Math.sign(to - from) * (x === u ? t.map.size : 1);
  const tiles = Array.from({ length: Math.abs(x - u) + Math.abs(y - v) + 1 }, (_, i) => from + i * step);
  return { tiles, horizontal: y === v };
}

type Side = 'north' | 'east' | 'south' | 'west';
export function proposeLine(
  t: Town,
  from: number,
  to: number,
  kind: 'hedge' | 'wall' | 'paintedWall' | 'pergola' = 'hedge',
  side?: Side,
) {
  const row = line(t, from, to);
  if (typeof row === 'string') return failed(t, row);
  const design = empty();
  const edge = side ?? (row.horizontal ? 'south' : 'east');
  const dx = Number(edge === 'east') - Number(edge === 'west');
  const dy = Number(edge === 'south') - Number(edge === 'north');
  for (const tile of row.tiles) {
    if (kind === 'wall' || kind === 'paintedWall') {
      if (from !== to && row.horizontal !== !!dy) return failed(t, BEAUTY_PROBLEMS.border);
      const [x, y] = xyOf(t, tile);
      if (!inside(t, x + dx, y + dy)) return failed(t, PLACE_PROBLEMS.outside);
      const across = tileAt(t, x + dx, y + dy);
      // The rules keep the smaller number first, and the preview must show the same wall.
      design.pieces.push({ kind, tile: Math.min(tile, across), across: Math.max(tile, across) });
    } else design.pieces.push({ kind, tile });
  }
  return previewBeauty(t, design);
}

/** An avenue ends on the bank, before the reeds. A line that begins in the water stays as it is, and the rules refuse it. */
export function uptoWater(t: Town, tiles: number[]) {
  const isWet = (tile: number) =>
    [...DEEP, TERRAIN.marsh].includes(t.map.terrain[tile]) && !crossingAt(t, tile);
  const wet = tiles.findIndex(isWet);
  return wet < 1 ? tiles : tiles.slice(0, wet);
}
export function proposeAvenue(
  t: Town,
  from: number,
  to: number,
  style: 'plane' | 'cypress' | 'pergola' = 'plane',
) {
  const row = line(t, from, to);
  if (typeof row === 'string') return failed(t, row);
  const tiles = uptoWater(t, row.tiles);
  const plans = [0, 1].map((shift) => avenueOf(t, tiles, row.horizontal, style, shift));
  const problem = plans.find((plan) => typeof plan === 'string');
  if (typeof problem === 'string') return failed(t, problem);
  const [usual, moved] = plans as Design[];
  return previewBeauty(t, unevenness(t, moved) < unevenness(t, usual) ? moved : usual);
}
const isInRow = ({ kind }: PieceSite) => ['kerb', 'cypress', 'urn'].includes(kind);
/** How far the new trees are from a good distance to the trees that stand there already, also around a corner. */
function unevenness(t: Town, { pieces }: Design) {
  let nearest = Number.POSITIVE_INFINITY;
  for (const p of pieces.filter(isInRow)) {
    const [x, y] = xyOf(t, p.tile);
    for (let dy = -AVENUE.tree; dy <= AVENUE.tree; dy++)
      for (let dx = -AVENUE.tree; dx <= AVENUE.tree; dx++) {
        const other = inside(t, x + dx, y + dy) ? pieceAt(t, tileAt(t, x + dx, y + dy)) : undefined;
        if (other && isInRow(other)) nearest = Math.min(nearest, Math.hypot(dx, dy));
      }
  }
  // Too near is worse than nothing near, and that is worse than a step too far.
  if (nearest === Number.POSITIVE_INFINITY) return 0.5;
  return nearest < AVENUE.tree ? AVENUE.tree - nearest : (nearest - AVENUE.tree) / 2;
}
/** "shift" moves the trees on by so many tiles. */
function avenueOf(
  t: Town,
  tiles: number[],
  isAlongX: boolean,
  style: 'plane' | 'cypress' | 'pergola',
  shift: number,
): Design | string {
  const design = empty();
  for (const [index, tile] of tiles.entries()) {
    // Over a bridge that is there already it goes on at the other side. The bridge itself stays as it is.
    if (crossingAt(t, tile)) continue;
    if (index && !streetStep(t, tiles[index - 1], tile)) return PLACE_PROBLEMS.slope;
    if (!t.state.roads[tile]) design.roads.push(tile);
    if (style === 'pergola' && !pieceAt(t, tile)) design.pieces.push({ kind: 'pergola', tile });
    const step = index + 1 + shift;
    if (step % AVENUE.tree) continue;
    const [x, y] = xyOf(t, tile);
    const sides = neighbours(t, tile).filter((i) =>
      isAlongX ? i % t.map.size === x : Math.floor(i / t.map.size) === y,
    );
    // A side street keeps its corner. The other side goes on, so that its trees stand at even distances.
    if (step % AVENUE.ornament === 0 && sides.length === 2 && !sides.some((i) => t.state.roads[i])) {
      for (const i of sides) if (available(t, i)) design.pieces.push({ kind: 'urn', tile: i });
    } else if (style !== 'pergola') {
      for (const i of sides)
        if (available(t, i)) design.pieces.push({ kind: style === 'plane' ? 'kerb' : 'cypress', tile: i });
    }
  }
  return design;
}
