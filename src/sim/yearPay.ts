// The law of money for the guide. Before he asks for anything that costs wages, he asks if the town can pay it for a year. And in a town
// that loses money he names the work that costs wages and gives the least.
import { BUILDINGS } from '../data/buildings';
import { COINS_TO_SPARE } from '../data/freePlay';
import { LOAD } from '../data/goods';
import { YIELDS } from '../data/land';
import { HAWKER_FLOORS } from '../data/rules';
import { CLOSE_WORK } from '../data/text/freePlay';
import { tileAt } from './ground';
import { homesOf } from './hawkers';
import { yieldsNow } from './land';
import { sellsFood, sellsGoods } from './market';
import { monthlyBalance, upkeepRate } from './money';
import { yearAhead } from './outlook';
import { ovensEnough, PLENTY_OF_BREAD } from './ovens';
import { canWait } from './pauseAdvice';
import { homesOn } from './rounds';
import { wageNow } from './silver';
import { isUnpaid, jobsOf } from './staff';
import type { Town } from './town';
import { priceOf } from './trade';
import type { Bld, GuideStep, Kind } from './types';

const YEAR = 12;
const balances = new WeakMap<Town, { key: string; coins: number }>();
/** What the town earns in a month. The look ahead takes a moment, and one sentence of the sign writer asks for it several times. */
export function monthNow(t: Town): number {
  const key = `${t.state.tick} ${t.revision} ${t.state.freePlay?.pay.hands}`;
  const known = balances.get(t);
  if (known?.key === key) return known.coins;
  const coins = monthlyBalance(t);
  balances.set(t, { key, coins });
  return coins;
}
const purses = new WeakMap<Town, { key: string; changes: number[] }>();
/** How much more or less than now lies in the chest at the end of each of the next months. */
function changesAhead(t: Town): number[] {
  const key = `${t.state.tick} ${t.revision} ${t.state.freePlay?.pay.hands}`;
  const known = purses.get(t);
  if (known?.key === key) return known.changes;
  const changes = yearAhead(t).purse.map((coins) => coins - t.state.money);
  purses.set(t, { key, changes });
  return changes;
}
/** The month in which a debt ends by itself, as the year ahead stands now. Undefined if a year is not enough. */
export function endOfDebt(t: Town): number | undefined {
  const month = changesAhead(t).findIndex((change) => t.state.money + change >= 0);
  return month < 0 ? undefined : month + 1;
}
/** Coins that the chest must hold, beside the price, so that one more of these never brings it below zero within a year. The average month
 * says too little: in winter no partner comes, and the grain of the year is bought in one season. */
export function yearShort(t: Town, kind: Kind): number {
  const { jobs, cost } = BUILDINGS[kind];
  if (!jobs) return 0;
  const more = jobs * wageNow(t) + (cost * upkeepRate(t)) / YEAR;
  const worst = changesAhead(t).map((change, month) => more * (month + 1) - change);
  return Math.max(0, Math.ceil(Math.max(0, ...worst)));
}
/** It earns its wages back, or it is the food itself. */
const EARNS: Kind[] = ['claypit', 'kiln', 'forester', 'farm', 'farmhouse', 'beans', 'pigs', 'landing'];
export const earnsItsWages = (kind: Kind) => EARNS.includes(kind);
export const canPayYear = (t: Town, kind: Kind) =>
  earnsItsWages(kind) || t.state.money - BUILDINGS[kind].cost >= yearShort(t, kind);

interface Useless {
  b: Bld;
  /** Coins a month. */
  wages: number;
  task: string;
}
const isAtWork = (t: Town, b: Bld) =>
  !b.site && !b.paused && !!b.staffed && jobsOf(t, b) > 0 && !isUnpaid(t, b);
/** The homes that its people come to. */
function doorsOfRound(t: Town, b: Bld): Bld[] {
  if (b.kind !== 'watch') return homesOf(t, b);
  const ids = new Set(
    b.beats.flatMap((id) => [...homesOn(t, t.state.beats.find((one) => one.id === id)?.tiles ?? [])]),
  );
  return [...ids].flatMap((id) => t.bld(id) ?? []);
}
/** Of what one seller can carry. Between the two, families can move in and out without a shop that closes and opens in turn. */
const CLOSES = 0.85;
const OPENS = 1.15;
/** Would every door still see one of the others, and nobody carry more than he can? */
function isTwice(t: Town, b: Bld, others: Bld[], part: number): boolean {
  if (!others.length) return false;
  const homes = doorsOfRound(t, b).filter((home) => home.live);
  const rounds = others.map((one) => new Set(doorsOfRound(t, one)));
  if (homes.some((home) => !rounds.some((round) => round.has(home)))) return false;
  if (b.kind === 'watch') return true;
  return rounds.every(
    (round) =>
      [...round].reduce(
        (sum, home) => sum + home.floors / Math.max(1, rounds.filter((one) => one.has(home)).length),
        0,
      ) <=
      HAWKER_FLOORS * part,
  );
}
/** A herd or a boat that brings less than its people cost in a year. */
function brings(t: Town, b: Bld, units: number) {
  const good = YIELDS[b.kind]?.good;
  return good ? (units / LOAD) * priceOf(t, good, 'buy') : 0;
}
const SMALL_LAND: Kind[] = ['pigs', 'landing', 'beans'];
/** Less than half of what its people cost. */
const bringsLittle = (t: Town, b: Bld, units: number) =>
  SMALL_LAND.includes(b.kind) && brings(t, b, units) < (BUILDINGS[b.kind].jobs * wageNow(t) * YEAR) / 2;

/** What could be closed without anybody missing it: the dearest one. */
export function useless(t: Town): Useless | undefined {
  const all: Useless[] = [];
  const yields = yieldsNow(t);
  const wage = wageNow(t);
  const add = (b: Bld, task: (kind: Kind, coins: number) => string) => {
    const wages = jobsOf(t, b) * wage;
    all.push({ b, wages, task: task(b.kind, Math.round(wages)) });
  };
  for (const isSame of [sellsFood, sellsGoods, (b: Bld) => b.kind === 'watch']) {
    const same = t.state.blds.filter((b) => isSame(b) && isAtWork(t, b));
    for (const b of same)
      if (
        b.kind !== 'marketHall' &&
        isTwice(
          t,
          b,
          same.filter((one) => one !== b),
          CLOSES,
        )
      )
        add(b, CLOSE_WORK.twice);
  }
  const oven = t.state.blds.filter((b) => b.kind === 'bakery' && isAtWork(t, b)).at(-1);
  if (oven && ovensEnough(t, 1, PLENTY_OF_BREAD)) add(oven, CLOSE_WORK.twice);
  for (const b of t.state.blds) {
    if (!isAtWork(t, b)) continue;
    const units = yields.get(b.id);
    const year = BUILDINGS[b.kind].jobs * wage * YEAR;
    if (units !== undefined && bringsLittle(t, b, units))
      all.push({
        b,
        wages: year / YEAR,
        task: CLOSE_WORK.little(b.kind, Math.round(units), Math.round(year)),
      });
  }
  return all.sort((one, other) => other.wages - one.wages || other.b.id - one.b.id)[0];
}
/** Somebody told it to rest, and nobody would miss it still. */
export function isSpare(t: Town, b: Bld): boolean {
  if (!b.paused) return false;
  if (b.kind === 'bakery') return ovensEnough(t);
  // What he closed in a debt waits for a chest with something in it, and not for the first coin.
  if (canWait(b.kind)) return t.state.money < COINS_TO_SPARE;
  // Who closed a hut that brought nothing does not hear the next day that it should open.
  if (SMALL_LAND.includes(b.kind)) return bringsLittle(t, b, yieldsNow(t).get(b.id) ?? 0);
  const isSame = sellsFood(b)
    ? sellsFood
    : sellsGoods(b)
      ? sellsGoods
      : b.kind === 'watch'
        ? (one: Bld) => one.kind === 'watch'
        : undefined;
  return (
    !!isSame &&
    isTwice(
      t,
      b,
      t.state.blds.filter((one) => one !== b && isSame(one) && isAtWork(t, one)),
      OPENS,
    )
  );
}
export function closeAdvice(t: Town): GuideStep | undefined {
  const one = useless(t);
  return (
    one && {
      id: 'earn',
      say: CLOSE_WORK.say,
      task: one.task,
      place: tileAt(t, one.b.x, one.b.y),
      done: false,
    }
  );
}
