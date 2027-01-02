// The words on the panels and the screens. What people say when you click on them is in voices.ts.

import type { CoinKind, Good, Kind, Need } from '../../sim/types';
import { BUILDINGS } from '../buildings';
import { LOAD } from '../goods';
import { TEMPLE_HARVEST } from '../works';
import { BIG_STAGES } from './bigTown';
import { number, plural } from './format';
import { GOD_STAGES } from './gods';
import { GREAT_STAGES } from './greatWorks';
import { POST_STAGE_WORDS } from './posts';

const steps = (kind: Kind) => BUILDINGS[kind].reach;

// ---------- numbers in words ----------
/** 30 units -> 1.5. Without the word "loads". */
export const loadCount = (units: number) => {
  const n = units / LOAD;
  return n < 10 && n % 1 ? n.toFixed(1).replace('.0', '') : number(Math.round(n));
};
export const loadsOf = (n: number) => `${n} ${plural(n, 'load', 'loads')}`;
/** The same to the last unit, for a price: three units are 0.15 loads. */
export const exactLoads = (units: number) => loadsOf(Math.round((units / LOAD) * 100) / 100);
export const months = (n: number) => `${n} ${plural(n, 'month', 'months')}`;
/** The rules count the years in one line: 1 BCE is -1 and 1 CE is 0. Nobody ever reads that 0. */
export const yearName = (year: number) => (year < 0 ? `${-year} BCE` : `${year + 1} CE`);
export const dateName = (month: string, year: number) => `${month}, ${yearName(year)}`;
export const signed = (n: number) => `${n < 0 ? '−' : '+'}${number(Math.abs(Math.round(n)))}`;
export const coins = (n: number) => `${n < 0 ? '−' : ''}${number(Math.abs(n))}`;

// ---------- the top bar and the list of tools ----------
export const BAR = {
  money: 'Money',
  people: 'People',
  hands: 'Free hands',
  food: 'Food',
  perMonth: (n: number) => `${signed(n)} a month`,
  handsShort: (n: number) => `${n} short`,
  noFood: '–',
  speed: 'Speed',
  pause: 'Pause',
  ledger: 'Ledger',
  settings: 'Settings',
  turnLeft: 'Turn left',
  turnRight: 'Turn right',
  undo: 'Undo',
  /** When nothing is left to take back, and a giant stands where something stood before. */
  undoEnds: (giant: string) => `Undo ends where ${giant.replace(/^The/, 'the')} began`,
  /** After the first three months it gives less than the price. */
  undoGives: (coins: number, losesGoods: boolean) =>
    `Undo: ${coins ? number(coins) : 'no'} ${plural(coins, 'coin', 'coins')} back${losesGoods ? '. What is built in is lost.' : ''}`,
};
export const TOOL_NAMES = { street: 'Street', round: 'Draw a round', remove: 'Remove' };
export const NEW_TOOL = 'New';
export const GROUP_NAMES = {
  today: 'Today',
  homes: 'Homes',
  water: 'Water',
  safety: 'Safety',
  food: 'Food',
  work: 'Workshops',
  trade: 'Trade',
  money: 'Money',
  gods: 'Gods',
  gardens: 'Gardens',
  shows: 'Shows',
  works: 'Great works',
};
/** Below the groups. */
export const TOOL_ACTIONS = { find: 'Find', copy: 'Copy', more: 'More' };
export const FIND = { label: 'Find a tool', none: 'No such tool' };
/** Beside the signs of the plan "Missing". */
export const NOTHING_MISSING = 'No home misses anything';
export const LENS_NAMES = {
  rounds: 'Rounds',
  errands: 'Errands',
  missing: 'Missing',
  busy: 'Carts',
  beauty: 'Beauty',
  safety: 'Fire risk',
  drinking: 'Drinking water',
  labour: 'Work at the bench',
  meals: 'Food at the door',
  worship: 'Shrines',
};

// ---------- the note beside the pointer ----------
/** The note at the pointer: what a new street or building takes from the homes nearby. From two homes on, so always in the
 * plural. */
export const HOMES_LOSE = {
  pleasant: (homes: number) => `${homes} homes lose their pleasant surroundings`,
  quiet: (homes: number) => `${homes} homes lose their quiet street`,
  air: (homes: number) => `${homes} homes lose their clean air`,
};
export const TIPS = {
  coins: (cost: number) => `${number(cost)} ${plural(cost, 'coin', 'coins')}`,
  streets: (tiles: number, cost: number) => `${tiles} ${plural(tiles, 'tile', 'tiles')}, ${cost} coins`,
  /** The land rises or falls more than one level between two tiles of the new street. */
  clear: (price: number, rock: boolean, oak: boolean) =>
    rock
      ? `Clear rock. ${price} coins`
      : oak
        ? `Fell oak. ${price} coins. Pigs and foresters lose this oak.`
        : `Fell tree. ${price} coins. Foresters lose this tree.`,
  tooSteep: 'Steep slope',
  detour: (reason: string) => `${reason}. Go round it`,
  clearFirst: (reason: string) => `${reason}. Remove it first`,
  /** What a building at this place would give. */
  yields: (units: number, good: string) => `${number(units)} ${good} a year`,
  takes: (tiles: number, land: string, from: string) => `Takes ${tiles} ${land} from ${from}`,
  shares: (land: string, who: string) => `Shares the ${land} with ${who}`,
  storeNear: (store: string, steps: number) => `${store} ${steps} ${plural(steps, 'step', 'steps')}`,
  noDelivery: 'No store can take this delivery',
  noStore: (store: string) => `No ${store} yet`,
  /** A herd whose meadow would be built over. */
  herdLoses: (herd: string, tiles: number) =>
    `${herd} loses ${tiles} ${plural(tiles, 'tile', 'tiles')} of meadow`,
  round: (homes: number, length: number, max: number) => `${homes} homes. ${length} of ${max} steps`,
  /** Before a building goes away with its goods, after the first click on it, and when it is gone. */
  willLose: (goods: string) => `You lose ${goods}`,
  clickAgain: '. Click again to remove',
  lost: (goods: string) => `Lost: ${goods}`,
  /** You may take the tool, but not place it yet. */
  short: (coins: number) => `${number(coins)} ${plural(coins, 'coin', 'coins')} short`,
  /** Once, after the second building of one kind. */
  shift: 'Hold Shift to place more',
  tooLong: 'Round too long',
  halfFerry: 'A ferry cannot turn halfway',
  accept: '. Click to accept',
  roundsHere: (rounds: number[]) => `Round ${rounds.join(' and ')}. Click to open, or drag a new one`,
  startOnStreet: 'Start on a street',
  dragNewLine: 'Draw the round along streets',
  homesNear: (homes: number, reach: number) => `${homes} homes within ${reach} steps`,
  newRound: 'New round: ',
  homesOnRounds: (homes: number, rounds: number) =>
    `${homes} homes on ${plural(rounds, 'one round', `${rounds} rounds`)}`,
};

/** What a building takes from the land, and shares with others. */
export const LAND_NAMES: Partial<Record<Kind, string>> = {
  pigs: 'oaks',
  forester: 'trees',
  sheep: 'tiles of meadow',
  landing: 'fish',
};
/** What a home loses when a street or a building goes. */
export const SERVICE_NAMES = {
  food: 'food',
  water: 'water',
  fountain: 'fountain water',
  goods: 'pottery',
  shrine: 'the shrine',
  yard: 'the builders',
  watch: 'the Watch post',
  baths: 'the baths',
  pleasant: 'their pleasant surroundings',
};
export const LOSSES = {
  homes: (n: number, what: string) => `${number(n)} ${plural(n, 'home loses', 'homes lose')} ${what}`,
  more: 'more',
  /** Workshops, shops and stores. */
  places: (n: number) => `${number(n)} ${plural(n, 'place loses', 'places lose')} the way to the gate`,
};

// ---------- signs on the map ----------
export const SIGNS = {
  gate: 'Gate',
  cut: 'cut',
  /** At a good place that no street reaches yet. */
  street: (coins: number) => `Street: ${number(coins)} coins`,
  wood: (units: number) => `${number(units)} wood a year`,
};

// ---------- the sign writer ----------
/** The folded list of goals has one line, so the long names are short there. */
export const SHORT_GOALS: Record<string, string> = {
  pottery: 'Loads to Pisae',
  debt: 'Pay the old master',
  people: 'People',
  food: 'Months of food',
  roof: 'Stages of the temple',
  order: 'Loads to Pisae',
  wedding: 'Loads for the wedding',
};
export const GUIDE_WORDS = {
  guide: 'Guide',
  take: 'Take it',
  show: 'Show me',
  count: 'Count now',
  goals: 'Goals',
  /** Opens the page of the ledger that a task is about. */
  open: 'Open it',
  lost: 'Missed',
  /** Between the goals that end the episode and the small ones. */
  also: 'Also',
  /** Beside the food of today: what the count will find. */
  expected: (n: number) => `${number(n)} expected in December`,
  countOf: (now: number, of: number) => `${number(now)} of ${number(of)}`,
  /** For what may not happen more often. */
  most: (now: number, of: number) => `${number(now)}, at most ${number(of)}`,
};

// ---------- the panel about one thing ----------
/** One thing on the list of a home. */
export const NEED_NAMES: Record<Need, string> = {
  water: 'Water',
  food: 'Food at the door',
  bread: 'Bread',
  fountain: 'Fountain water',
  shrine: 'A shrine',
  goods: 'Pottery at the door',
  repair: 'Builders',
  baths: 'Baths',
  watch: 'A Watch post',
  quiet: 'A quiet street',
  air: 'Clean air',
  variety: 'A second kind of food',
  cloth: 'Cloth at the door',
  pleasant: 'Pleasant surroundings',
  fine: 'Fine surroundings',
  thirdFood: 'Three kinds of food',
  newCloth: 'New cloth twice a year',
  moreWater: 'Fountain water for two rooms',
};
/** Why a home does not have it. */
export const NEED_CAUSES: Record<Need, string> = {
  water: `No well within ${steps('well')} steps.`,
  food: 'No Food shop’s round reaches this door. Place a Food shop nearby.',
  bread: 'They eat porridge. They want bread.',
  fountain: `No fountain within ${steps('fountain')} steps.`,
  shrine: `No shrine within ${steps('shrine')} steps.`,
  goods: 'No pottery round reaches this door. Place a Pottery shop nearby.',
  repair: 'No builder reaches this door.',
  baths: `No baths within ${steps('baths')} steps.`,
  watch: 'No watchman walks past this door.',
  quiet: 'Loads go past this door. Give them a shorter way, or build homes in a side street.',
  air: 'Smoke comes in.',
  variety: 'Grain on every plate. They want beans, pork, fish or another food too.',
  cloth: 'No cloth reaches this door. Check the Pottery shop’s round.',
  pleasant: 'This place is Plain. Try a garden and a tree by the street.',
  fine: 'This place is not Fine yet.',
  thirdFood: 'They want three kinds of food in six meals. Bread and porridge count as one.',
  newCloth: 'Their cloth is older than six months.',
  moreWater: 'The fountain has no water left for a second room.',
};
/** The same where the land has rock. */
export const QUIET_BY_STONE = 'Loads go past this door. A shorter way, a side street or flat stone helps.';
/** The same in a list of many homes: "6 homes: loads go past the door". */
export const NEED_REASONS: Record<Need, string> = {
  water: 'no well near',
  food: 'no food at the door',
  bread: 'no bread',
  fountain: 'no fountain near',
  shrine: 'no shrine near',
  goods: 'no pottery',
  repair: 'no builders',
  baths: 'no baths near',
  watch: 'no watchman',
  quiet: 'loads go past the door',
  air: 'smoke',
  variety: 'only grain to eat',
  cloth: 'no cloth yet',
  pleasant: 'the place is not Pleasant',
  fine: 'the place is not Fine',
  thirdFood: 'only two kinds of food',
  newCloth: 'old cloth',
  moreWater: 'water for one room only',
};
/** The plan of the carts, and the panel of a building whose carts pass homes. */
export const CARTS = {
  past: 'Loads past homes:',
  none: 'No load passes a home',
  passes: (homes: number) => `Its loads pass ${homes} ${plural(homes, 'home', 'homes')}.`,
  quiet: 'Its loads pass no home.',
  /** The street that shows on the map. */
  street: (coins: number) => `Shorter street: ${number(coins)} coins`,
  keeper: (kind: string) => `A ${kind} nearer to it`,
  left: (homes: number) => `Then they pass ${homes}.`,
  /** Nothing that the game knows helps. */
  /** The land has rock, and the town has no stone yet. */
  quarry: 'There is no shorter way. Flat stone is quiet under feet and wheels. A quarry cuts it.',
  pave: 'Flat stone is quiet under feet and wheels.',
  move: 'There is no shorter way. Another place for it helps, or homes in a side street.',
};
export const HOME = {
  title: (quality: string) => `${quality} home`,
  emptyPlot: 'Empty plot',
  size: (floors: number, people: number) =>
    `${people} people, ${floors} ${plural(floors, 'floor', 'floors')}`,
  settled: 'Settled',
  handsome: 'Handsome',
  familyComes: 'The family is on its way.',
  noFamily: 'No family comes to a town with so little food.',
  onTheWay: 'This door is on the round. Wait for the next visit.',
  hungry: (n: number) => `No food for ${months(n)}.`,
  improves: 'All is ready. It improves this month.',
  changing: 'The builders are in the house.',
  full: (place: string) => `The ${place} cannot serve another floor.`,
  noBread: 'The Food shop has no bread.',
  grows: 'It will build one more floor.',
  content: 'This family has all it wants.',
  meals: 'Last meals',
  /** What hangs at the door this month: a wreath, garlands, cypress. */
  events: {
    birth: 'A wreath at the door: a child is born.',
    wedding: 'Garlands at the door: a wedding.',
    mourning: 'Cypress at the door: this house mourns.',
  },
  /** What a home makes of grain. */
  porridge: 'porridge',
  /** Heads of the list. */
  toStay: (quality: string) => `To stay ${quality}`,
  toBecome: (quality: string) => `To become ${quality}`,
  has: 'Yes',
  misses: 'Missing',
  /** One row for all that a Comfortable home has. */
  allOf: (quality: string) => `All that a ${quality} home has`,
};
export const ACTIONS = {
  /** "Take a well" */
  take: (tool: string) => `Take: ${tool.toLowerCase()}`,
  show: 'Show me',
};
export const WORKPLACE = {
  works: 'Working',
  paused: 'Paused',
  /** A yard of builders, from before homes asked for bread. */
  unneeded: (coins: number) => `No home asks for builders now. Remove gives all ${coins} coins back.`,
  /** While a workshop waits. */
  unpaid: 'No wages until then.',
  building: 'Building',
  notReady: 'Not finished yet',
  hands: 'Hands',
  serves: 'Serves',
  floors: (now: number, max: number) => `${now} of ${max} floors`,
  rounds: 'Rounds',
  roundsNow: (rounds: number[], max: number) => (rounds.length ? rounds.join(', ') : `0 of ${max}`),
  handsNow: (now: number, jobs: number) => `${now} of ${jobs}`,
  stock: (now: string, room: string) => `${now} of ${room} ${room === '1' ? 'load' : 'loads'}`,
  ofLoads: (now: string, most: string) => `${now} of ${most}`,
  sum: (now: string) => `${now} ${now === '1' ? 'load' : 'loads'}`,
  extraHands: 'Extra hands',
  animals: { pigs: 'Pigs', sheep: 'Sheep' },
  field: 'Field',
  fieldGrown: (part: number) => `${Math.round(part * 100)}% grown`,
  firing: 'Firing',
  pause: 'Pause',
  goOn: 'Go on',
};
export const DEBT_WORDS = {
  name: 'The old master',
  due: (date: string) => `due ${date}`,
  pay: (n: number) => `Pay ${number(n)}`,
};
export const ROUND = {
  title: (n: number) => `Round ${n}`,
  cut: 'The street is cut.',
  nobodyFrom: (services: string[]) => `Nobody here from: ${services.join(', ').toLowerCase()}.`,
  complete: 'All services walk here.',
  improve: (homes: number) => `Improve: ${homes} homes`,
  redraw: 'Redraw',
  remove: 'Remove',
};
export const CLOSE = 'Close';

// ---------- great works ----------
/** By the ids in src/data/works.ts: what the stage is called, and what the town gets from it. */
export const STAGES: Record<string, { name: string; gives: string }> = {
  ...BIG_STAGES,
  ...GOD_STAGES,
  ...GREAT_STAGES,
  ...POST_STAGE_WORDS,
  channel: { name: 'Clear the channel', gives: 'The channel is wet again.' },
  tower: { name: 'Mend the tower', gives: 'Water for 3 fountains.' },
  second: { name: 'The second channel', gives: 'Water for 10 fountains, or for 7 and the baths.' },
  altar: { name: 'Altar', gives: 'A shrine for 120 floors within 16 steps.' },
  platform: { name: 'Temple platform', gives: 'Homes within 16 steps settle one month sooner.' },
  walls: {
    name: 'Walls and columns',
    gives: `Extra harvest hands carry ${Math.round((TEMPLE_HARVEST - 1) * 100)}% more.`,
  },
  roof: { name: 'Roof', gives: 'Grain, fish and shells no longer spoil in the stores.' },
  opening: { name: 'Paint and opening', gives: 'A feast each August.' },
};
export const WORK = {
  stageOf: (stage: number, all: number) => `Stage ${stage} of ${all}`,
  coins: 'Coins',
  hands: 'Hands',
  time: 'Time',
  paid: 'Paid',
  /** The stage can begin, but the money goes below zero. */
  onCredit: 'on credit',
  timeLeft: (n: number) => `${months(n)} left`,
  start: 'Start',
  finished: 'Finished',
  works: 'At work',
  ready: 'Ready to start',
  paused: 'Paused',
  tooPoor: 'Not enough coins.',
  /** The old conduit in episode 1. */
  closed: 'Broken for years. First the kiln, then the water.',
  beam: 'Whose name on the beam?',
  /** What is painted on the beam. */
  painted: {
    you: 'VIBIVS FIGVLVS',
    families: 'VI FAMILIAE',
    master: 'CAESENNIVS',
  } as Record<string, string>,
};

/** Twice the hands at a great work, and the goods that are late: see ui/workHands.ts. */
export const MANY_HANDS = {
  ask: 'Double the hands',
  gives: (hands: number) =>
    `${hands} more people have time. They are paid as the others, and halve the wait.`,
  now: (hands: number) => `${hands} more people work here. They leave when the town needs them.`,
  /** The goods come first, and then all hands. */
  soon: (hands: number) => `${hands} people start here together when the goods are in.`,
  away: 'The second crew is busy in the town. It comes back by itself.',
  stop: 'Send them home',
  onWay: (loads: string) => `${loads} on the way.`,
  goes: (from: string) => `An empty cart is on its way to the ${from}.`,
  nowhere: 'The town has none.',
  last: (month: string) => `The last cart came in ${month}.`,
};

// ---------- the orders of a store, and trade in free play ----------
export const ORDERS = {
  room: 'Room',
  kinds: { takes: 'Takes', fetches: 'Fetches', refuses: 'Refuses', clears: 'Clears out' },
  says: {
    takes: (n: number) => `Takes up to ${n}`,
    fetches: (n: number) => `Fetches up to ${n}`,
    refuses: () => 'Refuses',
    clears: () => 'Clears out',
  },
  upTo: 'Up to',
  full: 'Full',
  coming: (n: string) => `${n} on the way`,
  promised: (n: string) => `${n} promised already`,
};
/** A tick, a cross or an empty round, for who does not see it. */
export const MARK_NAMES = { open: 'Not yet', done: 'Done', lost: 'Lost' };
export const TRADE = {
  order: 'Order',
  thisYear: 'This year',
  counted: 'Promised loads count towards the limit. The count starts again on 1 January.',
  /** Behind his price. */
  less: (coins: number) => `, less ${coins}: we bought it`,
  /** What goes next was bought, and a partner pays less for that. */
  resold: (units: number) => {
    const loads = Math.floor(units / LOAD + 1e-6);
    const isPart = units - loads * LOAD > 1e-6;
    if (!loads) return 'Part of the next load was bought. That part brings less.';
    const whole = loads === 1 ? 'The next load' : `The next ${loads} loads`;
    if (isPart) return `${whole} and a part of one more were bought. They bring less.`;
    return loads === 1 ? `${whole} was bought. It brings less.` : `${whole} were bought. They bring less.`;
  },
  more: 'Fill a town order and that partner can buy more next year.',
  beds: (extra: string) => `Beds at a staffed market hall add ${extra} loads to each buyer’s limit.`,
  sell: (n: number) => `Sell over ${n}`,
  buy: (n: number) => `Buy under ${n}`,
  sellTo: (partner: string) => `Sell to ${partner}`,
  buyFrom: (partner: string) => `Buy from ${partner}`,
  keep: 'Keep at home',
  under: 'Buy when under',
  /** Of what lies in the stores. */
  kept: (n: string) => `Homes and works need ${n}`,
  /** Wine and oil have a limit of their own: see their rows. */
  exports: (isWithoutJars: boolean) =>
    isWithoutJars ? 'Sold this year, without wine and oil' : 'Sold to all this year',
  next: (people: number, loads: number) =>
    `With ${people} people in homes, the town can sell ${loads} loads a year.`,
};

// ---------- the pages of the ledger ----------
export const PAGE_NAMES = {
  goals: 'Goals and council',
  water: 'Water',
  safety: 'Safety',
  culture: 'Gods and shows',
  works: 'Great works',
  people: 'People',
  districts: 'Districts',
  food: 'Food',
  goods: 'Goods and trade',
  money: 'Money',
  defence: 'Defence',
  annals: 'Annals',
};
export type PageName = keyof typeof PAGE_NAMES;

/** Each page begins with one or two of these: what its numbers mean. src/ui/conclusions.ts chooses. */
export const CONCLUSIONS = {
  nobody: 'Nobody lives here yet.',
  // People
  hands: (n: number) => (n === 1 ? 'One hand is missing.' : `${number(n)} hands are missing.`),
  waits: (n: number) => (n === 1 ? 'One place stands still.' : `${number(n)} places stand still.`),
  still: (places: string, isOne: boolean) => `${places} ${isOne ? 'stands' : 'stand'} still.`,
  noWork: 'There is no work yet.',
  allWork: 'Everybody has work.',
  free: (n: number) => (n === 1 ? 'One hand is free.' : `${number(n)} hands are free.`),
  // Food
  noFood: 'Less than a month of food remains.',
  noEaters: 'Nobody eats here yet.',
  untilMonth: (n: number, month: string) => `Food for ${months(n)}, until ${month}.`,
  stored: (n: number) => `Food for ${months(n)}.`,
  harvestIn: (month: string) => `The harvest is in ${month}.`,
  harvestNow: 'The harvest comes in now.',
  afterHarvest: 'That is after the harvest.',
  // Goods and trade
  missing: (goods: string, isOne: boolean) => `${goods} ${isOne ? 'is' : 'are'} missing.`,
  sold: (coins: number) => `Trade brought ${number(coins)} coins.`,
  notSold: 'Nothing is sold yet.',
  noGoods: 'The stores are empty.',
  // Money
  earns: (coins: number) => `Up ${number(coins)} ${plural(coins, 'coin', 'coins')} in all.`,
  loses: (coins: number) => `Down ${number(coins)} ${plural(coins, 'coin', 'coins')} in all.`,
  even: 'Income and spending match.',
  mostTo: (what: string) => `Most went to ${what}.`,
};

/** "3 kilns wait for clay": the same trouble in several places. */
export const TROUBLES = {
  /** After this verb each of them needs so many. */
  each: 'each',
  /** For what a home loses. */
  misses: (what: string, isOne: boolean) => `${isOne ? 'misses' : 'miss'} ${what}`,
  hungry: (isOne: boolean) => `${isOne ? 'is' : 'are'} hungry`,
  home: 'Home',
  round: (n: number) => `Round ${n}: the street is cut`,
  before: 'The one before',
  after: 'The next one',
};

/** What needs the player and has a page of its own. */
export const TODAY_WORDS = {
  debt: (coins: number) => `The town owes ${number(coins)} ${plural(coins, 'coin', 'coins')}`,
  noFood: 'Less than a month of food remains',
  food: (n: number) => `Food lasts ${months(n)}`,
};
export const PEOPLE_PAGE = {
  homes: 'Homes',
  work: 'Work',
  hands: 'Hands',
  /** The most important group gets its workers first. */
  sooner: (group: string) => `${group} sooner`,
  later: (group: string) => `${group} later`,
  handsNow: (now: number, of: number) => `${number(now)} of ${number(of)}`,
  want: (n: number, what: string) => `${number(n)} ${plural(n, 'wants', 'want')} ${what}`,
  noFood: (n: number) => `${number(n)} ${plural(n, 'has', 'have')} no food`,
  short: (n: number) => `${number(n)} short`,
  /** A fact of these years, and never a number that somebody can use. */
  notFree: (n: number) => `About ${number(n)} people here are not free. Others in the town own them.`,
  howWeKnow: 'How do we know?',
};
export const FOOD_PAGE = {
  store: 'In store',
  eaten: 'Eaten',
  aMonth: (loads: string) => `${loads} a month`,
  fields: 'The fields feed',
  /** Free play: fields, herds and boats. */
  land: 'The land feeds',
  fed: (now: number, of: number) => `${number(now)} of ${number(of)} people`,
};
export const MONEY_PAGE = {
  together: 'Together',
  /** What the numbers are about. */
  period: (n: number) => (n === 1 ? 'This month' : `Last ${n} months`),
};
export const COIN_NAMES: Record<CoinKind, string> = {
  taxes: 'Taxes',
  sold: 'Goods sold',
  gold: 'Gold dust',
  silver: 'Silver struck',
  rewards: 'Rewards',
  wages: 'Wages',
  upkeep: 'Repairs',
  building: 'Streets and buildings',
  works: 'Great works',
  bought: 'Goods bought',
  raids: 'Raids',
  debt: 'The old master',
  interest: 'Interest',
  forgiven: 'Debts forgiven',
};

/** The small map in the corner. */
export const SMALL_MAP = 'Map of the town';

// ---------- the ledger ----------
export const LEDGER = {
  store: 'In store',
  // Bought grain also comes in; sold and spoiled goods also go out.
  made: 'Came in',
  used: 'Went out',
  lasts: 'Lasts',
  /** Over "Came in" and "Went out". */
  year: 'Last 12 months',
  months: 'months',
  merchant: 'Merchant from Pisae',
  buys: 'Buys pottery',
  sells: 'Sells grain',
  price: (n: number) => `${n} a load`,
  keep: 'Keep in store',
  buyBelow: 'Buy when food is under',
  never: 'Never',
  harvest: 'Who goes to the fields?',
  help: 'Potters help',
  work: 'Workshops go on',
  grain: 'Grain',
  december: 'Food on 1 December',
  pisae: 'Sent to Pisae',
  pisaeOf: (now: number, of: number) => `${now} of ${of}`,
  works: 'Great works',
  less: (what: string) => `Less: ${what.toLowerCase()}`,
  more: (what: string) => `More: ${what.toLowerCase()}`,
};
export const GOOD_ICONS: Record<Good, string> = {
  grain: 'grain',
  barley: 'barley',
  bread: 'bread',
  beans: 'beans',
  vegetables: 'vegetables',
  pork: 'pigs',
  fish: 'landing',
  clay: 'clay',
  stone: 'stone',
  wood: 'wood',
  pottery: 'goods',
  wool: 'sheep',
  cloth: 'weaver',
  wine: 'wine',
  beer: 'beerBarrel',
  brick: 'bricks',
  bronze: 'bronzeBars',
  marble: 'marble',
  silver: 'silver',
  oil: 'oil',
  iron: 'iron',
  shellfish: 'shellfish',
  salt: 'salt',
  sauce: 'sauce',
};

// ---------- notices and deeds ----------
export const NOTICE_HEADS: Record<string, string> = {
  deed: 'Milestone',
  hint: 'Hint',
  important: '',
  news: '',
};
/** Speed 10 stops by itself: one line says why. */
export const SLOWED = 'Speed 1 again, for this news.';
/** A family went away because nobody brought it food. Which delivery failed? */
export const LEFT = {
  noFood: 'A family left. The town has no food for it.',
  noHawker: 'A family left. There is food, but no Food shop’s round reaches their street.',
  stopped: (why: string) => `A family left. The food shop of their street stands still: ${why}.`,
  empty: 'A family left. There is food, but it never reached the food shop of their street.',
  soldOut: 'A family left. The Food shop ran out before the round reached their door.',
};
export const WALL = { title: 'Messages', deeds: 'Milestones', notices: 'Notices' };

// ---------- the title screen ----------
export const TITLE = {
  name: 'Senate',
  phone: 'Senate is made for a larger screen. For now it plays best on a desktop.',
  playAnyway: 'Play anyway',
  goOn: 'Continue',
  /** On the title: which town it opens. */
  goOnIn: (town: string) => (town ? `Continue · ${town}` : 'Continue'),
  fresh: 'New game',
  episodes: 'Episodes',
  settings: 'Settings',
  back: 'Back',
  town: (date: string, people: number) => `${date}. ${number(people)} people`,
  locked: (episode: number) => `Finish episode ${episode} first`,
};
/** The map of Italy on the title. */
export const PLACES = {
  name: 'Places',
  at: {
    'arretium-open': { short: 'Arretium' },
    'river-mouth': { short: 'Pisae' },
    faesulae: { short: 'Faesulae' },
    comum: { short: 'Comum' },
  } as Record<string, { short: string }>,
  /** "7 years, 720 people" */
  age: (years: number, people: number) =>
    `${years ? `${number(years)} ${plural(years, 'year', 'years')}` : 'First year'}, ${number(people)} people`,
  room: 'Room for a town',
  found: 'Found a town',
  story: 'The potters’ story',
  letter: { sealed: 'Nobody has opened it', open: 'Yours', won: 'Won' },
  /** For somebody without any town: the button of the first episode. */
  begin: 'Begin here',
  towns: (n: number) => `${number(n)} ${plural(n, 'town', 'towns')}`,
  rename: 'Rename',
  copy: 'Copy',
  remove: 'Remove',
};
/** Before a new town begins. */
export const FOUNDING = {
  family: 'Family',
  town: 'Town',
  /** Houses that stood in the lists of Rome in these years. */
  families: ['Appuleius', 'Statilius', 'Norbanus'],
};
export const FORD = {
  name: 'The ford at Arretium',
  line: 'Clay on this bank. Wheat on the other.',
  about:
    'The gate and the potter’s house stand on the same bank. There is room for a street between them. To reach the fields in the south you will have to find the ford.',
};
export const EPISODE_INVITATIONS: Record<number, { line: string; about: string }> = {
  1: {
    line: 'Six families have followed you here. One brought a door.',
    about:
      'Yesterday you became a free man. Today you have to find work for a potter. That would be you. Give 150 people Plain homes and sell 10 loads of pottery to Pisae.',
  },
  2: {
    line: 'Pisae wants pottery just when the wheat needs cutting.',
    about:
      'The same hands can turn a pot or cut wheat. Pisae pays extra for an early delivery. In December I count people and food. Then I go up the hill to look for a roof.',
  },
};
export const EPISODE_NAMES: Record<1 | 2, string> = { 1: 'Cold kiln', 2: 'Bread before winter' };
export const CARD_BUTTONS = { next: 'Next', begin: 'Begin' };

/** A save that is not of January, when an episode is not a year old. */
export const backTo = (month: string) => `Back to 1 ${month}`;

/** A new game throws the old one away. */
export const FRESH = {
  question: (name: string) => `Start “${name}”?`,
  loses: (date: string, people: number) =>
    `A new game replaces your saved town of ${date} and its ${number(people)} people. They do not come back.`,
  /** The save is there, but this game cannot open it. */
  losesOther: 'The saved town does not open now. It is put aside, and the new one takes its place.',
  yes: 'Replace town',
  no: 'Keep my town',
};
/** On "Continue", when the save does not open. */
export const SAVE_PROBLEMS = { version: 'From another version', damaged: 'The save is damaged' };
/** Why this town is not saved now. */
export const NOT_SAVED = {
  elsewhere: 'The game is open in another window. What you build here is not saved.',
  older: 'Another window went on with this town. This one is not saved.',
  removed: 'You removed this town in another window.',
  stays: 'The other window cannot save its town. Go on there.',
  failed: 'This browser cannot save your town.',
};
/** The other window saves its town and lets go, and this one goes on. */
export const PLAY_HERE = 'Play here';
/** Two windows went on with the same town, and each has something that the other has not. */
export const WHICH = {
  question: 'Which one goes on?',
  says: (since: string, now: string) => `Here you built since ${since}. In the other window it is ${now}.`,
  here: 'The town here',
  other: 'The town of the other window',
  aside: 'The one that you leave is put aside.',
};
/** Towns as a file on the disk. */
export const DISK = {
  about: 'Your towns live in this browser. A file on your disk is safe.',
  keep: 'Keep on disk',
  keepAll: 'Keep all on disk',
  keepEach: 'Save each file to keep all your towns.',
  keepPart: (part: number, total: number) => `Save file ${part} of ${total}`,
  /** In a question before that town goes. */
  keepFirst: 'Keep it on disk first',
  choose: 'Open from disk',
  kept: 'The browser saves the file now.',
  lacks: 'The pictures of the annals could not be read. They are not in the file.',
  title: 'Towns in this file',
  problems: {
    other: 'This file holds no towns.',
    broken: 'This file is damaged. Nothing was opened.',
    version: 'A newer version of the game made this file.',
  },
  /** What does not come with a town, before he opens it. */
  parts: {
    january: 'its last January',
    rank: 'the picture of its last rank',
    end: 'the end of its episode',
    pictures: 'the pictures of its annals',
    home: 'the town at home',
  },
  without: (parts: string[]) =>
    `Without ${[parts.slice(0, -1).join(', '), parts.at(-1)].filter(Boolean).join(' and ')}`,
  isHere: 'It is here already',
  open: 'Open',
  putBack: (n: number) => (n === 1 ? 'Put back the missing town' : `Put back ${number(n)} missing towns`),
  back: 'They are back.',
  question: (name: string) => `Open ${name}?`,
  loses: (date: string, people: number) =>
    `It takes the place of your town of ${date} and its ${number(people)} people.`,
  losesOther: 'The town in its place does not open now. It is put aside.',
  /** Nothing in an older version can be changed any more. */
  older: 'An older version of the game still shows the town from before.',
  asideTitle: 'Put aside',
  /** In the settings of the title. */
  aside: (n: number, date: string) =>
    n === 1 ? `One town was put aside on ${date}.` : `${number(n)} towns were put aside.`,
  onDay: (day: number, month: string) => `${day} ${month}`,
  showAside: (n: number) => (n === 1 ? 'Open it' : 'Look at them'),
  remove: (name: string) => `Remove “${name}”?`,
  removeSays: 'It goes under Put aside in Settings.',
  removeYes: 'Remove town',
  /** Since the question came. */
  playedOn: 'The other window played it on.',
  notRemoved: 'This browser is full. Nothing was removed.',
  /** The first town of a place has no "Delete". */
  stays: 'Kept for older versions',
  delete: 'Delete',
  deleteQuestion: (name: string) => `Delete “${name}”?`,
  deleteSays: 'It does not come back.',
  nearlyFull: 'This browser is nearly full. Keep a town on disk, and delete it here.',
  full: 'This browser is full. Keep a town on disk, and delete it here.',
  swaps: (date: string, people: number) =>
    `Your town of ${date} and its ${number(people)} people is put aside.`,
  built: (date: string) => `Version of ${date}`,
  yes: 'Open the file',
  noRoom: 'This browser has no room for that town.',
  picturesLeft: (n: number) =>
    `${number(n)} ${plural(n, 'picture', 'pictures')} of the annals had no room in this browser.`,
};
/** Back to the title without a save. */
export const LEAVE = {
  question: 'Leave without a save?',
  loses: 'What is not saved is lost.',
  yes: 'Leave',
};
/** On to episode 2, when the end of episode 1 cannot be saved. */
export const NO_REPLAY = {
  question: 'Go on without this save?',
  loses: 'You cannot begin episode 2 a second time.',
  yes: 'Go on',
};

// ---------- the end of an episode ----------
export const END = {
  now: 'Now',
  best: 'Best',
  stay: 'Keep building',
  goOn: 'Go on',
  toTitle: 'Title screen',
  plate: (lit: number, all: number) => `Red plate, ${lit} of ${all} lamps lit`,
  next: (episode: string) => `Next: ${episode}`,
};

// ---------- settings ----------
export const SETTINGS = {
  title: 'Settings',
  sound: 'Sound',
  volume: 'Volume',
  music: 'Music',
  allTools: 'All tools at once',
  auto: 'Rounds improve by themselves',
  fresh: 'New game',
  toTitle: 'Title screen',
};
