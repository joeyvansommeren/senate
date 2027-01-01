// The circus while something happens on its sand. The finished work is one picture, so whoever drives between its walls lies on it, and
// then those parts of the work come again that are nearer to us: the wall in the middle, the stands, the gates and the rail.
// All of it is cut into the same columns as the work itself, see drawInColumns() in buildings.ts.

import { ImageSource, Sprite, Texture } from 'pixi.js';
import { COLOURS, type Colour, RACES, taleOf } from '../data/circus';
import { today } from '../sim/calendar';
import { isFinished } from '../sim/greatWorks';
import { circusOf, hasHorses, partiesOf, racesNow } from '../sim/races';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { hasArt, pixelsOf, sprite } from './art';
import { drawGames, hasGames } from './games';
import { tableOf, turnedPoint } from './greatParts';
import { chance } from './life';
import { reducedMotion } from './motion';
import { eighthOf, type Racer, raceAt } from './raceRun';
import type { View } from './view';

/** The colour of a party on cloth and leather, dark to light. */
const DYES: Record<Colour, [number, number, number]> = {
  red: [176, 52, 40],
  white: [240, 232, 212],
  blue: [58, 104, 156],
  green: [92, 132, 52],
};
/** For each eighth of a turn: the picture and its side. The slanting ones are a figure of their own. */
const POSES = ['racer_0', 'racerB_0', 'racer_3', 'racerB_3', 'racer_2', 'racerB_2', 'racer_1', 'racerB_1'];
const GALLOP = { pictures: 8, time: 62 };
const DUST = { puffs: 4, time: 150, far: 0.9, light: 0.5 };
/** The crowd shouts: two pictures of the same people. */
const CHEERS = 620;
/** Above this place in the picture a wall between us and a team lets it shine through. */
const SHINES = 0.42;

interface Team {
  texture: Texture;
  x: number;
  y: number;
}
const teams = new Map<string, Team>();
/** A team in its colour. The artist draws them red, and what is red on its own picture. */
function teamTexture(colour: Colour, pose: string, step: number): Team | undefined {
  const [figure, side] = pose.split('_');
  const name = `P${figure}_${step}_${side}`;
  const key = `${colour} ${name}`;
  const known = teams.get(key);
  if (known) return known;
  const dye = `P${figure}dye_${step}_${side}`;
  if (!hasArt(name) || !hasArt(dye)) return undefined;
  const own = pixelsOf(name);
  const cloth = pixelsOf(dye);
  if (!own || !cloth) return undefined;
  const canvas = Object.assign(document.createElement('canvas'), { width: own.width, height: own.height });
  const pen = canvas.getContext('2d')!;
  pen.drawImage(own.canvas, 0, 0);
  const picture = cloth.pen.getImageData(0, 0, cloth.width, cloth.height);
  const [r, g, b] = DYES[colour];
  for (let i = 0; i < picture.data.length; i += 4) {
    if (!picture.data[i + 3]) continue;
    // The red of the drawing says how light this place is.
    const light = picture.data[i] / 176;
    for (const [c, tone] of [r, g, b].entries()) picture.data[i + c] = Math.min(255, tone * light);
  }
  const dyed = Object.assign(document.createElement('canvas'), { width: cloth.width, height: cloth.height });
  dyed.getContext('2d')!.putImageData(picture, 0, 0);
  pen.drawImage(dyed, own.x - cloth.x, own.y - cloth.y);
  const texture = new Texture({ source: new ImageSource({ resource: canvas, scaleMode: 'nearest' }) });
  const team = { texture, x: own.x, y: own.y };
  teams.set(key, team);
  return team;
}
/** After the day nobody needs them, and they are many. */
function forgetTeams() {
  for (const { texture } of teams.values()) texture.destroy(true);
  teams.clear();
}

/** While somebody builds there, they run elsewhere. The layers of the giant are those of the finished one. */
const hasTeams = (b: Bld) =>
  b.kind === 'greatCircus' ? isFinished(b) : b.kind === 'circus' && hasHorses(b) && !b.work!.running;
interface Scene {
  /** What lies on the work, from back to front. Only their pictures and places change. */
  bodies: Sprite[];
}
const scenes = new WeakMap<object, Scene>();
/** The pictures on which teams run now. */
const racing = new Set<object>();
/** In these months a few sheep keep the grass along the track short, when nobody builds there. */
const GRASS_MONTHS = [5, 6, 7, 8, 9];
const FLOCK = 5;

/** What lies on the circus now, over its own picture. Empty on most days. "figure" is the picture that they belong to. */
export function raceBodies(v: View, t: Town, b: Bld, figure: object, side: number): Sprite[] {
  const isRace = hasTeams(b) && racesNow(t, b);
  const isGrass =
    b.kind === 'circus' && !isRace && isFinished(b) && GRASS_MONTHS.includes(today(t).month) && !v.hasSnow;
  const isGames = hasGames(t, b);
  if (!isRace && !isGrass && !isGames) {
    if (scenes.has(figure)) forgetRace(figure);
    return [];
  }
  const scene = scenes.get(figure) ?? { bodies: [] };
  scenes.set(figure, scene);
  if (isRace) racing.add(figure);
  let used = 0;
  const put = (texture: Texture, x: number, y: number, left: number, up: number, alpha = 1) => {
    const one = scene.bodies[used] ?? new Sprite();
    scene.bodies[used++] = one;
    one.texture = texture;
    one.pivot.set(left, up);
    one.position.set(Math.round(x), Math.round(y));
    one.alpha = alpha;
  };
  /** A layer of the work itself. */
  const lay = (name: string, alpha = 1) => {
    if (!hasArt(name)) return;
    const own = sprite(name);
    put(own.texture, 0, 0, own.pivot.x, own.pivot.y, alpha);
    own.destroy();
  };
  if (isGames) drawGames(v, b, side, put, lay);
  else if (isGrass) drawFlock(v, b, side, put);
  else drawRace(v, t, b, side, put, lay);
  for (const one of scene.bodies.splice(used)) one.destroy();
  return scene.bodies;
}
export function forgetRace(figure: object) {
  for (const one of scenes.get(figure)?.bodies ?? []) one.destroy();
  scenes.delete(figure);
  // Also when the player opens another town in the middle of a race: nobody asks about this circus again.
  if (racing.delete(figure) && !racing.size) forgetTeams();
}

export type Put = (texture: Texture, x: number, y: number, left: number, up: number, alpha?: number) => void;
function drawRace(
  v: View,
  t: Town,
  b: Bld,
  side: number,
  put: Put,
  lay: (name: string, alpha?: number) => void,
) {
  const isGiant = b.kind === 'greatCircus';
  const { race } = tableOf(isGiant ? 'greatCircus' : 'circus');
  const art = isGiant ? 'great_circus' : 'circus';
  const { last } = b.races!;
  if (!race) return;
  const still = reducedMotion();
  // Without movement one sees the winner at the finish.
  const ticks = still ? RACES.lasts - RACES.honour : Math.max(0, v.life.townTime - last!.tick);
  const year = today(t).year;
  const { racers, over, isOpen } = raceAt(
    race,
    COLOURS.indexOf(last!.won),
    taleOf(year),
    last!.tick + b.id,
    ticks,
  );
  const end = `0_${side}`;
  /** How near a point is to us, seen from this side. */
  const near = (x: number, y: number) => {
    const [a, c] = turnedPoint(x, y, side);
    return a - c;
  };
  const [cx] = race.middle;
  const placed = racers.map((one, i) => ({
    one,
    colour: COLOURS[i % COLOURS.length],
    i,
    at: near(one.x, one.y),
  }));
  placed.sort((a, c) => a.at - c.at);
  const clock = still ? 0 : v.life.clock;
  const putPuff = (name: string, x: number, y: number, half: number, alpha: number) => {
    const own = sprite(name);
    put(own.texture, x, y, half, half, alpha);
    own.destroy();
  };
  const team = ({ one, colour, i }: { one: Racer; colour: Colour; i: number }, light = 1) => {
    if (one.alpha <= 0) return;
    const [dx, dy] = turnedPoint(one.dx, one.dy, side);
    const long = Math.hypot(dx, dy) || 1;
    const step = Math.floor(clock / GALLOP.time + i * 3) % GALLOP.pictures;
    const own = teamTexture(colour, POSES[eighthOf(dx, dy)], still ? 0 : step);
    if (!own) return;
    const [x, y] = turnedPoint(one.x, one.y, side);
    // Sand flies up behind the wheels, and lies down again.
    if (light === 1 && !still && one.laps > 0.01)
      for (let k = DUST.puffs; k > 0; k--) {
        const age = (k - 1 + ((clock / DUST.time + dx) % 1)) / DUST.puffs;
        const name = `puff_${Math.min(3, Math.floor(age * 4))}`;
        const size = 3 + age * 3;
        const far = 0.5 + age * DUST.far;
        const [dustX, dustY] = [x - (dx * far) / long, y - (dy * far) / long];
        const shakes = (chance(i + 11, k + Math.floor(clock / DUST.time)) - 0.5) * 9;
        putPuff(
          name,
          (dustX + dustY) * 40 + shakes,
          (dustX - dustY) * 20 - age * 6,
          size,
          (1 - age) * DUST.light * one.alpha,
        );
      }
    put(own.texture, (x + y) * 40, (x - y) * 20, own.x, own.y, one.alpha * light);
  };
  /** Does he drive behind the wall in the middle? The nearest point of the wall says it. */
  const isBehind = ({ one, at }: { one: Racer; at: number }) =>
    at < near(cx, Math.min(race.wall[1], Math.max(race.wall[0], one.y)));
  const beat = Math.floor(clock / CHEERS) % 2 ? 'b' : 'a';
  const full = crowdOf(t, b);
  const wall = (name: string) => lay(`gwl_${art}_${name}_${end}`);
  /** All who sit there. In the giant each crowd lies on the smaller one. */
  const sit = () => {
    if (!isGiant) wall(`guests-${full}${beat}`);
    else for (let n = 1; n <= full; n++) wall(`crowd-${n}${beat}`);
  };
  const isNear = {
    left: near(-3, 0) > near(0, 0),
    right: near(3, 0) > near(0, 0),
    gates: near(0, 5) > near(0, 0),
    curve: near(0, -5) > near(0, 0),
  };
  const hasStands = isFinished(b);
  if (isOpen) wall('gates-open');
  if (hasStands && (isGiant || !isNear.left)) sit();
  for (const one of placed.filter(isBehind)) team(one);
  wall('spina');
  if (over) wall(`laps-${over}`);
  for (const one of placed.filter((one) => !isBehind(one))) team(one);
  if (isGiant) {
    for (const side of ['left', 'right', 'curve'] as const) if (isNear[side]) wall(side);
    sit();
  } else if (isNear.left && hasStands) {
    wall('stands');
    sit();
  }
  if (isNear.gates) {
    wall('gates');
    if (isOpen) wall('gates-open');
  }
  // The near side is a wall between us and them. On this day one sees through it.
  const isCovered = ({ x, y }: Racer) =>
    (isNear.left && x < cx - 1) ||
    (isNear.gates && y > race.turns[1]) ||
    (isGiant && ((isNear.right && x > cx + 1) || (isNear.curve && y < race.turns[0])));
  if (!still) for (const one of placed) if (isCovered(one.one)) team(one, SHINES);
}
const crowds = new WeakMap<object, number>();
/** A third, two thirds or all of the seats: by how many homes came. Counted once for each race: the seats do not empty while it runs. */
function crowdOf(t: Town, b: Bld) {
  const last = b.races!.last!;
  let crowd = crowds.get(last);
  if (crowd === undefined) {
    const homes = t.listOf('plot', ['plot']).filter(({ live }) => live).length;
    crowd = Math.min(3, Math.max(1, Math.ceil((3 * last.homes) / Math.max(1, homes))));
    crowds.set(last, crowd);
  }
  return crowd;
}

/** Milliseconds in which a sheep stays where it is. */
const STANDS = 9000;
function drawFlock(v: View, b: Bld, side: number, put: Put) {
  const clock = reducedMotion() ? 0 : v.life.clock;
  const sheep = Array.from({ length: FLOCK }, (_, i) => {
    const gone = clock / STANDS + chance(b.id, i) * 5;
    const [now, part] = [Math.floor(gone), gone % 1];
    // The grass lies outside the rail, along the side without seats.
    const spot = (turn: number): [number, number] => [
      2.5 + chance(b.id * 5 + i, turn) * 0.35,
      (chance(b.id * 7 + i, turn) - 0.5) * 9,
    ];
    const [from, to] = [spot(now), spot(now + 1)];
    // It eats for most of the time, and then goes a few steps.
    const way = Math.min(1, Math.max(0, (part - 0.72) / 0.28));
    const at = turnedPoint(from[0] + (to[0] - from[0]) * way, from[1] + (to[1] - from[1]) * way, side);
    const looks = turnedPoint(to[0] - from[0], to[1] - from[1], side);
    return { at, looks, isWalking: way > 0 && way < 1, i };
  });
  sheep.sort((a, c) => a.at[0] - a.at[1] - (c.at[0] - c.at[1]));
  for (const { at, looks, isWalking, i } of sheep) {
    const heading = Math.floor(eighthOf(looks[0], looks[1]) / 2);
    const turn = [0, 3, 2, 1][heading];
    const step = isWalking ? Math.floor(clock / 160 + i) % 4 : Math.floor(clock / 700 + i * 1.7) % 4;
    const name = isWalking ? `Psheep_walk_${step}_${turn}` : `Psheep_${step}_${turn}`;
    if (!hasArt(name)) continue;
    const own = sprite(name);
    put(own.texture, (at[0] + at[1]) * 40, (at[0] - at[1]) * 20, own.pivot.x, own.pivot.y);
    own.destroy();
  }
}

/** For some weeks the awnings of the side that won have its colour. */
const winners = new WeakMap<Town, { key: string; homes: Set<number>; tint: number }>();
export function clothOfWinner(t: Town, home: Bld): number | undefined {
  const b = circusOf(t);
  const last = b?.races?.last;
  if (!b || !last || !hasHorses(b) || t.state.tick - last.tick > RACES.cloth) return undefined;
  let known = winners.get(t);
  const key = `${last.tick} ${t.month()}`;
  if (known?.key !== key) {
    const party = partiesOf(t, b).find(({ colour }) => colour === last.won)!;
    const [r, g, c] = DYES[last.won];
    known = { key, homes: new Set(party.homes.map(({ id }) => id)), tint: r * 65536 + g * 256 + c };
    winners.set(t, known);
  }
  return known.homes.has(home.id) ? known.tint : undefined;
}
