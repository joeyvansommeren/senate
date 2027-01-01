// A town in which the amphitheatre can grow into the Colosseum, or the circus into the great one.
import { sizeOf, spanOf } from '../src/data/footprint';
import { GIANTS, GREAT, type Great } from '../src/data/greatWorks';
import { FREE_MAPS } from '../src/data/maps';
import { giantProblem, giantSpot } from '../src/sim/giants';
import { gapTo, placeProblem, tilesIn, xyOf } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import type { Bld } from '../src/sim/types';
import { build, greatTown } from './great-town';

/** A town of two thousand, with a finished small work that has room round it, a camp, and all goods in the store. */
export function giantTown(kind: 'amphitheatre' | 'circus' = 'amphitheatre', skips = 0) {
  const SMALL = GREAT[kind].stages.length;
  const [wide, deep] = spanOf(sizeOf({ kind: GIANTS[kind] }));
  const map = FREE_MAPS.find(({ key }) => key === (kind === 'circus' ? 'comum' : 'arretium-open'))!;
  const all = greatTown({ map, homes: 70 });
  const { t, near } = all;
  t.state.freePlay!.rank = 4;
  const { size } = t.map;
  // First the camp: its street must not run over the ground of the giant. The long track lies far outside, and its camp comes after it.
  const camp = kind === 'circus' ? undefined : build(t, 'camp', near);
  const free: [number, number][] = [];
  for (let y = 3; y < size - deep; y++)
    for (let x = 3; x < size - wide; x++)
      if (!placeProblem(t, kind, x, y) && !giantProblem(t, { kind: kind, x, y })) free.push([x, y]);
  free.sort(
    (a, b) => Math.hypot(a[0] - near[0], a[1] - near[1]) - Math.hypot(b[0] - near[0], b[1] - near[1]),
  );
  // The nearest place, or another one.
  for (const [x, y] of [...free.slice(skips % free.length), ...free]) {
    const spot = giantSpot({ kind: kind, x, y });
    // A street to the edge of the large one, and one on to the small one.
    const away = ([a, c]: [number, number]) => Math.hypot(a - x, c - y);
    const edge = gapTo(t, new Set(tilesIn(t, spot.x, spot.y, sizeOf(spot))));
    if (!edge || (!camp && edge.length < 8) || (camp && Math.hypot(camp.x - x, camp.y - y) > 20)) continue;
    if (edge.length) t.pave(edge);
    // Beside the new street, a few tiles before its end.
    const end = edge.map((tile) => xyOf(t, tile)).sort((a, c) => away(c) - away(a));
    if (!camp) build(t, 'camp', end[Math.floor(end.length / 2)]);
    const b = t.place(kind, x, y);
    if (!b) continue;
    const gap = gapTo(t, new Set(tilesIn(t, x, y, sizeOf({ kind }))));
    if (gap?.length) t.pave(gap);
    Object.assign(b.work!, {
      done: SMALL,
      ready: 0,
      ...(kind === 'amphitheatre' && { answer: 'children' }),
    });
    t.state.money = 60000;
    t.rebuild(true);
    if (!loadTown(saveTown(t)).town) throw new Error(`the prepared ${kind} does not open`);
    return { ...all, b };
  }
  throw new Error('no ground for a giant');
}
/** The same with the giant finished, in one go. */
export function wholeGiant(kind: 'amphitheatre' | 'circus' = 'amphitheatre', answer = 0) {
  const all = giantTown(kind);
  const { t } = all;
  const b: Bld = all.b;
  t.grow(b.id);
  const work = b.work!;
  delete work.small;
  const { stages } = GREAT[b.kind as Great];
  const quarters = stages.flatMap(({ many, asks }) => (many ? [asks![answer]] : []));
  Object.assign(work, {
    done: stages.length,
    running: false,
    ticksLeft: 0,
    got: {},
    quarters,
  });
  delete work.bill;
  // Nobody is called any more.
  delete work.master;
  t.state.walkers = t.state.walkers.filter(({ job }) => job !== 'master');
  t.rebuild(true);
  if (!loadTown(saveTown(t)).town) throw new Error(`the prepared ${b.kind} does not open`);
  return all;
}
