import { expect, test } from 'bun:test';
import { COMUM, FAESULAE, FREE_MAPS, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { PLANTS } from '../src/data/vines';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { note } from '../src/sim/coins';
import { add, countMade, flow } from '../src/sim/goods';
import { doorsOf } from '../src/sim/ground';
import {
  clearGrove,
  groveAt,
  plantGrove,
  plantsOf,
  pressAhead,
  pressHands,
  reachOfPress,
} from '../src/sim/groves';
import { Town } from '../src/sim/town';
import { playGroves } from '../tools/grove-law';
import { GROVE_JARS, GROVE_LAND, GROVE_LIFE, GROVE_ROAD } from './groveLaw';
import { TownLaw } from './law';
import { LAWS } from './laws';
import { buildPress } from './players/vines';
import { during, playWith } from './switches';

const RULES = { water: true, fields: true, vines: true };
playWith(RULES);

test('short random towns with presses keep all the laws, after every tick and after opening them again', () => {
  const counts: Record<string, number> = {};
  const reports: string[] = [];
  // Keep the original journeys on their own maps. Picking by the map count
  // moved 346 away from the marshes at Pisae and lost the pump.
  for (const [seed, map] of [
    [303, VALLEY],
    [337, RIVER_MOUTH],
    [344, COMUM],
    [346, RIVER_MOUTH],
    [303, FAESULAE],
  ] as const) {
    const one = playGroves(seed, 30, map);
    reports.push(...one.reports);
    for (const [what, n] of Object.entries(one.counts)) counts[what] = (counts[what] ?? 0) + n;
  }
  expect(reports).toEqual([]);
  for (const what of [
    'press',
    'plant',
    'clear',
    'raze press',
    'raze street',
    'burn',
    'ferry',
    'undo',
    'priorities',
    'pause',
    'arches',
    'pump',
    'trough',
    'sheep',
    'drain',
    'ditch',
    'quarry',
    'store',
    'farm',
    'sow',
    'wine',
    'oil',
    'coins',
  ])
    expect(counts[what] ?? 0, what).toBeGreaterThan(0);
}, 90000);

function grown(map = FREE_MAPS[0], kind: 'winePress' | 'olivePress' = 'winePress') {
  const t = new Town(map, 'freePlay');
  t.state.freePlay!.card = -1;
  t.state.money = 100000;
  const b = Object.assign(buildPress(t, kind)!, { site: 0 });
  for (const one of Object.values(t.state.freePlay!.groves!)) one.since -= 24;
  t.rebuild();
  return { t, b };
}

/** The laws watch this town. Then something is wrong with it, and nobody did it. */
function harm(t: Town, what: () => void, ticks = 0) {
  const watch = new TownLaw(t, LAWS);
  expect(watch.check(true)).toEqual([]);
  what();
  for (let i = 0; i < ticks; i++) t.step();
  return watch.check().join('\n');
}
/** A press whose people picked in the last autumn, in the winter after it. Its jars are closed. */
function winter() {
  const { t, b } = grown();
  while (today(t).month !== 12 || !b.press?.jars) {
    b.staffed = pressHands(t, b) > 0;
    t.step();
    t.news.length = 0;
  }
  return { t, b, tiles: plantsOf(t, b.id), jars: b.press.jars };
}

test('the laws see a vine that vanishes, one from nowhere, one that turns older or younger, and a wrong press', () => {
  const { t, b, tiles } = winter();
  const [tile] = tiles;
  const groves = t.state.freePlay!.groves!;
  const of = (one: number) => groveAt(t, one)!;
  const { since, picked } = of(tile);
  const back = () => {
    groves[tile] = { plant: 'vine', press: b.id, since, picked };
    t.rebuild();
  };
  const faults: [string, () => void][] = [
    ['is gone, and nobody took it', () => delete groves[tile]],
    ['came from nowhere', () => (groves[restOf()] = { plant: 'vine', press: 0, since: t.month() })],
    ['was planted in month', () => (of(tile).since -= 24)],
    ['was planted in month', () => (of(tile).since = t.month())],
    ['was picked in', () => delete of(tile).picked],
    ['belongs to no press', () => (of(tile).press = 999)],
  ];
  const restOf = () => reachOfPress(t, b.id).find((one) => !groves[one])!;
  for (const [says, fault] of faults) {
    const free = restOf();
    expect(harm(t, fault), says).toContain(says);
    delete groves[free];
    back();
  }
  // The same while time goes on.
  expect(harm(t, () => delete groves[tile], 1)).toContain('is gone, and nobody took it');
  back();
  // And after his own act: the new ones are not older than today.
  const watch = new TownLaw(t, LAWS);
  clearGrove(t, tiles);
  expect(watch.check()).toEqual([]);
  plantGrove(t, 'vine', tiles);
  for (const one of tiles) of(one).since -= 24;
  expect(watch.check().join()).toContain('is new and 24 months old');
});

test('the laws see jars that vanish, open too early, or fill by themselves', () => {
  const { t, b, jars } = winter();
  const press = b.press!;
  const shut = () => {
    press.jars = jars;
  };
  expect(harm(t, () => (press.jars = 0))).toContain(
    `${jars} jars of press ${b.id} are gone or open too early`,
  );
  shut();
  expect(harm(t, () => (press.jars = 0), 1)).toContain('are gone or open too early');
  shut();
  expect(harm(t, () => (press.jars += 5))).toContain('new jars from grapes for 0');
  shut();
  const early = () => {
    add(b, 'wine', jars);
    countMade(t, 'wine', jars);
    press.jars = 0;
  };
  expect(harm(t, early)).toContain('open too early');
  expect(harm(t, () => countMade(t, 'oil', 9))).toContain('oil came from olives for 0');
});

test('the laws see coins from nowhere, also with a line in the book', () => {
  const { t } = winter();
  const gift = (kind: 'sold' | 'taxes') => () => {
    t.state.money += 120;
    note(t, kind, 120);
  };
  expect(harm(t, () => (t.state.money += 120))).toContain('coins in the chest, and the book says');
  expect(harm(t, gift('sold'))).toContain('120 coins of sold, and nobody did anything');
  expect(harm(t, gift('taxes'))).toContain('120 coins of taxes, and nobody did anything');
  expect(harm(t, gift('sold'), 1)).toContain('120 coins of sales for loads of');
});

test('a second harvest after Undo is seen, and so is work where no cart can come', () => {
  const { t, b, tiles } = winter();
  const watch = new TownLaw(t, LAWS);
  const [tile] = tiles;
  // The season of the vines is over in December. This one goes back to October in his thoughts.
  const { picked } = groveAt(t, tile)!;
  t.state.tick -= 2 * MONTH;
  const late = new TownLaw(t, LAWS);
  clearGrove(t, [tile]);
  late.check();
  t.undo();
  delete groveAt(t, tile)!.picked;
  groveAt(t, tile)!.since -= 0;
  expect(late.check().join()).toMatch(/was picked (this season|in)/);
  groveAt(t, tile)!.picked = picked;
  t.state.tick += 2 * MONTH;
  expect(watch).toBeDefined();
  // The street to the gate goes, and yet somebody works.
  const road = new TownLaw(t, [GROVE_ROAD]);
  road.check();
  for (const door of doorsOf(t, b)) t.state.roads[door] = 0;
  t.rebuild(true);
  road.check();
  while (t.state.tick % MONTH < 200) t.step();
  road.check();
  b.press!.work += 1;
  t.state.tick++;
  expect(road.check().join()).toContain('no cart can come');
});

test('the look ahead of a press is what its people make in fourteen months, from any month', () => {
  for (const map of FREE_MAPS)
    for (const kind of ['winePress', 'olivePress'] as const) {
      const { good } = PLANTS[kind === 'winePress' ? 'vine' : 'olive'];
      // These forecasts overlap. Watch one press through the end of the last forecast.
      const { t, b } = grown(map, kind);
      const openings = [0, 5, 7, 10];
      const forecasts = new Map<number, number>();
      const output: number[] = [];
      for (let month = 0; month < Math.max(...openings) + 14; month++) {
        if (openings.includes(month))
          forecasts.set(
            month,
            pressAhead(t, b, 14).goes.reduce((sum, units) => sum + units, 0),
          );
        for (let i = 0; i < MONTH; i++) {
          b.staffed = pressHands(t, b) > 0;
          t.step();
          b.stock[good] = 0;
        }
        t.news.length = 0;
        output.push(flow(t, good).made ? (t.state.flows[good]!.made.at(-1) ?? 0) : 0);
      }
      for (const from of openings) {
        const said = forecasts.get(from)!;
        const made = output.slice(from, from + 14).reduce((sum, units) => sum + units, 0);
        expect(
          Math.abs(said - made),
          `${map.key} ${kind} from month ${from}: ${said} and ${made}`,
        ).toBeLessThan(5);
        expect(made).toBeGreaterThan(20);
      }
    }
}, 60000);

test('without the switch no law of the vines is asked', () => {
  during({ vines: false }, () => {
    const t = new Town(FREE_MAPS[0], 'freePlay');
    expect([GROVE_LAND, GROVE_LIFE, GROVE_JARS].some((law) => law.isFor!(t))).toBe(false);
  });
});
