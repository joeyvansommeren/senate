import { DESIGNS, DRAWN_PIECES, PIECES, REACH, SACRED_REACH } from '../beauty';
import { FUEL } from '../bigTown';
import { CROSSINGS, PIER_MONTHS, TIMBER_LASTS, wearsOut } from '../crossings';
import { HOME_EPISODES } from '../episodes';
import { CROPS } from '../fields';
import { GOOD_DEFS, LOAD } from '../goods';
import { WATER } from '../irrigation';
import { HERDS } from '../land';
import { BRINGS, FETCHES } from '../making';
import { PIT } from '../rockFields';
import { CLEAR_COST } from '../rules';
import { PAVING } from '../stone';
import { CROSSING_NAMES, DESIGN_NAMES, FORM_NAMES, GOOD_NAMES, PIECE_NAMES, THING_NAMES } from '../text';
import { type CardText, CROSSING_CARDS, PIECE_CARDS, THING_CARDS } from '../text/cards';
import { PAVING_TOOL } from '../text/stone';
import { exactLoads, loadsOf } from '../text/ui';
import { BARGE, BARGE_MONTHS, OX_CART } from '../trade';
import { WARES } from '../wares';
import { building, burnsWood, enabled, keys, type Page, person, type Rules, span } from './page';
import { waterGoods } from './water';

const voice = (card: CardText | undefined) => ({ quote: card?.says.any?.[0], speaker: card?.who });
const goodsArt: Record<string, string> = {
  beer: 'beermule',
  brick: 'cart_clay',
  bronze: 'cart_wood',
  iron: 'ironbar',
  shellfish: 'wade',
  salt: 'salt_basket',
  sauce: 'amphora_porter',
};
function goods(r: Rules): Page[] {
  const notes: Record<string, string> = {
    grain:
      'A shop can send grain straight to the door for porridge. A [b-bakery|bakery] turns it into bread.',
    bread: 'A loaf starts as grain. Leave room in the granary for the bread that comes back.',
    pottery: 'Homes want plates. The temple needs them for its opening. Set some aside before a sale.',
    wool: 'The sheep give wool at shearing. Keep some for the [b-weaver|weaver] before selling the rest.',
    cloth:
      'A [b-goods|pottery seller] brings cloth to a Decent home only when everything it needs built is there. Check the baths, quiet, air and beauty first.',
    stone: `All kinds of stone go on the same shelf. To quiet the wheels, choose ${PAVING_TOOL.title}, then [quiet|${PAVING_TOOL.stone}]. Drag along an existing street.`,
    clay: 'Potters fire clay in a kiln. Builders also ask for it when the temple goes up.',
    wood: 'Keep wood for firing plates and for building. Check the supply before promising more to a buyer.',
    fish: 'The landing sends fish to the granary. A long trip to the grounds leaves less time for the nets.',
    pork: 'Pigs eat under the oaks. Keep some of the pork for a change from bread.',
    beans: 'Beans give homes a change from grain. Leave room on the shelf before the harvest.',
    vegetables: 'Grow these on wet land. They can go beside another dish and still give variety.',
    barley: `${enabled(r, 'dry-spring') ? 'Barley stands where a [dry-spring|dry spring] stops the wheat, and grows well on grass.' : 'Barley grows well on grass.'} Good soil gives less of it. Homes without bread cook it before they touch the grain. A baker takes half barley only when his grain runs out, and he asks first. So a grown town uses little of it.`,
    beer: 'Plain and Decent homes drink it when they have no wine. After a cup, a home waits a month longer before it loses its level. One load lasts twenty homes half a year.',
    brick:
      'A [b-brickyard|brickyard] lays them out in the sun from March to October. Great works take them by the load. In new free towns garden walls and paving use them before they use plates.',
    bronze:
      'It comes in bars, by cart or by barge. No partner buys it back, so order only what a [great-works|great work] asks for.',
    marble:
      'It comes in whole blocks by cart, or from Luna by boat. At Comum a yard beside ' +
      `${enabled(r, 'pit') ? '[rock-marble|pale rock]' : 'pale rock'} cuts it. [great-works|Great works] with reliefs and columns ask for it.`,
    silver: `Only for a [b-mint|mint] whose own bronze is out. One partner brings ${r.partners.pisae.sells.silver ?? 2} loads a year in a small heavy box. Nobody here buys it back.`,
    oil: 'Comes from an [b-olivePress|olive press] in winter. The [b-goods|pottery shop] carries it to Handsome homes. A jar lasts half a year.',
    ...waterGoods,
    wine: 'Comes from a [b-winePress|wine press], and the jars open in April. The [b-food|food shop] pours it for Decent homes. One jar lasts a home a year.',
  };
  const later = (['beer', 'silver'] as const).filter((good) => enabled(r, good) && !r.goods.includes(good));
  const known = later.length ? [...r.goods, ...later] : r.goods;
  // A town meets these later, and may read about them before.
  const all = [...known, ...WARES.filter((ware) => !known.includes(ware))];
  return all
    .filter((g) => enabled(r, g))
    .map((g) => {
      const d = GOOD_DEFS[g];
      const sources = keys(BRINGS).filter((k) => enabled(r, k) && BRINGS[k] === g);
      if (g === 'grain') sources.push('farm');
      if (enabled(r, 'farmhouse') && Object.values(CROPS).some((c) => c.good === g))
        sources.push('farmhouse');
      const connect = (k: string) => `[b-${k}]`;
      const facts = [['Kept at', d.keepers.map(connect).join(', ')]];
      if (sources.length) facts.push(['From', sources.map(connect).join(', ')]);
      if (g === 'stone')
        facts.push([
          PAVING_TOOL.stone,
          `${PAVING.coins} coins per tile · 1 load covers ${LOAD / PAVING.units} tiles`,
        ]);
      const users = keys(FETCHES).filter((k) => enabled(r, k) && FETCHES[k]?.includes(g));
      if (d.family) users.push('food');
      if (g === 'beer') users.push('food');
      if (g === 'iron') users.push('slip', ...(r.raids ? (['warsmithy', 'engineyard'] as const) : []));
      if (g === 'pottery' || g === 'cloth') users.push('goods');
      if (r.bigTown) {
        if (d.family || g === 'pottery' || g === 'cloth') users.push('marketHall');
        if (g === 'wood' && burnsWood(r)) users.push(...keys(FUEL));
      }
      if (users.length) facts.push(['Fetched by', users.map(connect).join(', ')]);
      const sells = r.pays[g] ?? d.sells;
      if (sells) facts.push(['Sale price', `${sells} coins per load`]);
      if (d.costs && (g !== 'stone' || Object.values(r.partners).some(({ sells }) => sells.stone)))
        facts.push(['Buying price', `${d.costs} coins per load`]);
      if (g === 'pottery' || g === 'grain')
        for (const e of HOME_EPISODES) {
          const m = e.start.merchant;
          facts.push([
            e.name,
            `${g === 'grain' ? 'Buy for' : 'Sell for'} ${g === 'grain' ? m.grainPrice : m.potteryPrice} coins per load`,
          ]);
        }
      return {
        id: `g-${g}`,
        chapter: 'Goods',
        title: GOOD_NAMES[g],
        picture:
          g === 'marble'
            ? 'loose_1_3_0'
            : g === 'stone'
              ? building('quarryblocks0', 2)
              : person(goodsArt[g] ?? `cart_${g}`),
        intro: notes[g],
        facts,
        tip:
          g === 'stone'
            ? 'A load of stone fills the whole ox cart. Keep a full load in one store for the buyer.'
            : d.sells || d.costs
              ? 'Check Goods and trade to see who trades here. A scenario can set its own price.'
              : 'Keep this for use in town.',
        more:
          g === 'stone'
            ? [...(r.pit ? ['quarry'] : []), ...(r.crossings ? ['x-stone'] : []), 'trade']
            : g === 'silver'
              ? ['silver', 'b-mint', 'trade']
              : g === 'beer'
                ? ['brewer', 'b-brewhouse']
                : g === 'barley'
                  ? ['fields', ...(enabled(r, 'dry-spring') ? ['dry-spring'] : []), 'brewer']
                  : [d.family ? 'food' : 'carts', 'trade'],
      };
    });
}
const ornamentArt: Record<string, string> = {
  wall: 'gwall',
  paintedWall: 'pwall',
  plane: 'planetree',
  kerb: 'kerbtree',
  almond: 'fruit',
  bench: 'gbench',
  figure: 'godfigure',
};
function designs(): Page[] {
  const advice = {
    square: [
      'square_0_0',
      'Drag a rectangle for a paved square. A shaded square has trees. For a sacred one, leave room for a working shrine nearby.',
      'paving',
    ],
    garden: [
      building('orchard'),
      'Drag from one corner of the garden to the other. Check for spare gardeners before you let go. A pool also needs water from a tower.',
      'pool',
    ],
    avenue: [
      building('kerbtree'),
      'Drag a straight street. Look at the trees along its sides. The avenue ends at the bank. Use a street to cross the water.',
      'kerb',
    ],
    border: [
      building('gwall'),
      'Drag a straight line. Start a wall on the edge between tiles. A hedge takes the ground under it.',
      'hedge',
    ],
  };
  return keys(DESIGNS).map((kind) => {
    const [picture, intro, piece] = advice[kind];
    return {
      id: `design-${kind}`,
      chapter: 'Ornaments',
      title: DESIGN_NAMES[kind],
      picture,
      intro,
      facts: [['Forms', DESIGNS[kind].map((form) => FORM_NAMES[form]).join(' · ')]],
      tip: 'Press V to try the next form before you build.',
      more: ['beauty', `o-${piece}`, 'keys'],
    };
  });
}
function ornaments(): Page[] {
  return DRAWN_PIECES.map((k) => {
    const d = PIECES[k],
      card = PIECE_CARDS[k]!;
    const facts = [
      ['Price', `${d.coins} coins`],
      [
        'Size',
        d.joins === 'wall' ? 'On an edge' : d.size === 1 ? `${d.size} tile` : `${d.size} × ${d.size} tiles`,
      ],
      ['Reach alone', `${REACH[d.size]} tiles`],
    ];
    if (d.earned) facts.push(['Earned by', 'A deed or a finished great work']);
    if (d.wood) facts.push(['Wood', exactLoads(d.wood)]);
    if (d.pottery) facts.push(['Pottery', exactLoads(d.pottery)]);
    if (d.water) facts.push(['Water', `${d.water} from a tower`]);
    const intro =
      d.family === 'sacred'
        ? `${card.about.split('.')[0]}. Give it a working shrine or temple within ${SACRED_REACH} tiles.`
        : card.about;
    return {
      id: `o-${k}`,
      chapter: 'Ornaments',
      title: PIECE_NAMES[k],
      picture: k === 'paving' ? 'square_0_0' : building(ornamentArt[k] ?? k.toLowerCase()),
      intro,
      facts,
      ...voice(card),
      more: ['beauty', d.family === 'sacred' ? 'b-shrine' : d.water ? 'water' : 'quiet'],
    };
  });
}
function bridges(r: Rules): Page[] {
  const art = {
    planks: 'plank',
    timberLow: 'decklow',
    timberHigh: 'deckhigh',
    ferry: 'ferrystage',
    stone: 'stonedeck',
  };
  return keys(CROSSINGS)
    .filter((k) => k !== 'stone' || r.stone)
    .map((k) => {
      const d = CROSSINGS[k],
        card = CROSSING_CARDS[k]!;
      const facts = [
        ['Water to cross', `${d.min} to ${d.max} tiles`],
        ['Price', `${d.coins} coins${k === 'ferry' ? '' : ' per water tile'}`],
        ['Hands', String(d.hands)],
      ];
      if (d.wood) facts.push(['Wood', `${loadsOf(d.wood)} per water tile`]);
      if (k === 'stone') facts.push(['Stone', `${loadsOf(CROSSINGS.stone.stone)} per water tile`]);
      if (wearsOut(k)) facts.push(['Timber lasts', `${TIMBER_LASTS} months`]);
      const intro =
        k === 'ferry'
          ? 'A ferryman takes people and carts across. Allow time to load. Boats can still travel along the river.'
          : k === 'stone'
            ? `Stone does not wear out. Boats pass under spans of ${CROSSINGS.stone.boatsFrom} tiles or more. Piers go up from ${span([PIER_MONTHS.first, PIER_MONTHS.last])}.`
            : card.about;
      return {
        id: `x-${k}`,
        chapter: 'Crossings',
        title: CROSSING_NAMES[k],
        picture: building(art[k]),
        intro,
        facts,
        ...voice(card),
        more: ['streets', 'b-quay'],
      };
    });
}
const animals: Record<string, string> = {
  beerMule: 'beermule',
  deer: 'deer',
  boar: 'boar',
  goat: 'goat',
  yardGoat: 'goat',
  hare: 'hare',
  heron: 'heron',
  duck: 'duck',
  dog: 'dog',
  sheep: 'sheep',
  pig: 'pig',
  donkey: 'donkeyA',
  ox: 'oxcart',
  boat: 'boat_row',
  cart: 'cart_wood',
  barge: 'barge',
};
// Where the map draws the ground itself, show a person or a crossing that belongs there.
const landmarks: Record<string, string> = {
  ground: person('builder'),
  hill: person('oxcart'),
  brewer: person('brewer'),
  pit: person('pitpick'),
  mountain: person('shepherd'),
  river: building('deckhigh'),
  lake: person('boat_net'),
  sea: person('barge'),
  falls: person('heron'),
  intake: building('treadpump', 2),
  drainedLand: building('reeds'),
  ditch: building('fieldplanks'),
  stone: building('gate'),
  councilStone: building('temple', 5),
  ford: 'fordstones_0',
};
const scenery: Record<string, string> = {
  gate: 'gate',
  rocks: 'rock',
  oak: 'oak',
  pine: 'pine',
  cypress: 'cypress',
  olive: 'olive',
  vineRow: 'winerow',
  oliveTree: 'oiltree',
  reeds: 'reeds',
  fieldTrough: 'fieldtrough',
  clay: 'claypit',
  meadow: 'fold',
  vegetables: 'plotvegetables',
};
const topics: Record<string, string> = {
  clay: 'b-claypit',
  meadow: 'b-sheep',
  oak: 'b-pigs',
  pig: 'b-pigs',
  sheep: 'b-sheep',
  boat: 'p-boat',
  cart: 'p-cart',
  barge: 'p-barge',
  gate: 'p-mover',
  councilStone: 'council',
  stone: 'growth',
  pine: 'b-forester',
  ox: 'trade',
  rockField: 'quarry',
  ironOre: 'iron',
  vineRow: 'vines',
  oliveTree: 'vines',
  poet: 'story-the-poet',
  beerMule: 'brewer',
  brewer: 'brewer',
};
// The ox at the gate and the rank stone predate quarries.
export const enabledThing = (r: Rules, k: string) => k === 'stone' || k === 'ox' || enabled(r, k);
function land(r: Rules): Page[] {
  const wet = ['ditch', 'intake', 'fieldTrough', 'vegetables', 'drainedLand'];
  const copy: Record<string, string> = {
    ditch: `Dig level or downhill from an intake. Water reaches ${WATER.reach} tiles on either side. Use planks where carts cross.`,
    fieldTrough: `Set a trough beside a ditch. With water the flock needs ${WATER.meadow} tiles of meadow instead of ${HERDS.sheep.tiles}.`,
    drainedLand: `A ditch with a lower end drains nearby marsh in ${WATER.drain} months. The reeds go with the pools.`,
    vegetables: 'Grow these on wet ground. They add variety to a meal. Leave room in the granary.',
    meadow: 'Sheep graze here. Building on the grass leaves less for the flock.',
    rockField:
      'Look for pale stone in the grass. Right click to see the kind of rock and how many loads lie here. A street or a building keeps the stone beneath it out of reach.',
    pit: `The crew starts at the edge and cuts one tile at a time. Each floor of a tile gives one [great-block|great block]. A wide pit can have ${PIT.floors} floors. The crew leaves a ledge round the lower one.`,
    barge: `A trader can reach the quay by water from ${span(BARGE_MONTHS)}. The barge takes up to ${exactLoads(BARGE)}.`,
    ox:
      `An ox draws a merchant’s cart. It can take ${exactLoads(OX_CART)}.` +
      (enabled(r, 'pit')
        ? ' In new free towns an ox drags a trunk for the [p-woodman|woodman]. A pair pulls the [p-ox|quarry cart].'
        : ''),
  };
  return keys(THING_NAMES)
    .filter((k) => (r.water || !wet.includes(k)) && enabledThing(r, k))
    .map((k) => {
      const card = THING_CARDS[k]!;
      const clear = ['pine', 'oak', 'cypress', 'olive', 'rocks'].includes(k);
      const intro =
        copy[k] ?? (clear ? `${card.about.split('.')[0]}. Remove costs ${CLEAR_COST} coins.` : card.about);
      return {
        id: `t-${k}`,
        chapter: k === 'poet' ? 'Start here' : animals[k] ? 'Animals and transport' : 'Land and water',
        title: k === 'pit' ? 'Pit' : THING_NAMES[k],
        picture:
          landmarks[k] ??
          (animals[k]
            ? person(animals[k])
            : scenery[k]
              ? building(scenery[k], { vegetables: 5, vineRow: 3, oliveTree: 6 }[k as string] ?? 1)
              : undefined),
        intro,
        ...voice(card),
        more:
          k === 'pit'
            ? ['old-pit', 'quarry', 't-rockField']
            : [topics[k] ?? (wet.includes(k) ? 'ditches' : 'streets')],
      };
    });
}
export function town(r: Rules) {
  return [
    ...goods(r),
    ...(r.beauty ? [...designs(), ...ornaments()] : []),
    ...(r.crossings ? bridges(r) : []),
    ...land(r),
  ];
}
