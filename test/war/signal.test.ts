// The signal tower: the number comes earlier, and one chooses the ground.
import { expect, test } from 'bun:test';
import { RAIDS } from '../../src/data/war/rules';
import { MONTH } from '../../src/data/year';
import { loadTown, saveTown } from '../../src/sim/save';
import type { Town } from '../../src/sim/town';
import { fightOf } from '../../src/sim/war/battle';
import { seesFar, warOf } from '../../src/sim/war/book';
import { chooseField, fieldsFor, isAsked, monthsToRaid, raidOf, sendRaid } from '../../src/sim/war/raids';
import { add } from '../god-town';
import { readyTown, run, untilFight } from './war-town';

function town(hasTower: boolean, months = RAIDS.told.cause): Town {
  const t = readyTown(32);
  delete warOf(t)!.coming;
  if (hasTower) add(t, 'signaltower', 12, 23);
  t.rebuild();
  run(t, 1);
  sendRaid(t, months, 32);
  return t;
}
/** Months before the day on which the number is known. */
function knownAt(t: Town) {
  for (let i = 0; i < 13 * MONTH && !isAsked(t, raidOf(t)!); i++) t.step();
  return monthsToRaid(t, raidOf(t)!);
}

test('two people on the tower know the number with the smoke, and without them it comes later', () => {
  const t = town(true);
  expect(seesFar(t)).toBe(true);
  expect(knownAt(t)).toBe(RAIDS.told.smoke);
  expect(raidOf(t)!.seen).toBe(true);
  expect(knownAt(town(false))).toBe(RAIDS.told.number);
});
test('up to three grounds, each in another place, and the fight is on the chosen one', () => {
  expect(fieldsFor(town(false, 1), raidOf(town(false, 1))!)).toEqual([]);
  const t = town(true, 1);
  const fields = fieldsFor(t, raidOf(t)!);
  expect(fields.length).toBeGreaterThan(1);
  expect(new Set(fields.map(({ middle }) => middle)).size).toBe(fields.length);
  const last = fields.at(-1)!;
  // Somewhere else is no answer.
  expect(chooseField(t, last.middle + 1)).toBe(false);
  expect(chooseField(t, last.middle)).toBe(true);
  expect(loadTown(saveTown(t)).town!.state).toEqual(t.state);
  untilFight(t);
  const { x, y, wide, deep } = fightOf(t)!;
  expect({ x, y, wide, deep }).toMatchObject({
    x: last.ground.x,
    y: last.ground.y,
    wide: last.ground.wide,
    deep: last.ground.deep,
  });
});
