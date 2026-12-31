// The valley of Arretium for free play. Hills, river and old channel are those of the story; what grows and lies on
// the land is new. The home meadow is the best ground for homes, the oaks stand beside the clay, and good things lie
// behind the ford: more clay, more wheat, the far meadow and the only fish.
import type { MapDef } from '../../sim/types';
import { tileHash } from '../hash';
import { TERRAIN } from '../terrain';
import { ARRETIUM, ARRETIUM_CHANNEL } from './arretium';
import {
  type ClayBank,
  inRect,
  isBeforeClay,
  isClay,
  isClayRim,
  oval,
  type Rect,
  rough,
  treeMap,
  waves,
} from './shape';

const SIZE = ARRETIUM.size;
const at = (x: number, y: number) => y * SIZE + x;
type Oval = [cx: number, cy: number, rx: number, ry: number];

// ---------- the plan ----------
/** Here nothing is in the way of the first streets and homes. */
const FIRST_STREETS: Rect = [0, 18, 18, 13];
const FORD: Rect = [28, 32, 3, 10];
/** The first field lies beside the homes, the others behind the ford. Together they hold four farms. */
const FIELDS: Rect[] = [
  [33, 31, 5, 4],
  [24, 45, 8, 4],
  [35, 50, 5, 5],
];
const CLAY: ClayBank[] = [
  {
    clay: [
      [5, 17],
      [6, 17],
      [7, 17],
      [5, 16],
      [6, 16],
      [7, 16],
      [6, 15],
      [7, 15],
    ],
    front: [5, 18, 3, 1],
  },
  {
    clay: [
      [12, 49],
      [13, 49],
      [14, 49],
      [12, 48],
      [13, 48],
      [13, 47],
    ],
    front: [12, 50, 3, 1],
  },
];
const OAK_WOODS: Oval[] = [
  [14, 9.5, 7.4, 4.4],
  [5, 57, 8.5, 8],
  [41, 62, 12, 3.6],
];
const OTHER_WOODS: Oval[] = [
  [27, 5, 8, 4.4],
  [6, 4, 3, 1.8],
  [40, 46, 2, 1.6],
  [49, 58, 2.4, 1.6],
  [20, 57, 1.6, 1.4],
  [46, 3, 6.5, 3.4],
  [60, 11, 5, 5],
  [62, 23, 3.4, 7.5],
  [59, 34, 5, 3.6],
  [3, 34, 4.4, 3.4],
  [44, 34, 4, 2],
];
const MEADOWS: Oval[] = [
  [26, 24, 8, 5.4],
  [54, 51, 9, 5.4],
  [28, 13, 5.4, 2.6],
  [43, 24, 2.6, 4],
  [16, 3, 5, 2.4],
  [31, 48, 3.4, 2],
];
const MARSH: Oval[] = [
  [9, 39.5, 6, 3.6],
  [16, 43.5, 5, 2.6],
];
/** The slope that looks to the south-west gets all the sun. */
const DRY: Oval[] = [
  [52, 25, 7, 11],
  [3, 13, 6, 5],
  [17, 57, 6, 4],
];
/** Old oaks that stand alone. */
const OLD_OAKS = [
  [21, 17],
  [38, 28],
  [39, 28],
  [47, 47],
  [21, 48],
  [22, 49],
  [43, 14],
  [44, 57],
  [31, 57],
  [58, 57],
  [40, 41],
  [35, 20],
];
const FISH = [
  [56, 43],
  [57, 43],
  [57, 44],
  [58, 43],
];

// ---------- what lies on the land ----------
const inOne = (ovals: Oval[], x: number, y: number) => Math.max(...ovals.map((o) => oval(x, y, ...o)));
const isOneOf = (tiles: number[][], x: number, y: number) => tiles.some(([a, b]) => a === x && b === y);

/** A closed wood with a soft edge and a clearing here and there. */
const isWood = (woods: Oval[], x: number, y: number) =>
  inOne(woods, x, y) + 0.45 * waves(x, y, 3, 6) > 0.14 && waves(x, y, 4, 5) < 0.5 && tileHash(x, y) % 11 > 0;
const isField = (x: number, y: number) =>
  FIELDS.some((field) => {
    const [fx, fy, w, h] = field;
    const corner = Math.min(x - fx, fx + w - 1 - x) + Math.min(y - fy, fy + h - 1 - y);
    return inRect(field, x, y) && corner + 1.6 * waves(x, y, 3, 7) > 0;
  });

/** Reeds follow the calm parts of the bank. Between them there is room for landings. */
const isReedBank = (x: number, y: number) =>
  !ARRETIUM.height[at(x, y)] &&
  y > 30 &&
  waves(x, y, 6, 14) > 0.25 &&
  [at(x, y - 1), at(x, y + 1)].some((tile) => ARRETIUM.terrain[tile] === TERRAIN.water);

const oaks: number[] = [];
const otherTrees: number[] = [];

function terrainAt(x: number, y: number): number {
  const tile = at(x, y);
  const old = ARRETIUM.terrain[tile];
  if (isOneOf(FISH, x, y)) return TERRAIN.fish;
  if (old === TERRAIN.water || old === TERRAIN.ford) return old;
  if (ARRETIUM_CHANNEL.includes(tile)) return TERRAIN.grass;
  if (isClay(CLAY, x, y)) return TERRAIN.clay;
  if (isClayRim(CLAY, x, y)) return tileHash(x, y) % 5 < 2 ? TERRAIN.rock : plant(otherTrees, tile);
  if (isField(x, y)) return TERRAIN.farmland;
  const isCalm =
    isBeforeClay(CLAY, x, y) ||
    inRect(FIRST_STREETS, x, y) ||
    inRect(FORD, x, y, 2) ||
    inRect([ARRETIUM.tower.x, ARRETIUM.tower.y, 2, 2], x, y, 2);
  if (isCalm) return TERRAIN.grass;
  if (isOneOf(OLD_OAKS, x, y)) return plant(oaks, tile);
  if (!ARRETIUM.height[tile] && inOne(MARSH, x, y) + rough(x, y, 11) > 0.1) return TERRAIN.marsh;
  if (isReedBank(x, y)) return TERRAIN.marsh;
  if (isWood(OAK_WOODS, x, y)) return plant(oaks, tile);
  if (isWood(OTHER_WOODS, x, y)) return plant(otherTrees, tile);
  if (inOne(MEADOWS, x, y) + rough(x, y, 12) > 0.05) return TERRAIN.meadow;
  if (inOne(DRY, x, y) + rough(x, y, 13) > 0.05)
    return tileHash(x + 7, y + 3) % 17 ? TERRAIN.dry : TERRAIN.rock;
  return TERRAIN.grass;
}
function plant(trees: number[], tile: number) {
  trees.push(tile);
  return TERRAIN.wood;
}

const terrain = new Uint8Array(SIZE * SIZE);
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) terrain[at(x, y)] = terrainAt(x, y);

export const VALLEY: MapDef = {
  ...ARRETIUM,
  key: 'arretium-open',
  name: 'The valley of Arretium',
  terrain,
  modes: ['freePlay'],
  trees: treeMap(SIZE * SIZE, { oak: oaks, other: otherTrees }),
  quays: [at(26, 35), at(18, 40)],
  // The near one is lower: it serves only the land at its own height, and gives less.
  springs: [
    { tile: at(24, 9), water: 44 },
    { tile: at(56, 7), water: 72 },
  ],
  sights: {
    woodSpring: { name: 'The small spring in the wood', tile: at(24, 9) },
    greatSpring: { name: 'The great spring on the ridge', tile: at(56, 7) },
    homeMeadow: { name: 'The home meadow', tile: at(26, 24) },
    farMeadow: { name: 'The far meadow', tile: at(54, 51) },
    highMeadow: { name: 'The high meadow', tile: at(28, 13) },
    oakWood: { name: 'The oak wood', tile: at(14, 9) },
    southWood: { name: 'The south wood', tile: at(41, 61) },
    farClay: { name: 'The clay behind the ford', tile: at(13, 50) },
    southFields: { name: 'The south fields', tile: at(27, 46) },
    quay: { name: 'The quay place at the ford', tile: at(26, 35) },
    marsh: { name: 'The marsh', tile: at(8, 37) },
    drySlope: { name: 'The dry slope', tile: at(52, 25) },
    fishing: { name: 'The fish at the east bend', tile: at(57, 43) },
  },
  places: {
    ...ARRETIUM.places,
    clay: at(6, 17),
    wood: at(14, 11),
    fields: at(35, 33),
    placeA: at(23, 24),
  },
};
