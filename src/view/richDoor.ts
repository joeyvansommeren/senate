// Who stands at a rich house, and where: a plan without a picture. The rules know none of these people. The places come from the
// models themselves: elitePoints.json is written by art/elite_points.py.
import { BUILDINGS } from '../data/buildings';
import { MONTH } from '../data/year';
import { today } from '../sim/calendar';
import { clientsOf, liveLevel } from '../sim/elite';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import points from './elitePoints.json';

/** Tiles from the middle of the house when its door looks to side 0, and the height in units of the models. */
export interface HousePoint {
  x: number;
  y: number;
  up: number;
  looks?: number[];
}
type Places = Record<'clients' | 'guests' | 'smoke' | 'steam', HousePoint[]> & { doorkeeper: HousePoint };
export const placesOfHouse = (level: number) =>
  (points as unknown as Record<string, Places>)[String(Math.max(1, level))];

/** From the plan of a house to the map, for each side on which its door can lie. */
function onMap([x, y]: number[], side: number): [x: number, y: number] {
  const [px, py] = [
    [x, y],
    [y, -x],
    [-x, -y],
    [-y, x],
  ][side];
  return [px, -py];
}

/** In the first days of a month the clients come with good wishes: from the second day on, for almost a week. A month has 28 days. */
const DAY = MONTH / 28;
export const CLIENTS_COME = { from: DAY, to: 7 * DAY };
const CLIENTS = { least: 2, most: 5, floorsEach: 6 };

export interface AtDoor {
  /** The name of the figure in art/elite_people.py. */
  who: string;
  x: number;
  y: number;
  /** Units of the models above the ground. */
  up: number;
  /** Where he looks, on the map. */
  dx: number;
  dy: number;
  /** The number of his place on the terrace. */
  guest?: number;
}
/** Of the family, somebody else each month. */
const FAMILY = ['senator_stand', 'lady_stand', 'elder_stand', 'daughter_stand', 'diner_stand'];
/** On the terrace of a great house. */
const GUESTS = ['diner_stand', 'lady_stand', 'musician', 'elder_stand'];
const OUT = [0, -1];
/** By level and by the side to which the house looks in the picture: these places lie behind the roof of the hall. */
const BEHIND: Record<number, Record<number, number[]>> = { 3: { 1: [2, 3], 2: [2, 3] }, 4: { 0: [1] } };
export const isBehindRoof = (level: number, side: number, guest: number) =>
  !!BEHIND[level]?.[side]?.includes(guest);

/** "side" is the side of the map on which its front door lies: see SIDES. */
export function peopleAtDoor(t: Town, b: Bld, side: number): AtDoor[] {
  const level = liveLevel(b);
  if (!level || b.site || b.change) return [];
  const half = BUILDINGS[b.kind].size / 2;
  const { doorkeeper, clients, guests } = placesOfHouse(level);
  const put = (who: string, place: HousePoint, looks = place.looks ?? OUT): AtDoor => {
    const [x, y] = onMap([place.x, place.y], side);
    const [dx, dy] = onMap(looks, side);
    return { who, x: b.x + half + x, y: b.y + half + y, up: place.up, dx, dy };
  };
  const people: AtDoor[] = [];
  if (level > 1) people.push(put('doorkeeper', doorkeeper));
  const now = t.state.tick % MONTH;
  if (now >= CLIENTS_COME.from && now < CLIENTS_COME.to) {
    const count = Math.min(
      CLIENTS.most,
      Math.max(CLIENTS.least, Math.floor(clientsOf(t, b) / CLIENTS.floorsEach)),
    );
    // The first one speaks at the door. The others wait in a row, and one of them talks to the next.
    return [
      ...people,
      ...clients.slice(0, count).map((at, i) => put(i % 3 === 2 ? 'neighbour' : 'client', at)),
    ];
  }
  people.push(put(FAMILY[(b.id + t.month()) % FAMILY.length], clients[1], OUT));
  if (level > 2) people.push(put('puppy', clients[2]));
  // Nobody eats on the roof in winter.
  if (today(t).season === 'winter') return people;
  return [...people, ...guests.map((at, i) => ({ ...put(GUESTS[i], at), guest: i }))];
}

/** Who goes for a walk from this house: on foot, and from the great domus on also in a litter. The steward goes at every level. */
export function strollerOf(b: Bld, turn: number): string {
  const walkers = ['senator', 'steward', 'lady', 'elder', 'daughter', 'diner'];
  if (liveLevel(b) > 1) walkers.push('hoop');
  if (liveLevel(b) > 2) walkers.push('litter', 'litter');
  // Five has no part in common with 6, 7 or 9, so everybody has a turn.
  return walkers[(b.id + turn * 5) % walkers.length];
}
