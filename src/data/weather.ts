// The weather that a town remembers. See docs/plan/24-weather.md.
// The year of a town begins on 1 March. Each year has one number from 0 to 1, and each kind of weather owns a part of it. The
// parts of one map never touch, so a year has one kind of weather or none.

export type Weather = 'snow' | 'flood' | 'storm';
type Part = [from: number, to: number];

export const WEATHER_YEARS: Record<string, Partial<Record<Weather, Part>>> = {
  'arretium-open': { flood: [0, 0.2], storm: [0.3, 0.47], snow: [0.6, 0.8] },
  faesulae: { flood: [0, 0.2], storm: [0.3, 0.47], snow: [0.6, 0.8] },
  'river-mouth': { flood: [0, 0.2], storm: [0.3, 0.55], snow: [0.6, 0.7] },
  // Snow lasts longer below the Alps. Leave half the years quiet here too.
  comum: { snow: [0, 0.33], storm: [0.75, 0.92] },
};

/** A map from outside Italy brings its own. */
export const weathersOf = ({ key, weather }: { key: string; weather?: (typeof WEATHER_YEARS)[string] }) =>
  weather ?? WEATHER_YEARS[key];

/** The tick of a month at which the town looks at its weather: after the wages, so that a bill of the river is seen alone. */
export const WEATHER_AT = 15;

/** Months of the year of a town: 0 is March, 10 is January. */
export const SNOW = {
  /** When it begins to fall, and how long it lies until the last of it is gone. */
  usual: { from: 10.15, lasts: 0.45 },
  below: { comum: { from: 9.7, lasts: 1.4 } } as Record<string, { from: number; lasts: number }>,
  /** Months in which it comes, and in which it goes. */
  comes: 0.1,
  goes: 0.18,
  /** It falls in the first part of that time, and then the air is still. */
  falls: 0.45,
};

/** The river stands on the low ground from the middle of November on. Its great floods at Pisae and Florentia came in the same
 * month. Months are counted from the first of September, when it rises. */
export const FLOOD = {
  /** Steps from the river to the last tile that it reaches, on the maps that have a river. A lake does not run over. */
  reach: { 'arretium-open': 3, 'river-mouth': 3, faesulae: 3 } as Record<string, number>,
  /** Month of the year of a town: September. */
  rises: 6,
  comes: 2.5,
  goes: 3,
  /** The water needs so long to cover the land, and to leave it. */
  spreads: 0.12,
  mudUntil: 13,
  /** Not in the first months of a town. */
  after: 24,
  /** A town with fewer coins on that day is spared. */
  coins: 200,
  /** Coins for each floor of a home, a part of the price of any other building, and the most of the chest. */
  floor: 4,
  repair: 0.2,
  most: 0.25,
  /** What a tile with fresh mud gives, against a usual year. */
  mud: 1.25,
};

/** Some days of wind and rain in October. */
export const STORM = {
  /** Month of the year of a town: October. */
  month: 7,
  /** Parts of that month. */
  from: 0.45,
  to: 0.62,
  fades: 0.04,
  after: 24,
  /** At most so many trees fall, and none so far from the last house. */
  trees: 3,
  near: 7,
  /** One in so many homes in the open loses tiles, for so many coins each, and all of them together cost no more than "most". */
  every: 6,
  tiles: 3,
  most: 40,
  /** A tree, or higher ground, keeps the wind off so many tiles further on. */
  shelter: 2,
  /** A town with fewer coins pays nothing: its people mend the roofs themselves. */
  coins: 200,
};
/** From this depth on it is news, and lime does not set. */
export const SNOW_LIES = 0.5;
