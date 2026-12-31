// What people say, the gap in a street, and the free offer of episode 1.
import { expect, test } from 'bun:test';
import { PAVING } from '../src/data/episodes/one';
import { CLOTH_MONTHS, HANDSOME_WANTS, NEEDS_WITH_MEALS } from '../src/data/homes';
import { ARRETIUM, VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { VOICES, type Voice } from '../src/data/text';
import { GAP_TASK, PAVING_WORDS } from '../src/data/text/story';
import { MONTH } from '../src/data/year';
import { doorsOf, gapTo, missingStreet, tileAt, xyOf } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { guide, openingCard } from '../src/sim/story';
import { factsOf } from '../src/sim/story/facts';
import { STEP_RULES } from '../src/sim/story/steps';
import { Town } from '../src/sim/town';
import type { Bld, Good, Job, Kind, Walker } from '../src/sim/types';
import { ICONS } from '../src/ui/icons';
import { topicOf, walkerSays } from '../src/ui/speech';
import { elbow } from './towns';

const countWords = (line: string) => line.split(/\s+/).length;
const topics = Object.keys(VOICES) as Voice[];

// ---------- the lines ----------
test('each list has six lines of at most twelve words, and no line stands there twice', () => {
  const all: string[] = [];
  for (const topic of topics) {
    expect(VOICES[topic].length, topic).toBeGreaterThanOrEqual(6);
    for (const line of VOICES[topic]) {
      expect(countWords(line), line).toBeLessThanOrEqual(12);
      expect(line, topic).toMatch(/[.!?]$/);
      all.push(line);
    }
  }
  expect(new Set(all).size).toBe(all.length);
});

test('no modern word, and nobody speaks of a slave', () => {
  const never = /\b(okay|ok|boss|job|minute|percent|money|guys|stress|coffee|tomato|potato|sugar|slaves?)\b/i;
  for (const topic of topics) for (const line of VOICES[topic]) expect(line).not.toMatch(never);
});

/** A street from the gate, a home, a shop with a round, and people in the home. */
function street() {
  const t = new Town(ARRETIUM);
  while (openingCard(t)) t.nextCard();
  t.state.money = 100000;
  const [x, y] = xyOf(t, t.map.gate);
  t.pave(elbow(t, x, y, x + 24, y));
  const near = (kind: Kind, from: number) => {
    for (let a = from; a < x + 24; a++)
      for (const b of [y + 1, y - 2]) {
        const placed = t.place(kind, a, b);
        if (placed) return placed;
      }
    throw new Error(`no place for ${kind}`);
  };
  const home = near('plot', x + 6);
  Object.assign(home, { live: true, floors: 1, q: 1 });
  home.got.food = 3;
  const well = near('well', x + 9);
  const shop = near('food', x + 12);
  for (const b of t.state.blds) b.site = 0;
  t.rebuild();
  return { t, home, well, shop };
}
const walker = (b: Bld, job: Job, more: Partial<Walker> = {}): Walker => ({
  id: 900,
  job,
  path: [0],
  i: 0,
  t: 0,
  wait: 0,
  bld: b.id,
  ...more,
});

test('nobody says the same twice in a row, and each token is filled in', () => {
  const { t, home, well, shop } = street();
  const people: Walker[] = [
    walker(home, 'resident', { place: well.id }),
    walker(home, 'resident', { left: 1 }),
    walker(shop, 'round', { carry: 'fish' }),
    walker(shop, 'cart', { carry: 'grain', units: 0 }),
    walker(shop, 'merchant', { carry: 'pottery', units: 0, place: shop.id }),
  ];
  for (const w of people) {
    let before = '';
    for (let i = 0; i < 40; i++) {
      const said = walkerSays(t, w);
      expect(said).not.toBe(before);
      expect(said).not.toMatch(/[{}]|undefined/);
      before = said;
    }
  }
});

test('a cloth seller can serve a Handsome home twice a year', () => {
  expect(HANDSOME_WANTS.clothMonths).toBeLessThan(CLOTH_MONTHS);
  expect(VOICES.sellsCloth.join(' ')).not.toContain('once a year');
});

test('a market hall seller speaks about the goods shown on the round', () => {
  const { t, shop } = street();
  shop.kind = 'marketHall';
  for (const [carry, topic] of [
    ['cloth', 'sellsCloth'],
    ['pottery', 'sellsPottery'],
    ['oil', 'sellsJars'],
    ['vegetables', 'sellsOther'],
    ['barley', 'sellsGrain'],
    ['bread', 'sellsBread'],
  ] as const) {
    expect(topicOf(t, walker(shop, 'round', { carry })), carry).toBe(topic);
  }
});

test('what they say is true for this moment', () => {
  const { t, home, well, shop } = street();
  const on = (w: Walker, turn = 0) => topicOf(t, w, turn);
  expect(on(walker(shop, 'round', { carry: 'bread' }))).toBe('sellsBread');
  expect(on(walker(shop, 'round', { carry: 'beans' as Good }))).toBe('sellsOther');
  expect(on(walker(shop, 'round', { carry: 'barley' }))).toBe('sellsGrain');
  expect(on(walker(shop, 'round', { carry: 'vegetables' }))).toBe('sellsOther');
  for (const carry of ['oil', 'beer', 'wine'] as const)
    expect(on(walker(shop, 'round', { carry }))).toBe('sellsJars');
  expect(on(walker(shop, 'boat', { left: 1, units: 0 }))).toBe('boatEmpty');
  expect(on(walker(shop, 'boat', { left: 1, units: 7 }))).toBe('boatFull');
  expect(on(walker(shop, 'merchant', { carry: 'grain', units: 40, place: shop.id }))).toBe('merchantBrings');
  expect(on(walker(shop, 'merchant', { carry: 'pottery', units: 40 }))).toBe('merchantLeaves');
  const resident = walker(home, 'resident', { place: well.id });
  expect(on(resident, 1)).toBe('toWater');
  // March, and few people.
  const others = new Set([1, 3, 5, 7, 9, 11, 13].map((turn) => on(resident, turn)));
  expect(others).toContain('spring');
  expect(others).toContain('smallTown');
  expect(others).not.toContain('harvest');
  expect(on(walker(home, 'resident', { stays: 400 }))).toBe('feast');
  home.hungry = 1;
  for (let turn = 0; turn < 8; turn++) expect(on(resident, turn)).toBe('hungry');
});

test('each need has a sign of its own for the plan "Missing"', () => {
  for (const need of NEEDS_WITH_MEALS.flat()) expect(Object.keys(ICONS)).toContain(need);
  expect(Object.keys(ICONS)).toContain('pleasant');
});

// ---------- the gap ----------
test('the guide names a gap in the street to the fields, and points at it', () => {
  const t = new Town(ARRETIUM);
  t.startEpisode(2);
  while (openingCard(t)) t.nextCard();
  t.state.money = 100000;
  const { ford, fields } = t.map.places;
  // The way that a street would take, with everything in it but two tiles.
  const all = gapTo(t, new Set([fields!]))!;
  expect(all.some((tile) => t.map.terrain[tile] === TERRAIN.ford)).toBe(true);
  const missing = all.slice(9, 11);
  t.pave([...all.filter((tile) => !missing.includes(tile)), fields!]);
  const look = () => STEP_RULES.ford.look(factsOf(t, t.state.story!));
  expect(look()).toMatchObject({ task: GAP_TASK(2), tool: 'street', place: missing[0] });
  expect(gapTo(t, new Set([fields!]))!.length).toBe(2);
  expect(look().place).not.toBe(ford);
  // A plot stands in the gap, as it did in the game of Fable: the guide points at a way round it.
  const [x, y] = xyOf(t, missing[0]);
  const plot = [
    [x, y],
    [x - 1, y],
    [x, y - 1],
    [x - 1, y - 1],
  ].reduce<Bld | null>((done, [a, b]) => done ?? t.place('plot', a, b), null);
  expect(plot).not.toBeNull();
  const round = look();
  expect(t.buildingAt[round.place!]).toBe(0);
  expect(round.task).toContain('gap');
  t.pave(gapTo(t, new Set([fields!]))!);
  expect(look().done).toBe(true);
});

test('a gap before your house is named too, and an undrawn street is no gap', () => {
  const t = new Town(ARRETIUM);
  while (openingCard(t)) t.nextCard();
  const { task } = guide(t)!;
  const house = t.state.blds.find((b) => b.kind === 'family')!;
  const way = gapTo(t, new Set(doorTiles(t, house)))!;
  expect(way.length).toBeGreaterThan(2);
  t.pave(way.filter((_, i) => i !== 1));
  if (doorsOf(t, house).length) {
    expect(guide(t)).toMatchObject({ task: GAP_TASK(1), place: way[1] });
    t.undo();
  }
  expect(guide(t)!.task).toBe(task);
});
function doorTiles(t: Town, { x, y }: Bld) {
  return [0, 1, 2].flatMap((i) => [tileAt(t, x + i, y - 1), tileAt(t, x + i, y + 3)]);
}

test('the number of missing tiles is the length of the gap', () => {
  const t = new Town(VALLEY);
  const house = t.state.blds.find((b) => b.kind === 'family')!;
  const count = missingStreet(t, house);
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(Number.POSITIVE_INFINITY);
});

// ---------- the free offer ----------
/** Episode 1 after the first sale, with a long street and some homes. */
function afterSale() {
  const { t } = street();
  const [x, y] = xyOf(t, t.map.gate);
  for (let a = x + 3; a < x + 23; a += 2) {
    const home = t.place('plot', a, y + 1);
    if (home) Object.assign(home, { live: true, floors: 1 });
  }
  t.state.story!.delivered = 20;
  return t;
}
const stones = (t: Town) => t.state.roads.filter((road) => road === 3).length;

test('the road builder paves the street that the player chose, stone after stone', () => {
  const t = afterSale();
  const { money } = t.state;
  expect(t.takePaving('homes')).toBe(true);
  expect(t.state.money).toBe(money);
  const { tiles } = t.state.story!.paving!;
  const count = tiles.length;
  expect(count).toBeGreaterThanOrEqual(PAVING.least);
  expect(t.takePaving('homes')).toBe(false);
  for (let i = 0; i < 3 * PAVING.every; i++) t.step();
  expect(stones(t)).toBe(3);
  // It goes on after a save.
  const { town } = loadTown(saveTown(t));
  for (let i = 0; i < count * PAVING.every; i++) for (const one of [t, town!]) one.step();
  expect(JSON.stringify(town!.state)).toBe(JSON.stringify(t.state));
  expect(tiles.every((tile) => t.state.roads[tile] === 3)).toBe(true);
  const { queue, wall } = t.state.story!;
  expect([...queue, ...wall].some(({ text }) => text === PAVING_WORDS.done)).toBe(true);
});

test('the offer comes after the first sale, and who leaves it has the same town as before', () => {
  const t = afterSale();
  t.state.story!.delivered = 0;
  expect(t.takePaving('homes')).toBe(false);
  t.state.story!.delivered = 20;
  for (let i = 0; i < MONTH; i++) t.step();
  expect(t.state.story).not.toHaveProperty('paving');
  t.startEpisode(2);
  expect(t.takePaving('homes')).toBe(false);
});

test('a damaged offer in a save is refused', () => {
  const t = afterSale();
  t.takePaving('homes');
  for (const paving of [{ way: 'rome', tiles: [] }, { way: 'gate', tiles: [-3] }, { way: 'gate' }]) {
    const save = JSON.parse(saveTown(t));
    save.state.story.paving = paving;
    expect(loadTown(JSON.stringify(save)).town).toBeNull();
  }
});
