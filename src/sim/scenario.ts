// A scenario: the rules of free play, and beside them goals with a last day, a loan, and letters that want an answer. The
// file of the scenario says what happens and when. This is the only place that looks if it is true, and that does it.

import { OPENING_FLOORS, POET } from '../data/episodes/five';
import { QUIET_MONTHS, RETURN, SPRING_VISIT } from '../data/episodes/four';
import { FIRED, GOODS, LOAD } from '../data/goods';
import { BEST_QUALITY, MAX_FLOORS, PEOPLE_PER_FLOOR } from '../data/homes';
import { goodsWith, MODES, type ModeRules } from '../data/modes';
import {
  hasLocalGoals,
  hasScenario,
  LETTER_GAP,
  scenarioFields,
  scenarioHas,
  scenarioOf,
} from '../data/scenarios';
import type {
  BookMeasure,
  ChoiceDef,
  Does,
  MomentDef,
  ScenarioDef,
  ScenarioGoal,
  ScenarioMeasure,
  When,
} from '../data/scenarios/form';
import { KNOT } from '../data/scenarios/knot';
import { PAVING } from '../data/stone';
import { SUPPER } from '../data/supper';
import { MONTH_NAMES, yearName } from '../data/text';
import { poem } from '../data/text/poet';
import { EARLY_COUNT, markCount, PAY_LOAN, PLAIN_PLOTS, SETTLE_PLOTS } from '../data/text/scenario';
import { WALK_GUIDE } from '../data/text/shortWalk';
import { WEDDING_SETTLING } from '../data/text/vines';
import { BEER_PARTNERS, PARTNER_DEFS, partnersOf } from '../data/trade';
import { MONTH } from '../data/year';
import { SUPPER_MEASURES } from './beerTables';
import { today } from './calendar';
import { BAG_MEASURES, knotGuide, sampleCoin, whyNotPledge } from './coinBags';
import { note } from './coins';
import { countMade, countUsed, foodUnits } from './goods';
import { doorsOf, isJoined } from './ground';
import { moveBeds, WATER_MEASURES, waterAdvice } from './highWater';
import { letterFromHome } from './homeCount';
import { FOODS } from './meals';
import { SCENE_MEASURES } from './measures';
import { sendFamily } from './people';
import { giveBack, placesFor } from './places';
import { POET_MEASURES, poetGuide } from './poet';
import { receiveRiverCart } from './riverYard';
import { shortWalks, walkAdvice } from './shortWalk';
import { availableAt, roomFor } from './stores';
import { kindsOf, type Scene, sceneOf, settledHome } from './story/facts';
import { addNotice } from './story/wall';
import { supperAdvice } from './supperGuide';
import type { Town } from './town';
import type { Bld, Goal, Good, GuideStep, Partner, ScenarioBook } from './types';
import { lampWindow, missedFirstSpring, WEDDING_MEASURES, weddingPlanting, weddingTrade } from './wedding';

export const newBook = (def: ScenarioDef): ScenarioBook => ({
  id: def.id,
  goals: {},
  loan: def.loan ? { left: def.loan.coins, holdsStreet: !!def.loan.street } : null,
  ends: def.months,
  told: {},
  answers: [],
  letter: null,
  sent: {},
  hungryMonths: 0,
  coming: 0,
  state: 'open',
  result: null,
});

export const bookOf = (t: Town): ScenarioBook | undefined => t.state.freePlay?.scenario;
/** What this town plays, if it plays a scenario. */
export function playOf(t: Town): { def: ScenarioDef; book: ScenarioBook } | null {
  const book = bookOf(t);
  return book ? { def: scenarioOf(book.id), book } : null;
}

// ---------- the rules of its town ----------
const rules = new WeakMap<ScenarioDef, ModeRules>();
/** Those of free play, with what the file changes. */
export function rulesOfScenario(id: string): ModeRules {
  const def = scenarioOf(id);
  const known = rules.get(def);
  if (known) return known;
  // What they were written with: nobody buys beans there.
  const beer = scenarioHas(id, 'beer');
  const partners = beer ? { ...PARTNER_DEFS, clavenna: BEER_PARTNERS.clavenna } : PARTNER_DEFS;
  const stone = MODES.freePlay.stone && scenarioHas(id, 'stone');
  const fields = MODES.freePlay.fields && MODES.freePlay.water && scenarioFields(id);
  const now = MODES.freePlay;
  // Every switch has its line: what "now" says, or what this scenario was written with. So a new one stands nowhere by itself, and the
  // compiler asks what the scenarios of today do with it.
  const its: ModeRules = {
    sharedRoom: now.sharedRoom,
    trade: now.trade,
    wages: now.wages,
    taxPerFloor: now.taxPerFloor,
    promises: now.promises,
    staffGroups: now.staffGroups,
    treesFall: now.treesFall,
    meals: now.meals,
    beauty: now.beauty,
    handsome: now.handsome,
    crossings: now.crossings,
    bathGrant: now.bathGrant,
    fire: now.fire && def.fire !== false,
    bigTown: now.bigTown,
    vines: now.vines,
    blocks: now.blocks,
    manyHands: now.manyHands,
    secondChannel: now.secondChannel,
    exports: def.exports !== undefined ? [{ people: 0, loads: def.exports }] : now.exports,
    // Their letters speak of carts.
    porters: false,
    stone,
    pit: stone && now.pit,
    water: fields,
    fields,
    barley: beer,
    beer,
    flood: scenarioHas(id, 'flood'),
    gold: now.gold && scenarioHas(id, 'gold'),
    theatre: now.theatre && scenarioHas(id, 'theatre'),
    coin: now.coin && scenarioHas(id, 'coin'),
    brick: false,
    brickBills: false,
    greatWorks: false,
    drought: false,
    snow: false,
    storm: false,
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
    gods: false,
    war: false,
    ships: false,
    posts: false,
    shore: false,
    iron: false,
    evenSmoke: false,
    coast: false,
    goods: stone ? [...GOODS, 'stone'] : GOODS,
    partners: Object.fromEntries(
      (Object.keys(partners) as Partner[]).map((one) => [one, { ...partners[one], ...def.partners?.[one] }]),
    ) as ModeRules['partners'],
    pays: def.pays ?? {},
  };
  if (fields) its.goods = goodsWith(its);
  rules.set(def, its);
  return its;
}

// ---------- the loan ----------
const answerIn = (book: ScenarioBook, moment: MomentDef) =>
  moment.choices.find(({ id }) => book.answers.includes(`${moment.id}/${id}`));

/** The letters in the book also tell us who holds a loan in an older save. */
export function lenderName({ def, book }: { def: ScenarioDef; book: ScenarioBook }) {
  let lender = def.loan!.from;
  let latest = -1;
  for (const moment of def.moments) {
    const month = book.told[moment.id];
    if (month === undefined || month < latest) continue;
    const choice = answerIn(book, moment);
    const next = moment.does.lender ?? choice?.does.lender;
    if (next) {
      latest = month;
      lender = next;
    }
  }
  return def.people[lender].name;
}

/** Does this home stand in the street of the lender? */
export const paysLender = (t: Town, home: Bld) =>
  !!bookOf(t)?.loan?.holdsStreet && standsInHisStreet(t, home);
function standsInHisStreet(t: Town, home: Bld): boolean {
  const street = playOf(t)?.def.loan?.street;
  if (!street || home.kind !== 'plot') return false;
  const [left, top, right, bottom] = street;
  return home.x >= left && home.x <= right && home.y >= top && home.y <= bottom;
}
/** Coins of the next payment. */
export const nextPayment = (t: Town) => {
  const play = playOf(t);
  return Math.min(play?.book.loan?.left ?? 0, play?.def.loan?.part ?? 0);
};
/** Pays one part. Gives the reason if that is not possible. */
export function payLoan(t: Town): string {
  const coins = nextPayment(t);
  if (!coins) return PAY_LOAN.none;
  if (t.state.money < coins) return PAY_LOAN.short(Math.max(0, Math.floor(t.state.money)));
  t.state.money -= coins;
  note(t, 'debt', -coins);
  strikeOff(t, coins);
  look(t);
  return '';
}
/** Buys the street back. */
export function buyStreet(t: Town): string {
  const play = playOf(t);
  const coins = play?.def.loan?.streetCosts;
  if (!play?.book.loan?.holdsStreet || !coins) return PAY_LOAN.none;
  if (t.state.money < coins) return PAY_LOAN.short(Math.max(0, Math.floor(t.state.money)));
  t.state.money -= coins;
  note(t, 'debt', -coins);
  play.book.loan.holdsStreet = false;
  look(t);
  return '';
}
function strikeOff(t: Town, coins: number) {
  const play = playOf(t);
  const loan = play?.book.loan;
  if (!loan) return;
  loan.left = Math.max(0, loan.left - coins);
  const { coins: all, streetBackAt = all } = play.def.loan!;
  if (all - loan.left >= streetBackAt) loan.holdsStreet = false;
}

// ---------- what is counted ----------
type Play = Scene & { def: ScenarioDef; book: ScenarioBook };
function factsOf(t: Town): Play | null {
  const play = playOf(t);
  if (!play) return null;
  const scene = sceneOf(t);
  // With no mouths the food never runs out. That is not a reserve for a town.
  if (!scene.people && hasLocalGoals(play.def)) scene.food = 0;
  // The promise covers the opening town even if the player pulls down homes before the count.
  if (play.def.id === POET) scene.food = Math.min(scene.food, foodUnits(t) / OPENING_FLOORS);
  return { ...scene, ...play };
}
const loadsOf = (units: number) => Math.floor(units / LOAD);
const sentOf = ({ book }: Play, isCounted: (good: Good) => boolean) =>
  loadsOf(
    Object.entries(book.sent).reduce((sum, [good, units]) => sum + (isCounted(good as Good) ? units : 0), 0),
  );
/** Boats come from March to October, so a year has one season. */
const seasonOf = ({ book }: Play, year: number | string, isCounted: (good: Good) => boolean) =>
  loadsOf(
    Object.entries(book.byBoat?.[year] ?? {}).reduce(
      (sum, [good, units]) => sum + (isCounted(good as Good) ? units : 0),
      0,
    ),
  );
const bestSeason = (f: Play, isCounted: (good: Good) => boolean) =>
  Math.max(0, ...Object.keys(f.book.byBoat ?? {}).map((year) => seasonOf(f, year, isCounted)));
const BY_BOAT: Partial<Record<ScenarioMeasure, (good: Good) => boolean>> = {
  byBoat: () => true,
  potteryByBoat: (good) => good === FIRED,
  otherByBoat: (good) => good !== FIRED,
};
const BOOK_MEASURES = {
  comfortableHomes: ({ homes }) => homes.filter((b) => b.q >= BEST_QUALITY).length,
  coins: ({ money }) => Math.floor(money),
  paid: ({ def, book }) => (def.loan?.coins ?? 0) - (book.loan?.left ?? 0),
  debt: ({ book }) => book.loan?.left ?? 0,
  sent: (f) => sentOf(f, () => true),
  // The gifts in the letters count towards Rome's total, but the guide asks for a sale.
  sold: (f) => {
    let loads = sentOf(f, () => true);
    for (const moment of f.def.moments) {
      if (!(moment.id in f.book.told)) continue;
      const choice = answerIn(f.book, moment);
      loads -= Math.max(0, -(moment.does.food ?? 0)) + Math.max(0, -(choice?.does.food ?? 0));
    }
    return Math.max(0, loads);
  },
  sentOther: (f) => sentOf(f, (good) => good !== 'grain' && good !== 'bread'),
  streetHomes: ({ t, homes }) => homes.filter((home) => standsInHisStreet(t, home)).length,
  streetHeld: ({ book }) => Number(!!book.loan?.holdsStreet),
  hungryMonths: ({ book }) => book.hungryMonths,
  invited: ({ homes }) => homes.filter((home) => home.invited).length,
} satisfies Partial<Record<BookMeasure, (f: Play) => number>>;
const ORIGINAL_MEASURES = { ...SCENE_MEASURES, ...BOOK_MEASURES };
const BOAT_MEASURES = {
  ...ORIGINAL_MEASURES,
  clayPits: ({ t }) => kindsOf(t, 'claypit').length,
  foresters: ({ t }) => kindsOf(t, 'forester').length,
  quays: ({ t }) => kindsOf(t, 'quay').length,
  potteryByBoat: (f) => bestSeason(f, BY_BOAT.potteryByBoat!),
  byBoat: (f) => bestSeason(f, BY_BOAT.byBoat!),
  otherByBoat: (f) => bestSeason(f, BY_BOAT.otherByBoat!),
} satisfies Partial<Record<ScenarioMeasure, (f: Play) => number>>;
const LOCAL_MEASURES = {
  ...BOAT_MEASURES,
  fishSent: ({ book }) => loadsOf(book.sent.fish ?? 0),
  washed: ({ t }) => Number(t.state.freePlay?.gold?.last !== undefined),
  shows: ({ t }) => kindsOf(t, 'theatre')[0]?.theatre?.shown ?? 0,
  audience: ({ t }) => kindsOf(t, 'theatre')[0]?.theatre?.last?.locals ?? 0,
  cartRoad: ({ t, def }) => Number(def.cartTo !== undefined && isJoined(t, [t.map.gate], [def.cartTo], true)),
  islandHomes: ({ t, def, homes }) =>
    homes.filter((home) => {
      if (def.cartTo === undefined || !settledHome(home) || !home.got.food) return false;
      const well = t.bld(home.at.water);
      return well?.kind === 'well' && doorsOf(t, well).includes(def.cartTo);
    }).length,
  pavedHomes: ({ t, homes }) =>
    homes.filter(
      (home) => settledHome(home) && doorsOf(t, home).some((tile) => t.state.roads[tile] === PAVING.level),
    ).length,
} satisfies Partial<Record<ScenarioMeasure, (f: Play) => number>>;
const STREET_MEASURES = {
  ...BOAT_MEASURES,
  shortWalks: ({ t, homes, def }) => {
    if (def.id !== RETURN) return 0;
    const walk = shortWalks(t);
    return homes.filter((home) => walk(home) === 'counted').length;
  },
} satisfies Partial<Record<ScenarioMeasure, (f: Play) => number>>;
const MEASURES: Record<ScenarioMeasure, (f: Play) => number> = {
  // Also those that still wait for a family. No result keeps this number.
  housePlots: ({ t }) => t.listOf('plot', ['plot']).length,
  ...LOCAL_MEASURES,
  ...STREET_MEASURES,
  ...POET_MEASURES,
  ...WEDDING_MEASURES,
  ...BAG_MEASURES,
  ...SUPPER_MEASURES,
  ...WATER_MEASURES,
};

/** Each kind of book keeps the same fields, in the same order, in older saves. */
function resultMeasures({ def, t }: Play) {
  if (def.id === POET) return { ...LOCAL_MEASURES, ...POET_MEASURES };
  if (def.id === RETURN) return STREET_MEASURES;
  if (scenarioHas(def.id, 'vines')) return { ...LOCAL_MEASURES, ...WEDDING_MEASURES };
  if (t.rules.beer) return { ...LOCAL_MEASURES, ...SUPPER_MEASURES };
  if (t.rules.coin) return { ...LOCAL_MEASURES, ...BAG_MEASURES };
  if (t.rules.flood) return { ...LOCAL_MEASURES, ...WATER_MEASURES };
  if (hasLocalGoals(def)) return LOCAL_MEASURES;
  return countsBoats(t) ? BOAT_MEASURES : ORIGINAL_MEASURES;
}

const measureOf = (f: Play, name: ScenarioMeasure) => f.book.result?.[name] ?? MEASURES[name](f);
const numbersOf = (f: Play, measures: Partial<typeof MEASURES>) =>
  Object.fromEntries(Object.keys(measures).map((name) => [name, measureOf(f, name as ScenarioMeasure)]));

function isTrue(f: Play, { river, from, until, least, most, after, chosen, notChosen }: When): boolean {
  const { book } = f;
  if (river && (book.river?.gate ?? 'unknown') !== river) return false;
  const all = (list: When['least'], fits: (now: number, wanted: number) => boolean) =>
    Object.entries(list ?? {}).every(([name, n]) => fits(measureOf(f, name as ScenarioMeasure), n));
  const month = book.result?.months ?? f.monthsIn;
  if (month < (from ?? 0) || month > (until ?? Number.POSITIVE_INFINITY)) return false;
  // A letter that waits for its answer has not been told yet.
  if (after && !(after.moment in book.told && month >= book.told[after.moment] + after.months)) return false;
  return (
    all(least, (now, wanted) => now >= wanted) &&
    all(most, (now, wanted) => now <= wanted) &&
    (chosen ?? []).every((one) => book.answers.includes(one)) &&
    !(notChosen ?? []).some((one) => book.answers.includes(one))
  );
}

/** Numbers in a text of the file: "{sent}", "{debt}". */
function fill(f: Play, text: string, ends = f.book.ends, gift = 0) {
  const { home } = f.book;
  const { start } = f.def;
  const last = start.month - 1 + Math.min(f.book.ends, ends);
  const values: Record<string, number | string> = {
    ...(f.book.poet && poem(f.book.poet)),
    ...(f.t.rules.coin && { sampleCoin: sampleCoin(f.t) }),
    ...(home && {
      homeTown: home.town,
      homeFamily: home.family,
      homePeople: home.people,
      homeKilns: home.kilns,
      gift,
    }),
    monthsLeft: Math.max(0, f.book.ends - (f.book.result?.months ?? f.monthsIn)),
    lastDay: `1 ${MONTH_NAMES[last % 12]} ${yearName(start.year + Math.floor(last / 12))}`,
  };
  // Only count what the letter names. Other towns need no search for vines or a poet's road.
  return text.replace(/\{(\w+)\}/g, (all, name) => {
    if (Object.hasOwn(values, name)) return values[name].toLocaleString('en-GB');
    return Object.hasOwn(MEASURES, name) ? measureOf(f, name).toLocaleString('en-GB') : all;
  });
}
export const FILLED = [
  ...Object.keys(MEASURES),
  'walkHome',
  'riverName',
  'cup',
  'sampleCoin',
  'monthsLeft',
  'lastDay',
  'homeTown',
  'homeFamily',
  'homePeople',
  'homeKilns',
  'gift',
];

// ---------- goals ----------
function nowOf(f: Play, { measure, chosen, of }: ScenarioGoal) {
  if (f.def.id === RETURN && chosen === 'offer/wait') return Number(f.book.goals.own === 'done');
  if (chosen) return Number(f.book.answers.includes(chosen));
  const now = measureOf(f, measure);
  const isCounted = BY_BOAT[measure];
  // One good season is enough. Until then the list shows the boats of this year, and not the better ones of last year.
  return isCounted && now < of && !f.book.result ? seasonOf(f, today(f.t).year, isCounted) : now;
}

export function scenarioGoals(t: Town): Goal[] {
  const f = factsOf(t);
  if (!f) return [];
  return f.def.goals.map((goal) => {
    const now = nowOf(f, goal);
    return {
      id: goal.id,
      main: goal.main,
      text: goal.text,
      now: goal.atMost ? now : Math.min(goal.of, now),
      of: goal.of,
      state: f.book.goals[goal.id] ?? 'open',
      ...(goal.atMost && { atMost: true }),
    };
  });
}
function updateGoals(f: Play) {
  const { book, t } = f;
  for (const goal of f.def.goals) {
    const before = book.goals[goal.id] ?? 'open';
    // Only a main goal follows the town. What was reached or lost beside it stays so.
    if (before === 'lost' || (before === 'done' && !goal.main)) continue;
    if (f.def.id === RETURN && goal.chosen === 'offer/wait' && book.answers.includes('offer/early')) {
      book.goals[goal.id] = 'lost';
      continue;
    }
    const now = nowOf(f, goal);
    const isKept = now <= goal.of;
    book.goals[goal.id] = goal.atMost ? (isKept ? 'open' : 'lost') : now >= goal.of ? 'done' : 'open';
    if (book.goals[goal.id] === 'done' && before !== 'done')
      t.news.push({ what: 'goal', id: 0, key: goal.id });
  }
}

// ---------- letters and lines ----------
/** What an answer would take from the town now, or why it cannot. */
export function whyNotAnswer(t: Town, choice: ChoiceDef): string {
  const pledge = whyNotPledge(t, choice);
  if (pledge) return pledge;
  const { coins = 0, food = 0 } = choice.does;
  if (coins < 0 && t.state.money < -coins) return PAY_LOAN.short(Math.max(0, Math.floor(t.state.money)));
  if (food < 0 && foodToGive(t) < -food * LOAD) return PAY_LOAN.food(loadsOf(foodToGive(t)));
  if (coins < 0 && food > 0) {
    const room = placesFor(t, 'grain').reduce((n, b) => n + (b.site ? 0 : roomFor(t, b, 'grain')), 0);
    if (room < food * LOAD) return PAY_LOAN.room(food);
  }
  return '';
}
const foodPlaces = (t: Town) => t.state.blds.filter(({ kind }) => kind === 'granary' || kind === 'family');
const foodToGive = (t: Town) =>
  foodPlaces(t).reduce(
    (sum, b) => sum + FOODS.reduce((all, good) => all + (good === 'bread' ? 0 : availableAt(t, b, good)), 0),
    0,
  );

function doIt(t: Town, { coins = 0, debt = 0, food = 0, families = 0, freesStreet, ends }: Does) {
  const book = bookOf(t)!;
  if (coins) {
    t.state.money += coins;
    note(t, coins > 0 ? 'rewards' : 'debt', coins);
  }
  if (debt < 0) strikeOff(t, -debt);
  else if (book.loan) book.loan.left += debt;
  if (freesStreet && book.loan) book.loan.holdsStreet = false;
  // An earlier day stays.
  if (ends !== undefined) book.ends = Math.min(book.ends, ends);
  if (food > 0) {
    if (book.id === 'the-wedding-ladder') deliverGrain(t, book, (book.grainWaiting ?? 0) + food * LOAD);
    else {
      const left = giveBack(t, 'grain', food * LOAD);
      // The neighbour sells grain. Earlier letters send gifts, which stay out of the trade figures.
      if (coins < 0) countMade(t, 'grain', food * LOAD - left);
    }
  }
  if (food < 0) sendFood(t, -food * LOAD);
  book.coming += families;
  bringFamilies(t);
}
/** Who was invited waits at the gate until there is a plot. */
function bringFamilies(t: Town) {
  const book = bookOf(t)!;
  if (!book.coming) return;
  for (const plot of emptyPlots(t).slice(0, book.coming)) {
    sendFamily(t, plot);
  }
}
/** Straight from the granaries, over what the orders keep at home. */
function sendFood(t: Town, units: number) {
  let left = units;
  for (const good of FOODS)
    for (const b of foodPlaces(t)) {
      if (good === 'bread') continue;
      const some = Math.min(left, availableAt(t, b, good));
      if (some <= 0) continue;
      b.stock[good] = (b.stock[good] ?? 0) - some;
      countUsed(t, good, some);
      countFoodSent(t, good, some);
      left -= some;
    }
}
const emptyPlots = (t: Town) =>
  t.state.blds.filter(
    (b) =>
      b.kind === 'plot' &&
      !b.live &&
      !b.site &&
      !t.state.walkers.some((w) => w.job === 'mover' && w.bld === b.id) &&
      isJoined(t, [t.map.gate], doorsOf(t, b)),
  );

// All homes eat on the same tick. Only the count has to survive a save between ticks.
const lastMiss = new WeakMap<ScenarioBook, number>();
export function missedMeal(t: Town, home: Bld) {
  const book = bookOf(t);
  if (book?.state !== 'open' || lastMiss.get(book) === t.month()) return;
  // A newcomer can still eat from the bags before the first delivery. After that first meal
  // the counter can stay negative, so its sign alone would hide a real shortage much later.
  if (home.hungry < 0 && !home.meals?.length && hasLocalGoals(scenarioOf(book.id))) return;
  lastMiss.set(book, t.month());
  book.hungryMonths++;
  delete book.readySince;
}

/** Food that a trader took over the edge of the map. */
export function countFoodSent(t: Town, good: Good, units: number) {
  const book = bookOf(t);
  if (book?.state === 'open' && book.poet && good === FIRED) book.poet.sold += units;
  if (book?.state === 'open' && FOODS.includes(good)) book.sent[good] = (book.sent[good] ?? 0) + units;
}

const countsBoats = (t: Town) => partnersOf(t.map).some((one) => t.rules.partners[one].onlyBoat);
/** Goods that a boat took over the edge of the map. The other scenarios keep their old saves. */
export function countByBoat(t: Town, good: Good, units: number) {
  const book = bookOf(t);
  if (book?.state !== 'open' || !countsBoats(t)) return;
  const { year } = today(t);
  book.byBoat ??= {};
  book.byBoat[year] ??= {};
  book.byBoat[year][good] = (book.byBoat[year][good] ?? 0) + units;
}

/** The letter that is open now. The clock waits for its answer. */
export function letterNow(t: Town) {
  const f = factsOf(t);
  const moment = f?.def.moments.find(({ id }) => id === f.book.letter);
  if (!f || !moment) return null;
  const { says, does } = letterFromHome(moment, f.book.home);
  return {
    id: moment.id,
    from: f.def.people[moment.from!],
    says: fill(f, says, does.ends, does.food),
    choices: moment.choices,
  };
}
/** From a save of an older version: a letter that makes the last day earlier, and that nobody sends any more so late in the story. It
 * goes away unread and without its effects, for that day may be over. */
export function dropLateLetter(t: Town) {
  const play = playOf(t);
  const moment = play?.def.moments.find(({ id }) => id === play.book.letter);
  if (!play || !moment || t.month() <= (moment.when.until ?? Number.POSITIVE_INFINITY)) return;
  if ([moment.does, ...moment.choices.map(({ does }) => does)].some(({ ends }) => ends !== undefined))
    play.book.letter = null;
}
/** Answers the open letter. A letter without a question is only read. */
export function answerLetter(t: Town, answer?: string): boolean {
  const f = factsOf(t);
  const moment = f?.def.moments.find(({ id }) => id === f.book.letter);
  if (!f || !moment) return false;
  const choice = moment.choices.find(({ id }) => id === answer);
  if (moment.choices.length && (!choice || whyNotAnswer(t, choice))) return false;
  f.book.letter = null;
  f.book.told[moment.id] = f.monthsIn;
  if (choice) {
    f.book.answers = f.book.answers.filter((one) => !one.startsWith(`${moment.id}/`));
    f.book.answers.push(`${moment.id}/${choice.id}`);
    doIt(t, choice.does);
    if (choice.tells)
      addNotice(t, t.state.freePlay!, 'deed', `${moment.id}-${choice.id}`, fill(f, choice.tells));
  }
  const effect = letterFromHome(moment, f.book.home).does;
  if (moment.carried && effect.food && effect.food > 0) {
    // The letter can be put away even if the last load cannot be put away yet.
    const { food, ...rest } = effect;
    deliverGrain(t, f.book, food * LOAD);
    doIt(t, rest);
  } else doIt(t, effect);
  look(t);
  return true;
}
/** Only for a copy of the town that looks ahead. A letter that wants to be read has been read. Nobody knows what the player will
 * choose in another one, so it lies there without an answer, and the clock goes on. */
export function setLetterAside(t: Town) {
  const book = t.state.freePlay?.scenario;
  const open = book?.letter;
  if (!book || !open || answerLetter(t)) return;
  book.letter = null;
  book.told[open] = factsOf(t)!.monthsIn;
}
function deliverGrain(t: Town, book: ScenarioBook, units: number) {
  const left = giveBack(t, 'grain', units);
  // The earlier books never entered gifts in their accounts. Keep their saved figures.
  if (book.id === 'the-wedding-ladder' && units > left) countMade(t, 'grain', units - left);
  if (left > 0) book.grainWaiting = left;
  else delete book.grainWaiting;
}
/** It was told, or it was answered with the first answer. */
function isOver({ book, monthsIn, def }: Play, { id, again, choices, when }: MomentDef) {
  // A damaged cart receipt can change which letter fits, never whether September was read.
  if (when.river)
    return def.moments.some((m) => m.when.river && m.when.from === when.from && m.id in book.told);
  if (!(id in book.told)) return false;
  return !again || book.answers.includes(`${id}/${choices[0]?.id}`) || monthsIn < book.told[id] + again;
}
function tellMoments(f: Play) {
  const { t, def, book } = f;
  // The book also covers repeat letters and a save made just after an answer.
  const recent = def.moments.some(({ id, from }) => from && f.monthsIn - book.told[id] < LETTER_GAP);
  for (const moment of def.moments) {
    if (moment.from && (recent || book.letter)) continue;
    if (isOver(f, moment) || !isTrue(f, moment.when)) continue;
    if (moment.from) {
      book.letter = moment.id;
      t.news.push({ what: 'letter', id: 0, key: moment.id });
      continue;
    }
    book.told[moment.id] = f.monthsIn;
    addNotice(t, t.state.freePlay!, 'important', moment.id, fill(f, moment.says));
    doIt(t, moment.does);
  }
}

// ---------- the guide ----------
function keepsGoals(f: Play) {
  return f.def.goals.every(
    (goal) =>
      !goal.main ||
      (goal.atMost
        ? f.book.goals[goal.id] !== 'lost' && nowOf(f, goal) <= goal.of
        : nowOf(f, goal) >= goal.of),
  );
}

/** Full quiet months still to go. No offer when a bill is due or the last day will come first. */
function monthsToEarlyCount(f: Play): number | undefined {
  const { book, def, t } = f;
  if (
    !def.earlyCount ||
    book.readySince === undefined ||
    book.state !== 'open' ||
    book.letter ||
    t.state.freePlay?.ruined ||
    !keepsGoals(f)
  )
    return;
  const readyAt = book.readySince + def.earlyCount * MONTH;
  if (readyAt >= book.ends * MONTH) return;
  // Selling the beam commits the town to buying its replacement.
  if (
    def.moments.some(
      ({ id, does, when }) =>
        (does.coins ?? 0) < 0 &&
        !(id in book.told) &&
        when.chosen?.every((answer) => book.answers.includes(answer)),
    )
  )
    return;
  return Math.max(0, Math.ceil((readyAt - t.state.tick) / MONTH));
}

export function scenarioGuide(t: Town): GuideStep | null {
  const f = factsOf(t);
  if (f?.book.state !== 'open') return null;
  if ((f.def.id === RETURN || f.book.poet || f.def.id === KNOT.id || f.def.id === SUPPER.id) && f.book.letter)
    return null;
  if (canCountStreet(f)) {
    const words = f.book.answers.includes('offer/wait') ? WALK_GUIDE.ready : WALK_GUIDE.late;
    return { id: 'ready', say: fill(f, words.say), task: words.task, counts: true, done: false };
  }
  const left = monthsToEarlyCount(f);
  if (left === 0)
    return {
      id: 'scenario-ready',
      say: fill(f, EARLY_COUNT.ready),
      task: EARLY_COUNT.task,
      done: false,
      counts: true,
    };
  if (f.def.id === KNOT.id && f.people && left === undefined) {
    const advice = knotGuide(f);
    if (advice) return advice;
  }
  const wedding = f.def.id === 'the-wedding-ladder';
  const holdingSupper = f.def.id === SUPPER.id && (left !== undefined || keepsGoals(f));
  const at = f.def.guide.findIndex(({ until, tool }) => {
    // After spring the harvest forecast takes over, even if a press has since gone.
    if (wedding && missedFirstSpring(f.monthsIn, tool)) return false;
    // Beer that has reached the table needs neither another shop nor another kettle.
    if (holdingSupper && until.least) return false;
    // A guide step that lasts until the count follows it into the next year.
    if (f.def.after && until.from === f.def.months) return f.monthsIn < f.book.ends;
    return !isTrue(f, until);
  });
  const step = f.def.guide[at];
  if (!step) return null;
  if (wedding) {
    const advice = weddingPlanting(t, f.def) ?? weddingTrade(t, step.tool);
    if (advice) return advice;
  }
  if (f.def.id === SUPPER.id && !holdingSupper) {
    const advice = supperAdvice(f, step.tool);
    if (advice) return advice;
  }
  if (f.def.id === 'her-line') {
    const advice = waterAdvice(t, f.def, step);
    if (advice) return { ...advice, say: fill(f, advice.say), done: false };
  }
  if (f.def.id === RETURN && step.tool === 'fountain') {
    const target = f.def.goals.find((goal) => goal.main && goal.measure === 'shortWalks');
    const advice = target && walkAdvice(t, f.homes, target.of, f.book);
    if (advice) return { id: 'walk', ...advice, say: fill(f, advice.say), done: false };
  }
  const place = step.place && t.map.places[step.place];
  // A new street needs time to fill. Count sites too, or the guide keeps asking for four more plots.
  let say = step.say;
  let waiting: string | undefined;
  if (step.tool === 'plot') {
    const plots = t.listOf('plot', ['plot']);
    const { settledHomes, plainPeople, lampHomes } = step.until.least ?? {};
    if (settledHomes && plots.length >= settledHomes) waiting = SETTLE_PLOTS(settledHomes);
    if (lampHomes && plots.filter((p) => lampWindow(t, p) !== 'bare').length >= lampHomes) {
      waiting = SETTLE_PLOTS(lampHomes);
      say = WEDDING_SETTLING;
    }
    if (plainPeople) {
      const room = plots.reduce((sum, h) => sum + Math.max(MAX_FLOORS[1], h.floors), 0);
      if (room * PEOPLE_PER_FLOOR >= plainPeople) waiting = PLAIN_PLOTS;
    }
  }
  if (f.def.id === RETURN && step.until.from === f.def.months) {
    const { ends, quietSince } = f.book;
    if (ends <= SPRING_VISIT + QUIET_MONTHS) say = WALK_GUIDE.june;
    else if (quietSince !== undefined)
      say = WALK_GUIDE.quiet(Math.floor((t.state.tick - quietSince) / MONTH), QUIET_MONTHS);
  }
  const advice: GuideStep = {
    id: `scenario-${at}`,
    say:
      left && f.def.earlyCount ? EARLY_COUNT.hold(f.def.earlyCount - left, f.def.earlyCount) : fill(f, say),
    task: waiting ?? fill(f, step.task),
    done: false,
    ...(step.tool && !waiting && { tool: step.tool }),
    ...(place !== undefined && { place }),
  };
  return f.book.poet ? poetGuide(f, advice, step.until.least) : advice;
}

// ---------- the end ----------
export interface ScenarioReport {
  id: string;
  isWon: boolean;
  title: string;
  say: string;
  /** What this player did. Empty when it was lost. */
  you: string;
  thanks: { who: string; line: string };
  goals: Goal[];
}
/** Null while it goes on. */
export function scenarioReport(t: Town): ScenarioReport | null {
  const f = factsOf(t);
  return f && f.book.state !== 'open' ? reportOf(f) : null;
}

/** The notice on the day of a missed count. A script can stop here too, before another year begins. */
export function missedScenarioCount(t: Town): ScenarioReport | null {
  if (t.state.tick % MONTH !== 0) return null;
  const f = factsOf(t);
  if (
    !f?.def.after ||
    f.book.state !== 'open' ||
    f.book.ends <= f.def.months ||
    f.monthsIn !== f.book.ends - 12
  )
    return null;
  const report = reportOf(f);
  return f.def.id === 'the-mark' ? { ...report, say: markCount(report.say) } : report;
}

function reportOf(f: Play): ScenarioReport {
  const { won, lost } = f.def;
  const isWon = f.book.state === 'won';
  return {
    id: f.def.id,
    isWon,
    title: isWon ? won.title : lost.title,
    say: fill(f, isWon ? won.say : lost.say),
    you: isWon ? (won.you.find(({ when }) => isTrue(f, when))?.say ?? '') : '',
    thanks: won.thanks,
    goals: scenarioGoals(f.t),
  };
}
/** Recheck the street itself. A player can remove a fountain while the clock stands still. */
function canCountStreet(f: Play) {
  const { book, def, t } = f;
  return (
    def.id === RETURN &&
    book.state === 'open' &&
    !book.letter &&
    !t.state.freePlay!.ruined &&
    book.quietSince !== undefined &&
    t.state.tick - book.quietSince >= QUIET_MONTHS * MONTH &&
    def.goals.every((goal) => !goal.main || nowOf(f, goal) >= goal.of)
  );
}

export function countScenarioNow(t: Town): boolean {
  const f = factsOf(t);
  if (!f || (!canCountStreet(f) && monthsToEarlyCount(f) !== 0)) return false;
  updateGoals(f);
  endIf(f, true);
  return true;
}

function endIf(f: Play, asked = false) {
  const { book, def } = f;
  const main = def.goals.filter((goal) => goal.main);
  // A local count closes the whole agreement. The street still has to wait for its December lamp.
  const isLast = f.monthsIn >= book.ends || (asked && !!def.earlyCount);
  const failed = main.some(({ id }) => book.goals[id] === 'lost');
  const isWon =
    !failed &&
    (asked || isLast || !def.countsLast) &&
    main.every(({ id, atMost }) => book.goals[id] === 'done' || (atMost && isLast));
  const isLost = failed || (isLast && !isWon);
  if (def.after && isLast && !isWon && !failed) {
    // A missed November costs one year. Keep the season, answers and homes just as they are.
    book.ends += 12;
    addNotice(f.t, f.t.state.freePlay!, 'important', `count-${f.year}`, reportOf(f).say);
    return;
  }
  // What had to be kept until the end was kept.
  if (isWon || isLast)
    for (const { id, atMost } of def.goals) if (atMost && book.goals[id] !== 'lost') book.goals[id] = 'done';
  if (!isWon && !isLost) return;
  if (def.id === RETURN) {
    delete book.quietSince;
    book.goals.own = isLast && book.answers.includes('offer/wait') ? 'done' : 'lost';
  }
  book.state = isWon ? 'won' : 'lost';
  delete book.readySince;
  book.letter = null;
  book.result = { months: f.monthsIn, ...numbersOf(f, resultMeasures(f)) };
  f.t.news.push({ what: 'end', id: 0, key: `scenario-${def.id}` });
}

// ---------- time ----------
function look(t: Town) {
  const f = factsOf(t);
  if (f?.book.state !== 'open') return;
  updateGoals(f);
  if (f.def.earlyCount) {
    if (keepsGoals(f)) f.book.readySince ??= t.state.tick;
    else delete f.book.readySince;
  }
  if (f.def.id === RETURN && f.monthsIn >= SPRING_VISIT) {
    if (f.def.goals.every((goal) => !goal.main || f.book.goals[goal.id] === 'done'))
      f.book.quietSince ??= t.state.tick;
    else delete f.book.quietSince;
  }
  endIf(f);
}
/** One look at the town, as often as the sign writer looks. */
export function stepScenario(t: Town) {
  const f = factsOf(t);
  if (f?.book.river) receiveRiverCart(t, f.book.river);
  if (f?.book.grainWaiting) deliverGrain(t, f.book, f.book.grainWaiting);
  if (f?.book.state !== 'open') return;
  if (t.rules.flood) moveBeds(t);
  look(t);
  bringFamilies(t);
  if (f.book.state === 'open') tellMoments(f);
}

/** Is this book, from a save, whole? */
export function isBookWhole(now: ScenarioBook): boolean {
  if (typeof now?.id !== 'string' || !hasScenario(now.id)) return false;
  const def = scenarioOf(now.id);
  const isNumber = (n: unknown) => Number.isFinite(n);
  const areNumbers = (list: unknown) =>
    !!list && typeof list === 'object' && Object.values(list).every(isNumber);
  const answers = def.moments.flatMap(({ id, choices }) => choices.map((choice) => `${id}/${choice.id}`));
  return (
    ['open', 'won', 'lost'].includes(now.state) &&
    (now.reported === undefined || (now.reported === true && now.state === 'won')) &&
    [now.ends, now.hungryMonths, now.coming].every(isNumber) &&
    areNumbers(now.told) &&
    areNumbers(now.sent) &&
    Object.values(now.goals).every((state) => ['open', 'done', 'lost'].includes(state)) &&
    Array.isArray(now.answers) &&
    now.answers.every((one) => answers.includes(one)) &&
    (now.letter === null || def.moments.some(({ id, from }) => id === now.letter && from)) &&
    (def.loan
      ? isNumber(now.loan?.left) &&
        typeof now.loan?.holdsStreet === 'boolean' &&
        (!now.loan.holdsStreet || !!def.loan.street)
      : now.loan === null) &&
    (now.state === 'open' ? now.result === null : areNumbers(now.result))
  );
}
