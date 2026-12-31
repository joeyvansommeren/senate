import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { scenarioOf } from '../src/data/scenarios';
import { readScenario } from '../src/data/scenarios/read';
import file from '../src/data/scenarios/the-empty-chair.yaml';
import { SUPPER_PLACE } from '../src/data/text/beer';
import { MONTH } from '../src/data/year';
import { placePiece } from '../src/sim/beautyBuildings';
import { placeAtSupper, SUPPER_MEASURES } from '../src/sim/beerTables';
import { restOf, sowFields } from '../src/sim/fields';
import { stockOf } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, letterNow, scenarioReport, whyNotAnswer } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { roomFor } from '../src/sim/stores';
import { guide, tools } from '../src/sim/story';
import { sceneOf } from '../src/sim/story/facts';
import type { Town } from '../src/sim/town';
import { GOODS_BOOK, TownLaw } from './law';
import { BEER_PLANS } from './players/beer';
import { playScenario, type ScenarioPlan } from './players/scenario';
import { LOCAL_COUNT } from './scenarioLaw';

const def = scenarioOf('the-empty-chair');

function checkAt(plan: ScenarioPlan, month: number, check: (t: Town) => void) {
  let checked = false;
  playScenario(def, plan, 0, undefined, (t) => {
    if (t.month() !== month) return;
    check(t);
    checked = true;
  });
  expect(checked).toBe(true);
}

test('only a town with the brewer at Comum can ask for supper', () => {
  const problems = (patch: object) => readScenario({ ...(file as object), ...patch }).problems.join();
  expect(problems({ map: 'arretium-open' })).toContain('The brewer lives at Comum');
  expect(problems({ features: [] })).toContain('Add beer to features');
  const { town } = buildScenario(def);
  expect(tools(town)).toEqual(expect.arrayContaining(['farmhouse', 'brewhouse', 'bench']));
  expect(stockOf(town, 'beer') + stockOf(town, 'barley')).toBe(0);
  expect(town.rules.partners.mediolanum.sells.grain).toBe(5);
});

for (const plan of BEER_PLANS)
  test(`${plan.name}: reopen a kettle on the fire and reach the same last day`, () => {
    let winter = '';
    const run = playScenario(def, plan, 0, undefined, (t) => {
      expect(new TownLaw(t, [LOCAL_COUNT]).check(true)).toEqual([]);
      if (t.month() === 8) {
        expect(t.listOf('brewhouse', ['brewhouse'])[0].fire?.ticksLeft).toBeGreaterThan(0);
        winter = saveTown(t);
      }
    });
    const t = loadTown(winter).town!;
    expect(saveTown(t) === winter).toBe(true);
    // The winter letter, the spring trade order and the second harvest are still ahead.
    while (t.state.tick < def.months * MONTH && !scenarioReport(t)) {
      const letter = letterNow(t);
      if (letter) expect(t.answerLetter(plan.answers[letter.id])).toBe(true);
      else {
        if (t.state.tick % MONTH === 0) plan.act?.(t);
        t.step();
      }
    }
    expect(scenarioReport(t)?.isWon).toBe(true);
    expect(bookOf(t)!.told.chalk).toBeGreaterThan(8);
    expect(scenarioReport(t)).toEqual(run.report);
    expect(saveTown(t) === saveTown(run.town)).toBe(true);
  });

test('a bench in the old street cannot replace the one the wine sellers paid for', () => {
  let counted = false;
  playScenario(def, BEER_PLANS[0], 0, undefined, (t) => {
    if (!guide(t)?.counts) return;
    const old = sceneOf(t).homes.find((b) => b.y === 65 && b.beer)!;
    expect(placePiece(t, 'bench', tileAt(t, 107, 66))).toBeTruthy();
    expect(placeAtSupper(t)(old)).toBe('outside');
    expect(t.remove(tileAt(t, 107, 75))).toBe(true);
    expect(SUPPER_MEASURES.beerTables(sceneOf(t))).toBe(0);
    expect(t.countNow()).toBe(false);
    expect(t.undo()).toBe(true);
    expect(SUPPER_MEASURES.beerTables(sceneOf(t))).toBe(4);
    counted = t.countNow();
  });
  expect(counted).toBe(true);
});

test('an extra bench gives no family two places, and a missed meal takes a place away', () => {
  const run = playScenario(def, BEER_PLANS[1], 0, undefined, (t) => {
    if (!guide(t)?.counts) return;
    const f = sceneOf(t);
    expect(SUPPER_MEASURES.beerTables(f)).toBe(9);
    expect(placePiece(t, 'bench', tileAt(t, 112, 66))).toBeTruthy();
    expect(SUPPER_MEASURES.beerTables(f)).toBe(9);
    const home = f.homes.find((h) => placeAtSupper(t)(h) === 'ready')!;
    const food = home.got.food;
    home.got.food = 0;
    expect(placeAtSupper(t)(home)).toBe('hungry');
    expect(SUPPER_MEASURES.beerTables(f)).toBe(8);
    home.got.food = food;
    expect(t.countNow()).toBe(true);
  });
  expect(run.report?.isWon).toBe(true);
});

test('the neighbour can only sell two whole loads and both go in the books', () => {
  const { town: t } = buildScenario(def);
  while (t.state.freePlay!.card >= 0) t.nextCard();
  bookOf(t)!.letter = 'chair';
  const granary = t.listOf('granary', ['granary'])[0];
  const family = t.listOf('family', ['family'])[0];
  family.stock.grain = (family.stock.grain ?? 0) + roomFor(t, family, 'grain');
  const mind = letterNow(t)!.choices[0];
  const before = stockOf(t, 'grain');
  const law = new TownLaw(t, [GOODS_BOOK]);
  t.setOrder(granary.id, 'grain', { kind: 'refuses', loads: 0 });
  expect(whyNotAnswer(t, mind)).toContain('room');
  expect(t.answerLetter('mind')).toBe(false);
  expect(stockOf(t, 'grain')).toBe(before);
  t.setOrder(granary.id, 'grain', { kind: 'takes', loads: 12 });
  expect(t.answerLetter('mind')).toBe(true);
  expect(stockOf(t, 'grain')).toBe(before + 2 * LOAD);
  expect(law.check(true)).toEqual([]);
});

test('all barley with bought grain can count early but runs short on the last day', () => {
  const neighbours = BEER_PLANS[1];
  let offered = false;
  const { town, report } = playScenario(
    def,
    {
      ...neighbours,
      act(t) {
        if (t.month()) return neighbours.act!(t);
        const farm = t.listOf('farmhouses', ['farmhouse'])[0];
        expect(sowFields(t, 'barley', restOf(t, farm.id, 'barley'))).toBe(true);
        return true;
      },
    },
    0,
    undefined,
    (t) => {
      if (guide(t)?.counts) offered = true;
    },
  );
  expect(offered).toBe(true);
  expect(report?.isWon).toBe(false);
  expect(bookOf(town)!.result!.beerTables).toBeGreaterThanOrEqual(4);
  expect(bookOf(town)!.result!.foodMonths).toBeLessThan(4);
});

test('one bench and an all-barley field cannot carry the town on its opening stores', () => {
  const { town: t } = buildScenario(def);
  while (t.state.freePlay!.card >= 0) t.nextCard();
  const farm = t.listOf('farmhouses', ['farmhouse'])[0];
  expect(sowFields(t, 'barley', restOf(t, farm.id, 'barley'))).toBe(true);
  expect(t.place('brewhouse', 117, 68)).toBeTruthy();
  expect(placePiece(t, 'bench', tileAt(t, 107, 66))).toBeTruthy();
  while (t.month() < def.months && !t.state.freePlay!.ruined) {
    const letter = letterNow(t);
    if (letter) expect(t.answerLetter(BEER_PLANS[1].answers[letter.id])).toBe(true);
    if (t.countNow()) break;
    t.step();
  }
  expect(scenarioReport(t)?.isWon).toBe(false);
});

test('the last count cannot be bought by pulling down the old homes', () => {
  const fields = BEER_PLANS[0];
  const { report, town } = playScenario(
    def,
    {
      ...fields,
      act(t) {
        if (t.month() !== 12) return fields.act!(t);
        expect(t.setTrade('clavenna', 'beans', { kind: 'buy', loads: 2 })).toBe('');
        return true;
      },
    },
    0,
    undefined,
    (t) => {
      if (t.month() !== def.months - 1) return;
      while (t.state.tick < def.months * MONTH - 1) t.step();
      const old = sceneOf(t)
        .homes.filter((h) => h.y < 72)
        .sort((a, b) => a.q - b.q);
      expect(sceneOf(t).food).toBeLessThan(4);
      for (const h of old) {
        if (sceneOf(t).food >= 4) break;
        expect(t.remove(tileAt(t, h.x, h.y))).toBe(true);
      }
    },
  );
  const result = bookOf(town)!.result!;
  expect(result.foodMonths).toBeGreaterThanOrEqual(4);
  expect(result.beerTables).toBeGreaterThanOrEqual(4);
  expect(result.breadHomes).toBeGreaterThanOrEqual(4);
  expect(report?.isWon).toBe(false);
});

test('the first guide points to the farm, follows the grain order and honours Undo', () => {
  const { town: t } = buildScenario(def);
  while (t.state.freePlay!.card >= 0) t.nextCard();
  const farm = t.listOf('farmhouses', ['farmhouse'])[0];
  const place = tileAt(t, farm.x, farm.y);
  expect(guide(t)).toMatchObject({ tool: 'field', place });
  expect(t.remove(place)).toBe(true);
  expect(guide(t)?.tool).toBe('farmhouse');
  expect(t.undo()).toBe(true);
  const tiles = restOf(t, farm.id, 'millet');
  expect(sowFields(t, 'millet', tiles)).toBe(true);
  expect(guide(t)?.task).not.toContain('Lay fields');
  expect(sowFields(t, 'barley', tiles.slice(0, 12))).toBe(true);
  expect(guide(t)?.good).toBe('grain');
  t.order(() => t.setTrade('mediolanum', 'grain', { kind: 'buy', loads: 6 }));
  expect(guide(t)?.tool).toBe('brewhouse');
  t.undo();
  expect(guide(t)?.good).toBe('grain');
});

test('the guide asks for the missing shop, then lets four doors settle beside one bench', () => {
  checkAt(BEER_PLANS[0], 4, (t) => {
    expect(t.remove(tileAt(t, 106, 75))).toBe(true);
    expect(guide(t)?.tool).toBe('food');
    expect(t.undo()).toBe(true);
    expect(guide(t)?.tool).toBeUndefined();
    expect(guide(t)?.say).toContain('settle');
    expect(t.remove(tileAt(t, 107, 75))).toBe(true);
    expect(guide(t)?.tool).toBe('bench');
    expect(t.undo()).toBe(true);
  });
});

test('the guide can rescue a missed spring and warns when there is no harvest left', () => {
  const { town: t } = buildScenario(def);
  while (t.state.freePlay!.card >= 0) t.nextCard();
  const old = BEER_PLANS[1];
  t.setTrade('mediolanum', 'grain', { kind: 'buy', loads: 6 });
  while (t.month() < 16) {
    const letter = letterNow(t);
    if (letter) expect(t.answerLetter(old.answers[letter.id])).toBe(true);
    if (t.state.tick === 4 * MONTH) expect(guide(t)?.say).toContain('next June');
    t.step();
  }
  expect(guide(t)?.say).toContain('last harvest');
  expect(guide(t)?.tool).toBeUndefined();
});

test('a late supper promises only the last day, even after the farm goes', () => {
  const { town } = playScenario(def, BEER_PLANS[1], 0, undefined, (t) => {
    if (t.month() !== 24) return;
    const bench = tileAt(t, 107, 66);
    expect(t.remove(bench)).toBe(true);
    expect(t.remove(tileAt(t, 113, 66))).toBe(true);
    for (let i = 0; i < 40; i++) t.step();
    expect(t.undo()).toBe(true);
    expect(t.undo()).toBe(true);
    expect(t.remove(tileAt(t, 98, 76))).toBe(true);
    expect(guide(t)?.say).toContain('1 May 23 BCE');
    expect(guide(t)?.say).not.toContain('early');
    expect(guide(t)?.task).not.toContain('Sow');
  });
  expect(scenarioReport(town)?.isWon).toBe(true);
});

test('the guide asks for no second brewer when the beer is already at supper', () => {
  checkAt(BEER_PLANS[1], 11, (t) => {
    expect(bookOf(t)!.readySince).toBeDefined();
    expect(t.remove(tileAt(t, 117, 68))).toBe(true);
    expect(SUPPER_MEASURES.beerTables(sceneOf(t))).toBeGreaterThanOrEqual(4);
    expect(guide(t)?.tool).toBeUndefined();
    expect(guide(t)?.task).not.toContain('Brewhouse');
    expect(t.undo()).toBe(true);
  });
});

test('each home has a short line that distinguishes supper from keeping the old families', () => {
  for (const line of Object.values(SUPPER_PLACE)) expect(line.split(' ').length).toBeLessThanOrEqual(16);
  expect(SUPPER_PLACE.outside).toContain('supper');
});

test('the guide distinguishes a shop with a short round from one without a round', () => {
  checkAt(BEER_PLANS[0], 4, (t) => {
    const shop = t.listOf('food', ['food']).find((b) => b.y === 75)!;
    expect(shop.beats.length).toBe(1);
    const id = shop.beats[0];
    expect(t.changeBeat(id, [tileAt(t, 106, 76), tileAt(t, 107, 76)])).toBe(true);
    expect(guide(t)?.task).toContain('Redraw');
    expect(guide(t)?.tool).toBeUndefined();
    expect(t.undo()).toBe(true);
    t.dropBeat(id);
    expect(guide(t)?.tool).toBe('round');
    expect(guide(t)?.task).toContain('Draw a round');
    expect(t.undo()).toBe(true);
    expect(guide(t)?.tool).toBeUndefined();
  });
});

test('with three months left, a new family cannot take the place of a settled one', () => {
  checkAt(BEER_PLANS[0], 23, (t) => {
    expect(t.remove(tileAt(t, 104, 74))).toBe(true);
    expect(guide(t)?.say).toContain('settle in time');
    expect(guide(t)?.task).toContain('Undo');
    expect(guide(t)?.tool).toBeUndefined();
    expect(t.undo()).toBe(true);
    expect(guide(t)?.say).not.toContain('settle in time');
  });
});

test('a bench can reach an empty plot before any family moves in', () => {
  checkAt(BEER_PLANS[0], 2, (t) => {
    const plot = t.listOf('plot', ['plot']).find((b) => b.y === 74)!;
    expect(plot.live).toBe(false);
    expect(SUPPER_PLACE[placeAtSupper(t)(plot)]).not.toContain('this family');
  });
});
