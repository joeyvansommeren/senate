// Where a fight happens: ground of the real map, near the way of those who come. Both sides need open grass to stand on. Between them there
// may be a wood, a slope, a street or a bridge, and that is what a good order uses. Our men have the end that lies nearer to the homes, and
// the others come in from outside.
import { TERRAIN } from '../../data/terrain';
import { ENEMIES } from '../../data/war/enemies';
import { FINE } from '../../data/war/rules';
import { AT_WALL } from '../../data/war/walls';
import { isStaked } from '../greatWorks';
import { doorsOf, pathBetween, tileAt, xyOf } from '../ground';
import { floorOf, hasPits, rockFieldsOf } from '../pitLand';
import type { Town } from '../town';
import { isGrown } from '../trees';
import type { Bld, Raid } from '../types';
import { canSail } from '../ways';
import { AHEAD, between, type Fight, type Look, lookTo, opposite } from './fight';
import { isJoined, type Land, OPEN, SHUT, seenFrom, TOWER, WALL, WOOD, wayTo } from './land';
import { APART, BEHIND, type Ground } from './line';
import { comesBySea, roadstead, sailsOut, wayFromBeach } from './sea';
import { holdsAt, isInside, meetsWall, wallAt, wallsOf } from './walls';

/** Tiles across and along, the best one first. The last one stands nearly everywhere. */
const SIZES = [
  [20, 16],
  [18, 15],
  [16, 14],
  [13, 13],
  [11, 12],
  [11, 10],
  [8, 10],
  [6, 9],
];
const FREE: number[] = [
  TERRAIN.grass,
  TERRAIN.farmland,
  TERRAIN.meadow,
  TERRAIN.dry,
  TERRAIN.sand,
  TERRAIN.clay,
  TERRAIN.wood,
  TERRAIN.ford,
];
/** So many tiles beside the way they may turn off. */
const BESIDE = 44;
/** What a tile is worth in steps of the way. Open earth or a crop is a poor ground. A few trees, steps of the land and a wall make a fight
 * out of a crowd, up to so many of each. More of them is only in the way. */
const WORTH = {
  soil: 0.6,
  wood: { each: 0.5, most: 14 },
  step: { each: 0.5, most: 12 },
  shut: { each: 0.4, most: 10 },
};
/** Of the whole ground so much may be shut. */
const MOST_SHUT = 0.2;

/** OPEN, WOOD or SHUT for each tile of the map. */
function kindsOf(t: Town): Uint8Array {
  const { size, terrain } = t.map;
  const kinds = new Uint8Array(size * size);
  for (let tile = 0; tile < kinds.length; tile++) {
    // A street over water is a bridge.
    const b = t.bld(t.buildingAt[tile]);
    const isFree =
      (!t.buildingAt[tile] || (!!b && isStaked(b))) &&
      (t.state.roads[tile] > 0 || FREE.includes(terrain[tile]));
    kinds[tile] = !isFree ? SHUT : isGrown(t, tile) ? WOOD : OPEN;
  }
  const { pieces = [], groves = {} } = t.state.freePlay!;
  for (const w of wallsOf(t))
    for (const [i, tile] of w.tiles.entries())
      if (holdsAt(t, tile)) kinds[tile] = w.kind === 'tower' || (w.kind === 'gate' && i === 1) ? TOWER : WALL;
      else if (w.ticksLeft && !w.broken) kinds[tile] = SHUT;
      else kinds[tile] = OPEN;
  for (const { tile } of pieces) kinds[tile] = SHUT;
  for (const tile of Object.keys(groves)) kinds[Number(tile)] = SHUT;
  // A pit is a hole with walls of rock.
  const rocks = hasPits(t) ? rockFieldsOf(t.map).flatMap(({ tiles }) => tiles) : [];
  for (const tile of rocks) if (floorOf(t, tile) !== undefined) kinds[tile] = SHUT;
  // Nobody fights in the drinking water.
  for (const tile of t.map.channel ?? []) if (!t.state.roads[tile]) kinds[tile] = SHUT;
  return kinds;
}
/** The same on the water: a ship goes wherever a barge may go, and the land, piers and bridges are in its way. */
function seaOf(t: Town): Uint8Array {
  return Uint8Array.from(t.map.terrain, (_, tile) => (canSail(t, tile) ? OPEN : SHUT));
}
const known = new WeakMap<Town, { key: string; land: Land }>();
/** The same ground for the rule. It is worked out again when something was built or when the town was opened, and is the same then. */
export function landOf(
  t: Town,
  { x, y, wide, deep, walls, sea }: Omit<Ground, 'ours'> & { walls?: unknown },
): Land {
  const isAtWall = !!walls;
  const key = [t.revision, x, y, wide, deep, isAtWall, sea].join();
  const old = known.get(t);
  if (old?.key === key) return old.land;
  const kinds = sea ? seaOf(t) : kindsOf(t);
  const part = (all: ArrayLike<number>) =>
    Uint8Array.from(
      { length: wide * deep },
      (_, i) => all[(y + Math.floor(i / wide)) * t.map.size + x + (i % wide)],
    );
  // In the open a wall is only something in the way.
  if (!isAtWall)
    kinds.forEach((kind, tile) => {
      if (kind === WALL || kind === TOWER) kinds[tile] = SHUT;
    });
  const land: Land = { x, y, wide, deep, height: part(t.map.height), kind: part(kinds) };
  if (isAtWall) land.inside = part(Uint8Array.from(kinds, (_, tile) => Number(isInside(t, tile))));
  known.set(t, { key, land });
  return land;
}

/** Sums over a rectangle in one step. */
function sums(list: ArrayLike<number>, size: number) {
  const all = new Int32Array((size + 1) * (size + 1));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      all[(y + 1) * (size + 1) + x + 1] =
        list[y * size + x] +
        all[y * (size + 1) + x + 1] +
        all[(y + 1) * (size + 1) + x] -
        all[y * (size + 1) + x];
  return (x: number, y: number, w: number, h: number) =>
    all[(y + h) * (size + 1) + x + w] -
    all[y * (size + 1) + x + w] -
    all[(y + h) * (size + 1) + x] +
    all[y * (size + 1) + x];
}

function middleOfHomes(t: Town): [number, number] | undefined {
  const homes = t.state.blds.filter((b) => b.kind === 'plot' && b.live);
  if (!homes.length) return undefined;
  const sum = (pick: (b: Bld) => number) => homes.reduce((all, b) => all + pick(b), 0) / homes.length;
  return [sum((b) => b.x), sum((b) => b.y)];
}
/** Tiles that each side needs free for its first rows, as a part of the ground: ours first. */
function startRows({ wide, deep, ours }: Pick<Ground, 'wide' | 'deep' | 'ours'>, bands: number) {
  const isAlongX = ours % 2 === 1;
  const [across, along] = isAlongX ? [deep, wide] : [wide, deep];
  const long = Math.min(across, APART * bands);
  const from = Math.floor((across - long) / 2);
  const rows = 2 * BEHIND;
  return [0, along - rows].map((start) =>
    isAlongX ? { x: start, y: from, wide: rows, deep: long } : { x: from, y: start, wide: long, deep: rows },
  );
}

export const FIELD_KINDS = ['trees', 'slope', 'narrow', 'open'] as const;
export type FieldKind = (typeof FIELD_KINDS)[number];
export interface Field {
  ground: Ground;
  /** What one sees there first. */
  kind: FieldKind;
  /** The tile in its middle: by that the answer of the player remembers it. */
  middle: number;
  /** Another one of this kind is there, and this is the one nearer to the homes, or further out. */
  than?: 'near' | 'far';
}
/** Tiles between the middles of two grounds, so that they are two places. */
const ELSEWHERE = 7;
/** A ground is called after what covers so much of it. */
const COVERS = 0.07;
/** "bands" is the longer of the two lines. */
export const findField = (t: Town, aim: Bld | undefined, bands = 3): Ground =>
  findFields(t, aim, bands, 1)[0].ground;
/** The ground that the player chose, or the one where they would meet by themselves. */
export function fieldFor(t: Town, raid: Raid, bands: number): Ground {
  const aim = t.bld(raid.aim);
  if (sailsOut(raid)) {
    const sea = findSea(t, bands);
    if (sea) return sea;
  }
  if (comesBySea(raid.who) && raid.field === undefined) return findFields(t, aim, bands, 1, true)[0].ground;
  if (raid.field === undefined) {
    const { likes } = ENEMIES[raid.who];
    if (!likes) return findField(t, aim, bands);
    const fields = findFields(t, aim, bands);
    return (fields.find(({ kind }) => likes.includes(kind)) ?? fields[0]).ground;
  }
  const [x, y] = xyOf(t, raid.field);
  const far = ({ middle }: Field) => {
    const [a, b] = xyOf(t, middle);
    return Math.abs(a - x) + Math.abs(b - y);
  };
  // The town may have grown over it since then. Then it is the nearest one.
  return findFields(t, aim, bands, 3, comesBySea(raid.who)).reduce((best, one) =>
    far(one) < far(best) ? one : best,
  ).ground;
}
/** The page asks four times in a second, and a look over the whole map takes longer than a picture. */
const looked = new WeakMap<Town, { at: string; fields: Map<string, Field[]> }>();
/** Before a fight begins: a saved town remembers nothing of this, and both must come to the same ground. */
export const forgetFields = (t: Town) => looked.delete(t);
/** Up to "most" grounds on their way, the best one first, and each of the others as different from those before it as the land allows. */
export function findFields(t: Town, aim: Bld | undefined, bands = 3, most = 3, fromBeach = false): Field[] {
  return lookedAt(t, `${aim?.id} ${bands} ${most} ${fromBeach}`, () =>
    lookForFields(t, aim, bands, most, fromBeach),
  );
}
function lookedAt(t: Town, key: string, look: () => Field[]): Field[] {
  // Trees grow and crops change with the months.
  const at = `${t.revision} ${t.month()}`;
  let old = looked.get(t);
  if (old?.at !== at) {
    old = { at, fields: new Map() };
    looked.set(t, old);
  }
  let fields = old.fields.get(key);
  if (!fields) {
    fields = look();
    old.fields.set(key, fields);
  }
  return fields;
}
/** Open water before the quay or the landing, as near as both lines have room. Undefined where no ship could turn. */
export function findSea(t: Town, bands: number): Ground | undefined {
  return lookedAt(t, `sea ${bands}`, () => lookForSea(t, bands))[0]?.ground;
}
/** First a tile away from every bank, because a ship is longer than her tile and would lie on the sand. In narrow water that may leave no room. */
const lookForSea = (t: Town, bands: number): Field[] => {
  const kinds = seaOf(t);
  const off = offTheBank(kinds, t.map.size);
  const field = lookForSeaIn(t, bands, off);
  return field.length ? field : lookForSeaIn(t, bands, kinds);
};
const offTheBank = (kinds: Uint8Array, size: number) =>
  Uint8Array.from(kinds, (kind, tile) => {
    const [x, y] = [tile % size, Math.floor(tile / size)];
    const isBank = [-1, 0, 1].some((dy) =>
      [-1, 0, 1].some((dx) => {
        const [a, b] = [x + dx, y + dy];
        return a >= 0 && b >= 0 && a < size && b < size && kinds[b * size + a] === SHUT;
      }),
    );
    return isBank ? SHUT : kind;
  });
function lookForSeaIn(t: Town, bands: number, kinds: Uint8Array): Field[] {
  const tile = roadstead(t);
  if (tile === undefined) return [];
  const { size } = t.map;
  const shut = sums(
    Uint8Array.from(kinds, (kind) => Number(kind === SHUT)),
    size,
  );
  const [nearX, nearY] = xyOf(t, tile);
  const [townX, townY] = middleOfHomes(t) ?? [size / 2, size / 2];
  for (const [across, along] of SIZES) {
    let best: { ground: Ground; cost: number } | undefined;
    for (const isAlongX of [false, true]) {
      const [wide, deep] = isAlongX ? [along, across] : [across, along];
      for (let y = 0; y + deep <= size; y++)
        for (let x = 0; x + wide <= size; x++) {
          const [midX, midY] = [x + wide / 2, y + deep / 2];
          const cost = Math.abs(midX - nearX) + Math.abs(midY - nearY) + shut(x, y, wide, deep);
          if (best && cost >= best.cost) continue;
          if (shut(x, y, wide, deep) > MOST_SHUT * wide * deep) continue;
          const ours = awayFrom(isAlongX, midX - townX, midY - townY);
          const ground: Ground = { x, y, wide, deep, ours, sea: true };
          const rows = startRows(ground, bands);
          if (rows.some((part) => shut(x + part.x, y + part.y, part.wide, part.deep))) continue;
          const [here, there] = rows.map(
            (part) => (part.y + (part.deep >> 1)) * wide + part.x + (part.wide >> 1),
          );
          const cut = { x, y, wide, deep, height: new Uint8Array(wide * deep) };
          const kind = Uint8Array.from(
            cut.height,
            (_, i) => kinds[(y + Math.floor(i / wide)) * size + x + (i % wide)],
          );
          if (isJoined({ ...cut, kind }, here, there)) best = { ground, cost };
        }
    }
    if (best) {
      const { x, y, wide, deep } = best.ground;
      return [{ ground: best.ground, kind: 'open', middle: tileAt(t, x + (wide >> 1), y + (deep >> 1)) }];
    }
  }
  return [];
}
function lookForFields(
  t: Town,
  aim: Bld | undefined,
  bands: number,
  most: number,
  /** They come from their boats, and not down the road. */
  fromBeach: boolean,
): Field[] {
  const { size, height, terrain } = t.map;
  const kinds = kindsOf(t);
  const count = (is: (tile: number) => boolean | number) =>
    sums(
      Uint8Array.from(kinds, (_, tile) => Number(is(tile))),
      size,
    );
  const shut = count((tile) => kinds[tile] >= SHUT);
  const wood = count((tile) => kinds[tile] === WOOD);
  const { fields = {} } = t.state.freePlay!;
  const rocks = new Set(hasPits(t) ? rockFieldsOf(t.map).flatMap(({ tiles }) => tiles) : []);
  const soil = count(
    (tile) =>
      terrain[tile] === TERRAIN.farmland ||
      terrain[tile] === TERRAIN.clay ||
      !!fields[tile] ||
      rocks.has(tile),
  );
  const steps = count((tile) => {
    const right = (tile + 1) % size ? tile + 1 : tile;
    const down = tile + size < height.length ? tile + size : tile;
    return Math.min(2, Math.abs(height[tile] - height[right]) + Math.abs(height[tile] - height[down]));
  });
  const way = (fromBeach && wayFromBeach(t, aim)) ||
    (aim && pathBetween(t, [t.map.gate], doorsOf(t, aim))) || [t.map.gate];
  const spots = way.filter((_, i) => i % 3 === 0).map((tile) => xyOf(t, tile));
  const [gateX, gateY] = xyOf(t, t.map.gate);
  const [townX, townY] = middleOfHomes(t) ?? [size / 2, size / 2];
  const gain = ({ each, most }: { each: number; most: number }, n: number) => each * Math.min(most, n);
  const found: Field[] = [];
  for (const [across, along] of SIZES) {
    if (found.length >= most) break;
    const list: { ground: Ground; cost: number }[] = [];
    for (const isAlongX of [false, true]) {
      const [wide, deep] = isAlongX ? [along, across] : [across, along];
      for (let y = 1; y + deep < size - 1; y++)
        for (let x = 1; x + wide < size - 1; x++) {
          const walls = shut(x, y, wide, deep);
          if (walls > MOST_SHUT * wide * deep) continue;
          const [midX, midY] = [x + wide / 2, y + deep / 2];
          const ours = awayFrom(isAlongX, midX - townX, midY - townY);
          const ground = { x, y, wide, deep, ours };
          const isReady = startRows(ground, bands).every(
            (part) =>
              !shut(x + part.x, y + part.y, part.wide, part.deep) &&
              !wood(x + part.x, y + part.y, part.wide, part.deep) &&
              !steps(x + part.x, y + part.y, part.wide, part.deep),
          );
          if (!isReady) continue;
          let near = Number.POSITIVE_INFINITY;
          // A place near the gate is a little better: the fight stays away from the homes.
          for (const [i, [a, b]] of spots.entries())
            near = Math.min(near, Math.abs(a - midX) + Math.abs(b - midY) + i / 2);
          if (near > BESIDE) continue;
          const cost =
            near +
            WORTH.soil * soil(x, y, wide, deep) -
            gain(WORTH.wood, wood(x, y, wide, deep)) -
            gain(WORTH.step, steps(x, y, wide, deep)) -
            gain(WORTH.shut, walls);
          list.push({ ground, cost });
        }
    }
    list.sort((one, other) => one.cost - other.cost);
    const canMeet = (ground: Ground) => {
      const land = landOf(t, ground);
      const [here, there] = startRows(ground, bands).map(
        (part) => (part.y + Math.floor(part.deep / 2)) * ground.wide + part.x + Math.floor(part.wide / 2),
      );
      return isJoined(land, here, there);
    };
    const fieldOf = (ground: Ground): Field => {
      const { x, y, wide, deep } = ground;
      const parts: [FieldKind, number][] = [
        ['trees', wood(x, y, wide, deep)],
        ['slope', steps(x, y, wide, deep)],
        ['narrow', shut(x, y, wide, deep)],
      ];
      const [kind, n] = parts.reduce((best, one) => (one[1] > best[1] ? one : best));
      const middle = tileAt(t, x + (wide >> 1), y + (deep >> 1));
      return { ground, kind: n >= COVERS * wide * deep ? kind : 'open', middle };
    };
    // The two sides must be able to meet. One look at the best places is enough.
    if (!found.length) {
      const first = list.slice(0, 12).find(({ ground }) => canMeet(ground));
      if (!first) continue;
      found.push(fieldOf(first.ground));
    }
    while (found.length < most) {
      const isElsewhere = ({ ground: { x, y, wide, deep } }: { ground: Ground }) =>
        found.every(
          ({ ground: o }) =>
            Math.abs(x + wide / 2 - o.x - o.wide / 2) + Math.abs(y + deep / 2 - o.y - o.deep / 2) >=
            ELSEWHERE,
        );
      const others = list.filter(isElsewhere);
      const isNew = ({ ground }: { ground: Ground }) =>
        !found.some(({ kind }) => kind === fieldOf(ground).kind);
      // At most two of one kind, or no word tells them apart.
      const isRare = ({ ground }: { ground: Ground }) =>
        found.filter(({ kind }) => kind === fieldOf(ground).kind).length < 2;
      const next = [...others.filter(isNew).slice(0, 12), ...others.filter(isRare).slice(0, 12)].find(
        ({ ground }) => canMeet(ground),
      );
      if (!next) break;
      found.push(fieldOf(next.ground));
    }
  }
  if (found.length) {
    for (const one of found) {
      const other = found.find((o) => o !== one && o.kind === one.kind);
      const away = ({ ground: { x, y, wide, deep } }: Field) =>
        Math.abs(x + wide / 2 - townX) + Math.abs(y + deep / 2 - townY);
      if (other) one.than = away(one) < away(other) ? 'near' : 'far';
    }
    return found;
  }
  // Nothing open at all. They meet before the gate, between the houses.
  const [wide, deep] = SIZES.at(-1)!;
  const clamp = (n: number, most: number) => Math.max(0, Math.min(size - most, Math.round(n)));
  const [x, y] = [clamp(gateX - wide / 2, wide), clamp(gateY - deep / 2, deep)];
  const ground = { x, y, wide, deep, ours: awayFrom(false, 0, y + deep / 2 - townY) };
  return [{ ground, kind: 'narrow', middle: tileAt(t, x + (wide >> 1), y + (deep >> 1)) }];
}
/** Our men stand between the others and the homes. */
function awayFrom(isAlongX: boolean, dx: number, dy: number): Look {
  if (isAlongX) return dx > 0 ? 3 : 1;
  return dy > 0 ? 0 : 2;
}

// ---------- at the wall ----------
/** Tiles along the wall and across it, and how much of that lies behind it. */
const AT = { along: 24, across: 18, behind: 5 };
/** Tiles from the wall to where they stand first. */
const OFF = 5;
export interface WallGround extends Ground {
  /** Where each band stands, ours and then theirs, in sixteenths, and where it looks. */
  places: { x: number; y: number; look: Look }[];
  walls: NonNullable<Fight['walls']>;
  towers: NonNullable<Fight['towers']>;
  /** Where an engine of ours stands: on the towers, the nearest one first, and then some steps behind the wall. */
  seats: { x: number; y: number; look: Look }[];
}
/** The gates are shut, and they are here: the piece of wall on their way, with ours on it. Undefined if no wall is on that way. Ask only
 * while the gates are shut. */
export function findWall(
  t: Town,
  aim: Bld | undefined,
  ours: number,
  theirs: number,
): WallGround | undefined {
  const hit = aim && meetsWall(t, aim);
  if (!hit) return undefined;
  const { size } = t.map;
  const [hitX, hitY] = xyOf(t, hit.wall);
  const [outX, outY] = [xyOf(t, hit.before)[0] - hitX, xyOf(t, hit.before)[1] - hitY];
  const look = lookTo(0, 0, outX, outY, 0);
  const [wide, deep] = outX ? [AT.across, AT.along] : [AT.along, AT.across];
  const start = (hitAt: number, out: number, long: number) => {
    const from = out > 0 ? hitAt - AT.behind : out < 0 ? hitAt + AT.behind - long + 1 : hitAt - (long >> 1);
    return Math.max(0, Math.min(size - long, from));
  };
  const ground = { x: start(hitX, outX, wide), y: start(hitY, outY, deep), wide, deep, ours: look };
  const land = landOf(t, { ...ground, walls: true });
  const middle = (i: number): [number, number] => [
    (land.x + (i % wide)) * FINE + FINE / 2,
    (land.y + Math.floor(i / wide)) * FINE + FINE / 2,
  ];
  const all = Array.from(land.kind, (_, i) => i);
  const far = (i: number, x: number, y: number) => {
    const [a, b] = middle(i);
    return Math.abs(a / FINE - x - 0.5) + Math.abs(b / FINE - y - 0.5);
  };
  /** The first ones in this order that have room between them. */
  const choose = (list: number[], many: number): number[] => {
    for (const room of [5, 4, 3, 1]) {
      const some: number[] = [];
      for (const i of list) {
        const [x, y] = middle(i);
        if (
          some.length < many &&
          some.every((o) => between({ x, y }, { x: middle(o)[0], y: middle(o)[1] }) >= room * FINE)
        )
          some.push(i);
      }
      if (some.length === many) return some;
    }
    return list.slice(0, many);
  };
  /** Which way is outside of this piece? */
  const outOf = (i: number): Look | undefined => {
    const looks = ([look, 0, 1, 2, 3] as Look[]).filter((way) => {
      const [dx, dy] = AHEAD[way];
      const [x, y] = [(i % wide) + dx, Math.floor(i / wide) + dy];
      const to = y * wide + x;
      return x >= 0 && y >= 0 && x < wide && y < deep && !land.inside![to] && land.kind[to] < SHUT;
    });
    return looks[0];
  };
  const stands = all
    .filter((i) => land.kind[i] === WALL && outOf(i) !== undefined)
    .sort((a, b) => far(a, hitX, hitY) - far(b, hitX, hitY) || a - b);
  const own = choose(stands, ours);
  const open = seenFrom(land, 1, new Set());
  const before = (xyOf(t, hit.before)[1] - land.y) * wide + xyOf(t, hit.before)[0] - land.x;
  const outside = all.filter(
    (i) => !land.inside![i] && open.kind[i] === OPEN && !!wayTo(open, ...middle(i), ...middle(before)),
  );
  // Some steps away, and further to the side when they are many.
  const theirsAt = outside
    .filter((i) =>
      stands.every(
        (o) =>
          between({ x: middle(i)[0], y: middle(i)[1] }, { x: middle(o)[0], y: middle(o)[1] }) >=
          (OFF - 1) * FINE,
      ),
    )
    .sort(
      (a, b) =>
        far(a, hitX + outX * OFF, hitY + outY * OFF) - far(b, hitX + outX * OFF, hitY + outY * OFF) || a - b,
    );
  const other = choose(theirsAt.length >= theirs ? theirsAt : outside, theirs);
  if (own.length < ours || other.length < theirs) return undefined;
  const placeOf = (i: number, way: Look) => ({ x: middle(i)[0], y: middle(i)[1], look: way });
  const walls = all.flatMap((i) => {
    const tile = (land.y + Math.floor(i / wide)) * size + land.x + (i % wide);
    const w = wallAt(t, tile);
    return w && land.kind[i] >= WALL
      ? [
          {
            tile: i,
            left: w.low ? AT_WALL.lowGate : AT_WALL.holds[w.kind],
            ...(w.kind === 'fence' && { low: true as const }),
            ...(w.kind === 'gate' && { gate: true as const }),
          },
        ]
      : [];
  });
  const towers = wallsOf(t).flatMap(({ kind, tiles, ticksLeft, broken }) => {
    const [x, y] = xyOf(t, tiles[0]);
    const isNear = x >= land.x && y >= land.y && x < land.x + wide - 1 && y < land.y + deep - 1;
    return kind === 'tower' && !ticksLeft && !broken && isNear
      ? [{ x: (x + 1) * FINE, y: (y + 1) * FINE, left: AT_WALL.silent }]
      : [];
  });
  const away = (x: number, y: number) => Math.abs(x / FINE - hitX) + Math.abs(y / FINE - hitY);
  const behind = all
    .filter((i) => land.inside![i] && land.kind[i] === OPEN && far(i, hitX, hitY) >= 3)
    .sort((a, b) => far(a, hitX, hitY) - far(b, hitX, hitY) || a - b);
  const seats = [
    ...[...towers].sort((a, b) => away(a.x, a.y) - away(b.x, b.y)).map(({ x, y }) => ({ x, y, look })),
    ...choose(behind, Math.min(4, behind.length)).map((i) => placeOf(i, look)),
  ];
  return {
    ...ground,
    places: [...own.map((i) => placeOf(i, outOf(i)!)), ...other.map((i) => placeOf(i, opposite(look)))],
    walls,
    towers,
    seats,
  };
}
