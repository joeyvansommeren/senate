// The words of the aqueduct, the market hall and the large baths. Panels ask here, and the names of the stages are those of
// src/data/bigTown.ts. The rules for the voice are those of freePlay.ts: dry, warm, short.

import type { FirstPipe, UpperFloor } from '../bigTown';
import { BUILDINGS } from '../buildings';
import type { SCALES } from '../posts';
import { number, plural } from './format';
import { SCALES_QUESTION } from './posts';

export const BIG_STAGES: Record<string, { name: string; gives: string }> = {
  slope: { name: 'The slope', gives: 'People sit on the grass. Room for 40.' },
  bank: { name: 'A bank of earth', gives: 'Heaped up by hand, with grass on it. Room for 40.' },
  benches: { name: 'Wooden seats', gives: 'Room for 100. The carpenter needs one month.' },
  archBenches: { name: 'Seats on arches', gives: 'Room for 100 on wood, and a shaded walk below.' },
  archTiers: { name: 'Stone seats on arches', gives: 'Room for 100, and a shaded walk below.' },
  tiers: { name: 'Stone seats', gives: 'Room for 100. Pale steps catch the light even in winter.' },
  stageWall: { name: 'The stage wall', gives: 'Room for 200. A statue stands beside the door.' },
  firstNight: { name: 'The opening', gives: 'Room for 300. The front row has a name now.' },
  spring: { name: 'Spring', gives: 'A basin of stone, and the first water.' },
  highChannel: { name: 'Channel', gives: 'More water.' },
  waterBridge: { name: 'Arches', gives: 'More water. The arches carry it over the valley.' },
  waterTower: { name: 'Water tower', gives: 'More water, and fountains and baths around this tower.' },
  twinChannel: { name: 'Second channel', gives: 'All the water of this spring.' },
  marketYard: { name: 'Yard', gives: 'One seller with grain and bread.' },
  stalls: {
    name: 'Stalls',
    gives: 'Two sellers, beans and pork. In autumn farmers bring grain that you ordered.',
  },
  fishHouse: { name: 'Fish house', gives: 'Fish, and rounds up to 12 steps away.' },
  upperFloor: { name: 'Upper floor', gives: 'Pottery and cloth, and rounds up to 16 steps away.' },
};

interface Question<Answer extends string> {
  ask: string;
  answers: Record<Answer, { name: string; gives: string }>;
}
/** By the id of the stage that asks. */
export const BIG_QUESTIONS: {
  waterTower: Question<FirstPipe>;
  upperFloor: Question<UpperFloor>;
  innScales: Question<(typeof SCALES)[number]>;
} = {
  innScales: SCALES_QUESTION,
  waterTower: {
    ask: 'Who drinks first?',
    answers: {
      streets: { name: 'The streets', gives: 'Fountains near this tower take a quarter less water.' },
      baths: { name: 'The baths', gives: 'Baths near this tower take half of their water.' },
      gardens: { name: 'The gardens', gives: 'Pools and troughs near this tower take no water.' },
    },
  },
  upperFloor: {
    ask: 'Beds or honest weights?',
    answers: {
      beds: {
        name: 'Beds for merchants',
        gives: 'Each merchant buys 3 more loads of pottery and of cloth a year. One hall is enough.',
      },
      weights: {
        name: 'An office with weights',
        gives: 'Farmers also come in winter with grain that you ordered.',
      },
    },
  },
};

const units = (n: number) => `${number(n)} water`;
const percent = (part: number) => `${Math.round(part * 100)}%`;
/** The card beside the tower in the hand. */
export const SPRING_CARD = {
  label: 'Springs for this tower',
  title: 'Which spring?',
  next: 'Tab: next',
  coins: (coins: number) => `${number(coins)} coins`,
  gives: (water: number, tiles: number) => `${units(water)}, ${tiles} tiles`,
  months: (n: number) => `${n} ${plural(n, 'month', 'months')}`,
  /** The land around the tower that lies low enough for this water. */
  land: (part: number) =>
    part > 0.99
      ? 'Reaches all land around the tower'
      : `Reaches ${percent(part)} of the land around the tower`,
  why: {
    used: 'Another aqueduct drinks this water',
    gold: 'The water runs brown from the gold washers',
    high: 'The tower stands above this spring',
    land: 'High ground or water lies between',
  },
  inWay: (what: string) => `Blocked by ${what}`,
  garden: 'A garden',
  homes: (n: number) => `${n} ${plural(n, 'home', 'homes')} here ${plural(n, 'has', 'have')} no tower now.`,
  goods: (pipes: string, wood: string, isBrick: boolean) =>
    `In five stages, with ${pipes} of ${isBrick ? 'bricks' : 'pottery'} and ${wood} of wood.`,
  build: 'Mark out this line',
  chosen: (name: string) => `${name} is chosen`,
};

export const LARGE_TIPS = {
  /** A finished hall at this place. */
  hall: (homes: number, rounds: number) =>
    `Finished, it serves ${homes} homes on ${plural(rounds, 'one round', `${rounds} rounds`)}`,
  noRound: (steps: number) => `No round within ${steps} steps`,
  /** Its first stage has a short way. */
  far: (reach: number, far: number) =>
    `The first stage reaches ${reach} steps. The nearest round is ${far} away`,
  shops: (n: number, less: number, hall: number) =>
    `${n} small ${plural(n, 'shop', 'shops')} can go then. ${plural(n, 'It wants', 'They want')} ${less} hands, the hall ${hall}`,
  bathers: (homes: number) => `${homes} of them want baths`,
  wood: (n: number) => `Burns ${n} wood a month`,
  water: (n: number, left: number) => `Takes ${n} of ${left} water`,
  /** Before a fountain in a town without baths. */
  noBaths: (left: number) => `Leaves ${left} water. Baths need ${BUILDINGS.baths.water}`,
};

export const LARGE_PANEL = {
  spring: 'Water from',
  brings: 'Brings now',
  /** Of the water of its spring. */
  ofAll: (now: number, all: number) => `${now} of ${all}`,
  after: 'After this stage',
  /** What the first pipe would save now. */
  saves: (n: number) => (n ? `Saves ${number(n)} water now.` : 'Nothing near this tower yet.'),
  /** What farmers and merchants would bring now. */
  answered: 'You chose',
  sells: 'Sells',
  rounds: 'Rounds',
  steps: (n: number) => `up to ${n} steps away`,
  spare: (n: number) =>
    `This hall does the work of ${n} small ${plural(n, 'shop', 'shops')} now. ${plural(n, 'It', 'They')} can go.`,
  show: 'Show me',
  choose: 'Choose first',
  burns: 'Burns',
  perMonth: (n: number) => `${n} wood a month`,
  takes: 'Takes',
  units,
  cold: 'The water is cold',
};
/** What the arches of the aqueduct stand on. The numbers come from the rules. */
export const PIERS = {
  ask: 'What should it stand on?',
  timber: 'Timber',
  stone: 'Stone',
  takes: (loads: string, good: string) => `${loads} of ${good}`,
  brings: (n: number) => `Brings ${number(n)} water in the end`,
};
/** The ledger: where the water comes from and where it goes. */
export const WATER_TABLE = {
  title: 'Water',
  used: (used: number, all: number) => `${number(used)} of ${number(all)} used`,
  taken: (units: number) => `${number(units)} used`,
  old: 'Old conduit',
  fountains: 'Fountains',
  baths: 'Baths',
  gardens: 'Gardens',
  dry: (n: number) => `${n} ${plural(n, 'place is', 'places are')} dry`,
};
