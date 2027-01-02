// The opening cards, the guide, the goals and the end of each episode.
// Notices, deeds and hints are in notices.ts. A line has at most 25 words, a task at most 12.
import type { Good, Kind } from '../../sim/types';
import { BUILDINGS } from '../buildings';
import { DEBT, GOALS_ONE, STEP_COUNTS_ONE, WEDDING } from '../episodes/one';
import { GOALS_TWO, ORDER, STEP_COUNTS_TWO } from '../episodes/two';
import { FIRING } from '../goods';
import { RUIN } from '../rules';
import { number, plural } from './format';
import { aBuilding, inSentence, verbOf, WAITING } from './rules';

export * from './notices';

const steps = (kind: Kind) => BUILDINGS[kind].reach;

// ---------- the opening cards ----------
/** Who you are, what happens, what to do first. */
export const CARD_TEXTS: Record<1 | 2, string[]> = {
  1: [
    'You are Vibius Figulus. Yesterday you became free. Figulus means potter. You kept the name.',
    `The old master wants ${DEBT.coins} coins within three years. Six families came with you. One has already hung the washing out.`,
    'I paint the signs here. I have finished the one for the gate. Draw a street from there past your house.',
  ],
  2: [
    'March 27 BCE. You can see your kiln from across the river now. Two people learnt to swim.',
    `Pisae offers ${ORDER.reward} extra coins for ${ORDER.loads} loads of pottery before 1 October. Gaius says you cannot eat pottery.`,
    `Place house plots now. On 1 December I count ${GOALS_TWO.people} people, ${GOALS_TWO.foodMonths} months of food and a roof for Ceres. We can try again.`,
  ],
};

// ---------- the guide ----------
export interface StepWords {
  /** One thought. */
  say: string;
  /** One task, without jokes. */
  task: string;
  /** Instead of "say", when the player had this and it is gone. */
  again?: string;
  /** Other tasks inside the same step. */
  [more: string]: string | undefined;
}

export const STEP_WORDS = {
  // Episode 1
  street: {
    say: 'I left room for an arrow on the sign. I was waiting to see which way the street would go.',
    task: `Draw a street from the gate past your house. ${STEP_COUNTS_ONE.streets} tiles.`,
    again: 'The street is cut. Your house and the gate no longer speak to each other.',
  },
  plots: {
    say: 'The six families sit on their bags. One of them brought a door, to be sure.',
    task: `Place ${STEP_COUNTS_ONE.plots} house plots along the street. You can drag.`,
    again: 'A plot is gone. A family stands beside its bags again.',
  },
  well: {
    say: `People walk to water. They walk ${steps('well')} steps for it, and not one more. They count.`,
    task: 'Place a well. A tick marks each home that can reach it.',
    again: 'The well is gone. Everybody noticed before breakfast.',
    more: 'Some plots have no water. Place another well close to them.',
  },
  food: {
    say: 'You walk to water. Food walks to you: a man, a basket and a loud voice.',
    task: 'Place a food shop near your house.',
    again: 'The food shop is gone. The man with the basket looks at me.',
    fetch: 'The shop needs grain or bread. Check its cart.',
    round: 'The shop has no round. Draw one along its street.',
    far: 'No cart route. Place a food shop near your house.',
  },
  plain: {
    say: 'He walks the same round every month. The dogs know it by heart.',
    task: 'Wait for the first Plain home. Press 1 to see the round.',
  },
  clay: {
    say: 'Your hill is good clay. The old master sold it to you as a bad field.',
    task: 'Place a clay pit beside the clay and beside a street.',
    again: 'The clay pit is gone. The hill is pleased. The kiln is not.',
  },
  wood: {
    say: 'A kiln eats wood day and night, and has never said thank you.',
    task: 'Place a forester close to the oak wood.',
    again: 'No forester, no wood. The trees look relaxed.',
  },
  store: {
    say: 'Clay on one side, wood on the other, and nobody remembers where.',
    task: 'Place a store near your house, beside the street.',
    again: 'The store is gone. Everything it held is now under the sky.',
    fill: 'Wait until the store holds clay and wood.',
  },
  firing: {
    say: 'Clay, wood, fire. Then we open the door and act as if we expected it.',
    task: `Wait for the first firing. It takes ${FIRING.months} months.`,
  },
  sale: {
    say: 'Pottery. Red bowls, and most of them round. Pisae has a man for that.',
    task: 'Wait for the merchant. He comes on the first of the month.',
  },
  grow: {
    say: 'I ruled two columns on the board. People on the left. Loads of pottery on the right.',
    task: `${GOALS_ONE.plainPeople} people in Plain homes, and ${GOALS_ONE.potteryLoads} loads to Pisae.`,
    people: `Place more plots, with water and food. ${GOALS_ONE.plainPeople} people in Plain homes.`,
  },

  // Episode 2
  families: {
    say: 'More families stand at the gate. They heard about the roofs.',
    task: `Place more plots, up to ${STEP_COUNTS_TWO.plots} homes. The fields will need hands.`,
  },
  ford: {
    say: 'The good soil lies south of the river. The river allows one ford, and no discussion.',
    task: 'Draw a street over the ford to the farmland.',
    again: 'The street to the fields is cut. It is very quiet over there.',
  },
  farms: {
    say: 'Two farms, before May. Wheat does not accept excuses. I know a man who tried.',
    task: `Place ${STEP_COUNTS_TWO.farms} farms on the farmland.`,
    again: 'A farm is gone. The wheat did not move with it.',
  },
  granary: {
    say: 'Near the fields, the harvest is quick. Near the shops, the bread is quick. You pay for one.',
    task: 'Place a granary: near the fields, or near the shops.',
    again: 'The granary is gone. The wheat has no address now.',
  },
  plates: {
    say: 'Now Pisae. The merchant has already practised his disappointed face.',
    task: `Send ${ORDER.loads} loads before 1 October.`,
  },
  harvest: {
    say: 'Your potters are also your farm hands. They have noticed what month it is.',
    task: 'Open the ledger. Choose who goes to the fields.',
    grow: 'Wait for June. Keep the farms at work.',
  },
  bread: {
    say: 'Porridge is honest food. But nobody ever ran down the street for porridge.',
    task: 'Place a bakery near the granary.',
    again: 'The bakery is gone. The smell stayed one more day.',
    bake: 'Wait for the first bread.',
  },
  conduit: {
    say: 'The Old conduit lies on the ridge. The Etruscans dug it, and never sent a bill.',
    task: 'Click the Old conduit. Start the first stage.',
    next: 'Click the Old conduit again. Start the next stage.',
  },
  decent: {
    say: 'Water at the corner, pottery on the table, and now somebody asks for a mirror.',
    task: 'Place a fountain near the homes. The Old conduit feeds it.',
    shrine: 'Place a shrine near the same homes.',
    goods: 'Place a pottery shop on the round of these homes.',
    bakery: 'Place a bakery. Decent homes want bread.',
    plates: 'The pottery shop needs plates. Check its cart.',
    wait: 'Wait for the first Decent home. Press 3: who misses what?',
  },
  temple: {
    say: 'A woman brought the first handful of wheat for Ceres. She asked me where to put it.',
    task: 'Place the temple of Ceres on flat ground beside a street.',
    again: 'The temple is gone. I would not mention it near the fields.',
    start: 'Click the temple. Start with the altar.',
  },
  roof: {
    say: 'The carpenter drew the roof in the dust for me. I had to stand well back.',
    task: 'Build the temple up to its roof, stage by stage.',
    next: 'Click the temple. Start the next stage.',
  },
  count: {
    say: 'On 1 December I count the people and the food. For the roof I only have to look up.',
    task: `1 December: ${GOALS_TWO.people} people, ${GOALS_TWO.foodMonths} months of food, the roof.`,
    people: `Place more homes. I count ${GOALS_TWO.people} people on 1 December.`,
    food: `Fill the granary. I count ${GOALS_TWO.foodMonths} months of food on 1 December.`,
  },
} satisfies Record<string, StepWords>;
export type StepId = keyof typeof STEP_WORDS;

/** Tasks for each step, while something that you placed does not work yet. */
export const WAIT_WORDS = {
  site: 'Wait until it is built.',
  hands: (kind: Kind) =>
    `${kind === 'family' ? 'Your kiln' : `The ${inSentence(kind)}`} ${verbOf(kind, 'has', 'have')} too few hands. Place more house plots.`,
  paused: 'You paused it. Click it and let it work.',
  street: (kind: Kind) =>
    `Draw a street to ${kind === 'family' ? 'your kiln' : `the ${inSentence(kind)}`}. The builders come with carts.`,
  families: 'Plots stand empty. Check water and food for new families.',
};

/** The street is there, but not all of it. */
export const GAP_TASK = (tiles: number) =>
  `A gap in your street: ${tiles} ${plural(tiles, 'tile is', 'tiles are')} missing. Close it.`;

/** The free offer of episode 1. */
export const PAVING_WORDS = {
  offer: 'A road builder waits here: his mule is lame. For bread and a bed he paves one street.',
  ways: { gate: 'From gate to kiln', homes: 'Before the homes' },
  done: 'The mule walks again, and the road builder with it. He left us the stones.',
};

/** What a running stage waits for, and what helps. */
export const STAGE_WAITS = {
  works: (months: number) => `The builders are at work. ${months} ${plural(months, 'month', 'months')} left.`,
  hands: (hands: number) => `This stage needs ${hands} hands. Place plots, or pause a workshop.`,
  lend: (hands: number) => `This stage needs ${hands} hands. Pause a workshop until it stands.`,
  families: (hands: number) => `This stage needs ${hands} hands. Check the empty plots.`,
  merchant: (coins: number) => `The next stage costs ${coins} coins. Check your sales.`,
  /** The second sentence of these two is one of STAGE_HELP. */
  coins: (coins: number, help: string) => `The next stage costs ${coins} coins. ${help}`,
  goods: (good: Good, units: number, help: string) => `${WAITING.stage([[good, units]])}. ${help}`,
};
const itsName = (kind: Kind) => (kind === 'family' ? 'Your kiln' : `The ${inSentence(kind)}`);
/** What helps when a good is lacking. "kind" is its workshop. */
export const STAGE_HELP = {
  carts: () => 'It is on its way.',
  slow: () => 'It comes, but slowly.',
  store: () => 'It needs a store.',
  more: (kind: Kind) => `Another ${inSentence(kind)} helps.`,
  first: (kind: Kind) => `Place ${aBuilding(kind)} for it.`,
  site: (kind: Kind) => `The ${inSentence(kind)} ${verbOf(kind, 'is', 'are')} unfinished.`,
  paused: (kind: Kind) => `Open ${kind === 'family' ? 'your kiln' : `the ${inSentence(kind)}`} again.`,
  street: (kind: Kind) => `${itsName(kind)} ${verbOf(kind, 'needs', 'need')} a street.`,
  hands: (kind: Kind) => `${itsName(kind)} ${verbOf(kind, 'needs', 'need')} hands.`,
  /** The workers are at the harvest. */
  fields: () => 'Its people cut the wheat.',
  families: () => 'Check the empty plots.',
  people: () => 'More homes bring more hands.',
} satisfies Record<string, (kind: Kind) => string>;
/** The plates that each episode still has to send, with one of STAGE_HELP. */
export const MORE_PLATES: Record<1 | 2, (help: string) => string> = {
  1: (help) => `Send ${GOALS_ONE.potteryLoads} loads to Pisae. ${help}`,
  2: (help) => `Send ${ORDER.loads} loads before 1 October. ${help}`,
};

/** Food goes before everything else. */
export const HUNGER_WORDS = {
  say: 'I like a full street. I like a full granary more.',
  farm: (fed: number) => `The fields feed ${fed} people. Place another farm on the farmland.`,
  granary: 'The stores cannot hold food for all. Place another granary.',
  shop: 'Some homes get no food. Place another food shop near them.',
  empty: 'Some homes are hungry. Check the food on the shelves.',
  tooFar: (tiles: number) =>
    `Food is ${tiles} tiles away. This cart reaches ${BUILDINGS.food.fetch}. Try a shortcut.`,
  coming: 'Some homes are hungry. Check the food seller’s round.',
  buy: 'Food runs short. In the ledger, let the merchant sell more grain.',
  wait: 'Food runs short. Place no new plots for now.',
};

/** All that he wants to count is there before December. */
export const READY_WORDS = {
  say: 'My brush is clean, my fingers are warm, and everything is there. I only wait for the date.',
  task: 'I can count now, or on 1 December.',
};

/** After the last goal. */
export const AFTER_WORDS: Record<1 | 2, { say: string; task: string }> = {
  1: {
    say: 'I used to give directions from the gate. Now I give them from your kiln.',
    task: 'Go on to the next episode, or stay a while.',
  },
  2: {
    say: 'Gaius brought me a loaf while I was counting. I left it off the list.',
    task: 'Go on to the coast, or stay a while.',
  },
};

// ---------- goals ----------
export const GOAL_WORDS = {
  plainPeople: 'People in Plain homes',
  pottery: 'Loads of pottery to Pisae',
  debt: `The ${DEBT.coins} coins are paid within three years`,
  settled: 'Settled homes',
  people: 'People on 1 December',
  food: 'Months of food on 1 December',
  roof: 'Stages of the temple, up to the roof',
  order: 'Loads to Pisae before 1 October',
  wedding: 'Loads for the wedding, before 1 June',
  opening: 'The temple is open',
} satisfies Record<string, string>;
export type GoalId = keyof typeof GOAL_WORDS;

export const GOAL_DETAILS = {
  wedding: `Rufa’s wedding in Pisae. Her father offers ${WEDDING.reward} extra coins for ${WEDDING.loads} loads of pottery before 1 June.`,
  order: `Pisae offers ${ORDER.reward} extra coins for ${ORDER.loads} loads of pottery before 1 October.`,
};

// ---------- the debt ----------
export const DEBT_END = {
  open: `You still owe the old master ${DEBT.coins} coins. Keep building to pay him yourself, or he takes them before the next episode.`,
  paid: `The old master has his ${DEBT.coins} coins. The receipt is above the door.`,
  aim: `Pay the old master ${DEBT.coins} coins`,
};
export const PAY_DEBT = {
  button: `Pay the old master ${DEBT.coins} coins`,
  none: 'There is no debt. Enjoy the feeling.',
  short: (coins: number) => `The debt is ${DEBT.coins} coins, in one piece. You have ${number(coins)}.`,
};

// ---------- the end of an episode ----------
/** "you" says what this player did. The first one that is true is used. */
export const END_WORDS = {
  1: {
    title: 'The kiln is warm',
    say: 'I painted your name above the door. It is a short name. I made the letters large.',
    you: {
      debt: 'You paid the old master. He counted the coins twice. You let him.',
      settled: `${GOALS_ONE.settledHomes} families have a vine now. Nobody plants a vine to leave next week.`,
      else: `Our first ${GOALS_ONE.potteryLoads} loads went to Pisae. The first time I painted the address I had to ask how to spell it.`,
    },
    thanks: { who: 'Tertia, second plot from the gate', line: 'The roof holds. I had a complaint ready.' },
    next: 'One day there will be a letter from Pisae. Keep a little room beside the kiln.',
  },
  2: {
    title: 'Winter may come',
    say: `At least ${GOALS_TWO.foodMonths} months of food. I ran a finger down the list to see where winter ended.`,
    you: {
      both: 'Pisae got its pottery, and Ceres got her temple. I was sure that you had to choose.',
      temple: 'Ceres has a roof. Her doors are open. I went in to tell her how much food we have.',
      order: 'Pisae got its pottery on time. I kept a bowl for the count.',
      else: 'You fed the town and put a roof over Ceres. Nobody had painted that on a wall, so I did.',
    },
    thanks: {
      who: 'Gaius, baker',
      line: 'I said that nobody can eat pottery. I still say it. But the bowls are good.',
    },
    next: 'Your mark is on tables in Pisae now. Somebody there asks who you are.',
  },
};
export const END_NUMBERS = {
  months: 'Months',
  people: 'People',
  coins: 'Coins',
  food: 'Months of food',
} satisfies Record<string, string>;

export const RUIN_WORDS = {
  title: 'The kiln is closed',
  say: `More than ${number(-RUIN)} coins of debt. The old master locked the door. He was very polite about it.`,
  task: 'Return to 1 January and choose what can wait.',
  button: 'Back to 1 January',
};

/** The same end, for a town without people and without credit. */
export const EMPTY_TOWN =
  'Nobody lives here, and nobody lends us the price of a plot. I have no one to paint for.';
