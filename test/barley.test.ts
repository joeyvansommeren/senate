// Barley, the mixed loaf, and the dry spring that both protect from. See docs/plan/19-barley.md.
import { expect, test } from 'bun:test';
import { CROPS, DROUGHT, FIELDS } from '../src/data/fields';
import { COMUM, FREE_MAPS, RIVER_MOUTH } from '../src/data/maps';
import { SCENARIOS } from '../src/data/scenarios';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { digDitch, previewDitch } from '../src/sim/ditches';
import { isDrySpring, isDryYear, isFirstBelowTheAlps, monthsSinceDry, stepDrought } from '../src/sim/drought';
import { unitsOf } from '../src/sim/fieldLand';
import {
  fieldAt,
  fieldLook,
  fieldsOf,
  firstCrop,
  harvestOf,
  previewFields,
  sowFields,
} from '../src/sim/fields';
import { yearOf } from '../src/sim/fieldWork';
import { beginFreePlay, freeNoticeNow } from '../src/sim/freePlay';
import { flow, stockOf } from '../src/sim/goods';
import { answerLoaf, isMixing, loafAsked } from '../src/sim/loaf';
import { eat, shelvesFor } from '../src/sim/meals';
import { loadTown, saveTown } from '../src/sim/save';
import { buildScenario } from '../src/sim/scenarioTown';
import { Town } from '../src/sim/town';
import type { FieldCrop, Good } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { Steward, TRADES } from './players/steward';
import { at, COAST, coast, MAIN, ready } from './small-coast';
import { during, playWith } from './switches';

playWith({ water: true, fields: true, barley: true, drought: true });
const square = (x: number, y: number, w: number, h: number) =>
  Array.from({ length: w * h }, (_, i) => at(x + (i % w), y + Math.floor(i / w)));
/** A farmhouse beside the street, a granary, and people who never leave for hunger. */
function farm(x = 24) {
  const t = coast();
  t.map = { ...COAST, terrain: COAST.terrain.slice(), height: COAST.height.slice() };
  t.rebuild(true);
  for (const b of t.state.blds) if (b.kind === 'plot') b.pantry = { grain: 9999 };
  const house = ready(t, 'farmhouse', x, MAIN - 3);
  ready(t, 'granary', 11, MAIN - 3);
  return { t, house };
}
const until = (t: Town, month: number) => {
  do t.step();
  while (today(t).month !== month || t.state.tick % MONTH !== 1);
  t.news.length = 0;
};
/** This spring is dry, whatever the chance says. */
const makeDry = (t: Town) => {
  until(t, DROUGHT.from);
  t.state.freePlay!.drought = { first: t.month(), last: t.month() };
};

test('only a new town knows barley and dry springs, and an older one stays as it was', () => {
  const t = new Town(RIVER_MOUTH);
  expect(t.rules.goods).toContain('barley');
  expect(t.state.freePlay).toMatchObject({ barley: true, drought: {} });
  for (const rules of [{ barley: false, drought: false }, { fields: false }]) {
    const before = during(rules, () => saveTown(new Town(RIVER_MOUTH)));
    const old = loadTown(before).town!;
    expect(old.rules.goods).not.toContain('barley');
    expect(old.state.freePlay!.drought).toBeUndefined();
    expect(previewFields(old, 'barley', [1]).why).not.toBe('');
    expect(saveTown(old)).toBe(before);
  }
  // Each switch works without the other.
  during({ barley: false }, () => {
    const dry = new Town(RIVER_MOUTH);
    expect([dry.rules.goods.includes('barley'), !!dry.state.freePlay!.drought]).toEqual([false, true]);
    expect(loadTown(saveTown(dry)).town).not.toBeNull();
  });
  during({ drought: false }, () => expect(new Town(RIVER_MOUTH).state.freePlay!.drought).toBeUndefined());
});

test('barley is the crop of poor ground: less than wheat on good land, more on grass, with fewer hands', () => {
  const { t } = farm();
  const [grass, good] = [at(20, MAIN - 6), at(29, MAIN - 4)];
  const units = (crop: FieldCrop, tile: number) => unitsOf(t, crop, tile, false);
  expect(units('barley', good)).toBeLessThan(units('wheat', good));
  expect(units('barley', grass)).toBeGreaterThan(units('wheat', grass));
  // As much as millet there, and no more: it wins by its hands and its safety.
  expect(units('barley', grass)).toBeCloseTo(units('millet', grass), 1);
  expect(CROPS.barley.reap).toBeLessThan(CROPS.wheat.reap);
  // Ripe ears fall: more than thirty tiles are too much for the one month of June, also with all helpers.
  const june = (tiles: number) => yearOf({ barley: tiles }).find(({ month }) => month === 6)!;
  expect(june(30).lost).toBe(0);
  expect(june(FIELDS.most).lost).toBeGreaterThan(5);
});

test('it is cut in June, lies in the granary as its own good, and never becomes grain', () => {
  const { t, house } = farm();
  until(t, 1);
  sowFields(t, 'barley', square(21, MAIN - 6, 7, 2));
  until(t, 7);
  expect(flow(t, 'barley').made).toBeGreaterThan(70);
  expect(flow(t, 'grain').made).toBe(0);
  // It has only the one month, and helpers come a day late. A tile may fall.
  const cut = fieldsOf(t, house.id).filter((tile) => fieldLook(t, tile)!.isCut);
  expect(cut.length).toBeGreaterThanOrEqual(13);
  expect(stockOf(t, 'barley')).toBeGreaterThan(0);
  expect(isWhole(JSON.parse(saveTown(t)).state, t.map)).toBe(true);
}, 20000);

test('homes without bread cook it before the grain, and it is no bread', () => {
  const home = coast().state.blds.find(({ kind }) => kind === 'plot')!;
  Object.assign(home, {
    floors: 2,
    pantry: { barley: 2, grain: 2 },
    meals: [],
    got: { ...home.got, food: 2 },
  });
  expect(eat(home, true)).toBe(true);
  expect(home.meals).toEqual(['barley']);
  expect(home.pantry).toMatchObject({ barley: 0, grain: 2 });
  // The shop asks for barley as far as there is some, and leaves the grain to the baker.
  const stock = { barley: 200, grain: 200 } as Partial<Record<Good, number>>;
  const shelves = (some: typeof stock) =>
    Object.fromEntries(
      shelvesFor({ bread: 0, grain: 20 }, { bread: 0, other: 0, any: 20 }, (good) => some[good] ?? 0, 3),
    );
  expect(shelves(stock)).toMatchObject({ barley: 60, grain: 0 });
  expect(shelves({ ...stock, barley: 25 })).toMatchObject({ barley: 25, grain: 35 });
  expect(shelves({ grain: 200 })).toMatchObject({ grain: 60 });
});

test('a dry spring takes a third of the wheat and the millet, little of the barley, and nothing beside a ditch', () => {
  const harvest = (crop: FieldCrop, isDry: boolean, isWet = false) => {
    const { t, house } = farm();
    if (isWet) {
      t.map.terrain[at(20, MAIN - 6)] = TERRAIN.water;
      t.rebuild(true);
      digDitch(t, square(21, MAIN - 6, 5, 1));
    }
    until(t, 1);
    sowFields(t, crop, square(21, MAIN - 5, 5, 1));
    if (isDry) makeDry(t);
    until(t, 5);
    const said = harvestOf(t, house.id)[0];
    until(t, 10);
    const units = [...fieldsOf(t, house.id)].reduce((sum, tile) => sum + fieldAt(t, tile)!.made / 1000, 0);
    return { units, said: said.dry ?? said.brings };
  };
  const part = (crop: FieldCrop, isWet = false) => {
    const dry = harvest(crop, true, isWet);
    // The panel says it in May already, and it is true.
    expect(Math.abs(dry.said - dry.units), crop).toBeLessThan(dry.units * 0.05);
    return dry.units / harvest(crop, false, isWet).units;
  };
  expect(part('wheat')).toBeGreaterThan(0.63);
  expect(part('wheat')).toBeLessThan(0.71);
  expect(part('millet')).toBeGreaterThan(0.63);
  expect(part('millet')).toBeLessThan(0.71);
  expect(part('barley')).toBeGreaterThan(0.93);
  expect(part('wheat', true)).toBe(1);
  expect(part('millet', true)).toBe(1);
}, 40000);

test('in a dry spring a ditch says before it is dug what it saves today, and less each week', () => {
  const { t } = farm();
  t.map.terrain[at(20, MAIN - 6)] = TERRAIN.water;
  t.rebuild(true);
  const line = square(21, MAIN - 6, 5, 1);
  until(t, 2);
  sowFields(t, 'wheat', square(21, MAIN - 5, 5, 1));
  expect(previewDitch(t, line).says).not.toContain('dry spring');
  makeDry(t);
  const now = () => Number(/Saves ([\d.]+)/.exec(previewDitch(t, line).says)?.[1] ?? 0);
  const inApril = now();
  expect(inApril).toBeGreaterThan(0);
  until(t, 5);
  expect(now()).toBeLessThan(inApril);
});

test('one spring in five is dry, never in the first two years, never two in a row, and never on Calm', () => {
  const first = new Set<number>();
  for (let game = 0; game < 40; game++) {
    const t = new Town(RIVER_MOUTH);
    beginFreePlay(t, `game ${game}`);
    const dry = Array.from({ length: 52 }, (_, year) => year).filter((year) => isDryYear(t, year));
    expect(dry.length).toBe(10);
    expect(dry[0]).toBeGreaterThan(1);
    first.add(dry[0]);
    for (const [i, year] of dry.entries()) if (i) expect(year - dry[i - 1]).toBeGreaterThan(1);
    // It takes nothing from the chance of the town, and whoever opens an old save finds the same weather.
    const again = loadTown(saveTown(t)).town!;
    expect(dry.every((year) => isDryYear(again, year))).toBe(true);
    const { seed } = t.state;
    t.state.tick = (12 * dry[0] + 1) * MONTH;
    t.state.money = DROUGHT.coins;
    stepDrought(t);
    expect([isDrySpring(t), t.state.seed]).toEqual([true, seed]);
  }
  // Below the Alps it rains more: one spring in eight, and the first notice says why.
  const lake = new Town(COMUM);
  const years = Array.from({ length: 82 }, (_, year) => year).filter((year) => isDryYear(lake, year));
  expect(years.length).toBe(10);
  // A poor town is spared, and hears the words when the first one comes.
  lake.state.money = DROUGHT.coins - 1;
  lake.state.tick = (12 * years[0] + 1) * MONTH;
  stepDrought(lake);
  expect(isDrySpring(lake)).toBe(false);
  lake.state.money = DROUGHT.coins;
  for (const [i, year] of years.slice(1, 3).entries()) {
    lake.state.tick = (12 * year + 1) * MONTH;
    stepDrought(lake);
    expect([isDrySpring(lake), isFirstBelowTheAlps(lake)]).toEqual([true, !i]);
  }
  // Nobody learns the years of a map by heart.
  expect([...first].sort()).toEqual([2, 3, 4, 5]);
  const calm = new Town(RIVER_MOUTH, 'freePlay', 'calm');
  expect(calm.state.freePlay!.drought).toBeUndefined();
});

test('the colour of the field, the sign writer and the end of it', () => {
  const { t } = farm();
  until(t, 2);
  const [dry, wet] = [at(23, MAIN - 4), at(24, MAIN - 4)];
  sowFields(t, 'wheat', [dry]);
  sowFields(t, 'barley', [wet]);
  makeDry(t);
  expect(fieldLook(t, dry)!.isThirsty).toBe(true);
  expect(fieldLook(t, wet)!.isThirsty).toBe(false);
  const heard = () => t.state.freePlay!.seen;
  until(t, 5);
  expect(heard()).toContain('drySpring');
  const warning = t.state.freePlay!.wall.find((row) => row.key === 'drySpring')!;
  expect(warning.text).toContain('wheat stands still');
  expect(freeNoticeNow(t, warning)).toContain('wheat grows slowly');
  expect(heard()).not.toContain('rainBack');
  until(t, 7);
  expect(monthsSinceDry(t)).toBe(3);
  expect(isDrySpring(t)).toBe(false);
  until(t, 8);
  expect(heard()).toContain('rainBack');
});

test('a beginner starts with wheat or millet, and barley waits for its own lesson', () => {
  const t = coast();
  const first = (month: number) => {
    t.state.tick = ((month - 3 + 12) % 12) * MONTH;
    return firstCrop(t);
  };
  expect([first(3), first(6), first(12)]).toEqual(['wheat', 'millet', 'beans']);
});

test('the baker asks once in each shortage, and the loaf takes half as much grain', () => {
  const player = new Steward(RIVER_MOUTH, TRADES.wheat, { people: 300 });
  const { t } = player;
  while (!t.state.blds.some((b) => b.kind === 'bakery' && b.staffed && !b.site) || t.month() < 24) {
    if (t.state.tick % player.ways.pause === 0) player.act();
    t.step();
    t.news.length = 0;
  }
  const take = (good: Good) => {
    for (const b of t.state.blds) if (b.kind !== 'plot') delete b.stock[good];
  };
  const granary = t.state.blds.find(({ kind }) => kind === 'granary')!;
  const orders = t.state.freePlay!.trade.orders;
  for (const list of Object.values(orders)) delete list.grain;
  const live = (days: number) => {
    for (let i = 0; i < days * 28; i++) t.step();
    t.news.length = 0;
  };
  take('grain');
  take('bread');
  granary.stock.barley = 200;
  live(3);
  expect(loafAsked(t)).toBe(true);
  expect(answerLoaf(t, true)).toBe(true);
  expect(answerLoaf(t, true)).toBe(false);
  granary.stock.grain = 40;
  // The books shift on the first of the month, so he counts from there.
  while (t.state.tick % MONTH !== 1) t.step();
  live(29);
  const [bread, grain, barley] = [
    t.state.flows.bread.made.at(-1)!,
    t.state.flows.grain.used.at(-1)!,
    t.state.flows.barley!.used.at(-1)!,
  ];
  expect(bread).toBeGreaterThan(20);
  expect(grain).toBeLessThan(bread * 0.65);
  expect(barley).toBeGreaterThan(bread * 0.35);
  expect(loadTown(saveTown(t)).town).not.toBeNull();
  // New grain: he bakes as before, and the next shortage may ask again.
  granary.stock.grain = 500;
  live(2);
  expect(isMixing(t)).toBe(false);
  expect(t.state.freePlay!.loaf).toBeUndefined();
});

for (const map of FREE_MAPS)
  test(`${map.key}: a town with all crops and a dry spring opens the same each month, for four years`, () => {
    const player = new Steward(map, TRADES.wheat, {
      pause: 210,
      crops: { wheat: 14, barley: 14, beans: 12 },
    });
    const { t } = player;
    for (let i = 0; i < 48 * MONTH; i++) {
      if (i % 210 === 0) player.act();
      if (i === 25 * MONTH + 5) t.state.freePlay!.drought = { first: 25, last: 25 };
      t.step();
      t.news.length = 0;
      if (i % MONTH !== 400) continue;
      expect(loadTown(saveTown(t)).town?.state, `month ${t.month()}`).toEqual(t.state);
    }
    expect(flow(t, 'barley').made).toBeGreaterThan(30);
  }, 60000);

test('only the brewer’s scenario has barley, none has dry springs, and their saves open', () => {
  for (const def of SCENARIOS) {
    const { id } = def;
    const t = buildScenario(def).town;
    expect(t.state.freePlay!.barley, id).toBe(def.features?.includes('beer') ? true : undefined);
    expect(t.state.freePlay!.drought, id).toBeUndefined();
    expect(loadTown(saveTown(t)).town, id).not.toBeNull();
  }
});
