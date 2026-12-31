// Who loses a service when a street or a building goes, before it goes.
import { expect, test } from 'bun:test';
import { ARRETIUM, VALLEY } from '../src/data/maps';
import { HOMES_LOSE } from '../src/data/text';
import { hasNeed } from '../src/sim/homes';
import { Town } from '../src/sim/town';
import { comfortLost, lossOf } from '../src/ui/losses';

const row = (x: number, y: number, count: number) =>
  Array.from({ length: count }, (_, i) => y * ARRETIUM.size + x + i);
const tile = (x: number, y: number) => y * ARRETIUM.size + x;

/** A street with a well and a food shop near the gate, and homes on both sides of tile 13. */
function streetTown() {
  const t = new Town(ARRETIUM);
  t.pave(row(3, 24, 20));
  t.place('food', 9, 23);
  t.place('well', 9, 25);
  t.addBeat(row(8, 24, 12));
  const homes = [10, 15, 18].map((x) => t.place('plot', x, 25)!);
  for (const home of homes) Object.assign(home, { live: true, floors: 1 });
  for (const b of t.state.blds) b.site = 0;
  t.rebuild();
  return { t, homes };
}

test('a cut street stops the round for all, and the well only for those behind the cut', () => {
  const { t, homes } = streetTown();
  const before = JSON.stringify(t.state);
  const loss = lossOf(t, tile(13, 24))!;
  expect(loss.homes.sort()).toEqual(homes.map((home) => home.id).sort());
  expect(loss.services[0]).toBe('food');
  expect(loss.places).toEqual([]);
  // It was only a look.
  expect(JSON.stringify(t.state)).toBe(before);
});

test('the last tile of a street is no loss, and a building that goes takes its service along', () => {
  const { t, homes } = streetTown();
  expect(lossOf(t, tile(22, 24))).toEqual({ homes: [], services: [], places: [] });
  const well = lossOf(t, tile(9, 25))!;
  expect(well.services).toEqual(['water']);
  expect(well.homes).toContain(homes[0].id);
  // The street at the gate was there from the start, and nobody can take it away.
  expect(lossOf(t, tile(1, 24))).toBeNull();
});

test('places behind the cut lose their way to the gate', () => {
  const { t } = streetTown();
  const store = t.place('store', 19, 21)!;
  store.site = 0;
  expect(lossOf(t, tile(17, 24))!.places).toEqual([store.id]);
});

// ---------- something new ----------
/** Decent homes in a quiet side street of free play, between a store and the free end of the street. */
function quietStreet() {
  const t = new Town(VALLEY, 'freePlay');
  const at = (x: number, y: number) => y * VALLEY.size + x;
  t.state.money = 100000;
  t.pave(Array.from({ length: 27 }, (_, i) => at(3 + i, 24)));
  const homes = [9, 11, 13, 15].map((x) => t.place('plot', x, 25)!);
  for (const home of homes) Object.assign(home, { live: true, floors: 3, q: 2 });
  const store = t.place('store', 18, 25)!;
  for (const b of t.state.blds) b.site = 0;
  t.rebuild();
  return { t, at, homes, store };
}

test('a workshop near homes says what it takes from them, before it is paid, and only from two homes on', () => {
  const { t, homes } = quietStreet();
  const before = JSON.stringify(t.state);
  const smoke = comfortLost(t, (copy) => copy.place('kiln', 12, 22));
  expect(smoke?.what).toBe('air');
  expect(smoke!.homes.length).toBeGreaterThanOrEqual(2);
  for (const id of smoke!.homes) expect(homes.map((home) => home.id)).toContain(id);
  expect(JSON.stringify(t.state)).toBe(before);
  // Far away nobody hears or smells it, and where nothing can stand there is nothing to say.
  expect(comfortLost(t, (copy) => copy.place('well', 26, 25))).toBeUndefined();
  expect(comfortLost(t, (copy) => copy.place('kiln', 9, 25))).toBeUndefined();
  // Plain homes do not ask for clean air.
  for (const home of homes) home.q = 1;
  t.rebuild();
  expect(comfortLost(t, (copy) => copy.place('kiln', 12, 22))).toBeUndefined();
});

test('the note about a price is the truth: the same homes lose it when the thing stands there', () => {
  for (const kind of ['kiln', 'store', 'weaver', 'claypit'] as const)
    for (let x = 5; x < 28; x++) {
      const { t, homes } = quietStreet();
      const had = homes.filter((home) => hasNeed(t, home, 'quiet') && hasNeed(t, home, 'air'));
      const lost = comfortLost(t, (copy) => copy.place(kind, x, 22));
      const b = t.place(kind, x, 22);
      if (!b) {
        expect(lost).toBeUndefined();
        continue;
      }
      b.site = 0;
      t.rebuild();
      for (const id of lost?.homes ?? [])
        expect(hasNeed(t, t.bld(id)!, lost!.what), `${kind} ${x}`).toBe(false);
      const now = had.filter((home) => !hasNeed(t, home, 'quiet') || !hasNeed(t, home, 'air'));
      if (!lost) expect(now.length, `${kind} ${x}`).toBeLessThan(3);
    }
});

test('a street that brings the carts past the doors says so', () => {
  const t = new Town(VALLEY, 'freePlay');
  const at = (x: number, y: number) => y * VALLEY.size + x;
  const line = (from: number, to: number, tile: (n: number) => number) =>
    Array.from({ length: to - from + 1 }, (_, i) => tile(from + i));
  t.state.money = 100000;
  // The homes stand on a street that ends before the store. The carts of the store go round behind them.
  t.pave([...line(3, 15, (x) => at(x, 24)), ...line(18, 24, (x) => at(x, 24))]);
  t.pave([
    ...line(20, 23, (y) => at(5, y)),
    ...line(6, 23, (x) => at(x, 20)),
    ...line(20, 23, (y) => at(24, y)),
  ]);
  const homes = [8, 10, 12].map((x) => t.place('plot', x, 25)!);
  for (const home of homes) Object.assign(home, { live: true, floors: 3, q: 2 });
  expect(t.place('store', 20, 25)).toBeTruthy();
  for (const b of t.state.blds) b.site = 0;
  t.rebuild();
  const quiet = () => homes.filter((home) => hasNeed(t, home, 'quiet')).length;
  expect(quiet()).toBe(3);
  const gap = [at(16, 24), at(17, 24)];
  expect(comfortLost(t, (copy) => copy.pave(gap))).toEqual({
    what: 'quiet',
    homes: homes.map(({ id }) => id),
  });
  // One tile more to the same dead end brings nobody.
  expect(comfortLost(t, (copy) => copy.pave([gap[0]]))).toBeUndefined();
  t.pave(gap);
  expect(quiet()).toBe(0);
});

test('each of these notes has at most eight words', () => {
  for (const says of Object.values(HOMES_LOSE)) expect(says(12).split(' ').length).toBeLessThanOrEqual(8);
});
