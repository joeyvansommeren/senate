import { expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { guide } from '../src/sim/story';
import { Town } from '../src/sim/town';
import { varied } from './players/starts';

test('a full street still names the building as the rank task changes', () => {
  const town = varied(new Town({ ...VALLEY, terrain: VALLEY.terrain.slice() }, 'freePlay'), 2);
  town.state.money = 9000;
  town.pave(Array.from({ length: 15 }, (_, i) => 24 * town.map.size + 3 + i));
  for (const x of [10, 12, 14])
    Object.assign(town.place('plot', x, 25)!, { live: true, site: 0, floors: 1, q: 1 });
  town.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 3;
  town.state.freePlay!.seen.push('step-decent');
  town.map.terrain.fill(TERRAIN.mountain);
  town.rebuild();
  for (const act of ['fountain', 'shrine']) {
    town.state.freePlay!.corner = { act, month: 0 };
    const task = guide(town)!;
    expect(task.task).toContain(act);
    expect(task.task).toContain('Missing');
    expect(task.task.split(/\s+/).length).toBeLessThanOrEqual(12);
    expect(task.tool).toBeUndefined();
  }
});
