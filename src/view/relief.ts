// Cliffs, walls, stairs, falls and mountains: everything between two levels of the ground. The flat ground is drawn in
// land.ts; this picture lies over it and is empty where the ground is flat. It is worked out only once for each block:
// column by column, from the front to the back, so that near ground hides what lies behind it. Like the ground it holds
// numbers and no colours, so the seasons need no new picture.
import {
  BufferImageSource,
  type Container,
  Geometry,
  GlProgram,
  Mesh,
  Shader,
  type TextureSource,
  type WebGLRenderer,
} from 'pixi.js';
import { tileHash } from '../data/hash';
import { neighbours } from '../sim/ground';
import type { Town } from '../sim/town';
import { fromBank } from './banks';
import { LEVEL, TILE_X, TILE_Y, turned } from './camera';
import { type Cut, cutNumber, cutsOf, cutThrough, LINES, STREAM } from './ditchLook';
import { groundNoise, inPatch, PATCH } from './groundNoise';
import { CHANNEL, fillTile, type Heights, HOLD, halfAt, PIT_KIND, type Shape, shapeOf } from './height';
import { type LandTile, landLook, lightOf, MOST_GRASS, PATTERNS, SURFACE, toMap } from './land';
import { isWet, type Moods, moodsOf } from './moods';
import { floorNumber, PAINT, PIT_ROCK, PIT_ROWS, POND, plateNumber, pondNumber, wallNumber } from './pitRock';
import { deepOf, floorAt, PIT_PART } from './pitShape';
import { FACE_HIGH, FACE_WIDE } from './rockSizes';
import { facesOf } from './rocks';
import { GROUND_SNOW, snowUniforms } from './snow';
import { trodRow } from './theatreGround';
import { landTile } from './tiles';
import type { View } from './view';

// Rows of colours, see GROUND_COLOURS in look.ts.
const STREETS = 7;
const WATER = 15;
const CLIFF = 18;
const WALL = 19;
const PEAK = 20;
const SNOW = 21;
const SHADE = 22;
/** This one is no row: the program looks up which grass grows there. */
const GRASS = 23;
/** From here on it is a row of colours with its own pattern: a street, clay or a field. The number is then the height of
 * the ground, because the pattern lies on the ground. */
const PATTERN = 32;
/** The same on ground that is 256 pixels high or more. */
const HIGHER = 16;
/** How much darker or lighter the grass is: the steps of a number that the pixel holds, and two that mean something else. */
const SHIFT_FROM = 3.5;
const SHIFT_STEP = 0.35;
const SHIFT_MOST = 13;
/** Exactly as it is on flat ground, and the light tip of a blade. */
const EVEN = 14;
const BLADE = 15;

/** How strong the shade of a cliff is on flat ground, 0 to 255. The same as the shade of a building. */
const SHADE_THICK = 84;
/** One step of the shade. */
const SHADE_STEP = 17;
const SHADE_LIGHT = 0.72;

/** A place in the picture: tiles from a0 to a1 and b0 to b1, already turned. The last ones are not included. */
export interface Part {
  a0: number;
  b0: number;
  a1: number;
  b1: number;
}
/** Where the pixels of one band lie: first and last column, first and last row. */
type Box = [left: number, right: number, top: number, bottom: number];
export interface ReliefPicture {
  /** Row, number, light and thickness of each pixel. The thickness also tells the band, see put(). */
  pixels: Uint8Array;
  left: number;
  top: number;
  width: number;
  height: number;
  /** Where each band lies in the picture. Band 0 is all that hides nothing. */
  bands: (Box | undefined)[];
}

// ---------- the ground under the picture ----------
/** The heights of a part of the picture, one for each pixel of the ground. */
interface Grid extends Heights {
  left: number;
  top: number;
  width: number;
  rows: number;
  /** The number of the tile in the lists of Relief, or -1. */
  tile: Int16Array;
  /** The height that the sun just misses. */
  shade: Float32Array;
  /** 1 for each column in which there is something to draw. */
  busy: Uint8Array;
}
/** One set of lists for all blocks. Only one block is worked out at a time. */
let store: Pick<Grid, 'tile' | 'up' | 'rock' | 'kind' | 'base' | 'shade'> | undefined;
function emptyGrid(left: number, top: number, width: number, rows: number): Grid {
  const count = width * rows;
  if (!store || store.up.length < count)
    store = {
      tile: new Int16Array(count),
      up: new Float32Array(count),
      rock: new Float32Array(count),
      kind: new Uint8Array(count),
      base: new Uint8Array(count),
      shade: new Float32Array(count),
    };
  store.tile.fill(-1, 0, count);
  store.up.fill(NOTHING, 0, count);
  store.shade.fill(NOTHING, 0, count);
  return { left, top, width, rows, ...store, busy: new Uint8Array(width) };
}
/** The height where there is no ground at all. */
const NOTHING = -1e4;
/** Pixels that the light sinks over one step of the shade: two to the left and one down. The sun stands left in front. */
const SUN_SINKS = 2.62;
/** The same over one tile. */
const SUN_SINKS_TILE = SUN_SINKS * TILE_Y;
/** Nothing throws a shade or a dark line farther than so many tiles, not even a mountain. */
const MOST_REACH = 11;
/** The dark line behind an edge is at most so many pixels wide. */
const LINE = 16;

/** Here each picture is drawn before it is cut out. It is empty between two pictures. */
let canvas = new Uint8Array();
/** True while a picture is being drawn, and also after one that nobody finished. */
let isUsed = false;

/** From this number of thickness on a pixel hides everything. Below it is shade, in so many steps. */
const SOLID = 200;
const SHADE_STEPS = 8;
/** More bands do not fit into the numbers of one picture. */
export const MOST_BANDS = 23;

export class Relief {
  private grid!: Grid;
  private shape: Shape;
  private moods: Moods;
  private map: number[];
  private faces = facesOf();
  /** All tiles that matter for this block, and for each: its place in the turned map. */
  private tiles: number[] = [];
  private places: [a: number, b: number][] = [];
  /** 1 for tiles that are drawn here, and 1 for those that are flat and in the sun. */
  private isOwn = new Uint8Array();
  private isPlain = new Uint8Array();
  private bands = new Uint8Array();

  constructor(
    private v: View,
    private t: Town,
    private part: Part,
    /** Another shape than the one of now, for a building that is only in the hand. */
    shape = shapeOf(t),
  ) {
    this.shape = shape;
    this.moods = moodsOf(t);
    this.cuts = cutsOf(t);
    this.map = toMap(t.map.size, v.turn);
  }

  private tileAt(a: number, b: number) {
    const { size } = this.t.map;
    if (a < 0 || b < 0 || a >= size || b >= size) return -1;
    const [xa, xb, x1, ya, yb, y1] = this.map;
    const x = xa * (a + 0.5) + xb * (b + 0.5) + x1;
    const y = ya * (a + 0.5) + yb * (b + 0.5) + y1;
    return Math.floor(y) * size + Math.floor(x);
  }

  /** Finds the tiles of this block that are uneven, or on which higher ground throws a shade or a dark line, and the
   * tiles around them that decide about that. False when the whole block is flat and in the sun. */
  choose(): boolean {
    const { a0, a1, b0, b1 } = this.part;
    const { level, isUneven, mountain } = this.shape;
    // The tops of this block and of all that lies before it, once.
    const wide = a1 - a0 + MOST_REACH + 1;
    const deep = b1 - b0 + MOST_REACH + 1;
    const ids = new Int32Array(wide * deep).fill(-1);
    const tops = new Float32Array(wide * deep);
    let highest = 0;
    for (let j = 0; j < deep; j++)
      for (let i = 0; i < wide; i++) {
        const tile = this.tileAt(a0 + i, b0 + j);
        ids[j * wide + i] = tile;
        if (tile < 0) continue;
        tops[j * wide + i] = level[tile] * LEVEL + (mountain?.tops[tile] ?? 0) + this.bank(tile);
        highest = Math.max(highest, tops[j * wide + i]);
      }
    /** 1 = its heights are needed, 2 = it is drawn. */
    const wanted = new Uint8Array(wide * deep);
    let isAny = false;
    for (let j = 0; j < b1 - b0; j++)
      for (let i = 0; i < a1 - a0; i++) {
        const at = j * wide + i;
        const tile = ids[at];
        if (tile < 0) continue;
        const isRough = !!isUneven[tile];
        // The foot of an uneven tile lies as low as the lowest tile beside it.
        const low =
          (isRough ? level[tile] - this.beside(tile)[0] : level[tile]) * LEVEL - deepOf(this.shape.pit, tile);
        let isTouched = isRough;
        const need = (p: number, q: number) => {
          if (p >= wide || q >= deep || ids[q * wide + p] < 0) return;
          wanted[q * wide + p] ||= 1;
        };
        // Straight before it to the left stands what takes its sun.
        for (let k = 1; k <= MOST_REACH && highest - low > (k - 1) * SUN_SINKS_TILE; k++) {
          const top = j + k < deep ? tops[(j + k) * wide + i] : 0;
          if (top - low <= (k - 1) * SUN_SINKS_TILE) continue;
          isTouched = true;
          need(i, j + k);
        }
        // Straight before it in the picture stands what hides it, and throws a dark line on what it does not hide.
        for (let k = 1; k <= 2 * MOST_REACH && highest - low > (k - 1) * TILE_Y - LINE; k++) {
          const both = k >> 1;
          for (const [p, q] of k % 2
            ? [
                [i + both + 1, j + both],
                [i + both, j + both + 1],
              ]
            : [[i + both, j + both]]) {
            const top = p < wide && q < deep ? tops[q * wide + p] : 0;
            if (top <= low || top - low <= (k - 1) * TILE_Y - LINE) continue;
            isTouched = true;
            need(p, q);
          }
        }
        if (!isTouched) continue;
        isAny = true;
        wanted[at] = 2;
        // The next tiles tell how far the ground falls at its sides.
        need(i + 1, j);
        need(i, j + 1);
        need(i + 1, j + 1);
      }
    if (!isAny) return false;
    wanted.forEach((much, at) => {
      if (!much) return;
      this.tiles.push(ids[at]);
      this.places.push([a0 + (at % wide), b0 + Math.floor(at / wide)]);
    });
    this.isOwn = Uint8Array.from(
      wanted.filter((much) => much > 0),
      (much) => (much === 2 ? 1 : 0),
    );
    return true;
  }
  /** A theatre on flat land has a bank of earth. */
  private bank(tile: number) {
    return this.shape.theatre?.get(tile)?.isBank ? LEVEL : 0;
  }
  /** Levels from a tile down to the lowest one beside it, and up to the highest one. */
  private beside(tile: number): [down: number, up: number] {
    const { size } = this.t.map;
    const { level } = this.shape;
    let [low, high] = [level[tile], level[tile]];
    for (const step of [-1, 1, -size, size, -size - 1, -size + 1, size - 1, size + 1]) {
      const next = level[tile + step];
      if (next < low) low = next;
      if (next > high) high = next;
    }
    return [level[tile] - low, high - level[tile]];
  }

  /** Works out the heights, before anything can be painted. This and paint() stop after each small part, so that a block
   * can get ready over several pictures. */
  *measure(): Generator<void, void> {
    const { shape, tiles, places, map } = this;
    let [left, right, top, bottom] = [1e9, -1e9, 1e9, -1e9];
    for (const [a, b] of places) {
      left = Math.min(left, (a - b - 1) * TILE_X);
      right = Math.max(right, (a - b + 1) * TILE_X);
      top = Math.min(top, (a + b) * TILE_Y);
      bottom = Math.max(bottom, (a + b + 2) * TILE_Y);
    }
    // Two columns on the left for the light, and one row below for the fall.
    const grid = emptyGrid(left - 2, top, right - left + 4, bottom - top + 1);
    this.grid = grid;
    const { width, rows, busy, up, shade } = grid;
    this.isPlain = new Uint8Array(tiles.length);
    let first = width;
    for (let n = 0; n < tiles.length; n++) {
      const tile = tiles[n];
      const [a, b] = places[n];
      const at = ((a + b) * TILE_Y - grid.top) * width + (a - b) * TILE_X - grid.left;
      for (let j = 0; j < 2 * TILE_Y; j++)
        grid.tile.fill(n, at + j * width - halfAt(j), at + j * width + halfAt(j));
      fillTile(shape, tile, a, b, at, width, map, grid);
      const x0 = (a - b) * TILE_X - grid.left;
      if (shape.isUneven[tile]) busy.fill(1, x0 - TILE_X, x0 + TILE_X);
      else this.isPlain[n] = 1;
      first = Math.min(first, x0 - TILE_X);
      if (n % 6 === 5) yield;
    }
    first = Math.max(2, first);
    for (let r = rows - 2; r >= 0; r--) {
      const row = r * width;
      const before = row + width - 2;
      for (let c = first; c < width - 1; c++) {
        const high = up[before + c];
        const sun = Math.max(high, shade[before + c]) - SUN_SINKS;
        shade[row + c] = sun;
        const here = up[row + c];
        if (sun > here + 1.5 && here > NOTHING) {
          busy[c] = 1;
          this.isPlain[grid.tile[row + c]] = 0;
        }
      }
      if (r % 60 === 0) yield;
    }
  }

  /** The picture of all these tiles. "bandOf" gives the band of each tile that hides something, from 1 on. */
  *paint(bandOf: ReadonlyMap<number, number>): Generator<void, ReliefPicture | undefined> {
    const { grid, shape, tiles, places, isOwn, isPlain } = this;
    const { width, rows, up, tile, shade } = grid;
    const { level, mountain } = shape;
    this.bands = Uint8Array.from(tiles, (one) => Math.min(MOST_BANDS, bandOf.get(one) ?? 0));
    // The foot of a cliff stands on the low tile, and can be nearly as high as the tile beside it.
    const highest = tiles.reduce(
      (most, one) =>
        Math.max(
          most,
          (level[one] + this.beside(one)[1]) * LEVEL + (mountain?.tops[one] ?? 0) + this.bank(one),
        ),
      0,
    );
    const above = Math.ceil(highest) + 8;
    const high = rows + above;
    if (canvas.length < width * high * 4) canvas = new Uint8Array(width * high * 4);
    else if (isUsed) canvas.fill(0);
    isUsed = true;
    this.pixels = canvas;
    this.above = above;
    this.boxes = [];
    // A band also needs its flat ground, so that it hides what stands behind it.
    const isWhole = Uint8Array.from(tiles, (one, n) => (isOwn[n] && !shape.isExact[one] ? 1 : 0));
    for (let c = 0; c < width; c++) {
      if (!grid.busy[c]) continue;
      if (c % 24 === 0) yield;
      // The floor of a pit can lie below the last row.
      let top = rows;
      // The ground that we saw last, coming from the front, and the far edge of high ground that we passed.
      let before = -1;
      this.edge = 1e9;
      for (let r = rows - 2; r >= 0; r--) {
        const at = r * width + c;
        const n = tile[at];
        if (n < 0) continue;
        const y0 = Math.round(r - up[at]);
        if (y0 >= top) continue;
        const isMine = isOwn[n];
        this.band = this.bands[n];
        if (before >= 0 && up[before] - up[at] > 9) {
          this.edge = top;
          this.edgeHigh = up[before] - up[at];
          const near = tile[before];
          if (isOwn[near]) {
            this.band = this.bands[near];
            top -= this.rim(c, top, before);
            this.band = this.bands[n];
          }
        }
        before = at;
        if (isPlain[n] && this.edge - y0 > LINE) {
          // Flat ground in the sun: on to the far side of its tile.
          const [a, b] = places[n];
          const aside = c + grid.left - (a - b) * TILE_X;
          const far = (a + b) * TILE_Y - grid.top + (aside < 0 ? -aside >> 1 : (aside + 1) >> 1);
          top = Math.min(top, y0 - (r - far));
          r = far;
          before = far * width + c;
          continue;
        }
        const below = at + width;
        const y1 = Math.min(
          top,
          up[below] === NOTHING ? y0 + 1 : Math.max(y0 + 1, Math.round(r + 1 - up[below])),
        );
        const isEven =
          isWhole[n] &&
          !grid.kind[at] &&
          !grid.rock[at] &&
          !shape.pit?.field[tiles[n]] &&
          y1 === y0 + 1 &&
          shade[at] <= up[at] + 1.5 &&
          this.edge - y0 > LINE &&
          !this.landAt(n) &&
          // A ditch lies in the grass and is no ground of its own.
          !this.cuts.has(tiles[n]);
        if (y0 < top) {
          if (isEven) this.grass(c, y0, grid.base[at], EVEN, lightOf(grid.base[at]));
          else if (isMine) this.column(c, r, at, y0, y1);
          top = y0;
        }
      }
    }
    return this.cutOut(width, above);
  }
  /** Takes out the part that was drawn, and leaves the canvas empty for the next picture. */
  private cutOut(width: number, above: number): ReliefPicture | undefined {
    const { grid, boxes } = this;
    isUsed = false;
    const all = boxes.filter((box) => box !== undefined);
    if (!all.length) return undefined;
    const x0 = Math.min(...all.map((box) => box[0]));
    const x1 = Math.max(...all.map((box) => box[1]));
    const y0 = Math.min(...all.map((box) => box[2]));
    const y1 = Math.max(...all.map((box) => box[3]));
    const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
    const small = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      const start = ((y + y0) * width + x0) * 4;
      small.set(canvas.subarray(start, start + w * 4), y * w * 4);
      canvas.fill(0, start, start + w * 4);
    }
    const bands = Array.from(boxes, (box): Box | undefined =>
      box ? [box[0] - x0, box[1] - x0 + 1, box[2] - y0, box[3] - y0 + 1] : undefined,
    );
    return { pixels: small, left: grid.left + x0, top: grid.top - above + y0, width: w, height: h, bands };
  }
  /** Where each band was drawn on the canvas. */
  private boxes: (Box | undefined)[] = [];
  /** The band of the pixel that is drawn now. */
  private band = 0;
  private pixels = new Uint8Array();
  private above = 0;
  /** The far edge of the high ground in front of the pixel that is drawn now, and how high it stands above it. */
  private edge = 1e9;
  private edgeHigh = 0;

  /** The far edge of high ground, where it falls away from us: a light rim, with grass or the top of a wall. Gives the
   * pixels that stand above the edge. */
  private rim(c: number, y: number, at: number) {
    const { grid, shape } = this;
    const tile = this.tiles[grid.tile[at]];
    // Only where the top itself ends, and not where one part of a cliff stands before another.
    const pit = shape.pit;
    if (pit && grid.kind[at] > PIT_KIND) {
      // The edge of a ledge is worn and catches the light, here and there.
      if (chanceAt((c + grid.left) >> 2, tile) > 0.3)
        this.put(c, y, PIT_ROCK + pit.rock[tile], 8, lightOf(shape.level[tile]));
      return 0;
    }
    const isTop = grid.up[at] > (grid.base[at] + (grid.kind[at] & 15)) * LEVEL - 6;
    if (grid.rock[at] > 3 || !(isTop || shape.hold[tile])) return 0;
    const x = c + grid.left;
    const light = lightOf(shape.level[tile]);
    if (shape.hold[tile] > HOLD.rubble && !(grid.kind[at] >> 4)) {
      this.put(c, y - 2, WALL, 7, light);
      this.put(c, y - 1, WALL, 5, light);
      this.put(c, y, WALL, 3, light);
      return 2;
    }
    if (grid.kind[at] >> 4) return 0;
    const blade = chanceAt(x, 7) * 0.5 + chanceAt(x >> 2, 8) * 0.5;
    const high = Math.floor(blade * 4.4);
    for (let i = 0; i <= high; i++) this.grass(c, y - i, shape.level[tile], BLADE, light * 1.04);
    if (chanceAt(x >> 3, 9) > 0.6) this.put(c, y + 1, CLIFF, 6, light);
    return high;
  }
  /** Ground close behind such an edge lies in its shade: 1 = not at all. */
  private behind(y: number) {
    const far = this.edge - y;
    const wide = Math.min(LINE, 4 + this.edgeHigh * 0.2);
    return far > wide ? 1 : 0.62 + (0.38 * far) / wide;
  }

  /** One pixel. "number" is 0 to 15, and more only for grass and falling water. */
  private put(c: number, y: number, row: number, number: number, light: number) {
    this.write(c, y, row, number, light, 255 - this.band);
  }
  /** Shade on ground that land.ts draws. */
  private dim(c: number, y: number, thick: number) {
    const step = Math.min(SHADE_STEPS - 1, Math.round(thick / SHADE_STEP));
    this.write(c, y, SHADE, 0, 1, this.band * SHADE_STEPS + step + 1);
  }
  private write(c: number, y: number, row: number, number: number, light: number, thick: number) {
    const down = y + this.above;
    const at = (down * this.grid.width + c) * 4;
    const { pixels, boxes, band } = this;
    const box = boxes[band];
    if (!box) boxes[band] = [c, c, down, down];
    else {
      if (c < box[0]) box[0] = c;
      if (c > box[1]) box[1] = c;
      if (down < box[2]) box[2] = down;
      if (down > box[3]) box[3] = down;
    }
    pixels[at] = row;
    pixels[at + 1] = number;
    pixels[at + 2] = light > 1.27 ? 255 : light * 200;
    pixels[at + 3] = thick;
  }
  /** Grass. The program on the graphics card finds out which kind grows there and gives it its colour, so nothing here
   * changes with the season or when people wear the grass down. */
  private grass(c: number, y: number, level: number, shift: number, light: number) {
    this.write(c, y, GRASS, (level << 4) | shift, light, 255 - this.band);
  }

  /** A street, clay or a field: the program looks up its pattern, which lies on the ground. */
  private pattern(c: number, y: number, row: number, z: number, light: number) {
    this.put(c, y, PATTERN + row + (z > 255 ? HIGHER : 0), z & 255, light);
  }

  private darken(c: number, y: number, much: number) {
    if (much < 1) this.pixels[((y + this.above) * this.grid.width + c) * 4 + 2] *= much;
  }

  /** The street, clay, field or water on a tile, or nothing for grass. */
  private landAt(n: number) {
    let land = this.lands[n];
    if (land === undefined) {
      const { size } = this.t.map;
      const tile = this.tiles[n];
      const found = landTile(this.v, this.t, tile % size, Math.floor(tile / size));
      const kind = SURFACE[found.surface];
      // Good soil has no furrows where farmhouses sow, see uLoam in land.ts. On a slope it is grass.
      const isLoam = kind === SURFACE.farmland && this.t.rules.fields;
      land =
        (kind > 0 && kind < 6 && !isLoam) || kind === SURFACE.dressed || this.shape.isShore[tile]
          ? found
          : null;
      this.lands[n] = land;
    }
    return land;
  }
  private lands: (LandTile | null)[] = [];
  private cuts: Map<number, Cut>;

  /** Draws the pixels y0 to y1 of one column: the point of the ground at "at", and the fall below it. */
  private column(c: number, r: number, at: number, y0: number, y1: number) {
    const { grid, shape } = this;
    const { width, up, shade, kind, rock } = grid;
    const n = grid.tile[at];
    const here = this.tiles[n];
    const high = up[at];
    const below = at + width;
    const fall = up[below] === NOTHING ? 0 : high - up[below];
    if (shape.pit?.field[here]) {
      this.pit(c, r, at, y0, y1);
      return;
    }
    const drop = kind[at] & 15;
    const isRamp = kind[at] > 15;
    // A corner of a water tile may be a part of the cliff above it.
    const isInLand = shape.isExact[here] && Math.abs(high - shape.level[here] * LEVEL) < 1.5;
    const isFlat = (!drop || !!shape.hold[here]) && !isRamp && !rock[at] && fall < 1.5;
    if (isFlat) {
      const isDark = shade[at] > high + 1.5;
      // A step of one pixel between two such places is no step: a floor that lies on them must stay whole.
      const low = up[below] === NOTHING ? -1 : this.tiles[grid.tile[below]];
      const goesOn = isInLand && low >= 0 && shape.isExact[low] && shape.level[low] === shape.level[here];
      for (let y = y0; y < y1; y++) {
        if (y > y0 && goesOn) continue;
        const behind = this.behind(y);
        // land.ts draws the pixel of the ground itself. A small step below it is still open.
        if (y === y0 && isInLand) {
          const thick = Math.max(isDark ? SHADE_THICK : 0, (1 - behind) * 330);
          if (thick >= 6) this.dim(c, y, thick);
        } else {
          this.ground(c, r, y, high, at, isDark, 0);
          this.darken(c, y, behind);
        }
      }
      return;
    }

    // Which way does the ground look? The light comes from the left in front, and from above.
    const across = (safe(up, at + 1, high) - safe(up, at - 1, high)) / 2;
    const down = (safe(up, below, high) - safe(up, at - width, high)) / 2;
    const [na, nb] = [-(2 * across + down) * 0.408, -(down - 2 * across) * 0.408];
    const long = Math.hypot(na, nb, 1);
    const slant = (0.68 * nb - 0.014 * na + 0.73) / long;

    const next = grid.tile[below] < 0 ? -1 : this.tiles[grid.tile[below]];
    const high0 = shape.hold[here];
    const low0 = next >= 0 ? shape.hold[next] : 0;
    const isStep = next !== here && fall > 4;
    const wall = isStep || (high0 && fall > 4) ? Math.max(high0, isStep ? low0 : 0) : 0;
    // Where the ground ends straight at the side of its tile, it looks along that side.
    const light = (isStep || wall) && rock[at] <= 3 ? this.lightOnWall(c, r) : slant;
    const nearFall = drop > 0 && this.isBesideFall(here) ? this.bankAt(c, r, here) : -1;
    const isWater = nearFall > 0.05 && this.isFall(here);
    /** The rock beside a fall is wet, the more the nearer. */
    const damp = clamp((nearFall + 0.8) / 0.75, 0, 1);
    const seat = shape.theatre?.get(here);
    for (let y = y0; y < y1; y++) {
      const part = y1 - y0 > 1 ? (y - y0) / (y1 - y0) : 0;
      const z = high - fall * part;
      const isDark = shade[below] > z + 3;
      // People sit here, so grass grows everywhere, and only the light tells the shape.
      if (seat)
        this.ground(c, r, y, z, at, isDark, clamp((slant - 0.7) * 6 + trodRow(z / LEVEL - seat.low), -3, 1));
      else if (wall && fall > 4 && y > y0)
        this.wall(c, y, z, y - y0, light, isDark, wall, fall > PILLAR_FROM);
      // Its sides are never straight.
      else if (isWater && nearFall > 0.06 + 0.13 * chanceAt((c + grid.left) >> 1, Math.floor(z / 9)))
        this.fall(c, y, z - grid.base[at] * LEVEL, drop * LEVEL, nearFall);
      else if (isRamp) this.ramp(c, r, at, y, z, light, isDark, long > SLOPES);
      else if (rock[at] > 3) this.mountain(c, r, at, y, z, light, isDark);
      else {
        this.cliff(c, r, at, y, z, drop, light, isDark, fall, long > 1.5, damp);
      }
      this.darken(c, y, this.behind(y));
    }
  }

  /** Flat or nearly flat ground, as land.ts draws it. "shift" makes grass darker or lighter. */
  private ground(c: number, r: number, y: number, z: number, at: number, isDark: boolean, shift: number) {
    const n = this.grid.tile[at];
    const tile = this.tiles[n];
    // On a slope the grass is not pulled long: it goes on from the flat ground above or below.
    const level = Math.max(0, Math.round(z / LEVEL));
    const light = lightOf(level) * (isDark ? SHADE_LIGHT : 1);
    // Beside a cliff the grass is shaded, also where it is still flat. A ditch is there as long as the ground is level.
    const isLevel = Math.abs(z - this.shape.level[tile] * LEVEL) < 2;
    if (isLevel && this.ditch(c, r, y, tile, z, isDark)) return;
    const land = this.landAt(n);
    if (land) {
      const isLow = z < this.shape.level[tile] * LEVEL + 6;
      if (this.shape.isShore[tile]) {
        if (isLow && this.bankAt(c, r, tile) > 0.05) {
          this.put(c, y, WATER, 7, isDark ? SHADE_LIGHT : 1);
          return;
        }
      } else if (shift === 0) {
        const place = inPatch(c + this.grid.left, y + level * LEVEL + this.grid.top);
        const row = this.surfaceAt(c, r, land, place);
        if (row >= 0) {
          this.pattern(c, y, row, level * LEVEL, light);
          return;
        }
      }
    }
    const step = Math.round((shift + SHIFT_FROM) / SHIFT_STEP);
    this.grass(c, y, level, step < 0 ? 0 : Math.min(step, SHIFT_MOST), light);
  }

  /** Draws this pixel if it belongs to a ditch. */
  private ditch(c: number, r: number, y: number, tile: number, z: number, isDark: boolean) {
    const cut = this.cuts.get(tile);
    if (!cut) return false;
    const [a, b] = placeOf(c + this.grid.left, r + this.grid.top);
    const place = inPatch(c + this.grid.left, y + Math.round(z) + this.grid.top);
    const { chances } = groundNoise();
    const at = (place + PATCH * PATCH * 2) * 4;
    const dice = chanceAt((c + this.grid.left) >> 1, y + this.grid.top);
    const [u, v] = [a - Math.floor(a), b - Math.floor(b)];
    const [cloud, grain] = [chances[at] / 255, chances[at + 1] / 255];
    const isFalling = !!this.shape.climbs[tile];
    const look = cutThrough(cutNumber(cut, this.v.turn), u, v, cloud, grain, dice, isFalling);
    if (look) this.put(c, y, look[0], look[1], isDark ? SHADE_LIGHT : 1);
    return !!look;
  }

  /** The street, clay or field at a pixel, or -1 for grass. Its border is the same as in the program of land.ts. */
  private surfaceAt(c: number, r: number, { surface, closed, corners }: LandTile, place: number) {
    const kind = SURFACE[surface];
    const [a, b] = placeOf(c + this.grid.left, r + this.grid.top);
    const [u, v] = [a - Math.floor(a), b - Math.floor(b)];
    const away = [1 - u, 1 - v, u, v];
    let d = 9;
    for (let k = 0; k < 4; k++) {
      const next = (k + 1) % 4;
      const isClosed = (closed >> k) & 1;
      if (isClosed) d = Math.min(d, away[k]);
      if (isClosed && (closed >> next) & 1 && away[k] < 0.4 && away[next] < 0.4)
        d = Math.min(d, 0.4 - Math.hypot(0.4 - away[k], 0.4 - away[next]));
      if ((corners >> k) & 1) d = Math.min(d, Math.hypot(away[k], away[next]));
    }
    const { chances } = groundNoise();
    const at = (place + PATCH * PATCH * 2) * 4;
    const rough = (chances[at] + chances[at + 1]) / 510 - 0.5;
    if (kind === SURFACE.dressed) return d >= -1 ? WALL : -1;
    const wide = kind === 3 ? -1 : [0, 0.115, 0.06, 0, 0.13, 0.12][kind] + rough * 0.13;
    return d >= wide ? STREETS + kind : -1;
  }

  /** Does the water of this tile fall, or does water fall into it? */
  private isFall(tile: number) {
    let is = this.fallTiles.get(tile);
    if (is === undefined) {
      const { terrain, height } = this.t.map;
      is =
        isWet(terrain[tile]) &&
        neighbours(this.t, tile).some((next) => isWet(terrain[next]) && height[next] !== height[tile]);
      this.fallTiles.set(tile, is);
    }
    return is;
  }
  private fallTiles = new Map<number, boolean>();
  private isBesideFall(tile: number) {
    let is = this.besideFalls.get(tile);
    if (is === undefined) {
      is = this.isFall(tile) || neighbours(this.t, tile).some((next) => this.isFall(next));
      this.besideFalls.set(tile, is);
    }
    return is;
  }
  private besideFalls = new Map<number, boolean>();

  /** Tiles from the bank, see banks.ts. */
  private bankAt(c: number, r: number, tile: number) {
    const { size } = this.t.map;
    const [x, y] = back(...placeOf(c + this.grid.left, r + this.grid.top), size, this.v.turn);
    return fromBank(this.t.map, this.moods, x, y, tile % size, Math.floor(tile / size));
  }

  /** Does land.ts draw flat ground of this height at a pixel? Where it does not, an open pixel shows the paper. */
  private hasFlat(c: number, y: number, z: number) {
    const { size } = this.t.map;
    const [px, py] = back(...placeOf(c + this.grid.left, y + z + this.grid.top), size, this.v.turn);
    if (px < 0 || py < 0 || px >= size || py >= size) return false;
    const tile = Math.floor(py) * size + Math.floor(px);
    return !!this.shape.isExact[tile] && this.shape.level[tile] * LEVEL === z;
  }

  /** Water that falls over a step. The program below draws its threads. It needs the height above the foot, in steps of two
   * pixels, and how thick the water is: thin at both sides, and still dark where it bends over the edge. */
  private fall(c: number, y: number, above: number, high: number, bank: number) {
    const thick = clamp(bank / 0.42, 0, 1) * (0.35 + 0.65 * clamp((high - above) / 16, 0, 1));
    this.put(c, y, SNOW, 128 + clamp(Math.round(above / 2), 0, 127), thick);
  }

  /** The natural side of a hill: a foot of stones and grass, then earth and rock, and grass that hangs over the top. */
  private cliff(
    c: number,
    r: number,
    at: number,
    y: number,
    z: number,
    drop: number,
    light: number,
    isDark: boolean,
    fall: number,
    isSteep: boolean,
    /** Wet from a fall beside it, 0 to 1. */
    damp: number,
  ) {
    const faces = this.faces;
    const face = faceAt(c + this.grid.left, z);
    const patch = faces.patches[face] / 255;
    const rock = (faces.rock[face] - 128) / 16;
    // Drops reach further than the water itself. The stones dry from one to the next, with no hard line.
    const spray =
      damp && clamp(damp * (1.25 - (0.5 * faces.patches[face]) / 255) - 0.12 * chanceAt(c, y), 0, 1);
    const dim = (isDark ? SHADE_LIGHT : 1) * (1 - 0.2 * spray);
    const tile = this.tiles[this.grid.tile[at]];
    const x = c + this.grid.left;
    const dice = chanceAt(x, Math.floor(z));
    const turf = Math.max(-1.5, (light - 0.73) * 3) - 0.001;
    // Pixels below the high ground, and above the low ground.
    const low = this.grid.base[at] * LEVEL;
    const below = low + drop * LEVEL - z;
    const above = z - low;
    // The cliff may lean over the water. Only its foot stands in it.
    const wet = above < 14 && !!this.shape.isShore[tile] && this.bankAt(c, r, tile) > 0.05;
    // Grass rolls over the top and hangs down in tufts of different length.
    const tufts = faces.patches[faceAt(x, 40)] / 255;
    const hang = 2.5 + 11 * Math.max(0, tufts - 0.3) + 3 * chanceAt(x >> 1, 3) ** 2;
    if (!wet && (below < hang || (!isSteep && below < above))) {
      this.ground(c, r, y, z, at, isDark, turf - (fall > 2 && below > hang - 1.5 ? 1 : 0));
      return;
    }
    // At the foot grass grows up again, with the stones that fell down.
    const foot = 1.5 + 9 * Math.max(0, faces.patches[faceAt(x, 90)] / 255 - 0.35) + 2 * chanceAt(x >> 1, 4);
    if (!wet && (above < foot || !isSteep)) {
      if (above > 1 && patch > 0.55 && rock > 0.2) {
        const number = 3.7 + rock * 0.8 + (light - 0.68) * 2.6;
        this.putCliff(c, y, clamp(number, 1, 7), dim, dice);
      } else this.ground(c, r, y, z, at, isDark, turf - 0.6 - (above > foot - 1.5 ? 1 : 0));
      return;
    }
    if (wet) {
      // The water ends where the rock lets it: higher in a hollow, lower at a stone that lies before it.
      const uneven = faces.patches[faceAt(x, 140)] / 255;
      const stone = faces.masses[faceAt(x + 60, z)] / 255 + rock * 0.05;
      const edge = 1 + 8 * uneven - 7 * stone;
      if (above < edge || (!isSteep && above < edge + 2 && stone < 0.62)) {
        // Foam only here and there, close to the rock.
        const down = y + this.grid.top;
        const hasFoam = uneven > 0.42 && chanceAt(x >> 2, down >> 2) < 0.6 && chanceAt(x, down) < 0.6;
        if (above > edge - 1.3 && above > 0.4 && hasFoam) this.put(c, y, WATER, 11, dim);
        else if (!this.hasFlat(c, y, low)) this.put(c, y, WATER, dice < 0.3 ? 8 : 7, dim);
        return;
      }
      const dampTo = edge + 2 + 5 * uneven;
      if (above < dampTo) {
        const number = 3.6 + rock * 0.8 + (light - 0.68) * 2.4 - (above < edge + 1.2 ? 2.2 : 1.2);
        this.putCliff(c, y, clamp(number, 0, 5), dim, dice);
        return;
      }
    }
    // Grass also holds on in the rock, on small ledges, and more of it lower down.
    const ledge = faces.tufts[face] / 255;
    if (!wet && ledge > 0.6 + 0.3 * Math.min(1, above / 90)) {
      this.ground(c, r, y, z, at, isDark, turf - (ledge < 0.68 ? 2 : 0.4));
      return;
    }
    const isRock = patch + 0.13 * (drop - 1) + rock * 0.03 > 0.4;
    // Under the grass it is dark.
    const shadow = below < hang + 2.2 ? 1.7 : below < hang + 5 ? 0.7 : 0;
    if (isRock) {
      const mass = (faces.masses[face] / 255 - 0.5) * (1.6 + 0.5 * drop);
      const number = 4.3 + rock * 0.85 + mass + (light - 0.68) * 2.7 - shadow - 1.5 * spray;
      this.putCliff(c, y, clamp(number, 0, 7), dim, dice);
      return;
    }
    const number = 10.8 - shadow + rock * 0.4 + (light - 0.68) * 2.3 + (dice - 0.5) * 0.48;
    this.putCliff(c, y, clamp(number, 8, 12), dim, dice);
  }

  // Keep the tilt between two stone colours in the light byte of the cliff.
  // The split face exposes grains. Packed earth shows fewer of them.
  private putCliff(c: number, y: number, tone: number, dim: number, grain: number) {
    const number = Math.round(tone);
    const grit = number >= 8 ? 0.07 : 0.16;
    const light = 1 + (tone - number) * 0.11 + (grain - 0.5) * grit;
    this.put(c, y, CLIFF, number, dim * light);
  }

  /** A pit: its floor, the walls behind it, and the turf that hangs over them. See pitShape.ts and pitRock.ts. */
  private pit(c: number, r: number, at: number, y0: number, y1: number) {
    const { grid, shape, faces } = this;
    const { width, up, shade, kind } = grid;
    const tile = this.tiles[grid.tile[at]];
    const { rock, quarters } = shape.pit!;
    const below = at + width;
    const high = up[at];
    const fall = up[below] === NOTHING ? 0 : high - up[below];
    const land = shape.level[tile] * LEVEL;
    const part = kind[at] - PIT_KIND;
    const x = c + grid.left;
    const row = PIT_ROCK + rock[tile];
    const light = lightOf(shape.level[tile]);
    const slowAt = (across: number, down: number) => faces.patches[faceAt(across, down)] / 255;
    for (let y = y0; y < y1; y++) {
      const isTop = y === y0;
      const isWall = fall > 4 && !isTop;
      const z = high - (y1 - y0 > 1 ? (fall * (y - y0)) / (y1 - y0) : 0);
      // The shade goes two columns for each row, so two of them together have no stripes.
      const from = isWall ? below : at;
      const isDark = Math.max(shade[from], shade[from + 1]) > (isWall ? z + 3 : high + 1.5);
      const dim = light * (isDark ? SHADE_LIGHT : 1);
      if (!isWall) {
        if (part <= 0) this.rockInTurf(c, r, at, y, row, dim, isDark);
        else this.pitFloor(c, r, at, y, part, row, dim);
        this.darken(c, y, this.behind(y));
        continue;
      }
      // Turf hangs over the edge in tufts of different length, and more of it when nobody cuts here any more.
      const isOld = clamp(quarters[tile] / 20, 0, 1);
      const hang =
        1 +
        (7 + 6 * isOld) * Math.max(0, slowAt(x, 40) - 0.32) +
        (1.2 + 2 * isOld) * chanceAt(x >> 1, 3) ** 2;
      if (part <= 0 && land - z < hang) {
        this.ground(c, r, y, z, at, isDark, land - z > hang - 1.3 ? -1.6 : -0.5);
        continue;
      }
      const number = wallNumber({
        rock: rock[tile],
        along: x,
        // Earth lies between the turf and the rock.
        down: land - z,
        above: z - up[below],
        isLit: this.isPitLit(at),
        slow: slowAt(x, z + 60) * 2 - 1,
        fine: (faces.rock[faceAt(x, z)] - 128) / 48,
        quarters: quarters[tile],
        chance: chanceAt,
      });
      const isEarth = part <= 0 && land - z < hang + 2.6 * slowAt(x * 3, 150);
      if (number === PAINT.grass) this.ground(c, r, y, z, at, isDark, -1.4 + 0.8 * chanceAt(x >> 1, y >> 1));
      else this.put(c, y, row, isEarth ? 1 : number, dim);
    }
  }
  /** Does the wall below this pixel look to the left, where the light comes from? Its line in the picture sinks to that side
   * or to the other one. */
  private isPitLit(at: number) {
    const { up } = this.grid;
    const high = up[at] - 4;
    let much = 0;
    for (let far = 1; far <= 6; far++) much += Number(up[at - far] < high) - Number(up[at + far] < high);
    return much >= 0;
  }
  /** Thin turf over rock: flat plates that break through, and loose pieces. */
  private rockInTurf(c: number, r: number, at: number, y: number, row: number, dim: number, isDark: boolean) {
    const { grid, faces } = this;
    const { size } = this.t.map;
    const [px, py] = [c + grid.left, r + grid.top];
    const placeAt = (down: number) => back(...placeOf(px, py + down), size, this.v.turn);
    const pit = this.shape.pit!;
    const number = plateNumber(pit, placeAt, grainAt(px, py), (faces.rock[faceAt(px, py)] - 128) / 48);
    if (number < 0) this.ground(c, r, y, grid.up[at], at, isDark, number === PAINT.grass ? 0 : -1.2);
    else this.put(c, y, row, number, dim);
  }
  private pitFloor(c: number, r: number, at: number, y: number, part: number, row: number, dim: number) {
    const { grid, shape, faces } = this;
    const tile = this.tiles[grid.tile[at]];
    const pit = shape.pit!;
    const { size } = this.t.map;
    const [px, py] = [c + grid.left, r + grid.top];
    const [x, yy] = back(...placeOf(px, py), size, this.v.turn);
    const wall = grid.rock[at] % 2;
    const floor = floorAt(shape.level[tile] * LEVEL - grid.up[at]);
    const point = {
      rock: pit.rock[tile],
      part,
      floor,
      wall,
      x,
      y: yy,
      cloud: faces.patches[faceAt(px, py * 2)] / 255,
      grain: grainAt(px, py),
      quarters: pit.quarters[tile],
      isTrench: grid.rock[at] >= 2,
      chance: chanceAt,
    };
    const number = floorNumber(point);
    if (number === PAINT.grass)
      this.ground(c, r, y, grid.up[at], at, dim < 0.8, part === PIT_PART.opened ? 0 : -0.4);
    // It lies in the deep, so it shows the dark walls and only a little of the sky.
    else if (number === PAINT.water) this.put(c, y, POND, pondNumber(point), dim < 0.8 ? 0.86 : 1);
    else {
      // The deeper it lies and the nearer the walls are, the less of the sky lights it. In steps, as all shade here.
      const hidden = clamp(1.05 - wall / 0.85, 0, 1) * 5 + point.grain - 0.5;
      this.put(c, y, row, number, dim * (1 - 0.07 * floor - 0.055 * floor ** 0.5 * Math.round(hidden)));
    }
  }

  /** Which side of the tile does the ground leave below this pixel: the left one, in the light, or the right one? */
  private lightOnWall(c: number, r: number) {
    const [a] = placeOf(c + this.grid.left, r + this.grid.top);
    const [below] = placeOf(c + this.grid.left, r + 1 + this.grid.top);
    return Math.floor(a) === Math.floor(below) ? 0.68 : 0;
  }

  private wall(
    c: number,
    y: number,
    z: number,
    down: number,
    light: number,
    isDark: boolean,
    hold: number,
    isHigh: boolean,
  ) {
    const pattern = (this.faces[WALLS[hold - 1]][faceAt(c + this.grid.left, z)] - 128) / 16;
    const dim = isDark ? SHADE_LIGHT : 1;
    const lit = (light - 0.68) * 3;
    if (hold > HOLD.rubble && down < 4) {
      this.put(c, y, WALL, Math.round(clamp((down === 3 ? 2.4 : 6.2) + lit, 0, 7)), dim);
      return;
    }
    // A pillar every second tile holds a wall that is higher than a man. It grows wider to its foot.
    if (hold > HOLD.rubble && isHigh && down > 6) {
      const wide = 4 + (down - 6) * 0.13;
      const aside = ((((c + this.grid.left) % PILLARS) + PILLARS) % PILLARS) - PILLARS / 2;
      if (Math.abs(aside) <= wide) {
        const edge = aside > wide - 2 ? -1.7 : aside < 2 - wide ? 1.1 : 0.35;
        const course = down === 7 ? 1 : Math.floor(z) % 8 === 0 ? -0.8 : 0;
        this.put(c, y, WALL, Math.round(clamp(5 + edge + course + lit, 0, 7)), dim);
        return;
      }
      if (aside > 0 && aside <= wide + 4) {
        this.put(c, y, WALL, Math.round(clamp(2.7 + pattern * 0.6 + lit, 0, 7)), dim);
        return;
      }
    }
    const base = hold === HOLD.stone ? 4.9 : hold === HOLD.wall ? 4.3 : 4;
    this.put(c, y, WALL, Math.round(clamp(base + pattern + lit, 0, 7)), dim);
  }

  /** The surface of a street that climbs: a smooth way in the middle for carts, and steps on both sides for people. */
  private ramp(
    c: number,
    r: number,
    at: number,
    y: number,
    z: number,
    light: number,
    isDark: boolean,
    /** Here it climbs. A step is chosen by its height, so on a level part all of it would be one step. */
    isSlope: boolean,
  ) {
    const { grid, shape } = this;
    const tile = this.tiles[grid.tile[at]];
    const road = shape.road[tile];
    if (road === CHANNEL) {
      // Grass on a low dam. The channel itself lies on it, see scenery.ts, but a ditch is a part of the ground.
      if (this.ditch(c, r, y, tile, z, isDark)) return;
      this.ground(c, r, y, z, at, isDark, Math.max(-1.5, (light - 0.73) * 3) - 0.001);
      return;
    }
    const { size } = this.t.map;
    const [a, b] = placeOf(c + grid.left, r + grid.top);
    const [x, yy] = back(a, b, size, this.v.turn);
    const [u, w] = [x - Math.floor(x) - 0.5, yy - Math.floor(yy) - 0.5];
    const isAlongX = climbsAlongX(shape, tile, u, w);
    const aside = Math.abs(isAlongX ? w : u);
    const dim = (isDark ? SHADE_LIGHT : 1) * lightOf(shape.level[tile]);
    const lit = (light - 0.73) * 2;
    // Only a short climb needs steps. A long one is a smooth street with a low wall on both sides.
    const isSteep = steepness(shape, tile) > STEEP;
    const step = (z / STEP_HIGH) % 1;
    if (road > 1 && aside > 0.44) {
      this.put(c, y, WALL, Math.round(clamp(6 + lit, 2, 7)), dim);
      return;
    }
    const isStair = isSteep && (road >= 3 ? aside > 0.2 : road === 2);
    if (isStair) {
      const isRiser = isSlope && step < 0.6;
      this.put(
        c,
        y,
        WALL,
        Math.round(clamp((isRiser ? 3.3 : 6) + lit + (isRiser && step < 0.1 ? -1 : 0), 0, 7)),
        dim,
      );
      return;
    }
    if (isSteep && isSlope && road === 1 && (z / (STEP_HIGH * 1.5)) % 1 < 0.3) {
      this.put(c, y, WALL, 14 + ((z / (STEP_HIGH * 1.5)) % 1 > 0.18 ? 1 : 0), dim);
      return;
    }
    // Fitted paving has its own pattern, with the colours of the walls.
    this.pattern(c, y, road > 3 ? WALL : STREETS + road, Math.round(z), dim * (1 + lit * 0.12));
  }

  private mountain(c: number, r: number, at: number, y: number, z: number, light: number, isDark: boolean) {
    const faces = this.faces;
    const rockUp = this.grid.rock[at];
    const face = faceAt(c + this.grid.left, z);
    const patch = faces.patches[face] / 255;
    const steep = 1 - Math.min(1, Math.max(0, (light - 0.2) / 0.6));
    const dim = isDark ? SHADE_LIGHT + 0.08 : 1;
    const dice = chanceAt(c + this.grid.left, z);
    // Grass climbs up where it is not too steep, thinner and thinner, and stones lie in it.
    const green = 80 * patch - 4 - 40 * steep;
    if (rockUp < green + 12 * (dice - 0.5)) {
      this.ground(c, r, y, z, at, isDark, Math.max(-2, (light - 0.73) * 4) - 0.3);
      return;
    }
    const lit = (light - 0.5) * 7;
    const crack = (faces.crags[face] - 128) / 16;
    const snowLine = 262 + 60 * (patch - 0.5) + steep * 50;
    if (rockUp > snowLine) {
      this.put(c, y, SNOW, Math.round(clamp(5.6 + lit * 0.7 + crack * 0.5, 0, 7)), dim);
      return;
    }
    const isCold = rockUp > 176 + 80 * (patch - 0.5) + steep * 70;
    // The foot is a slope of broken stones.
    const isScree = rockUp < 46 * patch + 16;
    const number = Math.round(
      clamp((isScree ? 3.6 + (dice - 0.5) * 2.4 : 3.3 + crack * 1.1) + lit * 0.95, 0, 7),
    );
    if (isScree || (rockUp < 120 && patch > 0.62)) {
      this.put(c, y, CLIFF, number, dim);
      return;
    }
    this.put(c, y, PEAK, number + (isCold ? 8 : 0), dim);
  }
}
const STEP_HIGH = LEVEL / 6;
/** The pattern of each kind of wall, see HOLD. */
const WALLS = ['rubble', 'fitted', 'cut'] as const;
/** Pixels between two pillars of a wall, and the height from which on a wall has them. */
const PILLARS = 80;
const PILLAR_FROM = LEVEL * 0.8;

const clamp = (n: number, low: number, high: number) => (n < low ? low : Math.min(n, high));
const safe = (list: Float32Array, at: number, other: number) => (list[at] > -1e3 ? list[at] : other);
/** From the pixels of the ground to the tiles, turned. */
const placeOf = (x: number, y: number): [number, number] => [
  ((x + 0.5) / TILE_X + (y + 0.5) / TILE_Y) / 2,
  ((y + 0.5) / TILE_Y - (x + 0.5) / TILE_X) / 2,
];
const back = (a: number, b: number, size: number, turn: number) => turned(a, b, size, (4 - turn) % 4);
const faceAt = (x: number, z: number) =>
  ((Math.floor(z) + FACE_HIGH * 4) % FACE_HIGH) * FACE_WIDE + (((x % FACE_WIDE) + FACE_WIDE) % FACE_WIDE);
/** The grain of the ground, the same that tears the edge of a street, 0 to 1. */
function grainAt(x: number, y: number) {
  const { chances } = groundNoise();
  const at = inPatch(x, y) * 4;
  return (chances[at] + chances[at + 1]) / 510;
}
/** A number from 0 to 1 that looks like chance. */
const chanceAt = (x: number, y: number) => (tileHash(Math.floor(x), Math.floor(y)) % 65536) / 65535;
/** Levels that a street climbs in one tile, from which on it has steps. */
const STEEP = 0.55;
/** The length of the line that stands on the ground, 1 on level ground. From here on the ground climbs about a third of a
 * level in one tile. */
const SLOPES = 1.03;
function steepness({ sides, middle }: Shape, tile: number) {
  let most = 0;
  for (let k = 0; k < 4; k++) {
    const side = sides[tile * 4 + k];
    if (!Number.isNaN(side)) most = Math.max(most, 2 * Math.abs(side - middle[tile]));
  }
  return most;
}
/** Does the street climb along x at this place of its tile? */
function climbsAlongX({ sides, middle }: Shape, tile: number, u: number, v: number) {
  const at = tile * 4;
  const x = sides[at + (u > 0 ? 0 : 2)];
  const y = sides[at + (v > 0 ? 1 : 3)];
  const climbs = (n: number) => !Number.isNaN(n) && n !== middle[tile];
  if (climbs(x) !== climbs(y)) return climbs(x);
  return Math.abs(u) > Math.abs(v);
}

// ---------- from numbers to colours ----------
const vertex = `#version 300 es
in vec2 aPosition;
in vec2 aUV;
in float aBand;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
out vec2 vUV;
out vec2 vPlace;
flat out int vBand;
void main() {
  vUV = aUV;
  vPlace = aPosition;
  vBand = int(aBand);
  vec3 at = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.0);
  gl_Position = vec4(at.xy, 0.0, 1.0);
}`;
const fragment = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 vUV;
in vec2 vPlace;
flat in int vBand;
uniform sampler2D uTexture;
uniform sampler2D uLand;
uniform sampler2D uNoise;
uniform sampler2D uColours;
uniform sampler2D uChance;
uniform sampler2D uGrass;
uniform vec4 uTurn;
uniform vec4 uStart;
uniform vec4 uColor;
uniform float uTime;
out vec4 finalColor;

${PATTERNS}
${GROUND_SNOW}

// How much of each grass grows at a corner of the tiles, in two parts of four.
vec4 grassAt(ivec2 corner, int part) {
  return texelFetch(uGrass, corner + ivec2(0, part * (int(uStart.z) + 1)), 0) * ${MOST_GRASS.toFixed(1)};
}
// The same as at the end of the program in land.ts.
ivec2 grassOn(ivec2 p, inout float light) {
  vec2 middle = vec2(p) + 0.5;
  vec2 turned = vec2(middle.x / 40.0 + middle.y / 20.0, middle.y / 20.0 - middle.x / 40.0) / 2.0;
  vec2 place = vec2(dot(uTurn.xy, turned), dot(uTurn.zw, turned)) + uStart.xy;
  ivec2 tile = ivec2(clamp(floor(place), vec2(0.0), vec2(uStart.z - 1.0)));
  vec2 f = place - vec2(tile);
  ivec2 spot = pockets(p);
  float best = -9.0;
  int row = 0;
  for (int part = 0; part < 2; part++) {
    vec4 much = mix(
      mix(grassAt(tile, part), grassAt(tile + ivec2(1, 0), part), f.x),
      mix(grassAt(tile + ivec2(0, 1), part), grassAt(tile + ivec2(1, 1), part), f.x), f.y);
    vec4 growth = texelFetch(uChance, spot + ivec2(0, 480 * part), 0);
    if (part == 0) light *= turfLight(growth, uSnow);
    vec4 strong = much + (growth - 0.5) * min(vec4(0.8), much * 2.0)
      - 9.0 * vec4(lessThan(much, vec4(0.03)));
    for (int i = 0; i < 4; i++) if (strong[i] > best) { best = strong[i]; row = part * 4 + i; }
  }
  return ivec2(row, numberIn(row, drift(p, row)));
}

float hillAt(ivec2 corner) { return texelFetch(uGrass, corner + ivec2(0, 2 * (int(uStart.z) + 1)), 0).r; }
float hillOn(ivec2 p) {
  vec2 middle = vec2(p) + 0.5;
  vec2 turned = vec2(middle.x / 40.0 + middle.y / 20.0, middle.y / 20.0 - middle.x / 40.0) / 2.0;
  vec2 place = vec2(dot(uTurn.xy, turned), dot(uTurn.zw, turned)) + uStart.xy;
  ivec2 tile = ivec2(clamp(floor(place), vec2(0.0), vec2(uStart.z - 1.0)));
  vec2 f = place - vec2(tile);
  return mix(mix(hillAt(tile), hillAt(tile + ivec2(1, 0)), f.x), mix(hillAt(tile + ivec2(0, 1)), hillAt(tile + ivec2(1, 1)), f.x), f.y);
}

float chanceOf(int x, int y) {
  uint h = uint(x) * 374761393u + uint(y) * 668265263u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  return float((h ^ (h >> 16u)) & 1023u) / 1023.0;
}
/** A thread of water: soft changes along its way, another one in each column. */
float thread(int column, float along) {
  float part = fract(along);
  int from = int(floor(along));
  return mix(chanceOf(column, from), chanceOf(column, from + 1), part * part * (3.0 - 2.0 * part));
}
// Water that falls, 0 = the dark water between the threads, 1 = foam. Long white threads hang side by side, broad ones and
// thin ones, and no two of them end together. All of them go down slowly.
float fallingWater(int x, float above, float thick) {
  float way = above + uTime * 4.0;
  float broad = thread(x / 5, way / 71.0 + float(x / 5) * 0.37);
  float middle = thread(x / 2 + 40000, way / 47.0);
  float thin = thread(x + 90000, (above + uTime * 5.0) / 26.0);
  float white = 0.36 * broad + 0.34 * middle + 0.3 * thin;
  // At the foot it breaks up.
  float foot = 1.0 - smoothstep(0.0, 9.0 + 15.0 * thread(x / 3 + 7000, uTime / 7.0), above);
  float body = smoothstep(0.24, 0.62, white) * (0.42 + 0.5 * thick) + 0.1 * thick;
  return clamp(max(body, foot * (0.66 + 0.4 * thin)), 0.0, 0.999);
}

void main() {
  vec4 it = texture(uTexture, vUV);
  int thick = int(it.a * 255.0 + 0.5);
  if (thick == 0) discard;
  bool isSolid = thick >= ${SOLID};
  int band = isSolid ? 255 - thick : (thick - 1) / ${SHADE_STEPS};
  // The picture below everything holds all bands, and then each band comes once more between the buildings.
  if (vBand > 0 && band != vBand) discard;
  float much = isSolid ? 1.0 : float((thick - 1) % ${SHADE_STEPS}) * ${SHADE_STEP.toFixed(1)} / 255.0;
  int row = int(it.r * 255.0 + 0.5), number = int(it.g * 255.0 + 0.5);
  float light = it.b * 1.275;
  // Its place on the flat map, so that snow goes on over the edge of a cliff.
  ivec2 at = ivec2(floor(vPlace));
  if (row == ${GRASS}) {
    int level = number >> 4, shift = number & 15;
    ivec2 p = ivec2(floor(vPlace)) + ivec2(0, level * ${LEVEL});
    at = p;
    ivec2 grass = grassOn(p, light);
    row = grass.x;
    number = grass.y;
    if (shift != ${BLADE}) hillside(p, hillOn(p), row, number);
    if (shift == ${BLADE}) number = 4 + wrap(p.x + p.y, 3);
    else if (shift < ${EVEN} && number < 8)
      number = clamp(int(float(number) + float(shift) * ${SHIFT_STEP} - ${SHIFT_FROM.toFixed(1)}), 0, 7);
  } else if (row >= ${PIT_ROCK} && row <= ${POND}) {
    row += ${PIT_ROWS - PIT_ROCK};
  } else if (row == ${STREAM.calm} || row == ${STREAM.quick}) {
    // A ditch: long lines that go down the stream, as in land.ts. Where it runs down they are quick, and some are white.
    bool isQuick = row == ${STREAM.quick};
    int lanes = number / ${LINES.long}, lane = lanes % ${LINES.lanes};
    int now = int(uTime) / (isQuick ? 1 : 2) % 4;
    int along = wrap(number % ${LINES.long} - now * 5 + lane * 7, ${LINES.long});
    row = ${WATER};
    number = lanes >= ${LINES.lanes} ? 5 : 4;
    if (along < 6 && lane == 1) number = isQuick && along > 1 && along < 5 ? 10 : 7;
    else if (along > 13 && lane == 2) number = isQuick ? 6 : 3;
  } else if (row >= ${PATTERN}) {
    row -= ${PATTERN};
    if (row >= ${HIGHER}) { row -= ${HIGHER}; number += 256; }
    number = numberAt(row, ivec2(floor(vPlace)) + ivec2(0, number));
    if (row == ${WALL} && number == 13) row = 10; // Moss on fitted paving, as on flat ground.
  } else if (number > 127) {
    number = 8 + int(7.0 * fallingWater(int(floor(vPlace.x)) + 65536, float(number - 128) * 2.0, it.b * 1.275));
    light = 1.0;
  }
  finalColor = vec4(min(withSnow(colour(row, number), at, row, number) * light, vec3(1.0)) * much, much) * uColor;
}`;

const NO_NUMBERS = new Uint8Array();
/** A picture on the graphics card. All its bands share it. */
export interface ReliefSheet {
  shader: Shader;
  picture: Omit<ReliefPicture, 'pixels'>;
  destroy(): void;
}
/** Sends the picture to the graphics card, and then forgets its numbers here: all cliffs near the screen would fill
 * tens of megabytes. When the card loses its pictures, all blocks are made again, see view.ts. */
export function reliefSheet(v: View, { pixels, ...picture }: ReliefPicture): ReliefSheet {
  const { colours, uniforms, land, noise, chances, grass, place } = landLook();
  const texture: TextureSource = new BufferImageSource({
    resource: pixels,
    width: picture.width,
    height: picture.height,
    format: 'rgba8unorm',
    scaleMode: 'nearest',
    alphaMode: 'no-premultiply-alpha',
    autoGarbageCollect: false,
  });
  (v.app.renderer as WebGLRenderer).texture.initSource(texture);
  // Pixi keeps them in two places.
  texture.resource = NO_NUMBERS;
  (texture as unknown as { options: { resource: Uint8Array } }).options.resource = NO_NUMBERS;
  const shader = new Shader({
    glProgram: GlProgram.from({ vertex, fragment, name: 'relief' }),
    resources: {
      land: uniforms,
      snow: snowUniforms,
      place,
      uTexture: texture,
      uLand: land,
      uNoise: noise,
      uColours: colours,
      uChance: chances,
      uGrass: grass,
    },
  });
  const destroy = () => {
    // The program goes first, or Pixi warns that it still holds the picture.
    shader.destroy();
    texture.destroy();
  };
  return { shader, picture, destroy };
}
/** The whole picture, or only one band of it, as a thing on the screen. */
export function reliefMesh({ shader, picture }: ReliefSheet, band = 0): Container | undefined {
  const { left, top, width, height, bands } = picture;
  const box = band ? bands[band] : [0, width, 0, height];
  if (!box) return undefined;
  const [x0, x1, y0, y1] = box;
  const corners = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  const geometry = new Geometry({ indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]) });
  const list = (numbers: number[]) => new Float32Array(numbers);
  geometry.addAttribute('aPosition', {
    buffer: list(corners.flatMap(([x, y]) => [left + x, top + y])),
    format: 'float32x2',
  });
  geometry.addAttribute('aUV', {
    buffer: list(corners.flatMap(([x, y]) => [x / width, y / height])),
    format: 'float32x2',
  });
  geometry.addAttribute('aBand', { buffer: list([band, band, band, band]), format: 'float32' });
  const mesh = new Mesh({ geometry, shader });
  mesh.on('destroyed', () => geometry.destroy(true));
  return mesh;
}
