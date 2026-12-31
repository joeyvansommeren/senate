// What the sign writer paints on the wall: events, warnings, deeds and hints.
// Rules for his voice: dry, warm, short. At most 25 words. One line in three may be funny.
// He never jokes about hunger, and never about what the potter was before he was free.

import { BUILDINGS } from '../buildings';
import type { Deed } from '../deeds';
import { DEBT, WEDDING } from '../episodes/one';
import { GOALS_TWO, ORDER } from '../episodes/two';
import { FARM, LOAD } from '../goods';
import { CREDIT, DRY_WELL_FLOORS, RUIN } from '../rules';
import { FAVOUR_LINES } from './favours';
import { number, plural, storedMonths } from './format';
import { MONTH_NAMES } from './rules';

/** The numbers that a line may use. */
export interface LineNumbers {
  year: number;
  people: number;
  /** Months of food. */
  food: number;
  roof: boolean;
  /** Units of the big order that still have to go. */
  orderLeft: number;
  orderSent: number;
  /** Whose name stands on the beam of the temple. */
  beam: BeamName;
}
export type Line = string | ((n: LineNumbers) => string);

/** 30 units -> "1.5 loads" */
const loadsInWords = (units: number) => {
  const n = Math.floor((units / LOAD) * 2) / 2;
  return `${n} ${plural(n, 'load', 'loads')}`;
};

// ---------- whose name stands on the temple ----------
export const BEAM_NAMES = {
  you: {
    label: 'Your name',
    line: 'Your name stands on the beam. There was a time when nobody wrote it down.',
  },
  families: {
    label: 'The six families',
    line: 'Six names on one beam. I painted small. All six came to check the spelling.',
  },
  master: {
    label: 'The old master',
    line: "The old master's name stands on your temple. He read it for a long time, and went home.",
  },
};
export type BeamName = keyof typeof BEAM_NAMES;

// ---------- events ----------
export const EVENT_LINES = {
  // Episode 1
  arrival: 'The first family is in. They asked where the kitchen is. It is where they stand.',
  smoke: 'Smoke from your chimney. The neighbours came to look. We have neighbours now.',
  crack: 'The first firing: half a load of plates, half a load of gravel. I have seen worse. Not often.',
  fifty: 'Fifty people. Two of them already do not speak to each other. It is a real town.',
  vine: 'A vine, a goat, a painted door. Somebody plans to stay.',
  gravel: 'Gravel in the street. People stamp their feet on it, to hear it.',
  twoKilns: 'Two kilns. From the gate it looks as if we know what we are doing.',
  canPay: `You could pay the old master his ${DEBT.coins} coins now, and still buy roof tiles. I only mention it.`,
  wedding: `A wedding in Pisae. The bride wants ${WEDDING.loads} loads of our plates before 1 June. Her father pays ${WEDDING.reward} coins extra, and sighs.`,
  weddingMet: `Our plates were at the wedding. Two broke, for luck, they say. The father sends ${WEDDING.reward} coins extra.`,
  weddingMissed: 'The wedding in Pisae is over. They ate from wood. The bride has asked for our name.',
  debtYear: `One year left for the ${DEBT.coins} coins. The old master asked after your health. That is how he asks.`,
  debtQuarter: `Three months left to pay the ${DEBT.coins} coins. After that the old master has the last word.`,
  debtLast: `One month left for the ${DEBT.coins} coins. His clerk came by with a new wax tablet.`,
  debtLate: 'The date has passed and the debt stays. The old master smiles at people. He never did.',
  antony: 'The war is over, says a man from Rome. Antony is dead, in Egypt. Pisae asks when the plates come.',
  saturnalia:
    'Saturnalia. These days the masters carry the plates to the table. You look at it, and say nothing.',
  janus:
    'The gates of Janus are shut. Rome says the wars are over. Our merchant still asks which roads are safe.',
  triumph:
    'Three triumphs in Rome, in three days. Everybody there got money. The road to us is long, apparently.',
  census: 'Rome counts its citizens. Four million and something. This time you are in it.',

  // Episode 2
  augustus: 'Caesar is called Augustus now. I have to paint half of the walls again.',
  dry: (n) =>
    n.year === 1
      ? `They expect a dry summer. From June to August a well serves ${DRY_WELL_FLOORS} floors, not ${BUILDINGS.well.maxFloors}. Dig a few more in time.`
      : 'Another dry summer, say the people who were wrong about the winter. Wells give less from June. Fountains do not.',
  harvestSoon: `Next month each farm wants ${FARM.extraHands} more hands, and Pisae wants plates. A clay pit can rest while the store is full.`,
  harvest:
    'The wheat is ripe. Do the potters help, or do the workshops go on? The ledger shows both answers.',
  noFarm:
    'June, and nothing to cut. The merchant sells us one load of grain a month. The land is still free.',
  orderSoon: (n) =>
    `Pisae still waits for ${loadsInWords(n.orderLeft)}, before 1 October. The merchant says it slowly, so that I can write.`,
  orderMet: `${ORDER.loads} loads, on time. Pisae pays ${ORDER.reward} coins extra and has no complaints. We are a little worried.`,
  orderMissed: (n) =>
    `1 October. Pisae has ${loadsInWords(n.orderSent)} of ${ORDER.loads}, and buys the rest elsewhere. The ${ORDER.reward} coins stay there too.`,
  rain: 'Rain. The wells are full again. Everybody stands outside and pretends to look at the roof.',
  firstBread: 'The first bread. Half the town stands at the door. The other half was just passing by.',
  channel: 'The channel is wet again. The Etruscans dug it. They left no name, only good work.',
  platform: 'The platform stands. Children already jump off it. From the fourth step, for now.',
  walls: 'Walls and columns. You can see the temple from the ford now, and the ford from the temple.',
  roof: 'Ceres has a roof. The first swallow moved in before the priest.',
  beam: (n) => BEAM_NAMES[n.beam].line,
  bigTown: 'We eat more in a year than our fields give. I did the sum twice. It did not get better.',
  countSoon: (n) =>
    n.year === 1
      ? 'On 1 December I count: people, food, and the roof of Ceres. I have cleaned my brush.'
      : 'Next month I count again. My brush is clean. The rest is up to you.',
  pantheon: 'In Rome, Agrippa builds a temple for all the gods. We have our hands full with one.',
  feast: 'The feast day of the temple. Every street walks to Ceres. For one day, nobody counts anything.',
  cerialia: 'The feast of Ceres. Everybody wears white. Nobody goes near the kiln.',

  // Every episode
  foodFirst: (n) => {
    const months = storedMonths(n.food);
    const lasts = months < 1 ? 'less than one month' : `${months} more ${plural(months, 'month', 'months')}`;
    return `Food for ${lasts}. The ledger says how much grain the merchant may sell us.`;
  },
  foodLast: 'Food for less than one month. This goes before plates, streets and temples.',
  credit: 'We have no coins, only credit. It is a pleasant feeling, and it does not last.',
  locked: `More than ${number(-CREDIT)} coins of debt. Nobody sells to us now. Sell plates, and pause what can wait.`,
  nearRuin: `Close to ${number(-RUIN)} coins of debt. There the old master closes the kiln. He has brought a lock.`,
} satisfies Record<string, Line>;

/** Said once, when episode 2 begins with the debt still open. */
export const DEBT_TAKEN = `The old master came himself and took his ${DEBT.coins} coins. He owns nothing here now.`;

/** The count on 1 December, when something is missing. */
export function countLine(n: LineNumbers): string {
  const missing: string[] = [];
  if (n.people < GOALS_TWO.people) missing.push(`${number(GOALS_TWO.people - n.people)} people too few`);
  // Rounded up, so that the line never says "0.0 months".
  const food = Math.ceil((GOALS_TWO.foodMonths - n.food) * 10) / 10;
  if (food > 0) missing.push(`${food} ${plural(food, 'month', 'months')} of food too little`);
  if (!n.roof) missing.push('no roof for Ceres');
  const next =
    n.year === 1 ? 'This was the first count. Another comes next year.' : 'I count again next year.';
  return `I counted: ${missing.join(', ')}. ${next}`;
}

// ---------- deeds ----------
export const DEED_LINES: Record<Deed, { name: string; line: string }> = {
  plain: {
    name: 'The first Plain home',
    line: 'Mud brick, roof tiles, one straight wall. The neighbours call it showing off.',
  },
  sale: {
    name: 'The first pottery sold',
    line: 'Pisae bought plates from a man without a sign. I can do something about that.',
  },
  crack: {
    name: 'The kiln cracked, you went on',
    line: 'Half of the plates broke. You swept the floor and lit the fire again.',
  },
  hundred: {
    name: 'A hundred people',
    line: 'A hundred people. I know nearly all the names, and two of the dogs.',
  },
  debt: {
    name: 'The debt is paid',
    line: `${DEBT.coins} coins, paid. Nobody in this valley owns any part of you now.`,
  },
  stone: {
    name: 'A street of stone',
    line: 'A stone street, with kerbs. I walked it twice, once for each shoe.',
  },
  harvest: {
    name: 'The first harvest',
    line: 'The first wheat of our own is in. The mice have heard about it too.',
  },
  settled: {
    name: 'Ten settled homes',
    line: 'Ten homes with a vine. Nobody talks about leaving. They talk about each other.',
  },
  water: {
    name: 'The Old conduit runs',
    line: 'Water comes down the ridge, after a hundred years. It did not say where it was.',
  },
  decent: {
    name: 'The first Decent home',
    line: 'Plaster, a red foot, a balcony. The balcony is not to look. It is to be seen.',
  },
  altar: {
    name: 'The altar of Ceres',
    line: 'An altar, garlands, a little smoke. For once everybody was on time.',
  },
  temple: {
    name: 'The temple is open',
    line: 'The doors are open. People came to see the goddess, and then who else came.',
  },
};

export const DEED_NAMES = Object.fromEntries(
  Object.entries(DEED_LINES).map(([id, { name }]) => [id, name]),
) as Record<Deed, string>;

// ---------- hints ----------
/** One hint when nothing gets better for two months. */
export const HINT_LINES = {
  gate: 'Families cannot reach us. The street must run from the gate to the homes, without a gap.',
  plots: 'There are families at the gate, and no free plots. They are very polite, so far.',
  water:
    'Some homes have no water. Place one more well close to them. A tick marks each home that it reaches.',
  food: 'The man with the basket misses some homes. Press 1 and look where he walks.',
  fountain: 'These homes want a fountain, close by. A well does not count. I asked.',
  shrine: 'These homes want a shrine at the corner. The gods do not mind a small one.',
  goods: 'These homes want plates at the door. A pottery shop does that. We make them, after all.',
  bread: 'These homes want bread, not porridge. That takes a bakery, a granary and grain.',
  hands: 'Some work stands still, because nobody is free. More homes bring more hands. Or pause something.',
  stage: 'The builders of the great work stand still. Click it. It tells you what they miss.',
  waits: 'One of the workshops waits for something. Click it. It tells you what, without shame.',
  credit: 'Money goes out faster than it comes in. Pause a workshop, or remove what nobody uses.',
  kiln: 'One kiln makes half a load a month. Two kilns make one load. I did the sum twice.',
  temple: 'The temple waits for its next stage. Click it to see what it needs.',
  farm: 'The granary does not fill. One more farm, or a shorter way to the fields, would help.',
} satisfies Record<string, string>;
export type HintName = keyof typeof HINT_LINES;

// The stored one-month forecast also stands for a chest that is empty already.
export const SHORT_PURSE =
  'More goes out than comes in. In 1 month the chest is empty. The ledger says where it goes.';
export const SHORT_PURSE_BY_MONTH = MONTH_NAMES.map(
  (month) => `${month}. Coins are short. Check wages and repairs under Money.`,
);

// Episodes keep the original sentences in their history, including in older saves.
// Show the current names both when a notice appears and when the player opens the wall.
// Match the whole sentence so a town name, a quote or a number is never rewritten.
export const WALL_WORDS = Object.fromEntries([
  [
    FAVOUR_LINES.doors.done,
    'There is room for Salvia’s sisters. She counted the new neighbours before I did.',
  ],
  [FAVOUR_LINES.kilns.missed, 'A kiln was open in August. Manius took his axe to the wedding.'],
  ...['wheat', 'millet'].flatMap((crop) => {
    const stored = `No rain for three weeks. The ${crop} stands still and waits.`;
    const growth = `On dry ground the ${crop} grows slowly.`;
    return [
      [
        `${stored} The mountains keep their rain. We share it this year.`,
        `No rain for three weeks. The mountains keep their rain. ${growth}`,
      ],
      ...[true, false].map((barley) => [
        `${stored} Fields beside a ditch do not notice${barley ? ', and barley hardly does' : ''}.`,
        `No rain for three weeks. ${growth} Water from a ditch helps.${barley ? ' Barley hardly minds.' : ''}`,
      ]),
    ];
  }),
  [
    'The last boat goes in October. After it we have the ox cart and our own company until March.',
    'Pisae sends no boats from November to February. Until March we have the ox cart and our own company.',
  ],
  [
    'Bread is dear in Pisae. The fields of Italy were not ploughed this year. In autumn somebody will ask us. Look at the granary first.',
    'Bread is dear in Pisae. A baker there has asked about our grain. Look at the granary before autumn.',
  ],
  [
    'These homes have all that they need. So now they want what nobody needs: a tree, a flower, a bench. Look under Gardens.',
    'Decent homes begin to want what nobody needs: a tree, a flower, a bench. Look under Gardens.',
  ],
  [
    '5 Comfortable homes in one street. They have begun to greet each other by surname.',
    '5 Comfortable homes on one round. They have begun to greet each other by surname.',
  ],
  [
    '3 Handsome houses in one street. I painted three names, and each family asked who has the largest.',
    '3 Handsome houses on one round. I painted three names, and each family asked who has the largest.',
  ],
  [
    HINT_LINES.kiln,
    'A full firing usually gives one load in two months. Check the clay and wood at the kiln.',
  ],
  ...Array.from({ length: 11 }, (_, i) => {
    const span = `${i + 2} months`;
    return [
      `More goes out than comes in. In ${span} the chest is empty. The ledger says where it goes.`,
      `At this pace the chest may be empty in ${span}. Open Money to see what goes out.`,
    ];
  }),
  [
    'Paulla wrote four names on each side of the list. She took it down to the boats herself.',
    'Paulla wrote four names on the list. She took it down to the boats herself.',
  ],
  [EVENT_LINES.noFarm, 'June, and nothing to cut. Open the ledger. Check how much grain to buy from Pisae.'],
  [
    EVENT_LINES.crack,
    'The first firing: half a load of pottery, half a load of gravel. I have seen worse. Not often.',
  ],
  [
    EVENT_LINES.wedding,
    `A wedding in Pisae. The bride wants ${WEDDING.loads} loads of our pottery before 1 June. Her father pays ${WEDDING.reward} coins extra, and sighs.`,
  ],
  [
    EVENT_LINES.weddingMet,
    `Our pottery reached the wedding. Two bowls broke, for luck, they say. The father sends ${WEDDING.reward} coins extra.`,
  ],
  [
    EVENT_LINES.antony,
    'The war is over, says a man from Rome. Antony is dead, in Egypt. Pisae asks when the pottery comes.',
  ],
  [
    EVENT_LINES.harvestSoon,
    `Next month each farm wants ${FARM.extraHands} more hands, and Pisae wants pottery. A clay pit can rest while the store is full.`,
  ],
  [
    EVENT_LINES.channel,
    'The Old conduit is wet again. The Etruscans dug it. They left no name, only good work.',
  ],
  [
    EVENT_LINES.platform,
    'The temple platform stands. Children already jump off it. From the fourth step, for now.',
  ],
  [EVENT_LINES.foodLast, 'Food for less than one month. This goes before pottery, streets and temples.'],
  [
    EVENT_LINES.locked,
    `More than ${number(-CREDIT)} coins of debt. Nobody sells to us now. Sell pottery, and pause what can wait.`,
  ],
  [DEED_LINES.sale.line, 'Pisae bought pottery from a man without a sign. I can do something about that.'],
  [DEED_LINES.crack.line, 'Half of the pottery broke. You swept the floor and lit the fire again.'],
  [HINT_LINES.goods, 'These homes want pottery at the door. A pottery shop brings it.'],
]);
