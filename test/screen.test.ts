import { expect, test } from 'bun:test';
import { DESIGNS, FIRST_PIECES, MEMORIALS, MORE_PIECES } from '../src/data/beauty';
import { GOD_IDS } from '../src/data/gods';
import { WAR_KINDS } from '../src/data/war/pieces';
import { freePlayTools } from '../src/sim/story/tools';
import { newWarBook } from '../src/sim/war/book';
import { BAR_TOOLS, GROUPS, type GroupName, groupOf } from '../src/ui/groups';
import { promiseDate, promises } from '../src/ui/promises';
import { drinkingWater, waterCounts } from '../src/view/waterPlan';
import { put, settlers, valley } from './small-valley';

test('a tool belongs to one subject or to the bar, including war, fields and garden forms', () => {
  const t = valley('freePlay');
  t.state.freePlay!.war = newWarBook('raids');
  expect(GROUPS.map<string>((g) => g.name)).toEqual(
    'today homes water safety food work trade money gods gardens shows works'.split(' '),
  );
  const owners: string[] = [...BAR_TOOLS, ...GROUPS.flatMap((g) => [...g.tools, ...(g.more ?? [])])];
  expect(new Set(owners).size).toBe(owners.length);
  for (const tool of [
    ...freePlayTools(t),
    ...Object.keys(DESIGNS),
    ...MEMORIALS,
    ...FIRST_PIECES,
    ...MORE_PIECES,
    ...GOD_IDS,
    ...WAR_KINDS,
    'field',
    'ditch',
    'fieldTrough',
    'townWall',
    'townTower',
    'townFence',
    'townGate',
  ])
    expect(owners).toContain(tool);
  const tools = (name: GroupName): string[] => GROUPS.find((g) => g.name === name)!.tools;
  expect(tools('today')).toEqual([]);
  expect(tools('water')).toEqual(['well', 'fountain', 'aqueduct', 'baths', 'largeBaths']);
  expect(tools('safety')).toEqual([
    'watch',
    'yard',
    'townFence',
    'townWall',
    'townGate',
    'townTower',
    ...WAR_KINDS,
  ]);
  expect(tools('food')).toEqual(
    'farmhouse field farm beans pigs landing weir shorehut oysterbed bakery winePress olivePress ditch pump fieldTrough'.split(
      ' ',
    ),
  );
  expect(tools('work')).toEqual(
    'claypit quarry goldWasher forester kiln brickyard sheep weaver brewhouse pans sauceyard ironworks'.split(
      ' ',
    ),
  );
  expect(groupOf('temple')).toBe('works');
});

test('the signs count occupied homes by actual assignment and exclude empty plots', () => {
  const t = valley('freePlay');
  const [a, b, c] = settlers(t, 3);
  const empty = put(t, 'plot', 10, 18);
  const well = put(t, 'well', 15, 19);
  t.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 3;
  const fountain = put(t, 'fountain', 17, 19);
  a.at.water = well.id;
  b.at.water = fountain.id;
  expect([a, b, c, empty].map((h) => drinkingWater(t, h))).toEqual(['well', 'fountain', 'dry', undefined]);
  expect(waterCounts(t)).toEqual({ well: 1, fountain: 1, dry: 1, pipe: 0 });
});

test('Today distinguishes the answer date from the delivery date and clears a completed order', () => {
  const t = valley('freePlay');
  t.state.freePlay!.order = {
    partner: 'pisae',
    good: 'pottery',
    state: 'asked',
    units: 300,
    sent: 0,
    due: 9,
  };
  const order = t.state.freePlay!.order;
  const next = () => promises(t)[0];
  expect(next().what).toContain('Pisae');
  expect(next().what).toContain('pottery');
  expect(promiseDate(next())).toBe('Answer before 1 June');
  order.state = 'taken';
  expect(promiseDate(next())).toBe('Deliver before 1 December');
  order.sent = order.units;
  expect(next()).toBeUndefined();
  order.state = 'done';
  expect(next()).toBeUndefined();
});
