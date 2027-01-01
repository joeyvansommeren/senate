// Where the money comes from and where it goes, for the last 12 months. Write a line with note() at each change.
import type { Town } from './town';
import type { CoinKind } from './types';

const MONTHS = 12;
/** In the order of the page "Money": what comes in, then what goes out. */
export const COIN_KINDS: CoinKind[] = [
  'taxes',
  'sold',
  'gold',
  'silver',
  'rewards',
  'wages',
  'upkeep',
  'building',
  'works',
  'bought',
  'raids',
  'debt',
  'interest',
  'forgiven',
];

/** Coins that came in, or went out if the number is below zero. */
export function note(t: Town, kind: CoinKind, coins: number) {
  if (t.isTest || !coins) return;
  t.state.coins ??= {};
  t.state.coins[kind] ??= new Array(MONTHS).fill(0);
  t.state.coins[kind][MONTHS - 1] += coins;
}

/** The unrounded sum of a line in the book of coins. */
export const coinTotal = (t: Town, kind: CoinKind) =>
  (t.state.coins?.[kind] ?? []).reduce((sum, coins) => sum + coins, 0);

/** A new month begins. */
export function turnCoins(t: Town) {
  for (const list of Object.values(t.state.coins ?? {})) {
    list.shift();
    list.push(0);
  }
}

/** The sum of the last 12 months for each kind that is not zero. */
export function coinsOf(t: Town): [kind: CoinKind, coins: number][] {
  return COIN_KINDS.map((kind): [CoinKind, number] => [kind, coinTotal(t, kind)]).filter(
    ([, coins]) => Math.round(coins) !== 0,
  );
}

/** Is this record, from a save, whole? A save from before it has none. */
export const isCoinRecord = (coins: unknown) =>
  coins === undefined ||
  (typeof coins === 'object' &&
    coins !== null &&
    Object.entries(coins).every(
      ([kind, list]) =>
        COIN_KINDS.includes(kind as CoinKind) &&
        Array.isArray(list) &&
        list.length === MONTHS &&
        list.every(Number.isFinite),
    ));
