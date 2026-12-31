import { expect, test } from 'bun:test';
import { ARRETIUM } from '../src/data/maps';
import { TEST_MAPS } from '../src/data/maps/test';
import { MONTH } from '../src/data/year';
import { coinsOf } from '../src/sim/coins';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import type { State } from '../src/sim/types';
import { playEpisode } from './players/diary';
import { LOOP } from './players/plans';
import { newPlayer } from './players/player';

/** All coins in the record, to the last bit of a coin. */
const sumOf = (t: Town) =>
  Object.values(t.state.coins ?? {})
    .flat()
    .reduce((sum, coins) => sum + coins, 0);
const row = (x: number, y: number, count: number) =>
  Array.from({ length: count }, (_, i) => y * ARRETIUM.size + x + i);

test('the record explains every coin of the last 12 months, in both episodes', () => {
  const player = newPlayer(LOOP);
  const { t } = player;
  /** The money when each month of the record began, just after the taxes. */
  let money = [t.state.money];
  let furthest = 0;
  const { step } = t;
  t.step = () => {
    step.call(t);
    if (t.state.tick % MONTH !== 1) return;
    money.push(t.state.money);
    furthest = Math.max(furthest, Math.abs(t.state.money - (money.at(-12) ?? money[0]) - sumOf(t)));
  };
  playEpisode(player, 48);
  expect(money.length).toBeGreaterThan(12);
  expect(furthest).toBeLessThan(0.01);
  expect(coinsOf(t).map(([kind]) => kind)).toContain('sold');
  t.startEpisode(2);
  expect(coinsOf(t)).toEqual([]);
  money = [t.state.money];
  playEpisode(player, 60);
  expect(furthest).toBeLessThan(0.01);
  expect(coinsOf(t).map(([kind]) => kind)).toEqual(expect.arrayContaining(['taxes', 'wages', 'upkeep']));
}, 20000);

test('undo takes the coins out of the record too', () => {
  const t = new Town(ARRETIUM);
  t.pave(row(3, 24, 5));
  expect(coinsOf(t)).toEqual([['building', -10]]);
  t.undo();
  expect(coinsOf(t)).toEqual([]);
});

test('a save keeps the record; a save without one opens and begins one', () => {
  const t = new Town(ARRETIUM);
  t.pave(row(3, 24, 9));
  const text = saveTown(t);
  expect(coinsOf(loadTown(text).town!)).toEqual(coinsOf(t));
  const old = JSON.parse(text);
  delete old.state.coins;
  const { town } = loadTown(JSON.stringify(old));
  expect(coinsOf(town!)).toEqual([]);
  for (const coins of [
    7,
    { silver: new Array(12).fill(0) },
    { taxes: [1] },
    { taxes: new Array(12).fill('1') },
  ])
    expect(loadTown(JSON.stringify({ ...old, state: { ...old.state, coins } }))).toMatchObject({
      problem: 'damaged',
    });
});

test('the test maps keep no record', () => {
  const t = new Town(TEST_MAPS[0]);
  t.pave([t.map.gate, ...t.map.start]);
  for (let i = 0; i < 2 * MONTH; i++) t.step();
  expect((t.state as State).coins).toBeUndefined();
});
