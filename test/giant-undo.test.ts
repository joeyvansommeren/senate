// Who takes back that a giant began has the small work as it was, with all that happened in the meantime.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { RACES } from '../src/data/circus';
import { sizeOf } from '../src/data/footprint';
import { GAMES } from '../src/data/greatWorks';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { giantSpot } from '../src/sim/giants';
import { stockOf } from '../src/sim/goods';
import { greatStages } from '../src/sim/greatWorks';
import { tileAt, tilesIn, tilesOf, xyOf } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { newBuilding, type Town } from '../src/sim/town';
import { giantTown } from './giant-town';
import { build } from './great-town';
import { compareFuture } from './law';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });

for (const small of ['circus', 'amphitheatre'] as const)
  test(`the day of the ${small} comes in the first stage of its giant, and Undo leaves a town that opens`, () => {
    const { t, b, near } = giantTown(small);
    const day = small === 'circus' ? RACES : GAMES;
    const shop = build(t, 'goods', near);
    const open = () => {
      shop.staffed = true;
      shop.stock.pottery = 400;
      for (const one of t.state.blds) if (one.kind === 'granary') one.stock.grain = 600;
      for (const home of t.state.blds)
        if (home.kind === 'plot') Object.assign(home, { floors: 3, q: 2, bad: 0, hungry: 0 });
    };
    while (today(t).month !== day.month || t.state.tick % MONTH !== day.start - 10) {
      open();
      t.step();
    }
    open();
    expect(t.grow(b.id)).toBe('');
    for (let i = 0; i < 40; i++) t.step();
    const last = (b.races ?? b.games)!.last!;
    expect(last.sales).toBeGreaterThan(0);
    const memories = () => t.state.blds.map(({ id, raceUntil }) => [id, raceUntil]);
    const [homes, pots, spent] = [memories(), stockOf(t, 'pottery'), b.work!.paid ?? 0];
    expect(spent).toBe(0);
    const coins = t.state.money;
    t.undo();
    expect(b.kind).toBe(small);
    expect((b.races ?? b.games)!.last).toEqual(last);
    expect([memories(), stockOf(t, 'pottery'), t.state.money]).toEqual([homes, pots, coins]);
    expect(loadTown(saveTown(t)).town).toBeTruthy();
    expect(compareFuture(t, 2 * MONTH)?.wrong).toBeUndefined();
  }, 60000);

/** The first stage in one go. */
function endFirstStage(t: Town, id: number) {
  const b = t.bld(id)!;
  while (!b.work!.done) {
    const { goods } = greatStages(b)[0];
    Object.assign(b.work!.got, goods);
    if (b.work!.master) b.work!.master = { here: true } as never;
    for (const one of t.state.blds) if (one.kind === 'granary') one.stock.grain = 600;
    for (const home of t.state.blds)
      if (home.kind === 'plot') Object.assign(home, { floors: 3, q: 2, bad: 0, hungry: 0 });
    t.step();
  }
}
test('what stood on the new ground belongs to the past once the first stage is ready, and the button says so', () => {
  for (const small of ['circus', 'amphitheatre'] as const) {
    const { t, b } = giantTown(small);
    const spot = giantSpot(b);
    const all = new Set(tilesIn(t, spot.x, spot.y, sizeOf(spot)));
    const own = new Set(tilesOf(t, b));
    const free = [...all].filter((tile) => !own.has(tile) && !t.state.roads[tile]);
    // A house and a street on the new ground, both taken away again.
    const plot = free
      .map((tile) => xyOf(t, tile))
      .find(([x, y]) => tilesIn(t, x, y, BUILDINGS.plot.size).every((tile) => free.includes(tile)))!;
    const home = newBuilding(t.state.next++, 'plot', ...plot);
    t.state.blds.push(home);
    const street = free.find((tile) => !tilesOf(t, home).includes(tile))!;
    t.state.roads[street] = 1;
    t.rebuild(true);
    expect(t.remove(street)).toBe(true);
    expect(t.remove(tileAt(t, home.x, home.y))).toBe(true);
    expect(t.grow(b.id)).toBe('');
    expect(t.canUndo).toBe(true);
    // Something else, far away, that he may still take back later.
    const [store] = t.listOf('store', ['store']);
    t.setOrder(store.id, 'wool', { kind: 'takes', loads: 1 });
    endFirstStage(t, b.id);
    expect(t.undoEnds).toBe(b.kind);
    expect(store.orders?.wool).toBeDefined();
    for (let i = 0; i < 99 && t.canUndo; i++) t.undo();
    expect(t.canUndo as boolean).toBe(false);
    expect(store.orders?.wool).toBeUndefined();
    expect(b.work!.done).toBe(1);
    expect(t.bld(home.id)).toBeUndefined();
    for (const tile of all) expect([t.buildingAt[tile], t.state.roads[tile]]).toEqual([b.id, 0]);
    expect(loadTown(saveTown(t)).town).toBeTruthy();
    // The next thing that he does can be taken back, and then the button says it again.
    t.pause(b.id, true);
    expect(t.canUndo as boolean).toBe(true);
  }
}, 60000);
test('a late Undo gives the coins that its button says, and the small work stands there again', () => {
  for (const small of ['circus', 'amphitheatre'] as const) {
    const { t, b } = giantTown(small);
    expect(t.grow(b.id)).toBe('');
    // The goods do not come, so the first stage takes longer than the time in which an Undo gives all back.
    for (let i = 0; i < 4 * MONTH; i++) {
      for (const one of t.state.blds) if (one.kind === 'granary') one.stock.grain = 600;
      t.step();
      if (t.state.money < 2000) t.state.money = 2000;
    }
    expect(b.work!.done).toBe(0);
    const paid = b.work!.paid ?? 0;
    expect(paid).toBeGreaterThan(0);
    // As for every stage of a great work: what was paid stays with those who worked.
    const gives = t.undoGives;
    expect(gives).toBe(0);
    const coins = t.state.money;
    expect(t.undo()).toBe(true);
    expect(t.state.money - coins).toBe(gives!);
    expect(b.kind).toBe(small);
    expect(loadTown(saveTown(t)).town).toBeTruthy();
  }
}, 60000);

for (const small of ['amphitheatre', 'circus'] as const)
  test(`who pulls down a growing ${small} giant and takes that back never gets a plot inside it`, () => {
    const { t, b } = giantTown(small);
    const spot = giantSpot(b);
    const all = new Set(tilesIn(t, spot.x, spot.y, sizeOf(spot)));
    const own = new Set(tilesOf(t, b));
    const free = [...all].filter((tile) => !own.has(tile) && !t.state.roads[tile]);
    const plot = free
      .map((tile) => xyOf(t, tile))
      .find(([x, y]) => tilesIn(t, x, y, BUILDINGS.plot.size).every((tile) => free.includes(tile)))!;
    const home = newBuilding(t.state.next++, 'plot', ...plot);
    t.state.blds.push(home);
    const street = free.find((tile) => !tilesOf(t, home).includes(tile))!;
    t.state.roads[street] = 1;
    t.rebuild(true);
    expect(t.remove(street)).toBe(true);
    expect(t.remove(tileAt(t, home.x, home.y))).toBe(true);
    expect(t.grow(b.id)).toBe('');
    expect(t.remove(tileAt(t, b.x, b.y))).toBe(true);
    expect(t.undo()).toBe(true);
    const giant = t.bld(b.id)!;
    endFirstStage(t, giant.id);
    expect(t.undoEnds).toBe(giant.kind);
    for (let i = 0; i < 99 && t.canUndo; i++) t.undo();
    expect(t.bld(home.id)).toBeUndefined();
    for (const tile of all) expect([t.buildingAt[tile], t.state.roads[tile]]).toEqual([giant.id, 0]);
    const again = loadTown(saveTown(t)).town!;
    expect(again).toBeTruthy();
    for (const tile of all) expect([again.buildingAt[tile], again.state.roads[tile]]).toEqual([giant.id, 0]);
  }, 60000);
