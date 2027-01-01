// What the review of 1 January 2027 found (docs/review/39-codex-war.md), one test for each. "2.3" is the third one of the second look.
import { expect, test } from 'bun:test';
import { Journal, replay } from '../../src/blackbox/replay';
import { WAR_WORDS } from '../../src/data/text/war';
import { partnersOf } from '../../src/data/trade';
import { isWarKind } from '../../src/data/war/pieces';
import { FINE, LIMITS, QUARREL, RAIDS } from '../../src/data/war/rules';
import { sizeOf } from '../../src/data/war/units';
import { defOf, MENDS } from '../../src/data/war/walls';
import { MONTH } from '../../src/data/year';
import { today } from '../../src/sim/calendar';
import { waiting } from '../../src/sim/goods';
import { isStaked } from '../../src/sim/greatWorks';
import { doorsOf, pathBetween, placeProblem, tileAt, tilesOf, xyOf } from '../../src/sim/ground';
import { emptyHome } from '../../src/sim/homes';
import { monthlyUpkeep } from '../../src/sim/money';
import { paymentsAhead } from '../../src/sim/payments';
import { send } from '../../src/sim/people';
import { priceNow, priceWanted, waitsForPrice } from '../../src/sim/prices';
import { goingFrom } from '../../src/sim/promises';
import { saveTown } from '../../src/sim/save';
import { countWorkers, jobsOf, paidHands, shareWorkers } from '../../src/sim/staff';
import type { Town } from '../../src/sim/town';
import { mostLoads } from '../../src/sim/trade';
import { addStop, payForLoad, planBuying } from '../../src/sim/traders';
import type { Bld, TradeTrip, Walker } from '../../src/sim/types';
import { beginLots, piecesThere, shopWaitsFor } from '../../src/sim/war/armoury';
import { formBand } from '../../src/sim/war/bands';
import { beginFight, fightOf, finishFight, readRaid } from '../../src/sim/war/battle';
import { bandHands, mournedAt, restingHands, settingOf, training, warOf } from '../../src/sim/war/book';
import { ourCaptain, THEIR_CAPTAINS } from '../../src/sim/war/captain';
import { findFields, findWall, forgetFields, landOf } from '../../src/sim/war/field';
import { between, isThere, type Order, stepBeat } from '../../src/sim/war/fight';
import { flatLand, type Land, SHUT as SHUT_LAND, wayTo } from '../../src/sim/war/land';
import type { Ground } from '../../src/sim/war/line';
import { lineUp } from '../../src/sim/war/line';
import { headsOf, oddsNow, oddsOf } from '../../src/sim/war/odds';
import { pensionAsks, pensionAt, pensionsNow } from '../../src/sim/war/pension';
import { offerPeace, quarrelOf } from '../../src/sim/war/quarrel';
import { answerRaid, heldGoal, raidOf, sendRaid, talkNeeds } from '../../src/sim/war/raids';
import { chooseWar } from '../../src/sim/war/setting';
import { crewed } from '../../src/sim/war/wallLine';
import {
  breakWall,
  buildWalls,
  isBehindWall,
  isClosed,
  isInside,
  meetsWall,
  mendWall,
  planGate,
  planTower,
  planWall,
  removeWall,
  wallAt,
  wallsOf,
} from '../../src/sim/war/walls';
import { shownOf } from '../../src/view/war/shown';
import { add } from '../god-town';
import { compareFuture } from '../law';
import { close, read, until } from './ring';
import { live, readyTown, run, untilFight, warTown } from './war-town';

/** They sit before a shut gate. */
function besieged(men = 16) {
  const t = readyTown(men);
  delete warOf(t)!.coming;
  close(t);
  sendRaid(t, 1, men);
  expect(answerRaid(t, 'shut')).toBe(true);
  until(t, () => raidOf(t)?.waits !== undefined);
  return t;
}
/** The saved town is this town, and stays it. */
function keeps(t: ReturnType<typeof readyTown>, ticks = MONTH) {
  expect(read(saveTown(t)).state).toEqual(t.state);
  expect(compareFuture(t, ticks)).toBeUndefined();
}

test('1: who takes vegetables takes the old ones first', () => {
  const t = readyTown(16);
  const granary = t.state.blds.find(({ kind }) => kind === 'granary')!;
  // After the first of the month: then the old ones spoil.
  until(t, () => t.month() === raidOf(t)!.due && t.state.tick % MONTH > 10);
  Object.assign(granary, { stock: { vegetables: 100 }, oldVegetables: 80 });
  raidOf(t)!.men = 16;
  answerRaid(t, 'give');
  until(t, () => !raidOf(t));
  expect(granary.stock.vegetables).toBe(20);
  expect(granary.oldVegetables).toBeUndefined();
  keeps(t);
});
test('2: a fight that begins in the month after their day is in the save', () => {
  const t = besieged();
  until(t, () => t.month() > raidOf(t)!.due);
  expect(raidOf(t)!.waits).toBeDefined();
  keeps(t, 2);
  expect(answerRaid(t, 'go')).toBe(true);
  expect(fightOf(t)).toBeDefined();
  for (let i = 0; i < 3; i++) {
    keeps(t, 200);
    if (!fightOf(t)) break;
  }
});
test('5: without the store that they came for they look for another one, in the saved town too', () => {
  const t = readyTown(16, 2);
  add(t, 'granary', 30, 15, { stock: { grain: 100 }, staffed: true });
  const aim = t.bld(raidOf(t)!.aim)!;
  t.remove(aim.y * t.map.size + aim.x);
  expect(t.bld(aim.id)).toBeUndefined();
  expect(read(saveTown(t)).state).toEqual(t.state);
  t.step();
  expect(raidOf(t)!.aim).not.toBe(aim.id);
  expect(t.bld(raidOf(t)!.aim)).toBeDefined();
  keeps(t, 2 * MONTH);
});
test('6: a fence that somebody mends is in the save until the last tick', () => {
  const { t } = warTown();
  t.state.money = 20_000;
  const line = Array.from({ length: 6 }, (_, i) => 32 * t.map.size + 30 + i);
  expect(buildWalls(t, planWall(t, line, 'fence'))).toBe('');
  Object.assign(wallsOf(t)[0], { ticksLeft: 0 });
  breakWall(t, line[2]);
  expect(mendWall(t, wallAt(t, line[2])!)).toBe('');
  expect(MENDS.ticks).toBeGreaterThan(defOf({ kind: 'fence' }).ticks);
  for (const left of [MENDS.ticks, MENDS.ticks / 2, 1]) {
    wallsOf(t)[0].ticksLeft = left;
    expect(read(saveTown(t)).state).toEqual(t.state);
  }
});
test('15: a wall over one side of a gate takes the whole gate, and a tower does not stand there', () => {
  for (const at of [0, 1, 2]) {
    const { t } = warTown();
    t.state.money = 20_000;
    const street = t.state.roads.findIndex(
      (road, tile) => road && !planWall(t, [tile], 'fence').why && tile !== t.map.gate,
    );
    expect(buildWalls(t, planWall(t, [street], 'fence'))).toBe('');
    const { tiles } = wallsOf(t)[0];
    const plan = planWall(t, [tiles[at]]);
    expect(buildWalls(t, plan)).toBe('');
    expect(wallsOf(t).map(({ kind, tiles, low }) => ({ kind, tiles, low }))).toEqual([
      { kind: 'gate', tiles, low: undefined },
    ]);
    keeps(t, 2);
  }
  const { t } = warTown();
  t.state.money = 20_000;
  const street = t.state.roads.findIndex((road, tile) => road && !planWall(t, [tile], 'fence').why);
  buildWalls(t, planWall(t, [street], 'fence'));
  const { tiles } = wallsOf(t)[0];
  for (const tile of [tiles[0], tiles[2]])
    for (const [dx, dy] of [
      [0, 0],
      [-1, 0],
      [0, -1],
      [-1, -1],
    ])
      expect(
        buildWalls(t, planTower(t, (tile % t.map.size) + dx, Math.floor(tile / t.map.size) + dy)),
      ).not.toBe('');
});
test('7: who takes back his choice keeps his wall and what lies in the armoury', () => {
  // On the first day too.
  for (const ticks of [0, 1]) {
    const { t } = warTown();
    t.state.money = 20_000;
    expect(buildWalls(t, planWall(t, [32 * t.map.size + 30, 32 * t.map.size + 31]))).toBe('');
    warOf(t)!.pieces.blades = 8;
    if (ticks) {
      t.step();
      warOf(t)!.setting = 'peace';
      chooseWar(t, 'wars');
    }
    chooseWar(t, 'peace');
    expect(settingOf(t)).toBe('peace');
    expect(wallsOf(t)).toHaveLength(1);
    expect(warOf(t)!.pieces.blades).toBe(8);
  }
  // Where nothing stands and nothing lies, nothing stays.
  const { t: empty } = warTown('peace');
  for (const kind of ['armoury', 'shieldshop', 'warsmithy', 'drillfield'])
    empty.state.blds = empty.state.blds.filter((b) => b.kind !== kind);
  empty.rebuild();
  chooseWar(empty, 'wars');
  chooseWar(empty, 'peace');
  expect(warOf(empty)).toBeUndefined();
});

/** A town that arms itself: each shop has work, a man lies at home, another one died, and the valleys send their herds. */
function busyTown() {
  const { t, homes } = warTown('wars');
  t.state.money = 20_000;
  add(t, 'horseyard', 28, 25);
  add(t, 'engineyard', 32, 25);
  add(t, 'surgeon', 36, 25);
  add(t, 'signaltower', 24, 20);
  t.rebuild();
  for (const unit of ['rider', 'spearman'] as const) expect(formBand(t, unit)).toBeDefined();
  const book = warOf(t)!;
  const [hurt, dead] = homes.filter(({ kind }) => kind === 'plot');
  book.hurt = [{ home: hurt.id, until: t.month() + 9 }];
  book.stone = [{ home: dead.id, first: 1, family: 1, trade: 'store', month: t.month(), pension: true }];
  book.herds = t.month() + 40;
  live(t, 1);
  expect(t.state.blds.filter(({ lot }) => lot).length).toBeGreaterThan(2);
  expect(restingHands(t)).toBe(2);
  return t;
}
const warHands = (t: Town) =>
  t.state.blds
    .filter(({ kind }) => isWarKind(kind))
    .reduce((sum, b) => sum + (b.staffed ? jobsOf(t, b) : 0), 0);

test('3: at peace the buildings of war stand, and cost, make and fetch nothing', () => {
  const t = busyTown();
  expect(warHands(t)).toBeGreaterThan(0);
  const upkeep = monthlyUpkeep(t);
  chooseWar(t, 'peace');
  expect(settingOf(t)).toBe('peace');
  const book = warOf(t)!;
  const before = JSON.stringify([
    book.pieces,
    t.state.blds.filter(({ lot }) => lot).map((b) => [b.lot, b.work]),
  ]);
  expect(monthlyUpkeep(t)).toBeLessThan(upkeep);
  const civil = t.state.blds.filter(({ kind }) => !isWarKind(kind));
  const all = t.state.blds;
  const now = monthlyUpkeep(t);
  t.state.blds = civil;
  expect(monthlyUpkeep(t)).toBe(now);
  t.state.blds = all;
  const carts = () => t.state.walkers.filter((w) => w.job === 'cart' && isWarKind(t.bld(w.bld)?.kind));
  for (let month = 0; month < 12; month++) {
    live(t, 1);
    expect(warHands(t)).toBe(0);
    expect(carts()).toEqual([]);
    // It was paid for those who work, and nobody works there.
    expect(t.state.freePlay!.pay.hands).toBe(paidHands(t));
    expect(bandHands(t)).toBe(0);
  }
  expect(
    JSON.stringify([book.pieces, t.state.blds.filter(({ lot }) => lot).map((b) => [b.lot, b.work])]),
  ).toBe(before);
  for (const b of t.state.blds.filter(({ kind }) => isWarKind(kind)))
    expect(waiting(t, b)).toBe(WAR_WORDS.rests);
  keeps(t, 2 * MONTH);
  // What was on the bench goes on when the town arms itself again.
  chooseWar(t, 'wars');
  live(t, 13);
  expect(settingOf(t)).toBe('wars');
  formBand(t, 'rider');
  live(t, 4);
  expect(
    book.pieces.horses + book.bands.reduce((sum, { arms }) => sum + (arms.horses ?? 0), 0),
  ).toBeGreaterThan(0);
});
test('4: at peace nobody mourns, pays or is paid, and the names stay', () => {
  const t = busyTown();
  const workers = countWorkers(t);
  const [man] = warOf(t)!.stone;
  expect(mournedAt(t, man.home)).toBeDefined();
  chooseWar(t, 'peace');
  expect(restingHands(t)).toBe(0);
  expect(countWorkers(t)).toBeGreaterThan(workers);
  expect(mournedAt(t, man.home)).toBeUndefined();
  expect(pensionAt(t, man.home)).toBeUndefined();
  const coins = t.state.coins!.raids?.reduce((sum, n) => sum + n, 0) ?? 0;
  const told = () => t.state.freePlay!.wall?.filter(({ key }) => key.startsWith('raid-')).length ?? 0;
  const notices = told();
  live(t, 11);
  expect(t.state.coins!.raids?.reduce((sum, n) => sum + n, 0) ?? 0).toBe(coins);
  expect(told()).toBe(notices);
  expect(warOf(t)!.stone).toEqual([man]);
  expect(warOf(t)).toMatchObject({ hurt: [], bands: [] });
});
test('4b: peace that is chosen in a fight begins when the fight is over', () => {
  const t = readyTown(16);
  untilFight(t);
  chooseWar(t, 'peace');
  expect(settingOf(t)).toBe('raids');
  expect(read(saveTown(t)).state).toEqual(t.state);
  finishFight(t);
  t.step();
  expect(settingOf(t)).toBe('peace');
  expect(warOf(t)!.past.at(-1)!.ours).toBeDefined();
  keeps(t);
});

test('13: from Wars to Raids what belongs only to Wars ends, with one quiet notice', () => {
  const told = (t: Town) => t.state.freePlay!.wall.filter(({ key }) => key.startsWith('raid-calm')).length;
  const untilJanuary = (t: Town) => until(t, () => warOf(t)!.setting === 'raids');
  // Before anybody comes, on their way, and between two visits.
  for (const when of ['before', 'coming', 'between'] as const) {
    const { t } = warTown('wars');
    t.state.money = 20_000;
    live(t, 7);
    sendRaid(t, 9, 32, 'unpaid');
    const book = warOf(t)!;
    if (when !== 'coming') delete book.coming;
    if (when === 'between') Object.assign(book.quarrel!, { visits: 1, lost: 1, men: 32 });
    book.toll = { who: 'unpaid', until: t.month() + 20 };
    book.herds = t.month() + 20;
    chooseWar(t, 'raids');
    expect(quarrelOf(t)).toBeDefined();
    untilJanuary(t);
    expect([book.quarrel, book.coming, book.toll, book.herds]).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    expect(told(t)).toBe(1);
    keeps(t, MONTH);
  }
  // The men of the road belong to both.
  const { t } = warTown('wars');
  live(t, 7);
  sendRaid(t, 9, 16);
  chooseWar(t, 'raids');
  untilJanuary(t);
  expect(raidOf(t)?.who).toBe('road');
  expect(told(t)).toBe(0);
});

const GROUND: Ground = { x: 10, y: 10, wide: 24, deep: 16, ours: 0 };
const flat = flatLand(GROUND);
/** One band of each side, until they are at each other. */
function clinch(seed = 5) {
  const f = lineUp(GROUND, seed, [{ unit: 'spearman' }], [{ unit: 'roadman' }]);
  const beat = () => stepBeat(f, [ourCaptain, THEIR_CAPTAINS.road], flat);
  for (let i = 0; i < 80 && !f.bands.every(({ foe }) => foe !== undefined); i++) beat();
  return { f, beat };
}
test('8: nobody strikes at a band that is several tiles away', () => {
  const orders: Order[] = [
    { manner: 'back' },
    { manner: 'hold', x: 13 * FINE, y: 12 * FINE, look: 0 },
    { manner: 'hold', x: 31 * FINE, y: 24 * FINE, look: 0 },
  ];
  for (const order of orders) {
    const { f, beat } = clinch();
    const [ours, theirs] = f.bands;
    ours.order = order;
    // He may not follow: a captain tells him to stay where he is.
    theirs.order = { manner: 'hold' };
    for (let i = 0; i < 40 && f.winner === undefined && isThere(ours); i++) {
      const before = between(ours, theirs);
      beat();
      if (before > 4 * FINE) expect([theirs.foe, ours.foe]).toEqual([undefined, undefined]);
    }
  }
  // Who strikes from the side stays at him.
  const { f, beat } = clinch();
  for (let i = 0; i < 3; i++) beat();
  expect(f.bands[1].foe).toBe(0);
});
/** A cart on the last tile before this gate, with its next step into it. */
function beforeTheGate(t: Town, isFromOutside: boolean) {
  const gate = wallsOf(t).find(({ kind }) => kind === 'gate')!.tiles[1];
  const inside = doorsOf(t, t.state.blds.find(({ kind }) => kind === 'granary')!);
  const way = pathBetween(t, [t.map.gate], inside)!;
  const path = isFromOutside ? way : [...way].reverse();
  return { gate, path, at: path.indexOf(gate) };
}
test('9: a cart before a shut gate waits there, goes on when it opens, and loses nothing', () => {
  for (const isFromOutside of [true, false])
    for (const job of ['cart', 'mover'] as const) {
      const t = readyTown(16);
      delete warOf(t)!.coming;
      close(t);
      const { gate, path, at } = beforeTheGate(t, isFromOutside);
      expect(at).toBeGreaterThan(1);
      sendRaid(t, 1, 16);
      answerRaid(t, 'shut');
      until(t, () => t.state.tick % MONTH === RAIDS.looksAt && t.month() === raidOf(t)!.due);
      const store = t.state.blds.find(({ kind }) => kind === 'store')!;
      const w = send(
        t,
        job,
        store.id,
        path,
        job === 'cart' ? { carry: 'wood', units: 20, place: store.id } : {},
      );
      w.i = at - 1;
      while (!warOf(t)!.shut) t.step();
      t.step();
      until(t, () => raidOf(t)?.waits !== undefined);
      expect(t.state.walkers).toContain(w);
      expect(w.path[w.i]).not.toBe(gate);
      expect(w.i).toBe(at - 1);
      keeps(t, 20);
      until(t, () => !warOf(t)!.shut);
      until(t, () => w.i > at);
    }
});
test('9b: who stands under the gate when it shuts goes on', () => {
  const t = readyTown(16);
  delete warOf(t)!.coming;
  close(t);
  const { path, at } = beforeTheGate(t, true);
  const store = t.state.blds.find(({ kind }) => kind === 'store')!;
  const w = send(t, 'cart', store.id, path, { carry: 'wood', units: 20, place: store.id });
  w.i = at;
  warOf(t)!.shut = true;
  t.net = null;
  t.distances.clear();
  t.rebuild(true);
  until(t, () => w.i > at);
});
test('10: nobody takes back a wall that already stood in a fight', () => {
  const t = readyTown(16);
  delete warOf(t)!.coming;
  close(t);
  expect(t.canUndo).toBe(true);
  sendRaid(t, 1, 16);
  untilFight(t);
  const [walls, money] = [wallsOf(t), t.state.money];
  expect(t.canUndo).toBe(false);
  t.undo();
  // A thing that he did while they fight waits for the end.
  t.order(() => t.setPolicy({ ...t.state.policy }));
  t.undo();
  expect([wallsOf(t), t.state.money]).toEqual([walls, money]);
  finishFight(t);
  t.undo();
  expect(wallsOf(t)).toEqual(walls);
  // And behind shut gates.
  const besieging = besieged();
  const before = besieging.state.money;
  besieging.undo();
  expect(besieging.state.money).toBe(before);
});
test('11: who has no home any more does not fight', () => {
  const t = readyTown(16);
  until(t, () => !!warOf(t)!.bands[0].called);
  const [band] = warOf(t)!.bands;
  const home = t.bld(band.men[0].home)!;
  const count = warOf(t)!
    .bands.flatMap(({ men }) => men)
    .filter((man) => man.home === home.id).length;
  const arms = piecesThere(t, 'shields');
  t.remove(tileAt(t, home.x, home.y));
  untilFight(t);
  const all = warOf(t)!.bands.flatMap(({ men }) => men);
  expect(all.some((man) => man.home === home.id)).toBe(false);
  expect(
    fightOf(t)!
      .bands.filter(({ side }) => !side)
      .reduce((sum, { began }) => sum + began, 0),
  ).toBe(all.length);
  expect(all.length).toBe(32 - count);
  expect(piecesThere(t, 'shields')).toBe(arms);
  finishFight(t);
  for (const { home } of [...warOf(t)!.hurt, ...warOf(t)!.stone]) expect(t.bld(home)).toBeDefined();
});
test('11b: when nobody is left who can go out, they take what they want', () => {
  const t = readyTown(16);
  until(t, () => t.month() === raidOf(t)!.due && t.state.tick % MONTH === RAIDS.day - 2);
  expect(warOf(t)!.bands[0].called).toBe(true);
  for (const b of t.state.blds.filter(({ kind }) => kind === 'plot')) b.live = false;
  until(t, () => !raidOf(t));
  expect(warOf(t)!.past.at(-1)!.how).toBe('give');
});
test('12: a smith who waits buys no iron above the price that the player named', () => {
  const buysAt = (wish: 'best' | undefined, much: number) => {
    const { t } = warTown();
    const store = t.state.blds.find(({ kind }) => kind === 'store')!;
    delete store.stock.iron;
    t.state.money = 5000;
    const seller = partnersOf(t.map).find((one) => mostLoads(t, one, 'iron', 'buy'))!;
    t.setTrade(seller, 'iron', { kind: 'buy', loads: 2, ...(wish && { when: wish }) });
    formBand(t, 'spearman');
    beginLots(t);
    expect(shopWaitsFor(t, 'iron')).toBe(true);
    const price = priceNow(t, seller, 'iron', 'buy');
    expect(waitsForPrice(t, seller, 'iron', 'buy')).toBe(
      wish === 'best' && price > priceWanted(t, seller, 'iron', 'buy'),
    );
    const trip: TradeTrip = { partner: seller, year: 0, stops: [], load: {} };
    planBuying(t, trip, much);
    return { waits: waitsForPrice(t, seller, 'iron', 'buy'), stops: trip.stops.map(({ good }) => good) };
  };
  const now = buysAt(undefined, 40);
  expect(now).toEqual({ waits: false, stops: ['iron'] });
  expect(buysAt('best', 40)).toEqual({ waits: true, stops: [] });
});

test('14: the families of a peace that is made before shut gates find the gates open', () => {
  const t = besieged();
  const needs = talkNeeds(t, raidOf(t)!);
  for (const b of t.state.blds.filter(({ kind }) => kind === 'plot').slice(0, needs.plots!.wants + 1))
    Object.assign(b, { live: false, floors: 0 });
  t.rebuild();
  t.state.walkers = [];
  expect(answerRaid(t, 'talk')).toBe(true);
  expect(warOf(t)!.shut).toBeUndefined();
  const movers = t.state.walkers.filter(({ job }) => job === 'mover');
  expect(movers).toHaveLength(needs.plots!.wants);
  until(t, () => movers.every(({ bld }) => t.bld(bld)!.live));
});
test('16: nobody builds on a wall while they stand before it, or fight for it', () => {
  const tryAll = (t: Town) => {
    const walls = wallsOf(t);
    const line = walls.find(({ kind }) => kind === 'wall')!.tiles;
    const { size } = t.map;
    const street = t.state.roads.findIndex((road, tile) => road && !planGate(t, tile).why);
    const plans = [
      planWall(t, [line[0] + size, line[0] + 1]),
      planWall(t, [32 * size + 30], 'fence'),
      planTower(t, line[0] % size, Math.floor(line[0] / size)),
      planGate(t, street),
      planGate(t, line[1]),
    ];
    for (const plan of plans) expect(buildWalls(t, plan)).not.toBe('');
    expect(removeWall(t, walls[0])).toBe(false);
    expect(wallsOf(t)).toBe(walls);
    expect(isClosed(t)).toBe(true);
  };
  const t = besieged();
  tryAll(t);
  answerRaid(t, 'go');
  expect(fightOf(t)).toBeDefined();
  tryAll(t);
});
test('17: the black box plays a fight again that went to its end in one press', () => {
  const t = readyTown(48);
  untilFight(t);
  const journal = new Journal(t);
  const same = () => expect(replay(journal.snapshot()).state).toEqual(t.state);
  for (let i = 0; i < 30; i++) {
    t.step();
    journal.stepped();
  }
  journal.record(() => finishFight(t));
  same();
  journal.record(() => readRaid(t));
  same();
  for (let i = 0; i < 30; i++) {
    t.step();
    journal.stepped();
  }
  same();
});
test('18: who stands in a band is paid as what he does, from the first tick on', () => {
  const { t } = warTown();
  for (const unit of ['spearman', 'levy'] as const) {
    formBand(t, unit);
    warOf(t)!.pieces.shields = 32;
    warOf(t)!.pieces.blades = 32;
    for (let i = 0; i < 9 * MONTH; i++) {
      expect([t.state.tick, t.state.freePlay!.pay.hands]).toEqual([t.state.tick, paidHands(t)]);
      if (i % 7 === 0 || t.state.tick % MONTH < 4) t.step();
      else run(t, 1);
    }
  }
});
test('19: nobody drills on a field without somebody who leads it', () => {
  const { t } = warTown();
  const band = formBand(t, 'spearman')!;
  const field = t.state.blds.find(({ kind }) => kind === 'drillfield')!;
  const homes = t.state.blds.filter(({ kind }) => kind === 'plot');
  const month = () => {
    const before = band.drill;
    live(t, 1);
    return band.drill - before;
  };
  // Everybody is somewhere else, and the field still asks for its man.
  const all = homes.map(({ floors }) => floors);
  const idle = () => {
    for (const b of homes) Object.assign(b, { live: false, floors: 0 });
    t.rebuild();
  };
  idle();
  expect(field.staffed).toBe(false);
  expect(jobsOf(t, field)).toBe(1);
  expect(training(t)).toEqual([]);
  for (const [i, b] of homes.entries()) Object.assign(b, { live: true, floors: all[i] });
  shareWorkers(t);
  expect(field.staffed).toBe(true);
  expect(training(t)).toEqual([band]);
  expect(month()).toBeGreaterThan(0);
});
test('20: a tower with a hole in it neither throws nor has a crew', () => {
  const t = readyTown(16);
  delete warOf(t)!.coming;
  close(t);
  const hit = meetsWall(t, heldGoal(t)!)!.wall;
  const far = (t: Town, a: number, b: number) => {
    const [[ax, ay], [bx, by]] = [xyOf(t, a), xyOf(t, b)];
    return Math.abs(ax - bx) + Math.abs(ay - by);
  };
  const near = wallsOf(t)
    .flatMap(({ kind, tiles }) => (kind === 'wall' ? tiles : []))
    .sort((a, b) => far(t, a, hit) - far(t, b, hit));
  const spot = near.find((tile) => far(t, tile, hit) > 2 && !planTower(t, ...xyOf(t, tile)).why)!;
  expect(buildWalls(t, planTower(t, ...xyOf(t, spot)))).toBe('');
  for (const w of wallsOf(t)) w.ticksLeft = 0;
  warOf(t)!.walls = [...wallsOf(t)];
  t.rebuild(true);
  const tower = wallsOf(t).find(({ kind }) => kind === 'tower')!;
  expect(tower).toBeDefined();
  const towers = () => findWall(t, heldGoal(t), 1, 1)!.towers.length;
  const [before, crews] = [towers(), crewed(t)];
  warOf(t)!.shut = true;
  expect(before).toBeGreaterThan(0);
  // A corner that lies behind the line: the ring is still whole.
  const whole = wallsOf(t);
  for (const tile of tower.tiles) {
    warOf(t)!.walls = whole;
    breakWall(t, tile);
    t.rebuild(true);
    if (findWall(t, heldGoal(t), 1, 1)) break;
  }
  expect(crewed(t)).toBe(crews - 1);
  expect(towers()).toBe(before - 1);
});

test('21: when nothing lies outside, a workshop before the wall burns', () => {
  const t = besieged();
  const { size } = t.map;
  // On open grass, where they walk.
  const spot = Array.from({ length: size * size }, (_, tile) => tile).find((tile) => {
    const [x, y] = xyOf(t, tile);
    return !isInside(t, tile) && t.map.terrain[tile] === 0 && !placeProblem(t, 'kiln', x, y);
  })!;
  const kiln = add(t, 'kiln', ...xyOf(t, spot), { stock: { pottery: 40 }, staffed: true });
  t.rebuild(true);
  expect(isBehindWall(t, kiln)).toBe(false);
  for (const b of t.state.blds.filter((b) => ['granary', 'store'].includes(b.kind) && !isBehindWall(t, b)))
    b.stock = {};
  const sleepers = t.state.blds.filter(({ kind }) => kind === 'plot').length;
  until(t, () => !raidOf(t));
  expect(t.bld(kiln.id)).toBeUndefined();
  expect(t.state.freePlay!.ruins!.length).toBe(1);
  expect(t.state.blds.filter(({ kind }) => kind === 'plot')).toHaveLength(sleepers);
  keeps(t, 2);
});
test('22: a band does not pass between two corners that touch', () => {
  const size = 6;
  for (const isMirrored of [false, true]) {
    const kind = new Uint8Array(size * size);
    // Two walls that touch only with a corner, and both go on to the side of the ground.
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const isOne = y === 2 && x <= 2;
        const isOther = y === 3 && x >= 3;
        if (isOne || isOther) kind[y * size + (isMirrored ? size - 1 - x : x)] = SHUT_LAND;
      }
    const land: Land = { ...flatLand({ x: 0, y: 0, wide: size, deep: size }), kind };
    for (const [fromX, toX] of [
      [3, 2],
      [2, 3],
    ])
      expect(wayTo(land, fromX * FINE + 8, 2 * FINE + 8, toX * FINE + 8, 3 * FINE + 8)).toBeUndefined();
  }
});
test('23: they take one eighth of what is sold while they sit there, and of nothing else', () => {
  const t = readyTown(16);
  const book = warOf(t)!;
  const sell = () => {
    const before = t.state.money;
    payForLoad(t, {
      job: 'merchant',
      trip: { partner: partnersOf(t.map)[0], year: 0, stops: [], load: { pottery: 40 } },
    } as unknown as Walker);
    return t.state.money - before;
  };
  const whole = sell();
  expect(whole).toBeGreaterThan(0);
  book.toll = { who: 'unpaid', until: t.month() + 2 };
  const { money } = t.state;
  const taken = () => 0 - (t.state.coins!.raids?.reduce((sum, n) => sum + n, 0) ?? 0);
  // What was sold before costs nothing now.
  t.step();
  t.step();
  expect(t.state.money).toBeGreaterThanOrEqual(money - 1);
  expect(taken()).toBe(0);
  expect(sell()).toBeCloseTo(whole * (1 - QUARREL.toll.part), 5);
  expect(taken()).toBeCloseTo(whole * QUARREL.toll.part, 5);
  book.toll.until = t.month();
  until(t, () => !book.toll);
  const old = taken();
  expect(sell()).toBeCloseTo(whole, 5);
  expect(taken()).toBe(old);
});
test('24: the first card of a siege tells the odds of this siege', () => {
  const t = besieged(16);
  const raid = raidOf(t)!;
  raid.men = 48;
  raid.brings = ['ladders'];
  delete raid.waits;
  const bands = warOf(t)!.bands;
  beginFight(t, warOf(t)!, raid, bands);
  expect(fightOf(t)!.walls).toBeDefined();
  const here = oddsNow(t)!;
  expect(here).toEqual(oddsOf(t, raid, bands, heldGoal(t))!);
  expect(here).not.toEqual(oddsOf(t, raid, bands)!);
});
test('25: who works at an engine is counted everywhere', () => {
  const t = besieged(16);
  const raid = raidOf(t)!;
  Object.assign(raid, { men: 80, brings: ['ladders', 'ram', 'onager'] });
  delete raid.waits;
  const all = headsOf(raid);
  expect(all).toBe(80 + sizeOf('ram') + sizeOf('onager'));
  beginFight(t, warOf(t)!, raid, warOf(t)!.bands);
  const came = fightOf(t)!.bands.reduce((sum, { side, began }) => sum + (side ? began : 0), 0);
  expect(came).toBe(all);
  finishFight(t);
  const past = warOf(t)!.past.at(-1)!;
  expect(past.theirs!.came).toBe(all);
  expect(past.theirs!.fell).toBeLessThanOrEqual(all);
  // In the open nobody works at an engine.
  const open = readyTown(32);
  untilFight(open);
  finishFight(open);
  expect(warOf(open)!.past.at(-1)!.theirs!.came).toBe(32);
});
test('26: each band of a large army is seen', () => {
  const riders = (n: number) => Array.from({ length: n }, () => ({ unit: 'rider' as const, began: 8 }));
  const foot = (n: number) => Array.from({ length: n }, () => ({ unit: 'roadman' as const, began: 16 }));
  for (const bands of [
    riders(6),
    riders(7),
    riders(8),
    [...riders(12), ...foot(12)],
    [...riders(4), ...foot(24)],
  ]) {
    const shown = shownOf(bands);
    for (const [i, n] of shown.entries()) expect([i, n >= 4 && n <= bands[i].began]).toEqual([i, true]);
    const sum = (rides: boolean) =>
      shown.reduce((all, n, i) => all + ((bands[i].unit === 'rider') === rides ? n : 0), 0);
    expect(sum(true)).toBeLessThanOrEqual(LIMITS.horses);
    expect(sum(true) + sum(false)).toBeLessThanOrEqual(LIMITS.men);
  }
  expect(shownOf(riders(6))).toEqual([8, 8, 8, 8, 8, 8]);
});
test('27: the grounds are looked for once, and again when the land or the bands change', () => {
  const t = readyTown(32);
  const aim = t.bld(raidOf(t)!.aim);
  const first = findFields(t, aim, 3);
  expect(findFields(t, aim, 3)).toBe(first);
  expect(findFields(t, aim, 4)).not.toBe(first);
  expect(findFields(t, aim, 3)).toBe(first);
  const [x, y] = xyOf(t, first[0].middle);
  add(t, 'granary', x, y);
  t.rebuild(true);
  const then = findFields(t, aim, 3);
  expect(then).not.toBe(first);
  // And it is what a town finds that remembers nothing.
  forgetFields(t);
  expect(findFields(t, aim, 3)).toEqual(then);
});

// ---------- the second look ----------
test('2.2: a new piece in the place of the last hole ends the repair', () => {
  for (const at of [0, 2, 5]) {
    const { t } = warTown();
    t.state.money = 20_000;
    const line = Array.from({ length: 6 }, (_, i) => 32 * t.map.size + 30 + i);
    expect(buildWalls(t, planWall(t, line, 'fence'))).toBe('');
    Object.assign(wallsOf(t)[0], { ticksLeft: 0 });
    breakWall(t, line[at]);
    expect(mendWall(t, wallAt(t, line[at])!)).toBe('');
    Object.assign(wallsOf(t)[0], { got: true, ticksLeft: 800 });
    expect(buildWalls(t, planWall(t, [line[at]]))).toBe('');
    const rest = wallsOf(t).filter(({ kind }) => kind === 'fence');
    expect(rest.flatMap(({ tiles }) => tiles)).toHaveLength(5);
    for (const w of rest) expect([w.ticksLeft, w.broken, w.got]).toEqual([0, undefined, undefined]);
    keeps(t, 2);
  }
});
test('2.1: with peace the carts of the shops come back, and nothing is taken or lost', () => {
  for (const isLoaded of [false, true]) {
    const { t } = warTown('wars');
    t.state.money = 20_000;
    for (const unit of ['spearman', 'levy'] as const) formBand(t, unit);
    const shop = t.state.blds.find(({ kind }) => kind === 'shieldshop')!;
    const cart = () =>
      t.state.walkers.find(
        (w) =>
          w.bld === shop.id &&
          w.job === 'cart' &&
          !!w.units === isLoaded &&
          (w.place === undefined) === isLoaded,
      );
    until(t, () => !!cart());
    const store = t.state.blds.find(({ kind }) => kind === 'store')!;
    const all = () =>
      (store.stock.wood ?? 0) +
      (shop.work?.got.wood ?? 0) +
      t.state.walkers.reduce((sum, w) => sum + (w.carry === 'wood' ? (w.units ?? 0) : 0), 0);
    const [before, got] = [all(), shop.work!.got.wood ?? 0];
    chooseWar(t, 'peace');
    expect(t.state.walkers.filter((w) => isWarKind(t.bld(w.bld)?.kind))).toEqual([]);
    expect(goingFrom(t, store.id, 'wood')).toBe(0);
    expect(all()).toBe(before);
    keeps(t, 2 * MONTH);
    expect(shop.work!.got.wood ?? 0).toBe(got);
  }
});
test('2.13: who takes his last fence away, chooses peace and takes it back has his fence again', () => {
  const { t } = warTown();
  t.state.money = 20_000;
  for (const kind of ['armoury', 'shieldshop', 'warsmithy', 'drillfield'])
    t.state.blds = t.state.blds.filter((b) => b.kind !== kind);
  t.rebuild();
  expect(buildWalls(t, planWall(t, [32 * t.map.size + 30], 'fence'))).toBe('');
  Object.assign(wallsOf(t)[0], { ticksLeft: 0 });
  t.clearUndo();
  t.step();
  const { money } = t.state;
  expect(removeWall(t, wallsOf(t)[0])).toBe(true);
  chooseWar(t, 'peace');
  expect(warOf(t)).toBeUndefined();
  t.undo();
  expect(wallsOf(t)).toHaveLength(1);
  expect(t.state.money).toBe(money);
  keeps(t, 2);
});
test('2.4: a band of which nobody is left goes home with the others', () => {
  const t = readyTown(16);
  until(t, () => !!warOf(t)!.bands[0].called);
  const [empty] = warOf(t)!.bands;
  for (const id of new Set(empty.men.map(({ home }) => home))) {
    const b = t.bld(id);
    if (b) t.remove(tileAt(t, b.x, b.y));
  }
  untilFight(t);
  expect(fightOf(t)!.bands.filter(({ side }) => !side)).toHaveLength(1);
  finishFight(t);
  expect(warOf(t)!.bands.filter(({ called }) => called)).toEqual([]);
  keeps(t, 2 * MONTH);
  expect(empty.men.length + warOf(t)!.bands.at(-1)!.men.length).toBeGreaterThan(0);
});
test('2.7: a new family has neither the grief nor the pension of those who lived there before', () => {
  const { t, homes } = warTown('wars');
  live(t, 1);
  const book = warOf(t)!;
  formBand(t, 'levy');
  const home = homes.find(({ id }) => id === book.bands[0].men[0].home)!;
  const man = { home: home.id, first: 1, family: 13, trade: 'store' as const, month: t.month() };
  book.stone = [{ ...man, pension: true }, { ...man }];
  book.hurt = [{ home: home.id, until: t.month() + 9 }];
  const own = () => book.bands[0].men.filter((one) => one.home === home.id).length;
  expect(own()).toBeGreaterThan(0);
  expect([restingHands(t), pensionsNow(t), pensionAsks(t).length]).toEqual([3, 1, 1]);
  emptyHome(home);
  expect([restingHands(t), pensionsNow(t), pensionAsks(t).length]).toEqual([0, 0, 0]);
  const mover = send(t, 'mover', home.id, [t.map.gate]);
  until(t, () => home.live && !t.state.walkers.includes(mover));
  expect([restingHands(t), pensionsNow(t), pensionAsks(t).length]).toEqual([0, 0, 0]);
  expect(mournedAt(t, home.id)).toBeUndefined();
  expect(pensionAt(t, home.id)).toBeUndefined();
  expect(own()).toBe(0);
  // The names stay on the stone.
  expect(book.stone).toHaveLength(2);
  const before = t.state.coins!.raids?.reduce((sum, n) => sum + n, 0) ?? 0;
  keeps(t, 2);
  live(t, 12);
  expect(t.state.coins!.raids?.reduce((sum, n) => sum + n, 0) ?? 0).toBe(before);
});
test('2.3: no coins for families whom no road brings here', () => {
  const t = besieged();
  const needs = talkNeeds(t, raidOf(t)!);
  for (const b of t.state.blds.filter(({ kind }) => kind === 'plot').slice(0, needs.plots!.wants + 1))
    Object.assign(b, { live: false, floors: 0 });
  t.rebuild();
  expect(talkNeeds(t, raidOf(t)!).plots!.now).toBeGreaterThanOrEqual(needs.plots!.wants);
  // The street outside is cut, and the gate is shut.
  const way = pathBetween(t, [t.map.gate], [t.map.gate])!;
  expect(way).toHaveLength(1);
  const [next] = [t.map.gate - 1, t.map.gate + 1, t.map.gate - t.map.size, t.map.gate + t.map.size].filter(
    (tile) => t.state.roads[tile],
  );
  t.state.roads[next] = 0;
  t.rebuild(true);
  const { money } = t.state;
  expect(talkNeeds(t, raidOf(t)!).plots!.now).toBe(0);
  expect(answerRaid(t, 'talk')).toBe(false);
  expect(t.state.money).toBe(money);
});

test('2.5: the stakes of a great work that nobody has begun stop nobody', () => {
  const { t } = warTown();
  const { size } = t.map;
  const [x, y] = [30, 30];
  const b = {
    ...add(t, 'granary', x, y),
    kind: 'greatBronze',
    work: { done: 0, running: false, ticksLeft: 0, got: {} },
  };
  t.state.blds = [...t.state.blds.filter(({ id }) => id !== b.id), b as unknown as Bld];
  t.rebuild(true);
  const own = t.state.blds.at(-1)!;
  const tiles = tilesOf(t, own);
  expect(isStaked(own)).toBe(true);
  const middle = (y + 1) * size + x + 1;
  expect(tiles).toContain(middle);
  const isOpen = () => {
    t.rebuild(true);
    const ground = { x: x - 4, y: y - 4, wide: 12, deep: 12 };
    const kind = landOf(t, ground).kind[5 * 12 + 5];
    return [isInside(t, middle), kind === SHUT_LAND];
  };
  expect(isOpen()).toEqual([false, false]);
  own.work!.running = true;
  own.work!.ticksLeft = 100;
  expect(isStaked(own)).toBe(false);
  expect(isOpen()).toEqual([true, true]);
  t.state.blds.pop();
  expect(isOpen()).toEqual([false, false]);
});
test('2.6: the odds follow what was built on the ground since somebody asked', () => {
  const t = readyTown(48);
  untilFight(t);
  const raid = raidOf(t)!;
  const before = oddsOf(t, raid, warOf(t)!.bands)!;
  expect(oddsOf(t, raid, warOf(t)!.bands)).toBe(before);
  const f = fightOf(t)!;
  // Houses in the way of both, until the answer of a town that remembers nothing is another one.
  let isOther = false;
  for (let i = 0; i < 40 && !isOther; i++) {
    const [x, y] = [f.x + 2 + ((i * 5) % (f.wide - 5)), f.y + 4 + ((i * 3) % (f.deep - 8))];
    if (t.buildingAt[tileAt(t, x, y)]) continue;
    add(t, 'granary', x, y);
    t.rebuild(true);
    const fresh = read(saveTown(t));
    const asked = oddsOf(fresh, raidOf(fresh)!, warOf(fresh)!.bands)!;
    isOther = JSON.stringify(asked) !== JSON.stringify(before);
    expect(oddsOf(t, raid, warOf(t)!.bands)).toEqual(asked);
  }
  expect(isOther).toBe(true);
});
test('2.8: who cannot drill is at work, and a field has its man before anybody drills there', () => {
  const { t } = warTown();
  const band = formBand(t, 'spearman')!;
  const field = t.state.blds.find(({ kind }) => kind === 'drillfield')!;
  const homes = t.state.blds.filter(({ kind }) => kind === 'plot');
  // Not in winter: then nobody leaves his work for it.
  for (let i = 0; i < 13 * MONTH && today(t).month !== 4; i++) t.step();
  const withHands = (floors: number) => {
    for (const b of homes) Object.assign(b, { live: true, floors: 0 });
    for (let i = 0; i < floors; i++) homes[i % homes.length].floors++;
    t.rebuild();
  };
  // Far fewer hands than there are places to work.
  for (const floors of [1, 2, 3, 4, 6, 10, 20, 40]) {
    withHands(floors);
    const drills = training(t).length > 0;
    expect([floors, field.staffed]).toEqual([floors, drills]);
    expect([floors, bandHands(t)]).toEqual([floors, drills ? Math.floor(band.men.length / 2) : 0]);
    expect(countWorkers(t)).toBeGreaterThanOrEqual(0);
    expect(t.state.freePlay!.pay.hands).toBe(paidHands(t));
  }
  withHands(40);
  expect(training(t)).toEqual([band]);
  // A field that the player stopped keeps nobody from his work.
  t.pause(field.id, true);
  expect(bandHands(t)).toBe(0);
});
test('2.12: the herds pay five times, on whatever day the peace is made', () => {
  const { t } = warTown('wars');
  sendRaid(t, 1, 32, 'valley');
  delete warOf(t)!.coming;
  // Shortly before the day of September, and shortly after it.
  for (const isAfter of [false, true]) {
    const own = read(saveTown(t));
    for (
      let i = 0;
      i < 13 * MONTH && !(today(own).month === (isAfter ? 9 : 8) && own.state.tick % MONTH === 400);
      i++
    )
      own.step();
    own.state.blds.find(({ kind }) => kind === 'granary')!.stock.grain = 400;
    expect(offerPeace(own)).toBe(true);
    keeps(own, 2);
    expect(paymentsAhead(own, 12)).toHaveLength(1);
    let paid = 0;
    for (let i = 0; i < 74; i++) {
      own.state.coins!.raids = new Array(12).fill(0);
      live(own, 1);
      paid += own.state.coins!.raids.reduce((sum, n) => sum + n, 0);
    }
    expect(paid).toBe(5 * QUARREL.herds.coins);
    expect(warOf(own)!.herds).toBeUndefined();
  }
});

test('9c: a merchant who is inside when the gates shut waits with his load, in the save too, and is paid for it at the end', () => {
  const t = readyTown(16);
  delete warOf(t)!.coming;
  close(t);
  const store = t.state.blds.find(({ kind }) => kind === 'store')!;
  store.stock = { pottery: 100 };
  const way = pathBetween(t, [t.map.gate], doorsOf(t, store), true)!;
  sendRaid(t, 1, 16);
  answerRaid(t, 'shut');
  until(t, () => !!warOf(t)!.shut);
  const partner = partnersOf(t.map).find((one) => mostLoads(t, one, 'pottery', 'sell'))!;
  const stop = { place: store.id, good: 'pottery' as const, units: 20, way: 'out' as const };
  const w = send(t, 'merchant', store.id, way, {
    place: store.id,
    carry: 'pottery',
    units: 0,
    trip: { partner, year: t.state.freePlay!.trade.year, stops: [], load: {}, pays: { pottery: 70 } },
  });
  addStop(t, w.trip!, stop);
  w.i = way.length - 1;
  until(t, () => !w.trip!.stops.length);
  expect(w.trip!.load).toEqual({ pottery: 20 });
  for (const ticks of [1, 60, 200]) {
    run(t, ticks);
    if (!warOf(t)!.shut) break;
    expect(t.state.walkers).toContain(w);
    // Also when something is built.
    t.rebuild(true);
    expect(t.state.walkers).toContain(w);
    keeps(t, 1);
  }
  const sold = () => t.state.coins!.sold?.reduce((sum, n) => sum + n, 0) ?? 0;
  const before = sold();
  expect(warOf(t)!.shut).toBe(true);
  until(t, () => !t.state.walkers.includes(w));
  expect(warOf(t)!.shut).toBeUndefined();
  expect(sold()).toBeGreaterThan(before);
});

test('3.1: after three months Undo of a wall gives what removing it gives, and before that its whole price', () => {
  for (const isLate of [false, true]) {
    const { t } = warTown();
    t.state.money = 20_000;
    const { money } = t.state;
    expect(
      buildWalls(
        t,
        planWall(
          t,
          Array.from({ length: 6 }, (_, i) => 32 * t.map.size + 30 + i),
        ),
      ),
    ).toBe('');
    const price = money - t.state.money;
    expect(price).toBeGreaterThan(0);
    if (isLate) live(t, 4);
    expect(t.undoGives === undefined).toBe(!isLate);
    const before = t.state.money;
    const other = read(saveTown(t));
    t.undo();
    expect(wallsOf(t)).toEqual([]);
    const gave = t.state.money - before;
    const had = other.state.money;
    expect(removeWall(other, wallsOf(other)[0])).toBe(true);
    expect(gave).toBe(isLate ? other.state.money - had : price);
    expect(gave).toBeGreaterThan(0);
  }
});
