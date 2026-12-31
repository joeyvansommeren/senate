import type { PoetVisit } from '../episodes/five';
import { MONTH_NAMES } from './rules';

const atTheRiver = {
  his: 'Hilarus sent a cup from his own yard.',
  both: 'A cup came from the river with both your names on it.',
  ours: 'Hilarus sent a cup from Luna. He asked after your yard by the river.',
  unknown: 'A potter brought me a cup this morning.',
};
const atThePipe = {
  yard: 'It has a hole for a string, like the cups you paid for.',
  oven: 'I showed Gaius. He fed the potters who made our first cups.',
  home: 'I still carry my own, as we agreed.',
  unknown: 'The handle fits my thumb.',
};

export const ROAD_TROUBLE = {
  home: 'The house opposite the shrine needs a family.',
  road: 'No road reaches my door from the gate.',
  smoke: 'I came past the kiln. My clean sleeve has a black cuff now.',
  empty: 'I passed a Food shop where I could buy nothing.',
  loud: 'I could hear cart wheels at the end of my walk.',
  water: 'I saw no running fountain on my way here.',
};
export type Trouble = keyof typeof ROAD_TROUBLE;

export function poem({ gate, cups, walk, arrived }: PoetVisit) {
  const wheels = walk?.carts ? `For ${walk.carts} of them the carts kept time.` : 'I heard no wheels.';
  return {
    riverName: atTheRiver[gate ?? 'unknown'],
    cup: atThePipe[cups ?? 'unknown'],
    walkHome:
      arrived !== undefined && walk
        ? `From the gate to my door I counted ${walk.way.length - 1} steps. ${wheels} I lost a line at the fountain. I put the fountain in its place.`
        : walk
          ? 'I have yet to settle in. I shall try the walk again.'
          : 'I shall start again at the gate. Will you check the way to my room?',
  };
}

export const POET_WORDS = {
  comes: 'Ruso is at the gate. He has put his book under his arm to leave both hands free.',
  stays: (steps: number) =>
    `Ruso took ${steps} steps. He put his book on the sill and went back for a drink.`,
  reads: (people: number) => `Neighbours at Ruso’s reading, ${people}. He left a space for the last word.`,
  book: (month: number) => `Open the Theatre. Choose ${MONTH_NAMES[month - 1].slice(0, 3)}, then A reading.`,
  late: 'The next open date falls after the count. We can count again a year later.',
  paid: 'The first pottery sale counts when the cart leaves through the gate.',
  sales: 'Check the Kiln and the cart road to the Store.',
  grain: 'Check the cart road from the gate to the Granary.',
};

export const POET_GUIDE = {
  theatre: {
    say: 'A new theatre needs a reading of its own.',
    task: 'Build a Theatre beside a street.',
    tool: 'theatre',
  },
  theatreRoad: {
    say: 'The players need a cart road. Earlier readings here count again when the road returns.',
    task: 'Join the Theatre to the gate.',
    tool: 'street',
  },
  home: {
    say: ROAD_TROUBLE.home,
    task: 'Replace the House plot. Bring the family food and water.',
    tool: 'plot',
  },
  settling: {
    say: 'The plot is there. Ruso needs a family to take him in.',
    task: 'Check the food supply and wait for a family.',
  },
  clear: {
    say: 'Tertia needs the whole plot for her house.',
    task: 'Use Remove to clear the marked spot.',
    tool: 'remove',
  },
  remove: {
    say: 'Another kiln stands off the walk. The old one still opens onto it.',
    task: 'Use Remove on this Kiln or change the road.',
    tool: 'remove',
  },
  road: {
    say: 'No road reaches Ruso’s door.',
    task: 'Join his house to the gate with Street.',
    tool: 'street',
  },
  building: {
    say: 'The builders are at the fountain. Ruso needs it running when he passes.',
    task: 'Check the Fountain when the builders finish.',
  },
  stage: {
    say: 'The first stage of the Theatre must be ready before you can book a reading.',
    task: 'Open the Theatre and check the work.',
  },
  kiln: {
    say: 'A new kiln needs clay and wood. Keep its door off Ruso’s walk.',
    task: 'Build a Kiln by the Clay pit.',
    tool: 'kiln',
  },
  empty: {
    say: 'Ruso needs the Food shops on his way open and stocked.',
    task: 'Check the Food shop, its hands and its Granary.',
  },
  loud: {
    say: 'Ruso needs quiet on the last 6 steps. A cart road reaches them.',
    task: 'Choose Street, then Quiet stone, or divert the carts.',
    tool: 'street',
  },
  water: {
    say: 'Ruso needs a running fountain on the shortest road to his room.',
    task: 'Put a Fountain beside his road or change his route.',
    tool: 'fountain',
  },
} as const;

const street = {
  home: 'A family must live here.',
  road: 'No road from the gate.',
  smoke: 'A kiln opens onto the walk.',
  empty: 'A Food shop is empty or closed.',
  loud: 'Carts on the last 6 steps.',
  water: 'No running fountain on the way.',
};
export function roomLine({ way, problem }: { way?: number[]; problem?: Trouble }) {
  const length = way ? ` ${way.length - 1} steps from the gate.` : '';
  return `Ruso’s room.${length} ${problem ? street[problem] : 'Water on the way. Quiet at the door.'}`;
}
