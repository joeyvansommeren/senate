// The theatre stands on 5 x 5 tiles. At first people sit on the land itself (theatreGround.ts). Later the seats, the arches, the
// stage and its wall are parts that lie on each other, and one set of them serves every slope and every turn of the map. Who
// watches is a figure of his own, so a half empty show looks half empty. The pictures are described in art/theatre.py.
import { RESIDENTS } from '../data/cast';
import { tileHash } from '../data/hash';
import { THEATRE } from '../data/theatre';
import { showPhase } from '../sim/shows';
import { theatreBack } from '../sim/theatreLand';
import type { Town } from '../sim/town';
import type { Bld, Performance } from '../sim/types';
import { hasArt } from './art';
import { LEVEL, turned } from './camera';
import { type Post, type Stop, WALK, whereIs } from './day';
import { surfaceAt } from './height';
import { chance } from './life';
import { theatreSide } from './theatreGround';

export const THEATRE_NAME = 'theatre';
/** What a theatre shows. */
export interface TheatreLook {
  what: 'theatre';
  /** Finished stages, 0 to 4. */
  stage: number;
  isRunning: boolean;
  hasBuilders: boolean;
  /** Level ground: first a bank of earth, then arches. */
  isFlat: boolean;
  isStone: boolean;
  phase: ReturnType<typeof showPhase>;
  show: Performance['show'];
  isGlad: boolean;
  /** The cart of the players stands here. */
  hasCart: boolean;
  /** 0 a player with her mask, 1 the father of a family. */
  statue?: 0 | 1;
  hasFront: boolean;
  /** Moss comes with the years. */
  isOld: boolean;
  /** Pixels that the land rises at each place on the grass. */
  ups: number[];
  /** So many figures sit here now. It changes with everybody who comes, and then only their number is new: see keyOfTheatre. */
  seated: number;
}
export const keyOfTheatre = ({ seated: _, ...look }: TheatreLook) => JSON.stringify(look);

// ---------- where people sit ----------
/** The same numbers as in art/theatre.py. Places are tiles from the middle, heights are units of the model. */
const [ROWS, FIRST_ROW, DEEP, RISE, WING, STAGE_HIGH] = [6, 0.92, 0.2, 0.112, 0.26, 0.14];
/** One unit of height in pixels, see art/render.py. */
const HIGH = 49;
const rad = (degrees: number) => (degrees * Math.PI) / 180;
/** 0 to 180 goes round the half circle, and a little more straight on at both ends. */
function round(far: number, angle: number): Post {
  if (angle < 0) return [far, (WING * angle) / 10];
  if (angle > 180) return [-far, (-WING * (angle - 180)) / 10];
  return [far * Math.cos(rad(angle)), far * Math.sin(rad(angle))];
}
interface Place {
  at: Post;
  up: number;
  /** Which way he looks, in degrees of the model. */
  looks: number;
  who: string;
  /** Who comes first takes the place with the lowest number. */
  rank: number;
}
/** Most people of a small town wear undyed wool, so the few with colours are here only once in three rounds. */
const COLOURED = ['manA', 'womanA', 'womanB', 'manB'];
function whoSits(seed: number) {
  const who = RESIDENTS[tileHash(seed, 41) % RESIDENTS.length];
  return COLOURED.includes(who) && tileHash(seed, 43) % 3
    ? RESIDENTS[tileHash(seed, 47) % RESIDENTS.length]
    : who;
}
const looksIn = (angle: number) => (angle < 0 ? 180 : angle > 180 ? 0 : angle + 180);
/** The way up stays free. */
const STAIRS = [58, 122];
/** Tiles from one to the next. */
const ELBOWS = 0.235;
const SEATS: Place[] = Array.from({ length: ROWS }, (_, row) => {
  const far = FIRST_ROW + row * DEEP;
  const many = Math.round((far * Math.PI + 2 * WING) / ELBOWS);
  return Array.from({ length: many }, (_, i): Place & { angle: number } => {
    const angle = -9 + (198 * (i + 0.5)) / many;
    const seed = row * 64 + i;
    return {
      angle,
      at: round(far - 0.03, angle),
      up: (0.055 + RISE * row) * HIGH,
      looks: looksIn(angle),
      who: whoSits(seed),
      // The middle and the front fill first, but nobody sits down in a row like soldiers.
      rank: row * 0.55 + Math.abs(angle - 90) / 42 + chance(seed, 5) * 2.6,
    };
  }).filter(({ angle }) => STAIRS.every((stair) => Math.abs(angle - stair) > 5.2 / far + 1.5));
})
  .flat()
  .sort((a, b) => a.rank - b.rank);

/** On the grass families sit close together, and leave some grass to the next one. */
function lawn(rows: number[], from: number, to: number): Place[] {
  const places: Place[] = [];
  rows.forEach((far, row) => {
    const step = ELBOWS / far / rad(1);
    let angle = from + chance(row, 7) * 10;
    for (let family = 0; angle < to; family++) {
      const seed = row * 16 + family;
      const people = [2, 3, 3, 4, 1][tileHash(seed, 3) % 5];
      const rank = row * 0.7 + Math.abs(angle - 90) / 50 + chance(seed, 9) * 2;
      for (let i = 0; i < people && angle < to; i++, angle += step) {
        const own = seed * 8 + i;
        const aside = [0, 0, 0, 40, -40][tileHash(own, 13) % 5];
        const at = round(far + (chance(own, 17) - 0.4) * 0.08, angle);
        places.push({ at, up: 0, looks: angle + 180 + aside, who: whoSits(own), rank });
      }
      angle += step * (1.2 + chance(seed, 19) * (1.4 + 0.4 * row));
    }
  });
  return places.sort((a, b) => a.rank - b.rank);
}
const ON_SLOPE = lawn([1.06, 1.32, 1.58, 1.84, 2.1], 20, 160);
const ON_BANK = lawn([1.04, 1.25, 1.47, 1.69, 1.9], 2, 178);
const placesOf = ({ stage, isFlat }: Pick<TheatreLook, 'stage' | 'isFlat'>) =>
  stage > 1 ? SEATS : isFlat ? ON_BANK : ON_SLOPE;
/** So many figures show a full house, by finished stages. */
const FULL = [0, 40, 64, 84, 100];
export function figuresFor(people: number, stage: number) {
  const room = THEATRE.floors[stage];
  if (!room || people <= 0) return 0;
  return Math.max(1, Math.round(FULL[stage] * Math.min(1, people / room)));
}

// ---------- what the rules say ----------
/** After so many shows, about three years, moss grows on the outer wall. */
const OLD_AFTER = 6;
/** Those who are inside: they came on foot, and the rules let them wait there until the end. */
const isInside = (w: Town['state']['walkers'][number]) => w.show !== undefined && w.left === 1 && w.wait > 0;

export function theatreLook(t: Town, b: Bld): TheatreLook | undefined {
  if (b.kind !== 'theatre' || !b.theatre || !b.work) return undefined;
  const { back, seats, statue, front, last, called, shown = 0 } = b.theatre;
  const { done, running, crew } = b.work;
  const phase = showPhase(t, b);
  const inside = t.state.walkers.filter(isInside);
  const isPlaying = phase === 'playing';
  const people = inside.reduce((sum, { party = 0 }) => sum + party, isPlaying ? last!.strangers : 0);
  const look = { stage: done, isFlat: back === 'arches' };
  return {
    what: 'theatre',
    ...look,
    isRunning: running,
    hasBuilders: running && !b.paused && (crew || b.staffed),
    isStone: seats === 'stone',
    phase,
    show: (isPlaying ? last?.show : called?.show) ?? last?.show ?? 'play',
    isGlad: last?.feeling === 'glad',
    hasCart: inside.some((w) => w.job === 'cart'),
    statue: statue === undefined ? undefined : statue === 'actor' ? 0 : 1,
    hasFront: front !== undefined,
    isOld: shown >= OLD_AFTER,
    ups: done === 1 ? upsOf(t, b, look) : [],
    seated: figuresFor(people, done),
  };
}
/** The land under each place on the grass, above the ground at the stage. */
function upsOf(t: Town, b: Bld, look: Pick<TheatreLook, 'stage' | 'isFlat'>) {
  const front = theatreSide(b.theatre!.back);
  const half = THEATRE.side / 2;
  const low = lowestOf(t, b) * LEVEL;
  return placesOf(look).map(({ at: [x, y] }) => {
    const [dx, dy] = turned(x, -y, 0, front);
    return Math.round(surfaceAt(t, b.x + half + dx, b.y + half + dy) - low);
  });
}
/** The level at the stage: a hill carries only the seats. */
export function lowestOf(t: Town, { x, y }: Pick<Bld, 'x' | 'y'>) {
  const { size, height } = t.map;
  let low = Number.POSITIVE_INFINITY;
  for (let j = y; j < y + THEATRE.side; j++)
    for (let i = x; i < x + THEATRE.side; i++) low = Math.min(low, height[j * size + i] ?? low);
  return low;
}
/** The stage and the variant of its name, as in pictures.ts: 1 more for stone, 2 more for level ground. */
export function theatreNameOf(
  t: Town,
  b: Pick<Bld, 'x' | 'y'> & Partial<Bld>,
): [stage: number, variant: number] {
  const back = b.theatre?.back ?? theatreBack(t.map, b.x, b.y) ?? 'arches';
  return [
    b.id === undefined ? Math.max(1, b.work?.done ?? 1) : (b.work?.done ?? 0),
    (b.theatre?.seats === 'stone' ? 1 : 0) + (back === 'arches' ? 2 : 0),
  ];
}
/** For a panel, and for the hand of the player. */
export const newTheatre = (stage: number, variant: number): TheatreLook => ({
  what: 'theatre',
  stage,
  isRunning: false,
  hasBuilders: false,
  isFlat: variant > 1,
  isStone: variant % 2 === 1,
  phase: 'quiet',
  show: 'play',
  isGlad: true,
  // The slope alone is only grass. Their cart and their door tell what it is.
  hasCart: stage === 1,
  statue: stage > 2 ? 0 : undefined,
  hasFront: stage > 3,
  isOld: false,
  ups: [],
  seated: 0,
});
const TALL = [40, 60, 90, 112, 112];
export const heightOfTheatre = (stage: number) => TALL[stage] ?? TALL[1];

// ---------- its parts ----------
/** A picture at a place. The same as in halls.ts, which draws it. */
export interface TheatrePart {
  name: string;
  depth: number;
  at?: Post;
}
export interface TheatreNow extends TheatrePart {
  at: Post;
  up?: number;
  alpha?: number;
}
export type TheatreMover = (clock: number) => TheatreNow | undefined;

/** From the ground to the top: what lies far, the boards, the seats, all people by their place, and what stands before them. */
const [BEHIND, FAR_WALL, BOARDS, SEATED, ARCHES, SHADES] = [-300, -290, -280, -270, -260, -250];
const [NEAR_WALL, BEFORE] = [100, 120];
const isNear = (side: number) => side === 0 || side === 3;

/** Where the cart waits, by finished stages, and its quarter turns. */
const CARTS: { at: Post; turn: number }[] = [
  { at: [1.95, -1.2], turn: 1 },
  { at: [1.95, -1.2], turn: 1 },
  { at: [-1.75, -1.75], turn: 0 },
  { at: [1.75, -2.25], turn: 2 },
  { at: [1.75, -2.25], turn: 2 },
];
const DOOR: Post = [-0.25, -1.15];
const STATUE: Post = [2.2, -0.75];
/** Three planks on stones, for those who came first. */
const PLANKS = [42, 90, 138];
const CHAIRS = [30, 75, 90, 105, 150];
const CHAIRS_FAR = 0.77;

type DepthAt = (at: Post, side: number) => number;

/** Things that look the same from no two of eight sides are drawn twice, and the second time turned by 45 degrees. */
function eighth(degrees: number, side: number): [variant: number, side: number] {
  const n = ((Math.round((degrees - 90 * side + 90) / 45) % 8) + 8) % 8;
  const variant = n % 2;
  return [variant, (4 + (variant - n) / 2) % 4];
}
const figure = (kind: string, who: string, degrees: number, side: number, frame: number) => {
  const [variant, turn] = eighth(degrees, side);
  return `P${kind}${variant}_${who}_${frame}_${turn}`;
};

/** People and things before the building stand before its wall, or behind it. */
const outside = (at: Post, side: number, depthAt: DepthAt) =>
  depthAt(at, side) + (isNear(side) ? BEFORE : BEHIND);

function partsOf(look: TheatreLook, side: number, depthAt: DepthAt): TheatrePart[] {
  const { stage, isRunning, isFlat, isStone, hasCart, statue, hasFront, isOld } = look;
  const parts: TheatrePart[] = [];
  /** A thing with its shade. */
  const thing = (name: string, at: Post, depth = depthAt(at, side)) =>
    parts.push({ name: `${name}_s`, at, depth: Math.min(depth - 0.4, SHADES + 0.5) }, { name, at, depth });
  const cart = CARTS[stage];
  if (hasCart) {
    const isBefore = stage > 2;
    const depth = isBefore ? outside(cart.at, side, depthAt) : depthAt(cart.at, side);
    const shade = isBefore && isNear(side) ? { depth: BEHIND - 1 } : { depth: Math.min(depth, SHADES) - 0.5 };
    const name = `troupecart_1_0_${(cart.turn + side) % 4}`;
    parts.push({ name: `${name}_s`, at: cart.at, ...shade }, { name, at: cart.at, depth });
  }
  if (stage < 2) {
    if (stage && !isRunning)
      for (const angle of PLANKS) {
        const [variant, turn] = eighth(angle + 180, side);
        thing(`thplank_1_${variant}_${turn}`, round(0.98, angle));
      }
    if (stage && hasCart) thing(`propdoor_1_0_${(2 + side) % 4}`, DOOR);
    if (stage && isRunning) parts.push({ name: `thsite_2_0_${side}`, depth: SEATED });
    return parts;
  }

  const boards = `thstage_${stage > 2 ? 2 : 1}_0_${side}`;
  parts.push(
    { name: `${boards}_s`, depth: BEHIND + 1 },
    { name: boards, depth: isNear(side) ? SEATED + 1 : BOARDS },
    { name: `thseats_${isStone ? 2 : 1}_0_${side}`, depth: SEATED },
  );
  if (isFlat) parts.push({ name: `tharches_1_0_${side}`, depth: ARCHES });
  if (isOld && (isStone || isFlat))
    parts.push({ name: `thmoss_${isFlat ? 2 : 1}_0_${side}`, depth: ARCHES + 1 });
  if (stage > 2) {
    const wall = `thwall_${stage - 2}_0_${side}`;
    parts.push(
      { name: `${wall}_s`, depth: isNear(side) ? SHADES : BEHIND + 2 },
      { name: wall, depth: isNear(side) ? NEAR_WALL : FAR_WALL },
    );
  } else if (hasCart)
    parts.push({ name: `thscreen_1_0_${side}`, depth: isNear(side) ? NEAR_WALL : BOARDS + 1 });
  if (isRunning && stage < 4) {
    const isWall = stage === 2;
    const depth = isWall
      ? isNear(side)
        ? NEAR_WALL + 1
        : FAR_WALL + 1
      : isNear(side)
        ? SEATED + 2
        : BOARDS + 2;
    parts.push({ name: `thsite_${stage + 1}_0_${side}`, depth });
  }
  if (statue !== undefined)
    thing(
      `thstatue_1_${statue}_${(2 + side) % 4}`,
      STATUE,
      depthAt(STATUE, side) + (isNear(side) ? BEFORE : 0),
    );
  if (hasFront)
    for (const angle of CHAIRS) {
      const [variant, turn] = eighth(angle + 180, side);
      thing(`thchair_1_${variant}_${turn}`, round(CHAIRS_FAR, angle));
    }
  return parts;
}

// ---------- the people who watch ----------
/** Milliseconds between two people who sit down or get up. */
const ONE_BY_ONE = 85;
/** The number that the rules give changes in steps. In the picture they come and go one after the other. */
function counter(look: TheatreLook) {
  let now = look.seated;
  let last: number | undefined;
  return (clock: number) => {
    if (last === undefined || clock < last || clock - last > 5000) {
      if (last !== undefined) now = look.seated;
      last = clock;
      return now;
    }
    const many = Math.floor((clock - last) / ONE_BY_ONE);
    if (many) {
      last += many * ONE_BY_ONE;
      now += Math.sign(look.seated - now) * Math.min(many, Math.abs(look.seated - now));
    }
    return now;
  };
}

/** Now and then something is funny. Those who sit near each other laugh, one after the other, and never the whole house. */
const JOKE = { every: 13000, reach: 0.95, spreads: 520, lasts: 1300, more: 1100 };
/** Somebody says a word to the one beside him. */
const WORD = { every: 21000, lasts: 3200, oneIn: 3 };
const [STILL, LAUGHS, LEANS] = [0, 1, 2];
function does(place: Place, index: number, clock: number, look: TheatreLook, places: Place[], seed: number) {
  if (look.phase !== 'playing' && look.phase !== 'rehearsing') return STILL;
  const wordAt = clock / WORD.every + chance(index, 23);
  const isMyWord = tileHash(index, Math.floor(wordAt)) % WORD.oneIn === 0;
  const says = isMyWord && (wordAt % 1) * WORD.every < WORD.lasts;
  if (look.phase === 'playing' && look.show !== 'reading') {
    const joke = Math.floor(clock / JOKE.every);
    // Who has eaten nothing laughs less.
    const isFunny = tileHash(joke, seed + 3) % (look.isGlad ? 4 : 9) !== 0 && (look.isGlad || joke % 3 === 0);
    const { at } = places[tileHash(joke, seed) % Math.max(1, Math.min(places.length, look.seated))];
    const far = Math.hypot(at[0] - place.at[0], at[1] - place.at[1]);
    const since = (clock % JOKE.every) - (far * JOKE.spreads + chance(index, joke) * 700);
    if (isFunny && far < JOKE.reach && since > 0 && since < JOKE.lasts + chance(index, joke + 5) * JOKE.more)
      return LAUGHS;
  }
  return says ? LEANS : STILL;
}

function audience(look: TheatreLook, side: number, seed: number, depthAt: DepthAt): TheatreMover[] {
  const places = placesOf(look);
  const count = counter(look);
  const onGrass = look.stage < 2;
  const movers = places.slice(0, FULL[look.stage]).map((place, i): TheatreMover => {
    const depth = depthAt(place.at, side);
    const up = onGrass ? (look.ups[i] ?? 0) : place.up;
    return (clock) => {
      if (i >= count(clock)) return undefined;
      const beat = does(place, i, clock, look, places, seed);
      const name = onGrass
        ? figure('lawn', place.who, place.looks, side, beat === LAUGHS ? 1 : 0)
        : figure('seated', place.who, place.looks, side, beat);
      return { name, at: place.at, up, depth };
    };
  });
  const isLeaving = look.phase === 'leaving';
  // Some of them are still on their way to the seats, or already on the way out.
  for (let i = 0; i < COMERS; i++)
    movers.push((clock) => {
      if (look.phase === 'playing' || count(clock) === look.seated) return undefined;
      return comer(clock, i, isLeaving, side, seed, depthAt);
    });
  return movers;
}
const COMERS = 4;
/** From the end of the stage to the foot of the stairs. */
const WAY: Post[] = [
  [2.2, -0.34],
  [0.7, -0.34],
  [0.7, 0.42],
];
function comer(clock: number, i: number, isLeaving: boolean, side: number, seed: number, depthAt: DepthAt) {
  const hand = i % 2 ? -1 : 1;
  const way = (isLeaving ? [...WAY].reverse() : WAY).map(([x, y]): Post => [x * hand, y]);
  let time = 0;
  const stops = way.map((at, k): Stop => {
    const from = time;
    const before = way[k - 1];
    if (before) time += (Math.abs(at[0] - before[0]) + Math.abs(at[1] - before[1])) * WALK;
    return { from: before ? from : 0, at, looks: 2, isLast: k === way.length - 1 };
  });
  const round = time + 400;
  const now = clock / round + i / COMERS;
  const part = (now % 1) * round;
  const moment = whereIs(stops, part);
  if (!moment) return undefined;
  const who = whoSits(seed * 31 + Math.floor(now) * COMERS + i);
  return {
    name: `P${who}_${Math.floor(moment.way * 8) % 8}_${(moment.looks + side) % 4}`,
    at: moment.post,
    depth: depthAt(moment.post, side),
    alpha: Math.min(1, part / 300, (time - part) / 300),
  };
}

// ---------- the players ----------
interface Player {
  who: 'mime' | 'tragic' | 'comic' | 'piper' | 'reader';
  at: Post;
  /** On the round place before the stage, where one sees them from everywhere. */
  isBelow?: boolean;
}
const LYDE: Player = { who: 'mime', at: [0.05, 0.12], isBelow: true };
const PIPER: Player = { who: 'piper', at: [0.9, -0.62] };
const PLAYERS: Record<Performance['show'], Player[]> = {
  play: [{ who: 'tragic', at: [-0.45, -0.6] }, { who: 'comic', at: [0.15, 0.1], isBelow: true }, PIPER],
  mime: [LYDE, PIPER, { who: 'comic', at: [-0.7, -0.6] }],
  reading: [{ who: 'reader', at: [0, -0.52] }],
};
/** Some days before, Lyde practises with the piper. */
const PRACTICE: Player[] = [LYDE, PIPER];
/** Milliseconds of one pose. The piper beats time with his foot. */
const POSE = 1700;
const PIPES = 460;
const PICTURES = 6;
/** Mostly they look at the people, and now and then at each other. */
const TURNS = [2, 2, 2, 1, 2, 3];
function players(look: TheatreLook, side: number, seed: number, depthAt: DepthAt): TheatreMover[] {
  if (!look.hasCart || (look.phase !== 'playing' && look.phase !== 'rehearsing')) return [];
  return (look.phase === 'playing' ? PLAYERS[look.show] : PRACTICE).map(({ who, at, isBelow }, i) => {
    const up = isBelow || look.stage < 2 ? 0 : STAGE_HIGH * HIGH;
    const depth = depthAt(at, side);
    return (clock) => {
      const now = Math.floor(clock / (who === 'piper' ? PIPES : POSE) + i * 0.37);
      const pose = who === 'piper' ? now % PICTURES : tileHash(now, seed + i * 7) % PICTURES;
      const turn =
        who === 'piper' || who === 'reader' ? 2 : TURNS[tileHash(now >> 1, seed + i) % TURNS.length];
      return { name: `P${who}_${pose}_${(turn + side) % 4}`, at, up, depth };
    };
  });
}

// ---------- a day without a show ----------
/** The day goes round in this time. First a man sweeps, then children play that they are players. */
const DAY_ROUND = 96000;
const SWEEPS = { from: 0.05, to: 0.5, each: 9000, time: 210, pictures: 6 };
const PLAYS = { from: 0.56, to: 0.95, time: 950, pictures: 6 };
const CHILDREN: { who: string; at: Post; looks: number }[] = [
  { who: 'playchildA', at: [-0.35, -0.68], looks: 3 },
  { who: 'playchildB', at: [0.3, -0.72], looks: 1 },
];
const CAT = { time: 3100, pictures: 3 };
/** A seat that few people need. There a cat has its peace. */
const CAT_SEAT = 61;
/** Comes and goes softly. */
const fades = (part: number, from: number, to: number) =>
  Math.min(1, ((part - from) * DAY_ROUND) / 900, ((to - part) * DAY_ROUND) / 900);

function quietLife(look: TheatreLook, side: number, seed: number, depthAt: DepthAt): TheatreMover[] {
  if (look.phase !== 'quiet' || look.isRunning) return [];
  const up = look.stage > 1 ? STAGE_HIGH * HIGH : 0;
  const movers = CHILDREN.map(({ who, at, looks }, i): TheatreMover => {
    const depth = depthAt(at, side);
    return (clock) => {
      const part = (clock / DAY_ROUND + chance(seed, 3)) % 1;
      const name = `P${who}_${Math.floor(clock / PLAYS.time + i * 0.5) % PLAYS.pictures}_${(looks + side) % 4}`;
      if (part < PLAYS.from || part > PLAYS.to || !hasArt(name)) return undefined;
      return { name, at, up, depth, alpha: fades(part, PLAYS.from, PLAYS.to) };
    };
  });
  if (look.stage < 2) return movers;
  // He sweeps one place, and then goes on to another.
  movers.push((clock) => {
    const part = (clock / DAY_ROUND + chance(seed, 3)) % 1;
    const { at, up: high, looks } = SEATS[(Math.floor(clock / SWEEPS.each) * 7 + seed) % SEATS.length];
    const [, turn] = eighth(looks, side);
    const name = `Prowsweeper_${Math.floor(clock / SWEEPS.time) % SWEEPS.pictures}_${turn}`;
    if (part < SWEEPS.from || part > SWEEPS.to || !hasArt(name)) return undefined;
    const since = clock % SWEEPS.each;
    const alpha = Math.min(1, since / 500, (SWEEPS.each - since) / 500);
    return { name, at, up: high + RISE * HIGH, depth: depthAt(at, side), alpha };
  });
  const cat = SEATS[CAT_SEAT];
  const [, turn] = eighth(cat.looks, side);
  movers.push((clock) => {
    const name = `Pwarmcat_${Math.floor(clock / CAT.time) % CAT.pictures}_${turn}`;
    return hasArt(name)
      ? { name, at: cat.at, up: cat.up + RISE * HIGH, depth: depthAt(cat.at, side) }
      : undefined;
  });
  return movers;
}

// ---------- the builders ----------
const BUILDERS: { does: 'dig' | 'hammer' | 'haul'; at: Post; looks: number }[][] = [
  [
    { does: 'dig', at: [-0.7, 0.25], looks: 2 },
    { does: 'dig', at: [0.8, 0.35], looks: 2 },
  ],
  [
    { does: 'hammer', at: [-0.6, -0.9], looks: 3 },
    { does: 'haul', at: [0.5, -0.2], looks: 2 },
  ],
  [
    { does: 'hammer', at: [-1.7, -0.7], looks: 3 },
    { does: 'haul', at: [0.3, -0.3], looks: 0 },
  ],
  [{ does: 'hammer', at: [0.8, -0.2], looks: 3 }],
];

export function partsOfTheatre(
  look: TheatreLook,
  side: number,
  seed: number,
  poseAt: (does: string, clock: number, seed: number) => string,
  depthAt: DepthAt,
): { parts: TheatrePart[]; movers: TheatreMover[] } {
  const builders = look.hasBuilders ? (BUILDERS[look.stage] ?? []) : [];
  const men = builders.map(
    (man, i): TheatreMover =>
      (clock) => ({
        name: `${poseAt(man.does, clock, seed + i)}_${(man.looks + side) % 4}`,
        at: man.at,
        depth: depthAt(man.at, side),
      }),
  );
  const watch = look.stage ? audience(look, side, seed, depthAt) : [];
  return {
    parts: partsOf(look, side, depthAt),
    movers: [
      ...watch,
      ...players(look, side, seed, depthAt),
      ...(look.stage ? quietLife(look, side, seed, depthAt) : []),
      ...men,
    ],
  };
}
/** The shades that lie on the land around it. */
export const shadeOfTheatre = ({ stage, isFlat }: TheatreLook, side: number) =>
  stage > 1 ? `thshade_${isFlat ? 2 : 1}_0_${side}_s` : undefined;
