// Who throws and who rides: what each is good and bad against, what flies, the two new buildings, and the save.
import { expect, test } from 'bun:test';
import { LOTS } from '../../src/data/war/pieces';
import { FALLEN, FIGHT, FINE } from '../../src/data/war/rules';
import { BAND, OUR_UNITS, RIDERS, sizeOf, UNITS, type Unit } from '../../src/data/war/units';
import { loadTown, saveTown } from '../../src/sim/save';
import { jobsOf } from '../../src/sim/staff';
import { formBand } from '../../src/sim/war/bands';
import { fightOf, finishFight } from '../../src/sim/war/battle';
import { hasCare, isReady, warOf } from '../../src/sim/war/book';
import { THEIR_CAPTAINS } from '../../src/sim/war/captain';
import { between, type Captain, type Fight, stepBeat } from '../../src/sim/war/fight';
import { flatLand, type Land, WOOD } from '../../src/sim/war/land';
import { type Comes, type Ground, lineUp, playOut } from '../../src/sim/war/line';
import { theirBands } from '../../src/sim/war/odds';
import { add } from '../god-town';
import { live, readyTown, run, untilFight, warTown } from './war-town';

const GROUND: Ground = { x: 0, y: 0, wide: 24, deep: 16, ours: 0 };
const flat = flatLand(GROUND);
const wood: Land = { ...flat, kind: Uint8Array.from(flat.kind, () => WOOD) };
const of = (unit: Unit, n = 1): Comes[] => Array.from({ length: n }, () => ({ unit }));
/** Of a hundred days on which the one comes, or the other, so many are won by the first. */
function share(one: Unit, other: Unit, land = flat) {
  let won = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const waits = seed % 2;
    const [ours, theirs] = waits ? [of(one), of(other)] : [of(other), of(one)];
    const f = playOut(lineUp(GROUND, seed * 7919, ours, theirs), THEIR_CAPTAINS.road, land);
    won += f.winner === (waits ? 0 : 1) ? 1 : 0;
  }
  return won;
}
const hold: Captain = (f) => f.bands.map(() => ({ manner: 'hold' }));

test('each arm is good against somebody and bad against somebody', () => {
  expect(share('peltast', 'spearman')).toBeGreaterThan(75);
  expect(share('spearman', 'rider')).toBeGreaterThan(90);
  for (const unit of ['slinger', 'archer', 'peltast'] as const)
    expect(share('rider', unit)).toBeGreaterThan(90);
  expect(share('archer', 'spearman')).toBeGreaterThan(50);
  // Among trees nobody throws well.
  expect(share('spearman', 'peltast', wood)).toBeGreaterThan(80);
});
test('who throws reaches so far and no further, runs out, and never throws from behind his shield', () => {
  const start = (tiles: number) => {
    const f = lineUp(GROUND, 7, of('archer'), of('spearman'));
    const [archers, others] = f.bands;
    Object.assign(others, { x: archers.x, y: archers.y + tiles * FINE, wasX: archers.x });
    return f;
  };
  const far = start(UNITS.archer.throws!.reach + 1);
  stepBeat(far, [hold, hold], flat);
  expect(far.bands[0].aim).toBeUndefined();
  const near = start(UNITS.archer.throws!.reach - 1);
  stepBeat(near, [hold, hold], flat);
  expect([near.bands[0].aim, near.bands[0].doing]).toEqual([1, 'shoots']);
  // Nothing makes these run.
  near.bands[1].heart = 100_000;
  near.bands[1].began = near.bands[1].men = 16;
  for (let i = 0; i < 60; i++) {
    near.bands[1].men = 16;
    stepBeat(near, [hold, hold], flat);
  }
  expect(near.bands[0].casts).toBe(0);
  expect(near.bands[0].aim).toBeUndefined();
  const hidden = start(5);
  hidden.bands[0].order = { manner: 'shields' };
  stepBeat(hidden, [hold, hold], flat);
  expect(hidden.bands[0].aim).toBeUndefined();
});
test('shields up and trees take most of what flies', () => {
  const hurt = (change: (f: Fight) => void, land = flat) => {
    const f = lineUp(GROUND, 7, of('archer'), of('levy'));
    Object.assign(f.bands[1], { x: f.bands[0].x, y: f.bands[0].y + 4 * FINE });
    change(f);
    stepBeat(f, [hold, hold], land);
    return 1000 * (BAND - f.bands[1].men) + f.bands[1].hurt;
  };
  const open = hurt(() => {});
  expect(open).toBeGreaterThan(0);
  expect(hurt(() => {}, wood)).toBeLessThan(0.6 * open);
  const shields = hurt((f) => {
    f.bands[1].shields = true;
    f.bands[1].order = { manner: 'shields' };
  });
  expect(shields).toBeLessThan(0.5 * open);
});
test('who throws gives ground before a line and keeps throwing', () => {
  const f = lineUp(GROUND, 3, of('peltast'), of('spearman'));
  let nearest = Number.POSITIVE_INFINITY;
  let [walked, thrown] = [0, 0];
  for (let i = 0; i < 30 && f.winner === undefined && f.bands[0].casts; i++) {
    stepBeat(f, [THEIR_CAPTAINS.road, THEIR_CAPTAINS.road], flat);
    nearest = Math.min(nearest, between(f.bands[0], f.bands[1]));
    if (f.bands[0].aim !== undefined) thrown++;
    if (f.bands[0].aim !== undefined && f.bands[0].doing === 'walks') walked++;
  }
  expect(thrown).toBeGreaterThan(5);
  expect(walked).toBeGreaterThan(0);
  expect(nearest).toBeGreaterThan(FIGHT.gap.front);
});
test('eight on horses count as eight, and the page can say which arms come', () => {
  const list = theirBands({ who: 'road', men: 64 } as Parameters<typeof theirBands>[0]);
  expect(list.map(({ unit }) => unit).slice(0, 4)).toEqual([
    'roadman',
    'roadman',
    'roadslinger',
    'roadrider',
  ]);
  expect(list.reduce((sum, { men = 0 }) => sum + men, 0)).toBe(64);
  expect(list[3].men).toBe(RIDERS);
});

test('each band gets its arms from the shops, and a lot of horses is paid once', () => {
  // Old soldiers come only with a peace: see quarrel.test.ts.
  for (const unit of OUR_UNITS.filter((one) => one !== 'veteran')) {
    const { t } = warTown();
    add(t, 'horseyard', 28, 25);
    add(t, 'engineyard', 31, 25);
    t.rebuild();
    t.state.money = 2000;
    const band = formBand(t, unit)!;
    expect(band.men.length).toBe(sizeOf(unit));
    // The book of coins looks back one year.
    live(t, 11);
    const paid = (t.state.coins?.works ?? []).reduce((sum, n) => sum + n, 0);
    expect(paid).toBe(unit === 'rider' ? -LOTS.horses.coins : 0);
    live(t, 3);
    expect([unit, isReady(band)]).toEqual([unit, true]);
    expect(loadTown(saveTown(t)).town?.state).toEqual(t.state);
  }
});
test('a fight with all arms is the same with a save in each part of it', () => {
  const begin = () => {
    const t = readyTown(64);
    const book = warOf(t)!;
    for (const [i, unit] of (['archer', 'rider'] as const).entries()) {
      const band = book.bands[i];
      band.unit = unit;
      band.men = band.men.slice(0, UNITS[unit].rides ? RIDERS : BAND);
      band.drill = 2 * UNITS[unit].drill;
      band.arms = Object.fromEntries(UNITS[unit].pieces.map((piece) => [piece, band.men.length]));
    }
    untilFight(t);
    return t;
  };
  const one = begin();
  let other = begin();
  expect(fightOf(one)!.bands.some(({ casts }) => casts)).toBe(true);
  while (fightOf(other)) {
    run(other, 61);
    const { town } = loadTown(saveTown(other));
    expect(town!.state).toEqual(other.state);
    other = town!;
  }
  finishFight(one);
  expect(warOf(other)!.past).toEqual(warOf(one)!.past);
});
test('a surgeon at work halves the dead, and in quiet months he asks for nobody', () => {
  const day = (isThere: boolean) => {
    let [died, months] = [0, 0];
    for (let seed = 1; seed <= 12; seed++) {
      const t = readyTown(32);
      if (isThere) add(t, 'surgeon', 28, 25);
      t.rebuild();
      warOf(t)!.coming!.seed = seed * 7919;
      untilFight(t);
      expect(hasCare(t)).toBe(isThere);
      finishFight(t);
      died += warOf(t)!.stone.length;
      for (const { until } of warOf(t)!.hurt) months = Math.max(months, until - t.month());
    }
    return { died, months };
  };
  const [without, with1] = [day(false), day(true)];
  expect(with1.died).toBeLessThan(without.died);
  expect([without.months, with1.months]).toEqual([FALLEN.months, FALLEN.care.months]);
  const { t } = warTown();
  const b = add(t, 'surgeon', 28, 25);
  t.rebuild();
  live(t, 1);
  expect(jobsOf(t, b)).toBe(0);
});
