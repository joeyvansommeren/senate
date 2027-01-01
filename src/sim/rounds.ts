// Rounds: the fixed walks of the services that come to the door. The saved name of a round is "beat".
import { BUILDINGS } from '../data/buildings';
import { ROUND_MAX_STEPS } from '../data/rules';
import { crossingsOf, onFerry } from './crossingLine';
import { distancesFrom, distancesFromAll, doorsAt, doorsOf, linked, path, stepCost } from './ground';
import { shareMarkets } from './market';
import { netOf } from './streetNet';
import type { Town } from './town';
import type { Beat, Bld, Kind } from './types';

/** What a walk is worth to the town. */
type Worth = (walk: number[]) => number;

/** Steps of a closed walk, back to its first tile. */
export function roundSteps(t: Town, walk: number[]) {
  if (walk.length < 2) return 0;
  return walk.reduce((sum, tile, i) => sum + stepCost(t, tile, walk[(i + 1) % walk.length]), 0);
}

/** Nobody leaves the raft in the middle of the water. Does this closed walk turn round there? */
export const turnsOnFerry = (t: Town, walk: number[]) =>
  crossingsOf(t).length > 0 &&
  walk.some((tile, i) => onFerry(t, tile) && walk.at(i - 1) === walk[(i + 1) % walk.length]);

/** The homes with a door on this walk. */
export function homesOn(t: Town, walk: number[]): Set<number> {
  const homes = new Set<number>();
  for (const tile of walk) {
    const doors = t.homesAt.get(tile);
    if (doors) for (const home of doors) homes.add(home);
  }
  return homes;
}

// A fire or rebuild replaces the plot list. A changed round can precede the rebuild, so
// compare its tiles as well. Only fixed rounds keep a list, never the many trial walks.
const doorsAlong = new WeakMap<Beat, { plots: Bld[]; tiles: number[]; homes: Set<number> }>();
export function homesOfRound(t: Town, beat: Beat): ReadonlySet<number> {
  const plots = t.listOf('plot', ['plot']);
  const last = doorsAlong.get(beat);
  const { tiles } = beat;
  if (
    last?.plots === plots &&
    last.tiles.length === tiles.length &&
    tiles.every((tile, i) => tile === last.tiles[i])
  )
    return last.homes;
  const homes = homesOn(t, tiles);
  doorsAlong.set(beat, { plots, tiles: tiles.slice(), homes });
  return homes;
}

/** Closed walks end on the tile before the first one, not on the first one again. */
function withoutLastStep(walk: number[]) {
  if (walk[walk.length - 1] === walk[0]) walk.pop();
  return walk;
}

// A rebuild (including any street change) or a fire replaces the plot list. In between, a round may
// change inside improveRounds itself. Check the actual homes served by the other rounds on every call.
interface Proposal {
  served: Set<number>;
  walk: number[];
}
const proposals = new WeakMap<Bld[], Map<number, Proposal>>();
function sameHomes(a: Set<number>, b: Set<number>) {
  if (a.size !== b.size) return false;
  for (const home of a) if (!b.has(home)) return false;
  return true;
}

/** The best closed walk from this tile: a loop if one fits, with side trips while there is length left. */
export function proposeRound(t: Town, start: number, ignore?: number): number[] {
  const served = new Set<number>();
  for (const beat of t.state.beats)
    if (beat.id !== ignore && !beat.broken) for (const home of homesOfRound(t, beat)) served.add(home);
  const plots = t.listOf('plot', ['plot']);
  let from = proposals.get(plots);
  if (!from) {
    from = new Map();
    proposals.set(plots, from);
  }
  const last = from.get(start);
  if (last && sameHomes(last.served, served)) return last.walk.slice();
  const walk = bestWalk(t, start, served);
  from.set(start, { served, walk });
  // Callers can edit a proposed round before accepting it.
  return walk.slice();
}

function bestWalk(t: Town, start: number, served: Set<number>) {
  // Mark each tile and door once per candidate. Keep the order of the additions, even for ties between loops.
  const visited = new Uint32Array(t.map.size ** 2);
  const met = new Map<number, number>();
  const homes: number[] = [];
  let turn = 0;
  const worth: Worth = (walk) => {
    turn++;
    let tiles = 0;
    homes.length = 0;
    for (const tile of walk) {
      if (visited[tile] === turn) continue;
      visited[tile] = turn;
      tiles++;
      const doors = t.homesAt.get(tile);
      if (!doors) continue;
      for (const home of doors) {
        if (met.get(home) === turn) continue;
        met.set(home, turn);
        homes.push(home);
      }
    }
    let value = tiles * 0.01;
    for (const home of homes) value += served.has(home) ? 0.05 : 1;
    return value;
  };
  const loops = loopsFrom(t, start)
    .map((walk) => ({ walk, value: worth(walk) }))
    .sort((a, b) => b.value - a.value || a.walk.length - b.walk.length)
    .slice(0, 6);
  let best = [start];
  let bestValue = -1;
  for (const seed of [[start], ...loops.map((loop) => loop.walk)]) {
    const walk = addSideTrips(t, seed, worth);
    const value = worth(walk) - roundSteps(t, walk) * 0.0005;
    if (value > bestValue + 1e-9) {
      bestValue = value;
      best = walk;
    }
  }
  return best;
}

/** Each pair of tiles that the shortest ways do not use closes one loop. */
function loopsFrom(t: Town, start: number): number[][] {
  const distances = distancesFrom(t, start);
  const loops: number[][] = [];
  const size = t.map.size;
  for (const a of netOf(t).inOrder) {
    const steps = distances.stepsTo(a);
    if (steps < 0 || steps >= ROUND_MAX_STEPS) continue;
    for (const b of [a + 1, a + size]) {
      const nextRow = b === a + 1 && b % size === 0;
      if (b >= size * size || nextRow || !linked(t, a, b)) continue;
      if (distances.tileBefore(a) === b || distances.tileBefore(b) === a) continue;
      if (steps + distances.stepsTo(b) + 1 > ROUND_MAX_STEPS) continue;
      for (const [out, back] of [
        [a, b],
        [b, a],
      ]) {
        const walk = withoutLastStep([start, ...path(t, start, out)!, back, ...path(t, back, start)!]);
        if (roundSteps(t, walk) <= ROUND_MAX_STEPS) loops.push(walk);
      }
    }
  }
  return loops;
}

/** Adds the side trip that gives most for its length, again and again, until the round is full. */
function addSideTrips(t: Town, seed: number[], worth: Worth): number[] {
  let walk = seed;
  const back: number[] = [];
  const longer: number[] = [];
  for (let turn = 0; turn < 30; turn++) {
    const length = roundSteps(t, walk);
    const left = ROUND_MAX_STEPS - length;
    if (left < 2) break;
    const distances = distancesFromAll(t, [...new Set(walk)]);
    const value = worth(walk);
    let best: number[] | null = null;
    let bestRate = 0;
    for (const tile of netOf(t).inOrder) {
      const steps = distances.stepsTo(tile);
      if (steps <= 0 || steps * 2 > left + 2 || onFerry(t, tile)) continue;
      // Count the return trip before building the walk. Uphill and downhill do not cost the same.
      back.length = 0;
      let from = tile;
      let newLength = length + steps;
      for (let prev = distances.tileBefore(from); prev >= 0; prev = distances.tileBefore(from)) {
        newLength += stepCost(t, from, prev);
        back.push(from);
        from = prev;
      }
      if (newLength > ROUND_MAX_STEPS) continue;
      const at = walk.indexOf(from);
      longer.length = 0;
      for (let i = 0; i <= at; i++) longer.push(walk[i]);
      for (let i = back.length - 1; i >= 0; i--) longer.push(back[i]);
      for (let i = 1; i < back.length; i++) longer.push(back[i]);
      for (let i = at; i < walk.length; i++) longer.push(walk[i]);
      withoutLastStep(longer);
      const rate = (worth(longer) - value) / (newLength - length + 1);
      if (rate > bestRate + 1e-9) {
        bestRate = rate;
        best = longer.slice();
      }
    }
    if (!best) break;
    walk = best;
  }
  return walk;
}

/** Is there now a clearly better version of this round? It must still pass every building that serves it. */
export function betterRound(t: Town, beat: Beat): number[] | null {
  const crew = t.state.blds
    .filter((b) => BUILDINGS[b.kind].rounds && doorsOf(t, b).some((door) => beat.tiles.includes(door)))
    .map((b) => doorsOf(t, b));
  const starts = crew.length
    ? [...new Set(crew.flat())]
    : beat.tiles.filter((tile, i) => i % 6 === 0 && t.state.roads[tile]);
  let best: number[] | null = null;
  let most = beat.broken ? 0 : homesOfRound(t, beat).size + 1;
  for (const start of starts) {
    const walk = proposeRound(t, start, beat.id);
    const homes = homesOn(t, walk).size;
    if (homes > most && crew.every((doors) => doors.some((door) => walk.includes(door)))) {
      most = homes;
      best = walk;
    }
  }
  return best;
}

/** Which rounds would a building here serve, and does it need a new one? */
export function planRounds(
  t: Town,
  kind: Kind,
  x: number,
  y: number,
): { beats: Beat[]; fresh: number[] | null } {
  const { size, rounds } = BUILDINGS[kind];
  const doors = doorsAt(t, x, y, size);
  const touching = t.state.beats.filter((b) => !b.broken && doors.some((door) => b.tiles.includes(door)));
  if (kind === 'marketHall' && t.state.beats.some((beat) => !beat.broken)) return { beats: [], fresh: null };
  const isServed = (beat: Beat) => t.state.blds.some((b) => b.kind === kind && b.beats.includes(beat.id));
  const lacking = touching.filter((beat) => !isServed(beat)).slice(0, rounds);
  if (lacking.length || !doors.length) return { beats: lacking, fresh: null };
  let fresh: number[] = [];
  let most = -1;
  for (const door of doors) {
    const walk = proposeRound(t, door);
    const value = homesWithoutRound(t, walk) + new Set(walk).size * 0.01;
    if (value > most) {
      most = value;
      fresh = walk;
    }
  }
  return touching.length && most < 1 ? { beats: touching.slice(0, 1), fresh: null } : { beats: [], fresh };
}

function homesWithoutRound(t: Town, walk: number[]) {
  const served = new Set<number>();
  for (const beat of t.state.beats) for (const home of homesOfRound(t, beat)) served.add(home);
  return [...homesOn(t, walk)].filter((home) => !served.has(home)).length;
}

/** After a change of the streets: which rounds are cut? */
export function checkRounds(t: Town) {
  for (const beat of t.state.beats)
    beat.broken =
      beat.tiles.some((tile, i) => !linked(t, tile, beat.tiles[(i + 1) % beat.tiles.length])) ||
      turnsOnFerry(t, beat.tiles);
}

/** Automatic rounds: once a month, because the search is too slow for each street tile. True if one changed. */
export function improveRounds(t: Town): boolean {
  let changed = false;
  for (const beat of t.state.beats) {
    const better = betterRound(t, beat);
    if (!better) continue;
    beat.tiles = better;
    beat.broken = false;
    changed = true;
  }
  return changed;
}

/** Gives each service the rounds at its door, first those with the fewest services of the same kind. */
export function shareRounds(t: Town) {
  assignRounds(
    t.state.blds,
    t.state.beats,
    (b) => doorsOf(t, b),
    (beat) => homesOn(t, beat.tiles),
    (b, near) => {
      b.beats = near.map((beat) => beat.id);
    },
  );
  if (t.rules.bigTown) shareMarkets(t);
}

/** A plan asks the same question with the new doors, without changing any service. */
export function assignRounds(
  buildings: Bld[],
  beats: Beat[],
  doorsFor: (b: Bld) => number[],
  homesFor: (beat: Beat) => Iterable<number>,
  give: (b: Bld, near: Beat[]) => void,
) {
  const walkers = new Map<string, number>();
  const count = (b: Bld, beat: number) => walkers.get(b.kind + beat) ?? 0;
  const choices: Choice[] = [];
  for (const b of buildings) {
    const { rounds } = BUILDINGS[b.kind];
    if (!rounds || b.kind === 'marketHall') continue;
    const doors = doorsFor(b);
    const near = beats.filter((beat) => !beat.broken && doors.some((door) => beat.tiles.includes(door)));
    near.sort((p, q) => count(b, p.id) - count(b, q.id) || p.id - q.id);
    const chosen = near.slice(0, rounds);
    choices.push({ b, near, chosen });
    for (const beat of chosen) walkers.set(b.kind + beat.id, count(b, beat.id) + 1);
  }
  fillEmptyRounds(beats, choices, homesFor);
  for (const { b, chosen } of choices) give(b, chosen);
}

interface Choice {
  b: Bld;
  near: Beat[];
  chosen: Beat[];
}
/** Two shops can stand on one round while nobody walks the next one, although the door of one of them is on both. Then that one
 * changes, and if it was alone, a third one takes its place. So no round loses its last walker. It is only for homes that
 * nobody passes: two shops on a full round are worth more than one of them on an empty street. */
function fillEmptyRounds(beats: Beat[], choices: Choice[], homesFor: (beat: Beat) => Iterable<number>) {
  const kinds = new Map<Kind, Choice[]>();
  for (const one of choices) kinds.set(one.b.kind, [...(kinds.get(one.b.kind) ?? []), one]);
  for (const crew of kinds.values())
    for (const beat of beats) {
      if (!crew.some(({ near }) => near.includes(beat))) continue;
      const walked = new Set(crew.flatMap(({ chosen }) => chosen));
      if (walked.has(beat)) continue;
      const passed = new Set([...walked].flatMap((one) => [...homesFor(one)]));
      if ([...homesFor(beat)].every((home) => passed.has(home))) continue;
      const asked = new Set<Beat>([beat]);
      const fill = (empty: Beat): boolean => {
        for (const { near, chosen } of crew) {
          if (!near.includes(empty) || chosen.includes(empty)) continue;
          for (const [i, old] of chosen.entries()) {
            if (asked.has(old)) continue;
            asked.add(old);
            const others = crew.filter((one) => one.chosen.includes(old)).length;
            if (others < 2 && !fill(old)) continue;
            chosen[i] = empty;
            return true;
          }
        }
        return false;
      };
      fill(beat);
    }
}
