// Small moments, seldom and never two alike near each other: somebody steps out of the door, a dove comes down, a child
// runs past. They follow from the ids and the clock, so nothing of them is saved.
import { BUILDINGS } from '../data/buildings';
import { HANDSOME_HOUSE, RESIDENTS } from '../data/cast';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import type { BuildingPicture } from './buildings';
import { stand } from './crews';
import { type Post, type Stop, whereIs } from './day';
import { doorOf } from './doors';
import { chance } from './life';
import { someResident } from './looks';
import type { View } from './view';
import { isHushed } from './visit';

export type MomentKind = 'door' | 'chat' | 'dove' | 'child';
/** Milliseconds of one picture of somebody who stands and looks round. */
const STAND = 900;
/** In milliseconds. */
const LASTS: Record<MomentKind, number> = { door: 6500, chat: 12000, dove: 6000, child: 2400 };
/** The time is cut in windows. In each of them one place in so many has a moment. */
export const WINDOW = 20000;
const ONE_IN = 6;
/** Two of the same kind are never nearer than this, in tiles, and never more than this on one screen. */
const APART = 10;
const AT_ONCE = 3;

export interface MomentPlace {
  id: number;
  x: number;
  y: number;
  isHome: boolean;
}
export interface Plan {
  id: number;
  kind: MomentKind;
  /** Milliseconds after the start of the window. */
  from: number;
  until: number;
}
const AT_HOME: MomentKind[] = ['door', 'dove', 'chat', 'door', 'child'];
const AT_WORK: MomentKind[] = ['dove', 'child'];

/** All moments of one window. If a place with a lower number has the same moment near it, that one goes first. */
export function momentsIn(places: MomentPlace[], window: number): Plan[] {
  const found: (Plan & MomentPlace)[] = [];
  for (const one of places) {
    if (chance(one.id * 3 + 1, window) * ONE_IN >= 1) continue;
    const kinds = one.isHome ? AT_HOME : AT_WORK;
    const kind = kinds[Math.floor(chance(one.id * 3 + 2, window) * kinds.length)];
    const from = chance(one.id * 3, window) * (WINDOW - LASTS[kind]);
    const isTaken = found.some(
      (other) => other.kind === kind && Math.hypot(other.x - one.x, other.y - one.y) < APART,
    );
    if (!isTaken) found.push({ ...one, kind, from, until: from + LASTS[kind] });
  }
  return found.map(({ id, kind, from, until }) => ({ id, kind, from, until }));
}

export interface Moments {
  key: string;
  plans: Plan[];
  /** The ones that began on the screen. */
  playing: Set<number>;
}
export const newMoments = (): Moments => ({ key: '', plans: [], playing: new Set() });

export function drawMoments(v: View, t: Town) {
  const { moments } = v.townLife;
  const window = Math.floor(v.life.clock / WINDOW);
  const time = v.life.clock - window * WINDOW;
  const key = `${window} ${t.revision}`;
  if (moments.key !== key) {
    // What plays now goes on, also when the player builds something.
    if (!moments.key.startsWith(`${window} `)) moments.playing.clear();
    moments.key = key;
    moments.plans = momentsIn(
      t.state.blds
        .filter((b) => !b.site && !b.change && !b.work && !b.crop && (b.kind !== 'plot' || b.live))
        .map((b) => ({ id: b.id, x: b.x, y: b.y, isHome: b.kind === 'plot' })),
      window,
    );
  }
  for (const { id, kind, from, until } of moments.plans) {
    const picture = v.buildings.get(id);
    const b = t.bld(id);
    const isOn =
      time >= from &&
      time < until &&
      !!picture?.sprite &&
      picture.box.visible &&
      picture.state !== 'burns' &&
      // Nobody runs through a street that holds its breath.
      !!b &&
      !isHushed(t, b);
    if (!isOn) {
      moments.playing.delete(id);
      continue;
    }
    // It begins on the screen or not at all: nobody appears in the middle of the street.
    if (!moments.playing.has(id)) {
      if (moments.playing.size >= AT_ONCE || time - from > 300) continue;
      moments.playing.add(id);
    }
    drawMoment(v, t, b, picture, kind, time - from, id * 31 + window);
  }
}

function drawMoment(
  v: View,
  t: Town,
  b: Bld,
  picture: BuildingPicture,
  kind: MomentKind,
  time: number,
  seed: number,
) {
  const side = Number(picture.name.slice(-1));
  const front = -BUILDINGS[b.kind].size / 2;
  // Each moment is somebody new, also at the same door.
  const show = (key: string, who: string, stops: Stop[]) => {
    const now = whereIs(stops, time);
    if (!now) return;
    const hasStand = HANDSOME_HOUSE.people.includes(who);
    const rests = hasStand ? `stand_${Math.floor(time / STAND) % 4}` : '0';
    const pose = now.way ? Math.floor(now.way * 8) % 8 : rests;
    stand(v, t, b, picture, side, `${key} ${seed}`, `P${who}_${pose}`, now);
  };
  if (kind === 'dove') {
    drawDove(v, t, b, picture, side, `dove ${seed}`, time, [chance(seed, 2) * 0.8 - 0.4, front - 0.12]);
    return;
  }
  if (kind === 'child') {
    const way = (time / LASTS.child) * 2.6;
    const isRight = chance(seed, 3) < 0.5;
    const who = chance(seed, 4) < 0.5 ? 'girl' : 'boy';
    const post: Post = [(isRight ? 1 : -1) * (way - 1.3), front - 0.16];
    stand(v, t, b, picture, side, `child ${seed}`, `P${who}_${Math.floor(way * 8) % 8}`, {
      post,
      looks: isRight ? 3 : 1,
    });
    return;
  }
  const [x, y] = doorOf(b, picture);
  const step: Post = [x, front - 0.06];
  const { people } = HANDSOME_HOUSE;
  const one = b.q === HANDSOME_HOUSE.quality ? people[seed % people.length] : someResident(seed);
  const two = RESIDENTS[(seed + 5) % RESIDENTS.length];
  if (kind === 'door') {
    const first = chance(seed, 5) < 0.5 ? 1 : 3;
    show('door', one, [
      { from: 0, at: [x, y - 0.04], looks: 0 },
      { from: 400, at: step, looks: 0 },
      { from: 2000, at: step, looks: first },
      { from: 3400, at: step, looks: 4 - first },
      { from: 4800, at: [x, y - 0.04], looks: 2, isLast: true },
    ]);
    return;
  }
  // A neighbour comes along the wall, and they talk.
  const from: Post = [x + 0.9, front - 0.12];
  show('door', one, [
    { from: 0, at: [x, y - 0.04], looks: 0 },
    { from: 900, at: step, looks: 3 },
    { from: 10400, at: [x, y - 0.04], looks: 2, isLast: true },
  ]);
  show('neighbour', two === one ? 'manD' : two, [
    { from: 0, at: from, looks: 1 },
    { from: 300, at: [x + 0.32, front - 0.06], looks: 1 },
    { from: 9600, at: from, looks: 3, isLast: true },
  ]);
}

/** It comes down, picks between the stones, and flies away. */
const FLIGHT = 1000;
function drawDove(
  v: View,
  t: Town,
  b: Bld,
  picture: BuildingPicture,
  side: number,
  key: string,
  time: number,
  post: Post,
) {
  const left = LASTS.dove - time;
  const high = Math.max(0, 1 - time / FLIGHT, 1 - left / FLIGHT);
  if (!high) {
    const rest = [0, 1, 2, 1, 3][Math.floor(time / 600) % 5];
    stand(v, t, b, picture, side, key, `Pdove_${rest}`, { post, looks: 3 });
    return;
  }
  const ahead = time < FLIGHT ? -high : high;
  const pose = `Pdove_fly_${Math.floor(time / 80) % 4}`;
  stand(v, t, b, picture, side, key, pose, { post: [post[0] + ahead * 0.45, post[1]], looks: 3 }, high * 62);
}
