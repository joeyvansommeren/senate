import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { scenarioOf } from '../src/data/scenarios';
import { KNOT } from '../src/data/scenarios/knot';
import { BUILDING_CARDS, buildingCard } from '../src/data/text/cards';
import { COIN_WORDS } from '../src/data/text/coin';
import { WORKPLACE } from '../src/data/text/ui';
import { partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { coinQuestion, isCoinShort, strikeCoin } from '../src/sim/coin';
import { coinTotal } from '../src/sim/coins';
import { isBrown, landingsBelow, washerOf } from '../src/sim/gold';
import { foodUnits } from '../src/sim/goods';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, letterNow, scenarioGoals, scenarioReport, whyNotAnswer } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { guide } from '../src/sim/story';
import { freePlayTools } from '../src/sim/story/tools';
import type { Town } from '../src/sim/town';
import { mostLoads, ownGoods } from '../src/sim/trade';
import { isAt, scenarioSave } from '../src/ui/saveNames';
import { packTowns, unpackTowns } from '../src/ui/townFile';
import { COIN_STORY } from './coinLaw';
import { TownLaw } from './law';
import { KNOT_PLANS } from './players/knot';
import type { ScenarioPlan } from './players/scenario';
import { varied } from './players/starts';
import { LOCAL_COUNT } from './scenarioLaw';
import { elbow } from './towns';

const story = scenarioOf(KNOT.id);
const [mint, wool] = KNOT_PLANS;
const count = (t: Town, id: string) => scenarioGoals(t).find((g) => g.id === id)!.now;

function begin(plan: ScenarioPlan) {
  const t = varied(buildScenario(story).town, 7);
  while (t.state.freePlay!.card >= 0) t.nextCard();
  for (const order of plan.orders ?? []) expect(t.setTrade(...order)).toBe('');
  return t;
}

function play(t: Town, plan: ScenarioPlan, stop = () => false) {
  const law = new TownLaw(t, [LOCAL_COUNT, COIN_STORY]);
  while (bookOf(t)!.state === 'open' && !stop()) {
    if (t.state.tick > story.months * MONTH + 1) throw Error('Missed the count');
    const letter = letterNow(t);
    if (letter) expect(t.answerLetter(plan.answers[letter.id])).toBe(true);
    if (t.state.tick % MONTH === 0) {
      plan.act!(t);
      expect(law.check(true)).toEqual([]);
    }
    t.step();
    t.news.length = 0;
  }
  expect(law.check(true)).toEqual([]);
}

function sameFinish(t: Town, plan: ScenarioPlan) {
  const saved = saveTown(t);
  const copy = loadTown(saved).town!;
  expect(copy).toBeTruthy();
  expect(saveTown(copy) === saved).toBe(true);
  play(t, plan);
  play(copy, plan);
  expect(bookOf(t)!.state).toBe('won');
  expect(saveTown(copy) === saveTown(t)).toBe(true);
}

test('only the new bargain gives Comum the mint without a shortage', () => {
  const old = buildScenario(scenarioOf('the-white-oar')).town;
  expect(coinQuestion(old)).toBeUndefined();
  expect(strikeCoin(old, 'fish')).not.toBe('');
  const t = begin(mint);
  expect(coinQuestion(t)).toMatchObject({ isShort: false, canHalve: false });
  expect(freePlayTools(t)).not.toContain('mint');
  expect(strikeCoin(t, 'fish')).toBe('');
  expect(freePlayTools(t)).toContain('mint');
  expect(isCoinShort(t)).toBe(false);
  expect(landingsBelow(t)).toHaveLength(1);
});

test('the opening names the coin button and the Mint card explains what it strikes here', () => {
  expect(story.cards.join(' ')).toContain('Ledger');
  expect(story.cards.join(' ')).toContain(COIN_WORDS.question.later);
  expect(story.cards.join(' ')).toContain(COIN_WORDS.question.strike);
  expect(buildingCard('mint')).toBe(BUILDING_CARDS.mint);
  const about = buildingCard('mint', story.id)!.about;
  expect(about).not.toContain('shortage');
  expect(about).toContain('bronze');
  expect(about.split(' ').length).toBeLessThanOrEqual(30);
});

for (const plan of [
  wool,
  mint,
  { ...mint, name: 'bronze alone', answers: { ...mint.answers, road: 'wool' } },
]) {
  test(`Vettia accounts for each cord on both scales with ${plan.name}`, () => {
    const t = begin(plan);
    play(t, plan, () => t.month() === 1);
    if (plan.name === 'bronze alone') t.pause(washerOf(t)!.id, true);
    play(t, plan, () => t.month() === 11 && !!bookOf(t)!.letter);
    const { says, choices } = letterNow(t)!;
    expect(says).toContain(plan === wool ? 'the coin I bit' : 'a fish');
    expect(says).toContain('each cord');
    expect(says).toContain('both scales');
    expect(says).toContain('No coin was missing');
    expect(says.split(/\s+/).length).toBeLessThanOrEqual(55);
    expect(choices.length + 1).toBeLessThanOrEqual(4);
  });
}

test('the first wool cart must reach the gate, including across a save', () => {
  const t = begin(wool);
  // The town uses total trade receipts. No second export may count as wool.
  const exports = partnersOf(t.map).flatMap((p) =>
    t.rules.goods.filter((g) => mostLoads(t, p, g, 'sell')).map((g) => [p, g]),
  );
  expect(exports).toEqual([['clavenna', 'wool']]);
  play(t, wool, () => t.state.walkers.some((w) => w.trip?.load.wool));
  expect(t.state.walkers.some((w) => w.trip?.load.wool)).toBe(true);
  expect(count(t, 'bags')).toBe(0);
  expect(count(t, 'wool')).toBe(0);
  sameFinish(t, wool);
  expect(t.state.freePlay!.trade.paid).toBeGreaterThanOrEqual(10 * LOAD);
  expect(count(t, 'bags')).toBe(10);
  expect(count(t, 'die')).toBe(0);
  expect(count(t, 'clear')).toBe(0);
});

test('the bronze in the pans bears the chosen picture after a save at the mint or in the letter', () => {
  const t = begin(mint);
  play(t, mint, () => t.month() === 1);
  expect(t.state.freePlay!.coin!.worked).toBeGreaterThan(0);
  const copy = loadTown(saveTown(t)).town!;
  play(copy, mint, () => bookOf(copy)!.letter === 'pledge');
  expect(letterNow(copy)?.says).toContain('a fish');
  expect(isBrown(copy)).toBe(true);
  expect(count(copy, 'bags')).toBe(2);
  expect(coinTotal(copy, 'gold')).toBeGreaterThanOrEqual(120);
  sameFinish(copy, mint);
  play(t, mint);
  expect(saveTown(t) === saveTown(copy)).toBe(true);
  expect(count(t, 'wool')).toBe(0);
});

test('a short winter pays for four bags, even with enough other coins for eight', () => {
  const t = begin(mint);
  play(t, mint, () => t.month() === 8);
  t.pause(washerOf(t)!.id, true);
  play(t, mint, () => bookOf(t)!.letter === 'pledge');
  const before = t.state.money;
  expect(before).toBeGreaterThan(120);
  expect(coinTotal(t, 'gold')).toBeGreaterThanOrEqual(60);
  expect(coinTotal(t, 'gold')).toBeLessThan(120);
  expect(letterNow(t)!.says).not.toContain('Leave 120');
  expect(whyNotAnswer(t, letterNow(t)!.choices[0])).toContain('120');
  expect(t.answerLetter('full')).toBe(false);
  expect(t.answerLetter('half')).toBe(true);
  expect(t.state.money).toBeCloseTo(before - 60);
  expect(count(t, 'bags')).toBe(6);
  expect(t.answerLetter('half')).toBe(false);
});

test('gold without the finished bronze cannot buy the eight bags', () => {
  const t = begin(mint);
  play(t, mint, () => t.month() === 1);
  t.pause(t.state.blds.find((b) => b.kind === 'mint')!.id, true);
  play(t, mint, () => t.month() === 11 && !!bookOf(t)!.letter);
  expect(coinTotal(t, 'gold')).toBeGreaterThanOrEqual(120);
  expect(count(t, 'die')).toBe(0);
  expect(letterNow(t)?.id).toBe('road');
  expect(t.answerLetter('full')).toBe(false);
});

test('a private weighing leaves two bags even after the whole pledge', () => {
  const alone = { ...mint, answers: { ...mint.answers, doors: 'shut' } };
  const t = begin(alone);
  play(t, alone, () => bookOf(t)!.letter === 'pledge');
  const before = t.state.money;
  expect(t.answerLetter('full')).toBe(true);
  expect(t.state.money).toBeCloseTo(before - 120);
  play(t, alone);
  expect(count(t, 'bags')).toBe(8);
  expect(bookOf(t)!.state).toBe('lost');
});

test('Undo cannot refund the wash hut after its gold has backed eight bags', () => {
  const t = begin(mint);
  // Place the hut last. Otherwise the first blow at the Mint already closes its account.
  expect(t.pave(elbow(t, 101, 56, 99, 56))).toBe(true);
  expect(strikeCoin(t, 'ox')).toBe('');
  expect(t.place('mint', 97, 57)).toBeTruthy();
  expect(t.place('goldWasher', 97, 55)).toBeTruthy();
  expect(t.undo()).toBe(true);
  expect(washerOf(t)).toBeUndefined();
  expect(t.place('goldWasher', 97, 55)).toBeTruthy();
  play(t, { ...mint, act: () => true }, () => bookOf(t)!.letter === 'pledge');
  const before = t.state.money;
  expect(t.answerLetter('full')).toBe(true);
  while (t.canUndo) t.undo();
  expect(t.state.money).toBeCloseTo(before - 120);
  expect(washerOf(t)).toBeDefined();
  expect(count(t, 'bags')).toBe(10);
  expect(t.answerLetter('full')).toBe(false);
});

test('Undo cannot refund the Sheepfolds and keep their paid wool', () => {
  const t = begin(wool);
  play(t, wool, () => count(t, 'wool') >= 2);
  const before = t.state.money;
  const bags = count(t, 'bags');
  expect(bags).toBeGreaterThanOrEqual(2);
  while (t.canUndo) t.undo();
  expect(t.state.money).toBeCloseTo(before);
  expect(t.listOf('sheep', ['sheep'])).toHaveLength(2);
  expect(count(t, 'bags')).toBe(bags);
});

test('the guide follows the picture, the Mint and the hut without ordering invisible wool', () => {
  const t = begin(mint);
  expect(guide(t)?.say).toContain(COIN_WORDS.question.later);
  expect(strikeCoin(t, 'fish')).toBe('');
  expect(guide(t)?.tool).toBe('mint');
  expect(t.undo()).toBe(true);
  expect(guide(t)?.say).toContain(COIN_WORDS.question.later);
  expect(t.pave(elbow(t, 101, 56, 99, 56))).toBe(true);
  expect(strikeCoin(t, 'fish')).toBe('');
  expect(t.place('mint', 97, 57)).toBeTruthy();
  expect(guide(t)?.tool).toBe('goldWasher');
  expect(t.place('goldWasher', 97, 55)).toBeTruthy();
  const built = { ...mint, act: () => true };
  play(t, built, () => t.month() === 4);
  expect(ownGoods(t)).not.toContain('wool');
  expect(guide(t)?.task).not.toContain('Clavenna');
  play(t, built, () => t.month() === 8);
  expect(count(t, 'die')).toBe(1);
  expect(guide(t)?.task).not.toContain('finish the Mint');
  play(t, built, () => t.month() === 12);
  expect(guide(t)?.task).not.toContain('Buy');
});

test('the wool guide opens the right trade row, drops a filled order and follows Undo', () => {
  const t = begin({ ...wool, orders: [] });
  wool.act!(t);
  expect(ownGoods(t)).toContain('wool');
  expect(guide(t)?.good).toBe('grain');
  expect(guide(t)?.task).toContain('Buy when under');
  t.setTrade('mediolanum', 'grain', { kind: 'buy', loads: 5 });
  expect(guide(t)?.good).toBeUndefined();
  t.setTrade('clavenna', 'wool', { kind: 'sell', loads: 2 });
  expect(guide(t)?.good).toBe('wool');
  expect(guide(t)?.task).toContain('Keep at home to 0');
  t.undo();
  expect(guide(t)?.good).toBeUndefined();
});

test('closing the doors warns a mint town while one new flock can still rescue it', () => {
  const alone = { ...mint, answers: { ...mint.answers, doors: 'shut' } };
  const t = begin(alone);
  play(t, alone, () => bookOf(t)!.letter === 'doors');
  expect(t.answerLetter('shut')).toBe(true);
  expect(guide(t)?.tool).toBe('sheep');
  expect(guide(t)?.say).toContain('8 bags');
  expect(t.pave(elbow(t, 101, 56, 101, 44))).toBe(true);
  expect(t.place('sheep', 100, 42)).toBeTruthy();
  expect(guide(t)?.good).toBe('wool');
  t.setTrade('clavenna', 'wool', { kind: 'sell', loads: 0 });
  play(t, alone);
  expect(bookOf(t)!.state).toBe('won');
});

test('one flock and a private weighing need a second flock before spring', () => {
  const scales = KNOT_PLANS.find((plan) => plan.name === 'scales')!;
  const t = begin(scales);
  play(t, scales, () => bookOf(t)!.letter === 'doors');
  expect(t.answerLetter('shut')).toBe(true);
  expect(guide(t)?.tool).toBe('sheep');
  expect(guide(t)?.say).toContain('6 loads');
  expect(t.place('sheep', 104, 42)).toBeTruthy();
  expect(guide(t)?.tool).toBeUndefined();
  play(t, scales);
  expect(bookOf(t)!.state).toBe('won');
});

test('a short shearing and too few remaining trips give different warnings', () => {
  const alone = { ...mint, answers: { ...mint.answers, doors: 'shut' } };
  const t = begin(alone);
  play(t, alone, () => t.month() === 13);
  expect(guide(t)?.say).toContain('not enough wool');
  expect(guide(t)?.good).toBeUndefined();
  const late = begin(wool);
  play(late, wool, () => late.month() === 1);
  late.setTrade('clavenna', 'wool', { kind: 'none', loads: 0 });
  play(late, wool, () => late.month() === 13);
  expect(guide(late)?.good).toBe('wool');
  play(late, wool, () => late.month() === 17);
  expect(guide(late)?.say).toContain('too few trips');
  expect(guide(late)?.good).toBeUndefined();
});

test('a stopped Mint or wash hut gets a useful instruction before the winter is lost', () => {
  const t = begin(mint);
  play(t, mint, () => t.month() === 1);
  for (const kind of ['mint', 'goldWasher']) {
    const b = t.state.blds.find((one) => one.kind === kind)!;
    t.pause(b.id, true);
    expect(guide(t)?.task).toContain(WORKPLACE.goOn);
    t.pause(b.id, false);
    expect(guide(t)?.task).not.toContain(WORKPLACE.goOn);
  }
  play(t, mint, () => t.month() === 8);
  t.pause(washerOf(t)!.id, true);
  play(t, mint, () => t.state.tick === 10 * MONTH + 1);
  expect(guide(t)?.tool).toBe('sheep');
});

test('the last load needs no fresh order once the cart has taken it', () => {
  const t = begin(wool);
  play(t, wool, () => {
    const sold = t.state.freePlay!.trade.done.clavenna.sold.wool ?? 0;
    return sold >= 10 * LOAD && t.state.walkers.some((w) => w.trip?.load.wool);
  });
  expect(count(t, 'bags')).toBeLessThan(10);
  expect(t.setTrade('clavenna', 'wool', { kind: 'none', loads: 0 })).toBe('');
  expect(guide(t)?.good).toBeUndefined();
  play(t, wool);
  expect(bookOf(t)!.state).toBe('won');
});

test('a file copy can pay once for the doors, the winter dust and the April pledge', async () => {
  const t = begin(mint);
  play(t, mint, () => bookOf(t)!.letter === 'doors');
  const before = foodUnits(t);
  expect(t.answerLetter('open')).toBe(true);
  expect(t.answerLetter('open')).toBe(false);
  expect(foodUnits(t)).toBe(before - 2 * LOAD);
  play(t, mint, () => t.state.tick === 7 * MONTH + 100);
  expect(t.state.freePlay!.gold!.dust).toBeGreaterThan(0);
  const copy = loadTown(saveTown(t)).town!;
  for (const town of [t, copy]) play(town, mint, () => bookOf(town)!.letter === 'pledge');
  expect(saveTown(copy) === saveTown(t)).toBe(true);
  const name = scenarioSave(story.id);
  const file = await packTowns({
    towns: [{ saves: [{ name, text: saveTown(t) }], pictures: [] }],
    marks: {},
  });
  const unpacked = await unpackTowns(file);
  if (typeof unpacked === 'string') throw Error(unpacked);
  const imported = loadTown(unpacked.towns[0].saves[0].text).town!;
  expect(isAt(name, imported)).toBe(true);
  const cash = t.state.money;
  const spent = coinTotal(t, 'debt');
  expect(imported.answerLetter('full')).toBe(true);
  expect(imported.answerLetter('full')).toBe(false);
  expect(imported.state.money).toBeCloseTo(cash - 120);
  expect(coinTotal(imported, 'debt')).toBeCloseTo(spent - 120);
  expect(coinTotal(imported, 'gold')).toBe(coinTotal(t, 'gold'));
  expect(t.state.money).toBe(cash);
  expect(letterNow(t)?.id).toBe('pledge');
  t.state.money = 119.99;
  expect(t.answerLetter('full')).toBe(false);
  expect(t.answerLetter('half')).toBe(true);
  expect(t.state.money).toBeCloseTo(59.99);
});

test('the count survives a save halfway through and stays fixed beyond the last cart', () => {
  const t = begin(mint);
  play(t, mint, () => t.month() === 12);
  expect(bookOf(t)!.readySince).toBe(11 * MONTH);
  const copy = loadTown(saveTown(t)).town!;
  expect(copy.countNow()).toBe(false);
  play(copy, mint, () => !!guide(copy)?.counts);
  expect(copy.state.tick).toBe(13 * MONTH);
  expect(copy.countNow()).toBe(true);
  const report = scenarioReport(copy);
  expect(report?.isWon).toBe(true);
  const continued = loadTown(saveTown(copy)).town!;
  for (let i = 0; i < 9 * MONTH; i++) continued.step();
  expect(continued.month()).toBe(22);
  expect(letterNow(continued)).toBeNull();
  expect(continued.countNow()).toBe(false);
  expect(scenarioReport(continued)).toEqual(report);
});

test('one remaining home cannot claim the food reserve for all 200 people', () => {
  const noGrain = { ...mint, orders: [] };
  const t = begin(noGrain);
  play(t, noGrain, () => t.month() === 18);
  expect(count(t, 'bags')).toBe(10);
  expect(count(t, 'winter')).toBeLessThan(4);
  const homes = t.state.blds.filter((b) => b.kind === 'plot');
  for (const h of homes.slice(1)) expect(t.remove(h.y * t.map.size + h.x)).toBe(true);
  expect(count(t, 'winter')).toBe(4);
  play(t, noGrain);
  expect(bookOf(t)!.state).toBe('lost');
  expect(scenarioReport(t)?.say).toContain('20 of 200');
});

test('the early count rechecks the town when a home goes, even before the next tick', () => {
  const t = begin(mint);
  play(t, mint, () => t.month() === 13);
  expect(guide(t)?.counts).toBe(true);
  const [first, ...others] = t.state.blds.filter((b) => b.kind === 'plot');
  expect(t.remove(first.y * t.map.size + first.x)).toBe(true);
  expect(t.countNow()).toBe(false);
  expect(guide(t)?.task).toContain('House plot');
  for (const h of others) expect(t.remove(h.y * t.map.size + h.x)).toBe(true);
  expect(count(t, 'winter')).toBe(0);
  expect(t.countNow()).toBe(false);
  play(t, mint);
  expect(bookOf(t)!.state).toBe('lost');
});
