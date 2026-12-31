// What you see of a fire: every picture is there, the flames follow the rules, and a family always has a place for its tent.
import { expect, test } from 'bun:test';
import sprites from '../art/out/sprites.json';
import { BUILDINGS } from '../src/data/buildings';
import { canBurn } from '../src/data/fire';
import { MAX_FLOORS } from '../src/data/homes';
import { MONTH } from '../src/data/year';
import { neighbours, tileAt, tilesOf } from '../src/sim/ground';
import type { Bld, Kind } from '../src/sim/types';
import { flamesOn } from '../src/view/fire';
import { PRESS_NAMES } from '../src/view/presses';
import { ageing, ruinName, tentsOf } from '../src/view/ruins';
import { hasPeople, stateOf } from '../src/view/states';
import { finishSites, put, settlers, valley } from './small-valley';

const SIDES = [0, 1, 2, 3];
const kinds = Object.keys(BUILDINGS) as Kind[];
/** A kiln stands in the open, so only its smoke shows. */
const NO_ROOF: Kind[] = ['kiln'];
const NAMES: Partial<Record<Kind, string>> = { pigs: 'pighut', sheep: 'fold', ...PRESS_NAMES };

test('flames, ruin, ash and weeds are drawn for all that can burn, from four sides', () => {
  const missing: string[] = [];
  const need = (name: string) => name in sprites || missing.push(name);
  for (const kind of kinds.filter((one) => canBurn(one))) {
    const names =
      kind === 'plot'
        ? MAX_FLOORS.flatMap((most, q) =>
            Array.from({ length: most * 3 }, (_, i) => `home${q}_${1 + Math.floor(i / 3)}_${i % 3}`),
          )
        : [`${NAMES[kind] ?? kind}_1_0`];
    for (const side of SIDES) {
      for (const name of names) {
        const picture = flamesOn(`${name}_${side}`);
        if (NO_ROOF.includes(kind)) expect(picture).toBeUndefined();
        else if (!picture) missing.push(`flames on ${name}_${side}`);
        else for (const n of [0, 1, 2]) need(picture(n));
      }
      const ruin = ruinName(kind);
      for (const name of [`${ruin}_1_0_${side}`, `${ruin}_1_0_${side}_s`, `${ruin}_weeds_1_0_${side}`])
        need(name);
    }
    need(`ash${BUILDINGS[kind].size}_1_0_0`);
  }
  expect(missing).toEqual([]);
});

test('a settled home burns like any other, and a shut shop too', () => {
  expect(flamesOn('home2s_3_1_2')!(4)).toBe('home2_burns_3_4_2');
  expect(flamesOn('food_2_1_3')!(0)).toBe('food_burns_1_0_3');
  expect(flamesOn('site2_1_0_0')).toBeUndefined();
});

test('only flames empty a building: a smell and a thread of smoke change nothing inside', () => {
  const t = valley('freePlay');
  const [home] = settlers(t, 1);
  const store = put(t, 'store', 8, 21);
  finishSites(t);
  t.state.tick = 30 * MONTH;
  store.staffed = true;
  const free = t.state.freePlay!;
  for (const b of [home, store] as Bld[]) {
    const calm = stateOf(t, b);
    expect(calm).not.toBe('burns');
    b.heat = 100;
    // Three months of warning for a Roman town.
    for (const [age, state] of [
      [0, calm],
      [2, calm],
      [3, 'burns'],
    ] as const) {
      free.fire = { month: t.month() - age, id: b.id };
      expect(stateOf(t, b)).toBe(state);
    }
    expect(hasPeople('burns')).toBe(false);
    // The watch came by.
    free.fire = { month: t.month() };
    expect(stateOf(t, b)).toBe(calm);
  }
});

test('the ash goes with the months, and grass comes after a year', () => {
  expect(ageing(0)).toEqual({ ash: 1, weeds: 0 });
  expect(ageing(5)).toEqual({ ash: 0.5, weeds: 0 });
  expect(ageing(12)).toEqual({ ash: 0, weeds: 0 });
  expect(ageing(24)).toEqual({ ash: 0, weeds: 1 });
});

test('tents stand on free ground beside the ruin, else in its own yard, and never on a street or on each other', () => {
  const t = valley('freePlay');
  t.pave(Array.from({ length: 12 }, (_, i) => tileAt(t, 4 + i, 24)));
  const home = t.place('plot', 8, 22)!;
  const own = new Set(tilesOf(t, home));
  const tileOf = ({ x, y }: { x: number; y: number }) => tileAt(t, Math.floor(x), Math.floor(y));
  const count = (floors: number) => tentsOf(t, { ...home, floors }, 0, new Set()).length;
  expect([count(0), count(1), count(2), count(3), count(4)]).toEqual([0, 1, 1, 2, 2]);
  const beside = tentsOf(t, { ...home, floors: 4 }, 0, new Set()).map(tileOf);
  expect(new Set(beside).size).toBe(2);
  for (const tile of beside) expect(own.has(tile) || t.state.roads[tile] || t.buildingAt[tile]).toBeFalsy();
  // A wall-to-wall street: no tile around it is free.
  for (const tile of [...own].flatMap((one) => neighbours(t, one))) t.buildingAt[tile] ||= home.id;
  for (const front of SIDES) {
    const inside = tentsOf(t, { ...home, floors: 4 }, front, new Set());
    expect(new Set(inside.map(tileOf)).size).toBe(2);
    for (const tent of inside) expect(own.has(tileOf(tent))).toBe(true);
  }
});
