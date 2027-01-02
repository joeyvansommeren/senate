// The cards of a right click: which line comes, that everything has a name, and that nothing speaks out of turn.

import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { VALLEY } from '../src/data/maps';
import { BUILDING_NAMES, CARD_WORDS, JOB_NAMES, ROUND_NAMES, THING_NAMES } from '../src/data/text';
import {
  BUILDING_CARDS,
  type CardMoment,
  type CardText,
  CROSSING_CARDS,
  PEOPLE_CARDS,
  PIECE_CARDS,
  THING_CARDS,
  WEATHER_CARDS,
} from '../src/data/text/cards';
import { NORTH_CARDS, NORTH_NAMES } from '../src/data/text/northCards';
import { WALL_CARDS } from '../src/data/text/wallCards';
import { tileAt } from '../src/sim/ground';
import { Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import { lineOf, momentOfBuilding, momentsNow, momentsOfPlot } from '../src/ui/cardSays';
import { levelAround } from '../src/ui/groundFacts';
import { homeSays } from '../src/ui/speech';
import { STANDINS } from './card-standins';

function street() {
  const t = new Town(VALLEY, 'freePlay');
  t.state.money = 1000;
  t.pave(Array.from({ length: 25 }, (_, i) => tileAt(t, i + 3, 24)));
  return t;
}
function put(t: Town, kind: Kind, x: number, more: Partial<Bld> = {}) {
  const b = t.place(kind, x, 25);
  if (!b) throw new Error(`no ${kind} at ${x}`);
  t.rebuild();
  return Object.assign(b, { site: 0, ...more });
}

const ALL = {
  ...BUILDING_CARDS,
  ...PIECE_CARDS,
  ...CROSSING_CARDS,
  ...WALL_CARDS,
  ...THING_CARDS,
  ...NORTH_CARDS,
  ...Object.fromEntries(Object.entries(WEATHER_CARDS).map(([id, card]) => [`weather:${id}`, card])),
};
const MOMENTS: CardMoment[] = [
  ...(['any', 'site', 'works', 'waits', 'full', 'nobody', 'paused', 'cutOff', 'burns'] as const),
  ...(['spring', 'summer', 'autumn', 'winter', 'hungry', 'rich'] as const),
];

test('what stands still speaks only about that, and never about a busy day', () => {
  const t = street();
  const bakery = put(t, 'bakery', 9);
  const now = () => momentsNow(t, momentOfBuilding(t, bakery));
  expect(now()).toEqual(['nobody']);
  bakery.site = 100;
  expect(now()).toEqual(['site']);
  Object.assign(bakery, { site: 0, paused: true });
  expect(now()).toEqual(['paused']);
  Object.assign(bakery, { paused: false, staffed: true, stock: {} });
  expect(now()).toEqual(['waits']);
  t.state.money = 5000;
  bakery.stock = { grain: 20 };
  expect(now()).toEqual(['works', 'rich', 'spring', 'any']);
});

test('a kiln speaks about its fire only while it burns, and a farm about the harvest only in summer', () => {
  const t = street();
  const kiln = put(t, 'kiln', 9, { staffed: true, stock: { clay: 100, wood: 100 } });
  expect(momentOfBuilding(t, kiln)).toBeUndefined();
  kiln.fire = { ticksLeft: 10 };
  expect(momentOfBuilding(t, kiln)).toBe('works');
  const field = Object.assign(put(t, 'store', 14), { kind: 'farm' as const, staffed: true });
  expect(momentOfBuilding(t, field)).toBeUndefined();
});

test('a store is full when nothing more goes in, and waits when nothing is there', () => {
  const t = street();
  const store = put(t, 'store', 9, { staffed: true });
  expect(momentOfBuilding(t, store)).toBe('waits');
  store.stock = { wood: 20 };
  expect(momentOfBuilding(t, store)).toBe('works');
  store.stock = { wood: 10_000 };
  expect(momentOfBuilding(t, store)).toBe('full');
});

test('an empty plot hears of nobody who is hungry or rich, and a family speaks for itself', () => {
  const t = street();
  const plot = put(t, 'plot', 9);
  t.state.money = 5000;
  expect(momentsOfPlot(t, plot)).toEqual(['spring', 'any']);
  Object.assign(plot, { live: true, floors: 1, q: 1 });
  expect(momentsOfPlot(t, plot)).toEqual(['works', 'rich', 'spring', 'any']);
  plot.hungry = 1;
  expect(momentsOfPlot(t, plot)).toEqual(['hungry']);
  expect(momentsNow(t)).toContain('hungry');
  expect(homeSays(t, plot).length).toBeGreaterThan(5);
});

test('a roof that burns is all that its card speaks about', () => {
  const t = street();
  const home = put(t, 'plot', 9, { live: true, floors: 1, q: 1 });
  t.state.tick = 40 * 840;
  t.state.freePlay!.fire = { month: 36, id: home.id };
  expect(momentsOfPlot(t, home)).toEqual(['burns']);
});

test('no line comes back before the others of its list, and the lists take turns', () => {
  const text: CardText = { about: '', says: { works: ['a', 'b'], any: ['x', 'y', 'z'] } };
  const said = Array.from({ length: 6 }, () => lineOf(text, 'turns', ['works', 'spring', 'any']));
  expect(said).toEqual(['a', 'x', 'b', 'y', 'a', 'z']);
});

test('each card answers in each moment, with "any" for what it does not know, and never twice in a row', () => {
  for (const [name, text] of Object.entries(ALL))
    for (const moment of MOMENTS) {
      const lines = Array.from({ length: 9 }, () => lineOf(text, `${name} alone`, [moment]));
      const list = text.says[moment] ?? text.says.any!;
      for (const [i, line] of lines.entries()) {
        expect(list, `${name} ${moment}`).toContain(line);
        expect(line, `${name} ${moment}`).not.toBe(lines[i - 1] ?? '');
      }
    }
});

test('everything that can have a card has a name', () => {
  for (const kind of Object.keys(BUILDINGS)) expect(BUILDING_NAMES[kind as Kind]).toBeTruthy();
  for (const kind of (Object.keys(BUILDINGS) as Kind[]).filter((one) => BUILDINGS[one].rounds))
    expect(ROUND_NAMES[kind], kind).toBeTruthy();
  for (const name of [
    ...Object.values(JOB_NAMES),
    ...Object.values(THING_NAMES),
    ...Object.values(NORTH_NAMES),
    ...Object.values(WEATHER_CARDS).map((card) => card.name),
  ]) {
    expect(name).toBeTruthy();
    expect(name.split(' ').length).toBeLessThanOrEqual(5);
  }
  expect(CARD_WORDS.lesson.split(' ').length).toBeLessThanOrEqual(6);
});

test('no card is longer than its place', () => {
  const words = (text = '') => text.split(/\s+/).length;
  const lists = [BUILDING_CARDS, PEOPLE_CARDS, PIECE_CARDS, CROSSING_CARDS, THING_CARDS, WEATHER_CARDS];
  const all = [...lists, ...Object.values(STANDINS)].flatMap((list) => Object.entries(list)) as [
    string,
    CardText,
  ][];
  for (const [name, { about, truth, says }] of all) {
    expect(words(about), name).toBeLessThanOrEqual(30);
    expect(words(truth), name).toBeLessThanOrEqual(30);
    for (const line of Object.values(says).flat()) expect(words(line), line).toBeLessThanOrEqual(30);
  }
});

test('open ground is as large as its free and level square, and a street or a house ends it', () => {
  const t = street();
  const tile = tileAt(t, 12, 28);
  const before = levelAround(t, tile);
  expect(before).toBeGreaterThanOrEqual(3);
  put(t, 'plot', 12);
  // The home takes rows 25 and 26, so the ground begins below it.
  for (const x of [10, 11, 12, 13, 14]) t.state.roads[tileAt(t, x, 30)] = 1;
  expect(levelAround(t, tile)).toBeLessThanOrEqual(3);
  expect(levelAround(t, tileAt(t, 12, 25))).toBe(0);
});
