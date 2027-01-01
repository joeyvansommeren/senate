// What people shall say of a free town after its last rank: the question, the cards, what the guide says about each goal, and the
// last page. The numbers are in data/aims.ts.
import { AIMS, type AimId } from '../aims';
import type { CountName } from '../counts';
import { number } from './format';

export const AIM_PAGE = {
  ask: 'What shall they say of us?',
  asks: 'There is no higher rank. I have a clean wall and a full pot of paint. What shall I write on it?',
  choose: 'Choose an aim',
  later: 'Not now',
  title: 'What shall they say of this town?',
  says: 'Choose one thing. It has no last day, and a bad year takes nothing away that you have reached.',
  take: 'Choose this',
  others: 'Show the others',
  first: 'Show the first ones',
  back: 'Back to the town',
  /** In the corner and in the ledger. */
  now: 'Your aim',
  away: 'Put the aim away',
  past: 'People say',
  today: (now: number, of: number) => `Today ${number(now)} of ${number(of)}`,
  /** On a card: how it stands today, and for how long it has to last. */
  held: (now: number, of: number, months: number, good: number) =>
    `${number(of)}, for ${months} months. Today ${number(now)}${good ? `. Good months so far: ${good}` : ''}`,
  nowOf: (now: number, of: number) => `${number(now)} of ${number(of)}`,
  change: 'Change the aim',
  goodMonths: (now: number, of: number) => `${now} of ${of} months`,
  next: 'Choose the next aim',
  stay: 'Keep building',
};

export interface AimWords {
  name: string;
  /** On the card, and below the name in the corner. */
  say: string;
  /** The tool whose drawing stands on the card. */
  icon: string;
  end: { title: string; say: string; thanks: { who: string; line: string } };
}
export const AIM_WORDS: Record<AimId, AimWords> = {
  potters: {
    name: 'A town of potters',
    say: 'I want to eat in a strange town, turn the bowl over, and find our mark under it.',
    icon: 'kiln',
    end: {
      title: 'Our mark under the bowl',
      say: 'A carter paid for a broken bowl two days from here. They told him to be careful, because it was one of ours.',
      thanks: {
        who: 'A woman who stacks the kiln',
        line: 'Mercury got a whole load of our best. He did not turn one over. I watched.',
      },
    },
  },
  quiet: {
    name: 'The quiet town',
    say: 'Trees at the door, and a fountain that one can hear from bed. The carters must go round.',
    icon: 'bench',
    end: {
      title: 'One can hear the fountain',
      say: 'For two years the best doors here heard no cart. I have begun to walk on my toes, and so has the dog.',
      thanks: {
        who: 'A driver who goes round',
        line: 'It is 200 steps more for me. But my sister lives there, and now she sleeps.',
      },
    },
  },
  table: {
    name: 'Three dishes and a jug',
    say: 'Bread keeps you alive. Two more dishes and our own wine give you something to talk about.',
    icon: 'food',
    end: {
      title: 'Nobody asks what there is',
      say: 'For twelve months there were three foods on eight tables, and the wine was ours. A child has asked for plain bread.',
      thanks: {
        who: 'A man with a basket',
        line: 'I used to carry it home with one finger. Now I change hands twice.',
      },
    },
  },
  harbour: {
    name: 'Two ships of our own',
    say: 'Everybody comes here by water and goes home again. I would like to be the one who goes.',
    icon: 'slip',
    end: {
      title: 'The second one is back',
      say: 'Both ships lay at our port last night. I painted their names, and then one of them left with my ladder on board.',
      thanks: {
        who: 'The mother of a boatman',
        line: 'He tells me how the sea is. I tell him how the stairs are. We both get wet feet.',
      },
    },
  },
  families: {
    name: 'The good families',
    say: 'Two great houses, and streets behind them where people live well too. I would not want only the first.',
    icon: 'elite',
    end: {
      title: 'Two gates and many doors',
      say: 'The two great families greet each other now. They do it from their own side of the street, and so does everybody else.',
      thanks: {
        who: 'A weaver from the second row',
        line: 'They asked for my cloth. I told them that there is a list. They are on it.',
      },
    },
  },
  work: {
    name: 'For a hundred years',
    say: 'Two great things, finished. Somebody will sit in their shade who has never heard of you or me.',
    icon: 'camp',
    end: {
      title: 'They stand',
      say: 'The builders took down the last rope. Nobody went home. A boy put his hand on the stone to see if it was warm.',
      thanks: {
        who: 'A builder from the camp',
        line: 'My part is on the back, near the bottom. I have shown it to everybody.',
      },
    },
  },
};

export interface GoalWords {
  /** In the list. */
  text: string;
  say: string;
  task: string;
  /** For a goal that lasts, while all is well. */
  ready?: string;
}
const of = (id: AimId, count: CountName) => AIMS[id].find((goal) => goal.count === count)!.of;
export const GOAL_WORDS: Partial<Record<CountName, GoalWords>> = {
  'made:pottery': {
    text: 'Loads of pottery in twelve months',
    say: 'A bowl for every table here is a craft. A bowl for somebody we never met is a name.',
    task: 'Place another Kiln. It needs clay, wood and a partner who buys.',
  },
  partners: {
    text: 'Partners who bought this year',
    say: 'The same two carts come each year. I know their donkeys better than their drivers.',
    task: 'Build a Gate inn or a Port. Sell each partner a load in one year.',
  },
  'feast:mercury': {
    text: 'The feast of Mercury with an offering',
    say: 'Mercury looks after everybody who buys, who sells, or who says that it was broken already.',
    task: 'Open the Temple of Mercury. Bring him an offering before 15 May.',
  },
  quietFine: {
    text: 'Homes in Fine places without carts',
    say: 'Some doors have roses and a cart. They wash the roses each evening.',
    task: `Make ${of('quiet', 'quietFine')} homes Fine with gardens. Keep carts away from their doors.`,
    ready: 'Keep it so. I count on the first day of each month.',
  },
  'feast:venus': {
    text: 'The feast of Venus with an offering',
    say: 'Our roses grow for nothing. Some people think that Venus should be told about it, in case she stops.',
    task: 'Open the Temple of Venus. Bring her an offering before 23 April.',
  },
  'made:wine': {
    text: 'Loads of our own wine in twelve months',
    say: 'Water goes with every dish. That is the trouble with it.',
    task: 'Place a Wine press near a hill. Plant vines around it.',
  },
  threeFoods: {
    text: 'Homes with three foods',
    say: 'I looked into the pots on one street. It was bread, and then bread, and then an invitation.',
    task: 'Bring bread and two other foods to the same Food shop. Keep some of each.',
    ready: 'Keep the shops full. I count on the first day of each month.',
  },
  'stages:port': {
    text: 'Stages of the port, up to its crane',
    say: 'Four men carry one block off a boat. Three of them carry it, and one tells them how.',
    task: 'Place a Port. Finish its pier, its store and its crane.',
  },
  ownShips: {
    text: 'Trading ships of our own',
    say: 'I asked a captain if I could steer. He asked if I could swim.',
    task: 'Place a Shipyard. Build two ships that carry goods.',
  },
  leftOver: {
    text: 'Coins left over in twelve months',
    say: 'The chest is full each March and empty each June. I have asked June about it.',
    task: 'Open Money. Earn more or spend less. Loans and gifts do not count.',
  },
  greatHouses: {
    text: 'Houses at Great domus or better',
    say: 'They have a gate, a court and somebody who says that they are out. The garden is missing.',
    task: 'Place a Domus plot. Click a house to see what its next level asks.',
  },
  'people:3': {
    text: 'People in Comfortable homes',
    say: 'Behind the great gates are the other doors. I paint those too, and I paint more of them.',
    task: 'Click a Decent home. Bring what it still asks for.',
  },
  greatWorks: {
    text: 'Great works, finished',
    say: 'We have built many things that we needed. I would like to see two that we only wanted.',
    task: 'Choose a great work. Place a Builders’ camp near it.',
  },
};
