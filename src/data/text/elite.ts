// Words about the houses of rich families. "Elite" is a word of the code: a player reads the name of the family.

import type { Kind } from '../../sim/types';
import { ELITE, ELITE_GIFT, type EliteNeed, type EliteWare, type LikedWare } from '../elite';
import { familyName } from '../families';
import { TOWN_SHARE } from '../patron';
import { ELITE_LEVEL_NAMES } from './eliteNames';
import { number, plural } from './format';
import { TAX_WORDS } from './money';
import { BUILDING_NAMES } from './rules';

/** Who speaks on the card of a house in which people live, besides Lygdus at the door. Nebris and Lygdus are not free. What they say
 * about the people who own them is their own, and nothing that the player does here is about buying or freeing anybody. */
export const HOUSE_VOICES: { who: string; says: string[] }[] = [
  {
    who: 'The lady of the house',
    says: [
      'The guests come at dusk. The fish has not.',
      'My father had one room and nine opinions.',
      'We have eight couches, and he invited eleven.',
    ],
  },
  {
    who: 'A client at the door',
    says: [
      'I bring good wishes every morning. He brings a small basket.',
      'He will speak to the baker. He said so in March.',
      'I have a clean cloak for this, and one for the day.',
    ],
  },
  {
    who: 'The cook, who is paid',
    says: [
      'Nebris does what I do. I go home at night.',
      'She tastes the sauce and sends her sister to say no.',
      'I cut the onions near the window. She cuts them near the fire.',
    ],
  },
  {
    who: 'Nebris, who carries the water',
    says: [
      'A dealer sold me at Pisae. I was nine. I remember our street.',
      'I know the steps of this garden. They know the roses.',
      'My son knows eleven letters. The cook found him the twelfth.',
    ],
  },
];
/** Who speaks when nobody lives there. */
export const HOUSE_WHO = { site: 'A mason', waits: 'A neighbour', nobody: 'The keeper' } as const;

const the = (name: number) => `The ${familyName(name)}`;
const place = (kind: Kind) => BUILDING_NAMES[kind].toLowerCase();
/** One to twelve as a word, as somebody says it. */
const spoken = (n: number) => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'][n] ?? String(n);

export const WARE_UNITS: Record<EliteWare, string> = {
  pottery: 'plates',
  cloth: 'rolls of cloth',
  wine: 'jars of wine',
  oil: 'jars of oil',
};
/** What they ask about when they close rooms. */
const LOST: Record<EliteNeed, string> = {
  gate: 'the street to the gate',
  water: 'the water',
  pleasant: 'the view',
  fine: 'the view',
  splendid: 'the view',
  quiet: 'the carts at the door',
  air: 'the smoke',
  shrine: 'the shrine',
  clients: 'their neighbours',
  baths: 'the baths',
  pipe: 'the water in the court',
  show: 'the theatre',
  temple: 'the temple roof',
  tax: 'the tax',
  food: 'the bread',
  kinds: 'the fish',
  pottery: 'the plates',
  cloth: 'the cloth',
  wine: 'the wine',
  oil: 'the oil',
};

export const ELITE_WORDS = {
  tool: 'One rich family. No hands, high tax',
  limit: (people: number) => `One plot for each ${ELITE.peopleEach} people. The next at ${people}.`,
  most: `The town has its ${ELITE.most} rich houses.`,
  levels: ELITE_LEVEL_NAMES,
  title: (name: number) => `House of the ${familyName(name)}`,
  people: (level: string, people: number) => `${level}. ${people} people, no hands.`,
  tax: (coins: number) => `They pay ${coins} ${plural(coins, 'coin', 'coins')} a month.`,
  likes: {
    salt: (coins: number) => `White salt stands on the table. That is ${coins} of them.`,
    sauce: (coins: number) => `They have fish sauce, and speak of it. That is ${coins} of them.`,
  } as Record<LikedWare, (coins: number) => string>,
  notFree: (n: number, people: number) =>
    `About ${n} of these ${people} people are not free. The family owns them.`,
  plot: 'A family will come within a month.',
  comes: 'A family is on its way.',
  returns: (n: number) =>
    n > 1 ? 'They come back after two good months.' : 'They come back after one more good month.',
  shut: (name: number, month: string) => `${the(name)} left in ${month}. The keeper has the key.`,
  empty: 'The house is empty. The keeper has the key.',
  rises: 'The builders add rooms.',
  content: 'They have everything that they asked for.',
  grows: (n: number) => `${spoken(n)} more good ${n === 1 ? 'month' : 'months'} until they add rooms.`,
  falls: (n: number, isLast: boolean) =>
    `${spoken(n)} ${n === 1 ? 'month' : 'months'} until they ${isLast ? 'leave' : 'give up rooms'}.`,
  /** One word for each need, in the plan of what is missing and on the page of the people. */
  short: {
    gate: 'Street to the gate',
    water: 'Water',
    pleasant: 'Pleasant place',
    fine: 'Fine place',
    splendid: 'Splendid place',
    quiet: 'Quiet door',
    air: 'Clean air',
    shrine: 'Shrine',
    clients: 'Neighbours',
    baths: 'Warm baths',
    pipe: 'Water pipe',
    show: 'Theatre show',
    temple: 'Temple with a roof',
    food: 'Food',
    kinds: 'More kinds of food',
    pottery: 'Plates',
    cloth: 'Cloth',
    wine: 'Wine',
    oil: 'Oil',
  } as Record<EliteNeed, string>,
  row: 'Rich houses',
  one: 'Rich house',
  /** For the note at the pointer, before the plot is paid. */
  site: {
    place: (word: string, people: number) =>
      `The place is ${word}. ${people} people live within ${ELITE.near} steps`,
    quiet: 'Carts pass here',
    air: (kind: Kind) => `Smoke from the ${place(kind)}`,
  },
  toCome: 'For a family to come',
  toBecome: (level: string) => `To become a ${level.toLowerCase()}`,
  toStay: (level: string) => `To stay a ${level.toLowerCase()}`,
  allOf: (level: string) => `The place of a ${level.toLowerCase()}`,
  /** One line for each need in the list. */
  needs: {
    gate: 'Street to the gate',
    water: `Water within ${ELITE.near} steps`,
    pleasant: 'Pleasant place',
    fine: 'Fine place',
    splendid: 'Splendid place',
    quiet: 'No carts at the door',
    air: 'Clean air',
    shrine: `Shrine or altar within ${ELITE.near} steps`,
    clients: `Homes of ${ELITE.clients * 10} people within ${ELITE.near} steps`,
    baths: `Warm baths within ${ELITE.near} steps`,
    pipe: `A pipe with ${ELITE.pipe.water} water`,
    show: 'A show in a theatre with benches',
    temple: 'A temple with a roof, for any god',
    tax: 'A lower tax',
  } as Record<Exclude<EliteNeed, 'food' | 'kinds' | EliteWare>, string>,
  food: (units: number) => `${units} food a month`,
  kinds: (n: number) => `${n} kinds of food`,
  packs: 'For each three months',
  pack: (units: number, good: EliteWare) => `${units} ${wareOf(units, good)}`,

  cause: {
    gate: 'No street leads to the gate',
    door: 'No street touches the house',
    water: `No open well or fountain within ${ELITE.near} steps`,
    shrine: `No open shrine or altar within ${ELITE.near} steps`,
    baths: `No warm baths within ${ELITE.near} steps`,
    quiet: 'Carts pass the door',
    air: (kind: Kind) => `The ${place(kind)} is too near. Its smoke reaches the house`,
    clients: (n: number) =>
      `They want homes of ${ELITE.clients * 10} people within ${ELITE.near} steps. We have ${n * 10}`,
    noReach: 'Their court needs a pipe. No water tower reaches this place',
    oldChannel: (n: number) =>
      `Their court needs ${ELITE.pipe.water} water. We have ${n}. The Old conduit can carry more`,
    pipe: (n: number) =>
      `Their court needs ${ELITE.pipe.water} water. We have ${n}. Build an aqueduct, or remove baths`,
    noTheatre: 'They want to see a show. We have no theatre',
    noBenches: 'The theatre still has no benches',
    farTheatre: 'The theatre is too far for their walk',
    noShow: `They saw no show in the last ${ELITE.showMonths} months`,
    noTemple: 'They want a temple with a roof. We have none',
    noRoof: 'The temple still has no roof',
    tax: 'The tax has been heavy for more than a year',
    streetFirst: (n: number) => `Our street eats first. We have food for ${n} of ${ELITE.foodFirst} months`,
    noFood: 'No bread, grain, beans, pork or fish lies in a granary',
    noRoad: (what: string, from: Kind) => `No cart can bring ${what} from the ${place(from)}`,
    food: 'food',
    foodComes: 'The servant is on his way to the granary',
    kinds: (n: number, wants: number) =>
      `They ate ${n} ${n === 1 ? 'kind' : 'kinds'} of food in six months. They want ${wants}`,
    ware: (n: number, good: EliteWare) =>
      `The stores need more than ${ELITE.keepsBack} ${WARE_UNITS[good]}. We have ${n}`,
    wareComes: (good: EliteWare) => `The servant fetches ${WARE_UNITS[good]} from the store`,
    saves: TAX_WORDS.homeRooms.slice(0, -1),
    otherOwner: (kind: Kind, why: string) =>
      `${BUILDING_NAMES[kind]}: ${why[0].toLowerCase()}${why.slice(1)}`,
  },

  news: {
    came: (name: number) => `${the(name)} came with two carts and a very long couch.`,
    up: (name: number, level: number) =>
      `${the(name)} have built a new ${['', 'gate', 'court', 'garden', 'dining room'][level]}. The dust was ours.`,
    down: (name: number, need: EliteNeed) =>
      `${the(name)} have shut some rooms. They ask about ${need ? LOST[need] : 'the bread'}.`,
    left: (name: number) => `${the(name)} have closed their shutters. The keeper stays.`,
    gift: (name: number) => `${the(name)} want to give the town something.`,
    supper: (name: number) => `${the(name)} put tables in the street. I found a place at the end.`,
    coins: (name: number, coins: number) => `${the(name)} gave ${coins} coins for the town.`,
  },

  remembers: 'They still talk about the long table, and bear trouble a month longer.',

  gift: {
    title: (name: number) => `A gift from the ${familyName(name)}`,
    once: 'One house gives something each year. You choose what.',
    waits: 'They want to give the town something. Your sign writer has the question.',
    supper: 'Supper in the street',
    supperSays: (homes: number) =>
      `${homes} ${plural(homes, 'home remembers', 'homes remember')} it for ${ELITE_GIFT.joy} months.`,
    coins: (coins: number) => `Take ${coins} coins`,
    coinsSays: (coins: number) => `The chest has ${number(coins)} ${plural(coins, 'coin', 'coins')}.`,
    walk: `Pay ${TOWN_SHARE} for a walk`,
    walkSays: (homes: number, kind: Kind) =>
      `${homes} more ${plural(homes, 'home reaches', 'homes reach')} the ${place(kind)}.`,
    short: (coins: number) => `We need ${coins} more ${plural(coins, 'coin', 'coins')}.`,
  },

  /** In the panel of the house of an old patron. */
  move: 'Let them live here',
  moveSays: `They pay tax from then on, and want what a domus wants. This cannot be undone.`,
};
function wareOf(units: number, good: EliteWare) {
  const words = WARE_UNITS[good];
  if (units !== 1) return words;
  return words.replace(/^(\w+)s\b/, '$1');
}
