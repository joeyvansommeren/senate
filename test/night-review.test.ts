// The review of the repairs of the night: a player who helps is thanked, a question that is open stays to be seen, and
// "first" is said once.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { COUNCIL } from '../src/data/council';
import { FREE_MAPS } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { placePiece } from '../src/sim/beautyBuildings';
import { stepCouncil, stillAsking } from '../src/sim/council';
import { COUNCIL_WORKS } from '../src/sim/councilWorks';
import { crossingsOf } from '../src/sim/crossingLine';
import { crossingOffers } from '../src/sim/crossings';
import { placeProblem, tileAt, tilesIn, xyOf } from '../src/sim/ground';
import { stepSites } from '../src/sim/sites';
import { spotFor } from '../src/sim/spots';
import { shareWorkers } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import type { Bld, Council, CouncilAsk, Kind } from '../src/sim/types';

const [VALLEY] = FREE_MAPS;
function put(t: Town, kind: Kind, x: number, y: number): Bld {
  const b = t.place(kind, x, y);
  if (!b) throw new Error(`${kind} ${x} ${y}: ${placeProblem(t, kind, x, y)}`);
  b.site = 0;
  t.rebuild();
  return b;
}
/** Ten homes along one street, water in the conduit, and a council that has just asked for these works. */
function town() {
  const t = new Town(VALLEY!, 'freePlay');
  t.state.money = 20000;
  t.pave(Array.from({ length: 43 }, (_, i) => tileAt(t, 2 + i, 24)));
  t.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 3;
  const homes = [18, 20, 22, 24, 26, 28, 30, 32, 34, 36].map((x) => put(t, 'plot', x, 22));
  for (const home of homes) Object.assign(home, { live: true, q: 1, floors: 3, hungry: -1000 });
  put(t, 'well', 17, 23);
  put(t, 'well', 38, 23);
  Object.assign(put(t, 'store', 9, 25), { stock: { wood: 200 } });
  t.rebuild();
  return { t, homes };
}
function ask(t: Town, ...asks: CouncilAsk[]): Council {
  const month = 30;
  t.state.tick = month * MONTH + COUNCIL.sitsAt;
  const council: Council = {
    since: month,
    met: 0,
    asks,
    state: 'asked',
    chosen: 0,
    from: t.state.next,
    made: [],
    memory: {},
    stones: [],
    asked: asks.map(({ member, work }) => ({ member, work, month })),
  };
  Object.assign(t.state.freePlay!, { rank: COUNCIL.rank, council, queue: [], wall: [] });
  return council;
}
/** Only the days and the builders: nobody eats, moves or goes away. */
function days(t: Town, months: number) {
  for (let i = 0; i < months * MONTH; i++) {
    t.state.tick++;
    stepSites(t);
    if (t.state.tick % 20 === 0) stepCouncil(t);
  }
}

test('who builds the fountain himself on the place that they showed is thanked, also when it is still a site that day', () => {
  const { t } = town();
  const [free] = COUNCIL_WORKS.fountain.find(t);
  expect(free).toBeDefined();
  const council = ask(t, { member: 'avillius', nth: 0, ...free });
  // Some ticks before they look at the question again.
  t.state.tick += MONTH - 40;
  const b = t.place('fountain', ...xyOf(t, free!.place))!;
  expect(b.site).toBeGreaterThan(40);
  days(t, 2);
  expect(council.stones.map(({ work }) => work)).toEqual(['fountain']);
});
test('a bridge of the player counts while it is being built', () => {
  const { t } = town();
  const { size } = t.map;
  const from = 35 * size + 31;
  const to = 40 * size + 31;
  const council = ask(t, { member: 'petronius', nth: 0, work: 'bridge', place: from, to, form: 'timberLow' });
  const offer = crossingOffers(t, from, to).find(({ kind }) => kind === 'timberLow');
  expect(offer).toBeDefined();
  t.state.freePlay!.crossings = [
    {
      id: t.state.next++,
      kind: 'timberLow',
      from,
      to,
      ticksLeft: 3 * MONTH,
      staffed: true,
      closed: false,
      laid: [],
      month: 0,
      carts: 0,
      people: 0,
    },
  ];
  days(t, 2);
  expect(council.state).toBe('taken');
  const [bridge] = crossingsOf(t);
  bridge!.ticksLeft = 0;
  t.carts.set(
    901,
    Array.from({ length: 6 }, (_, i) => from + i * size),
  );
  days(t, 1);
  expect(council.stones.map(({ work }) => work)).toEqual(['bridge']);
});
test('a finished shop without customers is no answer, and the council does not wait for it for ever', () => {
  const { t } = town();
  const council = ask(t, { member: 'avillius', nth: 0, work: 'food', place: tileAt(t, 10, 25) });
  t.setAuto(false);
  const shop = put(t, 'food', 12, 25);
  put(t, 'granary', 25, 25).stock.grain = 200;
  t.state.beats = [];
  t.rebuild();
  shareWorkers(t);
  Object.assign(council, { state: 'taken', made: [shop.id] });
  days(t, 2);
  expect(council.stones).toEqual([]);
  expect(council.state).not.toBe('taken');
});
test('a question that is still open keeps its notice', () => {
  const { t } = town();
  const fountain: CouncilAsk = { member: 'avillius', nth: 0, work: 'fountain', place: 1 };
  const garden: CouncilAsk = { member: 'petronius', nth: 0, work: 'garden', place: 1 };
  const council = ask(t, fountain, garden);
  expect(stillAsking(t, 'council-asked-30')).toBe(true);
  // One of the two is of no use any more.
  council.asks = [garden];
  expect(stillAsking(t, 'council-asked-30')).toBe(true);
  // They were called and sat in the same month.
  council.asked!.unshift({ member: 'herennia', work: 'statue', month: 30 });
  council.asks = [fountain, garden];
  expect(stillAsking(t, 'council-asked-30')).toBe(true);
  // A save from before they wrote down what they asked.
  delete council.asked;
  expect(stillAsking(t, 'council-asked-30')).toBe(true);
  council.state = 'refused';
  expect(stillAsking(t, 'council-asked-30')).toBe(false);
});
test('second baths are no first baths, also in a save that knows no dates', () => {
  const { t } = town();
  put(t, 'baths', 14, 25);
  const book = t.state.freePlay!;
  delete book.opened;
  t.place('baths', 20, 25);
  days(t, 1);
  expect(t.state.freePlay!.opened?.baths).toBeUndefined();
});
test('a place that was found for a hall is found again after the player built there', () => {
  const { t, homes } = town();
  const near = tileAt(t, homes[4]!.x, homes[4]!.y);
  const { size } = BUILDINGS.marketHall;
  const find = () => spotFor(t, 'marketHall', near)!.tile;
  const free = find();
  const ground = tilesIn(t, ...xyOf(t, free), size);
  const changes: (() => unknown)[] = [
    () => ground.some((tile) => t.place('well', ...xyOf(t, tile))),
    () => t.pave([ground[size + 1]!]),
    () => placePiece(t, 'herbs', ground[size + 1]!),
  ];
  for (const change of changes) {
    expect(find()).toBe(free);
    expect(change()).toBeTruthy();
    expect(find()).not.toBe(free);
    t.undo();
  }
});
