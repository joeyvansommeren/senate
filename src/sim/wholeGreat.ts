// Is what a save tells about a great work possible?

import { COLOURS, RACES } from '../data/circus';
import {
  FORUM,
  GAMES,
  GIANT_GAMES,
  GIANT_RACES,
  GREAT,
  type Great,
  type GreatStage,
  isGreat,
} from '../data/greatWorks';
import { FREE_PLAY_START } from '../data/modes';
import { THEATRE } from '../data/theatre';
import { MONTH, SCHEDULE } from '../data/year';
import { quartersWith, smallOf } from './giants';
import { billOf, workIn } from './greatWorks';
import type { Bld, FreePlay, Good, Partner, Work } from './types';

const isCount = (n: unknown, from: number, to: number) =>
  Number.isInteger(n) && (n as number) >= from && (n as number) <= to;

const areTrees = (trees: NonNullable<Work['trees']>, now: number) =>
  !!trees &&
  Array.isArray(trees.tiles) &&
  trees.tiles.length > 0 &&
  new Set(trees.tiles).size === trees.tiles.length &&
  trees.tiles.every((tile) => isCount(tile, 0, 1e6)) &&
  isCount(trees.into, 0, 1e4) &&
  isCount(trees.over, 0, 1e4) &&
  Object.keys(trees).length === (trees.young === undefined ? 3 : 4) &&
  Object.entries(trees.young ?? {}).every(
    ([tile, month]) => trees.tiles.includes(Number(tile)) && isCount(month, 0, now),
  );
/** A home remembers the last race day for some months, and nobody else does. */
export const wholeRaceMemory = ({ kind, live, raceUntil }: Bld, tick: number) =>
  raceUntil === undefined ||
  ((kind === 'plot' || kind === 'elite') &&
    live &&
    isCount(raceUntil, 0, tick + Math.max(...Object.values(RACES.joy)) * MONTH));
/** The month of the year in which this tick lies. */
const monthAt = (tick: number) => ((FREE_PLAY_START.month - 1 + Math.floor(tick / MONTH)) % 12) + 1;
/** A guest buys one thing, and no more guests came than its houses give meals now: they never become fewer. A small circus has guests in
 * its book when its giant began, had its day, and was taken back. */
const mostRaceSales = (work: Work) =>
  (GIANT_RACES.guests +
    (Array.isArray(work.quarters) ? quartersWith({ kind: 'greatCircus', work } as Bld, 'meals') : 0) *
      GIANT_RACES.meals) *
  Math.max(...Object.values(THEATRE.stall));
/** Only the circus has a race day, and only after its first stage. */
export function wholeRaces({ kind, races, work }: Bld, tick: number): boolean {
  if (races === undefined) return true;
  const isGiant = kind === 'greatCircus';
  if ((kind !== 'circus' && !isGiant) || !races || typeof races !== 'object') return false;
  const { off, last, ...rest } = races;
  if (Object.keys(rest).length || (off !== undefined && off !== true)) return false;
  if (last === undefined) return true;
  return (
    (!!work?.done || isGiant) &&
    !!last &&
    isCount(last.tick, 0, tick) &&
    last.tick % MONTH === RACES.start &&
    monthAt(last.tick) === RACES.month &&
    COLOURS.includes(last.won) &&
    isCount(last.homes, 0, 100000) &&
    (last.sales === undefined ||
      ((isGiant || work!.done === GREAT.circus.stages.length) &&
        isCount(last.sales, 1, mostRaceSales(work!))))
  );
}
/** One answer for each quarter that has begun, and no list where nobody was asked. */
const areQuarters = (now: Work['quarters'], asked: GreatStage[]) =>
  asked.length
    ? Array.isArray(now) &&
      now.length === asked.length &&
      asked.every(({ asks }, i) => asks!.includes(now[i]))
    : now === undefined;
/** A giant in its first stage knows what it was, and no other work does. */
function isSmallWhole(kind: Great, { small, done, running }: Work, tick: number): boolean {
  const before = smallOf(kind);
  if (!before || done) return small === undefined;
  if (!running || !small || typeof small !== 'object') return false;
  const { roads, answer, trees, ready, inUse, ...rest } = small;
  const asked = GREAT[before].stages.find((stage) => stage.asks && !stage.sets);
  return (
    !Object.keys(rest).length &&
    !!roads &&
    typeof roads === 'object' &&
    Object.entries(roads).every(([tile, level]) => isCount(Number(tile), 0, 1e6) && isCount(level, 1, 9)) &&
    (asked ? asked.asks!.includes(answer as string) : answer === undefined) &&
    (trees === undefined || areTrees(trees, tick / MONTH)) &&
    (ready === undefined || (isCount(ready, 0, tick / MONTH) && inUse === undefined)) &&
    (inUse === undefined || inUse === true)
  );
}
/** So many as came on a day of the giant until now, or on the last one of the small ring. All the towns only come when it is open. */
function areGiantGuests(
  { done, quarters = [] }: Work,
  { strangers, thanks, all }: NonNullable<NonNullable<Bld['games']>['last']>,
): boolean {
  const { stages } = GREAT.colosseum;
  const stairsAt = (stage: number) =>
    quarters
      .slice(0, stages.slice(0, stage).filter(({ many }) => many).length)
      .filter((one) => one === 'stairs').length * GIANT_GAMES.stairs;
  const isOpen = done === stages.length;
  if (all !== undefined)
    return all === true && isOpen && thanks === true && strangers === GIANT_GAMES.all + stairsAt(done);
  const before = GAMES.strangers.indexOf(strangers);
  const small = GAMES.strangers.at(-1)!;
  if (before > 0 && strangers < small) return thanks === (before >= GAMES.thanks.from ? true : undefined);
  const reached = Array.from({ length: Math.min(done, stages.length - 1) + 1 }, (_, stage) => stage);
  return (
    thanks === true &&
    reached.some((stage) => strangers === small + stage * GIANT_GAMES.each + stairsAt(stage))
  );
}
/** Only the amphitheatre has guests, and they are people of a partner of this land. */
export function wholeGames({ kind, games, work }: Bld, tick: number, partners: readonly Partner[]): boolean {
  if (games === undefined) return true;
  if ((kind !== 'amphitheatre' && kind !== 'colosseum') || !games || typeof games !== 'object') return false;
  const { next, last, ...rest } = games;
  if (Object.keys(rest).length) return false;
  if (next !== undefined && next !== 'nobody' && !partners.includes(next)) return false;
  if (last === undefined) return next !== undefined;
  if (!last || typeof last !== 'object') return false;
  const { tick: day, partner, strangers, sales, thanks, all, ...more } = last;
  return (
    !Object.keys(more).length &&
    (!!work?.done || kind === 'colosseum') &&
    isCount(day, 0, tick) &&
    day % MONTH === GAMES.start &&
    monthAt(day) === GAMES.month &&
    partners.includes(partner) &&
    isCount(sales, 0, strangers * Math.max(...Object.values(THEATRE.stall))) &&
    (kind === 'colosseum'
      ? areGiantGuests(work!, last)
      : // Only from the opening of the giant on they are of all towns.
        all === undefined && // As many as one of its stages until now brings, and a guest buys one thing.
        GAMES.strangers.slice(1, work!.done + 1).includes(strangers) &&
        thanks === (GAMES.strangers.indexOf(strangers) >= GAMES.thanks.from ? true : undefined))
  );
}
export function isGreatWhole({ kind, site, work, family }: Bld, tick: number): boolean {
  if (!isGreat(kind) || !work || site) return false;
  // Only the round tomb has the name of a family.
  if (family !== undefined && !(kind === 'roundTomb' && (work.done || work.running))) return false;
  const { stages } = GREAT[kind];
  const { done, running, ticksLeft, got, answer, god, when, paid, hands, master, trees, ready, inUse, bill } =
    work;
  const isReady = done === stages.length;
  if (ready !== undefined && !(isReady && isCount(ready, 0, tick / MONTH) && inUse === undefined))
    return false;
  if (inUse !== undefined && !(isReady && inUse === true)) return false;
  if (trees !== undefined && !(areTrees(trees, tick / MONTH) && (done || running))) return false;
  if (!isCount(done, 0, stages.length - (running ? 1 : 0))) return false;
  if (when !== undefined && when !== 'winter' && when !== 'first') return false;
  const reached = stages.slice(0, done + (running ? 1 : 0));
  const asked = reached.filter((stage) => stage.asks && !stage.many);
  const quarters = reached.filter((stage) => stage.many);
  if (!areQuarters(work.quarters, quarters) || !isSmallWhole(kind, work, tick)) return false;
  const isAnswer = (now: unknown, one: GreatStage | undefined) =>
    one ? one.asks!.includes(now as string) : now === undefined;
  if (
    !isAnswer(
      answer,
      asked.find(({ sets }) => !sets),
    ) ||
    !isAnswer(
      god,
      asked.find(({ sets }) => sets),
    )
  )
    return false;
  if (!running)
    return (
      ticksLeft === 0 &&
      !Object.keys(got).length &&
      paid === undefined &&
      bill === undefined &&
      hands === undefined &&
      master === undefined
    );
  const stage = stages[done];
  if (bill !== undefined && JSON.stringify(bill) !== JSON.stringify(billOf(stage))) return false;
  if (!isCount(ticksLeft, 1, workIn(stage))) return false;
  if (paid !== undefined && !isCount(paid, 0, Math.max(1, stage.loads.length))) return false;
  if (hands !== undefined && !isCount(hands, 1, stage.hands)) return false;
  if (!Object.entries(got).every(([good, units]) => isCount(units, 0, stage.goods[good as Good] ?? 0)))
    return false;
  if (!stage.master) return master === undefined;
  if (!master || typeof master !== 'object') return false;
  const { due, here, away, hungry, ...rest } = master;
  if (Object.keys(rest).length) return false;
  const now = Math.floor(tick / MONTH);
  return (
    [due !== undefined, here === true, away === true].filter(Boolean).length === 1 &&
    (due === undefined || isCount(due, 0, now + 12)) &&
    (hungry === undefined || (here === true && isCount(hungry, 1, 12)))
  );
}
/** What the basilica gave back in January, and how much of it Undo has brought in since. */
export const areBids = (bids: FreePlay['bids'], tick: number) =>
  bids === undefined ||
  (!!bids &&
    typeof bids === 'object' &&
    Object.keys(bids).length === 4 &&
    isCount(bids.tick, 0, tick) &&
    bids.tick % MONTH === SCHEDULE.taxes &&
    tick - bids.tick < 12 * MONTH &&
    Number.isFinite(bids.paid) &&
    bids.paid >= 0 &&
    Number.isFinite(bids.back) &&
    bids.back >= 0 &&
    bids.share > 0 &&
    FORUM.share.includes(bids.share));
