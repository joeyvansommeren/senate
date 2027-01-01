// Nobody earns by buying a load and selling it again. Asked of every good, of every two partners who can meet on a map and of every month,
// with all that makes buying cheap and selling dear: full and empty shelves, a good name, Mercury, Portunus, a port, an inn, the arch,
// our own ships, the light on the shore and the thanks of whoever buys, when he was our guest at the games. Who adds a good, a partner, a toll or an extra is asked here. To buy in one season and sell in another is trade, and
// so is waiting for news: that is a risk, and no circle.
import { expect, test } from 'bun:test';
import { POWER } from '../src/data/gods';
import { ALL_GOODS, isBlock, LOAD } from '../src/data/goods';
import { GREAT, GREAT_ARCH } from '../src/data/greatWorks';
import { FREE_MAPS, VALLEY } from '../src/data/maps';
import { DUES_OF, GUESTS, PORT } from '../src/data/posts';
import { OX_CART, partnersOf } from '../src/data/trade';
import { isWare, WARE_TRADE, WARES } from '../src/data/wares';
import { MONTH } from '../src/data/year';
import { roadToll } from '../src/sim/arch';
import { today } from '../src/sim/calendar';
import { coinTotal } from '../src/sim/coins';
import { priceGift } from '../src/sim/gods';
import { onTheWay, stockOf } from '../src/sim/goods';
import { doorsOf, xyOf } from '../src/sim/ground';
import { send } from '../src/sim/people';
import { duesAt, joinPartner } from '../src/sim/posts';
import { priceNow, priceOfNext, priceParts } from '../src/sim/prices';
import { forgetPromises } from '../src/sim/promises';
import { rememberBought } from '../src/sim/resale';
import { loadTown, saveTown } from '../src/sim/save';
import { isWharf } from '../src/sim/shoreSide';
import { hasGoodName } from '../src/sim/silver';
import type { Town } from '../src/sim/town';
import { payForLoad, planBuying, planSelling, trade } from '../src/sim/traders';
import type { Bld, Good, MapDef, Partner, Ship, TradeTrip, Walker } from '../src/sim/types';
import { ownShipArrives } from '../src/sim/voyages';
import { openWares } from '../src/sim/wares';
import { build, greatTown, live } from './great-town';
import { compareFuture } from './law';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true, gods: true });

/** A town with everything that pays extra. The buildings stand somewhere: only their powers count here. */
function richTown(map: MapDef) {
  const { t, store, near } = greatTown({ map, homes: 6 });
  const stands = (what: object) => Object.assign(build(t, 'store', near), { stock: {}, staffed: true }, what);
  const work = (done: number, answer?: string) => ({
    work: { done, running: false, ticksLeft: 0, got: {}, ...(answer && { answer }) },
  });
  const inn: Bld = stands({ kind: 'gateInn', ...work(3, 'ours') });
  const book = t.state.freePlay!;
  book.rank = 4;
  book.posts = { partners: [], dues: 'heavy' };
  openWares(t, [...WARES]);
  const arch = stands({ kind: 'greatArch', ...work(3, 'year') });
  // It stands over the street that led to its door.
  const [x, y] = xyOf(t, doorsOf(t, arch)[0]);
  Object.assign(arch, { x, y });
  for (const kind of ['mercury', 'portunus']) stands({ kind, ...work(4), god: { whole: true, opened: 0 } });
  // A real one in the water of this map. On a narrow river it is a wharf, and that counts from its crane on.
  const port = build(t, 'port', near);
  Object.assign(port, { staffed: true, ...work(isWharf(t, port) ? PORT.crane : PORT.office) });
  book.silver = { fresh: [], hidden: 0, good: 999 };
  t.rebuild(true);
  return { t, store, inn, port, stands };
}
/** This partner sat at our games a moment ago, and the shops were full. */
const wasGuest = (t: Town, bowl: Bld, partner: Partner) => {
  bowl.games = { last: { tick: t.state.tick, partner, strangers: 120, sales: 0, thanks: true } };
};
/** All circles of a map. */
function* circlesOn(t: Town) {
  const all = [...partnersOf(t.map), ...(GUESTS[t.map.key] ?? []).map(({ partner }) => partner)];
  const trades = (partner: Partner, good: Good, way: 'buys' | 'sells') =>
    !!(t.rules.partners[partner][way][good] || (isWare(good) && WARE_TRADE[partner]?.[way][good]));
  for (const good of ALL_GOODS)
    for (const from of all)
      for (const to of all)
        if (trades(from, good, 'sells') && trades(to, good, 'buys')) yield { good, from, to };
}
/** "isCart": a block comes on the ox cart of its own, straight to the store. */
type Way = { into: Bld; out: Bld; own?: true; isCart?: true };
/** Two loads come in over the first place and leave over the second, as on any day: each visit is planned, promised, loaded and paid. Gives
 * what the town has more than before. */
function goesRound(t: Town, good: Good, from: Partner, to: Partner, { into, out, own, isCart }: Way) {
  const book = t.state.freePlay!;
  const { trade: ledger, market } = book;
  const most = isBlock(good) ? LOAD : 2 * LOAD;
  const ship = own && { own: 1 };
  const visit = (partner: Partner) =>
    send(t, 'barge', into.id, [0, 1], {
      trip: { partner, year: ledger.year, stops: [], load: {}, ...ship },
      units: 0,
    });
  const clear = () => {
    for (const partner of Object.keys(ledger.orders) as Partner[]) {
      ledger.orders[partner] = {};
      ledger.done[partner] = { sold: {}, bought: {} };
      Object.assign(market!, {
        sold: { ...market!.sold, [partner]: {} },
        bought: { ...market!.bought, [partner]: {} },
      });
    }
    for (const b of [into, out]) b.stock = {};
    t.state.walkers = [];
    delete ledger.bought;
    forgetPromises(t);
  };
  clear();
  const before = t.state.money;
  expect(t.setTrade(from, good, { kind: 'buy', loads: 40 }), good).toBe('');
  const brings = visit(from);
  if (isCart) planBuying(t, brings.trip!, OX_CART);
  else planBuying(t, brings.trip!, most, into);
  expect(unitsPlanned(brings), `${good} from ${from}`).toBe(most);
  // Our own ship is home again: she unloads, and saves the carriage.
  if (own) ownShipArrives(t, Object.assign(brings, { left: 1 }));
  else
    for (const stop of [...brings.trip!.stops])
      trade(t, brings.trip!, stop, isCart ? t.bld(stop.place)! : into);
  const { bought } = ledger;
  const { money } = t.state;
  clear();
  ledger.bought = bought;
  out.stock = { [good]: most };
  expect(t.setTrade(to, good, { kind: 'sell', loads: 0 }), good).toBe('');
  const takes = visit(to);
  planSelling(t, takes.trip!, 2 * LOAD, out);
  expect(unitsPlanned(takes), `${good} to ${to}`).toBe(most);
  for (const stop of [...takes.trip!.stops]) trade(t, takes.trip!, stop, out);
  // At the edge of the map she sells, and buys nothing: nobody ordered anything.
  if (own) ownShipArrives(t, takes);
  else payForLoad(t, takes);
  expect(t.state.money).not.toBe(money);
  const gain = t.state.money - before;
  clear();
  return gain;
}
const unitsPlanned = (w: Walker) => w.trip!.stops.reduce((sum, { units }) => sum + units, 0);

test('no load of any good earns on its way from one partner to another, by road, over the port and on our own ship', () => {
  const found = new Set<string>();
  const ports = new Set<string>();
  const extras = new Set<string>();
  let asked = 0;
  const carts = new Set<string>();
  for (const map of FREE_MAPS) {
    const { t, store, inn, port, stands } = richTown(map);
    const whole = (kind: 'lighthouse' | 'amphitheatre', answer: string): Bld =>
      stands({
        kind,
        work: { done: GREAT[kind].stages.length, running: false, ticksLeft: 0, got: {}, answer },
      });
    whole('lighthouse', 'ships');
    const bowl = whole('amphitheatre', 'children');
    t.rebuild(true);
    for (const { partner } of GUESTS[map.key] ?? []) joinPartner(t, partner);
    t.state.freePlay!.ships = [{ id: 1, kind: 'coaster', home: port.id } as Ship];
    t.state.money = 1e6;
    // Nobody is hungry: what comes in may leave.
    const [granary] = t.listOf('granary', ['granary']);
    granary.stock = { beans: 80, pork: 80 };
    for (const good of ALL_GOODS)
      for (const b of [store, granary]) t.setOrder(b.id, good, { kind: 'takes', loads: 12 });
    expect([roadToll(t), priceGift(t, 'sell'), hasGoodName(t)]).toEqual([
      GREAT_ARCH.toll,
      1 + POWER.mercury / 100,
      true,
    ]);
    expect([duesAt(t, inn), duesAt(t, port)]).toEqual([
      DUES_OF.heavy.coins,
      DUES_OF.heavy.coins + POWER.portunus,
    ]);
    ports.add(isWharf(t, port) ? 'wharf' : 'port');
    for (const { good, from, to } of circlesOn(t))
      for (let month = 0; month < 12; month++) {
        asked++;
        t.state.tick = month * MONTH + 1;
        wasGuest(t, bowl, to);
        for (const { why } of priceParts(t, to, good, 'sell'))
          if (['coin', 'guests', 'light', 'ship'].includes(why)) extras.add(why);
        const ways: Way[] = [
          { into: port, out: port },
          { into: port, out: port, own: true },
          // No inn has a crane, so a block goes over the port in this test.
          ...(isBlock(good)
            ? [{ into: store, out: port, isCart: true as const }]
            : [
                { into: inn, out: inn },
                { into: inn, out: port },
                { into: port, out: inn },
              ]),
        ];
        for (const way of ways) {
          if (way.isCart) carts.add(`${map.key} ${good}`);
          const coins = goesRound(t, good, from, to, way);
          if (coins > 1e-9) found.add(`${map.key}: ${good} from ${from} to ${to}, ${coins.toFixed(2)} coins`);
        }
      }
  }
  expect([...extras].sort()).toEqual(['coin', 'guests', 'light', 'ship']);
  expect(asked).toBeGreaterThan(30 * 12);
  expect([...ports].sort()).toEqual(['port', 'wharf']);
  expect([...found]).toEqual([]);
  // The cart with a block was asked too.
  expect(carts.size).toBeGreaterThan(0);
});

/** A partner comes by road, plans as on any day, takes what he planned, and pays at the gate. Gives what the town had of it. */
function sellsTo(t: Town, partner: Partner, atGate = (town: Town) => town) {
  const trip: TradeTrip = { partner, year: t.state.freePlay!.trade.year, stops: [], load: {} };
  const before = t.state.money;
  planSelling(t, trip, 2 * LOAD);
  for (const stop of [...trip.stops]) trade(t, trip, stop, t.bld(stop.place)!);
  const { id } = send(t, 'merchant', 0, [t.map.gate], { trip, units: 0 });
  const town = atGate(t);
  const w = town.state.walkers.find((one) => one.id === id)!;
  payForLoad(town, w);
  return town.state.money - before;
}
test('the panel names the coins that a bought load really brings, also when two of them go and the town is saved on the way', () => {
  const { t, store } = richTown(VALLEY);
  while (today(t).month !== 3) live(t, 1 / MONTH);
  t.setOrder(store.id, 'iron', { kind: 'takes', loads: 4 });
  store.stock = { iron: 2 * LOAD };
  rememberBought(t, 'iron', 2 * LOAD);
  t.rebuild(true);
  expect(t.setTrade('cortona', 'iron', { kind: 'sell', loads: 0 })).toBe('');
  const said = 2 * priceOfNext(t, 'cortona', 'iron', 'sell');
  expect(said).toBeLessThan(2 * priceNow(t, 'cortona', 'iron', 'sell'));
  const reopened = (town: Town) => loadTown(saveTown(town)).town!;
  expect(sellsTo(t, 'cortona', reopened)).toBe(said);
});

/** Played day by day: bought, the order is over, saved and opened, and sold to somebody else. */
function playRound(good: Good) {
  let { t, store, inn } = richTown(VALLEY);
  t.setOrder(store.id, good, { kind: 'takes', loads: 3 });
  const inId = inn.id;
  const step = () => {
    t.bld(inId)!.staffed = true;
    t.step();
  };
  const isOut = () => t.state.walkers.some(({ trip }) => trip);
  const inTown = () => stockOf(t, good) + onTheWay(t, good);
  const coins = () => coinTotal(t, 'sold') + coinTotal(t, 'bought');
  expect(t.setTrade('pisae', good, { kind: 'buy', loads: 1 })).toBe('');
  for (let i = 0; i < 6000 && !(inTown() && !isOut()); i++) step();
  expect(inTown(), good).toBe(LOAD);
  t.setTrade('pisae', good, { kind: 'none', loads: 0 });
  const { town } = loadTown(saveTown(t));
  expect(town).toBeDefined();
  t = town!;
  return { t, step, isOut, inTown, coins };
}

test('a load of iron, salt or bricks costs the town coins when it goes round, with everything on its side', () => {
  for (const good of ['iron', 'salt', 'brick'] as const) {
    const { t, step, isOut, inTown, coins } = playRound(good);
    expect(t.setTrade('cortona', good, { kind: 'sell', loads: 0 })).toBe('');
    for (let i = 0; i < 6000 && (inTown() || isOut()); i++) step();
    expect(inTown(), good).toBe(0);
    expect(coins(), good).toBeLessThan(0);
  }
});

test('a saved town keeps what it bought, also on the cart that takes it away, and a wrong list falls away', () => {
  const { t, step } = playRound('iron');
  const book = JSON.parse(saveTown(t));
  const { trade: written } = (book.state ?? book).freePlay;
  expect(written.bought.iron[0].units).toBe(LOAD);
  for (const wrong of [
    3,
    [],
    { gold: [] },
    { iron: 3 },
    { iron: [{ month: 9999, units: 20, coins: 0 }] },
    { iron: [{ month: 0, units: 20, coins: 500 }] },
  ]) {
    written.bought = wrong;
    const { town } = loadTown(JSON.stringify(book));
    expect(town, JSON.stringify(wrong)).toBeDefined();
    expect(Object.keys(town!.state.freePlay!.trade.bought ?? {}), JSON.stringify(wrong)).toEqual([]);
  }
  t.setTrade('cortona', 'iron', { kind: 'sell', loads: 0 });
  const isOnCart = () => t.state.walkers.some(({ trip }) => trip?.resold?.iron);
  for (let i = 0; i < 6000 && !isOnCart(); i++) step();
  expect(isOnCart()).toBe(true);
  expect(compareFuture(t, 2 * MONTH)).toBeUndefined();
});

test('a cart on the road with changed papers does not open, and brings no coins', () => {
  const { t, step } = playRound('iron');
  t.setTrade('cortona', 'iron', { kind: 'sell', loads: 0 });
  const trips = (town: Town) => town.state.walkers.flatMap(({ trip }) => (trip?.resold?.iron ? [trip] : []));
  for (let i = 0; i < 6000 && !trips(t).length; i++) step();
  const [{ resold, plain, pays }] = trips(t);
  expect(plain!.iron!).toBeLessThan(pays!.iron!);
  const [lot] = resold!.iron!;
  const opens = (papers: object) => {
    const save = JSON.parse(saveTown(t));
    const { walkers } = save.state ?? save;
    Object.assign(walkers.find(({ trip }: Walker) => trip?.resold?.iron).trip, papers);
    return !!loadTown(JSON.stringify(save)).town;
  };
  expect(opens({})).toBe(true);
  const iron = (...lots: object[]) => ({ resold: { iron: lots.map((one) => ({ ...lot, ...one })) } });
  const wrong: [string, object][] = [
    ['coins below zero', iron({ coins: -500 })],
    ['too many coins', iron({ coins: 500 })],
    ['a month that has not come', iron({ month: 999 })],
    ['more units than it carries', iron({ units: 90 })],
    ['one month twice', iron({ units: 5 }, { units: 5 })],
    ['a good that is not on it', { resold: { salt: [lot] } }],
    ['a plain price above his own', { plain: { iron: 600 } }],
    ['a plain price without his own', { plain: { salt: 30 } }],
    ['a price that nobody ever names', { pays: { iron: 600 } }],
  ];
  expect(wrong.filter(([, papers]) => opens(papers)).map(([name]) => name)).toEqual([]);
});

test('a cart that brings goods has a price above zero in its papers', () => {
  const { t, store, inn } = richTown(VALLEY);
  t.setOrder(store.id, 'iron', { kind: 'takes', loads: 3 });
  t.setTrade('pisae', 'iron', { kind: 'buy', loads: 1 });
  const brings = (town: Town) => town.state.walkers.find(({ trip }) => trip?.stops[0]?.way === 'in');
  for (let i = 0; i < 6000 && !brings(t); i++) {
    inn.staffed = true;
    t.step();
  }
  const opens = (price: number | null | undefined) => {
    const save = JSON.parse(saveTown(t));
    const { walkers } = save.state ?? save;
    const [stop] = walkers.find(({ trip }: Walker) => trip?.stops[0]?.way === 'in').trip.stops;
    if (price !== undefined) stop.price = price;
    return !!loadTown(JSON.stringify(save)).town;
  };
  expect(opens(undefined)).toBe(true);
  expect([-500, 0, null].filter((price) => opens(price))).toEqual([]);
});
