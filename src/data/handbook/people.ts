import { MASTER_COMES } from '../greatWorks';
import { FISHING, RHYTHMS, TREES } from '../land';
import { PORTER_UNITS } from '../porters';
import { exactLoads, JOB_NAMES, ROUND_NAMES, VOICES, type Voice } from '../text';
import { PEOPLE_CARDS } from '../text/cards';
import { BARGE_MONTHS } from '../trade';
import { enabled, keys, months, type Page, person, type Rules, span } from './page';

type Role = [picture: string, voice: Voice, trip: string, check: string, next: string];
const roles: Record<string, Role> = {
  mover: [
    'mover',
    'arrives',
    'A family brings its belongings from the gate to an empty plot.',
    'If nobody comes, check for a break in the street. Check the food left in town too.',
    'b-plot',
  ],
  resident: [
    'womanA_jar',
    'withJar',
    'A neighbour walks from home to a well, a fountain, the shrine or the baths. A jar means water for home.',
    'If a door lacks water, check the length of the walk and the floors already served.',
    'water',
  ],
  food: [
    'foodwoman',
    'sellsBread',
    'The food seller walks a round from the shop. Each door on that walk can take food for its pantry.',
    'Before drawing a new round, see whether the shop has anything left to sell.',
    'b-food',
  ],
  goods: [
    'potman',
    'sellsPottery',
    'The pottery seller brings plates to the door. In free play and scenarios, a Decent home gets cloth once everything it needs built is there.',
    'Check for a route from the shop to a store with goods to spare.',
    'b-goods',
  ],
  watch: [
    'watchman',
    'watches',
    'A watchman walks from the post past the doors on his round. Where roofs can burn, his visit protects them.',
    'In the third episode roofs cannot burn. Comfortable homes still need a visit.',
    'b-watch',
  ],
  yard: [
    'builder',
    'repairs',
    'The builder walks a round from the yard. No home needs a builder to rise or stay as it is.',
    'Keep these hands for food or the watch if the town is short.',
    'b-yard',
  ],
  marketHall: [
    'seller',
    'sellsGrain',
    'The market seller leaves the hall with food and goods for nearby homes.',
    'Check the stage of the hall. More stalls let another seller set out.',
    'b-marketHall',
  ],
  cart: [
    'driverA',
    'cartFull',
    'A carter takes goods from a workshop to a store or goes out to fetch supplies. The empty trip takes time too.',
    'Look at both ends of the street. A cart needs room for what it brings.',
    'carts',
  ],
  porter: [
    'porter',
    'porterFull',
    `A porter carries small deliveries of up to ${exactLoads(PORTER_UNITS)} between buildings. The trip follows the same streets as a cart.`,
    'A closed street stops him too. Look for room at the far end.',
    'carts',
  ],
  merchant: [
    'merchant',
    'merchantComes',
    'A merchant comes through the gate by ox cart. He delivers purchases and takes goods away for sale.',
    'A full store can stop a delivery. Check the order and the yearly limit in free play.',
    'trade',
  ],
  hand: [
    'sack',
    'fromField',
    'A farm hand walks out to the harvest and carries a sack back. A long way to the granary costs time.',
    'Check for spare hands when the crop is ready and room to put it away.',
    'b-farm',
  ],
  farmer: [
    'farmer',
    'toRow',
    'The farmer walks from the farmhouse to a crop, works the row and comes home.',
    'Look at the farm year. When no crop needs tending, the hands are free for other work.',
    'fields',
  ],
  herder: [
    'shepherd',
    'sheep',
    'A herder leads sheep to the meadow or pigs to the oaks. The flock gives wool and the pigs give pork.',
    `If the fold has grass but no wool, look at the month. Shearing comes in ${months(RHYTHMS.sheep[0].gives.map((g) => g[0]))}.`,
    'b-sheep',
  ],
  woodman: [
    'woodman',
    'fromTree',
    'The woodman walks from the forester to a tree and brings back timber.',
    'Look for grown trees the pigs have left free. Stumps cannot supply a kiln.',
    'b-forester',
  ],
  boat: [
    'boat_row',
    'boatOut',
    'A fisher rows from the landing to the fishing grounds. The boat stops there to work the net.',
    `Boats fish from ${span(FISHING.months)}. Check the water under every bridge on the way.`,
    'b-landing',
  ],
  barge: [
    'barge',
    'barge',
    'A merchant comes to the quay by water with goods to sell or room for your exports.',
    `The barge needs an open way to the edge of the map. Look for it from ${span(BARGE_MONTHS)}.`,
    'b-quay',
  ],
  pedlar: [
    'pedlar',
    'pedlar',
    'From 100 people on a pedlar walks in through the gate in May and in October. He sits at a food shop with half a load of something that you lack.',
    'He asks more than a partner does. That can still be cheap in a hungry month.',
    'posts',
  ],
  stranger: [
    'oldman',
    'godStranger',
    'Somebody comes through the gate when a temple of the [gods|gods] opens, and after each offering. He stops at some work and goes on to the temple.',
    'He asks for nothing and costs nothing. If no street leads to the temple, he does not come.',
    'gods',
  ],
  master: [
    'masters',
    'mastersCome',
    'A small company comes by road for one stage of a [great-works|great work]: surveyors, sculptors, bronze casters, roofers, or eight people with a crane. They sleep in the [b-camp|camp] and eat what the town eats.',
    `They are at the gate about ${MASTER_COMES} months after the stage begins. Some of the people in these companies are not free. Their pay goes to the owner of the company.`,
    'great-works',
  ],
  ox: [
    'oxcart',
    'oxWithBlock',
    'The driver leads his pair of oxen to the [t-pit|pit]. They bring one [great-block|great block] back to the yard.',
    'He can cross open land, even without a street. Leave him a way round the pit. He cannot take a ferry.',
    'b-quarry',
  ],
};
export function people(r: Rules): Page[] {
  const withOx: Role = [
    'oxcart_drag',
    'fromTree',
    `The woodman leads an ox to the nearest tree he can cut. He trims the fallen trunk. The ox drags home ${exactLoads(TREES.wood)} of [g-wood|wood].`,
    `Allow ${TREES.monthsForOne} months per tree at full work. If he stays home, look for grown trees the pigs have left free.`,
    'b-forester',
  ];
  const names: Record<string, string | undefined> = { ...JOB_NAMES, ...ROUND_NAMES };
  const lines: Record<string, readonly string[]> = VOICES;
  return keys(names)
    .filter((k) => enabled(r, k))
    .map((k) => {
      const role = k === 'woodman' && enabled(r, 'pit') ? withOx : roles[k];
      const [pose, voice, intro, tip, topic] = role ?? [
        'manA',
        'neighbour',
        PEOPLE_CARDS[k as keyof typeof PEOPLE_CARDS]?.about,
        '',
        'work',
      ];
      return {
        id: `p-${k}`,
        chapter: 'People',
        title: names[k]!,
        picture: person(pose),
        intro,
        tip,
        quote: lines[voice].find((line) => !/[{!]/.test(line)),
        more: [topic, k in ROUND_NAMES ? 'rounds' : 'keys'],
        find:
          k === 'mover'
            ? 'why does nobody come nobody moves in immigrants'
            : k in ROUND_NAMES
              ? 'hawker rounds walker'
              : '',
      };
    });
}
