// What the ground is made of. The numbers stand in MapDef.terrain.
export const TERRAIN = {
  grass: 0,
  water: 1,
  wood: 2,
  /** The ready water tower of the test maps. */
  tower: 3,
  clay: 4,
  farmland: 5,
  /** A shallow place in the river: streets only. */
  ford: 6,
  rock: 7,
  /** Sheep graze here. */
  meadow: 8,
  /** Pale and stony. You can build on it. */
  dry: 9,
  /** Reeds and pools: nothing can stand here. */
  marsh: 10,
  sand: 11,
  sea: 12,
  /** Water with a school of fish. */
  fish: 13,
  /** Rock that nobody climbs, builds on or walks over. src/view/mountains.ts makes its shape. */
  mountain: 14,
} as const;

/** A boat floats on these. A ford is too shallow. */
export const DEEP: number[] = [TERRAIN.water, TERRAIN.sea, TERRAIN.fish];
/** The kinds of trees on the terrain "wood". The numbers stand in MapDef.trees. Foresters take all of them, pigs live
 * only under oaks. */
export const TREE = { none: 0, oak: 1, pine: 2, other: 3 } as const;

/** On these a street can run. */
export const PAVABLE: number[] = [
  TERRAIN.grass,
  TERRAIN.clay,
  TERRAIN.farmland,
  TERRAIN.ford,
  TERRAIN.meadow,
  TERRAIN.dry,
  TERRAIN.sand,
];
/** On these a normal building can stand. A field stands only on farmland. */
export const BUILDABLE: number[] = [TERRAIN.grass, TERRAIN.meadow, TERRAIN.dry, TERRAIN.sand];
