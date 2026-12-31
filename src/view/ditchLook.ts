// What the picture must know about the ditches in the fields: which sides of a tile a ditch crosses, which way the water
// goes, and how high it stands. land.ts draws it on flat ground and relief.ts on a slope, both with cutThrough().
import { WATER as RULES } from '../data/irrigation';
import { today } from '../sim/calendar';
import { drainage } from '../sim/ditches';
import { waterNow } from '../sim/irrigation';
import type { Town } from '../sim/town';
import type { Ditch } from '../sim/types';

export type Line = Ditch;
/** Dry, low in summer, and full. */
export const LEVELS = { dry: 0, low: 1, full: 2 } as const;
export interface Cut {
  /** The sides of the tile that the ditch crosses, as bits: +x, +y, -x, -y on the map. */
  ways: number;
  /** The side to which the water goes, or -1 at the end of a ditch. */
  out: number;
  level: number;
}

const NO_LINES: Line[] = [];
const NO_TROUGHS: number[] = [];
export const ditchLines = (t: Town) => t.state.freePlay?.irrigation?.ditches ?? NO_LINES;
export const troughsOf = (t: Town) => t.state.freePlay?.irrigation?.troughs ?? NO_TROUGHS;
/** May people dig ditches here, or did they? */
export const hasFieldWater = (t: Town) => t.rules.water || ditchLines(t).length > 0;
/** In summer the river is low, and so is the water in the ditches. The rules do not know this: it is only picture. */
const LOW_MONTHS = [6, 7, 8];
/** How high the water stands in each of these ditches. One that nobody dug yet is full. */
function levelsOf(t: Town, lines: Line[]) {
  if (!lines.length) return [];
  const isLow = LOW_MONTHS.includes(today(t).month);
  const { intakes } = waterNow(t);
  return lines.map((line) => {
    if (intakes.find((intake) => intake.line === line)?.supply === false) return LEVELS.dry;
    return isLow && !line.tower ? LEVELS.low : LEVELS.full;
  });
}

/** Would these two look the same? */
export const isSameCut = (a?: Cut, b?: Cut) =>
  a === b || (!!a && !!b && a.ways === b.ways && a.out === b.out && a.level === b.level);

/** The ditch on each tile of these lines. */
export function cutsFor(t: Town, lines: Line[]) {
  const { size } = t.map;
  const cuts = new Map<number, Cut>();
  const steps = [1, size, -1, -size];
  const levels = levelsOf(t, lines);
  for (const [n, line] of lines.entries()) {
    const level = levels[n];
    const way = [line.source, ...line.tiles, ...(line.outlet === undefined ? [] : [line.outlet])];
    way.forEach((tile, i) => {
      const cut = cuts.get(tile) ?? { ways: 0, out: -1, level };
      const back = i ? steps.indexOf(way[i - 1] - tile) : -1;
      const on = i + 1 < way.length ? steps.indexOf(way[i + 1] - tile) : -1;
      if (back >= 0) cut.ways |= 1 << back;
      if (on >= 0) cut.ways |= 1 << on;
      // Where two lines meet, the first one says where the water goes.
      if (cut.out < 0) cut.out = on;
      cut.level = Math.max(cut.level, level);
      cuts.set(tile, cut);
    });
  }
  return cuts;
}

const known = new WeakMap<Town, { key: string; cuts: Map<number, Cut> }>();
/** The ditch on each tile. The tile of the river at its head has one too: there the water comes in. */
export function cutsOf(t: Town): Map<number, Cut> {
  const lines = ditchLines(t);
  const key = `${t.revision} ${levelsOf(t, lines).join('')}`;
  const old = known.get(t);
  if (old?.key === key) return old.cuts;
  const cuts = cutsFor(t, lines);
  known.set(t, { key, cuts });
  return cuts;
}

/** A marsh dries in a year, and shows it in four steps: fewer pools, fewer reeds, bare mud with weeds, and a field. */
export const DRY_STEPS = 4;
export const dryStep = (t: Town, tile: number) => Math.floor((drainage(t, tile) * DRY_STEPS) / RULES.drain);
/** The tiles that dry, and how far they are, 1 to 4. The same map comes back until a tile goes one step further. */
const drying = new WeakMap<Town, { key: string; steps: Map<number, number> }>();
export function dryStepsOf(t: Town) {
  const steps = new Map<number, number>();
  for (const tile of Object.keys(t.state.freePlay?.drained ?? {}).map(Number)) {
    const step = dryStep(t, tile);
    if (step) steps.set(tile, step);
  }
  const key = [...steps].join(';');
  const old = drying.get(t);
  if (old?.key === key) return old.steps;
  drying.set(t, { key, steps });
  return steps;
}

/** The ground on both sides of the ditch, so many tiles wide, has long green grass. */
const GREEN_WIDE = 3.6;
/** How green the ground is at a corner of the tiles, 0 to 1: strong beside the ditch, and soft at the end. */
export function greenBeside(t: Town): Map<number, number> {
  const { size, height } = t.map;
  const green = new Map<number, number>();
  for (const [tile, { level }] of cutsOf(t)) {
    if (level === LEVELS.dry) continue;
    const [x, y] = [tile % size, Math.floor(tile / size)];
    for (let j = Math.max(0, y - 3); j <= Math.min(size, y + 4); j++)
      for (let i = Math.max(0, x - 3); i <= Math.min(size, x + 4); i++) {
        // Water does not climb.
        const beside =
          Math.min(size - 1, j - (j > y ? 1 : 0)) * size + Math.min(size - 1, i - (i > x ? 1 : 0));
        if (height[beside] > height[tile]) continue;
        const far = Math.hypot(i - x - 0.5, j - y - 0.5);
        const much = Math.min(1, 1.35 * (1 - far / GREEN_WIDE));
        const at = j * (size + 1) + i;
        if (much > (green.get(at) ?? 0)) green.set(at, much);
      }
  }
  return green;
}

/** The number of a tile for the program of land.ts: the turned sides, the level, and the side to which the water goes.
 * Smaller numbers are a worn path. */
export const cutNumber = ({ ways, out, level }: Cut, turn: number) => {
  let sides = 0;
  for (let k = 0; k < 4; k++) if (ways & (1 << k)) sides |= 1 << ((k + turn) % 4);
  return 32 + sides + 64 * level + 256 * (out < 0 ? 4 : (out + turn) % 4);
};

// ---------- the ditch on a slope ----------
/** The rows of colours in land.ts. */
const [EARTH, MUD, WATER] = [8, 13, 15];
const TURN_SIDES = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
/** The place in a ditch: tiles from its middle line, and tiles along it, more and more down the stream. The same as
 * inDitch() in land.ts, with sides that are turned already. */
function inDitch(u: number, v: number, ways: number, out: number): [aside: number, along: number] {
  if ([3, 6, 12, 9].includes(ways)) {
    const [x, y] = [Math.abs(u - (ways & 1 ? 1 : 0)), Math.abs(v - (ways & 2 ? 1 : 0))];
    const along = Math.atan2(x, y) / 2;
    return [Math.hypot(x, y) - 0.5, out === 1 || out === 3 ? along : Math.PI / 4 - along];
  }
  const [x, y] = [u - 0.5, v - 0.5];
  let best: [number, number] = [Math.hypot(x, y), 0];
  let near = Number.POSITIVE_INFINITY;
  TURN_SIDES.forEach(([dx, dy], k) => {
    if (!(ways & (1 << k))) return;
    const far = x * dx + y * dy;
    const on = Math.min(0.8, Math.max(0, far));
    const d = Math.hypot(x - dx * on, y - dy * on);
    if (d >= near) return;
    near = d;
    best = [d * Math.sign(x * dy - y * dx + 0.0001), k === out ? 0.5 + far : 0.5 - far];
  });
  return best;
}

// Water in a ditch on or beside a slope moves too. The picture of the cliffs holds only where a pixel lies in the stream,
// and its program draws the lines, see relief.ts.
/** Marks in the place of a row of colours: calm water, and water that runs down. */
export const STREAM = { calm: 24, quick: 25 } as const;
/** After so many pixels along a ditch its lines come back, and they lie in so many lanes. */
export const LINES = { long: 20, lanes: 3 } as const;
const wrap = (n: number, size: number) => ((n % size) + size) % size;
const streamNumber = (aside: number, along: number, isLight: boolean) =>
  wrap(Math.floor(along * 40), LINES.long) +
  LINES.long * (wrap(Math.floor(aside * 40), LINES.lanes) + (isLight ? LINES.lanes : 0));

/** What ditch() in land.ts draws, for a pixel of a tile that relief.ts draws: a row and a number of its colours, or
 * nothing for grass. "chance" is a number from 0 to 1 for this pixel. Water gives a mark of STREAM. */
export function cutThrough(
  number: number,
  u: number,
  v: number,
  cloud: number,
  grain: number,
  chance: number,
  isFalling: boolean,
): [row: number, number: number] | undefined {
  const ways = number & 15;
  const level = (number >> 6) & 3;
  const out = number >> 8;
  const uneven = (cloud - 0.5) * 0.11 + (grain - 0.5) * 0.035;
  const d = Math.abs(inDitch(u, v, ways, out)[0]) + uneven;
  if (d > 0.15) return d < 0.15 + 0.1 * cloud * chance ? [EARTH, chance < 0.5 ? 0 : 1] : undefined;
  const down = [6, 5, 3][level] / 40;
  const [aside, along] = inDitch(u - down, v - down, ways, out);
  const e = Math.abs(aside) + uneven;
  const foot = [0, 0.075, 0.14][level];
  if (e > 0.145) return [MUD, d > 0.125 ? 3 : chance < 0.4 ? 0 : 1];
  if (e > foot) return [MUD, level && e < foot + 0.03 ? 5 : 1 + Math.floor(chance * 2.9)];
  if (e > foot - 0.028) return [WATER, 13];
  return [isFalling ? STREAM.quick : STREAM.calm, streamNumber(aside, along, cloud > 0.6)];
}
