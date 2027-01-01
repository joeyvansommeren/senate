// The lighthouse: it stands in open water only, and burns for the fishing boats near it or for the ships that come in November.
import { expect, test } from 'bun:test';
import { GREAT, LIGHT } from '../src/data/greatWorks';
import { FREE_MAPS } from '../src/data/maps';
import { DEEP } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { placeProblem, tilesIn } from '../src/sim/ground';
import { bargeSails } from '../src/sim/harbour';
import { fishGrounds, fishOfYear } from '../src/sim/landing';
import { landingsInLight } from '../src/sim/lighthouse';
import { priceNow, priceParts } from '../src/sim/prices';
import { loadTown, saveTown } from '../src/sim/save';
import { closedWater } from '../src/sim/shoreSide';
import type { Bld } from '../src/sim/types';
import { build, greatTown, live } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });
const SHORE = FREE_MAPS.find(({ key }) => key === 'river-mouth')!;

/** A landing at the first fish of the sea, and the light as near to it as it can stand. */
function lightTown() {
  const all = greatTown({ map: SHORE, homes: 36 });
  const { t } = all;
  const [fish] = fishGrounds(t)[1].tiles;
  const near: [number, number] = [fish % SHORE.size, Math.floor(fish / SHORE.size)];
  const landing = build(t, 'landing', near);
  const b = build(t, 'lighthouse', near);
  t.rebuild(true);
  return { ...all, landing, b };
}
const burn = (b: Bld, answer?: string) =>
  Object.assign(b.work!, { done: answer ? GREAT.lighthouse.stages.length : 3, answer });

test('it stands in the open sea beside a shore, and never in a river', () => {
  const { t } = greatTown({ map: SHORE, homes: 36 });
  let places = 0;
  for (let y = 0; y < SHORE.size; y++)
    for (let x = 0; x < SHORE.size; x++) {
      if (placeProblem(t, 'lighthouse', x, y)) continue;
      places++;
      expect(tilesIn(t, x, y, 4).every((tile) => DEEP.includes(SHORE.terrain[tile]))).toBe(true);
      // The river is east of the dunes.
      expect(x).toBeLessThan(25);
    }
  expect(places).toBeGreaterThanOrEqual(40);
});

test('boats go round it, and a landing that sees its fire brings a quarter more', () => {
  const { t, landing, b } = lightTown();
  expect(tilesIn(t, b.x, b.y, 4).every((tile) => closedWater(t).has(tile))).toBe(true);
  expect(landingsInLight(t, b.x, b.y)).toContain(landing);
  const fish = () => fishOfYear(t, landing);
  burn(b);
  const before = fish();
  burn(b, 'ships');
  expect(fish()).toBe(before);
  burn(b, 'boats');
  expect(fish()).toBeGreaterThan(before * 1.2);
  expect(fish()).toBeLessThanOrEqual(Math.ceil(before * (1 + LIGHT.fish)));
  // From behind the hills nobody sees it.
  expect(landingsInLight(t, b.x, b.y > 32 ? 0 : 60)).not.toContain(landing);
});

test('ships find us in November when it burns for them', () => {
  const { t, b, near } = lightTown();
  build(t, 'quay', near);
  t.rebuild(true);
  while (today(t).month !== LIGHT.month) t.state.tick += MONTH;
  burn(b, 'boats');
  expect(bargeSails(t)).toBe(false);
  burn(b, 'ships');
  expect(bargeSails(t)).toBe(true);
  const partner = 'pisae';
  t.state.tick += 5 * MONTH;
  expect(priceParts(t, partner, 'pottery', 'sell').map(({ why }) => why)).toContain('light');
  const dear = priceNow(t, partner, 'pottery', 'sell');
  burn(b, 'boats');
  expect(priceNow(t, partner, 'pottery', 'sell')).toBeLessThan(dear);
  burn(b, 'ships');
  t.state.tick -= 5 * MONTH;
  // In December the sea is closed for all.
  expect(bargeSails(t, 1)).toBe(false);
});

test('a full net on its way home is a whole save, and the town goes on the same after it', () => {
  const { t, b, landing } = lightTown();
  burn(b, 'boats');
  t.rebuild(true);
  while (today(t).month !== 6) t.state.tick += MONTH;
  const limit = t.state.tick + 4 * MONTH;
  const full = () => t.state.walkers.some((w) => w.job === 'boat' && (w.units ?? 0) > 0);
  while (!full() && t.state.tick < limit) {
    landing.staffed = true;
    t.step();
  }
  expect(full()).toBe(true);
  const reading = loadTown(saveTown(t));
  if (!reading.town) throw new Error(reading.problem);
  const again = reading.town;
  for (const town of [t, again]) live(town, 1);
  expect(again.bld(landing.id)!.stock.fish).toBe(t.bld(landing.id)!.stock.fish);
  expect(fishOfYear(again, again.bld(landing.id)!)).toBe(fishOfYear(t, t.bld(landing.id)!));
});
