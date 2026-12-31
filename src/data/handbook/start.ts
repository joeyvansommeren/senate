import { LOOK_AHEAD } from '../../sim/food';
import { FAMILY } from '../../sim/names';
import { BUILDINGS } from '../buildings';
import { STEP_COUNTS_ONE } from '../episodes/one';
import { CROPS } from '../fields';
import { FOOD_FOR_NEWCOMERS, MAX_FLOORS, PEOPLE_PER_FLOOR } from '../homes';
import { RHYTHMS } from '../land';
import { FREE_PLAY_START } from '../modes';
import { CREDIT, RUIN } from '../rules';
import { BUILDING_NAMES, coins, EPISODE_NAMES, loadsOf, MONTH_NAMES, PLACES } from '../text';
import { capacity } from './buildings';
import { enabled, type Page, type Rules, span } from './page';

const chapter = 'Start here';
/** "Arretium, Pisae or Comum" */
const listed = (names: string[]) => `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`;
const month = (n: number) => MONTH_NAMES[n - 1];
export function start(r: Rules): Page[] {
  const fields = enabled(r, 'farmhouse');
  const plain = MAX_FLOORS[1] * PEOPLE_PER_FLOOR;
  const pages: Page[] = [
    {
      id: 'stuck',
      chapter,
      title: 'My town stands still',
      intro:
        'Pause. Start with the hands. A second shop does little good if the first has nobody behind the counter.',
      facts: [
        [
          'Hands',
          'Open People. If a [work|workplace] lacks hands, pause a workshop that can wait. Leave the food shop and its stores open.',
        ],
        [
          'Food ahead',
          `A home adds a floor only if food will last ${LOOK_AHEAD} months, harvests and grain carts included. Add a field or buy grain. With less than ${FOOD_FOR_NEWCOMERS} month left, new families wait too.`,
        ],
        [
          'Full places',
          'A full [b-well|well], fountain, shrine or bath stops new floors around it. Build a second one.',
        ],
        [
          'Coins',
          'Open Money. If wages outrun sales and taxes, pause work and [trade|sell what you can spare].',
        ],
        [
          'The sign',
          'Click a home. Read Missing, then look up [signs|the sign]. If the door is loud, follow the [quiet|carts] to their store.',
        ],
      ],
      more: ['capacity', 'growth', 'money', 'remove', 'modes'],
      find: 'stuck stopped stalled nothing happens what do I do next no growth not growing cannot grow nobody works',
    },
    {
      id: 'first',
      chapter,
      title: 'The first year in the story',
      scope: 'Story',
      scene: 'first',
      caption: `Turn off the road from the gate. Give all ${STEP_COUNTS_ONE.plots} plots a door on the side street. Put the well halfway along.`,
      intro:
        'Start at the gate. Run a cart road past your house. Leave a quiet street for the families who come to work.',
      facts: [
        [
          'Spring',
          `Lay [b-plot|house plots] on the side street. Keep each door within ${BUILDINGS.well.reach} street steps of a [b-well|well].`,
        ],
        [
          'Summer',
          'Watch the [p-food|food seller] walk home. If the last door goes hungry, check the shop’s grain and the round.',
        ],
        [
          'Autumn',
          'Your family has a kiln. Give it clay, wood and a [b-store|store] on the cart road. Leave the side street clear.',
        ],
        [
          'Winter',
          'Open Money. Check how much the plates brought in and what the next month of work will cost.',
        ],
      ],
      more: [...(fields ? ['first-free'] : []), 'growth', 'stuck', 'keys'],
      find: 'tutorial beginner start story guide how to play',
    },
    {
      id: 'modes',
      chapter,
      title: 'Which town shall I play?',
      intro: `For a guide who stays with you, start with the story. For a town you can keep building, choose free play. Both lie on the map of Italy. Open it with ${PLACES.name} on the start page.`,
      facts: [
        [
          'Story',
          'Click the first plate on the road between the hills. Follow the guide. In the first two episodes one merchant trades with you. In the third you have two partners and need a quay for Pisae. Roofs cannot burn.',
        ],
        [
          'Free play',
          `Rope marks the room for a town near ${listed(Object.values(PLACES.at).map(({ short }) => short))}. Click it. Name your family and your town, or leave both empty and be ${FAMILY}. Pick the [levels|difficulty] and choose ${PLACES.found}. A place can hold more than one. Trade with neighbours. Work towards [growth|town ranks] and a council. ${fields ? 'New towns have [fields|farmhouses] and [ditches|ditches].' : 'This older town keeps its [b-farm|farms].'}`,
        ],
        [
          'Scenarios',
          'Each letter on the map is one. Click a closed letter to read who writes. You take over a working town. Meet its goals by the last day. Trade and fire depend on the town. There are no ranks.',
        ],
        [
          'Older farms',
          'The story, most scenarios and older free towns use [b-farm|wheat farms]. The third episode, most scenarios and older free towns can also grow [b-beans|bean fields]. Some scenarios have farmhouses and presses.',
        ],
      ],
      tip: `Watch [money|Money] in every town. Credit runs to ${coins(CREDIT)} coins. Below ${coins(RUIN)} coins you lose the town. A new town on Calm stops at the credit limit.`,
      more: ['first', ...(fields ? ['first-free'] : []), 'saving'],
      find: 'what is different modes episodes scenario free play places map italy letter found name family new game',
    },
    {
      id: 'capacity',
      chapter,
      title: 'How many do I need?',
      intro: `Count people first. A floor holds ${PEOPLE_PER_FLOOR} people. A full Plain home holds ${plain}. Count only the doors the seller can reach.`,
      headings: [0],
      facts: [
        ['Building', 'People served', 'Full Plain homes'],
        ...(['well', 'food', 'bakery', 'farmhouse'] as const)
          .filter((k) => enabled(r, k))
          .map((k) => {
            const { people, line } = capacity(k);
            return [
              `[b-${k}|${BUILDING_NAMES[k]}]${k === 'farmhouse' ? ' · New free towns' : ''}`,
              line,
              String(Math.floor(people / plain)),
            ];
          }),
      ],
      tip: `The bakery uses grain you already have. Count the grain once. A dry summer cuts the [b-well|well’s supply] only in ${EPISODE_NAMES[2]}.`,
      more: ['water', 'rounds', 'food', ...(fields ? ['fields'] : ['b-farm'])],
      find: 'how many homes per well food shop bakery farmhouse people capacity serves feeds',
    },
  ];
  if (fields)
    pages.splice(2, 0, {
      id: 'first-free',
      chapter,
      title: 'The first year in free play',
      scope: 'New free towns',
      scene: 'quiet',
      caption: 'Put the store on the cart road. Let the food seller turn into the street of homes.',
      intro: `One way to begin in the valley of Arretium. You have ${loadsOf(FREE_PLAY_START.grainLoads)} of grain. Let the channel wait until the town earns its keep.`,
      facts: [
        [
          month(FREE_PLAY_START.month),
          'Join the gate to your house. Add about 12 plots, a well and a food shop on a side street. Put a store on the cart road. Start a [b-sheep|sheepfold] by a meadow.',
        ],
        [
          span(RHYTHMS.sheep[0].gives.map((g) => g[0])),
          'The first shearing is small. Open a [b-weaver|weaver’s shop] when the wool reaches the store. Sell spare cloth under Goods and trade.',
        ],
        [
          month(CROPS.millet.grows.at(-2)!),
          'Place a [b-farmhouse|farmhouse] early in the month. Check for millet in the preview. The first harvest is small. Add a granary.',
        ],
        [
          month(CROPS.millet.grows.at(-1)!),
          'Add a clay pit and a forester for the family kiln. Sell plates. Build a separate [b-kiln|kiln] only if you have spare hands.',
        ],
        [
          span(CROPS.millet.reaps),
          'Bring in the millet. If hands run short, pause the kiln. Check Food before you add more plots.',
        ],
        [month(CROPS.beans.grows[0] - 1), 'Check wages and sales. If grain will run short, buy some now.'],
        [
          month(CROPS.beans.grows[0]),
          `Choose Fields. Sow beans on spare ground by the same farmhouse for ${month(CROPS.beans.reaps[0])}. Leave the millet in place.`,
        ],
        [
          'Winter',
          'Keep clay, wood and coins for the [b-conduit|channel and tower]. Plan a fountain and a shrine before paying bakers.',
        ],
      ],
      more: ['fields', 'trade', 'stuck', 'growth'],
      find: 'what do I do in my first free year beginner calendar',
    });
  return pages;
}
