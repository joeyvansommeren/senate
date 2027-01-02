// The land of the north, as a program of its own: see src/view/lands.ts. build.ts gives it only the rows of its own pictures.
import ground from '../../art/north_ground.json';
import { sheets } from '../../art/out/roofs-north.json';
import address from '../../art/out/roofs-north.webp';
import rows from '../../art/out/sprites.json';
import type { GroundColours, SeasonRamp } from '../data/look';
import { NORTH_TEST } from '../data/maps/north';
import { NORTH_PLANTS } from '../data/plantsNorth';
import { NORTH_CARDS, NORTH_NAMES } from '../data/text/northCards';
import type { FarLand, Kit } from '../view/lands';
import { makeNorthLand } from '../view/northLand';
import { northName, thingOf } from '../view/northNames';

const numbers = (ramp: string[][]) =>
  ramp.map((row) => row.map((c) => Number.parseInt(c.slice(1), 16))) as SeasonRamp;
/** The artist wrote them by name, and only those that differ: see art/north_ground.py. */
const colourOf = (italy: GroundColours, i: number): GroundColours => {
  const own = (ground.rows as Record<string, { ramp?: string[][]; rest: string[][] }>)[ground.order[i]];
  if (!own) return italy;
  return { ...italy, ...(own.ramp && { ramp: numbers(own.ramp) }), rest: numbers(own.rest) };
};

export const makeNorth = (kit: Kit): FarLand => ({
  ...makeNorthLand(kit),
  rows,
  roofs: { address, sheets },
  maps: [NORTH_TEST],
  colours: kit.GROUND_COLOURS.map(colourOf),
  plants: NORTH_PLANTS,
  cards: NORTH_CARDS,
  names: NORTH_NAMES,
  nameOf: northName,
  thingOf,
});
globalThis.makeLand = makeNorth;
