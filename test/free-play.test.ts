// The sign writer in free play: his steps in any order, his offers, his warnings and the six deeds.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { FREE_DEEDS, FREE_EVENTS, FREE_STEPS, OFFERS } from '../src/data/freePlay';
import { LOAD } from '../src/data/goods';
import { FREE_MAPS, mapOf } from '../src/data/maps';
import { RUIN } from '../src/data/rules';
import { WAITING } from '../src/data/text';
import {
  FREE_DEED_LINES,
  FREE_HANDS,
  FREE_HUNGER,
  FREE_LINES,
  FREE_POOR,
  FREE_SELL,
  FREE_STEP_WORDS,
  MAP_WORDS,
} from '../src/data/text/freePlay';
import { MONTH } from '../src/data/year';
import { beginFreePlay } from '../src/sim/freePlay';
import { waiting } from '../src/sim/goods';
import { doorsAt, doorsOf, placeProblem, stepsAround, tileAt, xyOf } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { guide, nextCard, openingCard, ruin, wall } from '../src/sim/story';
import { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { connect, firstStreets, placeNear, playFree } from './players/free';
import { finishSites, put, run, settlers, valley } from './small-valley';

const freeOf = (t: Town) => t.state.freePlay!;
const done = (t: Town, ...steps: string[]) => freeOf(t).seen.push(...steps.map((id) => `step-${id}`));
const wordsIn = (text: string) => text.split(/\s+/).length;
const fresh = (key: string) => new Town(mapOf(key), 'freePlay');

test('every line keeps to the length that a wall has', () => {
  const numbers = {
    food: 3,
    refusal: 'The store refuses clay',
    coins: 11,
    exports: 12,
    hasRock: true,
    sellsStone: false,
    family: 'Tarquitii Prisci',
    idle: { until: 'March', crop: 'Beans', months: 4 },
  };
  const lines = Object.values(FREE_LINES).map((line) => (typeof line === 'string' ? line : line(numbers)));
  for (const line of [...lines, ...Object.values(FREE_DEED_LINES).map((deed) => deed.line)])
    expect(wordsIn(line), line).toBeLessThanOrEqual(28);
  for (const { say, task } of Object.values(FREE_STEP_WORDS)) {
    expect(wordsIn(say), say).toBeLessThanOrEqual(25);
    expect(wordsIn(task), task).toBeLessThanOrEqual(14);
  }
  for (const { card, choice } of Object.values(MAP_WORDS)) {
    expect(wordsIn(card), card).toBeLessThanOrEqual(40);
    expect(wordsIn(choice), choice).toBeLessThanOrEqual(16);
  }
  expect(new Set(FREE_EVENTS.map(({ id }) => id)).size).toBe(FREE_EVENTS.length);
});

test('each map has one card, and the clock waits for it', () => {
  for (const { key } of FREE_MAPS) {
    const t = fresh(key);
    // Scripted players and tests begin without it.
    expect(openingCard(t)).toBeNull();
    beginFreePlay(t);
    expect(openingCard(t)).toEqual({ text: MAP_WORDS[key].card, number: 1, of: 1 });
    run(t, 100);
    expect(t.state.tick).toBe(0);
    nextCard(t);
    run(t, 100);
    expect(t.state.tick).toBe(100);
  }
});

test('the first steps follow each other, in any order, and come back when something is gone', () => {
  const t = fresh('arretium-open');
  const now = () => guide(t)?.id;
  expect(now()).toBe('street');
  // The well and the store come before he asks for them.
  firstStreets(t);
  const family = t.map.places.family!;
  const plots = Array.from({ length: 6 }, () => placeNear(t, 'plot', family)!);
  const store = placeNear(t, 'store', family)!;
  const well = placeNear(t, 'well', tileAt(t, plots[0].x, plots[0].y))!;
  for (const b of t.state.blds) b.site = 0;
  run(t, 40);
  // The street passes the house, the plots are there, and some of them may still miss water.
  expect(['well', 'food']).toContain(now()!);
  t.remove(tileAt(t, well.x, well.y));
  run(t, 20);
  expect(now()).toBe('well');
  expect(guide(t)).toMatchObject({ tool: 'well' });
  t.undo();
  expect(['well', 'food']).toContain(now()!);
  // A plot goes: the older step comes back first.
  t.remove(tileAt(t, plots[5].x, plots[5].y));
  expect(now()).toBe('plots');
  expect(t.bld(store.id)).toBeDefined();
});

test('he names what the land offers, and any choice will do', () => {
  for (const { key } of FREE_MAPS)
    for (const kind of [...OFFERS[key].map(({ tool }) => tool), 'beans' as const]) {
      const t = fresh(key);
      firstStreets(t);
      connect(t, t.state.blds.find((b) => b.kind === 'family')!);
      done(t, 'street', 'plots', 'well', 'food', 'store');
      for (let i = 0; i < 6; i++) placeNear(t, 'plot', t.map.places.family!);
      for (const other of ['well', 'food', 'store'] as const) placeNear(t, other, t.map.places.family!);
      for (const b of t.state.blds) {
        b.site = 0;
        if (b.kind === 'plot') b.at.water = 1;
      }
      const step = guide(t)!;
      expect(step.id).toBe('land');
      expect(step.task).toBe(MAP_WORDS[key].choice);
      expect(step.offers!.map(({ tool }) => tool)).toEqual(OFFERS[key].map(({ tool }) => tool));
      expect(step.offers!.every(({ place }) => place > 0)).toBe(true);
      // He built one of them, or something that nobody named.
      const id = t.state.next++;
      const b = {
        ...structuredClone(t.state.blds[0]),
        id,
        kind,
        x: 30,
        y: 30,
        site: 100,
        stock: {},
        beats: [],
      };
      t.state.blds.push(b as Bld);
      t.rebuild();
      expect(guide(t)!.id, `${key} ${kind}`).not.toBe('land');
      // And it is gone again.
      t.state.blds.pop();
      t.rebuild();
      expect(guide(t)!.id).toBe('land');
    }
});

test('he never asks for a building without hands or coins for it', () => {
  const t = valley('freePlay');
  const homes = settlers(t, 10);
  for (const home of homes) Object.assign(home, { at: { water: 1 }, got: { ...home.got, food: 9 } });
  put(t, 'store', 8, 21);
  put(t, 'well', 10, 19);
  put(t, 'food', 11, 19);
  put(t, 'pigs', 12, 21);
  finishSites(t);
  for (const home of homes) Object.assign(home, { at: { water: 1 }, got: { ...home.got, food: 9 } });
  done(t, 'street', 'plots', 'well', 'food', 'store', 'land');
  // Pork needs a granary. Its four hands are there or not.
  t.state.money = 1000;
  expect(guide(t)!.tool).toBe('granary');
  t.state.money = 100;
  expect(guide(t)).toMatchObject({ id: 'poor', task: FREE_POOR.task(150, 'granary') });
  t.state.money = -10;
  expect(guide(t)).toMatchObject({ id: 'poor', good: 'pork', task: FREE_SELL('pork') });
  t.state.money = 1000;
  for (const home of homes.slice(3)) home.floors = 0;
  t.rebuild();
  const hands = guide(t)!;
  expect(hands.id).toBe('hands');
  expect(hands.tool).not.toBe('granary');
  expect(FREE_HANDS.length).toBeGreaterThan(0);
});

test('he asks for no more food from the land while a hut or a boat of the town rests', () => {
  const t = valley('freePlay');
  const homes = settlers(t, 10);
  put(t, 'store', 8, 21);
  put(t, 'well', 10, 19);
  put(t, 'food', 11, 19);
  put(t, 'granary', 21, 21);
  const pigs = put(t, 'pigs', 12, 21);
  finishSites(t);
  for (const home of homes)
    Object.assign(home, { floors: 3, at: { water: 1 }, got: { ...home.got, food: 9 } });
  done(t, 'street', 'plots', 'well', 'food', 'store', 'land', 'work', 'trade');
  // One hut on poor land feeds too few of them.
  expect(guide(t)!.id).toBe('eat');
  pigs.paused = true;
  expect(guide(t)!.id).not.toBe('eat');
});

test('hunger goes first, and he names several ways', () => {
  const t = valley('freePlay');
  const homes = settlers(t, 10);
  put(t, 'store', 8, 21);
  put(t, 'well', 10, 19);
  put(t, 'food', 11, 19);
  finishSites(t);
  for (const home of homes) Object.assign(home, { at: { water: 1 }, got: { ...home.got, food: 9 } });
  done(t, 'street', 'plots', 'well', 'food', 'store');
  t.state.blds[0].stock = { grain: 20 };
  expect(guide(t)).toMatchObject({ id: 'hunger', task: FREE_HUNGER.buy });
  t.setTrade('pisae', 'grain', { kind: 'buy', loads: 6 });
  expect(guide(t)).toMatchObject({ id: 'hunger', task: FREE_HUNGER.more });
});

test('after the first Decent home the first steps are over, also when that home is gone', () => {
  const t = valley('freePlay');
  const [home] = settlers(t, 6);
  expect(guide(t)).not.toBeNull();
  home.q = 2;
  home.got = { food: 9, bread: 9, goods: 9, yard: 9, watch: 9 };
  run(t, 20);
  const steps = FREE_STEPS.map(({ id }) => id as string);
  expect(steps).not.toContain(guide(t)?.id ?? '');
  home.q = 0;
  expect(steps).not.toContain(guide(t)?.id ?? '');
  expect(freeOf(t).seen).toContain(`step-${FREE_STEPS.at(-1)!.id}`);
});

test('he speaks when a store refuses, and shows which one', () => {
  const t = valley('freePlay');
  settlers(t, 12);
  const store = put(t, 'store', 8, 21);
  const kiln = put(t, 'kiln', 12, 21);
  finishSites(t);
  t.setOrder(store.id, 'clay', { kind: 'refuses', loads: 0 });
  for (const b of [store, kiln]) b.staffed = true;
  run(t, 20 - (t.state.tick % 20));
  const hint = [...wall(t), ...freeOf(t).queue].find(({ key }) => key === 'refuses');
  expect(hint?.text).toContain('The store refuses clay');
  expect(hint?.place).toBe(tileAt(t, store.x, store.y));
});

test('the deeds of free play: wool, four foods and ten years', () => {
  const t = valley('freePlay');
  const [home] = settlers(t, 6);
  t.state.flows.wool.made[11] = LOAD;
  home.pantry = { grain: 3, beans: 2, fish: 1, pork: 1 };
  run(t, 20);
  expect(freeOf(t).deeds).toEqual(['shearing', 'table']);
  t.state.tick = 120 * MONTH;
  run(t, 20);
  expect(freeOf(t).deeds).toContain('years');
  // Each of them only once, and each with a line on the wall.
  run(t, 40);
  expect(new Set(freeOf(t).deeds).size).toBe(freeOf(t).deeds.length);
  expect(Object.keys(FREE_DEED_LINES)).toEqual([...FREE_DEEDS]);
});

test('too much debt stops the town, and a save of it opens', () => {
  const t = valley('freePlay');
  settlers(t, 3);
  t.state.money = RUIN - 1;
  run(t, 20 - (t.state.tick % 20));
  expect(freeOf(t).ruined).toBe(true);
  expect(ruin(t)?.button).toContain('January');
  const old = JSON.parse(saveTown(fresh('river-mouth')));
  for (const field of ['card', 'ruined']) delete old.state.freePlay[field];
  const { town } = loadTown(JSON.stringify(old));
  expect(freeOf(town!)).toMatchObject({ card: -1, ruined: false });
  old.state.freePlay.card = 7;
  expect(loadTown(JSON.stringify(old)).town).toBeNull();
});

test('who follows him in the valley and chooses clay gets a Decent home, and nobody is ruined on the way', () => {
  const t = fresh('arretium-open');
  const { tasks } = playFree(t, 100, 2);
  expect(freeOf(t).ruined).toBe(false);
  expect(
    t.state.blds.some((b) => b.q >= 2),
    tasks.at(-1)?.text,
  ).toBe(true);
  // He never sends the player back and forth between two steps for ever.
  const first = tasks.filter(({ id }) =>
    (FREE_STEPS as readonly { id: string }[]).some((step) => step.id === id),
  );
  expect(first.length).toBeLessThan(60);
}, 60000);

/** Ten Plain homes with water in the pipes, and all that he asks for before the first corner. */
function plainTown() {
  const t = valley('freePlay');
  const homes = settlers(t, 10, 2);
  put(t, 'store', 8, 21);
  put(t, 'well', 10, 19);
  put(t, 'food', 11, 19);
  put(t, 'claypit', 5, 21);
  put(t, 'farm', 25, 33);
  t.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 2;
  finishSites(t);
  for (const home of homes) Object.assign(home, { q: 1, at: { water: 1 }, got: { ...home.got, food: 9 } });
  done(t, 'street', 'plots', 'well', 'food', 'store', 'land', 'work', 'eat', 'trade', 'conduit');
  t.state.blds.find((b) => b.kind === 'family')!.stock.grain = 300;
  return { t, homes };
}

test('a fountain and a shrine come before the bakery, because its twelve hands cost the most', () => {
  const { t, homes } = plainTown();
  expect(guide(t)).toMatchObject({ id: 'corner', tool: 'fountain' });
  // At the marker it can really stand, and one of the homes can walk to it.
  const [x, y] = xyOf(t, guide(t)!.place!);
  expect(placeProblem(t, 'fountain', x, y)).toBeUndefined();
  const near = stepsAround(t, doorsAt(t, x, y, 1), BUILDINGS.fountain.reach!);
  expect(homes.some((b) => doorsOf(t, b).some((door) => near.has(door)))).toBe(true);
  expect(FREE_STEPS.findIndex(({ id }) => id === 'corner')).toBeLessThan(
    FREE_STEPS.findIndex(({ id }) => id === 'bread'),
  );
});

test('a pottery shop whose homes cannot use plates yet says so', () => {
  const { t } = plainTown();
  const shop = put(t, 'goods', 13, 19);
  finishSites(t);
  run(t, 40);
  expect(waiting(t, shop)).toBe(WAITING.noHome);
});
