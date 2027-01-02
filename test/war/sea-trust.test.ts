// Towns at the sea and at the lake, with ships, boats and fights on the water, saved and opened at any moment: afterwards each is the same
// town, and the laws of the town hold at every tick.
import { expect, test } from 'bun:test';
import { WAR_HULLS } from '../../src/data/hulls';
import { MONTH } from '../../src/data/year';
import { loadTown, saveTown } from '../../src/sim/save';
import { orderHull } from '../../src/sim/slip';
import { fightOf, finishFight } from '../../src/sim/war/battle';
import { isArmed, warOf } from '../../src/sim/war/book';
import { setAboard, setGuard, warShips } from '../../src/sim/war/fleet';
import { answerRaid, raidOf, sendRaid } from '../../src/sim/war/raids';
import { isSeaShut } from '../../src/sim/war/sea';
import { chooseWar } from '../../src/sim/war/setting';
import { TownLaw } from '../law';
import { SHIPS } from '../shipLaw';
import { WAR } from '../warLaw';
import { giveMarines, giveShip, LAKE, MOUTH, seaTown } from './sea-town';
import { anyOrder } from './war-town';

const MOMENTS = [
  'the sea is shut',
  'rowers are called',
  'a fight on the water',
  'an order to a ship',
  'the yard mends a beaten ship',
  'a ship of war on the stocks',
  'on guard',
  'won',
  'lost',
];
function play(seed: number): Set<string> {
  let random = seed * 7919;
  const roll = (n: number) => {
    random = (Math.imul(random, 1103515245) + 12345) & 0x7fffffff;
    return (random >> 8) % n;
  };
  const map = seed % 3 ? MOUTH : LAKE;
  const town = seaTown(seed % 2 ? 'wars' : 'raids', map);
  const { t, slip, shed } = town;
  giveShip(town, 'guardboat');
  if (seed % 2) giveShip(town, 'liburna');
  giveMarines(t);
  const laws = new TownLaw(t, [WAR, SHIPS]);
  const check = (what: string) => {
    const [wrong] = laws.check();
    if (wrong) throw new Error(`seed ${seed}, tick ${t.state.tick}, ${what}: ${wrong}`);
  };
  const moments = new Set<string>();
  for (let round = 0; round < 90; round++) {
    for (const b of t.state.blds) {
      // No roof burns here: a ruin is another test.
      if (b.heat) b.heat = 0;
      if (b.kind === 'plot' && b.live) Object.assign(b, { floors: 4, hungry: -1000 });
      if (b.kind === 'store' && (b.stock.wood ?? 0) < 60) b.stock.wood = 200;
    }
    const idea = roll(14);
    const ships = warShips(t);
    if (fightOf(t)) {
      for (let n = roll(5); n > 0; n--) anyOrder(t, roll);
      if (!roll(5)) finishFight(t);
      if (!roll(12)) chooseWar(t, 'peace');
    } else if (idea < 5 && !raidOf(t) && isArmed(t))
      sendRaid(t, 1 + roll(3), 16 * (1 + roll(3)), map === LAKE ? 'lakemen' : 'crews');
    else if (idea < 8 && raidOf(t))
      answerRaid(t, (['sail', 'sail', 'sail', 'go', 'pay', 'give'] as const)[roll(6)]);
    else if (idea === 8) orderHull(t, slip.id, WAR_HULLS[roll(3)]);
    else if (idea === 9 && ships.length) setGuard(t, ships[roll(ships.length)].id, !!roll(2));
    else if (idea === 10 && warOf(t)!.bands.length) setAboard(t, warOf(t)!.bands[0].id, !!roll(3));
    else if (idea === 11) t.pause(shed.id, !shed.paused && !roll(3));
    else if (idea === 12) t.undo();
    else if (!roll(7)) {
      chooseWar(t, 'peace');
      check('at peace');
      chooseWar(t, seed % 2 ? 'wars' : 'raids');
    } else if (isArmed(t) && !warOf(t)!.bands.length) giveMarines(t);
    check('after an act');
    for (let i = roll(3) ? roll(400) : roll(2 * MONTH); i > 0; i--) {
      t.step();
      t.news.length = 0;
      check('in time');
    }
    const raid = raidOf(t);
    const f = fightOf(t);
    if (isSeaShut(t)) moments.add(MOMENTS[0]);
    if (raid?.answer === 'sail' && !f && raid.due - t.month() <= 1) moments.add(MOMENTS[1]);
    if (f?.sea) moments.add(MOMENTS[2]);
    if (f?.sea && f.bands.some(({ order }) => order)) moments.add(MOMENTS[3]);
    if (slip.hull?.mends !== undefined) moments.add(MOMENTS[4]);
    if (slip.hull && slip.hull.mends === undefined) moments.add(MOMENTS[5]);
    if (ships.some(({ guard }) => guard)) moments.add(MOMENTS[6]);
    for (const { how, sea } of warOf(t)!.past) if (sea) moments.add(how);
    const { town: twin, ...reading } = loadTown(saveTown(t));
    if (!twin) throw new Error(`seed ${seed}, tick ${t.state.tick}: ${JSON.stringify(reading)}`);
    expect(twin.state).toEqual(t.state);
    if (roll(4)) continue;
    for (let i = roll(300); i > 0; i--) {
      for (const one of [t, twin]) one.step();
      check('beside its twin');
    }
    expect(twin.state).toEqual(t.state);
  }
  return moments;
}

test('a town with ships and boats, saved and opened at any moment, is the same town afterwards', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 9; seed++) for (const one of play(seed)) seen.add(one);
  expect(MOMENTS.filter((one) => !seen.has(one))).toEqual([]);
}, 240_000);
