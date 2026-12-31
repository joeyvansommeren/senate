// The whole of episode 2, in the town that the same player built in episode 1.
import { expect, setDefaultTimeout, test } from 'bun:test';
import { GOALS_TWO } from '../src/data/episodes/two';
import { MONTH } from '../src/data/year';
import { forecast } from '../src/sim/farms';
import { foodMonths } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { goals, ruin } from '../src/sim/story';
import type { Town } from '../src/sim/town';
import { lackingGoods } from '../src/sim/works';
import { type Diary, playEpisode, table } from './players/diary';
import { LOOP, type Plan, STAR } from './players/plans';
import { type Habits, newPlayer, SENSIBLE } from './players/player';
import { kinds } from './players/spots';

/** Whole episodes take a moment, and more so on a busy computer. */
setDefaultTimeout(20000);

const PLANS = [LOOP, STAR];
/** Months from 1 March of the first year to the second count on 1 December. The first one is 12 months before. When all is
 * there the sign writer counts sooner. */
const SECOND_COUNT = 33;
const FIRST_COUNT = SECOND_COUNT - 12;
/** From here on the first summer is over, and the town is big. */
const GROWN = 9;
const MAY = 3;
const DECEMBER = 9;

/** Episode 1 as usual, and then this other way to play. */
function secondEpisode(plan: Plan, habits: Partial<Habits> = {}) {
  const player = newPlayer(plan);
  playEpisode(player, 48);
  player.t.startEpisode(2);
  player.change(habits);
  return player;
}

/** Ticks that each stage of a great work waited for its goods. */
function countWaits(t: Town) {
  const waits = new Map<string, number>([['none', 0]]);
  const step = t.step.bind(t);
  t.step = () => {
    step();
    for (const b of t.state.blds) {
      if (!lackingGoods(b).length) continue;
      const key = `${b.kind} ${b.work!.done}`;
      waits.set(key, (waits.get(key) ?? 0) + 1);
    }
  };
  return waits;
}

/** The deepest fall of the number of people, as a part of the most before it. */
function deepestFall({ rows }: Diary) {
  let most = 0;
  let deepest = 0;
  for (const { n, people } of rows) {
    most = Math.max(most, people);
    if (n >= GROWN) deepest = Math.max(deepest, 1 - people / most);
  }
  return deepest;
}

for (const plan of PLANS)
  test(`the ${plan.name} player ends episode 2 between the first and the second count`, () => {
    const player = secondEpisode(plan);
    const diary = playEpisode(player, 60);
    console.log(`Episode 2, ${plan.name}\n${table(diary, 3)}`);
    expect(diary.ended).toBeGreaterThanOrEqual(FIRST_COUNT);
    expect(diary.ended).toBeLessThanOrEqual(SECOND_COUNT);
    expect(diary.lowest).toBeGreaterThan(-250);
    // The town does not breathe in and out.
    expect(deepestFall(diary)).toBeLessThan(0.3);
    // The great works take what the kilns bring.
    const late = diary.rows.filter((r) => r.n > 12);
    expect(Math.min(...late.map((r) => r.money))).toBeLessThan(200);
    expect(player.t.state.money).toBeLessThan(1500);
  });

for (const plan of PLANS)
  test(`a ${plan.name} player who only follows the guide has no wave of hunger, and no stage waits long`, () => {
    const player = newPlayer(plan, { byGuide: true, people: [160, 360] });
    playEpisode(player, 48);
    player.t.startEpisode(2);
    const waits = countWaits(player.t);
    const diary = playEpisode(player, 60);
    expect(diary.ended).toBeGreaterThanOrEqual(FIRST_COUNT);
    expect(diary.ended).toBeLessThanOrEqual(SECOND_COUNT);
    expect(diary.lowest).toBeGreaterThan(-250);
    expect(deepestFall(diary)).toBeLessThan(0.2);
    expect(Math.max(...waits.values()) / MONTH).toBeLessThan(3);
  });

for (const plan of PLANS)
  test(`slower ${plan.name} players end episode 2 before the fifth year`, () => {
    for (const pause of [200, 400]) {
      const player = newPlayer(plan, { pause });
      playEpisode(player, 48);
      player.t.startEpisode(2);
      const diary = playEpisode(player, 60);
      expect(diary.ended, `pause ${pause}`).toBeGreaterThan(0);
      expect(diary.ended, `pause ${pause}`).toBeLessThanOrEqual(45);
      expect(diary.lowest, `pause ${pause}`).toBeGreaterThan(-250);
    }
  });

// ---------- who goes to the fields? ----------
function june(plan: Plan, habits: Partial<Habits>) {
  const player = secondEpisode(plan, habits);
  playEpisode(player, DECEMBER);
  const order = goals(player.t).find((goal) => goal.id === 'order')!.state;
  return { order, food: foodMonths(player.t) };
}
for (const plan of PLANS)
  test(`the first June of the ${plan.name} player: bread, plates, or both`, () => {
    const help = june(plan, { harvest: 'help' });
    const work = june(plan, { harvest: 'work' });
    const both = june(plan, { harvest: 'help', prepares: true, buildsWorks: false });
    console.log(`June, ${plan.name}`, { help, work, both });
    expect([help.order, work.order, both.order]).toEqual(['lost', 'done', 'done']);
    expect(help.food).toBeGreaterThan(work.food + 2);
    expect(both.food).toBeGreaterThan(work.food + 2);
  });

test('the forecast is right within a month of food, if nothing more is built', () => {
  for (const plan of PLANS)
    for (const harvest of ['help', 'work'] as const) {
      const player = secondEpisode(plan);
      playEpisode(player, MAY);
      const town = player.t;
      const promise = forecast(town)[harvest];
      town.setPolicy({ harvest });
      while (town.month() < town.state.story!.began + DECEMBER) town.step();
      expect(Math.abs(foodMonths(town) - promise.months), `${plan.name} ${harvest}`).toBeLessThan(1);
    }
});

test('save and load in the middle of the harvest changes nothing', () => {
  const player = secondEpisode(LOOP);
  playEpisode(player, MAY + 1.5);
  const loaded = loadTown(saveTown(player.t)).town!;
  for (const t of [player.t, loaded]) for (let i = 0; i < 6 * MONTH; i++) t.step();
  expect(saveTown(loaded)).toBe(saveTown(player.t));
});

// ---------- players who do it another way ----------
test('a player who ignores the food loses people, and can still win later', () => {
  for (const plan of PLANS) {
    const player = secondEpisode(plan, { mindsFood: false });
    player.t.setPolicy({ buyBelow: 0 });
    const bad = playEpisode(player, 24);
    const people = bad.rows.map((r) => r.people);
    expect(people.at(-1)!, plan.name).toBeLessThan(Math.max(...people) * 0.6);
    expect(bad.ended || ruin(player.t)).toBeFalsy();
    player.change(SENSIBLE);
    expect(playEpisode(player, 120).ended, plan.name).toBeGreaterThan(0);
  }
});

const EXTREMES: [name: string, habits: Partial<Habits>][] = [
  ['lives from one kiln', { secondKiln: false }],
  ['builds far too many homes', { people: [700, 1200], reserve: 0 }],
];
for (const plan of PLANS)
  for (const [name, habits] of EXTREMES)
    test(`a ${plan.name} player who ${name} is never stuck`, () => {
      const player = newPlayer(plan, habits);
      playEpisode(player, 48);
      player.t.startEpisode(2);
      const diary = playEpisode(player, 40);
      expect(diary.ruined).toBe(false);
      if (diary.ended) return;
      player.change(SENSIBLE);
      expect(playEpisode(player, 160).ended).toBeGreaterThan(0);
    });

test('a player who loses the ford or the granary for a year goes on after the repair', () => {
  for (const plan of PLANS)
    for (const what of ['ford', 'granary'] as const) {
      const player = secondEpisode(plan);
      playEpisode(player, 12);
      const { t } = player;
      const [granary] = kinds(t, 'granary');
      expect(t.remove(what === 'ford' ? t.map.places.ford! - 1 : tileAt(t, granary.x, granary.y))).toBe(true);
      for (let i = 0; i < 12 * MONTH; i++) t.step();
      expect(ruin(t)).toBeNull();
      const diary = playEpisode(player, 140);
      expect(diary.ended, `${plan.name} ${what}`).toBeGreaterThan(0);
      expect(goals(t).find((goal) => goal.id === 'people')!.now).toBe(GOALS_TWO.people);
    }
});
