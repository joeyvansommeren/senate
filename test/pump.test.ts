import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { COMUM, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { cropsOn, ditchOf } from '../src/sim/ditchCrops';
import { digDitch, previewDitch, removeDitch, waterNow } from '../src/sim/ditches';
import { ditchesFor } from '../src/sim/ditchSpots';
import { unitsOf } from '../src/sim/fieldLand';
import { fieldAt, layFarm, previewFields, sowFields } from '../src/sim/fields';
import { gapTo, tileAt, tilesIn } from '../src/sim/ground';
import { buildWheel, hasHighBank, headsOf, pumpSpots } from '../src/sim/pumpSpots';
import { freePlayTools } from '../src/sim/story/tools';
import { Town } from '../src/sim/town';
import type { Bld, FieldCrop, Kind } from '../src/sim/types';
import { playWith } from './switches';

playWith({ water: true, fields: true });

/** What the panel of this ditch will say about one crop. */
function cropsAfter(t: Town, line: number[], wanted: FieldCrop) {
  const copy = new Town(t.map, structuredClone(t.state));
  digDitch(copy, line);
  const [ditch] = copy.state.freePlay!.irrigation!.ditches;
  return cropsOn(copy, ditch).find(({ crop }) => crop === wanted)?.units ?? 0;
}
/** A farmhouse on the high bank of the valley, and a wheel at the river below it. */
function highFarm() {
  const t = new Town(VALLEY, 'freePlay');
  t.state.money = 6000;
  t.pave(gapTo(t, new Set(tilesIn(t, 21, 29, 3)))!);
  // Down to the wheel on the side without the ditch, and before the first field takes the land.
  t.pave([22, 23, 24, 25].map((x) => tileAt(t, x, 27)));
  t.pave([28, 29, 30, 31, 32, 33, 34].map((y) => tileAt(t, 25, y)));
  t.pave([tileAt(t, 24, 34)]);
  const farm = layFarm(t, 21, 29)!;
  const line = [tileAt(t, 21, 34), tileAt(t, 20, 34), tileAt(t, 20, 33), tileAt(t, 20, 32)];
  return { t, farm, line };
}
const ready = (t: Town, kind: Kind, x: number, y: number): Bld => {
  const b = t.place(kind, x, y)!;
  Object.assign(b, { site: 0, staffed: true });
  t.rebuild();
  return b;
};

test('the wheel is offered only on maps with a bank that it can lift over', () => {
  for (const [map, has] of [
    [VALLEY, true],
    [COMUM, true],
    [RIVER_MOUTH, false],
  ] as const) {
    const t = new Town(map, 'freePlay');
    expect(hasHighBank(t)).toBe(has);
    expect(freePlayTools(t).includes('pump')).toBe(has);
  }
});

test('good places lie near a farmhouse, and each has land one step above the water', () => {
  const { t } = highFarm();
  const spots = pumpSpots(t);
  expect(spots[0]).toMatchObject({ x: 22, y: 34, street: [], coins: BUILDINGS.pump.cost });
  for (const { x, y } of spots) expect(headsOf(t, x, y).length).toBeGreaterThan(0);
  // The others lack a street, and it comes with the wheel as one step.
  const far = spots.find(({ street }) => street.length)!;
  const before = [t.state.money, t.state.blds.length, [...t.state.roads]];
  expect(buildWheel(t, far)?.kind).toBe('pump');
  expect(before[0]).toBe(t.state.money + far.coins);
  expect(t.undo()).toBe(true);
  expect([t.state.money, t.state.blds.length, [...t.state.roads]]).toEqual(before);
  expect(pumpSpots(new Town(VALLEY, 'freePlay'))).toEqual([]);
});

test('a ditch from a wheel that is not ready yet already says what it will water', () => {
  const { t, farm, line } = highFarm();
  const pump = t.place('pump', 22, 34)!;
  expect(pump.site).toBeGreaterThan(0);
  const plan = previewDitch(t, line);
  expect(plan.why).toBe('');
  expect(plan.wet.length).toBeGreaterThan(10);
  expect(plan.gains.get(farm.id)).toBeGreaterThan(0);
  expect(plan.says).toMatch(/^\d+ tiles give .+ more each year/);
  expect(digDitch(t, line)).toBe(true);
  expect(ditchOf(t, pump)?.tiles).toEqual(line);
});

test('the panel counts each crop on wet land: what wheat gains, and all that vegetables give', () => {
  const { t, line } = highFarm();
  const pump = ready(t, 'pump', 22, 34);
  digDitch(t, line);
  // Nobody lives here, so each change of the town sends its two people away.
  pump.staffed = true;
  const ditch = ditchOf(t, pump)!;
  const [wheat] = cropsOn(t, ditch);
  expect(wheat.tiles).toBeGreaterThan(0);
  expect(wheat.units).toBeLessThan(wheat.tiles * 2);
  const free = previewFields(t, 'vegetables', [...waterNow(t).wet]).tiles.find(({ lack }) => !lack)!;
  expect(sowFields(t, 'vegetables', [free.tile])).toBe(true);
  const greens = cropsOn(t, ditch).find(({ crop }) => crop === 'vegetables');
  expect(greens?.tiles).toBe(1);
  expect(greens!.units).toBeGreaterThan(2);
  // The wheel stops, and the panel still says what the ditch is for.
  pump.staffed = false;
  expect(cropsOn(t, ditch).find(({ crop }) => crop === 'vegetables')?.units).toBe(greens!.units);
});

test('a dry field beside the river has a proposal, and a wet one has none', () => {
  const t = new Town(RIVER_MOUTH, 'freePlay');
  t.state.money = 6000;
  t.pave([tileAt(t, 41, 23)]);
  const farm = layFarm(t, 41, 24)!;
  farm.site = 0;
  t.rebuild();
  const [{ field, tiles }] = ditchesFor(t);
  expect(field.id).toBe(farm.id);
  expect(digDitch(t, tiles)).toBe(true);
  expect(ditchesFor(t)).toEqual([]);
});

test('the quote of a ditch counts vegetables as its panel does: eight harvests, and nothing from a dry bed', () => {
  const { t, line } = highFarm();
  const pump = ready(t, 'pump', 22, 34);
  digDitch(t, line);
  // Nobody lives here, so each change of the town sends its two people away.
  pump.staffed = true;
  const free = previewFields(t, 'vegetables', [...waterNow(t).wet]).tiles.find(({ lack }) => !lack)!;
  expect(sowFields(t, 'vegetables', [free.tile])).toBe(true);
  const { farm } = fieldAt(t, free.tile)!;
  const each = unitsOf(t, 'vegetables', free.tile, true);
  // The beds stay, and the same ditch is dug again.
  expect(removeDitch(t, line[0])).toBe(true);
  const wheat = cropsAfter(t, line, 'wheat');
  expect(previewDitch(t, line).gains.get(farm)).toBeCloseTo(wheat + each * 8, 6);
});
test('a wheel is gone and its ditch stays: no building stands at its head, and a new wheel fills it again', () => {
  const { t, line } = highFarm();
  const pump = ready(t, 'pump', 22, 34);
  digDitch(t, line);
  const ditch = ditchOf(t, pump)!;
  expect(t.remove(tileAt(t, pump.x, pump.y))).toBe(true);
  expect(t.buildingAt[ditch.source]).toBe(0);
  expect(waterNow(t).intakes[0].supply).toBeFalsy();
  const again = ready(t, 'pump', 22, 34);
  expect(ditchOf(t, again)?.tiles).toEqual(line);
});
