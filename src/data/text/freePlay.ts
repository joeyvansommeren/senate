// The voice of the sign writer in free play, and the words of its title page.
// The same rules as in notices.ts: dry, warm, short. At most 25 words in a line, 12 in a task, 40 on a card.
// He never jokes about hunger, and never about what somebody was before he was free.
import type { Kind } from '../../sim/types';
import type { FreeDeed, FreeEventId, FreeStepId } from '../freePlay';
import { FREE_DEED_COUNTS } from '../freePlay';
import { LOAD } from '../goods';
import { HERDS, YIELDS } from '../land';
import { CREDIT, RUIN } from '../rules';
import { BARGE, OX_CART } from '../trade';
import { number, plural, storedMonths } from './format';
import { WINTER_WORDS } from './levels';
import { BUILDING_NAMES, GOOD_NAMES } from './rules';
import type { StepWords } from './story';
import { LENS_NAMES } from './ui';

export interface MapWords {
  name: string;
  /** On the title page: what the land offers, and what it does not. */
  offers: string;
  /** Who you are, where, and what is different here. */
  card: string;
  /** The sign writer names what this land has. The player chooses. */
  choice: string;
}
export const MAP_WORDS: Record<string, MapWords> = {
  'arretium-open': {
    name: 'The valley of Arretium',
    offers: 'Plenty of clay. Enough oaks to keep pigs. Few fish.',
    card: 'You are Vibius Figulus. The old master has his coins. You have the valley. You could cut wood for the kiln. Or you could let the pigs claim the oaks first.',
    choice: 'Pigs under the oaks. Sheep on the meadow. Or clay, as always. Choose one.',
  },
  'river-mouth': {
    name: 'The river mouth, near Pisae',
    offers: 'Fish in the lagoon. Little room to grow wheat.',
    card: 'You are Vibius Hilarus, free since autumn. Your family sent a kiln and twelve loads of grain. The first man to call at the house brought a net. He wants to know if you can mend it.',
    choice: 'Fish and shells on the shore. Sheep on the meadow. Or clay. Choose one.',
  },
  comum: {
    name: 'The lake near Comum',
    offers: 'Fish, wood and high meadows. Little level ground, and far wheat.',
    card: 'You are Vibius Larius, free since the new year. The family sends you to a lake below the snow. It has fish, wood and meadows, and hardly a place to put down a table. The wheat grows behind the hills.',
    choice: 'Fish in the bay. Sheep on the meadow. Or clay, as always. Choose one.',
  },
  faesulae: {
    name: 'The hills near Faesulae',
    offers: 'Vines, sandstone, and one bank of clay.',
    card: 'You are Vibius Montanus, and the family has given you a hill. The short road to good soil runs through the shepherd’s meadow. The long one goes round it. He has offered to show you the long one.',
    choice: 'Sheep by the road, pigs under the oaks, or our one bank of clay. Choose one.',
  },
};
export const HILL_GUIDE = {
  street:
    'A cart takes twice as long uphill. Stop the street short of the clay behind the kiln. One tile too far closes our only bank.',
  conduit:
    'Somebody led water here in stone from the high lake, and did not leave a name. Mend his channel, and we can have fountains.',
  bank: 'Our only clay lies behind the kiln, and something is in the way. The pit needs two tiles by two, and a street beside it.',
  clear: 'Make room for the pit beside the bank.',
};
/** For a map without words of its own. */
export const NO_MAP_WORDS: MapWords = {
  name: 'Free play',
  offers: '',
  card: '',
  choice: 'Choose what this town will live from.',
};

export const FREE_TITLE = {
  name: 'Free play',
  invitation: 'Stay as long as you like. There is no last day.',
  begin: 'Begin',
  fresh: 'New town',
};

// ---------- the guide ----------
/** Lines may name the partners of the map: {first}, {second}, {grain} who sells grain, {barge} who sends a barge. */
export const FREE_STEP_WORDS = {
  street: {
    say: 'The house has a name. The road still goes by the name of the house. One day we may be a village. Vicus.',
    task: 'Draw a street from the gate past your house. 15 tiles.',
    again: 'The street is cut. The gate and your house look past each other now.',
  },
  plots: {
    say: 'People follow a street. They want to see who built it, and then they want a roof.',
    task: 'Place 6 house plots along the street. You can drag.',
    again: 'A plot is gone. The family asks if it was something they said.',
  },
  well: {
    say: 'Water first. Everything else in a town is a conversation beside a well.',
    task: 'Place a well. A tick marks each home that can reach it.',
    again: 'The well is gone. The conversation goes on, but drier.',
  },
  food: {
    say: 'A sack in the house feeds nobody down the street. That takes a man with a basket.',
    task: 'Place a food shop near your house.',
    again: 'The food shop is gone. The basket is still here, and nobody carries it.',
  },
  store: {
    say: 'Whatever you make here, it needs a roof and a man who can count.',
    task: 'Place a store near your house, beside the street.',
    again: 'The store is gone. What it held is now a matter of opinion.',
  },
  land: {
    say: 'So. Every town lives from something. I walked around and wrote down what is here.',
    /** The words of the map stand here: see MAP_WORDS. */
    task: '',
    again: 'That is gone again. No harm done. The land is still where it was.',
  },
  work: {
    say: 'I left a space in the accounts for our first sale. I hope I made it wide enough.',
    task: 'Wait. The first goods are on their way.',
    wood: 'The kiln wants wood too. Place a forester close to the trees.',
  },
  eat: {
    say: 'I can see the floor of the grain bin. I would sooner see another field.',
    task: 'Grow wheat or beans, keep pigs or catch fish.',
    again: 'There are more of us now, and everybody brought an appetite.',
  },
  trade: {
    say: 'Nobody buys what nobody offers. I have the lists from {first} and {second}.',
    task: 'Open Goods and trade. Choose what to sell.',
  },
  granary: {
    say: 'Your house was never meant to feed a street. A granary is.',
    task: 'Place a granary close to the homes.',
    again: 'The granary is gone. The mice are as surprised as we are.',
  },
  bread: {
    say: 'They have eaten porridge for a while now. They do not complain. They describe it.',
    task: 'Place a bakery near the granary.',
    again: 'The bakery is gone. The smell stayed one more day.',
    grain: 'Buy grain under Goods and trade or plant a field.',
    bake: 'Wait for the first bread.',
    wait: 'Wait. The bakery needs its first grain.',
  },
  conduit: {
    say: 'The Old conduit lies up there. Whoever dug it knew more about water than we do.',
    task: 'Click the Old conduit. Start its first stage.',
  },
  corner: {
    say: 'Water runs again. Some homes are ready for plaster and a balcony. They only miss a few things.',
    task: 'Place a fountain near the homes.',
  },
  decent: {
    say: 'It smells of bread, and people look at their walls. They want to live up to it.',
    task: 'Place a fountain near the homes.',
    shrine: 'Place a shrine near the homes.',
    goods: 'Place a pottery shop near the homes.',
    plates: 'The pottery shop needs plates. Check its cart.',
    noPlates: 'The pottery shop has no pottery.',
    wait: 'Wait. This home misses little now.',
  },
} satisfies Record<FreeStepId, StepWords>;

/** Food goes before everything else. He names ways, and the player chooses. */
export const FREE_HUNGER = {
  say: 'I like a full street. I like a full granary more. This goes before the rest.',
  buy: 'Food runs short. Buy grain under Goods and trade.',
  more: 'Food runs short. Choose: a field, beans, pigs or boats.',
  sow: 'Food runs short. Sow the free land around the farmhouse.',
  until: 'Buy grain under Goods and trade until the harvest.',
};
const OFFER_NAMES: Partial<Record<Kind, string>> = {
  farm: 'a field',
  farmhouse: 'a farmhouse',
  beans: 'beans',
  pigs: 'pigs',
  landing: 'boats',
};
/** Only what the land still offers: nobody hears of boats when all the fish is taken. */
export function foodChoice(kinds: Kind[], isShort: boolean) {
  const names = [...new Set(kinds.flatMap((kind) => OFFER_NAMES[kind] ?? []))];
  const last = names.pop();
  const all = names.length ? `${names.join(', ')} or ${last}` : last;
  if (!all) return undefined;
  return `${isShort ? 'Food runs short' : 'We buy too much of our food'}. ${names.length ? 'Choose' : 'Add'}: ${all}.`;
}
/** What he says in place of these tasks where no old farm can be built. */
export const FARMHOUSE_TASKS: Record<string, string> = {
  [FREE_STEP_WORDS.eat.task]: 'Build a farmhouse, keep pigs or catch fish.',
  [FREE_STEP_WORDS.bread.grain]: 'Buy grain under Goods and trade or build a farmhouse.',
  [FREE_HUNGER.more]: 'Food runs short. Choose: a farmhouse, pigs or boats.',
};
/** The good that this town makes and a partner buys. */
export const FREE_SELL = (good: string) => `Open Goods and trade. Sell your ${good}.`;
/** "Mend the tower", after the first stage. */
export const FREE_STAGE = (stage: string) => `Click the Old conduit. Now ${stage}.`;
/** The best place has no street yet. */
export const FREE_STREET = (what: string) => `Draw a street first. Its end is for the ${what}.`;
/** The same, when the place lies behind the river. */
export const FREE_STREET_OVER = (what: string) => `Draw a street over the river. Its end is for the ${what}.`;
/** The street to the thing that he chose is there. */
export const FREE_CHOSEN = (what: string) => `Now place the ${what}.`;
/** What he makes has no place to lie. */
export const FREE_KEEPER = (keeper: string, good: string) => `Place a ${keeper} for the ${good}.`;
/** The next building wants more hands than there are, and nobody stands idle. */
export const FREE_HANDS = 'The next building wants more hands. Place more house plots.';
/** More goes out than comes in, and the coins of the first day do not last. */
export const FREE_EARN = {
  say: 'I added up the ledger twice. More goes out than comes in. I tried a third time, more quietly.',
  /** One of these is said after the number. */
  loses: (coins: number, help: string) =>
    `The town loses ${number(coins)} ${plural(coins, 'coin', 'coins')} a month. ${help}`,
  sell: 'Open Goods and trade. Sell what we can spare.',
  kiln: 'The store is full of clay. A second kiln burns it, and partners pay for pottery.',
  weave: 'A weaver earns more with your wool.',
};
/** Before "Open this clay pit again": see STREET_WORDS.start. */
export const WAKE_SAY = 'Somebody has been resting there for a while. Now we miss what he makes.';
/** Work that costs wages and that nobody would miss. */
export const CLOSE_WORK = {
  say: 'I walked past it twice. The man inside had counted everything there is to count.',
  twice: (kind: Kind, coins: number) =>
    `Pause this ${BUILDING_NAMES[kind].toLowerCase()}. It costs ${coins} ${plural(coins, 'coin', 'coins')} a month for nothing.`,
  little: (kind: Kind, units: number, coins: number) =>
    `Pause this ${BUILDING_NAMES[kind].toLowerCase()}. ${units} ${GOOD_NAMES[YIELDS[kind]!.good].toLowerCase()} a year cost ${coins} coins.`,
};
/** The next building costs more than there is. */
export const FREE_POOR = {
  say: 'I can paint a building, but then it stays paint. First the coins.',
  task: (coins: number, what: string) => `Wait until there are ${number(coins)} coins for the ${what}.`,
  /** The chest keeps the wages of a month. */
  first: (coins: number) => `Wait until there are ${number(coins)} coins. Wages come first.`,
  /** This town makes nothing that a partner buys. */
  nothing: 'The taxes come each month. Until then, pause what can wait.',
  /** More comes in than goes out, so the debt ends by itself. */
  climbs: (months: number) => `Buy nothing now, and the debt ends by itself. Months to wait: ${months}.`,
  pause: (kind: Kind, wages: number) =>
    `We have enough. Pause ${kind === 'family' ? '' : 'the '}${BUILDING_NAMES[kind]} and save ${wages} coins a month.`,
  /** The debt grows, and this feeds nobody and sells nothing. */
  rest: (kind: Kind, wages: number) =>
    `This can wait. Pause the ${BUILDING_NAMES[kind].toLowerCase()} and save ${wages} coins a month.`,
};

// ---------- the wall ----------
/** The numbers that a line may use. */
export interface FreeNumbers {
  grainSeller?: string;
  springGrain?: boolean;
  /** Months of food. */
  food: number;
  /** The building that refuses, and the good: "The store refuses clay". */
  refusal: string;
  /** Months until the chest is empty. */
  coins: number;
  /** Loads that this town may sell in a year. */
  exports: number;
  /** Stone can be cut on this land. */
  hasRock: boolean;
  /** Stone is in an order to a partner already. */
  sellsStone: boolean;
  /** Who put their name over the door first. */
  family: string;
  /** A farmhouse without work after its harvest: when it begins again, and the crop that fills most of the time. */
  idle: { until: string; crop: string; months: number };
  /** In a dry spring: the crop that suffers most here, and if this town knows barley. */
  dry?: { crop: string; barley: boolean; isAlps?: boolean };
  /** The river: buildings on the low ground, and what they cost this time. */
  river?: { buildings: number; coins: number };
  /** The storm: trees that fell, and coins for tiles. */
  storm?: { trees: number; coins: number };
}
type FreeLine = string | ((n: FreeNumbers) => string);

const oxLoads = OX_CART / LOAD;
const bargeLoads = BARGE / LOAD;

export const FOOD_BY_CART = 'Food for less than one month. Open Goods and trade. Try beans from {second}.';
export const QUAY_WINTER_WITH_LAMP = `In November the lamp can bring a barge with room for ${bargeLoads} loads. From December to February, carts carry up to ${oxLoads} loads a month.`;
export const STERN_WINTER_WITH_LAMP = `In November the lamp can bring a barge with room for ${bargeLoads} loads. Partner carts stop in December and return in March.`;

/** His temple keeps the barges sailing, until the end of this month. */
export const WINTER_BY_PORTUNUS = (month: string, isStern: boolean) =>
  `Portunus keeps the way open. Barges sail until the end of ${month}, each with room for ${bargeLoads} loads.${isStern ? ' Partner carts stop in December.' : ''}`;

export const FREE_LINES: Record<FreeEventId, FreeLine> = {
  foodFirst: ({ food, grainSeller, springGrain }) => {
    const months = storedMonths(food);
    const lasts = months < 1 ? 'less than one month' : `${months} more ${plural(months, 'month', 'months')}`;
    if (springGrain) return `Food for ${lasts}. ${WINTER_WORDS.keepFood}`;
    return grainSeller
      ? `Food for ${lasts}. ${grainSeller} sells grain. Open Grain under Goods and trade. Choose who to buy from.`
      : `Food for ${lasts}. Keep the next harvest here.`;
  },
  foodLast: 'Food for less than one month. Open Goods and trade. Stop food sales or buy grain.',
  credit: 'The chest is empty. We live on credit now. Open Money to see where the coins went.',
  locked: `More than ${number(-CREDIT)} coins of debt. Nobody sells to us now. Sell something, and pause what can wait.`,
  nearRuin: `Close to ${number(-RUIN)} coins of debt. There the lenders close the kiln. One of them came to look at the door.`,

  winterRoad:
    'Barges stop in November. Partner carts stop in December. Fill the stores before winter. Both return in March.',
  secondCrop: ({ idle }) =>
    `The harvest is in, and the ten people of the farmhouse sit on the wall until ${idle.until}. ${idle.crop} would fill ${idle.months} ${plural(idle.months, 'month', 'months')} more.`,

  drySpring: ({ dry = { crop: 'Wheat', barley: true } }) =>
    dry.isAlps
      ? `No rain for three weeks. The ${dry.crop.toLowerCase()} stands still and waits. The mountains keep their rain. We share it this year.`
      : `No rain for three weeks. The ${dry.crop.toLowerCase()} stands still and waits. Fields beside a ditch do not notice${dry.barley ? ', and barley hardly does' : ''}.`,
  rainBack:
    'Rain at last. The merchant from {second} says that it rained there all spring. Nobody had asked him.',
  barleyLeft:
    'Barley fills the granary, and nobody asks for it. Bakers take it only in need. Sow wheat or millet on some of that land.',
  goldSand:
    'The stream is low, and its sand shines. Eight free people could wash gold this winter. The water below would run brown.',
  brewhouse:
    'The man with the kettle sleeps in the boat shed. A brewhouse needs barley, wood, and a well or the lake near by.',
  brickyard:
    'The masons ask for bricks now, and we have none. A brickyard makes them from clay and wood until October. A partner sells some too.',
  firstBeer:
    'The first beer is out. “It tastes like bread that somebody forgot in the rain,” says Petronius. “I had two, to be certain.”',
  snow: 'Snow this morning. The children have built a senator in the yard. He listens better than the others.',
  stormOver: ({ storm = { trees: 0, coins: 0 } }) => {
    const trees = storm.trees
      ? `The wind brought down ${storm.trees} ${plural(storm.trees, 'tree', 'trees')}. `
      : 'The wind is over. ';
    return storm.coins
      ? `${trees}New roof tiles cost ${number(storm.coins)} ${plural(storm.coins, 'coin', 'coins')}. Homes beside a tree kept theirs.`
      : `${trees}The town paid nothing for roof tiles.`;
  },
  riverRises: ({ river = { buildings: 0, coins: 0 } }) =>
    river.buildings
      ? `The river will cover the low ground in November. Allow about ${number(river.coins)} ${plural(river.coins, 'coin', 'coins')} for repairs. Open ${LENS_NAMES.safety} to see where.`
      : `The river will cover the low ground in November. It will cost us nothing. Open ${LENS_NAMES.safety} to see where.`,
  riverGone: ({ river = { buildings: 0, coins: 0 } }) =>
    river.coins
      ? `The river went home. We paid ${number(river.coins)} ${plural(river.coins, 'coin', 'coins')} for repairs. Sow the low ground. Its mud feeds the next harvest.`
      : 'The water has gone. We paid nothing for repairs. Sow the low ground. Its mud feeds the next harvest.',
  mixedLoaf:
    'The bakery has no grain, and there is barley in the granary. “Half barley until the harvest?” asks the baker.',
  hillVines:
    'The hill behind us feeds four goats. My father had vines on one like it. He complained for two years, and then he sang.',

  noLand: `For a full herd, find ${HERDS.pigs.tiles} free oaks for pigs or ${HERDS.sheep.tiles} free meadow tiles for sheep within ${HERDS.pigs.within} tiles of the hut or fold.`,
  farFish:
    'These boats row half a day and come back tired. A landing closer to the fish brings more with the same hands.',
  refuses: ({ refusal }) =>
    `${refusal}. The goods have to wait. Choose Takes for these goods in the building’s orders.`,
  quayWinter: `From November to February the barge stays in {barge}. Allow up to ${oxLoads} loads a month by cart. The barge takes up to ${bargeLoads}.`,
  coinsLast: ({ coins }) =>
    `More goes out than comes in. In ${coins} ${plural(coins, 'month', 'months')} the chest is empty. The ledger says where it goes.`,
  limit: ({ exports }) =>
    `Our limit is ${exports} loads this year. Check sales under Goods and trade. The count starts again on 1 January.`,
  marketHall: 'So many mouths, and so many small shops. One hall for two streets would do. Look under Trade.',
  aqueduct:
    'The Old conduit gives all that it has. There are other springs in these hills. Look under Water.',
  largeBaths:
    'A hundred families want a bath, and they all want it now. Think of one large house for them. Look under Water.',
  theatre:
    'Several homes sent the same wish: an afternoon at the theatre. It can wait. Look under Shows. A hill carries the seats for less.',
  gardens:
    'These homes have all that they need. So now they want what nobody needs: a tree, a flower, a bench. Look under Gardens.',
  districts:
    'Five hundred people. I walk an hour with my paint now. Name the districts in the ledger. Copy takes a whole block with one drag.',
  oneMore:
    'A Handsome home wants Fine surroundings, fresh cloth, three kinds of food and twice the water. Open Missing to check a door.',

  carts: ({ hasRock }) =>
    hasRock
      ? 'Loads go past those doors from first light. Give them a shorter way. Or cut stone and lay it under feet and wheels.'
      : 'Loads go past those doors from first light. Open Carts to see their way. Can you give them a shorter one?',
  stone:
    'Our first block lies in the store. Take Street, choose Quiet stone, and draw past the doors in a busy street.',
  stoneFull: ({ sellsStone }) =>
    sellsStone
      ? 'The stores have no room for more stone, and our chisels rest. Lay some past the doors in a busy street.'
      : 'The stores have no room for more stone, and our chisels rest. Open Stone under Goods and trade, and sell some.',

  ditch:
    'Our fields wait for rain, and good water lies beside them. Take Ditch under Food. Drag from the water to a field.',

  arrival: 'A new family is in. They asked who lived here before. Nobody who complained, I said.',
  vine: 'A vine, a goat, a painted door. Somebody plans to stay.',
  gravel: 'Gravel in the street. People stamp their feet on it, to hear it.',
  fish: 'The first fish of our own. By evening it was twice as long as this morning.',
  pork: 'The first pork. They sent me out to buy salt. I came back with too little.',
  cloth: 'The first cloth from our own loom. It is brown. It was going to be white.',
  boatsHome:
    'The boats lie on the bank until March. The fishermen repair nets, and tell the same story each day.',
  woodGone: 'Stumps where the wood was. The young trees need six years. Foresters call that soon.',
  name: ({ family }) =>
    `The first Handsome house. The ${family} want their name over the door. I offered them small letters.`,
  twoHundred: 'Two hundred people. I no longer know all the names. I nod, and it seems to work.',
  saturnalia: 'Saturnalia. Everybody gives everybody a candle. We now have more candles than evenings.',

  janus: 'Rome has shut the gates of Janus again. The man who brought the news still carries a sword.',
  grain:
    'The Tiber flooded and Rome was short of bread. Augustus takes care of the grain himself now. I looked twice into our granary.',
  virgil:
    'Virgil has died in Brundisium. They say he wanted his poem about Aeneas burnt. Our schoolmaster has gone to look for a copy.',
  games:
    'In Rome they hold games that nobody alive has seen before. They come once in a hundred years or so.',
};

export const FREE_DEED_LINES: Record<FreeDeed, { name: string; line: string }> = {
  barge: {
    name: 'The first barge',
    line: 'A barge at our own quay. The whole town came to help, and most of them stood in the way.',
  },
  shearing: {
    name: 'The first shearing',
    line: 'The first wool. The sheep look smaller now, and insulted.',
  },
  oaks: {
    name: 'Pigs in the oak wood',
    line: 'Eight oaks and a herd below them. It is the only kitchen in town that cleans itself.',
  },
  bridge: {
    name: 'The first bridge',
    line: 'The bridge holds. The carpenter walked over it first. Then his mother-in-law, and then the town believed it.',
  },
  table: {
    name: 'Four foods on one table',
    line: 'Four foods on one table. The children eat one of them, and look at the others.',
  },
  comfort: {
    name: 'A round of Comfortable homes',
    line: `${FREE_DEED_COUNTS.homes} Comfortable homes in one street. They have begun to greet each other by surname.`,
  },
  handsome: {
    name: 'A Handsome round',
    line: `${FREE_DEED_COUNTS.handsome} Handsome houses in one street. I painted three names, and each family asked who has the largest.`,
  },
  years: {
    name: 'Ten years',
    line: 'Ten years. I painted the first sign again today. It was the only thing here that looked old.',
  },
};

export const FREE_RUIN_WORDS = {
  title: 'The kiln is closed',
  say: `More than ${number(-RUIN)} coins of debt. The lenders locked the door. They left the key where everybody can see it.`,
  task: 'Choose Back to 1 January. Decide what can wait.',
  button: 'Back to 1 January',
};
