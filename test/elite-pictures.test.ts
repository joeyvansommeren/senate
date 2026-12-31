// Each picture that a rich house or its people can ask for is on the sheets.
import { expect, test } from 'bun:test';
import sprites from '../art/out/sprites.json';
import { MONTH } from '../src/data/year';
import { familyArrives } from '../src/sim/elite';
import { eliteLayers, eliteLook, layerName } from '../src/view/elitePictures';
import { peopleAtDoor, placesOfHouse, strollerOf } from '../src/view/richDoor';
import { takesSnow } from '../src/view/snow';
import { richTown } from './elite-town';

const isThere = (name: string) => expect(name in sprites, name).toBe(true);
const LEVELS = [1, 2, 3, 4] as const;
/** The first month is March. */
const SEASONS = { spring: 0, summer: 3, autumn: 6, winter: 9 };

function lived(level: 1 | 2 | 3 | 4) {
  const all = richTown();
  familyArrives(all.t, all.plot);
  Object.assign(all.plot.house!, { level, left: level > 2 ? { oil: 3 } : {} });
  all.plot.change = 0;
  return all;
}

test('each level has its layers in each season, on four sides', () => {
  for (const level of LEVELS)
    for (const [season, month] of Object.entries(SEASONS)) {
      const { t, plot } = lived(level);
      t.state.tick = (36 + month) * MONTH;
      const layers = eliteLayers(t, plot);
      const names = layers.map(({ name }) => name.split('_')[1]);
      expect(names[0]).toBe('open');
      expect(names).not.toContain('shut');
      expect(names.includes('bloom'), `${level} ${season}`).toBe(season !== 'winter');
      expect(names.includes('lamps')).toBe(level > 2);
      expect(names.includes('water')).toBe(level > 1);
      expect(names.includes('birds')).toBe(level === 4);
      for (let side = 0; side < 4; side++) {
        const [name, stage] = eliteLook(plot);
        isThere(`${name}_${stage}_0_${side}`);
        isThere(`${name}_${stage}_0_${side}_s`);
        for (const layer of layers)
          for (let i = 0; i < layer.pictures; i++) isThere(layerName(layer, side, i * layer.time));
      }
    }
});

test('an empty house is shut, a plot has pegs, and a new level its scaffold', () => {
  for (const level of LEVELS) {
    const { t, plot } = lived(level);
    expect(eliteLook(plot)).toEqual(['elite', level]);
    plot.change = 10;
    expect(eliteLook(plot)).toEqual(['domussite', 3]);
    expect(eliteLayers(t, plot)).toEqual([]);
    plot.change = 0;
    plot.house!.shut = 30;
    const layers = eliteLayers(t, plot);
    expect(layers.map(({ name }) => name)).toEqual([`elite_shut_${level}`]);
    for (let side = 0; side < 4; side++) isThere(layerName(layers[0], side, 0));
    Object.assign(plot.house!, { level: 0 });
    expect(eliteLook(plot)).toEqual(['domussite', 1]);
  }
});

test('the litter rests at the door only while nobody sits in it', () => {
  const { t, plot } = lived(4);
  const has = (isOut: boolean) => eliteLayers(t, plot, isOut).some(({ name }) => name.includes('litter'));
  expect([has(false), has(true)]).toEqual([true, false]);
});

test('snow lies on the house, and not on what is only laid over it', () => {
  expect(takesSnow('elite_2_0_1')).toBe(true);
  for (const what of ['open', 'shut', 'lamps', 'litter'])
    expect(takesSnow(`elite_${what}_2_0_1`)).toBe(false);
});

test('all who stand at the door, sit on the terrace or go for a walk are drawn', () => {
  const people = new Set<string>();
  const walkers = new Set<string>();
  for (const level of LEVELS) {
    const { t, plot } = lived(level);
    for (let month = 36; month < 48; month++)
      for (const tick of [100, 500]) {
        t.state.tick = month * MONTH + tick;
        for (const { who } of peopleAtDoor(t, plot, 0)) people.add(who);
        walkers.add(strollerOf(plot, month));
      }
    const { smoke, steam } = placesOfHouse(level);
    expect(smoke.length + steam.length).toBeGreaterThan(0);
  }
  for (let side = 0; side < 4; side++) {
    for (const who of people) for (let i = 0; i < 4; i++) isThere(`P${who}_${i}_${side}`);
    for (const who of walkers) for (let i = 0; i < 8; i++) isThere(`P${who}_${i}_${side}`);
  }
  expect(people.size).toBeGreaterThan(8);
  expect(walkers.size).toBe(8);
});
