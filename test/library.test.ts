// The library: on winter evenings people come to hear a book, and a Handsome home near it may lack one of two wishes.
import { expect, test } from 'bun:test';
import { GREAT, LIBRARY } from '../src/data/greatWorks';
import { HANDSOME } from '../src/data/homes';
import { FREE_MAPS } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { familyArrives, hasHouseNeed } from '../src/sim/elite';
import { doorsOf, stepsAround } from '../src/sim/ground';
import { hasNeed, missingNeeds } from '../src/sim/homes';
import { homesNearBooks, stepReadings } from '../src/sim/library';
import { loadTown, saveTown } from '../src/sim/save';
import type { Bld } from '../src/sim/types';
import { build, greatTown } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true, elite: true });
const MAP = FREE_MAPS.find(({ key }) => key === 'comum')!;
function bookTown() {
  const all = greatTown({ map: MAP, homes: 40 });
  const { t, near } = all;
  const b = build(t, 'library', near);
  t.rebuild(true);
  const home = homesNearBooks(t, b).find(({ kind }) => kind === 'plot')!;
  return { ...all, b, home };
}
const open = (b: Bld) => Object.assign(b.work!, { done: GREAT.library.stages.length, answer: 'plays' });

test('a home that hears the readings may lack new cloth or the third food, and never both', () => {
  const { t, b, home } = bookTown();
  const wants = () =>
    missingNeeds(t, home, HANDSOME).filter((need) => ['newCloth', 'thirdFood'].includes(need));
  Object.assign(home, { cloth: 12, meals: ['bread', 'bread', 'bread'] });
  expect(wants()).toEqual(['thirdFood']);
  b.work!.done = LIBRARY.door;
  t.rebuild(true);
  expect(wants()).toEqual(['thirdFood']);
  open(b);
  t.rebuild(true);
  expect(wants()).toEqual([]);
  home.cloth = 0;
  expect(hasNeed(t, home, 'newCloth')).toBe(false);
  expect(wants()).toHaveLength(2);
  home.meals = ['bread', 'fish', 'beans'];
  expect(wants()).toEqual([]);
  // The same in an opened town.
  const again = loadTown(saveTown(t)).town!;
  expect([...again.readers].sort()).toEqual([...t.readers].sort());
  // Who takes the library away has its wishes back.
  t.state.blds = t.state.blds.filter((one) => one !== b);
  t.rebuild(true);
  expect(wants()).toEqual(['newCloth']);
});

test('from the door on people come on an evening in winter, and not in summer', () => {
  const { t, b } = bookTown();
  const come = (month: number) => {
    while (today(t).month !== month) t.state.tick += MONTH;
    t.state.walkers = [];
    stepReadings(t, LIBRARY.start);
    return t.state.walkers.length;
  };
  b.work!.done = LIBRARY.door - 1;
  expect(come(12)).toBe(0);
  b.work!.done = LIBRARY.door;
  expect(come(12)).toBeGreaterThan(5);
  expect(come(7)).toBe(0);
});

test('a rich house in reach hears the readings as an afternoon at the theatre, and one a step further than the walk does not', () => {
  const { t, near } = greatTown({ map: MAP, homes: 40 });
  t.state.freePlay!.rank = 4;
  const house = build(t, 'elite', near);
  familyArrives(t, house);
  house.house!.level = 4;
  const b = build(t, 'library', near);
  open(b);
  t.rebuild(true);
  const steps = Math.min(
    ...doorsOf(t, house).map(
      (door) => stepsAround(t, doorsOf(t, b), 99).get(door) ?? Number.POSITIVE_INFINITY,
    ),
  );
  expect(steps).toBeLessThanOrEqual(LIBRARY.walk);
  expect(hasHouseNeed(t, house, 'show', 4)).toBe(true);
  expect(homesNearBooks(t, b)).toContain(house);
  const again = loadTown(saveTown(t)).town!;
  expect(hasHouseNeed(again, again.bld(house.id)!, 'show', 4)).toBe(true);
  const { walk } = LIBRARY;
  try {
    LIBRARY.walk = steps;
    t.rebuild(true);
    expect(hasHouseNeed(t, house, 'show', 4)).toBe(true);
    LIBRARY.walk = steps - 1;
    t.rebuild(true);
    expect(hasHouseNeed(t, house, 'show', 4)).toBe(false);
  } finally {
    LIBRARY.walk = walk;
  }
  t.state.blds = t.state.blds.filter((one) => one !== b);
  t.rebuild(true);
  expect(hasHouseNeed(t, house, 'show', 4)).toBe(false);
});
