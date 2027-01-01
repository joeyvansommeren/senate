import { EVENTS_ALWAYS } from '../episodes/two';
import { FIRE } from '../fire';
import { FREE_EVENTS, type FreeEventId, SCENARIO_WARNINGS } from '../freePlay';
import { SPOILS } from '../goods';
import { HERDS } from '../land';
import { CREDIT, RUIN } from '../rules';
import { BOOKS } from '../scenarios';
import { KNOT } from '../scenarios/knot';
import {
  coins,
  exactLoads,
  HARBOUR_WORDS,
  LENS_NAMES,
  MAP_WORDS,
  MONTH_NAMES,
  PLACES,
  SNAKE_WORDS,
  WATER_LINE,
  WOLF_WORDS,
  yearName,
} from '../text';
import { BARGE, BARGE_MONTHS, OX_CART } from '../trade';
import { BOATMAN, SNAKE, WOLF } from '../visits';
import { building, enabled, type Page, person, type Rules } from './page';

// Keep the checks a reader can act on. Leave the news and the letters on the wall.
const warnings: Record<string, [string, string, string]> = {
  foodFirst: [
    'Food running low',
    'food',
    'Open Food. Compare the months left with the next harvest. Order grain while the cart can still get here in time.',
  ],
  foodLast: [
    'The last food',
    'trade',
    'Buy grain. Check the street from the gate to the granary, then the food shop and its round.',
  ],
  credit: [
    'An empty chest',
    'money',
    'Pause the work you can spare. Check whether a buyer can reach the goods in your store.',
  ],
  locked: [
    'When traders stop selling',
    'money',
    `A purchase, building or stage cannot take you below ${coins(CREDIT)} coins. Sell goods before you spend again.`,
  ],
  nearRuin: [
    'The lenders are near',
    'money',
    `Below ${coins(RUIN)} coins the town ends. Check wages and sales before the next pay day.`,
  ],
  winterRoad: [
    'The road in winter',
    'levels',
    'On Stern, barges usually stop in November. Partner carts stop in December. Both return in March. Fill your stores and set aside coins for wages.',
  ],
  coinsLast: [
    'Spending more than you earn',
    'money',
    'Compare wages and repairs with taxes and sales. Check which workshops have gone a month without making anything.',
  ],
  secondCrop: [
    'An idle field',
    'fields',
    'Open the farm year. On spare ground, sow a crop that fills the empty months.',
  ],
  noLand: [
    'Too little pasture',
    'p-herder',
    `Pigs need ${HERDS.pigs.tiles} free oaks. Sheep need ${HERDS.sheep.tiles} tiles of meadow without a trough. Check what other herds use.`,
  ],
  farFish: [
    'A long trip to fish',
    'b-landing',
    'Follow the boat. For the next landing, choose a bank nearer the fish and check the way under bridges.',
  ],
  refuses: [
    'A store turns goods away',
    'carts',
    'Check the order for this good. Choose Takes and leave room on the shelf.',
  ],
  quayWinter: [
    'The winter crossing',
    'b-quay',
    'Check how much an ox cart can take before promising a winter delivery.',
  ],
  limit: [
    'The last sale this year',
    'trade',
    'The yearly limit is full. Keep the rest for the town or wait for the new year.',
  ],
  carts: [
    'Carts at the door',
    'quiet',
    'Look for a shorter way between the workshop and the store. Keep that street clear of homes.',
  ],
  ditch: [
    'Water beside dry fields',
    'ditches',
    'Follow the ditch back to fresh water. Look for an uphill tile or a street without planks.',
  ],
  stone: ['Stone for a street', 'g-stone', 'Find the doors where carts pass. Save stone for those tiles.'],
  marketHall: [
    'Room for a market hall',
    'b-marketHall',
    'Leave room for the hall where the sellers can reach several rounds.',
  ],
  aqueduct: ['Another spring', 'b-aqueduct', 'Compare the cost of the channels before you choose a spring.'],
  largeBaths: [
    'A crowd at the baths',
    'b-largeBaths',
    'Check the spare water in the tower before you plan larger baths.',
  ],
  theatre: ['A place for a show', 'shows', 'Look for a slope away from homes. Flat land needs arches.'],
  gardens: [
    'Room for a garden',
    'beauty',
    'Open Beauty. Look for ground that several homes share and leave hands for the gardeners.',
  ],
  oneMore: ['A finer home', 'growth', 'Look under Missing at a Comfortable home. The next step is a choice.'],
  districts: [
    'Names for the streets',
    'districts',
    'Mark off a district in the ledger to see which part of town needs help.',
  ],
  stoneFull: [
    'A full quarry yard',
    'g-stone',
    'Check the store for room. Lay stone past busy doors or look for a buyer.',
  ],
  drySpring: [
    'A dry spring',
    'dry-spring',
    'Look at the farm panel for the harvest of this year. Land beside a wet ditch loses nothing.',
  ],
  riverRises: [
    'The river rises',
    'river',
    `Open ${LENS_NAMES.safety} to see where the water will come. Allow for repairs in December. Landings, quays and wheels need none.`,
  ],
  mixedLoaf: [
    'Barley in the bread',
    'g-barley',
    'After a yes each loaf takes half as much grain. When there is grain enough again, the baker stops by himself.',
  ],
  barleyLeft: [
    'Barley that nobody takes',
    'g-barley',
    'Homes without bread and the brewer take barley, and nobody else. Sow only what they use in a year.',
  ],
  goldSand: [
    'Gold in the stream',
    'gold-sand',
    'Look who fishes below before you wash. Their boats bring back half while the water stays brown.',
  ],
  brewhouse: [
    'A place to brew',
    'b-brewhouse',
    'Look for a place near a well or the lake where his carts pass no good homes.',
  ],
  brickyard: [
    'Bricks for the masons',
    'b-brickyard',
    'Dig more clay first if the kilns already wait for it. The yard takes as much as three kilns.',
  ],
  hillVines: ['Vines on a hill', 'b-winePress', 'Leave ground for vines beside the press.'],
};

function warningScope(id: FreeEventId, topic: string) {
  if (EVENTS_ALWAYS.some((event) => event.id === id)) return undefined;
  if (SCENARIO_WARNINGS.some((event) => event.id === id)) return 'Free play and scenarios';
  if (id === 'brewhouse' || id === 'goldSand') return 'New towns at Comum';
  return ['fields', 'ditches', 'dry-spring', 'g-barley', 'river', 'b-brickyard'].includes(topic) ||
    id === 'stoneFull'
    ? 'New free towns'
    : 'Free play';
}

/** What the hole means, and not who showed it: that is for the street to see. */
function hole(r: Rules): Page[] {
  if (!enabled(r, 'news')) return [];
  return [
    {
      id: 'hole',
      chapter: 'Warnings and advice',
      scope: `New free towns in ${PLACES.at['arretium-open'].short}`,
      title: 'A hole in the granary',
      picture: building('granary'),
      intro: `Each month mice and damp take ${SPOILS.grain! * 100}% of the grain in a granary. A hole under the wall shows where they get in.`,
      paragraphs: [
        `Click the granary. For a month you can choose ${SNAKE_WORDS.button}. The mason asks ${SNAKE.asks} sacks of grain. His clay then keeps up to ${SNAKE.saves} sacks a month, for ${SNAKE.months} months.`,
        'You may also leave the hole. The loss stays as it was before.',
        'The roof of the [b-temple|Temple of Ceres] ends the loss in every granary.',
      ],
      more: ['b-granary', 'b-temple', 'food'],
      find: 'mice damp spoiled spoils grain lost disappears clay mason',
    },
  ];
}

/** What a player can do, and not who comes. */
function lampAndBuckets(r: Rules): Page[] {
  if (!enabled(r, 'visits')) return [];
  const last = MONTH_NAMES[BARGE_MONTHS[1] - 1];
  const lights = MONTH_NAMES[BOATMAN.lights - 1];
  const page = { chapter: 'Warnings and advice', scope: 'New free towns' };
  return [
    {
      ...page,
      id: 'lamp',
      title: 'A lamp on the quay',
      picture: building('quay', 3),
      intro: `Barges sail until ${last}. In ${lights} a partner can send an ox cart with room for ${exactLoads(OX_CART)}. A lamp can bring a barge with room for ${exactLoads(BARGE)} instead.${r.stern ? ' From December to February neither comes.' : ''}`,
      paragraphs: [
        `Once in the life of a town the people at the quay may ask for a lamp when a barge comes. Click the quay that month and choose ${HARBOUR_WORDS.button}. It costs ${BOATMAN.coins} coins and works for that November alone.`,
        'A lamp helps when more than a cart can carry waits at the quay, or when a store runs low before winter. The limits of the year stay as they are. Without such a load, keep the coins.',
      ],
      more: ['b-quay', 'trade'],
      find: 'harbour light winter barge november lamp oil',
    },
    r.fire && {
      ...page,
      id: 'buckets',
      title: 'Neighbours with buckets',
      picture: person('bucket'),
      intro: `When a roof smells of smoke for the first time, the neighbours may offer to carry water. Click the building and choose ${WOLF_WORDS.button}. It costs ${WOLF.coins} coins.`,
      paragraphs: [
        `They need a well or a fountain within ${WOLF.water} steps of the door. If the water arrives in time the smoke goes. The beam stays hot. After ${FIRE.rest} quiet months the roof can smoke again.`,
        'If a watchman can reach the door in time, keep your coins. His [b-watch|Watch post] serves more than one roof. Water beside the building keeps a roof cool.',
      ],
      more: ['fire', 'b-watch'],
      find: 'smoke smell bucket water fire neighbours first warning',
    },
  ].filter((one) => one !== false);
}

export function events(r: Rules): Page[] {
  return [...hole(r), ...lampAndBuckets(r), ...warningsOf(r)];
}
function warningsOf(r: Rules): Page[] {
  const byBoat = Object.values(r.partners).some((partner) => partner.onlyBoat);
  return FREE_EVENTS.flatMap(({ id, kind }) => {
    if (kind === 'news' || !enabled(r, id) || !warnings[id]) return [];
    const [title, topic, intro] = warnings[id];
    if (
      !enabled(r, topic.replace(/^[bg]-/, '')) ||
      (topic === 'fields' && !enabled(r, 'farmhouse')) ||
      (topic === 'ditches' && !r.water) ||
      (topic === 'beauty' && !r.beauty) ||
      (topic === 'districts' && !r.blocks) ||
      (id === 'oneMore' && !r.handsome) ||
      (id === 'nearRuin' && r.calm) ||
      (id === 'winterRoad' && r.stern === false) ||
      (id === 'quayWinter' && (r.stern || byBoat))
    )
      return [];
    let advice = intro;
    if (r.stern && id === 'foodLast')
      advice =
        'Buy grain while the carts run. They return in March. Until then keep food at home and check the food shop and its round.';
    if (byBoat && id === 'foodFirst')
      advice =
        'Open Food. Compare the months left with the next harvest. Grain comes by boat from March to October and needs a working quay.';
    if (byBoat && id === 'foodLast')
      advice =
        'Try beans from Cortona. Its carts run all year. Grain from Pisae needs a working quay and a sailing month.';
    return [
      {
        id: `event-free-${id}`,
        chapter: 'Warnings and advice',
        scope: warningScope(id, topic),
        title,
        intro: advice,
        more: [topic, 'stuck'],
      },
    ];
  });
}

export function scenarios(): Page[] {
  return BOOKS.map((s) => {
    const day = (months: number) => {
      const end = s.start.month - 1 + months;
      return `1 ${MONTH_NAMES[end % MONTH_NAMES.length]} ${yearName(s.start.year + Math.floor(end / MONTH_NAMES.length))}`;
    };
    const counts = [day(s.months)];
    if (s.after)
      for (const { from, choices } of s.moments)
        for (const { does } of choices)
          if (from && does.ends) counts.push(`${day(does.ends)} with ${s.people[from].name}`);
    const who = Object.values(s.people)[0];
    return {
      id: `story-${s.id}`,
      chapter: s.after ? 'Start here' : 'Scenarios',
      scope: s.after ? 'Story' : 'Scenario',
      title: s.name,
      intro: s.line,
      ...(s.id === 'the-poet' && {
        paragraphs: [
          'Open the home opposite the shrine to see Ruso’s shortest walk. He needs a running fountain somewhere on it. He avoids kiln doors and empty or closed Food shops. Keep cart noise off the last six steps.',
          'Ruso starts at the gate in August. If the street changes under his feet or the walk goes badly, he tries again next month. Keep a good road until the count. Stone quiets cart wheels.',
          'The theatre starts with a stone wall. Book a reading for a date after Ruso settles in. Only neighbours who reach this theatre count. Keep the street to the gate open. A merchant pays for pottery when he leaves through the gate.',
        ],
        tip: 'You can move a kiln. You can also join two streets and take out one short piece of road.',
      }),
      ...(s.id === 'the-wedding-ladder' && {
        paragraphs: [
          'Plant vines in March and olive trees by May. A dry hill gives a full harvest. The meadow gives three fifths.',
          'Late in the meadow? Give the same crop another press uphill. Add a Wine press by March 23 BCE for late vines. Add an Olive press by May 23 BCE for late trees.',
          'Leave two tiles between the plants and a street for houses. A vine or olive tree with a press must touch a wall. A corner does not count. Open the home to check.',
          'Each settled family counts once. Wine opens in April. Count whole loads in stores, less anything promised away. Grain from a letter waits at the gate if the granary is full. Hold all four goals for three months without missing a meal to count early.',
        ],
      }),
      ...(s.id === KNOT.id && { paragraphs: KNOT.handbook }),
      ...(s.features?.includes('beer') && {
        paragraphs: [
          'Sow barley for beer and millet for bread. Mediolanum sells only 5 loads of grain a year. Clavenna sells beans. Build the Brewhouse near water. He starts a kettle from October to March.',
          'Put a Wooden bench beside a street. Count each settled home with food and beer within 3 street steps once. Open a home to check. Take the wine sellers’ coins and only homes on the farm side of the gate road count for supper.',
          'The baker counts homes with food and bread in at least 2 of the last 3 meals. They can be anywhere. Keep 10 families on the old side of the gate road. Hold all four goals for 3 months without a missed meal to count early.',
        ],
      }),
      ...(s.features?.includes('flood') && { paragraphs: WATER_LINE.guide }),
      facts: [
        ['Where', MAP_WORDS[s.map].name],
        ['A voice in town', `${who.name}, ${who.who}`],
        [s.after ? 'First count' : 'Original deadline', counts.join(' or ')],
        ...s.goals
          .filter((g) => g.main)
          .map((g) => [
            g.atMost ? 'Hungry months' : g.text,
            `${g.atMost ? 'At most ' : ''}${g.of.toLocaleString('en')}${g.measure === 'paid' ? ' coins' : ''}`,
          ]),
      ],
      more: ['modes', 'food', 'trade'],
    };
  });
}
