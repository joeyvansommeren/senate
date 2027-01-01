// What review 46 found in the first saga. Each test carries the number of its finding, and failed before the repair.
import { beforeAll, expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { GODS } from '../src/data/gods';
import { LOAD } from '../src/data/goods';
import { mapOf } from '../src/data/maps';
import { SAGAS } from '../src/data/sagas';
import type { Episode } from '../src/data/sagas/form';
import { readSaga } from '../src/data/sagas/read';
import { takesSomething } from '../src/data/scenarios/form';
import { ageName } from '../src/data/text/format';
import { SAGA_WORDS } from '../src/data/text/sagas';
import { DAY } from '../src/data/theatre';
import { PARTNER_DEFS, partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { asideParts, setAside, takeBack } from '../src/sim/aside';
import { today } from '../src/sim/calendar';
import { countNow } from '../src/sim/counts';
import { freeCards } from '../src/sim/freePlay';
import { godStageDone } from '../src/sim/gods';
import { flow, add as put } from '../src/sim/goods';
import { doorsOf } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { beginSaga, goOn, keepTown, sagaGuide, sagaOf, scarSays, waitsForStory } from '../src/sim/saga';
import { loadTown, saveTown } from '../src/sim/save';
import {
  bookOf,
  countDay,
  letterNow,
  scenarioGoals,
  scenarioGuide,
  scenarioReport,
  whyNotAnswer,
} from '../src/sim/scenario';
import { guide, ruin } from '../src/sim/story';
import { newBuilding, Town } from '../src/sim/town';
import { mostLoads } from '../src/sim/trade';
import type { Bld, Good, Partner } from '../src/sim/types';
import { changes } from '../src/ui/letterWords';
import { episodeAhead, mayGoFree } from '../src/ui/sagas';
import { isAt } from '../src/ui/saveNames';
import { filesIn } from '../tools/saga';
import { fillBoat } from './players/saga';

let one: Episode;
let two: Episode;
let three: Episode;
let riverFiles: Record<string, unknown>;
beforeAll(async () => {
  riverFiles = (await filesIn('src/data/sagas/the-rivers')).files;
  [one, two, three] = SAGAS[0].episodes;
});
const again = (t: Town) => loadTown(saveTown(t)).town!;
const textsOf = (def: Episode) => JSON.stringify(def);
function read(t: Town) {
  while (t.state.freePlay!.card >= 0) t.nextCard();
  return t;
}
/** Lives on, with these answers and else the last one of each letter. */
function live(t: Town, months: number, answers: string[] = []) {
  for (let i = 0; i < months * MONTH; ) {
    const letter = letterNow(t);
    if (letter)
      t.answerLetter(
        (letter.choices.find(({ id }) => answers.includes(`${letter.id}/${id}`)) ?? letter.choices.at(-1))
          ?.id,
      );
    else {
      const { tick } = t.state;
      t.step();
      if (t.state.tick === tick) return;
      i++;
    }
  }
}
/** The present episode as if it were counted now. */
function over(t: Town, state: 'won' | 'lost' = 'won') {
  Object.assign(bookOf(t)!, { state, letter: null, result: { months: t.month() - sagaOf(t)!.began } });
  return t;
}
/** The second or the third episode on its first day, in a town where nobody did anything. */
function at(number: 2 | 3, state: 'won' | 'lost' = 'won', before?: (t: Town) => void): Town {
  const t = read(beginSaga(SAGAS[0].id));
  for (let i = 1; i < number; i++) {
    live(t, i === 1 ? 20 : 23, ['boat/kept']);
    before?.(t);
    over(t, state);
    expect(goOn(t, { withScar: true })).toBe(t);
    read(t);
  }
  return t;
}

test('3: who is named as a buyer really buys it, on that day and on the trade page', () => {
  const t = read(beginSaga(SAGAS[0].id));
  live(t, 3);
  expect(today(t)).toMatchObject({ month: 6 });
  const sale = one.guide.find(({ task }) => task.includes('Sell fish'))!;
  const [, name] = /Sell fish to (\w+)/.exec(sale.task)!;
  const buyer = name.toLowerCase() as Partner;
  expect(partnersOf(t.map)).toContain(buyer);
  expect(mostLoads(again(t), buyer, 'fish', 'sell')).toBeGreaterThan(0);
  expect(t.setTrade(buyer, 'fish', { kind: 'sell', loads: 0 })).toBeFalsy();
  // No other sentence says that somebody buys what he does not buy.
  expect(PARTNER_DEFS.pisae.buys.fish).toBeUndefined();
  expect(textsOf(one)).not.toMatch(/Pisae eats fish|nobody there buys fish|buy three fish/);
});
test('16: Saturius promises the two Septembers in which his men really come', () => {
  const offer = two.moments.find(({ id }) => id === 'channel')!;
  expect(offer.says).not.toMatch(/for ever|each September/);
  const bills = [...two.moments, ...three.moments].filter(({ id }) => id === 'dugForUs');
  expect(bills).toHaveLength(2);
  expect(offer.says).toContain('this September and the next one');
  // Nobody is taken from his work, so no letter counts hands.
  expect(textsOf(two) + textsOf(three)).not.toMatch(/8 people will stand|Eight of us/);
});
test('18: the loss speaks of the months that it counts', () => {
  expect(one.lost.say).not.toContain('best year');
  expect(one.lost.say).toContain('the last twelve months gave {fishMade}');
});
test('19: Nicon says what the thirty years of the new law are for', () => {
  const fee = two.moments.find(({ id }) => id === 'fee')!;
  expect(fee.says).toMatch(/thirty/);
  expect(fee.says).toContain('full citizen');
});
test('17: a landing that is joined to the gate has its street to the water', () => {
  const t = read(beginSaga(SAGAS[0].id));
  const first = one.guide[0].task;
  expect(scenarioGuide(t)!.task).toBe(first);
  const { size } = BUILDINGS.landing;
  const landing = newBuilding(9000, 'landing', 39 - size, 33);
  t.state.blds.push(Object.assign(landing, { site: 1 }));
  t.rebuild();
  expect(scenarioGuide(t)!.task).toBe(first);
  landing.site = 0;
  t.rebuild();
  t.revision++;
  expect(doorsOf(t, landing).length).toBeGreaterThan(0);
  expect(scenarioGuide(t)!.task).not.toBe(first);
});
test('13: the goal counts the people of the town, as the bar does', () => {
  const t = at(2);
  const home = t.state.blds.find((b) => b.kind === 'plot' && b.live)!;
  t.state.freePlay!.homeless = [{ family: home.family!, floors: 1, since: t.month() } as never];
  expect(countPeople(t)).toBeGreaterThan(
    t.state.blds.reduce((sum, b) => sum + (b.kind === 'plot' ? b.floors : 0), 0) * 10,
  );
  expect(scenarioGoals(t).find(({ id }) => id === 'people')!.now).toBe(countPeople(t));
});
test('6: a boat that waits for its landing waits through the door, and comes once', () => {
  const t = at(2, 'lost', (town) => {
    expect(bookOf(town)!.answers).toContain('boat/kept');
    expect(town.state.freePlay!.boats).toBe(1);
  });
  expect(t.state.freePlay!.boats).toBe(1);
  const town = again(t);
  town.state.blds.push(newBuilding(9000, 'landing', 24, 45));
  town.state.blds.at(-1)!.site = 0;
  town.rebuild();
  live(town, 1);
  expect(town.state.freePlay!.ships).toMatchObject([{ kind: 'boat', home: 9000 }]);
  live(town, 2);
  expect(town.state.freePlay!.ships).toHaveLength(1);
});
test('20: goods at the gate are told to the unit, and the page stays as long as they wait', async () => {
  expect(SAGA_WORDS.atGate([['grain', LOAD / 2]])).toContain('0.5 loads of grain');
  expect(SAGA_WORDS.atGate([['grain', LOAD]])).toContain('1 load of grain');
  expect(await Bun.file('src/ui/ledger.ts').text()).toMatch(
    /hasShelves\(\) \|\| !!orderOfYear\(game\.town\) \|\| !!game\.town\.state\.freePlay\?\.atGate/,
  );
});
test('8: the letter says how many people go and how many stay, and nobody sends the last home away', () => {
  const t = at(3);
  live(t, 1);
  const homes = () => t.state.blds.filter((b) => b.kind === 'plot' && b.live);
  // Houses of different size: the smallest families go first.
  homes().forEach((home, i) => {
    home.floors = (i % 3) + 1;
  });
  const letter = three.moments.find(({ id }) => id === 'families')!;
  const [four, two_] = letter.choices;
  expect(homes()).toHaveLength(6);
  const before = countPeople(t);
  const said = changes(t, four.does);
  const [, go, stay] = /^(\d+) people go, (\d+) stay$/.exec(said)!;
  expect(said).not.toMatch(/[−-]/);
  Object.assign(bookOf(t)!, { letter: 'families' });
  expect(t.answerLetter('four')).toBe(true);
  expect(before - countPeople(t)).toBe(Number(go));
  expect(countPeople(t)).toBe(Number(stay));
  expect(Number(go)).toBe(60);
  // Two homes are left. Nobody can send both away, and one answer is always free.
  delete bookOf(t)!.told.families;
  Object.assign(bookOf(t)!, { letter: 'families' });
  expect(whyNotAnswer(t, four)).toBe(SAGA_WORDS.fewHomes(2));
  expect(whyNotAnswer(t, two_)).toBe(SAGA_WORDS.fewHomes(2));
  expect(letter.choices.some((choice) => !whyNotAnswer(t, choice))).toBe(true);
});
test('8: every question of a saga has an answer that costs nothing', () => {
  for (const { id, moments } of SAGAS[0].episodes)
    for (const { id: letter, choices } of moments)
      if (choices.length)
        expect(
          choices.some(({ does }) => !takesSomething(does)),
          `${id}, ${letter}`,
        ).toBe(true);
});
test('10: the feast is asked for with its year, before its day, and until it is done', () => {
  expect(three.cards.join()).toContain('give him 2 loads of grain before 17 August, 9 CE');
  expect(GODS.portunus).toMatchObject({ feast: { month: 8, day: 17 }, gives: [{ good: 'grain', loads: 2 }] });
  const t = at(3);
  const temple = Object.assign(newBuilding(9100, 'portunus', 2, 2), { site: 0 });
  temple.work = { done: 4, running: false, ticksLeft: 0, got: {} } as never;
  t.state.blds.push(temple);
  const port = Object.assign(newBuilding(9101, 'port', 6, 2), { site: 0 });
  port.work = { done: 2, running: false, ticksLeft: 0, got: {} } as never;
  t.state.blds.push(port);
  t.revision++;
  const asks = () => scenarioGuide(t)!.task;
  expect(asks()).toContain('before 17 August');
  t.state.freePlay!.counts!.feasts.portunus = sagaOf(t)!.began;
  live(t, 1);
  expect(asks()).not.toContain('17 August');
});
/** The third episode after its turn, with so many loads in the store. */
function withBoat(loads: Partial<Record<Good, number>>) {
  const t = at(3);
  while (!bookOf(t)!.turned) live(t, 1);
  const store = t.listOf('store', ['store'])[0];
  store.stock = {};
  for (const [good, n] of Object.entries(loads) as [Good, number][])
    put(good === 'grain' ? t.listOf('family', ['family'])[0] : store, good, n * LOAD);
  return t;
}
const cargo = (t: Town) => scenarioGoals(t).find(({ id }) => id === 'aside')!;
test('11: what is on board can come back, and then the goal counts again', () => {
  const t = withBoat({ grain: 12, pottery: 3, wood: 3 });
  fillBoat(t);
  live(t, 1);
  expect(cargo(t)).toMatchObject({ now: 9, of: 9, state: 'done' });
  expect(setAside(t, 'wood')).toBe('');
  expect(takeBack(t, 'wood')).toBe('');
  expect(takeBack(t, 'wood')).toBe('');
  live(t, 1);
  expect(cargo(t)).toMatchObject({ now: 8, state: 'open' });
  expect(setAside(t, 'wood')).toBe('');
  live(t, 1);
  expect(cargo(t).state).toBe('done');
  // A full store says why.
  const store = t.listOf('store', ['store'])[0];
  put(store, 'stone', 24 * LOAD - Object.values(store.stock).reduce((a, b) => a + b, 0));
  expect(takeBack(t, 'wood')).toBe(SAGA_WORDS.noRoom('wood'));
});
test('2: nobody hears of the boat before its goal, and everywhere stands the same count', () => {
  const t = at(3);
  const text = three.guide.at(-1)!;
  expect(text.task).toBe('Open Goods and trade. Choose what goes on board.');
  expect(three.episode.turn!.new[0].text).toBe('On board, 6 food, 2 pottery, 1 wood:');
  // All that stands before it in the guide is done.
  const before = three.guide.length;
  const shown = () => scenarioGuide(t)?.task;
  for (const { until } of three.guide.slice(0, before - 1))
    for (const [name] of Object.entries(until.least ?? {}))
      (bookOf(t) as { result?: object }).result = { ...(bookOf(t)!.result ?? {}), [name]: 999 };
  bookOf(t)!.goals.feast = 'done';
  (bookOf(t) as { result?: object }).result = { ...bookOf(t)!.result, months: 1 };
  expect(shown()).toBeUndefined();
  const late = withBoat({ grain: 14, pottery: 3, wood: 3 });
  for (let i = 0; i < 9; i++) expect(setAside(late, 'grain')).toBe('');
  expect(cargo(late)).toMatchObject({ now: 6, of: 9 });
  expect(asideParts(late)).toEqual([
    { what: 'food', now: 6, of: 6 },
    { what: 'pottery', now: 0, of: 2 },
    { what: 'wood', now: 0, of: 1 },
  ]);
  bookOf(late)!.missed = true;
  live(late, 30);
  expect(scenarioReport(late)!.isWon).toBe(false);
  expect(scenarioReport(late)!.say).toContain('Set aside, 6 of 9 loads');
});
test('9: the day of the count is told at the start and stands beside the goals, also after another year', () => {
  const t = goOn(over(read(beginSaga(SAGAS[0].id))))!;
  const day = () => countDay(again(t));
  // A town with six homes has too few people, so it gets a year more.
  expect(t.state.freePlay!.queue.some(({ key }) => key.startsWith('gate-'))).toBe(true);
  expect(day()).toBe('1 March 9 CE');
  expect(freeCards(t).join()).toContain('I count on 1 March 9 CE');
  // With people enough it is the day of the file.
  const plain = at(2);
  bookOf(plain)!.ends = two.months;
  expect(countDay(plain)).toBe('1 March 8 CE');
  for (const def of [two, three]) expect(def.cards.join()).toContain('{lastDay}');
});

/** The door to the third episode, from a loss with so many finished stages of the port. */
function withPort(stages: number) {
  const t = read(beginSaga(SAGAS[0].id));
  live(t, 20);
  over(t);
  goOn(t);
  read(t);
  live(t, 20);
  if (stages >= 0) {
    const port = Object.assign(newBuilding(9101, 'port', 6, 2), { site: 0 });
    port.work = { done: stages, running: false, ticksLeft: 0, got: {} } as never;
    t.state.blds.push(port);
    t.revision++;
    t.rebuild();
  }
  return over(t, 'lost');
}
test('7: after a loss nobody speaks of a warehouse that does not stand', () => {
  for (const stages of [-1, 1, 2]) {
    const t = withPort(stages);
    const scar = scarSays(t);
    expect(/warehouse/.test(scar), `${stages}: ${scar}`).toBe(stages === 2);
    const next = goOn(t, { withScar: true })!;
    const cards = freeCards(next);
    expect(cards[0].includes('warehouse'), cards[0]).toBe(stages === 2);
    expect(cards.join()).not.toMatch(/[{}]/);
    read(next);
    const step = sagaGuide(next)!;
    const notices = next.state.freePlay!.queue.map(({ text }) => text).join();
    // One port only: who has a pier goes on with it.
    expect(step.tool === 'port', step.task).toBe(stages < 0);
    if (stages === 1) expect(step.task).toBe('Click the port. Start its next stage.');
    expect(notices.includes('There is no port'), notices).toBe(stages < 0);
    expect(textsOf(three)).not.toMatch(/any more\. I looked|before the warehouse gets/);
  }
  // The first letters of the second episode come before the pier.
  const sand = two.moments.find(({ id }) => id === 'sand')!;
  expect(JSON.stringify(sand.choices)).not.toContain('pier');
  const fever = three.moments.find(({ id }) => id === 'fever')!;
  expect(JSON.stringify(fever)).not.toMatch(/the warehouse, where|The warehouse is dry/);
});

/** Both counts of the first two episodes are missed once, so the third begins late. */
function late() {
  const t = read(beginSaga(SAGAS[0].id));
  for (let i = 0; i < 2; i++) {
    live(t, 60);
    expect(bookOf(t)).toMatchObject({ state: 'lost', missed: true });
    if (!i) t.state.money = 3000;
    expect(goOn(t, { withScar: true })).toBe(t);
    read(t);
  }
  return t;
}
test('15: the children grow with the years, and the defeat of Varus stays where it was', () => {
  const t = late();
  // A poor town was given one year more at the door of the second one.
  expect(sagaOf(t)!.late).toBe(3);
  const said: string[] = [];
  const letters: Record<string, string> = {};
  for (let i = 0; i < 20 * MONTH; i++) {
    const letter = letterNow(t);
    if (letter) {
      letters[letter.id] = letter.says;
      t.answerLetter(letter.choices.at(-1)?.id);
    } else t.step();
    if (i === 3 * MONTH) said.push(...t.state.freePlay!.wall.map(({ text }) => text));
  }
  // He was thirteen in July 4 CE, and now it is July 12 CE.
  expect(letters.where).toContain('I am twenty-one.');
  expect([13, 20, 23, 40].map(ageName)).toEqual(['thirteen', 'twenty', 'twenty-three', 'forty']);
  expect(said.join()).toContain('Only now I know the name of one man');
  expect(said.join()).not.toContain('Three legions are gone');
  // One year late it is still news: October 9 CE lies in the episode.
  const one_ = at(3);
  sagaOf(one_)!.late = 1;
  one_.state.freePlay!.years!.at(-1)!.add++;
  live(one_, 8);
  expect(
    one_.state
      .freePlay!.wall.concat(one_.state.freePlay!.queue as never)
      .map(({ text }) => text)
      .join(),
  ).toContain('Three legions are gone');
  const fee = two.moments.find(({ id }) => id === 'fee')!;
  expect(fee.says).toContain('I am {niconAge}.');
});
test('5: a debt closes the episode and not the road, as long as somebody lives there', () => {
  const t = at(2);
  live(t, 3);
  t.state.money = -1500;
  live(t, 1);
  expect(t.state.freePlay!.ruined).toBe(false);
  expect(bookOf(t)!.state).toBe('lost');
  expect(scenarioReport(t)!.say).toContain(SAGA_WORDS.broke);
  expect(ruin(t)).not.toBeNull();
  expect(ruin(again(t))).toEqual(ruin(t));
  expect(episodeAhead(t)!.episode.number).toBe(3);
  const next = goOn(again(t), { withScar: true })!;
  expect(next.state.money).toBeGreaterThanOrEqual(three.start.coins);
  expect(sagaOf(next)!.scar).toBe(two.id);
  read(next);
  live(next, 1);
  expect(bookOf(next)!.state).toBe('open');
});
test('5: where nobody lives any more no door is offered', () => {
  const t = at(2);
  for (const b of t.state.blds) if (b.kind === 'plot') Object.assign(b, { live: false, floors: 0 });
  over(t, 'lost');
  expect(episodeAhead(t)).toBeUndefined();
  expect(mayGoFree(t)).toBe(false);
  // Without people and without coins the town is over, as every free town.
  const empty = at(2);
  for (const b of empty.state.blds) if (b.kind === 'plot') Object.assign(b, { live: false, floors: 0 });
  empty.state.money = -1500;
  live(empty, 1);
  expect(empty.state.freePlay!.ruined).toBe(true);
  expect(episodeAhead(empty)).toBeUndefined();
});

test('14: a damaged saga opens from both of its places, and nothing else does', () => {
  const main = `scenario-saga-${SAGAS[0].id}` as const;
  const january = `january-${main}` as const;
  const t = read(beginSaga(SAGAS[0].id));
  const spoilt = (how: (state: Town['state']) => void) => {
    const save = JSON.parse(saveTown(t));
    how(save.state);
    return loadTown(JSON.stringify(save)).town!;
  };
  for (const id of ['the-rivers/99', 7]) {
    const broken = spoilt((state) => Object.assign(state.freePlay!.saga!.book, { id }));
    expect(sagaOf(broken)).toBeUndefined();
    for (const name of [main, january]) {
      expect(isAt(name, t)).toBe(true);
      expect(isAt(name, broken), name).toBe(true);
      // It is saved as it is now, and opens there again.
      expect(isAt(name, again(broken)), name).toBe(true);
    }
    expect(isAt('scenario-creditor', broken)).toBe(false);
  }
  const free = spoilt((state) => {
    delete state.freePlay!.saga;
  });
  const copy = again(over(read(beginSaga(SAGAS[0].id))));
  keepTown(copy);
  const valley = new Town(mapOf('arretium-open'), 'freePlay');
  valley.state.freePlay!.wasSaga = true;
  for (const wrong of [free, copy, valley])
    for (const name of [main, january]) expect(isAt(name, wrong)).toBe(false);
  // His copy of it has a place of its own.
  expect(isAt('free-river-mouth', copy)).toBe(true);
});

// ---------- the second look of Codex ----------
/** A temple of Portunus that opens on this day of August, in the third episode, with its offering given at once. */
function openTemple(month: number, day: number, isSaga = true) {
  const t = at(3);
  if (!isSaga) {
    over(t);
    keepTown(t);
    t.state.freePlay!.counts = { bought: {}, feasts: {} };
  }
  while (today(t).month !== month) live(t, 1);
  // A small town has no place for a god yet.
  Object.assign(t.state.freePlay!, { rank: 4, rankSeen: 4 });
  const temple = Object.assign(newBuilding(9100, 'portunus', 36, 28), { site: 0 });
  temple.god = { whole: true } as never;
  temple.work = { done: 3, running: false, ticksLeft: 0, got: {} } as Bld['work'];
  t.state.blds.push(temple);
  t.rebuild();
  const until = (day - 1) * DAY + 30;
  while (t.state.tick % MONTH < until)
    letterNow(t) ? t.answerLetter(letterNow(t)!.choices.at(-1)?.id) : t.step();
  temple.work!.done = 4;
  godStageDone(t, temple);
  t.state.freePlay!.gods = { rest: {}, last: { god: 'portunus', month: t.month() } } as never;
  live(t, month === 8 ? 1 : 2);
  return countNow(t, 'feast:portunus');
}
test('second 5: a temple that opens before 17 August has its feast in that August, in a saga only', () => {
  expect(openTemple(7, 10)).toBe(1);
  expect([1, 16, 18].map((day) => openTemple(8, day))).toEqual([1, 1, 0]);
  // A free town keeps its rule: the day of the opening is the feast of that year.
  expect(openTemple(8, 1, false)).toBe(0);
});
test('second 6: a free copy begins without the debt of the saga, and lives', () => {
  const t = over(at(3), 'lost');
  t.state.money = -1500;
  const copy = again(t);
  expect(keepTown(copy)).toBe(true);
  expect(copy.state.money).toBe(0);
  expect(t.state.money).toBe(-1500);
  const town = again(copy);
  live(town, 2);
  expect(town.state.freePlay!.ruined).toBe(false);
  expect(town.state.tick).toBe(copy.state.tick + 2 * MONTH);
  // Who has coins keeps them.
  const rich = over(at(3));
  rich.state.money = 321;
  keepTown(rich);
  expect(rich.state.money).toBe(321);
});
test('second 7: a debt loss of an older save finds its road, and an abandoned town stays over', () => {
  const t = at(2);
  const old = (how: (state: Town['state']) => void) => {
    const save = JSON.parse(saveTown(t));
    save.state.money = -1500;
    save.state.freePlay.ruined = true;
    how(save.state);
    return loadTown(JSON.stringify(save)).town!;
  };
  const lost = old(() => {});
  expect(lost.state.freePlay!.ruined).toBe(false);
  live(lost, 1);
  expect(bookOf(lost)).toMatchObject({ state: 'lost', broke: true });
  expect(episodeAhead(lost)!.episode.number).toBe(3);
  const empty = old((state) => {
    for (const b of state.blds) if (b.kind === 'plot') Object.assign(b, { live: false, floors: 0 });
  });
  expect(empty.state.freePlay!.ruined).toBe(true);
});
test('second 8: cargo is counted at the click, also when the clock stands and when a debt ends it', () => {
  const t = withBoat({ grain: 12, pottery: 3, wood: 3 });
  fillBoat(t);
  expect(cargo(t)).toMatchObject({ now: 9, state: 'done' });
  expect(takeBack(t, 'wood')).toBe('');
  expect(cargo(t)).toMatchObject({ now: 8, state: 'open' });
  expect(cargo(again(t))).toMatchObject({ now: 8, state: 'open' });
  t.state.money = -1500;
  live(t, 1);
  expect(bookOf(t)!.state).toBe('lost');
  expect(cargo(t)).toMatchObject({ now: 8, state: 'open' });
  expect(scenarioReport(t)!.say).toContain('8 of 9 loads');
});
test('second 9: who sleeps in a tent lives in the town', () => {
  const t = at(2);
  const plots = t.state.blds.filter((b) => b.kind === 'plot');
  t.state.freePlay!.homeless = plots.map(({ id, floors }) => ({ id, floors, month: t.month() }));
  for (const b of plots) Object.assign(b, { live: false, floors: 0 });
  t.revision++;
  expect(countPeople(t)).toBeGreaterThan(0);
  t.state.money = -1500;
  t.step();
  for (let i = 0; i < 200 && bookOf(t)!.state === 'open'; i++) t.step();
  expect(t.state.freePlay!.ruined).toBe(false);
  expect(bookOf(t)!.state).toBe('lost');
  expect(episodeAhead(t)!.episode.number).toBe(3);
  expect(goOn(t, { withScar: true })).toBe(t);
});
test('second 10: both bills for the channel come in the two Septembers that he promised', () => {
  // The second episode ends on its day, or one or two years later.
  for (const [answer, bill] of [
    ['ours', /^dug(Again)?$/],
    ['his', /^dugForUs(Again)?$/],
  ] as const)
    for (const more of [0, 12, 24]) {
      const t = at(2);
      const paid: string[] = [];
      const isOver = () => sagaOf(t)!.book.id === three.id && t.month() > sagaOf(t)!.began + 20;
      while (!isOver()) {
        const { book, began } = sagaOf(t)!;
        book.ends = 99;
        t.state.money = 3000;
        const letter = letterNow(t);
        if (book.id === two.id && t.month() === began + 24 + more) {
          over(t);
          goOn(t);
          read(t);
        } else if (letter)
          t.answerLetter(letter.choices.find(({ id }) => id === answer)?.id ?? letter.choices.at(-1)?.id);
        else {
          const told = Object.keys(book.told).length;
          t.step();
          if (Object.keys(book.told).length > told) {
            const last = Object.keys(book.told)
              .filter((id) => bill.test(id))
              .at(-1);
            const { month, shown } = today(t);
            const day = `${month} ${shown}`;
            if (last && book.told[last] === t.month() - began && paid.at(-1) !== day) paid.push(day);
          }
        }
      }
      // September 7 CE, and the rules count that year as 6.
      const first = 6;
      expect(paid, `${answer}, ${more}`).toEqual([`9 ${first}`, `9 ${first + 1}`]);
    }
}, 60000);
test('second 11: in March the clock explains itself before hunger and debt', () => {
  const t = over(at(2));
  while (!waitsForStory(t)) live(t, 1);
  t.state.money = -10;
  for (const one of [t, again(t)]) expect(guide(one)!.task).toBe(SAGA_WORDS.waitsFor);
});
test('second 12: a stage that is being built is waited for, and not started again', () => {
  for (const done of [0, 1]) {
    const t = withPort(done);
    const next = goOn(t, { withScar: true })!;
    read(next);
    const port = next.listOf('port', ['port'])[0];
    port.work!.running = true;
    next.revision++;
    const step = sagaGuide(next)!;
    expect(step.task).not.toContain('Start');
    expect(step.task).toContain('is being built');
  }
});
test('second 14: a boat that waits goes free with the town, and comes once', () => {
  const t = over(at(3));
  expect(t.state.freePlay!.boats).toBe(1);
  keepTown(t);
  const town = again(t);
  town.state.blds.push(Object.assign(newBuilding(9000, 'landing', 24, 45), { site: 0 }));
  town.rebuild();
  live(town, 3);
  expect(town.state.freePlay!.ships).toMatchObject([{ kind: 'boat', home: 9000 }]);
  expect(town.state.freePlay!.boats).toBeUndefined();
});
test('second 16: nobody calls a boat empty that may be full, and Nicon knows that a law has exceptions', () => {
  expect(JSON.stringify(three.guide)).not.toContain('empty');
  expect(two.moments.find(({ id }) => id === 'fee')!.says).toContain('mostly');
});
test('second 13: goods that come back after a year leave no negative pace', () => {
  const t = withBoat({ grain: 12, pottery: 3, wood: 3 });
  expect(setAside(t, 'wood')).toBe('');
  live(t, 5);
  const book = bookOf(t)!;
  Object.assign(book, { ends: 99 });
  expect(takeBack(t, 'wood')).toBe('');
  for (let i = 0; i < 14; i++) {
    live(t, 1);
    expect(flow(t, 'wood').used, `month ${i}`).toBeGreaterThanOrEqual(0);
  }
});
test('second 15: a feast behind a closed temple, and a delay without an end, are refused', () => {
  const files = {
    saga: riverFiles.saga,
    1: riverFiles['1'],
    2: riverFiles['2'],
    3: riverFiles['3'],
  } as Record<string, Record<string, unknown>>;
  const problems = (name: string, more: object) =>
    readSaga({ ...files, [name]: { ...files[name], ...more } }).problems.join('\n');
  expect(problems('1', {})).toBe('');
  const closed = ['quarry', 'portunus'];
  expect(problems('3', { closed })).toContain('3.yaml, goals, feast: "portunus" is hidden or closed');
  const long = '9'.repeat(330);
  const moments = files['1'].moments as object[];
  expect(
    problems('1', {
      moments: [
        ...moments,
        {
          id: 'again',
          when: { date: 'May 4 CE' },
          from: 'marcus',
          says: 'x',
          'again after': `${long} months`,
          answers: [{ id: 'a', button: 'A' }],
        },
      ],
    }),
  ).toContain('again after');
  const guideOf = { say: 'x', task: 'x', until: { after: `boat + ${long} months` } };
  expect(problems('1', { guide: [guideOf] })).toContain('guide, number 1, until, after');
});

// ---------- the third look ----------
test('third 13: whoever builds a stage is not asked to start it', () => {
  const t = at(2);
  const port = Object.assign(newBuilding(9101, 'port', 6, 2), { site: 0 });
  t.state.blds.push(port);
  for (const done of [0, 1]) {
    port.work = { done, running: true, ticksLeft: 500, got: {} } as Bld['work'];
    t.revision++;
    t.rebuild();
    const { task, tool } = scenarioGuide(t)!;
    expect(task, `${done}`).toContain('The port is being built.');
    expect(tool).toBeUndefined();
    port.work!.running = false;
    t.revision++;
    expect(scenarioGuide(t)!.task).not.toContain('is being built');
  }
});
test('third 14: an easier goal behind a closed temple is refused too', () => {
  const [file, turn] = [
    riverFiles['3'] as Record<string, unknown>,
    (riverFiles['3'] as { turn: { new: object[] } }).turn,
  ];
  const easier = { if: { 'at least': { people: 1 } }, feast: 'vulcan' };
  const problems = (closed: string[]) =>
    readSaga({
      ...riverFiles,
      3: { ...file, closed, turn: { ...turn, new: [{ ...turn.new[0], easier }] } },
    }).problems.join('\n');
  expect(problems(['quarry', 'vulcan'])).toContain('3.yaml, goals, aside: "vulcan" is hidden or closed');
  expect(problems(['quarry'])).toBe('');
});
test('third 12: a debt that ends the second episode does not move the second bill', () => {
  for (const [answer, id] of [
    ['ours', 'dug'],
    ['his', 'dugForUs'],
  ]) {
    const t = at(2);
    const rich = (months: number) => {
      for (let i = 0; i < months; i++) {
        t.state.money = Math.max(t.state.money, 3000);
        live(t, 1, [`channel/${answer}`]);
      }
    };
    // The first bill came in September 7 CE. In June 8 CE the town is bankrupt.
    rich(27);
    expect(bookOf(t)!.told[id]).toBe(18);
    t.state.money = -1500;
    live(t, 1);
    expect(bookOf(t)).toMatchObject({ state: 'lost', broke: true });
    goOn(t, { withScar: true });
    read(t);
    expect(today(t)).toMatchObject({ month: 3, shown: 8 });
    // Its day was in September 8 CE. Nobody was there to read it, so it is the first thing that he hears now.
    rich(2);
    expect(bookOf(t)!.told[id]).toBe(1);
    const said = [...t.state.freePlay!.wall, ...t.state.freePlay!.queue]
      .filter(({ key }) => key === id)
      .at(-1)!;
    expect(said.text).toContain('in September');
    rich(8);
    expect(Object.keys(bookOf(t)!.told).filter((one) => one.startsWith('dug'))).toEqual([id]);
  }
}, 60000);
