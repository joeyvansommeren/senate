// One step above Comfortable: what it asks, what it gives, and that nobody has to take it.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { BRANCHES, FAMILY_NAMES_ALL, familyName, familyOf, MOST_FAMILIES } from '../src/data/families';
import { BAD_MONTHS, CLOTH_MONTHS, FREE_TAX_PER_FLOOR, HANDSOME, WITH_HANDSOME } from '../src/data/homes';
import { VALLEY } from '../src/data/maps';
import { FAMILY_LINES, familyYear, NEED_CAUSES, NEED_NAMES, QUALITY_NAMES, VOICES } from '../src/data/text';
import { SCHEDULE } from '../src/data/year';
import { pinFamily, writeYear } from '../src/sim/annals';
import { placePiece } from '../src/sim/beautyBuildings';
import { fullPlace, loadOf, shareErrands } from '../src/sim/errands';
import { clothAMonth, clothWanted, livesFinely, sellAtDoor } from '../src/sim/hawkers';
import { hasNeed, missingNeeds, needsOf, stepHome } from '../src/sim/homes';
import { eat, shopping } from '../src/sim/meals';
import { monthlyTax } from '../src/sim/money';
import { buildAgain, burnDown } from '../src/sim/ruins';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import type { Bld, Good } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { ICONS } from '../src/ui/icons';
import { potter } from './beauty-town';
import { put, SMALL, valley } from './small-valley';
import { during } from './switches';

const SIX: Good[] = ['bread', 'bread', 'fish', 'bread', 'bread', 'beans'];
const judge = (t: Town, home: Bld) =>
  stepHome(t, home, SCHEDULE.judge + ((home.id * 7) % SCHEDULE.judgeSpread));

/** A Comfortable home that has all but Fine surroundings, and a fountain beside it. */
function comfortable() {
  // A town founded before Pleasant surroundings and the two streets. It can still plant a garden today.
  const town = during({ beauty: false }, potter);
  const { t, at } = town;
  t.pave(Array.from({ length: 10 }, (_, i) => at(14, 10 + i)));
  const fountain = put(t, 'fountain', 15, 14);
  fountain.site = 0;
  const home = put(t, 'plot', 15, 12);
  const live = (one: Bld, floors = 2) => {
    Object.assign(one, {
      live: true,
      q: 3,
      floors,
      cloth: CLOTH_MONTHS,
      meals: [...SIX],
      pantry: { bread: 9 },
    });
    Object.assign(one.at, { water: fountain.id, shrine: 1, baths: 1 });
    Object.assign(one.got, { goods: 9, food: 9, watch: 9 });
  };
  live(home);
  const makeFine = () => {
    placePiece(t, 'orchard', at(10, 10));
    for (const [i, kind] of (['plane', 'urn', 'trough'] as const).entries())
      if (!placePiece(t, kind, at(16 + i, 15))) throw new Error(kind);
  };
  return { ...town, fountain, home, live, makeFine };
}

test('a Comfortable home in Fine surroundings gets a name, more tax and nothing else', () => {
  const { t, home, fountain, makeFine } = comfortable();
  expect(t.state.freePlay!.pleasant).toBeUndefined();
  expect(t.state.freePlay!.twoStreets).toBeUndefined();
  expect(missingNeeds(t, home, HANDSOME)).toEqual(['fine']);
  judge(t, home);
  expect([home.q, home.family]).toEqual([3, undefined]);
  const before = monthlyTax(t, home);
  makeFine();
  judge(t, home);
  expect(home.q).toBe(HANDSOME);
  expect(familyName(home.family!)).toMatch(/^[A-Z][a-z]+(i|ae)$/);
  expect(monthlyTax(t, home) / before).toBeCloseTo(FREE_TAX_PER_FLOOR[4] / FREE_TAX_PER_FLOOR[3]);
  home.at = { water: fountain.id };
  expect(isWhole(JSON.parse(JSON.stringify(t.state)), SMALL)).toBe(true);
});

test('it falls back one step when beauty goes, keeps its name, and rises again under the same name', () => {
  const { t, home, makeFine } = comfortable();
  makeFine();
  judge(t, home);
  const { family } = home;
  const months = (n: number) => {
    for (let i = 0; i < n; i++) judge(t, home);
  };
  for (let i = 0; i < 4; i++) t.undo();
  months(BAD_MONTHS - 1);
  expect(home.q).toBe(HANDSOME);
  months(1);
  months(5);
  expect([home.q, familyOf(home)]).toEqual([3, family]);
  makeFine();
  judge(t, home);
  expect([home.q, home.family]).toEqual([HANDSOME, family]);
});

test('carts at the door take both steps, one after the other', () => {
  const { t, home, makeFine } = comfortable();
  makeFine();
  judge(t, home);
  for (const tile of t.homesAt.keys()) if (t.homesAt.get(tile)!.includes(home.id)) t.busy[tile] = 1;
  for (let i = 0; i < BAD_MONTHS; i++) judge(t, home);
  expect(home.q).toBe(3);
  for (let i = 0; i < BAD_MONTHS; i++) judge(t, home);
  expect(home.q).toBe(2);
});

test('no two houses of a town have one name, and all names are different', () => {
  const names = Array.from({ length: MOST_FAMILIES }, (_, n) => familyName(n));
  expect(new Set(names).size).toBe(names.length);
  expect(names.length).toBe(FAMILY_NAMES_ALL.length * BRANCHES.length);
  const { t, home: one, live, makeFine } = comfortable();
  makeFine();
  const homes = Array.from({ length: 30 }, (_, i) => {
    const home: Bld = structuredClone({ ...one, id: 9000 + i });
    live(home, 0);
    home.family = undefined;
    t.state.blds.push(home);
    judge(t, home);
    return home;
  });
  const taken = homes.map(({ family }) => family);
  expect(taken).not.toContain(undefined);
  expect(new Set(taken).size).toBe(homes.length);
});

test('its second room gets water only when everybody has drunk, and a new neighbour does not take it', () => {
  const { t, home, fountain, live, makeFine } = comfortable();
  makeFine();
  const most = BUILDINGS.fountain.maxFloors!;
  const other = put(t, 'plot', 12, 14);
  live(other, 0);
  other.q = 1;
  Object.assign(home.at, { shrine: 1, baths: 1 });
  // Exactly room for the home, its second room and the others.
  other.floors = most - 2 * home.floors;
  expect(hasNeed(t, home, 'moreWater')).toBe(true);
  other.floors++;
  expect(hasNeed(t, home, 'moreWater')).toBe(false);
  other.floors--;
  judge(t, home);
  expect(home.q).toBe(HANDSOME);
  expect(loadOf(t, fountain.id)).toBe(most);
  expect(fullPlace(t, other)?.id).toBe(fountain.id);
  const late = put(t, 'plot', 12, 16);
  shareErrands(t);
  expect(home.at.water).toBe(fountain.id);
  expect(late.at.water).not.toBe(fountain.id);
  expect(hasNeed(t, home, 'moreWater')).toBe(true);
});

test('a home in Fine surroundings goes to another fountain when its own has no second room', () => {
  const { t, home, fountain, live, makeFine } = comfortable();
  makeFine();
  const other = put(t, 'plot', 12, 14);
  live(other, BUILDINGS.fountain.maxFloors! - home.floors);
  other.q = 1;
  const second = put(t, 'fountain', 13, 13);
  for (const b of [fountain, second]) Object.assign(b, { site: 0, staffed: true });
  t.rebuild();
  expect(home.at.water).toBe(second.id);
  expect(other.at.water).toBe(fountain.id);
  expect(hasNeed(t, home, 'moreWater')).toBe(true);
});

test('its table has another dish each time, and it buys new cloth twice a year', () => {
  const { t, home, makeFine } = comfortable();
  home.pantry = { bread: 40, fish: 20, beans: 20 };
  home.meals = ['bread', 'bread', 'fish'];
  // Without Fine surroundings it lives as before: three meals, and the fullest shelf first.
  expect(livesFinely(t, home)).toBe(false);
  for (let i = 0; i < 6; i++) eat(home, true, livesFinely(t, home));
  expect(home.meals).toHaveLength(3);
  home.cloth = 6;
  expect(clothAMonth(t)).toBeCloseTo(home.floors / CLOTH_MONTHS);
  makeFine();
  home.pantry = { bread: 40, fish: 30, beans: 20 };
  home.meals = ['bread', 'bread', 'fish'];
  expect(livesFinely(t, home)).toBe(true);
  for (let i = 0; i < 6; i++) eat(home, true, true);
  expect([...home.meals!].sort()).toEqual([...SIX].sort());
  expect(hasNeed(t, home, 'thirdFood')).toBe(true);
  expect(clothAMonth(t)).toBeCloseTo((2 * home.floors) / CLOTH_MONTHS);
  const shop = put(t, 'food', 15, 16);
  shop.stock = { bread: 40, fish: 40, beans: 10 };
  Object.assign(home, { pantry: { bread: 4 }, meals: ['bread', 'fish', 'bread'] });
  expect(Object.fromEntries(shopping(shop, home, true, 0, true)).beans).toBe(home.floors);
  expect(clothWanted(t, shop)).toBe(0);
});

test('who does not want it loses nothing: no other quality, deed, rank or old town asks for it', () => {
  const t = new Town(VALLEY);
  const lists = needsOf(t);
  expect(lists).toHaveLength(5);
  const only = lists[4];
  expect(
    lists
      .slice(0, 4)
      .flat()
      .some((need) => only.includes(need)),
  ).toBe(false);
  expect(needsOf(valley())).toHaveLength(4);
  const { t: town, home } = comfortable();
  for (let i = 0; i < 12; i++) judge(town, home);
  expect([home.q, home.bad, home.family]).toEqual([3, 0, undefined]);
});

test('a save keeps the name, refuses a wrong one, and opens without the rule', () => {
  const t = new Town(VALLEY);
  t.pave(Array.from({ length: 8 }, (_, i) => t.map.gate + i));
  const home = t.place('plot', 4, 25)!;
  Object.assign(home, { live: true, q: HANDSOME, floors: 4, family: 7 });
  expect(loadTown(saveTown(t)).town!.bld(home.id)).toMatchObject({ q: HANDSOME, family: 7 });
  for (const family of [-1, 1.5, MOST_FAMILIES, 'x']) {
    Object.assign(home, { family });
    expect(loadTown(saveTown(t)).town, String(family)).toBeNull();
  }
});

test('each new need has a name, a cause, a sign and voices, and each family one short line', () => {
  expect(QUALITY_NAMES[HANDSOME]).toBe('Handsome');
  for (const need of [...WITH_HANDSOME.values()].flatMap((needs) => needs[HANDSOME])) {
    expect(NEED_NAMES[need]).toBeTruthy();
    expect(NEED_CAUSES[need]).toBeTruthy();
    expect(Object.keys(ICONS)).toContain(need);
    expect(VOICES[need as keyof typeof VOICES].length).toBeGreaterThanOrEqual(6);
  }
  expect(new Set(FAMILY_LINES).size).toBe(FAMILY_LINES.length);
  for (const line of FAMILY_LINES) expect(line.split(' ').length).toBeLessThanOrEqual(12);
});

test('one pinned family, how its house stands each year, and just one goodbye', () => {
  const { t, home, makeFine } = comfortable();
  makeFine();
  judge(t, home);
  const book = t.state.freePlay!;
  pinFamily(t, home.id);
  const family = home.family!;
  home.at = {};
  judge(t, home);
  judge(t, home);
  const words = (i: number) => familyYear(book.annals![i].household!);
  writeYear(t, -27);
  expect(words(0)).toContain('Handsome to Comfortable');
  writeYear(t, -26);
  expect(words(1)).toContain('stayed Comfortable');
  burnDown(t, home);
  writeYear(t, -25);
  expect(words(2)).toContain('tents');
  const rebuilt = buildAgain(t, home.id)!;
  rebuilt.site = 0;
  writeYear(t, -24);
  expect(book.pin?.family).toBe(family);
  pinFamily(t, rebuilt.id);
  expect(book.pin).toBeUndefined();
  pinFamily(t, rebuilt.id);
  rebuilt.live = false;
  delete rebuilt.family;
  writeYear(t, -23);
  writeYear(t, -22);
  expect(book.pin).toBeUndefined();
  expect(book.annals!.filter(({ household }) => household?.to === 'left')).toHaveLength(1);
});

test('a family keeps its name in the tents and under the new roof, and nobody takes it in the meantime', () => {
  const { t, home, makeFine } = comfortable();
  makeFine();
  judge(t, home);
  const { family } = home;
  burnDown(t, home);
  expect(t.state.freePlay!.ruins![0].family).toBe(family);
  const again = buildAgain(t, home.id)!;
  expect([again.q, again.family]).toEqual([HANDSOME, family]);
  // A home that never had a name does not get an empty one.
  const plain = put(t, 'plot', 12, 14);
  Object.assign(plain, { live: true, floors: 1 });
  burnDown(t, plain);
  expect(t.state.freePlay!.ruins!.some((ruin) => 'family' in ruin)).toBe(false);
});

test('Undo keeps names from the first removal in a drag until the houses stand again', () => {
  const { t, home, at } = comfortable();
  home.family = 0;
  t.beginStroke();
  expect(t.remove(at(home.x, home.y))).toBe(true);
  expect(t.familiesInUndo()).toEqual([0]);
  t.endStroke();
  expect(t.familiesInUndo()).toEqual([0]);
  expect(t.undo()).toBe(true);
  expect(t.bld(home.id)?.family).toBe(0);
  expect(t.familiesInUndo()).toEqual([]);
});

test('a shop can bring cloth early but a Handsome home wears each piece for six months', () => {
  const { t, home, makeFine } = comfortable();
  makeFine();
  judge(t, home);
  expect(home.q).toBe(HANDSOME);
  home.floors = 4;
  const shop = put(t, 'goods', 15, 18);
  shop.stock.cloth = 80;
  const forecast = clothAMonth(t) * 60;
  expect(forecast).toBeCloseTo(40);
  for (let month = 1; month <= 60; month++) {
    home.cloth = home.cloth! - 1;
    sellAtDoor(t, shop, home);
    expect(80 - shop.stock.cloth).toBe(4 * Math.floor(month / 6));
  }
  expect(80 - shop.stock.cloth).toBeCloseTo(forecast);
});

test('another house cannot take a name that Undo can put back over the door', () => {
  const { t, at, home, makeFine, live } = comfortable();
  makeFine();
  const other = put(t, 'plot', 39, 13);
  placePiece(t, 'orchard', at(40, 9));
  for (const [i, kind] of (['plane', 'urn', 'trough'] as const).entries())
    placePiece(t, kind, at(41 + i, 15));
  live(other);
  judge(t, other);
  const old = other.family;
  expect(old).toBeDefined();
  expect(t.remove(at(39, 13))).toBe(true);
  live(home);
  judge(t, home);
  expect(home.q).toBe(HANDSOME);
  expect(t.undo()).toBe(true);
  expect(t.bld(other.id)?.family).toBe(old);
  expect(home.family).not.toBe(old);
});
