// Fields of rock: stone that lies in the land near a slope or a mountain, each with a shape of its own. A yard within some
// steps cuts it tile by tile. Each keeps one tile away from any change of height, because the edge of a cliff curves, and a pit
// would break it. No side is only one tile long, because a pit with such teeth looks like a saw. None lies where a new player
// builds his first homes, or near a spring, where an aqueduct begins. A small field has one floor and more tiles, a wide one has a second floor in its middle. "#" is
// rock, and the first letter of the first row lies at x, y.
import { BUILDINGS } from './buildings';
import { annualHands, type Rock } from './stone';
import { MONTH } from './year';

export interface RockField {
  rock: Rock;
  x: number;
  y: number;
  rows: string[];
}
export const ROCK_FIELDS: Record<string, RockField[]> = {
  'arretium-open': [
    {
      rock: 'tufa',
      x: 32,
      y: 20,
      rows: ['##.....', '##.....', '#######', '..#####', '..#####', '..#####', '..#####'],
    },
    { rock: 'tufa', x: 26, y: 27, rows: ['..##...', '..##...', '#######', '#######', '#######', '#######'] },
    {
      rock: 'tufa',
      x: 16,
      y: 49,
      rows: ['###.....', '###.....', '########', '########', '...#####', '...#####'],
    },
    {
      rock: 'tufa',
      x: 25,
      y: 52,
      rows: ['....###', '....###', '#####..', '#####..', '#####..', '#####..', '#####..'],
    },
    {
      rock: 'tufa',
      x: 41,
      y: 52,
      rows: ['..######', '..######', '..######', '########', '###.....', '###.....'],
    },
  ],
  'river-mouth': [
    { rock: 'sandstone', x: 31, y: 46, rows: ['..###', '..###', '..###', '#####', '#####'] },
    { rock: 'sandstone', x: 20, y: 51, rows: ['...###', '...###', '######', '###...', '###...', '###...'] },
    { rock: 'sandstone', x: 41, y: 39, rows: ['#####..', '#####..', '#####..', '....###', '....###'] },
  ],
  faesulae: [
    { rock: 'sandstone', x: 12, y: 41, rows: ['###...', '###...', '######', '######'] },
    { rock: 'sandstone', x: 22, y: 10, rows: ['..###', '..###', '..###', '#####', '#####'] },
    { rock: 'sandstone', x: 34, y: 16, rows: ['######', '######', '...###', '...###'] },
    { rock: 'sandstone', x: 49, y: 12, rows: ['###..', '###..', '#####', '..###', '..###'] },
  ],
  comum: [
    {
      rock: 'limestone',
      x: 113,
      y: 54,
      rows: ['...#####', '...#####', '########', '########', '...#####', '...#####'],
    },
    {
      rock: 'limestone',
      x: 99,
      y: 52,
      rows: ['###.....', '###.....', '..######', '..######', '..######', '..######', '..######'],
    },
    {
      rock: 'limestone',
      x: 106,
      y: 38,
      rows: ['..##..', '..##..', '######', '######', '######', '######', '######'],
    },
    {
      rock: 'limestone',
      x: 101,
      y: 30,
      rows: ['...#####', '...#####', '...#####', '########', '########', '####....', '####....'],
    },
    {
      rock: 'limestone',
      x: 81,
      y: 94,
      rows: ['....###', '....###', '#####..', '#####..', '#####..', '#####..', '#####..', '#####..'],
    },
    { rock: 'marble', x: 74, y: 22, rows: ['...###', '...###', '...###', '####..', '####..'] },
    { rock: 'marble', x: 99, y: 12, rows: ['..###', '..###', '#####', '###..', '###..'] },
  ],
};
/** One tile gives one great block for each floor, and a block gives so many loads. */
export const PIT = {
  floors: 2,
  loads: 2,
  reach: 10,
  steps: 8,
  // Quarters of a year since the last block left the field.
  ladderQuarters: 8,
  waterQuarters: 12,
};
/** Hand-ticks for one floor of one tile, and as many for the block in the yard. Together they are the work of two loads. */
export const BLOCK_WORK = MONTH * annualHands(BUILDINGS.quarry.jobs);
