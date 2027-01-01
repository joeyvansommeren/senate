// One person walks for each floor, together by household. Count the ones who got there,
// not the invitations. The cart and the audience use the same streets as everyone else.
import { familyName } from '../data/families';
import { LOAD } from '../data/goods';
import { BEST_QUALITY } from '../data/homes';
import type { ShowTopic } from '../data/text/showVoices';
import { THEATRE_WORDS as words } from '../data/text/theatre';
import {
  DAY,
  mostForStreet,
  type Programme,
  priceOfShow,
  reachOfShow,
  SHOW_MONTHS,
  SHOWS,
  type Show,
  THEATRE,
} from '../data/theatre';
import { MONTH } from '../data/year';
import { today } from './calendar';
import { note } from './coins';
import { travelTicks } from './crossingTraffic';
import { districtAt } from './districts';
import { add, countUsed } from './goods';
import { doorsOf, pathBetween, stepsAround, tileAt } from './ground';
import { countPeople } from './homes';
import { sellsFood, sellsGoods } from './market';
import { send, setOff } from './people';
import { keptBack, takeBought } from './resale';
import { filledJobs, isUnpaid, jobsOf } from './staff';
import { availableAt } from './stores';
import { addNotice } from './story/wall';
import { hearsTheatre, theatreOf } from './theatre';
import type { Town } from './town';
import { priceOf } from './trade';
import type { Bld, Performance, Walker } from './types';

const since = (t: Town, b: Bld) => t.state.tick - (b.theatre?.last?.tick ?? -Infinity);
export const showDay = (t: Town, b = theatreOf(t)) => !!b && since(t, b) < DAY;
export const remembersShow = (t: Town, home: Bld) => (home.joyUntil ?? 0) > t.state.tick;
/** The same for the race day. */
export const remembersRace = (t: Town, home: Bld) => (home.raceUntil ?? 0) > t.state.tick;
export const theatreWish = (t: Town, home: Bld) => {
  if (!t.rules.theatre || home.kind !== 'plot' || !home.live || home.q < WISHES_FROM) return;
  return remembersShow(t, home) ? 'glad' : 'wishes';
};
/** Decent homes have their basics, and begin to think of an afternoon. */
const WISHES_FROM = 2;
const YEAR = 12 * MONTH;
/** The how manieth show of this kind within twelve months it would be. After a year it is new again. */
const runOf = (b: Bld, show: Show, tick: number) =>
  Math.min(
    THEATRE.turnout.length,
    1 + (b.theatre!.past ?? []).filter((one) => one.show === show && tick - one.tick < YEAR).length,
  );

/** What the street hopes for now, and why. It follows from what the town went through, so it changes with the town. In a calm
 * time it is the kind that nobody has seen for the longest. */
export function streetHopes(t: Town): { show: Show; why: string } {
  const { wall, annals } = t.state.freePlay!;
  const { months, newPeople } = THEATRE.mood;
  const isRecent = (key: string) =>
    wall.some((notice) => notice.key === key && t.state.tick - notice.tick <= months * MONTH);
  if (['foodLast', 'fire-ruin', 'credit'].some(isRecent)) return { show: 'mime', why: words.hopes.trouble };
  const before = annals?.at(-1)?.people ?? Infinity;
  if (countPeople(t) > before * (1 + newPeople)) return { show: 'reading', why: words.hopes.newDoors };
  const past = theatreOf(t)?.theatre?.past ?? [];
  const lastOf = (show: Show) => past.filter((one) => one.show === show).at(-1)?.tick ?? -1;
  const show = KINDS.reduce((longest, one) => (lastOf(one) < lastOf(longest) ? one : longest));
  return { show, why: words.hopes.calm[show] };
}
const KINDS: Show[] = ['play', 'mime', 'reading'];

/** What a show on this day would bring, before anybody pays for it. */
export function showOffer(t: Town, month: number, show: Show) {
  const b = theatreOf(t);
  const done = b?.work?.done ?? 0;
  if (!b || !done || !SHOW_MONTHS.includes(month)) return;
  const tick = coming(t, month);
  const run = runOf(b, show, tick);
  const homes = invited(t, b, show).reduce((sum, home) => sum + home.floors, 0);
  const seats = THEATRE.floors[done];
  const isHoped = streetHopes(t).show === show;
  return {
    coins: priceOfShow(show, done),
    run,
    seats,
    fills: Math.floor(Math.min(seats, homes) * THEATRE.turnout[run - 1]),
    guests: guestsOf(show, done, run, isHoped),
    joy: joyOf(show, isHoped),
    isHoped,
    /** One sentence each: how full it gets, and what the street hopes for. */
    says: words.fills[run - 1],
    hopes: isHoped ? streetHopes(t).why : '',
  };
}
const guestsOf = (show: Show, done: number, run: number, isHoped: boolean) =>
  Math.floor(
    SHOWS[show].guests * THEATRE.guests[done] * THEATRE.turnout[run - 1] * (isHoped ? THEATRE.hopedFor : 1),
  );
const joyOf = (show: Show, isHoped: boolean) =>
  Math.round(SHOWS[show].joy * (isHoped ? THEATRE.hopedFor : 1));

/** The homes that this show can reach on foot, now or after a later stage. */
export function invited(t: Town, b: Bld, show: Show, done = b.work!.done): Bld[] {
  const homes = new Set<Bld>();
  for (const tile of stepsAround(t, doorsOf(t, b), reachOfShow(show, done)).keys())
    for (const id of t.homesAt.get(tile) ?? []) {
      const home = t.bld(id)!;
      if (home.live) homes.add(home);
    }
  return [...homes];
}
const coming = (t: Town, month: number) => {
  const months = (month - today(t).month + 12) % 12;
  const tick = (t.month() + months) * MONTH + THEATRE.afternoon;
  return tick > t.state.tick ? tick : tick + 12 * MONTH;
};
const booked = (t: Town, tick: number) => t.state.walkers.some((w) => w.show === tick);

/** The four entries repeat each year. Once the party sets out its bill cannot change. */
export function setShow(t: Town, month: number, show: Programme): string {
  const b = theatreOf(t);
  const slot = SHOW_MONTHS.indexOf(month);
  if (
    !b ||
    slot < 0 ||
    typeof show !== 'string' ||
    (show !== 'nothing' && show !== 'street' && !Object.hasOwn(SHOWS, show))
  )
    return words.closed;
  const old = b.theatre!.programme[slot];
  if (old === show) return '';
  const tick = coming(t, month);
  if (booked(t, tick)) return words.booked;
  t.remember(() => {
    const house = t.bld(b.id)?.theatre;
    if (!house || booked(t, coming(t, month))) return false;
    house.programme[slot] = old;
    t.revision++;
    return true;
  });
  b.theatre!.programme[slot] = show;
  t.revision++;
  return '';
}

function travel(t: Town, way: number[], wheels: boolean) {
  let ticks = 1;
  for (let i = 1; i < way.length; i++) ticks += travelTicks(t, way[i - 1], way[i], false, wheels);
  return ticks;
}

function invite(t: Town, b: Bld, show: Show, tick: number) {
  const doors = doorsOf(t, b);
  const route = pathBetween(t, [t.map.gate], doors, true);
  if (!route) return;
  const time = tick - t.state.tick;
  const wait = time - travel(t, route, true) - THEATRE.rehearsal;
  if (wait < 0) return;
  send(t, 'cart', b.id, route, { show: tick, place: b.id, wait });
  const homes = invited(t, b, show);
  b.theatre!.called = { tick, show, ...(streetHopes(t).show === show && { hoped: true }) };
  const front = b.work!.done === 4 ? b.theatre!.front : undefined;
  const priority = (home: Bld) =>
    Number(front === 'street' ? home.q < BEST_QUALITY : front !== undefined && home.family === front);
  const ordered = homes.sort((a, b) => priority(b) - priority(a));
  const places = Math.min(
    THEATRE.floors[b.work!.done],
    ordered.reduce((n, h) => n + h.floors, 0),
  );
  let left = Math.floor(places * THEATRE.turnout[runOf(b, show, tick) - 1]);
  for (const home of ordered) {
    if (!left) break;
    const way = pathBetween(t, doorsOf(t, home), doors);
    if (!way) continue;
    // Doors open in turn. People from a distant street set out first.
    const latest = time - travel(t, way, false) - 1;
    if (latest < 0) continue;
    const wait = Math.max(0, latest - (home.id % THEATRE.gather));
    const party = Math.min(left, home.floors);
    send(t, 'resident', home.id, way, { show: tick, place: b.id, party, wait });
    left -= party;
  }
  t.revision++;
}

/** Arrival changes direction even when the two doors face the same street tile. */
export function stayForShow(t: Town, w: Walker) {
  w.left = 1;
  w.place = undefined;
  const later = w.job === 'cart' ? THEATRE.leaves : w.bld % THEATRE.leaves;
  setOff(w, [...w.path].reverse(), Math.max(0, w.show! + THEATRE.stays + later - t.state.tick));
  if (w.job === 'cart' && w.show! > t.state.tick) {
    const b = t.bld(w.bld)!;
    const line = words.arrives[(b.theatre!.shown ?? 0) % words.arrives.length];
    addNotice(t, t.state.freePlay!, 'news', 'theatre-arrived', line, tileAt(t, b.x, b.y));
  }
}

/** Coins that the guests pay less for these, because the town had bought them: as a partner does for the next loads, see resale.ts. Bread is
 * the grain that came. */
function lessForBought(t: Town, ware: keyof typeof THEATRE.stall, units: number): number {
  const good = ware === 'bread' ? 'grain' : ware;
  const lots = takeBought(t.state.freePlay?.trade.bought, good, units, t.month());
  const stall = THEATRE.stall[ware] * LOAD;
  return keptBack(lots, Math.max(0, stall - priceOf(t, good, 'sell')));
}
/** The guests of a giant walk to every shop, and leave half of what lies there. */
export const WHOLE_TOWN = { reach: Number.POSITIVE_INFINITY, leaves: 1 / 2 };
/** Guests buy from open shops on foot. Keep the last goods on the shelf for the usual round. */
export function shopSales(
  t: Town,
  b: Bld,
  visitors: number,
  { reach, leaves } = { reach: THEATRE.shops[b.work!.done], leaves: 3 / 4 },
) {
  const near = stepsAround(t, doorsOf(t, b), reach);
  let sold = 0;
  let coins = 0;
  for (const shop of t.listOf('theatre shops', ['food', 'goods', 'marketHall'])) {
    if (!shop.staffed || shop.site || shop.paused || !doorsOf(t, shop).some((d) => near.has(d))) continue;
    const wares: (keyof typeof THEATRE.stall)[] = [];
    if (sellsGoods(shop)) wares.push('pottery');
    if (sellsFood(shop)) wares.push('bread', 'grain');
    for (const good of wares) {
      const units = Math.min(visitors - sold, Math.floor(availableAt(t, shop, good) * (1 - leaves)));
      if (units <= 0) continue;
      add(shop, good, -units);
      countUsed(t, good, units);
      sold += units;
      coins += units * THEATRE.stall[good] - lessForBought(t, good, units);
      if (sold === visitors) break;
    }
  }
  coins = Math.max(0, Math.floor(coins));
  t.state.money += coins;
  note(t, 'sold', coins);
  return coins;
}

/** One workshop waits for wood in every town. Only when many go without, everybody on the grass knows it. */
function feelingOf(t: Town): Performance['feeling'] {
  const { hungry, unpaid } = THEATRE.sad;
  const homes = t.listOf('plot', ['plot']).filter((home) => home.live);
  if (homes.filter((home) => home.hungry > 0).length >= Math.max(1, hungry * homes.length)) return 'hungry';
  const without = t.state.blds.reduce((sum, b) => sum + (isUnpaid(t, b) ? jobsOf(t, b) : 0), 0);
  return without && without >= unpaid * filledJobs(t) ? 'unpaid' : 'glad';
}

/** Why the street asks for no show now, and so nobody pays for one. The player may still choose one himself. */
export function streetWaits(t: Town): 'coins' | 'wages' | 'hungry' | 'road' | undefined {
  const b = theatreOf(t);
  const done = b?.work?.done ?? 0;
  if (b && !pathBetween(t, [t.map.gate], doorsOf(t, b), true)) return 'road';
  const feeling = feelingOf(t);
  if (feeling === 'hungry') return 'hungry';
  if (feeling === 'unpaid') return 'wages';
  if (t.state.money - priceOfShow(streetHopes(t).show, done) < THEATRE.kept) return 'coins';
}

function perform(t: Town, b: Bld, show: Show) {
  const { tick, freePlay, walkers } = t.state;
  const place = tileAt(t, b.x, b.y);
  const there = walkers.filter((w) => w.show === tick && w.left === 1 && w.wait > 0);
  const house = b.theatre!;
  const { done } = b.work!;
  const coins = priceOfShow(show, done);
  if (!there.some((w) => w.job === 'cart') || t.state.money - coins < t.creditLimit) {
    addNotice(
      t,
      freePlay!,
      'news',
      'theatre-missed',
      there.some((w) => w.job === 'cart') ? words.poor : words.missed,
      place,
    );
    return;
  }
  const feeling = feelingOf(t);
  t.state.money -= coins;
  note(t, 'works', -coins);
  const isHoped = !!house.called?.hoped;
  const joy = joyOf(show, isHoped);
  const from = new Map<string, number>();
  let locals = 0;
  for (const w of there) {
    if (!w.party) continue;
    const home = t.bld(w.bld)!;
    if (!home.live) continue;
    const people = Math.min(home.floors, w.party);
    locals += people;
    const name = districtAt(t, tileAt(t, home.x, home.y))?.name ?? '';
    from.set(name, (from.get(name) ?? 0) + people);
    const months = feeling === 'glad' ? joy : Math.ceil(joy / 2);
    home.joyUntil = Math.max(home.joyUntil ?? 0, tick + months * MONTH);
  }
  const run = runOf(b, show, tick);
  const strangers = guestsOf(show, done, run, isHoped);
  const sales = shopSales(t, b, strangers);
  const districts = [...from].map(([name, people]) => ({ name, people }));
  const last: Performance = {
    tick,
    show,
    run,
    ...(isHoped && { hoped: true }),
    feeling,
    locals,
    strangers,
    sales,
    districts,
  };
  house.last = last;
  // A year counts for the seats. Of older ones only the last of each kind matters: how long ago was it?
  const old = house.past ?? [];
  const isKept = (one: { tick: number; show: Show }) =>
    tick - one.tick < YEAR ||
    (one.show !== show && old.filter((other) => other.show === one.show).at(-1) === one);
  house.past = [...old.filter(isKept), { tick, show }];
  house.shown = (house.shown ?? 0) + 1;
  t.revision++;
  addNotice(t, freePlay!, 'news', 'theatre-show', words.report(last, house.shown), place);
}

/** A date is booked two months ahead. A late choice can still play if the cart has time. */
export function stepShows(t: Town, tick: number) {
  const b = theatreOf(t);
  if (!b?.work?.done) return;
  if (since(t, b) === DAY) t.revision++;
  if (b.paused || tick % DAY !== THEATRE.afternoon % DAY) return;
  const month = today(t).month;
  for (const [i, date] of SHOW_MONTHS.entries()) {
    const choice = b.theatre!.programme[i];
    if (choice === 'nothing') continue;
    if (date === month && tick === THEATRE.afternoon) {
      const { called } = b.theatre!;
      const isCalled = called?.tick === t.state.tick;
      // The street called nobody: the day was a day like others.
      if (isCalled || choice !== 'street') perform(t, b, isCalled ? called.show : (choice as Show));
      delete b.theatre!.called;
      return;
    }
    const at = coming(t, date);
    if (at - t.state.tick > THEATRE.booking || at - t.state.tick < THEATRE.rehearsal || booked(t, at))
      continue;
    if (choice !== 'street') invite(t, b, choice, at);
    else if (!streetWaits(t)) invite(t, b, streetHopes(t).show, at);
  }
}

/** Cheap enough for each picture: it asks no road and no home. */
export function showPhase(t: Town, b: Bld) {
  if (since(t, b) < THEATRE.stays) return 'playing';
  const last = b.theatre!.last;
  const carts = t.state.walkers.filter((w) => w.job === 'cart' && w.show !== undefined);
  if (last && carts.some((w) => w.show === last.tick && w.left)) return 'leaving';
  if (b.paused) return 'paused';
  const next = carts.find((w) => w.show! > t.state.tick);
  if (next?.left) return 'rehearsing';
  return next && !next.wait ? 'coming' : 'quiet';
}

/** State for the picture, the programme and the voices in the street. */
export function showToday(t: Town) {
  const b = theatreOf(t);
  if (!b) return;
  const { last, programme, front, statue } = b.theatre!;
  const phase = showPhase(t, b);
  const { called } = b.theatre!;
  const done = b.work!.done;
  const waits = streetWaits(t);
  const days = SHOW_MONTHS.map((month, i) => {
    const tick = coming(t, month);
    const choice = programme[i];
    const isCalled = booked(t, tick);
    // What the street would ask for today, or what the troupe on the road will play.
    const byStreet = waits ? 'nothing' : streetHopes(t).show;
    const show = isCalled && called ? called.show : choice === 'street' ? byStreet : choice;
    return {
      month,
      choice,
      show,
      tick,
      booked: isCalled,
      coins: show === 'nothing' || !done ? 0 : priceOfShow(show, done),
      /** Why the street asks for nothing on this day. */
      ...(choice === 'street' && !isCalled && waits && { waits }),
    };
  });
  const byStreet = programme.filter((one) => one === 'street').length;
  const next = days.filter((d) => d.show !== 'nothing').sort((a, b) => a.tick - b.tick)[0];
  return {
    phase,
    days,
    next,
    last,
    show: phase === 'playing' || phase === 'leaving' ? last!.show : next?.show,
    /** The most that a year can cost: what the player chose, and the dearest two kinds for the street. */
    annualCost:
      days.reduce((sum, day) => sum + (day.choice === 'street' ? 0 : day.coins), 0) +
      mostForStreet(byStreet, done),
    daysOff: days.filter((day) => day.choice !== 'nothing').length,
    hear: t
      .listOf('plot', ['plot'])
      .filter((h) => h.live && hearsTheatre(h, b))
      .map((h) => h.id),
    came: last ? last.locals + last.strangers : 0,
    actor: { ...words.actorCard, about: words.actorCard.about(b.theatre!.shown ?? 0) },
    statue: b.work!.done < 3 ? undefined : typeof statue === 'number' ? familyName(statue) : statue,
    front: b.work!.done < 4 ? undefined : typeof front === 'number' ? familyName(front) : front,
    streets: showDay(t, b) ? [...stepsAround(t, doorsOf(t, b), THEATRE.noise).keys()] : [],
  };
}

/** What the street says about the show of these weeks. */
export function showTopic(t: Town): ShowTopic | undefined {
  const b = theatreOf(t);
  if (!b) return undefined;
  const phase = showPhase(t, b);
  if (phase === 'coming' || phase === 'rehearsing') return 'showBefore';
  if (phase === 'playing')
    return ({ glad: 'showGlad', hungry: 'showHungry', unpaid: 'showUnpaid' } as const)[
      b.theatre!.last!.feeling
    ];
  return since(t, b) < MONTH ? 'showAfter' : undefined;
}
