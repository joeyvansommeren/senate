// Farmhouses and the fields that the player lays around them.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { CROPS, FIELDS } from '../src/data/fields';
import { canBurn } from '../src/data/fire';
import { FARM, GOOD_DEFS, LOAD } from '../src/data/goods';
import { FREE_MAPS, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { WAGE } from '../src/data/rules';
import { SCENARIOS } from '../src/data/scenarios';
import { TERRAIN } from '../src/data/terrain';
import { FIELD_WORDS } from '../src/data/text/fields';
import { FREE_HUNGER } from '../src/data/text/freePlay';
import { PARTNER_DEFS } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { springsOf } from '../src/sim/aqueduct';
import { buildDesign } from '../src/sim/beautyBuildings';
import { gardenJobs } from '../src/sim/beautyCare';
import { sitesFor } from '../src/sim/beautySites';
import { frameBlock } from '../src/sim/blockFrame';
import { buildBlock, proposeBlock } from '../src/sim/blocks';
import { today } from '../src/sim/calendar';
import { digDitch, wetTiles } from '../src/sim/ditches';
import { forecast } from '../src/sim/farms';
import {
  changesOf,
  clearFields,
  farmYear,
  fieldAt,
  fieldLook,
  fieldsOf,
  firstCrop,
  firstHarvest,
  idleAfterHarvest,
  layFarm,
  previewClear,
  previewFarm,
  previewFields,
  reachOf,
  restOf,
  soilOf,
  sowFields,
  withoutFarm,
  yearWith,
} from '../src/sim/fields';
import { fieldWait, harvestOf, yearOf } from '../src/sim/fieldWork';
import { flow } from '../src/sim/goods';
import { placeProblem, xyOf } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { buildScenario } from '../src/sim/scenarioTown';
import { countWorkers, jobsOf, planStaff } from '../src/sim/staff';
import { tools } from '../src/sim/story';
import { newBuilding, Town } from '../src/sim/town';
import { tradeRows } from '../src/sim/trade';
import type { FieldCrop, Partner } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { wholeFields } from '../src/sim/wholeFields';
import { playFree } from './players/free';
import { Steward, TRADES } from './players/steward';
import { at, COAST, coast, MAIN, ready, SEA } from './small-coast';
import { during, playWith } from './switches';

playWith({ water: true, fields: true });
/** The coast: a farmhouse beside the street, with meadow and good land on both sides of it. */
function farm(x = 24, y = MAIN - 3, homes = 12) {
  const t = coast(homes);
  t.map = { ...COAST, terrain: COAST.terrain.slice(), height: COAST.height.slice() };
  t.rebuild(true);
  // Nobody leaves for hunger while we look at the fields.
  for (const b of t.state.blds) if (b.kind === 'plot') b.pantry = { grain: 9999 };
  return { t, house: ready(t, 'farmhouse', x, y) };
}
const square = (x: number, y: number, w: number, h: number) =>
  Array.from({ length: w * h }, (_, i) => at(x + (i % w), y + Math.floor(i / w)));
const live = (t: Town, months: number) => {
  for (let i = 0; i < months * MONTH; i++) t.step();
  t.news.length = 0;
};

test('a new town has farmhouses, and an old one keeps its farms', () => {
  const t = new Town(RIVER_MOUTH);
  // This map has no bank for a water wheel: see pump.test.ts.
  expect(tools(t)).toContain('farmhouse');
  for (const old of ['farm', 'beans'] as const) {
    expect(tools(t)).not.toContain(old);
    expect(placeProblem(t, old, 40, 24)).toBe('closed');
  }
  const before = during({ fields: false }, () => saveTown(new Town(RIVER_MOUTH)));
  const old = loadTown(before).town!;
  expect(tools(old)).toContain('farm');
  expect(tools(old)).not.toContain('farmhouse');
  expect(saveTown(old)).toBe(before);
});

test('a tile belongs to the nearest house with a free hand, and stays there', () => {
  const { t, house } = farm(20);
  const other = ready(t, 'farmhouse', 28, MAIN - 3);
  const all = square(17, MAIN - 6, 17, 3);
  const { tiles } = previewFields(t, 'wheat', all);
  const mine = (id: number) =>
    tiles.filter(({ farm: one }) => one === id).map(({ tile }) => xyOf(t, tile)[0]);
  expect(Math.max(...mine(house.id))).toBeLessThan(Math.min(...mine(other.id)));
  expect(sowFields(t, 'wheat', all)).toBe(true);
  // The first house is full after 40 tiles. Then its neighbour takes over, as far as he reaches.
  const more = square(17, MAIN - 3, 3, 3);
  sowFields(t, 'wheat', more);
  const owner = new Map(all.concat(more).map((tile) => [tile, fieldAt(t, tile)?.farm]));
  live(t, 2);
  t.pave([at(5, MAIN - 1)]);
  for (const [tile, id] of owner) expect(fieldAt(t, tile)?.farm).toBe(id);
  // Without its house a field goes to the other one, if that has hands and reaches it.
  t.remove(at(20, MAIN - 3));
  expect(fieldsOf(t, other.id).length).toBeGreaterThan(mine(other.id).length);
  expect(all.some((tile) => fieldAt(t, tile)?.farm === 0)).toBe(true);
  t.undo();
  for (const [tile, id] of owner) expect(fieldAt(t, tile)?.farm).toBe(id);
});

test('a stroke is one thing to take back, and its preview tells the truth', () => {
  const { t, house } = farm();
  const { money } = t.state;
  const [first, second] = [square(21, MAIN - 6, 9, 2), square(21, MAIN - 4, 3, 2)];
  const look = previewFields(t, 'wheat', first);
  expect(look.cost).toBe(18 * CROPS.wheat.coins);
  expect(look.gives.grain).toBeGreaterThan(0);
  const { farms } = changesOf(t, look);
  expect(farms).toHaveLength(1);
  t.beginStroke();
  sowFields(t, 'wheat', first);
  sowFields(t, 'wheat', second);
  t.endStroke();
  expect(money - t.state.money).toBe(24 * CROPS.wheat.coins);
  expect(farmYear(t, house.id)).toEqual(yearOf({ wheat: 24 }));
  // The same crop again costs nothing, and is nothing to do.
  expect(previewFields(t, 'wheat', first).why).not.toBe('');
  const change = previewFields(t, 'beans', first.slice(0, 4));
  expect(change.replaces).toHaveLength(4);
  t.undo();
  expect(t.state.freePlay!.fields).toEqual({});
  expect(t.state.money).toBe(money);
});

test('no more than the hands of the house, not on a street, not in the sea, and vegetables only on wet land', () => {
  const { t, house } = farm();
  const lack = (tile: number, crop: FieldCrop = 'wheat') => previewFields(t, crop, [tile]).tiles[0].lack;
  expect(lack(at(24, MAIN))).toBe('taken');
  expect(lack(at(5, 5))).toBe('house');
  expect(lack(at(24, MAIN - 5), 'vegetables')).toBe('water');
  expect(lack(at(24, SEA))).toBe('soil');
  sowFields(t, 'wheat', square(21, MAIN - 6, 9, 6));
  expect(fieldsOf(t, house.id)).toHaveLength(FIELDS.most);
  const left = square(21, MAIN - 6, 9, 6).find(
    (tile) => !fieldAt(t, tile) && t.buildingAt[tile] !== house.id,
  )!;
  expect(lack(left)).toBe('hands');
  // A street goes over a field, and Undo brings the field back.
  const tile = fieldsOf(t, house.id)[0];
  t.pave([tile]);
  expect(fieldAt(t, tile)).toBeUndefined();
  t.undo();
  expect(fieldAt(t, tile)?.crop).toBe('wheat');
  // Nobody builds on it by mistake.
  expect(placeProblem(t, 'well', ...xyOf(t, tile))).toBe('taken');
});

test('wheat grows from March, is cut tile by tile in June and July, and is sown again', () => {
  const { t, house } = farm();
  ready(t, 'granary', 11, MAIN - 3);
  sowFields(t, 'wheat', square(21, MAIN - 6, 7, 2));
  const looks = () => fieldsOf(t, house.id).map((tile) => fieldLook(t, tile)!);
  expect(looks().every(({ step }) => step === 0)).toBe(true);
  while (today(t).month < 6) t.step();
  expect(looks().every(({ step, isCut }) => step === 5 && !isCut)).toBe(true);
  const edge: number[] = [];
  while (today(t).month === 6) {
    t.step();
    const cut = looks().filter(({ isCut }) => isCut).length;
    if (cut !== edge.at(-1)) edge.push(cut);
    // The edge moves through the rows: what is cut lies together at the beginning.
    expect(looks().findIndex(({ isCut }) => !isCut)).toBe(cut === 14 ? -1 : cut);
  }
  expect(edge.length).toBeGreaterThan(5);
  while (today(t).month !== 8) t.step();
  expect(looks().every(({ isCut }) => isCut)).toBe(true);
  expect(flow(t, 'grain').made).toBe(Math.floor(14 * CROPS.wheat.units * FIELDS.soil.grass));
  while (today(t).month !== 4) t.step();
  expect(looks().every(({ isCut, step }) => !isCut && step > 0)).toBe(true);
});

test('in winter four people are enough, and a farmhouse pays nobody while nothing grows', () => {
  const hands = (counts: Parameters<typeof yearOf>[0]) => yearOf(counts).map((month) => month.hands);
  expect(hands({ beans: 13, wheat: 13, millet: 14 })).toEqual([4, 4, 10, 10, 10, 10, 10, 10, 10, 0, 4, 4]);
  expect(hands({ wheat: 40 })).toEqual([0, 0, 10, 10, 10, 10, 10, 0, 0, 0, 0, 0]);
  // Beans alone are no better than wheat alone, winter work or not: what a field earns after the wages of its year.
  const earns = (crop: 'beans' | 'wheat') => {
    const year = yearOf({ [crop]: FIELDS.most });
    const wages = year.reduce((sum, month) => sum + month.hands + month.helpers, 0) * WAGE;
    return ((FIELDS.most * CROPS[crop].units) / LOAD) * GOOD_DEFS[CROPS[crop].good].sells! - wages;
  };
  expect(earns('beans') / earns('wheat')).toBeLessThan(1.1);
  // What the town really gives and pays.
  const { t, house } = farm();
  sowFields(t, 'beans', square(21, MAIN - 6, 7, 1));
  const seen = new Map<number, number>();
  for (let i = 0; i < 12 * MONTH; i++) {
    t.step();
    if (i % MONTH === 400) seen.set(today(t).month, house.staffed ? jobsOf(t, house) : 0);
  }
  expect(seen.size).toBe(12);
  for (const [month, jobs] of seen) expect([month, jobs]).toEqual([month, hands({ beans: 7 })[month - 1]]);
});

test('three crops need nobody from the town, and one crop asks for help', () => {
  const three = yearOf({ beans: 13, wheat: 13, millet: 14 });
  expect(three.some(({ state }) => state === 'helpers')).toBe(false);
  expect(three.filter(({ state }) => state === 'idle').map(({ month }) => month)).toEqual([10]);
  expect(three.reduce((sum, { lost }) => sum + lost, 0)).toBe(0);
  const one = yearOf({ wheat: 40 });
  expect(one.filter(({ helpers }) => helpers).map(({ month, helpers }) => [month, helpers])).toEqual([
    [6, 20],
    [7, 20],
  ]);
  expect(one.reduce((sum, { lost }) => sum + lost, 0)).toBe(0);
  // Without help a part of it stands until it is lost.
  expect(yearOf({ wheat: 40 }, false).find(({ month }) => month === 7)!.lost).toBeGreaterThan(20);
});

test('what a farm gives against the old one: three crops on common ground a little more, for a longer year of work', () => {
  const three = { wheat: 13, beans: 13, millet: 14 } as const;
  const units = (counts: Partial<Record<FieldCrop, number>>, part: number) =>
    Object.entries(counts).reduce(
      (sum, [crop, tiles]) => sum + tiles * CROPS[crop as FieldCrop].units * part,
      0,
    );
  // One third of the land around a usual farmhouse is good, and the rest is grass.
  const common = (FIELDS.soil.good + 2 * FIELDS.soil.grass) / 3;
  expect(units(three, common)).toBeGreaterThan(FARM.harvest * 1.05);
  expect(units(three, common)).toBeLessThan(FARM.harvest * 1.35);
  // Good land matters, and water on grass does not make it the same.
  const wetGrass = FIELDS.soil.grass + FIELDS.water.grass;
  expect(wetGrass).toBeCloseTo(0.75);
  // Homes with a good table eat about two parts of bread for one of beans. A year of one house has both.
  const beans = three.beans * CROPS.beans.units;
  expect((units(three, 1) - beans) / beans).toBeGreaterThan(1.8);
  expect((units(three, 1) - beans) / beans).toBeLessThan(3.2);
  // No tile of beans is worth more coins than one of wheat.
  const { beans: pulse, grain } = GOOD_DEFS;
  expect(CROPS.beans.units * pulse.sells!).toBeLessThan(CROPS.wheat.units * grain.sells!);
  expect(CROPS.beans.units * three.beans).toBeLessThanOrEqual(FIELDS.beanShelf * LOAD);
});

test('one click gives a farm with the crop that ripens first, and room for a second one', () => {
  const { t: bare, house } = farm();
  expect(restOf(bare, house.id, 'wheat')).toHaveLength(FIELDS.most);
  const t = coast();
  const months = { 1: 'beans', 3: 'wheat', 6: 'millet', 8: 'beans', 11: 'beans' } as const;
  for (const [month, crop] of Object.entries(months)) {
    t.state.tick = ((Number(month) - 3 + 12) % 12) * MONTH;
    expect([month, firstCrop(t)]).toEqual([month, crop]);
  }
  t.state.tick = 0;
  const { money } = t.state;
  const plan = previewFarm(t, 24, MAIN - 3);
  const b = layFarm(t, 24, MAIN - 3)!;
  expect(money - t.state.money).toBe(plan.cost);
  expect(new Set(fieldsOf(t, b.id))).toEqual(new Set(plan.sown));
  // Good land and grass: as much as twenty tiles of good land give.
  const worth = plan.sown.reduce((sum, tile) => sum + FIELDS.soil[soilOf(t, tile)!], 0);
  expect(worth).toBeGreaterThanOrEqual(FIELDS.first);
  expect(worth).toBeLessThan(FIELDS.first + 1);
  expect(plan.sown.length).toBeLessThan(FIELDS.firstOnGrass);
  // All grass: more tiles, but some hands stay free for a second crop.
  expect(previewFarm(t, 11, MAIN - 3).sown).toHaveLength(FIELDS.firstOnGrass);
  const rest = restOf(t, b.id, 'millet');
  expect(rest).toHaveLength(FIELDS.most - plan.sown.length);
  expect(rest.some((tile) => fieldAt(t, tile))).toBe(false);
  expect(yearWith(t, b.id, 'millet')).toEqual(yearOf({ wheat: plan.sown.length, millet: rest.length }));
  t.undo();
  expect(t.state.money).toBe(money);
  expect(t.bld(b.id)).toBeUndefined();
  expect(t.state.freePlay!.fields).toEqual({});
});

test('the panel knows when a crop that is sown now is cut, and how full it is', () => {
  // Each crop, sown on the first day of a month, against a field that really grows.
  for (const crop of ['beans', 'wheat', 'millet'] as const)
    for (const month of [1, 4, 5, 6, 10, 12]) {
      const { t } = farm();
      t.state.tick = ((month - 3 + 12) % 12) * MONTH;
      const said = firstHarvest(t, crop);
      const tile = at(23, MAIN - 4);
      sowFields(t, crop, [tile]);
      let waited = 0;
      while (today(t).month !== said.month || waited < Math.floor(said.wait)) {
        live(t, 1);
        waited++;
      }
      expect([crop, month, waited]).toEqual([crop, month, said.wait]);
      const grown = fieldAt(t, tile)!.cut ? 1 : fieldAt(t, tile)!.grown / 1000;
      expect(Math.abs(grown - said.part), `${crop} ${month}`).toBeLessThan(0.05);
      expect(said.isNextYear).toBe(month + waited > 12);
    }
  const { t } = farm();
  t.state.tick = 2 * MONTH;
  expect(firstHarvest(t, 'vegetables')).toMatchObject({ month: 6, isNextYear: false, part: 1 });
  t.state.tick = 8 * MONTH;
  expect(firstHarvest(t, 'vegetables')).toMatchObject({ month: 4, isNextYear: true });
});

test('many fields go in one step, and the look at a house that goes is true', () => {
  const { t, house } = farm(20);
  const other = ready(t, 'farmhouse', 26, MAIN - 3);
  sowFields(t, 'wheat', square(17, MAIN - 6, 11, 3));
  live(t, 2);
  const row = square(17, MAIN - 6, 11, 1);
  const { tiles, grown } = previewClear(t, [...row, at(5, 5)]);
  expect(tiles).toEqual(row);
  expect(grown.every((part) => part > 0.5 && part <= 1)).toBe(true);
  const before = saveTown(t);
  clearFields(t, row);
  expect(row.some((tile) => fieldAt(t, tile))).toBe(false);
  t.undo();
  expect(saveTown(t)).toBe(before);

  const look = withoutFarm(t, house.id);
  expect(look.taken.length).toBeGreaterThan(0);
  expect(look.alone.length).toBeGreaterThan(0);
  t.remove(at(20, MAIN - 3));
  for (const { tile, farm: id } of look.taken) expect([tile, fieldAt(t, tile)!.farm]).toEqual([tile, id]);
  for (const tile of look.alone) expect(fieldAt(t, tile)!.farm).toBe(0);
  expect(look.taken.every(({ farm: id }) => id === other.id)).toBe(true);
});

test('a copy of a farm has the same crops, and its price', () => {
  const { t, house } = farm(13);
  sowFields(t, 'wheat', square(10, MAIN - 6, 9, 1));
  sowFields(t, 'beans', square(10, MAIN - 5, 9, 1));
  const block = frameBlock(t, at(13, MAIN - 3), at(15, MAIN - 1))!;
  expect(block.fields).toHaveLength(18);
  const plan = proposeBlock(t, block, at(24, MAIN - 3))!;
  expect(plan.problem).toBe('');
  expect(plan.cost.coins).toBe(BUILDINGS.farmhouse.cost + 18 * CROPS.wheat.coins);
  const { money } = t.state;
  const before = saveTown(t);
  expect(buildBlock(t, plan)).toBe(true);
  expect(money - t.state.money).toBe(plan.cost.coins);
  const copy = t.state.blds.at(-1)!;
  const crops = (id: number) => fieldsOf(t, id).map((tile) => fieldAt(t, tile)!.crop);
  expect(crops(copy.id)).toEqual(crops(house.id));
  t.undo();
  expect(t.state.money).toBe(money);
  expect(Object.keys(t.state.freePlay!.fields!)).toHaveLength(18);
  expect(JSON.parse(saveTown(t)).state.freePlay).toEqual(JSON.parse(before).state.freePlay);
});

test('after the first harvest he hears which crop fills the empty months, and only when they are empty', () => {
  const { t, house } = farm();
  ready(t, 'granary', 11, MAIN - 3);
  sowFields(t, 'wheat', square(21, MAIN - 6, 7, 2));
  while (today(t).month !== 7) {
    t.step();
    expect(idleAfterHarvest(t)).toBeUndefined();
  }
  // Millet that is sown in August or September gives nothing, so he waits until its season is over.
  while (today(t).month !== 10) {
    t.step();
    if (today(t).month !== 10) expect(idleAfterHarvest(t)).toBeUndefined();
  }
  // A town with one farm is short of grain. With two of them, and no fish or pork, it is time for beans.
  const millet = { farm: house.id, until: 3, crop: 'millet', months: 2 } as const;
  expect(idleAfterHarvest(t)).toEqual(millet);
  const { state } = t;
  const second = newBuilding(9001, 'farmhouse', 33, MAIN - 3);
  state.blds.push(second);
  t.rebuild();
  expect(idleAfterHarvest(t)).toEqual({ ...millet, crop: 'beans', months: 4 });
  state.blds.push(newBuilding(9002, 'landing', 7, SEA - 2));
  t.rebuild();
  expect(idleAfterHarvest(t)).toEqual(millet);
  state.blds.splice(-2);
  t.rebuild();
  live(t, 1);
  const said = () => t.state.freePlay!.seen.includes('secondCrop');
  expect(said()).toBe(true);
  sowFields(t, 'beans', square(21, MAIN - 4, 3, 2));
  sowFields(t, 'millet', square(27, MAIN - 4, 3, 2));
  expect(idleAfterHarvest(t)).toBeUndefined();
});

test('the guide fills the first farmhouse before he asks for a second one', () => {
  const t = new Town(VALLEY);
  let farms = 0;
  let asked = 0;
  const log = playFree(t, 24, 1, () => {
    const houses = t.state.blds.filter(({ kind }) => kind === 'farmhouse');
    // The newest one has its first field. All others were full before he asked for it.
    for (const { id } of houses.length > farms ? houses.slice(0, -1) : [])
      expect(restOf(t, id, 'millet').length).toBeLessThan(FIELDS.first / 2);
    farms = houses.length;
    if (t.state.freePlay!.seen.includes('secondCrop')) asked++;
  });
  expect(farms).toBeGreaterThan(1);
  expect(farms).toBeLessThan(4);
  expect(log.tasks.some(({ text }) => text === FREE_HUNGER.sow) || asked > 0).toBe(true);
});

test('a partner buys beans where there are farmhouses, and nowhere else', () => {
  const beans = (t: Town) => tradeRows(t).filter(({ good, way }) => good === 'beans' && way === 'sell');
  for (const map of FREE_MAPS) {
    const t = new Town(map);
    // He uses six loads a year, and takes half as many again when they are cheap.
    expect(beans(t).map(({ most }) => most)).toEqual([9 * LOAD]);
    const [{ partner }] = beans(t);
    expect(t.setTrade(partner, 'beans', { kind: 'sell', loads: 2 })).toBe('');
    expect(loadTown(saveTown(t)).town?.state).toEqual(t.state);
    // A town from before the farmhouses, and each scenario, has the trade that it had: bit for bit.
    const old = during({ fields: false }, () => saveTown(new Town(map)));
    const again = loadTown(old).town!;
    expect(again.rules.partners).toBe(PARTNER_DEFS);
    expect(beans(again)).toEqual([]);
    expect(again.setTrade(partner, 'beans', { kind: 'sell', loads: 2 })).not.toBe('');
  }
  expect(new Town(VALLEY, 'story').rules.partners).toBe(PARTNER_DEFS);
  for (const def of SCENARIOS) {
    const { rules } = buildScenario(def).town;
    for (const [name, { buys, sells }] of Object.entries(PARTNER_DEFS)) {
      const own = def.partners?.[name as Partner];
      expect(rules.partners[name as Partner]).toMatchObject({
        buys: own?.buys ?? buys,
        sells: own?.sells ?? sells,
      });
      // Who comes to an inn or a port comes to no scenario.
      if (PARTNER_DEFS[name as Partner].guest) continue;
      expect(rules.partners[name as Partner].buys.beans).toBe(own?.buys?.beans);
    }
  }
});

test('beds without water want nobody, and the panel says why the house rests', () => {
  const { t, house } = farm();
  t.map.terrain[at(20, MAIN - 6)] = TERRAIN.water;
  t.rebuild(true);
  digDitch(t, square(21, MAIN - 6, 5, 1));
  sowFields(t, 'vegetables', square(22, MAIN - 5, 4, 1));
  ready(t, 'granary', 11, MAIN - 3);
  live(t, 2);
  expect([jobsOf(t, house), fieldWait(t, house)]).toEqual([10, undefined]);
  for (const tile of square(21, MAIN - 6, 5, 1)) t.remove(tile);
  expect(fieldsOf(t, house.id)).toHaveLength(4);
  expect(jobsOf(t, house)).toBe(0);
  expect(fieldWait(t, house)?.text).toBe(FIELD_WORDS.dry);
  expect(harvestOf(t, house.id)).toMatchObject([{ crop: 'vegetables', brings: 0, lacks: 'water' }]);
  // Wheat beside them gives work again.
  sowFields(t, 'wheat', square(27, MAIN - 4, 3, 1));
  expect(jobsOf(t, house)).toBe(10);
});

test('a crop without a house stands until the winter, and who comes later cuts nothing of last year', () => {
  const { t } = farm();
  const all = square(21, MAIN - 6, 7, 2);
  sowFields(t, 'wheat', all);
  while (today(t).month !== 6) t.step();
  t.remove(at(24, MAIN - 3));
  const looks = () => all.map((tile) => fieldLook(t, tile)!);
  const isAll = (step: number, isCut: boolean) =>
    expect(new Set(looks().map((look) => `${look.step} ${look.isCut}`))).toEqual(
      new Set([`${step} ${isCut}`]),
    );
  expect(all.every((tile) => fieldAt(t, tile)!.farm === 0)).toBe(true);
  while (today(t).month !== 11) t.step();
  isAll(5, false);
  // Somebody builds there in November. The wheat of June is no harvest any more.
  while (today(t).month !== 12) t.step();
  t.step();
  live(t, 1);
  isAll(5, true);
  ready(t, 'farmhouse', 24, MAIN - 3);
  ready(t, 'granary', 11, MAIN - 3);
  while (today(t).month !== 4) t.step();
  expect(looks().every(({ step, isCut }) => step < 5 && !isCut)).toBe(true);
  expect(flow(t, 'grain').made).toBe(0);
  // And over a whole year nothing grows by itself.
  t.remove(at(24, MAIN - 3));
  live(t, 13);
  isAll(0, false);
  expect(flow(t, 'grain').made).toBe(0);
});

test('a farmhouse never burns, and a new one in its place works the same fields', () => {
  for (const kind of ['farm', 'farmhouse', 'pump'] as const) expect(canBurn(kind)).toBe(false);
  const { t } = farm();
  ready(t, 'granary', 11, MAIN - 3);
  sowFields(t, 'wheat', square(21, MAIN - 6, 7, 2));
  live(t, 1);
  t.remove(at(24, MAIN - 3));
  live(t, 1);
  const fields = Object.values(t.state.freePlay!.fields!);
  expect(fields.map(({ farm: id }) => id)).toEqual(Array(14).fill(0));
  expect(isWhole(JSON.parse(saveTown(t)).state, t.map)).toBe(true);
  const again = ready(t, 'farmhouse', 24, MAIN - 3);
  expect(fieldsOf(t, again.id)).toHaveLength(14);
  while (today(t).month !== 8) t.step();
  expect(flow(t, 'grain').made).toBeGreaterThan(0);
});

test('the panel promises what the town can bring in, and says what a harvest lacks', () => {
  // Few people: the field needs twenty helpers, and there are none.
  for (const [homes, x, lacks] of [
    [12, 24, undefined],
    [3, 24, 'hands'],
    // Only the house of the family takes his grain, and it is far.
    [12, 34, 'way'],
  ] as const) {
    const { t, house } = farm(x, MAIN - 3, homes);
    if (x === 24) ready(t, 'granary', 11, MAIN - 3);
    sowFields(t, 'wheat', square(x - 3, MAIN - 6, 9, 5));
    const [wheat] = harvestOf(t, house.id);
    expect(wheat.lacks, `${homes} homes`).toBe(lacks);
    const usual = wheat.brings;
    while (today(t).month !== 8) t.step();
    const real = flow(t, 'grain').made;
    // Rather a little too low, and never far too high.
    expect(usual, `${homes} homes: ${real}`).toBeLessThanOrEqual(real * 1.05);
    expect(usual, `${homes} homes: ${real}`).toBeGreaterThan(real * 0.8);
  }
});

test('the question of the harvest knows the grain of the farmhouses', () => {
  const { t } = farm();
  ready(t, 'granary', 11, MAIN - 3);
  sowFields(t, 'wheat', square(21, MAIN - 6, 9, 5));
  live(t, 2);
  const { help, work } = forecast(t);
  expect(help.grain).toBeGreaterThan(work.grain);
  while (today(t).month !== 12) t.step();
  expect(help.grain * LOAD).toBeCloseTo(flow(t, 'grain').made, -1);
});

test('a man goes round a rock over land that is not his own', () => {
  const { t, house } = farm();
  // The corner of his land is open only from outside.
  const corner = at(house.x - FIELDS.reach, house.y - FIELDS.reach);
  for (const tile of [corner + 1, corner + t.map.size]) t.map.terrain[tile] = TERRAIN.water;
  t.rebuild(true);
  expect(reachOf(t, house.id)).toContain(corner);
  expect(sowFields(t, 'wheat', [corner])).toBe(true);
  let arrived = false;
  for (let i = 0; i < 3 * MONTH; i++) {
    t.step();
    arrived ||= t.state.walkers.some((w) => w.job === 'farmer' && w.place === corner && w.left === 1);
  }
  expect(arrived).toBe(true);
});

test('a full shelf of beans never stops the grain', () => {
  const { t, house } = farm();
  const granary = ready(t, 'granary', 11, MAIN - 3);
  granary.orders = { beans: { kind: 'refuses', loads: 0 } };
  house.stock = { beans: 500, grain: 100 };
  live(t, 3);
  expect(house.stock.beans).toBe(500);
  expect(house.stock.grain).toBe(0);
});

test('a field on a meadow warns for the sheep that lose it', () => {
  const { t } = farm(20);
  // Only as much meadow as one flock needs, and the farmhouse beside it.
  for (const tile of square(16, 12, 8, 2)) t.map.terrain[tile] = TERRAIN.grass;
  const fold = ready(t, 'sheep', 24, MAIN - 2);
  const meadow = (fold.land ?? []).filter((tile) => tile > at(0, MAIN - 6));
  const look = previewFields(t, 'wheat', meadow);
  expect(changesOf(t, look).loses.map(({ id }) => id)).toEqual([fold.id]);
});

test('a garden that waited two months gets its gardeners before a harvest gets helpers', () => {
  // Thirty people: ten in the farmhouse, and twenty who have nothing else to do.
  const { t, house } = farm(24, MAIN - 3, 5);
  sowFields(t, 'wheat', square(21, MAIN - 6, 9, 5));
  while (today(t).month !== 6) t.step();
  const pieces = square(30, MAIN + 1, 3, 1).map((tile) => ({ kind: 'herbs' as const, tile }));
  expect(buildDesign(t, { roads: [], pieces })).toBeTruthy();
  const wanted = gardenJobs(t);
  expect(wanted).toBeGreaterThan(0);
  const spare = countWorkers(t) - planStaff(t).staffed.size;
  expect(spare).toBeGreaterThan(0);
  const helpers = (waits: number) => {
    t.state.freePlay!.gardensWait = waits;
    return planStaff(t).hands.get(house.id) ?? 0;
  };
  expect(helpers(2)).toBeLessThan(helpers(1));
  expect(helpers(1) - helpers(2)).toBeLessThanOrEqual(wanted);
});

test('water makes grass better, and vegetables are picked each month', () => {
  const { t, house } = farm();
  ready(t, 'granary', 11, MAIN - 3);
  t.map.terrain[at(20, MAIN - 6)] = TERRAIN.water;
  t.rebuild(true);
  const row = square(21, MAIN - 6, 5, 1);
  const dry = previewFields(t, 'wheat', [at(23, MAIN - 5)]).tiles[0].units;
  expect(digDitch(t, row)).toBe(true);
  expect(previewFields(t, 'wheat', [at(23, MAIN - 5)]).tiles[0].units).toBeGreaterThan(dry);
  expect(sowFields(t, 'vegetables', square(22, MAIN - 5, 5, 2))).toBe(true);
  expect(fieldsOf(t, house.id)).toHaveLength(10);
  const picked: number[] = [];
  for (let i = 0; i < 12; i++) {
    const before = flow(t, 'vegetables').made;
    live(t, 1);
    picked.push(flow(t, 'vegetables').made - before);
  }
  // The first month of a bed only grows. In December, January and February nothing does.
  expect(picked.filter((units) => units > 0).length).toBeGreaterThanOrEqual(7);
  expect(picked.slice(10)).toEqual([0, 0]);
});

test('nothing grows on a spring, and no save has a crop under an aqueduct', () => {
  const t = new Town(FREE_MAPS.find(({ key }) => key === 'arretium-open')!);
  const [spring] = springsOf(t.map);
  expect(previewFields(t, 'wheat', [spring.tile]).tiles[0].lack).toBe('taken');
  t.state.money = 1e5;
  const tile = [...t.map.terrain.keys()].find((one) => soilOf(t, one) && !t.buildingAt[one])!;
  t.state.freePlay!.fields = { [tile]: { crop: 'wheat', farm: 0, grown: 0, made: 0 } };
  t.rebuild();
  expect(fieldAt(t, tile)).toBeDefined();
  Object.assign(t.state.blds[0], { line: [tile] });
  expect(wholeFields(t.state, t.map)).toBe(false);
});

test('a wall may stand beside a crop, and a crop may be sown beside a wall', () => {
  const { t } = farm();
  sowFields(t, 'wheat', square(21, MAIN - 6, 4, 2));
  const wall = { kind: 'wall' as const, tile: at(22, MAIN - 6), across: at(23, MAIN - 6) };
  expect(sitesFor(t, [wall], new Set())).toBe('');
  t.state.freePlay!.pieces = [{ ...wall, id: t.state.next++ }];
  expect(isWhole(JSON.parse(saveTown(t)).state, t.map)).toBe(true);
});

test('a pump lifts water one level, and stands still without its two people', () => {
  const t = coast();
  t.map = { ...COAST, terrain: COAST.terrain.slice(), height: COAST.height.slice() };
  for (const b of t.state.blds) if (b.kind === 'plot') b.pantry = { grain: 9999 };
  for (const tile of square(20, 14, 2, 2)) t.map.terrain[tile] = TERRAIN.water;
  for (const tile of square(22, 10, 12, 10)) t.map.height[tile] = 1;
  t.rebuild(true);
  const cut = square(24, 15, 5, 1);
  expect(digDitch(t, cut)).toBe(false);
  t.pave(square(22, 17, 2, 1));
  const pump = ready(t, 'pump', 22, 15);
  expect(BUILDINGS.pump.jobs).toBe(2);
  expect(digDitch(t, cut)).toBe(true);
  const wet = () => wetTiles(t).has(at(26, 14));
  pump.staffed = true;
  expect(wet()).toBe(true);
  pump.staffed = false;
  expect(wet()).toBe(false);
  // Vegetables may be sown while it rests or is being built. They wait for the water.
  t.pave(square(27, 17, 1, 4));
  ready(t, 'farmhouse', 24, 17);
  const lack = () => previewFields(t, 'vegetables', [at(26, 14)]).tiles[0].lack;
  expect(lack()).toBeUndefined();
  expect(sowFields(t, 'vegetables', [at(26, 14)])).toBe(true);
  t.pause(pump.id, true);
  expect(lack()).toBe('water');
  const grown = () => fieldAt(t, at(26, 14))!.grown;
  live(t, 1);
  expect(grown()).toBe(0);
  t.pause(pump.id, false);
  let most = 0;
  for (let i = 0; i < 2 * MONTH; i++) {
    t.step();
    most = Math.max(most, grown());
  }
  expect(most).toBeGreaterThan(0);
  expect(t.state.freePlay!.irrigation!.ditches[0].pump).toBeDefined();
});

for (const map of FREE_MAPS)
  test(`${map.key}: a farm lives more than a year, and twice a month its save opens the same`, () => {
    const t = new Town(map);
    t.state.money = 2000;
    const { fields } = map.places as { fields?: number };
    const [fx, fy] = xyOf(t, fields ?? map.gate);
    let done = false;
    for (let far = 0; far < 14 && !done; far++)
      for (let x = fx - far; x <= fx + far && !done; x++)
        for (let y = fy - far; y <= fy + far && !done; y++) {
          if (placeProblem(t, 'farmhouse', x, y) !== 'street') continue;
          t.pave([at(0, 0)]);
          t.state.roads[y * map.size + x - 1] = 1;
          t.rebuild(true);
          done = !!layFarm(t, x, y);
          if (!done) t.state.roads[y * map.size + x - 1] = 0;
        }
    expect(done).toBe(true);
    const house = t.state.blds.find(({ kind }) => kind === 'farmhouse')!;
    sowFields(t, 'millet', restOf(t, house.id, 'millet').slice(0, 10));
    sowFields(t, 'beans', restOf(t, house.id, 'beans'));
    // Ten people without a home: only here.
    // To the second spring: each crop has been cut and sown again.
    for (let i = 0; i < 15 * MONTH; i++) {
      t.step();
      if (i % 420) continue;
      const text = saveTown(t);
      expect(loadTown(text).town?.state).toEqual(t.state);
    }
  }, 20000);

test('every scenario keeps the farms with which it was written', () => {
  for (const def of SCENARIOS) {
    const { town, problems } = buildScenario(def);
    expect(problems).toEqual([]);
    const hasFields = !!(def.features?.includes('beer') || def.features?.includes('vines'));
    expect(town.state.freePlay!.fields, def.id).toEqual(hasFields ? {} : undefined);
    expect(tools(town).includes('farmhouse'), def.id).toBe(hasFields);
    expect(tools(town).includes('farm'), def.id).toBe(!hasFields);
    expect(loadTown(saveTown(town)).town).not.toBeNull();
  }
});

test('a new town goes on in the same way after it was saved and opened, also many times', () => {
  const player = new Steward(RIVER_MOUTH, TRADES.wheat, { pause: 210 });
  const { t } = player;
  for (let i = 0; i < 26 * MONTH; i++) {
    if (i % 210 === 0) player.act();
    t.step();
    t.news.length = 0;
  }
  expect(Object.keys(t.state.freePlay!.fields!).length).toBeGreaterThan(40);
  const once = loadTown(saveTown(t)).town!;
  let often = loadTown(saveTown(t)).town!;
  for (let i = 0; i < 6 * MONTH; i++) {
    once.step();
    often.step();
    once.news.length = 0;
    often.news.length = 0;
    if (i % 611 === 5) often = loadTown(saveTown(often)).town!;
  }
  expect(saveTown(often) === saveTown(once)).toBe(true);
}, 20000);
