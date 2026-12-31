import { expect, test } from 'bun:test';
import { TIMBER_LASTS } from '../src/data/crossings';
import { MONTH } from '../src/data/year';
import { closeCrossing, stepCrossings } from '../src/sim/crossingSites';
import { isCutOff } from '../src/sim/effort';
import { homesWithin } from '../src/sim/errands';
import { doorsOf, isJoined, tileAt } from '../src/sim/ground';
import { homesOfRound, proposeRound } from '../src/sim/rounds';
import { burnDown } from '../src/sim/ruins';
import { Town } from '../src/sim/town';
import { ready } from './crossing-town';
import { MAIN, put, valley } from './small-valley';

test('a worn bridge still carries feet, a closed one carries neither, and Undo restores only feet', () => {
  const { t, c, at } = ready('timberLow');
  expect(t.pave([17, 18, 19, 20].map((x) => at(x, 16)))).toBe(true);
  const well = put(t, 'well', 9, 15);
  const home = put(t, 'plot', 17, 14);
  const bakery = put(t, 'bakery', 17, 17);
  const start = at(9, 16);
  const check = (foot: boolean, cart: boolean) => {
    expect(isCutOff(t, bakery)).toBe(!foot);
    expect(isJoined(t, [t.map.gate], doorsOf(t, bakery), true)).toBe(cart);
    expect(homesWithin(t, well, 20).has(home)).toBe(foot);
    const round = proposeRound(t, start);
    expect(round).toEqual(proposeRound(new Town(t.map, structuredClone(t.state)), start));
    return round;
  };
  const first = check(true, true);
  c.since = 0;
  t.state.tick = TIMBER_LASTS * MONTH;
  stepCrossings(t);
  expect(c.damagedBay).toBeDefined();
  expect(check(true, false)).toEqual(first);
  expect(closeCrossing(t, c, true)).toBe(true);
  expect(check(false, false)).not.toEqual(first);
  expect(t.undo()).toBe(true);
  expect(check(true, false)).toEqual(first);
});

test('a walk to a well follows new doors, a cut street, Undo and a fire', () => {
  const t = valley('freePlay');
  const well = put(t, 'well', 7, MAIN - 1);
  const reach = (steps = 6) => homesWithin(t, t.bld(well.id)!, steps);
  expect(reach().size).toBe(0);
  const home = put(t, 'plot', 12, MAIN + 1);
  expect(reach().get(home)).toBe(5);
  expect(reach()).toBe(reach());
  expect(reach(4).size).toBe(0);
  expect(reach(5).get(home)).toBe(5);
  expect(t.remove(tileAt(t, 9, MAIN))).toBe(true);
  expect(reach().size).toBe(0);
  t.undo();
  expect(reach().get(t.bld(home.id)!)).toBe(5);
  burnDown(t, t.bld(home.id)!);
  expect(reach().size).toBe(0);
});

test('a proposed round belongs to its start, its streets and the homes left to serve', () => {
  const t = valley('freePlay');
  const street = (x: number) => tileAt(t, x, MAIN);
  for (const x of [6, 8, 10, 34, 36]) put(t, 'plot', x, MAIN + 1);
  const beat = t.addBeat([6, 7, 8, 9, 10, 9, 8, 7].map(street))!;
  const start = street(20);
  const check = (ignore?: number) => {
    const fresh = new Town(t.map, structuredClone(t.state));
    const expected = proposeRound(fresh, start, ignore);
    expect(proposeRound(t, start, ignore)).toEqual(expected);
    return expected;
  };
  const first = check();
  expect(check(beat.id)).not.toEqual(first);
  expect(check()).toEqual(first);
  proposeRound(t, start).pop();
  expect(check()).toEqual(first);
  expect(proposeRound(t, street(19))[0]).toBe(street(19));
  expect(t.remove(street(30))).toBe(true);
  expect(check()).not.toEqual(first);
  t.undo();
  expect(check()).toEqual(first);
});

test('the homes on a fixed round follow its tiles, new doors and a fire', () => {
  const t = valley('freePlay');
  const street = (x: number) => tileAt(t, x, MAIN);
  const first = put(t, 'plot', 6, MAIN + 1);
  const beat = t.addBeat([6, 7, 8, 9, 10, 9, 8, 7].map(street))!;
  const doors = () => [...homesOfRound(t, beat)];
  expect(doors()).toEqual([first.id]);
  const last = put(t, 'plot', 10, MAIN + 1);
  expect(doors()).toEqual([first.id, last.id]);
  beat.tiles.reverse();
  expect(doors()).toEqual([first.id, last.id]);
  beat.tiles.splice(0, 8, ...[10, 11, 12, 13, 14, 13, 12, 11].map(street));
  expect(doors()).toEqual([last.id]);
  burnDown(t, last);
  expect(doors()).toEqual([]);
});
