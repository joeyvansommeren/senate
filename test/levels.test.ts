import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { NEWS } from '../src/data/events';
import { LEVELS, NEW_START } from '../src/data/levels';
import { ARRETIUM, COMUM, FREE_MAPS, VALLEY } from '../src/data/maps';
import { FREE_PLAY_START } from '../src/data/modes';
import { CREDIT, REFUND, UPKEEP_PER_YEAR } from '../src/data/rules';
import { levelDescription } from '../src/data/text';
import { EVENT_WORDS } from '../src/data/text/events';
import { MONTH } from '../src/data/year';
import { coinsOf, note } from '../src/sim/coins';
import { isRoadShut, newsEntries, spanOf, stepNews } from '../src/sim/events';
import { layFarm } from '../src/sim/fields';
import { freeGuide, freeNoticeNow } from '../src/sim/freePlay';
import { tileAt } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { closeMonth, monthlyBalance } from '../src/sim/money';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { firstStreets, placeNear } from './players/free';
import { starts, varied } from './players/starts';
import { Steward, TRADES } from './players/steward';
import { during } from './switches';

test('the choice shows the starting coins, annual repairs and fire warning', () => {
  for (const level of ['calm', 'roman', 'stern'] as const) {
    const words = levelDescription(level);
    expect(words).toContain(`${LEVELS[level].fireWarning} months`);
    expect(words).toContain(LEVELS[level].coins.toLocaleString('en'));
    expect(words).toContain(`${LEVELS[level].upkeep * 100}%`);
  }
});

test('the founding sheet shows the price of each level beside its rules', async () => {
  // The keyboard listener is the only part of founding that needs a document to render the sheet.
  const document = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { addEventListener() {} } });
  const { foundingHtml, setLevel } = await import('../src/ui/founding').finally(() => {
    if (document) Object.defineProperty(globalThis, 'document', document);
    else Reflect.deleteProperty(globalThis, 'document');
  });
  for (const level of ['calm', 'roman', 'stern'] as const) {
    setLevel(VALLEY.key, level);
    const sheet = foundingHtml(VALLEY.key);
    expect(sheet).toContain(`${LEVELS[level].coins.toLocaleString('en')} coins`);
    expect(sheet).toContain(`Repairs ${LEVELS[level].upkeep * 100}%`);
    expect(sheet).toContain(`Fire warning ${LEVELS[level].fireWarning} months.`);
    if (level === 'calm') expect(sheet).toContain('In January the lenders may forgive a bad year.');
  }
  setLevel(VALLEY.key, 'roman');
});

test('Roman keeps the old save byte for byte, and the story has no level', () => {
  const old = new Town(VALLEY);
  expect(old.state.freePlay).not.toHaveProperty('level');
  expect(old.state.money).toBe(FREE_PLAY_START.coins);
  const roman = new Town(VALLEY, 'freePlay', 'roman');
  expect(saveTown(roman)).toBe(saveTown(old));
  const loaded = loadTown(saveTown(old)).town!;
  for (const t of [roman, loaded]) {
    firstStreets(t);
    expect(placeNear(t, 'store', t.map.gate)).toBeTruthy();
    for (let i = 0; i < MONTH; i++) t.step();
  }
  expect(saveTown(loaded)).toBe(saveTown(roman));
  expect(loaded.state.coins!.upkeep!.at(-2)).toBeCloseTo((-BUILDINGS.store.cost * UPKEEP_PER_YEAR) / 12);
  expect(new Town(ARRETIUM).state.freePlay).toBeNull();
});

for (const map of FREE_MAPS)
  for (const level of ['calm', 'stern'] as const)
    test(`${map.key}: ${level} stays with the town, and loading pays no second grant`, () => {
      const t = new Town(map, 'freePlay', level);
      expect(t.state.freePlay!.level).toBe(level);
      expect(t.state.money).toBe(LEVELS[level].coins);
      firstStreets(t);
      expect(placeNear(t, 'store', t.map.gate)).toBeTruthy();
      for (let i = 0; i < MONTH / 2; i++) t.step();
      const copy = loadTown(saveTown(t)).town!;
      expect(copy.state.freePlay!.level).toBe(level);
      for (let i = 0; i < MONTH; i++) {
        t.step();
        copy.step();
      }
      expect(saveTown(copy)).toBe(saveTown(t));
    });

test('the forecast and the bill use the same repair rate, even after a load', () => {
  for (const level of ['calm', 'roman', 'stern'] as const) {
    const t = new Town(VALLEY, 'freePlay', level);
    firstStreets(t);
    expect(placeNear(t, 'store', t.map.gate)).toBeTruthy();
    const loaded = loadTown(saveTown(t)).town!;
    const before = loaded.state.money;
    const cost = (BUILDINGS.store.cost * LEVELS[level].upkeep) / 12;
    expect(monthlyBalance(loaded)).toBeCloseTo(-cost);
    loaded.step();
    expect(loaded.state.money).toBeCloseTo(before - cost);
    expect(loaded.state.coins!.upkeep!.at(-2)).toBeCloseTo(-cost);
  }
});

test('a saved level must be one of the three names', () => {
  const save = JSON.parse(saveTown(new Town(VALLEY)));
  for (const level of [null, 1, false, {}, ['calm'], '', 'hard', 'constructor', '__proto__']) {
    save.state.freePlay.level = level;
    expect(loadTown(JSON.stringify(save))).toEqual({ town: null, problem: 'damaged' });
  }
});

// ---------- rules of their own ----------
const stay = (t: Town, months: number) => {
  for (let i = 0; i < months * MONTH; i++) {
    t.step();
    t.news.length = 0;
  }
};
const lines = (t: Town, key: string) =>
  [...t.state.freePlay!.wall, ...t.state.freePlay!.queue].filter((one) => one.key.startsWith(key));

test('Steady has no rules of its own, and neither has a town from before them', () => {
  expect(new Town(VALLEY, 'freePlay', 'roman').state.freePlay).not.toHaveProperty('levelRules');
  during({ levels: false }, () => {
    for (const level of ['calm', 'stern'] as const)
      expect(new Town(VALLEY, 'freePlay', level).state.freePlay).not.toHaveProperty('levelRules');
  });
  const old = during({ levels: false }, () => new Town(VALLEY, 'freePlay', 'stern'));
  expect(Array.from({ length: 12 }, (_, month) => isRoadShut(old, 'pisae', month))).not.toContain(true);
  old.state.money = -5000;
  stay(old, 1);
  expect(old.state.freePlay!.ruined).toBe(true);
});

test('on Calm no debt closes the town, and an empty one begins again', () => {
  const t = new Town(VALLEY, 'freePlay', 'calm');
  firstStreets(t);
  for (const kind of ['store', 'claypit', 'kiln', 'forester'] as const) placeNear(t, kind, t.map.gate);
  t.state.money = CREDIT + 1;
  // Nobody lives here and nobody can pay for a plot: the last coins are for that.
  stay(t, 1);
  expect(t.state.freePlay!.ruined).toBe(false);
  expect(t.state.money).toBe(CREDIT + NEW_START);
  t.state.money = -5000;
  stay(t, 1);
  expect(t.state.freePlay!.ruined).toBe(false);
  expect(t.state.money).toBeGreaterThanOrEqual(CREDIT);
});

test('on Calm the debt is forgiven on 1 January and in no other month, and the sign writer says so', () => {
  const t = new Town(VALLEY, 'freePlay', 'calm');
  firstStreets(t);
  expect(placeNear(t, 'store', t.map.gate)).toBeTruthy();
  // This store costs repairs and brings no income.
  t.state.money = 0;
  stay(t, 10);
  expect(t.state.money).toBeLessThan(0);
  expect(lines(t, 'forgiven')).toHaveLength(0);
  const before = t.state.money;
  const copy = loadTown(saveTown(t)).town!;
  t.step();
  copy.step();
  expect(copy.state).toEqual(t.state);
  expect(t.state.money).toBeCloseTo(0);
  expect(lines(t, 'forgiven')).toHaveLength(1);
  const row = coinsOf(t).find(([kind]) => kind === 'forgiven')!;
  expect(row[1]).toBeCloseTo(-before + (BUILDINGS.store.cost * LEVELS.calm.upkeep) / 12);
  expect(coinsOf(loadTown(saveTown(t)).town!)).toContainEqual(row);
});

test('January relief clears Undo and Remove returns only the usual share of the purchase price', () => {
  const t = new Town(VALLEY, 'freePlay', 'calm');
  firstStreets(t);
  expect(placeNear(t, 'store', t.map.gate)).toBeTruthy();
  t.state.money = 0;
  stay(t, 10);
  const before = t.state.money;
  t.beginStroke();
  const store = placeNear(t, 'store', t.map.gate)!;
  const price = BUILDINGS.store.cost;
  expect(t.state.money).toBeCloseTo(before - price);
  expect(t.canUndo).toBe(true);
  t.step();
  expect(t.state.money).toBeCloseTo(-price);
  expect(t.undo()).toBe(false);
  expect(t.state.money).toBeCloseTo(-price);
  expect(t.remove(tileAt(t, store.x, store.y))).toBe(true);
  expect(t.state.money).toBeCloseTo(-price + Math.floor(price * REFUND));
  expect(t.state.money).toBeLessThan(before);
});

test('gold from the stream counts as income of the year: January forgives only what is missing after it', () => {
  const t = new Town(COMUM, 'freePlay', 'calm');
  t.state.money = -300;
  t.state.tick = 10 * MONTH;
  note(t, 'wages', -100);
  note(t, 'gold', 40);
  t.step();
  // The older debt was for something else, and stays.
  expect(coinsOf(t)).toContainEqual(['forgiven', 60]);
  expect(t.state.money).toBe(-240);
});

test('Undo leaves 24 coins of December wages in the account for January', () => {
  const t = new Town(VALLEY, 'freePlay', 'calm');
  firstStreets(t);
  t.state.money = 0;
  t.state.tick = 9 * MONTH + 1;
  t.state.freePlay!.pay.workerTicks = 24 * MONTH;
  closeMonth(t);
  expect(t.state.money).toBe(-24);
  expect(placeNear(t, 'store', t.map.gate)).toBeTruthy();
  expect(t.undo()).toBe(true);
  expect(t.state.money).toBe(-24);
  t.state.tick = 10 * MONTH;
  t.step();
  expect(t.state.money).toBe(0);
  expect(coinsOf(t)).toContainEqual(['forgiven', 24]);
});

test('January compares the whole year of running costs and income, capped by what is owed', () => {
  for (const [debt, forgiven] of [
    [130, 25],
    [10, 10],
  ] as const) {
    const t = new Town(VALLEY, 'freePlay', 'calm');
    t.state.money = -debt;
    t.state.tick = 10 * MONTH;
    note(t, 'wages', -40);
    note(t, 'upkeep', -5);
    note(t, 'taxes', 10);
    note(t, 'sold', 10);
    note(t, 'bought', -70);
    note(t, 'building', -120);
    note(t, 'rewards', 100);
    t.step();
    expect(t.state.money).toBe(-debt + forgiven);
    expect(coinsOf(t)).toContainEqual(['forgiven', forgiven]);
  }
});

test('January does not forgive costs the credit limit already waived', () => {
  const t = new Town(VALLEY, 'freePlay', 'calm');
  t.state.money = CREDIT;
  note(t, 'building', CREDIT);
  for (let month = 0; month < 10; month++) {
    t.state.tick = month * MONTH + 1;
    t.state.freePlay!.pay.workerTicks = 10 * MONTH;
    closeMonth(t);
    expect(t.state.money).toBe(CREDIT);
  }
  expect(coinsOf(t)).toContainEqual(['forgiven', 100]);
  t.state.tick = 10 * MONTH + 1;
  closeMonth(t);
  expect(t.state.money).toBe(CREDIT);
  expect(coinsOf(t)).toContainEqual(['forgiven', 100]);
});

test('the sign writer explains when the credit limit clears Undo, at most once each year', () => {
  const t = new Town(VALLEY, 'freePlay', 'calm');
  firstStreets(t);
  t.clearUndo();
  const book = t.state.freePlay!;
  // No Undo to clear on this pay day.
  t.state.money = CREDIT - 1;
  t.state.tick = 1;
  closeMonth(t);
  expect(lines(t, 'undo-credit')).toHaveLength(0);
  for (const [month, count] of [
    [1, 1],
    [2, 1],
    [13, 2],
  ] as const) {
    t.remember(() => true);
    t.state.money = CREDIT - 1;
    t.state.tick = month * MONTH + 1;
    closeMonth(t);
    expect(t.canUndo).toBe(false);
    expect(lines(t, 'undo-credit')).toHaveLength(count);
  }
  expect(lines(t, 'undo-credit')[0].text).toContain('Undo');
  expect(book.seen.filter((key) => key.startsWith('undo-credit'))).toHaveLength(2);
});

test('an empty town gets help once a year, and Undo and Remove cannot cash out its purchases', () => {
  const t = new Town(VALLEY, 'freePlay', 'calm');
  firstStreets(t);
  t.state.money = 0;
  const stores = Array.from({ length: 4 }, () => placeNear(t, 'store', t.map.gate)!);
  const well = placeNear(t, 'well', t.map.gate)!;
  expect(t.state.money).toBe(CREDIT);
  expect(t.canUndo).toBe(true);
  t.step();
  expect(t.state.money).toBe(CREDIT + NEW_START);
  expect(t.undo()).toBe(false);
  expect(coinsOf(t)).toContainEqual(['rewards', NEW_START]);
  const copy = loadTown(saveTown(t)).town!;
  for (const b of [...stores, well]) expect(copy.remove(tileAt(copy, b.x, b.y))).toBe(true);
  expect(copy.state.money).toBe(CREDIT + NEW_START);
  const newStore = placeNear(copy, 'store', copy.map.gate)!;
  expect(copy.remove(tileAt(copy, newStore.x, newStore.y))).toBe(true);
  expect(copy.state.money).toBe(CREDIT + NEW_START - Math.ceil(BUILDINGS.store.cost * (1 - REFUND)));
  copy.state.money = CREDIT;
  stay(copy, 1);
  expect(copy.state.money).toBe(CREDIT);
  expect(copy.state.freePlay!.ruined).toBe(false);
  stay(copy, 10);
  expect(copy.state.money).toBe(CREDIT + NEW_START);
});

for (const start of starts(3))
  test(`150 coins of credit can bring families and wheat to an empty street, start ${start}`, () => {
    const t = varied(new Town(VALLEY, 'freePlay', 'calm'), start);
    firstStreets(t);
    t.pause(t.listOf('family', ['family'])[0].id, true);
    t.state.money = CREDIT;
    t.step();
    expect(t.state.money).toBe(CREDIT + NEW_START);
    const corner = tileAt(t, 6, 24);
    expect(placeNear(t, 'well', corner)).toBeTruthy();
    for (let i = 0; i < 8; i++) expect(placeNear(t, 'plot', corner)).toBeTruthy();
    expect(placeNear(t, 'food', corner)).toBeTruthy();
    expect(t.state.money).toBe(CREDIT + 20);
    stay(t, 10);
    expect(countPeople(t)).toBeGreaterThanOrEqual(80);
    expect(layFarm(t, 14, 25, 'wheat')).toBeTruthy();
    const balance = t.state.money;
    stay(t, 18);
    expect(countPeople(t)).toBeGreaterThanOrEqual(80);
    expect(t.state.money).toBeGreaterThan(balance);
    expect(t.state.freePlay!.ruined).toBe(false);
  });

test('a home on Calm waits four months for what it misses, and two on the others', () => {
  const months = (['calm', 'roman', 'stern'] as const).map((level) => {
    const player = new Steward(VALLEY, TRADES.mixed, { people: 400 }, level);
    const { t } = player;
    const plain = () => t.state.blds.filter((b) => b.live && b.q >= 1);
    while (t.month() < 30) {
      if (t.state.tick % player.ways.pause === 0) player.act();
      t.step();
      t.news.length = 0;
    }
    const home = plain()[0];
    // Better than its street deserves.
    const q = 3;
    Object.assign(home, { q, bad: 0, hungry: 0, wine: 0, beer: 0 });
    let waited = 0;
    while (home.live && home.q === q && waited < 12) {
      // It misses much, and never bread.
      home.pantry = { grain: 400, bread: 400 };
      stay(t, 1);
      waited++;
    }
    return waited;
  });
  expect(months[0] - months[1]).toBe(2);
  expect(months[2]).toBe(months[1]);
}, 30000);

test('on Stern no cart comes from December to February, and the sign writer says so in September', () => {
  const t = new Town(VALLEY, 'freePlay', 'stern');
  const shut = Array.from({ length: 24 }, (_, month) => isRoadShut(t, 'cortona', month));
  // The first month is March.
  expect(shut.flatMap((is, month) => (is ? [((month + 2) % 12) + 1] : []))).toEqual([12, 1, 2, 12, 1, 2]);
  stay(t, 5);
  expect(lines(t, 'winterRoad')).toHaveLength(0);
  stay(t, 1);
  expect(lines(t, 'winterRoad')).toHaveLength(1);
});

test('the hungry Stern guide and wall say when grain carts return', () => {
  const t = new Town(VALLEY, 'freePlay', 'stern');
  firstStreets(t);
  const home = placeNear(t, 'plot', t.map.gate)!;
  Object.assign(home, { live: true, floors: 1 });
  t.listOf('family', ['family'])[0].stock.grain = 0;
  t.state.freePlay!.seen.push('step-decent');
  // The November grain cart has already left when it is this late in the month.
  for (const tick of [8 * MONTH + 4, 10 * MONTH]) {
    t.state.tick = tick;
    expect(freeGuide(t)!.task).toContain('March');
    for (const key of ['foodFirst', 'foodLast'])
      expect(freeNoticeNow(t, { key, kind: 'important', text: 'Buy grain now.', tick })).toContain('March');
  }
  t.state.tick = 12 * MONTH;
  expect(freeGuide(t)!.task).toContain('Buy grain');
});

test('a Stern price of thanks is offered only for months when the partner can come', () => {
  const t = new Town(VALLEY, 'freePlay', 'stern');
  const { events } = t.state.freePlay!.news!;
  t.setTrade('pisae', 'grain', { kind: 'buy', loads: 6 });
  events['thanks-pisae'] = { cycle: 4, state: 'waits', at: 9, until: 9, partner: 'pisae', good: 'grain' };
  const order = { ask: () => undefined, ended: () => undefined };
  for (let month = 9; month <= 13; month++) {
    t.state.tick = month * MONTH + NEWS.at;
    stepNews(t, order);
    const news = newsEntries(t).find(({ id }) => id === 'thanks');
    if (!news) continue;
    const [from, to] = spanOf('thanks', news.event);
    for (let visit = from; visit < to; visit++) expect(isRoadShut(t, 'pisae', visit)).toBe(false);
    return;
  }
  throw new Error('The thanks never reached the town');
});

test('a winter offer already in a Stern save gives no false promise of cheap grain', () => {
  const t = new Town(VALLEY, 'freePlay', 'stern');
  stay(t, 10);
  t.step();
  t.state.freePlay!.news!.events['thanks-pisae'] = {
    cycle: 4,
    state: 'said',
    at: 9,
    until: 9,
    partner: 'pisae',
    good: 'grain',
    about: 'pottery',
  };
  const { town: opened } = loadTown(saveTown(t));
  expect(opened).not.toBeNull();
  const { facts } = newsEntries(opened!).find(({ id }) => id === 'thanks')!;
  expect(EVENT_WORDS.thanks.so(facts)).toContain('winter road closes');
  const notice = {
    key: 'news-thanks-pisae-4',
    kind: 'news',
    text: 'In January they ask less for grain.',
    tick: 0,
  } as const;
  expect(freeNoticeNow(opened!, notice)).toContain('cannot bring the cheaper load');
});

test('rules of a level in a town that cannot have them are dropped, and the town opens', () => {
  const save = JSON.parse(saveTown(new Town(VALLEY)));
  save.state.freePlay.levelRules = true;
  save.state.freePlay.operatingDebt = 120;
  save.state.freePlay.restartGift = { year: FREE_PLAY_START.year, next: 1 };
  save.state.coins = { forgiven: ['old row'] };
  const { town } = loadTown(JSON.stringify(save));
  expect(town!.state.freePlay).not.toHaveProperty('levelRules');
  expect(town!.state.freePlay).not.toHaveProperty('operatingDebt');
  expect(town!.state.freePlay).not.toHaveProperty('restartGift');
  expect(coinsOf(town!)).toEqual([]);
  save.state.freePlay.level = 'calm';
  save.state.freePlay.levelRules = 'yes';
  expect(loadTown(JSON.stringify(save)).town!.state.freePlay).not.toHaveProperty('levelRules');
  save.state.freePlay.levelRules = true;
  save.state.money = -150;
  const calm = loadTown(JSON.stringify(save)).town!;
  expect(calm.state.freePlay!.levelRules).toBe(true);
  expect(calm.state.freePlay).not.toHaveProperty('operatingDebt');
});

test('January ignores a gold account in a town without gold, also in the annals', () => {
  const t = new Town(VALLEY, 'freePlay', 'calm');
  t.state.tick = 10 * MONTH;
  t.state.money = -300;
  note(t, 'wages', -100);
  const clean = loadTown(saveTown(t)).town!;
  note(t, 'gold', 40);
  const opened = loadTown(saveTown(t)).town!;
  clean.step();
  opened.step();
  expect(clean.state.money).toBe(-200);
  expect(opened.state.money).toBe(clean.state.money);
  expect(opened.state.freePlay!.annals).toEqual(clean.state.freePlay!.annals);
});

test('a broken gold account never costs a town its other accounts', () => {
  for (const map of [COMUM, VALLEY]) {
    const t = new Town(map, 'freePlay', 'calm');
    note(t, 'wages', -100);
    const save = JSON.parse(saveTown(t));
    for (const row of [['old'], new Array(12).fill(-1)]) {
      save.state.coins.gold = row;
      const opened = loadTown(JSON.stringify(save)).town;
      expect(opened).not.toBeNull();
      expect(opened!.state.coins).toEqual(t.state.coins);
    }
  }
});

test('a full bank cannot also pay for dust, even in a file from another version', () => {
  const t = new Town(COMUM, 'freePlay', 'calm');
  t.state.tick = 10 * MONTH;
  const before = t.state.money;
  Object.assign(t.state.freePlay!.gold!, { dust: 200, last: 9 });
  const opened = loadTown(saveTown(t)).town!;
  opened.step();
  expect(opened.state.money).toBe(before);
  expect(opened.state.coins?.gold).toBeUndefined();
});
