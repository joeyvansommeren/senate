import { expect, test } from 'bun:test';
import { FIRING, LOAD } from '../src/data/goods';
import { SETTLE_MONTHS } from '../src/data/homes';
import { CREDIT } from '../src/data/rules';
import { TROUBLE, WORK } from '../src/data/text';
import { ALTAR, CONDUIT_WATER, WORKS } from '../src/data/works';
import { MONTH } from '../src/data/year';
import { floorsServed } from '../src/sim/errands';
import { waiting } from '../src/sim/goods';
import { tileAt, whyNot } from '../src/sim/ground';
import { hasNeed } from '../src/sim/homes';
import { jobsOf } from '../src/sim/staff';
import { templeStage, waterSupply } from '../src/sim/works';
import { Books, finishSites, MAIN, put, run, runFed, settlers, valley } from './small-valley';

function workTown() {
  const t = valley();
  t.state.story!.episode = 2; // the conduit waits for it
  const homes = settlers(t, 12);
  const store = put(t, 'store', 8, 21);
  // The kiln of the family would take the clay.
  t.pause(t.state.blds.find((b) => b.kind === 'family')!.id, true);
  finishSites(t);
  const conduit = t.state.blds.find((b) => b.kind === 'conduit')!;
  return { t, homes, store, conduit };
}

test('a work that lacks wood waits, says "wood", and goes on when wood comes', () => {
  const { t, homes, store, conduit } = workTown();
  const [channel, tower] = WORKS.conduit;
  const money = t.state.money;
  expect(t.startStage(conduit.id)).toBe('');
  expect(money - t.state.money).toBe(channel.coins);
  expect(t.startStage(conduit.id)).not.toBe('');
  expect(jobsOf(t, conduit)).toBe(channel.hands);
  runFed(t, homes, channel.months + 0.1);
  expect(conduit.work).toMatchObject({ done: 1, running: false });
  expect(waterSupply(t)).toBe(0);

  store.stock.clay = tower.goods.clay;
  t.startStage(conduit.id);
  runFed(t, homes, 4);
  expect(conduit.work).toMatchObject({ done: 1, running: true, ticksLeft: tower.months * MONTH });
  expect(waiting(t, conduit)).toContain('wood');
  expect(waiting(t, conduit)).not.toContain('clay');
  expect(jobsOf(t, conduit)).toBe(0);

  const books = new Books(t);
  store.stock.wood = tower.goods.wood! + 10;
  runFed(t, homes, tower.months + 2);
  expect(conduit.work!.done).toBe(2);
  expect(waterSupply(t)).toBe(CONDUIT_WATER);
  expect(store.stock.wood).toBe(10);
  expect(t.news.filter((n) => n.what === 'stage').length).toBe(2);
  expect(books.check('clay').there).toBe(0);
  expect(t.startStage(conduit.id)).not.toBe('');
});

test('a work beside a loose piece of street says that the street is the problem', () => {
  const { t, conduit } = workTown();
  t.startStage(conduit.id);
  expect(waiting(t, conduit)).not.toBe(TROUBLE.gate);
  for (let y = 0; y < t.map.size; y++) t.remove(tileAt(t, 30, y));
  expect(waiting(t, conduit)).toBe(TROUBLE.gate);
});

test('a paused work stands still', () => {
  const { t, homes, conduit } = workTown();
  t.startStage(conduit.id);
  t.pause(conduit.id, true);
  const { ticksLeft } = conduit.work!;
  runFed(t, homes, 1);
  expect(conduit.work!.ticksLeft).toBe(ticksLeft);
  t.pause(conduit.id, false);
  runFed(t, homes, 1.2);
  expect(conduit.work!.done).toBe(1);
});

test('the conduit opens in episode 2, and what began before that is finished', () => {
  const { t, homes, conduit } = workTown();
  t.state.story!.episode = 1;
  const { money } = t.state;
  expect(t.startStage(conduit.id)).toBe(WORK.closed);
  expect(conduit.work!.running).toBe(false);
  expect(t.state.money).toBe(money);
  // A town that was saved before this rule.
  t.state.story!.episode = 2;
  t.startStage(conduit.id);
  t.state.story!.episode = 1;
  runFed(t, homes, WORKS.conduit[0].months + 0.1);
  expect(conduit.work!.done).toBe(1);
});

test('no stage begins beyond the credit', () => {
  const { t, conduit } = workTown();
  t.state.money = CREDIT + WORKS.conduit[0].coins - 1;
  expect(t.startStage(conduit.id)).toContain('Costs');
  expect(conduit.work!.running).toBe(false);
});

test('fountains need the conduit', () => {
  const { t, conduit } = workTown();
  expect(whyNot(t, 'fountain', 12, 21)).toContain('conduit');
  conduit.work!.done = 2;
  expect(whyNot(t, 'fountain', 12, 21)).toBe('');
});

test('the altar of Ceres is a shrine, there is one temple, and its platform settles homes sooner', () => {
  const { t, homes } = workTown();
  const temple = put(t, 'temple', 26, 21);
  const home = put(t, 'plot', 22, 21);
  Object.assign(home, { live: true, floors: 2, q: 1 });
  put(t, 'well', 21, 19);
  finishSites(t);
  expect(whyNot(t, 'temple', 12, 21)).not.toBe('');
  run(t, 40);
  expect(hasNeed(t, home, 'shrine')).toBe(false);
  t.startStage(temple.id);
  runFed(t, [...homes, home], WORKS.temple[0].months + 0.2);
  expect(templeStage(t)).toBe(1);
  expect(floorsServed(t, temple)).toBe(ALTAR.maxFloors);
  expect(hasNeed(t, home, 'shrine')).toBe(true);
  home.calm = 0;
  temple.work!.done = 2;
  runFed(t, [...homes, home], 3);
  expect(home.calm).toBe(SETTLE_MONTHS);
});

test('the name on the beam stays', () => {
  const { t, homes, store } = workTown();
  const temple = put(t, 'temple', 26, 21);
  finishSites(t);
  temple.work!.done = 4;
  store.stock.pottery = 2 * LOAD;
  t.setPolicy({ keepPottery: 8 });
  t.startStage(temple.id, 'yours');
  runFed(t, homes, 3);
  expect(temple.work).toMatchObject({ done: 5, name: 'yours' });
});

test('on the first of August each home sends somebody to the open temple, and nobody is lost', () => {
  const { t, homes } = workTown();
  t.startEpisode(2);
  t.state.story!.card = -1;
  const temple = put(t, 'temple', 33, MAIN + 1);
  finishSites(t);
  const guests = () => t.state.walkers.filter((w) => w.job === 'resident' && w.place === temple.id).length;
  const { began } = t.state.story!;
  t.state.tick = (began + 5) * MONTH - 1;
  runFed(t, homes, 12 / MONTH);
  expect(guests()).toBe(0);
  temple.work!.done = WORKS.temple.length;
  t.state.tick = (began + 17) * MONTH - 1;
  runFed(t, homes, 12 / MONTH);
  expect(guests()).toBeGreaterThanOrEqual(homes.filter((b) => b.live).length);
  const people = homes.length;
  runFed(t, homes, 1);
  expect(guests()).toBeLessThan(people);
});

test('a kiln that burns leaves the clay to a great work, and an idle one takes only its next fire', () => {
  const { t, store, conduit } = workTown();
  const [kiln, idle] = [12, 14].map((x) => put(t, 'kiln', x, 21));
  finishSites(t);
  Object.assign(conduit.work!, { done: 1 });
  kiln.fire = { ticksLeft: 5000 };
  kiln.stock = {};
  idle.stock = { wood: 20 };
  t.startStage(conduit.id);
  store.stock = { clay: 60 };
  run(t, 60);
  const carts = (b: { id: number }) => t.state.walkers.filter((w) => w.bld === b.id && w.carry === 'clay');
  expect(carts(kiln)).toHaveLength(0);
  expect(carts(idle)[0].wanted).toBe(FIRING.clay);
  expect(carts(conduit)).toHaveLength(1);
});

test('a kiln that lacks clay for one fire collects the last bits', () => {
  const { t, homes, store } = workTown();
  const kiln = put(t, 'kiln', 12, 21);
  const second = put(t, 'store', 12, 17);
  finishSites(t);
  Object.assign(kiln.stock, { clay: 10, wood: 5 });
  store.stock = { clay: 5 };
  second.stock = { clay: 5 };
  while (!kiln.fire && t.state.tick < 4 * MONTH) runFed(t, homes, 1 / MONTH);
  expect(kiln.fire).toBeDefined();
});

test('a cart that left before the work began does not load what the work waits for', () => {
  const { t, homes, store, conduit } = workTown();
  const kiln = put(t, 'kiln', 12, 21);
  finishSites(t);
  Object.assign(kiln.stock, { clay: 20, wood: 5 });
  store.stock = { ...WORKS.conduit[1].goods };
  conduit.work!.done = 1;
  while (!t.state.walkers.some((w) => w.bld === kiln.id && w.carry === 'clay')) run(t, 1);
  t.startStage(conduit.id);
  runFed(t, homes, 1.2);
  expect(conduit.work!.got).toEqual(WORKS.conduit[1].goods);
});

test('plates in a closed store are no plates for the temple', () => {
  const { t, homes, store } = workTown();
  const temple = put(t, 'temple', 26, 21);
  const closed = put(t, 'store', 12, 17);
  finishSites(t);
  t.pause(closed.id, true);
  temple.work!.done = 4;
  store.stock.pottery = 2 * LOAD;
  closed.stock.pottery = 2 * LOAD;
  t.state.tick = MONTH - 1;
  t.startStage(temple.id, 'you');
  runFed(t, homes, 3);
  expect(temple.work!.done).toBe(5);
  expect(closed.stock.pottery).toBe(2 * LOAD);
});

test('the hands of a stage come at once, and before those of the kilns', () => {
  const { t, homes, conduit } = workTown();
  const kilns = [12, 14, 16].map((x) => put(t, 'kiln', x, 21));
  finishSites(t);
  for (const home of homes) home.floors = 1;
  t.rebuild();
  const working = () => kilns.filter((kiln) => kiln.staffed).length;
  const before = working();
  expect(t.startStage(conduit.id)).toBe('');
  expect(conduit.staffed).toBe(true);
  expect(working()).toBeLessThan(before);
  conduit.work!.ticksLeft = 1;
  run(t, 1);
  expect(conduit.work!.done).toBe(1);
  expect(working()).toBe(before);
});

test('the merchant leaves the plates that the temple waits for', () => {
  const { t, homes, store } = workTown();
  const temple = put(t, 'temple', 26, 21);
  finishSites(t);
  temple.work!.done = 4;
  t.startStage(temple.id, 'you');
  t.setPolicy({ keepPottery: 0 });
  store.stock.pottery = 2 * LOAD;
  runFed(t, homes, 3);
  expect(temple.work!.done).toBe(5);
});

test('on the day of the opening people gather at the temple, and the picture hears of it', () => {
  const { t, homes, store } = workTown();
  const temple = put(t, 'temple', 26, 21);
  finishSites(t);
  temple.work!.done = 4;
  store.stock.pottery = 2 * LOAD;
  t.startStage(temple.id, 'you');
  t.news = [];
  while (temple.work!.running) runFed(t, homes, 1 / MONTH);
  expect(t.news).toContainEqual({ what: 'feast', id: temple.id });
  const guests = () => t.state.walkers.filter((w) => w.stays && w.place === temple.id);
  expect(guests()).toHaveLength(homes.filter((home) => home.live).length);
  // They are there together, not one after the other.
  let most = 0;
  for (let i = 0; i < 60; i++) {
    runFed(t, homes, 20 / MONTH);
    most = Math.max(
      most,
      t.state.walkers.filter((w) => w.stays && w.place === undefined && w.wait > 0).length,
    );
  }
  expect(most).toBeGreaterThan(homes.length / 2);
});
