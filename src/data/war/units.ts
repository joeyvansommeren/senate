// Who stands in a band, ours and theirs. The names are those of the pictures in art/soldiers.py. The soldiers of plan 35
// get a row here when they come.
import type { WarHull } from '../hulls';
import type { Piece } from './pieces';

export const OUR_UNITS = [
  'levy',
  'spearman',
  'slinger',
  'peltast',
  'archer',
  'rider',
  'ballista',
  'veteran',
] as const;
export type OurUnit = (typeof OUR_UNITS)[number];
/** Theirs. */
export const THEIR_UNITS = [
  'roadman',
  'roadslinger',
  'roadrider',
  'unpaid',
  'valleyman',
  'ram',
  'onager',
  'raidboat',
] as const;
export type TheirUnit = (typeof THEIR_UNITS)[number];
/** A ship of ours is a band too, and everybody on board counts. */
export type Unit = OurUnit | WarHull | TheirUnit;

/** A band is so many men. Each figure is one man, in the field as in the street. */
export const BAND = 16;
/** And so many riders. */
export const RIDERS = 8;

export interface UnitDef {
  /** One number for its men, its arms and its drill: the odds and the captains weigh with it. */
  weight: number;
  /** Of 100 blows from the front so many get past shield and coat. */
  lets: number;
  /** Thousandths of a man who falls, for each man in a second, hand to hand. */
  hand: number;
  /** The same, once, in the first moment. */
  charge: number;
  /** Sixteenths of a tile in a second. */
  pace: number;
  /** How long they stay, in tenths. */
  heart: number;
  /** They go when their heart is below this. Who came for grain does not stay for it. */
  leaves: number;
  /** Of 100 stones, javelins and arrows so many get past the shield. */
  missiles: number;
  /** What flies: so many tiles far, thousandths of a man for each man in a second, and for how many seconds they carry some. "least":
   * no nearer than this. */
  throws?: { reach: number; each: number; casts: number; least?: number };
  /** They throw in twos and threes while they walk, and nobody in a line catches them. */
  isLight?: true;
  /** On a horse. Eight are a band. */
  rides?: true;
  /** It floats, and the first blow is that of its bow. */
  sails?: true;
  /** Men of a whole one, if it is not a band of sixteen. */
  crew?: number;
  /** An engine. Nobody of its crew goes at anybody. Against a wall it gives so much in a second to each kind of piece, from so many tiles
   * away and no nearer than "least". "roof": of 100 blows and stones from above so many get through. */
  engine?: { breaks: number; reach?: number; least?: number; roof?: number };
  /** Its bolts go through a shield as through a coat. */
  pierces?: true;
  /** Percent of the work of a man with an axe or a club at a wall. Without it all of it. */
  breaks?: number;
  /** A row of long points: no horse runs into it. */
  points?: true;
  /** One of each for every man, and one engine for a crew. */
  pieces: readonly Piece[];
  /** Months on the drill field before the band counts. */
  drill: number;
}
export const UNITS: Record<Unit, UnitDef> = {
  levy: {
    weight: 10,
    lets: 85,
    hand: 12,
    charge: 16,
    pace: 16,
    heart: 500,
    leaves: 0,
    missiles: 60,
    pieces: ['shields'],
    drill: 0,
  },
  spearman: {
    weight: 14,
    lets: 60,
    hand: 18,
    charge: 26,
    pace: 16,
    heart: 640,
    leaves: 0,
    missiles: 75,
    points: true,
    pieces: ['shields', 'blades'],
    drill: 2,
  },
  slinger: {
    weight: 9,
    lets: 100,
    hand: 8,
    charge: 8,
    pace: 19,
    heart: 460,
    leaves: 0,
    missiles: 90,
    throws: { reach: 8, each: 30, casts: 18 },
    isLight: true,
    pieces: ['throwing'],
    drill: 1,
  },
  peltast: {
    weight: 12,
    lets: 90,
    hand: 9,
    charge: 16,
    pace: 20,
    heart: 540,
    leaves: 0,
    missiles: 65,
    throws: { reach: 4, each: 96, casts: 11 },
    isLight: true,
    pieces: ['shields', 'throwing'],
    drill: 2,
  },
  archer: {
    weight: 13,
    lets: 100,
    hand: 7,
    charge: 6,
    pace: 16,
    heart: 480,
    leaves: 0,
    missiles: 95,
    throws: { reach: 10, each: 50, casts: 20 },
    pieces: ['bows'],
    drill: 4,
  },
  rider: {
    weight: 17,
    lets: 50,
    hand: 34,
    charge: 120,
    pace: 34,
    heart: 700,
    leaves: 0,
    missiles: 38,
    rides: true,
    pieces: ['shields', 'blades', 'horses'],
    drill: 4,
  },
  ballista: {
    weight: 16,
    lets: 100,
    hand: 8,
    charge: 0,
    pace: 7,
    heart: 460,
    leaves: 0,
    missiles: 90,
    crew: 4,
    engine: { breaks: 0 },
    throws: { reach: 16, each: 80, casts: 60, least: 2 },
    pierces: true,
    pieces: ['ballistas'],
    drill: 3,
  },
  // Soldiers who found land here. They know all of it.
  veteran: {
    weight: 18,
    lets: 56,
    hand: 19,
    charge: 26,
    pace: 14,
    heart: 690,
    leaves: 0,
    missiles: 88,
    pieces: ['shields', 'blades'],
    drill: 0,
  },
  // Clubs, and a cloak round the arm.
  roadman: {
    weight: 9,
    lets: 95,
    hand: 13,
    charge: 20,
    pace: 17,
    heart: 480,
    leaves: 120,
    missiles: 60,
    pieces: [],
    drill: 0,
  },
  // Herdsmen, with the sling that keeps wolves away.
  roadslinger: {
    weight: 8,
    lets: 100,
    hand: 8,
    charge: 8,
    pace: 19,
    heart: 440,
    leaves: 120,
    missiles: 90,
    throws: { reach: 8, each: 28, casts: 16 },
    isLight: true,
    pieces: [],
    drill: 0,
  },
  // On horses from the farms.
  roadrider: {
    weight: 13,
    lets: 80,
    hand: 28,
    charge: 100,
    pace: 33,
    heart: 520,
    leaves: 120,
    missiles: 75,
    rides: true,
    pieces: [],
    drill: 0,
  },
  // They served ten years and were sent home with nothing. They keep one row, and they stay.
  unpaid: {
    weight: 14,
    lets: 55,
    hand: 17,
    charge: 24,
    pace: 15,
    heart: 620,
    leaves: 80,
    missiles: 45,
    breaks: 60,
    pieces: [],
    drill: 0,
  },
  // An axe that fells trees all year. They come downhill all at once, and nobody stands in the way of that for long.
  valleyman: {
    weight: 13,
    lets: 75,
    hand: 19,
    charge: 60,
    pace: 19,
    heart: 560,
    leaves: 140,
    missiles: 70,
    pieces: [],
    drill: 0,
  },
  // Eight men under a roof of wet hides.
  ram: {
    weight: 6,
    lets: 100,
    hand: 6,
    charge: 0,
    pace: 9,
    heart: 560,
    leaves: 60,
    missiles: 90,
    crew: 8,
    engine: { breaks: 34, roof: 30 },
    pieces: [],
    drill: 0,
  },
  // Stones as heavy as a child. It cannot throw at who stands near.
  onager: {
    weight: 8,
    lets: 100,
    hand: 6,
    charge: 0,
    pace: 6,
    heart: 460,
    leaves: 60,
    missiles: 90,
    crew: 6,
    engine: { breaks: 15, reach: 18, least: 4 },
    throws: { reach: 18, each: 12, casts: 120, least: 4 },
    pierces: true,
    pieces: [],
    drill: 0,
  },
  // ---------- on the water ----------
  // A light boat with one row of oars. They jump over, and they row away as soon as it costs something.
  raidboat: {
    weight: 10,
    lets: 90,
    hand: 13,
    charge: 20,
    pace: 20,
    heart: 480,
    leaves: 120,
    missiles: 80,
    sails: true,
    pieces: [],
    drill: 0,
  },
  // Eight at the oars, one who steers and two with spears, as in the picture. All eleven are free, and paid.
  guardboat: {
    weight: 7,
    lets: 75,
    hand: 16,
    charge: 20,
    pace: 20,
    heart: 560,
    leaves: 0,
    missiles: 70,
    sails: true,
    crew: 11,
    pieces: [],
    drill: 0,
  },
  // Twelve row, and four spears stand on the deck. She is the fastest, and her ram comes first.
  liburna: {
    weight: 17,
    lets: 60,
    hand: 19,
    charge: 50,
    pace: 26,
    heart: 660,
    leaves: 0,
    missiles: 55,
    sails: true,
    crew: 16,
    pieces: [],
    drill: 0,
  },
  // Three rows of oars, eight spears, and a high side that nobody climbs with ease.
  trireme: {
    weight: 34,
    lets: 42,
    hand: 28,
    charge: 90,
    pace: 23,
    heart: 920,
    leaves: 0,
    missiles: 45,
    sails: true,
    crew: 26,
    pieces: [],
    drill: 0,
  },
};
/** Men of one whole band. */
export const sizeOf = (unit: Unit) => UNITS[unit].crew ?? (UNITS[unit].rides ? RIDERS : BAND);
