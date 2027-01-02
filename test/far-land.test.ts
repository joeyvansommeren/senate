// A land outside Italy comes when somebody opens a town there, and only then: its program, its save under Continue, and its snow.
import { afterAll, beforeEach, expect, spyOn, test } from 'bun:test';
import { MAPS, mapOf } from '../src/data/maps';
import { NORTH_TEST } from '../src/data/maps/north';
import { makeNorth } from '../src/lands/north';
import { saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { addRoofs, farRoofs, roofPicture, roofs, snowsIn } from '../src/view/snowRoofs';
import { standInPage } from './page-view';

const PREFIX = 'senate-';
const kept = new Map<string, string>();
/** How often somebody asked for the list of all keys. */
let scans = 0;
const back = standInPage();
const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: new Proxy(
    {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    },
    {
      ownKeys: () => {
        scans++;
        return [...kept.keys()];
      },
      getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
    },
  ),
});
const saves = await import('../src/ui/saves');
const maps = [...MAPS];
/** As when the page has just opened: no land is here. */
const forgetMap = () => MAPS.splice(0, MAPS.length, ...maps.filter((map) => map !== NORTH_TEST));
beforeEach(() => {
  kept.clear();
  forgetMap();
});
afterAll(() => {
  MAPS.splice(0, MAPS.length, ...maps);
  if (before) Object.defineProperty(globalThis, 'localStorage', before);
  else Reflect.deleteProperty(globalThis, 'localStorage');
  back();
});
const put = (name: string, t: Town) =>
  kept.set(`${PREFIX}save-${name}`, saveTown(t, { town: 'mine', revision: 1, waiting: [] }));

test('a start looks for a far land only at the town that was played last', () => {
  put('free-comum', new Town(mapOf('comum'), 'freePlay'));
  put('free-north-test', new Town(NORTH_TEST, 'freePlay'));
  kept.set(`${PREFIX}last-save`, 'free-comum');
  scans = 0;
  expect(saves.lastFarMap()).toBeUndefined();
  expect(scans).toBe(0);
  kept.set(`${PREFIX}last-save`, 'free-north-test.k3f9');
  expect(saves.lastFarMap()).toBe('north-test');
  expect(scans).toBe(0);
  kept.delete(`${PREFIX}last-save`);
  expect(saves.lastFarMap()).toBeUndefined();
});

test('a player of Italy has no more scans than before, and Continue opens the northern town that he played last', async () => {
  put('free-comum', new Town(mapOf('comum'), 'freePlay'));
  kept.set(`${PREFIX}last-save`, 'free-comum');
  scans = 0;
  expect(saves.lastSave()).toBe('free-comum');
  // Two for each of the four maps.
  expect(scans).toBe(8);
  put('free-north-test', new Town(NORTH_TEST, 'freePlay'));
  kept.set(`${PREFIX}last-save`, 'free-north-test');
  expect(saves.lastSave()).toBe('free-north-test');
  expect(saves.usedPlaces()).toContain('free-north-test');
  MAPS.push(NORTH_TEST);
  const { town } = saves.findSave(saves.lastSave());
  expect(town?.map.key).toBe('north-test');
  const { placeName } = await import('../src/ui/title');
  expect(placeName('free-north-test', town)).toBe(NORTH_TEST.name);
  // Later he plays Comum again, and the north is still in the list of this visit.
  kept.set(`${PREFIX}last-save`, 'free-comum');
  expect(saves.usedPlaces()).toContain('free-north-test');
});

test('two that ask for the same land wait for one file, and only the last choice opens', async () => {
  // A copy of its own, in which no other test has opened the north.
  const lands: typeof import('../src/view/lands') = await import(`../src/view/lands?${Math.random()}`);
  let come = (_: Blob) => {};
  const packed = new Promise<Blob>((resolve) => {
    come = resolve;
  });
  const take = spyOn(globalThis.pageParts!, 'takePicture').mockImplementation(() => packed);
  Object.assign(document, { head: { append() {} } });
  const element = spyOn(document, 'createElement').mockImplementation((() => ({
    remove() {},
  })) as unknown as typeof document.createElement);
  globalThis.makeLand = makeNorth;
  const opened: string[] = [];
  const all = [
    lands.whenHere('north-test', () => opened.push('first')),
    lands.whenHere('north-test', () => opened.push('second')),
  ];
  come(new Blob([Bun.deflateSync('1')]));
  await Promise.all(all);
  expect(take).toHaveBeenCalledTimes(1);
  expect(opened).toEqual(['second']);
  // He chose a town in Italy while the land was on its way.
  const late = lands.whenHere('north-test', () => opened.push('third'));
  lands.newChoice();
  await late;
  expect(opened).toEqual(['second']);
  element.mockRestore();
  take.mockRestore();
});

test('snow in Italy asks for no roof of the north, also after a town there', () => {
  if (!farRoofs) addRoofs({ address: 'far', sheets: [] });
  const italy = spyOn(roofs, 'bring').mockImplementation(async () => {});
  const north = spyOn(farRoofs!, 'bring').mockImplementation(async () => {});
  snowsIn(NORTH_TEST);
  roofPicture();
  expect(north).toHaveBeenCalledTimes(1);
  snowsIn(mapOf('comum'));
  roofPicture();
  expect(north).toHaveBeenCalledTimes(1);
  expect(italy).toHaveBeenCalledTimes(2);
  italy.mockRestore();
  north.mockRestore();
});
