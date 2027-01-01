// The switches of modes.ts, for tests that play by other rules than the game. All test files run in one process, so each of
// these puts the rules back as they were, and not to a value that somebody remembers. guard.ts looks after it.
import { afterAll, beforeAll } from 'bun:test';
import { MODES, type ModeRules } from '../src/data/modes';

type Switches = Partial<
  Pick<
    ModeRules,
    | 'barley'
    | 'drought'
    | 'fields'
    | 'water'
    | 'beauty'
    | 'bigTown'
    | 'coin'
    | 'contracts'
    | 'fire'
    | 'gods'
    | 'ships'
    | 'posts'
    | 'shore'
    | 'iron'
    | 'coast'
    | 'evenSmoke'
    | 'secondCart'
    | 'favours'
    | 'gold'
    | 'handsome'
    | 'levels'
    | 'news'
    | 'manyHands'
    | 'patron'
    | 'elite'
    | 'brick'
    | 'brickBills'
    | 'greatWorks'
    | 'pit'
    | 'snow'
    | 'flood'
    | 'storm'
    | 'porters'
    | 'prices'
    | 'taxes'
    | 'lenders'
    | 'silver'
    | 'stone'
    | 'theatre'
    | 'trust'
    | 'twoStreets'
    | 'vines'
    | 'war'
  >
>;

/** Prices, taxes, lenders and silver as they were before 2027: for tests about something else that count each coin. */
export const OLD_MONEY: Switches = { prices: false, taxes: false, lenders: false, silver: false };

/** Boats, partners, fish and ore as they were before 2027. */
export const OLD_WATER: Switches = { ships: false, posts: false, shore: false, iron: false, coast: false };

/** Smoke that counts from the corner of a building, as before 2027. */
export const OLD_SMOKE: Switches = { evenSmoke: false };

/** Free play has these rules now. Gives the way back. */
export function setRules(rules: Switches): () => void {
  const before = { ...MODES.freePlay };
  Object.assign(MODES.freePlay, rules);
  return () => {
    for (const rule of Object.keys(rules) as (keyof Switches)[]) MODES.freePlay[rule] = before[rule];
  };
}
/** All tests of this file play by these rules. */
export function playWith(rules: Switches) {
  let back = () => {};
  beforeAll(() => {
    back = setRules(rules);
  });
  afterAll(() => back());
}
/** Only this part of a test plays by these rules, also when it fails. */
export function during<T>(rules: Switches, play: () => T): T {
  const back = setRules(rules);
  try {
    return play();
  } finally {
    back();
  }
}
/** For a test that counts coins or loads by hand: it plays with the prices and limits from before 2027. All else plays with those of today. */
export const inOldMoney = (play: () => void) => () => during(OLD_MONEY, play);
/** For a test about the farm that new towns do not have any more: it plays a town that began before the farmhouses. */
export const inOldTown = (play: () => void) => () => during({ fields: false }, play);
