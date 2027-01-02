// A scenario: the rules of free play, and beside them goals with a last day, a loan, and letters that want an answer. The
// file of the scenario says what happens and when. This is the only place that looks if it is true, and that does it.

import type { CountName } from '../data/counts';
import { OPENING_FLOORS, POET } from '../data/episodes/five';
import { QUIET_MONTHS, RETURN, SPRING_VISIT } from '../data/episodes/four';
import type { God } from '../data/gods';
import { ALL_GOODS, FIRED, GOODS, LOAD } from '../data/goods';
import { isGreat } from '../data/greatWorks';
import { BEST_QUALITY, MAX_FLOORS, PEOPLE_PER_FLOOR } from '../data/homes';
import { FISHING } from '../data/land';
import { goodsWith, MODES, type ModeRules } from '../data/modes';
import { hasSaga, sagaCalled } from '../data/sagas';
import type { Cases } from '../data/sagas/form';
import { measureInText } from '../data/sagas/names';
import {
  hasLocalGoals,
  hasScenario,
  LETTER_GAP,
  scenarioFields,
  scenarioHas,
  scenarioOf,
} from '../data/scenarios';
import type {
  AsideMeasure,
  BookMeasure,
  ChoiceDef,
  Does,
  GuideDef,
  HomeMeasure,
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
import { ageName } from '../data/text/format';
import { poem } from '../data/text/poet';
import { buildingCalled, SAGA_WORDS } from '../data/text/sagas';
import { EARLY_COUNT, markCount, PAY_LOAN, SETTLE_PLOTS } from '../data/text/scenario';
import { WALK_GUIDE } from '../data/text/shortWalk';
import { WEDDING_SETTLING } from '../data/text/vines';
import { BEER_PARTNERS, PARTNER_DEFS, partnersOf } from '../data/trade';
import { MONTH } from '../data/year';
import {
  asideNow,
  asideParts,
  asideRows,
  boatLeaves,
  bringGoods,
  hasRoomForAll,
  takeGoods,
  unitsToGive,
  whyNotAside,
} from './aside';
import { SUPPER_MEASURES } from './beerTables';
import { today } from './calendar';
import { BAG_MEASURES, knotGuide, sampleCoin, whyNotPledge } from './coinBags';
import { note } from './coins';
import { countNow } from './counts';
import { countMade, countUsed, foodUnits } from './goods';
import { doorsOf, isJoined, pathBetween, tileAt } from './ground';
import { homesOf } from './hawkers';
import { moveBeds, WATER_MEASURES, waterAdvice } from './highWater';
import { letterFromHome } from './homeCount';
import { countPeople, emptyHome } from './homes';
import { sellsFood } from './market';
import { FOODS } from './meals';
import { SCENE_MEASURES } from './measures';
import { breadGuide, creditorGuide } from './oldStories';
import { sentHome, stepRaft } from './otherTown';
import { send, sendFamily } from './people';
import { giveBack, placesFor } from './places';
import { POET_MEASURES, poetGuide } from './poet';
import { receiveRiverCart } from './riverYard';
import {
  feastNote,
  feastOn,
  feastSays,
  isOffered,
  missingAboard,
  raftSays,
  saleSays,
  wantedFeast,
  wantsQuay,
} from './sagaAdvice';
import { boatsOf } from './ships';
import { shortWalks, walkAdvice } from './shortWalk';
import { type SlowLook, whyFewPeople } from './slowHomes';
import { stageLook } from './stageGuide';
import { feastAhead, monthsToBuild } from './stillTime';
import { availableAt, roomFor } from './stores';
import { isCutOff } from './story/advice';
import { kindsOf, type Scene, sceneOf, settledHome } from './story/facts';
import { addNotice } from './story/wall';
import { supperAdvice } from './supperGuide';
import type { Town } from './town';
import type { Bld, Goal, Good, GuideStep, Kind, Partner, ScenarioBook } from './types';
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

/** The book of a scenario, or that of the present episode of a saga: the same letters, goals and dates. */
export const bookOf = (t: Town): ScenarioBook | undefined =>
  t.state.freePlay?.scenario ?? t.state.freePlay?.saga?.book;
/** The month since the start of the town from which the months of this book count. */
export const beganIn = (t: Town) => (t.state.freePlay?.scenario ? 0 : (t.state.freePlay?.saga?.began ?? 0));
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
    secondCart: false,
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
  const scene = sceneOf(t, beganIn(t));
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
      if (!Object.hasOwn(f.book.told, moment.id)) continue;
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
const MEASURES: Record<
  Exclude<ScenarioMeasure, CountName | AsideMeasure | HomeMeasure>,
  (f: Play) => number
> = {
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

const measureOf = (f: Play, name: ScenarioMeasure): number => {
  const then = f.book.result?.[name];
  if (then !== undefined) return then;
  // In the town of a saga the bar and the goal say the same number, also when somebody sleeps in a tent.
  if (name === 'people' && f.def.episode) return countPeople(f.t);
  if (Object.hasOwn(MEASURES, name)) return MEASURES[name as keyof typeof MEASURES](f);
  const [what, good] = name.split(':');
  if (what === 'aside') return asideNow(f.book, good as Good | 'food' | 'all');
  return what === 'home'
    ? sentHome(f.book, good as Good | 'all')
    : countNow(f.t, name as CountName, beganIn(f.t));
};
const numbersOf = (f: Play, measures: Partial<typeof MEASURES>) =>
  Object.fromEntries(Object.keys(measures).map((name) => [name, measureOf(f, name as ScenarioMeasure)]));

/** Given in this episode, or in an earlier one that the saga remembers. */
const hasAnswer = (t: Town, one: string) =>
  !!bookOf(t)?.answers.includes(one) || !!t.state.freePlay?.saga?.answers.includes(one);
function isTrue(
  f: Play,
  { river, from, until, least, most, after, chosen, notChosen, goalDone, goalLost }: When,
): boolean {
  const { book } = f;
  if (goalDone && book.goals[goalDone] !== 'done') return false;
  if (goalLost && book.goals[goalLost] !== 'lost') return false;
  if (river && (book.river?.gate ?? 'unknown') !== river) return false;
  const all = (list: When['least'], fits: (now: number, wanted: number) => boolean) =>
    Object.entries(list ?? {}).every(([name, n]) => fits(measureOf(f, name as ScenarioMeasure), n!));
  const month = book.result?.months ?? f.monthsIn;
  if (month < (from ?? 0) || month > (until ?? Number.POSITIVE_INFINITY)) return false;
  // A letter that waits for its answer has not been told yet.
  if (after && !(Object.hasOwn(book.told, after.moment) && month >= book.told[after.moment] + after.months))
    return false;
  return (
    all(least, (now, wanted) => now >= wanted) &&
    all(most, (now, wanted) => now <= wanted) &&
    (chosen ?? []).every((one) => hasAnswer(f.t, one)) &&
    !(notChosen ?? []).some((one) => hasAnswer(f.t, one))
  );
}

/** An episode that begins a year late says so in its texts too: "March 8 CE" becomes "March 9 CE". */
export const yearsLater = (text: string, years: number) =>
  years ? text.replace(/\b(\d+) CE\b/g, (_, year) => `${Number(year) + years} CE`) : text;
/** Numbers in a text of the file: "{sent}", "{debt}". */
function fill(f: Play, text: string, ends = f.book.ends, gift = 0, more = 0) {
  const { home } = f.book;
  const { start } = f.def;
  const late = f.t.state.freePlay?.saga?.late ?? 0;
  const last = start.month - 1 + Math.min(f.book.ends, ends) + more;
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
    lastDay: `1 ${MONTH_NAMES[last % 12]} ${yearName(start.year + late + Math.floor(last / 12))}`,
  };
  // Only count what the letter names. Other towns need no search for vines or a poet's road.
  return yearsLater(text, late).replace(/\{(\w+)\}/g, (all, name) => {
    if (Object.hasOwn(values, name)) return values[name].toLocaleString('en-GB');
    // "{marcusAge}": he is a year older in every spring.
    const born = f.def.people[name.replace(/Age$/, '')]?.born;
    if (born !== undefined) return ageName(today(f.t).shown - born);
    // Nine loads of grain are not six of food, two of pottery and one of wood. The goal counts the same way.
    const cargo = name === 'aside' && goalsNow(f).find((goal) => goal.measure.startsWith('aside:'));
    if (cargo) return nowOf(f, cargo).toLocaleString('en-GB');
    const measure = Object.hasOwn(MEASURES, name) ? name : f.def.episode && measureInText(name);
    return measure ? measureOf(f, measure).toLocaleString('en-GB') : all;
  });
}
const caseOf = (f: Play, text: string, cases?: Cases) =>
  cases?.find(({ when }) => isTrue(f, when))?.say ?? text;
const inCase = (f: Play, text: string, cases?: Cases) => fill(f, caseOf(f, text, cases));
/** What the loss of this episode leaves behind, by what really stands there. */
export function scarText(t: Town): string {
  const f = factsOf(t);
  const scar = f?.def.episode?.scar;
  return f && scar ? inCase(f, scar.says, scar.cases) : '';
}
/** The opening cards of this town, with the numbers and the days that are true in it. */
export function cardsNow(t: Town): string[] | undefined {
  const f = factsOf(t);
  if (!f) return undefined;
  const { episode, cards } = f.def;
  return episode ? cards.map((card, i) => inCase(f, card, episode.cards[i])) : cards;
}
/** "1 March 9 CE": the day on which the sign writer counts, also when he gave a year more. */
export function countDay(t: Town, later = 0): string {
  const f = factsOf(t);
  return f ? fill(f, '{lastDay}', f.book.ends, 0, 12 * later) : '';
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

/** Numbers in the texts of an episode that nobody can fill in. They would stay there as they are written. */
export const unknownInTexts = (def: ScenarioDef) => [
  ...new Set(
    [...JSON.stringify(def).matchAll(/\{(\w+)\}/g)]
      .map(([, name]) => name)
      .filter((name) => def.people[name.replace(/Age$/, '')]?.born === undefined)
      .filter((name) => !FILLED.includes(name) && !measureInText(name)),
  ),
];

// ---------- goals ----------
function nowOf(f: Play, { id, measure, chosen, anyOf, of, months, parts, or }: ScenarioGoal) {
  if (or && isTrue(f, or)) return months ?? of;
  if (f.def.id === RETURN && chosen === 'offer/wait') return Number(f.book.goals.own === 'done');
  if (anyOf) return Number(anyOf.some((one) => hasAnswer(f.t, one)));
  if (chosen) return Number(hasAnswer(f.t, chosen));
  // So many good months. How it stands today is another question: see heldOf().
  if (months) return f.book.held?.[id] ?? 0;
  if (parts) return parts.reduce((sum, part) => sum + Math.min(part.of, measureOf(f, part.measure)), 0);
  const now = measureOf(f, measure);
  const isCounted = BY_BOAT[measure];
  // One good season is enough. Until then the list shows the boats of this year, and not the better ones of last year.
  return isCounted && now < of && !f.book.result ? seasonOf(f, today(f.t).year, isCounted) : now;
}

export function scenarioGoals(t: Town): Goal[] {
  const f = factsOf(t);
  if (!f) return [];
  return goalsNow(f).map((goal) => {
    const now = nowOf(f, goal);
    if (goal.months) return heldGoal(f, goal);
    // What was done once shows its whole number, also when the town has less of it today.
    if (goal.once && f.book.goals[goal.id] === 'done')
      return {
        id: goal.id,
        main: goal.main,
        text: goal.text,
        now: goal.of,
        of: goal.of,
        state: 'done' as const,
      };
    return {
      id: goal.id,
      main: goal.main,
      text: goal.text,
      now: goal.atMost ? now : Math.min(goal.of, now),
      of: goal.of,
      state: f.book.goals[goal.id] ?? 'open',
      ...(goal.atMost && { atMost: true }),
      ...(isGone(f, goal) && { gone: true as const }),
      ...noteOf(f, goal),
    };
  });
}
/** "1 November 14 CE": the first day of this month of the episode. */
const dayIn = (f: Play, month: number) => fill(f, '{lastDay}', month);
function noteOf(f: Play, goal: ScenarioGoal): { note?: string } {
  if (!f.def.episode || f.book.state !== 'open' || isGone(f, goal)) return {};
  const [what, which] = goal.measure.split(':');
  const missing = what === 'aside' && missingAboard(f.t);
  const note =
    what === 'feast'
      ? feastNote(f.t, which as God)
      : missing && SAGA_WORDS.missing(missing, goal.or?.goalDone === 'light' ? SAGA_WORDS.orLight : '');
  const day = goal.before === undefined || isPast(f, goal) ? '' : dayIn(f, goal.before);
  return { ...(note && { note }), ...(day && { day }) };
}
const heldGoal = (f: Play, { id, main, text, measure, of, months }: ScenarioGoal): Goal => ({
  id,
  main,
  text,
  now: f.book.held?.[id] ?? 0,
  of: months!,
  state: f.book.goals[id] ?? 'open',
  held: { now: measureOf(f, measure), of },
});
// ---------- the turn ----------
/** The turn took it away, and nobody had reached it. */
const isGone = ({ book, def }: Play, { id }: ScenarioGoal) =>
  !!book.turned && !!def.episode?.turn?.gone.includes(id) && book.goals[id] !== 'done';
/** After the turn it counts no more, and who had reached it keeps the tick. */
const wasTurned = ({ book, def }: Play, { id }: ScenarioGoal) =>
  !!book.turned && !!def.episode?.turn?.gone.includes(id);
/** A goal wanted the stages of this work, and the turn took it away before they stood. Who builds on hears that first. */
export function isGoalGone(t: Town, { kind, work }: Bld): boolean {
  const f = factsOf(t);
  if (!f?.book.turned || f.book.state !== 'open') return false;
  return f.def.goals.some(
    (goal) => wasTurned(f, goal) && goal.measure === `stages:${kind}` && (work?.done ?? 0) < goal.of,
  );
}
/** The list shows the old goal with a line through it for so long. */
const GONE_SHOWS = 1;
/** The goals of this day: after the turn one is gone and another one is there. */
function goalsNow(f: Play): ScenarioGoal[] {
  const { turned } = f.book;
  const turn = f.def.episode?.turn;
  if (!turned || !turn) return f.def.goals;
  const isShown = (goal: ScenarioGoal) => !isGone(f, goal) || f.monthsIn - turned.month < GONE_SHOWS;
  const fresh = turn.new.map((goal) =>
    goal.easier && turned.easier.includes(goal.id)
      ? { ...goal, parts: undefined, ...goal.easier, when: undefined }
      : goal,
  );
  return [...f.def.goals.filter(isShown), ...fresh];
}
function turnNow(f: Play) {
  const turn = f.def.episode?.turn;
  if (!turn || f.book.turned || !isTrue(f, turn.when)) return;
  // Who had reached the old goal keeps it. Look once more before it goes.
  updateGoals(f);
  const easier = turn.new.filter((goal) => goal.easier && isTrue(f, goal.easier.when)).map(({ id }) => id);
  const isReached = turn.gone.every((id) => f.book.goals[id] === 'done');
  f.book.turned = { month: f.monthsIn, easier };
  addNotice(
    f.t,
    f.t.state.freePlay!,
    'important',
    `turned-${f.book.id}`,
    isReached ? SAGA_WORDS.turnedDone : SAGA_WORDS.turned,
  );
  f.t.revision++;
}
/** On the first look of each month. */
function countHeld(f: Play) {
  const { book, t } = f;
  if (t.state.tick % MONTH !== 1) return;
  for (const { id, months, measure, of } of goalsNow(f)) {
    if (!months || book.goals[id] === 'done' || measureOf(f, measure) < of) continue;
    book.held ??= {};
    book.held[id] = Math.min(months, (book.held[id] ?? 0) + 1);
  }
}
/** The last day of this goal has come. */
const isPast = (f: Play, { before }: ScenarioGoal) => before !== undefined && f.monthsIn >= before;
/** Can the player still do something for it? */
export function isSettled(t: Town, goal: ScenarioGoal): boolean {
  const f = factsOf(t);
  if (!f) return false;
  return (
    (!!goal.or && isTrue(f, goal.or)) || (isPast(f, goal) && (f.book.goals[goal.id] ?? 'open') !== 'open')
  );
}
function updateGoals(f: Play) {
  const { book, t } = f;
  for (const goal of goalsNow(f)) {
    if (wasTurned(f, goal)) continue;
    const before = book.goals[goal.id] ?? 'open';
    // Only a main goal follows the town. What was reached or lost beside it stays so.
    // Goods on board can come back as long as the boat is here.
    const mayReturn = goal.measure.startsWith('aside:');
    if (before === 'lost' || (before === 'done' && !mayReturn && (!goal.main || goal.once || goal.months)))
      continue;
    // Its day is over. What was true on that morning stays true.
    if (before === 'done' && isPast(f, goal)) continue;
    if (isPast(f, goal) && nowOf(f, goal) < (goal.months ?? goal.of)) {
      book.goals[goal.id] = 'lost';
      continue;
    }
    if (f.def.id === RETURN && goal.chosen === 'offer/wait' && book.answers.includes('offer/early')) {
      book.goals[goal.id] = 'lost';
      continue;
    }
    // His letter was answered in another way, and nobody asks twice.
    const ways = goal.anyOf ?? (goal.chosen ? [goal.chosen] : []);
    if (
      f.def.episode &&
      !goal.main &&
      ways.length &&
      ways.every((one) => Object.hasOwn(book.told, one.split('/')[0]) && !hasAnswer(t, one))
    ) {
      book.goals[goal.id] = 'lost';
      continue;
    }
    const now = nowOf(f, goal);
    const isKept = now <= goal.of;
    const wanted = goal.months ?? goal.of;
    book.goals[goal.id] = goal.atMost ? (isKept ? 'open' : 'lost') : now >= wanted ? 'done' : 'open';
    if (book.goals[goal.id] === 'done' && before !== 'done')
      t.news.push({ what: 'goal', id: 0, key: goal.id });
  }
}

// ---------- letters and lines ----------
/** What an answer would take from the town now, or why it cannot. */
export function whyNotAnswer(t: Town, choice: ChoiceDef): string {
  const pledge = whyNotPledge(t, choice);
  if (pledge) return pledge;
  const { coins = 0, food = 0, families = 0, goods = {} } = choice.does;
  if (families < 0 && livingHomes(t).length <= -families) return SAGA_WORDS.fewHomes(livingHomes(t).length);
  if (coins < 0 && t.state.money < -coins)
    return t.state.money < 0
      ? SAGA_WORDS.owes(Math.ceil(-t.state.money))
      : PAY_LOAN.short(Math.floor(t.state.money));
  if (food < 0 && foodToGive(t) < -food * LOAD) return PAY_LOAN.food(loadsOf(foodToGive(t)));
  if (coins < 0 && food > 0 && !t.state.freePlay?.saga) {
    const room = placesFor(t, 'grain').reduce((n, b) => n + (b.site ? 0 : roomFor(t, b, 'grain')), 0);
    if (room < food * LOAD) return PAY_LOAN.room(food);
  }
  // In a saga he pays only for what he can put away. A gift may wait at the gate.
  const pays = coins < 0 || food < 0 || Object.values(goods).some((loads) => loads < 0);
  const brings = { ...goods, grain: (goods.grain ?? 0) + Math.max(0, food) };
  if (t.state.freePlay?.saga && pays && !hasRoomForAll(t, brings)) return SAGA_WORDS.noRoomFor;
  for (const [good, loads] of Object.entries(goods) as [Good, number][])
    if (loads < 0 && unitsToGive(t, good) < -loads * LOAD) return SAGA_WORDS.short(good, -loads);
  return '';
}
const foodPlaces = (t: Town) => t.state.blds.filter(({ kind }) => kind === 'granary' || kind === 'family');
const foodToGive = (t: Town) =>
  foodPlaces(t).reduce(
    (sum, b) => sum + FOODS.reduce((all, good) => all + (good === 'bread' ? 0 : availableAt(t, b, good)), 0),
    0,
  );

function doIt(
  t: Town,
  { coins = 0, debt = 0, food = 0, families = 0, freesStreet, ends, goods, boat }: Does,
) {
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
    if (t.state.freePlay?.saga) bringGoods(t, 'grain', food);
    else if (book.id === 'the-wedding-ladder') deliverGrain(t, book, (book.grainWaiting ?? 0) + food * LOAD);
    else {
      const left = giveBack(t, 'grain', food * LOAD);
      // The neighbour sells grain. Earlier letters send gifts, which stay out of the trade figures.
      if (coins < 0) countMade(t, 'grain', food * LOAD - left);
    }
  }
  if (food < 0) sendFood(t, -food * LOAD);
  for (const [good, loads] of Object.entries(goods ?? {}) as [Good, number][])
    if (loads > 0) bringGoods(t, good, loads);
    else takeGoods(t, good, -loads);
  const free = t.state.freePlay!;
  if (boat) free.boats = (free.boats ?? 0) + boat;
  giveBoats(t);
  if (families < 0) sendAway(t, -families);
  else book.coming += families;
  bringFamilies(t);
}
/** A boat lies at a landing that has room for one more, and waits until there is one. */
export function giveBoats(t: Town) {
  const free = t.state.freePlay!;
  while (free.boats) {
    const landing = t.listOf('landing', ['landing']).find((b) => !b.site && boatsOf(t, b) <= FISHING.boats);
    if (!landing) return;
    free.ships = [
      ...(free.ships ?? []),
      { id: t.state.next++, kind: 'boat', since: t.month(), home: landing.id },
    ];
    free.boats--;
    t.revision++;
  }
  delete free.boats;
}
/** So many families go with somebody: those of the smallest homes. Their doors are closed until others come. */
/** The smallest homes, whatever their quality: so the fewest people go. */
const whoGoes = (t: Town, families: number) =>
  livingHomes(t)
    .sort((a, b) => a.floors - b.floors || a.q - b.q || b.id - a.id)
    .slice(0, families);
const livingHomes = (t: Town) => t.state.blds.filter((b) => b.kind === 'plot' && b.live);
export const peopleWhoGo = (t: Town, families: number) =>
  whoGoes(t, families).reduce((sum, { floors }) => sum + floors, 0) * PEOPLE_PER_FLOOR;
function sendAway(t: Town, families: number) {
  const saga = t.state.freePlay!.saga!;
  saga.went = (saga.went ?? 0) + whoGoes(t, families).length;
  for (const home of whoGoes(t, families)) {
    const way = pathBetween(t, doorsOf(t, home), [t.map.gate]);
    if (way) send(t, 'mover', home.id, way, { leaves: true });
    emptyHome(home);
  }
  t.rebuild();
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
  // With full granaries nobody would think of it. The first time he says so, and why, and he warns before the goal is gone.
  const goal = scenarioOf(book.id).goals.find((one) => one.atMost && one.measure === 'hungryMonths');
  const isLast = book.hungryMonths === goal?.of;
  const isOver = !!goal && book.hungryMonths === goal.of + 1;
  if (t.state.freePlay?.saga && (book.hungryMonths === 1 || isLast || isOver)) {
    const { far, empty, last, gone } = SAGA_WORDS.hungry;
    const isPassed = t.state.blds.some((b) => sellsFood(b) && homesOf(t, b).includes(home));
    const at = tileAt(t, home.x, home.y);
    const says = [isPassed ? empty : far, isLast && last, isOver && gone].filter(Boolean).join(' ');
    addNotice(t, t.state.freePlay, 'important', `hungry-${book.id}-${book.hungryMonths}`, says, at);
  }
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
  if (book?.state !== 'open' || t.state.freePlay?.saga || !countsBoats(t)) return;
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
    says: fill(f, caseOf(f, says, moment.cases), does.ends, does.food),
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
  if (moment.remember) f.book.answers.push(moment.remember);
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
  const book = bookOf(t);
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
    return def.moments.some(
      (m) => m.when.river && m.when.from === when.from && Object.hasOwn(book.told, m.id),
    );
  if (!Object.hasOwn(book.told, id)) return false;
  return !again || book.answers.includes(`${id}/${choices[0]?.id}`) || monthsIn < book.told[id] + again;
}
const episodeNumber = (id: string) => (hasScenario(id) ? scenarioOf(id).episode?.number : undefined);
/** What happened in history does not wait for a saga that is late. If its day is over before the episode begins, it is told as old news. */
function historyOf(f: Play, { when, says, oldNews, yearOf }: MomentDef) {
  const saga = f.t.state.freePlay?.saga;
  // A bill keeps the year in which it was promised: as late as that episode began, and not as late as this one.
  const then = saga?.done.find(({ episode }) => yearOf !== undefined && episodeNumber(episode) === yearOf);
  const from = (when.from ?? 0) - 12 * ((saga?.late ?? 0) - (then?.late ?? 0));
  return from < 0 ? { when: { ...when, from: 1 }, says: oldNews! } : { when: { ...when, from }, says };
}
/** In a saga a letter with a last day goes before all others. */
const hasLastDay = ({ from, when }: MomentDef) => Number(!!from && when.until !== undefined);
const inTurn = ({ episode, moments }: ScenarioDef) =>
  episode ? [...moments].sort((a, b) => hasLastDay(b) - hasLastDay(a)) : moments;
/** It would be too late after the months of rest between two letters. */
const isUrgent = ({ def, monthsIn }: Play, { when }: MomentDef) =>
  !!def.episode && when.until !== undefined && when.until - monthsIn < LETTER_GAP;
function tellMoments(f: Play) {
  const { t, def, book } = f;
  // The book also covers repeat letters and a save made just after an answer.
  const recent = def.moments.some(({ id, from }) => from && f.monthsIn - book.told[id] < LETTER_GAP);
  for (const moment of inTurn(def)) {
    if (moment.from && (book.letter || (recent && !isUrgent(f, moment)))) continue;
    const old = moment.oldNews ? historyOf(f, moment) : undefined;
    if (isOver(f, moment) || !isTrue(f, old?.when ?? moment.when)) continue;
    if (moment.from) {
      book.letter = moment.id;
      t.news.push({ what: 'letter', id: 0, key: moment.id });
      continue;
    }
    book.told[moment.id] = f.monthsIn;
    if (moment.remember) book.answers.push(moment.remember);
    addNotice(
      t,
      t.state.freePlay!,
      'important',
      moment.id,
      old?.says ?? inCase(f, moment.says, moment.cases),
    );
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
        !Object.hasOwn(book.told, id) &&
        when.chosen?.every((answer) => book.answers.includes(answer)),
    )
  )
    return;
  return Math.max(0, Math.ceil((readyAt - t.state.tick) / MONTH));
}

/** The work whose stages this step asks for, if it stands there and is not that far yet. */
function workOf({ t }: Play, { until: { least } }: GuideDef): Bld | undefined {
  const [[name, of] = ['', 0]] = Object.entries(least ?? {}).filter(([one]) => one.startsWith('stages:'));
  const all = t.state.blds.filter(
    (b) => b.kind === name.slice('stages:'.length) && (b.work?.done ?? 0) < of!,
  );
  return all.find((b) => b.work?.running) ?? all[0];
}
/** One of the goods that the boat still misses lies in the stores. */
const canLoad = (t: Town) =>
  asideParts(t).some(
    ({ what, now, of }) =>
      now < of &&
      asideRows(t).some(
        ({ good }) =>
          (what === 'all' || good === what || (what === 'food' && FOODS.includes(good))) &&
          !whyNotAside(t, good),
      ),
  );
/** The stages of this step take longer than the months before the count. */
function tooShort(f: Play, { until: { least } }: GuideDef): string {
  const [[name, of] = ['', 0]] = Object.entries(least ?? {}).filter(([one]) => one.startsWith('stages:'));
  const isGoal = goalsNow(f).some((goal) => goal.main && goal.measure === name && !wasTurned(f, goal));
  if (!f.def.episode || !name || !isGoal) return '';
  const kind = name.slice('stages:'.length) as Kind;
  const months = Math.ceil(monthsToBuild(f.t, kind, of!));
  const left = Math.floor(f.book.ends - f.monthsIn);
  return months > left ? SAGA_WORDS.tooShort(buildingCalled(kind), months, left) : '';
}
const wantsGone = (f: Play, { least }: When) =>
  f.def.goals.some((goal) => isGone(f, goal) && Object.hasOwn(least ?? {}, goal.measure));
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
  if (canCountEpisode(f))
    return {
      id: 'scenario-ready',
      say: SAGA_WORDS.canCount,
      task: SAGA_WORDS.countNow,
      done: false,
      counts: true,
    };
  if (f.def.id === KNOT.id && f.people && left === undefined) {
    const advice = knotGuide(f);
    if (advice) return advice;
  }
  const old =
    f.def.id === 'creditor' ? creditorGuide(f) : f.def.id === 'bread-for-rome' ? breadGuide(f) : undefined;
  if (old) return old;
  const wedding = f.def.id === 'the-wedding-ladder';
  const holdingSupper = f.def.id === SUPPER.id && (left !== undefined || keepsGoals(f));
  // While he waits for a feast there is other work. The offering goes before the boat, and the boat before one more home.
  const god = f.def.episode && wantedFeast(t);
  const isGoal = (id: string | undefined, start: string) =>
    !!id && goalsNow(f).some((goal) => goal.id === id && goal.measure.startsWith(start));
  const isOfFeast = ({ goalDone }: When) => !!god && isGoal(goalDone, `feast:${god}`);
  const isWaiting = !!god && isOffered(t, god);
  const asks = ({ until, tool }: GuideDef) => {
    // After spring the harvest forecast takes over, even if a press has since gone.
    if (wedding && missedFirstSpring(f.monthsIn, tool)) return false;
    // Beer that has reached the table needs neither another shop nor another kettle.
    if (holdingSupper && until.least) return false;
    // A guide step that lasts until the count follows it into the next year.
    if (f.def.after && until.from === f.def.months) return f.monthsIn < f.book.ends;
    // Nobody is asked for what the turn took away.
    if (wantsGone(f, until)) return false;
    // And nobody hears of a goal that is still to come.
    if (until.goalDone && !goalsNow(f).some(({ id }) => id === until.goalDone)) return false;
    // Nor of one that is lost for ever.
    if (f.def.episode && until.goalDone && f.book.goals[until.goalDone] === 'lost') return false;
    return !isTrue(f, until);
  };
  const open = f.def.guide.filter(asks);
  const boat = open.find(({ until }) => isGoal(until.goalDone, 'aside:'));
  // While the builders of a great work have all that they want, there is other work.
  const isBusy = (one: GuideDef) => {
    const b = f.def.episode && workOf(f, one);
    return !!b && isGreat(b.kind) && !!stageLook(t, b)?.isBusy;
  };
  const other =
    open.find((one) => (!isWaiting || !isOfFeast(one.until)) && !isBusy(one)) ??
    open.find(({ until }) => !isWaiting || !isOfFeast(until));
  // Goods with a last day of their own wait for nothing, if one of them lies in the stores.
  const isDated =
    canLoad(t) && goalsNow(f).some(({ id, before }) => id === boat?.until.goalDone && before !== undefined);
  // A temple that comes too late for the feast does not hold up the boat.
  const feast = god && !isWaiting ? feastAhead(t, god) : undefined;
  const isLate = !!feast && feast.ready > feast.feast;
  const isFeastStep = (one: GuideDef | undefined) =>
    !!one && (isOfFeast(one.until) || Object.keys(one.until.least ?? {}).includes(`stages:${god}`));
  const step =
    boat && (isDated || !other || other.tool === 'plot' || (isLate && isFeastStep(other) && canLoad(t)))
      ? boat
      : (other ?? open[0]);
  const at = f.def.guide.indexOf(step);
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
  const late =
    isLate && (step === boat || isFeastStep(step))
      ? SAGA_WORDS.feastLate(Math.ceil(feast!.ready), feastOn(t, god as God), missingAboard(t))
      : tooShort(f, step);
  const building = f.def.episode && workOf(f, step);
  const look = building && stageLook(t, building);
  if (look) {
    const { isBusy: _isBusy, ...advice } = look;
    return { id: `grows-${building.id}`, say: late || fill(f, step.say), done: false, ...advice };
  }
  const place = step.place && t.map.places[step.place];
  // A new street needs time to fill. Count sites too, or the guide keeps asking for four more plots.
  let say = step.say;
  let waiting: string | undefined;
  let slow: SlowLook | undefined;
  if (step.tool === 'plot') {
    const plots = t.listOf('plot', ['plot']);
    const { settledHomes, plainPeople, people, lampHomes } = step.until.least ?? {};
    if (settledHomes && plots.length >= settledHomes) waiting = SETTLE_PLOTS(settledHomes);
    if (lampHomes && plots.filter((p) => lampWindow(t, p) !== 'bare').length >= lampHomes) {
      waiting = SETTLE_PLOTS(lampHomes);
      say = WEDDING_SETTLING;
    }
    // A scenario counts its Plain homes, and a saga everybody.
    const wanted =
      plainPeople ?? people ?? f.def.goals.find(({ main, measure }) => main && measure === 'people')?.of;
    if (f.def.episode && !step.until.least && wanted && countPeople(t) >= wanted)
      waiting = SAGA_WORDS.waitFor(MONTH_NAMES[(f.def.start.month - 1 + step.until.from!) % 12]);
    else if (wanted) {
      const room = plots.reduce((sum, h) => sum + Math.max(MAX_FLOORS[1], h.floors), 0);
      const isEnough = room * PEOPLE_PER_FLOOR >= wanted;
      if (isEnough || (f.def.episode && plots.some((b) => !b.site && isCutOff(t, b)))) slow = whyFewPeople(t);
      // While they come he begins with the next work. What the homes lack is asked again after that.
      if (slow && slow.tool !== 'street' && f.def.episode) {
        // Not further than the step that waits for a day.
        const day = open.findIndex(({ until }) => until.from !== undefined);
        const next = open
          .slice(open.indexOf(step), day < 0 ? undefined : day)
          .find(({ tool }) => tool && tool !== 'plot');
        if (next)
          return {
            id: `scenario-${f.def.guide.indexOf(next)}`,
            say: fill(f, next.say),
            task: fill(f, next.task),
            tool: next.tool,
            done: false,
          };
      }
    }
  }
  if (f.def.id === RETURN && step.until.from === f.def.months) {
    const { ends, quietSince } = f.book;
    if (ends <= SPRING_VISIT + QUIET_MONTHS) say = WALK_GUIDE.june;
    else if (quietSince !== undefined)
      say = WALK_GUIDE.quiet(Math.floor((t.state.tick - quietSince) / MONTH), QUIET_MONTHS);
  }
  if (f.def.episode) {
    const god = step.until.goalDone && wantedFeast(t);
    const site =
      step.tool && step.tool !== 'plot' && t.state.blds.find((b) => b.kind === step.tool && b.site);
    const known =
      (site && SAGA_WORDS.grows(buildingCalled(site.kind), '')) ||
      (god && goalsNow(f).some(({ id, measure }) => id === step.until.goalDone && measure === `feast:${god}`)
        ? feastSays(t, god)
        : '') ||
      (step === boat && missingAboard(t) && SAGA_WORDS.aboard(missingAboard(t))) ||
      (step.tool === 'portunus' && wantsQuay(t) && SAGA_WORDS.quayFirst) ||
      (step.until.least?.fishSent && saleSays(t, 'fish')) ||
      (Object.keys(step.until.least ?? {}).some((name) => name.startsWith('home:')) && raftSays(t));
    if (known) waiting = known;
  }
  const advice: GuideStep = {
    id: `scenario-${at}`,
    say:
      left && f.def.earlyCount
        ? EARLY_COUNT.hold(f.def.earlyCount - left, f.def.earlyCount)
        : late || fill(f, say),
    task: waiting ?? slow?.task ?? fill(f, step.task),
    done: false,
    ...(step.tool && !waiting && !slow && { tool: step.tool }),
    ...(slow?.tool && { tool: slow.tool }),
    ...(slow?.offers && { offers: slow.offers }),
    ...((slow?.place ?? place) !== undefined && { place: slow?.place ?? place }),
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

/** "I count again on {lastDay}." is true after the first missed count of a saga, and not after the second. */
const lastWord = (say: string) =>
  say
    .split(/(?<=\.) /)
    .filter((sentence) => !sentence.includes('{lastDay}'))
    .join(' ') || say;
/** "300 of 200 people" above a list that says "200 of 200": nobody needs more than was asked for. */
const noMore = (say: string) =>
  say.replace(/([\d,]+) of ([\d,]+)/g, (all, now, of) =>
    Number(now.replaceAll(',', '')) > Number(of.replaceAll(',', '')) ? `${of} of ${of}` : all,
  );
function reportOf(f: Play): ScenarioReport {
  const { won, lost } = f.def;
  const isWon = f.book.state === 'won';
  return {
    id: f.def.id,
    isWon,
    title: isWon ? won.title : lost.title,
    say:
      (isWon
        ? fill(f, won.say)
        : f.def.episode
          ? noMore(fill(f, f.book.state === 'lost' ? lastWord(lost.say) : lost.say))
          : fill(f, lost.say)) + (f.book.broke ? ` ${SAGA_WORDS.broke}` : ''),
    you: isWon ? (won.you.find(({ when }) => isTrue(f, when))?.say ?? '') : '',
    thanks: f.def.episode
      ? { who: fill(f, won.thanks.who), line: inCase(f, won.thanks.line, won.thanks.cases) }
      : won.thanks,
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

/** All main goals are true today, and nothing of the story is still to come. */
function canCountEpisode(f: Play): boolean {
  const { book, def } = f;
  const { episode } = def;
  if (!episode?.mayCountEarly || book.state !== 'open' || book.letter || (episode.turn && !book.turned))
    return false;
  const main = goalsNow(f).filter((goal) => goal.main && !wasTurned(f, goal));
  const isTold = ({ id }: ScenarioGoal) =>
    def.moments.some(
      ({ id: moment, when, remember }) =>
        remember && (when.goalDone === id || when.goalLost === id) && Object.hasOwn(book.told, moment),
    );
  return main.every((goal) =>
    goal.before === undefined
      ? nowOf(f, goal) >= (goal.months ?? goal.of) || (goal.once && book.goals[goal.id] === 'done')
      : isPast(f, goal) && isTold(goal),
  );
}
export function countScenarioNow(t: Town): boolean {
  const f = factsOf(t);
  if (!f || (!canCountStreet(f) && monthsToEarlyCount(f) !== 0 && !canCountEpisode(f))) return false;
  updateGoals(f);
  endIf(f, true);
  return true;
}

function endIf(f: Play, asked = false) {
  const { book, def } = f;
  const main = def.goals.filter((goal) => goal.main);
  // A local count closes the whole agreement. The street still has to wait for its December lamp.
  const isLast = f.monthsIn >= book.ends || (asked && (!!def.earlyCount || !!def.episode));
  if (def.episode) return endEpisode(f, isLast);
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

/** An episode of a saga. It ends as soon as all is done that is done once, if the rest has no last day. A missed count comes again after
 * a year, and only the second one is a loss. */
function endEpisode(f: Play, isLast: boolean) {
  const { book, t } = f;
  const goals = goalsNow(f).filter((goal) => !wasTurned(f, goal));
  const main = goals.filter((goal) => goal.main);
  // A goal with a day of its own that has passed is a fact of the story, and no loss of the episode.
  const counts = main.filter(({ id, before }) => !(before !== undefined && book.goals[id] === 'lost'));
  const waits = counts.some((goal) => !goal.once && !goal.months);
  const isReady = counts.every(
    ({ id, atMost }) => book.goals[id] === 'done' || (atMost && book.goals[id] !== 'lost'),
  );
  const closes = isReady ? isLast || !waits : isLast && book.missed;
  const fork = closes ? openFork(f) : undefined;
  if (fork) {
    // On the last day it comes at once. Before that the episode waits for its own day.
    if (isLast) book.letter ??= fork.id;
    return;
  }
  if (isReady && closes) return closeEpisode(f, 'won', goals);
  if (!isLast) return;
  if (book.missed) return closeEpisode(f, 'lost', goals);
  book.missed = true;
  book.ends += 12;
  const small = goals.find(({ id, main }) => !main && (book.goals[id] ?? 'open') === 'open');
  if (small) book.goals[small.id] = 'lost';
  addNotice(t, t.state.freePlay!, 'important', `count-${book.id}`, reportOf(f).say);
}
/** The letter of this episode that parts the roads, as long as nobody has answered it. Without its answer no door would open. */
function openFork({ def, book }: Play) {
  const { episode } = def;
  if (!episode || !hasSaga(episode.saga)) return undefined;
  const ways = sagaCalled(episode.saga).episodes.filter((one) => one.episode.number === episode.number + 1);
  const letters = ways.flatMap((one) =>
    (one.episode.when?.chosen ?? []).map((answer) => answer.split('/')[0]),
  );
  return def.moments.find(
    ({ id, choices }) => letters.includes(id) && choices.length && !Object.hasOwn(book.told, id),
  );
}
/** The player changed what a goal counts. He sees it at once, and so does a save. */
export function countAgain(t: Town) {
  const f = factsOf(t);
  if (f?.book.state === 'open') updateGoals(f);
}
/** When a save opens: a goal that is reached has its tick, and nothing else in the book changes. */
export function tickOnOpen(t: Town) {
  const f = factsOf(t);
  if (f?.book.state !== 'open') return;
  const was = { ...f.book.goals };
  updateGoals(f);
  for (const [id, state] of Object.entries(f.book.goals))
    if (state !== 'done') {
      if (was[id]) f.book.goals[id] = was[id];
      else delete f.book.goals[id];
    }
  // It is no news: nobody was there when it came true.
  t.news.length = 0;
}
export function closeForDebt(t: Town) {
  const f = factsOf(t)!;
  updateGoals(f);
  f.book.broke = true;
  closeEpisode(
    f,
    'lost',
    goalsNow(f).filter((goal) => !wasTurned(f, goal)),
  );
}
function closeEpisode(f: Play, state: 'won' | 'lost', goals: ScenarioGoal[]) {
  const { book, def, t } = f;
  for (const { id, atMost } of goals) if (atMost && book.goals[id] !== 'lost') book.goals[id] = 'done';
  const measures = new Set<ScenarioMeasure>(Object.keys(LOCAL_MEASURES) as ScenarioMeasure[]);
  for (const { measure, parts, easier } of [...def.goals, ...(def.episode?.turn?.new ?? [])])
    for (const one of [measure, ...[...(parts ?? []), ...(easier?.parts ?? [])].map((part) => part.measure)])
      measures.add(one);
  for (const text of [def.won.say, def.lost.say, ...def.won.you.map(({ say }) => say)])
    for (const [, name] of text.matchAll(/\{(\w+)\}/g)) {
      const measure = measureInText(name);
      if (measure) measures.add(measure);
    }
  for (const { when } of def.won.you)
    for (const name of Object.keys({ ...when.least, ...when.most })) measures.add(name as ScenarioMeasure);
  const result = {
    months: f.monthsIn,
    ...Object.fromEntries([...measures].map((one) => [one, measureOf(f, one)])),
  };
  Object.assign(book, { state, letter: null, result });
  boatLeaves(t);
  t.news.push({ what: 'end', id: 0, key: `scenario-${def.id}` });
}

// ---------- time ----------
function look(t: Town) {
  const f = factsOf(t);
  if (f?.book.state !== 'open') return;
  turnNow(f);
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
  if (f?.def.episode) stepRaft(t);
  if (f?.book.state !== 'open') return;
  if (t.rules.flood && !f.def.episode) moveBeds(t);
  countHeld(f);
  look(t);
  bringFamilies(t);
  if (f.book.state === 'open') tellMoments(f);
}

/** Is this book, from a save, whole? */
export function isBookWhole(now: ScenarioBook): boolean {
  if (typeof now?.id !== 'string' || !hasScenario(now.id)) return false;
  const def = scenarioOf(now.id);
  const isNumber = (n: unknown) => Number.isFinite(n);
  const isBlock = (list: unknown) => !!list && typeof list === 'object' && !Array.isArray(list);
  const areNumbers = (list: unknown) => isBlock(list) && Object.values(list as object).every(isNumber);
  const answers = def.moments.flatMap(({ id, choices, remember }) => [
    ...choices.map((choice) => `${id}/${choice.id}`),
    ...(remember ? [remember] : []),
  ]);
  const goals = [...def.goals, ...(def.episode?.turn?.new ?? [])].map(({ id }) => id);
  const isMonth = (n: unknown) => Number.isInteger(n) && Number(n) >= 0;
  return (
    ['open', 'won', 'lost'].includes(now.state) &&
    (now.reported === undefined || (now.reported === true && now.state === 'won')) &&
    [now.ends, now.hungryMonths, now.coming].every(isNumber) &&
    areNumbers(now.told) &&
    areNumbers(now.sent) &&
    isBlock(now.goals) &&
    Object.values(now.goals).every((state) => ['open', 'done', 'lost'].includes(state)) &&
    Array.isArray(now.answers) &&
    now.answers.every((one) => answers.includes(one)) &&
    (now.letter === null || def.moments.some(({ id, from }) => id === now.letter && from)) &&
    (def.loan
      ? isNumber(now.loan?.left) &&
        typeof now.loan?.holdsStreet === 'boolean' &&
        (!now.loan.holdsStreet || !!def.loan.street)
      : now.loan === null) &&
    (now.state === 'open' ? now.result === null : areNumbers(now.result)) &&
    (!def.episode
      ? !now.held &&
        !now.turned &&
        !now.missed &&
        !now.aside &&
        !now.broke &&
        !now.sentHome &&
        now.raft === undefined
      : (now.held === undefined ||
          (areNumbers(now.held) && Object.keys(now.held).every((id) => goals.includes(id)))) &&
        (now.turned === undefined ||
          (!!def.episode.turn &&
            isMonth(now.turned?.month) &&
            Array.isArray(now.turned.easier) &&
            now.turned.easier.every((id) => goals.includes(id)))) &&
        (now.missed === undefined || now.missed === true) &&
        (now.broke === undefined || now.broke === true) &&
        (now.raft === undefined || isMonth(now.raft)) &&
        (now.sentHome === undefined ||
          (isBlock(now.sentHome) &&
            Object.entries(now.sentHome).every(
              ([good, units]) => ALL_GOODS.includes(good as Good) && isNumber(units) && units! >= 0,
            ))) &&
        (now.aside === undefined ||
          (isBlock(now.aside) &&
            Object.entries(now.aside).every(
              ([good, units]) => ALL_GOODS.includes(good as Good) && Number.isFinite(units) && units! >= 0,
            ))))
  );
}
/** The goals that count today, as the file writes them. */
export function goalsToday(t: Town): ScenarioGoal[] {
  const f = factsOf(t);
  return f?.book.state === 'open' ? goalsNow(f).filter((goal) => !wasTurned(f, goal)) : [];
}

/** Is this true in the town of today? */
export function isTrueNow(t: Town, when: When): boolean {
  const f = factsOf(t);
  return !!f && isTrue(f, when);
}
