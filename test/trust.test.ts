import { expect, test } from 'bun:test';
import { FIRING } from '../src/data/goods';
import { handbook } from '../src/data/handbook';
import type { Level } from '../src/data/levels';
import { ARRETIUM, VALLEY } from '../src/data/maps';
import { SCENARIOS, scenarioOf } from '../src/data/scenarios';
import { WORK_WORDS } from '../src/data/text/trust';
import { WINTER_SHIFT } from '../src/data/trust';
import { MONTH } from '../src/data/year';
import { writeYear } from '../src/sim/annals';
import { placePiece } from '../src/sim/beautyBuildings';
import { workingGardeners } from '../src/sim/beautyCare';
import { honours } from '../src/sim/beautySites';
import { coinTotal } from '../src/sim/coins';
import { freeNoticeNow, isFreeNoticeTrue } from '../src/sim/freePlay';
import { flow } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { balanceAhead, yearAhead } from '../src/sim/outlook';
import { loadTown, saveTown } from '../src/sim/save';
import { buildScenario } from '../src/sim/scenarioTown';
import { countWorkers } from '../src/sim/staff';
import { addNotice, paintNext } from '../src/sim/story/wall';
import { Town } from '../src/sim/town';
import { closeWork, hirePotters, monthsToWait, warningKey, winterKiln } from '../src/sim/trust';
import { bookRules } from '../src/ui/handbook/rules';
import { handsFree } from '../src/ui/numbers';
import { packTowns, unpackTowns } from '../src/ui/townFile';
import { workLines } from '../src/ui/workLines';
import { HANDS_BALANCE } from './balance';
import { compareFuture, TownLaw } from './law';
import { during } from './switches';
import { WORK } from './trustLaw';

// A street that can eat for two years even if the shop closes. No well and no paid work.
function street(level: Level = 'roman', many = 6) {
  const t = new Town(VALLEY, 'freePlay', level);
  t.pave(Array.from({ length: 20 }, (_, i) => tileAt(t, i, 24)));
  const homes = Array.from({ length: many }, (_, i) => t.place('plot', 3 + i * 2, 25)!);
  for (const home of homes) Object.assign(home, { site: 0, live: true, floors: 1, pantry: { grain: 40 } });
  t.rebuild();
  const book = t.state.freePlay!;
  return { t, book, year: book.trust!, home: homes[0], kiln: t.state.blds[0] };
}
function until(t: Town, tick: number) {
  while (t.state.tick < tick) {
    t.step();
    t.news.length = 0;
  }
}
test('only new free towns keep a work year', () => {
  expect(new Town(ARRETIUM).state.freePlay).toBeNull();
  for (const def of SCENARIOS) {
    const town = buildScenario(def).town;
    expect(town.state.freePlay?.trust).toBeUndefined();
    expect(saveTown(town)).toEqual(during({ trust: false }, () => saveTown(buildScenario(def).town)));
  }
  const old = during({ trust: false }, () => saveTown(new Town(VALLEY)));
  expect(loadTown(old).town!.state.freePlay!.trust).toBeUndefined();
  expect(saveTown(loadTown(old).town!)).toEqual(old);
});
test('People and the handbook show the winter choice only for towns with a work year', () => {
  const { t, home, kiln } = street();
  const work = (town: Town) =>
    handbook(bookRules(town))
      .find((p) => p.id === 'work')!
      .paragraphs!.join(' ');
  expect(work(t)).toContain(WORK_WORDS.hire);
  expect(workLines(t)).not.toContain('data-do="potters"');
  until(t, 21 * MONTH + 1);
  expect(workLines(t)).toContain(`data-do="go" data-id="${home.id}"`);
  expect(workLines(t)).toContain(WORK_WORDS.hire);
  expect(workLines(t)).toContain(WORK_WORDS.terms);
  hirePotters(t, true);
  expect(workLines(t)).toContain(WORK_WORDS.noKiln);
  kiln.fire = { ticksLeft: 2 * MONTH };
  t.rebuild();
  expect(workLines(t)).toContain(WORK_WORDS.working);
  expect(workLines(t)).toContain(WORK_WORDS.release);
  expect(workLines(t).match(/<p>/g)).toHaveLength(4);
  const free = handsFree(t);
  hirePotters(t, false);
  expect(handsFree(t)).toBe(free + WINTER_SHIFT.hands);
  delete t.state.freePlay!.trust;
  expect(workLines(t)).toBe('');
  expect(work(t)).not.toContain(WORK_WORDS.hire);
});
test('stray work books and notices never keep an older town or a scenario shut', () => {
  const normal = new Town(VALLEY);
  const scenario = buildScenario(scenarioOf('creditor')).town;
  for (const t of [normal, scenario]) {
    const clean = JSON.parse(saveTown(t));
    delete clean.state.freePlay.trust;
    for (const entry of [
      null,
      'winter',
      { months: 5 },
      { unpaid: 0.1 },
      { hired: true },
      { winter: 1, shift: 2 },
      { warning: { home: 1, since: 0 } },
      { left: { home: 1, month: 36 } },
      ...(t === scenario ? [{}] : []),
    ]) {
      const save = structuredClone(clean);
      const book = save.state.freePlay;
      book.trust =
        entry && typeof entry === 'object' ? { months: 0, unpaid: 0, shift: 0, winter: 0, ...entry } : entry;
      book.queue.push({ key: 'trust-warn-1-0', text: false });
      book.wall.push({ key: 'trust-left', kind: 'important', place: -1 });
      const { town } = loadTown(JSON.stringify(save));
      expect(town?.state.freePlay).toEqual(clean.state.freePlay);
    }
  }
});
test('save and resume a warning, a part-paid winter shift and the March decision', () => {
  const { t, year, kiln } = street();
  until(t, 21 * MONTH);
  expect(year.warning).toBeDefined();
  hirePotters(t, true);
  kiln.fire = { ticksLeft: 2 * MONTH };
  t.rebuild();
  until(t, 22 * MONTH);
  expect(year.shift).toBe(MONTH);
  expect(compareFuture(t, 2)).toBeUndefined();
  hirePotters(t, false);
  until(t, 24 * MONTH);
  expect(compareFuture(t, 2)).toBeUndefined();
  const neglected = street().t;
  until(neglected, 24 * MONTH);
  expect(compareFuture(neglected, 2)).toBeUndefined();
  expect(neglected.state.freePlay?.trust?.left).toBeDefined();
  expect(compareFuture(neglected, 2)).toBeUndefined();
});
test('a quiet winter alone never raises a warning, even with no paid hours in winter', () => {
  const { t, book, year, home } = street();
  home.got.food = 1;
  for (let m = 1; m <= 12; m++) {
    t.state.tick = m * MONTH + 1;
    book.pay.workerTicks = m <= 9 ? countWorkers(t) * MONTH : 0;
    closeWork(t, year);
  }
  expect(year.last).toBe(3);
  expect(year.warning).toBeUndefined();
});
test('one hour at double pay counts once, and an incomplete year cannot give notice', () => {
  const { t, year, book } = street();
  t.state.tick = 10 * MONTH + 1;
  year.shift = year.winter = MONTH;
  book.pay.workerTicks = 10 * MONTH;
  expect(closeWork(t, year)).toBe(WINTER_SHIFT.hands * WINTER_SHIFT.wage);
  expect(year.unpaid).toBeCloseTo(1 - (10 + WINTER_SHIFT.hands) / countWorkers(t));
  t.state.tick = 12 * MONTH + 1;
  closeWork(t, year);
  expect(year.last).toBeUndefined();
  expect(year.warning).toBeUndefined();
});
test('a family that leaves from hunger cannot pass its warning to the next tenants', () => {
  const { t, year, home } = street();
  until(t, 12 * MONTH + 500);
  expect(year.warning?.home).toBe(home.id);
  home.pantry = {};
  home.got.food = 0;
  // Look on the day they leave. The gate can send new tenants before the next count.
  while (home.live && t.state.tick < 17 * MONTH) t.step();
  expect(home.live).toBe(false);
  expect(year.warning).toBeUndefined();
  Object.assign(home, { live: true, floors: 1, pantry: { grain: 40 } });
  t.rebuild();
  until(t, 24 * MONTH + 1);
  expect(home.live).toBe(true);
  expect(year.left).toBeUndefined();
});
test('a fed household waits a full year after the warning at its door, then the plot waits six months', () => {
  const { t, book, year, home } = street();
  until(t, 12 * MONTH + 500);
  expect(year.last).toBe(12);
  expect(year.warning?.home).toBe(home.id);
  const warning = book.wall.find((n) => n.key === warningKey(year.warning!));
  expect(warning?.place).toBe(tileAt(t, home.x, home.y));
  until(t, 24 * MONTH);
  expect(home.live).toBe(true);
  const law = new TownLaw(t, [WORK]);
  t.step();
  expect(law.check()).toEqual([]);
  expect(home.live).toBe(false);
  expect(home.pantry).toBeUndefined();
  expect(year.left).toEqual({ home: home.id, month: 24 });
  writeYear(t, -25);
  expect(book.annals!.at(-1)?.line).toBe('trustLeft');
  expect(monthsToWait(t, home.id)).toBe(6);
  until(t, 29 * MONTH);
  expect(monthsToWait(t, home.id)).toBe(1);
  until(t, 30 * MONTH);
  expect(monthsToWait(t, home.id)).toBe(0);
  expect(home.live).toBe(false);
});
test('give the family a well before March and it stays', () => {
  const { t, year, home } = street('stern');
  until(t, 23 * MONTH);
  expect(year.warning?.home).toBe(home.id);
  t.place('well', 3, 23);
  until(t, 24 * MONTH + 1);
  expect(home.at.water).toBeDefined();
  expect(home.live).toBe(true);
  expect(year.warning).toBeUndefined();
  expect(year.left).toBeUndefined();
  writeYear(t, -25);
  expect(t.state.freePlay!.annals!.at(-1)?.line).toBe('trustStayed');
});
test('a missing or late warning cannot cost the family its home', () => {
  for (const late of [false, true]) {
    const { t, book, year, home } = street();
    until(t, 24 * MONTH);
    const key = warningKey(year.warning!);
    if (late) book.wall.find((n) => n.key === key)!.tick = t.state.tick - MONTH;
    else book.wall = book.wall.filter((n) => n.key !== key);
    t.step();
    expect(home.live).toBe(true);
    expect(year.left).toBeUndefined();
  }
});
test('Calm forgives the shortfall, and the last family always stays', () => {
  for (const { t, year } of [street('calm'), street('roman', 1)]) {
    until(t, 24 * MONTH + 1);
    expect(year.last).toBe(12);
    expect(year.warning).toBeUndefined();
    expect(year.left).toBeUndefined();
  }
});
test('only a working winter shift costs double wages and adds half a crew to one kiln', () => {
  const { t, year, kiln, book } = street();
  hirePotters(t, true);
  expect(year.hired).toBeUndefined();
  until(t, 9 * MONTH + 1);
  hirePotters(t, true);
  expect(winterKiln(t)).toBeUndefined();
  kiln.fire = { ticksLeft: 2 * MONTH };
  t.rebuild();
  expect(winterKiln(t)).toBe(kiln);
  const law = new TownLaw(t, [WORK, HANDS_BALANCE]);
  for (let i = 0; i < MONTH; i++) {
    t.step();
    const wrong = law.check();
    if (wrong.length) throw Error(wrong.join(', '));
  }
  expect(year.winter).toBe(MONTH);
  expect(kiln.fire?.ticksLeft).toBe(MONTH / 2);
  expect(flow(t, 'pottery').made).toBe(0);
  expect(t.state.coins?.wages?.at(-2)).toBeCloseTo(
    -10 - (WINTER_SHIFT.hands * WINTER_SHIFT.wage * (MONTH - 1)) / MONTH,
  );
  expect(year.shift).toBe(1);
  expect(book.pay.workerTicks).toBe(0);
  until(t, 10 * MONTH + 1 + MONTH / 3);
  expect(flow(t, 'pottery').made).toBe(FIRING.pottery);
  until(t, 12 * MONTH + 1);
  expect(year.hired).toBeUndefined();
  expect(year.winter).toBe(0);
});

test('the law sees a second shift paid without work and a departure without notice', () => {
  const { t, year, home } = street();
  const law = new TownLaw(t, [WORK]);
  year.shift = year.winter = 1;
  year.left = { home: home.id, month: 0 };
  expect(law.check()).toHaveLength(2);
});
test('a kiln that lacks five spare hands cannot hire a second crew', () => {
  const { t, year, kiln } = street('roman', 4);
  until(t, 9 * MONTH + 1);
  kiln.fire = { ticksLeft: 2 * MONTH };
  t.rebuild();
  hirePotters(t, true);
  expect(winterKiln(t)).toBeUndefined();
  until(t, 10 * MONTH + 1);
  expect(year.winter).toBe(0);
  expect(kiln.fire?.ticksLeft).toBe(MONTH);
});

test('if all the other homes empty after the warning, the last family stays', () => {
  const { t, year, home } = street();
  until(t, 24 * MONTH);
  expect(year.warning?.home).toBe(home.id);
  for (const other of t.state.blds)
    if (other.kind === 'plot' && other !== home) Object.assign(other, { live: false, floors: 0 });
  t.step();
  expect(year.left).toBeUndefined();
  expect(home.live).toBe(true);
});

test('one month on the extra shift answers the warning, even if the well never comes', () => {
  const { t, year, home, kiln } = street();
  until(t, 21 * MONTH + 1);
  expect(year.warning?.home).toBe(home.id);
  kiln.fire = { ticksLeft: 2 * MONTH };
  t.rebuild();
  hirePotters(t, true);
  until(t, 22 * MONTH + 1);
  expect(year.winter).toBe(MONTH);
  until(t, 24 * MONTH + 1);
  expect(home.live).toBe(true);
  expect(year.warning).toBeUndefined();
  expect(year.left).toBeUndefined();
});

test('enough ordinary work over the second year also keeps the family', () => {
  const { t, year, home, book } = street();
  until(t, 12 * MONTH + 500);
  expect(year.warning?.home).toBe(home.id);
  for (let m = 13; m <= 24; m++) {
    t.state.tick = m * MONTH + 1;
    book.pay.workerTicks = countWorkers(t) * MONTH;
    closeWork(t, year);
  }
  expect(year.last).toBe(0);
  expect(home.live).toBe(true);
  expect(year.warning).toBeUndefined();
  expect(year.left).toBeUndefined();
});

test('Undo changes only the winter order and leaves the wages and the street alone', () => {
  const { t, year, kiln } = street();
  t.state.tick = 9 * MONTH + 1;
  kiln.fire = { ticksLeft: 2 * MONTH };
  t.rebuild();
  const doors = t.state.blds.length;
  hirePotters(t, true);
  until(t, t.state.tick + MONTH / 10);
  hirePotters(t, false);
  t.undo();
  expect(year.hired).toBe(true);
  t.undo();
  expect(t.state.blds).toHaveLength(doors);
  expect(year.hired).toBeUndefined();
  expect(year.shift).toBe(MONTH / 10);
  until(t, 10 * MONTH + 1);
  expect(coinTotal(t, 'wages')).toBeCloseTo(-11);
  t.clearUndo();
  hirePotters(t, true);
  hirePotters(t, false);
  until(t, 12 * MONTH + 1);
  t.undo();
  expect(t.lastUndo).toEqual({ skipped: 2, took: false });
  expect(year.hired).toBeUndefined();
});

test('a full February of work keeps the family on Stern, even across a save on 1 March', () => {
  const { t, year, kiln, home } = street('stern');
  until(t, 23 * MONTH);
  expect(year.warning?.home).toBe(home.id);
  kiln.fire = { ticksLeft: 2 * MONTH };
  t.rebuild();
  hirePotters(t, true);
  until(t, 24 * MONTH - 1);
  const law = new TownLaw(t, [WORK, HANDS_BALANCE]);
  t.step();
  expect(law.check()).toEqual([]);
  expect(year.winter).toBe(MONTH);
  expect(compareFuture(t, 2)).toBeUndefined();
  expect(home.live).toBe(true);
  expect(year.left).toBeUndefined();
  expect(year.hired).toBeUndefined();
});

test('Calm settles December once, forgives the wages once and closes Undo', () => {
  const { t, kiln, year } = street('calm');
  t.state.tick = 9 * MONTH;
  t.state.money = -100;
  kiln.fire = { ticksLeft: 2 * MONTH };
  t.rebuild();
  hirePotters(t, true);
  until(t, 10 * MONTH);
  expect(year.winter).toBe(MONTH);
  const saved = loadTown(saveTown(t)).town!;
  t.step();
  saved.step();
  expect(coinTotal(t, 'forgiven')).toBeCloseTo(-coinTotal(t, 'wages') - coinTotal(t, 'upkeep'));
  expect(coinTotal(t, 'wages')).toBeCloseTo(-20 - 10 / MONTH);
  expect(t.state.money).toBeCloseTo(-100);
  expect(t.canUndo).toBe(false);
  expect(saved.state.money).toBe(t.state.money);
  expect(saved.state.freePlay?.trust).toEqual(year);
});

test('a second crew comes before the potters, who resume only when five hands are free', () => {
  const { t, kiln, year } = street('roman', 7);
  t.state.tick = 9 * MONTH + 1;
  const temple = t.place('temple', 14, 20)!;
  temple.site = 0;
  kiln.fire = { ticksLeft: 2 * MONTH };
  t.rebuild();
  expect(t.startStage(temple.id)).toBe('');
  hirePotters(t, true);
  expect(winterKiln(t)).toBe(kiln);
  t.doubleHands(temple.id, true);
  expect(temple.work!.second).toBe(true);
  expect(winterKiln(t)).toBeUndefined();
  t.step();
  expect(year.winter).toBe(0);
  t.undo();
  expect(winterKiln(t)).toBe(kiln);
  t.step();
  expect(year.winter).toBe(1);
});

test('winter work does not undo the pause promised to Manius in August', () => {
  const { t, year, book } = street();
  const kiln = t.place('kiln', 9, 22)!;
  kiln.site = 0;
  kiln.fire = { ticksLeft: MONTH };
  t.state.tick = 17 * MONTH;
  book.favours!.now = { id: 'kilns', state: 'taken', asked: 15, due: 18, wants: 0 };
  t.pause(kiln.id, true);
  hirePotters(t, true);
  expect(year.hired).toBeUndefined();
  until(t, 18 * MONTH);
  expect(honours(t)).toContain('favour-kilns');
  until(t, 21 * MONTH);
  hirePotters(t, true);
  t.step();
  expect(kiln.fire.ticksLeft).toBe(MONTH);
  expect(year.winter).toBe(0);
  expect(honours(t).filter((h) => h === 'favour-kilns')).toHaveLength(1);
});

test('a save cannot count a month of December work with no wages before the January payday', () => {
  const { t, year } = street();
  until(t, 22 * MONTH);
  expect(year.warning).toBeDefined();
  const file = JSON.parse(saveTown(t));
  file.state.freePlay.trust.winter = MONTH;
  expect(file.state.freePlay.trust.shift).toBe(0);
  const loaded = loadTown(JSON.stringify(file)).town!;
  expect(loaded.state.freePlay!.trust?.winter ?? 0).toBe(0);
});

test('a damaged wall entry cannot stand in for the actual warning to the family', () => {
  const { t, book, year, home } = street();
  until(t, 24 * MONTH);
  const n = book.wall.find((n) => n.key === warningKey(year.warning!))!;
  n.text = WORK_WORDS.stayed;
  const loaded = loadTown(saveTown(t)).town!;
  loaded.step();
  expect(loaded.bld(home.id)!.live).toBe(true);
});

test('after water reaches the door the warning gives way without waiting for payday', () => {
  const { t, year, home, book } = street();
  until(t, 12 * MONTH + 500);
  const n = book.wall.find((n) => n.key === warningKey(year.warning!))!;
  expect(isFreeNoticeTrue(t, n)).toBe(true);
  t.place('well', 3, 23);
  until(t, 12 * MONTH + 650);
  expect(home.at.water).toBeDefined();
  expect(isFreeNoticeTrue(t, n)).toBe(false);
  expect(workLines(t)).not.toContain('may leave');
  expect(workLines(t)).toContain('water');
});

test('People and the notice stop promising a full month when February has too little time left', () => {
  const { t, year, home, book } = street();
  until(t, 23 * MONTH);
  const n = book.wall.find((n) => n.key === warningKey(year.warning!))!;
  expect(year.warning?.home).toBe(home.id);
  expect(freeNoticeNow(t, n)).toContain('winter work');
  expect(workLines(t)).toContain(WORK_WORDS.warning);
  t.step();
  expect(workLines(t)).not.toContain(WORK_WORDS.warning);
  expect(workLines(t)).toContain('water');
  expect(freeNoticeNow(t, n)).not.toContain('winter work');
  expect(freeNoticeNow(t, n)).toContain('water');
});

test('a family request waits until the month after a buyer asks', () => {
  const { t, year, book } = street();
  until(t, 12 * MONTH);
  book.queue = [];
  book.wall = [];
  addNotice(t, book, 'important', 'order-asked-12', 'A buyer');
  paintNext(t, book);
  until(t, 13 * MONTH - 1);
  const key = warningKey(year.warning!);
  expect(book.wall.some((n) => n.key === key)).toBe(false);
  expect(book.queue.some((n) => n.key === key)).toBe(true);
  until(t, 14 * MONTH - 1);
  expect(book.wall.filter((n) => n.key === key)).toHaveLength(1);
});

test('the forecast keeps wages already earned and stops at the end of the current firing', () => {
  const { t, kiln, year } = street('stern');
  t.state.tick = 9 * MONTH + 1;
  kiln.fire = { ticksLeft: 2 * MONTH };
  t.rebuild();
  hirePotters(t, true);
  until(t, t.state.tick + MONTH / 2);
  expect(year.shift).toBe(MONTH / 2);
  const without = new Town(t.map, structuredClone(t.state));
  delete without.state.freePlay!.trust;
  const ordinary = yearAhead(without);
  const balance = balanceAhead(without);
  hirePotters(t, false);
  expect(yearAhead(t).purse[0]).toBeCloseTo(ordinary.purse[0] - 5);
  expect(balanceAhead(t)).toBeCloseTo(balance - 5 / 12);
  t.undo();
  // The firing has 1,050 ticks left. At the higher rate it ends after another 700.
  const total = (10 * (MONTH / 2 + 700)) / MONTH;
  const extra = yearAhead(t);
  expect(extra.purse[0]).toBeCloseTo(ordinary.purse[0] - (10 * (MONTH - 1)) / MONTH);
  expect(extra.purse[1]).toBeCloseTo(ordinary.purse[1] - total);
  expect(extra.purse.at(-1)).toBeCloseTo(ordinary.purse.at(-1)! - total);
  expect(balanceAhead(t)).toBeCloseTo(balance - total / 12);
  expect(extra.coins).toBe(ordinary.coins);
  expect(year.shift).toBe(MONTH / 2);
});
test('People shows how much of the month the potters have worked after a pause', () => {
  const { t, year, kiln } = street();
  until(t, 21 * MONTH);
  expect(year.warning).toBeDefined();
  kiln.fire = { ticksLeft: 2 * MONTH };
  t.rebuild();
  hirePotters(t, true);
  until(t, t.state.tick + MONTH / 2);
  hirePotters(t, false);
  expect(year.winter).toBe(MONTH / 2);
  expect(workLines(t)).toContain('50% done');
  expect(workLines(t).match(/<p>/g)).toHaveLength(4);
  t.undo();
  until(t, 22 * MONTH - 1);
  expect(workLines(t)).toContain('99% done');
  t.step();
  expect(workLines(t)).toContain(WORK_WORDS.answered);
});
test('a winter wage book and its family survive a town file and an independent copy', async () => {
  const { t, year, kiln } = street();
  until(t, 21 * MONTH);
  kiln.fire = { ticksLeft: 2 * MONTH };
  t.rebuild();
  hirePotters(t, true);
  until(t, t.state.tick + 419);
  const text = saveTown(t);
  const file = await unpackTowns(
    await packTowns({ towns: [{ saves: [{ name: 'game', text }], pictures: [] }], marks: {} }),
  );
  if (typeof file === 'string') throw Error(file);
  const reopened = loadTown(file.towns[0].saves[0].text).town!;
  const copy = new Town(t.map, structuredClone(t.state));
  expect(reopened.state.freePlay!.trust).toEqual(year);
  expect(year.warning).toBeDefined();
  hirePotters(copy, false);
  expect(year.hired).toBe(true);
  for (const town of [t, reopened, copy]) until(town, 22 * MONTH + 1);
  expect(reopened.state).toEqual(t.state);
  expect(copy.state.freePlay!.trust!.winter).toBe(419);
  expect(copy.state.freePlay!.trust!.warning).toBeDefined();
  expect(year.warning).toBeUndefined();
});
test('gardeners work before the last five hands go to the kiln', () => {
  const { t, kiln, year } = street('roman', 5);
  t.state.tick = 9 * MONTH + 1;
  kiln.fire = { ticksLeft: 2 * MONTH };
  t.rebuild();
  hirePotters(t, true);
  expect(winterKiln(t)).toBe(kiln);
  const bed = placePiece(t, 'herbs', tileAt(t, 3, 23))!;
  expect(bed).not.toBeNull();
  expect(workingGardeners(t)).toBe(3);
  expect(winterKiln(t)).toBeUndefined();
  t.step();
  expect(year.winter).toBe(0);
  expect(bed.tended).toBe(t.month());
  t.undo();
  expect(winterKiln(t)).toBe(kiln);
  t.step();
  expect(year.winter).toBe(1);
});
