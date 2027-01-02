// What the other town sent is the first stage of the light: it stands in the sea on the first day at home, as far as it was sent.
import { beforeAll, expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { GREAT } from '../src/data/greatWorks';
import { SAGAS } from '../src/data/sagas';
import { readSaga } from '../src/data/sagas/read';
import { stockOf } from '../src/sim/goods';
import { isFinished, isStaked, restOf } from '../src/sim/greatWorks';
import { doorsOf } from '../src/sim/ground';
import { comeHome, sagaOf } from '../src/sim/saga';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, cardsNow } from '../src/sim/scenario';
import { Town } from '../src/sim/town';
import { filesIn } from '../tools/saga';
import { playRivers, RIVER_ROADS } from './players/rivers';

const MOLE = GREAT.lighthouse.stages[0];
const roads: { home: Town; away: Town }[] = [];
beforeAll(() => {
  for (const plan of RIVER_ROADS.slice(0, 2)) {
    const plays = playRivers(plan, 0, 4);
    roads.push({ home: plays[2].town, away: plays[3].town });
  }
}, 120000);
const copy = (t: Town) => new Town(t.map, structuredClone(t.state));
/** Home again, with so many loads sent. */
function after(road: number, sent: (of: number) => number) {
  const [home, away] = [copy(roads[road].home), copy(roads[road].away)];
  // They were parted in the play. The ending of each is a copy, so the word is put back.
  sagaOf(home)!.parted = sagaOf(away)!.parted;
  const book = bookOf(away)!;
  const good = road ? ('wood' as const) : ('stone' as const);
  book.sentHome = { [good]: sent(road ? 7 : 5) * LOAD };
  const before = stockOf(home, good);
  const t = comeHome(home, away)!;
  return { t, light: t.listOf('lighthouse', ['lighthouse'])[0], good, before };
}

test('who sent all of it has the whole mole, on both roads, and it comes into no store', () => {
  for (const road of [0, 1]) {
    const { t, light, good, before } = after(road, (of) => of);
    expect(light.work).toMatchObject({ done: 1, running: false, ticksLeft: 0, got: {} });
    expect(stockOf(t, good)).toBeLessThanOrEqual(before + LOAD);
    expect(loadTown(saveTown(t)).town).not.toBeNull();
    expect(cardsNow(t)!.at(-1)).toContain('mole');
  }
});
test('who sent less has as much of the mole, and the rest is asked', () => {
  const { t, light } = after(0, () => 2);
  const { work } = light;
  expect(work).toMatchObject({ done: 0, running: true });
  const laid = Object.values(work!.got).reduce((sum, units) => sum + units! / LOAD, 0);
  expect(laid).toBe(Math.floor((MOLE.loads.length * 2) / 5));
  expect(work!.paid).toBe(laid);
  expect(work!.ticksLeft).toBeGreaterThan(0);
  const twin = loadTown(saveTown(t)).town!;
  expect(twin.state).toEqual(JSON.parse(JSON.stringify(t.state)));
  expect(restOf(twin, twin.bld(light.id)!)).toBeDefined();
  expect(isFinished(light)).toBe(false);
});
test('who sent nothing has the stakes, so everybody knows the place', () => {
  const { light } = after(0, () => 0);
  expect(isStaked(light)).toBe(true);
});
test('it stands where a street and a camp can come, and the same town has it in the same place', () => {
  const [one, two] = [after(0, (of) => of), after(0, (of) => of)];
  expect([one.light.x, one.light.y]).toEqual([two.light.x, two.light.y]);
  expect(doorsOf(one.t, one.light)).toBeArray();
});
test('the form says it in one line, and refuses what nobody sent', async () => {
  const { files } = await filesIn('src/data/sagas/the-rivers');
  const change = (stands: unknown) =>
    readSaga({ ...files, 5: { ...(files['5'] as object), stands } }).problems.join('\n');
  expect(change({ lighthouse: 'what was sent home' })).toBe('');
  expect(change({ lighthouse: 3 })).toContain('what was sent home');
  expect(change({ bakery: 'what was sent home' })).toContain('stands');
  expect(SAGAS[0].episodes.at(-1)!.episode.stands).toBe('lighthouse');
});
