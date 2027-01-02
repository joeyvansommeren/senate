// Lands outside Italy. All that only one of them needs, its map, its table of pictures, its colours, its words and how its trees stand,
// is a program of its own in the page, and on a website a file of its own: see src/lands. It comes with the first town that lies there,
// so a town in Italy never pays for it.
import table from '../../art/out/sprites.json';
import { GROUND_COLOURS, type GroundColours } from '../data/look';
import { MAPS } from '../data/maps';
import { FAR_MAPS } from '../data/maps/far';
import type { NORTH_PLANTS } from '../data/plantsNorth';
import type { CardText } from '../data/text/cards';
import type { NorthThing } from '../data/text/northCards';
import { pieceAt } from '../sim/beautyLayout';
import { inside, neighbours, tileAt } from '../sim/ground';
import type { Land, MapDef } from '../sim/types';
import { SIDES } from './camera';
import { cutsOf } from './ditchLook';
import { shapeOf } from './height';
import { isWet } from './moods';
import type { makeNorthLand } from './northLand';
import { addRoofs, type Roofs } from './snowRoofs';
import { pictureSide } from './tiles';

/** What a land takes from the game. The game remembers the shape of a map, so nobody else may bring a second copy of that. */
const kit = () => ({
  ...{ GROUND_COLOURS, SIDES, cutsOf, inside, isWet },
  ...{ neighbours, pictureSide, pieceAt, shapeOf, tileAt },
});
export type Kit = ReturnType<typeof kit>;
export interface FarLand extends ReturnType<typeof makeNorthLand> {
  maps: MapDef[];
  /** The places of its own pictures on the sheets. */
  rows: Record<string, number[]>;
  roofs: Roofs;
  /** In the order of GROUND_COLOURS. */
  colours: GroundColours[];
  plants: typeof NORTH_PLANTS;
  cards: Record<string, CardText>;
  names: Record<string, string>;
  /** What its card is called, for a tree or an animal of its own. */
  thingOf: (name: string) => NorthThing | undefined;
  /** Which of its pictures stands in the place of this one of Italy. */
  nameOf: (name: string) => string;
}

const lands = new Map<Land, FarLand>();
/** Undefined for a map of Italy. */
export const landOf = ({ land }: Pick<MapDef, 'land'>) => land && lands.get(land);
/** Does this map still have to come? */
export const isFar = (map: string) => Object.hasOwn(FAR_MAPS, map) && !lands.has(FAR_MAPS[map]);

declare global {
  /** A land puts itself here as soon as its program runs. */
  var makeLand: ((kit: Kit) => FarLand) | undefined;
}
export function addLand(land: Land, make: (kit: Kit) => FarLand) {
  if (lands.has(land)) return;
  const far = make(kit());
  lands.set(land, far);
  Object.assign(table, far.rows);
  MAPS.push(...far.maps);
  addRoofs(far.roofs);
}
/** Lands on their way. Who asks while one comes waits for the same. */
const coming = new Map<Land, Promise<void>>();
/** Brings the land of this map. Until it is here nobody may read a town that lies there. */
export async function bringLand(map: string) {
  if (!isFar(map)) return;
  const land = FAR_MAPS[map];
  let way = coming.get(land);
  if (!way) {
    // After a failure the next one may try again.
    way = take(land).finally(() => coming.delete(land));
    coming.set(land, way);
  }
  await way;
}
async function take(land: Land) {
  const packed = await globalThis.pageParts!.takePicture(land);
  const code = document.createElement('script');
  code.textContent = await new Response(
    packed.stream().pipeThrough(new DecompressionStream('deflate-raw')),
  ).text();
  document.head.append(code);
  code.remove();
  addLand(land, globalThis.makeLand!);
}

let choices = 0;
/** The player opens something now. What he chose before and what still waits for its land never comes on the screen. */
export const newChoice = () => ++choices;
/** Goes on when the land of this map is here, if he has chosen nothing else since then. */
export async function whenHere(map: string, go: () => void) {
  const mine = newChoice();
  await bringLand(map);
  if (mine === choices) go();
}
