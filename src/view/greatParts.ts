// How a great work grows in the picture: docs/plan/32-monuments.md, "How a work grows". The artist writes a table of parts for each
// work. Each part has one to five states, and each state is a patch that lies on all older ones. So the number of states that stand is
// the whole picture, and a town that is opened again looks exactly as before. The rules know nothing of all this.
// A file in art/out/works is taken by itself: see workTables.ts.

import { sidesOf } from '../data/footprint';
import {
  BELOW_RING,
  BELOW_STANDS,
  GREAT,
  GREAT_WORKS,
  type Great,
  isGiant,
  isGreat,
} from '../data/greatWorks';
import { gamesNow } from '../sim/games';
import { lowestUnder } from '../sim/greatGround';
import { isFinished, isStaked, partDone, restOf, stageNow, workIn } from '../sim/greatWorks';
import { burnsForPeace } from '../sim/peace';
import { racesNow } from '../sim/races';
import type { Town } from '../sim/town';
import type { Bld, Kind } from '../sim/types';
import { artName } from './artName';
import { TILE_X, TILE_Y } from './camera';
import type { GreatPart, KitPiece, Man, PartState, PartsTable, SideName } from './partsTable';

/** What workTables.ts read when the game was built: build.ts puts it here, and test/guard.ts does it for the tests. */
declare const WORK_TABLES: PartsTable[];
const FROM_ART: PartsTable[] = typeof WORK_TABLES === 'undefined' ? [] : WORK_TABLES;
const tables = Object.fromEntries(
  GREAT_WORKS.map((kind) => [kind, FROM_ART.find(({ name }) => name === artName(kind))]),
);
/** A work comes into the game with its table: a test asks for it. */
export const tableOf = (kind: Great) => tables[kind]!;

/** What a large town may show at one time. The picture of a work changes only when a state is ready, so works cost nothing between
 * two states, and the camp builds only one work at a time. When there are more people on the map than "crowd", the men at the works go first: two stay. */
export const GREAT_LIMITS = {
  ...{ menAtPart: 4, helpersAtGiant: 8, crowd: 900, menInCrowd: 2, picturesKept: 12 },
  /** So many pixels of other sides lie ready for a turn of the map, at 4 bytes each in the page and again on the card. */
  pixelsReady: 8_000_000,
};

// ---------- how far it is ----------
interface Flat {
  part: GreatPart;
  state: PartState;
  /** Days of this stage until the state is ready. */
  until: number;
}
const flat = new Map<PartsTable, { all: Flat[]; before: number[]; days: number[] }>();
/** All states of the table in one row, and how many of them stand before each stage. */
export function statesOf(table: PartsTable) {
  let known = flat.get(table);
  if (!known) {
    const stages = Math.max(...table.parts.map(({ stage }) => stage));
    const all: Flat[] = [];
    const before: number[] = [];
    const days: number[] = [];
    for (let stage = 1; stage <= stages; stage++) {
      before.push(all.length);
      let day = 0;
      for (const part of table.parts.filter((one) => one.stage === stage)) {
        for (const [i, state] of part.states.entries())
          all.push({ part, state, until: day + (part.days * (i + 1)) / part.states.length });
        day += part.days;
      }
      days.push(day);
    }
    before.push(all.length);
    known = { all, before, days };
    flat.set(table, known);
  }
  return known;
}
/** So many states of this table stand when so many stages are done, and this share of the next one. The save tells these two and no number
 * of a part, so another table for the same work gives the same stage and the same share in any town. */
export function statesAt(table: PartsTable, done: number, share?: number, inUse = false): number {
  const { all, before, days } = statesOf(table);
  // Some tables have one stage more than the work: a stall, a tree, a nest. It comes some years later.
  if (share === undefined) return before[Math.min(done + Number(inUse), before.length - 1)];
  const day = share * days[done];
  let count = before[done];
  while (count < before[done + 1] && all[count].until <= day + 1e-9) count++;
  return Math.min(count, before[done + 1] - 1);
}
/** So many states stand. It follows from the save alone. */
export function statesDone(b: Bld): number {
  if (!isGreat(b.kind)) return 0;
  const { done, inUse } = b.work!;
  return statesAt(tableOf(b.kind), done, stageNow(b) && partDone(b), !!inUse);
}
/** What they set now. Undefined when nobody has begun. */
export function partNow(b: Bld): GreatPart | undefined {
  if (!isGreat(b.kind) || !stageNow(b)) return undefined;
  return statesOf(tableOf(b.kind)).all[statesDone(b)]?.part;
}

// ---------- the name of the picture ----------
/** "w": at work or ready. "r": it rests, with straw and a cloth over it. "s": stakes and a cord. */
const LOOKS = ['w', 'r', 's'] as const;
export type GreatLook = (typeof LOOKS)[number];
const PREFIX = 'gw-';
/** The first two parts of its name, as look() in pictures.ts wants them, and the number of its look. */
export function greatLook(b: Pick<Bld, 'kind'> & Partial<Bld>): [name: string, states: number] {
  return [`${PREFIX}${b.kind}`, b.work ? statesDone(b as Bld) : isGreat(b.kind) ? allStates(b.kind) : 0];
}
const allStates = (kind: Great) => statesOf(tableOf(kind)).all.length;
/** In the hand of the player it stands there as it will be. */
export function greatVariant(t: Town, b: Pick<Bld, 'kind'> & Partial<Bld>, turn = 0): number {
  if (!isGreat(b.kind) || !b.work) return 0;
  const answer = Math.max(0, askedIn(b.kind, false).indexOf(b.work.answer ?? ''));
  const look =
    b.id === undefined ? 0 : isStaked(b as Bld) ? 2 : stageNow(b as Bld) && restOf(t, b as Bld) ? 1 : 0;
  const god = Math.max(0, askedIn(b.kind, true).indexOf(b.work.god ?? ''));
  const ring = b.work.quarters?.reduce(
    (sum, one, i) => sum + (quartersOf(b.kind as Great)?.asks.indexOf(one) ?? 0) * 3 ** i,
    0,
  );
  // On the day of a show the near side of a finished giant opens, so that one sees its sand.
  const isOpen = isGiant(b.kind) && b.id !== undefined && isFinished(b as Bld) && isShowDay(t, b as Bld);
  const slope = isGiant(b.kind)
    ? (ring ?? 0) + QUARTER_WAYS * Number(isOpen)
    : look === 2 && b.x !== undefined
      ? cornersUp(t, b as Bld, turn)
      : 0;
  return look + LOOKS.length * (answer + MOST_ANSWERS * (god + MOST_ANSWERS * slope));
}
/** What the player may answer: whose house it is, or the other question. */
const askedIn = (kind: Great, isGod: boolean): readonly string[] =>
  GREAT[kind].stages.find(({ asks, sets }) => asks && !!sets === isGod)?.asks ?? [];
/** Those answers that have patches of their own all through the growth. */
export const answersOf = (kind: Great): readonly string[] =>
  tableOf(kind).parts.some(({ states }) => states.some(({ byAnswer }) => byAnswer))
    ? askedIn(kind, false)
    : [];
export interface GreatName {
  kind: Great;
  states: number;
  look: GreatLook;
  /** Undefined for the first answer, and before anybody asked. */
  answer?: string;
  side: number;
  /** Answers that change some pixels of the finished work: see "others" in partsTable.ts. */
  others?: string[];
  /** A giant on the day of a show: its near side is away. */
  isOpen?: true;
  /** Stakes on a slope: which corners stand one step higher, a bit for each. See cornersUp(). */
  corners?: number;
}
const MOST_ANSWERS = 8;
/** Something happens on its sand now. */
const isShowDay = (t: Town, b: Bld) => (b.kind === 'colosseum' ? gamesNow(t, b) : racesNow(t, b));
/** Answers for four quarters, three each. */
const QUARTER_WAYS = 81;
/** The quarters of a giant in the order of its stages, as the artist names them, and what the player may put there. */
const QUARTERS: Partial<Record<Great, { names: string[]; asks: readonly string[] }>> = {
  colosseum: { names: ['bl', 'br', 'fl', 'fr'], asks: BELOW_RING },
  greatCircus: { names: ['ln', 'ls', 'rn', 'rs'], asks: BELOW_STANDS },
};
const quartersOf = (kind: Great) => QUARTERS[kind];
/** The left, the back, the right and the front corner of the picture. */
function cornersUp({ map }: Town, b: Bld, turn: number): number {
  const [wide, deep] = sidesOf(b);
  const low = lowestUnder(map, b);
  const corners = [
    [b.x, b.y + deep - 1],
    [b.x, b.y],
    [b.x + wide - 1, b.y],
    [b.x + wide - 1, b.y + deep - 1],
  ];
  return corners.reduce(
    (bits, [x, y], i) => bits + (map.height[y * map.size + x] > low ? 1 << ((i + turn) % 4) : 0),
    0,
  );
}
export function readGreatName(name: string): GreatName | undefined {
  if (!name.startsWith(PREFIX)) return undefined;
  const [kind, states, variant, side] = name.slice(PREFIX.length).split('_');
  const look = Number(variant) % LOOKS.length;
  const rest = Math.floor(Number(variant) / LOOKS.length);
  const more = Math.floor(rest / MOST_ANSWERS);
  const [nth, god, corners] = [rest % MOST_ANSWERS, more % MOST_ANSWERS, Math.floor(more / MOST_ANSWERS)];
  const others = [askedIn(kind as Great, true)[god], askedIn(kind as Great, false)[nth]].filter(
    (one) => one && one in (tableOf(kind as Great).others ?? {}),
  );
  const { names = [], asks = [] } = quartersOf(kind as Great) ?? {};
  for (const [i, corner] of names.entries()) {
    const one = asks[Math.floor((corners % QUARTER_WAYS) / 3 ** i) % 3];
    if (one !== asks[0]) others.push(`${one}-${corner}`);
  }
  return {
    kind: kind as Great,
    states: Number(states),
    look: LOOKS[look],
    ...(corners > 0 && look === 2 && { corners }),
    ...(isGiant(kind as Kind) && corners >= QUARTER_WAYS && { isOpen: true }),
    ...(others.length > 0 && { others }),
    ...(nth > 0 && answersOf(kind as Great)[nth] && { answer: answersOf(kind as Great)[nth] }),
    side: Number(side),
  };
}

// ---------- what lies on what ----------
const SIDE_NAMES: SideName[] = ['f', 'r', 'b', 'l'];
/** Does this side of the plot look away from us, when the work looks to this side of the picture? */
export const isFar = (side: SideName, turn: number) =>
  [2, 3].includes((SIDE_NAMES.indexOf(side) + 4 - turn) % 4);
/** One picture, or the pixels of the finished work that came with the states after "from" up to and with "to". "clears": this picture
 * makes its pixels empty. "over": it lies over the whole work, so what is laid later goes below it. */
export type Layer =
  { picture: string; x: number; y: number; clears?: true; over?: true } | { from: number; to: number };
/** Pixels of one unit of height in the drawings of art/. */
const UP = 49;
/** A point of the drawing, seen from this side. Points go round with the map, as those of art/kit.py do. */
export function turnedPoint(x: number, y: number, turn: number): [number, number] {
  if (turn === 1) return [y, -x];
  if (turn === 2) return [-x, -y];
  return turn === 3 ? [-y, x] : [x, y];
}
/** A piece of the kit from this side: its picture, and where its foot is in the picture of the work. */
export function kitAt(
  [picture, x, y, up]: KitPiece,
  turn: number,
): { picture: string; x: number; y: number } {
  const [a, b] = turnedPoint(x, y, turn);
  return {
    picture: `${picture}_0_${turn}`,
    x: Math.round((a + b) * TILE_X),
    y: Math.round((a - b) * TILE_Y - up * UP),
  };
}
/** Is this part of the stage that some tables have after the last one of the work? */
const isLater = ({ name }: PartsTable, { stage }: GreatPart) => {
  const kind = GREAT_WORKS.find((one) => artName(one) === name);
  return !!kind && stage > GREAT[kind].stages.length;
};
/** The work of the player is done. All that is missing comes by itself in later years. */
export const isClosed = (table: PartsTable, states: number) =>
  !!table.finished &&
  states > 0 &&
  statesOf(table).all.every(({ part }, i) => i < states || isLater(table, part));
/** A white cord on four pegs says where the next part comes. Up on a wall nobody can peg it. */
const CORD = { side: 0.6, highest: 0.1, small: 5 };
function cordRound({ size }: PartsTable, part: GreatPart | undefined, turn: number): KitPiece[] {
  if (!part || part.at[2] > CORD.highest) return [];
  const [x, y, up] = part.at;
  // Two pieces for each side of a large work, one for a small one.
  const count = Math.max(...size) < CORD.small ? 1 : 2;
  const half = (CORD.side * count) / 2;
  const edges = size.map((long) => long / 2 - half);
  const [cx, cy] = [x, y].map((n, i) => Math.max(-edges[i], Math.min(edges[i], n)));
  const along = Array.from({ length: count }, (_, i) => i * CORD.side);
  const sides: [SideName, KitPiece[]][] = [
    ['f', along.map((d) => ['gwp_cord-1-0', cx - half + d, cy - half, up])],
    ['r', along.map((d) => ['gwp_cord-1-1', cx + half, cy - half + d, up])],
    ['b', along.map((d) => ['gwp_cord-1-2', cx + half - d, cy + half, up])],
    ['l', along.map((d) => ['gwp_cord-1-3', cx - half, cy + half - d, up])],
  ];
  return sides
    .sort((a, b) => Number(isFar(b[0], turn)) - Number(isFar(a[0], turn)))
    .flatMap(([, pieces]) => pieces);
}
/** The near side goes down to its first floor: first its pixels go, then what stood behind them comes. */
function openSide({ name, sides }: PartsTable, side: number, isOpen = false): Layer[] {
  if (!isOpen) return [];
  const end = `${name}_open_0_${side % sides}`;
  return [
    { picture: `gwx_${end}`, x: 0, y: 0, clears: true },
    { picture: `gwl_${end}`, x: 0, y: 0 },
  ];
}
/** A work with so many states, from back to front. */
export function layOf(
  table: PartsTable,
  { states, look, answer, side, isOpen }: Omit<GreatName, 'kind'>,
): Layer[] {
  const { all } = statesOf(table);
  if (look === 's') return [];
  // Ready: nothing of the growth is left.
  if (table.finished && states >= all.length)
    return [{ from: 0, to: all.length }, ...openSide(table, side, isOpen)];
  const turn = side % table.sides;
  const there = new Set<string>();
  for (const { state } of all.slice(0, states)) {
    for (const key of state.goes ?? []) there.delete(key);
    for (const key of state.comes ?? []) there.add(key);
  }
  const lay: Layer[] = [];
  const put = (name: string, x = 0, y = 0, clears?: true) =>
    lay.push({ picture: `${name}_0_${turn}`, x, y, ...(clears && { clears }) });
  const kit = (pieces: KitPiece[], over?: true) =>
    lay.push(...pieces.map((one) => ({ ...kitAt(one, turn), ...(over && { over }) })));
  const [far, near] = [true, false].map((is) =>
    [...there].filter((key) => isFar(table.beside[key].side, turn) === is),
  );
  let shown = 0;
  // Nothing ever covers a pixel that stays. So they may come in one go, but always before a thing that stands in front of them.
  const finish = (to: number) => {
    if (table.finished && to > shown) lay.push({ from: shown, to });
    shown = to;
  };
  // Nobody has touched it yet, so the small work stands there as before. The first patch of a giant begins with its picture.
  const [before] = states ? [] : (table.pieces?.[0]?.[turn] ?? []);
  if (before?.[0].startsWith('gwf_')) put(...before);
  const laid = new Set<string>();
  for (const [i, { part, state }] of all.slice(0, states).entries()) {
    const { patch } = state;
    if (patch !== undefined) {
      const own = `${patch}${state.byAnswer && answer ? `-${answer}` : ''}`;
      if (table.clears?.[patch]?.includes(turn)) put(`gwx_${table.name}_${own}`, 0, 0, true);
      const pieces = table.pieces?.[patch]?.[turn];
      if (pieces) for (const [picture, x, y] of pieces) put(picture, x, y);
      else put(`gw_${table.name}_${own}`);
    }
    if (all[i + 1]?.part === part && i + 1 < states) continue;
    laid.add(part.id);
    const behind = far.filter((key) => table.beside[key].below === part.id);
    if (behind.length) finish(i + 1);
    for (const key of behind) kit(table.beside[key].kit);
  }
  finish(Math.min(states, all.length));
  // A thing whose ground is not there yet lies on what there is.
  for (const key of far) if (!laid.has(table.beside[key].below)) kit(table.beside[key].kit);
  if (look === 'r')
    for (const { since, until, kit: straw } of table.rest.over)
      if (since <= states && states < until) kit(straw, true);
  for (const key of near) kit(table.beside[key].kit, true);
  // What comes years later comes by itself: nobody lays a cord for it.
  const next = all[states]?.part;
  if (states && !(next && isLater(table, next))) kit(cordRound(table, next, turn), true);
  if (look === 'r') kit(table.rest.beside, true);
  return lay;
}
/** The same for a work of the game, only the names of its pictures. */
export const layersOf = (great: GreatName): string[] =>
  layOf(tableOf(great.kind), great).flatMap((layer) => ('picture' in layer ? [layer.picture] : []));
const lastState = (layers: Layer[]) => Math.max(0, ...layers.map((one) => ('to' in one ? one.to : 0)));
/** What must be drawn on a work that has "old" of these layers already, or undefined if it must be laid again. The pixels that stay
 * come at the end of each lay. Nothing ever covers them, so the next patch may also come after them, and then they come again. */
export function newLayers(old: Layer[], now: Layer[]): Layer[] | undefined {
  // Undo, or stakes after the finished work in the hand: nothing can take those pixels away again.
  if (lastState(now) < lastState(old)) return undefined;
  const last = old.at(-1);
  const count = last && 'from' in last ? old.length - 1 : old.length;
  const isSame = old.slice(0, count).every((one, i) => JSON.stringify(one) === JSON.stringify(now[i]));
  return isSame ? now.slice(count) : undefined;
}
/** The shade that the work throws on the ground now. */
export function shadeOfGreat({ kind, states, look, answer, side }: GreatName): string | undefined {
  const table = tableOf(kind);
  const state = look === 's' ? undefined : table.shades?.filter((one) => one <= states).at(-1);
  if (state === undefined) return undefined;
  return `gws_${table.name}_${state}${answer ? `-${answer}` : ''}_0_${side % table.sides}`;
}
/** The finished work and its map, from this side and for this answer. */
export function finishedOf(table: PartsTable, { answer, side }: Pick<GreatName, 'answer' | 'side'>) {
  const end = `${table.name}${answer ? `-${answer}` : ''}_0_0_${side % table.sides}`;
  return { picture: `gwf_${end}`, map: `gwm_${end}` };
}
/** The grass round the floor of the sundial has one green, and no map has just that one. So the ground of the map shows there: from this
 * state on its pixels are empty, and what lay below them goes. Undefined for all other works. */
export function bareFrom(table: PartsTable): number | undefined {
  if (table.name !== 'great_sundial') return undefined;
  const at = statesOf(table).all.findIndex(({ part }) => part.id === 'grass');
  return at < 0 ? undefined : at + 1;
}
/** The two greens of the grass round a track, and nothing else has them. No land has just these: it is dry in summer, and snow lies on it. So
 * these pixels go, and the ground of the map shows there. */
export const TURFED: Great[] = ['circus', 'greatCircus'];
const TURF = [0x929a60, 0x868f57];
export function withoutTurf(pixels: Uint8ClampedArray) {
  for (let i = 0; i < pixels.length; i += 4)
    if (TURF.includes((pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2])) pixels[i + 3] = 0;
}
/** The open side was drawn with the plain arches. Where it shows the same as the plain finished work, the work with the answers of the
 * player comes in its place. "like": so near are two colours that were painted twice. All three are as large as each other. */
export function withAnswers(
  open: Uint8ClampedArray,
  plain: Uint8ClampedArray,
  own: Uint8ClampedArray,
  like = 60,
): Uint8ClampedArray {
  const some = open.slice();
  const gap = (one: Uint8ClampedArray, other: Uint8ClampedArray, i: number) =>
    [0, 1, 2, 3].reduce((sum, c) => sum + Math.abs(one[i + c] - other[i + c]), 0);
  for (let i = 0; i < open.length; i += 4)
    if (gap(own, plain, i) && gap(open, plain, i) <= like)
      for (let c = 0; c < 4; c++) some[i + c] = own[i + c];
  return some;
}
/** Only the pixels of the finished work that came after "from" and until "to". The map has the number of a state in its first
 * colour, and 0 where there is nothing. */
export function pixelsBetween(
  finished: Uint8ClampedArray,
  map: Uint8ClampedArray,
  { from, to }: { from: number; to: number },
): Uint8ClampedArray {
  const some = new Uint8ClampedArray(finished.length);
  for (let i = 0; i < map.length; i += 4) {
    const state = map[i];
    if (state > from && state <= to) for (let c = 0; c < 4; c++) some[i + c] = finished[i + c];
  }
  return some;
}

/** Those who are at the part that they set now. */
export function menAt(t: Town, b: Bld, crowd: number): Man[] {
  const part = partNow(b);
  if (!part || restOf(t, b)) return [];
  const most = crowd > GREAT_LIMITS.crowd ? GREAT_LIMITS.menInCrowd : GREAT_LIMITS.menAtPart;
  return part.men.slice(0, most);
}
/** So many parts before and after the one that they set now: these bays lie side by side. */
const BESIDE = 4;
/** From here on, in tiles, he stands on something that was built. */
const OFF_GROUND = 0.1;
/** So far apart, in tiles, or two of them stand in each other. */
const APART = 0.45;
/** A cart with its oxen needs so much room. */
const CART_ROOM = 1.2;
/** A giant has many hands at once: some finish the bays beside this one, and some get the next ones ready from the ground. They are
 * never anywhere else. */
export function helpersAt(t: Town, b: Bld, crowd: number): { man: Man; who: string }[] {
  const part = partNow(b);
  if (!part || !isGiant(b.kind) || crowd > GREAT_LIMITS.crowd || restOf(t, b)) return [];
  const { parts } = tableOf(b.kind as Great);
  const at = parts.indexOf(part);
  const taken = part.men.slice(0, GREAT_LIMITS.menAtPart);
  const carts = cartsAt(t, b, crowd);
  const found: { man: Man; who: string }[] = [];
  for (let far = 1; far <= BESIDE; far++)
    for (const i of [at - far, at + far]) {
      const other = parts[i];
      if (other?.stage !== part.stage) continue;
      for (const man of other.men) {
        const [x, y, up] = man;
        if (found.length === GREAT_LIMITS.helpersAtGiant) return found;
        // What comes later is not there yet, so nobody stands on it.
        if ((i > at && up > OFF_GROUND) || taken.some(([a, c]) => Math.hypot(a - x, c - y) < APART)) continue;
        if (up <= OFF_GROUND && carts.some(([a, c]) => Math.hypot(a - x, c - y) < CART_ROOM)) continue;
        taken.push(man);
        found.push({ man, who: other.who });
      }
    }
  return found;
}
/** A cart with two oxen: where it stands, and to which side it looks. */
export type Cart = [x: number, y: number, looks: number];
/** Where carts with stone wait at a giant, for the quarter in which the work is: beside the stacks, and along the street. */
const CARTS: Partial<Record<Great, (right: number, back: number) => Cart[]>> = {
  colosseum: (right, back) => [
    [right * 1.5, back * 6.6, right > 0 ? 1 : 3],
    [right * 5.65, back * 2.9, back > 0 ? 2 : 0],
  ],
  // Where the curve and the gates come later.
  greatCircus: (right, back) => [
    [right * 0.3, back * 11.2, right > 0 ? 1 : 3],
    [right * -2.7, back * 11.2, right > 0 ? 1 : 3],
  ],
};
/** The parts of the two long sides of the great circus. */
const LONG_SIDE = / [lr][ns] /;
/** One is there while stone or bricks are set. The second one goes when half of the stage is done. */
export function cartsAt(t: Town, b: Bld, crowd: number): Cart[] {
  const part = partNow(b);
  const places = CARTS[b.kind as Great];
  if (!part || !places || crowd > GREAT_LIMITS.crowd || restOf(t, b)) return [];
  const [x, y] = part.at;
  const stage = stageNow(b)!;
  if (b.kind === 'greatCircus' && !LONG_SIDE.test(part.id)) return [];
  const isLate = b.work!.ticksLeft < workIn(stage) / 2;
  return places(Math.sign(x) || 1, Math.sign(y) || 1).slice(
    ['stone', 'brick', 'marble'].includes(part.load) ? 0 : 1,
    isLate ? 1 : 2,
  );
}
/** Every work of the data has a table with all its stages. A test asks this. */
export const isTableWhole = (kind: Great) =>
  [1, 2].includes(statesOf(tableOf(kind)).before.length - GREAT[kind].stages.length);

/** What smokes at this work now. Nothing does while nobody works there. */
export function smokeOfGreat(t: Town, b: Bld) {
  if (!isGreat(b.kind) || (stageNow(b) && restOf(t, b))) return undefined;
  if (b.kind === 'peaceAltar' && !burnsForPeace(t)) return undefined;
  const states = statesDone(b);
  return tableOf(b.kind).points?.find(
    ({ kind, since, until = Number.POSITIVE_INFINITY }) =>
      kind !== 'glow' && since <= states && states < until,
  );
}

/** The finished work with another answer: some of its pixels go, and others come. "at" is where the first pixel of a picture lies on
 * that of the finished work. A pixel that comes is there from the state of the answer on, or later if its place was later. */
export function withOther(
  whole: { width: number; height: number; all: Uint8ClampedArray; states: Uint8ClampedArray },
  since: number,
  goes: { data: Uint8ClampedArray; width: number; at: [number, number] },
  comes: { data: Uint8ClampedArray; width: number; at: [number, number] },
) {
  const all = whole.all.slice();
  const states = whole.states.slice();
  const each = (
    { data, width, at: [left, top] }: typeof goes,
    change: (to: number, from: number) => void,
  ) => {
    for (let from = 0; from < data.length; from += 4) {
      if (!data[from + 3]) continue;
      const x = left + ((from / 4) % width);
      const y = top + Math.floor(from / 4 / width);
      if (x >= 0 && y >= 0 && x < whole.width && y < whole.height) change((y * whole.width + x) * 4, from);
    }
  };
  each(goes, (to) => {
    all.fill(0, to, to + 4);
    states[to] = 0;
  });
  each(comes, (to, from) => {
    for (let c = 0; c < 4; c++) all[to + c] = comes.data[from + c];
    states[to] = Math.max(whole.states[to], since);
  });
  return { ...whole, all, states };
}
