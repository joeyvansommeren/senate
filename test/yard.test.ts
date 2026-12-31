// The builders' yard does nothing since homes ask for bread and not for builders. Nobody can buy one, and who has one is told so
// and gets all the coins back.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { NEEDS, NEEDS_WITH_BEAUTY, NEEDS_WITH_MEALS, WITH_HANDSOME } from '../src/data/homes';
import { FREE_MAPS, VALLEY } from '../src/data/maps';
import { REFUND } from '../src/data/rules';
import { frameBlock } from '../src/sim/blockFrame';
import { tileAt, xyOf } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { spotFor } from '../src/sim/spots';
import { isUnneeded, trouble } from '../src/sim/staff';
import { tools } from '../src/sim/story';
import { Town } from '../src/sim/town';
import { ask } from '../src/ui/ask';
import { lossOf } from '../src/ui/losses';

/** A town from before, with a yard beside its street. */
function oldTown() {
  const t = new Town(VALLEY, 'freePlay');
  const dir = VALLEY.start[1] - VALLEY.start[0];
  t.pave(Array.from({ length: 16 }, (_, i) => VALLEY.gate + dir * i));
  t.state.freePlay!.card = -1;
  const yard = t.place('yard', ...xyOf(t, spotFor(t, 'yard', VALLEY.gate + dir * 6)!.tile))!;
  yard.site = 0;
  t.rebuild();
  return { t, yard };
}

test('no home of any kind asks for builders, and no map of free play offers a yard', () => {
  for (const list of [NEEDS, NEEDS_WITH_MEALS, NEEDS_WITH_BEAUTY, ...WITH_HANDSOME.values()])
    expect(list.flat()).not.toContain('repair');
  for (const map of FREE_MAPS) expect(tools(new Town(map, 'freePlay'))).not.toContain('yard');
  // The test maps play by the first rules, and keep it.
  expect(isUnneeded(new Town(VALLEY, 'freePlay'), 'watch')).toBe(false);
});

test('a town that has one keeps it, asks nothing for it, and gets every coin back', () => {
  const { t, yard } = oldTown();
  // The rules still say what it lacks, so its builders walk as they did. The panels ask for nothing.
  expect(trouble(t, yard)).not.toBe('');
  expect(ask.waiting(t, yard)).toBe('');
  const { town } = loadTown(saveTown(t));
  expect(town!.bld(yard.id)?.kind).toBe('yard');
  const money = t.state.money;
  t.remove(tileAt(t, yard.x, yard.y));
  expect(t.state.money).toBe(money + BUILDINGS.yard.cost);
  t.undo();
  expect(t.state.money).toBe(money);
  // Everything else gives back a half, as before.
  const watch = t.place('watch', ...xyOf(t, spotFor(t, 'watch', VALLEY.gate)!.tile))!;
  const now = t.state.money;
  t.remove(tileAt(t, watch.x, watch.y));
  expect(t.state.money).toBe(now + Math.floor(BUILDINGS.watch.cost * REFUND));
});

test('a copy of a block leaves it out and says why, and nobody misses it when it goes', () => {
  const { t, yard } = oldTown();
  const [from, to] = [tileAt(t, yard.x, yard.y), tileAt(t, yard.x + 1, yard.y + 1)];
  const block = frameBlock(t, from, to)!;
  expect(block.buildings).toEqual([]);
  expect(block.skipped.map(({ why }) => why)).toContain('No home asks for it');
  expect(lossOf(t, from)?.services).toEqual([]);
});
