// Small coins run short once, in a town of 1,000. The player can cut the old ones in half, wait until others bring some, or
// strike a coin of his own with a picture that he chooses. It never earns anything.
import { BUILDINGS } from '../data/buildings';
import { COIN, COIN_PICTURES, type CoinPicture, PLAIN_PICTURES } from '../data/coin';
import { COUNCIL_MEMBERS } from '../data/council';
import { COIN_NAMES, COIN_WORDS as words } from '../data/text/coin';
import { COUNCIL_NAMES } from '../data/text/council';
import { MONTH } from '../data/year';
import { keepFullBills, lastBill } from './bronze';
import { councilOf, isQuietDay, stonesOf } from './council';
import { crossingsOf } from './crossingLine';
import { countPeople } from './homes';
import { hasPits } from './pitLand';
import { addNotice } from './story/wall';
import { theatreOf } from './theatre';
import type { Town } from './town';
import type { Bld, CouncilMember, FreePlay } from './types';
import { templeStage, templeStageCalled } from './works';

type Coin = NonNullable<FreePlay['coin']>;
export const coinOf = (t: Town): Coin | undefined => (t.rules.coin ? t.state.freePlay?.coin : undefined);
/** Nobody can change silver, so some taxes stay out. A town that waits for its own coin still has none, but after a year the
 * merchants help here too. */
export const isCoinShort = (t: Town) => {
  const coin = coinOf(t);
  return (coin?.state === 'short' || coin?.state === 'wanted') && t.month() - coin.since < COIN.short;
};
/** The question is open, or he did something else and thinks again. A coin is struck only once. */
export const canStrike = (t: Town) => ['short', 'passed', 'halved'].includes(coinOf(t)?.state ?? '');
/** A picture is chosen, and the mint has work. */
export const wantsMint = (t: Town) => coinOf(t)?.state === 'wanted';
/** People speak about it for a year. */
export const speaksOfCoin = (t: Town, state: Coin['state']) => {
  const coin = coinOf(t);
  return coin?.state === state && t.month() - coin.since < COIN.talk;
};
/** How people say what stands on it. */
export const coinSaid = (t: Town) => COIN_NAMES[coinOf(t)?.picture ?? 'hare'].the;

// ---------- what can stand on it ----------
const stands = (t: Town, kind: Bld['kind']) => t.state.blds.some((b) => b.kind === kind && !b.site);
const IS_OURS: Record<(typeof COIN_PICTURES)[number], (t: Town) => boolean> = {
  temple: (t) => templeStage(t) >= templeStageCalled('roof'),
  bridge: (t) => crossingsOf(t).some((c) => c.kind !== 'ferry' && !c.ticksLeft),
  mask: (t) => !!theatreOf(t)?.work?.done,
  boat: (t) => stands(t, 'quay'),
  fish: (t) => stands(t, 'landing'),
  kiln: (t) => stands(t, 'kiln'),
  pick: (t) => stands(t, 'quarry'),
  sheep: (t) => stands(t, 'sheep'),
  ear: (t) => stands(t, 'farm') || stands(t, 'farmhouse'),
  ox: () => true,
  hare: () => true,
  gate: () => true,
  oak: () => true,
};
/** Whoever got most of what he asked for. Nobody gets on a coin for nothing. */
function dearestMember(t: Town): CouncilMember | undefined {
  const stones = stonesOf(t);
  const count = (member: CouncilMember) => stones.filter((stone) => stone.member === member).length;
  const [first] = [...COUNCIL_MEMBERS].sort((a, b) => count(b) - count(a));
  return count(first) ? first : undefined;
}
const COMMON: CoinPicture[] = ['ear', 'sheep', 'fish'];
/** Six to eight pictures from the life of this town, what it can be proud of first. Something plain is always there. */
export function coinPictures(t: Town): CoinPicture[] {
  const [least, most] = COIN.offers;
  const member = dearestMember(t);
  const own = COIN_PICTURES.filter((one) => !PLAIN_PICTURES.includes(one) && IS_OURS[one](t));
  const always = PLAIN_PICTURES.slice(0, 2);
  const special = [...own.slice(0, most - always.length - Number(!!member)), ...(member ? [member] : [])];
  const plain = PLAIN_PICTURES.slice(2, 2 + Math.max(0, least - special.length - always.length));
  const few = [...special, ...always, ...plain];
  // A town with little of its own still eats bread, and somebody in it has a sheep.
  const known = COMMON.filter((one) => !few.includes(one)).slice(0, Math.max(0, least - few.length));
  return [...few, ...known];
}

// ---------- the question and the answers ----------
/** Everything that the question shows. Undefined while there is none. */
export function coinQuestion(t: Town) {
  const coin = coinOf(t);
  if (!coin || !canStrike(t)) return;
  const { cost, jobs } = BUILDINGS.mint;
  // Undo can bring back a shortage that has run out since then. The next month ends it, and until then nobody asks about it.
  const isShort = isCoinShort(t);
  return {
    isShort,
    /** Months until the shortage ends by itself. */
    left: isShort ? COIN.short - (t.month() - coin.since) : 0,
    canHalve: isShort,
    pictures: coinPictures(t),
    cost,
    hands: jobs,
    months: COIN.striking / MONTH,
    short: Math.max(0, Math.ceil(cost + t.creditLimit - t.state.money)),
  };
}
/** Changes the coin, and Undo knows the way back. What time has changed since then stays. */
function change(t: Town, coin: Coin) {
  const free = t.state.freePlay!;
  const old = free.coin;
  const before = lastBill(t);
  free.coin = coin;
  t.remember(
    () => {
      if (old?.state === 'short' && coin.state === 'halved') keepFullBills(t, before);
      free.coin = old;
      t.rebuild();
      return true;
    },
    () => free.coin !== coin || coin.worked,
  );
  t.revision++;
}
export function halveCoins(t: Town): boolean {
  if (coinOf(t)?.state !== 'short') return false;
  change(t, { state: 'halved', since: t.month() });
  addNotice(t, t.state.freePlay!, 'news', 'coin-halved', words.halved);
  return true;
}
/** Chooses the picture, or another one as long as the mint has not begun. Gives the reason if that is not possible. */
export function strikeCoin(t: Town, picture: CoinPicture): string {
  const coin = coinOf(t);
  if (!coin || (!canStrike(t) && (coin.state !== 'wanted' || coin.worked))) return words.closed;
  if (!coinPictures(t).includes(picture)) return words.noPicture;
  // The shortage goes on from the day on which it began. Without one there is none.
  const hasShortage = coin.state === 'short' || coin.state === 'wanted';
  change(t, { state: 'wanted', since: hasShortage ? coin.since : t.month() - COIN.short, picture });
  return '';
}

// ---------- time ----------
/** Once, on a quiet day, when the town is large and has a council. */
export function askForCoin(t: Town) {
  const free = t.state.freePlay!;
  if (!t.rules.coin || t.state.tick % MONTH !== COIN.asksAt) return;
  const { coin } = free;
  if (!coin) {
    // A town keeps the rules of its first day. Those that cut their stone from the land began when the coin was there.
    if (!hasPits(t) || !councilOf(t) || countPeople(t) < COIN.people || !isQuietDay(t)) return;
    free.coin = { state: 'short', since: t.month() };
    addNotice(t, free, 'important', 'coin-short', words.short);
    t.revision++;
  } else if (coin.state === 'short' && t.month() - coin.since >= COIN.short) {
    free.coin = { state: 'passed', since: t.month() };
    addNotice(t, free, 'news', 'coin-passed', words.passed);
    t.revision++;
  }
}
/** The crew of the mint works, one tick. */
export function stepMint(t: Town, mint: Bld) {
  const free = t.state.freePlay!;
  const { coin } = free;
  if (!coin?.picture || coin.state !== 'wanted') return;
  const worked = (coin.worked ?? 0) + 1;
  // The coins of the mint buy the coin of the town. With the first blow they are spent.
  if (worked === 1) t.settle(mint);
  if (worked < COIN.striking) {
    coin.worked = worked;
    return;
  }
  const names = twoNames(t, coin.picture);
  free.coin = { state: 'struck', since: t.month(), picture: coin.picture, names };
  const said = names.map((member) => COUNCIL_NAMES[member].short);
  addNotice(t, free, 'deed', 'deed-coin', words.struck(coin.picture, said), mint.y * t.map.size + mint.x);
  t.revision++;
}
/** Two of the council stand on the back. Who stands on the front does not stand there too. */
const twoNames = (t: Town, picture: CoinPicture): CouncilMember[] => {
  const member = dearestMember(t);
  return COUNCIL_MEMBERS.filter((one) => one !== picture)
    .sort((a, b) => Number(b === member) - Number(a === member))
    .slice(0, 2);
};

// ---------- for the picture ----------
/** The coin of this town, for the place beside Money, the seal of its letters and the pages of its annals from that month on. */
export function coinFace(t: Town) {
  const coin = coinOf(t);
  return coin?.state === 'struck' && coin.picture
    ? { picture: coin.picture, names: coin.names ?? [], since: coin.since }
    : undefined;
}
/** How far the mint is, 0 to 1. */
export const partStruck = (t: Town) => (coinOf(t)?.worked ?? 0) / COIN.striking;
