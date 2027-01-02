// What the review of the ships found (docs/review, 2 January 2027): one test for each fault, and each failed before its repair.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../../src/data/buildings';
import { TABLE } from '../../src/data/favours';
import { LOAD } from '../../src/data/goods';
import { HULLS, type WarHull } from '../../src/data/hulls';
import { RIVER_MOUTH, VALLEY } from '../../src/data/maps';
import { FACT } from '../../src/data/text/screen';
import { SAIL_STOPS } from '../../src/data/text/ships';
import { RAID_NEWS, SEA_NEWS } from '../../src/data/text/war';
import { WAR_SHIPS } from '../../src/data/war/ships';
import { MONTH } from '../../src/data/year';
import { today } from '../../src/sim/calendar';
import { tileAt } from '../../src/sim/ground';
import { visitOf } from '../../src/sim/posts';
import { burnDown } from '../../src/sim/ruins';
import { loadTown, saveTown } from '../../src/sim/save';
import { orderHull } from '../../src/sim/slip';
import { jobsOf, setStaffOrder } from '../../src/sim/staff';
import { Town } from '../../src/sim/town';
import { sentInTime } from '../../src/sim/townOrder';
import { tradeRows } from '../../src/sim/trade';
import type { Bld } from '../../src/sim/types';
import { formBand } from '../../src/sim/war/bands';
import { captainOf, fightOf, finishFight } from '../../src/sim/war/battle';
import { bandHands, warOf } from '../../src/sim/war/book';
import {
  fleetCounts,
  handsAtShed,
  hasSeaWar,
  setAboard,
  setGuard,
  shipWait,
  warShips,
  whoSails,
} from '../../src/sim/war/fleet';
import { oddsAtSea, oddsOf } from '../../src/sim/war/odds';
import { answerProblem, answerRaid, raidOf, readyBands, sendRaid, whyNoSail } from '../../src/sim/war/raids';
import { isSeaShut } from '../../src/sim/war/sea';
import { chooseWar } from '../../src/sim/war/setting';
import { facts } from '../../src/ui/subjectFacts';
import { sailTrouble } from '../../src/ui/war/sailTrouble';
import { liesBefore } from '../../src/view/war/pictures';
import { giveMarines, giveShip, live, type SeaTown, seaTown, untilMonth } from './sea-town';

/** A band of neighbours with their shields, who stand on land. */
function giveNeighbours({ t }: SeaTown) {
  const band = formBand(t, 'levy')!;
  band.arms = { shields: band.men.length };
  return band;
}
function inMay(kinds: WarHull[], setting: 'raids' | 'wars' = 'raids') {
  const town = seaTown(setting);
  const ships = kinds.map((kind) => giveShip(town, kind));
  untilMonth(town.t, 5);
  return { ...town, ships };
}
const untilOver = (town: SeaTown) => {
  const { t } = town;
  live(t, 3, () => fightOf(t) || !raidOf(t));
  const f = fightOf(t);
  const was = f && {
    sea: !!f.sea,
    men: f.bands.filter(({ side }) => !side).reduce((n, b) => n + b.began, 0),
  };
  finishFight(t);
  return { was, past: warOf(t)!.past.at(-1)! };
};

test('1: ships that the player kept at home do not sail, and nobody chooses them', () => {
  const lose: ((town: SeaTown) => void)[] = [
    ({ t, shed }) => t.pause(shed.id, true),
    ({ t, shed }) => t.remove(tileAt(t, shed.x, shed.y)),
  ];
  for (const change of lose) {
    const town = inMay(['guardboat', 'guardboat']);
    giveNeighbours(town);
    sendRaid(town.t, 1, 16, 'crews');
    expect(answerRaid(town.t, 'sail')).toBe(true);
    change(town);
    expect(untilOver(town)).toMatchObject({ was: undefined, past: { how: 'give' } });
  }
  // And nobody chooses them while their shed is shut.
  const town = inMay(['guardboat', 'guardboat']);
  giveNeighbours(town);
  town.t.pause(town.shed.id, true);
  sendRaid(town.t, 2, 16, 'crews');
  live(town.t, 1.6, () => raidOf(town.t)?.answer);
  expect(raidOf(town.t)!.answer).toBe('go');
});

test('2: a quay that rests, or is gone, opens no road while boats shut the sea', () => {
  for (const change of [
    ({ t, quay }: SeaTown) => t.pause(quay.id, true),
    ({ t, quay }: SeaTown) => t.remove(tileAt(t, quay.x, quay.y)),
  ]) {
    const town = inMay([]);
    const { t } = town;
    sendRaid(t, 2, 32, 'crews');
    expect(visitOf(t, 'pisae')).toBeUndefined();
    change(town);
    expect(visitOf(t, 'pisae')).toBeUndefined();
    expect(visitOf(t, 'pisae', 3)).toBeDefined();
  }
});

test('3: spears leave their work for the ships, as many as stand on them, whenever they go on board', () => {
  const town = inMay(['liburna']);
  const { t } = town;
  const band = giveMarines(t);
  setAboard(t, band.id, false);
  sendRaid(t, 1, 16, 'crews');
  raidOf(t)!.answer = 'sail';
  expect(setAboard(t, band.id, true)).toBe(true);
  live(t, 0.02);
  expect(bandHands(t)).toBe(WAR_SHIPS.liburna.marines);
  // A guard boat needs none of them.
  const small = inMay(['guardboat', 'guardboat']);
  giveMarines(small.t);
  sendRaid(small.t, 1, 16, 'crews');
  answerRaid(small.t, 'sail');
  live(small.t, 0.02);
  expect(bandHands(small.t)).toBe(0);
});

test('4: who rowed is who is counted, also in a small town', () => {
  const town = inMay(['guardboat', 'guardboat', 'guardboat']);
  const { t } = town;
  const homes = t.state.blds.filter(({ kind }) => kind === 'plot');
  for (const home of homes.slice(8)) t.state.blds = t.state.blds.filter((b) => b !== home);
  t.rebuild();
  giveMarines(t);
  sendRaid(t, 1, 32, 'crews');
  expect(answerRaid(t, 'sail')).toBe(true);
  live(t, 3, () => fightOf(t));
  const { town: twin } = loadTown(saveTown(t));
  const { was, past } = untilOver(town);
  expect(was!.men).toBe(3 * HULLS.guardboat.crew);
  expect(past.ours!.called).toBe(was!.men);
  finishFight(twin!);
  expect(twin!.state).toEqual(t.state);
});

/** An order of pottery for Pisae that the quay can just fill, and boats that lie before the coast in its last months. */
function ordered(months: number) {
  const town = inMay([]);
  const { t, quay } = town;
  untilMonth(t, 8);
  const now = t.month();
  const due = now + 12 - today(t).month + 1 - 1;
  t.state.freePlay!.order = {
    partner: 'pisae',
    good: 'pottery',
    units: 4 * LOAD,
    sent: 0,
    due: due + 0,
    state: 'taken',
  };
  quay.stock.pottery = 4 * LOAD;
  if (months) sendRaid(t, months, 32, 'crews');
  return town;
}
test('5: an order gets back the months in which boats stood in the way, and the look ahead says what comes', () => {
  const calm = ordered(0).t;
  const { due } = calm.state.freePlay!.order!;
  live(calm, 8, () => calm.state.freePlay!.order!.state !== 'taken');
  expect(calm.state.freePlay!.order!.state).toBe('done');
  const { t } = ordered(2);
  const order = t.state.freePlay!.order!;
  let promised = -1;
  live(t, 8, () => {
    if (t.month() === due - 1 && promised < 0 && t.state.tick % MONTH > 700) promised = sentInTime(t, order);
    return order.state !== 'taken';
  });
  expect(order.state).toBe('done');
  expect(promised).toBeGreaterThanOrEqual(order.units - 5);
});

test('6: the odds on the beach are those of the beach, whatever was answered', () => {
  const town = inMay(['guardboat', 'guardboat']);
  const { t } = town;
  giveNeighbours(town);
  giveNeighbours(town);
  sendRaid(t, 2, 32, 'crews');
  const before = oddsOf(t, raidOf(t)!, readyBands(t));
  expect(answerRaid(t, 'sail')).toBe(true);
  expect(oddsOf(t, raidOf(t)!, readyBands(t))).toEqual(before!);
});

test('7: nobody rows a ship that cannot fight, and a ship on guard has her spears first', () => {
  const alone = inMay(['liburna']);
  setGuard(alone.t, alone.ships[0].id, true);
  expect(jobsOf(alone.t, alone.shed)).toBe(BUILDINGS.shipshed.jobs);
  const town = inMay(['trireme', 'trireme', 'liburna'], 'wars');
  const { t, ships, shed } = town;
  giveMarines(t);
  setGuard(t, ships[2].id, true);
  expect(jobsOf(t, shed)).toBe(BUILDINGS.shipshed.jobs + HULLS.liburna.crew);
  live(t, 0.2, () => fleetCounts(t));
  expect(fleetCounts(t)).toBe(WAR_SHIPS.liburna.counts);
  // When all are called the large ones go before her.
  expect(whoSails(t, 'called').map(({ ship }) => ship.kind)).toEqual(['trireme', 'trireme']);
});

test('8: a yard that comes back in peace has no ship of war on its stocks', () => {
  const town = inMay([]);
  const { t, slip } = town;
  expect(orderHull(t, slip.id, 'guardboat')).toBe('');
  live(t, 0.5);
  expect(t.remove(tileAt(t, slip.x, slip.y))).toBeTruthy();
  chooseWar(t, 'peace');
  for (let i = 0; i < 3 && !t.state.blds.some(({ kind }) => kind === 'slip'); i++) t.undo();
  const [back] = t.state.blds.filter(({ kind }) => kind === 'slip');
  expect(back).toBeDefined();
  live(t, 6);
  expect(back.hull).toBeUndefined();
  expect(t.state.freePlay!.ships ?? []).toEqual([]);
});

test('9: a promise about fish on the table gets the same months back', () => {
  const town = inMay([]);
  const { t } = town;
  const shop: Bld = t.state.blds.find(({ kind }) => kind === 'granary')!;
  const asked = t.month();
  t.state.freePlay!.favours = {
    now: {
      id: 'table',
      state: 'taken',
      asked,
      due: asked + TABLE.within,
      wants: TABLE.months,
      got: 1,
      bld: shop.id,
    },
    past: [],
  };
  shop.kind = 'food';
  sendRaid(t, 3, 32, 'crews');
  live(t, 4, () => !raidOf(t));
  live(t, 1);
  const { now } = t.state.freePlay!.favours!;
  expect(now!.due).toBe(asked + TABLE.within + 3);
  expect(loadTown(saveTown(t)).town!.state.freePlay!.favours!.now).toEqual(now);
});

test('10: the page of trade says what stands in the way, and until when', () => {
  const { t } = inMay([]);
  t.setTrade('pisae', 'pottery', { kind: 'sell', loads: 1 });
  sendRaid(t, 2, 32, 'crews');
  const row = tradeRows(t).find(({ partner, good }) => partner === 'pisae' && good === 'pottery')!;
  expect(row.why).toContain('oats');
  expect(row.why).toContain('July');
});

test('11: a look ahead in March knows who will be on guard in May', () => {
  const town = seaTown();
  const { t } = town;
  const ships = [giveShip(town, 'guardboat'), giveShip(town, 'guardboat')];
  for (const { id } of ships) setGuard(t, id, true);
  expect(today(t).month).toBe(3);
  sendRaid(t, 2, 16, 'crews');
  expect(isSeaShut(t, t.month() + 2)).toBe(false);
  expect(isSeaShut(t, t.month())).toBe(true);
});

test('12: an older town opens the sea with a shed that stands, and not with its stakes', () => {
  const { t, shed } = seaTown();
  delete warOf(t)!.sea;
  shed.site = 9;
  expect(hasSeaWar(t)).toBe(false);
  shed.site = 0;
  expect(hasSeaWar(t)).toBe(true);
});

test('15: a new town without wide water writes nothing about the sea', () => {
  for (const [map, sea] of [
    [VALLEY, undefined],
    [RIVER_MOUTH, true],
  ] as const) {
    const t = new Town(map, 'freePlay');
    chooseWar(t, 'raids');
    expect(warOf(t)!.sea).toBe(sea);
  }
});

test('13: what is written about the boats is no longer than a notice', () => {
  const words = (text: string) => text.split(/\s+/).length;
  for (const who of ['crews', 'lakemen'] as const) {
    const { cause, ask } = RAID_NEWS[who];
    expect(words(cause), cause).toBeLessThanOrEqual(25);
    for (const isFeared of [false, true])
      expect(words(ask(48, 'granary', isFeared, 6))).toBeLessThanOrEqual(25);
  }
  for (const text of Object.values(SEA_NEWS)) expect(words(text), text).toBeLessThanOrEqual(25);
});

test('14: who waits on the beach is away for two months, and of several boats one lands where nobody stands', () => {
  const town = inMay([]);
  const { t } = town;
  giveNeighbours(town);
  giveNeighbours(town);
  sendRaid(t, 3, 48, 'crews');
  live(t, 0.02);
  expect(answerRaid(t, 'go')).toBe(true);
  expect(bandHands(t)).toBe(0);
  live(t, 1.5, () => bandHands(t) > 0);
  expect(raidOf(t)!.due - t.month()).toBe(2);
  expect(bandHands(t)).toBe(32);
  live(t, 3, () => fightOf(t));
  expect(
    fightOf(t)!
      .bands.filter(({ side }) => side)
      .map(({ men }) => men),
  ).toEqual([16, 16]);
  finishFight(t);
  // Four loads go with that boat, also when our men held the beach.
  const past = warOf(t)!.past.at(-1)!;
  expect(past.how).toBe('won');
  expect(past.loads).toBe(4);
  // One boat alone meets the men who wait for it.
  const one = inMay([]);
  giveNeighbours(one);
  sendRaid(one.t, 1, 16, 'crews');
  answerRaid(one.t, 'go');
  expect(untilOver(one).past.loads).toBeUndefined();
});

// ---------- the second look, of 3ec11d99 ----------
/** A town of 320 people: eight homes, and everything else as it was. */
function makeSmall({ t, homes }: SeaTown) {
  const gone = new Set<Bld>(homes.slice(8));
  t.state.blds = t.state.blds.filter((b) => !gone.has(b));
  t.rebuild();
}
/** Everybody who would sail now, as the game tells it in each place. */
const placesSay = (t: Town) => ({
  count: whoSails(t, 'now').length,
  rows: t.listOf('ship sheds', ['shipshed']).reduce((sum, b) => sum + Math.max(0, handsAtShed(t, b) - 1), 0),
  spears: bandHands(t),
});

test('16: a fight on the water from a save without names goes on', () => {
  const town = inMay(['guardboat', 'liburna']);
  const { t } = town;
  giveMarines(t);
  sendRaid(t, 1, 32, 'crews');
  answerRaid(t, 'sail');
  live(t, 3, () => fightOf(t));
  const old = JSON.parse(saveTown(t));
  delete old.state.freePlay.war.fight.crews;
  const opened = loadTown(JSON.stringify(old)).town!;
  expect(fightOf(opened)).toBeDefined();
  finishFight(opened);
  const past = warOf(opened)!.past.at(-1)!;
  expect(past.sea).toBe(true);
  expect(past.ours!.called).toBe(HULLS.guardboat.crew + HULLS.liburna.crew + WAR_SHIPS.liburna.marines);
});

test('17: no cart goes past a closed sea: after an old save, with a quay that came back, and in March', () => {
  const old = inMay([]);
  sendRaid(old.t, 2, 32, 'crews');
  delete raidOf(old.t)!.quay;
  const opened = loadTown(saveTown(old.t)).town!;
  expect(visitOf(opened, 'pisae')).toBeUndefined();
  opened.pause(old.quay.id, true);
  live(opened, 0.01);
  expect(visitOf(opened, 'pisae')).toBeUndefined();

  const back = inMay([]);
  back.t.remove(tileAt(back.t, back.quay.x, back.quay.y));
  sendRaid(back.t, 2, 32, 'crews');
  back.t.undo();
  back.t.pause(back.quay.id, true);
  live(back.t, 0.01);
  expect(visitOf(back.t, 'pisae')).toBeUndefined();

  const { t } = seaTown();
  expect(today(t).month).toBe(3);
  sendRaid(t, 1, 32, 'crews');
  expect(visitOf(t, 'pisae')).toBeUndefined();
});

test('18: who moved away leaves no ship without crew on the day while a ready band stays at home: half of it goes', () => {
  const town = inMay(['liburna']);
  const { t } = town;
  const marines = giveMarines(t);
  const ashore = giveNeighbours(town);
  sendRaid(t, 1, 16, 'crews');
  answerRaid(t, 'sail');
  live(t, 3, () => t.month() === raidOf(t)!.due && t.state.tick % MONTH === 400);
  const stays = new Set(ashore.men.map(({ home }) => home));
  const homes = [...new Set(marines.men.map(({ home }) => home))].filter((home) => !stays.has(home));
  for (const home of homes) {
    const b = t.bld(home)!;
    t.remove(tileAt(t, b.x, b.y));
  }
  expect(untilOver(town)).toMatchObject({ was: { sea: false, men: 8 }, past: { ours: { called: 8 } } });
});

test('19: in a small town every place names the same ships, and nobody leaves his work for one that stays', () => {
  const town = inMay(['trireme', 'trireme'], 'wars');
  const { t } = town;
  giveMarines(t);
  makeSmall(town);
  for (const b of t.state.blds) if (b.kind === 'plot') b.floors = 4;
  // Most hands of this town have other work, which goes first.
  setStaffOrder(t, [...t.state.freePlay!.staffOrder].reverse());
  sendRaid(t, 1, 32, 'crews');
  const before = whoSails(t, 'called');
  const odds = oddsAtSea(t, raidOf(t)!);
  const ok = answerRaid(t, 'sail');
  expect(ok).toBe(before.length > 0);
  expect(!!odds).toBe(before.length > 0);
  live(t, 0.02);
  const now = whoSails(t, 'now');
  expect(now.map(({ ship }) => ship.id)).toEqual(ok ? before.map(({ ship }) => ship.id) : []);
  expect(placesSay(t)).toEqual({
    count: now.length,
    rows: now.length * HULLS.trireme.crew,
    spears: now.length * WAR_SHIPS.trireme.marines,
  });
  // With work for fewer hands than both need, one of them goes and the other one stays.
  const few = inMay(['guardboat', 'guardboat', 'guardboat']);
  makeSmall(few);
  const free = Math.floor(HULLS.guardboat.crew * 1.5) + 1;
  for (const b of few.t.state.blds) if (b.kind === 'plot' && b.live) b.floors = 1;
  const floors = few.t.state.blds.filter((b) => b.kind === 'plot' && b.live).length;
  for (const b of few.t.state.blds) if (b.kind !== 'plot' && b !== few.shed) b.paused = true;
  few.homes[0].floors += Math.max(0, Math.ceil(free / 3) - floors);
  sendRaid(few.t, 1, 16, 'crews');
  expect(whoSails(few.t, 'called')).toHaveLength(
    Math.floor(
      (few.t.state.blds.reduce((n, b) => n + (b.live ? b.floors : 0), 0) * 3 - 1) / HULLS.guardboat.crew,
    ),
  );
});

test('20: only a visit that was lost gives a month back', () => {
  const town = ordered(3);
  const { t } = town;
  const order = t.state.freePlay!.order!;
  const boats = [1, 2, 3].map(() => giveShip(town, 'guardboat'));
  // The sea is closed on the first of the month, and open when he comes.
  live(t, 1.5, () => {
    if (t.state.tick % MONTH === 2) for (const { id } of boats) setGuard(t, id, true);
    return !raidOf(t) || order.state !== 'taken';
  });
  expect(order.more).toBeUndefined();
});

/** A promise about the table of this shop, and boats that close the water for three months. */
function table(change: (town: SeaTown, shop: Bld) => void) {
  const town = inMay([]);
  const { t } = town;
  const shop: Bld = t.state.blds.find(({ kind }) => kind === 'granary')!;
  const asked = t.month();
  const now = {
    id: 'table' as const,
    state: 'taken' as const,
    asked,
    due: asked + TABLE.within,
    wants: TABLE.months,
    bld: shop.id,
  };
  t.state.freePlay!.favours = { now, past: [] };
  shop.kind = 'food';
  sendRaid(t, 3, 32, 'crews');
  change(town, shop);
  live(t, 4, () => !raidOf(t));
  return t.state.freePlay!.favours!.now!;
}
test('21: the table gets a month back only when a catch was lost and the month did not count', () => {
  expect(table(({ t, landing }) => t.pause(landing.id, true)).more).toBeUndefined();
  const full = table((_, shop) =>
    Object.assign(shop.stock, { grain: 400, beans: 400, pork: 400, staffed: 1 }),
  );
  expect(full.got).toBeGreaterThan(1);
  expect(full.more).toBeUndefined();
});

test('22: nobody leaves the door open until the last days and then stands on the beach', () => {
  const town = inMay([]);
  const { t } = town;
  giveNeighbours(town);
  sendRaid(t, 1, 16, 'crews');
  answerRaid(t, 'give');
  live(t, 1);
  expect(answerProblem(t, raidOf(t)!, 'go')).toBe('late');
  expect(answerRaid(t, 'go')).toBe(false);
  // Who is there already may still choose another ground.
  const there = inMay([]);
  giveNeighbours(there);
  sendRaid(there.t, 1, 16, 'crews');
  answerRaid(there.t, 'go');
  live(there.t, 1);
  expect(answerProblem(there.t, raidOf(there.t)!, 'go')).toBeUndefined();
});

test('23: a look ahead counts only the boats for which there are hands', () => {
  const town = inMay(['guardboat', 'guardboat', 'guardboat']);
  const { t, ships } = town;
  makeSmall(town);
  for (const b of t.state.blds) if (b.kind === 'plot' && b.live) b.floors = 1;
  t.rebuild();
  for (const { id } of ships) setGuard(t, id, true);
  sendRaid(t, 2, 32, 'crews');
  const now = fleetCounts(t);
  expect(now).toBeLessThan(3 * WAR_SHIPS.guardboat.counts);
  expect(fleetCounts(t, t.month() + 1)).toBe(now);
});

test('24: a guard boat lies on the water only with her crew, or with holes', () => {
  const town = inMay(['guardboat']);
  const { t, shed, ships } = town;
  const [boat] = warShips(t);
  setGuard(t, ships[0].id, true);
  expect(liesBefore(t, boat)).toBe(true);
  t.pause(shed.id, true);
  expect(liesBefore(t, boat)).toBe(false);
  t.pause(shed.id, false);
  expect(liesBefore(t, boat)).toBe(true);
  chooseWar(t, 'peace');
  expect(liesBefore(t, boat)).toBe(false);
});

// ---------- the third look, of d5cc9f81 ----------
test('25: only ships with a full crew sail, and a reload changes nothing', () => {
  const town = inMay(['guardboat', 'guardboat', 'guardboat', 'guardboat']);
  const { t } = town;
  makeSmall(town);
  // Sixteen floors are 48 hands. Sixteen of them are neighbours in a band, who work and do not row: 32 are left for 44 places.
  const band = giveNeighbours(town);
  const lives = new Set(band.men.map(({ home }) => home));
  t.state.blds = t.state.blds.filter((b) => b.kind !== 'plot' || lives.has(b.id));
  for (const b of t.state.blds)
    if (b.kind !== 'plot' && b !== town.shed && b.kind !== 'store') b.paused = true;
  t.rebuild();
  expect(band.men).toHaveLength(16);
  sendRaid(t, 1, 16, 'crews');
  expect(answerRaid(t, 'sail')).toBe(true);
  for (let i = 0; i < 3 * MONTH && !fightOf(t) && raidOf(t); i++) t.step();
  expect(fightOf(t)?.crews?.map(({ rowers }) => rowers.length)).toEqual([11, 11]);
  const copy = loadTown(saveTown(t)).town!;
  for (const one of [t, copy]) finishFight(one);
  expect(copy.state).toEqual(t.state);
  expect(warOf(t)!.past.at(-1)!.ours!.called).toBe(22);
});
/** Two boats that are called, sixteen neighbours who are at work, and the last moment before the day. */
function lastMoment() {
  const town = inMay(['guardboat', 'guardboat']);
  const band = giveNeighbours(town);
  const { t } = town;
  sendRaid(t, 1, 16, 'crews');
  answerRaid(t, 'sail');
  live(t, 3, () => t.month() === raidOf(t)!.due && t.state.tick % MONTH === 410);
  return { ...town, band };
}
test('26: who stops his ships has nobody on the beach, and after an accident some run there', () => {
  for (const change of [
    ({ t, shed }: SeaTown) => t.pause(shed.id, true),
    ({ t, shed }: SeaTown) => t.remove(tileAt(t, shed.x, shed.y)),
  ]) {
    const town = lastMoment();
    change(town);
    expect(answerRaid(town.t, 'go')).toBe(false);
    expect(untilOver(town)).toMatchObject({ was: undefined, past: { how: 'give' } });
  }
  const town = lastMoment();
  burnDown(town.t, town.shed);
  const { was, past } = untilOver(town);
  expect(was).toMatchObject({ sea: false });
  expect(was!.men).toBeGreaterThan(0);
  expect(was!.men).toBeLessThanOrEqual(town.band.men.length / 2 + 1);
  expect(past.ours!.called).toBe(was!.men);
});
test('27: a boat that is too old in June is not counted for June', () => {
  const town = inMay(['guardboat']);
  const { t, ships } = town;
  setGuard(t, ships[0].id, true);
  t.state.freePlay!.ships![0].since = t.month() + 1 - 12 * HULLS.guardboat.soundYears;
  expect(fleetCounts(t)).toBe(WAR_SHIPS.guardboat.counts);
  expect(fleetCounts(t, t.month() + 1)).toBe(0);
});
test('28: a ship says what she really lacks', () => {
  const town = inMay(['trireme', 'trireme', 'liburna'], 'wars');
  const { t } = town;
  giveMarines(t);
  const liburna = warShips(t)[2];
  // Sixteen spears, and both large ships take them.
  expect(shipWait(t, liburna)).toBe('marines');
  // Hands for one large ship only, for many lie at home: eight spears are left, and nobody to row.
  while (whoSails(t, 'called').length > 1)
    warOf(t)!.hurt.push({ home: town.homes[0].id, until: t.month() + 3 });
  expect(whoSails(t, 'called').map(({ ship }) => ship.kind)).toEqual(['trireme']);
  expect(shipWait(t, liburna)).toBe('rowers');
});
test('29: who leads the ships is on board', () => {
  const town = inMay(['guardboat']);
  const { t } = town;
  giveMarines(t);
  sendRaid(t, 1, 16, 'crews');
  answerRaid(t, 'sail');
  live(t, 3, () => fightOf(t));
  const [crew] = fightOf(t)!.crews!;
  expect(crew.rowers).toContainEqual(captainOf(t)!);
});

// ---------- the ships that were promised ----------
/** Two guard boats, and men in boats in four months. The player says at once that he sails out. */
function promised(kinds: WarHull[] = ['guardboat', 'guardboat']) {
  const town = inMay(kinds, kinds.includes('trireme') ? 'wars' : 'raids');
  sendRaid(town.t, 4, 16, 'crews')!.seen = true;
  return town;
}
test('30: when the promised ships cannot sail, Today and Safety say so at once, with the reason and the place', () => {
  const words = (text: string) => text.split(/\s+/).length;
  const stops: [string, WarHull, (town: SeaTown) => void, (town: SeaTown) => number | undefined][] = [
    ['paused', 'guardboat', ({ t, shed }) => t.pause(shed.id, true), ({ shed }) => shed.id],
    ['shed', 'guardboat', ({ t, shed }) => t.remove(tileAt(t, shed.x, shed.y)), () => undefined],
    [
      'rowers',
      'guardboat',
      ({ t, homes }) => {
        for (let i = 0; i < 400; i++) warOf(t)!.hurt.push({ home: homes[0].id, until: t.month() + 9 });
        t.revision++;
      },
      ({ shed }) => shed.id,
    ],
    ['marines', 'liburna', ({ t }) => setAboard(t, warOf(t)!.bands[0].id, false), ({ shed }) => shed.id],
    [
      'broken',
      'guardboat',
      ({ t, slip }) => {
        for (const ship of warShips(t)) ship.hit = true;
        t.pause(slip.id, true);
      },
      ({ slip }) => slip.id,
    ],
    [
      'old',
      'guardboat',
      ({ t }) => {
        for (const ship of warShips(t)) ship.since = t.month() + 2 - 12 * HULLS.guardboat.soundYears;
        t.revision++;
      },
      ({ shed }) => shed.id,
    ],
  ];
  for (const [why, kind, change, place] of stops) {
    const town = promised([kind]);
    const { t } = town;
    if (kind === 'liburna') giveMarines(t);
    expect(answerRaid(t, 'sail'), why).toBe(true);
    expect(sailTrouble(t), why).toBeUndefined();
    expect(facts(t, 'safety').some(([label]) => label === FACT.ships)).toBe(false);
    change(town);
    const trouble = sailTrouble(t)!;
    expect(whyNoSail(t)?.why as string).toBe(why);
    expect(trouble.text).toContain(SAIL_STOPS[why as keyof typeof SAIL_STOPS].long(4));
    expect(words(trouble.text), trouble.text).toBeLessThanOrEqual(25);
    expect(trouble.ids[0], why).toBe(place(town)!);
    expect(trouble.ids.length > 0 || trouble.tile !== undefined).toBe(true);
    const fact = facts(t, 'safety').find(([label]) => label === FACT.ships)!;
    expect(fact[1]).toBe(SAIL_STOPS[why as keyof typeof SAIL_STOPS].short);
    expect(fact[3]).toBe(true);
    // Another answer, and nobody waits for the ships any more.
    expect(answerRaid(t, 'give')).toBe(true);
    expect(sailTrouble(t)).toBeUndefined();
  }
});
test('31: in the last month nobody changes to an answer for which people must gather', () => {
  for (const from of ['give', 'sail', 'go'] as const)
    for (const to of ['give', 'sail', 'go'] as const) {
      const town = inMay(['guardboat', 'guardboat']);
      const { t } = town;
      giveNeighbours(town);
      sendRaid(t, 1, 16, 'crews');
      expect(answerRaid(t, from)).toBe(true);
      live(t, 1);
      const isLate = to !== 'give' && to !== from;
      expect(answerProblem(t, raidOf(t)!, to), `${from} to ${to}`).toBe(isLate ? 'late' : undefined);
      expect(answerRaid(t, to)).toBe(!isLate);
    }
});
