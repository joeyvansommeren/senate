// The ships of war: ordered in the yard, built in steps, launched into their shed, rowed by free hands and mended.
import { expect, test } from 'bun:test';
import { HULLS, WAR_HULLS, type WarHull } from '../../src/data/hulls';
import { SHIP_WORDS } from '../../src/data/text/ships';
import { FLEET, WAR_SHIPS } from '../../src/data/war/ships';
import { today } from '../../src/sim/calendar';
import { loadTown, saveTown } from '../../src/sim/save';
import { isSound, shipsOf } from '../../src/sim/ships';
import { hullProblem, orderHull } from '../../src/sim/slip';
import { jobsOf, paidHands } from '../../src/sim/staff';
import { freePlayTools } from '../../src/sim/story/tools';
import {
  fleetCounts,
  handsAtShed,
  setAboard,
  setGuard,
  shipWait,
  warShips,
  whoSails,
} from '../../src/sim/war/fleet';
import { chooseWar } from '../../src/sim/war/setting';
import { giveMarines, giveShip, LAKE, live, MOUTH, type SeaTown, seaTown, untilMonth } from './sea-town';
import { warTown } from './war-town';

const build = (town: SeaTown, kind: WarHull) => {
  expect(orderHull(town.t, town.slip.id, kind)).toBe('');
  const before = town.t.state.tick;
  live(town.t, 14, () => !town.slip.hull);
  return town.t.state.tick - before;
};

test('each ship grows on the stocks with the goods of her bill, and lies in the shed', () => {
  for (const kind of WAR_HULLS) {
    const town = seaTown('wars');
    const { t, shed, slip } = town;
    const money = t.state.money;
    expect(hullProblem(t, slip, kind)).toBe('');
    expect(orderHull(t, slip.id, kind)).toBe('');
    expect(money - t.state.money).toBe(HULLS[kind].coins);
    const seen = new Set<string>();
    live(t, 14, () => {
      if (slip.hull) seen.add(HULLS[kind].steps[slip.work!.done].id);
      return !slip.hull;
    });
    expect([...seen]).toEqual(HULLS[kind].steps.map(({ id }) => id));
    expect(shipsOf(t)).toMatchObject([{ kind, home: shed.id }]);
  }
});

test('one yard has one queue, and trade comes before or after war as the player says', () => {
  const town = seaTown();
  const { t, slip } = town;
  expect(orderHull(t, slip.id, 'barge')).toBe('');
  expect(hullProblem(t, slip, 'guardboat')).toBe(SHIP_WORDS.busy);
  live(t, 14, () => !slip.hull);
  expect(build(town, 'guardboat')).toBeGreaterThan(0);
  expect(shipsOf(t).map(({ kind }) => kind)).toEqual(['barge', 'guardboat']);
});

test('who may order what', () => {
  const { t, slip, shed } = seaTown('raids');
  expect(hullProblem(t, slip, 'trireme')).toBe(SHIP_WORDS.onlyWars);
  shed.site = 5;
  expect(hullProblem(t, slip, 'liburna')).toBe(SHIP_WORDS.noShed);
  shed.site = 0;
  for (let i = 0; i < FLEET.bays; i++) giveShip({ t, shed }, 'guardboat');
  expect(hullProblem(t, slip, 'liburna')).toBe(SHIP_WORDS.noShed);
  const lake = seaTown('wars', LAKE);
  expect(hullProblem(lake.t, lake.slip, 'trireme')).toBe(SHIP_WORDS.onlySea);
  expect(hullProblem(lake.t, lake.slip, 'liburna')).toBe('');
  chooseWar(t, 'peace');
  expect(hullProblem(t, slip, 'guardboat')).toBe(SHIP_WORDS.peace);
});

test('a town without wide water, and a town at peace, see no shed', () => {
  const inland = warTown('wars').t;
  expect(freePlayTools(inland)).not.toContain('shipshed');
  expect(freePlayTools(inland)).toContain('armoury');
  const { t } = seaTown();
  expect(freePlayTools(t)).toContain('shipshed');
  chooseWar(t, 'peace');
  expect(freePlayTools(t)).not.toContain('shipshed');
});

test('rowers are hands of the town, from April to October, and paid as all others', () => {
  const town = seaTown();
  const { t, shed } = town;
  expect(jobsOf(t, shed)).toBe(0);
  const small = giveShip(town, 'guardboat');
  const ship = giveShip(town, 'liburna');
  untilMonth(t, 5);
  giveMarines(t);
  // Dry, so only one looks after them.
  expect(jobsOf(t, shed)).toBe(FLEET.keeper);
  for (const { id } of [small, ship]) setGuard(t, id, true);
  expect(jobsOf(t, shed)).toBe(FLEET.keeper + HULLS.guardboat.crew + 12);
  expect(shed.staffed).toBe(true);
  const paid = paidHands(t);
  setGuard(t, ship.id, false);
  expect(handsAtShed(t, shed)).toBe(FLEET.keeper + HULLS.guardboat.crew);
  // Her spears go back to their own work too.
  expect(paidHands(t)).toBe(paid - 12 - WAR_SHIPS.liburna.marines);
  t.undo();
  expect(handsAtShed(t, shed)).toBe(FLEET.keeper + HULLS.guardboat.crew + 12);
  untilMonth(t, 11);
  expect(jobsOf(t, shed)).toBe(FLEET.keeper);
  expect(fleetCounts(t)).toBe(0);
});

test('spears of a band are on board, as many as each ship has room for', () => {
  const town = seaTown('wars');
  const { t } = town;
  giveShip(town, 'guardboat');
  giveShip(town, 'liburna');
  const large = giveShip(town, 'trireme');
  untilMonth(t, 5);
  // Without them only the small one goes out.
  expect(whoSails(t, 'called').map(({ ship }) => ship.kind)).toEqual(['guardboat']);
  expect(shipWait(t, warShips(t)[1])).toBe('marines');
  const band = giveMarines(t);
  const crews = whoSails(t, 'called');
  expect(crews.map(({ ship, marines }) => [ship.kind, marines.length])).toEqual([
    ['trireme', 8],
    ['liburna', 4],
    ['guardboat', 0],
  ]);
  const men = crews.flatMap(({ marines }) => marines.map(({ man }) => man));
  expect(new Set(men).size).toBe(12);
  expect(fleetCounts(t)).toBe(0);
  for (const { id } of warShips(t)) setGuard(t, id, true);
  expect(fleetCounts(t)).toBe(
    WAR_SHIPS.trireme.counts + WAR_SHIPS.liburna.counts + WAR_SHIPS.guardboat.counts,
  );
  t.state.freePlay!.ships!.find(({ id }) => id === large.id)!.hit = true;
  expect(whoSails(t, 'called')).toHaveLength(2);
  expect(setAboard(t, band.id, false)).toBe(true);
  expect(whoSails(t, 'called')).toHaveLength(1);
});

test('the yard mends her in winter when she is old, and in any month when she was beaten', () => {
  const town = seaTown();
  const { t, slip } = town;
  giveShip(town, 'liburna');
  untilMonth(t, 5);
  const now = warShips(t)[0];
  now.hit = true;
  expect(isSound(t, now)).toBe(false);
  live(t, 3, () => !now.hit);
  expect(now.hit).toBeUndefined();
  expect(now.since).toBe(t.month());
  // In her last year she waits for the winter.
  now.since = t.month() - 12 * HULLS.liburna.soundYears + 11;
  live(t, 2);
  expect(slip.hull).toBeUndefined();
  const old = now.since;
  live(t, 9, () => now.since !== old);
  expect(now.since).toBe(t.month());
  expect([11, 12, 1, 2]).toContain(today(t).month);
});

test('peace: nobody builds, mends, rows or is paid, and the ships stay in their shed', () => {
  const town = seaTown();
  const { t, slip, shed } = town;
  Object.assign(giveShip(town, 'guardboat'), { hit: true });
  expect(orderHull(t, slip.id, 'liburna')).toBe('');
  live(t, 1);
  chooseWar(t, 'peace');
  expect(slip.hull).toBeUndefined();
  untilMonth(t, 5);
  expect(slip.hull).toBeUndefined();
  expect(jobsOf(t, shed)).toBe(0);
  expect(warShips(t)).toHaveLength(1);
  // And the yard is free for who carries goods.
  expect(hullProblem(t, slip, 'barge')).toBe('');
});

test('a town with a hull on its stocks and ships in its shed opens as it was', () => {
  for (const map of [MOUTH, LAKE]) {
    const town = seaTown('raids', map);
    const { t, slip } = town;
    giveShip(town, 'liburna');
    Object.assign(giveShip(town, 'guardboat'), { guard: true });
    giveMarines(t);
    expect(orderHull(t, slip.id, 'liburna')).toBe('');
    live(t, 1.3);
    const text = saveTown(t);
    const { town: copy } = loadTown(text);
    expect(saveTown(copy!)).toBe(text);
    for (const one of [t, copy!]) live(one, 2);
    expect(saveTown(copy!)).toBe(saveTown(t));
  }
});
