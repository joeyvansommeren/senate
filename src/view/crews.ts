// People at work beside a building or on a field. They are only a picture: the rules know hands as numbers. Who stands
// where is in posts.ts, when they come and go in shift.ts, and where somebody is at a moment in day.ts.

import { BUILDINGS } from '../data/buildings';
import { sidesOf } from '../data/footprint';
import { GOLD } from '../data/gold';
import { BRONZE_SEATS, type Great, isGreat, TEMPLE_SEATS } from '../data/greatWorks';
import { isPostKind } from '../data/posts';
import { BUILDABLE, TERRAIN } from '../data/terrain';
import { pieceAt } from '../sim/beautyLayout';
import { today } from '../sim/calendar';
import { crossingAt } from '../sim/crossingLine';
import { cutAt, dug } from '../sim/ditchLine';
import { isHarvest } from '../sim/farms';
import { fieldAt } from '../sim/fieldLand';
import { restOf } from '../sim/greatWorks';
import { inside, tileAt } from '../sim/ground';
import type { Town } from '../sim/town';
import type { Bld, Kind } from '../sim/types';
import { isAtWork } from '../sim/works';
import { hasArt } from './art';
import type { BuildingPicture } from './buildings';
import { floorOf, groundAt, turned } from './camera';
import { type Moment, type Post, type Stop, whereIs } from './day';
import { cartsAt, GREAT_LIMITS, helpersAt, menAt, partNow } from './greatParts';
import { isQuayWatching } from './harbour';
import { surfaceAt } from './height';
import { chance, place } from './life';
import { someResident } from './looks';
import type { GreatPart, Man } from './partsTable';
import { landingKind } from './pictures';
import { portFloorAt, postCrew } from './port';
import { beatOfPose, type Pose } from './poses';
import {
  BEAN_PICKERS,
  BUYERS,
  CREWS,
  type Crew,
  chooseCrew,
  FARMER,
  harvesters,
  IDLE,
  IMPROVERS,
  idlePost,
  LANDINGS,
  QUAY,
  secondCrew,
  secondCrewSize,
  siteCrew,
  sweeper,
  WASHERS,
  type Worker,
  workCrew,
  YARD_KEEPER,
} from './posts';
import { crewSize, goesEarly, hasHelper, PARTS, shiftAt, shiftStarts } from './shift';
import { siteWorkOf } from './siteWork';
import type { State } from './states';
import type { View } from './view';
import { clockOf, isHushed, isVisited, looksAtHer } from './visit';
import { shoreCrew, showsFront, slipCrew } from './waterCrew';

/** Where each workplace is in its shift. It stays as long as the layout. */
export interface Shifts {
  revision: number;
  starts: Map<number, number>;
}
export const newShifts = (): Shifts => ({ revision: -1, starts: new Map() });

/** Somebody who shows now. */
interface Person {
  key: string;
  who: string;
  stops: Stop[];
  time: number;
}

// ---------- who is there ----------
/** Work without shifts goes on all the time, and each one has a time of his own. */
const always = (b: Bld, workers: Worker[], clock: number): Person[] =>
  workers.map((worker, i) => ({
    key: `${i}`,
    who: worker.who,
    stops: [{ from: 0, ...worker }],
    time: clock + (b.id * 8 + i) * 3571,
  }));

/** Milliseconds from one of them to the next one, so that a crew never moves in step. */
const AFTER = 2600;
/** The end of the street that people of this building come from. */
const streetAt = (kind: Kind, x: number): Post => [x, -BUILDINGS[kind].size / 2 - 0.42];

/** The day of one of the crew. The first one is always there, and works on while the others rest. */
function dayOf(kind: Kind, worker: Worker, i: number, isEarly: boolean): Stop[] {
  const post = { ...worker };
  if (!i)
    return [
      { from: 0, ...post },
      { from: PARTS.worksOn, at: worker.at, does: worker.does, looks: worker.looks },
    ];
  const street = streetAt(kind, worker.at[0]);
  const rest = idlePost(kind, i - 1);
  const comes = i * AFTER;
  const goes = isEarly ? PARTS.rests : PARTS.worksOn - AFTER;
  return [
    { from: comes, at: street, looks: 2 },
    { from: comes + 400, ...post },
    { from: PARTS.works + i * 500, ...rest },
    ...(isEarly ? [] : [{ from: PARTS.rests + i * 700, ...post }]),
    { from: goes + i * 900, at: street, looks: 0, isLast: true },
  ];
}

/** Comes for the work before the rest. */
const helperDay = (kind: Kind, helper: Worker): Stop[] => [
  { from: PARTS.opens + 4000, at: streetAt(kind, helper.at[0]), looks: 2 },
  { from: PARTS.opens + 4400, ...helper },
  { from: PARTS.works - 6000, at: streetAt(kind, helper.at[0]), looks: 0, isLast: true },
];
const sweeperDay = (b: Bld): Stop[] => {
  const { kind } = b;
  const worker = sweeper(b);
  return [
    { from: PARTS.worksOn - 8000, at: streetAt(kind, worker.at[0]), looks: 2 },
    { from: PARTS.worksOn - 7600, ...worker },
    { from: PARTS.ends - 3000, at: streetAt(kind, worker.at[0]), looks: 0, isLast: true },
  ];
};

function shiftCrew(b: Bld, crew: Crew, clock: number, start: number): Person[] {
  const shift = shiftAt(clock, start);
  const { time } = shift;
  const { people, helper, isInside, isSwept, atLeast = 1 } = crew;
  const count = Math.min(people.length, Math.max(atLeast, crewSize(BUILDINGS[b.kind].jobs)));
  const day = people.slice(0, count).map((worker, i): Person => {
    const isEarly = count > 2 && i === count - 1 && goesEarly(b.id, shift);
    return { key: `${i}`, who: worker.who, stops: dayOf(b.kind, worker, i, isEarly), time };
  });
  // The first one is a part of the picture of the building.
  if (isInside) day.shift();
  if (helper && hasHelper(b.id, shift))
    day.push({ key: 'helper', who: helper.who, stops: helperDay(b.kind, helper), time });
  if (isSwept) day.push({ key: 'sweeper', who: sweeper(b).who, stops: sweeperDay(b), time });
  return day;
}

/** They have come, and there is nothing to do: one or two stand before the door and look down the street. */
function idleCrew(b: Bld, clock: number): Person[] {
  const count = Math.min(2, crewSize(BUILDINGS[b.kind].jobs));
  return Array.from({ length: count }, (_, i): Person => {
    const post = idlePost(b.kind, i);
    // Now and then one of them turns to the other.
    const turns = Math.floor(clock / 5200 + chance(b.id, i) * 7);
    const looks = chance(b.id * 4 + i, turns) < 0.35 ? post.looks : 0;
    return {
      key: `idle ${i}`,
      who: IDLE[(b.id + i) % IDLE.length],
      stops: [{ from: 0, ...post, looks }],
      time: 0,
    };
  });
}

// ---------- shops ----------
/** Milliseconds in which each place at the counter gets at most one buyer. The two are never in step. */
const BUYER_TIMES = [23000, 31000];
const BUYS_FOR = 11000;
function buyersOf(b: Bld, clock: number): Person[] {
  return BUYERS.flatMap((at, i) => {
    const now = clock / BUYER_TIMES[i] + chance(b.id, 20 + i);
    const turn = Math.floor(now);
    const seed = b.id * 4 + i;
    if (chance(seed, turn) > 0.55) return [];
    const from: Post = [chance(seed, turn + 1) < 0.5 ? -0.75 : 0.75, -0.95];
    const stops: Stop[] = [
      { from: 0, at: from, looks: 2 },
      { from: 400, at, looks: 2 },
      { from: BUYS_FOR, at: [-from[0], from[1]], looks: 0, isLast: true },
    ];
    return [
      { key: `buyer ${i}`, who: someResident(seed + turn * 13), stops, time: (now - turn) * BUYER_TIMES[i] },
    ];
  });
}

// ---------- fields, the quay, great works ----------
/** Hands of the harvest for one more person in the picture. */
const HANDS_FOR_ONE = 4;
function fieldCrew(t: Town, b: Bld): Worker[] {
  const { month } = today(t);
  if (month === 4 || month === 5) return [FARMER];
  const { cut = 0, hands = 0 } = b.crop ?? {};
  if (month < 6 || month > 7 || cut >= 0.97) return [];
  return harvesters(cut > 0.2).slice(0, 1 + Math.ceil(hands / HANDS_FOR_ONE));
}
/** In March the oxen plough, and then somebody sows. */
function teamOf(t: Town, b: Bld) {
  const { month, part } = today(t);
  return b.kind === 'farm' && month === 3 ? (part < 0.5 ? 'plough' : 'sow') : undefined;
}
/** A cart with two oxen takes the sheaves. It stands on the stubble while many hands are there. */
const hasOxcart = (t: Town, b: Bld) =>
  b.kind === 'farm' &&
  !!b.crop &&
  b.crop.hands >= 2.5 * HANDS_FOR_ONE &&
  b.crop.cut > 0.35 &&
  b.crop.cut < 0.97 &&
  isHarvest(today(t).month);

/** Goods lie ready, and a porter carries them to the edge. When the barge is there, somebody is at the crane. */
function quayCrew(t: Town, b: Bld): Worker[] {
  const isMoored = t.state.walkers.some((w) => w.job === 'barge' && w.bld === b.id && (w.wait > 0 || !w.i));
  const lies = Object.values(b.stock).some((units) => units > 0);
  return isMoored ? QUAY : lies ? QUAY.slice(0, 1) : [];
}

function peopleAt(
  v: View,
  t: Town,
  b: Bld,
  state: State,
  clock: number,
  side: number,
  work?: Worker[],
): Person[] {
  if (work) return always(b, work, clock);
  if (b.site) return always(b, siteCrew(b.kind), clock);
  if (b.change) return always(b, [IMPROVERS[b.id % IMPROVERS.length]], clock);
  if (state === 'waits' || state === 'full')
    return BUILDINGS[b.kind].size > 2 && b.crop ? [] : idleCrew(b, clock);
  if (state === 'enough') return [...idleCrew(b, clock).slice(0, 1), ...always(b, [sweeper(b)], clock)];
  if (isGreat(b.kind)) return greatCrew(v, t, b, clock);
  if (b.kind === 'slip' && (state === 'works' || state === 'rests'))
    return always(b, slipCrew(b, side), clock);
  // While its next part waits for goods, the place goes on as before.
  if (isPostKind(b.kind) && !isAtWork(t, b) && state === 'works') return always(b, postCrew(t, b), clock);
  if (state !== 'works') return [];
  if (b.work) return isAtWork(t, b) ? always(b, workCrew(b.kind), clock) : [];
  switch (b.kind) {
    case 'pans':
    case 'sauceyard':
    case 'oysterbed':
      return always(b, shoreCrew(t, b, side), clock);
    case 'farm':
      return always(b, fieldCrew(t, b), clock);
    case 'beans':
      return always(b, BEAN_PICKERS.slice(0, [5, 10].includes(today(t).month) ? 2 : 1), clock);
    case 'quay':
      return always(b, quayCrew(t, b), clock);
    case 'goldWasher':
      return always(b, WASHERS.slice(0, Math.ceil(((b.helpers ?? 0) * WASHERS.length) / GOLD.hands)), clock);
    case 'forester':
      // Without wood to split one keeps the yard in order, while the others are out with their axes.
      if (t.rules.treesFall && !b.stock.wood) return always(b, [YARD_KEEPER], clock);
  }
  const crew = b.kind === 'landing' ? LANDINGS[landingKind(b)] : CREWS[b.kind];
  if (!crew) return [];
  const people = shiftCrew(b, crew, clock, v.townLife.shifts.starts.get(b.id) ?? 0);
  return b.kind === 'food' || b.kind === 'goods' ? [...people, ...buyersOf(b, clock)] : people;
}

/** What each trade does in the picture, in the figures that we have. */
const TRADES: Record<string, Pose> = {
  digger: 'dig',
  mason: 'hammer',
  carpenter: 'hammer',
  sculptor: 'prune',
  'bronze caster': 'goldstoke',
  surveyor: 'lookup',
  carrier: 'haul',
  'crane crew': 'haul',
  roofer: 'hammer',
  painter: 'prune',
  plasterer: 'prune',
  gardener: 'prune',
};
/** Those who set the part that comes next, at the height where they stand. The others go to and fro with what they need. */
function greatCrew(v: View, t: Town, b: Bld, clock: number): Person[] {
  const seated = t.state.walkers.length > GREAT_LIMITS.crowd ? [] : sitters(b, clock);
  return [...always(b, greatBuilders(v, t, b), clock), ...seated];
}
/** Who sets this part, and who goes to and fro before the work if he has room beside them. */
interface PartCrew {
  set: Worker[];
  walks: Worker[];
  all: Worker[];
}
const builderAt = ([x, y, up, looks]: Man, trade: string): Worker => ({
  who: 'builder',
  does: TRADES[trade] ?? 'hammer',
  at: [x, y],
  looks,
  lift: up * TILE_HIGH,
});
const partCrews = new WeakMap<GreatPart, PartCrew>();
/** A part has the same people each time, so they are made once. */
function crewOfPart(kind: Kind, part: GreatPart): PartCrew {
  const known = partCrews.get(part);
  if (known) return known;
  const { size, depth = size } = BUILDINGS[kind];
  const set = part.men.slice(0, GREAT_LIMITS.menAtPart).map((man) => builderAt(man, part.who));
  const before = workCrew(kind)
    .slice(-1)
    .map((one) => ({ ...one, at: [one.at[0], -depth / 2 - 0.3] as Post }));
  const walks = chooseCrew(before, set, () => true);
  const crew = { set, walks, all: [...set, ...walks] };
  partCrews.set(part, crew);
  return crew;
}
/** The others at a giant, by how many carts stand there. They are chosen once for each part, and keep away from those who set it. */
const helpersKnown = new WeakMap<GreatPart, Worker[][]>();
function helpersOf(t: Town, b: Bld, part: GreatPart, crowd: number): Worker[] {
  const known = helpersKnown.get(part) ?? [];
  helpersKnown.set(part, known);
  const carts = cartsAt(t, b, crowd).length;
  known[carts] ??= chooseCrew(
    helpersAt(t, b, crowd).map(({ man, who }) => builderAt(man, who)),
    crewOfPart(b.kind, part).all,
    () => true,
  );
  return known[carts];
}
function greatBuilders(v: View, t: Town, b: Bld): Worker[] {
  const crowd = t.state.walkers.length;
  const part = partNow(b);
  const men = menAt(t, b, crowd);
  if (!part || !men.length) return [];
  const { set, walks } = crewOfPart(b.kind, part);
  const side = Number(v.buildings.get(b.id)?.name.slice(-1)) || 0;
  // He stays away when there is water or a cliff.
  const isOut = crowd <= GREAT_LIMITS.crowd && walks.every(({ at }) => isWayClear(v, t, b, side, at, at));
  const all = [...set.slice(0, men.length), ...(isOut ? walks : [])];
  return crowd > GREAT_LIMITS.crowd ? all : [...all, ...helpersOf(t, b, part, crowd)];
}
/** On the steps, with the back to it. Now and then a place is empty, and later somebody else sits there. */
const SEATS: Record<Great, { from: number; lift: number; at: Post[] }> = {
  greatBronze: {
    from: BRONZE_SEATS.from,
    lift: 9,
    at: [
      [-0.75, -1.02],
      [0.85, -1.02],
    ],
  },
  circus: { from: 0, lift: 0, at: [] },
  greatArch: { from: 0, lift: 0, at: [] },
  lighthouse: {
    from: 1,
    lift: 24,
    at: [
      [-0.6, -1.5],
      [0.7, -1.5],
    ],
  },
  // On two of its benches, when they are there.
  greatSundial: {
    from: 4,
    lift: 3,
    at: [
      [2.62, 0.55],
      [2.62, -1.5],
    ],
  },
  roundTomb: { from: 2, lift: 0, at: [] },
  library: { from: 0, lift: 0, at: [] },
  // On the step between the square and the walk.
  forum: {
    from: 1,
    lift: 5,
    at: [
      [-0.72, -1.6],
      [-0.72, 1.9],
    ],
  },
  amphitheatre: { from: 0, lift: 0, at: [] },
  colosseum: { from: 0, lift: 0, at: [] },
  greatCircus: { from: 0, lift: 0, at: [] },
  fountainWall: { from: 0, lift: 0, at: [] },
  // The lowest step.
  peaceAltar: {
    from: 1,
    lift: 6,
    at: [
      [-1.1, -1.72],
      [0.95, -1.72],
    ],
  },
  // The third step of its stairs.
  greatTemple: {
    from: TEMPLE_SEATS.from,
    lift: 28,
    at: [
      [-1, -3.15],
      [-0.55, -3.15],
      [1.05, -3.15],
    ],
  },
};
const SITS_FOR = 24000;
function sitters(b: Bld, clock: number): Person[] {
  if (!isGreat(b.kind)) return [];
  const { from, lift, at: seats } = SEATS[b.kind];
  if (b.work!.done < from) return [];
  return seats.flatMap((at, i): Person[] => {
    const turn = Math.floor(clock / SITS_FOR + chance(b.id, i));
    if (chance(b.id * 3 + i, turn) > 0.7) return [];
    const does = chance(b.id + i, turn) < 0.5 ? 'sits' : 'sitsB';
    return [
      { key: `seat ${i}`, who: 'resident', stops: [{ from: 0, at, does, looks: 0, lift }], time: clock },
    ];
  });
}
/** Pixels of a wall as high as a tile is wide. */
const TILE_HIGH = 46;

// ---------- drawing ----------
/** These lie flat, so nobody stands behind them. */
const FLAT: Kind[] = ['farm', 'beans', 'quay', 'slip', 'port', 'gateInn', 'pans', 'oysterbed', 'weir'];
/** Others lie flat from some sides: the forum before its hall, and the vats of a sauce yard before its roof. From behind, the
 * hall and the roof stand before them. */
const liesFlat = (b: Bld, side: number) =>
  FLAT.includes(b.kind) || (b.kind === 'forum' && side < 2) || (b.kind === 'sauceyard' && showsFront(side));

/** Do the hands of this work have something to do now? */
const hasHands = (t: Town, b: Bld) => (isGreat(b.kind) ? !restOf(t, b) : isAtWork(t, b));

export function drawCrews(v: View, t: Town) {
  const { townLife } = v;
  if (townLife.shifts.revision !== t.revision)
    townLife.shifts = { revision: t.revision, starts: shiftStarts(t.state.blds) };
  for (const b of t.state.blds) {
    if (b.kind === 'plot' && !b.site && !b.change) continue;
    const picture = v.buildings.get(b.id);
    if (!picture?.sprite || !picture.box.visible || picture.state === 'burns') continue;
    const siteWork = siteWorkOf(t, b, picture.name)?.people;
    // Other sites and fields do not turn to a street, but the map turns.
    const side = !siteWork && (b.site || b.change) ? 0 : Number(picture.name.slice(-1)) || 0;
    if (b.work?.second && hasHands(t, b)) drawSecondCrew(v, t, b, picture, side, siteWork);
    // The people of a hall are a part of its picture.
    if (picture.hall && !b.site) continue;
    // While somebody visits, the street before the door belongs to him: see visit.ts.
    if (isVisited(t, b) || isQuayWatching(t, b)) continue;
    const clock = clockOf(v, b);
    const hushed = isHushed(t, b);
    const isFlat = !!siteWork || liesFlat(b, side);
    for (const { key, who, stops, time } of peopleAt(v, t, b, picture.state, clock, side, siteWork)) {
      const now = whereIs(stops, time);
      if (!now) continue;
      const looks = hushed && hasArt(`P${who}_0_0`) ? looksAtHer(v, t, b, side, now.post) : undefined;
      if (looks === undefined)
        stand(
          v,
          t,
          b,
          picture,
          side,
          key,
          poseOf(who, now, clock, b.id * 8 + key.length),
          now,
          now.lift,
          isFlat,
        );
      // He lets his hands rest, and turns to her.
      else stand(v, t, b, picture, side, key, `P${who}_0`, { post: now.post, looks }, 0, isFlat);
    }
    if (isGreat(b.kind) && b.work?.running)
      for (const [i, [x, y, looks]] of cartsAt(t, b, t.state.walkers.length).entries())
        for (const what of ['oxcart', `oxload_stone${i}`])
          stand(v, t, b, picture, side, `${what} ${i}`, `P${what}_0`, { post: [x, y], looks });
    if (picture.state !== 'works') continue;
    const team = teamOf(t, b);
    if (team) drawTeam(v, t, b, picture, side, team);
    if (hasOxcart(t, b))
      for (const what of ['oxcart', 'oxload_grain'])
        stand(v, t, b, picture, side, what, `P${what}_0`, { post: [-0.55, -1.2], looks: 1 });
  }
}

/** They stand on the ground beside the work: not in a wall, not in water, and on nobody else's place. */
function drawSecondCrew(
  v: View,
  t: Town,
  b: Bld,
  picture: BuildingPicture,
  side: number,
  siteWork: Worker[] | undefined,
) {
  // Their hands rest while the street is quiet: see visit.ts.
  const clock = clockOf(v, b);
  const part = partNow(b);
  const first = siteWork ?? (part ? crewOfPart(b.kind, part).all : workCrew(b.kind));
  const free = chooseCrew(secondCrew(b.kind), first, ({ at, to = at }) => isWayClear(v, t, b, side, at, to));
  for (const { key, who, stops, time } of always(b, free.slice(0, secondCrewSize(b.kind)), clock)) {
    const now = whereIs(stops, time);
    const name = `second ${key}`;
    if (now) stand(v, t, b, picture, side, name, poseOf(who, now, clock, b.id * 8 + Number(key)), now);
  }
}
/** Tiles between two looks along a way. */
const LOOKS = 0.25;
function isWayClear(v: View, t: Town, b: Bld, side: number, from: Post, to: Post) {
  const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / LOOKS);
  return Array.from({ length: steps + 1 }, (_, i): Post => {
    const share = steps ? i / steps : 0;
    return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
  }).every((post) => {
    const [x, y] = onMap(v, b, side, post);
    return isClear(t, b, [x, y].map(Math.floor)) && isLevel(t, b, x, y);
  });
}
/** So near to a step in the land the ground bends, and he would stand in it to his knees. */
const BENDS = 0.4;
const isLevel = (t: Town, b: Bld, x: number, y: number) =>
  [-BENDS, BENDS].every((far) =>
    [
      [x + far, y],
      [x, y + far],
    ].every(([i, j]) => groundAt(t, i, j) === groundAt(t, b.x, b.y)),
  );
function isClear(t: Town, b: Bld, [x, y]: number[]) {
  if (!inside(t, x, y)) return false;
  const tile = tileAt(t, x, y);
  return (
    !t.buildingAt[tile] &&
    (BUILDABLE.includes(t.map.terrain[tile]) || t.map.terrain[tile] === TERRAIN.farmland) &&
    // A step lower the hill falls away, or a wall holds it.
    t.map.height[tile] === t.map.height[tileAt(t, b.x, b.y)] &&
    !crossingAt(t, tile) &&
    !pieceAt(t, tile) &&
    !fieldAt(t, tile) &&
    !cutAt(t, tile) &&
    !dug(t, tile)
  );
}

const poseOf = (who: string, { way, does }: Moment, clock: number, seed: number) =>
  does ? `P${does}_${beatOfPose(clock, does, seed)}` : `P${who}_${way ? Math.floor(way * 8) % 8 : 0}`;

/** Rows of a field, from the back to the front. The hut stands in the left corner at the back. */
const ROWS = [0.35, -0.15, -0.65, -1.15];
const [LEFT_END, RIGHT_END] = [-0.95, 0.95];
/** Up one row and down the next, and along the side back to the first. */
const FURROWS: Post[] = ROWS.flatMap((row, i): Post[] =>
  i % 2
    ? [
        [RIGHT_END, row],
        [LEFT_END, row],
      ]
    : [
        [LEFT_END, row],
        [RIGHT_END, row],
      ],
);
/** Milliseconds for one tile. */
const SLOW_WALK = 1900;

/** Over the whole field without a stop. */
function drawTeam(v: View, t: Town, b: Bld, picture: BuildingPicture, side: number, team: string) {
  const corners = [...FURROWS, FURROWS[0]];
  const far = (i: number) =>
    Math.abs(corners[i + 1][0] - corners[i][0]) + Math.abs(corners[i + 1][1] - corners[i][1]);
  const all = FURROWS.reduce((sum, _, i) => sum + far(i), 0);
  const walked = ((clockOf(v, b) + b.id * 3571) / SLOW_WALK) % all;
  let [i, left] = [0, walked];
  while (left > far(i)) left -= far(i++);
  const [[x, y], [toX, toY]] = [corners[i], corners[i + 1]];
  const [dx, dy] = [Math.sign(toX - x), Math.sign(toY - y)];
  const looks = dx ? (dx > 0 ? 3 : 1) : dy > 0 ? 2 : 0;
  const pose = `P${team}_${Math.floor(walked * (team === 'plough' ? 16 : 8)) % 8}`;
  stand(v, t, b, picture, side, team, pose, { post: [x + dx * left, y + dy * left], looks });
}

/** He goes softly from the floor of the building to its street, which may lie a little higher or lower. */
const DOORSTEP = 0.25;
function groundBeside(t: Town, b: Bld, x: number, y: number, post: Post) {
  const [wide, deep] = sidesOf(b);
  const floor = floorOf(t, b);
  const boards = b.kind === 'port' ? portFloorAt(t, b, post) : undefined;
  if (boards !== undefined) return boards;
  const outside = Math.max(b.x - x, x - b.x - wide, b.y - y, y - b.y - deep);
  const [tileX, tileY] = [Math.floor(x), Math.floor(y)];
  if (outside <= 0 || !inside(t, tileX, tileY) || !t.state.roads[tileAt(t, tileX, tileY)]) return floor;
  return floor + (surfaceAt(t, x, y) - floor) * Math.min(1, outside / DOORSTEP);
}

/** Where a post beside a building is on the map: from the building to the picture, and from there back, because the map may be
 * turned. */
function onMap(v: View, b: Bld, side: number, [x, y]: Post): Post {
  const [wide, deep] = sidesOf(b);
  const [dx, dy] = turned(...turned(x, -y, 0, side), 0, (4 - v.turn) % 4);
  return [b.x + wide / 2 + dx, b.y + deep / 2 + dy];
}

/** Once the walls of the basilica stand, who sits before it is seen from the two sides where the hall lies behind its square. */
const isSquareSeat = (b: Bld, who: string) =>
  b.kind === 'forum' && b.work!.done >= 2 && who.startsWith('seat');
/** Puts somebody at his place beside a building. "side" is the way the building looks in the picture. */
export function stand(
  v: View,
  t: Town,
  b: Bld,
  picture: BuildingPicture,
  side: number,
  who: string,
  pose: string,
  { post: [x, y], looks }: Pick<Moment, 'post' | 'looks'>,
  /** Pixels above the ground. */
  lift = 0,
  /** The building lies flat in this picture. */
  isFlat = liesFlat(b, side),
) {
  const [a, c] = turned(x, -y, 0, side);
  // The hall hides him.
  if (isSquareSeat(b, who) && side >= 2) return;
  const forward = isFlat ? Math.max(0.05, a + c) : a + c;
  const [mapX, mapY] = onMap(v, b, side, [x, y]);
  place(v, t, `crew ${b.id} ${who}`, `${pose}_${(looks + side) % 4}`, {
    x: mapX,
    y: mapY,
    up: groundBeside(t, b, mapX, mapY, [x, y]),
    depth: picture.depth + forward,
    alpha: picture.alpha,
    lift,
  });
}
