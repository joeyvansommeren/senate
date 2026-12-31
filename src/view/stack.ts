// The Handsome house is a stack of parts: the ground floor, a floor for each one between, and the highest floor with its roof.
// So four heights need few pictures. With one floor it is one picture. See art/handsome.py.
import { HANDSOME_HOUSE } from '../data/cast';
import { heightOf } from './art';
import { heightOfHall } from './halls';

/** Pixels of one floor. */
const FLOOR = 20;
export interface StackPart {
  name: string;
  /** Pixels above the ground. */
  up: number;
  /** It takes the colour of the cloth of this home. */
  isCloth?: boolean;
}

/** Pixels between the picture of the highest floor, which is drawn as the second one, and its place in this house. */
const liftFor = (floors: number) => Math.max(0, floors - 2) * FLOOR;
export const liftOf = (name: string) => liftFor(Number(NAME.exec(name)?.[1] ?? 0));

const NAME = new RegExp(`^${HANDSOME_HOUSE.picture}_(\\d)_(\\d)_(\\d)$`);
/** The look-out of a watch post rises over the roofs, so it is a picture of its own: see watch() in art/town.py. */
const WATCH = /^(watch|watchfine)_1_0_(\d)$/;
/** What stands on the ground floor of this picture, from below to the top. "place" is the time of the year, from 0 to 12. */
export function partsAbove(name: string, place: number): StackPart[] {
  const [, post, turn] = WATCH.exec(name) ?? [];
  if (post) return [{ name: `${post}_top_1_0_${turn}`, up: 0 }];
  const [, floors, shape, side] = NAME.exec(name) ?? [];
  if (!floors) return [];
  const high = Number(floors);
  const part = (what: string, stage = 1) => `${HANDSOME_HOUSE.picture}${what}_${stage}_${shape}_${side}`;
  const cloth: StackPart = { name: part('_cloth', high > 1 ? 2 : 1), up: 0, isCloth: true };
  if (high === 1) return [cloth];
  const up = liftFor(high);
  const between = Array.from({ length: high - 2 }, (_, k) => ({ name: part('mid'), up: k * FLOOR }));
  return [cloth, ...between, { name: part('top'), up }, { name: part('_vine', vineStage(place)), up }];
}
/** The picture that stands on the ground. */
export const groundPart = (name: string) =>
  name.replace(new RegExp(`^${HANDSOME_HOUSE.picture}_[2-9]_`), `${HANDSOME_HOUSE.picture}foot_1_`);
export const highOf = (name: string) =>
  heightOfHall(name) ??
  Math.max(
    ...[{ name: groundPart(name), up: 0 }, ...partsAbove(name, 0)].map((p) => heightOf(p.name) + p.up),
  );

/** Bare, green, and gold with grapes. */
const VINE = { green: 3, gold: 8.4, bare: 10.9 };
export function vineStage(place: number) {
  if (place < VINE.green || place > VINE.bare) return 1;
  return place < VINE.gold ? 2 : 3;
}

// ---------- the roofs of the other homes ----------
/** One floor of these homes in pixels, see F in art/kit.py. */
const HOME_FLOOR = 19.6;
/** A roof with this mark, or nothing where its outline has no such roof. The picture is that of two floors. */
export function roofMark(name: string, mark: number): StackPart | undefined {
  const [, home, high, shape, side] = /^(home[123])s?_(\d)_(\d)_(\d)$/.exec(name) ?? [];
  if (!home || !mark) return undefined;
  const floors = Number(high);
  // A Comfortable home has a flat roof, or a court in the middle, where its other heights have none.
  if (home === 'home3' && ((shape === '1' && floors > 2) || (shape === '2' && floors < 2))) return undefined;
  return {
    name: `${home}_roof_1_${Number(shape) * 3 + mark - 1}_${side}`,
    up: Math.round((floors - 2) * HOME_FLOOR),
  };
}
