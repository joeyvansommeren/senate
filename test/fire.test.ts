import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { FIRE } from '../src/data/fire';
import { LOAD } from '../src/data/goods';
import { LEVELS, type Level } from '../src/data/levels';
import { VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { pinFamily, writeYear } from '../src/sim/annals';
import { placePiece } from '../src/sim/beautyBuildings';
import { fireDetails, firePrices, fireStage, heatWord, stepFire, watchSite } from '../src/sim/fire';
import { flow } from '../src/sim/goods';
import { placeProblem, tileAt, xyOf } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { closeMonth } from '../src/sim/money';
import { sendRound, stepWalkers } from '../src/sim/people';
import { buildAgain, burnDown, clearRuin, ruinAt, stepHomeless } from '../src/sim/ruins';
import { loadTown, saveTown } from '../src/sim/save';
import { noticeNow } from '../src/sim/story';
import { Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';

function street(level: Level = 'roman') {
  const t = new Town({ ...VALLEY, terrain: VALLEY.terrain.slice() }, 'freePlay', level);
  t.pave(Array.from({ length: 21 }, (_, i) => tileAt(t, i + 3, 24)));
  t.state.tick = 27 * MONTH;
  t.state.freePlay!.trade.year += 2;
  t.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 3;
  return t;
}

function put(t: Town, kind: Kind, x = 9, y = 25) {
  const b = t.place(kind, x, y)!;
  b.site = 0;
  if (kind === 'plot') Object.assign(b, { live: true, q: 2, floors: 3 });
  t.rebuild();
  return b;
}

function months(t: Town, n = 1) {
  for (let i = 0; i < n; i++) {
    t.state.tick += MONTH;
    stepFire(t);
  }
}
function begin(t: Town, ...buildings: Bld[]) {
  for (const b of buildings) b.heat = FIRE.limit;
  stepFire(t);
}

test('the first two years and winter are quiet, heat is local and explained', () => {
  const t = street();
  const home = put(t, 'plot');
  const next = put(t, 'plot', 11);
  const kiln = put(t, 'kiln', 7);
  const far = put(t, 'store', 15);
  const temple = put(t, 'temple', 17, 20);
  t.state.tick = 0;
  months(t, 23);
  expect(home.heat ?? 0).toBe(0);
  months(t, 3);
  kiln.staffed = true;
  kiln.fire = { ticksLeft: 10 };
  months(t);
  expect([home.heat, next.heat, far.heat]).toEqual([22, 14, 4]);
  expect(fireDetails(t, home).reason).toContain('kiln');
  expect(fireDetails(t, home).reason).toContain('wall to wall');
  expect([0, 40, 75, 100].map(heatWord)).toEqual(['Cool', 'Warm', 'Hot', 'Very hot']);
  expect(temple.heat ?? 0).toBe(0);
  for (const b of t.state.blds.filter((b) => t.isFixed(b))) expect(b.heat ?? 0).toBe(0);
  t.pause(kiln.id, true);
  months(t);
  expect(home.heat).toBe(36);
  months(t, 4);
  const autumn = home.heat;
  months(t, 3);
  expect(home.heat).toBe(autumn);
});

for (const level of ['calm', 'roman', 'stern'] as const) {
  test(`${level} gives the full warning, then one month to save a burning roof`, () => {
    const t = street(level);
    const home = put(t, 'plot');
    t.state.tick = 24 * MONTH;
    const warning = LEVELS[level].fireWarning;
    begin(t, home);
    expect(fireStage(t, home)).toBe('smell');
    months(t, warning - 1);
    expect(fireStage(t, home)).toBe('smoke');
    months(t);
    expect(fireStage(t, home)).toBe('burning');
    expect(t.state.freePlay!.queue.map((n) => n.key)).toEqual(['fire-smell', 'fire-smoke', 'fire-burning']);
    months(t);
    expect(t.bld(home.id)).toBeUndefined();
    expect(countPeople(t)).toBe(30);
  });
}

for (const age of [0, 2, 3]) {
  test(`a watchman at the door stops danger at month ${age}`, () => {
    const t = street();
    const home = put(t, 'plot');
    const shop = put(t, 'store', 11);
    put(t, 'plot', 16);
    put(t, 'plot', 18);
    const post = put(t, 'watch', 6);
    begin(t, home, shop);
    months(t, age);
    expect(fireDetails(t, home).round).toBe(post.beats[0]);
    sendRound(t, post, t.month());
    for (let i = 0; i < MONTH; i++) stepWalkers(t);
    expect(home.heat).toBe(0);
    expect(shop.heat).toBe(0);
    expect(fireStage(t, home)).toBeUndefined();
    months(t, 4);
    expect(t.state.freePlay!.ruins).toBeUndefined();
  });

  test(`water within three tiles saves the roof at month ${age}`, () => {
    for (const source of ['river', 'fountain']) {
      const t = street();
      const home = put(t, 'plot');
      begin(t, home);
      months(t, age);
      if (source === 'fountain') put(t, 'fountain', 13);
      else t.map.terrain[tileAt(t, 13, 25)] = TERRAIN.water;
      months(t);
      expect(home.heat).toBe(0);
      expect(t.bld(home.id)).toBe(home);
      expect(fireStage(t, home)).toBeUndefined();
    }
  });
}

test('one named neighbour, equally hot from the start, can catch only after the first roof falls', () => {
  const t = street();
  const a = put(t, 'plot');
  const b = put(t, 'plot', 11);
  const c = put(t, 'plot', 13);
  begin(t, a, b, c);
  expect(fireDetails(t, a).neighbour).toBe(b.id);
  months(t, 3);
  expect(fireStage(t, a)).toBe('burning');
  expect(fireStage(t, b)).not.toBe('burning');
  months(t);
  expect(fireStage(t, b)).toBe('burning');
  expect(t.bld(a.id)).toBeUndefined();
  expect(saveTown(loadTown(saveTown(t)).town!)).toBe(saveTown(t));
  months(t);
  expect(t.state.freePlay!.ruins!.map((r) => r.id)).toEqual([a.id, b.id]);
  expect(fireStage(t, c)).toBeUndefined();
  expect(countPeople(t)).toBe(90);
});

test('a cooler roof, a street, a garden, water and a wet fountain stop a jump', () => {
  for (const barrier of ['cooler', 'street', 'garden', 'river', 'fountain']) {
    const t = street();
    const a = put(t, 'plot');
    const b = barrier === 'street' ? put(t, 'plot', 9, 22) : put(t, 'plot', barrier === 'garden' ? 12 : 11);
    if (barrier === 'garden') expect(placePiece(t, 'herbs', tileAt(t, 11, 25))).toBeTruthy();
    if (barrier === 'river') t.map.terrain[tileAt(t, 15, 25)] = TERRAIN.water;
    if (barrier === 'fountain') put(t, 'fountain', 15);
    if (barrier === 'cooler') b.heat = 85;
    else b.heat = 100;
    begin(t, a);
    expect(fireDetails(t, a).neighbour).toBeUndefined();
    months(t, 5);
    expect(t.state.freePlay!.ruins).toHaveLength(1);
    expect(t.bld(b.id)).toBe(b);
  }
});

test('the loss is counted once, ruins have no bill, and both decisions can be undone', () => {
  const t = street();
  const store = put(t, 'store');
  const tile = tileAt(t, 10, 26);
  store.stock = { wood: 23, pottery: 7 };
  begin(t, store);
  months(t, 4);
  const ruin = ruinAt(t, tile)!;
  expect(ruin.lost).toEqual(store.stock);
  expect(flow(t, 'wood').used).toBe(23);
  expect(placeProblem(t, 'well', 10, 25)).toBe('taken');
  expect(t.pave([tile])).toBe(false);
  const before = t.state.money;
  closeMonth(t);
  expect(t.state.money).toBe(before);
  expect(t.remove(tile)).toBe(true);
  expect(ruinAt(t, tile)).toBeUndefined();
  expect(t.state.money).toBe(before);
  t.undo();
  expect(ruinAt(t, tile)).toEqual(ruin);
  const fresh = buildAgain(t, ruin.id)!;
  expect(fresh.kind).toBe('store');
  expect(fresh.stock).toEqual({});
  expect(t.state.money).toBe(before - BUILDINGS.store.cost / 2);
  t.undo();
  expect(ruinAt(t, tile)).toEqual(ruin);
  expect(t.state.money).toBe(before);
  expect(flow(t, 'wood').used).toBe(23);
});

test('undo of a street cannot undo time, restore lost goods or evict the tents', () => {
  const t = street();
  const home = put(t, 'plot');
  const store = put(t, 'store', 20);
  store.stock.wood = LOAD;
  const tile = tileAt(t, home.x, home.y);
  home.pantry = { grain: 5 };
  begin(t, home);
  expect(t.pave([tileAt(t, 24, 24)])).toBeTrue();
  months(t, 4);
  t.undo();
  const ruin = ruinAt(t, tile)!;
  expect(ruin.lost).toEqual({ grain: 5 });
  expect(t.bld(home.id)).toBeUndefined();
  expect(countPeople(t)).toBe(30);
  store.staffed = true;
  const fresh = buildAgain(t, ruin.id)!;
  expect([fresh.live, fresh.floors, fresh.q]).toEqual([true, 3, 2]);
  expect(countPeople(t)).toBe(30);
  t.undo();
  expect(countPeople(t)).toBe(30);
  expect(ruinAt(t, tile)).toEqual(ruin);
});

test('a late summer gives Calm all five months from spring, even after a load', () => {
  const t = street('calm');
  const a = put(t, 'plot');
  const b = put(t, 'plot', 11);
  begin(t, a, b);
  expect(fireStage(t, a)).toBeUndefined();
  months(t, 6);
  expect(fireStage(t, a)).toBeUndefined();
  expect(a.heat).toBe(100);
  months(t, 3);
  expect(fireStage(t, a)).toBe('smell');
  expect(fireDetails(t, a).neighbour).toBeUndefined();
  t.state.freePlay!.trade.year++;
  const copy = loadTown(saveTown(t)).town!;
  months(copy, 5);
  expect(fireStage(copy, copy.bld(a.id)!)).toBe('burning');
  months(copy, 3);
  expect(copy.state.freePlay!.ruins).toHaveLength(1);
  expect(fireStage(copy, copy.bld(b.id)!)).toBeUndefined();
});

test('a fountain under construction cannot stop the smoke, a completed one can', () => {
  const t = street();
  const home = put(t, 'plot');
  const other = put(t, 'plot', 11);
  begin(t, home, other);
  const fountain = t.place('fountain', 13, 25)!;
  months(t, 2);
  expect(fireStage(t, home)).toBe('smoke');
  fountain.site = 0;
  months(t);
  expect(fireStage(t, home)).toBeUndefined();
  expect(fireDetails(t, home).reason).toContain('fountain');
  expect(t.state.freePlay!.fire?.neighbour).toBeUndefined();
});

test('a wet neighbour drops out of the warning without a replacement', () => {
  const t = street();
  const a = put(t, 'plot');
  const b = put(t, 'plot', 11);
  const c = put(t, 'plot', 7);
  begin(t, a, b, c);
  expect(fireDetails(t, b).threatenedBy).toBe(a.id);
  put(t, 'fountain', 15);
  months(t, 5);
  expect(t.state.freePlay!.ruins).toHaveLength(1);
  expect(fireStage(t, c)).toBeUndefined();
  expect(b.heat).toBe(0);
});

test('a broken round or a post with no staff promises nothing', () => {
  const t = street();
  const home = put(t, 'plot');
  const post = put(t, 'watch', 6);
  t.pause(post.id, true);
  expect(fireDetails(t, home).round).toBeUndefined();
  t.pause(post.id, false);
  t.pause(t.state.blds.find((b) => b.kind === 'family')!.id, true);
  expect(fireDetails(t, home).round).toBeDefined();
  t.remove(tileAt(t, 8, 24));
  expect(fireDetails(t, home).round).toBeUndefined();
});

test('the first warning compares wages with a real roof and a watch that passes its door', () => {
  const t = street();
  const home = put(t, 'plot');
  begin(t, home);
  const { watch, repair } = firePrices(t, home);
  const site = watchSite(t, home);
  const words = noticeNow(t, t.state.freePlay!.queue.find((n) => n.key === 'fire-smell')!);
  expect(words.split(/\s+/).length).toBeLessThanOrEqual(25);
  expect(words).toContain(watch);
  expect(words).toContain(repair);
  expect(watch).toContain('80 coins. Wages: 96 a year.');
  expect(repair).toContain('45 coins and 1 wood');
  expect(repair).toContain('Tents for 30.');
  const post = put(t, 'watch', ...xyOf(t, site!));
  post.staffed = true;
  sendRound(t, post, t.month());
  for (let i = 0; i < MONTH; i++) stepWalkers(t);
  expect(fireStage(t, home)).toBeUndefined();
});

test('the annals follow a family from a cleared ruin to its next door', () => {
  const t = street();
  const home = put(t, 'plot');
  home.family = 0;
  pinFamily(t, home.id);
  burnDown(t, home);
  clearRuin(t, home.id);
  writeYear(t, -26);
  expect(t.state.freePlay!.annals![0].household?.to).toBe('tents');
  const copy = loadTown(saveTown(t)).town!;
  const door = copy.place('plot', 12, 25)!;
  door.site = 0;
  copy.rebuild();
  stepHomeless(copy);
  expect(door.family).toBe(0);
  expect(copy.state.freePlay!.homeless?.[0]?.family).toBeUndefined();
  writeYear(copy, -25);
  expect(copy.state.freePlay!.annals!.at(-1)?.household?.to).toBe(door.q);
});
