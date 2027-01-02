import type { Kind, Need } from '../../sim/types';
import { BEAUTY, PIECES } from '../beauty';
import { FUEL } from '../bigTown';
import { BUILDINGS } from '../buildings';
import { POTTERY_MONTHS } from '../goods';
import {
  BAD_MONTHS,
  CLOTH_MONTHS,
  FOOD_FOR_NEWCOMERS,
  HANDSOME_WANTS,
  MAX_FLOORS,
  MEALS,
  NEEDS,
  NEEDS_WITH_BEAUTY,
  NEEDS_WITH_MEALS,
  PEOPLE_PER_FLOOR,
  SETTLE_MONTHS,
  WITH_HANDSOME,
  WORKERS_PER_FLOOR,
} from '../homes';
import { LEVEL_RULES } from '../levels';
import { COMFORTABLE_HOMES, RANKS, type RankDef, RESTORE_MONTHS } from '../rank';
import {
  BUILDING_NAMES,
  exactLoads,
  MONTH_NAMES,
  NEED_NAMES,
  NO_RANK,
  QUALITY_NAMES,
  RANK_CARDS,
} from '../text';
import { TEMPLE_SETTLES, WORKS } from '../works';
import { building, burnsWood, enabled, type Page, type Rules } from './page';

const advice: Record<Need, string> = {
  water: 'Check the walk to a [b-well|well] and how many floors it serves.',
  food: 'Trace the [b-food|food seller’s] round to this door. Then check the shop shelves.',
  bread: `In free play and scenarios, serve [g-bread|bread] at least ${MEALS.bread} times in the last ${MEALS.kept} meals.`,
  fountain: 'Check the [b-fountain|fountain] for water, spare room and a street to this home.',
  shrine: 'Place a [b-shrine|shrine] within walking distance. Give it a worker.',
  goods: 'Check the [b-goods|pottery shop] for plates and a round past the door.',
  repair: 'Check the round from the yard.',
  baths:
    'Check the [b-baths|baths] for hands, water and a street. In free play and scenarios check the wood too.',
  watch: 'Draw a [b-watch|watch] round past the door.',
  quiet: 'Keep carts off every door tile. See [quiet|quiet streets].',
  air: 'Leave room between homes and smoking [b-kiln|kilns]. Check for quarry dust too.',
  variety: 'Add another food to the [food|table]. Bread and porridge both count as grain.',
  cloth:
    'A [b-goods|pottery seller] brings cloth only after a Decent home has everything it needs built. Check baths, quiet, air and beauty.',
  pleasant: `Bring the [beauty|beauty] of this home to ${BEAUTY.pleasant}.`,
  fine: `Bring the [beauty|beauty] of this home to ${BEAUTY.fine}.`,
  thirdFood: `Serve ${HANDSOME_WANTS.foods} food families in the last ${HANDSOME_WANTS.meals} [food|meals].`,
  newCloth: `Bring fresh [g-cloth|cloth] within ${HANDSOME_WANTS.clothMonths} months.`,
  moreWater: `Leave room at a [b-fountain|fountain] for ${HANDSOME_WANTS.water} shares per floor.`,
};
const name = (need: Need) =>
  (
    ({
      watch: 'A watchman',
      variety: 'A different food',
      thirdFood: 'More kinds of food',
      moreWater: 'Extra water',
      newCloth: 'Fresh cloth',
    }) as Partial<Record<Need, string>>
  )[need] ?? NEED_NAMES[need];

function deed({ deed, wants }: RankDef) {
  switch (deed) {
    case 'food':
      return `Grow or catch enough food here for ${wants} people.`;
    case 'trade':
      return `Earn ${wants} coins from sales in ${MONTH_NAMES.length} months.`;
    case 'table':
      return `Feed ${wants} people who have both bread and variety. See [food|meals].`;
    case 'comfort':
      return `Reach ${wants} good months. Keep at least ${COMFORTABLE_HOMES} homes Comfortable or better. Each month at or above that mark adds a month. Each month below takes one away.`;
  }
}
const opens = {
  food: 'A rank stone at the gate. Work towards Forum.',
  trade: 'The market town can work towards Praefectura.',
  table: 'The first word from the council. Good homes count towards Municipium.',
  comfort: 'The [council|council] can now ask for work.',
};

const place = (k: Kind) =>
  `[b-${k}|${BUILDING_NAMES[k]}] · ${BUILDINGS[k].cost} coins${BUILDINGS[k].jobs ? ` · ${BUILDINGS[k].jobs} ${BUILDINGS[k].jobs === 1 ? 'hand' : 'hands'}` : ''}`;
function suppliers(r: Rules): Record<Need, string> {
  const garden = `[o-herbs|Herbs] · ${PIECES.herbs.coins} coins per tile`;
  const pipe = WORKS.conduit.reduce((sum, stage) => sum + stage.coins, 0);
  const wood = WORKS.conduit.reduce((sum, stage) => sum + (stage.goods.wood ?? 0), 0);
  const clay = WORKS.conduit.reduce((sum, stage) => sum + (stage.goods.clay ?? 0), 0);
  return {
    water: `${place('well')}. Up to ${BUILDINGS.well.reach} street steps.`,
    food: `${place('food')}. Allow ${exactLoads(1)} per floor each month.`,
    fountain: `${place('fountain')}. Mend the [b-conduit|channel and tower] first for ${pipe} coins, ${exactLoads(wood)} of wood and ${exactLoads(clay)} of clay.`,
    shrine: `${place('shrine')}. Within ${BUILDINGS.shrine.reach} steps.`,
    goods: `${place('goods')}. Allow ${exactLoads(1)} of pottery per floor every ${POTTERY_MONTHS} months.`,
    bread: `${place('bakery')}. The food shop brings bread. ${r.meals ? `In free play and scenarios, ${MEALS.bread} of the last ${MEALS.kept} meals must include it.` : ''}`,
    baths: `${place('baths')}. Needs ${BUILDINGS.baths.water} water${burnsWood(r) ? ` and ${exactLoads(FUEL.baths)} of wood a month` : ''}.`,
    watch: `${place('watch')}. Walk past this door at least once in ${BUILDINGS.watch.visitMonths} months.`,
    quiet: 'No fee. Draw the cart road away from [quiet|every door tile].',
    air: `No fee. Keep the [b-kiln|kiln] more than ${BUILDINGS.kiln.smoke} tiles away. Leave room by the family kiln too.`,
    variety: `${place('pigs')} for pork, or give the [b-food|food shop] fish or beans. Bread and porridge count as one kind.`,
    cloth: `${place('weaver')}. The [b-goods|pottery shop] brings ${exactLoads(1)} per floor every ${CLOTH_MONTHS} months, once everything needed is built.`,
    pleasant: `${garden}. Reach ${BEAUTY.pleasant} on [beauty|Beauty].`,
    fine: `${garden}. Reach ${BEAUTY.fine} on [beauty|Beauty].`,
    moreWater: `${place('fountain')}. Reserve ${HANDSOME_WANTS.water} shares per floor.`,
    thirdFood: `${place('food')}. Serve ${HANDSOME_WANTS.foods} food families in ${HANDSOME_WANTS.meals} meals.`,
    newCloth: `${place('goods')}. Bring ${exactLoads(1)} of cloth per floor every ${HANDSOME_WANTS.clothMonths} months.`,
    repair: advice.repair,
  };
}

export function growth(rules: Rules): Page[] {
  const base = rules.meals
    ? (rules.pleasant ?? rules.beauty)
      ? NEEDS_WITH_BEAUTY
      : NEEDS_WITH_MEALS
    : NEEDS;
  const needs = (rules.handsome && rules.beauty && WITH_HANDSOME.get(base)) || base;
  const gives = suppliers(rules);
  const check = (n: Need) =>
    n === 'baths' && !burnsWood(rules)
      ? 'Check the [b-baths|baths] for hands, water and a street.'
      : advice[n];
  const house = (i: number) => building(`home${i}`, MAX_FLOORS[i]);
  const ladder = needs.map((list, i) => ({
    id: `home-${i}`,
    picture: house(i),
    title: QUALITY_NAMES[i],
    capacity: `Up to ${MAX_FLOORS[i] * PEOPLE_PER_FLOOR} people`,
    rows: i
      ? list.map((n) => [name(n), gives[n]])
      : [['A place to live', `${place('plot')}. Join it to the gate by street.`]],
  }));
  const ranks = RANKS.map((r) => [
    `[rank-${r.id}|${RANK_CARDS[r.id].roman}]`,
    `${r.people} people. ${deed(r)}`,
    opens[r.deed],
  ]);
  const top = RANK_CARDS[RANKS.at(-1)!.id].roman;
  const lastHome = needs.length - 1;
  return [
    {
      id: 'growth',
      chapter: 'Start here',
      title: 'How a town grows',
      intro: 'Quiet is hard to get later: plan a street without carts from the first year.',
      scene: 'growth',
      caption:
        'Stuck at Decent? Look for “The door is loud”. Open [quiet|Carts] and check every street tile beside the house.',
      paragraphs: [
        `Keep meeting the needs of earlier steps. A home can rise one step each month. Each floor adds ${PEOPLE_PER_FLOOR} people and ${WORKERS_PER_FLOOR} hands. Neighbours can share the buildings below.`,
        'Homes can reach Plain in the first episode and Decent in the second. In the third, in free play and in scenarios they can reach Handsome. Only free towns earn ranks.',
      ],
      ladder,
      headings: [0],
      facts: [
        ['Free play rank', 'Population and deed', 'What opens'],
        [`[rank-start|${NO_RANK.roman}]`, 'Your starting land', 'Build a village.'],
        ...ranks,
      ],
      tip: `${top} is the highest rank. After it the [council|council] goes on, and you can choose an aim of your own under Goals and council in the ledger.`,
      more: ['quiet', 'food', 'families'],
      find: 'level up evolve upgrade progression house tier ranks population',
    },
    {
      id: 'signs',
      chapter: 'Start here',
      title: 'Signs over homes',
      intro:
        'A red sign warns that a home has lost something. Open Missing to see what would help it grow. Click a door for the full list.',
      headings: [0],
      facts: [
        ['Sign', 'What to try'],
        ...Array.from(new Set(needs.flat())).map((n) => [`@${n} ${name(n)}`, check(n)]),
        ...(rules.fire ? [['@smoke Smoke', 'Send the [fire|watch] now.']] : []),
      ],
      tip: `After ${BAD_MONTHS} bad months in a row a home usually drops a step. For services a new town on Calm usually waits ${BAD_MONTHS + LEVEL_RULES.calm.patience}. Hunger has its own count. Keep the pantry full while you mend the street.`,
      more: ['growth', 'rounds', 'quiet'],
    },
    {
      id: 'quiet',
      chapter: 'How it works',
      title: 'A quiet door',
      scene: 'quiet',
      caption: 'Carts pass in front. The homes behind open onto their own street.',
      intro:
        'A cart can spoil a street even when the cart is out of sight. Open the plan for carts. Look at every street tile beside the house.',
      paragraphs: [
        'Give the cart a shorter way between the workshop and the store. A nearer store can help. Keep the doors on a side street.',
        ...(rules.stone
          ? ['In free play, lay [g-stone|stone] on a busy tile to keep the wheels quiet there.']
          : []),
        ...(rules.theatre
          ? ['In free play, the [b-theatre|theatre] brings noise to nearby doors on show days.']
          : []),
      ],
      more: ['carts', 'growth'],
      find: 'noise traffic carts busy road',
    },
    ...needs.map(
      (list, i): Page => ({
        id: `home-${i}`,
        chapter: 'Homes',
        title: QUALITY_NAMES[i],
        picture: house(i),
        intro: i
          ? `Keep what a [home-${i - 1}|${QUALITY_NAMES[i - 1]}] home needs. Then check these signs.`
          : `Join the [b-plot|house plot] to the gate by street. A family waits if food would last less than ${FOOD_FOR_NEWCOMERS} month. The [b-well|well] can be up to ${BUILDINGS.well.reach} steps away.`,
        paragraphs: [
          ...list.map(check),
          ...(i === 1
            ? [
                `A Plain home usually settles after ${SETTLE_MONTHS} good months at the same level. Within ${TEMPLE_SETTLES.reach} steps of the temple platform, it takes ${TEMPLE_SETTLES.months}.`,
              ]
            : []),
        ],
        facts: [
          ['Most floors', String(MAX_FLOORS[i])],
          ['People when full', String(MAX_FLOORS[i] * PEOPLE_PER_FLOOR)],
          ['Yearly tax per floor', `${rules.taxPerFloor[i]} coins in free play`],
        ],
        tip:
          i < 3
            ? `In ${i === 2 ? 'the second episode' : 'the first two episodes'}, ${i ? `add ${NEEDS[i].map(name).join(', ')}` : 'begin with a street and a plot'}.`
            : i === 3
              ? 'The first two episodes have no baths or watch posts.'
              : 'A family gives this home its name. No town rank asks for it.',
        more: ['growth', ...(i < lastHome ? [`home-${i + 1}`] : ['families'])],
        find: i ? 'house level' : 'why does nobody come nobody moves in empty houses newcomers immigration',
      }),
    ),
    {
      id: 'rank-start',
      chapter: 'Town ranks',
      title: NO_RANK.roman,
      picture: building('family'),
      intro: `${NO_RANK.roman} means “${NO_RANK.plain}”. Give your first families a street to the gate. Find food the land can give you.`,
      more: ['first', 'growth', `rank-${RANKS[0].id}`],
    },
    ...RANKS.map((r, i): Page => {
      const { roman, plain, thanks } = RANK_CARDS[r.id];
      return {
        id: `rank-${r.id}`,
        chapter: 'Town ranks',
        title: roman,
        picture: building('family', Math.min(i + 1, 4)),
        intro: `For ${plain}, reach ${r.people} people. ${deed(r)}`,
        paragraphs: [opens[r.deed]],
        tip:
          i === RANKS.length - 1
            ? `You keep your rank. If the council asks for good homes again, keep ${COMFORTABLE_HOMES} for ${RESTORE_MONTHS} months in a row.`
            : 'Meet both conditions together. You keep the rank once you have it.',
        quote: thanks.line,
        speaker: thanks.who,
        more: [
          'growth',
          {
            food: enabled(rules, 'farmhouse') ? 'fields' : 'b-farm',
            trade: 'trade',
            table: 'food',
            comfort: 'council',
          }[r.deed],
          ...(RANKS[i + 1] ? [`rank-${RANKS[i + 1].id}`] : []),
        ],
      };
    }),
  ];
}
