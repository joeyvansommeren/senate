// The story of both episodes. These tests set the town directly and let only the story look at it,
// so that they say nothing about how fast clay, bread or homes are made.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { DEEDS } from '../src/data/deeds';
import { EPISODES } from '../src/data/episodes';
import { DEBT, FIRST_TOOLS, GOALS_ONE, STEP_COUNTS_ONE, STEPS_ONE, WEDDING } from '../src/data/episodes/one';
import { GOALS_TWO, ORDER, STEP_COUNTS_TWO, STEPS_TWO } from '../src/data/episodes/two';
import { LOAD } from '../src/data/goods';
import { PEOPLE_PER_FLOOR, SETTLE_MONTHS } from '../src/data/homes';
import { ARRETIUM } from '../src/data/maps';
import { TEST_MAPS } from '../src/data/maps/test';
import { CREDIT, RUIN, STREET_COST } from '../src/data/rules';
import { HINTS_PER_EPISODE, NOTICE_GAP, STORY_EVERY, STUCK_TICKS, TOOL_GAP } from '../src/data/story';
import { PLACE_PROBLEMS } from '../src/data/text';
import * as words from '../src/data/text/story';
import { WORKS } from '../src/data/works';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { forecast } from '../src/sim/farms';
import { stockOf } from '../src/sim/goods';
import { doorsOf, tileAt, whyNot } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import {
  familyStage,
  goals,
  guide,
  isStillTrue,
  noticeNow,
  onSale,
  openAllTools,
  openingCard,
  report,
  ruin,
  sawForecast,
  stepStory,
  tools,
  wall,
} from '../src/sim/story';
import { runEvents } from '../src/sim/story/events';
import { factsOf, kindsOf } from '../src/sim/story/facts';
import { findHints } from '../src/sim/story/hints';
import { STEP_RULES } from '../src/sim/story/steps';
import { Town } from '../src/sim/town';
import type { Bld, Kind, Notice } from '../src/sim/types';
import { elbow } from './towns';

// ---------- a town that the tests can shape ----------
function start(episode: 1 | 2 = 1) {
  const t = new Town(ARRETIUM);
  if (episode === 2) t.startEpisode(2);
  while (openingCard(t)) t.nextCard();
  return t;
}
const story = (t: Town) => t.state.story!;
/** Time passes, but only the story looks. */
function pass(t: Town, ticks: number) {
  for (let i = 0; i < ticks; i++) {
    t.state.tick++;
    stepStory(t, t.state.tick % MONTH);
  }
}
/** Goes to the first look of this month of the episode. */
const goTo = (t: Town, month: number) => {
  t.state.tick = (story(t).began + month) * MONTH;
  pass(t, 1);
};
const look = (t: Town) => pass(t, STORY_EVERY);

/** A building out of nothing: finished, with workers. It does not have to stand on good ground. */
function add(t: Town, kind: Kind, more: Partial<Bld> = {}): Bld {
  const b = {
    ...structuredClone(t.state.blds.find((o) => o.kind === 'family')!),
    id: t.state.next++,
    kind,
    // Beside the street of the gate.
    x: 1,
    y: 25,
    stock: {},
    live: true,
    staffed: true,
    ...more,
  };
  if (kind === 'farm') b.crop ??= { grown: 0, cut: 0, hands: 0 };
  if (kind === 'temple') b.work = { done: 0, running: false, ticksLeft: 0, got: {}, ...more.work };
  t.state.blds.push(b);
  return b;
}
const removeAll = (t: Town, kind: Kind) => {
  t.state.blds = t.state.blds.filter((b) => b.kind !== kind);
};
function addPeople(t: Town, people: number, more: Partial<Bld> = {}) {
  const homes: Bld[] = [];
  for (let left = people / PEOPLE_PER_FLOOR; left > 0; left -= 2)
    homes.push(add(t, 'plot', { floors: Math.min(2, left), q: 1, at: { water: 1 }, ...more }));
  return homes;
}
/** From the gate past the family house, and on. */
const mainStreet = (t: Town) => {
  const { gate, family } = t.map.places;
  const [gx, gy] = [gate! % t.map.size, Math.floor(gate! / t.map.size)];
  const [fx, fy] = [family! % t.map.size, Math.floor(family! / t.map.size)];
  const house = t.state.blds.find((b) => b.kind === 'family')!;
  const beside = fy < gy ? house.y + 3 : house.y - 1;
  return [...elbow(t, gx, gy, gx, beside), ...elbow(t, gx, beside, fx + STEP_COUNTS_ONE.streets + 4, beside)];
};
/** Sets the streets without asking for the ground, so that another drawing of the map changes nothing. */
function lay(t: Town, tiles: number[]) {
  for (const tile of tiles) {
    t.state.roads[tile] = Math.max(1, t.state.roads[tile]);
    (t.map.height as Uint8Array)[tile] = t.map.height[t.map.gate];
  }
  t.distances.clear();
  t.doors.clear();
}
const own = (t: Town) => {
  t.map = { ...t.map, height: t.map.height.slice() };
  return t;
};
const keys = (t: Town) => wall(t).map((n) => n.key);
const known = (t: Town, key: string) => [...wall(t), ...story(t).queue].filter((n) => n.key === key);
const goal = (t: Town, id: string) => goals(t).find((g) => g.id === id)!;
const setTemple = (t: Town, done: number) => {
  removeAll(t, 'temple');
  return add(t, 'temple', { work: { done, running: false, ticksLeft: 0, got: {} } });
};

// ---------- the opening ----------
test('the clock waits while a card is open', () => {
  const t = new Town(ARRETIUM);
  for (let i = 1; i <= words.CARD_TEXTS[1].length; i++) {
    expect(openingCard(t)).toEqual({
      text: words.CARD_TEXTS[1][i - 1],
      number: i,
      of: words.CARD_TEXTS[1].length,
    });
    t.step();
    expect(t.state.tick).toBe(0);
    t.nextCard();
  }
  expect(openingCard(t)).toBeNull();
  t.nextCard();
  t.step();
  expect(t.state.tick).toBe(1);
});

test('a test map has no story', () => {
  const t = new Town(TEST_MAPS[0]);
  expect([guide(t), report(t), ruin(t), openingCard(t)]).toEqual([null, null, null, null]);
  expect([...goals(t), ...wall(t)]).toEqual([]);
  expect(familyStage(t)).toBe(1);
  expect(tools(t)).toContain('baths');
  expect(t.payDebt()).toBe(words.PAY_DEBT.none);
  onSale(t, 20);
});

// ---------- the guide ----------
test('steps that are already done are passed', () => {
  const t = own(start());
  expect(guide(t)!.id).toBe('street');
  // The clay pit and the store come first, the street last.
  add(t, 'claypit');
  add(t, 'store', { stock: { clay: 20, wood: 5 } });
  look(t);
  expect(guide(t)!.id).toBe('street');
  lay(t, mainStreet(t));
  expect(guide(t)!.id).toBe('plots'); // at once, also in pause
  addPeople(t, STEP_COUNTS_ONE.plots * 2 * PEOPLE_PER_FLOOR);
  expect(guide(t)!.id).toBe('well');
  add(t, 'well');
  add(t, 'food', { stock: { grain: 20 }, beats: [1] });
  look(t);
  expect(guide(t)!.id).toBe('wood'); // the first Plain home is there, and the clay pit too
  add(t, 'forester');
  look(t);
  expect(guide(t)!.id).toBe('firing');
});

test('a step can go back to open if its building is removed, and the guide says so', () => {
  const t = own(start());
  lay(t, mainStreet(t));
  addPeople(t, 120);
  add(t, 'well');
  add(t, 'food', { stock: { grain: 20 }, beats: [1] });
  look(t);
  expect(guide(t)!.id).toBe('clay');
  removeAll(t, 'food');
  expect(guide(t)).toMatchObject({ id: 'food', say: words.STEP_WORDS.food.again, tool: 'food', done: false });
  add(t, 'food');
  look(t);
  expect(guide(t)!.id).toBe('clay');
  t.state.roads.fill(0);
  t.distances.clear();
  t.doors.clear();
  expect(guide(t)).toMatchObject({ id: 'street', say: words.STEP_WORDS.street.again });
});

test('a new home without water does not send the guide back', () => {
  const t = own(start());
  lay(t, mainStreet(t));
  addPeople(t, 120);
  add(t, 'well');
  look(t);
  expect(guide(t)!.id).toBe('food');
  add(t, 'plot', { at: {} });
  look(t);
  expect(guide(t)!.id).toBe('food');
});

test('the guide waits for a building that is not ready, and says what it waits for', () => {
  const t = own(start());
  lay(t, mainStreet(t));
  addPeople(t, 120);
  add(t, 'well');
  const shop = add(t, 'food', { site: 50 });
  look(t);
  expect(guide(t)).toMatchObject({ id: 'food', task: words.WAIT_WORDS.site });
  expect(guide(t)!.tool).toBeUndefined();
  shop.site = 0;
  shop.staffed = false;
  expect(guide(t)).toMatchObject({ task: words.WAIT_WORDS.hands('food'), tool: 'plot' });
  shop.paused = true;
  expect(guide(t)!.task).toBe(words.WAIT_WORDS.paused);
  shop.paused = false;
  shop.staffed = true;
  shop.beats = [t.state.beats.push({ id: 900, tiles: t.map.start, broken: false })];
  shop.src = kindsOf(t, 'family')[0].id;
  expect(guide(t)!.task).toBe(words.STEP_WORDS.food.fetch);
  // Without a street no cart will ever come.
  Object.assign(shop, { x: 40, y: 40 });
  expect(guide(t)).toMatchObject({ task: words.WAIT_WORDS.street('food'), tool: 'street' });
});

test('the guide never waits for a kiln without hands', () => {
  const t = own(start());
  lay(t, mainStreet(t));
  addPeople(t, 120);
  add(t, 'well');
  add(t, 'food', { stock: { grain: 5 }, beats: [1] });
  add(t, 'claypit');
  add(t, 'forester');
  add(t, 'store', { stock: { clay: 20, wood: 5 } });
  const house = t.state.blds.find((b) => b.kind === 'family')!;
  house.staffed = false;
  look(t);
  expect(guide(t)).toMatchObject({ id: 'firing', task: words.WAIT_WORDS.hands('family'), tool: 'plot' });
  house.staffed = true;
  expect(guide(t)).toMatchObject({ id: 'firing', task: words.STEP_WORDS.firing.task });
});

test('in June the guide waits until the forecast was seen, or June is over', () => {
  const ready = () => {
    const t = own(start(2));
    lay(t, mainStreet(t));
    addPeople(t, STEP_COUNTS_TWO.people);
    for (const kind of ['well', 'food', 'claypit', 'forester', 'store', 'farm', 'farm', 'granary'] as const)
      add(t, kind);
    kindsOf(t, 'granary')[0].stock = { grain: 2000 };
    story(t).seen.push('step-ford');
    t.map.terrain = t.map.terrain.slice();
    t.map.terrain[t.map.gate] = 5; // the gate stands on farmland: the fields are reached
    return t;
  };
  const t = ready();
  goTo(t, 1);
  expect(guide(t)!.id).toBe('plates');
  sawForecast(t); // too early
  goTo(t, 3);
  expect(guide(t)!.id).toBe('harvest');
  sawForecast(t);
  expect(guide(t)!.id).toBe('bread');
  const late = ready();
  goTo(late, 4);
  expect(guide(late)!.id).toBe('bread');
});

test('episode 2 goes on to the temple, stage by stage', () => {
  const t = start(2);
  story(t).seen.push(
    ...['families', 'ford', 'farms', 'granary', 'plates', 'harvest', 'bread'].map((s) => `step-${s}`),
  );
  // Everything of the first steps is there.
  const ids = () => guide(t)!;
  own(t);
  lay(t, mainStreet(t));
  t.map.terrain = t.map.terrain.slice();
  t.map.terrain[t.map.gate] = 5;
  addPeople(t, GOALS_TWO.people - 6 * PEOPLE_PER_FLOOR);
  for (const kind of [
    'well',
    'food',
    'claypit',
    'forester',
    'store',
    'farm',
    'farm',
    'granary',
    'bakery',
  ] as const)
    add(t, kind);
  kindsOf(t, 'granary')[0].stock = { grain: 2000 };
  const conduit = t.state.blds.find((b) => b.kind === 'conduit')!;
  expect(ids()).toMatchObject({ id: 'conduit', task: words.WAIT_WORDS.street('conduit'), tool: 'street' });
  // From here on every building stands beside the main street.
  const [house] = kindsOf(t, 'family');
  const streetIsAbove = doorsOf(t, house).some((door) => door < house.y * t.map.size);
  const besideStreet = (b: Bld) =>
    Object.assign(b, { x: house.x, y: streetIsAbove ? house.y : house.y + 3 - BUILDINGS[b.kind].size });
  besideStreet(conduit);
  expect(ids()).toMatchObject({ id: 'conduit', task: words.STEP_WORDS.conduit.task });
  conduit.work!.running = true;
  conduit.staffed = false;
  expect(ids()).toMatchObject({ task: words.STAGE_WAITS.hands(WORKS.conduit[0].hands), tool: 'plot' });
  Object.assign(conduit, { staffed: true });
  conduit.work!.ticksLeft = MONTH;
  expect(ids().task).toBe(words.STAGE_WAITS.works(1));
  // The second stage lacks clay and wood. The store is empty, and one workshop needs months for it.
  Object.assign(conduit.work!, { done: 1, got: {} });
  expect(ids().task).toBe(words.STAGE_WAITS.goods('wood', 60, words.STAGE_HELP.slow()));
  const [bakery] = kindsOf(t, 'bakery');
  bakery.paused = true; // now there are hands for a second forester
  expect(ids()).toMatchObject({
    task: words.STAGE_WAITS.goods('wood', 60, words.STAGE_HELP.more('forester')),
    tool: 'forester',
  });
  bakery.paused = false;
  kindsOf(t, 'store')[0].stock = { wood: 60, clay: 40 };
  expect(ids().task).toBe(words.STAGE_WAITS.goods('clay', 40, words.STAGE_HELP.carts()));
  kindsOf(t, 'store')[0].stock = {};
  Object.assign(conduit.work!, { running: false, done: 1 });
  expect(ids().task).toBe(words.STEP_WORDS.conduit.next);
  conduit.work!.done = WORKS.conduit.length;
  look(t);
  expect(ids()).toMatchObject({ id: 'decent', tool: 'fountain' });
  add(t, 'fountain');
  expect(ids().tool).toBe('shrine');
  add(t, 'shrine');
  expect(ids().tool).toBe('goods');
  expect(tools(t)).toContain('goods');
  const shop = add(t, 'goods');
  expect(ids().task).toBe(words.STEP_WORDS.decent.plates);
  shop.stock = { pottery: 10 };
  expect(ids().task).toBe(words.STEP_WORDS.decent.wait);
  add(t, 'plot', { q: 2, floors: 2 });
  look(t);
  expect(ids()).toMatchObject({ id: 'temple', tool: 'temple' });
  const temple = (done: number) => besideStreet(setTemple(t, done));
  temple(0);
  expect(ids().task).toBe(words.STEP_WORDS.temple.start);
  temple(1);
  look(t);
  expect(ids()).toMatchObject({ id: 'roof', task: words.STEP_WORDS.roof.next });
  temple(GOALS_TWO.templeStage);
  for (const home of kindsOf(t, 'plot')) home.at = { water: 1 };
  look(t);
  expect(ids()).toMatchObject({ id: 'count', tool: 'plot' });
});

// ---------- tools ----------
test('tools come one by one, and at once when the guide needs them', () => {
  const t = own(start());
  expect(tools(t)).toEqual(FIRST_TOOLS);
  pass(t, 3 * TOOL_GAP);
  expect(tools(t)).toEqual(FIRST_TOOLS); // nothing done, nothing new
  lay(t, mainStreet(t));
  addPeople(t, 120);
  add(t, 'well');
  expect(tools(t)).toEqual([...FIRST_TOOLS, 'food']); // also in pause
  look(t);
  const opened: [string, number][] = [];
  let count = tools(t).length;
  add(t, 'food', { stock: { grain: 5 }, beats: [1] });
  add(t, 'claypit');
  add(t, 'forester');
  add(t, 'store', { stock: { clay: 1, wood: 1 } });
  onSale(t, 10);
  const from = t.state.tick;
  for (let i = 0; i < 8 * TOOL_GAP; i++) {
    pass(t, 1);
    if (tools(t).length > count) opened.push([tools(t)[count++], t.state.tick]);
  }
  expect(opened.map(([tool]) => tool).sort()).toEqual(['claypit', 'forester', 'kiln', 'round', 'store']);
  for (let i = 1; i < opened.length; i++)
    expect(opened[i][1] - opened[i - 1][1]).toBeGreaterThanOrEqual(TOOL_GAP);
  expect(opened[0][1] - from).toBeLessThanOrEqual(TOOL_GAP + STORY_EVERY);
});

test('all tools can be open from the start, and only those of the episode', () => {
  const t = start();
  openAllTools(t);
  expect(tools(t)).toContain('kiln');
  expect(tools(t)).not.toContain('farm');
  t.startEpisode(2);
  expect(tools(t)).toEqual(expect.arrayContaining(['farm', 'bakery', 'temple', 'goods', 'shrine', 'kiln']));
  expect(new Set(tools(t)).size).toBe(tools(t).length);
  openAllTools(t, false);
  expect(tools(t)).not.toContain('temple');
});

// ---------- events and notices ----------
test('an event fires once at 4x speed and after a load', () => {
  const t = start(2);
  addPeople(t, 60);
  goTo(t, 1);
  pass(t, MONTH / 2);
  expect(known(t, 'dry-1')).toHaveLength(1);
  t.rebuild(true); // a loaded town shares its workers again, so this one does it too
  const again = loadTown(saveTown(t)).town!;
  for (const town of [t, again]) pass(town, 2 * MONTH);
  expect(known(again, 'dry-1')).toHaveLength(1);
  expect(JSON.stringify(again.state)).toBe(JSON.stringify(t.state));
  goTo(t, 13);
  expect(known(t, 'dry-2')).toHaveLength(1);
});

test('deeds are painted at once, other notices keep their distance, and no important one is lost', () => {
  const t = start();
  const total = 12;
  for (let i = 0; i < total; i++)
    for (const kind of ['news', 'important', 'deed'] as Notice['kind'][])
      story(t).queue.push({ key: `${kind}-${i}`, kind, text: 'x', tick: 0 });
  pass(t, NOTICE_GAP * total * 4);
  const deeds = wall(t).filter((n) => n.kind === 'deed');
  expect(deeds.at(-1)!.tick - deeds[0].tick).toBeLessThanOrEqual(total * STORY_EVERY);
  const ticks = wall(t)
    .filter((n) => n.kind !== 'deed')
    .map((n) => n.tick);
  for (let i = 1; i < ticks.length; i++) expect(ticks[i] - ticks[i - 1]).toBeGreaterThanOrEqual(NOTICE_GAP);
  const painted = keys(t);
  for (let i = 0; i < total; i++) {
    expect(painted).toContain(`important-${i}`);
    expect(painted).toContain(`deed-${i}`);
  }
  expect(painted.slice(total, 2 * total)).toEqual(Array.from({ length: total }, (_, i) => `important-${i}`));
  expect(story(t).queue).toHaveLength(0);
});

test('the paid debt is on the wall at once, also while the clock stands still', () => {
  const t = start();
  addPeople(t, 60);
  look(t);
  t.news.length = 0;
  t.payDebt();
  expect(keys(t).at(-1)).toBe('deed-debt');
  expect(t.news.map((n) => n.what)).toContain('notice');
});

test('a line about money that is no longer true is never painted', () => {
  const t = start();
  addPeople(t, 60);
  look(t); // the first deed is painted now, so the next notice waits
  t.state.money = -50;
  look(t);
  const [credit] = known(t, 'credit');
  expect(isStillTrue(t, credit)).toBe(true);
  t.state.money = 139;
  expect(isStillTrue(t, credit)).toBe(false);
  pass(t, 2 * NOTICE_GAP);
  expect(keys(t)).not.toContain('credit');
  t.state.money = -50;
  pass(t, 2 * NOTICE_GAP);
  expect(keys(t)).toContain('credit');
});

test('the food warning comes at four months, and again only after a good time', () => {
  const t = start();
  addPeople(t, 60);
  const withFood = (food: number) => runEvents({ ...factsOf(t, story(t)), food });
  const warnings = () => known(t, 'foodFirst').length;
  withFood(5);
  expect(warnings()).toBe(0);
  for (const food of [4, 3.5, 4.5, 3]) withFood(food);
  expect(warnings()).toBe(1);
  withFood(7);
  expect(warnings()).toBe(0); // it was not painted yet, and it is no longer true
  withFood(4);
  expect(warnings()).toBe(1);
  story(t).wall.push(...story(t).queue.splice(0));
  withFood(7);
  withFood(4);
  expect(warnings()).toBe(2);
  withFood(0.5);
  expect(known(t, 'foodLast')).toHaveLength(1);
});

test('the order from Pisae is met or missed, with the right number of loads', () => {
  const good = start(2);
  const before = good.state.money;
  onSale(good, ORDER.loads * LOAD);
  look(good);
  expect(goal(good, 'order')).toMatchObject({ state: 'done', now: ORDER.loads });
  expect(good.state.money).toBe(before + ORDER.reward);
  look(good);
  expect(good.state.money).toBe(before + ORDER.reward);

  const late = start(2);
  onSale(late, 4 * LOAD);
  goTo(late, ORDER.months);
  onSale(late, 2 * LOAD); // after the date
  expect(goal(late, 'order')).toMatchObject({ state: 'lost', now: 4 });
  expect(known(late, 'orderMissed')[0].text).toContain(`4 loads of ${ORDER.loads}`);
  expect(story(late).ended).toBe(false);
});

// ---------- the debt ----------
test('the debt is paid in one piece', () => {
  const t = start();
  t.state.money = DEBT.coins - 1;
  expect(t.payDebt()).toContain(String(DEBT.coins - 1));
  expect(t.state.money).toBe(DEBT.coins - 1);
  t.state.money = DEBT.coins + 20;
  expect(t.payDebt()).toBe('');
  expect(t.state.money).toBe(20);
  expect(goal(t, 'debt').state).toBe('done');
  expect(story(t).deeds).toEqual(['debt']);
  expect(t.payDebt()).toBe(words.PAY_DEBT.none);
});

test('an unpaid debt loses the small goal only', () => {
  const t = start();
  goTo(t, DEBT.months - 1);
  expect(goal(t, 'debt').state).toBe('open');
  expect(known(t, 'debtLast')).toHaveLength(1);
  goTo(t, DEBT.months);
  expect(goal(t, 'debt').state).toBe('lost');
  expect(story(t)).toMatchObject({ ended: false, ruined: false });
  addPeople(t, GOALS_ONE.plainPeople);
  onSale(t, GOALS_ONE.potteryLoads * LOAD);
  look(t);
  expect(story(t).ended).toBe(true);
  expect(report(t)!.lamps.find((lamp) => lamp.id === 'debt')!.lit).toBe(false);
});

// ---------- the end of an episode ----------
test('the last goal ends the episode one time', () => {
  const t = start();
  addPeople(t, GOALS_ONE.plainPeople);
  onSale(t, GOALS_ONE.potteryLoads * LOAD - 1);
  look(t);
  expect(report(t)).toBeNull();
  onSale(t, 1);
  t.news.length = 0;
  pass(t, 2 * MONTH);
  expect(t.news.filter((n) => n.what === 'end')).toHaveLength(1);
  expect(guide(t)).toMatchObject({ done: true });
  expect(familyStage(t)).toBe(3);
  const end = report(t)!;
  expect(end.numbers.map((n) => n.value)).toEqual([0, GOALS_ONE.plainPeople, EPISODES[1].start.coins]);
  // People who leave later do not take the goal away. Small goals stay open.
  removeAll(t, 'plot');
  look(t);
  expect(goal(t, 'plainPeople').state).toBe('done');
  expect(goal(t, 'debt').state).toBe('open');
  expect(report(t)!.numbers).toEqual(end.numbers);
});

test('episode 2 keeps the town of episode 1', () => {
  const t = start();
  const homes = addPeople(t, GOALS_ONE.plainPeople);
  onSale(t, GOALS_ONE.potteryLoads * LOAD);
  look(t);
  t.state.money = 200;
  t.state.blds.find((b) => b.kind === 'family')!.stock = { grain: 10 };
  t.startEpisode(2);
  expect(homes.every((home) => t.bld(home.id) === home)).toBe(true);
  // The old master took his coins, because nobody paid.
  expect(t.state.money).toBe(EPISODES[2].start.coins - DEBT.coins);
  expect(known(t, 'debtTaken')).toHaveLength(1);
  expect(stockOf(t, 'grain')).toBe(EPISODES[2].start.grainLoads * LOAD);
  expect(t.state.policy).toEqual(EPISODES[2].start.policy);
  expect(story(t)).toMatchObject({ episode: 2, card: 0, delivered: 0, debt: null, ended: false });
  expect(story(t).deeds).toContain('sale');
  expect(today(t)).toMatchObject({ month: 3, year: -27, part: 0 });
  expect(familyStage(t)).toBe(3);
  expect(tools(t)).toContain('kiln');
});

test('a rich town keeps its coins and its grain', () => {
  const t = start();
  t.payDebt();
  t.state.money = 4000;
  t.state.blds.find((b) => b.kind === 'family')!.stock.grain = 14 * LOAD;
  t.startEpisode(2);
  expect(t.state.money).toBe(4000);
  expect(stockOf(t, 'grain')).toBe(14 * LOAD);
});

/** A town for the count, with enough food in every version of the rules. */
function countTown(people: number, stage: number) {
  const t = start(2);
  addPeople(t, people);
  add(t, 'granary', { stock: { grain: (people / PEOPLE_PER_FLOOR) * GOALS_TWO.foodMonths + 100 } });
  setTemple(t, stage);
  return t;
}

test('the count on 1 December uses 8 months and 300 people', () => {
  expect(GOALS_TWO).toMatchObject({ people: 300, foodMonths: 8 });
  const t = countTown(GOALS_TWO.people, GOALS_TWO.templeStage);
  goTo(t, 8);
  pass(t, MONTH - 2);
  expect(story(t).ended).toBe(false); // November: all is there, but nobody counts
  goTo(t, 9);
  expect(today(t).month).toBe(12);
  expect(story(t).ended).toBe(true);
  expect(report(t)!.episode).toBe(2);
  const line = words.countLine({
    year: 2,
    people: 280,
    food: 5.52,
    roof: false,
    orderLeft: 0,
    orderSent: 0,
    beam: 'you',
  });
  for (const part of ['20 people', '2.5 months', 'no roof']) expect(line).toContain(part);
});

test('a missed count opens again next year', () => {
  const t = countTown(GOALS_TWO.people - 40, 2);
  goTo(t, 9);
  pass(t, MONTH - 1);
  expect(story(t).ended).toBe(false);
  expect(known(t, 'count-1')).toHaveLength(1);
  expect(known(t, 'count-1')[0].text).toContain('40 people too few');
  setTemple(t, GOALS_TWO.templeStage);
  addPeople(t, 40);
  goTo(t, 20);
  expect(story(t).ended).toBe(false);
  goTo(t, 21);
  expect(story(t).ended).toBe(true);
});

test('under -1000 coins the episode offers 1 January', () => {
  const t = start();
  addPeople(t, 20);
  t.state.money = RUIN;
  look(t);
  expect(ruin(t)).toBeNull();
  t.state.money = RUIN - 1;
  t.news.length = 0;
  look(t);
  expect(ruin(t)!.button).toContain('1 January');
  expect(t.news.filter((n) => n.what === 'end')).toEqual([{ what: 'end', id: 0, key: 'ruin' }]);
  // The panels stop the clock. If they are late, the story stays silent.
  t.news.length = 0;
  look(t);
  expect(t.news).toEqual([]);
});

// ---------- deeds, family house, hints ----------
test('there are twelve deeds, and each one happens once', () => {
  const t = start(2);
  expect(DEEDS).toHaveLength(12);
  story(t).cracked = true;
  t.state.money = 2000;
  story(t).debt = { coins: DEBT.coins, due: 99 };
  t.payDebt();
  for (let i = 0; i < 10; i++) add(t, 'plot', { q: 2, floors: 2, calm: SETTLE_MONTHS });
  add(t, 'kiln', { fire: { ticksLeft: 9 } });
  add(t, 'farm', { crop: { grown: 1, cut: 0.2, hands: 0 } });
  t.state.roads[t.map.gate] = 3;
  t.state.blds.find((b) => b.kind === 'conduit')!.work!.done = WORKS.conduit.length;
  expect(familyStage(t)).toBe(3);
  setTemple(t, WORKS.temple.length);
  onSale(t, 10);
  t.news.length = 0;
  look(t);
  look(t);
  expect([...story(t).deeds].sort()).toEqual([...DEEDS].sort());
  expect(t.news.filter((n) => n.what === 'deed')).toHaveLength(11); // the debt was paid before
  expect(familyStage(t)).toBe(4);
});

test('a stuck town gets a hint after two months, and at most two in an episode', () => {
  const t = start();
  const homes = addPeople(t, 60, { at: {}, q: 0 });
  const given = () => [...wall(t), ...story(t).queue].filter((n) => n.kind === 'hint');
  look(t);
  pass(t, STUCK_TICKS - STORY_EVERY);
  expect(given()).toHaveLength(0);
  pass(t, 2 * STORY_EVERY);
  expect(given().map((n) => n.key)).toEqual(['hint-water']);
  expect(given()[0].place).toBe(tileAt(t, homes[0].x, homes[0].y));
  pass(t, 5 * STUCK_TICKS);
  expect(story(t).hints).toBe(HINTS_PER_EPISODE);
});

test('a hint speaks only of what is there, and first of what the guide asks', () => {
  const t = own(start());
  lay(t, mainStreet(t));
  add(t, 'well');
  // Homes with water and without food. There is no food shop yet.
  addPeople(t, STEP_COUNTS_ONE.plots * PEOPLE_PER_FLOOR, { q: 0, floors: 1 });
  const hints = () => findHints(factsOf(t, story(t))).map(({ hint }) => hint);
  expect(hints()).not.toContain('food');
  expect(hints()).not.toContain('kiln');
  expect(hints()).toContain('plots');
  openAllTools(t);
  expect(hints()).toContain('kiln');
  add(t, 'food', { stock: { grain: 20 } });
  expect(hints()).toContain('food');
  // The guide stands at the pottery of the last step, so the kiln goes before the hungry homes.
  story(t).seen = STEPS_ONE.map(({ id }) => `step-${id}`).filter((key) => key !== 'step-grow');
  for (const kind of ['claypit', 'forester', 'store'] as const) add(t, kind);
  addPeople(t, 2 * GOALS_ONE.plainPeople);
  kindsOf(t, 'family')[0].staffed = true;
  expect(guide(t)!.tool).toBe('kiln');
  expect(hints()[0]).toBe('kiln');
});

test('a town that grows gets no hint', () => {
  const t = start();
  for (let i = 0; i < 8; i++) {
    add(t, 'plot', { floors: 1, at: {} });
    pass(t, STUCK_TICKS / 2);
  }
  expect(story(t).hints).toBe(0);
});

// ---------- the words ----------
/** Every sentence with its name. Lines that use numbers are tried with small, large and odd ones. */
function sentences(value: unknown, name: string): [string, string][] {
  if (typeof value === 'string') return [[name, value]];
  if (typeof value === 'function') {
    if (name === 'PAY_DEBT.short') return [[name, value(320)]];
    if (name === 'WAIT_WORDS.hands' || name === 'WAIT_WORDS.street') return [[name, value('food')]];
    const helps = Object.values(words.STAGE_HELP).map((help) => help('claypit'));
    if (name === 'STAGE_WAITS.goods') return helps.map((help) => [name, value('pottery', 30, help)]);
    if (name === 'STAGE_WAITS.coins') return helps.map((help) => [name, value(200, help)]);
    if (name.startsWith('MORE_PLATES')) return helps.map((help) => [name, value(help)]);
    if (name.startsWith('STAGE_HELP')) return [[name, value('claypit')]];
    if (/^(STAGE_WAITS|HUNGER_WORDS)/.test(name)) return [1, 10, 400].map((n) => [name, value(n)]);
    const beam = 'you';
    return [
      { year: 1, people: 40, food: 0.3, roof: false, orderLeft: 30, orderSent: 90, beam },
      { year: 2, people: 299, food: 7.4, roof: false, orderLeft: 20, orderSent: 0, beam },
      { year: 3, people: 1200, food: 12, roof: true, orderLeft: 120, orderSent: 20, beam },
    ].map((n) => [name, value(n)]);
  }
  if (value && typeof value === 'object')
    return Object.entries(value).flatMap(([key, part]) => sentences(part, `${name}.${key}`));
  return [];
}
const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;
const all = Object.entries(words).flatMap(([name, value]) =>
  ['GUIDE'].includes(name) ? [] : sentences(value, name),
);

test('no line is longer than 25 words, and no task longer than 12', () => {
  expect(all.length).toBeGreaterThan(150);
  for (const [name, text] of all) {
    expect(`${name}: ${countWords(text) <= 25}`).toBe(`${name}: true`);
    expect(text).not.toMatch(/undefined|NaN|\$\{|denarii| {2}/);
  }
  for (const [step, { say, again, ...tasks }] of Object.entries<words.StepWords>(words.STEP_WORDS))
    for (const [name, task] of Object.entries(tasks))
      expect(`${step}.${name}: ${countWords(task!) <= 12}`).toBe(`${step}.${name}: true`);
  for (const [name, task] of all)
    if (/^(STAGE_WAITS|MORE_PLATES|HUNGER_WORDS\.(farm|buy|wait|shop|empty))/.test(name))
      expect(`${name}: ${countWords(task) <= 12}`).toBe(`${name}: true`);
  const waits = Object.values(words.WAIT_WORDS).map((w) => (typeof w === 'string' ? w : w('food')));
  for (const task of [...waits, ...Object.values(words.AFTER_WORDS).map((after) => after.task)])
    expect(countWords(task)).toBeLessThanOrEqual(12);
});

// ---------- found in review 03 ----------
test('an empty town without credit for a plot offers 1 January', () => {
  const t = start();
  t.state.money = CREDIT + BUILDINGS.plot.cost;
  look(t);
  expect(ruin(t)).toBeNull();
  t.state.money--;
  look(t);
  expect(ruin(t)!.say).toBe(words.EMPTY_TOWN);
});

test('a plot that no family can reach does not keep an empty town open', () => {
  const t = start();
  t.payDebt();
  const size = ARRETIUM.size;
  t.pave([22 * size + 16]);
  expect(t.place('plot', 16, 23)).not.toBeNull();
  // The street of the gate ends at x = 2 in row 24, so more than ten tiles are missing.
  t.state.money = CREDIT + BUILDINGS.plot.cost - 1;
  look(t);
  expect(ruin(t)!.say).toBe(words.EMPTY_TOWN);

  // With a street to it somebody will come, also without a coin.
  const joined = start();
  joined.payDebt();
  joined.pave(Array.from({ length: 14 }, (_, i) => 24 * size + 3 + i));
  expect(joined.place('plot', 14, 25)).not.toBeNull();
  joined.state.money = CREDIT - 100;
  look(joined);
  expect(ruin(joined)).toBeNull();
  // One missing tile is no end while he can pay it.
  joined.remove(24 * size + 10);
  joined.state.money = CREDIT + STREET_COST;
  look(joined);
  expect(ruin(joined)).toBeNull();
  joined.state.money--;
  look(joined);
  expect(ruin(joined)!.say).toBe(words.EMPTY_TOWN);
});

test('the well step waits for water at all six plots', () => {
  const t = own(start());
  lay(t, mainStreet(t));
  add(t, 'well');
  addPeople(t, 2 * PEOPLE_PER_FLOOR);
  look(t);
  expect(story(t).seen).not.toContain('step-well');
  for (let i = 1; i < STEP_COUNTS_ONE.plots; i++) add(t, 'plot', { at: {} });
  look(t);
  expect(guide(t)).toMatchObject({ id: 'well', task: words.STEP_WORDS.well.more });
});

test('the guide does not wait for a shop without a round or without grain near it', () => {
  const t = own(start());
  lay(t, mainStreet(t));
  addPeople(t, STEP_COUNTS_ONE.plots * 2 * PEOPLE_PER_FLOOR, { q: 0 });
  add(t, 'well');
  const [house] = kindsOf(t, 'family');
  const shop = add(t, 'food', { x: house.x + 3, y: house.y + 2, beats: [], src: undefined });
  look(t);
  expect(guide(t)).toMatchObject({ task: words.STEP_WORDS.food.round, tool: 'round' });
  expect(tools(t)).toContain('round');
  shop.beats = [1];
  expect(guide(t)).toMatchObject({ task: words.STEP_WORDS.food.far, tool: 'food' });
  expect(guide(t)?.task).toContain('food shop near your house');
  shop.src = house.id;
  expect(guide(t)).toMatchObject({ task: words.STEP_WORDS.food.fetch });
});

test('a second temple goes through its stages again', () => {
  const t = start(2);
  const before = ['families', 'plates', 'harvest', 'conduit', 'decent', 'temple', 'roof'];
  story(t).seen = before.map((id) => `step-${id}`);
  setTemple(t, 0);
  const isDone = (id: string) => STEP_RULES[id as 'temple'].holds!(factsOf(t, story(t)));
  expect([isDone('temple'), isDone('roof')]).toEqual([false, false]);
  setTemple(t, 1);
  expect([isDone('temple'), isDone('roof')]).toEqual([true, false]);
  setTemple(t, GOALS_TWO.templeStage);
  expect(isDone('roof')).toBe(true);
});

test('farm and granary are open in the first March of episode 2', () => {
  expect(tools(start(2))).toEqual(expect.arrayContaining(['farm', 'granary']));
});

test('an empty field is no harvest', () => {
  const t = start(2);
  const farm = add(t, 'farm', { crop: { grown: 0, cut: 0.2, hands: 0 } });
  look(t);
  expect(story(t).deeds).not.toContain('harvest');
  farm.crop!.grown = 1;
  look(t);
  expect(story(t).deeds).toContain('harvest');
});

test('a new episode keeps the grain on the carts in the count, and the merchant takes his old offer back', () => {
  const t = start();
  const units = EPISODES[2].start.grainLoads * LOAD;
  const [house] = kindsOf(t, 'family');
  house.stock.grain = units - 80;
  const walk = { path: [t.map.gate], i: 0, t: 0, wait: 0, bld: house.id, carry: 'grain' as const };
  t.state.walkers.push({ ...walk, id: 900, job: 'cart', units: 80 });
  const merchant = { ...walk, id: 901, job: 'merchant' as const, units: 40, place: house.id };
  t.state.walkers.push(merchant);
  t.startEpisode(2);
  expect(house.stock.grain).toBe(units - 80);
  expect(merchant).toMatchObject({ carry: 'pottery', units: 0 });
});

test('each August people walk to the open temple', () => {
  const t = start(2);
  const feasts = () => known(t, 'feast-1').length + known(t, 'feast-2').length;
  setTemple(t, WORKS.temple.length - 1);
  goTo(t, 5);
  expect(feasts()).toBe(0);
  setTemple(t, WORKS.temple.length);
  goTo(t, 17);
  goTo(t, 18);
  expect(feasts()).toBe(1);
});

// ---------- found in the first play ----------
test('the first card says the name of the player', () => {
  expect(words.CARD_TEXTS[1][0]).toContain('Vibius Figulus');
});

test('the wedding is a small order: it comes once, pays once, and is no lamp on the plate', () => {
  const ordered = (sold: number) => {
    const t = start();
    addPeople(t, 60);
    if (sold) onSale(t, sold);
    goTo(t, 10);
    return t;
  };
  expect(goals(ordered(0)).some(({ id }) => id === 'wedding')).toBe(false);
  const t = ordered(LOAD);
  expect(goal(t, 'wedding')).toMatchObject({ main: false, now: 0, of: WEDDING.loads, state: 'open' });
  const { money } = t.state;
  onSale(t, WEDDING.loads * LOAD);
  look(t);
  look(t);
  expect(t.state.money).toBe(money + WEDDING.reward);
  expect(goal(t, 'wedding').state).toBe('done');
  expect(known(t, 'weddingMet')).toHaveLength(1);
  addPeople(t, GOALS_ONE.plainPeople);
  onSale(t, GOALS_ONE.potteryLoads * LOAD);
  look(t);
  expect(report(t)!.lamps.map(({ id }) => id)).toEqual(['main', 'debt', 'settled']);

  const late = ordered(LOAD);
  goTo(late, WEDDING.due);
  expect(goal(late, 'wedding').state).toBe('lost');
  expect(known(late, 'weddingMissed')).toHaveLength(1);
});

test('the food goal knows December from August on', () => {
  const t = start(2);
  addPeople(t, 60);
  goTo(t, 4);
  expect(goal(t, 'food').expected).toBeUndefined();
  goTo(t, 5);
  // The goals are drawn often, so they never work it out themselves.
  expect(goal(t, 'food').expected).toBeNull();
  forecast(t);
  expect(goal(t, 'food').expected).toBeGreaterThanOrEqual(0);
  expect(goal(t, 'people').expected).toBeUndefined();
  goTo(t, 9);
  expect(goal(t, 'food').expected).toBeUndefined();
});

/** Far in episode 2: everything stands, and the guide asks for the next stage of the temple. */
function templeTown(people: number, grain: number) {
  const t = own(start(2));
  lay(t, mainStreet(t));
  story(t).seen.push(
    ...STEPS_TWO.filter(({ id }) => id !== 'roof' && id !== 'count').map(({ id }) => `step-${id}`),
  );
  t.map.terrain = t.map.terrain.slice();
  t.map.terrain[t.map.gate] = 5;
  addPeople(t, people, { got: { food: 3, bread: 3, goods: 3, yard: 0, watch: 0 } });
  for (const kind of ['well', 'food', 'claypit', 'forester', 'store', 'farm', 'farm', 'bakery'] as const)
    add(t, kind);
  add(t, 'granary', { stock: { grain } });
  const [house] = kindsOf(t, 'family');
  Object.assign(setTemple(t, 1), { x: house.x, y: house.y });
  t.state.money = 1000;
  goTo(t, 18);
  return t;
}
test('food goes before the temple', () => {
  const fed = templeTown(300, 580);
  expect(guide(fed)).toMatchObject({ id: 'roof', task: words.STEP_WORDS.roof.next });
  const big = templeTown(700, 580);
  expect(guide(big)).toMatchObject({ id: 'hunger', tool: 'farm' });
  const empty = templeTown(300, 0);
  kindsOf(empty, 'family')[0].stock.grain = 40;
  expect(guide(empty)!.id).toBe('hunger');
  const [first, second, third] = kindsOf(fed, 'plot');
  for (const home of [first, second, third]) home.hungry = 1;
  expect(guide(fed)).toMatchObject({ task: words.HUNGER_WORDS.shop, tool: 'food' });
  for (const home of [first, second, third]) home.hungry = 0;
  expect(guide(fed)!.id).toBe('roof');
  // One late cart is nothing to speak about, but two months are.
  second.hungry = 1;
  expect(guide(fed)!.id).toBe('roof');
  second.hungry = 2;
  second.x = 9;
  expect(guide(fed)).toMatchObject({ id: 'hunger', place: tileAt(fed, second.x, second.y) });
});

test('another food shop is no answer when the shop of these homes is empty', () => {
  const t = templeTown(300, 580);
  const [shop] = kindsOf(t, 'food');
  const street = tileAt(t, 1, 24);
  t.state.beats.push({ id: 900, tiles: [street], broken: false });
  shop.beats = [900];
  const [home] = kindsOf(t, 'plot');
  home.hungry = 2;
  t.homesAt.set(street, [home.id]);
  t.bld = (id) => t.state.blds.find((b) => b.id === id);
  shop.stock = {};
  expect(guide(t)).toMatchObject({ id: 'hunger', task: words.HUNGER_WORDS.empty });
  expect(guide(t)!.tool).toBeUndefined();
  // He has food and he knows the door: he only has to come.
  shop.stock = { grain: 100 };
  expect(guide(t)).toMatchObject({ task: words.HUNGER_WORDS.coming });
  expect(guide(t)!.tool).toBeUndefined();
  // Another home lies on no round.
  const missed = kindsOf(t, 'plot')[1];
  missed.hungry = 3;
  expect(guide(t)).toMatchObject({
    task: words.HUNGER_WORDS.shop,
    tool: 'food',
    place: tileAt(t, missed.x, missed.y),
  });
  missed.hungry = 0;
  shop.staffed = false;
  expect(guide(t)).toMatchObject({ task: words.WAIT_WORDS.hands('food'), tool: 'plot' });
});

test('the guide asks for a kiln only when all kilns work and there are hands for it', () => {
  const t = templeTown(300, 580);
  story(t).seen = story(t).seen.filter((key) => key !== 'step-plates');
  t.state.tick = story(t).began * MONTH + 1;
  kindsOf(t, 'family')[0].staffed = true;
  const kiln = add(t, 'kiln', { staffed: false });
  add(t, 'claypit');
  const task = (help: string) => words.MORE_PLATES[2](help);
  expect(guide(t)).toMatchObject({ id: 'plates', task: task(words.STAGE_HELP.hands('kiln')), tool: 'plot' });
  kiln.paused = true;
  expect(guide(t)!.task).toBe(task(words.STAGE_HELP.paused('kiln')));
  Object.assign(kiln, { paused: false, staffed: true });
  const homes = kindsOf(t, 'plot');
  expect(guide(t)!.tool).toBe('plot');
  // Now there are ten hands without work.
  for (const b of kindsOf(t, 'bakery')) b.paused = true;
  for (const home of homes.slice(0, 15)) home.floors = 3;
  expect(guide(t)).toMatchObject({ task: task(words.STAGE_HELP.more('kiln')), tool: 'kiln' });
});

test('a well that is not finished is a reason to wait, not to place another one', () => {
  const t = own(start());
  lay(t, mainStreet(t));
  const plots = addPeople(t, STEP_COUNTS_ONE.plots * 2 * PEOPLE_PER_FLOOR, { at: {} });
  expect(plots).toHaveLength(STEP_COUNTS_ONE.plots);
  const well = add(t, 'well', { site: 40 });
  expect(guide(t)).toMatchObject({ id: 'well', task: words.WAIT_WORDS.site });
  well.site = 0;
  expect(guide(t)).toMatchObject({ id: 'well', task: words.STEP_WORDS.well.more });
});

test('when all is there the sign writer offers to count before December', () => {
  const t = templeTown(300, 580);
  const offer = () => guide(t)!.counts ?? false;
  expect(offer()).toBe(false);
  expect(t.countNow()).toBe(false);
  const [temple] = kindsOf(t, 'temple');
  temple.work!.done = GOALS_TWO.templeStage;
  expect(offer()).toBe(true);
  const [house] = kindsOf(t, 'family');
  const { grain } = house.stock;
  for (const b of t.state.blds) if (b.kind !== 'plot') b.stock.grain = 0;
  expect(offer()).toBe(false);
  expect(t.countNow()).toBe(false);
  house.stock.grain = grain! + 3000;
  expect(t.countNow()).toBe(true);
  expect(story(t)).toMatchObject({ ended: true, result: { months: 18 } });
  expect(report(t)).not.toBeNull();
  expect(offer()).toBe(false);
  // Episode 1 ends by itself.
  expect(start().countNow()).toBe(false);
});

test('a notice about food says the number of the top bar', () => {
  const t = start();
  const homes = addPeople(t, 100);
  kindsOf(t, 'family')[0].stock.grain = 39;
  look(t);
  const [notice] = known(t, 'foodFirst');
  expect(notice.text).toContain('Food for 3 more months');
  kindsOf(t, 'family')[0].stock.grain = 29;
  expect(noticeNow(t, notice)).toContain('Food for 2 more months');
  expect(homes.length).toBeGreaterThan(0);
});

test('a stage without enough coins is not the task', () => {
  const t = templeTown(300, 580);
  t.state.money = WORKS.temple[1].coins - 1;
  expect(guide(t)!.task).toContain(`costs ${WORKS.temple[1].coins} coins`);
});

test('the clay pit says that it stands beside the clay', () => {
  const t = start();
  const { size } = t.map;
  const clay = t.map.places.clay!;
  expect(whyNot(t, 'claypit', clay % size, Math.floor(clay / size))).toBe(PLACE_PROBLEMS.onClay);
});

test('a bakery that has made enough is no reason for a hint, a great work that waits is one', () => {
  const t = start(2);
  openAllTools(t);
  addPeople(t, 60);
  const bakery = add(t, 'bakery', { stock: { bread: 80 } });
  const hints = () => findHints(factsOf(t, story(t))).map(({ hint }) => hint);
  Object.assign(bakery, { x: 3, y: 24 });
  expect(hints()).not.toContain('waits');
  const conduit = kindsOf(t, 'conduit')[0];
  Object.assign(conduit.work!, { running: true, done: 1 });
  expect(hints()).toContain('stage');
});
