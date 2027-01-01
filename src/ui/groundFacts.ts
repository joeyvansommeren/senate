// What an empty place offers to somebody who wants to build: what it is good for, how much of it is level, the water that
// people could walk to, and its surroundings. All of it follows from the rules, and nothing is a promise.

import { BUILDINGS } from '../data/buildings';
import { BUILDABLE, DEEP, TERRAIN } from '../data/terrain';
import { BUILDING_NAMES, RIVER_WORDS, WATER_LINE, GROUND_WORDS as words } from '../data/text';
import { ROCK_CARD, ROCK_NAMES } from '../data/text/stone';
import { beautyAt, beautyWord } from '../sim/beauty';
import { pieceAt } from '../sim/beautyLayout';
import { districtAt } from '../sim/districts';
import { lowTiles } from '../sim/flood';
import { drinks } from '../sim/fountains';
import { doorsOf, dryPlaces, inside, neighbours, stepsAround, tilesIn, xyOf } from '../sim/ground';
import { loadsIn } from '../sim/pit';
import { type Field, fieldAt, isPit, pitTile } from '../sim/pitLand';
import type { Town } from '../sim/town';
import type { Kind } from '../sim/types';
import { asText } from './dom';

/** The largest building has so many tiles on each side. */
const LARGEST = Math.max(...Object.values(BUILDINGS).map(({ size }) => size));
/** The side of the largest free and level square with this tile in it. */
export function levelAround(t: Town, tile: number): number {
  const { terrain, height } = t.map;
  const isField = terrain[tile] === TERRAIN.farmland;
  const isFree = (one: number) =>
    !t.buildingAt[one] &&
    !t.state.roads[one] &&
    !pieceAt(t, one) &&
    height[one] === height[tile] &&
    (isField ? terrain[one] === TERRAIN.farmland : BUILDABLE.includes(terrain[one]));
  const [x, y] = xyOf(t, tile);
  const fits = (size: number) => {
    for (let top = y - size + 1; top <= y; top++)
      for (let left = x - size + 1; left <= x; left++) {
        const isInside = inside(t, left, top) && inside(t, left + size - 1, top + size - 1);
        if (isInside && tilesIn(t, left, top, size).every(isFree)) return true;
      }
    return false;
  };
  let most = 0;
  while (most < LARGEST && fits(most + 1)) most++;
  return most;
}

function goodFor(t: Town, tile: number, hasTool: (kind: Kind) => boolean) {
  const { terrain } = t.map;
  const beside = neighbours(t, tile).map((next) => terrain[next]);
  if (terrain[tile] === TERRAIN.farmland) return words.field;
  if (terrain[tile] === TERRAIN.meadow) return words.meadow;
  if (beside.includes(TERRAIN.clay) && hasTool('claypit')) return words.clay;
  if (beside.some((next) => DEEP.includes(next)) && (hasTool('landing') || hasTool('quay')))
    return words.bank;
  return words.homes;
}

/** The nearest well or fountain that gives water, along the streets beside this tile. */
function waterNear(t: Town, streets: number[]) {
  const reach = BUILDINGS.well.reach!;
  const found = (['fountainWall', 'fountain', 'well'] as const).flatMap((kind) => {
    const runs = t.state.blds.filter(
      (b) =>
        b.kind === kind && drinks(b) && !b.site && !b.paused && !(kind !== 'well' && dryPlaces(t).has(b.id)),
    );
    const steps = stepsAround(
      t,
      runs.flatMap((b) => doorsOf(t, b)),
      reach,
    );
    const near = streets.flatMap((street) => steps.get(street) ?? []);
    return near.length ? [{ kind, steps: Math.min(...near) }] : [];
  });
  const [best] = found.sort((a, b) => a.steps - b.steps);
  return best ? words.steps(BUILDING_NAMES[best.kind], best.steps) : words.noWater(reach);
}

/** The rows of the card, each with its name. "hasTool" says what the player can build now. */
export function groundFacts(
  t: Town,
  tile: number,
  hasTool: (kind: Kind) => boolean,
): [name: string, value: string][] {
  const { rows } = words;
  const level = levelAround(t, tile);
  const streets = neighbours(t, tile).filter((next) => t.state.roads[next]);
  const district = districtAt(t, tile);
  const facts: [string, string | false][] = [
    [rows.good, goodFor(t, tile, hasTool)],
    [rows.level, level ? words.tiles(level) : words.slope],
    streets.length ? [rows.water, waterNear(t, streets)] : [rows.street, words.noStreet],
    [rows.surroundings, t.rules.beauty && beautyWord(beautyAt(t, tile))],
    [
      RIVER_WORDS.row,
      lowTiles(t).has(tile) && (t.state.freePlay?.scenario ? WATER_LINE.seasons : RIVER_WORDS.ground),
    ],
    [rows.district, !!district && asText(district.name)],
  ];
  return facts.filter((fact): fact is [string, string] => !!fact[1]);
}

/** Rock in the land, or the pit in it: what it is, what a quarry can still cut, and since when nobody did. */
export function rockFacts(t: Town, tile: number): [name: string, value: string][] {
  const field = fieldAt(t.map, tile);
  if (!field) return [];
  const loads = loadsIn(t, field);
  const now = pitTile(t, tile);
  const isCut = now && now.floor !== 'stone';
  return [
    [ROCK_CARD.rock, ROCK_NAMES[field.rock]],
    [ROCK_CARD.left, loads ? ROCK_CARD.loads(loads) : ROCK_CARD.none],
    ...(isCut ? [[ROCK_CARD.last, lastCut(t, field)] as [string, string]] : []),
  ];
}
function lastCut(t: Town, { tiles }: Field) {
  const ages = tiles.flatMap((tile) => (isPit(t, tile) ? [pitTile(t, tile)!.age] : []));
  const age = Math.min(...ages);
  return age ? ROCK_CARD.ago(age) : ROCK_CARD.now;
}
