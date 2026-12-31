// The small things before a door have pictures only for the sides from which somebody can see them: see UNSEEN in art/pack.py.
import { expect, test } from 'bun:test';
import table from '../art/out/sprites.json';
import { BUILDINGS } from '../src/data/buildings';
import { HOME_SHAPES } from '../src/data/cast';
import { MAX_FLOORS, SETTLE_MONTHS } from '../src/data/homes';
import { VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import { newStreets, type Prop, propFrom, propsOfHome, propsOfWork } from '../src/view/doors';
import type { View } from '../src/view/view';

const names = new Set(Object.keys(table));
/** Its shade too, but not where it hangs on the wall. */
const seenOf = (props: Prop[]) =>
  props.flatMap((one) =>
    [0, 1, 2, 3].flatMap((side) => {
      const seen = propFrom(one, side);
      if (!seen) return [];
      return seen.up ? [seen.name] : [seen.name, `${seen.name}_s`];
    }),
  );
const lostOf = (all: string[]) => [...new Set(all)].filter((name) => !names.has(name));

test('each sign at a workplace has its picture, from each side that shows it', () => {
  const kinds = (Object.keys(BUILDINGS) as Kind[]).filter((kind) => BUILDINGS[kind].jobs);
  const all = kinds.flatMap((kind) =>
    (['paused', 'nobody', 'cutOff'] as const).flatMap((state) =>
      [0, 1, 2].flatMap((id) => seenOf(propsOfWork({ kind, id } as Bld, state))),
    ),
  );
  expect(new Set(all).size).toBeGreaterThan(10);
  expect(lostOf(all)).toEqual([]);
});

test('each thing before the door of a home has its picture, in all months and at all homes', () => {
  const t = new Town(VALLEY, 'freePlay');
  const all: string[] = [];
  for (let month = 0; month < 12; month++) {
    t.state.tick = month * MONTH;
    for (const near of ['kiln', 'fountain', 'farm', 'temple', 'food'] as Kind[]) {
      t.state.blds = [0, 1].map((id) => ({ kind: near, id, x: 20, y: 20 + id }) as Bld);
      t.revision++;
      const v = { townLife: { streets: newStreets() } } as unknown as View;
      for (let q = 0; q < MAX_FLOORS.length; q++)
        for (let shape = 0; shape < HOME_SHAPES; shape++)
          for (let id = 2; id < 40; id++) {
            const floors = 1 + (id % 2);
            const calm = id % 3 ? 0 : SETTLE_MONTHS;
            const home = { kind: 'plot', live: true, id, q, floors, calm, x: 22, y: 20 } as unknown as Bld;
            for (const event of ['birth', 'wedding', 'mourning'] as const)
              all.push(...seenOf(propsOfHome(v, t, home, shape, event)));
          }
    }
  }
  // 3 things on a door, 6 beside it and 3 lines with washing, from two sides each.
  const pictures = new Set(all.filter((name) => !name.endsWith('_s')));
  expect(pictures.size).toBe(24);
  expect(lostOf(all)).toEqual([]);
});
