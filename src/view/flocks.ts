// Herds on their own land: the sheep of a fold and the pigs of a hut, and somebody who looks after them.
import { BUILDINGS } from '../data/buildings';
import { tileHash } from '../data/hash';
import { HERDS, ON_FOOT } from '../data/land';
import { TERRAIN } from '../data/terrain';
import { today } from '../sim/calendar';
import { crossingAt } from '../sim/crossingLine';
import { dug } from '../sim/ditchLine';
import { inside, neighbours, tileAt, tilesOf, xyOf } from '../sim/ground';
import { waterNow } from '../sim/irrigation';
import { herdOf } from '../sim/land';
import { isHerd } from '../sim/seasons';
import type { Town } from '../sim/town';
import type { Bld, Kind } from '../sim/types';
import { type Aside, type Standing, stepAside, stepTowards } from './apart';
import { isBelowLine } from './aqueductPlan';
import { type Beast, drawBeast, GAITS } from './beasts';
import type { BuildingPicture } from './buildings';
import { headingTo, turned } from './camera';
import { stand } from './crews';
import { cutsOf, troughsOf } from './ditchLook';
import { chance, isNear, place } from './life';
import { drawPen, isPen, staysIn } from './pens';
import { AT_THE_GATE } from './posts';
import { type Gait, onGround, openAround, type Place, roam, type Tour, tourOver } from './roam';
import { PARTS, shiftAt } from './shift';
import { hasPeople } from './states';
import type { View } from './view';

export interface Flock {
  /** As long as these are the same, the tour stays. */
  revision: number;
  turn: number;
  land?: number[];
  tour?: Tour;
  /** The middle of the land, and how far it reaches. */
  x: number;
  y: number;
  around: number;
}

/** The animals stay in their pen in these months. */
const WINTER = [12, 1, 2];
const NOBODY: ReadonlySet<number> = new Set();
/** Milliseconds from one animal that comes home to the next one. */
const AFTER = 900;
/** Is this animal of the herd at home? In winter all are. A sheep comes home to lose its wool, and the pigs come to the
 * trough in one third of each shift, one after the other. */
function isAtHome(v: View, t: Town, b: Bld, i: number, share: number) {
  const { month, part } = today(t);
  if (WINTER.includes(month)) return true;
  const now = month + part;
  if (b.kind === 'sheep') return now > shorn(share) - WAITS && now < shorn(share);
  const { time } = shiftAt(v.life.clock, v.townLife.shifts.starts.get(b.id) ?? 0);
  return time > PARTS.works + i * AFTER && time < PARTS.worksOn + i * AFTER;
}

/** Open land on which animals and their herders go. They cross a street, but do not stay on it. */
export const isOpenLand = (t: Town) => (tile: number) =>
  !t.buildingAt[tile] &&
  // They cross a ditch only over planks.
  (!dug(t, tile) || !!t.state.roads[tile]) &&
  ON_FOOT.includes(t.map.terrain[tile]) &&
  !crossingAt(t, tile) &&
  !isBelowLine(t, tile);

/** Low buildings hide no animal. */
const LOW: Kind[] = ['farm', 'beans', 'quay', 'landing', 'well'];
/** What stands before a tile, as you see it: the tile straight on hides the most, then those around it. */
const BEFORE = [
  [1, 1],
  [1, 0],
  [0, 1],
  [2, 2],
];
/** Does a wood or a house stand on one of the first tiles before this one? */
function isHidden(v: View, t: Town, tile: number, many: number) {
  const [x, y] = xyOf(t, tile);
  return BEFORE.slice(0, many).some(([a, b]) => {
    const [dx, dy] = turned(a, b, 0, (4 - v.turn) % 4);
    if (!inside(t, x + dx, y + dy)) return false;
    const other = tileAt(t, x + dx, y + dy);
    const kind = t.bld(t.buildingAt[other])?.kind;
    return kind ? !LOW.includes(kind) : t.map.terrain[other] === TERRAIN.wood;
  });
}

/** A herd wants so many tiles. */
const ROOMY = 5;
const PIG_TILES = 9;
/** The tour of a herd. The player must find it from each side of the map: so sheep take the part of their land that no
 * house hides, and pigs come out to the edge of the wood that looks to you. */
function pastureOf(v: View, t: Town, b: Bld): Tour | undefined {
  const land = b.land ?? [];
  if (!land.length) return undefined;
  const isOpen = isOpenLand(t);
  const isSheep = b.kind === 'sheep';
  const near = isSheep
    ? land
    : openAround(t, land, HERDS.pigs.within, isOpen).filter((tile) => !t.state.roads[tile]);
  let best: Tour | undefined;
  for (const many of [BEFORE.length, 1, 0]) {
    const seen = near.filter((tile) => !isHidden(v, t, tile, many));
    const tour = widestTour(t, isSheep ? seen : seen.slice(0, PIG_TILES), isSheep ? GAITS.sheep : GAITS.pig);
    if (tour && (!best || sizeOf(tour) > sizeOf(best))) best = tour;
    if (best && sizeOf(best) >= ROOMY) break;
  }
  return best;
}
const sizeOf = ({ tiles }: Tour) => new Set(tiles).size;
/** Streets and houses may cut the land in parts. The herd takes the largest one. */
function widestTour(t: Town, tiles: number[], gait: Gait): Tour | undefined {
  let best: Tour | undefined;
  let left = tiles;
  while (left.length && left.length > (best ? sizeOf(best) : 0)) {
    const tour = tourOver(t, left, isOpenLand(t), gait);
    if (!best || sizeOf(tour) > sizeOf(best)) best = tour;
    left = left.filter((tile) => !tour.tiles.includes(tile));
  }
  return best;
}

function flockOf(v: View, t: Town, b: Bld): Flock {
  let flock = v.townLife.flocks.get(b.id);
  if (flock?.revision === t.revision && flock.turn === v.turn && flock.land === b.land) return flock;
  const tour = pastureOf(v, t, b);
  const spots = (tour?.tiles ?? []).map((tile) => xyOf(t, tile));
  const middle = (axis: 0 | 1) =>
    spots.reduce((sum, spot) => sum + spot[axis], 0) / (spots.length || 1) + 0.5;
  const [x, y] = [middle(0), middle(1)];
  flock = {
    revision: t.revision,
    turn: v.turn,
    land: b.land,
    tour,
    x,
    y,
    around: Math.max(1, ...spots.map(([a, c]) => Math.max(Math.abs(a - x), Math.abs(c - y)))) + 1,
  };
  v.townLife.flocks.set(b.id, flock);
  return flock;
}

/** Their wool is cut in the last half of April and in May, one sheep after the other. In autumn it is long again. */
function coat(t: Town, share: number): Beast {
  const { month, part } = today(t);
  const time = month + part;
  return time > shorn(share) && time < 10.4 + share * 1.2 ? 'shorn' : 'sheep';
}
/** The moment at which this part of the flock loses its wool: 4.5 is the middle of April. */
const shorn = (share: number) => 4.5 + share * 1.2;
/** So long before it stands in the fold, in parts of a month. */
const WAITS = 0.25;

export function drawFlocks(v: View, t: Town) {
  for (const id of v.townLife.flocks.keys()) if (!t.bld(id)) v.townLife.flocks.delete(id);
  // First where all of them want to stand, and then they make room for people and for each other.
  const grazing: Grazing[] = [];
  const people: Standing[] = [];
  for (const w of t.state.walkers) {
    const figure = w.job === 'herder' ? v.figures.get(w.id) : undefined;
    if (figure?.box.parent) people.push(figure);
  }
  for (const b of t.state.blds) {
    if ((b.kind !== 'pigs' && b.kind !== 'sheep') || b.site) continue;
    const picture = v.buildings.get(b.id);
    if (!picture?.sprite) continue;
    if (!b.land?.length) {
      drawPen(v, b, picture, NOBODY);
      continue;
    }
    const flock = flockOf(v, t, b);
    const isSeen = !!flock.tour && isNear(v, t, flock.x, flock.y, flock.around);
    if (isSeen || picture.box.visible) drawFlock(v, t, b, picture, flock.tour, isSeen, grazing, people);
  }
  const places = stepAside(
    grazing.map(({ at }) => at),
    people,
  );
  const { aside } = v.townLife;
  const now: Aside = new Map();
  const passed = v.life.isStill ? 0 : v.life.passed;
  grazing.forEach(({ key, beast, seed, at }, i) => {
    const wanted = { x: places[i].x - at.x, y: places[i].y - at.y };
    const off = stepTowards(v.life.isNew ? undefined : aside.get(key), wanted, passed);
    now.set(key, off);
    drawBeast(v, t, key, beast, seed, { ...at, x: at.x + off.x, y: at.y + off.y });
  });
  v.townLife.aside = now;
}
/** An animal on its land. */
interface Grazing {
  key: string;
  beast: Beast;
  seed: number;
  at: Place;
}

/** So many of a flock stand at the trough beside their fold. */
const DRINKERS = 2;
const fullTrough = (t: Town, b: Bld) => {
  if (!troughsOf(t).length) return undefined;
  const { troughs } = waterNow(t);
  return tilesOf(t, b)
    .flatMap((tile) => neighbours(t, tile))
    .find((tile) => troughs.has(tile));
};
/** They stand side by side along the trough, on the side away from the ditch, with their heads to the water. */
function drinkAt(t: Town, tile: number, i: number): Place {
  const cuts = cutsOf(t);
  const [x, y] = xyOf(t, tile);
  const [cx, cy] = xyOf(t, neighbours(t, tile).find((next) => cuts.has(next)) ?? tile);
  const [dx, dy] = [cx - x, cy - y];
  const along = i ? 0.17 : -0.17;
  return { ...onGround(t, x + 0.5 - dx * 0.3 + dy * along, y + 0.5 - dy * 0.3 + dx * along), dx, dy, way: 0 };
}

function drawFlock(
  v: View,
  t: Town,
  b: Bld,
  picture: BuildingPicture,
  tour: Tour | undefined,
  isSeen: boolean,
  grazing: Grazing[],
  people: Standing[],
) {
  if (!isHerd(b) || !isPen(b.kind)) return;
  const isSheep = b.kind === 'sheep';
  const { clock } = v.life;
  const atHome = new Set<number>();
  const count = herdOf(t, b)!.animals;
  const gait = isSheep ? GAITS.sheep : GAITS.pig;
  const inside = staysIn(b.kind, b.id, count);
  const bowl = isSheep ? fullTrough(t, b) : undefined;
  for (let i = 0; i < count; i++) {
    const beast = isSheep ? coat(t, i / count) : 'pig';
    const key = `herd ${b.id} ${i}`;
    const seed = b.id * 64 + i;
    if (inside.has(i) || isAtHome(v, t, b, i, i / count)) {
      atHome.add(i);
      continue;
    }
    if (!isSeen || !tour) continue;
    if (bowl !== undefined && i < DRINKERS) {
      grazing.push({ key, beast, seed, at: drinkAt(t, bowl, i) });
      continue;
    }
    // Sheep keep together. Pigs spread over all their oaks.
    const first = isSheep ? i : Math.floor((i * tour.tiles.length) / HERDS.pigs.tiles);
    grazing.push({ key, beast, seed, at: roam(t, tour, gait, seed, first, clock) });
  }
  // From a fold that burns they are gone long before.
  drawPen(v, b, picture, picture.state === 'burns' ? NOBODY : atHome);
  if (!hasPeople(picture.state)) return;
  // He is where the most of his animals are.
  if (atHome.size > count / 2) drawAtGate(v, t, b, picture, isSheep ? 'shepherd' : 'pigboy');
  else if (tour && isSeen) people.push(drawHerder(v, t, b, tour, isSheep ? 'shepherd' : 'pigboy', clock));
}
function drawAtGate(v: View, t: Town, b: Bld, picture: BuildingPicture, who: keyof typeof RESTS) {
  if (!picture.box.visible) return;
  const pose = `P${who}_rest_${Math.floor(v.life.clock / RESTS[who]) % 4}`;
  stand(v, t, b, picture, Number(picture.name.slice(-1)), 'herder', pose, { post: AT_THE_GATE, looks: 2 });
}

/** Milliseconds of one picture of somebody who leans on his stick, or taps with it. */
const RESTS = { shepherd: 900, pigboy: 400 };
function drawHerder(v: View, t: Town, b: Bld, tour: Tour, who: keyof typeof RESTS, clock: number) {
  const seed = b.id * 64 + 63;
  const at = roam(t, tour, GAITS.herder, seed, 1, clock);
  const heading = headingTo(v, at.dx, at.dy);
  const beat = Math.floor(clock / RESTS[who]);
  // The boy taps now and then, not all the time.
  const isBusy = who === 'shepherd' || chance(seed, Math.floor(beat / 8)) < 0.4;
  const pose = at.way
    ? `P${who}_${Math.floor(at.way * 8) % 8}_${heading}`
    : `P${who}_rest_${isBusy ? beat % 4 : 0}_${heading}`;
  place(v, t, `herder ${b.id}`, pose, at);
  return at;
}

/** The land of all herds, so that wild animals keep away from it. */
export const herdLand = (t: Town) =>
  t.state.blds.flatMap((b) => ((b.kind === 'pigs' || b.kind === 'sheep') && !b.site ? (b.land ?? []) : []));

export const seedOf = (b: Bld) => tileHash(b.x + 31, b.y + 7);
export const middleOfBuilding = (b: Bld): [number, number] => [
  b.x + BUILDINGS[b.kind].size / 2,
  b.y + BUILDINGS[b.kind].size / 2,
];
