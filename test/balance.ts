// The balance of the town: for every tick, what was there and came in, less what went out, is what is there now. These laws do not
// know any fault by name. They count the plants, the fruit, the jars, the coins and the paid hours, each to the last one.
import { BUILDINGS } from '../src/data/buildings';
import { ALL_GOODS, LOAD } from '../src/data/goods';
import { PRICES } from '../src/data/prices';
import { WAGE } from '../src/data/rules';
import { WINTER_SHIFT } from '../src/data/trust';
import { GROVE, PLANTS, PRESS_GOODS, PRESSES } from '../src/data/vines';
import { MONTH, SCHEDULE } from '../src/data/year';
import { floodPaidNow } from '../src/sim/flood';
import { giftOf } from '../src/sim/gods';
import { bearing, groveBook, plantGround, plantOf } from '../src/sim/groves';
import { secondHands } from '../src/sim/manyHands';
import { monthlyTax, monthlyUpkeep } from '../src/sim/money';
import { marketOf } from '../src/sim/prices';
import { isUnpaid, jobsOf, paidHands } from '../src/sim/staff';
import { stormPaidNow } from '../src/sim/storm';
import type { Town } from '../src/sim/town';
import { paidUnits, priceOf } from '../src/sim/trade';
import { coinsForLoad } from '../src/sim/traders';
import type { CoinKind, Good, Grove, State } from '../src/sim/types';
import { mostDues } from './godLaw';
import { type Law, Line, Watch } from './law';

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const grovesOf = (t: Town) => t.state.freePlay?.groves ?? {};

// ---------- the plants ----------
const standing = (t: Town) =>
  new Set(Object.entries(grovesOf(t)).map(([tile, { plant }]) => `${tile} ${plant}`));
interface Plants {
  watch: Watch;
  there: Set<string>;
  book: number;
  /** What stood there before each act that the player can still take back. */
  before: Map<unknown, Set<string>>;
}
const bookNow = (t: Town) => {
  const { laid, taken, lost } = groveBook(t);
  return laid - taken - lost;
};
/** Each plant that comes or goes has its line in the book, and Undo gives back the very ones that stood there. */
export const PLANTS_BALANCE: Law<Plants> = {
  name: 'plants in and out',
  when: 'tick',
  isFor: (t) => !!t.rules.vines,
  begin: (t) => ({ watch: new Watch(t), there: standing(t), book: bookNow(t), before: new Map() }),
  *wrong(t, kept) {
    const happened = kept.watch.look(t);
    if (
      happened === 'time' &&
      Object.keys(grovesOf(t)).length === kept.there.size &&
      bookNow(t) === kept.book
    )
      return;
    const there = standing(t);
    const book = bookNow(t);
    if (happened === 'undo') {
      const should = kept.before.get(kept.watch.popped[0]);
      if (should) {
        const gone = [...should].filter((one) => !there.has(one));
        const more = [...there].filter((one) => !should.has(one));
        if (gone.length || more.length)
          yield `Undo leaves out ${gone.length} plants and brings ${more.length} that were not there: ${[...gone, ...more].slice(0, 3)}`;
      }
    } else if (there.size - kept.there.size !== book - kept.book)
      yield `${there.size - kept.there.size} plants more, and the book says ${book - kept.book}`;
    for (const act of kept.watch.fresh) kept.before.set(act, kept.there);
    for (const act of kept.watch.popped) kept.before.delete(act);
    kept.there = there;
    kept.book = book;
  },
};

// ---------- the fruit ----------
interface Fruit {
  watch: Watch;
  plants: Map<number, Pick<Grove, 'since' | 'picked'>>;
  /** Press -> thousandths of a unit in its closed jars, and those that are not a whole unit yet. */
  held: Map<number, { jars: number; bits: number }>;
  /** Hundredths of a unit that Minerva still owes. */
  owed: Record<'wine' | 'oil', number>;
  made: Record<'wine' | 'oil', Line>;
  before: Record<'wine' | 'oil', number>;
}
const heldNow = (t: Town) =>
  new Map(
    t
      .listOf('presses', PRESSES)
      .map((b) => [b.id, { jars: b.press?.jars ?? 0, bits: b.press?.bits ?? 0 }] as const),
  );
/** Everything that was picked in this tick lies in a jar, in the yard or in the bits of its press, to the thousandth. */
export const FRUIT_BALANCE: Law<Fruit> = {
  name: 'fruit in and out',
  when: 'tick',
  isFor: (t) => !!t.rules.vines,
  begin: (t) => ({
    watch: new Watch(t),
    plants: new Map(
      Object.entries(grovesOf(t)).map(([tile, { since, picked }]) => [Number(tile), { since, picked }]),
    ),
    held: heldNow(t),
    owed: {
      wine: t.state.freePlay?.gods?.rest.wine ?? 0,
      oil: t.state.freePlay?.gods?.rest.oil ?? 0,
    },
    made: {
      wine: new Line(t.state.tick, (s) => s.flows.wine?.made, t.state),
      oil: new Line(t.state.tick, (s) => s.flows.oil?.made, t.state),
    },
    before: { wine: 0, oil: 0 },
  }),
  *wrong(t, kept) {
    const happened = kept.watch.look(t);
    const picked = new Map<number, number>();
    const groves = grovesOf(t);
    for (const key in groves) {
      const tile = Number(key);
      const one = groves[tile];
      const old = kept.plants.get(tile);
      if (old && old.since === one.since && old.picked === one.picked) continue;
      kept.plants.set(tile, { since: one.since, picked: one.picked });
      const b = t.bld(one.press);
      if (happened !== 'time' || !old || old.since !== one.since || one.picked === undefined || !b?.press)
        continue;
      const { units, care } = PLANTS[one.plant];
      const kept0 = GROVE.wild + (1 - GROVE.wild) * Math.min(1, b.press.tended / care);
      const gives = Math.round(
        1000 * units * bearing(one.plant, one.picked - one.since) * plantGround(t, tile) * kept0,
      );
      picked.set(b.id, (picked.get(b.id) ?? 0) + gives);
    }
    for (const tile of kept.plants.keys()) if (!groves[tile]) kept.plants.delete(tile);
    const come = { wine: 0, oil: 0 };
    for (const good of ['wine', 'oil'] as const) {
      const total = kept.made[good].follow(t);
      come[good] = total - kept.before[good];
      kept.before[good] = total;
    }
    const held = heldNow(t);
    // Of each kind: what was picked, less what lies in the presses more than before. The rest must be in the book.
    const rest = { wine: 0, oil: 0 };
    for (const [id, now] of held) {
      const old = kept.held.get(id);
      const good = plantOf(t.bld(id)!) === 'vine' ? 'wine' : 'oil';
      // A press that Undo brings back has what it had when it went.
      const was = old ?? { jars: 0, bits: 0 };
      if (!old && happened !== 'undo' && (now.jars || now.bits))
        yield `the new press ${id} has ${now.jars} jars`;
      rest[good] += (picked.get(id) ?? 0) + 1000 * (was.jars - now.jars) + (was.bits - now.bits);
      kept.held.set(id, now);
    }
    for (const good of ['wine', 'oil'] as const) {
      // Minerva adds her part, and what is no whole unit yet stands in her own book.
      const owed = t.state.freePlay?.gods?.rest[good] ?? 0;
      const gift = ((rest[good] / 1000) * giftOf(t, good) - (owed - kept.owed[good])) / 100;
      kept.owed[good] = owed;
      if (!near(rest[good] / 1000 + gift, come[good]))
        yield `${rest[good] / 1000} ${good} was picked or opened, and the book says ${come[good]}`;
    }
  },
};

// ---------- the coins ----------
interface Coins {
  watch: Watch;
  lines: Map<CoinKind, Line>;
  before: Map<CoinKind, number>;
  /** Traders who had everything and were on their last way out, with their loads. */
  leaving: Map<number, { load: Partial<Record<Good, number>>; value: number }>;
  /** What all homes owe on the day before they pay. */
  taxes: number;
  /** The repairs of a month for what stands there on the eve of pay day. */
  repairs: number;
  paid: number;
  made: Map<Good, Line>;
  madeBefore: Map<Good, number>;
}
const KINDS: CoinKind[] = ['taxes', 'sold', 'wages', 'upkeep', 'building', 'bought'];
function leavingNow(t: Town) {
  const leaving: Coins['leaving'] = new Map();
  for (const { id, trip, place } of t.state.walkers)
    if (trip && place === undefined && !trip.stops.length)
      leaving.set(id, { load: { ...trip.load }, value: coinsForLoad(t, trip) });
  return leaving;
}
/** A sale brings its whole price, and only then. Wages are the hours that were worked, taxes and repairs those of the houses that
 * stand there, and nobody pays for a purchase that did not come. Theatres have a till of their own: see COINS_FROM. */
export const COINS_BALANCE: Law<Coins> = {
  name: 'coins in and out',
  when: 'tick',
  isFor: (t) => !!t.state.freePlay && !t.state.freePlay.scenario && !t.listOf('theatre', ['theatre']).length,
  begin: (t) => ({
    watch: new Watch(t),
    lines: new Map(KINDS.map((kind) => [kind, new Line(t.state.tick, (s) => s.coins?.[kind], t.state)])),
    before: new Map(),
    leaving: leavingNow(t),
    taxes: 0,
    repairs: t.state.tick % MONTH ? 0 : monthlyUpkeep(t),
    paid: paidUnits(t),
    made: new Map(
      ALL_GOODS.map((good) => [good, new Line(t.state.tick, (s) => s.flows[good]?.made, t.state)]),
    ),
    madeBefore: new Map(),
  }),
  *wrong(t, kept) {
    const happened = kept.watch.look(t);
    const before = kept.taxes;
    const usualRepairs = kept.repairs;
    kept.repairs = t.state.tick % MONTH ? 0 : monthlyUpkeep(t);
    kept.taxes = t.state.tick % MONTH ? 0 : t.state.blds.reduce((all, b) => all + monthlyTax(t, b), 0);
    const come = new Map<CoinKind, number>();
    for (const [kind, line] of kept.lines) {
      const total = line.follow(t);
      come.set(kind, total - (kept.before.get(kind) ?? 0));
      kept.before.set(kind, total);
    }
    let bought = 0;
    for (const [good, line] of kept.made) {
      const total = line.follow(t);
      const units = total - (kept.madeBefore.get(good) ?? 0);
      const dearest = marketOf(t) ? 1 + PRICES.highest : 1;
      if (units > 0) bought += (units * priceOf(t, good, 'buy') * dearest) / LOAD;
      kept.madeBefore.set(good, total);
    }
    let due = 0;
    let units = 0;
    for (const [id, { load, value }] of kept.leaving) {
      // Our own ship sells at the edge of the map, and comes home.
      if (t.state.walkers.some((w) => w.id === id && !(w.trip?.own !== undefined && w.left === 1))) continue;
      due += value;
      for (const some of Object.values(load)) units += some;
    }
    kept.leaving = leavingNow(t);
    const now = paidUnits(t);
    const paid = now - kept.paid;
    kept.paid = now;
    if (happened !== 'time' || t.listOf('theatre', ['theatre']).length) return;
    const got = (kind: CoinKind) => come.get(kind) ?? 0;
    const dues = got('sold') - due;
    if (!near(dues, 0) && (dues < 0 || dues > mostDues(t))) yield `${got('sold')} coins for loads of ${due}`;
    // The count of the year begins again in January.
    if (paid > 0 && !near(paid, units)) yield `${units} units left the town, and ${paid} are paid`;
    if (-got('bought') > bought + 1e-6) yield `${-got('bought')} coins for goods of ${bought}`;
    const isPayDay = t.state.tick % MONTH === SCHEDULE.taxes;
    const sum = isPayDay ? t.state.blds.reduce((all, b) => all + monthlyTax(t, b), 0) : 0;
    // A heavy tax can send families away on the very day on which they paid.
    if (!near(got('taxes'), sum) && !(isPayDay && near(got('taxes'), before)))
      yield `${got('taxes')} coins of taxes from homes that owe ${sum}`;
    // The town pays first, and then its builders work. Stone under a timber bridge that is ready on this very day costs nothing from
    // the next month on.
    const repairs = (isPayDay ? usualRepairs : 0) + floodPaidNow(t) + stormPaidNow(t);
    if (!near(-got('upkeep'), repairs)) yield `${-got('upkeep')} coins of repairs for ${repairs}`;
    if (!isPayDay && got('wages')) yield `${got('wages')} coins of wages, and it is no pay day`;
  },
};

/** What stands there and what it cost. Undefined for what is no press. */
const priced = (t: Town) => {
  const { freePlay, roads, blds } = t.state;
  const { laid } = groveBook(t);
  return {
    other: JSON.stringify([
      roads.filter(Boolean).length,
      freePlay?.irrigation,
      freePlay?.crossings?.length,
      freePlay?.pieces?.length,
      Object.keys(freePlay?.fields ?? {}).length,
    ]),
    houses: new Map(
      blds.map(({ id, kind }) => [id, PRESSES.includes(kind) ? BUILDINGS[kind].cost : undefined] as const),
    ),
    laid,
  };
};
/** Presses and plants that somebody buys cost what stands in the list. */
export const PRICE_BALANCE: Law<{
  watch: Watch;
  line: Line;
  before: number;
  there: ReturnType<typeof priced>;
}> = {
  name: 'prices',
  when: 'step',
  isFor: (t) => !!t.rules.vines,
  begin: (t) => ({
    watch: new Watch(t),
    line: new Line(t.state.tick, (s) => s.coins?.building, t.state),
    before: 0,
    there: priced(t),
  }),
  *wrong(t, kept) {
    const happened = kept.watch.look(t);
    const [old, now] = [kept.there, priced(t)];
    const total = kept.line.follow(t);
    const paid = kept.before - total;
    kept.before = total;
    kept.there = now;
    if (happened !== 'act' || kept.watch.fresh.length !== 1 || old.other !== now.other) return;
    if ([...old.houses.keys()].some((id) => !now.houses.has(id))) return;
    const fresh = [...now.houses].filter(([id]) => !old.houses.has(id)).map(([, cost]) => cost);
    // Mending, a theatre on flat land and the first field of a farm have prices of their own: see their tests.
    if ((!fresh.length && now.laid === old.laid) || fresh.includes(undefined)) return;
    const plants = Object.entries(grovesOf(t)).filter(([, { since }]) => since === t.month());
    const each = new Set(plants.map(([, { plant }]) => PLANTS[plant].coins));
    const bought = now.laid - old.laid;
    if (bought && each.size !== 1) return;
    const cost = fresh.reduce<number>((sum, one) => sum + one!, 0) + bought * ([...each][0] ?? 0);
    if (!near(paid, cost)) yield `${paid} coins for ${fresh.length} houses and ${bought} plants of ${cost}`;
  },
};

// ---------- the hands ----------
const hoursOf = ({ freePlay }: State) => freePlay!.pay.workerTicks;
interface Hands {
  watch: Watch;
  hours: number;
  shift: number;
  hands: number;
  wages: Line;
  before: number;
  /** Presses that had their people since they last did some work, and how much that was. */
  busy: Set<number>;
  /** People that each house wanted and would pay just before they were shared out. */
  wanted: string;
  done: Map<number, { tended: number; work: number }>;
}
/** Each hour that is paid was worked by somebody who has work. Nobody is paid at a place that rests or is not there yet. */
export const HANDS_BALANCE: Law<Hands> = {
  name: 'hands in and out',
  when: 'tick',
  isFor: (t) => !!t.state.freePlay,
  begin: (t) => ({
    watch: new Watch(t),
    hours: hoursOf(t.state),
    shift: t.state.freePlay!.trust?.shift ?? 0,
    hands: t.state.freePlay!.pay.hands,
    wages: new Line(t.state.tick, (s) => s.coins?.wages, t.state),
    before: 0,
    wanted: '',
    busy: new Set(t.state.blds.filter((b) => b.press && (b.staffed || b.effort)).map(({ id }) => id)),
    done: new Map(t.state.blds.flatMap((b) => (b.press ? [[b.id, { ...b.press }] as const] : []))),
  }),
  *wrong(t, kept) {
    const happened = kept.watch.look(t);
    const hours = hoursOf(t.state);
    const { hands } = t.state.freePlay!.pay;
    const total = kept.wages.follow(t);
    const wages = kept.before - total;
    kept.before = total;
    const isPayDay = happened === 'time' && t.state.tick % MONTH === SCHEDULE.taxes;
    const worked = kept.hours + (happened === 'time' ? kept.hands : 0);
    if (!near(hours, isPayDay ? 0 : worked)) yield `${hours} paid hours, and ${worked} were worked`;
    const extra = kept.shift * WINTER_SHIFT.hands;
    if (isPayDay && !near(wages, (worked * WAGE + extra * WINTER_SHIFT.wage) / MONTH))
      yield `${wages} coins of wages for ${worked} ordinary and ${extra} winter hours`;
    kept.shift = t.state.freePlay!.trust?.shift ?? 0;
    // The hands are counted when the work is shared out. Later in that same tick a yard can finish its block, or a cart can bring what
    // a great work waits for: then the next count is right again. A workshop that waits pays nobody, and paidHands() knows that.
    const at = t.state.tick % SCHEDULE.shareEvery;
    if (at === SCHEDULE.shareAt || at === SCHEDULE.shareAt - 1) {
      const wanted = t.state.blds
        .map((b) => (isUnpaid(t, b) ? '-' : `${jobsOf(t, b)}${b.work?.second ? ' twice' : ''}`))
        .join();
      const busy = paidHands(t) + secondHands(t);
      if (happened === 'time' && at === SCHEDULE.shareAt && wanted === kept.wanted && !near(hands, busy))
        yield `${hands} hands are paid, and ${busy} have work`;
      kept.wanted = wanted;
    }
    for (const b of t.state.blds) {
      if (b.staffed && (b.paused || b.site)) yield `${b.kind} ${b.id} rests, and it has its people`;
      if (!b.press) continue;
      if (b.staffed || b.effort) kept.busy.add(b.id);
      const { tended, work } = b.press;
      const old = kept.done.get(b.id);
      if (happened === 'time' && old && (tended > old.tended || work > old.work) && !kept.busy.has(b.id))
        yield `${b.kind} ${b.id} works, and nobody is there`;
      kept.done.set(b.id, { tended, work });
      if (!b.staffed && !b.effort) kept.busy.delete(b.id);
    }
    kept.hours = hours;
    kept.hands = hands;
  },
};

// ---------- the jars at home ----------
type Jar = 'wine' | 'oil';
const JAR_MONTHS: Record<Jar, number> = { wine: PRESS_GOODS.wineMonths, oil: PRESS_GOODS.oilMonths };
const JAR_KINDS: Jar[] = ['wine', 'oil'];
interface Homes {
  watch: Watch;
  jars: Map<number, Record<Jar, number>>;
  used: Record<Jar, Line>;
  before: Record<Jar, number>;
  leaving: ReturnType<typeof leavingNow>;
}
const jarsNow = (t: Town) =>
  new Map(t.listOf('homes', ['plot']).map(({ id, wine = 0, oil = 0 }) => [id, { wine, oil }] as const));
/** A jar at home lasts as long as the table says: one month goes each month. A new one costs the shop one unit of wine for a home, and
 * one of oil for each floor. */
export const HOMES_BALANCE: Law<Homes> = {
  name: 'jars at home',
  when: 'tick',
  isFor: (t) => !!t.rules.vines,
  begin: (t) => ({
    watch: new Watch(t),
    jars: jarsNow(t),
    used: {
      wine: new Line(t.state.tick, (s) => s.flows.wine?.used, t.state),
      oil: new Line(t.state.tick, (s) => s.flows.oil?.used, t.state),
    },
    before: { wine: 0, oil: 0 },
    leaving: leavingNow(t),
  }),
  *wrong(t, kept) {
    const happened = kept.watch.look(t);
    const there = new Set(
      t.state.walkers.flatMap((w) => (w.trip?.own !== undefined && w.left === 1 ? [] : [w.id])),
    );
    const gone = [...kept.leaving].filter(([id]) => !there.has(id)).map(([, { load }]) => load);
    kept.leaving = leavingNow(t);
    const jars = jarsNow(t);
    const isMonthOver = t.state.tick % MONTH === SCHEDULE.useUp;
    for (const good of JAR_KINDS) {
      const total = kept.used[good].follow(t);
      const used = total - kept.before[good];
      kept.before[good] = total;
      if (happened !== 'time') continue;
      let sold = 0;
      for (const [id, now] of jars) {
        const old = kept.jars.get(id)?.[good] ?? 0;
        const home = t.bld(id)!;
        if (!home.live) continue;
        const should = old - Number(isMonthOver && old > 0);
        if (now[good] === should) continue;
        if (now[good] === should + JAR_MONTHS[good]) sold += good === 'wine' ? 1 : home.floors;
        else yield `home ${id} has ${good} for ${now[good]} months, and had it for ${old}`;
      }
      const taken = gone.reduce((sum, load) => sum + (load[good] ?? 0), 0);
      if (sold && !near(used, sold + taken))
        yield `${used - taken} ${good} left the shops for homes that took ${sold}`;
    }
    kept.jars = jars;
  },
};
