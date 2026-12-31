// Two ways to build Arretium: the streets that a player has in mind, and what goes where.
import type { Area } from '../towns';

type Corner = [x: number, y: number];
export interface Plan {
  name: string;
  /** The first street, from the gate past the family house. */
  first: Corner[];
  /** Streets for more homes, in the order in which the player draws them. */
  more: Corner[][];
  /** The street to the clay and the wood, over the ford to the fields, and to the old conduit. */
  hill: Corner[];
  ford: Corner[];
  conduit: Corner[];
  /** Along more fields, when the first ones are full. */
  fields: Corner[];
  /** Homes, wells, shops and shrines go here. */
  homes: Area[];
  /** Kilns, stores and bakeries go here. */
  work: Area;
  /** Kept free for the temple. */
  temple: Area;
}

/** One closed street with homes on both sides, and a second one under it. */
export const LOOP: Plan = {
  name: 'loop',
  first: [
    [3, 24],
    [25, 24],
  ],
  more: [
    [
      [14, 24],
      [14, 19],
      [25, 19],
      [25, 24],
    ],
    [
      [14, 24],
      [14, 29],
      [25, 29],
      [25, 24],
    ],
    [
      [25, 24],
      [36, 24],
      [36, 19],
      [25, 19],
    ],
  ],
  hill: [
    [10, 24],
    [10, 15],
  ],
  ford: [
    [25, 24],
    [28, 24],
    [28, 50],
  ],
  conduit: [
    [25, 19],
    [34, 19],
    [34, 11],
    [35, 11],
  ],
  fields: [
    [28, 50],
    [13, 50],
  ],
  homes: [
    [12, 17, 26, 31],
    [27, 17, 38, 26],
  ],
  work: [3, 19, 13, 30],
  temple: [29, 25, 34, 29],
};

/** Crossings with a well or a fountain in the middle, and straight arms. */
export const STAR: Plan = {
  name: 'star',
  first: [
    [3, 24],
    [24, 24],
  ],
  more: [
    [
      [18, 24],
      [18, 18],
    ],
    [
      [18, 24],
      [18, 30],
    ],
    [
      [24, 24],
      [36, 24],
    ],
    [
      [30, 24],
      [30, 18],
    ],
    [
      [30, 24],
      [30, 30],
    ],
  ],
  hill: [
    [10, 24],
    [10, 15],
  ],
  ford: [
    [24, 24],
    [28, 24],
    [28, 50],
  ],
  conduit: [
    [30, 24],
    [30, 18],
    [34, 18],
    [34, 11],
    [35, 11],
  ],
  fields: [
    [28, 50],
    [13, 50],
  ],
  homes: [
    [12, 17, 26, 31],
    [27, 17, 38, 31],
  ],
  work: [3, 19, 13, 30],
  temple: [20, 26, 27, 30],
};
