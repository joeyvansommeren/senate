// Who comes, and why. The first ones are people of Italy in the years of our towns. Later peoples (plan 35 §7) are more rows of this
// table, with units of their own in units.ts and one habit in their captain: see captain.ts. Nothing else names an enemy.
import type { Water } from '../shore';
import type { Unit } from './units';

export const ENEMY_IDS = ['road', 'unpaid', 'valley', 'crews', 'lakemen'] as const;
export type Enemy = (typeof ENEMY_IDS)[number];
/** What comes against a wall: four ladders for a group, a ram, a stone thrower. */
export const ENGINES = ['ladders', 'ram', 'onager'] as const;
export type Engine = (typeof ENGINES)[number];
/** From so many groups on they bring it: the ram against bricks, and the stone thrower against towers. */
export const BRINGS: Record<Engine, number> = { ladders: 1, ram: 2, onager: 3 };
export interface EnemyDef {
  /** In this order, a group of each, and then from the first one again. */
  units: Unit[];
  /** Only in this setting, and never as the first one of all. */
  setting?: 'wars';
  /** Only on this map. */
  map?: string;
  /** They come back until it is settled, and this is what settles it. */
  quarrel?: true;
  wants?: 'work' | 'land' | 'grass' | 'shore';
  /** They come in boats, over such water, and no wall on the side of the road stops them. "units" are then those who go ashore. */
  water?: readonly Water[];
  /** They choose the ground, if we do not. */
  likes?: readonly string[];
  /** Groups fewer than the road band would have: each of them is worth more. */
  fewer?: number;
  /** Coins for each man who goes away. */
  pay?: number;
  /** They know how to build against a wall. */
  builds?: true;
  /** Coins from sales in the last 12 months. From there on the road is worth it. */
  sold: number;
}
export const ENEMIES: Record<Enemy, EnemyDef> = {
  road: { units: ['roadman', 'roadman', 'roadslinger', 'roadrider'], sold: 400 },
  // Men from the road go with them: they carry the ladders.
  unpaid: {
    units: ['unpaid', 'roadman', 'unpaid'],
    setting: 'wars',
    quarrel: true,
    wants: 'land',
    fewer: 1,
    pay: 15,
    builds: true,
    sold: 600,
  },
  // From the high valleys above Comum.
  valley: {
    units: ['valleyman', 'valleyman', 'roadslinger'],
    setting: 'wars',
    map: 'comum',
    quarrel: true,
    wants: 'grass',
    likes: ['trees', 'slope'],
    pay: 12,
    sold: 400,
  },
  // Men who rowed for Sextus Pompeius until 36 BCE. Nobody gave them a home after that.
  crews: {
    units: ['roadman', 'roadslinger'],
    water: ['sea', 'wideRiver'],
    wants: 'shore',
    sold: 400,
  },
  // From the far end of the lake.
  lakemen: {
    units: ['roadman', 'roadslinger'],
    water: ['lake'],
    wants: 'shore',
    sold: 400,
  },
};
/** What one sees of them on the water: one boat for a group. */
export const THEIR_BOAT: Unit = 'raidboat';
