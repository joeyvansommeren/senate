// The animals of the house: a dog beside a door, a few hens, a goat, doves near the grain. Few, and each stays with its
// own building.
import { BUILDINGS } from '../data/buildings';
import { BUILDABLE } from '../data/terrain';
import { dug } from '../sim/ditchLine';
import { doorsOf, neighbours, tileAt, tilesOf, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { type Beast, drawBeast, GAITS } from './beasts';
import { seedOf } from './flocks';
import { isNear } from './life';
import { openAround, roam, type Tour, tourOver } from './roam';
import type { View } from './view';

type Pet = Beast & ('dog' | 'hen' | 'goat' | 'dove' | 'cow' | 'goose');
/** What a family in the north keeps in the place of these. */
const IN_NORTH: Partial<Record<Pet, Pet>> = { hen: 'goose', goat: 'cow' };
interface Yard {
  pet: Pet;
  bld: number;
  count: number;
  tour: Tour;
  x: number;
  y: number;
}
export interface Yards {
  /** As long as this text is the same, every animal keeps its yard. */
  key: string;
  yards: Yard[];
}
export const newYards = (): Yards => ({ key: '', yards: [] });

/** One home in so many has an animal, and the first numbers say which one. */
const HOMES = 13;
const AT_HOME: Pet[] = ['dog', 'hen', 'goat', 'hen'];
const FARMS: Bld['kind'][] = ['farm', 'beans', 'pigs', 'sheep'];
const DOVES: Bld['kind'][] = ['granary', 'temple'];
const COUNT: Record<Pet, number> = { dog: 1, hen: 3, goat: 1, dove: 3, cow: 1, goose: 3 };
/** Two yards with the same animal are never nearer than this, in tiles. */
const APART = 7;
/** How far they go from the first tile. */
const RANGE: Record<Pet, number> = { dog: 3, hen: 1, goat: 2, dove: 0, cow: 2, goose: 1 };

function petOf(b: Bld): Pet | undefined {
  if (b.site) return undefined;
  if (b.kind === 'plot') return b.live ? AT_HOME[seedOf(b) % HOMES] : undefined;
  if (FARMS.includes(b.kind)) return seedOf(b) % 3 ? 'hen' : 'goat';
  return DOVES.includes(b.kind) ? 'dove' : undefined;
}

export function yardOf(t: Town, b: Bld, pet: Pet): Yard | undefined {
  const isStreet = (tile: number) => !!t.state.roads[tile];
  const isFree = (tile: number) =>
    !t.buildingAt[tile] && !isStreet(tile) && !dug(t, tile) && BUILDABLE.includes(t.map.terrain[tile]);
  const own = tilesOf(t, b);
  const level = t.map.height[tileAt(t, b.x, b.y)];
  const beside = [...new Set(own.flatMap((tile) => neighbours(t, tile)))].filter(
    (tile) => t.map.height[tile] === level,
  );
  const seed = seedOf(b);
  const pick = (tiles: number[]) => tiles[(seed >>> 5) % tiles.length];
  const free = beside.filter(isFree);
  const doors = doorsOf(t, b);
  // A dog lies on the street, a goat needs grass, and the others take what there is.
  const isOnStreet = pet === 'dog' || (pet !== 'goat' && pet !== 'cow' && !free.length);
  const places = isOnStreet ? doors : free;
  if (!places.length) return undefined;
  const isOpen = isOnStreet ? isStreet : isFree;
  const tiles = openAround(t, pick(places), RANGE[pet], isOpen).slice(0, 8);
  const [x, y] = xyOf(t, tiles[0]);
  return { pet, bld: b.id, count: COUNT[pet], tour: tourOver(t, tiles, isOpen, GAITS[pet]), x, y };
}

function findYards(t: Town): Yard[] {
  const yards: Yard[] = [];
  for (const b of t.state.blds) {
    const usual = petOf(b);
    if (!usual) continue;
    const pet = (t.map.land === 'north' && IN_NORTH[usual]) || usual;
    const size = BUILDINGS[b.kind].size;
    const isTaken = yards.some(
      (yard) => yard.pet === pet && Math.hypot(yard.x - b.x - size / 2, yard.y - b.y - size / 2) < APART,
    );
    const yard = isTaken ? undefined : yardOf(t, b, pet);
    if (yard) yards.push(yard);
  }
  return yards;
}

export function drawYards(v: View, t: Town) {
  let homes = 0;
  for (const b of t.state.blds) if (b.live && !b.site) homes++;
  const key = `${t.revision}.${homes}`;
  if (key !== v.townLife.yards.key) v.townLife.yards = { key, yards: findYards(t) };
  for (const { pet, bld, count, tour, x, y } of v.townLife.yards.yards) {
    if (!isNear(v, t, x + 0.5, y + 0.5, RANGE[pet] + 1)) continue;
    for (let i = 0; i < count; i++) {
      const seed = bld * 64 + 32 + i;
      drawBeast(v, t, `yard ${bld} ${i}`, pet, seed, roam(t, tour, GAITS[pet], seed, 0, v.life.clock));
    }
  }
}
