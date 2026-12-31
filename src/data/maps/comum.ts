// Comum on the Larian lake, for free play: the first large map. A long lake lies between steep shores. Its last bay ends
// below the town, and a narrow water joins that bay to the wide lake, where an arm goes north between the mountains.
// Level ground is scarce: a strip at the bay, two terraces above it, and a plain with wheat behind the hills in the south.
// The real lake has the same moods, and another shape.
import type { MapDef } from '../../sim/types';
import { tileHash } from '../hash';
import { TERRAIN } from '../terrain';
import {
  type ClayBank,
  farFrom,
  inRect,
  isBeforeClay,
  isClay,
  isClayRim,
  lineAlong,
  oval,
  type Rect,
  rough,
  treeMap,
  waves,
} from './shape';

const SIZE = 128;
const at = (x: number, y: number) => y * SIZE + x;
type Point = [x: number, y: number];
type Oval = [cx: number, cy: number, rx: number, ry: number];
const inOne = (ovals: Oval[], x: number, y: number) => Math.max(...ovals.map((o) => oval(x, y, ...o)));
const isOneOf = (tiles: Point[], x: number, y: number) => tiles.some(([a, b]) => a === x && b === y);

/** Remembers the answer for each tile of the map: neighbours ask for the same tile again and again, and the page waits for
 * the land when it starts. */
function once(find: (x: number, y: number) => number) {
  const known = new Float64Array(SIZE * SIZE).fill(Number.NaN);
  return (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return find(x, y);
    const tile = at(x, y);
    if (Number.isNaN(known[tile])) known[tile] = find(x, y);
    return known[tile];
  };
}

// ---------- the plan ----------
const GATE_ROW = 72;
const FAMILY = { x: 121, y: 69 };
const TOWER = { x: 110, y: 31 };
/** Here nothing is in the way of the first streets and homes. */
const FIRST_STREETS: Rect = [100, 64, 28, 13];

/** Where mules go, no tree stands and no rock lies: over the pass under the snow to the far shelf, which is the only way
 * there on dry feet, and into the high meadows in the south-west. */
const TRACKS: Point[][] = [
  [
    [100, 50],
    [92, 52],
  ],
  [
    [70, 58],
    [69, 54],
    [66, 53],
    [61, 47],
    [55, 41],
    [50, 38],
    [47, 32],
  ],
  [
    [55, 41],
    [54, 47],
  ],
  [
    [106, 44],
    [105, 36],
    [106, 29],
  ],
  [
    [98, 33],
    [90, 31],
    [84, 26],
    [80, 20],
    [68, 24],
    [58, 32],
    [56, 37],
  ],
  // To the narrow water, from the town and on the far side.
  [
    [84, 73],
    [76, 71],
    [70, 69],
    [69, 64],
  ],
  // From the ferry on the north arm to the far shelf, and on the other side up to the oaks.
  [
    [41, 43],
    [46, 40],
    [55, 41],
  ],
  [
    [28, 42],
    [22, 42],
    [17, 42],
  ],
  [
    [84, 77],
    [72, 78],
    [62, 77],
    [55, 80],
    [46, 80],
    [36, 82],
    [25, 80],
    [16, 80],
  ],
  [
    [47, 66],
    [47, 80],
  ],
  [
    [98, 82],
    [106, 87],
    [117, 87],
  ],
  [
    [46, 80],
    [50, 90],
    [58, 98],
  ],
];
const trackTiles = new Set(
  TRACKS.flatMap((track) => {
    const [xs, ys] = [track.map(([x]) => x), track.map(([, y]) => y)];
    const [left, top] = [Math.floor(Math.min(...xs)) - 1, Math.floor(Math.min(...ys)) - 1];
    const [wide, high] = [Math.max(...xs) + 2 - left, Math.max(...ys) + 2 - top];
    return Array.from({ length: Math.ceil(wide) * Math.ceil(high) }, (_, i): Point => {
      return [left + (i % Math.ceil(wide)), top + Math.floor(i / Math.ceil(wide))];
    }).filter(([x, y]) => farFrom(track, x, y) < 1);
  }).map(([x, y]) => at(x, y)),
);
const isTrack = (x: number, y: number) => trackTiles.has(at(x, y));

// ---------- water ----------
/** Round places in a row, with their half width: the lake is as wide as the widest one that reaches a tile. */
type Pearl = [x: number, y: number, r: number];
const LAKE: Pearl[][] = [
  // From the far west end to the narrow water, and behind it the bay of the town.
  [
    [9, 51, 3.2],
    [17, 53, 5.4],
    [28, 52, 7],
    [39, 54, 8.6],
    [50, 56, 8.4],
    [59, 58, 6],
    [66, 60, 1.7],
    [70, 60.5, 1.7],
    [76, 61, 4.4],
    [83, 63, 6],
    [90, 65, 5.4],
    [95.5, 66, 3.6],
  ],
  // The north arm. It goes on beyond the edge of the map, and there the barges come from.
  [
    [36, 48, 7.4],
    [34, 38, 5],
    [30, 27, 4.4],
    [31, 15, 4],
    [28, 5, 4.4],
    [27, -4, 5],
  ],
];
const ISLAND: Oval = [49, 55.4, 4.6, 2.6];
/** More than 0 on the lake: tiles from the shore. */
const inLake = once((x, y) => {
  const [a, b] = [x + 1.3 * waves(x, y, 6, 101), y + 1.3 * waves(x, y, 6, 102)];
  let most = -99;
  for (const arm of LAKE)
    for (let i = 1; i < arm.length; i++) {
      const [ax, ay, ar] = arm[i - 1];
      const [bx, by, br] = arm[i];
      const [dx, dy] = [bx - ax, by - ay];
      const along = Math.min(1, Math.max(0, ((a - ax) * dx + (b - ay) * dy) / (dx * dx + dy * dy)));
      most = Math.max(most, ar + (br - ar) * along - Math.hypot(a - ax - along * dx, b - ay - along * dy));
    }
  // The narrow water keeps its width, so that a bridge can always go there.
  return most + (x > 63 && x < 73 ? 0.2 : 0.7) * waves(x, y, 3.4, 103);
});
const isIsland = (x: number, y: number) =>
  Math.abs(x - ISLAND[0]) < 7 && oval(x, y, ...ISLAND) + 0.16 * waves(x, y, 3, 104) > 0;

/** One tile wide, from the snow to the bay. It falls over every step on its way. */
const BROOK = lineAlong(
  [
    [104, 17],
    [104, 22],
    [101, 22],
    [101, 26],
    [99, 26],
    [99, 30],
    [98, 30],
    [98, 34],
    [96, 34],
    [96, 38],
    [97, 38],
    [97, 42],
    [95, 42],
    [95, 45],
    [93, 45],
    [93, 49],
    [94, 49],
    [94, 53],
    [96, 53],
    [96, 57],
    [95, 57],
    [95, 63],
  ],
  SIZE,
);
/** Another one crosses the high meadows, and falls straight down into the lake. */
const WEST_BROOK = lineAlong(
  [
    [18, 91],
    [18, 87],
    [20, 87],
    [20, 84],
    [24, 84],
    [24, 81],
    [22, 81],
    [22, 75],
    [25, 75],
    [25, 70],
    [27, 70],
    [27, 66],
    [26, 66],
    [26, 57],
  ],
  SIZE,
);
const BROOKS = new Set([...BROOK, ...WEST_BROOK]);
const isBrook = (x: number, y: number) => BROOKS.has(at(x, y)) && inLake(x, y) <= 0;
/** Streets cross the brook here. */
const FORDS: Point[] = [
  [95, 61],
  [94, 51],
  [97, 40],
  [98, 32],
  [22, 78],
];
/** The old channel takes its water where the brook turns, and comes down one level to the tower. */
const CHANNEL = lineAlong(
  [
    [103, 23],
    [106, 23],
    [106, 27],
    [113, 27],
    [113, 32],
    [112, 32],
  ],
  SIZE,
);
const isWater = (x: number, y: number) => (inLake(x, y) > 0 && !isIsland(x, y)) || isBrook(x, y);

// ---------- mountains ----------
const MOUNTAINS: Oval[] = [
  // The one that stands in the lake, across the bay from the town. Its ridge closes the shore and goes up to the pass: who
  // wants the far shore builds a bridge at its foot, or walks twice as far.
  [78, 49, 10.5, 7],
  [80, 40, 8, 8],
  [77, 33, 6, 5],
  // The range in the north, with a gap.
  [61, 10, 14, 7.5],
  [88, 8, 12, 6],
  [112, 7, 8, 4.6],
  // West of the north arm.
  [11, 24, 8.5, 13],
  [46, 14, 5, 6],
  // Over the high meadows in the south-west.
  [9, 103, 7, 11],
];
const isMountain = (x: number, y: number) =>
  inOne(MOUNTAINS, x, y) + 0.2 * waves(x, y, 4, 105) > 0 &&
  inLake(x, y) < -2.6 &&
  !isWaterNear(x, y) &&
  !isTrack(x, y);
const isWaterNear = (x: number, y: number) =>
  [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => BROOKS.has(at(x + dx, y + dy))));

// ---------- height ----------
/** Tiles from the lake. */
const fromLake = (x: number, y: number) => -inLake(x, y);
/** The terraces of the town: each line is the edge of one, from the bay up to the mountains. */
const TERRACES = [
  { y: 61.2, swings: 1.5, seed: 106 },
  { y: 46, swings: 2, seed: 107 },
  { y: 36.5, swings: 3.2, seed: 108 },
  { y: 25.5, swings: 3, seed: 109 },
];
function townSide(x: number, y: number) {
  if (y > 66 || x < 66) return 0;
  // In the west the terraces run out against the mountain in the lake.
  const west = 0.24 * Math.max(0, 94 - x);
  return TERRACES.filter(
    ({ y: line, swings, seed }) =>
      y < line - west + swings * waves(x, 0, 10, seed) + 0.8 * waves(x, 0, 3.6, seed),
  ).length;
}
/** The far shore, behind the mountain in the lake: a shelf in the sun, and steps above it. Beside the north arm the rock
 * goes straight up. */
function farShore(x: number, y: number) {
  if (x >= 70 || y > 58 || x < 30) return 0;
  const far = fromLake(x, y) + 1.5 * waves(x, y, 6, 110);
  const steep = y < 30 ? 3.4 : 1;
  return far > 15 / steep ? 3 : far > 8 / steep ? 2 : fromLake(x, y) > 1.3 ? 1 : 0;
}
/** Two shoulders of rock at the narrow water. A deck lies level between them, high enough to be seen from the town. */
const SHOULDERS: Oval[] = [
  [69, 56, 5.4, 4.2],
  [68, 65.5, 4.8, 3],
];
const isShoulder = (x: number, y: number) => inOne(SHOULDERS, x, y) > 0;
/** The foot of the mountain: rock that goes straight into the bay, so nobody walks along the shore. */
const CRAG: Oval = [81, 54, 8.4, 6];
/** The heights in the south-west: straight up from the lake, and down to the plain in wide steps. */
function highMeadows(x: number, y: number) {
  if (y < 56) return 0;
  const much = oval(x, y, 26, 79, 43, 34) + 0.1 * waves(x, y, 7, 111);
  const land = much > 0.42 ? 3 : much > 0.22 ? 2 : much > 0.03 ? 1 : 0;
  // The slope over the beach grows wider as it climbs.
  const isWayUp = Math.abs(x - BEACH[0] - 0.5 + 2.2 * waves(x, y, 5, 122)) < 4 + 0.35 * (y - BEACH[1]);
  return isWayUp ? Math.min(land, wayUp(x, y)) : land;
}
/** A beach in the steep south shore, and the only way up from it: one step after the other. */
const BEACH: Oval = [47, 66.5, 7.4, 4.2];
/** Another one below the shelf on the far shore. */
const FAR_BEACH: Oval = [53, 47, 5.4, 3.4];
const wayUp = (x: number, y: number) => {
  const [cx, cy, , ry] = BEACH;
  return Math.max(0, Math.ceil((Math.hypot((x - cx) * 0.6, y - cy) - ry + 1.3 * waves(x, y, 4, 123)) / 2.6));
};
/** Hills with oaks between the bay and the plain. The road goes between them. */
function southHills(x: number, y: number) {
  const much = inOne(
    [
      [115, 87, 14, 6.5],
      [83, 86, 12, 5.5],
      [73, 114, 8, 6],
    ],
    x,
    y,
  );
  return much + 0.16 * waves(x, y, 5, 112) > 0.42 ? 2 : much + 0.16 * waves(x, y, 5, 112) > 0 ? 1 : 0;
}
/** West of the north arm the mountain stands on high ground. At its south end wide steps go up from a beach. */
function westShore(x: number, y: number) {
  if (x >= 32 || y >= 50) return 0;
  const edge = 26 + 2 * waves(0, y, 6, 113);
  // The street from the ferry goes up here, one step after the other.
  if (Math.abs(y - 42) < 4)
    return Math.max(0, Math.min(2, Math.ceil((23.5 + waves(0, y, 3, 127) - x) / 2.8)));
  return Math.max(0, Math.min(y > 35 ? 2 : 3, Math.ceil((edge - x) / 2.2), Math.ceil((48 - y) / 2.4)));
}
/** Two beaches on both sides of the north arm: the place for a long ferry. */
const ARM_BEACHES: Oval[] = [
  [27, 42, 3.6, 3],
  [42.5, 42.5, 3, 3],
];
const isBeach = (x: number, y: number) =>
  [BEACH, FAR_BEACH, ...ARM_BEACHES].some((beach) => oval(x, y, ...beach) + 0.22 * waves(x, y, 3, 124) > 0);

const heightAt = once((x, y) => {
  if (isIsland(x, y)) return oval(x, y, ...ISLAND) > 0.45 ? 1 : 0;
  if (inLake(x, y) > 0) return 0;
  if (inRect(FIRST_STREETS, x, y) || (y >= GATE_ROW - 1 && y <= GATE_ROW + 1 && x > 100)) return 0;
  if (isBeach(x, y)) return 0;
  if (oval(x, y, ...CRAG) + 0.24 * waves(x, y, 4, 126) > 0) return 3;
  if (isShoulder(x, y)) return 1;
  const land = Math.max(townSide(x, y), farShore(x, y), highMeadows(x, y), southHills(x, y), westShore(x, y));
  return inRect([TOWER.x, TOWER.y, 3, 2], x, y, 1) ? 3 : land;
});

// ---------- what lies on the land ----------
const CLAY: ClayBank[] = [
  {
    clay: [
      [117, 48],
      [118, 48],
      [119, 48],
      [117, 47],
      [118, 47],
      [118, 46],
    ],
    front: [117, 49, 3, 1],
  },
  {
    clay: [
      [56, 37],
      [57, 37],
      [58, 37],
      [57, 36],
      [58, 36],
    ],
    front: [56, 38, 3, 1],
  },
];
/** All wheat land lies in the south, behind the hills. */
const FIELDS: Rect[] = [
  [92, 92, 8, 4],
  [103, 95, 7, 5],
  [84, 104, 8, 4],
  [97, 107, 7, 7],
  [112, 109, 7, 4],
];
const OAK_WOODS: Oval[] = [
  [118, 41, 7, 4],
  [114, 86, 11, 4.6],
  [82, 86, 9, 3.6],
  [52, 96, 8, 6],
  [44, 31, 5, 4],
  // Across the north arm.
  [11, 42, 7, 3.4],
];
const PINE_WOODS: Oval[] = [
  [92, 27, 6, 6],
  [120, 27, 7, 5],
  [84, 20, 9, 3.4],
  [58, 25, 6, 4],
  [24, 76, 9, 5],
  [66, 50, 3, 3],
  [14, 88, 5, 7],
];
const OTHER_WOODS: Oval[] = [
  [112, 60, 5, 1.6],
  [86, 55, 4, 3],
  [64, 72, 6, 4],
  [78, 78, 5, 2.4],
  [121, 104, 5, 6],
  [70, 100, 4, 5],
  [96, 120, 8, 4],
  [40, 116, 10, 5],
  [60, 120, 5, 4],
];
const MEADOWS: Oval[] = [
  // The meadow above the town, and the one over that.
  [104, 41, 8, 4.6],
  [106, 28, 8, 3.4],
  // The far shore.
  [52, 40, 7, 3.6],
  [20, 40, 4, 3.4],
  // The high meadows.
  [36, 84, 11, 7],
  [26, 95, 9, 6],
  [48, 82, 6, 5],
  // Beside the road to the plain, and in the plain.
  [99, 84, 3, 4],
  [84, 97, 5, 3],
  [110, 118, 8, 4],
  [58, 108, 5, 4],
];
const DRY: Oval[] = [
  [103, 53, 4, 2],
  [62, 40, 3, 4],
  [38, 74, 6, 3],
  [66, 86, 4, 5],
  [122, 80, 5, 2],
];
const MARSH: Oval[] = [
  [82, 72, 6.4, 2.6],
  [8, 55, 5, 4],
  [88, 113, 3.6, 2.4],
];
/** Schools of fish: in the bay, behind the narrow water, at the island and below the far shelf. */
const FISH: Point[][] = [
  [
    [91, 65],
    [92, 65],
    [92, 66],
    [93, 65],
  ],
  [
    [75, 64],
    [76, 64],
    [76, 65],
    [77, 64],
  ],
  [
    [42, 60],
    [43, 60],
    [43, 61],
    [44, 60],
  ],
  [
    [47, 49],
    [48, 49],
    [47, 50],
    [46, 49],
  ],
];
const OLD_OAKS: Point[] = [
  [108, 62],
  [125, 66],
  [103, 78],
  [98, 90],
  [109, 93],
  [90, 101],
  [73, 113],
  [34, 79],
  [41, 87],
  [30, 90],
  [55, 43],
  [48, 55],
  [50, 55],
];

/** A closed wood with a soft edge and a clearing here and there. */
const isWood = (woods: Oval[], x: number, y: number) =>
  inOne(woods, x, y) + 0.45 * waves(x, y, 3, 114) > 0.14 &&
  waves(x, y, 4, 115) < 0.55 &&
  tileHash(x, y) % 11 > 0;
const isField = (x: number, y: number) =>
  FIELDS.some((field) => {
    const [fx, fy, w, h] = field;
    const corner = Math.min(x - fx, fx + w - 1 - x) + Math.min(y - fy, fy + h - 1 - y);
    return inRect(field, x, y) && corner + 1.6 * waves(x, y, 3, 116) > 0;
  });
/** Trees hold on where the land falls, more of them higher up. Around the town the slopes are open. */
function isSlopeWood(x: number, y: number) {
  const own = heightAt(x, y);
  const isTown = x > 95 && y > 41 && y < 82;
  if (tileHash(x, y) % 9 === 0 || waves(x, y, 6, 121) <= (isTown ? 0.55 : 0.05 - 0.08 * own)) return false;
  return [-2, 0, 2].some((dy) => [-2, 0, 2].some((dx) => heightAt(x + dx, y + dy) !== own));
}
const isReedBank = (x: number, y: number) =>
  !heightAt(x, y) && !isBeach(x, y) && inLake(x, y) > -1.2 && waves(x, y, 6, 117) > (x > 86 ? 0.6 : 0.34);

const oaks: number[] = [];
const pines: number[] = [];
const otherTrees: number[] = [];
function plant(trees: number[], tile: number) {
  trees.push(tile);
  return TERRAIN.wood;
}

function terrainAt(x: number, y: number): number {
  const tile = at(x, y);
  if (FISH.some((school) => isOneOf(school, x, y))) return TERRAIN.fish;
  if (isOneOf(FORDS, x, y)) return TERRAIN.ford;
  if (isWater(x, y)) return TERRAIN.water;
  if (CHANNEL.includes(tile)) return TERRAIN.grass;
  if (isMountain(x, y)) return TERRAIN.mountain;
  if (isClay(CLAY, x, y)) return TERRAIN.clay;
  if (isClayRim(CLAY, x, y)) return tileHash(x, y) % 5 < 2 ? TERRAIN.rock : plant(otherTrees, tile);
  if (isField(x, y)) return TERRAIN.farmland;
  const isCalm =
    isBeforeClay(CLAY, x, y) ||
    inRect(FIRST_STREETS, x, y) ||
    isTrack(x, y) ||
    FORDS.some(([a, b]) => inRect([a, b, 1, 1], x, y, 1)) ||
    inRect([TOWER.x, TOWER.y, 2, 2], x, y, 2);
  if (isOneOf(OLD_OAKS, x, y)) return plant(oaks, tile);
  const isMeadow = inOne(MEADOWS, x, y) + rough(x, y, 119) > 0.05;
  if (isCalm) return isMeadow && isTrack(x, y) ? TERRAIN.meadow : TERRAIN.grass;
  if (isIsland(x, y)) return tileHash(x, y) % 3 ? TERRAIN.meadow : plant(pines, tile);
  if (!heightAt(x, y) && inOne(MARSH, x, y) + 0.7 * rough(x, y, 118) > 0.12) return TERRAIN.marsh;
  if (isBeach(x, y) && fromLake(x, y) < 2.6 + waves(x, y, 3, 125)) return TERRAIN.sand;
  if (isReedBank(x, y)) return TERRAIN.marsh;
  if (isWood(OAK_WOODS, x, y)) return plant(oaks, tile);
  if (isWood(PINE_WOODS, x, y)) return plant(pines, tile);
  if (isWood(OTHER_WOODS, x, y)) return plant(otherTrees, tile);
  if (isSlopeWood(x, y)) return plant(heightAt(x, y) > 1 || y < 34 ? pines : otherTrees, tile);
  if (isMeadow) return TERRAIN.meadow;
  if (inOne(DRY, x, y) + rough(x, y, 120) > 0.05)
    return tileHash(x + 7, y + 3) % 17 ? TERRAIN.dry : TERRAIN.rock;
  // Stones that came down from the mountains.
  if (inOne(MOUNTAINS, x, y) > -0.4 && tileHash(x + 3, y + 5) % 9 === 0) return TERRAIN.rock;
  // Single trees and stones, so that the wide land in the south is never empty.
  const single = tileHash(x + 11, y + 23) % 100;
  if (single < 2) return plant(y > 85 ? oaks : otherTrees, tile);
  if (single === 2) return TERRAIN.rock;
  return TERRAIN.grass;
}

type Land = Required<Pick<MapDef, 'height' | 'terrain' | 'trees'>>;
let drawn: Land | undefined;
/** A large map takes a moment, so it is drawn when somebody opens it, and not when the page starts. */
function land(): Land {
  if (drawn) return drawn;
  const height = new Uint8Array(SIZE * SIZE);
  const terrain = new Uint8Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      terrain[at(x, y)] = terrainAt(x, y);
      height[at(x, y)] = heightAt(x, y);
    }
  drawn = { height, terrain, trees: treeMap(SIZE * SIZE, { oak: oaks, pine: pines, other: otherTrees }) };
  return drawn;
}

const start = [127, 126, 125].map((x) => at(x, GATE_ROW));

export const COMUM: MapDef = {
  key: 'comum',
  name: 'The lake near Comum',
  size: SIZE,
  get height() {
    return land().height;
  },
  get terrain() {
    return land().terrain;
  },
  get trees() {
    return land().trees;
  },
  gate: start[0],
  start,
  tower: TOWER,
  waterReach: 66,
  waterSupply: 0,
  comfortGoal: Number.POSITIVE_INFINITY,
  fixed: [
    { kind: 'family', ...FAMILY },
    { kind: 'conduit', ...TOWER },
  ],
  modes: ['freePlay'],
  partners: ['mediolanum', 'clavenna'],
  channel: CHANNEL,
  quays: [at(100, 67), at(93, 70), at(43, 64), at(52, 46)],
  // The high one stands above all falls and serves every terrace. The low one is near, and reaches the shore only.
  springs: [
    { tile: at(98, 41), water: 44 },
    { tile: at(105, 18), water: 72 },
  ],
  sights: {
    lowSpring: { name: 'The brook at the meadow', tile: at(98, 41) },
    highSpring: { name: 'The spring under the snow', tile: at(105, 18) },
    homeMeadow: { name: 'The meadow above the town', tile: at(104, 41) },
    snowMeadow: { name: 'The meadow below the snow', tile: at(106, 28) },
    highMeadows: { name: 'The high meadows', tile: at(36, 84) },
    farShelf: { name: 'The shelf on the far shore', tile: at(51, 41) },
    oakWood: { name: 'The oak wood', tile: at(118, 41) },
    southOaks: { name: 'The oaks on the south hill', tile: at(114, 86) },
    farClay: { name: 'The clay on the far shore', tile: at(57, 38) },
    bay: { name: 'The fish in the bay', tile: at(92, 65) },
    islandFish: { name: 'The fish at the island', tile: at(43, 60) },
    narrowFish: { name: 'The fish near the narrow water', tile: at(76, 64) },
    farFish: { name: 'The fish below the far shelf', tile: at(47, 49) },
    quay: { name: 'The quay place at the bay', tile: at(100, 67) },
    farOaks: { name: 'The oaks across the north arm', tile: at(18, 42) },
    beach: { name: 'The beach under the rocks', tile: at(47, 66) },
    falls: { name: 'The falls of the brook', tile: at(95, 58) },
    narrows: { name: 'The narrow water', tile: at(69, 64) },
  },
  places: {
    gate: start[0],
    family: at(FAMILY.x + 1, FAMILY.y + 1),
    clay: at(118, 48),
    wood: at(118, 42),
    ford: at(94, 51),
    fields: at(96, 94),
    spring: at(104, 18),
    placeA: at(111, 70),
    view: at(75, 54),
  },
};
