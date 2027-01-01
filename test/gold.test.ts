// The gold washers of Comum: where the hut stands, whose hands it takes, what a winter brings, and who pays for it below.
import { expect, test } from 'bun:test';
import { GOLD, GOLD_BANKS, goldWinters } from '../src/data/gold';
import { FREE_MAPS, mapOf } from '../src/data/maps';
import { WAGE } from '../src/data/rules';
import { MONTH } from '../src/data/year';
import { springOffers, springsOf } from '../src/sim/aqueduct';
import { today } from '../src/sim/calendar';
import { coinTotal, note } from '../src/sim/coins';
import { hasGateRoad, hasNeighbours } from '../src/sim/ferryRoads';
import {
  goldAhead,
  goldHands,
  goldWait,
  goldYear,
  isBrown,
  landingsBelow,
  stretchOf,
  washerOf,
} from '../src/sim/gold';
import { doorsOf, gapTo, placeProblem, tileAt, tilesIn } from '../src/sim/ground';
import { landYear } from '../src/sim/land';
import { shareFish } from '../src/sim/landing';
import { monthlyBalance } from '../src/sim/money';
import { yearAhead } from '../src/sim/outlook';
import { buildQuarry, facesNow, proposeQuarry, yardNear } from '../src/sim/quarryPlan';
import { loadTown, saveTown } from '../src/sim/save';
import { shareWorkers } from '../src/sim/staff';
import { freePlayTools } from '../src/sim/story/tools';
import { Town } from '../src/sim/town';
import { hirePotters, winterKiln } from '../src/sim/trust';
import { brownOf, downStream } from '../src/view/brownWater';
import { during } from './switches';

const COMUM = mapOf('comum');
const BANKS = GOLD_BANKS.comum;
/** An open place beside this stretch, with the street that it needs. */
function placeAt(t: Town, stretch: number) {
  const { rows, column } = BANKS[stretch];
  for (let y = rows[0] - 2; y <= rows[1] + 1; y++)
    for (let x = column - 6; x <= column + 6; x++) {
      if (placeProblem(t, 'goldWasher', x, y) !== 'street' || stretchOf(t, { x, y }) !== stretch) continue;
      const street = gapTo(t, new Set(tilesIn(t, x, y, 2)));
      if (street) return { x, y, street };
    }
  throw new Error(`No place at stretch ${stretch}`);
}
function hutAt(t: Town, stretch = 3) {
  const { x, y, street } = placeAt(t, stretch);
  t.state.money = 100_000;
  t.pave(street);
  const hut = t.place('goldWasher', x, y)!;
  expect(hut).toBeTruthy();
  return Object.assign(hut, { site: 0 });
}
/** A town with this many people who have no work. */
function townWith(people = 200, level: 'roman' | 'calm' = 'roman') {
  const t = new Town(COMUM, 'freePlay', level);
  t.state.freePlay!.card = -1;
  t.state.money = 100_000;
  const [x, y] = [t.map.start[0] % 128, Math.floor(t.map.start[0] / 128)];
  for (let i = 0; t.state.blds.filter((b) => b.kind === 'plot').length < people / 40 && i < 40; i++)
    for (const side of [-2, 1]) {
      const at = [x - 4 - 2 * i, y + side] as const;
      t.pave([t.map.start[0] - 4 - 2 * i, t.map.start[0] - 3 - 2 * i, t.map.start[0] - 2 - 2 * i]);
      const plot = t.place('plot', ...at);
      if (plot) Object.assign(plot, { site: 0, live: true, floors: 4, q: 1 });
    }
  t.rebuild();
  return t;
}
/** Goes to the first tick of the next month with this name. */
function until(t: Town, month: number) {
  while (today(t).month !== month) t.state.tick += MONTH;
  t.state.tick -= t.state.tick % MONTH;
  shareWorkers(t);
}

test('only a new free town at Comum has gold, and nothing else changes for an older one', () => {
  for (const map of FREE_MAPS) {
    const t = new Town(map, 'freePlay');
    expect(freePlayTools(t).includes('goldWasher')).toBe(map.key === 'comum');
    expect(!!t.state.freePlay!.gold).toBe(map.key === 'comum');
  }
  const old = during({ gold: false }, () => new Town(COMUM, 'freePlay'));
  expect(old.state.freePlay!.gold).toBeUndefined();
  expect(freePlayTools(old)).not.toContain('goldWasher');
  expect(placeProblem(old, 'goldWasher', 90, 52)).toBe('closed');
});

test('each stretch has room for a hut, and a town has one', () => {
  for (const stretch of BANKS.keys()) {
    const t = townWith(40);
    const hut = hutAt(t, stretch);
    expect(stretchOf(t, hut)).toBe(stretch);
    expect(placeProblem(t, 'goldWasher', hut.x + 3, hut.y)).toBe('oneWasher');
  }
  expect(placeProblem(townWith(40), 'goldWasher', 100, 72)).toBe('noSand');
});

test('three winters with eight hands bring about 130, 90 and 65 coins, and then the sand rests', () => {
  const t = townWith();
  const hut = hutAt(t);
  const paid: number[] = [];
  const book = () => (t.state.coins?.gold ?? []).reduce((sum, coins) => sum + coins, 0);
  for (let winter = 0; winter < 6; winter++) {
    until(t, 11);
    if (t.state.coins) delete t.state.coins.gold;
    // He pays for February on the first of March, and on that day the flood comes too.
    for (let i = 0; i < 4 * MONTH + 2; i++) t.step();
    paid.push(Math.round(book()));
    until(t, 10);
  }
  expect(hut.helpers).toBeUndefined();
  const [first, second, third] = goldWinters(BANKS[3].sand).map(Math.round);
  expect([first, second, third]).toEqual([130, 92, 66]);
  expect(Math.abs(paid[0] - first)).toBeLessThan(8);
  expect(paid[1]).toBeLessThan(paid[0]);
  expect(paid[2]).toBeLessThan(paid[1]);
  expect(Math.min(...paid)).toBe(0);
  // Nobody washes for less than his wages.
  for (const coins of paid)
    if (coins) expect(coins).toBeGreaterThan(GOLD.hands * GOLD.months.length * WAGE * 0.8);
});

test('they come only in winter, only when free, and never from another work', () => {
  const t = townWith();
  const hut = hutAt(t);
  until(t, 7);
  expect(goldHands(t)).toBe(0);
  expect(goldWait(t, hut)?.text).toContain('November');
  until(t, 12);
  expect(hut.helpers).toBe(GOLD.hands);
  hut.paused = true;
  shareWorkers(t);
  expect(hut.helpers).toBeUndefined();
  hut.paused = false;
  // One home with one floor is left.
  const [home] = t.state.blds.filter((b) => b.kind === 'plot');
  home.floors = 1;
  t.state.blds = t.state.blds.filter((b) => b.kind !== 'plot' || b === home);
  shareWorkers(t);
  expect(hut.helpers ?? 0).toBeLessThan(GOLD.hands);
});

test('the player gives the free hands to the gold or to the stone, and can take that back', () => {
  const t = townWith(80);
  const hut = hutAt(t);
  const homes = t.state.blds.filter((b) => b.kind === 'plot');
  for (const home of homes.slice(2)) Object.assign(home, { live: false, floors: 0 });
  t.rebuild();
  let quarry = null;
  for (const face of facesNow(t)) {
    const yard = yardNear(t, face);
    const offer = yard && proposeQuarry(t, yard.x, yard.y);
    if (offer) quarry = buildQuarry(t, offer);
    if (quarry) break;
  }
  if (!quarry) throw Error('No quarry for the winter hands');
  quarry.site = 0;
  until(t, 12);
  const goldFirst = hut.helpers ?? 0;
  const stoneSecond = quarry.helpers ?? 0;
  const { gold } = t.state.freePlay!;
  expect(quarry.staffed).toBe(true);
  expect(goldFirst).toBeGreaterThan(0);
  const kiln = t.state.blds.find((b) => b.kind === 'family')!;
  kiln.fire = { ticksLeft: 2 * MONTH };
  hirePotters(t, true);
  expect(winterKiln(t)).toBeUndefined();
  t.setStoneFirst(true);
  expect(gold!.stoneFirst).toBe(true);
  expect(hut.helpers ?? 0).toBeLessThan(goldFirst);
  expect(quarry.helpers ?? 0).toBeGreaterThan(stoneSecond);
  expect(winterKiln(t)).toBeUndefined();
  t.undo();
  expect(t.state.freePlay!.gold!.stoneFirst).toBeUndefined();
  expect(hut.helpers).toBe(goldFirst);
  t.pause(quarry.id, true);
  expect(hut.helpers).toBe(GOLD.hands);
  expect(winterKiln(t)).toBe(kiln);
  t.step();
  expect(t.state.freePlay!.trust?.winter).toBe(1);
});

test('a hut without a street to homes loses its hands and does not wash', () => {
  const t = townWith();
  const hut = hutAt(t);
  until(t, 12);
  expect(hut.helpers).toBe(GOLD.hands);
  for (const tile of doorsOf(t, hut)) t.remove(tile);
  expect(hut.helpers).toBeUndefined();
  const gold = structuredClone(t.state.freePlay!.gold);
  t.step();
  expect(t.state.freePlay!.gold).toEqual(gold);
});

test('a hut joined to homes still needs a way to the gate', () => {
  const t = townWith();
  const hut = hutAt(t);
  until(t, 12);
  expect(hut.helpers).toBe(GOLD.hands);
  // Keep the streets beside the hut and homes while cutting off the gate.
  t.state.roads[t.map.gate] = 0;
  t.rebuild(true);
  expect(doorsOf(t, hut).length).toBeGreaterThan(0);
  expect(hut.helpers).toBeUndefined();
});

test('a hut after the last spring flood forecasts the sand already there', () => {
  const t = townWith();
  const hut = hutAt(t);
  t.state.freePlay!.gold!.sand[3] = 122;
  until(t, 4);
  expect(goldYear(t, hut)?.brings).toBe(0);
});

test('the hut and the aqueduct never share the water of the spring below the first stretch', () => {
  const [spring] = BANKS[0].spoils!;
  expect(springsOf(COMUM).some(({ tile }) => tile === spring)).toBe(true);
  const t = townWith(40);
  hutAt(t, 0);
  const why = springOffers(t, 88, 56).find((offer) => offer.spring === spring);
  expect(why?.line).toBeNull();
  expect(why?.why).toBe('gold');
  // At another stretch the spring stays as good as it was.
  const other = townWith(40);
  hutAt(other, 1);
  expect(springOffers(other, 88, 56).find((offer) => offer.spring === spring)?.why).not.toBe('gold');
});

test('the boats below bring home half while the water is brown, and the other bays feel nothing', () => {
  const t = townWith(40);
  t.state.money = 100_000;
  const put = (from: number, to: number, y0: number, y1: number) => {
    for (let y = y0; y <= y1; y++)
      for (let x = from; x <= to; x++) {
        if (placeProblem(t, 'landing', x, y) !== 'street') continue;
        const street = gapTo(t, new Set(tilesIn(t, x, y, 2)));
        if (!street) continue;
        t.pave(street);
        const b = t.place('landing', x, y);
        if (b) return Object.assign(b, { site: 0, staffed: true });
      }
    throw new Error('No place for a landing');
  };
  const below = put(94, 102, 60, 70);
  const away = put(58, 74, 62, 70);
  hutAt(t);
  const units = (id: number) => shareFish(t).get(id)!.units;
  const [full, others] = [units(below.id), units(away.id)];
  expect(landingsBelow(t).map(({ id }) => id)).toEqual([below.id]);
  t.state.freePlay!.gold!.last = t.month();
  expect(isBrown(t)).toBe(true);
  expect(Math.abs(units(below.id) - full * (1 - GOLD.fish))).toBeLessThanOrEqual(1);
  expect(units(away.id)).toBe(others);
  expect(landYear(t, below)).toContain('brown');
  t.state.tick += (GOLD.brown + 1) * MONTH;
  expect(units(below.id)).toBe(full);
});

test('a save with gold that cannot be opens, and what cannot be is gone', () => {
  const t = townWith(40);
  hutAt(t);
  Object.assign(t.state.freePlay!.gold!, { sand: { 3: 200 }, dust: 4, last: 0 });
  const good = JSON.parse(saveTown(t));
  expect(loadTown(JSON.stringify(good)).town!.state.freePlay!.gold).toEqual({
    sand: { 3: 200 },
    dust: 4,
    last: 0,
  });
  const read = (change: (gold: Record<string, unknown>) => void) => {
    const save = structuredClone(good);
    change((save.state ?? save).freePlay.gold);
    const { town } = loadTown(JSON.stringify(save));
    expect(town).toBeTruthy();
    return town!;
  };
  expect(read((g) => Object.assign(g, { sand: { 3: 99_999, 12: 5 } })).state.freePlay!.gold!.sand).toEqual(
    {},
  );
  expect(read((g) => Object.assign(g, { dust: 'much', last: 9_999 })).state.freePlay!.gold).toEqual({
    sand: { 3: 200 },
  });
  const duplicate = structuredClone(good);
  const hut = washerOf(t)!;
  const other = hutAt(townWith(), 2);
  duplicate.state.freePlay.ruins = [{ ...other, month: 0, lost: {} }];
  duplicate.state.blds.push(
    { ...other, id: duplicate.state.next++ },
    { ...hut, id: duplicate.state.next++, x: 0, y: 0 },
  );
  const cleaned = loadTown(JSON.stringify(duplicate)).town!;
  expect(cleaned.state.blds.filter((b) => b.kind === 'goldWasher').map((b) => b.id)).toEqual([hut.id]);
  expect(cleaned.state.freePlay!.ruins).toEqual([]);
  expect(cleaned.buildingAt[tileAt(cleaned, hut.x, hut.y)]).toBe(hut.id);
  // A version without gold keeps the town and drops the hut.
  const without = during({ gold: false }, () => loadTown(JSON.stringify(good)));
  expect(without.town).toBeTruthy();
  expect(washerOf(without.town!)).toBeUndefined();
  expect(without.town!.state.freePlay!.gold).toBeUndefined();
});

test('the picture is brown from the hut down into the lake, and nowhere else', () => {
  const t = townWith(40);
  const hut = hutAt(t, 2);
  expect(brownOf(t)[1]).toBe(0);
  t.state.freePlay!.gold!.last = t.month();
  const [from, much] = brownOf(t);
  expect(much).toBe(1);
  const place = (x: number, y: number) => downStream(COMUM, x, y, y * 128 + x);
  expect(place(97, 40)).toBeLessThan(from);
  expect(place(96, 56)).toBeGreaterThan(from);
  expect(place(92, 64)).toBeGreaterThan(from);
  // The far bay of the lake is as clear as ever: from 3 on nothing is brown.
  expect(place(30, 55)).toBe(3);
  t.remove(hut.y * 128 + hut.x);
  expect(brownOf(t)[0]).toBeGreaterThan(1);
});

test('Calm pays for real December dust just once after a save on the first day of January', () => {
  const t = townWith(200, 'calm');
  hutAt(t);
  until(t, 12);
  for (let i = 0; i < MONTH; i++) t.step();
  const dust = t.state.freePlay!.gold!.dust!;
  expect(dust).toBeGreaterThan(0);
  expect(today(t).month).toBe(1);
  t.state.money = -300;
  // Even after taxes, this town spent more on wages than the dust can cover.
  note(t, 'wages', -180);
  const opened = loadTown(saveTown(t)).town!;
  const without = loadTown(saveTown(t)).town!;
  delete without.state.freePlay!.gold!.dust;
  for (const town of [t, opened, without]) town.step();
  expect(coinTotal(opened, 'gold')).toBeCloseTo(dust);
  expect(coinTotal(without, 'forgiven') - coinTotal(opened, 'forgiven')).toBeCloseTo(dust);
  expect(opened.state.money).toBeCloseTo(without.state.money);
  expect(opened.state.freePlay!.annals).toEqual(t.state.freePlay!.annals);
  opened.step();
  expect(coinTotal(opened, 'gold')).toBeCloseTo(dust);
});

// docs/review/49-code-stories.md, 4.
test('the top bar and the look ahead know what a hut brings in a year, in each season', () => {
  for (const month of [12, 1, 5, 10]) {
    const pair = [false, true].map((isBuilt) => {
      const t = townWith();
      until(t, month);
      if (isBuilt) hutAt(t, 0);
      else t.state.money = 100_000;
      t.rebuild();
      for (let i = 0; i < 2; i++) t.step();
      shareWorkers(t);
      t.step();
      const said = monthlyBalance(t) * 12;
      const purse = yearAhead(t).purse;
      const before = t.state.money;
      for (let i = 0; i < 12 * MONTH; i++) t.step();
      return { said, came: t.state.money - before, purse: purse.at(-1)! - before };
    });
    const [said, came, purse] = (['said', 'came', 'purse'] as const).map(
      (what) => pair[1][what] - pair[0][what],
    );
    expect(came, `month ${month}`).toBeGreaterThan(20);
    expect(Math.abs(said - came), `month ${month}: said ${said}, came ${came}`).toBeLessThan(15);
    expect(Math.abs(purse - came), `month ${month}: purse ${purse}, came ${came}`).toBeLessThan(15);
  }
});

// The review of Codex on mended2, 1 and 2.
test('the look ahead promises no gold of a hut that nobody from the gate can reach', () => {
  const t = townWith();
  // Before the season, when it hopes for all hands.
  until(t, 10);
  const hut = hutAt(t, 0);
  t.rebuild();
  expect(goldAhead(t, 12).some(({ coins }) => coins > 0)).toBe(true);
  // The homes still have a street to it, and the way to the gate is gone.
  const near = t.map.start.filter((tile) => tile !== t.map.gate && t.state.roads[tile]);
  for (const tile of near.filter(
    (one) => Math.abs(one - t.map.gate) <= 1 || Math.abs(one - t.map.gate) === 128,
  ))
    t.state.roads[tile] = 0;
  t.rebuild(true);
  expect([hasNeighbours(t, hut), hasGateRoad(t, hut)]).toEqual([true, false]);
  shareWorkers(t);
  expect(hut.helpers ?? 0).toBe(0);
  expect(goldAhead(t, 12).every(({ coins, hands }) => !coins && !hands)).toBe(true);
});
test('washers who rest in February come back after the flood, and the look ahead knows it', () => {
  const t = townWith();
  const hut = hutAt(t, 0);
  until(t, 2);
  t.state.freePlay!.gold = { sand: { 0: 122 } };
  t.rebuild();
  for (let i = 0; i < 3; i++) t.step();
  shareWorkers(t);
  expect(hut.helpers ?? 0).toBe(0);
  const said = goldAhead(t, 12).reduce((sum, { coins }) => sum + coins, 0);
  const before = coinTotal(t, 'gold');
  for (let i = 0; i < 12 * MONTH; i++) t.step();
  const came = (t.state.coins?.gold ?? []).reduce((sum, coins) => sum + coins, 0) - before;
  expect(came).toBeGreaterThan(20);
  expect(Math.abs(said - came), `said ${said}, came ${came}`).toBeLessThan(5);
});
