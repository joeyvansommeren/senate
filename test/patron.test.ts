import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { COUNCIL } from '../src/data/council';
import { LOAD } from '../src/data/goods';
import type { Level } from '../src/data/levels';
import { ARRETIUM, FREE_MAPS } from '../src/data/maps';
import { SCENARIOS } from '../src/data/scenarios';
import { BUILDING_CARDS } from '../src/data/text/cards';
import { PATRON_WORDS } from '../src/data/text/patron';
import { MONTH } from '../src/data/year';
import { honours } from '../src/sim/beautySites';
import { frameBlock } from '../src/sim/blockFrame';
import { today } from '../src/sim/calendar';
import { stepCarts } from '../src/sim/carts';
import { coinTotal } from '../src/sim/coins';
import { doorInReach, shareErrands, streetsWithin } from '../src/sim/errands';
import { waitOf } from '../src/sim/goods';
import { doorsOf, placeProblem, stepsAround, tileAt } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { monthlyTax } from '../src/sim/money';
import { answerWalk, newDoors, stepPatron, walkRequest } from '../src/sim/patron';
import { landRequest, patronOf, refuseLand } from '../src/sim/patronHouse';
import { loadTown, saveTown } from '../src/sim/save';
import { buildScenario } from '../src/sim/scenarioTown';
import { countWorkers, paidHands } from '../src/sim/staff';
import { startEpisode } from '../src/sim/story';
import { freePlayTools } from '../src/sim/story/tools';
import { addNotice, paintNext } from '../src/sim/story/wall';
import { Town } from '../src/sim/town';
import { momentOfBuilding, momentsNow } from '../src/ui/cardSays';
import { game } from '../src/ui/game';
import { patronLine, patronPanel } from '../src/ui/patron';
import { keyOf, putTown, type Store } from '../src/ui/places';
import { furtherSave, placeOf } from '../src/ui/saveNames';
import { packTowns, unpackTowns } from '../src/ui/townFile';
import { askedNow } from '../src/view/plans';
import type { View } from '../src/view/view';
import { compareFuture, SAVE, TownLaw } from './law';
import { PATRON_BOOK } from './patronLaw';
import { varied } from './players/starts';
import { during, playWith } from './switches';
import { elbow } from './towns';

// The one patron of the towns from before the rich houses. New towns have those: see elite.test.ts.
playWith({ elite: false });

function town(level: Level = 'roman', start = 0) {
  const t = varied(new Town(FREE_MAPS[0], 'freePlay', level), start);
  t.pave(elbow(t, 0, 24, 26, 24));
  const home = t.place('plot', 2, 25)!;
  Object.assign(home, { live: true, q: 3, floors: 3, family: 0 });
  const shrine = t.place('shrine', 13, 25)!;
  shrine.site = 0;
  t.state.freePlay!.rank = 3;
  t.rebuild();
  return { t, home, shrine };
}

function month(t: Town, n: number) {
  t.state.tick = n * MONTH + COUNCIL.sitsAt;
  t.state.freePlay!.trade.year = today(t).year;
  stepPatron(t);
}
function request(level?: Level, seed?: number) {
  const start = town(level, seed);
  for (let n = 0; n < 12; n++) month(start.t, n);
  expect(landRequest(start.t)?.family).toBe(0);
  paintNext(start.t, start.t.state.freePlay!);
  return start;
}
function given(level?: Level, seed?: number) {
  const start = request(level, seed);
  const house = start.t.place('patron', 6, 25)!;
  expect(house).toBeTruthy();
  house.site = 0;
  start.t.rebuild();
  return { ...start, house };
}
function offered(level?: Level, seed?: number) {
  const start = given(level, seed);
  const { t, house } = start;
  house.stock = { wine: LOAD, oil: LOAD };
  stepCarts(t, house);
  month(t, 12);
  paintNext(t, t.state.freePlay!);
  return start;
}

function withTown<T>(t: Town, look: () => T) {
  const before = game.town;
  game.town = t;
  try {
    return look();
  } finally {
    game.town = before;
  }
}

const panel = (t: Town) => withTown(t, patronPanel);

test('the keeper speaks before the first walk, even in a winter without a bakery', () => {
  const { t, home, house } = given();
  house.stock = { wine: LOAD, oil: LOAD };
  stepCarts(t, house);
  home.hungry = 1;
  const now = momentsNow(t, momentOfBuilding(t, house));
  expect(now).toContain('winter');
  expect(now).toContain('hungry');
  const lines = now.flatMap((moment) => BUILDING_CARDS.patron!.says[moment] ?? []);
  expect(lines.join(' ')).not.toMatch(/the walk|the baker|just along the street/i);
});

test('both questions fit four short texts and give both prices before the choice', () => {
  const { t } = request();
  const land = panel(t)!;
  expect(land.says).toContain('4 × 4');
  expect(land.says).toContain('cart');
  expect(land.says).toContain('no tax');
  const { t: other } = offered();
  const walk = panel(other)!;
  other.state.money = 299;
  const short = panel(other)!;
  expect(short.buttons).toMatch(/pay-walk[^>]*disabled/);
  expect(short.says).toContain('1 more coin');
  expect(short.says).toContain('3 years');
  for (const { says, title, buttons } of [land, walk, short]) {
    const lines = [...says.matchAll(/<(?:h2|p)>(.*?)<\//g)].map((m) => m[1]);
    expect(lines).toHaveLength(4);
    expect(title.split(' ').length).toBeLessThanOrEqual(6);
    for (const line of lines) expect(line.split(' ').length).toBeLessThanOrEqual(16);
    expect(says).toContain('150');
    expect(says + buttons).toContain('300');
  }
});

test('show the homes in reach before paying, then count only those using the extra steps', () => {
  const { t, home, shrine } = offered();
  expect(panel(t)!.buttons).toContain('Show homes');
  const near = t.place('plot', 14, 25)!;
  Object.assign(near, { live: true, floors: 1 });
  t.rebuild();
  expect(near.at.shrine).toBe(shrine.id);
  expect(newDoors(t, shrine)).toEqual([home.id]);
  const plan = { asked: { ids: newDoors(t, shrine), need: 'shrine' } } as View;
  expect(askedNow(plan, t)).toEqual([home.id]);
  expect(answerWalk(t, shrine.id, true)).toBe(true);
  expect(askedNow(plan, t)).toEqual([]);
  expect(withTown(t, () => patronLine(shrine))).toContain('1 home uses');
  t.pause(shrine.id, true);
  expect(withTown(t, () => patronLine(shrine))).toContain('No homes use');
});

test('a later council question takes the floor until the mayor answers', () => {
  const { t } = offered();
  const book = t.state.freePlay!;
  expect(panel(t)).toBeDefined();
  book.council = {
    since: 0,
    met: 1,
    state: 'asked',
    chosen: 0,
    from: t.state.next,
    made: [],
    memory: {},
    stones: [],
    asks: [{ member: 'petronius', work: 'garden', nth: 0, place: 1 }],
  };
  expect(panel(t)).toBeUndefined();
  book.council.state = 'refused';
  expect(panel(t)).toBeDefined();
});

test('a family request waits behind another question on the wall', () => {
  const { t } = town();
  const book = t.state.freePlay!;
  for (let n = 0; n < 11; n++) month(t, n);
  t.state.tick = 11 * MONTH;
  addNotice(t, book, 'hint', 'help', 'A question');
  paintNext(t, book);
  expect(book.wall.at(-1)?.key).toBe('help');
  month(t, 11);
  paintNext(t, book);
  expect(book.wall.at(-1)?.key).toBe('help');
  expect(panel(t)).toBeUndefined();
  t.state.tick += MONTH;
  paintNext(t, book);
  expect(book.wall.at(-1)?.key).toBe('patron-land');
  expect(panel(t)).toBeDefined();
});

test('the monthly check runs in the town, and no scenario inherits it from a new free town', () => {
  const { t, home } = town();
  const book = t.state.freePlay!;
  book.patron = { months: { [home.id]: 11 } };
  t.state.tick = 11 * MONTH + COUNCIL.sitsAt - 1;
  book.trade.year = today(t).year;
  t.step();
  expect(landRequest(t)?.home).toBe(home.id);
  for (const def of SCENARIOS) {
    const { town: play } = buildScenario(def);
    expect(play.state.freePlay?.patron).toBeUndefined();
    play.state.freePlay!.patron = { months: {} };
    const again = loadTown(saveTown(play)).town!;
    expect(again).toBeTruthy();
    expect(again.state.freePlay?.patron).toBeUndefined();
  }
});

test('both episodes, each scenario and an older town save identical bytes across the monthly check', () => {
  const old = during({ patron: false }, () => saveTown(town().t));
  const starts = [
    () => loadTown(old).town!,
    ...[1, 2].map((episode) => () => {
      const t = new Town(ARRETIUM, 'story');
      if (episode === 2) startEpisode(t, 2);
      return t;
    }),
    ...SCENARIOS.map((def) => () => buildScenario(def).town),
  ];
  for (const start of starts) {
    const play = () => {
      const t = start();
      const book = t.state.story ?? t.state.freePlay!;
      book.card = -1;
      t.state.tick = COUNCIL.sitsAt - 1;
      t.step();
      expect(t.state.tick).toBe(COUNCIL.sitsAt);
      expect(t.state.freePlay?.patron).toBeUndefined();
      return saveTown(t);
    };
    expect(play()).toBe(during({ patron: false }, play));
  }
});

test('the run belongs to one occupied home, may start before rank three and waits for a quiet day', () => {
  const { t, home } = town();
  const book = t.state.freePlay!;
  book.rank = 2;
  for (let n = 0; n <= 12; n++) month(t, n);
  expect(landRequest(t)).toBeUndefined();
  home.q = 2;
  month(t, 13);
  home.q = 4;
  book.rank = 3;
  for (let n = 14; n <= 24; n++) month(t, n);
  expect(landRequest(t)).toBeUndefined();
  t.state.money = -1;
  month(t, 25);
  expect(landRequest(t)).toBeUndefined();
  t.state.money = 500;
  month(t, 26);
  expect(landRequest(t)?.home).toBe(home.id);
  expect(freePlayTools(t)).toContain('patron');
  expect(refuseLand(t)).toBe(true);
  expect(freePlayTools(t)).not.toContain('patron');
  expect(placeProblem(t, 'patron', 6, 25)).toBe('closed');
  expect(loadTown(saveTown(t)).town?.state.freePlay?.patron).toBeUndefined();
});

test('one plot of four by four, no price, people or tax, Undo restores the land question', () => {
  const { t, home } = request();
  const totals = () => [t.state.money, countPeople(t), countWorkers(t), paidHands(t), honours(t)];
  const before = totals();
  const house = t.place('patron', 6, 25)!;
  expect(t.buildingAt.filter((id) => id === house.id)).toHaveLength(16);
  expect(home.family).toBe(0);
  expect(monthlyTax(t, house)).toBe(0);
  expect(totals()).toEqual(before);
  expect(t.place('patron', 16, 25)).toBeNull();
  expect(t.undo()).toBe(true);
  expect(landRequest(t)?.home).toBe(home.id);
  expect(t.place('patron', 16, 25)).toBeTruthy();
});

test('a short delivery waits, a pair costs a load of each, never twice in one year', () => {
  const { t, house } = given();
  house.stock = { wine: LOAD, oil: LOAD - 1 };
  expect(waitOf(t, house).text).toBe(PATRON_WORDS.oil);
  stepCarts(t, house);
  expect(house.stock.wine).toBe(LOAD);
  expect(patronOf(t)?.suppliedUntil).toBe(0);
  house.stock.oil = LOAD;
  stepCarts(t, house);
  expect(house.stock).toEqual({ wine: 0, oil: 0 });
  expect(patronOf(t)?.suppliedUntil).toBe(23);
  expect(t.canUndo).toBe(false);
  house.stock = { wine: LOAD, oil: LOAD };
  month(t, 22);
  stepCarts(t, house);
  expect(house.stock.oil).toBe(LOAD);
  month(t, 23);
  stepCarts(t, house);
  expect(t.state.flows.wine!.used.at(-1)).toBe(2 * LOAD);
  expect(t.state.flows.oil!.used.at(-1)).toBe(2 * LOAD);
});

test('a cart finishes a load even when the last jars are split between stores', () => {
  const { t, house } = given();
  house.stock = { wine: LOAD, oil: 6 };
  const stores = [17, 21].map((x) => t.place('store', x, 25)!);
  for (const store of stores) Object.assign(store, { site: 0, stock: { oil: 7 } });
  t.rebuild();
  expect(stores.every((s) => s.staffed)).toBe(true);
  stepCarts(t, house);
  expect(t.state.walkers.find((w) => w.bld === house.id)?.wanted).toBe(7);
  for (let i = 0; i < MONTH && !patronOf(t)?.suppliedUntil; i++) t.step();
  expect(patronOf(t)!.suppliedUntil).toBe(t.month() + 12);
  expect(stores.map((s) => s.stock.oil)).toEqual([0, 0]);
  expect(house.stock).toEqual({ wine: 0, oil: 0 });
});

test('Undo while the wine is travelling home returns it once and restores the invitation', () => {
  const { t, home } = request();
  const store = t.place('store', 17, 25)!;
  Object.assign(store, { site: 0, stock: { wine: LOAD } });
  const house = t.place('patron', 6, 25)!;
  const money = t.state.money;
  const loaded = () => t.state.walkers.find((w) => w.bld === house.id && w.units === LOAD);
  for (let i = 0; i < MONTH && !loaded(); i++) t.step();
  expect(loaded()?.carry).toBe('wine');
  expect(store.stock.wine).toBe(0);
  expect(t.undo()).toBe(true);
  expect(landRequest(t)?.home).toBe(home.id);
  expect(t.state.walkers.some((w) => w.bld === house.id)).toBe(false);
  expect(store.stock.wine).toBe(LOAD);
  expect(t.state.money).toBe(money);
  expect(compareFuture(t, 100)).toBeUndefined();
});

test('a named walk reaches an older door, once, for the price on the question', () => {
  const { t, home, shrine } = offered();
  const law = new TownLaw(t, [PATRON_BOOK, SAVE]);
  expect(walkRequest(t)?.b.id).toBe(shrine.id);
  expect(home.at.shrine).toBeUndefined();
  const near = stepsAround(t, doorsOf(t, home), BUILDINGS.shrine.reach!);
  expect(doorInReach(t, home, shrine, near)).toBe(false);
  expect(newDoors(t, shrine)).toEqual([home.id]);
  expect(law.check(true)).toEqual([]);
  const money = t.state.money;
  expect(answerWalk(t, shrine.id, true)).toBe(true);
  expect(home.at.shrine).toBe(shrine.id);
  expect(shrine.portico).toBe(0);
  expect(doorInReach(t, home, shrine, near)).toBe(true);
  expect(t.state.money).toBe(money - 300);
  expect(coinTotal(t, 'works')).toBe(-300);
  expect(answerWalk(t, shrine.id, true)).toBe(false);
  expect(law.check(true)).toEqual([]);
  shrine.paused = true;
  shareErrands(t);
  expect(home.at.shrine).toBeUndefined();
  shrine.paused = false;
  shareErrands(t);
  expect(compareFuture(t, 100)).toBeUndefined();
});

test('the guide extends the street of the named shrine only, even after it looked up both earlier', () => {
  const { t, shrine } = offered();
  const other = t.place('shrine', 20, 25)!;
  const near = () => streetsWithin(t, [shrine, other], BUILDINGS.shrine.reach!);
  expect(near().has(tileAt(t, 3, 24))).toBe(false);
  expect(answerWalk(t, shrine.id, true)).toBe(true);
  expect(near().has(tileAt(t, 3, 24))).toBe(true);
  // Extend the street just beyond the second shrine. This end is outside the named walk too.
  expect(t.pave([tileAt(t, 27, 24)])).toBe(true);
  expect(near().has(tileAt(t, 27, 24))).toBe(false);
});

test('a refusal costs nothing, and the next proposal waits three years and needs fresh supplies', () => {
  const { t, shrine, house } = offered();
  t.state.money = 299;
  expect(answerWalk(t, shrine.id, true)).toBe(false);
  expect(answerWalk(t, shrine.id, false)).toBe(true);
  expect(t.state.money).toBe(299);
  expect(shrine.portico).toBeUndefined();
  month(t, 47);
  expect(walkRequest(t)).toBeUndefined();
  month(t, 48);
  expect(walkRequest(t)).toBeUndefined();
  house.stock = { wine: LOAD, oil: LOAD };
  stepCarts(t, house);
  month(t, 49);
  expect(walkRequest(t)?.b.id).toBe(shrine.id);
  t.remove(tileAt(t, shrine.x, shrine.y));
  expect(answerWalk(t, shrine.id, true)).toBe(false);
  expect(walkRequest(t)).toBeUndefined();
});

test('a copied block carries the shrine plan without the family or its paid walk', () => {
  const { t, house, shrine } = offered();
  expect(answerWalk(t, shrine.id, true)).toBe(true);
  const frame = frameBlock(t, tileAt(t, house.x, 24), tileAt(t, shrine.x, 28))!;
  expect(frame.leaves).toContain(house.id);
  expect(frame.buildings).toEqual([{ kind: 'shrine', x: shrine.x, y: shrine.y }]);
});

test('a stale saved offer cannot undo a refusal while the house is still supplied', () => {
  const { t, shrine, house } = offered();
  expect(answerWalk(t, shrine.id, false)).toBe(true);
  const save = JSON.parse(saveTown(t));
  save.state.freePlay.patron.walk = shrine.id;
  const back = loadTown(JSON.stringify(save)).town!;
  expect(patronOf(back)?.house).toBe(house.id);
  expect(walkRequest(back)).toBeUndefined();
  expect(answerWalk(back, shrine.id, true)).toBe(false);
  expect(back.state.money).toBe(t.state.money);
  expect(patronOf(back)?.walk).toBeUndefined();
});

test('a fresh delivery does not shorten the three years after a refusal', () => {
  const { t, shrine, house } = offered();
  expect(answerWalk(t, shrine.id, false)).toBe(true);
  month(t, 46);
  house.stock = { wine: LOAD, oil: LOAD };
  stepCarts(t, house);
  expect(patronOf(t)?.suppliedUntil).toBe(58);
  month(t, 47);
  expect(walkRequest(t)).toBeUndefined();
  month(t, 48);
  expect(walkRequest(t)?.b.id).toBe(shrine.id);
  t.state.tick = 58 * MONTH - 1;
  expect(walkRequest(t)?.b.id).toBe(shrine.id);
  t.step();
  expect(t.month()).toBe(58);
  expect(answerWalk(t, shrine.id, true)).toBe(false);
});

test('a file opened as a second town keeps the offer and charges only the copy, once', async () => {
  for (const [level, seed] of [
    ['calm', 2],
    ['stern', 29],
  ] as const) {
    const { t, home, shrine } = offered(level, seed);
    const original = saveTown(t);
    const saves = [{ name: placeOf(t), text: original }];
    const file = await unpackTowns(await packTowns({ towns: [{ saves, pictures: [] }], marks: {} }));
    if (typeof file === 'string') throw Error(file);
    const values = new Map<string, string>();
    const store: Store = {
      get: (key) => values.get(key) ?? null,
      set: (key, value) => !!values.set(key, value),
      remove: (key) => values.delete(key),
      keys: (prefix) => [...values.keys()].filter((key) => key.startsWith(prefix)),
    };
    const name = furtherSave(t.state.map, 'copy');
    expect(putTown(store, name, file.towns[0].saves, 'copy', true)).toBe(true);
    const read = loadTown(store.get(keyOf(store, name))!);
    if (!read.town) throw Error(read.problem);
    expect(read.stamp.town).toBe('copy');
    const copy = read.town;
    expect(copy.state).toEqual(t.state);
    expect(answerWalk(copy, shrine.id, true)).toBe(true);
    const back = loadTown(saveTown(copy)).town!;
    expect(answerWalk(back, shrine.id, true)).toBe(false);
    expect(back.state.money).toBe(t.state.money - 300);
    expect(back.bld(home.id)?.at.shrine).toBe(shrine.id);
    expect(honours(back)).toEqual(honours(t));
    expect(saveTown(t)).toBe(original);
  }
});

test('the same cart deliveries reach the same shelves after opening the town', () => {
  const { t, house } = given();
  const store = t.place('store', 17, 25)!;
  Object.assign(store, { site: 0, stock: { wine: LOAD, oil: LOAD } });
  t.rebuild();
  stepCarts(t, house);
  const carts = t.state.walkers.filter((w) => w.bld === house.id);
  expect(carts.map((w) => w.carry).sort()).toEqual(['oil', 'wine']);
  const stray = JSON.parse(saveTown(t));
  delete stray.state.freePlay.patron;
  const again = loadTown(JSON.stringify(stray)).town!;
  expect(again).toBeTruthy();
  expect(again.state.walkers.some((w) => w.bld === house.id)).toBe(false);
  expect(compareFuture(t, MONTH)).toBeUndefined();
  expect(patronOf(t)!.suppliedUntil).toBeGreaterThan(t.month());
  expect(house.stock).toEqual({ wine: 0, oil: 0 });
});

test('older towns do not gain requests and a broken patron record cannot cost a town', () => {
  const { t, shrine, house } = offered();
  const s = t.state;
  answerWalk(t, shrine.id, true);
  const raw = saveTown(t);
  for (const bad of [undefined, null, [], { family: -1, house: house.id }, { months: { 3: -1 } }]) {
    const save = JSON.parse(raw);
    save.state.freePlay.patron = bad;
    const read = loadTown(JSON.stringify(save)).town!;
    expect(read).toBeTruthy();
    expect(read.state.freePlay!.patron).toBeUndefined();
    expect(read.bld(house.id)).toBeUndefined();
    expect(read.bld(shrine.id)?.portico).toBeUndefined();
    expect(read.state.money).toBe(s.money);
    expect(placeProblem(read, 'patron', 6, 25)).toBe('closed');
  }
  const old = during({ patron: false }, () => town().t);
  expect(old.state.freePlay?.patron).toBeUndefined();
  const seen = loadTown(saveTown(old)).town!;
  for (let n = 0; n < 36; n++) month(seen, n);
  expect(seen.state.freePlay?.patron).toBeUndefined();
});

test('a town opened without patronage drops the extra reach and keeps nearby homes and presses', () => {
  const { t, house, shrine, home } = offered();
  const near = t.place('plot', 14, 25)!;
  Object.assign(near, { live: true, floors: 1 });
  t.rebuild();
  expect(answerWalk(t, shrine.id, true)).toBe(true);
  expect(home.at.shrine).toBe(shrine.id);
  const back = during({ patron: false }, () => loadTown(saveTown(t)).town!);
  expect(back).toBeTruthy();
  expect(back.state.freePlay?.patron).toBeUndefined();
  expect(back.bld(house.id)).toBeUndefined();
  expect(back.bld(shrine.id)?.portico).toBeUndefined();
  expect(back.bld(near.id)?.at.shrine).toBe(shrine.id);
  expect(back.bld(home.id)?.at.shrine).toBeUndefined();
  expect(freePlayTools(back)).toContain('winePress');
  expect(freePlayTools(back)).toContain('olivePress');
});

test('a field from an older version survives a stray town house on the same tile', () => {
  const { t, house } = given();
  const tile = tileAt(t, house.x, house.y);
  const save = JSON.parse(saveTown(t));
  save.state.freePlay.fields[tile] = { crop: 'barley', grown: 40, made: 0, farm: 0 };
  const fieldOnly = structuredClone(save);
  fieldOnly.state.blds = fieldOnly.state.blds.filter((b: { id: number }) => b.id !== house.id);
  expect(loadTown(JSON.stringify(fieldOnly)).town).toBeTruthy();
  const read = loadTown(JSON.stringify(save)).town;
  expect(read).toBeTruthy();
  expect(read!.bld(house.id)).toBeUndefined();
  expect(read!.state.freePlay?.fields?.[tile].grown).toBe(40);
});

test('a stray house must not erase a vine when preparing a save for play', () => {
  const { t, house } = given();
  const tile = tileAt(t, house.x, house.y);
  const save = JSON.parse(saveTown(t));
  save.state.freePlay.groves = { [tile]: { plant: 'vine', since: 2, press: 0 } };
  const read = loadTown(JSON.stringify(save)).town!;
  expect(read.state.freePlay?.groves?.[tile]?.since).toBe(2);
  expect(read.bld(house.id)).toBeUndefined();
});

test('a garden survives when an old house record claims one of its tiles or its number', () => {
  const { t, house } = given();
  for (const sameNumber of [false, true]) {
    const save = JSON.parse(saveTown(t));
    const tile = tileAt(t, sameNumber ? 18 : house.x, house.y);
    const id = sameNumber ? house.id : save.state.next++;
    save.state.freePlay.pieces = [{ id, tile, kind: 'roses' }];
    const read = loadTown(JSON.stringify(save)).town;
    expect(read).toBeTruthy();
    expect(read!.state.freePlay?.pieces).toEqual(save.state.freePlay.pieces);
    expect(read!.bld(house.id)).toBeUndefined();
  }
});

test('a trial plaque without a single delivery cannot give the town a free walk', () => {
  const { t, house, shrine } = given();
  shrine.portico = 0;
  const read = loadTown(saveTown(t)).town!;
  expect(patronOf(read)?.house).toBe(house.id);
  expect(read.bld(shrine.id)?.portico).toBeUndefined();
});

test('a partial town house from another version cannot keep a town from opening', () => {
  const { t, house } = given();
  for (const bad of [{ at: null }, { beats: [9999] }, { stock: { oil: '2' } }, { stock: [] }, { crop: {} }]) {
    const save = JSON.parse(saveTown(t));
    Object.assign(
      save.state.blds.find((b: { id: number }) => b.id === house.id),
      bad,
    );
    const again = loadTown(JSON.stringify(save)).town;
    expect(again).toBeTruthy();
    expect(again?.state.money).toBe(t.state.money);
  }
});

test('the family cannot pay for a replacement at the same address, or a walk cut off from the street', () => {
  const { t, shrine } = offered();
  const money = t.state.money;
  t.remove(tileAt(t, 12, 24));
  expect(answerWalk(t, shrine.id, true)).toBe(false);
  t.remove(tileAt(t, shrine.x, shrine.y));
  const other = t.place('shrine', shrine.x, shrine.y)!;
  expect(other.id).not.toBe(shrine.id);
  expect(answerWalk(t, other.id, true)).toBe(false);
  expect(t.state.money).toBeLessThan(money);
  expect(coinTotal(t, 'works')).toBe(0);
});

test('a completed walk still bears its name when the house goes, until the public building goes too', () => {
  const { t, house, shrine } = offered();
  expect(answerWalk(t, shrine.id, true)).toBe(true);
  expect(t.remove(tileAt(t, house.x, house.y))).toBe(true);
  expect(patronOf(t)).toBeUndefined();
  const back = loadTown(saveTown(t)).town!;
  expect(back.bld(shrine.id)?.portico).toBe(0);
  expect(t.undo()).toBe(true);
  expect(patronOf(t)?.house).toBe(house.id);
  expect(t.remove(tileAt(t, shrine.x, shrine.y))).toBe(true);
  expect(t.place('shrine', shrine.x, shrine.y)?.portico).toBeUndefined();
});
