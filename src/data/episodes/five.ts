import type { RIVER_GATES } from './four';

export const POET = 'the-poet';
export const CUPS = ['yard', 'oven', 'home'] as const;

/** Only the two answers come from the old street. Everything else belongs to this visit. */
export interface PoetVisit {
  gate?: (typeof RIVER_GATES)[number];
  cups?: (typeof CUPS)[number];
  /** Units of pottery paid for at the gate. */
  sold: number;
  walk?: {
    began: number;
    way: number[];
    water: boolean;
    smoke: boolean;
    empty: boolean;
    carts: number;
    loud: boolean;
  };
  /** Tick at the door after a good walk. Only later readings can be his. */
  arrived?: number;
  reading?: { theatre: number; listeners: number };
}

/** In March 12 BCE the sign writer counts from zero. */
export const FIRST_AUGUST = 5;
export const ROOM = { x: 30, y: 22 };
export const YARD = { x: 15, y: 25 };
export const QUIET_STEPS = 6;
/** One monthly ration per floor of the fourteen two-storey homes on the first day. */
export const OPENING_FLOORS = 28;

export const POET_NAMES = {
  'quiet road': 'quietRoad',
  'poet at home': 'poetHome',
  'poet audience': 'poetAudience',
  'reading booked': 'readingBooked',
  'pottery sold': 'potsSold',
  'old kiln': 'oldKiln',
} as const;
export type PoetMeasure = (typeof POET_NAMES)[keyof typeof POET_NAMES];
