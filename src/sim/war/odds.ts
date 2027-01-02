// How a fight would probably end. The game fights it out twenty times by the real rule, with twenty other days, and tells only a word.
import { ENEMIES, THEIR_BOAT } from '../../data/war/enemies';
import { HUNGRY } from '../../data/war/rules';
import { BAND, sizeOf } from '../../data/war/units';
import { foodMonths } from '../goods';
import type { Town } from '../town';
import type { Band, Bld, Raid } from '../types';
import { crewsOf } from './battle';
import { warOf } from './book';
import { THEIR_CAPTAINS } from './captain';
import { fieldFor, findWall, landOf } from './field';
import { fallenOf } from './fight';
import { type Comes, lineUp, lineUpAtWall, playOut } from './line';
import { heldGoal } from './raids';
import { comesBySea, ourShips, sailsOut } from './sea';

export const ODDS = ['sure', 'likely', 'even', 'unlikely', 'hopeless'] as const;
export type Odds = (typeof ODDS)[number];
const DAYS = 20;

/** Bands of sixteen, and the last one of the rest. On the water each is a boat. Ladders and engines come only to a wall: in the open they stay in the camp. */
export function theirBands({ who, men, answer, brings = [] }: Raid, isAtWall = false): Comes[] {
  const units = sailsOut({ answer }) ? [THEIR_BOAT] : ENEMIES[who].units;
  const list: Comes[] = [];
  for (let left = isAtWall ? men : men - slipsBy({ who, men, answer }), i = 0; left > 0; i++) {
    const unit = units[i % units.length];
    const isClimber = isAtWall && unit === 'roadman' && brings.includes('ladders');
    list.push({ unit, men: Math.min(sizeOf(unit), left), ...(isClimber && { ladders: true as const }) });
    left -= sizeOf(unit);
  }
  if (isAtWall) for (const unit of ['ram', 'onager'] as const) if (brings.includes(unit)) list.push({ unit });
  return list;
}
/** Men who land where nobody stands. Of several boats one always does, and a band on the beach can watch only one place. */
export const slipsBy = ({ who, men, answer }: Pick<Raid, 'who' | 'men' | 'answer'>) =>
  comesBySea(who) && !sailsOut({ answer }) && men > BAND ? BAND : 0;
/** All who come, with those at the engines. */
export const headsOf = (raid: Raid) =>
  theirBands(raid, true).reduce((sum, { unit, men = sizeOf(unit) }) => sum + men, 0);
export const ourBands = (bands: Band[]): Comes[] =>
  bands.map(({ id, unit, men, skill }) => ({ unit, men: men.length, skill, band: id }));
export const isHungryTown = (t: Town) => foodMonths(t) < HUNGRY;

/** For the card before the first step: on the ground where they stand now, which may be our wall. */
export function oddsNow(t: Town) {
  const book = warOf(t);
  const f = book?.fight;
  if (!book?.coming || !f) return undefined;
  if (f.sea) return oddsFor(t, book.coming, ourShips(t, crewsOf(t, f)));
  const goes = book.bands.filter(({ id }) => f.bands.some(({ band }) => band === id));
  return oddsOf(t, book.coming, goes, f.walls && heldGoal(t));
}
/** The same question is asked with each picture of the panel, and its answer changes only with the town. */
const known = new WeakMap<Town, Map<string, { odds: Odds; falls: number }>>();
/** A word, and how many of a hundred of ours fall on a usual day. Undefined if nobody goes. "goal" is what they want behind the wall, when
 * ours stand on it. */
export const oddsOf = (t: Town, raid: Raid, bands: Band[], goal?: Bld) =>
  // Also while the ships are chosen: this is the other answer.
  oddsFor(t, { ...raid, answer: raid.answer === 'sail' ? 'go' : raid.answer }, ourBands(bands), goal);
/** The same for our ships, whatever the player has answered by now. */
export const oddsAtSea = (t: Town, raid: Raid) => oddsFor(t, { ...raid, answer: 'sail' }, ourShips(t));
function oddsFor(t: Town, raid: Raid, ours: Comes[], goal?: Bld): { odds: Odds; falls: number } | undefined {
  if (!ours.length) return undefined;
  const isHungry = isHungryTown(t);
  const theirs = theirBands(raid, !!goal);
  // Where they meet in the open, and what stands there now.
  const open = goal ? undefined : fieldFor(t, raid, Math.max(ours.length, theirs.length));
  const grass = open && landOf(t, open);
  const key = JSON.stringify([
    raid.seed,
    raid.men,
    raid.field,
    raid.brings,
    ours,
    isHungry,
    t.month(),
    goal ? t.revision : [open, Array.from(grass!.kind).join(''), Array.from(grass!.height).join()],
  ]);
  let asked = known.get(t);
  // Some questions stand on the page beside each other: one for each ground, and one for the wall.
  if (!asked || asked.size > 8) {
    asked = new Map();
    known.set(t, asked);
  }
  const old = asked.get(key);
  if (old) return old;
  const wall = goal && findWall(t, goal, ours.length, theirs.length);
  const ground = wall ?? open ?? fieldFor(t, raid, Math.max(ours.length, theirs.length));
  const land = landOf(t, ground);
  let won = 0;
  let fell = 0;
  for (let day = 1; day <= DAYS; day++) {
    // Never the day itself: nobody knows that one.
    const seed = (raid.seed ^ Math.imul(day, 0x9e3779b1)) >>> 0;
    const f = wall
      ? lineUpAtWall(wall, seed, ours, theirs, isHungry)
      : lineUp(ground, seed, ours, theirs, isHungry);
    playOut(f, THEIR_CAPTAINS[raid.who], land);
    if (f.winner === 0) won++;
    fell += fallenOf(f, 0);
  }
  const share = won / DAYS;
  const men = ours.reduce((sum, one) => sum + (one.men ?? sizeOf(one.unit)), 0);
  const odds =
    share >= 0.95
      ? 'sure'
      : share >= 0.7
        ? 'likely'
        : share >= 0.35
          ? 'even'
          : share >= 0.1
            ? 'unlikely'
            : 'hopeless';
  const answer = { odds: odds as Odds, falls: Math.round((100 * fell) / DAYS / men) };
  asked.set(key, answer);
  return answer;
}
