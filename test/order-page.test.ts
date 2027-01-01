// What a review found in what the trade page and the panels say about the orders: see docs/review/46-codex-orders.md
// and 47.
import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { FREE_MAPS } from '../src/data/maps';
import { scenarioOf } from '../src/data/scenarios';
import { DELIVERED } from '../src/data/text/trade';
import { PARTNER_DEFS, partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { deliveriesOf } from '../src/sim/deliveries';
import { noRoom } from '../src/sim/goods';
import { incoming, nextLoadOf, nextLoads, supplyOf } from '../src/sim/nextLoad';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf } from '../src/sim/scenario';
import type { Town } from '../src/sim/town';
import { setTrade, tradeRows } from '../src/sim/trade';
import type { Good, Partner, Walker } from '../src/sim/types';
import { game } from '../src/ui/game';
import { supplyHtml } from '../src/ui/supply';
import { dice } from '../tools/random-openings';
import { orderTown } from './order-town';
import { PLANS, playScenario } from './players/scenario';
import { Steward, TRADES } from './players/steward';
import { during } from './switches';
import { GUEST_HARBOUR, harbour, ready } from './water-town';

test('when more goods wait than the carts can take, each has its turn, and the page names the month', () => {
  const others: Good[] = ['fish', 'brick', 'bronze', 'wood'];
  const sold = others.filter((good) => orderTown([]).t.rules.partners.pisae.sells[good]);
  const { t, live, first } = orderTown([['grain', 30], ...sold.map((good): [Good, number] => [good, 2])], {
    food: 400,
  });
  live(2 / MONTH);
  const page = Object.fromEntries(sold.map((good) => [good, nextLoadOf(t, 'pisae', good)!.after]));
  live(8);
  const real = Object.fromEntries(sold.map((good) => [good, first(good)]));
  expect(page).toEqual(real);
});

test('a sale that lies in two stores by halves has its reason, and no month', () => {
  const { t, live } = orderTown([], { food: 2000 });
  const stores = t.state.blds.filter((b) => b.kind === 'store');
  for (const b of stores) b.stock = { wool: 5 };
  expect(setTrade(t, 'pisae', 'wool', { kind: 'sell', loads: 0 })).toBe('');
  live(2 / MONTH);
  const next = nextLoadOf(t, 'pisae', 'wool')!;
  expect([next.why, next.after]).toEqual(['No store has half a load of it', undefined]);
});

test('the month is the one in which our ship is home again', () => {
  const { t, live } = orderTown([['bronze', 1]], { by: 'ship', food: 2000, month: 0 });
  live(1 / MONTH);
  const { after } = nextLoadOf(t, 'pisae', 'bronze')!;
  let months = 0;
  const there = () => t.state.blds.some((b) => b.stock.bronze);
  while (!there() && months < 6) {
    live(1 / 20);
    months = t.month();
  }
  expect(there()).toBe(true);
  expect(after).toBe(months);
});

test('the page blames only what stands on the same cart, and what comes needs no reason', () => {
  const { t, live } = orderTown(
    [
      ['grain', 30],
      ['stone', 1],
      ['bronze', 1],
    ],
    { food: 2000 },
  );
  live(2 / MONTH);
  expect(nextLoadOf(t, 'pisae', 'bronze')!.why).not.toContain('stone');
  for (let i = 0; i < 20 && !nextLoadOf(t, 'pisae', 'stone')!.isHere; i++) t.step();
  expect(nextLoadOf(t, 'pisae', 'stone')).toMatchObject({ isHere: true, why: '' });
});

test('what is on its way is there for a site, also when the order was cancelled', () => {
  const { t } = orderTown([['stone', 1]]);
  const isOnCart = () => t.state.walkers.some(({ trip }) => trip?.stops.some(({ good }) => good === 'stone'));
  for (let i = 0; i < 20 && !isOnCart(); i++) t.step();
  setTrade(t, 'pisae', 'stone', { kind: 'none', loads: 0 });
  expect(supplyOf(t, 'stone')).toBeUndefined();
  expect(incoming(t, 'stone')).toMatchObject({ partner: 'pisae', units: LOAD });
});

test('the panel of a site names what is coming, and one spare unit does not hide the rest', () => {
  const { t } = orderTown([['stone', 1]]);
  const { town } = game;
  game.town = t;
  const words = () => supplyHtml([['stone', 2 * LOAD]]);
  const store = t.state.blds.find((b) => b.kind === 'store')!;
  store.stock = { stone: 1 };
  expect(words()).toContain('Pisae');
  store.stock = {};
  const isOnCart = () => t.state.walkers.some(({ trip }) => trip?.stops.some(({ good }) => good === 'stone'));
  for (let i = 0; i < 20 && !isOnCart(); i++) t.step();
  setTrade(t, 'pisae', 'stone', { kind: 'none', loads: 0 });
  // One load comes, and for the other one there is no order.
  expect(words()).toContain('On its way');
  game.town = town;
});

test('the words say what goes first, and the month in which the load really comes', () => {
  const { t, live, first } = orderTown(
    [
      ['grain', 30],
      ['brick', 1],
      ['bronze', 1],
    ],
    { food: 400 },
  );
  live(0.5);
  const says = nextLoadOf(t, 'pisae', 'bronze')!;
  expect(says.why).toBe('');
  expect(says.after).toBe(1);
  expect(supplyOf(t, 'bronze')).toMatchObject({ partner: 'pisae', after: 1 });
  live(2);
  expect(first('bronze')).toBe(1);
});

test('a sale that the dearer goods keep out for ever does not hear "wait until January"', () => {
  const t = harbour(3, GUEST_HARBOUR);
  for (const x of [12, 15]) ready(t, 'store', x, 23);
  for (const good of ['pottery', 'cloth', 'wool'] as const)
    expect(setTrade(t, 'pisae', good, { kind: 'sell', loads: 0 })).toBe('');
  for (const b of t.state.blds) if (b.kind === 'store') b.stock = { pottery: 80, cloth: 80, wool: 80 };
  const { why, after } = nextLoadOf(t, 'pisae', 'wool')!;
  expect([why, after]).toEqual(['No room on his next cart. Pottery brings more coins', undefined]);
});

test('in played towns with any orders nothing waits without a reason', () => {
  const roll = dice(20270101);
  let visits = 0;
  let late = 0;
  let going: { w: Walker; good: Good; way: string; due: number }[] = [];
  for (const map of FREE_MAPS) {
    const player = new Steward(map, TRADES.pottery, { people: 400 }, 'roman');
    const { t } = player;
    for (let n = 0; n < 30 * MONTH; n++) {
      if (n % player.ways.pause === 0) player.act();
      t.step();
    }
    t.state.money += 3000;
    going = [];
    for (let n = 0; n < 12 * MONTH; n++) {
      if (n % (2 * MONTH) === 0) order(t);
      // Is it unloaded, or paid for?
      going = going.filter(({ w, good, way, due }) => {
        const isThere =
          t.state.walkers.includes(w) && (way === 'sell' || w.trip!.stops.some((stop) => stop.good === good));
        if (!isThere && due !== t.month()) late++;
        return isThere;
      });
      const comes = partnersOf(t.map).filter((one) => PARTNER_DEFS[one].comes === (t.state.tick + 1) % MONTH);
      if (!comes.length) {
        t.step();
        continue;
      }
      const says = new Map(nextLoads(t));
      const rows = tradeRows(t).filter((row) => comes.includes(row.partner) && row.order.kind === row.way);
      const before = new Set(t.state.walkers.map(({ trip }) => trip));
      t.step();
      for (const { partner, good, way } of rows) {
        visits++;
        const { why, after, isHere } = says.get(`${partner} ${good}`)!;
        const w = t.state.walkers.find(
          ({ trip }) =>
            trip &&
            !before.has(trip) &&
            trip.partner === partner &&
            (trip.stops.some((stop) => stop.good === good) || trip.load[good]),
        );
        if (!w && !isHere)
          expect([map.key, partner, way, good, why]).not.toEqual([map.key, partner, way, good, '']);
        // Our own ship buys at the end of her way, and nobody sees it before.
        if (w && w.trip!.own === undefined)
          going.push({ w, good, way, due: after === undefined ? -1 : t.month() + after });
      }
    }
  }
  expect(visits).toBeGreaterThan(200);
  // The look ahead is a good guess of a town in which other things happen too.
  expect(late / visits).toBeLessThan(0.03);

  function order(t: Town) {
    for (const row of tradeRows(t)) {
      const what = roll(4);
      const isOther = tradeRows(t).some(
        (one) => one.good === row.good && one.way !== row.way && one.order.kind === one.way,
      );
      if (what > 1 || isOther) continue;
      const loads = row.way === 'buy' ? 1 + roll(row.good === 'grain' ? 30 : 6) : roll(3);
      setTrade(t, row.partner as Partner, row.good, { kind: what ? row.way : 'none', loads });
    }
  }
}, 60000);

test('an order that has all it asked for is no order that waits', () => {
  const { t, live } = orderTown([['bronze', 1]]);
  expect(nextLoadOf(t, 'pisae', 'bronze')).toMatchObject({ why: '', isContent: false });
  live(1);
  expect(nextLoadOf(t, 'pisae', 'bronze')).toMatchObject({ isContent: true });
});

test('the month of a load is that of its own stop, before and after he leaves', () => {
  const { t, live } = orderTown(
    [
      ['grain', 1],
      ['bronze', 1],
    ],
    { food: 0 },
  );
  // Only a store far away takes the bronze, so he is there in the next month.
  for (const b of t.state.blds.filter(({ kind }) => kind === 'store'))
    t.setOrder(b.id, 'bronze', { kind: 'refuses', loads: 0 });
  for (const b of t.state.blds) if (b.kind === 'family') b.stock = {};
  const far = ready(t, 'store', 48, 23);
  t.rebuild();
  const says = () =>
    (['grain', 'bronze'] as const).map((good) => t.month() + nextLoadOf(t, 'pisae', good)!.after!);
  const before = says();
  live(0.1);
  const during = says();
  const at: Partial<Record<Good, number>> = {};
  for (let i = 0; i < 2 * MONTH; i++) {
    t.step();
    if (t.state.blds.some((b) => b.kind === 'granary' && (b.stock.grain ?? 0) > 0)) at.grain ??= t.month();
    if (far.stock.bronze) at.bronze ??= t.month();
  }
  const real = [at.grain!, at.bronze!];
  expect([before, during]).toEqual([real, real]);
});
test('the month of what waits is the same while the cart before it is on the road', () => {
  const { t, live, first } = orderTown(
    [
      ['grain', 30],
      ['brick', 1],
      ['bronze', 1],
    ],
    { food: 400 },
  );
  const says = new Set<number>();
  for (let i = 0; i < 20; i++) {
    live(1 / 21);
    says.add(t.month() + nextLoadOf(t, 'pisae', 'bronze')!.after!);
  }
  live(2);
  expect([...says]).toEqual([9 + first('bronze')!]);
});
test('a sale in halves is no winter sale beside a quay either, and a boat that is missed is not the last one', () => {
  const winter = orderTown([], { by: 'quay', food: 400 });
  for (const b of winter.t.state.blds) if (b.kind === 'store') b.stock = { wool: 5 };
  expect(setTrade(winter.t, 'pisae', 'wool', { kind: 'sell', loads: 0 })).toBe('');
  expect(nextLoadOf(winter.t, 'pisae', 'wool')).toMatchObject({
    why: 'No store has half a load of it',
    isUnsure: true,
  });
  const spring = orderTown([], { by: 'quay', food: 400, month: 1 });
  spring.t.state.blds.find((b) => b.kind === 'store')!.stock = { wool: 10 };
  expect(setTrade(spring.t, 'pisae', 'wool', { kind: 'sell', loads: 0 })).toBe('');
  const next = nextLoadOf(spring.t, 'pisae', 'wool')!;
  expect(next.after !== undefined || next.isUnsure).toBe(true);
});
test('what the sea took is not on its way', () => {
  const { t } = orderTown([['marble', 1]], { by: 'quay', food: 400, month: 1 });
  const comes = () => t.state.walkers.find(({ trip }) => trip?.stops.some(({ good }) => good === 'marble'));
  for (let i = 0; i < 20 && !comes(); i++) t.step();
  expect(nextLoadOf(t, 'pisae', 'marble')!.isHere).toBe(true);
  for (const stop of comes()!.trip!.stops) stop.units = 0;
  t.revision++;
  expect(nextLoadOf(t, 'pisae', 'marble')!.isHere).toBe(false);
});
test('a site hears of bricks on the road also where a paused kiln makes them, and of the load that nobody brings', () => {
  const { t } = orderTown([['brick', 1]], { food: 400 });
  const { town } = game;
  game.town = t;
  const yard = ready(t, 'brickyard', 24, 21);
  yard.paused = true;
  const isOnCart = () => t.state.walkers.some(({ trip }) => trip?.stops.some(({ good }) => good === 'brick'));
  for (let i = 0; i < 20 && !isOnCart(); i++) t.step();
  const words = supplyHtml([['brick', 3 * LOAD]]);
  game.town = town;
  expect(words).toContain('On its way');
});
test('a block that lies on the quay has the last place in the store, and the page says that, and not that grain goes first', () => {
  const { t } = orderTown(
    [
      ['grain', 30],
      ['marble', 3],
    ],
    { by: 'quay', food: 400, month: 1 },
  );
  const [store, other] = t.state.blds.filter((b) => b.kind === 'store');
  store.stock = { clay: t.rules.sharedRoom.store! - LOAD };
  other.stock = { clay: t.rules.sharedRoom.store! };
  const quay = t.state.blds.find((b) => b.kind === 'quay')!;
  quay.stock = { marble: LOAD };
  t.revision++;
  expect(nextLoadOf(t, 'pisae', 'marble')).toMatchObject({ why: noRoom(t, 'marble'), isUnsure: true });
});
test('in a story, where nobody sends a second cart, a stone waits for the winter, and the page says that no boat brings it', () => {
  during({ secondCart: false }, () => {
    const { t } = orderTown(
      [
        ['grain', 30],
        ['stone', 1],
      ],
      { by: 'quay', food: 400, month: 1 },
    );
    expect(nextLoadOf(t, 'pisae', 'stone')!.why).toBe('No boat brings stone');
    const road = orderTown(
      [
        ['grain', 30],
        ['stone', 1],
      ],
      { food: 400 },
    );
    expect(nextLoadOf(road.t, 'pisae', 'stone')!.why).toBe('No room on his next cart. First comes grain');
  });
});
test('a story that wants loads before its last day says how many leave in time', () => {
  const said: number[] = [];
  const { town } = playScenario(scenarioOf('the-white-oar'), PLANS['the-white-oar'][1], 0, undefined, (t) => {
    const rows = deliveriesOf(t, 'fish');
    if (rows.length) said.push(Math.max(...rows.map(({ inTime }) => inTime)));
    for (const { inTime, late, of } of rows) expect(inTime + late).toBe(of);
  });
  const sent = Math.min(38, Math.floor(bookOf(town)!.sent.fish! / LOAD));
  expect(said.length).toBeGreaterThan(6);
  for (const one of said) expect(Math.abs(one - sent)).toBeLessThanOrEqual(5);
  expect(DELIVERED(6, 8, 2, 10)).toBe('6 loads by October, 2 late');
  // What is on a cart is on its way out, and so it is not late.
  let text = '';
  playScenario(scenarioOf('the-white-oar'), PLANS['the-white-oar'][1], 0, undefined, (t) => {
    if (!text && bookOf(t)!.ends - t.month() === 8) text = saveTown(t);
  });
  const { town: t } = loadTown(text);
  for (let i = 0; i < 5; i++) t!.step();
  const onCarts = t!.state.walkers.reduce(
    (sum, { trip }) =>
      sum +
      (trip?.load.fish ?? 0) +
      (trip?.stops ?? []).reduce((all, { way, units }) => all + (way === 'out' ? units : 0), 0),
    0,
  );
  expect(onCarts).toBeGreaterThan(2 * LOAD);
  const gone = Math.floor((bookOf(t!)!.sent.fish! + onCarts) / LOAD);
  expect(deliveriesOf(t!, 'fish')[0].inTime).toBeGreaterThanOrEqual(gone);
  // An open town has no last day.
  expect(deliveriesOf(orderTown([]).t, 'fish')).toEqual([]);
}, 60000);
