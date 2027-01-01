// Is what a save tells about a great work possible?
import { COLOURS, RACES } from '../data/circus';
import { GREAT, type GreatStage, isGreat } from '../data/greatWorks';
import { MONTH } from '../data/year';
import { billOf, workIn } from './greatWorks';
import type { Bld, Good, Work } from './types';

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
export function isGreatWhole({ kind, site, work }: Bld, tick: number): boolean {
  if (!isGreat(kind) || !work || site) return false;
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
