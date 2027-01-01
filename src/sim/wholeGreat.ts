// Is what a save tells about a great work possible?

import { COLOURS, RACES } from '../data/circus';
import { FORUM, GAMES, GREAT, type GreatStage, isGreat } from '../data/greatWorks';
import { FREE_PLAY_START } from '../data/modes';
import { THEATRE } from '../data/theatre';
import { MONTH, SCHEDULE } from '../data/year';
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
/** Only the circus has a race day, and only after its first stage. */
export function wholeRaces({ kind, races, work }: Bld, tick: number): boolean {
  if (races === undefined) return true;
  if (kind !== 'circus' || !races || typeof races !== 'object') return false;
  const { off, last, ...rest } = races;
  if (Object.keys(rest).length || (off !== undefined && off !== true)) return false;
  if (last === undefined) return true;
  return (
    !!work?.done &&
    !!last &&
    isCount(last.tick, 0, tick) &&
    last.tick % MONTH === RACES.start &&
    COLOURS.includes(last.won) &&
    isCount(last.homes, 0, 100000)
  );
}
/** Only the amphitheatre has guests, and they are people of a partner of this land. */
export function wholeGames({ kind, games, work }: Bld, tick: number, partners: readonly Partner[]): boolean {
  if (games === undefined) return true;
  if (kind !== 'amphitheatre' || !games || typeof games !== 'object') return false;
  const { next, last, ...rest } = games;
  if (Object.keys(rest).length) return false;
  if (next !== undefined && next !== 'nobody' && !partners.includes(next)) return false;
  if (last === undefined) return next !== undefined;
  if (!last || typeof last !== 'object') return false;
  const { tick: day, partner, strangers, sales, thanks, ...more } = last;
  return (
    !Object.keys(more).length &&
    !!work?.done &&
    isCount(day, 0, tick) &&
    day % MONTH === GAMES.start &&
    ((FREE_PLAY_START.month - 1 + Math.floor(day / MONTH)) % 12) + 1 === GAMES.month &&
    partners.includes(partner) &&
    // As many as one of its stages until now brings, and a guest buys one thing.
    GAMES.strangers.slice(1, work.done + 1).includes(strangers) &&
    isCount(sales, 0, strangers * Math.max(...Object.values(THEATRE.stall))) &&
    thanks === (GAMES.strangers.indexOf(strangers) >= GAMES.thanks.from ? true : undefined)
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
  const asked = stages.slice(0, done + (running ? 1 : 0)).filter((stage) => stage.asks);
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
