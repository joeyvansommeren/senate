// Iron from the land: where the ore lies, what a furnace burns, how a tunnel grows old, and the red brook below it.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { LOAD } from '../src/data/goods';
import { IRON, ORE_PLACES } from '../src/data/iron';
import { COMUM, FREE_MAPS, RIVER_MOUTH } from '../src/data/maps';
import { BUILDABLE, TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { canPave, gapTo, placeProblem, tilesIn } from '../src/sim/ground';
import {
  doIronAct,
  ironAsks,
  isRedSpring,
  landingsBelowIron,
  lostBelow,
  oreAt,
  oreLeft,
  orePlaces,
  redPlace,
  rockTiles,
} from '../src/sim/ironworks';
import { fishGrounds } from '../src/sim/landing';
import { loadTown, saveTown } from '../src/sim/save';
import { jobsOf } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import type { Bld, MapDef } from '../src/sim/types';

function begin(map: MapDef): Town {
  const t = new Town(map, 'freePlay');
  t.state.freePlay!.card = -1;
  t.state.money = 1e5;
  return t;
}
/** The first place beside this ore. */
function works(t: Town, id: string): Bld {
  const place = orePlaces(t).find((one) => one.id === id)!;
  for (let far = 0; far <= 12; far++)
    for (let y = place.y - far; y <= place.y + place.size + far; y++)
      for (let x = place.x - far; x <= place.x + place.size + far; x++) {
        const why = placeProblem(t, 'ironworks', x, y);
        if (why && why !== 'street') continue;
        const gap = why ? gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS.ironworks.size))) : [];
        if (!gap) continue;
        t.pave(gap);
        const b = t.place('ironworks', x, y);
        if (!b) continue;
        b.site = 0;
        t.rebuild();
        return b;
      }
  throw new Error(`no place at ${id}`);
}
/** Wood lies there, everybody works, and somebody takes the bars away. Gives the units of iron and of wood. */
function burn(t: Town, b: Bld, months: number) {
  let iron = 0;
  let wood = 0;
  b.stock.wood = 60;
  for (let i = 0; i < months * MONTH; i++) {
    b.staffed = jobsOf(t, b) > 0;
    t.state.money = 1e5;
    wood += 60 - (b.stock.wood ?? 0);
    b.stock.wood = 60;
    t.step();
    iron += b.stock.iron ?? 0;
    b.stock.iron = 0;
  }
  return { iron, wood: wood + 60 - (b.stock.wood ?? 0) };
}

test('ore lies on level ground on two maps, and nobody builds on the black rock', () => {
  for (const [key, places] of Object.entries(ORE_PLACES)) {
    const map = FREE_MAPS.find((one) => one.key === key)!;
    const t = begin(map);
    for (const place of places) {
      const tiles = tilesIn(t, place.x, place.y, place.size);
      if (place.kind === 'beach') {
        expect(tiles.filter((tile) => map.terrain[tile] === TERRAIN.sand).length).toBeGreaterThan(8);
        continue;
      }
      expect(new Set(tiles.map((tile) => map.height[tile])).size).toBe(1);
      for (const tile of tiles) {
        expect(BUILDABLE).toContain(map.terrain[tile]);
        expect(rockTiles(t).get(tile)).toBe(place);
        expect(canPave(t, tile)).toBe(false);
      }
      expect(placeProblem(t, 'well', place.x + 1, place.y + 1)).toBe('oreRock');
    }
  }
  const [none] = FREE_MAPS;
  expect(orePlaces(begin(none))).toEqual([]);
  expect(begin(none).state.freePlay!.iron).toBeUndefined();
  expect(placeProblem(begin(none), 'ironworks', 20, 20)).toBe('closed');
});

test('a beach feeds one furnace: three loads a year and six of wood, for ever', () => {
  const t = begin(RIVER_MOUTH);
  const b = works(t, 'beach');
  expect(jobsOf(t, b)).toBe(4);
  expect(t.rules.goods).toContain('iron');
  const [place] = orePlaces(t);
  burn(t, b, 12);
  const { iron, wood } = burn(t, b, 48);
  expect(iron / 4).toBeGreaterThan(2.7 * LOAD);
  expect(iron / 4).toBeLessThanOrEqual(3 * LOAD);
  expect(wood).toBeCloseTo(iron * IRON.wood, -1);
  expect(oreLeft(t, place)).toBeLessThanOrEqual(place.units);
});

test('a hill feeds two furnaces until it is gone, and then it pays nobody', () => {
  const t = begin(COMUM);
  const b = works(t, 'hill');
  expect(jobsOf(t, b)).toBe(8);
  const year = burn(t, b, 12);
  expect(year.iron).toBeGreaterThan(5.5 * LOAD);
  expect(year.iron).toBeLessThanOrEqual(6 * LOAD);
  burn(t, b, 40);
  const [hill] = orePlaces(t);
  expect(oreLeft(t, hill)).toBe(0);
  expect(jobsOf(t, b)).toBe(0);
  expect(ironAsks(t, b)).toEqual([]);
  // One place feeds one yard.
  expect(placeProblem(t, 'ironworks', b.x + 4, b.y)).not.toBeUndefined();
}, 30000);

test('a tunnel wants props, gets water, asks for a drain, goes deeper once and can be closed', () => {
  const t = begin(COMUM);
  const b = works(t, 'tunnel');
  const tunnel = orePlaces(t)[1];
  const { iron, wood } = burn(t, b, 12);
  expect(wood).toBeCloseTo(iron * (IRON.wood + IRON.props), -1);
  expect(redPlace(t)).toBe(tunnel);
  expect(isRedSpring(t, tunnel.spoils!)).toBe(true);
  const work = t.state.freePlay!.iron!.places.tunnel;
  work.taken = IRON.water.at;
  expect(ironAsks(t, b)).toEqual(['drain']);
  const wet = burn(t, b, 12).iron;
  expect(wet).toBeLessThan(iron * 0.85);
  const { money } = t.state;
  // On Calm January forgives the costs of the year, and these belong to them: see forgiveMonth().
  const upkeep = () => t.state.coins!.upkeep!.at(-1)!;
  const before = upkeep();
  expect(doIronAct(t, b.id, 'drain')).toBe(true);
  expect(t.state.money).toBe(money - IRON.water.coins);
  expect(upkeep()).toBe(before - IRON.water.coins);
  expect(doIronAct(t, b.id, 'drain')).toBe(false);
  expect(burn(t, b, 12).iron).toBeGreaterThan(wet * 1.15);
  work.taken = tunnel.units;
  expect(ironAsks(t, b)).toEqual(['deeper', 'close']);
  expect(jobsOf(t, b)).toBe(0);
  const shallow = upkeep();
  expect(doIronAct(t, b.id, 'deeper')).toBe(true);
  expect(upkeep()).toBe(shallow - IRON.deeper.coins);
  expect(oreLeft(t, tunnel)).toBe(IRON.deeper.units);
  work.taken += IRON.deeper.units;
  expect(ironAsks(t, b)).toEqual(['close']);
  doIronAct(t, b.id, 'close');
  expect(ironAsks(t, b)).toEqual([]);
  // The brook stays red for eight years.
  expect(redPlace(t)).toBe(tunnel);
  t.state.tick += (IRON.red.closed + 1) * MONTH;
  expect(redPlace(t)).toBeUndefined();
});

test('red and brown water never add up, and only the ground at the mouth feels them', () => {
  const t = begin(COMUM);
  const tunnel = orePlaces(t)[1];
  const grounds = fishGrounds(t);
  expect(grounds.every(({ tiles }) => lostBelow(t, tiles) === 0)).toBe(true);
  t.state.freePlay!.iron!.places.tunnel = { taken: 20, last: 0 };
  const lost = grounds.map(({ tiles }) => lostBelow(t, tiles));
  expect(lost).toContain(IRON.fish);
  expect(lost).toContain(0);
  t.state.freePlay!.gold!.last = 0;
  expect(Math.max(...grounds.map(({ tiles }) => lostBelow(t, tiles)))).toBe(0.5);
  expect(landingsBelowIron(t, tunnel)).toEqual([]);
});

test('storms fill the beach in winter, never above six loads', () => {
  const t = begin(RIVER_MOUTH);
  const [beach] = orePlaces(t);
  const start = oreLeft(t, beach);
  while (today(t).month !== 5) t.step();
  const spring = oreLeft(t, beach);
  expect(spring).toBeGreaterThanOrEqual(start);
  for (let i = 0; i < 36 * MONTH; i++) t.step();
  expect(oreLeft(t, beach)).toBe(beach.units);
});

test('a town with a mine opens again, one from before it has no ore, and a strange book is refused', () => {
  const t = begin(COMUM);
  burn(t, works(t, 'tunnel'), 5);
  const text = saveTown(t);
  const { town } = loadTown(text);
  expect(town && saveTown(town)).toBe(text);
  const change = (edit: (save: { state: Town['state'] }) => void) => {
    const save = JSON.parse(text);
    edit(save);
    return loadTown(JSON.stringify(save)).town;
  };
  expect(
    change(({ state }) => {
      state.freePlay!.iron!.places.tunnel.taken = 5000;
    }),
  ).toBeNull();
  expect(
    change(({ state }) => {
      delete state.freePlay!.iron;
    }),
  ).toBeNull();
  const old = begin(COMUM);
  delete old.state.freePlay!.iron;
  const again = loadTown(saveTown(old)).town!;
  expect(oreAt(again, 45 * COMUM.size + 88)).toBeUndefined();
  expect(rockTiles(again).size).toBe(0);
});
