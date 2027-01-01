// The one day of the circus: docs/plan/32-monuments.md. In mid November the fields rest, and each side of the town drives under a
// colour of its own. The rules are in sim/races.ts, the words in text/circus.ts.
import { DAY } from './theatre';

export const COLOURS = ['red', 'white', 'blue', 'green'] as const;
export type Colour = (typeof COLOURS)[number];
export const RACES = {
  month: 11,
  /** The tick of the month in which they start: noon of the 15th. */
  start: 14 * DAY + DAY / 2,
  /** The day itself is over in a second and a half. So the picture shows it for longer, as that of the theatre: seven laps, and one
   * more for the winner. */
  lasts: 38 * DAY,
  honour: 8 * DAY,
  /** For so many days the colour that won hangs in its street. */
  cloth: 60 * DAY,
  /** By finished stages: coins for the day. Before there are gates, people run. */
  price: [0, 40, 80, 150, 150, 150],
  /** From this finished stage on teams with horses start. */
  teams: 3,
  /** By finished stages: so many sides of the town have seats, the one with the most people first. */
  seated: [0, 0, 0, 0, 2, 4],
  /** Without a seat one comes only from so many steps, stands on the bank, and forgets it sooner. */
  walk: 36,
  /** Months in which a home remembers the day. */
  joy: { seat: 4, bank: 2 },
};

/** What the sign writer tells about a race, and what one sees: he leads, he comes from behind, or he goes past two others. */
export const TALES = ['leads', 'comeback', 'outside'] as const;
export type Tale = (typeof TALES)[number];
export const taleOf = (year: number): Tale => TALES[Math.abs(year) % TALES.length];
