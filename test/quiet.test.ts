// A street without carts: who sends carts past homes, what helps, and that the game names this reason and not another one.
import { expect, test } from 'bun:test';
import { CARTS_WARNING } from '../src/data/freePlay';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { isBuiltOver, isField, soilOf } from '../src/sim/fieldLand';
import { sowFields } from '../src/sim/fields';
import { tilesIn } from '../src/sim/ground';
import { hasNeed, missingNeeds } from '../src/sim/homes';
import { usualPartner } from '../src/sim/places';
import { buildQuietStreet, missOnlyQuiet, remedyFor, sendersPast } from '../src/sim/quiet';
import { burnDown } from '../src/sim/ruins';
import { wall } from '../src/sim/story';
import { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { lackingGoods, stagesOf, startStage } from '../src/sim/works';
import { MAIN, put, run, SMALL, SOUTH, valley } from './small-valley';
import { during } from './switches';
import { elbow } from './towns';

/** Homes on both sides of the main street, between a store at the gate and what stands at the far end. */
function noisyTown() {
  const t = valley('freePlay');
  // A town from before the gardens: here only the carts matter.
  t.state.freePlay!.pleasant = undefined;
  const store = put(t, 'store', 8, 21);
  const homes = Array.from({ length: 6 }, (_, i) => put(t, 'plot', 12 + 2 * i, MAIN - 2));
  const weaver = put(t, 'weaver', 27, 21);
  for (const home of homes) Object.assign(home, { live: true, floors: 1 });
  for (const b of t.state.blds) b.site = 0;
  t.rebuild();
  return { t, store, homes, weaver };
}
const isQuiet = (t: Town, homes: Bld[]) => homes.every((home) => hasNeed(t, home, 'quiet'));

test('the plan of the carts knows whose carts pass which homes', () => {
  const { t, homes, weaver } = noisyTown();
  const all = sendersPast(t);
  const mine = all.find(({ id }) => id === weaver.id)!;
  expect(mine.homes.sort()).toEqual(homes.map(({ id }) => id).sort());
  // The store and the gate lie on the other side.
  expect(all.some(({ id }) => t.bld(id)!.kind === 'store')).toBe(false);
  expect(isQuiet(t, homes)).toBe(false);
});

function detour() {
  const t = valley('freePlay');
  // The street to the homes goes around three sides of a field. The cart could cut across.
  t.pave(elbow(t, 10, MAIN, 10, 6));
  t.pave(elbow(t, 10, 6, 22, 6));
  t.pave(elbow(t, 22, 6, 22, 12));
  put(t, 'store', 8, 21);
  const homes = [12, 15, 18].map((x) => put(t, 'plot', x, 4));
  // It stands at the end of the street, and touches nothing else.
  const weaver = put(t, 'weaver', 21, 13);
  for (const home of homes) Object.assign(home, { live: true, floors: 1 });
  for (const b of t.state.blds) b.site = 0;
  t.rebuild();
  return { t, weaver };
}

test('a store that opens before the click changes the proposed street, without charging for the old one', () => {
  const { t, weaver } = detour();
  t.state.freePlay!.card = -1;
  const next = put(t, 'store', 11, 7);
  const old = remedyFor(t, weaver.id);
  if (old?.what !== 'street') throw new Error('No street before the store opens');
  const revision = t.revision;
  for (let n = 0; next.site && n < 2000; n++) t.step();
  expect(next.site).toBe(0);
  expect(t.revision).toBe(revision);
  const fresh = remedyFor(t, weaver.id);
  if (fresh?.what !== 'street') throw new Error('No street after the store opens');
  expect(fresh.coins).toBeLessThan(old.coins);
  const money = t.state.money;
  expect(buildQuietStreet(t, weaver.id, old.tiles)).toBe(false);
  expect(t.state.money).toBe(money);
  expect(buildQuietStreet(t, weaver.id, fresh.tiles)).toBe(true);
  expect(t.state.money).toBe(money - fresh.coins);
  expect(sendersPast(t).some(({ id }) => id === weaver.id)).toBe(false);
});

test('a detour that lies there already gets a shorter street, and then the homes are quiet', () => {
  const { t, weaver } = detour();
  expect(sendersPast(t).map(({ id }) => id)).toContain(weaver.id);
  const before = JSON.stringify(t.state);
  const remedy = remedyFor(t, weaver.id)!;
  // It was only a question.
  expect(JSON.stringify(t.state)).toBe(before);
  expect(remedy).toMatchObject({ what: 'street', left: 0 });
  if (remedy.what !== 'street') return;
  expect(remedy.coins).toBe(2 * remedy.tiles.length);
  t.pave(remedy.tiles);
  expect(sendersPast(t).some(({ id }) => id === weaver.id)).toBe(false);
  // One step back, and all is as it was.
  t.undo();
  expect(sendersPast(t).some(({ id }) => id === weaver.id)).toBe(true);
});

test('a street for carts goes round the fields, and through them when there is no other way', () => {
  const { t, weaver } = detour();
  const free = remedyFor(t, weaver.id);
  if (free?.what !== 'street') throw new Error('No street');
  // One tile of crops on its way: there is a way round it.
  const { fields } = t.state.freePlay!;
  const crop = { crop: 'wheat', farm: 0, grown: 0, made: 0 } as const;
  const middle = free.tiles[Math.floor(free.tiles.length / 2)];
  fields![middle] = { ...crop };
  t.rebuild();
  const round = remedyFor(t, weaver.id);
  if (round?.what === 'street') expect(round.tiles).not.toContain(middle);
  // Crops on all land: now it crosses them, and Undo brings them back.
  for (const tile of t.map.terrain.keys())
    if (soilOf(t, tile) && !isBuiltOver(t, tile)) fields![tile] = { ...crop };
  t.rebuild();
  const through = remedyFor(t, weaver.id);
  if (through?.what !== 'street') throw new Error('No street through the fields');
  expect(buildQuietStreet(t, weaver.id, through.tiles)).toBe(true);
  expect(through.tiles.some((tile) => isField(t, tile))).toBe(false);
  t.undo();
  expect(through.tiles.every((tile) => isField(t, tile))).toBe(true);
});

test('a new store that sends its own carts past the same homes is no answer', () => {
  const { t, homes, weaver } = noisyTown();
  // Homes on the other side too, so that no street fits behind them that is shorter.
  for (let x = 14; x < 24; x += 2) homes.push(put(t, 'plot', x, MAIN + 1));
  for (const home of homes) Object.assign(home, { live: true, floors: 1, site: 0 });
  t.rebuild();
  const remedy = remedyFor(t, weaver.id);
  // It would stand beside the weaver, and its cart goes to the gate.
  expect(remedy).toBeUndefined();
  expect(isQuiet(t, homes)).toBe(false);
});

for (const fields of [true, false])
  test(`a granary on their side of the ford keeps the beans of a ${fields ? 'farmhouse' : 'bean field'} away from the homes there`, () =>
    during({ fields }, () => {
      const terrain = SMALL.terrain.slice();
      // A granary cannot stand on fields.
      for (let y = 36; y < 41; y++)
        terrain.fill(TERRAIN.grass, y * SMALL.size + SOUTH + 1, y * SMALL.size + SOUTH + 6);
      const t = new Town({ ...SMALL, terrain }, 'freePlay');
      t.state.money = 100000;
      t.pave(elbow(t, 3, MAIN, 40, MAIN));
      t.pave(elbow(t, SOUTH, MAIN, SOUTH, 42));
      put(t, 'granary', 11, 21);
      const beans = fields ? t.place('farmhouse', SOUTH + 1, 33)! : put(t, 'beans', SOUTH + 1, 33);
      if (fields) sowFields(t, 'beans', tilesIn(t, SOUTH + 4, 33, 3));
      // Every way to the granary goes over the ford, between these two homes.
      const homes = [SOUTH - 2, SOUTH + 1].map((x) => put(t, 'plot', x, 27));
      for (const home of homes) Object.assign(home, { live: true, floors: 1 });
      for (const b of t.state.blds) b.site = 0;
      t.rebuild();
      expect(isQuiet(t, homes)).toBe(false);
      const remedy = remedyFor(t, beans.id)!;
      expect(remedy).toMatchObject({ what: 'keeper', kind: 'granary', left: 0 });
      if (remedy.what !== 'keeper') return;
      put(t, 'granary', remedy.tile % t.map.size, Math.floor(remedy.tile / t.map.size)).site = 0;
      t.rebuild();
      expect(isQuiet(t, homes)).toBe(true);
    }));

test('carts bring the goods of a great work, and the street stays quiet', () => {
  const { t, store } = noisyTown();
  const conduit = t.state.blds.find((b) => b.kind === 'conduit')!;
  t.pave(elbow(t, 33, MAIN, 33, 19));
  t.state.money = 5000;
  const before = [...t.busy];
  conduit.work!.done = stagesOf(t, conduit).findIndex(({ goods }) => Object.keys(goods).length > 0);
  t.rebuild();
  expect(startStage(t, conduit.id)).toBe('');
  expect(lackingGoods(conduit).length).toBeGreaterThan(0);
  for (const [good, units] of lackingGoods(conduit)) store.stock[good] = units;
  for (let i = 0; i < 3 * MONTH && lackingGoods(conduit).length; i++) {
    t.step();
    expect(t.carts.has(conduit.id)).toBe(false);
    if (i % 100 === 0) expect([...t.busy]).toEqual(before);
  }
  expect(lackingGoods(conduit)).toEqual([]);
  expect(conduit.work!.running).toBe(true);
});

test('a store that burns gives a great work another store, and still no loud street', () => {
  const { t, store } = noisyTown();
  const conduit = t.state.blds.find((b) => b.kind === 'conduit')!;
  t.pave(elbow(t, 33, MAIN, 33, 19));
  t.state.money = 5000;
  const spare = put(t, 'store', 36, MAIN + 1);
  spare.site = 0;
  conduit.work!.done = stagesOf(t, conduit).findIndex(({ goods }) => Object.keys(goods).length > 0);
  t.rebuild();
  expect(startStage(t, conduit.id)).toBe('');
  // The work has asked for its store, as it does when a cart leaves.
  const first = usualPartner(t, conduit)!.place;
  burnDown(t, first);
  expect(first === store || first === spare).toBe(true);
  expect(usualPartner(t, conduit)?.place).toBe(first === store ? spare : store);
  expect(t.carts.has(conduit.id)).toBe(false);
  expect([...t.busy]).toEqual([...new Town(t.map, structuredClone(t.state)).busy]);
});

/** Decent homes with everything but what these carts take away. */
function decent(t: Town, homes: Bld[]) {
  const water = put(t, 'well', 40, 19);
  Object.assign(water, { kind: 'fountain', site: 0 });
  t.rebuild();
  for (const home of homes)
    Object.assign(home, {
      q: 2,
      got: { food: 9, bread: 9, goods: 9, yard: 9, watch: 9 },
      meals: ['bread', 'fish', 'bread'],
      at: { water: water.id, shrine: 1, baths: 1 },
    });
}

test('after a fire a market hall still has both its streets, and none from a building that is gone', () => {
  for (const burnt of ['kiln', 'granary', 'marketHall'] as const) {
    const t = valley('freePlay');
    // Its food comes from one side, and its pottery from the store on the other.
    const hall = put(t, 'marketHall', 25, MAIN + 1);
    const all = {
      marketHall: hall,
      granary: put(t, 'granary', 34, MAIN + 1),
      kiln: put(t, 'kiln', 11, MAIN + 1),
      store: put(t, 'store', 8, MAIN + 1),
    };
    for (const b of t.state.blds) b.site = 0;
    hall.work = { ...hall.work!, done: 1 };
    t.rebuild();
    const between = MAIN * t.map.size + 32;
    expect(t.busy[between]).toBe(1);
    burnDown(t, all[burnt]);
    expect(t.busy[between], burnt).toBe(burnt === 'kiln' ? 1 : 0);
    expect([...t.busy], burnt).toEqual([...new Town(t.map, structuredClone(t.state)).busy]);
  }
});

test('cloth is not the reason while carts pass the door: the shop keeps it until the street is quiet', () => {
  const { t, homes } = noisyTown();
  decent(t, homes);
  const [home] = homes;
  expect(missingNeeds(t, home, 3)).toEqual(['quiet', 'cloth']);
  expect(missOnlyQuiet(t)).toHaveLength(homes.length);
  t.busy.fill(0);
  expect(missingNeeds(t, home, 3)).toEqual(['cloth']);
  expect(missOnlyQuiet(t)).toHaveLength(0);
});

test('the sign writer says it once, when ten good homes miss only that', () => {
  const { t, homes } = noisyTown();
  const more = Array.from({ length: CARTS_WARNING - homes.length }, (_, i) =>
    put(t, 'plot', 14 + 2 * i, MAIN + 1),
  );
  for (const home of more) Object.assign(home, { live: true, floors: 1 });
  t.rebuild();
  const all = [...homes, ...more];
  const said = () =>
    [...wall(t), ...t.state.freePlay!.queue].filter(({ key }) => key.startsWith('carts')).length;
  const month = () => {
    decentAgain(t, all);
    run(t, 840 - (t.state.tick % 840) + 1);
  };
  decent(t, all);
  all[0].got.bread = 0;
  month();
  expect(said()).toBe(1);
  month();
  expect(said()).toBe(1);
});
/** Nobody serves these homes, so they are given what they need each month. */
function decentAgain(t: Town, homes: Bld[]) {
  const water = t.state.blds.find((b) => b.kind === 'fountain')!;
  for (const home of homes) {
    Object.assign(home, { q: 2, live: true, floors: 1, hungry: 0, meals: ['bread', 'fish', 'bread'] });
    Object.assign(home, { pantry: { bread: 9, fish: 9 }, at: { water: water.id, shrine: 1, baths: 1 } });
    Object.assign(home.got, { food: 9, bread: 9, goods: 9, watch: 9 });
  }
}
