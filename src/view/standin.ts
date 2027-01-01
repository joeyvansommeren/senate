// Pictures that are made here because art/ does not have them: a plain block for a missing building,
// small heaps of goods, the garlands of the feast, and the old water channel. If art/ draws one of these names, that picture is used.
import { BUILDINGS } from '../data/buildings';
import { tileHash } from '../data/hash';
import { CHANNEL_TONES, FEAST_TONES, GOODS_TONES, RANK_TONES } from '../data/look';
import { COUNCIL_NAMES } from '../data/text/council';
import { ON_STONE } from '../data/text/rank';
import type { Ware } from '../data/wares';
import type { CouncilMember, Good, Kind } from '../sim/types';
import { TILE_X, TILE_Y } from './camera';

export interface Drawing {
  canvas: HTMLCanvasElement;
  /** The point that stands on the ground. */
  footX: number;
  footY: number;
}

export function drawStandIn(name: string): Drawing {
  const [kind, first, second] = name.split('_');
  if (kind === 'pile') return drawPile(first as Exclude<Good, Ware>, Number(second));
  if (kind === 'garland') return drawGarland(first === 'up');
  if (kind === 'petals') return drawPetals(Number(first));
  if (kind === 'rankstone') return drawRankStone(Number(first));
  if (kind === 'mist') return drawMist(Number(first), Number(second));
  if (kind === 'councilstone') return drawCouncilStone(first as CouncilMember);
  if (kind === 'channel') return drawChannel(first === 'wet', name.split('_').slice(2).map(Number));
  return drawBlock(name);
}

function newCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, pen: canvas.getContext('2d')! };
}

// ---------- a fall ----------
/** Pictures of the mist, one after the other. */
export const MIST_FRAMES = 8;
/** Mist and foam where water falls into other water. "levels" is the height of the fall. Each cloud and each drop goes up
 * slowly and is gone when the first picture comes again. */
function drawMist(levels: number, frame: number): Drawing {
  const [wide, high] = [36 + 12 * levels, 12 + 14 * levels];
  const { canvas, pen } = newCanvas(2 * wide, high + 44);
  const foot = high + 22;
  const chance = (n: number, k: number) => (tileHash(n * 7 + k * 131, k + 17) % 1009) / 1009;
  const ageOf = (n: number, k: number) => (chance(n, k) + frame / MIST_FRAMES) % 1;
  // Two throws added: more of it in the middle.
  const aside = (n: number, k: number) => chance(n, k) + chance(n, k + 1) - 1;
  // Foam on the water: short lines that drift away from the foot.
  for (let i = 0; i < 90 + 50 * levels; i++) {
    const age = ageOf(i, 6);
    const turn = chance(i, 7) * Math.PI * 2;
    const far = 0.1 + 0.75 * age;
    const [x, y] = [wide + Math.cos(turn) * wide * far, foot + Math.sin(turn) * 17 * far];
    pen.fillStyle = `rgba(222, 234, 227, ${(0.85 * (1 - age)).toFixed(3)})`;
    pen.fillRect(Math.round(x), Math.round(y), 2 + Math.round(4 * chance(i, 8)), 1);
  }
  for (let i = 0; i < 12 + 6 * levels; i++) {
    const age = ageOf(i, 10);
    const [x, y] = [wide + aside(i, 11) * wide * 0.6, foot - 2 - age * high * 0.6];
    const size = 7 + 9 * age;
    const cloud = pen.createRadialGradient(x, y, 0, x, y, size);
    cloud.addColorStop(0, `rgba(232, 239, 234, ${(0.3 * Math.sin(Math.PI * age)).toFixed(3)})`);
    cloud.addColorStop(1, 'rgba(232, 239, 234, 0)');
    pen.fillStyle = cloud;
    pen.fillRect(x - size, y - size, 2 * size, 2 * size);
  }
  for (let i = 0; i < 70 + 60 * levels; i++) {
    const age = ageOf(i, 1);
    const side = aside(i, 2) * (0.5 + 0.4 * age);
    const y = foot - age * high * (0.45 + 0.55 * chance(i, 4)) * (1 - 0.6 * Math.abs(side));
    pen.fillStyle = `rgba(240, 245, 240, ${(0.6 * Math.sin(Math.PI * age)).toFixed(3)})`;
    pen.fillRect(Math.round(wide + side * wide), Math.round(y), 1, 1);
  }
  return { canvas, footX: wide, footY: foot };
}

// ---------- a missing building ----------
function sizeOf(name: string) {
  const [kind, floors] = name.split('_');
  if (/^site\d/.test(kind)) return Number(kind[4]);
  if (kind === 'site') return Number(floors);
  if (kind.startsWith('home') || kind === 'arrive') return 2;
  if (kind.startsWith('temple')) return 4;
  if (/^god(altar|feast)?$/.test(kind)) return BUILDINGS[floors as Kind]?.size ?? 1;
  if (/^godsite\d/.test(kind)) return Number(kind[7]);
  return BUILDINGS[kind as Kind]?.size ?? 1;
}

/** A plain block with a name. */
function drawBlock(name: string): Drawing {
  const isShade = name.endsWith('_s');
  const size = sizeOf(name);
  const [halfWidth, halfHeight, up] = [size * 40, size * 20, isShade ? 0 : 14 + size * 8];
  const { canvas, pen } = newCanvas(halfWidth * 2, halfHeight * 2 + up);
  if (!isShade) {
    const middle = halfHeight + up;
    pen.fillStyle = '#a98f6b';
    pen.beginPath();
    for (const [x, y] of [
      [0, halfHeight],
      [halfWidth, 0],
      [halfWidth * 2, halfHeight],
      [halfWidth * 2, middle],
      [halfWidth, middle + halfHeight],
      [0, middle],
    ])
      pen.lineTo(x, y);
    pen.fill();
    pen.fillStyle = '#1d2427';
    pen.font = '11px sans-serif';
    pen.textAlign = 'center';
    pen.fillText(name, halfWidth, halfHeight + 4, halfWidth * 1.6);
  }
  return { canvas, footX: halfWidth, footY: halfHeight + up };
}

// ---------- heaps of goods ----------
// One piece of each good. 1 = light, 2 = middle, 3 = dark, 4 = line.
const PIECES: Record<Exclude<Good, 'stone' | 'vegetables' | Ware>, string[]> = {
  grain: ['..44...', '.4114..', '.41224.', '4122234', '4122234', '4222334', '.44444.'],
  barley: ['..44...', '.4114..', '.41224.', '4122234', '4122234', '4222334', '.44444.'],
  bread: ['..4444..', '.411224.', '41212234', '42222334', '.444444.'],
  beans: ['..44...', '.4114..', '.41224.', '4122234', '4122234', '4222334', '.44444.'],
  pork: ['..4444..', '.411224.', '4122234.', '42222344', '.444444.'],
  fish: ['..4444...', '.411224.4', '412222344', '.422334.4', '..4444...'],
  clay: ['...44...', '.441144.', '41122234', '42223334', '.444444.'],
  wood: ['.44444444.', '4114122224', '4134222224', '4114333334', '.44444444.'],
  pottery: ['.4444.', '..14..', '.4124.', '412234', '412234', '.4234.', '.4444.'],
  wool: ['.44.44..', '41142114', '41122224', '42222334', '.444444.'],
  cloth: ['.444444.', '41111124', '42222234', '43333334', '.444444.'],
  // A tall jar with a point, and a round one.
  beer: ['.4444.', '411224', '433334', '412234', '433334', '.4444.'],
  brick: ['.44444444.', '4111111114', '4222422224', '4333433334', '.44444444.'],
  bronze: ['.444444444.', '41111111114', '42222222234', '.444444444.'],
  marble: ['.44444444.', '4111111114', '4222222224', '4222222224', '4333333334', '.44444444.'],
  wine: ['.44.', '4124', '4124', '4234', '4234', '.44.'],
  // Small bars, one on the other.
  silver: ['.4444444.', '411111124', '.4444444.', '411111234', '.4444444.'],
  oil: ['..44..', '.4124.', '412234', '412234', '422334', '.4444.'],
};
/** Where the pieces lie, from back to front: in widths of a piece from the middle, and in rows above the ground. */
const HEAPS: Record<number, [x: number, row: number][]> = {
  1: [[0, 0]],
  2: [
    [0, 1],
    [-0.5, 0],
    [0.5, 0],
  ],
  3: [
    [-0.5, 1],
    [0.5, 1],
    [0, 2],
    [-1, 0],
    [0, 0],
    [1, 0],
  ],
};
/** "size" 1 to 3: a little, half, full. */
function drawPile(good: Exclude<Good, Ware>, size: number): Drawing {
  // These two have no heap of their own yet.
  const shape = good === 'stone' ? 'clay' : good === 'vegetables' ? 'beans' : good;
  const piece = PIECES[shape];
  const [width, height] = [piece[0].length, piece.length];
  const step = height - 3;
  const heap = HEAPS[size] ?? HEAPS[1];
  const wide = width * Math.min(3, Math.max(1, size));
  const high = height + step * Math.max(...heap.map(([, row]) => row));
  const { canvas, pen } = newCanvas(wide, high);
  for (const [x, row] of heap) {
    const left = Math.round(wide / 2 + (x - 0.5) * width);
    const top = high - height - row * step;
    piece.forEach((line, y) => {
      [...line].forEach((tone, i) => {
        if (tone === '.') return;
        pen.fillStyle = GOODS_TONES[shape][Number(tone) - 1];
        pen.fillRect(left + i, top + y, 1, 1);
      });
    });
  }
  return { canvas, footX: Math.floor(wide / 2), footY: high - 2 };
}

// ---------- the old channel ----------
const CHANNEL_HIGH = 4;
/**
 * One tile of a low stone channel. "sides" has one bit for each side of the picture to which it goes on:
 * 1 right-down, 2 left-down, 4 left-up, 8 right-up. "lifts" are the pixels that it rises or falls to each of them.
 */
function drawChannel(isWet: boolean, [sides, ...lifts]: number[]): Drawing {
  const room = Math.max(0, ...lifts.map(Math.abs));
  const { canvas, pen } = newCanvas(80, 40 + CHANNEL_HIGH + 2 * room);
  const liftAt = (a: number, b: number) => {
    // Either end must meet its neighbour across the full width of the
    // wall. Fade out the other arm of a sloping bend at that seam.
    const x = a > 0 ? 0 : 2;
    const y = b > 0 ? 1 : 3;
    const u = sides & (1 << x) ? 2 * Math.abs(a) : 0;
    const v = sides & (1 << y) ? 2 * Math.abs(b) : 0;
    return Math.round((lifts[x] * u * (1 - v) + lifts[y] * v * (1 - u)) / (1 - u * v));
  };
  const tones = CHANNEL_TONES;
  // Extend square courses from the middle. At a bend a cut corner block
  // closes the outer parapet and the two inner walls meet at a right angle.
  const away = (a: number, b: number) => {
    const x = Math.abs(a);
    const y = Math.abs(b);
    let far = Math.max(x, y, (x + y) * 0.6);
    if (sides & (a > 0 ? 1 : 4)) far = Math.min(far, y);
    if (sides & (b > 0 ? 2 : 8)) far = Math.min(far, x);
    return far;
  };
  // Paint from the far bank towards us. The top course stands two pixels
  // above the bed, so the near lip hides water and the far one casts shade.
  for (let y = 0; y < 40; y++)
    for (let x = 0; x < 80; x++) {
      const across = (x + 0.5 - 40) / 40;
      const down = (y + 0.5 - 20) / 20;
      const [a, b] = [(across + down) / 2, (down - across) / 2];
      if (Math.abs(a) > 0.5 || Math.abs(b) > 0.5) continue;
      const far = away(a, b);
      if (far > 0.236) continue;
      const bed = far < 0.131;
      const behind = away(a - 0.045, b - 0.045) > far;
      // Keep the outside corner block whole. In the straight runs,
      // carry the cross joints down each exposed face of the parapet.
      const along =
        sides === 5 ? Math.abs(a) : sides === 10 ? Math.abs(b) : Math.max(Math.abs(a), Math.abs(b));
      const joint = Math.abs(along - 0.25) < 0.014 || along > 0.486 || along < 0.014;
      const left = away(a, b - 0.035) < far;
      const base = y + room + CHANNEL_HIGH - liftAt(a, b);
      const high = bed ? 2 : CHANNEL_HIGH;
      for (let up = 0; up <= high; up++) {
        let tone = left ? tones.light : tones.shade;
        if (bed) {
          const shadow = behind && far > 0.058;
          tone = isWet ? (shadow ? tones.wetDark : tones.wet) : shadow ? tones.dryDark : tones.dry;
        } else if (up === high) {
          tone = joint ? tones.shade : far < 0.157 || far > 0.222 ? tones.topDark : tones.top;
        } else if (joint || up === 0) tone = tones.shade;
        else if (up === high - 1) tone = left ? tones.topDark : tones.light;
        pen.fillStyle = tone;
        pen.fillRect(x, base - up, 1, 1);
      }
    }
  return { canvas, footX: 40, footY: 20 + room + CHANNEL_HIGH };
}

// ---------- the stone at the gate ----------
/** Letters of three by five dots, one text for each row. */
const LETTERS: Record<string, string[]> = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  C: ['.##', '#..', '#..', '#..', '.##'],
  E: ['###', '#..', '##.', '#..', '###'],
  F: ['###', '#..', '##.', '#..', '#..'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  I: ['#', '#', '#', '#', '#'],
  L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
  N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  P: ['##.', '#.#', '##.', '#..', '#..'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
};
const LETTER_HIGH = 5;
/** Rough stone, cut stone, stone with a foot and a cornice, and marble under a wreath. */
const STONES = [
  { high: 13, side: 4, foot: 0, cornice: 0 },
  { high: 16, side: 5, foot: 2, cornice: 0 },
  { high: 21, side: 5, foot: 3, cornice: 2 },
  { high: 24, side: 6, foot: 3, cornice: 3 },
];
/** The rank of the town, as a stone cutter writes it. */
const drawRankStone = (rank: number) => drawStone(ON_STONE[rank - 1], STONES[rank - 1], rank);
/** Low and narrow, with the name of a member of the council on it. */
const drawCouncilStone = (member: CouncilMember) =>
  drawStone(COUNCIL_NAMES[member].mark, { high: 9, side: 3, foot: 0, cornice: 0 }, 0);

/** The front looks at the player. The ground point is the middle of the foot. */
function drawStone(
  words: string,
  { high, side, foot, cornice }: (typeof STONES)[number],
  rank: number,
): Drawing {
  const wide = [...words].reduce((sum, letter) => sum + LETTERS[letter][0].length + 1, -1);
  const width = wide + 6;
  const isMarble = rank === STONES.length;
  const tones = isMarble ? RANK_TONES.marble : RANK_TONES.stone;
  const edge = 2;
  const { canvas, pen } = newCanvas(width + side + 2 * edge, high + side + 6);
  const top = side + 6;
  const box = (x: number, y: number, w: number, h: number, tone: string) => {
    pen.fillStyle = tone;
    pen.fillRect(edge + x, y, w, h);
  };
  /** A block with its front, its upper side and its right side. "out" makes it wider on all sides. */
  const block = (y: number, h: number, out: number) => {
    for (let i = side; i > 0; i--) {
      box(i - out, y - Math.ceil(i / 2), width + 2 * out, 1, tones.top);
      box(width + out + i - 1, y - Math.ceil(i / 2), 1, h, tones.side);
    }
    box(-out, y, width + 2 * out, h, tones.front);
    box(-out, y, width + 2 * out, 1, tones.light);
    box(-out, y + h - 1, width + 2 * out, 1, tones.shade);
  };
  block(top, high, 0);
  if (foot) block(top + high - foot, foot, 1);
  if (cornice) block(top, cornice, 1);
  // Old stone is never even.
  for (let i = 0; i < width; i++)
    if (tileHash(i, rank) % 4 === 0)
      box(i, top + cornice + 1 + (tileHash(i, rank + 9) % (high - cornice - foot - 2)), 1, 1, tones.grain);
  const line = top + cornice + Math.round((high - cornice - foot - LETTER_HIGH) / 2);
  let x = 3;
  for (const letter of words) {
    LETTERS[letter].forEach((dots, y) => {
      [...dots].forEach((dot, i) => {
        if (dot === '#') box(x + i, line + y, 1, 1, RANK_TONES.letters);
      });
    });
    x += LETTERS[letter][0].length + 1;
  }
  if (isMarble) {
    // A wreath hangs over the upper edge.
    const [leaf, light, dark] = FEAST_TONES.leaves;
    for (let i = 0; i <= width; i += 2) {
      const sag = Math.round(4 * (1 - (2 * i) / width) ** 2);
      box(i - 1, top - 1 + 3 - sag, 2, 2, [leaf, light, dark][i % 3]);
      if (i % 6 === 0) box(i, top + 3 - sag, 1, 1, FEAST_TONES.flowers[(i / 6) % 3]);
    }
  }
  return { canvas, footX: edge + Math.round((width + side) / 2), footY: top + high - Math.round(side / 4) };
}

// ---------- the feast ----------
const POLE = 24;
/** Pixels that a garland hangs down in its middle. */
const SAG = 9;
/** A garland from one pole to the next, one tile to the right. It goes up or down with the side of the tile. The
 * ground point is the foot of the left pole. */
function drawGarland(goesUp: boolean): Drawing {
  const { canvas, pen } = newCanvas(TILE_X + 7, POLE + TILE_Y + 6);
  const footX = 3;
  const footY = goesUp ? canvas.height - 1 : POLE + 5;
  const slope = goesUp ? -TILE_Y / TILE_X : TILE_Y / TILE_X;
  const { leaves, flowers, pole, poleDark } = FEAST_TONES;
  const dot = (x: number, y: number, size: number, colour: string) => {
    pen.fillStyle = colour;
    pen.fillRect(x, Math.round(y), size, size);
  };
  for (const x of [0, TILE_X]) {
    const foot = Math.round(footY + slope * x);
    pen.fillStyle = pole;
    pen.fillRect(footX + x, foot - POLE, 1, POLE);
    pen.fillStyle = poleDark;
    pen.fillRect(footX + x + 1, foot - POLE, 1, POLE);
  }
  for (let i = 0; i <= TILE_X; i++) {
    const part = i / TILE_X;
    const y = footY - POLE + 3 + slope * i + SAG * 4 * part * (1 - part);
    dot(footX + i, y + (i % 3 === 0 ? 1 : 0), 2, leaves[i % 3]);
    dot(footX + i, y + 1, 1, leaves[(i * 2) % 3]);
    if (i % 6 === 3) dot(footX + i, y, 2, flowers[Math.floor(i / 6) % 3]);
  }
  // A small bunch on each pole.
  for (const x of [0, TILE_X]) {
    const top = Math.round(footY + slope * x) - POLE;
    dot(footX + x - 2, top, 5, leaves[0]);
    dot(footX + x - 1, top - 1, 3, leaves[1]);
    dot(footX + x - 1, top + 1, 2, flowers[0]);
    dot(footX + x + 1, top, 2, flowers[1]);
    dot(footX + x, top + 3, 2, flowers[2]);
  }
  return { canvas, footX, footY };
}

const PETALS = 34;
/** Petals on one tile of the street. "seed" gives another handful. */
function drawPetals(seed: number): Drawing {
  const { canvas, pen } = newCanvas(2 * TILE_X, 2 * TILE_Y);
  for (let i = 0; i < PETALS; i++) {
    const a = tileHash(i, seed * 7 + 1) % 1000;
    const b = tileHash(i + 50, seed * 7 + 2) % 1000;
    const x = TILE_X + ((a - b) / 1000) * TILE_X * 0.92;
    const y = ((a + b) / 1000) * TILE_Y * 0.92;
    pen.fillStyle = FEAST_TONES.flowers[i % 5 === 4 ? 2 : i % 5 === 3 ? 1 : 0];
    pen.fillRect(Math.round(x), Math.round(y), 2, i % 4 ? 1 : 2);
  }
  return { canvas, footX: TILE_X, footY: TILE_Y };
}
