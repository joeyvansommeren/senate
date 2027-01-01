// The surface of one tile: which ground it shows, and its edges. The ground itself is drawn in
// land.ts, for many tiles at once; the sprites here lie on it.

import { type Container, Graphics, type Sprite } from 'pixi.js';
import { tileHash } from '../data/hash';
import { COLOURS } from '../data/look';
import { TERRAIN } from '../data/terrain';
import { crossingAt } from '../sim/crossingLine';
import { dug } from '../sim/ditchLine';
import { inside, tileAt, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import { sprite } from './art';
import { isBank } from './banks';
import { isHidden, LEVEL, middleOf, type Point, project, TILE_X, TILE_Y } from './camera';
import { cutsOf, DRY_STEPS, dryStep } from './ditchLook';
import { drawFloor, isPathEnd } from './floors';
import { shapeOf, streetAt } from './height';
import type { LandTile, Surface } from './land';
import { isWet, moodsOf } from './moods';
import type { Scenery } from './scenery';
import type { View } from './view';
import { isCovered } from './war/cover';

const FORD_STONES = 12;

/** A sprite that takes the colour of the season. */
export interface Soft {
  sprite: Sprite;
  /** Reeds are straw in winter. */
  isReed?: boolean;
  /** Grass that lies on a rock has the colour of the land: how dry that is, 0 to 1. */
  dryness?: number;
}

/** By the number in state.roads. */
const STREETS: Surface[] = ['earth', 'earth', 'gravel', 'pave', 'dressed'];
const LAND: Partial<Record<number, Surface>> = {
  [TERRAIN.water]: 'water',
  [TERRAIN.ford]: 'water',
  [TERRAIN.sea]: 'water',
  [TERRAIN.fish]: 'water',
  [TERRAIN.clay]: 'clay',
  [TERRAIN.farmland]: 'farmland',
};
const COVERED: number[] = [TERRAIN.farmland, TERRAIN.clay];
/** Streets with stones along their edge, and in their inside corners. */
const KERBS: Partial<Record<Surface, [edge: string, corner: string]>> = {
  pave: ['kerb', 'corner'],
  dressed: ['kerb', 'corner'],
  gravel: ['gravelkerb', 'gravelcorner'],
};

/** Sides of a tile in the picture: 0 right-down, 1 left-down, 2 left-up, 3 right-up. */
export function pictureSide(v: View, k: number): Point {
  const sides: Point[] = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ];
  return sides[(k + 3 * v.turn) % 4];
}

/** A marsh that is dry is a field. In a field, grass grows along a ditch and around a trough. */
function soilOf(t: Town, tile: number) {
  // Dark open earth under two rows of men looks like something else. While they stand there, and for a season after, grass lies on it.
  if (isCovered(t, tile) && COVERED.includes(t.map.terrain[tile])) return TERRAIN.grass;
  const terrain = dryStep(t, tile) === DRY_STEPS ? TERRAIN.farmland : t.map.terrain[tile];
  return terrain === TERRAIN.farmland && dug(t, tile) ? TERRAIN.grass : terrain;
}

/** What the picture of the ground must know about one tile. */
export function landTile(v: View, t: Town, x: number, y: number): LandTile {
  const tile = tileAt(t, x, y);
  const terrain = soilOf(t, tile);
  // A street of earth goes over a ditch on bare boards. Gravel and stone go on over it.
  const isOnBoards = t.state.roads[tile] === 1 && cutsOf(t).has(tile);
  const road = isOnBoards ? 0 : t.state.roads[tile];
  const land = LAND[terrain] ?? 'grass';
  const own = road && !isWet(terrain) ? STREETS[road] : moodsOf(t).ponds[tile] ? 'pond' : land;
  // The line of the bank also crosses the grass beside the water.
  const surface = own === 'grass' && isBank(t, x, y) ? (isPondNear(t, x, y) ? 'pond' : 'water') : own;
  let closed = 0;
  let corners = 0;
  if (own !== 'grass' && !isWet(terrain)) {
    const goesOn = sameGround(t, x, y);
    const open = [0, 1, 2, 3].map((k) => goesOn(...pictureSide(v, k)));
    for (let k = 0; k < 4; k++) {
      if (!open[k]) closed |= 1 << k;
      const p = pictureSide(v, k);
      const q = pictureSide(v, (k + 1) % 4);
      if (open[k] && open[(k + 1) % 4] && !goesOn(p[0] + q[0], p[1] + q[1])) corners |= 1 << k;
    }
  }
  return { x, y, surface, closed, corners };
}

const isPondNear = (t: Town, x: number, y: number) =>
  [-1, 0, 1].some((dy) =>
    [-1, 0, 1].some((dx) => inside(t, x + dx, y + dy) && moodsOf(t).ponds[tileAt(t, x + dx, y + dy)]),
  );

/** Does the same water, field or street go on there? */
function sameGround(t: Town, x: number, y: number) {
  const tile = tileAt(t, x, y);
  const road = t.state.roads[tile];
  return (dx: number, dy: number) => {
    if (!inside(t, x + dx, y + dy)) return true;
    const other = tileAt(t, x + dx, y + dy);
    const isStreetOn = !!road && !!t.state.roads[other];
    if (isWet(t.map.terrain[tile])) return isStreetOn || isWet(t.map.terrain[other]);
    if (road) return isStreetOn && Math.abs(t.map.height[other] - t.map.height[tile]) <= 1;
    return soilOf(t, other) === soilOf(t, tile) && !t.state.roads[other];
  };
}

/** Half of the pictures that lie over the edge between two tiles. */
const [WIDER_X, WIDER_Y] = [60, 30];
/** Does a street go from the land into the ford between these two tiles? Two wide stones lie there, so that it does not
 * end at the water. */
function isBankOfFord(t: Town, ford: number, bank: number) {
  const { terrain, height } = t.map;
  return (
    !!t.state.roads[ford] &&
    !!t.state.roads[bank] &&
    terrain[ford] === TERRAIN.ford &&
    !isWet(terrain[bank]) &&
    height[bank] === height[ford]
  );
}
/** Stones that lie over the edge between two tiles. Both tiles put them there, because the ground of the later one covers
 * what the first one put. */
function putEdgeStones(v: View, t: Town, to: Container, tile: number) {
  const [x, y] = xyOf(t, tile);
  const put = (name: string, at: number) => {
    const [cx, cy] = middleOf(v, t, at);
    to.addChild(sprite(name, cx - WIDER_X, cy - WIDER_Y));
  };
  for (let k = 0; k < 4; k++) {
    const [dx, dy] = pictureSide(v, k);
    if (!inside(t, x + dx, y + dy)) continue;
    const next = tileAt(t, x + dx, y + dy);
    if (isPathEnd(t, tile, [dx, dy])) put(`threshold_${k}`, tile);
    if (isPathEnd(t, next, [-dx, -dy])) put(`threshold_${(k + 2) % 4}`, next);
    if (isBankOfFord(t, tile, next)) put(`fordbank_${k}`, tile);
    if (isBankOfFord(t, next, tile)) put(`fordbank_${(k + 2) % 4}`, next);
  }
}

/** Draws what lies flat on the ground of one tile. Cliffs, walls and stairs are in relief.ts. */
export function drawTile(v: View, t: Town, to: Container, x: number, y: number, moving: Scenery['moving']) {
  const tile = tileAt(t, x, y);
  const terrain = t.map.terrain[tile];
  const road = t.state.roads[tile];
  const [cx, cy] = middleOf(v, t, tile);
  const { surface, closed, corners } = landTile(v, t, x, y);
  if (shapeOf(t).climbs[tile]) return;

  const put = (name: string, px = cx - TILE_X, py = cy - TILE_Y) => to.addChild(sprite(name, px, py));
  // A street through the ford shows as stepping stones.
  if (road && terrain === TERRAIN.ford) put(`fordstones_${tileHash(x, y) % FORD_STONES}`);
  // A square goes on over a street, without its kerbs.
  if (drawFloor(v, t, to, tile, moving)) {
    putEdgeStones(v, t, to, tile);
    return;
  }
  const kerb = KERBS[surface];
  if (kerb && closed) put(`${kerb[0]}_${closed}`);
  for (let k = 0; kerb && k < 4; k++) if (corners & (1 << k)) put(`${kerb[1]}_${k}`);

  const cut = road && !isWet(terrain) ? cutsOf(t).get(tile) : undefined;
  if (cut) {
    // The model has its street along y, over a ditch along x. Boards, or the beams and stones that hold the street.
    const isAlongX = (cut.ways & 0b0101) > 0;
    const holds = Math.min(3, road);
    to.addChild(sprite(`fieldplanks_${holds}_0_${(v.turn + (isAlongX ? 0 : 1)) % 2}`, cx, cy));
  }
  if (hasTracks(v, t, tile) && shapeOf(t).isExact[tile]) to.addChild(cartTracks(v, t, x, y));
  putEdgeStones(v, t, to, tile);
}

/** Over a bridge the tracks lie on the deck, and not on the ground: see marks.ts. */
const hasTracks = (v: View, t: Town, tile: number) =>
  v.lens === 'busy' && !!t.busy[tile] && !!t.state.roads[tile] && !crossingAt(t, tile);

/** Half the width of a cart, as a part of a tile. */
const TRACK = 0.17;
/** On a street that climbs, everything goes in so many small parts from one side of the tile to the other. */
const ON_RAMP = 8;
/** The wheel tracks near a cliff and on a street that climbs. There the street is a part of the relief, and they come
 * after it. */
export function drawTracksOnRelief(v: View, t: Town, to: Container, x: number, y: number) {
  const tile = tileAt(t, x, y);
  if (hasTracks(v, t, tile) && !shapeOf(t).isExact[tile]) to.addChild(cartTracks(v, t, x, y));
}
/** Two wheel tracks: carts use this street. They go on into each next tile that has them. Where only men carry loads, the
 * street has the colour and no tracks. */
function cartTracks(v: View, t: Town, x: number, y: number) {
  const tile = tileAt(t, x, y);
  const shape = shapeOf(t);
  const isRelief = !shape.isExact[tile];
  const [right, left] = [pictureSide(v, 0), pictureSide(v, 1)];
  /** Tiles from the middle, right-down and left-down in the picture. */
  const place = (a: number, b: number) => {
    const [dx, dy] = [a * right[0] + b * left[0], a * right[1] + b * left[1]];
    const up = (shape.climbs[tile] ? streetAt(shape, tile, dx, dy) : shape.level[tile]) * LEVEL;
    return { x: x + 0.5 + dx, y: y + 0.5 + dy, up };
  };
  const at = (a: number, b: number): Point => {
    const p = place(a, b);
    return project(v, t, p.x, p.y, p.up);
  };
  /** A street that falls away from us hides itself. */
  const isSeen = (a: number, b: number) => {
    const p = place(a, b);
    return !isRelief || !isHidden(v, t, p.x, p.y, p.up);
  };
  const parts = shape.climbs[tile] ? ON_RAMP : 1;
  const g = new Graphics();
  if (isSeen(0, 0)) {
    const corners: Point[] = [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ];
    const ring = corners.flatMap(([a, b], k) => {
      const [c, d] = corners[(k + 1) % 4];
      return Array.from({ length: parts }, (_, i) =>
        at(a + ((c - a) * i) / parts, b + ((d - b) * i) / parts),
      );
    });
    g.poly(ring.flat()).fill({ color: COLOURS.cartStreet, alpha: 0.3 });
  }
  const { wheels } = v.ground;
  if (!wheels?.[tile]) return g;
  const ways = [0, 1, 2, 3].map((k) => {
    const [dx, dy] = pictureSide(v, k);
    return inside(t, x + dx, y + dy) && !!wheels[tileAt(t, x + dx, y + dy)];
  });
  // Sides 0 and 2 lie on one line, 1 and 3 on the other.
  ways.forEach((goesOn, k) => {
    if (!goesOn) return;
    const way = k < 2 ? 1 : -1;
    for (const side of [-TRACK, TRACK]) {
      const [from, to] = [-TRACK * way, 0.5 * way];
      const along = (part: number): Point => {
        const far = from + (to - from) * part;
        return k % 2 ? [side, far] : [far, side];
      };
      for (let i = 0; i < parts; i++)
        if (isSeen(...along((i + 0.5) / parts)))
          g.moveTo(...at(...along(i / parts))).lineTo(...at(...along((i + 1) / parts)));
    }
  });
  return g.stroke({ width: 3, color: COLOURS.cartStreet, cap: 'butt' });
}
