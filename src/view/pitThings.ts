// What stands in a pit: its men, their wedges and the ladders. The ground of the pit, its walls and its edge are drawn as
// ground. Everything here asks surfaceAt for its height, so it stands on the floor that is there.
import { PIT } from '../data/rockFields';
import type { Rock } from '../data/stone';
import { xyOf } from '../sim/ground';
import { type Gang, gangOf } from '../sim/pit';
import { pitTile, rockFieldsOf } from '../sim/pitLand';
import type { Town } from '../sim/town';
import { headingTo, type Point } from './camera';
import type { Thing } from './landThings';
import { chance } from './life';
import { type PitLand, pitLandOf } from './pitShape';
import { workBeat } from './poses';
import { rockNumber, stoneOf } from './rockKinds';
import type { View } from './view';

// ---------- the rock ----------
/** The number of the rock in the field nearest to this tile: a great block may lie there after its yard is gone. */
export function rockNear(t: Town, tile: number): number {
  const [x, y] = xyOf(t, tile);
  let best: Rock | undefined;
  let nearest = Number.POSITIVE_INFINITY;
  for (const { rock, tiles } of rockFieldsOf(t.map))
    for (const one of tiles) {
      const [a, b] = xyOf(t, one);
      const far = Math.hypot(a - x, b - y);
      if (far < nearest) [nearest, best] = [far, rock];
    }
  return best ? rockNumber(best) : stoneOf(t);
}

// ---------- the ladders ----------
interface Ladder {
  tile: number;
  side: number;
}
const known = new WeakMap<Town, { pit?: PitLand; ladders: Ladder[] }>();
function laddersOf(t: Town): Ladder[] {
  const pit = pitLandOf(t);
  let now = known.get(t);
  if (!now || now.pit !== pit) {
    const tiles = rockFieldsOf(t.map).flatMap((field) => field.tiles);
    const ladders = tiles.flatMap((tile) => {
      const side = pitTile(t, tile)?.ladder;
      return side === undefined || !pit || pit.quarters[tile] >= PIT.ladderQuarters ? [] : [{ tile, side }];
    });
    now = { pit, ladders };
    known.set(t, now);
  }
  return now.ladders;
}

// ---------- the men ----------
/** Tiles from the middle of his own tile towards the rock that he cuts, and then to his left. */
const BESIDE: Point[] = [
  [0.14, -0.22],
  [0.14, 0.24],
  [-0.2, 0.02],
];
/** The first men stand on the rock itself, round the block. Each looks to its middle. */
const ON_ROCK: Point[] = [
  [0.02, 0.38],
  [0.38, 0.05],
  [-0.38, -0.05],
  [0.05, -0.38],
  [0.3, 0.32],
];
/** The wedges stand so far from the middle of the tile, on the side of the men. */
const WEDGES_AT = 0.24;
interface Placed {
  at: Point;
  looks: Point;
}
export function menOfGang(t: Town, { tile, places, men }: Gang): Placed[] {
  const [x, y] = xyOf(t, tile);
  return Array.from({ length: men }, (_, i) => {
    const place = places[i % places.length];
    const slot = Math.floor(i / places.length);
    if (place === tile) {
      const [dx, dy] = ON_ROCK[(slot + i) % ON_ROCK.length];
      const looks: Point = Math.abs(dx) > Math.abs(dy) ? [-Math.sign(dx), 0] : [0, -Math.sign(dy)];
      return { at: [x + 0.5 + dx, y + 0.5 + dy], looks };
    }
    const [a, b] = xyOf(t, place);
    const looks: Point = [x - a, y - b];
    const [on, aside] = BESIDE[slot % BESIDE.length];
    return {
      at: [a + 0.5 + looks[0] * on + looks[1] * aside, b + 0.5 + looks[1] * on - looks[0] * aside],
      looks,
    };
  });
}

/** Milliseconds of one of the four pictures with a pick and with a lever, and of the six with a long hammer. */
const [PICKS, PRIES, STRIKES] = [230, 520, 170];
/** A lever goes down and comes back. */
const PRY = [0, 1, 2, 3, 1];
function poseOf(does: Gang['does'], clock: number, seed: number) {
  if (does === 'wedge') return `Psledge_${workBeat(clock, STRIKES, seed)}`;
  if (does === 'lever') return `Ppry_${PRY[Math.floor(clock / PRIES + chance(seed, 3) * 5) % PRY.length]}`;
  // Four pictures of the pick in the time of six: he looks at his cut for a moment.
  const beat = workBeat(clock, PICKS, seed);
  return `Ppitpick_${beat > 3 ? 0 : beat}`;
}

/** On these sides of the picture the land stands before who is in the pit: see pitTile for the order of its walls. */
const NEAR = [1, 2];
/** The places where the player sees a whole man come first, and the others only when there are more men. */
function inSight(v: View, t: Town, places: number[]) {
  const hidden = (tile: number) =>
    (pitTile(t, tile)?.walls ?? []).filter((isWall, side) => isWall && NEAR.includes((side + v.turn) % 4))
      .length;
  return [...places].sort((a, b) => hidden(a) - hidden(b));
}

export function pitThings(v: View, t: Town): Map<string, Thing> {
  const things = new Map<string, Thing>();
  for (const { tile, side } of laddersOf(t)) {
    const [x, y] = xyOf(t, tile);
    const name = `pitladder_1_0_${(side + v.turn) % 4}`;
    things.set(`ladder${tile}`, { name, x: x + 0.5, y: y + 0.5, shade: `${name}_s` });
  }
  for (const b of t.listOf('quarry', ['quarry'])) {
    const gang = gangOf(t, b);
    if (!gang) continue;
    const { tile, places, does } = gang;
    const [x, y] = xyOf(t, tile);
    if (does !== 'pick') {
      const [a, c] = xyOf(t, places[0]);
      const [dx, dy] = [a - x, c - y];
      const name = `pitwedges_1_0_${((dx ? 1 : 0) + v.turn) % 2}`;
      things.set(`wedges${b.id}`, {
        name,
        x: x + 0.5 + dx * WEDGES_AT,
        y: y + 0.5 + dy * WEDGES_AT,
        shade: `${name}_s`,
      });
    }
    menOfGang(t, { ...gang, places: inSight(v, t, places) }).forEach(({ at, looks }, i) => {
      const name = `${poseOf(does, v.life.clock, b.id * 8 + i)}_${headingTo(v, ...looks)}`;
      things.set(`gang${b.id}.${i}`, { name, x: at[0], y: at[1] });
    });
  }
  return things;
}
