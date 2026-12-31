// Animals of a herd make room for the person who looks after them, and a little for each other, so that each one keeps an
// outline of its own. They step aside slowly, also when somebody comes on the screen or two of them pass each other.
import { chance } from './life';

export interface Standing {
  x: number;
  y: number;
}
/** Tiles that stay free round a person, and between the middles of two animals. */
const ROOM = { person: 0.62, animal: 0.44 };
/** Nobody steps further aside than this. */
const MOST = 0.4;

/** From one to the other, as a direction and a distance. Who stands in the same place goes his own way. */
function away(from: Standing, to: Standing, seed: number): [x: number, y: number, far: number] {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const far = Math.hypot(dx, dy);
  if (far > 1e-3) return [dx / far, dy / far, far];
  const angle = chance(seed, 17) * Math.PI * 2;
  return [Math.cos(angle), Math.sin(angle), 0];
}

/** How far each animal has stepped aside, by its key. */
export type Aside = Map<string, Standing>;
/** Tiles in a second. Slower than the slowest walk, so that nobody seems to go backwards. */
const PACE = 0.3;
/** One step from where it is aside now to where it wants to be. "passed" is in milliseconds. */
export function stepTowards(now: Standing | undefined, wanted: Standing, passed: number): Standing {
  if (!now) return wanted;
  const [dx, dy] = [wanted.x - now.x, wanted.y - now.y];
  const far = Math.hypot(dx, dy);
  const part = far ? Math.min(1, (PACE * passed) / 1000 / far) : 1;
  return { x: now.x + dx * part, y: now.y + dy * part };
}

/** Where the animals stand when each has room. */
export function stepAside(animals: Standing[], people: Standing[]): Standing[] {
  return animals.map((one, i) => {
    let [x, y] = [0, 0];
    animals.forEach((other, k) => {
      if (k === i || Math.abs(other.x - one.x) > ROOM.animal || Math.abs(other.y - one.y) > ROOM.animal)
        return;
      // Of two in the same place, each goes the other way.
      const [dx, dy, far] =
        i < k ? away(other, one, i) : away(one, other, k).map((n, at) => (at < 2 ? -n : n));
      const push = Math.max(0, ROOM.animal - far) / 2;
      x += dx * push;
      y += dy * push;
    });
    for (const person of people) {
      const [dx, dy, far] = away(person, { x: one.x + x, y: one.y + y }, i);
      const push = Math.max(0, ROOM.person - far);
      x += dx * push;
      y += dy * push;
    }
    const far = Math.hypot(x, y);
    const part = far > MOST ? MOST / far : 1;
    return { x: one.x + x * part, y: one.y + y * part };
  });
}
