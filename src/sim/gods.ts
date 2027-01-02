// The temples of the eight gods: how many a town may have, what each god wants and likes, and the power that the temple leaves
// in the work of the town. Every rule that a power touches asks only godShare() or one of the small questions below it, and
// gets nothing in a town without such a temple. No power fades, and no god is ever angry.
import { BEAUTY } from '../data/beauty';
import { BUILDINGS } from '../data/buildings';
import {
  GOD_AURA,
  GOD_HOUSES,
  GOD_PLACES,
  GODS,
  type God,
  godOf,
  HUNT,
  isGod,
  isTemple,
  LIGHTER,
  LIKES,
  OFFERING,
  OPEN,
  POWER,
  ROOF,
  templeHas,
  WANTS,
} from '../data/gods';
import { LOAD } from '../data/goods';
import { RANKS } from '../data/rank';
import { GOD_NEWS, GOD_PLACE, WANTS_WORDS } from '../data/text/gods';
import { RANK_CARDS } from '../data/text/rank';
import { DAY } from '../data/theatre';
import { MONTH, SCHEDULE } from '../data/year';
import { beautyBeside, beautyOf, isPleasant } from './beauty';
import { today } from './calendar';
import { coinTotal } from './coins';
import { countFeast } from './counts';
import { add, countMade, flow } from './goods';
import { doorsAt, doorsOf, inside, stepsAround, tileAt, treesNear, wallGap } from './ground';
import { monthlyTax } from './money';
import { favourRuns, forgetFavour, markUsed } from './offerings';
import { yearAhead } from './outlook';
import { holdFeast } from './people';
import { wantedFeast } from './sagaAdvice';
import { spaceIn } from './stores';
import { addNotice } from './story/wall';
import { sendStranger } from './stranger';
import type { Town } from './town';
import { isWorkingQuay } from './trade';
import { isGrown } from './trees';
import type { Bld, GodBook, Good } from './types';

type Place = Pick<Bld, 'kind' | 'x' | 'y'> & { id?: number };

// ---------- the places ----------
const NONE: Bld[] = [];
/** The temples that count, for each list of buildings. */
const counted = new WeakMap<Bld[], { news: string; temples: Bld[] }>();
const housesOf = (t: Town) => t.listOf('temples of the gods', GOD_HOUSES);
/** So many places for gods has a town of this rank, beside Ceres. A saga that waits for a feast gives its god a place in a small town too,
 * and he keeps it. */
export function godPlaces(t: Town): number {
  const places = GOD_PLACES[t.state.freePlay?.rank ?? 0];
  return places || Number(!!wantedFeast(t) || (isOfSaga(t) && housesOf(t).length > 0));
}
const isOfSaga = ({ state: { freePlay } }: Town) => !!(freePlay?.saga || freePlay?.wasSaga);
/** The temples of the eight, the oldest first, also those that are still built. A save of another version may hold two for one
 * god, or more than there are places: they stay, and only the oldest ones have a power, a feast and an offering. The altar of each
 * still serves the homes around it, so that no home of an older town loses its level. */
export function godTemples(t: Town): Bld[] {
  const all = housesOf(t);
  if (!all.length || !t.rules.gods) return NONE;
  const places = godPlaces(t);
  const great = all.find(({ kind }) => kind === 'greatTemple');
  const news = `${places} ${great && godOf(great)} ${great && templeHas(great, 'open')}`;
  const known = counted.get(all);
  if (known?.news === news) return known.temples;
  const temples = all
    .filter((b) => godOf(b))
    // The old house of a god serves until the doors of his great temple are open.
    .filter((b, _, some) => {
      const own = some.filter((one) => godOf(one) === godOf(b));
      const usual = own.filter((one) => one.kind !== 'greatTemple');
      return (
        b === (own.find((one) => one.kind === 'greatTemple' && templeHas(one, 'open')) ?? usual[0] ?? own[0])
      );
    })
    .slice(0, places);
  counted.set(all, { news, temples });
  return temples;
}
export const templeOfGod = (t: Town, god: God) => godTemples(t).find((b) => godOf(b) === god);
/** Its doors are open: offerings, a feast, a stranger. */
export const isOpenTemple = (b: Bld | undefined): b is Bld => !!b && isTemple(b.kind) && templeHas(b, 'open');

/** Is a place free for this god? Without a rank the only one is for the god of the story. */
export const hasPlaceFor = (t: Town, god: God) =>
  godsHere(t).size < godPlaces(t) && (!!GOD_PLACES[t.state.freePlay?.rank ?? 0] || god === wantedFeast(t));
/** Why this god cannot come here now. The ground and the street are asked before this. */
export function godProblem(t: Town, place: Place): 'sameGod' | 'godPlaces' | 'godWants' | undefined {
  if (!isGod(place.kind)) return undefined;
  const here = godsHere(t);
  if (here.has(place.kind)) return 'sameGod';
  if (!hasPlaceFor(t, place.kind)) return 'godPlaces';
  return isWelcome(t, place.kind, place) ? undefined : 'godWants';
}
/** The gods who have a house, or a great temple that has begun. */
const godsHere = (t: Town) => new Set(housesOf(t).flatMap((b) => godOf(b) ?? []));
/** Why this god cannot have the great temple. Empty if he can. One who has a house already needs no new place. */
export function greatGodRefusal(t: Town, place: Place, god: God): string {
  const here = godsHere(t);
  if (here.has(god)) return '';
  if (here.size >= godPlaces(t)) return GOD_PLACE.full(godPlaces(t), nextPlaceAt(t));
  return isWelcome(t, god, place) ? '' : WANTS_WORDS[god](wantsNow(t, god, place));
}

/** The same in words. */
export function godRefusal(t: Town, place: Place, problem: 'godPlaces' | 'godWants'): string {
  if (problem === 'godPlaces') return GOD_PLACE.full(godPlaces(t), nextPlaceAt(t));
  const god = place.kind as God;
  return WANTS_WORDS[god](wantsNow(t, god, place));
}
/** The name of the rank that brings one place more. */
export function nextPlaceAt(t: Town): string | undefined {
  const at = GOD_PLACES.findIndex((places) => places > godPlaces(t));
  return at < 0 ? undefined : RANK_CARDS[RANKS[at - 1].id].roman;
}

/** How many of what this god wants the town has. */
export function wantsNow(t: Town, god: God, place?: Place): number {
  const count = (kinds: Bld['kind'][]) =>
    t.state.blds.filter((b) => kinds.includes(b.kind) && !b.site).length;
  switch (god) {
    case 'jupiter':
      return t.state.freePlay?.rank ?? 0;
    case 'minerva':
      return count(GODS.minerva.works);
    case 'venus':
      return t.listOf('plot', ['plot']).filter((home) => home.live && isPleasant(t, home)).length;
    // Only a place can say it.
    case 'diana':
      return place ? treesNear(t, place.x, place.y, BUILDINGS.diana.size) : WANTS.diana;
    case 'vulcan':
      return count(GODS.vulcan.works);
    case 'hercules':
      return count(GODS.hercules.works);
    case 'portunus':
      return t.listOf('quays and ports', ['port', 'quay']).filter(isWorkingQuay).length;
    case 'mercury':
      return Math.floor(coinTotal(t, 'sold'));
  }
}
export const wantsOf: Record<God, number> = {
  jupiter: RANKS.length,
  minerva: 1,
  venus: WANTS.venus,
  diana: WANTS.diana,
  vulcan: WANTS.kilns,
  hercules: WANTS.stores,
  portunus: 1,
  mercury: WANTS.sales,
};
/** Does the town have what this god asks for before he comes? It is asked only once, when you place his temple. */
export const isWelcome = (t: Town, god: God, place?: Place) => wantsNow(t, god, place) >= wantsOf[god];

// ---------- the ground that a god likes ----------
/** Tiles from the building to this tile, 0 = on it. */
const gapTo = ({ kind, x, y }: Place, a: number, b: number) => {
  const { size } = BUILDINGS[kind];
  return Math.max(x - a, a - x - size + 1, y - b, b - y - size + 1, 0);
};
const homesOf = (t: Town) => t.listOf('plot', ['plot']).filter(({ live }) => live);
function grownTrees(t: Town, { kind, x, y }: Place, within: number) {
  const { size } = BUILDINGS[kind];
  let trees = 0;
  for (let b = y - within; b < y + size + within; b++)
    for (let a = x - within; a < x + size + within; a++)
      if (inside(t, a, b) && isGrown(t, tileAt(t, a, b))) trees++;
  return trees;
}
/** Is the power whole here, or only half? It changes with the town, so it is asked once a month and then saved. */
export function likesPlace(t: Town, god: God, place: Place): boolean {
  const doors = () => doorsAt(t, place.x, place.y, BUILDINGS[place.kind].size);
  const isBusy = (tile: number) => !!t.busy[tile];
  switch (god) {
    case 'jupiter': {
      const { height } = t.map;
      const own = height[tileAt(t, place.x, place.y)];
      return homesOf(t).every((home) => height[tileAt(t, home.x, home.y)] <= own);
    }
    case 'minerva':
      return !doors().some(isBusy);
    case 'venus':
      return beautyBeside(t, place) >= LIKES.venus;
    case 'diana':
      return grownTrees(t, place, LIKES.trees.within) >= LIKES.trees.count;
    case 'vulcan':
      return homesOf(t).every((home) => wallGap(place, home) > LIKES.homes);
    case 'hercules':
      return doors().some(isBusy);
    case 'portunus':
      return t
        .listOf('quays and ports', ['port', 'quay'])
        .some((b) => !b.site && wallGap(place, b) <= LIKES.quay);
    case 'mercury': {
      const near = stepsAround(t, doors(), LIKES.shop);
      return t
        .listOf('shops and halls', GODS.mercury.works)
        .some((b) => !b.site && doorsOf(t, b).some((door) => near.has(door)));
    }
  }
}

// ---------- the power ----------
/** 0 without a roof, a half where the god does not like the ground, else 1. */
export function godShare(t: Town, god: God): 0 | 0.5 | 1 {
  const temples = godTemples(t);
  if (!temples.length) return 0;
  // On its terrace the god likes every ground. So the great temple has the whole power from its roof on, also before the old house goes.
  const great = housesOf(t).find((b) => b.kind === 'greatTemple' && godOf(b) === god);
  const b = temples.find((one) => godOf(one) === god);
  if (great && templeHas(great, 'roof') && b) return 1;
  if (!b || !templeHas(b, 'roof')) return 0;
  return b.god!.whole ? 1 : 0.5;
}
/** So much of its power: percent, points, units or coins, see POWER. */
export const powerOf = (t: Town, god: God) => POWER[god] * godShare(t, god);

/** What everybody pays more, as a factor. */
export const taxGift = (t: Town) => 1 + powerOf(t, 'jupiter') / 100;
/** What partners pay more, or ask less, as a factor. */
export const priceGift = (t: Town, way: 'sell' | 'buy') =>
  1 + ((way === 'sell' ? 1 : -1) * powerOf(t, 'mercury')) / 100;
/** Coins for a load that goes over a quay. */
export const quayDues = (t: Town) => powerOf(t, 'portunus');
/** Hands that a store, a granary or a quay needs. */
export function handsWithHercules(t: Town, b: Bld): number {
  const { jobs } = BUILDINGS[b.kind];
  if (!LIGHTER.includes(b.kind)) return jobs;
  const power = powerOf(t, 'hercules');
  return power ? Math.ceil((jobs * (100 - power)) / 100) : jobs;
}

// ---------- more from the same ----------
/** Percent more that comes out of this work now. */
export function giftOf(t: Town, good: Good): number {
  if (good === 'pottery') return powerOf(t, 'vulcan');
  if (good === 'cloth' || good === 'wine' || good === 'oil') return powerOf(t, 'minerva');
  return good === 'bread' && favourRuns(t, 'minerva') ? OFFERING.bread : 0;
}
/** The most units that can come on top of these. Ask it before the work begins, so that all of it finds room. */
export const mostGift = (t: Town, good: Good, units: number) => Math.ceil((units * giftOf(t, good)) / 100);
/** Units that come on top of these, never more than there is room for. What is not a whole unit yet waits for the next time.
 * The caller adds them to what he makes and to what he counts. */
export function gift(t: Town, good: Good, units: number, room = Number.POSITIVE_INFINITY): number {
  const percent = units && giftOf(t, good);
  if (!percent) return 0;
  const { rest } = godBook(t);
  const all = (rest[good] ?? 0) + Math.round(units * percent);
  rest[good] = all % 100;
  const more = Math.min(Math.floor(all / 100), Math.max(0, Math.floor(room)));
  if (more && good === 'bread') markUsed(t, 'minerva');
  return more;
}
/** What the gods remember. It is made with the first thing that they give. */
export function godBook(t: Town): GodBook {
  const book = t.state.freePlay!;
  book.gods ??= { rest: {} };
  return book.gods;
}

// ---------- beauty ----------
/** Points of beauty on this tile. The temple "except" does not count: Venus does not like a place for her own roses. */
export function godBeauty(t: Town, tile: number, except?: number): number {
  const temples = godTemples(t);
  if (!temples.length) return 0;
  const [x, y] = [tile % t.map.size, Math.floor(tile / t.map.size)];
  let points = 0;
  for (const b of temples) {
    if (b.id === except) continue;
    if (godOf(b) === 'venus') points += powerOf(t, 'venus');
    if (templeHas(b, 'walls') && gapTo(b, x, y) <= GOD_AURA.reach) points += GOD_AURA.points;
  }
  return points;
}

// ---------- the month and the feast ----------
/** Does each god still like his ground? */
function look(t: Town, b: Bld) {
  const whole = templeHas(b, 'roof') && (b.kind === 'greatTemple' || likesPlace(t, godOf(b)!, b));
  if (whole === b.god!.whole) return;
  b.god!.whole = whole;
  // Every place in the town has another word now, and other hands are free.
  t.revision++;
}
export const isHuntMonth = (month: number) => HUNT.months.includes(month);
/** The hunters of Diana come home. A full yard brings nothing. */
function hunt(t: Town, b: Bld) {
  const units = Math.min(powerOf(t, 'diana'), spaceIn(t, b, 'pork'));
  if (!isHuntMonth(today(t).month) || units <= 0) return;
  add(b, 'pork', units);
  countMade(t, 'pork', units);
}
const say = (t: Town, b: Bld, key: string, text: string) =>
  addNotice(t, t.state.freePlay!, 'news', `god-${key}`, text, tileAt(t, b.x, b.y));

/** Ticks from the first of the month to a day. */
const tickOfDay = (day: number) => (day - 1) * DAY + SCHEDULE.feast;
function feast(t: Town, b: Bld, tickOfMonth: number) {
  const god = godOf(b)!;
  const { month, day } = GODS[god].feast;
  const now = today(t);
  if (now.month !== month || tickOfMonth < tickOfDay(day) || b.god!.feast === now.year) return;
  b.god!.feast = now.year;
  countFeast(t, god);
  // In August the days lie close together, and nobody can stand at two temples. So each feast has its own homes.
  const others = godTemples(t).filter((o) => isOpenTemple(o) && GODS[godOf(o)!].feast.month === month);
  holdFeast(t, b, { of: others.length, at: others.indexOf(b) });
  say(t, b, `feast-${god}-${now.year}`, GOD_NEWS.feast[god]);
}

/** Each tick, after the goods. */
export function stepGods(t: Town, tickOfMonth: number) {
  if (tickOfMonth === SCHEDULE.taxes) forgetFavour(t);
  const temples = godTemples(t);
  if (!temples.length) return;
  const isFirst = tickOfMonth === SCHEDULE.taxes;
  for (const b of temples) {
    if (isFirst) look(t, b);
    if (isFirst && b.kind === 'diana') hunt(t, b);
    if (isOpenTemple(b)) feast(t, b, tickOfMonth);
  }
}

/** In a saga a count can hang on the feast. So who opens the doors some days before it has his feast on its own day too. A free town keeps
 * its rule: there the day of the opening is the feast of that year. */
const isBeforeFeast = (t: Town, god: God) =>
  !!t.state.freePlay?.saga && t.state.tick % MONTH < tickOfDay(GODS[god].feast.day);
/** A stage of the great temple is ready. With its last one the god moves: the people carry his figure through the streets, and his old
 * house becomes an altar. */
export function greatTempleStageDone(t: Town, b: Bld) {
  const god = godOf(b)!;
  if (templeHas(b, 'roof')) b.god!.whole = true;
  if (!templeHas(b, 'open')) return;
  b.god!.opened = t.month();
  const { month, year } = today(t);
  if (GODS[god].feast.month === month && !isBeforeFeast(t, god)) b.god!.feast = year;
  const old = housesOf(t).find((one) => one.kind === god);
  if (old) t.leaveAltar(old);
  // A house that the player pulled down before this day stays away too.
  t.settleRemovals(({ kind }) => kind === god);
  holdFeast(t, b);
  sendStranger(t, b);
}

/** A stage of a temple is ready. */
export function godStageDone(t: Town, b: Bld) {
  const { done } = b.work!;
  if (done === OPEN) b.god!.opened = t.month();
  if (templeOfGod(t, b.kind as God) !== b) return;
  if (done === ROOF) look(t, b);
  if (done !== OPEN) return;
  const { month, year } = today(t);
  // The day of the opening is the feast of this month.
  if (GODS[b.kind as God].feast.month === month && !isBeforeFeast(t, b.kind as God)) b.god!.feast = year;
  holdFeast(t, b);
  sendStranger(t, b);
  say(t, b, `open-${b.kind}`, GOD_NEWS.open[b.kind as God]);
}

// ---------- what a power is worth in this town ----------
/** "loads" of goods or "coins" a year, "homes" that become Pleasant, or "hands" that are free. */
export interface Worth {
  what: 'coins' | 'loads' | 'homes' | 'hands';
  amount: number;
}
/** What so much of the power would give in a year like the last one, or gives already. It uses what this town really makes, sells
 * and pays, and never promises a larger town. */
export function worthOf(t: Town, god: God, share: number): Worth {
  const more = (POWER[god] * share) / 100;
  /** Units a year without the gift that is in them already. */
  const plain = (good: Good) =>
    flow(t, good).made / (1 + powerOf(t, good === 'pottery' ? 'vulcan' : 'minerva') / 100);
  switch (god) {
    case 'jupiter': {
      const taxes = t.state.blds.reduce((sum, b) => sum + monthlyTax(t, b), 0) / taxGift(t);
      return { what: 'coins', amount: 12 * taxes * more };
    }
    case 'minerva':
      return { what: 'loads', amount: ((plain('cloth') + plain('wine') + plain('oil')) * more) / LOAD };
    case 'venus': {
      const now = powerOf(t, 'venus');
      const wanted = POWER.venus * share;
      const pleasant = (points: number) =>
        homesOf(t).filter((home) => beautyOf(t, home) - now + points >= BEAUTY.pleasant).length;
      return { what: 'homes', amount: pleasant(wanted) - pleasant(0) };
    }
    case 'diana':
      return { what: 'loads', amount: (POWER.diana * share * HUNT.months.length) / LOAD };
    case 'vulcan':
      return { what: 'loads', amount: (plain('pottery') * more) / LOAD };
    case 'hercules': {
      const lighter = t.listOf('lighter work', LIGHTER).filter((b) => !b.site && !b.paused);
      const saved = lighter.reduce((sum, { kind }) => {
        const { jobs } = BUILDINGS[kind];
        return sum + jobs - Math.ceil(jobs * (1 - more));
      }, 0);
      return { what: 'hands', amount: saved };
    }
    case 'portunus':
      return { what: 'coins', amount: (yearAhead(t).byQuay / LOAD) * POWER.portunus * share };
    case 'mercury': {
      const sold = coinTotal(t, 'sold') / priceGift(t, 'sell');
      const bought = -coinTotal(t, 'bought') / priceGift(t, 'buy');
      return { what: 'coins', amount: (sold + bought) * more };
    }
  }
}
