// Which weather a year has, and how it is now. All of it was settled on the first day of the town, so nobody finds better
// weather in a save, and nothing here uses the chance of the walkers. See docs/plan/24-weather.md.
import { textHash } from '../data/hash';
import { SNOW, WEATHER_YEARS, type Weather } from '../data/weather';
import { MONTH } from '../data/year';
import type { Town } from './town';

const YEAR = 12;
/** With this step the years of one town lie evenly over all numbers, and still nobody sees an order in them. */
const GOLDEN = (Math.sqrt(5) - 1) / 2;

/** The weather of this year of the town, 0 = its first one. The map says how often, and a switch that is off changes no other
 * year. */
export function weatherIn(t: Town, year: number): Weather | undefined {
  const { start } = t.state.freePlay ?? {};
  const parts = WEATHER_YEARS[t.map.key];
  if (start === undefined || !parts) return undefined;
  const place = (textHash(start, 'weather') / 2 ** 32 + year * GOLDEN) % 1;
  return (Object.keys(parts) as Weather[]).find((one) => {
    const [from, to] = parts[one]!;
    return place >= from && place < to;
  });
}

/** 0 = the first year of the town. */
export const yearOfTown = (t: Town) => Math.floor(t.month() / YEAR);

/** The place in this snow, in months from its beginning, and how long it lies. Undefined when there is none now, or "ahead" months
 * from now. */
function snowTime(t: Town, ahead = 0) {
  if (!t.state.freePlay?.snow) return undefined;
  const months = t.state.tick / MONTH + ahead;
  const { from, lasts } = SNOW.below[t.map.key] ?? SNOW.usual;
  const since = (months % YEAR) - from;
  const isNow = since > 0 && since < lasts && weatherIn(t, Math.floor(months / YEAR)) === 'snow';
  return isNow ? { since, lasts } : undefined;
}
/** How much snow lies on the town, from 0 to 1. It changes only the picture and what people say. */
export function snowNow(t: Town): number {
  const it = snowTime(t);
  return it ? Math.min(1, it.since / SNOW.comes, (it.lasts - it.since) / SNOW.goes) : 0;
}
/** Snow lies on the town, or comes within a month. */
export const isSnowNear = (t: Town) =>
  !!snowTime(t) || [0.25, 0.5, 0.75, 1].some((ahead) => snowTime(t, ahead));
/** How thick it falls, from 0 to 1. */
export function snowFalls(t: Town): number {
  const it = snowTime(t);
  if (!it) return 0;
  return Math.max(0, Math.min(1, it.since / 0.04, (it.lasts * SNOW.falls - it.since) / 0.06));
}
