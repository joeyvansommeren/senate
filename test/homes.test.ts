import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { FOOD_IN_BAGS, HUNGER, SETTLE_MONTHS } from '../src/data/homes';
import { DRY_WELL_FLOORS } from '../src/data/rules';
import { MONTH } from '../src/data/year';
import { loadOf } from '../src/sim/errands';
import { tileAt } from '../src/sim/ground';
import { missingNeeds, waitsForFood } from '../src/sim/homes';
import { streetLevel } from '../src/sim/streets';
import type { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { familyOf, finishSites, MAIN, put, run, runMonths, runTo, SOUTH, valley } from './small-valley';

/** A home beside a well, with a family. */
function oneHome(q: number, floors = 1) {
  const t = valley();
  const home = put(t, 'plot', 20, 21);
  put(t, 'well', 22, 21);
  finishSites(t);
  Object.assign(home, { live: true, floors, q });
  t.rebuild();
  return { t, home };
}
const live = (t: Town, home: Bld, months: number, got: Partial<Bld['got']>) => {
  for (let i = 0; i < months; i++) {
    Object.assign(home.got, got);
    runMonths(t, 1);
  }
};

test('hunger lowers a home after 2 months and a bare family leaves after 3', () => {
  const { t, home } = oneHome(1);
  familyOf(t).stock.grain = 0;
  t.setPolicy({ buyBelow: 0 });
  runMonths(t, HUNGER.decline - 1);
  expect(home.q).toBe(1);
  runMonths(t, 1);
  expect(home.q).toBe(0);
  runMonths(t, HUNGER.leave - 1);
  expect(home.live).toBe(true);
  runMonths(t, 1);
  expect(home.live).toBe(false);
  expect(home.floors).toBe(0);
});

test('nobody moves to a hungry town, and a new family has food in its bags', () => {
  const { t, home } = oneHome(1);
  const plot = put(t, 'plot', 16, 21);
  t.setPolicy({ buyBelow: 0 });
  const grain = familyOf(t).stock.grain;
  familyOf(t).stock.grain = 0;
  live(t, home, 1, { food: 3 });
  expect(plot.live).toBe(false);
  familyOf(t).stock.grain = grain;
  live(t, home, 1, { food: 3 });
  expect(plot.live).toBe(true);
  live(t, home, FOOD_IN_BAGS + HUNGER.leave - 2, { food: 3 });
  expect(plot.live).toBe(true);
});

test('Decent needs bread, Plain does not', () => {
  const { t, home } = oneHome(1);
  home.got.food = 3;
  expect(missingNeeds(t, home, 1)).toEqual([]);
  expect(missingNeeds(t, home, 2)).toContain('bread');
  home.got.bread = 3;
  expect(missingNeeds(t, home, 2)).not.toContain('bread');
});

test('a home settles after some good months, keeps that with a new floor, and loses it with a bad month', () => {
  const { t, home } = oneHome(1);
  live(t, home, SETTLE_MONTHS - 1, { food: 3 });
  expect(home.floors).toBe(2);
  expect(home.calm).toBe(SETTLE_MONTHS - 1);
  live(t, home, 1, { food: 3 });
  expect(home.calm).toBe(SETTLE_MONTHS);
  expect(t.news.filter((n) => n.what === 'settled').length).toBe(1);
  live(t, home, 2, { food: 3 });
  expect(t.news.filter((n) => n.what === 'settled').length).toBe(1);
  live(t, home, 1, { food: 0 });
  expect(home.calm).toBe(0);
});

test('a home that improves shows scaffolding for a moment', () => {
  const { t, home } = oneHome(0);
  home.got.food = 3;
  while (home.q === 0) run(t, 1);
  expect(home.change).toBeGreaterThan(0);
  run(t, 100);
  expect(home.change).toBe(0);
});

test('a well serves 7 floors in summer and 10 in winter', () => {
  const t = valley();
  t.startEpisode(2);
  t.state.story!.card = -1;
  const homes = [18, 20, 22, 24].map((x) => put(t, 'plot', x + (x > 22 ? 1 : 0), MAIN + 1));
  const well = put(t, 'well', 21, 19);
  finishSites(t);
  homes.forEach((home, i) => {
    Object.assign(home, { live: true, q: 1, floors: [3, 2, 2, 3][i] });
  });
  t.rebuild();
  const most = BUILDINGS.well.maxFloors!;
  expect(loadOf(t, well.id)).toBe(most);
  const keepFed = () => {
    for (const home of homes) Object.assign(home, { bad: 0, got: { ...home.got, food: 3 } });
  };
  while (t.state.tick < 3 * MONTH + 60) {
    keepFed();
    run(t, 60);
  }
  expect(loadOf(t, well.id)).toBe(DRY_WELL_FLOORS);
  expect(homes[3].at.water).toBeUndefined();
  while (t.state.tick < 6 * MONTH + 60) {
    keepFed();
    run(t, 60);
  }
  expect(loadOf(t, well.id)).toBe(most);
});

test('a home that cannot grow at a full well goes to a new well', () => {
  const t = valley();
  const homes = [14, 16, 18, 20, 22].map((x) => put(t, 'plot', x, MAIN + 1));
  put(t, 'well', 18, MAIN - 1);
  finishSites(t);
  homes.forEach((home, i) => {
    Object.assign(home, { live: true, q: 1, floors: 2 - Number(i === 4) });
    home.got.food = 3;
  });
  const extra = put(t, 'plot', 19, MAIN - 2);
  Object.assign(extra, { live: true, q: 0, floors: 1 });
  t.rebuild();
  const [growing] = homes.slice(4);
  live(t, growing, 1, { food: 3 });
  expect(growing.floors).toBe(1);
  const second = put(t, 'well', 21, MAIN - 1);
  finishSites(t);
  live(t, growing, 2, { food: 3 });
  expect(growing.at.water).toBe(second.id);
  expect(growing.floors).toBe(2);
});

test('streets become gravel near Plain homes, stone near Decent ones, and never go back', () => {
  const { t, home } = oneHome(1);
  home.got.food = 3;
  runMonths(t, 1.1);
  const door = tileAt(t, 20, MAIN);
  expect(streetLevel(t, door)).toBe(1);
  expect(streetLevel(t, tileAt(t, 18, MAIN))).toBe(1);
  expect(streetLevel(t, tileAt(t, 17, MAIN))).toBe(0);
  put(t, 'well', 30, 21);
  home.q = 2;
  runMonths(t, 1);
  expect(streetLevel(t, door)).toBe(2);
  t.undo();
  expect(streetLevel(t, door)).toBe(2);
  runMonths(t, 8);
  expect(home.q).toBeLessThan(2);
  expect(streetLevel(t, door)).toBe(2);
});

test('an empty town runs for 24 months', () => {
  const t = valley();
  familyOf(t).stock.grain = 0;
  runMonths(t, 24);
  runTo(t, 3);
  expect(Number.isFinite(t.state.money)).toBe(true);
  expect(t.state.blds.length).toBe(2);
});

test('a home waits with a new floor while the food would not last, and grows when a field can feed it', () => {
  const { t, home } = oneHome(1);
  familyOf(t).stock.grain = 6;
  t.setPolicy({ buyBelow: 0 });
  // Without water and a seller it waits for those, and not for the granary.
  expect(waitsForFood(t, home)).toBe(false);
  live(t, home, 1, { food: 3 });
  expect(home.floors).toBe(1);
  expect(waitsForFood(t, home)).toBe(true);
  put(t, 'farm', SOUTH + 1, 33);
  familyOf(t).stock.grain = 60;
  expect(waitsForFood(t, home)).toBe(false);
  live(t, home, 1, { food: 3 });
  expect(home.floors).toBe(2);
});
