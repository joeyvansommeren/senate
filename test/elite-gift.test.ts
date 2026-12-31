// The gift of the year, the house of an old patron, and what the panels say in each state.
import { expect, test } from 'bun:test';
import { COUNCIL } from '../src/data/council';
import { ELITE_GIFT, ELITE_LEVELS } from '../src/data/elite';
import { TOWN_SHARE } from '../src/data/patron';
import { MONTH } from '../src/data/year';
import { familyArrives, liveLevel } from '../src/sim/elite';
import { answerGift, giftOf, giver, isSupperJoy, stepEliteGift } from '../src/sim/eliteGift';
import { mayMoveIn, moveIn } from '../src/sim/eliteMove';
import { tileAt } from '../src/sim/ground';
import { hasNeed } from '../src/sim/homes';
import { monthlyTax } from '../src/sim/money';
import { stepPatron, walkUsers } from '../src/sim/patron';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { eliteGiftPanel, houseHtml, houseNote, housesWant, houseTitle, moveButton } from '../src/ui/elite';
import { game } from '../src/ui/game';
import { peopleAtDoor } from '../src/view/richDoor';
import { stateOf } from '../src/view/states';
import { put, richTown } from './elite-town';
import { compareFuture, TownLaw } from './law';
import { LAWS } from './laws';

/** Without the works that only the helper built, so that a save can hold the town. */
function domus(level: 1 | 2 | 3 | 4 = 3) {
  const all = richTown();
  const { t, plot, theatre, temple, conduit } = all;
  t.state.blds = t.state.blds.filter((b) => b !== theatre && b !== temple);
  conduit.work!.done = 2;
  delete t.state.freePlay!.pit;
  familyArrives(t, plot);
  Object.assign(plot.house!, {
    level,
    left: { pottery: 3, cloth: 3, wine: 3, oil: 3 },
    ate: { grain: t.month(), beans: t.month(), fish: t.month() },
    gave: t.month() - 12,
  });
  plot.change = 0;
  t.rebuild();
  t.state.freePlay!.queue = [];
  return all;
}
/** A look at the town on the day of the council, so many months from now. */
function day(t: Town, months = 0) {
  t.state.tick = (t.month() + months) * MONTH + COUNCIL.sitsAt;
  stepEliteGift(t);
}
function withTown<T>(t: Town, look: () => T) {
  const before = game.town;
  game.town = t;
  try {
    return look();
  } finally {
    game.town = before;
  }
}

test('one gift a year for the whole town, from the house that waited longest', () => {
  const { t, plot } = domus();
  const other = put(t, 'elite', 4, 25);
  other.family = 3;
  Object.assign(other.house!, { level: 2, gave: plot.house!.gave - 1 });
  t.rebuild();
  day(t);
  expect(giver(t)).toBe(other);
  expect(answerGift(t, 'coins')).toBe(true);
  day(t, 1);
  expect(giver(t)).toBeUndefined();
  day(t, 10);
  expect(giver(t)).toBeUndefined();
  day(t, 1);
  expect(giver(t)).toBe(plot);
});

test('a house of the first level, a shut one and one that fell this year give nothing', () => {
  for (const change of [{ level: 1 }, { level: 1, shut: 30 }, { gave: 35 }]) {
    const { t, plot } = domus();
    Object.assign(plot.house!, change);
    day(t);
    expect(giver(t), JSON.stringify(change)).toBeUndefined();
  }
});

test('coins go into the chest once, and a supper stays in the mind of the street for six months', () => {
  const { t, plot, homes } = domus();
  day(t);
  const chest = t.state.money;
  expect(giftOf(t, plot).coins).toBe(120);
  expect(answerGift(t, 'coins')).toBe(true);
  expect(answerGift(t, 'coins')).toBe(false);
  expect(t.state.money).toBe(chest + 120);
  const { t: other, homes: near } = domus();
  day(other);
  expect(giftOf(other, giver(other)!).supper).toBe(3);
  answerGift(other, 'supper');
  for (const home of near) {
    expect(home.joyUntil).toBe(other.state.tick + ELITE_GIFT.joy * MONTH);
    expect(isSupperJoy(other, home)).toBe(true);
  }
  expect(homes[0].joyUntil).toBeUndefined();
  expect(loadTown(saveTown(other)).town).not.toBeNull();
});

test('who gives no answer gets the supper after two months, and a house that is gone asks nothing', () => {
  const { t, plot, homes } = domus();
  day(t);
  day(t, 1);
  expect(giver(t)).toBe(plot);
  day(t, 1);
  expect(giver(t)).toBeUndefined();
  expect(homes[0].joyUntil).toBeGreaterThan(t.state.tick);
  const { t: other, plot: gone } = domus();
  day(other);
  other.remove(tileAt(other, gone.x, gone.y));
  expect(giver(other)).toBeUndefined();
  expect(loadTown(saveTown(other)).town!.state.freePlay!.elite?.ask).toEqual(
    other.state.freePlay!.elite!.ask,
  );
  day(other, 1);
  expect(other.state.freePlay!.elite?.ask).toBeUndefined();
});

/** Two homes that only a longer walk brings to the shrine. */
function farHomes(t: Town) {
  return [20, 22].map((x) => {
    const home = t.place('plot', x, 22)!;
    return Object.assign(home, { live: true, q: 1, floors: 1 });
  });
}
test('a walk from the third level on: the town pays its share, and the name stays when the house goes', () => {
  const { t, plot, shrine } = domus();
  const far = farHomes(t);
  t.rebuild();
  plot.house!.level = 2;
  expect(giftOf(t, plot).walk).toBeUndefined();
  plot.house!.level = 3;
  expect(giftOf(t, plot).walk).toEqual({ place: shrine, homes: 2 });
  day(t);
  t.state.money = TOWN_SHARE - 1;
  expect(answerGift(t, 'walk')).toBe(false);
  t.state.money = TOWN_SHARE;
  expect(answerGift(t, 'walk')).toBe(true);
  expect(t.state.money).toBe(0);
  expect(shrine.portico).toBe(plot.family);
  expect(walkUsers(t, shrine)).toBe(2);
  expect(far.every((home) => hasNeed(t, home, 'shrine'))).toBe(true);
  // Three years lie between two walks.
  t.state.tick += 12 * MONTH;
  t.state.freePlay!.trade.year++;
  expect(giftOf(t, plot).walk).toBeUndefined();
  t.remove(tileAt(t, plot.x, plot.y));
  const back = loadTown(saveTown(t)).town!;
  expect(back.bld(shrine.id)!.portico).toBe(shrine.portico);
});

function patronTown() {
  const all = domus();
  const { t, plot, shrine } = all;
  const family = plot.family!;
  Object.assign(plot, { kind: 'patron', stock: { wine: 20, oil: 20 } });
  delete plot.house;
  delete plot.family;
  shrine.portico = family;
  t.state.freePlay!.patron = { family, house: plot.id, suppliedUntil: t.month() + 5, again: t.month() + 9 };
  all.homes[0].family = family;
  t.rebuild();
  return { ...all, family };
}
test('the family of an old town house may live there: same address, name, jars and walks, and tax from then on', () => {
  const { t, plot, shrine, family } = patronTown();
  const read = loadTown(saveTown(t)).town!;
  expect(read.state.freePlay!.patron).toEqual(t.state.freePlay!.patron);
  const { id, x, y } = plot;
  expect(monthlyTax(t, plot)).toBe(0);
  expect(mayMoveIn(t, plot)).toBe(true);
  expect(withTown(t, () => moveButton(plot))).toContain('cannot be undone');
  expect(moveIn(t, plot)).toBe(true);
  expect(plot).toMatchObject({ id, x, y, kind: 'elite', family, stock: { wine: 20, oil: 20 } });
  expect(liveLevel(plot)).toBe(2);
  expect(monthlyTax(t, plot)).toBe(ELITE_LEVELS[2].tax);
  expect(t.state.freePlay!.patron).toBeUndefined();
  expect(shrine.portico).toBe(family);
  expect(moveIn(t, plot)).toBe(false);
  t.state.freePlay!.queue = [];
  day(t);
  stepPatron(t);
  expect(t.state.freePlay!.patron).toBeUndefined();
  const back = loadTown(saveTown(t)).town!;
  expect(JSON.parse(saveTown(back)).state).toEqual(JSON.parse(saveTown(t)).state);
  expect(new TownLaw(t, LAWS).check(true)).toEqual([]);
  expect(compareFuture(t, 200)).toBeUndefined();
});

test('each state of a house has its word, its reason and its mark, and no line is too long', () => {
  const states: Record<string, (t: Town, b: Bld) => void> = {
    site: (_, b) => {
      b.site = 40;
    },
    waits: (_, b) => {
      b.house!.level = 0;
      delete b.family;
    },
    works: () => {},
    falls: (_, b) => {
      b.house!.bad = 1;
      b.house!.left = {};
    },
    nobody: (t, b) => {
      Object.assign(b.house!, { level: 1, shut: t.month() - 2 });
    },
  };
  const said = new Set<string>();
  for (const [name, change] of Object.entries(states)) {
    const { t, plot } = domus();
    change(t, plot);
    t.rebuild();
    const page = withTown(t, () => houseHtml(plot));
    said.add(page);
    expect(page).toContain('<h1>');
    if (name !== 'site') expect(page).toMatch(/class="mark (done|lost)"/);
    for (const [, line] of page.matchAll(/<p(?: [^>]*)?>(.*?)<\/p>/g))
      for (const sentence of line.split(/(?<=\.) /))
        expect(sentence.split(' ').length, sentence).toBeLessThanOrEqual(16);
    expect(page).not.toMatch(/undefined|NaN|elite/i);
    expect(withTown(t, () => houseNote(plot))).toMatch(/\.$/);
    if (name !== 'falls') expect(stateOf(t, plot)).toBe(name as 'works');
    if (name === 'falls') expect(page).toContain('Two months until they give up rooms.');
    if (name === 'nobody') expect(page).toContain('The keeper has the key.');
  }
  expect(said.size).toBe(5);
});

test('one line names what holds the house back, with a button to the place or the tool', () => {
  const { t, plot, baths, store, conduit } = domus(2);
  conduit.work!.done = 3;
  baths.heatedUntil = 0;
  let page = withTown(t, () => houseHtml(plot));
  expect(page.match(/class="cause"/g)).toHaveLength(1);
  expect(page).toContain(`data-do="show-building" data-id="${baths.id}"`);
  baths.heatedUntil = t.state.tick + MONTH;
  store.stock.cloth = 8;
  t.rebuild();
  page = withTown(t, () => houseHtml(plot));
  expect(page).toContain('The stores need more than 10 rolls of cloth. We have 8.');
  expect(page).toContain('data-tool="weaver"');
  expect([...withTown(t, housesWant).keys()]).toEqual(['cloth']);
  expect(houseTitle(plot)).toStartWith('House of the');
});

test('the gift fits its panel: three answers with what each brings', () => {
  const { t, plot } = domus();
  farHomes(t);
  t.rebuild();
  day(t);
  t.state.freePlay!.queue = [];
  const { title, buttons } = withTown(t, eliteGiftPanel)!;
  expect(title.split(' ').length).toBeLessThanOrEqual(6);
  expect([...buttons.matchAll(/data-gift="(\w+)"/g)].map(([, gift]) => gift)).toEqual([
    'supper',
    'coins',
    'walk',
  ]);
  expect(buttons).toContain('2 more homes reach the shrine.');
  t.state.money = 100;
  expect(withTown(t, eliteGiftPanel)!.buttons).toMatch(/data-gift="walk" disabled.*200 more coins/);
  plot.house!.shut = 1;
  expect(withTown(t, eliteGiftPanel)).toBeUndefined();
});

test('the people at the door: clients in the first days of a month, the family in the others, nobody at a shut house', () => {
  const { t, plot } = domus(4);
  const names = (side = 0) => peopleAtDoor(t, plot, side).map(({ who }) => who);
  t.state.tick = 41 * MONTH + 3 * (MONTH / 28);
  expect(names()).toEqual(['doorkeeper', 'client', 'client']);
  plot.house!.level = 1;
  expect(names()).toEqual(['client', 'client']);
  plot.house!.level = 4;
  t.state.tick = 41 * MONTH + 400;
  expect(names()).toContain('puppy');
  expect(names()).not.toContain('client');
  // They stand on the street, or on the terrace, and turn with the house.
  for (const side of [0, 1, 2, 3])
    for (const { x, y, up } of peopleAtDoor(t, plot, side)) {
      const isInside = x > plot.x && x < plot.x + 4 && y > plot.y && y < plot.y + 4;
      expect(isInside).toBe(up > 0);
      expect(Math.hypot(x - plot.x - 2, y - plot.y - 2)).toBeLessThan(3);
    }
  const [keeper] = peopleAtDoor(t, plot, 3);
  expect(keeper.x).toBeGreaterThan(plot.x + 4);
  expect([keeper.dx, keeper.dy].map(Math.abs)).toEqual([1, 0]);
  plot.house!.shut = 30;
  expect(names()).toEqual([]);
});
