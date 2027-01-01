// The brickyard: when it works, what it waits for, and which towns build with bricks.
import { BRICKS, inBrick } from '../data/bricks';
import { BUILDINGS } from '../data/buildings';
import { WAGE } from '../data/rules';
import { BRICK_WORDS } from '../data/text/bricks';
import type { StageDef } from '../data/works';
import { MONTH } from '../data/year';
import { today } from './calendar';
import { add, countMade, countUsed, noGoods, noRoom, stockOf, type Wait } from './goods';
import { has, spaceIn } from './stores';
import type { Town } from './town';
import type { Bld, FreePlay, Good, Kind } from './types';
import { lackedByWorks } from './works';

/** The town began after there were bricks: its garden walls and its paving use them first. An older one may make them, and goes on
 * as it was. */
export const buildsInBrick = (book: Pick<FreePlay, 'bricks'> | null | undefined) => !!book?.bricks;

/** Its aqueduct, its hall and the roofs of its temples take them too. */
export const hasBrickBills = (t: Town) => t.rules.brickBills && buildsInBrick(t.state.freePlay);
/** The stages of a work that nobody has placed yet, with the bills of this town. */
export const billsHere = (t: Town, kind: Kind, stages: StageDef[]) =>
  hasBrickBills(t) ? inBrick(kind, stages) : stages;

/** A yard stands, some lie in a store, or a partner brings them. */
export const hasBricks = (t: Town) =>
  t.listOf('brickyard', ['brickyard']).length > 0 ||
  stockOf(t, 'brick') > 0 ||
  Object.values(t.state.freePlay?.trade.orders ?? {}).some(({ brick }) => brick?.kind === 'buy');

export const isBrickSeason = (t: Town) => BRICKS.months.includes(today(t).month);
const NEEDS = Object.entries(BRICKS.needs) as [Good, number][];

/** Why no new lot is laid out. Undefined if one can. */
export function brickWait(t: Town, b: Bld): Wait | undefined {
  if (b.fire) return undefined;
  if (!isBrickSeason(t)) return { why: 'rest', text: BRICK_WORDS.rest };
  if (stockOf(t, 'brick') >= BRICKS.most + lackedByWorks(t, 'brick'))
    return { why: 'enough', text: BRICK_WORDS.enough };
  if (spaceIn(t, b, 'brick') < BRICKS.gives) return { why: 'room', text: noRoom(t, 'brick') };
  const lacking = NEEDS.find(([good, units]) => has(b, good) < units);
  return lacking && { why: 'goods', text: noGoods(t, lacking[0]) };
}
/** Each tick with its people there. */
export function stepBricks(t: Town, b: Bld) {
  if (b.fire) {
    if (--b.fire.ticksLeft > 0) return;
    delete b.fire;
    add(b, 'brick', BRICKS.gives);
    countMade(t, 'brick', BRICKS.gives);
    return;
  }
  // The first lot of a day after the clay came is soon enough.
  if ((t.state.tick + b.id) % 20 || brickWait(t, b)) return;
  for (const [good, units] of NEEDS) {
    add(b, good, -units);
    countUsed(t, good, units);
  }
  b.fire = { ticksLeft: Math.round(BRICKS.takes * MONTH) };
}
/** Wages of a full season. In winter nobody is paid. */
export const brickWages = () => BUILDINGS.brickyard.jobs * BRICKS.months.length * WAGE;
