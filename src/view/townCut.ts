// A real town, cut out along its own streets, at the size of the map of Italy. It is drawn from the town itself by a view that
// has no screen, so what lives behind the title does not move. The land around it stays away: only what is built is kept, with a
// soft rim, so that the painted land goes on right behind the last wall.

import { Matrix } from 'pixi.js';
import { sidesOf } from '../data/footprint';
import { MONTH } from '../data/year';
import { today } from '../sim/calendar';
import { inside, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { Kind } from '../sim/types';
import { LEVEL, middleOf, type Point, type Rect, TILE_X, TILE_Y } from './camera';
import { type Site, townScale } from './italyShape';
import { type TownTies, tieTown, townStreets } from './italyTies';
import { closeEyeNow, newCanvas, newEye } from './snapshot';
import type { View } from './view';

/** What stands out in the land, away from the streets. It would draw a tail out of the town. */
const OUTSIDE: Kind[] = [
  'conduit',
  'aqueduct',
  'forester',
  'claypit',
  'sheep',
  'pigs',
  'farm',
  'farmhouse',
  'quarry',
  'pump',
];
/** So many of the 49 tiles around one are built where a town is dense. A village has fewer. */
const DENSE = [17, 9, 1];
/** A clump with fewer tiles is no town yet, and then the next number counts. */
const FEWEST = 14;

export interface TownCut {
  url: string;
  width: number;
  height: number;
  /** Where its middle stands on the land, and how it hangs together with it. */
  ties: TownTies;
  /** The places of the land from which smoke comes. */
  chimneys: Point[];
}

/** The tiles of the largest part of the town that hangs together. */
export function townTiles(t: Town): number[] {
  const { size } = t.map;
  const built = new Set<number>();
  for (const b of t.state.blds) {
    const { kind, x, y } = b;
    if (OUTSIDE.includes(kind)) continue;
    const [wide, deep] = sidesOf(b);
    for (let j = 0; j < deep; j++) for (let i = 0; i < wide; i++) built.add((y + j) * size + x + i);
  }
  const around = (tile: number, far: number) => {
    const [x, y] = xyOf(t, tile);
    const found: number[] = [];
    for (let j = -far; j <= far; j++)
      for (let i = -far; i <= far; i++) if (inside(t, x + i, y + j)) found.push(tile + j * size + i);
    return found;
  };
  const houses = new Set(built);
  t.state.roads.forEach((level, tile) => {
    if (level && around(tile, 2).some((one) => houses.has(one))) built.add(tile);
  });
  let best: number[] = [];
  for (const least of DENSE) {
    const left = new Set(
      [...built].filter((tile) => around(tile, 3).filter((one) => built.has(one)).length >= least),
    );
    while (left.size) {
      const [first] = left;
      left.delete(first);
      const clump = [first];
      // The list grows while we walk along it.
      for (const tile of clump) for (const next of around(tile, 2)) if (left.delete(next)) clump.push(next);
      if (clump.length > best.length) best = clump;
    }
    if (best.length >= FEWEST) return best;
  }
  return best;
}

/** Draws the town for this spot of a site. It takes a moment, so ask once for each save. */
export function cutTown(v: View, t: Town, site: Site, spot: number): TownCut | undefined {
  const clump = townTiles(t);
  if (!clump.length) return undefined;
  const isStreet = (tile: number) => t.state.roads[tile] > 0;
  const placeOf = (tile: number): Point => xyOf(t, tile) as Point;
  const houses = clump.filter((tile) => !isStreet(tile)).map(placeOf);
  const streets = [...t.state.roads.keys()].filter(isStreet).map(placeOf);
  // A street without a house beside it would end in the painted land like something torn off.
  const tiles = [...houses, ...townStreets(houses, streets)].map(([x, y]) => y * t.map.size + x);
  const eye = newEye(v);
  const spots = tiles.map((tile) => middleOf(eye, t, tile));
  const rect: Rect = {
    left: Math.min(...spots.map(([x]) => x)) - 3 * TILE_X,
    right: Math.max(...spots.map(([x]) => x)) + 3 * TILE_X,
    top: Math.min(...spots.map(([, y]) => y)) - 7 * TILE_Y,
    bottom: Math.max(...spots.map(([, y]) => y)) + 3 * TILE_Y,
  };
  const [wide, high] = [Math.ceil(rect.right - rect.left), Math.ceil(rect.bottom - rect.top)];
  eye.frame = rect;
  // Draw in April, but keep the real age for the same town in the list and on the board.
  const savedTick = t.state.tick;
  try {
    t.state.tick += ((4 - today(t).month + 12) % 12) * MONTH;
    for (const now of [0, 9000]) {
      Object.assign(eye.life, { isNew: true, townTime: t.state.tick });
      eye.draw(t, performance.now() + now, 0, 'cut');
    }
  } finally {
    t.state.tick = savedTick;
  }
  const { lines, top, ghost, signs, labels } = eye.layers;
  for (const layer of [lines, top, ghost, signs, labels]) layer.visible = false;
  const { renderer } = v.app;
  const large = newCanvas(wide, high);
  renderer.render({
    container: eye.world,
    target: large.target,
    transform: new Matrix().translate(-rect.left, -rect.top),
    clearColor: 0,
  });
  const drawn = renderer.extract.canvas(large.texture) as HTMLCanvasElement;
  const scale = townScale(site, spot, wide, high);
  const [width, height] = [Math.round(wide * scale), Math.round(high * scale)];
  // Half as large, and again, so that each point is the mean of all that lie under it.
  let from: HTMLCanvasElement = drawn;
  while (from.width > 2 * width) from = smaller(from, Math.ceil(from.width / 2), Math.ceil(from.height / 2));
  const small = smaller(from, width, height);
  const pen = small.getContext('2d')!;
  large.destroy();
  closeEyeNow(eye);
  const points = pen.getImageData(0, 0, width, height);
  const step = scale;
  const at = ([x, y]: Point): Point => [(x - rect.left) * step, (y - rect.top) * step];
  tone(points);
  cover(points, spots.map(at), step);
  pen.putImageData(points, 0, 0);
  const onMap = ([x, y]: Point): Point => {
    const [a, b] = at(middleOf(eye, t, y * t.map.size + x));
    return [a - width / 2, b - height / 2];
  };
  const ties = tieTown(site, spot, { houses, streets, onMap });
  const kept = new Set(tiles);
  const chimneys = t.state.blds
    .filter(
      ({ kind, site: isBuilding, x, y }) =>
        !isBuilding && (kind === 'kiln' || kind === 'bakery') && kept.has((y + 1) * t.map.size + x + 1),
    )
    .slice(0, 3)
    .map(({ x, y }): Point => {
      const [a, b] = onMap([x + 1, y + 1]);
      return [Math.round(ties.middle[0] + a), Math.round(ties.middle[1] + b - 6)];
    });
  return { url: small.toDataURL('image/png'), width, height, ties, chimneys };
}
function smaller(from: HTMLCanvasElement, width: number, height: number) {
  const to = Object.assign(document.createElement('canvas'), { width, height });
  const pen = to.getContext('2d', { willReadFrequently: true })!;
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(from, 0, 0, width, height);
  return to;
}
/** The colours of the painted land: a little greyer and warmer, and the edges a little sharper than the mean of nine points. */
function tone({ data, width, height }: ImageData) {
  const before = data.slice();
  const SHARP = 0.45;
  const WARM = [1.09, 1.03, 0.98];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      const sharp = [0, 1, 2].map((k) => {
        const own = before[at + k];
        const of = (i: number, j: number) =>
          i < 0 || j < 0 || i >= width || j >= height ? own : before[(j * width + i) * 4 + k];
        const mean = (of(x - 1, y) + of(x + 1, y) + of(x, y - 1) + of(x, y + 1)) / 4;
        return own + (own - mean) * SHARP;
      });
      const grey = 0.3 * sharp[0] + 0.59 * sharp[1] + 0.11 * sharp[2];
      for (let k = 0; k < 3; k++) data[at + k] = (sharp[k] * 0.82 + grey * 0.18) * WARM[k];
    }
}
/** Keeps what stands on these tiles, and lets the rest go with a soft rim. A house is higher than its ground. */
function cover({ data, width, height }: ImageData, spots: Point[], step: number) {
  let mask = new Float32Array(width * height);
  const [across, down, up] = [1.3 * TILE_X * step, 1.3 * TILE_Y * step, 1.2 * LEVEL * step];
  for (const [x, y] of spots)
    for (let j = Math.floor(y - down - up); j <= y + down; j++)
      for (let i = Math.floor(x - across); i <= x + across; i++) {
        if (i < 0 || j < 0 || i >= width || j >= height) continue;
        // The ground of the tile, and the same again above it for the walls.
        const away = j > y ? j - y : Math.max(0, y - j - up);
        if (Math.abs(i - x) / across + away / down <= 1) mask[j * width + i] = 1;
      }
  for (let n = 0; n < 2; n++) mask = soften(mask, width, height, 2);
  for (let n = 0; n < mask.length; n++) data[n * 4 + 3] *= Math.max(0, Math.min(1, (mask[n] - 0.3) * 2.4));
}
function soften(from: Float32Array, width: number, height: number, reach: number) {
  const pass = (list: Float32Array, lines: number, next: number, count: number, step: number) => {
    const to = new Float32Array(list.length);
    for (let line = 0; line < lines; line++)
      for (let n = 0; n < count; n++) {
        let sum = 0;
        for (let k = -reach; k <= reach; k++)
          if (n + k >= 0 && n + k < count) sum += list[line * next + (n + k) * step];
        to[line * next + n * step] = sum / (2 * reach + 1);
      }
    return to;
  };
  return pass(pass(from, height, width, width, 1), width, 1, height, width);
}
