import { expect, test } from 'bun:test';
import { RIVER_MOUTH } from '../src/data/maps';
import creditor from '../src/data/scenarios/creditor.yaml';
import { readScenario } from '../src/data/scenarios/read';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import type { State } from '../src/sim/types';
import { during } from './switches';

test('a town without any field water records opens under either rule and writes exactly the same save', () => {
  const text = during({ fields: false }, () => saveTown(new Town(RIVER_MOUTH)));
  for (const water of [true, false])
    during({ water }, () => expect(saveTown(loadTown(text).town!)).toBe(text));
});

test('reject broken cuts, impossible ages, unknown orders and drainage on the wrong ground', () => {
  const text = saveTown(new Town(RIVER_MOUTH));
  const marsh = RIVER_MOUTH.terrain.indexOf(TERRAIN.marsh);
  const changes: ((s: State) => void)[] = [
    (s) => {
      s.freePlay!.irrigation!.ditches.push({ source: -1, tiles: [0, 1] });
    },
    (s) => {
      s.freePlay!.irrigation!.troughs.push(3);
    },
    (s) => Object.assign(s.freePlay!.irrigation!, { first: 'bath' }),
    (s) => {
      s.freePlay!.drained = { [marsh]: 13 };
    },
    (s) => {
      s.freePlay!.drained = { [marsh]: 1.5 };
    },
    (s) => {
      s.freePlay!.drained = { [s.roads.indexOf(1)]: 1 };
    },
    (s) => {
      s.blds[0].oldVegetables = 1;
    },
    (s) => {
      s.blds[0].greens = 0;
    },
    (s) => {
      s.flows.vegetables = { made: [1], used: [] };
    },
  ];
  during({ water: true }, () => {
    for (const change of changes) {
      const save = JSON.parse(text);
      save.state.tick = MONTH * 2;
      save.state.freePlay.irrigation = { ditches: [], troughs: [] };
      expect(loadTown(JSON.stringify(save)).town).not.toBeNull();
      change(save.state);
      expect(loadTown(JSON.stringify(save)).town).toBeNull();
    }
  });
});

test('vegetables stay out of public works, trade orders and scenario files', () => {
  const t = new Town(RIVER_MOUTH);
  for (const water of [false, true])
    during({ water }, () => {
      expect(t.setTrade('pisae', 'vegetables', { kind: 'none', loads: 0 })).not.toBe('');
      const text = saveTown(t);
      for (const alter of [
        (s: State) => {
          s.blds.find((b) => b.work)!.work!.got.vegetables = 100;
        },
        (s: State) => {
          s.freePlay!.trade.orders.pisae.vegetables = { kind: 'none', loads: 99 };
        },
        (s: State) => {
          s.freePlay!.trade.done.pisae.bought.vegetables = 1;
        },
      ]) {
        const save = JSON.parse(text);
        alter(save.state);
        expect(loadTown(JSON.stringify(save)).town).toBeNull();
      }
      const raw = structuredClone(creditor);
      raw.stock = { vegetables: 10 };
      raw.guide[0].tool = 'kitchenGarden';
      const issues = readScenario(raw).problems.join(' ');
      expect(issues).toContain('vegetables');
      expect(issues).toContain('kitchenGarden');
    });
});
