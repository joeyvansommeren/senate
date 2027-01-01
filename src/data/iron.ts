// Iron from the land: where the ore lies, what a furnace gives and burns, and how a mine grows old. The rules are in sim/ironworks.ts, the
// words in text/iron.ts. See docs/plan/36-iron.md.
import { LOAD } from './goods';

export type OreKind = 'beach' | 'hill' | 'tunnel';
export interface OrePlace {
  /** Its name in a save. It never changes. */
  id: string;
  kind: OreKind;
  x: number;
  y: number;
  size: number;
  /** Units in it before anybody digs. For a beach: the most that ever lie there. */
  units: number;
  /** The side to which the cut or the mouth looks: the numbers of SIDES in view/camera.ts. */
  side: number;
  /** Tiles of red water below it, on the way to the brook. */
  seep?: [x: number, y: number][];
  /** The spring that nobody drinks from while the brook is red. */
  spoils?: number;
  /** Where the brook runs into the lake. */
  mouth?: [x: number, y: number];
}
const COMUM_SIZE = 128;
export const ORE_PLACES: Record<string, OrePlace[]> = {
  // Our invention: Elba lies far south of here. The handbook says so.
  'river-mouth': [{ id: 'beach', kind: 'beach', x: 17, y: 56, size: 6, units: 6 * LOAD, side: 0 }],
  // And Pliny knew no mine at Comum. The handbook says that too.
  comum: [
    { id: 'hill', kind: 'hill', x: 108, y: 49, size: 3, units: 24 * LOAD, side: 0 },
    {
      id: 'tunnel',
      kind: 'tunnel',
      x: 88,
      y: 45,
      size: 3,
      units: 48 * LOAD,
      side: 3,
      seep: [
        [91, 47],
        [92, 47],
        [93, 47],
      ],
      spoils: 41 * COMUM_SIZE + 98,
      mouth: [95, 61],
    },
  ],
};

export const IRON = {
  /** Tiles from the works to the ore. */
  within: 10,
  /** Units a month of one furnace: three loads a year. A beach feeds one, a mine two. */
  perMonth: 5,
  furnaces: { beach: 1, hill: 2, tunnel: 2 } as Record<OreKind, number>,
  hands: 4,
  /** Units of wood for one of iron. In a tunnel half a unit more, for the props. */
  wood: 2,
  props: 0.5,
  /** The storms of winter lay down so much ore on the beach in each of these months. */
  storms: { months: [12, 1, 2, 3], units: (3 * LOAD) / 4 },
  /** At this depth water comes into the tunnel, and it gives a fifth less until there is a drain. */
  water: { at: 24 * LOAD, less: 0.2, coins: 100 },
  /** When the vein is thin the player follows it down, once, or closes the mouth. */
  deeper: { units: 24 * LOAD, pace: 2 / 3, coins: 180 },
  /** Months of red water after the last basket, and after the mouth was closed. */
  red: { after: 8, closed: 96 },
  /** The part of their year that the fishers at the mouth of the brook lose. With gold washers above them only the worse one counts. */
  fish: 0.25,
  /** Tiles that the red water reaches into the lake. */
  plume: 10,
};
/** Units that were taken when the picture changes. */
export const ORE_STAGES: Record<'hill' | 'tunnel', number[]> = {
  hill: [1, 8 * LOAD, 16 * LOAD],
  tunnel: [1, 4 * LOAD, 20 * LOAD],
};
/** Units made when the heap of slag grows. */
export const SLAG_STAGES = [3, 12, 30, 75].map((loads) => loads * LOAD);
/** Limits of the picture: people who dig at one place. */
export const DIGGERS_SHOWN = 3;
