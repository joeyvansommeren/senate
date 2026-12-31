// The page about the gods, and what the page of each temple says. The numbers come from data/gods.ts.
import { FAVOUR_LASTS, GOD_AURA, GOD_IDS, GOD_PLACES, GODS, type God, OFFERING } from '../gods';
import { LOAD } from '../goods';
import { RANKS } from '../rank';
import { exactLoads, GOOD_NAMES, MONTH_NAMES } from '../text';
import {
  FAVOUR_LINES_OF_GODS,
  feastDay,
  GOD_NAMES,
  LIKES_WORDS,
  POWER_LINES,
  WANTS_SHORT,
} from '../text/gods';
import { RANK_CARDS } from '../text/rank';
import { building, type Page, type Rules } from './page';

const TIPS: Record<God, string> = {
  jupiter: 'Look at the highest level ground before the homes climb up there.',
  minerva: 'She pays best with two weavers or a full press. Keep her doors away from the way to the store.',
  venus: 'Plant trees and a garden round the place first. Her own roses do not count.',
  diana: 'Leave some trees standing. A stump is no tree, and a forester does not know which ones are hers.',
  vulcan: `Kilns want to be away from homes too. Put him out there with them.`,
  hercules: 'A store near the gate has carts at its door all day. He likes that street.',
  portunus: 'Build him where the barge already comes. Two quays share one god.',
  mercury: 'Sell something first. The more you trade, the more he is worth.',
};
/** [use, tip, related page] as the other buildings have them. */
export const godNotes = Object.fromEntries(
  GOD_IDS.map((god) => [
    god,
    [
      `${POWER_LINES[god](1)} Where ${GOD_NAMES[god]} does not like the ground, it is half of that.`,
      TIPS[god],
      'gods',
    ],
  ]),
) as Record<God, [string, string, string]>;
export const godPictures = Object.fromEntries(
  GOD_IDS.map((god) => [god, building(`god_${god}`, 4)]),
) as Record<God, string>;
/** Rows for the page of one temple. */
export function godFacts(god: God): string[][] {
  const { gives } = GODS[god];
  const goods = gives
    .map(({ good, loads }) => `${exactLoads(loads * LOAD)} of [g-${good}|${GOOD_NAMES[good].toLowerCase()}]`)
    .join(' or ');
  return [
    ['Before you build', WANTS_SHORT[god]],
    ['Likes', LIKES_WORDS[god].whole],
    ['Feast', feastDay(god, MONTH_NAMES)],
    ['Offering', `${OFFERING.coins} coins and ${goods}`],
    ['Favour', FAVOUR_LINES_OF_GODS[god]],
  ];
}

export function gods(r: Rules): Page[] {
  if (!r.gods) return [];
  const places = RANKS.flatMap(({ id }, i) =>
    GOD_PLACES[i + 1] > GOD_PLACES[i]
      ? [[RANK_CARDS[id].roman, `${GOD_PLACES[i + 1]} ${GOD_PLACES[i + 1] === 1 ? 'place' : 'places'}`]]
      : [],
  );
  return [
    {
      id: 'gods',
      chapter: 'Buildings',
      title: 'Gods',
      picture: building('temple', 5),
      intro:
        'Give a god a house, and something stays in the work of the town for good. The rank decides how many can come. Ceres takes no place.',
      paragraphs: [
        `A temple goes up in four stages. The altar serves as a shrine. The walls give ${GOD_AURA.points} beauty within ${GOD_AURA.reach} tiles. The power begins with the roof. After the opening there is a feast each year, and you may give.`,
        'Each god asks for something before you build. That is asked once. Each god also likes a kind of ground. There the power is whole, elsewhere half. The town looks at that on the first of every month.',
        `An offering costs ${OFFERING.coins} coins and some goods, and brings one favour. Most last ${FAVOUR_LASTS.venus} months. The next offering, to any god, is possible after ${OFFERING.rest} months.`,
        'No power fades and no god is ever angry. Remove a temple and its place is free again, but nothing is paid back.',
      ],
      facts: [...places, ...GOD_IDS.map((god) => [`[b-${god}|${GOD_NAMES[god]}]`, POWER_LINES[god](1)])],
      tip: 'A temple takes years to earn back its price. Choose the god of the work that your town does already.',
      more: ['b-temple', 'p-stranger', 'growth'],
      find: 'god gods temples worship offering favour religion',
    },
  ];
}
