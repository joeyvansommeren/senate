// Planks, bridges and ferries. A bridge is put together from parts of one tile, see art/bridges.py: each bay of 1, 2 or 3
// tiles has its own look, so that every length is another bridge. The parts of one tile lie in the bands of bands.ts: piers,
// deck and far rail together, then who walks there (onDeck.ts), then the near rail. Boats pass below all of that (boats.ts).
import { Container, Graphics, type Sprite } from 'pixi.js';
import { buildingTicks, CROSSINGS, STONE_SPANS, TIMBER_LASTS, wearsOut } from '../data/crossings';
import { FADED } from '../data/look';
import { DEEP } from '../data/terrain';
import { bays, crossingAt, crossingsOf } from '../sim/crossingLine';
import { inside, tileAt, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { Crossing } from '../sim/types';
import { show, sprite } from './art';
import { deckBand, hides, hillBand, onDeck, railBand } from './bands';
import {
  depthOf,
  headingTo,
  isOnScreen,
  LEVEL,
  type Point,
  project,
  type Rect,
  screenRect,
  TILE_X,
  TILE_Y,
  tileUnder,
} from './camera';
import { type CrossingPlan, findSpan, type Span, spanOf } from './decks';
import { alphaStep } from './fade';
import { ferryGhost, forgetFerry, SLIPWAY } from './ferry';
import { reducedMotion } from './motion';
import { isFlat } from './plans';
import type { View } from './view';

/** One picture of a crossing: its name, its place on the map, its height in pixels, and its place from back to front. */
export interface Part {
  name: string;
  x: number;
  y: number;
  up: number;
  depth: number;
}
/** Inside a band the first things lie at the back. */
const ORDER = { fill: 0, foam: 0.5, pier: 1, head: 2, deck: 3, farRail: 4 };
const STEP = 0.0001;

/** The parts of art/ in a bay of so many tiles, from its first pier to its last. */
const BAYS: Record<number, { stage: number; isTurned?: boolean }[]> = {
  1: [{ stage: 1 }],
  2: [{ stage: 2 }, { stage: 2, isTurned: true }],
  3: [{ stage: 3 }, { stage: 4 }, { stage: 3, isTurned: true }],
};
interface Cell {
  stage: number;
  isTurned: boolean;
  bay: number;
}
export const cellsOf = (width: number): Cell[] =>
  bays(width).flatMap((tiles, bay) =>
    BAYS[tiles].map(({ stage, isTurned = false }) => ({ stage, isTurned, bay })),
  );

/** The masons set one pier in a month, and then one arch. The first half of its month an arch is only its wooden form, and
 * then its stones lie on it. So this tells for each bay what stands: */
type Bay = 'none' | 'form' | 'laid' | 'ready';
/** Months of work that are done, as piers and arches. */
function masonry(plan: CrossingPlan, width: number) {
  const { piers, arches } = STONE_SPANS[width];
  // Below a timber bridge that stands they count their own days.
  const share = plan.masons ? 1 - plan.masons / buildingTicks('stone', width) : doneOf(plan, width);
  const months = share * (piers + arches);
  const done = Math.max(0, months - piers);
  const bay = (i: number): Bay =>
    i < Math.floor(done + 1e-6)
      ? 'ready'
      : i > done || months < piers
        ? 'none'
        : done - i < 0.5
          ? 'form'
          : 'laid';
  return { months, piers: Math.min(piers, Math.floor(months + 1e-6)), hasArches: months >= piers, bay };
}

/** How far a building site is, 0 to 1. While a broken bay is mended the rest stands. */
function doneOf({ kind, ticksLeft = 0, damagedBay }: CrossingPlan, width: number) {
  if (!ticksLeft || damagedBay !== undefined || kind === 'ferry') return 1;
  return 1 - ticksLeft / buildingTicks(kind, width);
}
/** First the piles are driven, one pier after the other. Then the beams go from bank to bank, and the boards follow. */
const PILES_UNTIL = 0.4;
const BOARDS_FROM = 0.65;

/** All parts for this side of the map. It needs only the turn of the view, so tests can ask for it too. */
export function partsOf(v: Pick<View, 'turn'>, t: Town, plan: CrossingPlan, span: Span): Part[] {
  const view = v as View;
  const { kind, damagedBay, closed } = plan;
  const { line, alongX, row, low, high, water } = span;
  const parts: Part[] = [];
  const width = high - low;
  const at = (q: number): Point => (alongX ? [q, row + 0.5] : [row + 0.5, q]);
  const rowAt = (q: number) => depthOf(view, t, ...at(q));
  /** The side of the picture to which something looks that looks along the line: 1 to a larger q, -1 to a smaller one. */
  const sideOf = (way: number) => (alongX ? headingTo(view, way, 0) : headingTo(view, 0, way));
  const add = (name: string, q: number, up: number, depth: number) => {
    const [x, y] = at(q);
    parts.push({ name, x, y, up: up * LEVEL, depth });
  };
  /** Both rails of a tile. The camera looks from the side where x is large, as long as the front looks to the left. */
  const rails = (name: string, q: number, up: number, side: number, tile = q) => {
    const near = side < 2 ? 0 : 1;
    add(`${name}_${1 - near}_${side}`, q, up, deckBand(rowAt(tile)) + ORDER.farRail * STEP);
    add(`${name}_${near}_${side}`, q, up, railBand(rowAt(tile)));
  };

  if (kind === 'ferry') {
    for (const [q, way] of [
      [low - 0.5, 1],
      [high + 0.5, -1],
    ]) {
      const [x, y] = at(q).map(Math.floor);
      const level = t.map.height[tileAt(t, x, y)];
      const side = sideOf(way);
      // The rope lies at the same side of the map on both banks, see ferry.ts.
      const post = (alongX ? -way : way) > 0 ? 0 : 1;
      add(`ferrystage_${level > water ? 2 : 1}_${post}_${side}`, q, level, rowAt(q) - 0.4);
      // A slope for carts before a high bank. It stands on the water, just after the cliff behind it.
      for (let step = water; step < level; step++)
        add(
          `ferrystage_3_0_${side}`,
          q + way * SLIPWAY * (level - 1 - step),
          step,
          Math.min(rowAt(q), rowAt(q + way)) - 0.4 + step * STEP,
        );
    }
    return parts;
  }

  /** An arch is cut along its line: the far half stands behind a boat below it, and the near half before it. */
  function stoneBridge() {
    const { hasArches } = masonry(plan, width);
    const isSite = doneOf(plan, width) < 1;
    for (const [bank, inland, end] of [
      [low - 0.5, -1, 0],
      [high + 0.5, 1, 1],
    ]) {
      const rise = span.rises[end];
      const side = sideOf(-inland);
      if (!hasArches) {
        const [x, y] = at(bank).map(Math.floor);
        add(`bank_4_0_${side}`, bank, t.map.height[tileAt(t, x, y)], deckBand(rowAt(bank)));
        continue;
      }
      if (!rise) {
        add(`stonedeck_1_0_${side}`, bank, line.deck, deckBand(rowAt(bank)) + ORDER.deck * STEP);
        rails('stonewall_1', bank, line.deck, side);
      }
      for (let i = 0; i < rise; i++) {
        const q = bank + i * inland;
        const [x, y] = at(q).map(Math.floor);
        const level = line.deck - i - 1;
        const band = deckBand(rowAt(q));
        for (let fill = t.map.height[tileAt(t, x, y)]; fill < level; fill++)
          add(`stoneramp_2_0_${side}`, q, fill, band + (fill * STEP) / 10);
        add(`stoneramp_1_0_${side}`, q, level, band + ORDER.deck * STEP);
        if (!isSite) rails('stonerampwall_1', q, level, side);
      }
      if (plan.closed) {
        const q = bank + (Math.max(1, rise) - 1 + 0.38) * inland;
        const last = bank + (Math.max(1, rise) - 1) * inland;
        add(`bar_1_0_${side}`, q, line.deck - Math.max(0, rise - 0.12), onDeck(rowAt(last), rowAt(q)));
      }
    }
    stoneArches(!isSite);
  }
  /** Piers, wooden forms and arches. Below an old timber bridge its own deck and rails stay on top until the last day. */
  function stoneArches(hasWalls: boolean, hasOldDeck = false) {
    const lift = line.deck - water;
    const size = lift > 1 ? 'high' : 'low';
    const { piers, hasArches, bay: stateOfBay } = masonry(plan, width);
    cellsOf(width).forEach(({ stage, isTurned, bay }, i) => {
      const q = low + i + 0.5;
      const side = sideOf(isTurned ? 1 : -1);
      const near = side < 2 ? 1 : 0;
      const both = (name: string, order: number) => {
        add(`${name}_${stage}_${1 - near}_${side}`, q, line.deck, hillBand(rowAt(q)) + order * STEP);
        add(`${name}_${stage}_${near}_${side}`, q, line.deck, deckBand(rowAt(q)) + order * STEP);
      };
      const state = stateOfBay(bay);
      // The pier at the far end of a bay has the number of the bay. The last one stands on the bank, and so does the near end
      // of the first bay: the masons begin with those two.
      const isOnBank = isTurned || stage === 1 ? bay === STONE_SPANS[width].arches - 1 : !bay;
      const hasPier =
        hasArches || (isOnBank && !hasOldDeck) || (isTurned || stage === 1 ? bay < piers : bay <= piers);
      if (state === 'none' || state === 'form') {
        if (hasPier && stage !== 4) both(size === 'high' ? 'stonepier' : 'stonepierlow', ORDER.pier);
      }
      // A low arch is so small that its form hides in it.
      if (size === 'high' && (state === 'form' || state === 'laid')) both('centrehigh', ORDER.head);
      if (state === 'laid' || state === 'ready') both(`stone${size}`, ORDER.head + 0.2);
      if (state !== 'ready' || hasOldDeck) return;
      add(`stonedeck_1_0_${side}`, q, line.deck, deckBand(rowAt(q)) + ORDER.deck * STEP);
      if (hasWalls) rails('stonewall_1', q, line.deck, side);
    });
    // The old piers stand in the same places, and have their foam already.
    if (hasOldDeck) return;
    const ends = [0];
    for (const tiles of bays(width)) ends.push(ends[ends.length - 1] + tiles);
    ends.slice(1, 1 + (hasArches ? ends.length - 2 : piers)).forEach((far) => {
      const q = low + far;
      const band = deckBand(Math.min(rowAt(q - 0.5), rowAt(q + 0.5)));
      add(`pierfoam_1_0_${sideOf(-1)}`, q, water, band + ORDER.foam * STEP);
    });
  }

  if (kind === 'stone') {
    stoneBridge();
    return parts;
  }
  // The masons work below the deck, and the old timber is their frame.
  if (plan.masons) stoneArches(false, true);

  const style = kind === 'timberHigh' ? 'high' : kind === 'timberLow' ? 'low' : 'plank';
  const done = doneOf(plan, width);
  const piles = Math.min(1, done / PILES_UNTIL);
  const beams = Math.max(0, done - PILES_UNTIL) / (1 - PILES_UNTIL);
  const boards = Math.max(0, done - BOARDS_FROM) / (1 - BOARDS_FROM);
  const isSite = done < 1;

  // ---- on the banks ----
  for (const [bank, inland, end] of [
    [low - 0.5, -1, 0],
    [high + 0.5, 1, 1],
  ]) {
    const rise = span.rises[end];
    const side = sideOf(-inland);
    const [bx, by] = at(bank).map(Math.floor);
    if (isSite && !beams) {
      add(`bank_4_0_${side}`, bank, t.map.height[tileAt(t, bx, by)], deckBand(rowAt(bank)));
      continue;
    }
    for (let i = 0; i < Math.max(1, rise); i++) {
      const q = bank + i * inland;
      const [x, y] = at(q).map(Math.floor);
      const level = line.deck - (rise ? i + 1 : 0);
      const band = deckBand(rowAt(q));
      for (let fill = t.map.height[tileAt(t, x, y)]; fill < level; fill++)
        add(`bank_3_0_${side}`, q, fill, band + (fill * STEP) / 10);
      const stage = rise ? 2 : 1;
      // Planks are only for people, so they may have steps. A cart needs a slope.
      add(
        rise && kind !== 'planks' ? `ramp_1_0_${side}` : `bank_${stage}_0_${side}`,
        q,
        level,
        band + ORDER.deck * STEP,
      );
      if (!isSite) rails(`bankrail_${stage}`, q, level, side);
    }
    if (closed) {
      const q = bank + (Math.max(1, rise) - 1) * inland + 0.38 * inland;
      const last = bank + (Math.max(1, rise) - 1) * inland;
      const up = line.deck - Math.max(0, Math.min(rise, Math.max(1, rise) - 0.12));
      add(`bar_1_0_${side}`, q, rise ? up : line.deck, onDeck(rowAt(last), rowAt(q)));
    }
  }

  // ---- over the water ----
  const cells = cellsOf(width);
  const lift = line.deck - water;
  cells.forEach(({ stage, isTurned, bay }, i) => {
    const q = low + i + 0.5;
    // The front of a part looks to the pier of its bay.
    const side = sideOf(isTurned ? 1 : -1);
    const isBroken = bay === damagedBay;
    const state = isBroken ? (plan.ticksLeft ? 1 : 2) : (i + 1) / width <= boards ? 0 : 1;
    if ((i + 1) / width > beams && isSite) return;
    const look = style === 'plank' ? `plank_${stage}` : `deck${style}_${stage}`;
    add(`${look}_${state}_${side}`, q, line.deck, deckBand(rowAt(q)) + ORDER.deck * STEP);
    if (state) return;
    if (style !== 'plank' && isWorn(t, plan) && (i + plan.from) % 2)
      add(
        `deckworn_${1 + ((i >> 1) % 2)}_0_${side}`,
        q,
        line.deck,
        deckBand(rowAt(q)) + (ORDER.deck + 0.5) * STEP,
      );
    if (style === 'plank') {
      // One rope, always on the same side of the map.
      const variant = isTurned ? 1 : 0;
      const isNear = variant === (side < 2 ? 0 : 1);
      const depth = isNear ? railBand(rowAt(q)) : deckBand(rowAt(q)) + ORDER.farRail * STEP;
      add(`plankrail_${stage}_${variant}_${side}`, q, line.deck, depth);
    } else rails(`rail${style}_${stage}`, q, line.deck, side);
  });
  // A pier stands between two tiles, and belongs to the one behind it: a boat before it must hide it.
  const piers = [0];
  for (const tiles of bays(width)) piers.push(piers[piers.length - 1] + tiles);
  piers.forEach((far, i) => {
    if (piles < 1 && i / piers.length >= piles) return;
    const q = low + far;
    const band = deckBand(Math.min(rowAt(q - 0.5), rowAt(q + 0.5)));
    const side = sideOf(-1);
    const wood = style === 'high' ? 'high' : 'low';
    const isRaw = isSite && !beams;
    for (let level = 0; level < (isRaw ? 1 : lift); level++)
      add(
        `pier${wood}_${level ? 2 : 1}_${isRaw ? 1 : 0}_${side}`,
        q,
        water + level,
        band + (ORDER.pier + level / 10) * STEP,
      );
    if (!isRaw) add(`pierhead_1_0_${side}`, q, line.deck, band + ORDER.head * STEP);
    if (far && far < width) add(`pierfoam_1_0_${side}`, q, water, band + ORDER.foam * STEP);
  });
  return parts;
}

// ---------- the shade on the water ----------
/** So far the shade of something one level high falls, in pixels of the picture: see the sun in art/render.py. */
const SHADE: Point = [28, -13.4];
const SHADE_COLOUR = 0x261e2c;
const SHADE_ALPHA = 0.36;
const HALF_DECK = 0.4;
const QUARTER = 0.25;
/** Rows of whole pixels, as in the pictures: a smooth edge would look strange beside them. */
function fillRows(g: Graphics, corners: Point[]) {
  const top = Math.ceil(Math.min(...corners.map(([, y]) => y)));
  const bottom = Math.floor(Math.max(...corners.map(([, y]) => y)));
  for (let y = top; y < bottom; y++) {
    const cuts: number[] = [];
    corners.forEach(([ax, ay], i) => {
      const [bx, by] = corners[(i + 1) % corners.length];
      if (ay <= y + 0.5 === by <= y + 0.5) return;
      cuts.push(ax + ((bx - ax) * (y + 0.5 - ay)) / (by - ay));
    });
    if (cuts.length < 2) continue;
    const [left, right] = [Math.round(Math.min(...cuts)), Math.round(Math.max(...cuts))];
    if (right > left) g.rect(left, y, right - left, 1);
  }
}
/** The shade of the deck. It falls only on water: each tile of it asks what lies there. */
function drawShade(
  v: View,
  t: Town,
  { line, alongX, row, low, high, water }: Span,
  hasDeck: (tile: number) => boolean,
) {
  const g = new Graphics();
  const lift = line.deck - water;
  // The way of the shade, as a part of the map.
  const [px, py] = [SHADE[0] * lift, SHADE[1] * lift];
  const [a, b] = [(px / TILE_X + py / TILE_Y) / 2, (py / TILE_Y - px / TILE_X) / 2];
  const back: Point[] = [
    [a, b],
    [b, -a],
    [-a, -b],
    [-b, a],
  ];
  const [sx, sy] = back[v.turn];
  const [along, aside] = alongX ? [sx, sy] : [sy, sx];
  const isWater = (q: number, side: number) => {
    const [x, y] = (alongX ? [q, side] : [side, q]).map(Math.floor);
    return (
      inside(t, x, y) &&
      DEEP.includes(t.map.terrain[tileAt(t, x, y)]) &&
      t.map.height[tileAt(t, x, y)] === water
    );
  };
  const middle = row + 0.5 + aside;
  let from: number | undefined;
  const close = (to: number) => {
    if (from === undefined) return;
    const [q0, q1] = [Math.max(low, from), Math.min(high, to)];
    from = undefined;
    if (q1 <= q0) return;
    const corner = (q: number, side: number) =>
      project(v, t, ...((alongX ? [q, side] : [side, q]) as Point), water * LEVEL);
    fillRows(g, [
      corner(q0, middle - HALF_DECK),
      corner(q1, middle - HALF_DECK),
      corner(q1, middle + HALF_DECK),
      corner(q0, middle + HALF_DECK),
    ]);
  };
  // In quarters of a tile, because the shade also moves along the bridge.
  for (let q = low; q < high; q += QUARTER) {
    const wet = isWater(q + QUARTER / 2, middle - HALF_DECK) && isWater(q + QUARTER / 2, middle + HALF_DECK);
    const above = Math.floor(q + QUARTER / 2 - along) - low;
    if (wet && above >= 0 && above < high - low && hasDeck(above)) from ??= q;
    else close(q);
  }
  close(high);
  return g.fill({ color: SHADE_COLOUR, alpha: SHADE_ALPHA });
}

// ---------- on the screen ----------
export interface CrossingPicture {
  key: string;
  /** One box for each band, so that people and boats go between them. */
  bands: Container[];
  /** Water that breaks at the piers. */
  foam: Sprite[];
  shade?: Graphics;
  bounds: Rect;
  alpha: number;
}

function boundsOf(v: View, t: Town, parts: Part[]): Rect {
  const points = parts.map(({ x, y, up }) => project(v, t, x, y, up));
  return {
    left: Math.min(...points.map(([x]) => x)) - 60,
    right: Math.max(...points.map(([x]) => x)) + 110,
    top: Math.min(...points.map(([, y]) => y)) - 80,
    bottom: Math.max(...points.map(([, y]) => y)) + 60,
  };
}
/** Months before a timber deck breaks in which its boards look old. */
const LOOKS_OLD = 12;
const isWorn = (t: Town, { kind, since, ticksLeft, damagedBay }: CrossingPlan) =>
  t.rules.stone &&
  wearsOut(kind) &&
  since !== undefined &&
  !ticksLeft &&
  damagedBay === undefined &&
  t.month() - since >= TIMBER_LASTS - LOOKS_OLD;

/** The same picture as long as this text is the same. */
function lookOf(t: Town, c: Crossing) {
  const { low, high } = spanOf(t, c);
  const width = high - low;
  // A site grows in small steps.
  const done = c.ticksLeft ? Math.floor(doneOf(c, width) * (width + 2) * 6) : -1;
  return [
    c.kind,
    done,
    !!c.ticksLeft,
    c.closed,
    c.damagedBay,
    isWorn(t, c),
    c.masons && Math.floor(masonry(c, width).months * 2),
  ].join();
}
function build(v: View, t: Town, c: Crossing, key: string): CrossingPicture {
  const span = spanOf(t, c);
  const parts = partsOf(v, t, c, span);
  const bands = new Map<number, Part[]>();
  for (const part of parts) {
    const band = Math.round(part.depth * 500) / 500;
    bands.set(band, [...(bands.get(band) ?? []), part]);
  }
  const foam: Sprite[] = [];
  const boxes = [...bands.values()].map((own) => {
    const box = new Container();
    own.sort((a, b) => a.depth - b.depth);
    for (const { name, x, y, up } of own) {
      const [px, py] = project(v, t, x, y, up);
      const one = box.addChild(sprite(name, Math.round(px), Math.round(py)));
      if (name.startsWith(FOAM)) foam.push(one);
    }
    box.zIndex = own[0].depth;
    v.layers.things.addChild(box);
    return box;
  });
  const shade =
    c.kind === 'ferry' ? undefined : v.layers.shades.addChild(drawShade(v, t, span, deckOf(c, span)));
  return { key, bands: boxes, foam, shade, bounds: boundsOf(v, t, parts), alpha: 1 };
}
/** Is there a deck over this tile, counted from the lower end? A frame without boards lets the sun through. */
function deckOf(plan: CrossingPlan, { low, high }: Span) {
  const width = high - low;
  const cells = cellsOf(width);
  if (plan.kind === 'stone') {
    const { bay } = masonry(plan, width);
    return (tile: number) => bay(cells[tile].bay) === 'ready';
  }
  const boards = (doneOf(plan, width) - BOARDS_FROM) / (1 - BOARDS_FROM);
  return (tile: number) => cells[tile].bay !== plan.damagedBay && (tile + 1) / width <= boards;
}
function forget(picture: CrossingPicture) {
  for (const box of picture.bands) box.destroy({ children: true });
  picture.shade?.destroy();
}
export function forgetCrossings(v: View) {
  for (const picture of v.crossings.values()) forget(picture);
  v.crossings.clear();
  forgetFerry(v);
}

export function drawCrossings(v: View, t: Town, now: number) {
  const all = crossingsOf(t);
  if (!all.length && !v.crossings.size) return;
  const seen = new Set(all.map((c) => c.id));
  for (const [id, picture] of v.crossings)
    if (!seen.has(id)) {
      forget(picture);
      v.crossings.delete(id);
    }
  const screen = screenRect(v);
  const step = alphaStep(v, now);
  const foam = reducedMotion() ? 0 : Math.floor(v.life.clock / FOAM_TIME);
  for (const c of all) {
    const key = [v.turn, t.map.key, lookOf(t, c)].join('|');
    let picture = v.crossings.get(c.id);
    if (picture?.key !== key) {
      if (picture) forget(picture);
      picture = build(v, t, c, key);
      v.crossings.set(c.id, picture);
    }
    const isSeen = isOnScreen(screen, picture.bounds);
    // In the plans the lines on the streets lie below it.
    const wanted = isFlat(v) || isInTheWay(v, t, c) ? FADED : 1;
    picture.alpha += (wanted - picture.alpha) * (Math.abs(wanted - picture.alpha) < 0.02 ? 1 : step);
    for (const box of picture.bands) {
      box.visible = isSeen;
      box.alpha = picture.alpha;
    }
    if (picture.shade) Object.assign(picture.shade, { visible: isSeen, alpha: picture.alpha });
    if (!isSeen) continue;
    picture.foam.forEach((one, i) => {
      show(one, `${FOAM}${1 + ((foam + i) % 4)}_0_${sideOfFoam(v, t, c)}`);
    });
  }
}

const FOAM = 'pierfoam_';
/** Milliseconds of one picture of the water at a pier. */
const FOAM_TIME = 420;
const sideOfFoam = (v: View, t: Town, c: Crossing) =>
  spanOf(t, c).alongX ? headingTo(v, -1, 0) : headingTo(v, 0, -1);

/** A frame beside the way is about so many pixels high. */
const RAIL = 30;
/** Does this bridge hide the tile that the tool in the hand is about? */
function isInTheWay(v: View, t: Town, c: Crossing) {
  const { ghost, streets, remove, under } = v.hints;
  const tile = ghost ? tileAt(t, ghost.x, ghost.y) : (streets?.at(-1) ?? remove ?? under ?? -1);
  if (tile < 0 || c.kind === 'ferry' || crossingAt(t, tile)) return false;
  const { line } = spanOf(t, c);
  const place = (i: number) => {
    const [x, y] = xyOf(t, i);
    const [px] = project(v, t, x + 0.5, y + 0.5);
    return { depth: depthOf(v, t, x + 0.5, y + 0.5), column: px / TILE_X };
  };
  const own = place(tile);
  return line.water.some((i) => {
    const deck = place(i);
    const isBefore = Math.abs(deck.column - own.column) <= 1;
    return isBefore && hides(line.deck * LEVEL + RAIL, t.map.height[tile] * LEVEL, deck.depth - own.depth);
  });
}

/** The crossing under this point of the screen: its deck, its ramps and its piers. */
export function crossingUnder(v: View, t: Town, screenX: number, screenY: number): Crossing | undefined {
  const tile = tileUnder(v, t, screenX, screenY);
  return tile < 0 ? undefined : crossingAt(t, tile)?.crossing;
}

/** The whole crossing before anybody pays: one box for the layer of the ghost. */
export function ghostOf(v: View, t: Town, plan: CrossingPlan): Container | undefined {
  const span = findSpan(t.map, plan);
  if (!span) return undefined;
  const box = new Container();
  if (CROSSINGS[plan.kind].levels) box.addChild(drawShade(v, t, span, () => true));
  for (const { name, x, y, up } of partsOf(v, t, plan, span).sort((a, b) => a.depth - b.depth)) {
    const [px, py] = project(v, t, x, y, up);
    box.addChild(sprite(name, Math.round(px), Math.round(py)));
  }
  if (plan.kind === 'ferry') box.addChild(ferryGhost(v, t, span));
  return box;
}
