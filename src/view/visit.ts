// The snake at the granary, as the street sees it: a mouse runs out from under the wall, a snake comes along it and goes in
// where the mouse came out. The street stops and looks. All of it follows from the event in the rules and from the clock of the
// town, so nothing is remembered here, and who looks elsewhere has missed it. What it leaves can still be found.
// Places are those of day.ts: tiles from the middle of the granary, x to its right, and -1.5 is its front wall.
import { BUILDINGS } from '../data/buildings';
import { SNAKE } from '../data/visits';
import { TICK_MS } from '../data/year';
import { inside, tileAt } from '../sim/ground';
import { hasWheels } from '../sim/porters';
import type { Town } from '../sim/town';
import type { Bld, Walker } from '../sim/types';
import {
  closedUntil,
  farFromVisit,
  isHoleOpen,
  quietFor,
  quietForWalker,
  sceneAt,
  snakeOf,
  stopsFor,
} from '../sim/visits';
import { headingTo, turned } from './camera';
import { stand } from './crews';
import { type Moment, type Post, type Stop, whereIs } from './day';
import { harbourFocus } from './harbour';
import { chance } from './life';
import type { View } from './view';
import { wolfPoint } from './wolf';

const [LEFT, BACK, RIGHT] = [1, 2, 3];
/** Where the mouse comes out and the snake goes in: a stone of the platform, to the right of the steps. */
const HOLE: Post = [0.56, -1.05];
const BOWL: Post = [0.12, -1.62];
/** On a pillar, high above everybody who works there. */
const PEG: Post = [0.185, -0.65];
const KEEPER: Post = [-0.28, -1.62];
/** The mason stands back to look at it, and kneels to close it. */
const LOOKS_AT_IT: Post = [0.95, -1.85];
const AT_THE_SEAM: Post = [0.62, -1.52];

/** Ticks of the scene. */
const MOUSE = { from: 62, until: 104 };
const SLIDES = { from: 96, until: 268 };
/** Two pictures in which less and less of it is still outside. */
const GOES_IN = [290, 318];
const STEPS_BACK = 116;
/** Ticks of one bend of its body. */
const BEND = 13;

/** Somebody who comes to the place, stands there while it lasts, and goes on. */
interface Witness {
  key: string;
  /** Who walks, and how far behind the first. */
  walks: { who: string; behind: Post }[];
  from: Post;
  at: Post;
  /** The same people while they look: before and after they step back, and where they stand then. */
  looks: string;
  back: Post;
  side: number;
  /** The tick at which they go on. */
  goes: number;
}
const WITNESSES: Witness[] = [
  {
    key: 'snakeMother',
    walks: [
      { who: 'womanD', behind: [0, 0] },
      { who: 'girl', behind: [0.24, 0.14] },
    ],
    from: [-2.3, -2.2],
    at: [-0.02, -2.2],
    looks: 'drawback',
    back: [-0.16, -2.34],
    side: RIGHT,
    // The boy looks at the hole for a while.
    goes: 392,
  },
  {
    key: 'snakeNeighbour',
    walks: [{ who: 'manF', behind: [0, 0] }],
    from: [2.9, -2.3],
    at: [1.7, -2.3],
    looks: 'startled',
    back: [1.88, -2.42],
    side: LEFT,
    goes: 340,
  },
];

/** The granary of the snake looks after itself this month: its own people are not on the street, but the keeper and the mason. */
export const isVisited = (t: Town, b: Bld) => {
  const snake = snakeOf(t);
  return snake?.b === b && snake.event.at === t.month() && !b.site;
};

/** Which way the front looks in the picture: 0 and 3 look to us. Undefined while it has no picture. */
export function frontSide(v: View, b: Bld): number | undefined {
  const name = v.buildings.get(b.id)?.name;
  return name ? Number(name.slice(-1)) : undefined;
}

export function drawVisit(v: View, t: Town, part: number) {
  const snake = snakeOf(t);
  if (!snake || t.month() > snake.event.at + SNAKE.hangs) return;
  const { b, event } = snake;
  const picture = v.buildings.get(b.id);
  if (!picture?.sprite || !picture.box.visible || picture.state === 'burns' || b.site) return;
  const side = Number(picture.name.slice(-1));
  const show = (key: string, pose: string, now: Pick<Moment, 'post' | 'looks'>) => {
    if (isFree(t, b, side, v, now.post)) stand(v, t, b, picture, side, key, `P${pose}`, now);
  };
  const isClosed = t.month() < (closedUntil(t) ?? 0);
  show('snakeHole', `sill_${isClosed ? 1 : 0}`, { post: HOLE, looks: 0 });
  if (t.month() > event.at) {
    show('snakeSkin', 'castskin_0', { post: PEG, looks: 0 });
    show('snakeBowl', 'milk_0', { post: BOWL, looks: 0 });
    return;
  }
  const ticks = sceneAt(t);
  const time = ticks === undefined ? Number.POSITIVE_INFINITY : ticks + part;
  // The keeper has seen it before anybody else. He holds the bowl himself.
  show('snakeKeeper', `grainkeeper_${time > SNAKE.hush[0] + 40 ? 1 : 0}`, { post: KEEPER, looks: RIGHT });
  if (time >= SNAKE.scene) {
    if (isHoleOpen(t)) show('snakeMason', 'manB_0', { post: LOOKS_AT_IT, looks: LEFT });
    else if (isClosed) show('snakeMason', 'masonseal_0', { post: AT_THE_SEAM, looks: BACK });
    return;
  }
  drawSnake(time, show);
  for (const one of WITNESSES) drawWitness(one, time, show);
}

type Show = (key: string, pose: string, now: Pick<Moment, 'post' | 'looks'>) => void;
function drawSnake(time: number, show: Show) {
  if (time >= MOUSE.from && time < MOUSE.until) {
    const share = (time - MOUSE.from) / (MOUSE.until - MOUSE.from);
    // It comes straight out, and then runs along the street.
    const post: Post = [HOLE[0] - 2.2 * share, -1.4 - 0.72 * Math.min(1, share * 2.2)];
    show('mouse', 'fieldmouse_0', { post, looks: LEFT });
  }
  if (time < SLIDES.from || time >= GOES_IN[1]) return;
  const share = Math.min(1, (time - SLIDES.from) / (SLIDES.until - SLIDES.from));
  if (time < GOES_IN[0]) {
    const post: Post = [HOLE[0] + 1.6 - 1.15 * share, -1.72 + 0.16 * share];
    const bend = share < 1 ? Math.floor(time / BEND) % 2 : 1;
    show('snake', `viper_${bend}`, { post, looks: LEFT });
    return;
  }
  const isNearlyIn = time > (GOES_IN[0] + GOES_IN[1]) / 2;
  const post: Post = isNearlyIn ? [HOLE[0] + 0.27, -1.18] : [HOLE[0] + 0.45, -1.4];
  show('snake', `viper_${isNearlyIn ? 3 : 2}`, { post, looks: LEFT });
}

function drawWitness({ key, walks, from, at, looks, back, side, goes }: Witness, time: number, show: Show) {
  const [begins] = SNAKE.hush;
  if (time >= begins && time < goes) {
    const isBack = time >= STEPS_BACK;
    show(key, `${looks}_${isBack ? 1 : 0}`, { post: isBack ? back : at, looks: side });
    return;
  }
  const stops: Stop[] = [
    { from: 0, at: from, looks: side },
    { from: 1, at, looks: side },
    { from: goes * TICK_MS, at: from, looks: side, isLast: true },
  ];
  walks.forEach(({ who, behind }, i) => {
    const now = whereIs(stops, time * TICK_MS);
    if (!now) return;
    const out = now.looks === side ? 1 : -1;
    const ahead = side === RIGHT ? -out : out;
    const post: Post = [now.post[0] + behind[0] * ahead, now.post[1] + behind[1]];
    show(i ? `${key} ${i}` : key, `${who}_${now.way ? Math.floor(now.way * 8) % 8 : 0}`, {
      post,
      looks: now.looks,
    });
  });
}

/** Another building may stand beside the street, and the corner of the map may be near. */
function isFree(t: Town, b: Bld, side: number, v: View, post: Post): boolean {
  const [x, y] = onMap(v, b, side, post).map(Math.floor);
  if (!inside(t, x, y)) return false;
  const other = t.buildingAt[tileAt(t, x, y)];
  return !other || other === b.id;
}
/** The same way as "stand" in crews.ts. */
function onMap(v: View, b: Bld, side: number, [x, y]: Post): Post {
  const half = BUILDINGS[b.kind].size / 2;
  const [dx, dy] = turned(...turned(x, -y, 0, side), 0, (4 - v.turn) % 4);
  return [b.x + half + dx, b.y + half + dy];
}

// ---------- who works there and stopped ----------
/** The people of this building have seen her, and stand still. */
export function isHushed(t: Town, b: Bld): boolean {
  const ticks = sceneAt(t);
  if (ticks === undefined) return false;
  const half = BUILDINGS[b.kind].size / 2;
  const quiet = quietFor(farFromVisit(t, b.x + half, b.y + half), b.id);
  return !!quiet && ticks >= quiet[0] && ticks < quiet[1];
}
/** Which way somebody at this post must look to see her, as a side of his own building. */
export function looksAtHer(v: View, t: Town, b: Bld, side: number, post: Post): number {
  const { b: granary } = snakeOf(t)!;
  const picture = v.buildings.get(granary.id);
  if (!picture?.name) return 0;
  const [x, y] = onMap(v, b, side, post);
  const [toX, toY] = onMap(v, granary, Number(picture.name.slice(-1)), HOLE);
  return (headingTo(v, toX - x, toY - y) - side + 4) % 4;
}
/** The clock of each workplace. It stands while its people look at her, so afterwards each goes on where he stopped. */
export interface Lags {
  clock: number;
  by: Map<number, number>;
}
export const newLags = (): Lags => ({ clock: 0, by: new Map() });
export function stepLags(v: View, t: Town) {
  const { lags } = v.townLife;
  const passed = Math.max(0, v.life.clock - lags.clock);
  lags.clock = v.life.clock;
  if (!passed || sceneAt(t) === undefined) return;
  for (const b of t.state.blds) if (isHushed(t, b)) lags.by.set(b.id, (lags.by.get(b.id) ?? 0) + passed);
}
export const clockOf = (v: View, b: Bld) => v.life.clock - (v.townLife.lags.by.get(b.id) ?? 0);

// ---------- who came by and stopped ----------
/** Tiles that somebody steps back, and the ticks that he takes for it. */
const BACK_BY = { most: 0.2, over: 20 };
const EDGE = 0.1;
/** Places where somebody stands already, and the way of the snake. */
const TAKEN: Post[] = [KEEPER, WITNESSES[0].back, WITNESSES[1].back, [0.9, -1.6], [1.5, -1.7]];
const ROOM = 0.5;
/** Somebody of the rules who stopped: where he stands now, and what he looks at. A cart stays where it is. */
export function stepsBack(v: View, t: Town, w: Walker, part: number, at: Post): Stopped | undefined {
  const visitor = stopsFor(t, w);
  if (visitor === 'boatman' || visitor === 'wolf') {
    const point = visitor === 'wolf' ? wolfPoint(t, part) : harbourFocus(v, t);
    return point && makesRoom(t, w, at, point);
  }
  const ticks = sceneAt(t);
  const picture = v.buildings.get(snakeOf(t)?.b.id ?? -1);
  const quiet = ticks === undefined ? undefined : quietForWalker(t, w);
  if (ticks === undefined || !quiet || !picture?.name) return undefined;
  const { b } = snakeOf(t)!;
  const side = Number(picture.name.slice(-1));
  const hole = onMap(v, b, side, HOLE);
  const looks: Post = [hole[0] - at[0], hole[1] - at[1]];
  const far = Math.hypot(...looks);
  if (hasWheels(t, w) || far < 1e-3) return { off: [0, 0], looks };
  const since = Math.min(ticks + part - quiet[0], quiet[1] - ticks - part);
  const share = Math.min(1, Math.max(0, since / BACK_BY.over)) * BACK_BY.most;
  const away: Post = [(-looks[0] / far) * share, (-looks[1] / far) * share];
  // Those who stop on one tile do not stand in each other.
  away[0] += (chance(w.id, 1) - 0.5) * 2 * share;
  away[1] += (chance(w.id, 2) - 0.5) * 2 * share;
  // Nobody steps on the keeper, on the mother and her son, or on the snake.
  for (const post of TAKEN) {
    const [x, y] = onMap(v, b, side, post);
    const [dx, dy] = [at[0] - x, at[1] - y];
    const near = Math.hypot(dx, dy) || 1e-3;
    if (near >= ROOM) continue;
    const more = ((ROOM - near) / near) * (share / BACK_BY.most);
    away[0] += dx * more;
    away[1] += dy * more;
  }
  // He stays on his own tile: beside it there may be a house.
  const off = at.map((n, i) => {
    const tile = Math.floor(n);
    return Math.min(tile + 1 - EDGE, Math.max(tile + EDGE, n + away[i])) - n;
  }) as Post;
  return { off, looks };
}
/** Tiles from a visitor at which somebody begins to give him the middle of the street. */
const GIVES_WAY = 2.5;
/** He looks at the visitor. The nearer that one is, the further he steps aside, and a cart stays where it is. */
function makesRoom(t: Town, w: Walker, at: Post, point: Post): Stopped {
  const looks: Post = [point[0] - at[0], point[1] - at[1]];
  const far = Math.hypot(...looks);
  if (hasWheels(t, w) || far < 1e-3) return { off: [0, 0], looks };
  const share = Math.min(1, Math.max(0, GIVES_WAY - far)) * 2 * BACK_BY.most;
  const middle = at.map((n) => Math.floor(n) + 0.5);
  // To the side of the street on which he stands already.
  const [dx, dy] = [at[0] - middle[0], at[1] - middle[1]];
  const long = Math.hypot(dx, dy);
  const aside: Post =
    long > 0.05
      ? [dx / long, dy / long]
      : chance(w.id, 3) < 0.5
        ? [looks[1] / far, -looks[0] / far]
        : [-looks[1] / far, looks[0] / far];
  const off = at.map((n, i) => {
    const tile = Math.floor(n);
    return Math.min(tile + 1 - EDGE, Math.max(tile + EDGE, n + aside[i] * share)) - n;
  }) as Post;
  return { off, looks };
}
export interface Stopped {
  off: Post;
  looks: Post;
}
