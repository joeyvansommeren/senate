// What grows and lies on the land of the north: beech and alder in the place of pine and olive, the closed edge of a wood, fern and
// holly below it, a road of split logs where it is wet, rain in the ruts, and the leaves that the wind left. Only picture.
import { tileHash } from '../data/hash';
import { waves } from '../data/maps/shape';
import { TERRAIN } from '../data/terrain';
import type { NorthThing } from '../data/text/northCards';
import type { Town } from '../sim/town';
import type { Kit } from './lands';
import type { OnRock } from './scenery';
import type { View } from './view';

// ---------- a mountain ----------
/** In the place of pine, olive and cypress: see ON_ROCK in scenery.ts. Each one is named as in summer. */
const LOW = ['beech_1_0_0', 'noak_1_0_0', 'beech_1_1_0', 'nhazel_1_0_0', 'noak_1_1_0', 'nyoung_1_0_0'];
const HIGH = ['nhazel_1_1_0', 'nyoung_1_0_0', 'nyoung_1_2_0'];
const BUSHES = ['nunder_1_1_0', 'nunder_1_2_0', 'nunder_1_0_0'];
const ON_ROCK: OnRock = [
  [46, LOW, BUSHES],
  [84, HIGH, BUSHES],
  [130, [], BUSHES],
];

// ---------- the air ----------
/** How pale the air is, 0 to 1: most in November, least in June. In steps that nobody sees. */
const mistAt = (place: number) =>
  Math.round(100 * (0.1 + 0.05 * Math.cos(((place - 10.5) / 6) * Math.PI))) / 100;
/** The land on the small map, by its terrain. */
const SMALL_MAP: Partial<Record<number, string>> = {
  [TERRAIN.grass]: '#8fa27a',
  [TERRAIN.water]: '#5f7264',
  [TERRAIN.ford]: '#5f7264',
  [TERRAIN.fish]: '#5f7264',
  [TERRAIN.wood]: '#46603f',
  [TERRAIN.meadow]: '#a5b184',
  [TERRAIN.marsh]: '#77886f',
  [TERRAIN.farmland]: '#c2ab74',
};

// ---------- the year ----------
/** 1 summer, 2 autumn, 3 bare, 4 pale leaves of spring. Not all trees on one day: "own" is from 0 to 1. */
export function northLook(place: number, own = 0.5) {
  if (place >= 10.8 + own * 0.7 || place < 3.2 + own * 0.7) return 3;
  if (place < 5 + own * 0.5) return 4;
  return place > 9 + own * 0.9 ? 2 : 1;
}
/** Small growth, in the look of this season: nunder_1_0_0 in summer is nunder_2_0_0 in autumn. */
export const growthAt = (name: string, place: number) => name.replace('_1_', `_${northLook(place)}_`);

type Tree = 'beech' | 'alder' | 'noak' | 'nwillow' | 'nhazel';
/** Young willows look as young alders do, and young hazels as beeches. Their card knows better. */
const CARDS: Record<Tree, NorthThing> = {
  beech: 'beech',
  noak: 'northernOak',
  alder: 'alder',
  nwillow: 'willow',
  nhazel: 'hazel',
};
interface Lying {
  /** Nothing in the months in which it is not there. */
  nameAt: (place: number) => string | undefined;
  /** Tiles from the middle of its own. */
  aside: [number, number];
}

export function makeNorthLand({
  SIDES,
  cutsOf,
  inside,
  isWet,
  neighbours,
  pictureSide,
  pieceAt,
  shapeOf,
  tileAt,
}: Kit) {
  // ---------- trees ----------
  /** All tiles at most so far from here, also over the corner. */
  function around(t: Town, x: number, y: number, far: number) {
    const tiles: number[] = [];
    for (let dy = -far; dy <= far; dy++)
      for (let dx = -far; dx <= far; dx++)
        if (inside(t, x + dx, y + dy)) tiles.push(tileAt(t, x + dx, y + dy));
    return tiles;
  }
  const isSoaked = (t: Town, tile: number) =>
    t.map.terrain[tile] === TERRAIN.marsh || isWet(t.map.terrain[tile]);
  /** Alder and willow stand with their feet in the water, oaks keep together, and beech has the rest. */
  function northTree(t: Town, x: number, y: number): Tree {
    const chance = tileHash(x + 91, y + 17);
    if (around(t, x, y, 2).some((tile) => isSoaked(t, tile))) return chance % 5 ? 'alder' : 'nwillow';
    const isAlone = neighbours(t, tileAt(t, x, y)).every((next) => t.map.terrain[next] !== TERRAIN.wood);
    if (isAlone) return (['nhazel', 'noak', 'nhazel', 'beech'] as const)[chance % 4];
    return waves(x, y, 7, 61) > 0.25 ? 'noak' : 'beech';
  }
  const YOUNG: Record<Tree, number> = { beech: 0, nhazel: 0, alder: 1, nwillow: 1, noak: 2 };
  /** The picture of a tree here in each of its ages. "stage" is that of scenery.ts. */
  function northTreeName(tree: Tree, stage: string, look: number, variant: number) {
    const young = YOUNG[tree];
    // An alder turns red where the axe has been.
    if (stage === 'felled' || stage === 'stump') return `nstump_${stage === 'felled' ? 2 : 1}_${young % 2}_0`;
    if (stage === 'shoot') return `nshoot_${look === 3 ? 2 : 1}_${young}_0`;
    return stage === 'young' ? `nyoung_${look}_${young}_0` : `${tree}_${look}_${variant}_0`;
  }
  /** Beech, beech with oak, and alder. */
  const northGrove = (tree: Tree) => (YOUNG[tree] === 1 ? 2 : YOUNG[tree] === 2 ? 1 : 0);

  // ---------- the edge of the wood ----------
  const EDGE = 3;
  /** Each block of the ground draws its own tiles, so an edge never reaches over two of them: see ground.ts. */
  const BLOCK = 8;
  /** The upper left tile of the nine to which this one may belong. */
  function startOf(n: number) {
    const own = n % BLOCK;
    return own < 2 * EDGE ? n - (own % EDGE) : undefined;
  }
  /** Nine old trees with open land along one side make the edge of a wood: a closed wall of leaves, and where a street comes, a path
   * between the trunks. "isOld" says whether a grown tree stands on a tile. Undefined where this tile belongs to none. */
  function edgeOfWood(t: Town, x: number, y: number, isOld: (tile: number) => boolean) {
    const [left, top] = [startOf(x), startOf(y)];
    if (left === undefined || top === undefined) return undefined;
    const level = t.map.height[tileAt(t, left, top)];
    const fits = (tx: number, ty: number, wood: boolean) => {
      if (!inside(t, tx, ty)) return false;
      const tile = tileAt(t, tx, ty);
      if (t.map.height[tile] !== level) return false;
      return wood ? isOld(tile) : t.map.terrain[tile] !== TERRAIN.wood && !isSoaked(t, tile);
    };
    const row = [0, 1, 2];
    if (!row.every((j) => row.every((i) => fits(left + i, top + j, true)))) return undefined;
    const before = SIDES.map(([dx, dy]) =>
      row.map((k): [number, number] => [
        dx ? left + (dx > 0 ? EDGE : -1) : left + k,
        dy ? top + (dy > 0 ? EDGE : -1) : top + k,
      ]),
    );
    const open = before.findIndex((tiles) => tiles.every(([tx, ty]) => fits(tx, ty, false)));
    if (open < 0) return undefined;
    const hasPath = before[open].some(([tx, ty]) => !!t.state.roads[tileAt(t, tx, ty)]);
    return { left, top, side: open, variant: hasPath ? 0 : 1 + (tileHash(left, top) % 2) };
  }

  // ---------- what lies on the ground ----------
  /** The sides to which each picture of the log road goes on, when it is seen from its front. Sides as in pictureSide(). */
  const LOGS: [stage: number, sides: number[]][] = [
    [1, [1, 3]],
    [2, [0, 1]],
    [3, [0, 1, 3]],
    [4, [0, 1, 2, 3]],
    [5, [1]],
  ];
  /** One in so many straight pieces is broken and mended. */
  const BROKEN = 7;
  function logsAt(v: View, t: Town, x: number, y: number) {
    const ways = [0, 1, 2, 3].filter((k) => {
      const [dx, dy] = pictureSide(v, k);
      return inside(t, x + dx, y + dy) && !!t.state.roads[tileAt(t, x + dx, y + dy)];
    });
    for (const [stage, sides] of LOGS)
      for (let turn = 0; turn < 4; turn++) {
        const turned = sides.map((side) => (side + turn) % 4);
        if (turned.length !== ways.length || !turned.every((side) => ways.includes(side))) continue;
        const isBroken = stage === 1 && tileHash(x + 7, y + 3) % BROKEN === 0;
        return `nlogroad_${isBroken ? 6 : stage}_0_${turn}`;
      }
    return 'nlogroad_4_0_0';
  }
  const EARTH = 1;
  /** A street of earth with a marsh or water beside it. */
  const isWetStreet = (t: Town, x: number, y: number) =>
    inside(t, x, y) &&
    t.state.roads[tileAt(t, x, y)] === EARTH &&
    around(t, x, y, 1).some((tile) => isSoaked(t, tile));
  /** In a dry summer the ruts are empty. From December on there is ice on them. */
  function poolAt(place: number) {
    if (place >= 11.2 || place < 2) return 2;
    return place >= 8.8 || place < 4.3 ? 1 : 0;
  }
  /** Leaves fall, lie brown all winter, and are gone when the grass grows. */
  function litterAt(place: number) {
    if (place >= 11 || place < 3.4) return 2;
    return place >= 9.4 ? 1 : 0;
  }
  /** What lies flat on this tile: logs, a pool or leaves. */
  function lyingAt(v: View, t: Town, x: number, y: number): Lying | undefined {
    const tile = tileAt(t, x, y);
    const road = t.state.roads[tile];
    const isBare = !isSoaked(t, tile) && !pieceAt(t, tile) && !cutsOf(t).has(tile);
    if (!isBare || !shapeOf(t).isExact[tile] || t.buildingAt[tile]) return undefined;
    const near = around(t, x, y, 1);
    const chance = tileHash(x + 13, y + 57);
    // Nobody splits logs for one step.
    if (isWetStreet(t, x, y) && SIDES.some(([dx, dy]) => isWetStreet(t, x + dx, y + dy))) {
      const name = logsAt(v, t, x, y);
      return { nameAt: () => name, aside: [0, 0] };
    }
    const aside: [number, number] = [(((chance >>> 9) % 7) - 3) * 0.05, (((chance >>> 13) % 7) - 3) * 0.05];
    const variant = (chance >>> 5) % 4;
    const named = (what: string, stageAt: (place: number) => number) => (place: number) => {
      const stage = stageAt(place);
      return stage ? `${what}_${stage}_${variant}_0` : undefined;
    };
    const isUnderTrees =
      t.map.terrain[tile] !== TERRAIN.wood && near.some((one) => t.map.terrain[one] === TERRAIN.wood);
    if (isUnderTrees && chance % 3) return { nameAt: named('nlitter', litterAt), aside };
    return road === EARTH && chance % 3 === 0 ? { nameAt: named('npool', poolAt), aside } : undefined;
  }

  return {
    cardOf: (tree: Tree) => CARDS[tree],
    onRock: ON_ROCK,
    mistAt,
    smallMap: SMALL_MAP,
    look: northLook,
    growthAt,
    tree: northTree,
    treeName: northTreeName,
    grove: northGrove,
    edgeOfWood,
    lyingAt,
  };
}
