// The great sundial: its needle comes by ship, so it needs a quay and the months of sailing. Then each bath serves more homes.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { GREAT, HOURS } from '../src/data/greatWorks';
import { FREE_MAPS } from '../src/data/maps';
import { PORT } from '../src/data/posts';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { floorsServed, homesWithin, streetsWithin } from '../src/sim/errands';
import { restOf, setWhen, startGreat, whyNotBegin } from '../src/sim/greatWorks';
import { placeProblem } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { hasQuayNear, homesByHour, moreSteps } from '../src/sim/sundial';
import type { Town } from '../src/sim/town';
import { wayToEdge } from '../src/sim/water';
import { build, fill, greatTown, live, withChannel } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });
const SHORE = FREE_MAPS.find(({ key }) => key === 'river-mouth')!;
const places = (t: Town) => {
  let count = 0;
  for (let y = 0; y < SHORE.size; y++)
    for (let x = 0; x < SHORE.size; x++) {
      const why = placeProblem(t, 'greatSundial', x, y);
      if (!why || why === 'street') count++;
    }
  return count;
};
function dialTown() {
  const all = greatTown({ map: SHORE, homes: 62 });
  const { t, near } = all;
  const before = places(t);
  const quay = build(t, 'quay', near);
  t.rebuild(true);
  return { ...all, quay, before };
}

test('without a quay near there is no place for it, and with one there is', () => {
  const { t, before } = dialTown();
  expect(before).toBe(0);
  expect(places(t)).toBeGreaterThan(0);
});

test('the ship sails from March to October, also for a town that builds in winter', () => {
  const { t, near, quay, store } = dialTown();
  const b = build(t, 'greatSundial', [quay.x, quay.y]);
  build(t, 'camp', near);
  fill(store);
  t.rebuild(true);
  b.work!.done = 1;
  while (today(t).month !== 11) t.state.tick += MONTH;
  expect(startGreat(t, b)).toBe('');
  setWhen(t, b, 'winter');
  b.work!.master = { here: true };
  expect(restOf(t, b)?.why).toBe('sea');
  while (today(t).month !== 4) t.state.tick += MONTH;
  // Its wood is not here yet, and no season is in the way.
  expect(restOf(t, b)?.why).toBe('goods');
  quay.paused = true;
  expect(restOf(t, b)?.why).toBe('quay');
});

test('the town comes to the bank when the ship lands', () => {
  const { t, near, quay, store } = dialTown();
  const b = build(t, 'greatSundial', [quay.x, quay.y]);
  build(t, 'camp', near);
  fill(store);
  t.rebuild(true);
  b.work!.done = 1;
  while (today(t).month !== 4) t.state.tick += MONTH;
  expect(startGreat(t, b)).toBe('');
  // Saved while the pilot is on his way: the same town, and the same day on which she lands.
  const again = loadTown(saveTown(t)).town!;
  let guests = 0;
  for (let i = 0; i < 18 && b.work!.done < 2; i++)
    live(t, 1, () => {
      fill(store);
      guests = Math.max(
        guests,
        t.state.walkers.filter((w) => w.stays !== undefined && w.place === b.id).length,
      );
    });
  expect(b.work!.done).toBe(2);
  expect(guests).toBeGreaterThanOrEqual(8);
  const store2 = again.bld(store.id)!;
  fill(store2);
  while (again.state.tick < t.state.tick) {
    again.step();
    again.news.length = 0;
    fill(store2);
  }
  expect(again.bld(b.id)!.work).toEqual(t.bld(b.id)!.work);
  expect(loadTown(saveTown(t)).town).toBeTruthy();
});

test('with its lines people come to the baths from further away, and each bath has more room', () => {
  const { t, near, quay } = dialTown();
  withChannel(t, near);
  const bath = build(t, 'baths', near);
  const b = build(t, 'greatSundial', [quay.x, quay.y]);
  const own = BUILDINGS.baths.maxFloors!;
  b.work!.done = GREAT.greatSundial.stages.length - 1;
  expect(floorsServed(t, bath)).toBe(own);
  expect(whyNotBegin(t, b)).not.toBe('');
  b.work!.done++;
  b.work!.answer = 'months';
  expect(floorsServed(t, bath)).toBe(Math.floor(own * (1 + HOURS.floors)));

  // Nobody is so far away that he stays at home with the hour in his head.
  const far = homesByHour(t);
  b.work!.done--;
  const reached = () => homesWithin(t, bath, BUILDINGS.baths.reach! + moreSteps(t, bath)).size;
  const before = reached();
  b.work!.done++;
  expect(reached()).toBeGreaterThanOrEqual(before + far.length);
  expect(far.length).toBeGreaterThan(0);
});

test('the guide finds every street from which people walk to the baths now', () => {
  const { t, near, quay } = dialTown();
  withChannel(t, near);
  const bath = build(t, 'baths', near);
  const b = build(t, 'greatSundial', [quay.x, quay.y]);
  const own = BUILDINGS.baths.reach!;
  const far = () => Math.max(...streetsWithin(t, [bath], own).values());
  t.rebuild(true);
  expect(far()).toBe(own);
  Object.assign(b.work!, { done: GREAT.greatSundial.stages.length, answer: 'months' });
  t.rebuild(true);
  expect(far()).toBe(own + HOURS.steps);
  bath.portico = 1;
  expect(far()).toBe(own + moreSteps(t, bath));
  expect(moreSteps(t, bath)).toBeGreaterThan(HOURS.steps);
});

test('the tool looks once at each bath, however often the pointer moves', () => {
  const { t, near } = dialTown();
  withChannel(t, near);
  build(t, 'baths', near);
  t.rebuild(true);
  homesByHour(t);
  let looks = 0;
  const { homesAt } = t;
  const get = homesAt.get.bind(homesAt);
  homesAt.get = (tile: number) => {
    looks++;
    return get(tile);
  };
  for (let i = 0; i < 10; i++) expect(homesByHour(t).length).toBeGreaterThan(0);
  expect(looks).toBe(0);
});

test('a port brings the needle when its pier stands, and not before', () => {
  const { t, near: middle } = greatTown({ map: SHORE, homes: 62 });
  // An empty yard at first.
  const quay = build(t, 'port', middle);
  t.rebuild(true);
  const near = () => hasQuayNear(t, quay.x - 8, quay.y, 6);
  expect(wayToEdge(t, quay)).toBeTruthy();
  expect(near()).toBe(false);
  quay.work!.done = PORT.pier;
  expect(near()).toBe(true);
});
