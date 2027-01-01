// The pages about ships, and what the pages of the buildings by the water say. The numbers come from data/hulls.ts.

import { BUILDINGS } from '../buildings';
import { LOAD } from '../goods';
import { CARRIAGE, HULL_KINDS, HULLS, LAUNCH, MEND, MOST_OWN, VOYAGE } from '../hulls';
import { IRON } from '../iron';
import { YIELDS } from '../land';
import { BY_SHIP, DUES_OF, GUESTS, INN_REACH, VESSELS } from '../posts';
import { OYSTERS, SALTED, SAUCE_WAITS, STOCK, WADERS, WEIR } from '../shore';
import { GOOD_NAMES, loadCount, PARTNER_NAMES } from '../text';
import { MAP_WORDS } from '../text/freePlay';
import { MONTH_NAMES } from '../text/rules';
import { SHIP_NAMES } from '../text/ships';
import { building, type Page, person, type Rules, span } from './page';

/** [use, tip, related page] as the other buildings have them. */
export const waterNotes = {
  slip: [
    'Four shipwrights build one hull at a time. Each step takes loads from a store, and more hands for some weeks.',
    `It wants open deep water before it. A hull goes into the water from ${span(LAUNCH)}, so begin a large one in summer or autumn.`,
    'ships',
  ],
  port: [
    'Ships moor at its pier. Its people bring goods from the stores before a trader comes, and put away what he brought.',
    'It needs a pier of three tiles in deep water, and beside it water for a ship. Stop after any stage: each one works alone.',
    'posts',
  ],
  gateInn: [
    'All traders by land stop here. So strange carts leave the streets of the homes, and a new partner comes.',
    `Place it within ${INN_REACH} street steps of the gate. It pays from about 600 people on.`,
    'posts',
  ],
  weir: [
    `Stakes and traps close a river of at most ${WEIR.widest} tiles. They catch ${YIELDS.weir!.units} fish from September to November.`,
    'It takes from the same water as the boats, and no boat passes. Build it where nobody needs the river.',
    'shore',
  ],
  shorehut: [
    `Four people wade for shells from September to June, about ${YIELDS.shorehut!.units} a year. They look after your oyster beds too.`,
    `Half of all shells spoil in a month. A hut needs ${WADERS.tiles} tiles of low water within ${WADERS.within} tiles.`,
    'shore',
  ],
  oysterbed: [
    `Stakes with twigs in low water, within ${OYSTERS.within} tiles of a hut. After ${OYSTERS.months} months they give 15 oysters a year.`,
    `You can also take all ${OYSTERS.all} once, for a feast or a hungry month. Then the bed begins again.`,
    'shore',
  ],
  pans: [
    `Ten people make ${YIELDS.pans!.units / LOAD} loads of salt a year, in the heat from April to September.`,
    'They are paid people of the town, so in summer they lack in the fields. Elsewhere it was not always so. Roman law also sent condemned people to the salt works.',
    'shore',
  ],
  sauceyard: [
    `Eight people turn 6 loads of fish and 1½ loads of salt into 6 loads of sauce a year. The air is bad within ${BUILDINGS.sauceyard.smoke} tiles.`,
    `It takes no fish while the town has food for less than ${SAUCE_WAITS} months. Puteoli, Massilia and Pisae buy the jars.`,
    'shore',
  ],
  ironworks: [
    `It stands within ${IRON.within} tiles of [t-ironOre|iron ore]. One furnace gives 3 loads of iron a year and burns 6 of wood. A beach feeds one, a mine two.`,
    `Bought wood costs more than the iron is worth, so plant your [b-forester|woodman] first. The air is bad within ${BUILDINGS.ironworks.smoke} tiles.`,
    'iron',
  ],
} satisfies Record<string, [string, string, string]>;
export const waterGoods = {
  shellfish:
    'Mussels, cockles, crabs and oysters are a food of their own. The [b-shorehut|hut] brings them from September to June. Half of them spoil in a month.',
  salt: `From [b-pans|salt pans], or from Pisae and Mediolanum. One load keeps ${SALTED} loads of fish that would spoil in the granary. A [b-sauceyard|sauce yard] needs it too, and rich houses like it on the table.`,
  sauce:
    'Fish and salt that stood in the sun. A [b-sauceyard|sauce yard] fills the jars. They go with ships, to rich houses, and to Handsome homes, where a jar does what oil does: it counts as one more food.',
  iron: 'Bars of iron, from [b-ironworks|ironworks] or from a partner. A [b-slip|shipyard] beats nails out of them for a coaster. Pisae and Clavenna sell it, and smiths inland buy a little.',
};

const bill = (kind: (typeof HULL_KINDS)[number]) => {
  const { coins, steps, soundYears } = HULLS[kind];
  const goods = new Map<string, number>();
  for (const step of steps)
    for (const [good, units] of Object.entries(step.goods)) goods.set(good, (goods.get(good) ?? 0) + units!);
  return [
    `${coins} coins`,
    ...[...goods].map(
      ([good, units]) => `${loadCount(units)} ${GOOD_NAMES[good as keyof typeof GOOD_NAMES].toLowerCase()}`,
    ),
    `${steps.reduce((most, { hands }) => Math.max(most, hands), 0)} hands`,
    `sound for ${soundYears} years`,
  ].join(' · ');
};

export function water(r: Rules): Page[] {
  if (!r.ships) return [];
  return [
    {
      id: 'ships',
      chapter: 'Buildings',
      title: 'Ships of our own',
      picture: person('coaster', 3),
      intro:
        'A [b-slip|shipyard] builds a third boat for a landing, a barge, or a coaster for the open sea. The wood comes from your own stores.',
      paragraphs: [
        'The skin grows first, plank after plank from the keel. The ribs go into it. Then pitch, the launch, and for a coaster a mast and a sail. Only a yard at the sea or at a wide river builds her. A step waits until its loads are there.',
        `A barge or a coaster takes the place of the boat that a partner would send. She leaves from a [b-quay|quay], and you save ${CARRIAGE} coins on each load, both ways. Her crew belongs to the quay. A quay has room for ${MOST_OWN}.`,
        `Autumn storms are hard. She stays at home in ${MONTH_NAMES[VOYAGE.stormMonth - 1]}, unless you tell her to sail. A storm at sea costs half of the cargo and the sail. The people always come home.`,
        `In her last sound year she leaks. The yard mends her from ${MONTH_NAMES[MEND.months[0] - 1]} to ${MONTH_NAMES[MEND.months.at(-1)! - 1]} if the stores have what she needs. Without that she stays on the bank.`,
      ],
      facts: HULL_KINDS.map((kind) => [SHIP_NAMES[kind], bill(kind)]),
      tip: 'A barge pays from about 600 people on. A coaster needs a town that sells a lot by sea.',
      more: ['b-slip', 'b-quay', 'b-landing', 'trade'],
      find: 'ship ships boat shipyard yard coaster barge launch sail storm',
    },
    ...(r.posts ? [posts()] : []),
    ...(r.shore ? [shore()] : []),
    ...(r.iron ? [iron()] : []),
  ];
}
function posts(): Page {
  const guests = Object.entries(GUESTS).map(([map, list]) => [
    MAP_WORDS[map]?.name ?? map,
    list.map(({ partner }) => PARTNER_NAMES[partner]).join(', '),
  ]);
  return {
    id: 'posts',
    chapter: 'Buildings',
    title: 'Inn and port',
    picture: building('port', 5),
    intro:
      'The partners of your map buy only so much. An [b-gateInn|inn at the gate] and a [b-port|port] bring new ones, and a place where goods wait for them.',
    paragraphs: [
      'A port stands half in the water, at the sea, a lake or a wide river. Where the land has only a narrow river, the same button builds a wharf in three parts, and barges come to it.',
      'New partners stand in Goods and trade beside the old ones. The town buys a good or sells it, never both.',
      `Coasters sail from ${span([4, 10])}. The grain ship of Africa comes in June and in August with ${VESSELS.grainship.loads} loads. A timber bridge below the port stops every ship with a mast.`,
      `With a harbour office, or with the scales of the town at the inn, you ask dues. The usual ones are ${DUES_OF.usual.coins} coins a load. Heavy dues bring ${DUES_OF.heavy.coins} and send a quarter of the trade away. Without dues they take a tenth more.`,
      `Whoever moors at the port pays about ${BY_SHIP * 100} coins more on each hundred, also a partner from the first days, because a ship carries a load for far less than an ox.`,
      'A new partner stays a partner. If his place is shut, he waits, and your orders wait with him.',
    ],
    facts: guests,
    tip: 'Below 600 people nobody needs either of them. The inn is cheaper, and a town by the sea earns more with a port.',
    more: ['b-gateInn', 'b-port', 'ships', 'trade', 'p-pedlar'],
    find: 'port harbour harbor inn gate dues pier crane warehouse merchant pedlar partner',
  };
}

function shore(): Page {
  return {
    id: 'shore',
    chapter: 'Buildings',
    title: 'Life from the water',
    picture: person('wade', 1),
    intro:
      'The fish of a ground can run out. [b-landing|Boats], a [b-weir|weir] and people who wade take from what is there, and each month some of it grows back.',
    paragraphs: [
      `A full ground has ${STOCK.fish} fish. Down to half of that nobody notices. Below it each net brings less.`,
      'Each place asks how much its people take. Leave enough, and they stay at home when half is gone. Take what is there, and you get more for two years, and then less and less. One quiet year brings most of it back.',
      'Each water has its own months. A river gives most in March and April, the open sea in early summer, and a lagoon in autumn.',
      `In the heat of June, July and August fresh fish spoils: one load in twenty each month. Salt keeps it: one load keeps ${SALTED} loads.`,
    ],
    facts: [],
    tip: 'One landing for each ground can go on for ever. Think before you build the second.',
    more: ['b-landing', 'b-weir', 'b-shorehut', 'b-oysterbed', 'b-pans', 'b-sauceyard'],
    find: 'fish shells oysters salt garum sauce sea weir overfishing mussels crabs',
  };
}

function iron(): Page {
  return {
    id: 'iron',
    chapter: 'Buildings',
    title: 'Iron from the land',
    picture: person('ironpick', 1),
    intro:
      'Two maps have ore. At the river mouth the sea lays black sand on the southern beach. At Comum black rock stands on a red hill, and another vein goes into the mountain.',
    paragraphs: [
      `Winter storms bring 3 loads to the beach each year, for ever. The hill holds 24 loads and the tunnel 48. Everywhere else you buy iron.`,
      `Ore is too heavy to travel, so [b-ironworks|ironworks] stand beside it. Each load of iron burns ${IRON.wood} loads of wood, and in the tunnel half a load more for props.`,
      `After 24 loads water comes into the tunnel. A drain takes it away. When the vein is thin you may follow it down once, or close the mouth. The brook below runs red, a quarter of the fish at its mouth stay away, and no aqueduct drinks from it.`,
      'Many who dug for Rome were not free, and the mines were among the worst places to be sent. Here they are workers of the town, with a wage and a door of their own. That was not the rule.',
      'Two things are not as they were. Pliny wrote that Comum was famous for its iron and had no mine. We put one there for the valleys farther east. And our beach is an invention: the ore of Elba went ashore far south of here.',
    ],
    facts: [],
    tip: 'Below 600 people it is better to buy the little iron that you need.',
    more: ['b-ironworks', 't-ironOre', 'g-iron', 'ships', 'b-forester'],
    find: 'iron ore mine tunnel furnace slag bars smelting charcoal metal',
  };
}
