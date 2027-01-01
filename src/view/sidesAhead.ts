// A turn of the map shows all great works from another side at once, and to lay one takes as long as a few pictures. So the other sides
// of the finished works are laid before, piece by piece, each time a picture leaves room for it. One that still grows has a new
// picture after each part, so its other sides wait for the turn itself.
import { isGreat } from '../data/greatWorks';
import { isFinished } from '../sim/greatWorks';
import type { Town } from '../sim/town';
import { GREAT_LIMITS, readGreatName, tableOf } from './greatParts';
import { greatPixels, keepReady, stepGreats } from './greatPicture';
import { isFlat } from './plans';
import type { View } from './view';

/** The names of the other sides: first what one turn to the left or the right would show, for all works. */
export function otherSides(
  works: { name: string; isFinished: boolean }[],
  pixelsOf: (name: string) => number,
  most = GREAT_LIMITS.pixelsReady,
): string[] {
  const names = new Set<string>();
  let pixels = 0;
  for (const turn of [1, 3, 2])
    for (const { name, isFinished } of works) {
      const great = isFinished ? readGreatName(name) : undefined;
      if (!great) continue;
      const { sides } = tableOf(great.kind);
      const other = `${name.slice(0, -1)}${(great.side + turn) % sides}`;
      if (other === name || names.has(other)) continue;
      pixels += pixelsOf(other);
      if (pixels > most) return [...names];
      names.add(other);
    }
  return [...names];
}
let knownFor = '';
/** Call it when a picture was made quickly. */
export function prepareSides(v: View, t: Town) {
  if (knownFor !== v.buildingNews) {
    knownFor = v.buildingNews;
    const works = t.state.blds.flatMap((b) => {
      const name = isGreat(b.kind) && v.buildings.get(b.id)?.name;
      return name ? [{ name, isFinished: isFinished(b) }] : [];
    });
    keepReady(isFlat(v) ? [] : otherSides(works, greatPixels));
  }
  stepGreats(0, true);
}
