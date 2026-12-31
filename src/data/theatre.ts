import { LOAD } from './goods';
import type { StageDef } from './works';
import { MONTH } from './year';

/** Where the high ground lies that carries the seats. "arches": on level ground, first a bank of earth, then arches. */
export type Back = 'north' | 'east' | 'south' | 'west' | 'arches';
export type Seats = 'wood' | 'stone';
/** For the whole company before a stage wall. "joy" are the months in which a home talks about it, "reach" is the walk to a
 * slope with grass. */
export const SHOWS = {
  play: { coins: 120, joy: 8, guests: 12, reach: 44 },
  mime: { coins: 80, joy: 4, guests: 24, reach: 36 },
  reading: { coins: 40, joy: 3, guests: 4, reach: 64 },
};
export type Show = keyof typeof SHOWS;
/** "street": the town asks for what it hopes for, and pays when it can. */
export type Programme = Show | 'nothing' | 'street';
export const SHOW_MONTHS = [3, 6, 9, 12];
/** Before the player chooses anything. The fields work from March to July, so the two days after that cost no harvest. */
export const FIRST_PROGRAMME: Programme[] = ['nothing', 'nothing', 'street', 'street'];
export const DAY = MONTH / 30;
export const THEATRE = {
  side: 5,
  noise: 5,
  /** By finished stages: guests buy in shops within so many tiles. For the great house they come in at the gate and see the
   * whole town. */
  shops: [12, 12, 24, 60, 132],
  /** Coins for one unit. A merchant pays 3.5 for a pot, so a guest who pays less would cost the town money. */
  stall: { pottery: 4, bread: 2, grain: 2 },
  beauty: 8,
  /** For each stage: so many people, and the town may begin it. From the first number on the council asks for a slope. */
  people: [450, 700, 1100, 1500],
  floors: [0, 40, 100, 200, 300],
  /** By finished stages: the part of the company that comes, of its price and of the guests from outside. */
  company: [0, 0.25, 0.5, 0.75, 1],
  /** By finished stages: people walk so many times as far. The grass draws the streets near it, the house the whole town. */
  draws: [1, 1, 1.5, 2, 3],
  /** By finished stages: the part of the guests from outside. A house of stone is known in the next towns. */
  guests: [0, 0.25, 0.5, 1, 2],
  afternoon: 17 * DAY + DAY / 2,
  /** What a player watches. The fields rest and the neighbours hear it for one DAY, but that is over in a second and a half.
   * So the troupe practises, the parties come in over "gather", everybody stays, and the parties go one after another over
   * "leaves". The cart goes last. */
  rehearsal: 6 * DAY,
  gather: 6 * DAY,
  stays: 10 * DAY,
  leaves: 2 * DAY,
  /** The far end of a large town is 130 tiles away. */
  booking: 2.5 * MONTH,
  /** How many come to the first, second, third and fourth show of one kind in twelve months. */
  turnout: [1, 0.7, 0.45, 0.25],
  /** What the street hopes for brings more guests, and stays in mind longer. */
  hopedFor: 1.5,
  /** So many months back the street remembers trouble, and new doors. */
  mood: { months: 6, newPeople: 0.08 },
  /** From this part of the homes without a meal, or of the hands without pay, the afternoon feels different. */
  sad: { hungry: 0.1, unpaid: 0.2 },
  /** The street asks for a show only if so many coins stay in the chest. */
  kept: 100,
};
/** So many tiles people walk to this show, in a theatre with so many finished stages. */
export const reachOfShow = (show: Show, done: number) => Math.round(SHOWS[show].reach * THEATRE.draws[done]);
export const priceOfShow = (show: Show, done: number) =>
  Math.round(SHOWS[show].coins * THEATRE.company[done]);

/** The most that so many days of the street can cost in a year. It never hopes twice for a play. */
export const mostForStreet = (days: number, done: number) =>
  Array.from({ length: days }, (_, i) => priceOfShow(i ? 'mime' : 'play', done)).reduce((a, b) => a + b, 0);

/** Level ground needs a bank of earth first, and arches below the seats. A hill has both. */
export function theatreStages(back: Back, seats: Seats = 'wood'): StageDef[] {
  const isFlat = back === 'arches';
  const wood = { coins: 250, goods: { wood: 4 * LOAD }, hands: 10, months: 1 };
  const stone = { coins: 350, goods: { stone: 5 * LOAD }, hands: 14, months: 3 };
  const row = seats === 'wood' ? wood : stone;
  const arches = {
    coins: row.coins + 300,
    goods: { ...row.goods, stone: (seats === 'stone' ? 11 : 6) * LOAD },
    hands: 14,
    months: row.months + 3,
  };
  return [
    isFlat
      ? { id: 'bank', coins: 90, goods: {}, hands: 10, months: 2 }
      : { id: 'slope', coins: 50, goods: {}, hands: 6, months: 1 },
    isFlat
      ? { id: seats === 'wood' ? 'archBenches' : 'archTiers', ...arches }
      : { id: seats === 'wood' ? 'benches' : 'tiers', ...row },
    { id: 'stageWall', coins: 400, goods: { stone: 4 * LOAD, wood: 2 * LOAD }, hands: 12, months: 3 },
    { id: 'firstNight', coins: 250, goods: { pottery: LOAD }, hands: 4, months: 1 },
  ];
}
