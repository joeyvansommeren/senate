// The small things before a door: a trestle where the work is stopped, tools that nobody uses, washing, pots on the
// street of the potters, a wreath for a child. They are a part of the picture of the building.
import { BUILDINGS } from '../data/buildings';
import { type DoorSign, SIGNS_AT_DOOR } from '../data/cast';
import { SETTLE_MONTHS } from '../data/homes';
import { today } from '../sim/calendar';
import type { Town } from '../sim/town';
import type { Bld, Kind } from '../sim/types';
import type { BuildingPicture } from './buildings';
import { TILE_X, TILE_Y, turned } from './camera';
import type { Post } from './day';
import { type FamilyEvent, familyEvent } from './family';
import { chance } from './life';
import type { State } from './states';
import type { View } from './view';

export interface Prop {
  /** The name of the picture without its side. */
  name: string;
  /** From the middle of the building, as in day.ts. */
  at: Post;
  /** Quarter turns against the building. */
  turn: number;
  /** Pixels above the ground. */
  up?: number;
}
const prop = (sign: DoorSign, at: Post, seed = 0, turn = 0): Prop => {
  const names = SIGNS_AT_DOOR[sign];
  return { name: names[seed % names.length], at, turn };
};

/** Its picture and its place on a building that looks to this side. From behind the building hides it. */
export function propFrom({ name, at, turn, up = 0 }: Prop, side: number) {
  const [a, c] = turned(at[0], -at[1], 0, side);
  if (a + c < 0) return undefined;
  return {
    // Small plants look the same from everywhere.
    name: `${name}_${name.startsWith('deco') ? 0 : (side + turn) % 4}`,
    x: Math.round((a - c) * TILE_X),
    y: Math.round((a + c) * TILE_Y),
    up,
  };
}

// ---------- workplaces ----------
/** These have a site around them, and need no other sign. */
const WITHOUT: Kind[] = ['conduit', 'temple', 'plot'];
export function propsOfWork(b: Bld, state: State): Prop[] {
  if (WITHOUT.includes(b.kind) || !BUILDINGS[b.kind].jobs) return [];
  const front = -BUILDINGS[b.kind].size / 2;
  // At a kiln a cloth lies over the wheel.
  if (state === 'paused') return b.kind === 'kiln' ? [] : [prop('trestle', [0.05, front - 0.04], b.id)];
  if (state === 'nobody') return [prop('tools', [-0.2, front + 0.02])];
  if (state === 'cutOff')
    return [
      prop('tools', [-0.2, front + 0.02]),
      prop('grass', [0.25, front], 0),
      prop('grass', [-0.05, front - 0.08], 1),
    ];
  return [];
}

// ---------- homes ----------
/** The middle of the threshold, by quality and shape: see art/homes.py. */
const DOORS: Post[][] = [
  [
    [-0.1, -0.54],
    [0.08, -0.55],
    [-0.12, -0.6],
  ],
  [
    [-0.36, -0.72],
    [0, -0.72],
    [-0.39, -0.72],
  ],
  [
    [0, -0.78],
    [0, -0.78],
    [0, -0.78],
  ],
  [
    [0, -0.93],
    [0, -0.93],
    [0, -0.93],
  ],
  // The second Handsome house has a gate, and behind it a small court.
  [
    [0.28, -0.88],
    [0.35, -0.82],
    [0.03, -0.88],
  ],
];
/** The threshold of the home in this picture. */
export const doorOf = (b: Bld, { name }: BuildingPicture): Post =>
  DOORS[b.q][Number(name.split('_')[2])] ?? [0, -0.8];
/** From the door to the free piece of wall beside it. The shop of a Decent home is on the other side. */
const BESIDE: Post[][] = [
  [
    [0.32, -0.1],
    [0.32, -0.1],
    [0.32, -0.1],
  ],
  [
    [0.34, -0.12],
    [0.36, -0.12],
    [0.34, -0.12],
  ],
  [
    [0.36, -0.1],
    [-0.36, -0.1],
    [0.36, -0.1],
  ],
  [
    [0.86, 0],
    [-0.86, 0],
    [0.86, 0],
  ],
  [
    [0.4, 0],
    [0.34, -0.08],
    [0.47, 0],
  ],
];
/** A line for the washing. With one floor it hangs over the yard at the side, and with more along the wall there, under the
 * windows of the first floor. */
const YARD_LINES: { at: Post; turn: number }[] = [
  { at: [0.66, -0.12], turn: 1 },
  { at: [-0.66, -0.12], turn: 3 },
  { at: [0.6, -0.1], turn: 1 },
];
const WALL_LINES: Record<number, { at: Post; turn: number }[]> = {
  1: [
    { at: [0.43, -0.2], turn: 1 },
    { at: [-0.43, -0.2], turn: 3 },
    { at: [0.33, -0.14], turn: 1 },
  ],
  2: [
    { at: [0.86, -0.24], turn: 1 },
    { at: [-0.86, -0.24], turn: 3 },
    { at: [0.86, -0.24], turn: 1 },
  ],
  4: [
    { at: [0.88, -0.1], turn: 1 },
    { at: [0.88, 0.32], turn: 1 },
    { at: [0.78, 0.1], turn: 1 },
  ],
};
/** Pixels from the ground to the first floor: see F in art/kit.py. */
const FLOOR = 20;
function lineOf(home: Bld, shape: number) {
  const wall = WALL_LINES[home.q]?.[shape];
  if (wall && home.floors > 1) return { ...wall, up: FLOOR };
  // Under the vine of a settled Plain home there is no place for a line.
  return home.q === 1 && home.calm < SETTLE_MONTHS ? { ...YARD_LINES[shape], up: 0 } : undefined;
}

/** What stands on a street follows from what lies near it. It gives nothing: it is only a picture. */
const CHARACTERS: Partial<Record<Kind, DoorSign>> = {
  kiln: 'pots',
  family: 'pots',
  fountain: 'jars',
  farm: 'sheaves',
  beans: 'sheaves',
  temple: 'flowers',
  venus: 'flowers',
  food: 'basket',
  goods: 'basket',
};
const NEAR = 8;
/** One shop is no market. */
const SHOPS = 2;
export function characterOf(home: Bld, blds: Bld[]): DoorSign | undefined {
  const near = blds.flatMap((b) => {
    const sign = b.site ? undefined : CHARACTERS[b.kind];
    const far = Math.max(Math.abs(b.x - home.x), Math.abs(b.y - home.y));
    return sign && far <= NEAR ? [{ sign, far }] : [];
  });
  const isMarket = near.filter(({ sign }) => sign === 'basket').length >= SHOPS;
  return near
    .filter(({ sign }) => sign !== 'basket' || isMarket)
    .reduce<(typeof near)[number] | undefined>((a, b) => (a && a.far <= b.far ? a : b), undefined)?.sign;
}

/** The character of each home, as long as the layout is the same. */
export interface Streets {
  revision: number;
  /** The buildings that give a street its character. */
  givers: Bld[];
  signs: Map<number, DoorSign | undefined>;
}
export const newStreets = (): Streets => ({ revision: -1, givers: [], signs: new Map() });
function streetOf(v: View, t: Town, home: Bld) {
  if (v.townLife.streets.revision !== t.revision)
    v.townLife.streets = {
      revision: t.revision,
      // Each home looks at all of them, and most buildings of a large town are homes.
      givers: t.state.blds.filter((b) => CHARACTERS[b.kind]),
      signs: new Map(),
    };
  const { givers, signs } = v.townLife.streets;
  if (!signs.has(home.id)) signs.set(home.id, characterOf(home, givers));
  return signs.get(home.id);
}

const WINTER = [12, 1, 2];
const isDryWeather = (month: number) => month > 2 && month < 11;
export function propsOfHome(
  v: View,
  t: Town,
  home: Bld,
  shape: number,
  event: FamilyEvent | undefined = familyEvent(v, t, home),
): Prop[] {
  if (!home.live || home.site || home.change) return [];
  const { month } = today(t);
  const luck = chance(home.id, 41);
  const props: Prop[] = [];
  const door = DOORS[home.q][shape];
  if (event) props.push(prop(event, door));
  const street = streetOf(v, t, home);
  const line = lineOf(home, shape);
  // In other months another part of them washes.
  const washes = chance(home.id, 43) < (street === 'jars' ? 0.55 : 0.3) && (home.id + month) % 3 > 0;
  if (line && washes && isDryWeather(month))
    props.push({ ...prop('washing', line.at, home.id, line.turn), up: line.up });
  // The cypress has the place beside the door for itself.
  if (event !== 'mourning') {
    const [dx, dy] = BESIDE[home.q][shape];
    const at: Post = [door[0] + dx, door[1] + dy];
    if (WINTER.includes(month) && luck > 0.7) props.push(prop('firewood', at));
    else if (street && luck < 0.4) props.push(prop(street, at));
    else if (month > 3 && month < 9 && luck > 0.8) props.push(prop('flowers', at));
  }
  return props;
}
