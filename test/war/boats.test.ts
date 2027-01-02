// Where a guard boat lies, and what a fire leaves of her shed.
import { expect, test } from 'bun:test';
import { canBurn } from '../../src/data/fire';
import { burnDown, ruinsOf } from '../../src/sim/ruins';
import { setGuard, shipWait, type WarShip, warShips } from '../../src/sim/war/fleet';
import { liesBefore, warLayers } from '../../src/view/war/pictures';
import { giveShip, seaTown, untilMonth } from './sea-town';

test('a guard boat is dry in her bay, on the water on guard, and there too after a lost fight', () => {
  const town = seaTown();
  const { t, shed } = town;
  const boat: WarShip = giveShip(town, 'guardboat');
  const large = giveShip(town, 'liburna');
  untilMonth(t, 5);
  expect(warLayers(t, shed)).toEqual(['shedship_1_2', 'shedship_2_1']);
  setGuard(t, boat.id, true);
  setGuard(t, large.id, true);
  expect(liesBefore(t, boat)).toBe(true);
  expect(warLayers(t, shed)).toEqual(['shedship_2_1']);
  setGuard(t, boat.id, false);
  expect(warLayers(t, shed)).toHaveLength(2);
  boat.hit = true;
  expect(liesBefore(t, boat)).toBe(true);
  untilMonth(t, 12);
  delete boat.hit;
  setGuard(t, boat.id, true);
  expect(liesBefore(t, boat)).toBe(false);
});

test('a shed burns and leaves a ruin, and her ships wait for another shed', () => {
  const town = seaTown();
  const { t, shed } = town;
  const boat: WarShip = giveShip(town, 'guardboat');
  expect(canBurn('shipshed')).toBe(true);
  // Water this near keeps a roof cool in summer, so only raiders before shut gates set fire to it.
  burnDown(t, shed);
  expect(ruinsOf(t).map(({ kind }) => kind)).toEqual(['shipshed']);
  expect(warShips(t)).toHaveLength(1);
  expect(shipWait(t, boat)).toBe('shed');
});
