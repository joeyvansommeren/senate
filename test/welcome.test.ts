// What the sign writer says on "Continue", and the words on a postcard.
import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { HULLS } from '../src/data/hulls';
import { FREE_MAPS } from '../src/data/maps';
import { BACK_NOW, STAGE_PLACES, STAGES } from '../src/data/text';
import { MONTH } from '../src/data/year';
import { peopleAt } from '../src/sim/greatWorks';
import { orderHull } from '../src/sim/slip';
import { Town } from '../src/sim/town';
import type { Bld, Good, Kind } from '../src/sim/types';
import { lackingGoods } from '../src/sim/works';
import { balance, fileNameOf } from '../src/ui/postcard';
import { welcomeSays } from '../src/ui/welcome';
import { amongTrees } from './great-town';
import { connect } from './players/free';
import { harbour, ready, SEA } from './water-town';

/** A town with one home and full stores. Free play begins in March. */
function town(month: number, ...kinds: Kind[]) {
  const t = new Town(FREE_MAPS[0]!, 'freePlay');
  t.state.tick = ((month - 3 + 12) % 12) * MONTH;
  const add = (kind: Kind, more: Partial<Bld> = {}) =>
    t.state.blds.push({ ...structuredClone(t.state.blds[0]!), id: t.state.next++, kind, stock: {}, ...more });
  add('plot', { live: true, floors: 1, q: 1 });
  for (const kind of kinds) add(kind);
  return t;
}

test('first what goes on, then what comes next', () => {
  expect(welcomeSays(town(3, 'farm'))).toBe(`${BACK_NOW.calm[0]} The harvest begins in June.`);
  expect(welcomeSays(town(12, 'landing'))).toContain('The boats go out again in March.');
  expect(welcomeSays(town(3), 'Kiln waits for clay')).toStartWith('Kiln waits for clay. In January');
  const builds = town(8);
  for (const site of [90, 40])
    builds.state.blds.push({ ...builds.state.blds[0]!, id: 90 + site, kind: 'bakery', site });
  expect(welcomeSays(builds)).toStartWith('They are still building 2 bakeries.');
});

test('a quiet town never says the same twice in a row, and all of it is short', () => {
  const t = town(3, 'farm');
  const said = BACK_NOW.calm.map(() => welcomeSays(t));
  expect(new Set(said).size).toBe(BACK_NOW.calm.length);
  expect(said).not.toContain(undefined);
  for (const words of said) expect(words.split(' ').length, words).toBeLessThanOrEqual(25);
  // Trouble in between does not begin the row again.
  const last = welcomeSays(t);
  welcomeSays(t, 'Kiln waits for clay');
  expect(welcomeSays(t)).not.toBe(last);
});

test('hunger and debt go before everything else', () => {
  const t = town(5, 'farm');
  t.state.money = -50;
  expect(welcomeSays(t)).toStartWith(BACK_NOW.debt);
  for (const b of t.state.blds) b.stock = {};
  expect(welcomeSays(t)).toStartWith(BACK_NOW.hungry);
});

test('a great work and an order have their own words', () => {
  const t = town(4);
  const conduit = t.state.blds.find((b) => b.kind === 'conduit')!;
  t.state.money = 5000;
  connect(t, conduit);
  Object.assign(conduit.work!, { done: 1, running: true, ticksLeft: 1.2 * MONTH, got: {} });
  expect(welcomeSays(t)).toStartWith('The work on the Old conduit stands still. It waits for clay and wood.');
  conduit.work!.got = { clay: 40, wood: 60 };
  // Without hands nothing gets done.
  expect(welcomeSays(t)).toStartWith('The work on the Old conduit stands still. Needs ');
  conduit.staffed = true;
  expect(welcomeSays(t)).toStartWith('The hands still work on the Old conduit. 2 more months.');
  const order = { partner: 'pisae', good: 'cloth', units: 60, sent: 20, due: t.month() + 5 } as const;
  t.state.freePlay!.order = { ...order, state: 'taken' };
  expect(welcomeSays(t)).toEndWith('2 loads of cloth must leave before 1 September.');
  t.state.freePlay!.order = { ...order, state: 'refused' };
  expect(welcomeSays(t)).not.toContain('cloth');
});

test('nobody lives there yet: then the guide speaks, and he does not', () => {
  expect(welcomeSays(new Town(FREE_MAPS[0]!, 'freePlay'))).toBe('');
});

test('a postcard has lines of one length and a name that every computer takes', () => {
  const widthOf = (line: string) => line.length;
  expect(balance('A short line.', widthOf, 40)).toEqual(['A short line.']);
  const lines = balance(
    'A new law in Rome says that people must marry. Here they had done it already.',
    widthOf,
    72,
  );
  expect(lines.length).toBe(2);
  expect(Math.abs(lines[0]!.length - lines[1]!.length)).toBeLessThan(12);
  expect(fileNameOf('river-mouth', -18)).toBe('river-mouth-18-bce.jpg');
  expect(fileNameOf('river-mouth', 3)).toBe('river-mouth-year-3.jpg');
});

test('every stage of every great work has its words for the middle of a sentence', () => {
  for (const id of Object.keys(STAGES)) expect(STAGE_PLACES[id]).toBeTruthy();
  for (const { steps } of Object.values(HULLS))
    for (const { id } of steps) expect(STAGE_PLACES[id], id).toBeTruthy();
});

test('a ship on the slip has a name when the player comes back', () => {
  const t = harbour(24);
  const slip = ready(t, 'slip', 20, SEA - 4);
  ready(t, 'store', 12, 23, { wood: 8 * LOAD });
  ready(t, 'quay', 30, SEA - 2);
  expect(orderHull(t, slip.id, 'barge')).toBe('');
  slip.staffed = false;
  const says = welcomeSays(t);
  expect(says).toContain('The work on the keel of a ship stands still.');
  expect(says).not.toContain('on  ');
});

test('of a great work he says what its panel says: the months for all who are there, and who is at work', () => {
  const { t, b } = amongTrees();
  expect(t.startStage(b.id, undefined, 'jupiter')).toBe('');
  t.buildWhen(b.id, 'first');
  for (let i = 0; i < 6 * MONTH && !peopleAt(t, b); i++) t.step();
  expect(peopleAt(t, b)).toBeGreaterThan(1);
  // A load that comes later stops nobody now: what lies there is enough for the next piece of the work.
  const whole = { ...b.work!.got };
  const late = (Object.keys(whole) as Good[]).find((good) => {
    b.work!.got = { ...whole, [good]: whole[good]! - LOAD };
    return peopleAt(t, b) > 0 && lackingGoods(b).length > 0;
  });
  expect(late).toBeDefined();
  const left = Math.ceil(b.work!.ticksLeft / peopleAt(t, b) / MONTH);
  expect(left).toBeLessThan(Math.ceil(b.work!.ticksLeft / MONTH));
  expect(welcomeSays(t)).toContain(BACK_NOW.stage(STAGE_PLACES.templeEarth, left));
});
