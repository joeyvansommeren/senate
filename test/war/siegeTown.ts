// A town with a ring of wall, for the tests of a siege.
import type { Town } from '../../src/sim/town';
import type { Raid } from '../../src/sim/types';
import { warOf } from '../../src/sim/war/book';
import { raidOf, sendRaid } from '../../src/sim/war/raids';
import { buildWalls, planTower, wallAt, wallsOf } from '../../src/sim/war/walls';
import { leaveTheRoad, planRing, toHold } from './ring';
import { readyTown } from './war-town';

/** A town with a ring of wall and two towers, and soldiers on their way. */
export function ringTown(men: number, brings: Raid['brings']): Town {
  const t = readyTown(men);
  delete warOf(t)!.coming;
  warOf(t)!.setting = 'wars';
  t.state.money = 20_000;
  leaveTheRoad(t);
  buildWalls(t, planRing(t, toHold(t), 0)!);
  const gate = wallsOf(t).find(({ kind }) => kind === 'gate')!.tiles[1];
  const [gx, gy] = [gate % t.map.size, Math.floor(gate / t.map.size)];
  for (const dy of [-5, 4]) {
    const plan = planTower(t, gx, gy + dy);
    if (!plan.why && plan.parts[0].tiles.some((tile) => wallAt(t, tile))) buildWalls(t, plan);
  }
  for (const w of wallsOf(t)) w.ticksLeft = 0;
  t.rebuild(true);
  sendRaid(t, 1, men, 'unpaid');
  raidOf(t)!.brings = brings;
  return t;
}
