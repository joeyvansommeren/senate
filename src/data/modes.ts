// What is different in the story, in free play and on the test maps. The rules ask for one of these lines and never for
// the name of the mode, so that a rule can move from one mode to another without a change of the code.
import type { Book } from '../sim/books';
import type { FreePlay, Good, Kind, Mode, Partner, Stock, TownStart } from '../sim/types';
import { withBrickTrade } from './bricks';
import { ALL_GOODS, GOODS, type LaterGood, LOAD } from './goods';
import { FREE_TAX_PER_FLOOR, TAX_PER_FLOOR } from './homes';
import { BEER_PARTNERS, EXPORT_STEPS, FIELD_PARTNERS, PARTNER_DEFS, type PartnerDef } from './trade';
import { WARES, type Ware } from './wares';

export interface ModeRules {
  /** The goods that this town knows, in the order of the panels. */
  goods: Good[];
  /** Places where all goods share this many units of room, and where the player gives orders. In other places each good has
   * its own shelf: see ROOM in goods.ts. */
  sharedRoom: Partial<Record<Kind, number>>;
  /** Goods and room are promised to a cart when it leaves, so that two carts never go for the same load. */
  promises: boolean;
  /** Who comes to trade: the one merchant of the episodes, or partners with yearly limits. */
  trade: 'merchant' | 'partners' | 'nobody';
  /** The player puts the groups of workers in order. */
  staffGroups: boolean;
  /** Workers are paid for the time that they worked, or for a whole month if they are there on pay day. */
  wages: 'worked' | 'payDay';
  /** Trees that a forester cuts are gone for some years. */
  treesFall: boolean;
  /** Homes remember their last meals, and the best ones want food of another family and cloth. */
  meals: boolean;
  /** Beauty changes something: the best homes of new towns want Pleasant surroundings, and beautiful streets are paved. This is
   * the one switch. */
  beauty: boolean;
  /** A Comfortable home can become a Handsome house. Nobody has to: no rank and no home asks for it. */
  handsome: boolean;
  /** A street over deep water offers bridges and ferries. The episodes have their ford. */
  crossings: boolean;
  /** Quarry, dressed stone and the works that can use it. Free towns only. */
  stone: boolean;
  /** Rome can send paving stone when a new free town opens its first baths. */
  bathGrant: boolean;
  /** New free towns cut their stone tile by tile from the land, and a felled tree lies until an ox comes. A town keeps the
   * rule of its first day. */
  pit: boolean;
  /** Four afternoons for the town. Free play only. */
  theatre: boolean;
  /** Small coins run short once in a town of 1,000, and it can strike its own. */
  coin: boolean;
  /** Free people can wash gold from the stream in winter, on a map that has some. New open towns only. */
  gold: boolean;
  /** Roofs get hot in dry summers, and the watch keeps them cool. The episodes know no fire. */
  fire: boolean;
  /** The aqueduct, the market hall and the large baths, and wood for all baths. The episodes stay small. */
  bigTown: boolean;
  /** Ditches for crops and sheep. Only in an open town. */
  water: boolean;
  /** New open towns have farmhouses with fields that the player lays. It needs "water" too. */
  fields: boolean;
  /** New open towns sow barley, and their bakers can put it in the bread. It needs "fields". */
  barley: boolean;
  /** The brewer from over the pass may stay: he has a house, and his beer is a good. Only a town that said yes has it. */
  beer: boolean;
  /** Bricks from clay and wood, and bronze by trade: data/bricks.ts. Open towns with farmhouses only. A new one also builds with
   * bricks. */
  brick: boolean;
  /** The aqueduct, the market hall and the roofs of temples take bricks in a new town. */
  brickBills: boolean;
  /** A builders' camp and the great works: data/greatWorks.ts. It needs "brick". */
  greatWorks: boolean;
  /** In new open towns the rain stays away in some springs. It needs "fields". */
  drought: boolean;
  /** In some autumns the river comes over the low ground. */
  flood: boolean;
  /** Some days of wind in some Octobers. */
  storm: boolean;
  /** Some winters bring snow. Only the picture and the talk change. */
  snow: boolean;
  /** Presses with vines and olive trees, wine and oil. Only in a town with farmhouses. */
  vines: boolean;
  /** Copy takes a whole block, and parts of the town have names. */
  blocks: boolean;
  /** A small load shows as a man who carries it. For all rules he is a cart. */
  porters: boolean;
  /** Other towns send news, and remember how we dealt with them: data/events.ts. New open towns only. */
  news: boolean;
  /** The boatman at the quay and the wolf at the gate: data/visits.ts. New open towns only, and it needs "news". */
  visits: boolean;
  /** Calm and Stern have rules of their own, and not only other coins: data/levels.ts. New open towns only. */
  levels: boolean;
  /** Somebody of the town asks a favour now and then: data/favours.ts. New open towns only. */
  favours: boolean;
  /** A family may pay for a covered walk. New free towns with both presses only. */
  patron: boolean;
  /** Rich families with houses of their own: data/elite.ts. Open towns with farmhouses and presses only. A new one has these in the
   * place of the patron. */
  elite: boolean;
  /** One year of paid work and a winter shift in a new free town. */
  trust: boolean;
  /** In new free towns two streets can share one council meeting. */
  twoStreets: boolean;
  /** The grain seller may take the next two yearly orders in new open towns. */
  contracts: boolean;
  /** Prices move with the shelf of each partner, the season and the news: data/prices.ts. New open towns only. */
  prices: boolean;
  /** Four tax rates for each kind of home, and families who remember them: data/taxes.ts. New open towns only. */
  taxes: boolean;
  /** Who lends the town coins, and to whom it lends: data/lenders.ts. New open towns only. */
  lenders: boolean;
  /** A town whose own bronze is out may strike silver: data/silver.ts. New open towns only. */
  silver: boolean;
  /** Its bronze is out, and silver is a good here. */
  minting: boolean;
  /** A great work may have twice the hands. A scenario keeps its own pace. */
  manyHands: boolean;
  /** Temples for eight more gods, and what they leave in the work of the town: data/gods.ts. Open towns only. */
  gods: boolean;
  /** The player may choose raids for a town: data/war. A town at peace never hears of it. Open towns only. */
  war: boolean;
  /** A yard builds ships from our own wood, and they sail for us: data/hulls.ts. Open towns only. */
  ships: boolean;
  /** An inn at the gate, a port, and the partners who come to them: data/posts.ts. Open towns only. */
  posts: boolean;
  /** Fish that can run out, people who wade, salt, oysters and pedlars: data/shore.ts. Its buildings are for all open towns, and its
   * rules for new ones. */
  shore: boolean;
  /** Ore in the land and ironworks beside it: data/iron.ts. New open towns only. */
  iron: boolean;
  /** Large buildings stand in deep water, none at a brook, and no ship goes where she has no room: data/shore.ts. */
  coast: boolean;
  /** Smoke reaches equally far on all sides of a building, whatever its size. New open towns only: an older one has built its homes by
   * the old measure. */
  evenSmoke: boolean;
  /** A partner may send a second cart with one load of what found no room on the first: sim/secondCart.ts. */
  secondCart: boolean;
  /** The old conduit has a third stage. */
  secondChannel: boolean;
  /** What each partner buys and sells, and how many loads a year the town may sell to all of them. */
  partners: Record<Partner, PartnerDef>;
  exports: { people: number; loads: number }[];
  /** Coins for a load, where it is not the usual price of goods.ts. */
  pays: Stock;
  /** Tax in coins a year for each floor, by quality. */
  taxPerFloor: number[];
}

const FIVE_GOODS: Good[] = ['grain', 'bread', 'clay', 'wood', 'pottery'];

/** What an open town knows: the ten old goods, stone where it may be cut, vegetables where there are ditches, barley where
 * somebody may sow it, and wine and oil where he may plant. The same list each time, so that nobody makes a new one in each
 * month. */
const NOT_YET = Object.fromEntries(WARES.map((good) => [good, false])) as Record<Ware, false>;
const lists = new Map<string, Good[]>();
export function goodsWith(
  rules: Pick<ModeRules, 'barley' | 'beer' | 'brick' | 'fields' | 'stone' | 'water' | 'vines' | 'minting'>,
): Good[] {
  const { stone, water, vines, beer, brick, minting } = rules;
  const barley = rules.barley && rules.fields && water;
  const key = [stone, water, vines, barley, beer, brick, minting].join();
  const known = lists.get(key);
  if (known) return known;
  // Every good but the first ten needs its line here, or an older town would suddenly know it.
  const has: Record<LaterGood, boolean> = {
    // These come with the town itself: see sim/wares.ts.
    ...NOT_YET,
    stone,
    vegetables: water,
    barley,
    wine: vines,
    oil: vines,
    beer,
    brick,
    bronze: brick,
    marble: brick,
    silver: minting,
  };
  const list = ALL_GOODS.filter((good) => GOODS.includes(good) || has[good as LaterGood]);
  lists.set(key, list);
  return list;
}

export const MODES: Record<Mode, ModeRules> = {
  story: {
    goods: FIVE_GOODS,
    sharedRoom: {},
    promises: false,
    trade: 'merchant',
    staffGroups: false,
    wages: 'payDay',
    treesFall: false,
    meals: false,
    beauty: false,
    handsome: false,
    stone: false,
    bathGrant: false,
    pit: false,
    theatre: false,
    coin: false,
    gold: false,
    crossings: false,
    fire: false,
    bigTown: false,
    water: false,
    fields: false,
    barley: false,
    beer: false,
    brick: false,
    brickBills: false,
    greatWorks: false,
    drought: false,
    snow: false,
    flood: false,
    storm: false,
    vines: false,
    blocks: false,
    porters: false,
    news: false,
    visits: false,
    levels: false,
    favours: false,
    patron: false,
    elite: false,
    trust: false,
    twoStreets: false,
    contracts: false,
    prices: false,
    taxes: false,
    lenders: false,
    silver: false,
    minting: false,
    manyHands: false,
    gods: false,
    war: false,
    ships: false,
    posts: false,
    shore: false,
    iron: false,
    coast: false,
    evenSmoke: false,
    secondCart: false,
    secondChannel: false,
    partners: PARTNER_DEFS,
    exports: EXPORT_STEPS,
    pays: {},
    taxPerFloor: TAX_PER_FLOOR,
  },
  freePlay: {
    get goods() {
      return goodsWith(this);
    },
    sharedRoom: { store: 24 * LOAD, granary: 30 * LOAD },
    promises: true,
    trade: 'partners',
    staffGroups: true,
    wages: 'worked',
    treesFall: true,
    meals: true,
    beauty: true,
    handsome: true,
    stone: true,
    bathGrant: true,
    pit: true,
    theatre: true,
    coin: true,
    gold: true,
    crossings: true,
    fire: true,
    bigTown: true,
    water: true,
    fields: true,
    barley: true,
    beer: false,
    brick: true,
    // Built and measured, and not open: 16 pairs of towns had no more plates on the table and 90 coins a year less. See
    // docs/plan/32-monuments.md.
    brickBills: false,
    greatWorks: true,
    // Built and measured, and not open yet: see docs/plan/19-barley.md.
    drought: false,
    snow: true,
    flood: true,
    storm: true,
    vines: true,
    blocks: true,
    porters: true,
    news: true,
    visits: true,
    levels: true,
    favours: true,
    patron: true,
    elite: true,
    trust: true,
    twoStreets: true,
    contracts: true,
    prices: true,
    taxes: true,
    lenders: true,
    silver: true,
    minting: false,
    manyHands: true,
    gods: true,
    war: true,
    ships: true,
    posts: true,
    shore: true,
    iron: true,
    coast: true,
    evenSmoke: true,
    secondCart: true,
    secondChannel: true,
    get partners() {
      const own = this.beer ? BEER_PARTNERS : this.fields ? FIELD_PARTNERS : PARTNER_DEFS;
      return this.brick ? withBrickTrade(own) : own;
    },
    exports: EXPORT_STEPS,
    pays: {},
    taxPerFloor: FREE_TAX_PER_FLOOR,
  },
  test: {
    goods: FIVE_GOODS,
    sharedRoom: {},
    promises: false,
    trade: 'nobody',
    staffGroups: false,
    wages: 'payDay',
    treesFall: false,
    meals: false,
    beauty: false,
    handsome: false,
    stone: false,
    bathGrant: false,
    pit: false,
    theatre: false,
    coin: false,
    gold: false,
    crossings: false,
    fire: false,
    bigTown: false,
    water: false,
    fields: false,
    barley: false,
    beer: false,
    brick: false,
    brickBills: false,
    greatWorks: false,
    drought: false,
    snow: false,
    flood: false,
    storm: false,
    vines: false,
    blocks: false,
    porters: false,
    news: false,
    visits: false,
    levels: false,
    favours: false,
    patron: false,
    elite: false,
    trust: false,
    twoStreets: false,
    contracts: false,
    prices: false,
    taxes: false,
    lenders: false,
    silver: false,
    minting: false,
    manyHands: false,
    gods: false,
    war: false,
    ships: false,
    posts: false,
    shore: false,
    iron: false,
    coast: false,
    evenSmoke: false,
    secondCart: false,
    secondChannel: false,
    partners: PARTNER_DEFS,
    exports: EXPORT_STEPS,
    pays: {},
    taxPerFloor: TAX_PER_FLOOR,
  },
};

/** All that is on or off in a town. */
export type Switch = {
  [K in keyof ModeRules]: ModeRules[K] extends boolean ? K : never;
}[keyof ModeRules];
/** What a switch of free play does in an open town that is there already.
 * - The name of a book: it is on only in a town with that book of its first day, so no running town is surprised. This is for a new rule.
 * - "all": it is on in every open town. Most of these still ask their own book before they do anything, or only add something to build.
 * - "see rulesOf": the land and the goods of its first day say it, in town.ts.
 * The compiler asks here for every new one. */
export const RUNNING_TOWNS: Record<Switch, 'all' | 'see rulesOf' | Book> = {
  evenSmoke: 'evenSmoke',
  ...{ water: 'see rulesOf', fields: 'see rulesOf', barley: 'see rulesOf', beer: 'see rulesOf' },
  ...{ brick: 'see rulesOf', greatWorks: 'see rulesOf', vines: 'see rulesOf', elite: 'see rulesOf' },
  ...{ minting: 'see rulesOf' },
  ...{ promises: 'all', staffGroups: 'all', treesFall: 'all', meals: 'all' },
  ...{ beauty: 'all', handsome: 'all', stone: 'all', bathGrant: 'all' },
  ...{ pit: 'all', theatre: 'all', coin: 'all', gold: 'all' },
  ...{ crossings: 'all', fire: 'all', bigTown: 'all', brickBills: 'all' },
  ...{ drought: 'all', snow: 'all', flood: 'all', storm: 'all' },
  ...{ blocks: 'all', porters: 'all', news: 'all', visits: 'all' },
  ...{ levels: 'all', favours: 'all', patron: 'all', trust: 'all' },
  ...{ twoStreets: 'all', contracts: 'all', prices: 'all', taxes: 'all' },
  ...{ lenders: 'all', silver: 'all', manyHands: 'all', gods: 'all' },
  ...{ ships: 'all', posts: 'all', shore: 'all', iron: 'all' },
  // At peace, until the player chooses something else: see mayChooseWar() in sim/war/book.ts.
  war: 'all',
  // What an older town built at a brook stays and works: see isFromBefore() in sim/shoreSide.ts.
  ...{ secondChannel: 'all', coast: 'all' },
  // The first cart loads as before, and the second brings only what was left behind. Not in a saga: see rulesOfAge().
  secondCart: 'all',
};
const BY_BOOK = (Object.entries(RUNNING_TOWNS) as [Switch, Book][]).filter(
  ([, book]) => !['all', 'see rulesOf'].includes(book),
);
const older = new WeakMap<ModeRules, Map<string, ModeRules>>();
/** These rules without the switches that came after the first day of this town. The same object each time. Everybody asks for the rules in
 * every tick, so a town with all of these books costs nothing more, and another one as little as it can. */
export function rulesOfAge(rules: ModeRules, free: FreePlay): ModeRules {
  let key = '';
  for (const [one, book] of BY_BOOK) if (free[book] === undefined) key += `${one} `;
  if (free.saga) key += 'saga';
  if (!key) return rules;
  let known = older.get(rules);
  if (!known) {
    known = new Map();
    older.set(rules, known);
  }
  let mine = known.get(key);
  if (!mine) {
    const off = BY_BOOK.flatMap(([one, book]) => (free[book] === undefined ? [one] : []));
    // A saga is counted in coins and months, and was proved with one cart. When its story is over the town gets the second one too.
    if (free.saga) off.push('secondCart');
    mine = Object.create(rules, Object.fromEntries(off.map((one) => [one, { value: false }]))) as ModeRules;
    known.set(key, mine);
  }
  return mine;
}

/** An open town that began before there were farmhouses. It keeps the farms and the dry land that it was built with. */
export const OLD_FREE_PLAY: ModeRules = Object.create(MODES.freePlay, {
  water: { value: false },
  fields: { value: false },
  vines: { value: false },
  elite: { value: false },
  brick: { value: false },
  greatWorks: { value: false },
});
/** A town in which the brewer may stay. */
export const WITH_BEER: ModeRules = Object.create(MODES.freePlay, { beer: { value: true } });
/** The same two when their bronze is out and the mint can strike silver. */
export const WITH_SILVER: ModeRules = Object.create(MODES.freePlay, { minting: { value: true } });
export const WITH_BEER_AND_SILVER: ModeRules = Object.create(MODES.freePlay, {
  beer: { value: true },
  minting: { value: true },
});
/** One with farmhouses from before the barley. */
export const NO_BARLEY: ModeRules = Object.create(MODES.freePlay, { barley: { value: false } });

export const FREE_PLAY_START: TownStart = { month: 3, year: -27, coins: 2400, grainLoads: 12, dry: false };
