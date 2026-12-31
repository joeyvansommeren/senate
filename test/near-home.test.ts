import { expect, test } from 'bun:test';
import { RANK_PAGE } from '../src/data/text/rank';
import { nearHome } from '../src/sim/nearHome';
import { comfortableHomes } from '../src/sim/rank';
import { settlers, valley } from './small-valley';

test('three good homes link to the nearest occupied door and its first real need', () => {
  const t = valley('freePlay');
  const homes = settlers(t, 6);
  for (const home of homes.slice(0, 3)) home.q = 3;
  const [far, near, empty] = homes.slice(3);
  far.q = near.q = empty.q = 2;
  empty.live = false;
  near.family = 3;
  near.at.water = 1;
  near.got.food = 1;
  near.at.shrine = 1;
  expect(comfortableHomes(t)).toHaveLength(3);
  expect(nearHome(t)!.home.id).toBe(near.id);
  expect(nearHome(t)!.needs[0]).toBe('fountain');
  near.site = 1;
  expect(nearHome(t)!.home.id).toBe(far.id);
  far.q = 3;
  expect(nearHome(t)).toBeUndefined();
  expect(RANK_PAGE.near('Decent home', 'watch', 2)).toBe('Decent home · Round 2 · Needs a watch round');
  expect(RANK_PAGE.near('Plain home', undefined, 0)).toBe('Plain home · All needs met');
});
