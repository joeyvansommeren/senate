import { expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { RANK_ACT_WORDS } from '../src/data/text/rankActs';
import { doorFirst, doorShop } from '../src/sim/doorShop';
import { tileAt } from '../src/sim/ground';
import { guide } from '../src/sim/story';
import { doorsWithoutFood } from '../src/sim/story/advice';
import { sceneOf } from '../src/sim/story/facts';
import { Town } from '../src/sim/town';
import { varied } from './players/starts';
import { put, settlers, valley } from './small-valley';

test('a missed door comes before another hungry street with bare shelves', () => {
  const town = varied(valley('freePlay'), 1);
  const [served, missed] = settlers(town, 2);
  const shop = put(town, 'food', 39, 10);
  shop.site = 0;
  town.rebuild();
  shop.staffed = true;
  town.customers.set(shop.id, [served]);
  served.hungry = 3;
  missed.hungry = 1;
  // No cart comes as far as this shop, so he asks for a granary near it.
  const plan = doorsWithoutFood(sceneOf(town))!;
  expect(plan).toMatchObject({ tool: 'granary', task: RANK_ACT_WORDS.closer('food', 'granary') });
  const step = { id: 'hunger', say: '', task: plan.task!, place: plan.place, done: false };
  const advice = doorFirst(town, step);
  expect(advice?.place).toBe(tileAt(town, missed.x, missed.y));
  expect(advice?.tool).toBe('food');
  expect(doorShop(town, missed)).toBeUndefined();
  expect(doorShop(town, served)?.units).toBe(0);
  shop.stock = { grain: 2, fish: 3, wine: 6 };
  expect(doorShop(town, served)).toMatchObject({ shop, units: 5 });
  // A delivery feeds the family at once. The town counts hungry months later.
  missed.got.food = 2;
  expect(doorFirst(town, step)).toBe(step);
});

test('the door pin cannot offer an unaffordable shop or one with no site', () => {
  const town = varied(new Town({ ...VALLEY, terrain: VALLEY.terrain.slice() }, 'freePlay'), 3);
  const row = (x: number, count: number) => Array.from({ length: count }, (_, i) => tileAt(town, x + i, 24));
  town.pave(row(3, 30));
  const served = town.place('plot', 12, 25)!;
  const missed = town.place('plot', 28, 25)!;
  town.place('food', 15, 25)!.site = 0;
  Object.assign(served, { site: 0, live: true, floors: 2, hungry: 2 });
  Object.assign(missed, { site: 0, live: true, floors: 2, hungry: 1 });
  town.state.freePlay!.seen.push('step-decent');
  town.setAuto(false);
  for (const beat of [...town.state.beats]) town.dropBeat(beat.id);
  town.addBeat([...row(10, 8), ...row(11, 6).reverse()]);
  town.rebuild();
  const sign = () => doorFirst(town, guide(town))!;
  const place = tileAt(town, missed.x, missed.y);
  const before = JSON.stringify(town.state);
  expect(sign()).toMatchObject({ place, tool: 'food' });
  expect(JSON.stringify(town.state)).toBe(before);
  town.state.money = town.creditLimit;
  expect(sign().tool).toBeUndefined();
  town.state.money = 9000;
  town.map.terrain.fill(TERRAIN.mountain);
  town.rebuild();
  // Nothing can be built any more. He asks for nothing that has no place, and says which house stands in the way of it.
  expect(sign().tool).toBeUndefined();
  expect(sign().id).toBe('make-room');
});
