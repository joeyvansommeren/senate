// Is the council of a saved town whole? Its names and works lead to words and rules, so an unknown one is never let in.
import { allOf } from '../data/allOf';
import { aqueductStages, MARKET_HALL } from '../data/bigTown';
import { COUNCIL_MEMBERS } from '../data/council';
import { WORKS } from '../data/works';
import { COUNCIL_FORMS, COUNCIL_WORKS } from './councilWorks';
import type { Council, CouncilAsk, CouncilMemory, CouncilStone } from './types';

const STATES = allOf<Council['state']>({ quiet: true, asked: true, taken: true, refused: true, done: true });
const GOT = allOf<CouncilMemory['got']>({ done: true, refused: true, passed: true });
const isObject = (now: unknown) => typeof now === 'object' && now !== null && !Array.isArray(now);
const isCount = (now: number, from = 0) => Number.isInteger(now) && now >= from;
const areIds = (ids: number[]) => Array.isArray(ids) && ids.every((id) => isCount(id, 1));

/** So many stages a wish can name. */
const stagesIn = (work: CouncilAsk['work']) =>
  work === 'temple'
    ? WORKS.temple.length
    : work === 'marketHall'
      ? MARKET_HALL.length
      : work === 'aqueduct' || work === 'pipe'
        ? aqueductStages(1).length
        : 0;

export function isCouncilWhole(now: Council, isTile: (tile: number) => boolean, theatre = false): boolean {
  const isWork = ({ member, work }: Pick<CouncilAsk, 'member' | 'work'>) =>
    COUNCIL_MEMBERS.includes(member) &&
    Object.hasOwn(COUNCIL_WORKS, work) &&
    (work !== 'theatre' || (theatre && member === 'herennia'));
  if (!isObject(now) || !STATES.includes(now.state) || !isObject(now.memory)) return false;
  const { since, met, asks, chosen, from, made, memory, stones, state } = now;
  const isAsk = (ask: CouncilAsk) =>
    isObject(ask) &&
    isWork(ask) &&
    isTile(ask.place) &&
    (ask.to === undefined || isTile(ask.to)) &&
    isCount(ask.nth) &&
    (COUNCIL_FORMS[ask.work]?.includes(ask.form ?? '') ?? ask.form === undefined) &&
    (ask.stage === undefined
      ? ask.work !== 'temple'
      : isCount(ask.stage) && ask.stage < stagesIn(ask.work)) &&
    (ask.bld === undefined || (isCount(ask.bld, 1) && ask.stage !== undefined));
  const isStone = (stone: CouncilStone) =>
    isObject(stone) && isWork(stone) && isCount(stone.month) && areIds(stone.ids) && stone.ids.length > 0;
  return (
    [since, from, chosen].every((one) => isCount(one)) &&
    isCount(met, -1) &&
    Array.isArray(asks) &&
    asks.every(isAsk) &&
    // A question has somebody who asks it, and an answer was given to one of them.
    (state === 'quiet' ? asks.length === 0 : chosen < asks.length) &&
    areIds(made) &&
    (state !== 'taken' || made.length > 0) &&
    (now.asked === undefined ||
      (Array.isArray(now.asked) &&
        now.asked.every((one) => isObject(one) && isWork(one) && isCount(one.month)))) &&
    (now.building === undefined ||
      (Array.isArray(now.building) &&
        now.building.every(
          (one) => isObject(one) && isAsk(one.ask) && areIds(one.made) && one.made.length > 0,
        ))) &&
    Array.isArray(stones) &&
    stones.every(isStone) &&
    Object.entries(memory).every(
      ([member, last]) =>
        isObject(last) &&
        isWork({ member: member as CouncilAsk['member'], work: last.work }) &&
        isCount(last.month) &&
        GOT.includes(last.got) &&
        (last.other === undefined || COUNCIL_MEMBERS.includes(last.other)),
    )
  );
}
