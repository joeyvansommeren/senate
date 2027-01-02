import { loanPlan } from '../../sim/lenders';
import { BEAUTY, GARDENERS, PIECES } from '../beauty';
import { BREWER } from '../beer';
import { BUILDINGS } from '../buildings';
import { COIN } from '../coin';
import { CONTRACT } from '../contracts';
import { COUNCIL } from '../council';
import { PEOPLE_FOR_DISTRICTS } from '../districts';
import { ELITE } from '../elite';
import { EVENTS, NEWS } from '../events';
import { FAVOURS, OFFERED_FAVOURS } from '../favours';
import { CROPS, DROUGHT, FIELD_CROPS, FIELDS, PUMP } from '../fields';
import { FIRE } from '../fire';
import { POWER } from '../gods';
import { GOLD, GOLD_BANKS, goldWinters } from '../gold';
import { CART_UNITS, GOOD_DEFS, LOAD } from '../goods';
import { CAMP, STAKES_FROM, WORKS_FOR } from '../greatWorks';
import { MEALS, PEOPLE_PER_FLOOR, WORKERS_PER_FLOOR } from '../homes';
import { WATER } from '../irrigation';
import { LENDS, LOANS } from '../lenders';
import { LEVELS, NEW_START } from '../levels';
import { NOT_FREE_ONE_IN } from '../notFree';
import { PRICES } from '../prices';
import { RANKS } from '../rank';
import {
  CLEAR_COST,
  CREDIT,
  DRY_MONTHS,
  HAWKER_FLOORS,
  REFUND,
  ROUND_MAX_STEPS,
  RUIN,
  STREET_COST,
  UPHILL_STEPS,
  WAGE,
} from '../rules';
import { MIXES, SILVER } from '../silver';
import { CLERKS, TAXES } from '../taxes';
import {
  COUNCIL_NAMES,
  coins,
  DISK,
  exactLoads,
  FRESH,
  JANUARY_RELIEF,
  LENS_NAMES,
  LEVEL_COSTS,
  LEVEL_LINES,
  LEVEL_NAMES,
  levelFigures,
  loadsOf,
  MANY_HANDS,
  MONTH_NAMES,
  PIECE_NAMES,
  PLAY_HERE,
  RANK_CARDS,
  SCENARIO_TITLE,
  TOOL_NAMES,
  WATER_LINE,
} from '../text';
import { FAVOUR_WORDS } from '../text/favours';
import { CROP_NAMES } from '../text/fields';
import { SILVER_WORDS } from '../text/money';
import { WORK_GUIDE } from '../text/trust';
import { SHOW_MONTHS, THEATRE } from '../theatre';
import { ORDERS } from '../townOrder';
import { BARGE, BARGE_MONTHS, BEER_PARTNERS, FOOD_KEPT_MONTHS, OX_CART } from '../trade';
import { GROVE, PLANTS } from '../vines';
import { FLOOD, STORM } from '../weather';
import { MONTH } from '../year';
import { enabled, keys, months, type Page, person, type Rules, span } from './page';
import { captions } from './scenes';

export function guides(r: Rules): Page[] {
  const crops = FIELD_CROPS.filter((c) => r.goods.includes(CROPS[c].good) && enabled(r, CROPS[c].good));
  const pages: Page[] = [];
  function guide(id: string, title: string, intro: string, other: Partial<Page>) {
    const caption = captions[id];
    pages.push({
      id,
      title,
      intro,
      chapter: 'How it works',
      ...(caption && { scene: id, caption }),
      ...other,
    });
  }
  guide(
    'streets',
    'Streets and crossings',
    `Drag a street from the gate. Each new tile costs ${STREET_COST} coins. Run the street against the side of a building so the door can open.`,
    {
      paragraphs: r.crossings
        ? [
            'To cross water, drag straight to the far bank. Compare the crossings before you choose. Look for boats that still need to pass.',
          ]
        : [],
      more: ['quiet', 'rounds', 'keys'],
      find: 'roads bridges ferry',
    },
  );
  guide(
    'remove',
    'Undo or Remove?',
    'Built in the wrong place? Press Command Z or Ctrl Z to undo the last building. In the first three months you get the full price back.',
    {
      paragraphs: [
        `Choose ${TOOL_NAMES.remove} to take down an ordinary building. You get ${REFUND === 0.5 ? 'half' : `${REFUND * 100}%`} the price back, rounded down. Goods inside are lost. After three months Undo gives no more than this.`,
        `Clearing a tree or loose rock costs ${CLEAR_COST} coins. You cannot clear a bank of stone this way.`,
      ],
      tip: 'Press Escape to put the tool down.',
      more: ['keys', 'streets'],
      find: 'demolish bulldoze delete undo refund do I get coins back built it wrong',
    },
  );
  guide(
    'rounds',
    'Hawkers and rounds',
    `A round is a walk that ends where it began. Allow up to ${ROUND_MAX_STEPS} steps, including the way back. In free play each uphill step counts ${UPHILL_STEPS === 2 ? 'double' : `as ${UPHILL_STEPS}`}.`,
    {
      paragraphs: [
        `A [p-food|hawker] can serve up to ${HAWKER_FLOORS} floors on a round. A neighbour fetching [water|water] makes the opposite trip.`,
        'Click the shop. Trace the round past each door. If it misses one, use Draw a round and include that door. If the seller stays in, check hands and stock.',
      ],
      more: ['p-goods', 'b-watch', 'signs'],
      find: 'walker routes path deliveries',
    },
  );
  guide(
    'carts',
    'Carts and stores',
    `A town cart can carry up to ${exactLoads(CART_UNITS)}. Give it a street all the way to a store that takes its goods.`,
    {
      paragraphs: [
        'Food usually goes to the [b-granary|granary]. A [b-store|store] holds other goods. In free play and scenarios the store sets room aside when the cart leaves.',
      ],
      headings: [0],
      facts: [
        ['Order', 'What the store does'],
        ['Takes', 'Leaves room up to the limit.'],
        ['Fetches', 'Sends for goods to fill its shelf.'],
        ['Refuses', 'Takes no more of this good.'],
        ['Clears out', 'Sends the goods away to make room.'],
      ],
      tip: 'A full shelf for clay can stop a cart when the rest of the store is empty.',
      more: ['p-cart', 'trade', 'quiet'],
    },
  );
  guide(
    'water',
    'Water for homes',
    'People walk to a [b-well|well] or a [b-fountain|fountain]. Count the steps along the street. Check the floors that already use the water.',
    {
      paragraphs: [
        'For fountain water, repair the [b-conduit|Old conduit]. Check the supply, the height of the ground and the reach of the tower. A wet field cannot fill a fountain.',
      ],
      more: ['p-resident', 'b-baths', ...(r.bigTown ? ['b-aqueduct'] : [])],
    },
  );
  guide(
    'food',
    'Food and meals',
    `A full granary feeds nobody until the [b-food|shop] can fetch the food and reach the doors. Look at the last meals in a home.`,
    {
      paragraphs: [
        `In free play and scenarios, give a home bread in at least ${MEALS.bread} of its last ${MEALS.kept} meals. For variety, add beans, pork or fish.`,
        ...(r.water
          ? ['Vegetables beside a dish count towards variety. Porridge and bread come from the same grain.']
          : []),
        'In the first two episodes, look for a delivery of bread instead of counting meals.',
      ],
      more: ['b-bakery', 'g-grain', 'rounds', ...(enabled(r, 'news') ? ['hole'] : [])],
      find: 'starving hungry hunger pantry nobody eats',
    },
  );
  if (enabled(r, 'farmhouse'))
    guide(
      'fields',
      'The farm year',
      `Choose Fields at the [b-farmhouse|farmhouse]. Drag over the land to sow. Mix crops so the hands can bring one in before the next is ripe.`,
      {
        paragraphs: [
          `In busy months allow ${BUILDINGS.farmhouse.jobs} hands. Winter work takes ${FIELDS.winter.hands}. At harvest up to ${FIELDS.helpers} more can help. Check the year before adding another row.`,
        ],
        headings: [0],
        facts: [
          ['Month', 'Growing', 'Harvest'],
          ...MONTH_NAMES.map((month, i) => [
            month,
            ...(['grows', 'reaps'] as const).map(
              (when) =>
                crops
                  .filter(
                    (c) =>
                      CROPS[c][when].includes(i + 1) &&
                      !(when === 'reaps' && CROPS[c].isPicked && i + 1 === CROPS[c].grows[0]),
                  )
                  .map((c) => CROP_NAMES[c])
                  .join(', ') || 'None',
            ),
          ]),
        ],
        tip: `Vegetables need wet ground. The first month is for growing. Pick from ${MONTH_NAMES[CROPS.vegetables.reaps[1] - 1]} onwards.`,
        more: ['ditches', 'p-farmer', 'b-granary'],
        find: 'calendar seasons harvest wheat beans millet vegetables sow fields crops',
      },
    );
  if (enabled(r, 'winePress')) {
    const { vine, olive } = PLANTS;
    const age = (n: number) => (n % 12 ? `${n} months` : `${n / 12} years`);
    guide(
      'vines',
      'Vines and olives',
      `Vines and olive trees want a dry hill, where wheat gives little. Point a [b-winePress|wine press] or an [b-olivePress|olive press] at one. The card says how many plants would stand on the hill.`,
      {
        paragraphs: [
          'They are for a town that can wait. The first years only cost: the house, the plants and a hand to tend them. Bread first, then a reserve, then the hill. The card warns you when it is too early.',
          'The card names the first harvest and the month of the first jar. The panel of the press goes on counting. Both know what is already picked this season.',
          `The table tells how old a plant must be when its harvest begins. A month too young, and it waits a whole year. Off the hill, or on land that a ditch keeps wet, it gives ${GROVE.soil.other * 100}%. Vines that nobody tended give ${GROVE.wild * 100}%.`,
          'Homes take a little. A Decent home drinks wine from the [b-food|food shop]. A Handsome house burns oil from the [b-goods|pottery shop], and oil on the table counts as one kind of food. The rest is for the [trade|traders].',
        ],
        headings: [0],
        facts: [
          ['', 'Vine', 'Olive tree'],
          ['A plant', `${vine.coins} coins`, `${olive.coins} coins`],
          ['Tended in', span(vine.cares), months(olive.cares)],
          ['Picked in', span(vine.picks), span(olive.picks)],
          ['Bears half', age(vine.half), age(olive.half)],
          ['Bears all', age(vine.full), age(olive.full)],
          ['To the store', MONTH_NAMES[GROVE.opens - 1], 'At once'],
        ],
        tip: 'Plants stay when their press goes. Another press of the same kind takes them over, with all their years.',
        more: ['b-winePress', 'b-olivePress', 'g-wine', 'g-oil', 'trade'],
        find: 'wine oil grapes olives press hill vineyard grove years wait first harvest jars',
      },
    );
  }
  if (r.water)
    guide(
      'ditches',
      'Ditches and the wheel',
      `Begin beside fresh water. Drag on level ground or downhill. A wet ditch waters crops within ${WATER.reach} tiles. Cross a street straight.`,
      {
        paragraphs: enabled(r, 'pump')
          ? [
              `On a high bank, use a [b-pump|water wheel]. It lifts water by ${PUMP.lift} level from ${span(PUMP.months)}.`,
            ]
          : [],
        facts: [
          ['Dig a tile', `${WATER.dig} coins`],
          ['Planks', `${WATER.planks} coins`],
          ['Field trough', `${WATER.trough} coins`],
        ],
        tip: 'A [t-fieldTrough|field trough] takes ditch water. The trough in a garden takes water from a tower.',
        more: ['b-sheep', 't-intake'],
      },
    );
  if (enabled(r, 'dry-spring'))
    guide(
      'dry-spring',
      'A dry spring',
      `In some years no rain falls from ${span([DROUGHT.from, DROUGHT.from + DROUGHT.months - 1])}. The town hears it on the first of ${MONTH_NAMES[DROUGHT.from - 1]}. It never comes in the first ${DROUGHT.after} years, nor in two years in a row, and never on Calm. A town with fewer than ${DROUGHT.coins} coins is spared.`,
      {
        paragraphs: [
          `At Comum, below the Alps, it is one spring in ${DROUGHT.below.comum}. On the other maps it is one in ${DROUGHT.every}.`,
          'A ditch or the wheel saves all the land that it waters. A full granary carries a town through. Barley stands on dry land, but in a good year it gives less than wheat. Choose one of the three before the spring comes.',
        ],
        headings: [0],
        facts: [
          ['Crop on dry land', 'Grows in those months'],
          ...crops.map((c) => [
            CROP_NAMES[c],
            CROPS[c].dry ? `${Math.round(CROPS[c].dry! * 100)} of 100` : 'as always',
          ]),
        ],
        tip: 'The panel of a farmhouse gives the harvest of this year, not that of a usual one.',
        more: ['ditches', 'g-barley', 'fields'],
        find: 'drought no rain dry year weather harvest lost wheat stands still',
      },
    );
  if (r.twoWinters)
    guide('river', 'Two Novembers at Pisae', WATER_LINE.ground, {
      scope: 'Her line',
      paragraphs: WATER_LINE.guide,
      more: ['carts', 'work', 'story-her-line'],
      find: 'river water flood low ground grain beds boat',
    });
  else if (r.flood)
    guide(
      'river',
      'The river and the low ground',
      `In some years the river covers the low ground for two weeks in ${MONTH_NAMES[10]}. The sign writer warns you in ${MONTH_NAMES[8]}. The first ${FLOOD.after / 12} years are free of floods, and so is every town on Calm.`,
      {
        paragraphs: [
          `Low ground lies at most ${FLOOD.reach['arretium-open']} steps from the river, on its own level. Hold a building over the land. Waves mark the low ground and the price tells you what to keep for repairs.`,
          `The river breaks nothing. On the first of ${MONTH_NAMES[11]} the town pays for repairs, and never more than a quarter of its chest. A town with fewer than ${FLOOD.coins} coins in ${MONTH_NAMES[8]} is spared.`,
          'The river leaves mud until the next autumn. A field there gives a quarter more at harvest. Try fields by the water and homes higher up.',
        ],
        headings: [0],
        facts: [
          ['On low ground', 'Each flood'],
          ['A home', `${FLOOD.floor} coins a floor`],
          ['Other buildings', `${Math.round(FLOOD.repair * 100)} coins in every 100`],
          ['Landing, quay, wheel', 'nothing'],
        ],
        tip: `Open ${LENS_NAMES.safety}. Small waves mark the low ground.`,
        more: [...(enabled(r, 'farmhouse') ? ['fields'] : []), ...(r.fire ? ['fire'] : [])],
        find: 'flood water high november mud silt low ground arno tiber',
      },
    );
  if (enabled(r, 'storm'))
    guide(
      'storm',
      'Wind in October',
      `In some years a storm blows for a few days in ${MONTH_NAMES[9]}. It never comes in the first ${STORM.after / 12} years, or on the level Calm. The gulls come inland before the storm. Fishing boats wait on the bank.`,
      {
        paragraphs: [
          `At most ${STORM.trees} trees near the town fall. A store with room keeps their wood, and they grow again. One in ${STORM.every} homes in the open loses roof tiles, for ${STORM.tiles} coins each. All of it costs ${STORM.most} coins at most.`,
          `A tree, a vine or higher ground within ${STORM.shelter} tiles keeps the wind off a home. A town with fewer than ${STORM.coins} coins pays nothing.`,
        ],
        tip: 'Leave some trees standing when you clear land for homes.',
        more: [...(r.flood ? ['river'] : []), 'b-landing'],
        find: 'storm wind rain october roof tiles trees fall gale',
      },
    );
  if (enabled(r, 'snow'))
    guide(
      'snow',
      'Snow',
      'In some winters the town lies white for a few days. At Comum, below the Alps, snow stays for a month.',
      {
        paragraphs: ['The carts keep moving and work goes on. Snow costs the town nothing.'],
        more: ['families'],
        find: 'weather winter white cold ice',
      },
    );
  if (enabled(r, 'beer'))
    guide(
      'brewer',
      'The brewer of Comum',
      `A man with a kettle may come over the pass to a town at Comum with ${BREWER.people} people, ${BREWER.coins} coins and ${exactLoads(BREWER.barley)} of [g-barley|barley]. He waits at the granary for a yes. The page Goods and trade asks for it as well.`,
      {
        paragraphs: [
          `After a yes you can build his [b-brewhouse|brewhouse]. After a no, or no answer, he may come back once, about ${BREWER.again / 12} years later. In The empty chair he is there from the start.`,
          `Clavenna can buy ${BEER_PARTNERS.clavenna.buys.beer} loads of [g-beer|beer] a year for ${GOOD_DEFS.beer.sells} coins each. The food shop can pour what stays here. Two loads a year are no way to grow rich.`,
        ],
        tip: 'Two loads a year is all that Clavenna takes. More barley than he brews lies in the granary.',
        more: ['b-brewhouse', 'g-beer', 'g-barley'],
        find: 'beer kettle clavenna pass mule brew',
      },
    );
  guide(
    'work',
    'Work and free hands',
    `Each occupied floor brings ${WORKERS_PER_FLOOR} workers. A workshop may have a street and all its goods and still wait for a full crew.`,
    {
      paragraphs: [
        'Open People in the ledger. In free play, move the work that matters most higher in the list. Pause a workshop that can wait.',
        ...(r.manyHands
          ? [
              `For a large building such as the temple, choose ${MANY_HANDS.ask} on its panel. A stage then takes half the time. The second crew needs free people and full wages.`,
            ]
          : []),
        'Check again at harvest. A field may need the very hands that fired your plates last month.',
        ...(r.trust ? WORK_GUIDE : []),
      ],
      more: ['growth', 'b-kiln', 'money'],
      find:
        'workers labour jobs staffing shortage unemployment people' +
        (r.trust ? ' wages winter potters pay leave' : ''),
    },
  );
  guide(
    'money',
    'Money and debt',
    `Open Money in the ledger. Compare taxes and sales with wages and repairs. A full month of paid work costs ${WAGE} coin per hand.`,
    {
      paragraphs: [
        ...(r.lenders
          ? [
              `From ${LOANS.people} people on you can borrow under Money: at most half of the taxes of a year, and never over ${LOANS.most.toLocaleString('en')} coins. You pay ${LOANS.parts} parts, one on the first of each month. 600 coins cost ${loanPlan(600).all - 600} more in all.`,
              `If ${LOANS.fails} parts do not come, the lender takes a quarter of the taxes until he has his coins. No other lender comes for ${LOANS.again / 12} years. Borrow for the roof before the winter, and pay from the harvest.`,
              `From the rank ${RANK_CARDS[RANKS[LENDS.rank - 1].id].roman} you can lend idle coins to a partner for ${LENDS.months / 12} years. He pays ${LENDS.rate * 100} of 100 each January and needs a quarter more of our goods. You cannot call the coins back.`,
              'What else is a full chest good for? A year of light taxes, grain in August, wood before the great work begins, and the great work itself.',
            ]
          : []),
        `You cannot build, begin a stage or buy from a trader if the bill would leave less than ${coins(CREDIT)} coins. Pause work and look for [trade|buyers].`,
        `Can I lose? Yes. Below ${coins(RUIN)} coins the town ends, even in free play. An empty town also ends if you cannot afford a plot or a street to one. A new town on [levels|Calm] never ends like this.`,
      ],
      more: ['work', 'levels', 'g-pottery', ...(r.taxes ? ['taxes'] : []), ...(r.prices ? ['prices'] : [])],
      find: 'tax wages coins broke bankruptcy debt can I lose game over',
    },
  );
  if (r.taxes)
    guide(
      'taxes',
      'A heavy year',
      'Open Money in the ledger. Choose what small homes and good homes pay: none, light, usual or heavy. The new rate counts from the next first of the month.',
      {
        paragraphs: [
          `Better homes pay most. A floor pays ${r.taxPerFloor[1]} coins a year in a Plain home, ${r.taxPerFloor[2]} in a Decent one and ${r.taxPerFloor[3]} in a Comfortable one. The page Money says how many homes could pay more, and what they lack.`,
          `Light brings three quarters, heavy a quarter more. Heavy needs a [b-clerks|clerks’ house]. One house keeps the books of ${(CLERKS.floors * PEOPLE_PER_FLOOR).toLocaleString('en')} people.`,
          `Families remember. After ${TAXES.noRooms} heavy months nobody builds a room. After ${TAXES.noBetter} no home becomes better. After more than ${TAXES.leave} families leave, some each month, until the tax is lower. On Calm nobody leaves. The page names the months before you choose.`,
          ...(enabled(r, 'elite')
            ? [
                `The [b-elite|houses of rich families] have a row of their own. No family of theirs leaves at once: each month over ${TAXES.leave} counts as a bad one, and after ${ELITE.down} bad months a house shuts rooms.`,
              ]
            : []),
          `After a heavy year it takes ${TAXES.leave * TAXES.forgets.usual} usual months until they have forgotten it. On Stern it takes longer.`,
          'The most coins for a town that stands: one heavy year, then three usual ones. A town that still grows loses more people than it gains in coins.',
          'Is the chest full? Give a light year. It lasts in their memory, and the next heavy time can be longer.',
        ],
        tip: 'You can take a new rate back with Undo, but only in the same month.',
        more: ['money', 'b-clerks', 'growth'],
        find: 'tax taxes rate heavy light clerk raise more income families leave',
      },
    );
  if (r.prices)
    guide(
      'prices',
      'Why prices move',
      'Open a good under Goods and trade in the ledger. The strip shows twelve months of prices with each partner, from this month on. The line is the usual price.',
      {
        paragraphs: [
          `Each load that we send fills a partner’s shelf, and he uses it up over a year. With none of ours he pays a tenth more. With a whole year of it he pays ${-PRICES.full * 100} coins of 100 less. What we take from him becomes dearer in the same way.`,
          'The season moves prices too, the same each year. Grain is cheapest after the harvest and dearest before it. Wood is dear in winter and wool cheap after shearing.',
          'Word from other towns names a price two months before it changes. At most two such things happen in a year.',
          'While a great work runs, its goods cost a tenth more. Whoever fills the store before he begins does not pay it.',
          `An order can wait for the usual price, or for a really good one. With food for less than ${PRICES.hungry} months the town buys food at any price.`,
          ...(enabled(r, 'mercury')
            ? [
                `The temple of [b-mercury|Mercury] comes on top of all this: up to ${POWER.mercury} coins of 100 better, on both sides. What is in writing stays as it is.`,
              ]
            : []),
          'Mercury, a good name, ships and dues pay only for what the town made. For twelve months a load that you bought sells at the plain price, less the dues it brought when it came in, and a coin because somebody loads it twice. Your own loads behind it have everything again.',
          'The order of the year pays the usual price and a tenth more. It fills no shelf, so it is worth most when the market is full.',
        ],
        more: ['trade', 'money', ...(enabled(r, 'news') ? ['news'] : [])],
        find: 'price prices cheap dear market season supply demand wait sell buy strip',
      },
    );
  guide(
    'trade',
    'Trade and orders',
    'Open Goods and trade in the ledger. Choose a good and a partner. Buy below the amount you want to keep, or sell the part above it.',
    {
      paragraphs: [
        `For ordinary sales to partners the town keeps back ${FOOD_KEPT_MONTHS} months of food by itself. Check both the partner’s allowance and your town’s limit. A sale must still get out of town.`,
        `From the second year of free play a partner may ask for a delivery in spring. Answer before 1 ${MONTH_NAMES[ORDERS.answerUntil - 1]}. By 1 ${MONTH_NAMES[ORDERS.dueIn - 1]} his carts must have the goods.`,
        ...(r.contracts && r.news
          ? [
              `From year 5 who sells us grain may offer a bargain for 2 years. The order of the first year comes again in the second. Until then the other partner still trades, but asks for nothing.`,
              `In October and again in November the bargain brings up to ${exactLoads(CONTRACT.perVisit)} of grain at ${CONTRACT.price} coins a load. Keep ${(2 * CONTRACT.perVisit * CONTRACT.price) / LOAD} coins and room for ${exactLoads(2 * CONTRACT.perVisit)} each year. We pay only for what arrives. It counts towards the yearly limit.`,
              `He offers it only while we sell no grain and can send his order in time. One late order ends it, and for ${CONTRACT.wait / 12} years he asks for single orders. Saying no costs nothing.`,
            ]
          : []),
        `An ox cart takes up to ${exactLoads(OX_CART)}. With a clear way to the quay, a partner with a barge can carry ${exactLoads(BARGE)} from ${span(BARGE_MONTHS)}.`,
        ...(r.posts && r.bigTown
          ? [
              'The list below counts the people alone. A port or a gate inn brings more sales, and so do beds above a Market hall.',
            ]
          : []),
      ],
      headings: [0],
      facts: [
        ['People from', 'Town sales per year'],
        ...r.exports.map((e) => [String(e.people), loadsOf(e.loads)]),
      ],
      tip: 'In the first two episodes, one merchant brings grain and buys plates. Watch the date of each order.',
      more: ['p-merchant', 'b-quay', 'carts', ...(enabled(r, 'news') ? ['news'] : [])],
      find:
        r.contracts && r.news
          ? 'sell buy import export trading goods contract winter bargain grain'
          : 'sell buy import export trading goods',
    },
  );
  if (enabled(r, 'news'))
    guide(
      'news',
      'Word from other towns',
      'Your partners send word before something changes. Read it under Goods and trade in the ledger. It names the good, the months and the price.',
      {
        paragraphs: [
          `Sometimes a road closes for ${EVENTS.road.lasts} months while they mend a bridge. You hear it ${EVENTS.road.warns} months before. No ox cart comes from there, but a barge still can. Sell before the road closes, or keep a second buyer.`,
          'When a price will rise, fill your shelf at the usual one. When it will fall, wait with buying if the town has enough.',
          `Send at least half of an order that you accept. If less leaves in time, that town may buy the good elsewhere for a year. Nobody blames you for a fire, or for a road that others closed. On Calm they always come back.`,
          'Fill the order on time and the buyer can take more of that good next year. You may also hear of a lower price.',
          `With fewer than ${NEWS.poor} coins in the chest, other towns bring you no bad news.`,
        ],
        tip: 'The entry of the last order shows what left the town and the coins that were paid.',
        more: ['trade', 'money', 'b-quay'],
        find: 'news bridge closed road no cart comes price army soldiers buys elsewhere receipt paid thanks events',
      },
    );
  if (r.fire)
    guide(
      'fire',
      'Fire and the watch',
      `The first ${FIRE.safeMonths} months are safe in free play. After that, roofs heat up from ${span(DRY_MONTHS)}. There are no fires in winter or in the story. Homes that share a wall heat up faster.`,
      {
        paragraphs: [
          `Open Fire risk. Send a [p-watch|watchman] past a hot door. A river, lake, running fountain or full garden pool within ${FIRE.waterReach} tiles protects a roof too.`,
          'When smoke rises, check the round at once. After a fire, click the ruin to see what the family needs to come home.',
        ],
        more: ['b-watch', 'levels', 'water'],
        find: 'burns burning smoke tents rebuild',
      },
    );
  if (r.beauty)
    guide(
      'beauty',
      'Beauty and gardens',
      'Open Beauty and look at the home. A garden can help several doors. Smoke and busy streets take some of that away.',
      {
        paragraphs: [
          `Gardeners work in crews of ${GARDENERS.crew}. Leave spare hands after the fields take theirs. Check the water at pools and troughs.`,
        ],
        facts: [
          ['Pleasant', String(BEAUTY.pleasant)],
          ['Fine', String(BEAUTY.fine)],
          ['Splendid', String(BEAUTY.splendid)],
        ],
        more: ['quiet', 'design-garden', 'design-square', 'design-avenue', 'design-border'],
        find: 'ornaments garden avenue square wall border decorations',
      },
    );
  if (enabled(r, 'favours'))
    guide(
      'favours',
      'A favour',
      'Now and then somebody of the town asks for something that no coin buys. Read it under Goals and council in the ledger, and say yes or no.',
      {
        paragraphs: [
          ...OFFERED_FAVOURS.map(
            (id) => `${FAVOUR_WORDS[id].name} ${FAVOUR_WORDS[id].who} ${FAVOUR_WORDS[id].short}.`,
          ),
          'Caesia counts 12 months with three foods in her open, staffed shop. The count starts after you agree. Bread, grain and barley count as one. The months can have gaps. On Stern, partner carts return in March.',
          `One person asks at a time. A neighbour waits up to ${FAVOURS.waits} months for an answer.`,
          'A no costs nothing. When it goes wrong, the town loses only the thanks.',
          `Keep your word and the writer may put the name in the annals. You may buy one ${PIECE_NAMES.trophy} per name for ${PIECES.trophy.coins} coins. Look under Gardens.`,
        ],
        more: ['council', 'families'],
        find: 'favour favor wish mission task ask Caesia Salvia Manius memorial',
      },
    );
  guide(
    'council',
    'The council',
    `At [rank-${RANKS[COUNCIL.rank - 1].id}|${RANK_CARDS[RANKS[COUNCIL.rank - 1].id].roman}], the council meets to ask for work. Look at the street each member speaks for.`,
    {
      paragraphs: [
        'They look for work each year. They wait for a quiet day and for something the town can afford. With a full chest they can return after three months.',
        ...(r.twoStreets
          ? [
              'Two streets can ask once for the same shaded square. More people live in one, and the other has something more to gain. The bold number shows where each is ahead.',
              'The street without the square writes a year later. You can still plant one there yourself. Until the letter, only hunger or your call brings an early meeting.',
            ]
          : []),
      ],
      tip: 'You can change a no to a yes before the next meeting if the work still helps.',
      facts: Object.values(COUNCIL_NAMES).map((m) => [m.name, m.who]),
      more: ['growth', 'money'],
    },
  );
  if (r.coin)
    guide(
      'coin',
      'When small coins run short',
      `Once, at ${COIN.people.toLocaleString('en')} people, nobody can change a silver coin. Petronius of the [council|council] asks what to do. Of 100 coins of the taxes, ${Math.round((1 - COIN.taxes) * 100)} stay out until it ends.`,
      {
        facts: [
          ['Your answer', 'What it costs', 'When it ends'],
          [
            'Strike our own',
            `A [b-mint|mint] for ${BUILDINGS.mint.cost} coins, and ${BUILDINGS.mint.jobs} hands`,
            `After ${COIN.striking / MONTH} months of work`,
          ],
          ['Cut them in half', 'Nothing. People grumble for a year', 'At once'],
          ['Wait', 'Only the missing taxes', `After ${COIN.short} months, when merchants bring old bronze`],
        ],
        headings: [0],
        paragraphs: [
          'Your own coin earns nothing. You choose its picture from the life of the town: a bridge, a kiln, a sheep. It then stands beside Money, below our answers to other towns, and in the annals.',
          'You can still strike one after you waited or cut the old ones. Open the page Goals and council in the ledger and look for Our coin.',
        ],
        tip: 'Is the chest thin? Cut them in half, and strike your own in a better year.',
        more: ['b-mint', 'money', 'council', ...(r.silver ? ['silver'] : [])],
        find: 'mint gold silver bronze change petronius taxes missing',
      },
    );
  if (r.silver)
    guide(
      'silver',
      'What is in the coin',
      'When your own bronze is out, the mint can strike silver. Open its panel and choose how much silver goes into the coins.',
      {
        facts: [
          ['Coins from 2 loads', 'Copper in them'],
          ...MIXES.map((mix) => [
            `${SILVER_WORDS.mix[mix]} · ${SILVER.mixes[mix].coins.toLocaleString('en')}`,
            String(SILVER.mixes[mix].copper),
          ]),
        ],
        headings: [0],
        paragraphs: [
          `A run needs 2 loads of silver, 1 load of wood, ${BUILDINGS.mint.jobs} hands and ${SILVER.ticks / MONTH} months. A partner sells the silver for about ${GOOD_DEFS.silver.costs} coins a load, 2 loads a year.`,
          `Full silver earns next to nothing. It gives a good name: for ${SILVER.nameMonths / 12} years partners pay a little more and ask a little less.`,
          `Copper is a loan from everybody. Nobody notices for a year. Then everybody asks more, for a month of work and for each load that we buy. Each December a third of these coins is gone. In all it costs more than it brought.`,
          'So it is for a fire, a hungry spring or a bill that cannot wait. You can take the thin coins back for as many coins as the copper still hides.',
          ...(r.gold
            ? ['At Comum the dust of the winter becomes gold pieces where a mint stands, and brings more.']
            : []),
          'A town of ours that strikes silver under Augustus is our invention, and so are the numbers. Antony did put copper into the silver for his soldiers, and people used those coins for centuries. Populonia, on our coast, struck silver long before.',
        ],
        more: ['coin', 'b-mint', 'g-silver', 'money'],
        find: 'silver copper debase mint strike coins inflation dearer wages gold pieces',
      },
    );
  if (r.gold)
    guide(
      'gold-sand',
      'Gold in the stream',
      `At Comum the stream lays gold dust down at ${GOLD_BANKS.comum.length} slow stretches. Free people wash the sand from ${span(GOLD.months)}. The town pays them. A town may build one [b-goldWasher|hut].`,
      {
        facts: [
          ['With eight hands', 'Nearest stretch', 'Highest stretch'],
          ...['First winter', 'Second winter', 'Third winter', 'Fourth winter'].map((name, i) => [
            name,
            ...[GOLD_BANKS.comum.at(-1)!, GOLD_BANKS.comum[0]].map(
              ({ sand }) => `${Math.round(goldWinters(sand)[i] / 10) * 10} coins`,
            ),
          ]),
        ],
        headings: [0],
        paragraphs: [
          `The dust goes into no store and takes no export place. On the first day of each month a money changer pays for the dust from last month. A full crew earns ${GOLD.hands * GOLD.months.length * WAGE} coins over a full winter. When little gold is left the people stay at home, and each spring flood lays a little new sand down.`,
          `If the washers work through ${MONTH_NAMES[GOLD.months.at(-1)! - 1]}, the water below stays brown through ${MONTH_NAMES[GOLD.months.at(-1)! + GOLD.brown - 1]}. While it is brown, boats at the mouth of the stream bring home half. An aqueduct cannot use the spring below the highest stretch while the hut stands there.`,
          ...(r.stone
            ? [
                'In winter free people help either here or in the [b-quarry|quarry]. The panel of each asks which one goes first. Gold pays now, and less each year. Stone goes on for many years.',
              ]
            : []),
          'What we know: Pliny counts the Po among the rivers with gold dust. He describes the troughs, the shrub that holds the dust, and the washing of its ash. What we guess: how much gold lay near Comum, how fast the sand became poor, and what the fish did.',
          'Farther west, the Salassi washed gold in the valley of the Duria. Strabo writes that they led the river away for it, and that the farmers below had no water. In 25 BCE an army of Augustus took their land. Strabo says that 36,000 of them were sold.',
        ],
        tip: 'Check which boats fish at the mouth. The town may need the fish more than the coins.',
        more: ['b-goldWasher', ...(r.stone ? ['b-quarry'] : []), 'b-landing', 'money'],
        find: 'gold sand dust stream river wash heather brown water money changer salassi pliny',
      },
    );
  if (enabled(r, 'camp'))
    guide(
      'great-works',
      'Great works',
      `From ${STAKES_FROM} people on you can put stakes and a cord round the ground of a great work. It costs nothing, sheep still graze there, and nobody builds on it. Trees may stand there. They go when the work begins, and grow again if you ever take it away. A finished town has no such place left, so think of it early.`,
      {
        facts: [
          ['Great works begun', 'People in the town'],
          ...WORKS_FOR.map((people, i) => [String(i + 1), String(people)]),
        ],
        headings: [0],
        paragraphs: [
          `A [b-camp|camp] within ${CAMP.reach} tiles builds one stage after the other. Its ${CAMP.builders} builders are paid only while they can work. More hands come from people who have nothing else to do.`,
          'One load is one piece of work. Coins go out piece by piece too, so you never save for the whole. If a load is late, the site stops and says which one.',
          'You choose when to build. In winter the fields rest and it takes hands from nobody. When hands are free is the usual way. First takes hands before the workshops do.',
          'For some stages a [p-master|company] comes by road. Half a figure may stand for years. It costs nothing, and it does not fall down.',
          'Nobody asks for a great work. No rank and no home needs one.',
        ],
        tip: 'Buy bronze a year before the casting. A partner brings 4 loads a year.',
        more: [
          'b-camp',
          'b-greatBronze',
          'b-greatTemple',
          'b-circus',
          'b-greatArch',
          'b-peaceAltar',
          'b-fountainWall',
          'b-greatCircus',
          'b-colosseum',
          'b-amphitheatre',
          'b-forum',
          'b-library',
          'b-roundTomb',
          'b-greatSundial',
          'b-lighthouse',
          'g-brick',
          'g-bronze',
          'p-master',
        ],
        find: 'monument amphitheatre games athletes guests forum basilica square contracts library books reading tomb grave family garden cypress february sundial hours shadow needle obelisk ship lighthouse light tower mole boats night statue temple terrace arch altar peace fountain wall marble circus race horses hippodrome colosseum giant bronze stakes cord reserve ground camp builders crane masters',
      },
    );
  if (r.theatre)
    guide(
      'shows',
      'An afternoon at the theatre',
      `The [b-theatre|theatre] appears in the tools at ${THEATRE.people[0]} people. Choose the programme for ${months(SHOW_MONTHS)}.`,
      {
        paragraphs: [
          'The audience brings noise to nearby doors. A home that remembers a show can bear a little more trouble before it declines.',
          'When Lyde first comes here, the man who owns the troupe owns her too. She is writing a part for her sister. Listen when the players come back.',
        ],
        more: ['quiet', 'families'],
      },
    );
  guide(
    'families',
    'Families and the annals',
    'When a home becomes Handsome it takes a family name. Click the home and pin the family. Look in the annals to follow it through the years.',
    {
      paragraphs: [
        'In the story, Vibius Figulus is a potter. His former master held him against his will. Vibius is free when you meet him. He keeps his name.',
      ],
      more: ['growth', 'saving'],
      find: 'history people family names annals',
    },
  );
  guide(
    'not-free',
    'People who are not free',
    'Slavery was part of every Roman town. Some of the people in your homes, workshops and fields are owned by others in the town. The page People says about how many.',
    {
      paragraphs: [
        `Nobody counted them in Arretium. The game says one in ${NOT_FREE_ONE_IN}, and that is a guess. It is the same in every town and in every year, so it says nothing about how you rule.`,
        'The number changes nothing in the game. These people eat, live and work as their neighbours do. You cannot buy a person here, and no work is cheaper because of them.',
        'Dama drives a cart. Rufio works in the field. Eros fetches wood. Philo has a brother in Pisae. They are not free, and each of them wants something.',
      ],
      headings: [0],
      facts: [
        ['Where', 'What is known'],
        [
          'Egypt',
          'In lists of households from the first three centuries CE, 118 of 1,084 people. That is one in 9.',
        ],
        [
          'Italy',
          'No list is left. Walter Scheidel reckons with at most 1.5 million of 5 to 6 million people. That is one in 4, or fewer.',
        ],
        ['Your town', `A guess between the two: one in ${NOT_FREE_ONE_IN}.`],
      ],
      more: ['families', 'work'],
      find: 'slavery slaves slave enslaved freedom owned not free',
    },
  );
  if (r.blocks)
    guide(
      'districts',
      'Districts and copying',
      `At ${PEOPLE_FOR_DISTRICTS} people, open Districts in the ledger. Give a part of town a name.`,
      {
        paragraphs: [
          'Choose Copy and drag across a block. Press R to turn it. Check the streets and the reach of the shops before you place it.',
        ],
        more: ['keys', 'streets'],
      },
    );
  guide(
    'levels',
    'Difficulty',
    'Choose the pace when you found a free town. The town keeps its level. The figures under the buttons show what each level costs.',
    {
      paragraphs: [
        ...keys(LEVELS).map((key) => `${LEVEL_NAMES[key]}. ${LEVEL_LINES[key]}`),
        `On Calm the debt stops at ${coins(-CREDIT)} coins. ${JANUARY_RELIEF} Purchases still count towards what you owe.`,
        `An empty town can get help once a year. The gift leaves ${coins(NEW_START)} coins of credit. After the gift, the things already built give no coins when removed.`,
        'Help with debt clears Undo. When the credit limit clears Undo, the sign writer says so once a year.',
        `On Stern the sign writer warns in September. Barges usually stop in November. ${r.visits ? 'A lamp can bring one more barge. ' : ''}Partner carts stop in December. Both return in March. A town from before these rules differs only in the numbers below.`,
      ],
      headings: [0],
      facts: [
        ['Level', ...LEVEL_COSTS],
        ...keys(LEVELS).map((key) => [LEVEL_NAMES[key], ...levelFigures(key)]),
      ],
      more: [enabled(r, 'farmhouse') ? 'first-free' : 'modes', 'money'],
    },
  );
  guide(
    'saving',
    'Saving a town',
    'The game saves each month in this browser. Continue opens the town you played last. Your others wait on the map of Italy. Click a town, an open letter or the plate of the story to go on. Keep the same browser and file when you return.',
    {
      paragraphs: [
        `A place on the map holds as many towns as you found there. A new one never replaces another. Click the place to rename, copy or remove a town. A removed town goes under ${DISK.asideTitle} in the Settings of the title.`,
        `The first two episodes share a town. The third has its own. Each letter holds one town. Choose ${SCENARIO_TITLE.again} or ${SCENARIO_TITLE.replay}, and the game asks before it replaces the one that is there. Choose ${DISK.keepFirst} if you may want it back. After ${FRESH.yes} it is gone from the browser.`,
        `In town, open Settings and choose ${DISK.keep}. Keep the file before you clear the browser. From the title, Settings also offers ${DISK.keepAll}. If you see numbered files, save each one.`,
        `To restore a file, return to the title. In Settings choose ${DISK.choose}. A town of free play stands beside the others.`,
        `Only one window saves. Choose ${PLAY_HERE} to move play to this window. If both towns have changed, choose which one goes on.`,
        `The other town goes under ${DISK.asideTitle}. Open Settings on the title screen to find it. Opening it swaps the two towns.`,
        'Only after you lose a town can you return to its January save, if there is one.',
      ],
      more: ['keys', 'families'],
      find: 'autosave save load restore restart new town replace rename copy remove delete many towns places continue backup file disk window put aside',
    },
  );
  guide(
    'keys',
    'Keys and mouse',
    'Click a building to manage it. Put down your tool and right click a person to hear them. Click their words to hear more.',
    {
      chapter: 'Start here',
      picture: person('manA'),
      facts: [
        ['?', 'Open the handbook for your choice.'],
        ['Drag with the right button', 'Move the map. Turn the wheel to zoom.'],
        ['Click a person twice', 'Walk along with them. Move the map to stop.'],
        ['Escape', 'Close the top page or put down a tool.'],
        ['Space', 'Pause or go on when the map has the keyboard.'],
        ['Arrow keys', 'Move across the map. On the map of Italy, go to the next town, letter or plate.'],
        ['Enter', 'Open what you reached there. In a name, go to the next field.'],
        ['Q · E · Home', 'Turn left, turn right, return to the first view.'],
        ['+ · −', 'Look closer or further away.'],
        ['T', 'Find a tool by name.'],
        ['S · H · R · X', 'Street, house plot, draw a round, remove.'],
        ['C · V', 'Copy, change the form of a design.'],
        ['I', 'Meet the person or place you chose.'],
        ['L · D · M', 'Ledger, wall of notices, small map.'],
        [
          'G then T, P, D, F, G, M or A',
          'Open Goals and council, People, Districts, Food, Goods and trade, Money or Annals when available.',
        ],
        [
          'G then W, S, C, B or X',
          'Open Water, Safety, Gods and shows, Great works or Defence when available.',
        ],
        ['P', 'Fold or open the side panel.'],
        ['J', 'Open or close Italy.'],
        ['1 to 9 and 0', 'Open a map view. The same key closes it.'],
        ['N', 'Look for the next trouble.'],
        ['Comma', 'Open and close the settings.'],
        ['Command Z or Ctrl Z', 'Undo.'],
      ],
      more: ['first', 'streets'],
      find: 'keyboard shortcuts controls hotkeys',
    },
  );
  return pages;
}
