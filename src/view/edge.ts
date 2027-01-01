// The edge of the map. The land goes softly into the paper, as in a drawing that nobody finished.
import { ImageSource, Mesh, MeshGeometry, State, Texture } from 'pixi.js';
import { COLOURS } from '../data/look';
import { bump, waves } from '../data/maps/shape';
import { inside, tileAt, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import { depthOf, LEVEL, project } from './camera';
import { pointAt, shapeOf } from './height';
import { pictureSide } from './tiles';
import type { View } from './view';

/** So many tiles, more or less, until the land has its full colour. */
const WIDTH = 4;
/** The paper goes on so many tiles outside the map, over the last pixels of the grass. */
const BEYOND = 0.16;
/** The first row that has its full colour everywhere, and one more. */
const REACH = 7;
const WAVES = { size: 6, seed: 21, much: 0.45 };
/** An uneven tile is laid out in so many pieces along each side. */
const PIECES = 6;
/** A ridge is round, and the paper has straight pieces. So many pixels of the ridge can look over it. */
const HEM = 4;
/** At the gate the paper ends sooner, so that the street does not begin in a cloud. */
const GATE = { width: 5, tiles: 1.2 };

/** How much of the land you see at a corner of a tile: 0 at the edge, 1 where the map is whole. */
function seenAt(t: Town, x: number, y: number) {
  const { size, gate } = t.map;
  const far = Math.max(0, Math.min(x, y, size - x, size - y));
  const wide = WIDTH * (1 + WAVES.much * waves(x, y, WAVES.size, WAVES.seed));
  const [gateX, gateY] = xyOf(t, gate);
  const nearGate = bump(Math.hypot(x - gateX, y - gateY - 0.5), 0, GATE.width);
  return Math.min(1, far / (wide + (GATE.tiles - wide) * nearGate));
}
const soft = (n: number) => n * n * (3 - 2 * n);
/** The same for a thing that stands on this tile. */
export const seenOn = (t: Town, x: number, y: number) => soft(seenAt(t, x + 0.5, y + 0.5));

let paper: Texture | undefined;
/** From paper to clear. */
function paperTexture() {
  if (paper) return paper;
  const steps = 128;
  const canvas = document.createElement('canvas');
  canvas.width = steps;
  canvas.height = 1;
  const pen = canvas.getContext('2d')!;
  const colour = [16, 8, 0].map((shift) => (COLOURS.background >> shift) & 255).join();
  for (let i = 0; i < steps; i++) {
    pen.fillStyle = `rgba(${colour},${1 - soft(i / (steps - 1))})`;
    pen.fillRect(i, 0, 1, 1);
  }
  paper = new Texture({ source: new ImageSource({ resource: canvas, scaleMode: 'linear' }) });
  return paper;
}

/** The paper over those of these tiles that lie near the edge of the map, or nothing. It follows the hills and their
 * walls. */
export function edgeOf(v: View, t: Town, all: { x: number; y: number }[]) {
  const { size } = t.map;
  const near = all.filter(({ x, y }) => Math.min(x, y, size - 1 - x, size - 1 - y) < REACH);
  if (!near.length) return undefined;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const shape = shapeOf(t);
  // With the hills that a great work has cut away.
  const { level: height } = shape;
  /** A place on the map and its height in pixels. */
  type Corner = [x: number, y: number, up: number];
  /** The parts outside the map beside uneven tiles. */
  const rims: Corner[][] = [];
  const add = (corners: Corner[]) => {
    const first = positions.length / 2;
    for (const [x, y, up] of corners) {
      positions.push(...project(v, t, x, y, up));
      // Half a pixel inside the texture, so that its ends do not mix.
      uvs.push(0.004 + seenAt(t, x, y) * 0.992, 0.5);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  /** A point on the side of a tile still belongs to this tile and not to the next one. */
  const inTile = (n: number, from: number) => Math.min(from + 1 - 1e-4, Math.max(from + 1e-4, n));
  /** A tile with a slope or a cliff is laid out in small pieces, from front to back. */
  const order = Array.from({ length: PIECES * PIECES }, (_, n) => [n % PIECES, Math.floor(n / PIECES)]);
  order.sort(([i, j], [p, q]) => depthOf(v, t, p, q) - depthOf(v, t, i, j));
  const addUneven = (x: number, y: number, more = 0) => {
    const points: Corner[] = [];
    for (let j = 0; j <= PIECES; j++)
      for (let i = 0; i <= PIECES; i++) {
        const [px, py] = [x + i / PIECES, y + j / PIECES];
        points.push([px, py, pointAt(shape, inTile(px, x), inTile(py, y)) + more]);
      }
    for (const [i, j] of order) {
      const at = j * (PIECES + 1) + i;
      add([points[at], points[at + 1], points[at + PIECES + 2], points[at + PIECES + 1]]);
    }
  };
  // From front to back. High ground hides a part of the low ground behind it, and there the paper may lie only
  // once: the depth test below lets each pixel take the first paper that comes, which may also be a clear one.
  near.sort((p, q) => depthOf(v, t, q.x, q.y) - depthOf(v, t, p.x, p.y));
  for (const { x, y } of near) {
    const tile = tileAt(t, x, y);
    const corners: [number, number][] = [
      [x, y],
      [x + 1, y],
      [x + 1, y + 1],
      [x, y + 1],
    ];
    const isFlat = !shape.isUneven[tile];
    const up = height[tile] * LEVEL;
    /** The real height at a point on the side of this tile. */
    const upAt = ([cx, cy]: [number, number]) => (isFlat ? up : pointAt(shape, inTile(cx, x), inTile(cy, y)));
    for (const k of [0, 1, 2, 3]) {
      const [dx, dy] = pictureSide(v, k);
      const [a, b] = corners.filter(([cx, cy]) =>
        dx ? cx === x + (dx > 0 ? 1 : 0) : cy === y + (dy > 0 ? 1 : 0),
      );
      const [nextX, nextY] = [x + dx, y + dy];
      const isInside = inside(t, nextX, nextY);
      const next = isInside ? tileAt(t, nextX, nextY) : -1;
      const isNextFlat = !isInside || !shape.isUneven[next];
      // The side of an uneven tile is a line with as many pieces as the tile. A straight one would leave holes beside it.
      const parts = isFlat && isNextFlat ? 1 : PIECES;
      const between = (part: number): [number, number] => [
        a[0] + ((b[0] - a[0]) * part) / parts,
        a[1] + ((b[1] - a[1]) * part) / parts,
      ];
      const out = ([cx, cy]: [number, number]): [number, number] => [cx + dx * BEYOND, cy + dy * BEYOND];
      /** The height of the next tile at a point on this side. */
      const nextAt = ([cx, cy]: [number, number]) =>
        isNextFlat ? height[next] * LEVEL : pointAt(shape, inTile(cx, nextX), inTile(cy, nextY));
      for (let n = 0; n < parts; n++) {
        const [p, q] = [between(n), between(n + 1)];
        // Outside the map the paper goes on, over the last pixels of the grass.
        if (!isInside) {
          const rim: Corner[] = [
            [...p, upAt(p)],
            [...q, upAt(q)],
            [...out(q), upAt(q)],
            [...out(p), upAt(p)],
          ];
          add(rim);
          if (!isFlat) rims.push(rim);
          // In front it also hangs down outside the map, before the foot of a step in the land.
          if (k < 2)
            rims.push([
              [...out(p), upAt(p)],
              [...out(q), upAt(q)],
              [...out(q), upAt(q) - 2 * LEVEL],
              [...out(p), upAt(p) - 2 * LEVEL],
            ]);
        }
        // Only the two sides in front have a wall that you can see.
        else if (k < 2 && (nextAt(p) < upAt(p) || nextAt(q) < upAt(q)))
          add([
            [...p, upAt(p)],
            [...q, upAt(q)],
            [...q, nextAt(q)],
            [...p, nextAt(p)],
          ]);
      }
    }
    if (!isFlat) {
      addUneven(x, y);
      continue;
    }
    // The tile is cut in two along the line to the corner of the map, where two edges meet.
    const isOther = x < size / 2 !== y < size / 2;
    add((isOther ? [1, 2, 3, 0] : [0, 1, 2, 3]).map((i): Corner => [...corners[i], up]));
  }
  // The same once more, a little higher. It comes last, so it lies only where nothing lies yet: over the edge of a ridge.
  for (const { x, y } of near) if (shape.isUneven[tileAt(t, x, y)]) addUneven(x, y, HEM);
  for (const corners of rims) add(corners.map(([x, y, up]): Corner => [x, y, up + HEM]));
  const geometry = new MeshGeometry({
    positions: new Float32Array(positions),
    uvs: new Float32Array(uvs),
    indices: new Uint32Array(indices),
  });
  const state = State.for2d();
  state.depthTest = true;
  state.depthMask = true;
  const mesh = new Mesh({ geometry, texture: paperTexture(), state });
  mesh.on('destroyed', () => geometry.destroy(true));
  return mesh;
}
