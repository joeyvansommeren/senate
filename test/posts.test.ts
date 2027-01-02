// The inn at the gate and the port: who comes, by which way, what lies ready for him, and what the town may ask.

import { expect, test } from 'bun:test';
import { isBlock, LOAD } from '../src/data/goods';
import { PEOPLE_PER_FLOOR } from '../src/data/homes';
import { FREE_MAPS, RIVER_MOUTH } from '../src/data/maps';
import { DUES_OF, GUESTS, PEDLAR, PORT, POST_STAGES, type PostKind } from '../src/data/posts';
import { POST_WORDS } from '../src/data/text/posts';
import { EXPORT_STEPS, partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { onTheWay, stockOf } from '../src/sim/goods';
import { placeProblem, xyOf } from '../src/sim/ground';
import { countFloors } from '../src/sim/homes';
import { buyFromPedlar, pedlarFits, pedlarOffer, pedlarProblem } from '../src/sim/pedlar';
import {
  asksDues,
  duesAt,
  duesNow,
  innOf,
  joinPartner,
  portOf,
  postStageDone,
  setDues,
  visitOf,
  waterPost,
} from '../src/sim/posts';
import { priceParts } from '../src/sim/prices';
import { loadTown, saveTown } from '../src/sim/save';
import { berthOf, closedWater, shoreSpots } from '../src/sim/shoreSide';
import { jobsOf } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import { mostExports, mostLoads, nextExportStep, saleLimit, setTrade, tradeRows } from '../src/sim/trade';
import type { Bld, Good } from '../src/sim/types';
import { openWaresOf } from '../src/sim/wares';
import { wayToEdge } from '../src/sim/water';
import { isWhole as isWholeTown } from '../src/sim/whole';
import { dropStrangeShips } from '../src/sim/wholeShips';
import { put } from './elite-town';
import { type FreeLog, followGuide } from './players/free';
import { GUEST_HARBOUR, harbour, live, MAIN, ready, SEA } from './water-town';

/** A finished stage, without its price. */
function stage(t: Town, kind: PostKind, x: number, y: number, done: number, answer?: string): Bld {
  const b = ready(t, kind, x, y);
  for (let i = 0; i < done; i++) {
    b.work!.done++;
    postStageDone(t, b);
  }
  if (answer) b.work!.answer = answer;
  t.rebuild();
  return b;
}
const isWhole = (t: Town, good: Good) => {
  const { made, used } = t.state.flows[good]!;
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  return Math.abs(sum(made) - sum(used) - stockOf(t, good) - onTheWay(t, good)) < 1e-6;
};
const trader = (t: Town, partner: string) => t.state.walkers.find(({ trip }) => trip?.partner === partner);

test('a port wants the sea, a street, and no other port, and its pier closes the water', () => {
  const t = harbour();
  expect(placeProblem(t, 'port', 30, 21)).toBe('frontDry');
  const port = ready(t, 'port', 30, SEA - 2);
  // Its pier, and its own front half.
  expect(closedWater(t).size).toBe(6 + 8);
  const way = wayToEdge(t, port)!;
  expect(way[0]).toBe(berthOf(t, port)!.tile);
  expect(way.some((tile) => closedWater(t).has(tile))).toBe(false);
  expect(placeProblem(t, 'port', 40, SEA - 2)).toBe('onePort');
  // Nothing serves before its first stage.
  expect(jobsOf(t, port)).toBe(0);
  expect(portOf(t)).toBeUndefined();
});

test('the inn stands near the gate', () => {
  const t = harbour();
  expect(placeProblem(t, 'gateInn', 40, MAIN + 1)).toBe('farFromGate');
  expect(placeProblem(t, 'gateInn', 4, MAIN + 1)).toBeUndefined();
});

test('builders take their loads, and the port works while its next part goes up', () => {
  const t = harbour();
  ready(t, 'store', 12, 23, { wood: 8 * LOAD, clay: 8 * LOAD });
  const store = t.listOf('store', ['store'])[0];
  store.stock.stone = 2 * LOAD;
  const port = ready(t, 'port', 30, SEA - 2);
  expect(t.startStage(port.id)).toBe('');
  live(t, 8, () => port.work!.done === 1);
  expect(port.work!.done).toBe(1);
  expect(isWhole(t, 'wood')).toBe(true);
  live(t, 0.1);
  expect(port.staffed).toBe(true);
  expect(t.startStage(port.id)).toBe('');
  live(t, 0.2);
  expect(portOf(t)).toBe(port);
  live(t, 8, () => port.work!.done === 2);
  expect(port.work!.done).toBe(2);
  expect(isWhole(t, 'clay')).toBe(true);
});

test('a town that places a port or an inn can get every good that its stages need', () => {
  for (const kind of ['port', 'gateInn'] as const)
    for (const map of FREE_MAPS) {
      const t = new Town(map, 'freePlay');
      openWaresOf(t, kind);
      for (const { id, goods } of POST_STAGES[kind])
        for (const good of Object.keys(goods) as Good[]) {
          const sold = partnersOf(t.map).some((partner) => t.rules.partners[partner].sells[good]);
          const made = ['clay', 'wood', 'stone', 'pottery'].includes(good);
          expect(t.rules.goods, `${map.key}: ${id} needs ${good}`).toContain(good);
          expect(sold || made, `${map.key}: ${id} needs ${good}`).toBe(true);
        }
    }
});

test('a saved town whose port waits for iron can buy it after it opens', () => {
  const t = new Town(RIVER_MOUTH, 'freePlay');
  t.state.freePlay!.card = -1;
  const [x, y] = shoreSpots(t, 'port').find(([x, y]) => !!wayToEdge(t, { id: 1, kind: 'port', x, y }))!;
  put(t, 'port', x, y);
  expect(t.rules.goods).not.toContain('iron');
  const { town } = loadTown(saveTown(t));
  expect(town!.rules.goods).toContain('iron');
});

test('every map has places for its port and its inn, and its guests are known there', () => {
  for (const map of FREE_MAPS) {
    const t = new Town(map, 'freePlay');
    const spots = shoreSpots(t, 'port').filter(([x, y]) => !!wayToEdge(t, { id: 1, kind: 'port', x, y }));
    expect(spots.length, map.key).toBeGreaterThan(0);
    for (const { partner, post, stage: from } of GUESTS[map.key]) {
      expect(partnersOf(map)).not.toContain(partner);
      expect(from).toBeLessThanOrEqual(POST_STAGES[post].length);
    }
    expect(xyOf(t, map.gate).some((n) => n === 0 || n === map.size - 1)).toBe(true);
  }
});

/** The harbour with the guests of the river mouth. */
const withGuests = () => harbour(24, GUEST_HARBOUR);

test('the first stage of an inn brings one partner, and all who come by land stop there', () => {
  const t = withGuests();
  const store = ready(t, 'store', 12, 23, { pottery: 8 * LOAD });
  expect(partnersOf(t.map)).toHaveLength(2);
  const inn = stage(t, 'gateInn', 4, MAIN + 1, 1);
  expect(partnersOf(t.map)).toEqual(['pisae', 'cortona', 'volaterrae']);
  expect(innOf(t)).toBe(inn);
  expect(setTrade(t, 'volaterrae', 'pottery', { kind: 'sell', loads: 0 })).toBe('');
  expect(visitOf(t, 'cortona')).toMatchObject({ by: 'land', post: inn, room: 2 * LOAD });
  live(t, 3, () => !!trader(t, 'volaterrae'));
  const man = trader(t, 'volaterrae')!;
  expect(man.trip!.stops.every(({ place }) => place === inn.id)).toBe(true);
  live(t, 6);
  expect(t.state.freePlay!.trade.done.volaterrae.sold.pottery).toBeGreaterThan(0);
  expect(isWhole(t, 'pottery')).toBe(true);
  expect(store.stock.pottery).toBeLessThan(8 * LOAD);
  // He waits while it is shut, and his orders stay.
  t.pause(inn.id, true);
  expect(visitOf(t, 'volaterrae')).toBeUndefined();
  expect(visitOf(t, 'cortona')).toMatchObject({ by: 'land', room: 2 * LOAD });
  expect(
    tradeRows(t).find(({ partner, good }) => partner === 'volaterrae' && good === 'pottery')?.why,
  ).toBeTruthy();
  expect(t.state.freePlay!.trade.orders.volaterrae.pottery?.kind).toBe('sell');
});

test('Undo of an older order does not send a new partner away', () => {
  const t = withGuests();
  t.setTrade('cortona', 'cloth', { kind: 'sell', loads: 2 });
  joinPartner(t, 'volaterrae');
  t.undo();
  expect(t.state.freePlay!.trade.orders.cortona.cloth).toBeUndefined();
  expect(Object.keys(t.state.freePlay!.trade.orders)).toEqual(['pisae', 'cortona', 'volaterrae']);
  expect(setTrade(t, 'volaterrae', 'pottery', { kind: 'sell', loads: 0 })).toBe('');
});

test('a stable doubles what comes by land', () => {
  const t = withGuests();
  stage(t, 'gateInn', 4, MAIN + 1, 2);
  expect(visitOf(t, 'cortona')?.room).toBe(4 * LOAD);
  expect(visitOf(t, 'volaterrae')?.room).toBe(4 * LOAD);
});

test('ships of Puteoli come from April to October, and behind the breakwater two months more', () => {
  const t = withGuests();
  const port = stage(t, 'port', 30, SEA - 2, PORT.crane);
  expect(partnersOf(t.map)).toEqual(['pisae', 'cortona', 'puteoli', 'massilia', 'utica']);
  const months = (partner: 'puteoli' | 'utica' | 'pisae') =>
    Array.from({ length: 12 }, (_, i) => i)
      .filter((after) => visitOf(t, partner, after)?.by === 'water')
      .map((after) => ((today(t).month - 1 + after) % 12) + 1)
      .sort((a, b) => a - b);
  expect(months('puteoli')).toEqual([4, 5, 6, 7, 8, 9, 10]);
  expect(months('utica')).toEqual([6, 8]);
  expect(months('pisae')).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
  expect(visitOf(t, 'puteoli', 2)?.room).toBe(8 * LOAD);
  port.work!.done = PORT.wall;
  expect(months('puteoli')).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11]);
});

test('the grain ship feeds a town, as far as there is room', () => {
  const t = withGuests();
  ready(t, 'granary', 16, 23);
  ready(t, 'granary', 20, 23);
  stage(t, 'port', 30, SEA - 2, PORT.crane);
  expect(setTrade(t, 'utica', 'grain', { kind: 'buy', loads: 20 })).toBe('');
  live(t, 6);
  const { grain = 0 } = t.state.freePlay!.trade.done.utica.bought;
  expect(grain).toBeGreaterThan(8 * LOAD);
  expect(grain).toBeLessThanOrEqual(48 * LOAD);
});

test('dues bring coins only where somebody counts, and more or less trade', () => {
  const t = withGuests();
  const port = stage(t, 'port', 30, SEA - 2, PORT.crane);
  expect(asksDues(t, port)).toBe(false);
  expect(duesAt(t, port)).toBe(0);
  // From the office on the usual dues are asked, and nobody has to find the page first.
  port.work!.done = PORT.office;
  expect(duesNow(t)).toBe('usual');
  expect(duesAt(t, port)).toBe(DUES_OF.usual.coins);
  const usual = saleLimit(t, 'puteoli', 'pottery');
  setDues(t, 'heavy');
  expect(duesAt(t, port)).toBe(DUES_OF.heavy.coins);
  expect(saleLimit(t, 'puteoli', 'pottery')).toBeLessThan(usual);
  t.undo();
  expect(duesAt(t, port)).toBe(DUES_OF.usual.coins);
  setDues(t, 'none');
  expect(duesAt(t, port)).toBe(0);
  expect(saleLimit(t, 'puteoli', 'pottery')).toBeGreaterThan(usual);
});

test('who moors at the port pays more, and from the warehouse on it fills in winter for the first sail', () => {
  const t = withGuests();
  ready(t, 'store', 12, 23, { pottery: 8 * LOAD });
  const port = stage(t, 'port', 30, SEA - 2, PORT.store);
  while (today(t).month !== 1) live(t, 1);
  t.listOf('store', ['store'])[0].stock.pottery = 8 * LOAD;
  expect(setTrade(t, 'puteoli', 'pottery', { kind: 'sell', loads: 0 })).toBe('');
  // The first coaster sails in April.
  live(t, 1.5);
  expect(today(t).month).toBeLessThan(4);
  expect(port.stock.pottery ?? 0).toBeGreaterThanOrEqual(4 * LOAD);
  const why = (after: number) =>
    priceParts(t, 'puteoli', 'pottery', 'sell', t.month() + after).some((part) => part.why === 'ship');
  expect(why(0)).toBe(false);
  expect(why(3)).toBe(true);
});

test('with their own scales each partner by land takes two loads more of one good', () => {
  const t = withGuests();
  const inn = stage(t, 'gateInn', 4, MAIN + 1, 3, 'theirs');
  expect(saleLimit(t, 'volaterrae', 'pottery')).toBe(mostLoads(t, 'volaterrae', 'pottery', 'sell') + 2);
  expect(saleLimit(t, 'volaterrae', 'cloth')).toBe(mostLoads(t, 'volaterrae', 'cloth', 'sell'));
  expect(asksDues(t, inn)).toBe(false);
  inn.work!.answer = 'ours';
  expect(asksDues(t, inn)).toBe(true);
});

test('a town without an inn or a port sells no more than before', () => {
  const t = harbour();
  const before = mostExports(t);
  expect(EXPORT_STEPS.some(({ loads }) => loads === before)).toBe(true);
  expect(visitOf(t, 'cortona')).toEqual({ by: 'land', room: 2 * LOAD });
  expect(visitOf(t, 'pisae')).toEqual({ by: 'land', room: 2 * LOAD });
  const quay = ready(t, 'quay', 30, SEA - 2);
  expect(waterPost(t)).toBe(quay);
  expect(visitOf(t, 'pisae')).toMatchObject({ by: 'water', room: 4 * LOAD });
});

test('a pedlar comes in May, sits at a shop, sells once and goes', () => {
  const t = harbour();
  ready(t, 'food', 20, MAIN + 1);
  ready(t, 'store', 12, 23);
  live(t, 3, () => !!pedlarOffer(t));
  expect(today(t).month).toBe(5);
  const { good, units, coins } = pedlarOffer(t)!;
  const { money } = t.state;
  const there = stockOf(t, good);
  expect(buyFromPedlar(t)).toBe(true);
  expect(t.state.money).toBe(money - coins);
  expect(stockOf(t, good)).toBe(there + units);
  expect(buyFromPedlar(t)).toBe(false);
  live(t, 2);
  expect(t.state.walkers.some(({ job }) => job === 'pedlar')).toBe(false);
});

test('a pedlar sells nothing that finds no place, and says so on his button', () => {
  const t = harbour();
  ready(t, 'food', 20, MAIN + 1);
  const store = ready(t, 'store', 12, 23);
  const granary = ready(t, 'granary', 15, 23);
  live(t, 3, () => !!pedlarOffer(t));
  const { good } = pedlarOffer(t)!;
  expect(pedlarFits(t)).toBe(true);
  for (const b of [store, granary]) t.setOrder(b.id, good, { kind: 'refuses', loads: 0 });
  const { money } = t.state;
  expect(pedlarFits(t)).toBe(false);
  expect(buyFromPedlar(t)).toBe(false);
  expect(t.state.money).toBe(money);
  expect(stockOf(t, good)).toBe(0);
  // He is still there for who makes room.
  for (const b of [store, granary]) t.setOrder(b.id, good, { kind: 'takes', loads: 4 });
  expect(buyFromPedlar(t)).toBe(true);
});

test('the next step of the sales counts the inn at that size of the town, also after the last step of the land', () => {
  for (const people of [700, 1000]) {
    const t = harbour(4);
    t.state.blds.find((b) => b.kind === 'plot')!.floors += people / PEOPLE_PER_FLOOR - countFloors(t);
    stage(t, 'gateInn', 4, MAIN + 1, 2);
    const now = mostExports(t);
    const next = nextExportStep(t)!;
    expect(next.loads).toBeGreaterThan(now);
    const floors = next.people / PEOPLE_PER_FLOOR - countFloors(t);
    t.state.blds.find((b) => b.kind === 'plot')!.floors += floors;
    t.rebuild();
    expect(mostExports(t)).toBe(next.loads);
  }
});

test('a pedlar gives no credit, and the button says why it is off', () => {
  const t = harbour();
  ready(t, 'food', 20, MAIN + 1);
  const store = ready(t, 'store', 12, 23);
  const granary = ready(t, 'granary', 15, 23);
  live(t, 3, () => !!pedlarOffer(t));
  const { good, coins } = pedlarOffer(t)!;
  // Everybody else gives credit.
  expect(t.creditLimit).toBeLessThan(0);
  t.state.money = coins - 1;
  expect(pedlarProblem(t)).toBe(POST_WORDS.pedlar.poor);
  expect(buyFromPedlar(t)).toBe(false);
  expect(t.state.money).toBe(coins - 1);
  t.state.money = coins;
  expect(pedlarProblem(t)).toBe('');
  for (const b of [store, granary]) t.setOrder(b.id, good, { kind: 'refuses', loads: 0 });
  expect(pedlarProblem(t)).toBe(POST_WORDS.pedlar.full);
  for (const b of [store, granary]) b.orders = undefined;
  expect(buyFromPedlar(t)).toBe(true);
  expect(t.state.money).toBe(0);
});

test('a pedlar never brings half a block, also when stone and marble are all that the town lacks', () => {
  const t = harbour();
  ready(t, 'food', 20, MAIN + 1);
  const store = ready(t, 'store', 12, 23);
  const granary = ready(t, 'granary', 15, 23);
  const fill = () => {
    for (const good of t.rules.goods)
      if (!isBlock(good)) for (const b of [store, granary]) b.stock[good] = LOAD;
  };
  fill();
  live(t, 3, () => {
    fill();
    return !!t.state.freePlay!.pedlar;
  });
  expect(t.state.freePlay!.pedlar).toBeUndefined();
});

test('who buys nothing of the pedlar has the same town as without him, and it opens again while he sits there', () => {
  const play = (people: number) => {
    const before = PEDLAR.people;
    PEDLAR.people = people;
    try {
      const t = new Town(FREE_MAPS.find(({ key }) => key === 'faesulae')!, 'freePlay', 'roman');
      const log: FreeLog = { tasks: [], built: [] };
      const months: string[] = [];
      let seen = 0;
      for (let i = 0; i < 24 * MONTH; i++) {
        followGuide(t, 2, log);
        t.step();
        t.news.length = 0;
        if (pedlarOffer(t) && t.state.tick % MONTH === PEDLAR.comes + 60) {
          seen++;
          expect(isWholeTown(JSON.parse(JSON.stringify(t.state)), t.map)).toBe(true);
        }
        const { tick, blds, beats, money, next } = t.state;
        const walkers = t.state.walkers.filter(({ job }) => job !== 'pedlar');
        if (tick % MONTH === 0) months.push(JSON.stringify([next, money, blds, beats, walkers]));
      }
      return { months, seen };
    } finally {
      PEDLAR.people = before;
    }
  };
  const [with_, without] = [play(PEDLAR.people), play(Number.POSITIVE_INFINITY)];
  expect([with_.seen, without.seen]).toEqual([3, 0]);
  expect(with_.months.every((month, i) => month === without.months[i])).toBe(true);
}, 30000);

test('a town with guests opens again and goes on the same, and a page without its partner goes', () => {
  const t = new Town(RIVER_MOUTH, 'freePlay');
  t.state.freePlay!.card = -1;
  joinPartner(t, 'puteoli');
  joinPartner(t, 'volaterrae');
  setTrade(t, 'puteoli', 'pottery', { kind: 'sell', loads: 2 });
  const text = saveTown(t);
  const { town } = loadTown(text);
  expect(town && saveTown(town)).toBe(text);
  expect(partnersOf(town!.map)).toEqual(['pisae', 'cortona', 'puteoli', 'volaterrae']);
  for (let i = 0; i < MONTH; i++) {
    t.step();
    town!.step();
  }
  expect(saveTown(town!)).toBe(saveTown(t));
  const strange = JSON.parse(text);
  strange.state.freePlay.posts.partners = ['puteoli', 'gades'];
  const again = loadTown(JSON.stringify(strange)).town!;
  expect(partnersOf(again.map)).toEqual(['pisae', 'cortona', 'puteoli']);
  expect(Object.keys(again.state.freePlay!.trade.done)).not.toContain('volaterrae');
});

test('a coaster that sails in November behind the breakwater leaves the offering to Portunus whole, and a winter barge spends it', () => {
  const sail = (partner: 'puteoli' | 'pisae', month: number) => {
    const t = withGuests();
    const port = stage(t, 'port', 30, SEA - 2, PORT.wall);
    Object.assign(ready(t, 'store', 12, 23), {
      kind: 'portunus',
      stock: {},
      work: { done: 4, running: false, ticksLeft: 0, got: {} },
      god: { whole: true, opened: 0 },
    });
    t.state.freePlay!.rank = 4;
    t.rebuild(true);
    while (today(t).month !== month) live(t, 1 / MONTH);
    port.stock.pottery = 2 * LOAD;
    expect(setTrade(t, partner, 'pottery', { kind: 'sell', loads: 0 })).toBe('');
    const now = t.month();
    t.state.freePlay!.gods = { rest: {}, favour: { god: 'portunus', since: now, until: now + 12 } };
    live(t, 1, () => !!trader(t, partner));
    return { job: trader(t, partner)?.job, spent: !!t.state.freePlay!.gods.favour?.used };
  };
  expect(sail('puteoli', 11)).toEqual({ job: 'barge', spent: false });
  expect(sail('pisae', 12)).toEqual({ job: 'barge', spent: true });
});

test('the sign writer speaks of a pedlar only when his basket has something new, and the man comes all the same', () => {
  const t = harbour();
  ready(t, 'food', 20, MAIN + 1);
  ready(t, 'store', 12, 23);
  const free = t.state.freePlay!;
  const told = () => [...free.queue, ...free.wall].filter(({ key }) => key.startsWith('pedlar-')).length;
  let [before, baskets] = [told(), 0];
  const heard = new Set<Good>();
  for (let month = 0; month < 30; month++) {
    live(t, 1, () => !!pedlarOffer(t));
    const offer = pedlarOffer(t);
    if (!offer) continue;
    baskets++;
    expect(told() - before, offer.good).toBe(heard.has(offer.good) ? 0 : 1);
    heard.add(offer.good);
    expect(free.pedlar!.told).toEqual([...heard]);
    before = told();
    live(t, 1);
  }
  expect(baskets).toBeGreaterThan(heard.size);
  // The check of a save keeps a true list, and drops a false one with the basket.
  const checked = (list: Good[]) => {
    const state = structuredClone(t.state);
    state.freePlay!.pedlar!.told = list;
    dropStrangeShips(state);
    return state.freePlay!.pedlar?.told;
  };
  expect(checked([...heard])).toEqual([...heard]);
  expect(checked(['wood', 'wood'])).toBeUndefined();
});
