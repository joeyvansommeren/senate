// Who looks how. A home and a person always look the same: it follows from the place of a home and from the number of a
// person, and both are saved already. So nobody changes when a town is saved, opened or taken back.
import {
  HANDSOME_HOUSE,
  HOME_CLOTHS,
  HOME_SHAPES,
  HOME_TINTS,
  LOOKS,
  RESIDENTS,
  ROOF_MARKS,
} from '../data/cast';
import { tileHash } from '../data/hash';
import { chance } from './life';

// ---------- homes ----------
export interface HomeLook {
  /** Which of the pictures of its quality: the outline, the walls and the roof. */
  shape: number;
  tint: number;
  /** The colour of its awnings. */
  cloth: number;
  /** What lies on its roof: see ROOF_MARKS. */
  roof: number;
}
/** The looks of all places repeat after so many tiles, so far apart that nobody sees it. */
const FIELD = 48;
/** Other homes that may stand beside one here, and how much it matters: side by side, over a street, one further on. */
const NEIGHBOURS: { dx: number; dy: number; weight: number }[] = [];
for (let dy = -5; dy <= 5; dy++)
  for (let dx = -5; dx <= 5; dx++) {
    const far = Math.max(Math.abs(dx), Math.abs(dy));
    // Two homes never stand nearer than their own size.
    if (far >= 2) NEIGHBOURS.push({ dx, dy, weight: far === 2 ? 12 : 1 / (far - 2) });
  }

/** A number for each place of the field, so that places near each other have others. "alike" says how much two of them
 * look the same. */
function spread(many: number, seed: number, alike: (a: number, b: number) => number): Uint8Array {
  const field = new Uint8Array(FIELD * FIELD).fill(255);
  const wrap = (n: number) => (n + FIELD) % FIELD;
  // The second round mends the seam, where the field meets itself.
  for (let round = 0; round < 2; round++)
    for (let y = 0; y < FIELD; y++)
      for (let x = 0; x < FIELD; x++) {
        const cost = new Float32Array(many);
        for (const { dx, dy, weight } of NEIGHBOURS) {
          const other = field[wrap(y + dy) * FIELD + wrap(x + dx)];
          if (other === 255) continue;
          for (let n = 0; n < many; n++) cost[n] += weight * alike(n, other);
        }
        let best = 0;
        for (let n = 1; n < many; n++) {
          // Chance, but always the same, so that no pattern shows.
          const luck =
            (tileHash(x * 16 + n, y + seed) % 97) / 97 - (tileHash(x * 16 + best, y + seed) % 97) / 97;
          if (cost[n] + luck < cost[best]) best = n;
        }
        field[y * FIELD + x] = best;
      }
  return field;
}

const shapeOf = (n: number) => n % HOME_SHAPES;
const tintOf = (n: number) => Math.floor(n / HOME_SHAPES);
/** The same house beside itself is the worst. The same walls are bad, and the same light matters little. */
const ALIKE = { both: 9, shape: 3, tint: 0.6 };
const likeness = (a: number, b: number) =>
  a === b
    ? ALIKE.both
    : (shapeOf(a) === shapeOf(b) ? ALIKE.shape : 0) + (tintOf(a) === tintOf(b) ? ALIKE.tint : 0);

/** Two of the same mark make a pattern, and two plain roofs one long line. That is less bad: about half of them stay plain. */
const SAME_ROOF = { mark: 2, plain: 0.2 };
const sameRoof = (a: number, b: number) => (a !== b ? 0 : a ? SAME_ROOF.mark : SAME_ROOF.plain);

let fields: { houses: Uint8Array; cloths: Uint8Array; roofs: Uint8Array } | undefined;
/** The look of a home at this place. The cloth is chosen on its own, so that no wall has an awning that belongs to it. */
export function lookOfHome({ x, y }: { x: number; y: number }): HomeLook {
  fields ??= {
    houses: spread(HOME_SHAPES * HOME_TINTS.length, 1, likeness),
    cloths: spread(HOME_CLOTHS.length, 701, (a, b) => (a === b ? 2 : 0)),
    roofs: spread(ROOF_MARKS.length, 1301, (a, b) => sameRoof(ROOF_MARKS[a], ROOF_MARKS[b])),
  };
  const at = (y % FIELD) * FIELD + (x % FIELD);
  const house = fields.houses[at];
  return {
    shape: shapeOf(house),
    tint: tintOf(house),
    cloth: fields.cloths[at],
    roof: ROOF_MARKS[fields.roofs[at]],
  };
}

/** The light over a home. */
export const lightOf = ({ tint, cloth }: HomeLook, quality: number) =>
  quality === HANDSOME_HOUSE.quality && HANDSOME_HOUSE.ochreCloths.includes(cloth)
    ? HANDSOME_HOUSE.ochre
    : HOME_TINTS[tint];

// ---------- people ----------
/** The golden ratio: numbers that follow each other lie far apart. */
const STEP = 0.618034;
const spreadOver = (id: number, many: number) =>
  // Of two looks it would give some people the same one as the next.
  many === 2 ? id % 2 : Math.floor(((id * STEP) % 1) * many);
/** The number of a person or of a house gives a look, and those that come one after the other never wear the same. When he
 * takes up a load he keeps his number, and so his clothes: the lists in data/cast.ts have the same order. */
export function lookOf(role: string, id: number) {
  const looks = LOOKS[role.split('_')[0]];
  return looks ? looks[spreadOver(id, looks.length)] : role;
}

/** Somebody who lives in this home and goes out. One in three is of the family, and the others work there. */
const FAMILY_ONE_IN = 3;
export function memberOf(home: { q: number } | undefined, id: number) {
  if (home?.q !== HANDSOME_HOUSE.quality || id % FAMILY_ONE_IN) return lookOf('resident', id);
  return HANDSOME_HOUSE.people[Math.floor(id / FAMILY_ONE_IN) % HANDSOME_HOUSE.people.length];
}

/** A passer-by who is only a picture. */
export const someResident = (seed: number) => RESIDENTS[Math.floor(chance(seed, 37) * RESIDENTS.length)];
