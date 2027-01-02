import { SEA_GUIDE } from '../data/text/war';
import { asksAtSea, roadstead } from './war/sea';
// Free play: how it begins, and the sign writer. He gives one task at a time until the first Decent home, and then he
// speaks only when something is wrong or worth a smile. The machinery is that of the story: see the folder "story".

import { BUILDINGS, FIRST_STAFF_ORDER } from '../data/buildings';
import { PEOPLE_FOR_DISTRICTS } from '../data/districts';
import { familyName } from '../data/families';
import { CROPS, DROUGHT, FIELDS } from '../data/fields';
import { FIRE } from '../data/fire';
import {
  ANY_OFFER,
  CARTS_WARNING,
  COINS_TO_SPARE,
  COINS_WARNING,
  DITCH_HINT,
  FOOD_KINDS,
  FOOD_OFFERS,
  FREE_DEED_COUNTS,
  FREE_DEEDS,
  FREE_EVENTS,
  FREE_STEPS,
  FROM_ROME,
  type FreeDeed,
  type FreeEventId,
  type FreeStepId,
  GRAIN_FOR_BREAD,
  HOMES_FOR_GARDENS,
  HOMES_FOR_THEATRE,
  LAND_KINDS,
  OFFERS,
  type Offer,
  OWN_FOOD,
  POOR_FISHING,
  POOR_HERD,
  SCENARIO_WARNINGS,
  SMALL_COST,
} from '../data/freePlay';
import { GOLD_BANKS } from '../data/gold';
import { LOAD } from '../data/goods';
import { textHash } from '../data/hash';
import { HIGH_WATER } from '../data/highWater';
import { BEST_QUALITY, HANDSOME, SETTLE_MONTHS } from '../data/homes';
import { FISHING, HERDS, YIELDS } from '../data/land';
import type { Level } from '../data/levels';
import { FREE_PLAY_START, MODES } from '../data/modes';
import { CREDIT } from '../data/rules';
import { FOOD_WARNING, MONEY_WARNING, STORY_EVERY } from '../data/story';
import {
  GOOD_NAMES,
  inSentence,
  MONTH_NAMES,
  PARTNER_NAMES,
  STAGES,
  TRADE_WAITS,
  WAITING,
} from '../data/text';
import { RIVER_TASK } from '../data/text/crossings';
import { CROP_NAMES } from '../data/text/fields';
import {
  FOOD_BY_CART,
  FREE_DEED_LINES,
  FREE_EARN,
  FREE_HANDS,
  FREE_HUNGER,
  FREE_KEEPER,
  FREE_LINES,
  FREE_POOR,
  FREE_SELL,
  FREE_STAGE,
  FREE_STEP_WORDS,
  FREE_STREET,
  FREE_STREET_OVER,
  foodChoice,
  MAP_WORDS,
  type MapWords,
  NO_MAP_WORDS,
  QUAY_WINTER_WITH_LAMP,
  STERN_WINTER_WITH_LAMP,
  WINTER_BY_PORTUNUS,
} from '../data/text/freePlay';
import { STREET_WORDS } from '../data/text/goodStreet';
import { WINTER_WORDS } from '../data/text/levels';
import { CUT_OFF, RANK_ACT_SAYS, RANK_ACT_WORDS } from '../data/text/rankActs';
import { buildingCalled, SAGA_WORDS } from '../data/text/sagas';
import { WAIT_WORDS } from '../data/text/story';
import { TABLE_GUIDE } from '../data/text/tableGuide';
import { WORK_WORDS } from '../data/text/trust';
import { WATER_LINE } from '../data/text/weather';
import { THEATRE } from '../data/theatre';
import { grainSellerOf, partnersOf, withPartners } from '../data/trade';
import { GROVE, PLANTS, PRESSES } from '../data/vines';
import { BOATMAN } from '../data/visits';
import { SNOW_LIES, weathersOf } from '../data/weather';
import { WORKS } from '../data/works';
import { MONTH } from '../data/year';
import { aimGuide, stepAim } from './aim';
import { fetchFromGate } from './aside';
import { isBarleyLeft } from './barleyUse';
import { stepBench } from './bench';
import { isNews } from './bigPlans';
import { hasBricks } from './bricks';
import { buildSites } from './buildSites';
import { burntPlace, tentsFirst } from './burntPlace';
import { askForCoin } from './coin';
import { isCouncilNotice, stepCouncil, stillAsking } from './council';
import { crossingsOf, isOpenCrossing } from './crossingLine';
import { deckOf, isDeckNotice } from './crossingSites';
import { ditchesFor } from './ditchSpots';
import { isDrySpring, isFirstBelowTheAlps, monthsSinceDry } from './drought';
import { giver, stepEliteGift } from './eliteGift';
import { doorInReach } from './errands';
import {
  isNewsNotice,
  isNewsTrue,
  isNextVisitShut,
  stepWolfVisit,
  waitsForSpring,
  winterPriceNotice,
} from './events';
import { hillGuide } from './faesulae';
import { isFavourNotice, isFavourOpen, isKilnReminder, stepFavours } from './favours';
import { fieldAt, fieldsOf, hasFields, richness } from './fieldLand';
import { previewFarm, restOf } from './fields';
import { idleAfterHarvest, yieldOfFarm } from './fieldWork';
import { fireNoticeTrue } from './fire';
import { foodWithinReach, localBakery, saveForBread } from './firstHours';
import { floodBill, isRiverJustGone, isRiverUp, onLowGround, riverNow } from './flood';
import { couldWash, placeOfGold } from './gold';
import { goodStreet, openAgain } from './goodStreet';
import { flow, stockOf, waiting } from './goods';
import { greatsOf, isFinished, isStaked } from './greatWorks';
import { doorsOf, missingStreet, neighbours, placeProblem, stepsAround, tileAt, xyOf } from './ground';
import { hillNear } from './groveLand';
import { hasVines, waitOfPress } from './groves';
import { bargeSails } from './harbour';
import { homesOf } from './hawkers';
import { isToolHidden } from './hidden';
import { countFloors, missingNeeds } from './homes';
import { placesOnMap } from './ironworks';
import { yieldAt, yieldsNow } from './land';
import { fishAt, fisheryAt, netsStayHome, shareFish } from './landing';
import { isWinterBreak, levelRules } from './levelRules';
import { loafAsked } from './loaf';
import { makeRoom } from './makeRoom';
import { sellsFood, sellsGoods } from './market';
import { FOODS, foodsInPantry } from './meals';
import { chestOf } from './money';
import { FAMILY } from './names';
import { endOfStreet, nearPlaces, wantedOf } from './nearPlaces';
import { favourRuns } from './offerings';
import { stepOtherTowns } from './otherTown';
import { coinsLast } from './outlook';
import { stepPatron, walkRequest } from './patron';
import { landRequest } from './patronHouse';
import { pauseAdvice } from './pauseAdvice';
import { pedlarOffer } from './pedlar';
import { yardAtRest } from './pit';
import { stepPoet } from './poet';
import { newMarket } from './prices';
import { hasRock } from './quarryPlan';
import { missOnlyQuiet } from './quiet';
import { nextRankDef } from './rank';
import {
  type ActLook,
  canDo,
  GARDEN_PRICE,
  goodOffers,
  hungerHelp,
  isAct,
  lookForGuide,
  lookOf,
  moreFood,
  openSteps,
  PLOTS_AT_ONCE,
  roomOrHelp,
  stepCorner,
} from './rankActs';
import { wakeAdvice } from './resting';
import { homesOfRound } from './rounds';
import { ruinsOf } from './ruins';
import { debtOfSaga, sagaGuide, waitsForStory } from './saga';
import { isFeastNear } from './sagaAdvice';
import { cardsNow, giveBoats, playOf, scenarioGuide, stepScenario } from './scenario';
import { theatreWish } from './shows';
import { newSilver } from './silver';
import { spotFor } from './spots';
import { jobsOf } from './staff';
import { stageLook } from './stageGuide';
import { foundNow, noteSaid } from './steady';
import { type LandOffer, landPrice } from './stepPrice';
import { has, keepersOf, refuserOf } from './stores';
import { isStormJustOver } from './storm';
import {
  DONE,
  doorsWithoutFood,
  doWork,
  freeHands,
  isCutOff,
  type Look,
  moreOf,
  morePeople,
  stage,
  streetTo,
  works,
} from './story/advice';
import { addDeed } from './story/deeds';
import { checkRuin } from './story/end';
import { dropOld, runList } from './story/events';
import { kindsOf, type Scene, sceneOf } from './story/facts';
import { FIRST_RULES, firstOpen, markDone, placeOf, type StepRule, saysAt, stepKey } from './story/steps';
import { freePlayTools } from './story/tools';
import { paintedWords, paintNext } from './story/wall';
import { closerGranary } from './streetSupply';
import { hungryStreet, roomAtTable, tableGuide } from './tableGuide';
import { isTaxNoticeTrue, newTaxes } from './taxes';
import { isTight } from './tightFood';
import type { Town } from './town';
import { stepOrder, stillOrdering } from './townOrder';
import {
  exportsLeft,
  goodsWithBuyers,
  hasOrder,
  mostExports,
  mostLoads,
  newTrade,
  ownGoods,
  tradeRows,
} from './trade';
import { quayOfBarge } from './traders';
import { newWorkYear, timeForShift, warnedHome, warningKey } from './trust';
import type { Bld, FreePlay, Good, GuideStep, GuideTool, Kind, MapDef, Notice, ToolName } from './types';
import { snowNow } from './weather';
import { stepBuckets } from './wolf';
import { stagesOf } from './works';
import { canPayYear, closeAdvice, earnsItsWages, endOfDebt, monthNow, yearShort } from './yearPay';

/** What free play has and the story has not, on its first day. The cards are read: see beginFreePlay(). */
export const newFreePlay = (map: MapDef, level: Level = 'roman'): FreePlay => ({
  trade: newTrade(FREE_PLAY_START.year, partnersOf(map)),
  staffOrder: [...FIRST_STAFF_ORDER],
  pay: { hands: 0, workerTicks: 0 },
  felled: {},
  card: -1,
  ruined: false,
  seen: [],
  deeds: [],
  queue: [],
  wall: [],
  // Nothing, and not "false", so that a town without beauty is saved as it always was.
  ...(MODES.freePlay.beauty && { pleasant: true }),
  ...(MODES.freePlay.bigTown && { fuel: true }),
  ...(MODES.freePlay.evenSmoke && { evenSmoke: true as const }),
  ...(MODES.freePlay.fields && MODES.freePlay.water && { fields: {} }),
  ...(MODES.freePlay.fields && MODES.freePlay.water && MODES.freePlay.barley && { barley: true }),
  ...(MODES.freePlay.fields &&
    MODES.freePlay.water &&
    MODES.freePlay.brick && { bricks: true, marble: true as const }),
  ...(MODES.freePlay.fields &&
    MODES.freePlay.water &&
    MODES.freePlay.drought &&
    level !== 'calm' && { drought: {} }),
  ...(MODES.freePlay.snow && weathersOf(map)?.snow && { snow: true }),
  ...(MODES.freePlay.flood && weathersOf(map)?.flood && level !== 'calm' && { flood: {} }),
  ...(MODES.freePlay.storm && weathersOf(map)?.storm && level !== 'calm' && { storm: {} }),
  ...(level !== 'roman' && { level, ...(MODES.freePlay.levels && { levelRules: true as const }) }),
  start: textHash(map.key),
  ...(MODES.freePlay.news && { news: { events: {} } }),
  ...(MODES.freePlay.favours && MODES.freePlay.news && { favours: { past: [] } }),
  ...(MODES.freePlay.trust && { trust: newWorkYear() }),
  ...(MODES.freePlay.twoStreets && MODES.freePlay.beauty && { twoStreets: {} }),
  ...(MODES.freePlay.contracts && MODES.freePlay.news && { contracts: {} }),
  ...(MODES.freePlay.prices && { market: newMarket(partnersOf(map)) }),
  ...(MODES.freePlay.taxes && { taxes: newTaxes() }),
  ...(MODES.freePlay.lenders && { loans: {} }),
  ...(MODES.freePlay.silver && { silver: newSilver() }),
  ...(MODES.freePlay.news && MODES.freePlay.visits && { visits: true }),
  rank: 0,
  goodMonths: 0,
  ...(MODES.freePlay.pit && MODES.freePlay.stone && { pit: { floors: {}, since: {}, first: {} } }),
  ...(MODES.freePlay.gold && GOLD_BANKS[map.key] && { gold: { sand: {} } }),
  // The rich houses took the place of the one patron. An older town keeps him.
  ...(MODES.freePlay.patron &&
    !MODES.freePlay.elite &&
    MODES.freePlay.vines &&
    MODES.freePlay.fields &&
    MODES.freePlay.water && { patron: { months: {} } }),
  ...(MODES.freePlay.fire && { fireFrom: FIRE.safeMonths }),
  ...(MODES.freePlay.shore && { shore: { stock: {} } }),
  ...(MODES.freePlay.iron && placesOnMap(map).length > 0 && { iron: { places: {} } }),
});

/** The words of this land, with the names that the player gave. */
export function mapWords(t: Town): MapWords {
  const words = MAP_WORDS[t.map.key] ?? NO_MAP_WORDS;
  const { family = FAMILY, town = words.name } = t.state.freePlay?.names ?? {};
  return { ...words, name: town, card: words.card.replace(FAMILY, family) };
}
/** The quality of the first home after which he speaks of the next rank. */
const DECENT = 2;
/** Before that nobody has eight hands to spare. */
const PEOPLE_FOR_GOLD = 150;
/** The opening cards of this map. */
export const freeCards = (t: Town) => cardsNow(t) ?? [mapWords(t).card].filter(Boolean);
/** A player opens this map for the first time: the clock waits until he has read who he is. "game" is the name of this game:
 * another one gets other years on the same land. */
export function beginFreePlay(t: Town, game?: string) {
  if (t.state.freePlay && game) t.state.freePlay.start = textHash(game);
  if (t.state.freePlay && freeCards(t).length) t.state.freePlay.card = 0;
}

// ---------- the guide ----------
export type Free = Scene & { book: FreePlay };
const freeOf = (t: Town, book: FreePlay): Free => ({ ...sceneOf(t), book });

/** Units of fish that nobody takes yet from the ground at this tile. */
function fishLeft(t: Town, tile: number) {
  const taken = [...shareFish(t).values()].filter(({ ground }) => ground.tiles.includes(tile));
  // The boats of the first landing leave more than enough.
  return FISHING.ground - taken.reduce((sum, { units }) => sum + units, 0);
}
/** A town with farmhouses grows its beans around them. */
const forFields = (t: Town, offers: Offer[]): Offer[] =>
  hasFields(t)
    ? offers
        .filter(({ tool }) => tool !== 'beans')
        .map((offer) => (offer.tool === 'farm' ? { ...offer, tool: 'farmhouse' } : offer))
    : offers;
/** The first field of a farmhouse is too small, or too poor.
 * Herds share their oaks and their meadow. A herd that finds half of it costs its wages and feeds nobody. */
function isPoorLand(t: Town, tool: Kind, tile: number) {
  if (tool === 'farmhouse') {
    // Ten people work there, whether it has forty tiles or ten.
    // Always asked for wheat: the ground is the same in each season.
    const worth = previewFarm(t, ...xyOf(t, tile), 'wheat').sown.reduce(
      (sum, one) => sum + richness(t, one),
      0,
    );
    return worth < FIELDS.first * FIELDS.soil.good * POOR_HERD;
  }
  const full = YIELDS[tool]?.units;
  if (!full || tool === 'farm') return false;
  const gives = yieldAt(t, tool, ...xyOf(t, tile));
  // What it takes from the next herd feeds nobody new.
  const taken = gives?.shares.reduce((sum, { loses }) => sum + loses, 0) ?? 0;
  return !!gives && gives.units - taken < full * POOR_HERD;
}
export const offersOf = (t: Town, offers: Offer[]) =>
  forFields(t, offers).flatMap(({ tool, at }) => {
    const near = t.map.sights?.[at]?.tile ?? t.map.places[at as keyof typeof t.map.places];
    if (near === undefined || (tool === 'landing' && fishLeft(t, near) < POOR_FISHING)) return [];
    const spot = spotFor(t, tool, near);
    if (!spot || isPoorLand(t, tool, spot.tile)) return [];
    // While strange boats lie out there no net goes into that water. He offers it again when they are gone.
    if (tool === 'landing' && netsStayHome(t, spot.tile)) return [];
    return [
      {
        tool: tool as ToolName,
        place: spot.tile,
        ...(spot.street && { needsStreet: true, end: endOfStreet(t, tool, spot.tile) }),
      },
    ];
  });
/** Floors that could eat from fields, herds and boats, those that are still being built included. A field without hands at
 * the harvest gives less, but another field would want hands too. */
export function fedByLand(t: Town) {
  const yields = yieldsNow(t);
  const units = t.state.blds
    .filter((b) => FOOD_KINDS.includes(b.kind) && !b.paused)
    .reduce((sum, b) => sum + (yields.get(b.id) ?? YIELDS[b.kind]!.units) * restFeeds(t, b), 0);
  return units / 12;
}
/** A new farmhouse has a field for half of its hands. The rest of its land comes before another house, so it counts as sown. */
const restFeeds = (t: Town, b: Bld) =>
  b.kind === 'farmhouse' && hasFreeLand(t, b.id) ? FIELDS.most / Math.max(1, fieldsOf(t, b.id).length) : 1;
/** Free hands, and enough land for a second crop. */
const hasFreeLand = (t: Town, id: number) => restOf(t, id, 'millet').length >= FIELDS.first / 2;
/** A farmhouse that could work more land. That is cheaper than a second house, and pays the same ten people. */
export const roomToSow = (t: Town) => kindsOf(t, 'farmhouse').find((b) => !b.paused && hasFreeLand(t, b.id));
/** Also true while a field, hut or boat rests or finds no room for its food: another one would only stand beside it. */
const feedsItself = (t: Town) =>
  t.state.blds.some(
    (b) => FOOD_KINDS.includes(b.kind) && (b.paused || waiting(t, b) === WAITING.full(makes(b)!)),
  ) || fedByLand(t) >= OWN_FOOD * countFloors(t);
const landBuildings = (t: Town) => t.state.blds.filter((b) => LAND_KINDS.includes(b.kind));

/** Where this tool finds what it needs. */
export function landOf(t: Town, tool: GuideTool): number | undefined {
  const { clay, wood, fields } = t.map.places;
  const places: Partial<Record<GuideTool, number>> = {
    claypit: clay,
    forester: wood,
    farm: fields,
    farmhouse: fields,
    beans: fields,
  };
  return places[tool];
}

/** Grain for a bakery: it lies there, or it comes. */
export function hasGrain({ t }: Free) {
  return (
    stockOf(t, 'grain') >= GRAIN_FOR_BREAD * LOAD ||
    kindsOf(t, 'farm').length > 0 ||
    kindsOf(t, 'farmhouse').some(({ id }) => !!yieldOfFarm(t, id).grain) ||
    hasOrder(t, 'grain', 'buy')
  );
}

/** Is there a fountain or a shrine that people of this home can walk to, or a free place for one? */
function isRoomNear(t: Town, home: Bld, kind?: 'fountain' | 'shrine') {
  if (!kind) return true;
  const ways = stepsAround(t, doorsOf(t, home), BUILDINGS[kind].reach!);
  if (kindsOf(t, kind).some((b) => doorInReach(t, home, b, ways))) return true;
  // That it costs too much now is another question.
  const isFree = (tile: number) => [undefined, 'money'].includes(placeProblem(t, kind, ...xyOf(t, tile)));
  return [...ways.keys()].some((tile) => neighbours(t, tile).some(isFree));
}

/** One home becomes the first Decent one: that which misses least. Each thing must reach this same home. */
function nextNeed(f: Free): Look {
  const { t } = f;
  const homes = f.homes
    .filter((b) => b.q === DECENT - 1)
    .map((home) => ({ home, lacks: missingNeeds(t, home, DECENT) }))
    .sort((a, b) => a.lacks.length - b.lacks.length);
  const { wait, shrine, goods, plates } = FREE_STEP_WORDS.decent;
  if (!homes.length) return { task: wait, tool: null };
  // A home between other homes on all sides cannot be the first one.
  const possible = homes.find(({ home, lacks }) => {
    const kind = lacks.includes('fountain') ? 'fountain' : lacks.includes('shrine') ? 'shrine' : undefined;
    return isRoomNear(t, home, kind);
  });
  const {
    home,
    lacks: [need],
  } = possible ?? homes[0];
  const place = tileAt(t, home.x, home.y);
  const near = (kind: Kind, reach: number) => {
    const ways = stepsAround(t, doorsOf(t, home), reach);
    return kindsOf(t, kind).filter((b) => doorInReach(t, home, b, ways));
  };
  /** Those that are near enough must work. If there is none, he asks for one. */
  const oneNear = (kind: Kind, there: Bld[], task?: string): Look => {
    if (!there.length) return { task, tool: kind, place };
    const look = doWork(t, there, 1);
    return look.done ? { task: wait, tool: null, place } : { ...look, place };
  };
  if (!possible) {
    const room = makeRoom(t, need === 'fountain' ? 'fountain' : 'shrine', home);
    return { task: room.task, tool: null, place: room.place, id: room.id };
  }
  if (need === 'fountain') return oneNear('fountain', near('fountain', BUILDINGS.fountain.reach!));
  if (need === 'shrine') return oneNear('shrine', near('shrine', BUILDINGS.shrine.reach!), shrine);
  if (need !== 'goods') return { task: wait, tool: null, place };
  const shops = t.state.blds.filter((b) => sellsGoods(b) && homesOf(t, b).includes(home));
  const look = oneNear('goods', shops, goods);
  if (look.task !== wait || shops.some((shop) => has(shop, 'pottery'))) return look;
  if (stockOf(t, 'pottery') >= LOAD) return { task: plates, tool: null, place };
  const { say, tool, place: maker } = moreOf(f, 'pottery');
  return { task: `${FREE_STEP_WORDS.decent.noPlates} ${say}`, tool, place: maker };
}

/** Fish and pork lie in a granary, wool and clay in a store. Null if all these goods have such a place. */
function placeToLie(t: Town, goods: Good[]): Look | null {
  const homeless = goods.find((good) => !keepersOf(good).some((kind) => kindsOf(t, kind).length));
  if (!homeless) return null;
  const [keeper] = keepersOf(homeless);
  return {
    task: FREE_KEEPER(inSentence(keeper), GOOD_NAMES[homeless].toLowerCase()),
    tool: keeper,
  };
}
export const keeperFirst = (t: Town, kinds = LAND_KINDS) =>
  placeToLie(
    t,
    t.state.blds.filter((b) => kinds.includes(b.kind)).map((b) => makes(b)!),
  );

/** What this town makes and a partner buys, the dearest first. Nobody has to sell his bread. */
export function toSell(t: Town): Good[] {
  const isShort = isTight(t);
  const own: Good[] = ownGoods(t).filter((good) => good !== 'grain' && !(isShort && FOODS.includes(good)));
  return goodsWithBuyers(t, own);
}

const begunCorner = (t: Town) =>
  (['fountain', 'shrine', 'goods'] as const).every((kind) => t.state.blds.some((b) => b.kind === kind));
// The first Decent home is marked below by stepTasks itself. Until all three services stand,
// the guide can advise where to put them, but cannot mark that step as finished either.
const BEFORE_DECENT = FREE_STEPS.filter(({ id }) => id !== 'decent');
const BEFORE_CORNER = BEFORE_DECENT.filter(({ id }) => id !== 'corner');

const RULES: Record<FreeStepId, StepRule<Free>> = {
  street: FIRST_RULES.street,
  plots: FIRST_RULES.plots,
  well: FIRST_RULES.well,
  food: FIRST_RULES.food,
  store: { look: (f) => works(f, 'store'), holds: ({ t }) => kindsOf(t, 'store').length > 0 },
  land: {
    look: ({ t }) => ({ done: landBuildings(t).length > 0, task: mapWords(t).choice, tool: null }),
    holds: ({ t }) => landBuildings(t).length > 0,
  },
  // What he chose must work before he hears of anything else.
  work: {
    look: ({ t }) => {
      // Clay alone sells nothing: the kiln of the family wants wood beside it.
      const isPotter = landBuildings(t).every((b) => b.kind === 'claypit');
      if (isPotter) return { task: FREE_STEP_WORDS.work.wood, tool: 'forester' };
      return keeperFirst(t) ?? doWork(t, landBuildings(t), 1);
    },
  },
  // Bought grain costs more than a Plain home pays, so the town must grow most of what it eats.
  eat: {
    look: ({ t }) => keeperFirst(t) ?? { done: feedsItself(t), tool: null },
    holds: ({ t }) => !keeperFirst(t) && feedsItself(t),
  },
  trade: {
    look: ({ t }) => {
      const own = ownGoods(t);
      const sells = own.some((good) => hasOrder(t, good, 'sell'));
      if (sells) return DONE;
      const [good] = toSell(t);
      return good ? { task: FREE_SELL(GOOD_NAMES[good].toLowerCase()) } : {};
    },
    waits: ({ t }) => !toSell(t).length,
  },
  // What is being built or on its way does not stop him: he goes on, and comes back to it at the last step.
  corner: {
    look: (f) => {
      const look = nextNeed(f);
      return begunCorner(f.t) && look.tool === null && !look.id ? DONE : look;
    },
  },
  granary: { look: (f) => works(f, 'granary'), holds: ({ t }) => kindsOf(t, 'granary').length > 0 },
  bread: {
    look: (f) => {
      if (!hasGrain(f)) return { task: FREE_STEP_WORDS.bread.grain, tool: null };
      const look = works(f, 'bakery');
      if (!look.done) return look;
      if (stockOf(f.t, 'bread') > 0) return DONE;
      const { bake, wait } = FREE_STEP_WORDS.bread;
      return { task: kindsOf(f.t, 'bakery').some((b) => has(b, 'grain')) ? bake : wait, tool: null };
    },
    holds: ({ t }) => kindsOf(t, 'bakery').length > 0,
  },
  conduit: {
    look: (f) => {
      const { task } = FREE_STEP_WORDS.conduit;
      const [conduit] = kindsOf(f.t, 'conduit');
      const { name } = STAGES[WORKS.conduit[conduit?.work?.done ?? 0]?.id] ?? { name: '' };
      return stage(f, 'conduit', WORKS.conduit.length, task, FREE_STAGE(name.toLowerCase()));
    },
  },
  decent: { look: (f) => nextNeed(f) },
};

/** Food runs short: what helps, without a choice for the player. */
function hungerOf(f: Free): Look | null {
  if (!f.people) return null;
  const doors = doorsWithoutFood(f);
  if (doors) return doors;
  if (f.food > FOOD_WARNING.first) return null;
  // Fields, huts and boats that stand still come before new ones.
  const idle = f.t.state.blds.filter((b) => FOOD_KINDS.includes(b.kind));
  const look = doWork(f.t, idle, undefined, false);
  if (!look.done) return look;
  const help = keeperFirst(f.t, FOOD_KINDS) ?? foodOnOrder(f.t);
  if (help) return help;
  const free = roomToSow(f.t);
  if (free) return { task: FREE_HUNGER.sow, tool: 'field', place: tileAt(f.t, free.x, free.y) };
  // A field brings nothing before the harvest. If those that are there will feed everybody, one more only costs wages.
  if (fedByLand(f.t) < countFloors(f.t)) return { task: FREE_HUNGER.more, tool: null };
  return f.food <= FOOD_WARNING.last ? { task: FREE_HUNGER.until, tool: null } : null;
}
/** He bought food, and nothing brings it: that goes before another field. Null if the order does what it can. */
function foodOnOrder(t: Town): Look | null {
  const orders = tradeRows(t).filter(({ good, order }) => FOODS.includes(good) && order.kind === 'buy');
  if (!orders.length) return { task: FREE_HUNGER.buy, tool: null };
  if (isWinterBreak(t)) return null;
  if (orders.some(({ why }) => !why)) return null;
  if (orders.some(({ why }) => why === TRADE_WAITS.street))
    return { task: WAIT_WORDS.street(kindsOf(t, 'granary').length ? 'granary' : 'family'), tool: 'street' };
  return placeToLie(
    t,
    orders.map(({ good }) => good),
  );
}

const makes = (b: Bld): Good | undefined => (b.kind === 'farmhouse' ? 'grain' : YIELDS[b.kind]?.good);
/** The town lives from its first coins, and they run out: what earns more, without a building beside idle ones. */
function earnMore(f: Free): Look | null {
  const { t } = f;
  if (f.money >= COINS_TO_SPARE || !f.homes.length) return null;
  const loses = Math.round(-monthNow(t));
  if (loses <= 0) return null;
  const { sell, weave } = FREE_EARN;
  const look = (help: string, tool: ToolName | null = null): Look => ({
    task: FREE_EARN.loses(loses, help),
    tool,
  });
  // Goods lie there, and a partner would take them.
  const rows = tradeRows(t);
  const isOffered = (good: Good) => rows.some((row) => row.good === good && row.order.kind === 'sell');
  const isShort = isTight(t);
  // Nobody sells the grain that he paid for.
  const isBought = (good: Good) => rows.some((row) => row.good === good && row.order.kind === 'buy');
  if (
    rows.some(
      ({ good, way, isShut, order, stock, kept }) =>
        way === 'sell' &&
        !isShut &&
        order.kind !== 'sell' &&
        stock - kept >= LOAD &&
        !(isShort && FOODS.includes(good)) &&
        !isOffered(good) &&
        !isBought(good),
    )
  )
    return look(sell);
  // Pottery earns most, as long as there is clay for it. But the first bakery goes before the second kiln.
  const { kiln } = BUILDINGS;
  const isClayFull = kindsOf(t, 'claypit').some((b) => waiting(t, b) === WAITING.full('clay'));
  const isAlone = !kindsOf(t, 'kiln').length && kindsOf(t, 'bakery').length > 0;
  if (isClayFull && isAlone && isOffered('pottery') && f.money >= kiln.cost && freeHands(t) >= kiln.jobs)
    return look(FREE_EARN.kiln, 'kiln');
  if (kindsOf(t, 'sheep').length && !kindsOf(t, 'weaver').length) return look(weave, 'weaver');
  return null;
}

/** The chest is no comfort any more, and it goes down. */
const losesCoins = ({ t, money }: Free) => money < COINS_TO_SPARE && monthNow(t) < 0;

/** Empty plots that no street can reach. The sign on the map says so, and nobody waits for them. */
export const lostPlots = (t: Town) =>
  kindsOf(t, 'plot').filter(
    (b) => !b.live && !b.site && isCutOff(t, b) && missingStreet(t, b) === Number.POSITIVE_INFINITY,
  );
/** This building wants workers, and the town has too few: who waits, and what helps. Null if there are enough. */
function handsFirst(f: Free, tool: GuideTool): Look | null {
  const { t } = f;
  const jobs = tool in BUILDINGS ? BUILDINGS[tool as Kind].jobs : 0;
  if (!jobs || !f.homes.length || freeHands(t) >= jobs) return null;
  const idle = t.state.blds.find((b) => !b.site && !b.paused && !b.staffed && jobsOf(t, b) > 0);
  const task = idle ? WAIT_WORDS.hands(idle.kind) : FREE_HANDS;
  const look = morePeople(f, task, lostPlots(t));
  // Without a free place near the dry home a well helps nobody, however many he digs. New plots bring hands too.
  const isLost = look.tool === 'well' && look.place !== undefined && !spotFor(t, 'well', look.place);
  return isLost ? { task, tool: 'plot' } : look;
}

/** They all lead to one row of the ledger. */
const GRAIN_TASKS = [FREE_HUNGER.buy, FREE_HUNGER.until, FREE_STEP_WORDS.bread.grain];
const grainWaits = (t: Town) => waitsForSpring(t, grainSellerOf(t.map));
const grainByBoat = (t: Town) => t.rules.partners[grainSellerOf(t.map)].onlyBoat;

/** After the first Decent home the first steps are over, and he speaks of the next rank: see rankActs.ts. */
export const knowsEnough = ({ book, decentHomes }: Free) =>
  decentHomes > 0 || book.seen.includes(stepKey('decent'));

/** The one thing to do now. Null when he has nothing to ask. */
export function freeGuide(t: Town): GuideStep | null {
  const step = nextStep(t);
  const now = step && t.map.key === 'faesulae' && !t.state.freePlay?.scenario ? hillGuide(t, step) : step;
  if (!now) return null;
  let task = now.task;
  if (GRAIN_TASKS.includes(task) && grainWaits(t))
    task = task === FREE_HUNGER.until ? WINTER_WORDS.harvest : WINTER_WORDS.grain;
  if (now.id === 'trade' && isWinterBreak(t))
    return { ...now, say: WINTER_WORDS.carts, task: WINTER_WORDS.sell };
  return { ...now, say: withPartners(t.map, now.say), task: withPartners(t.map, task) };
}
/** Bread, fish and beans reach the shops only through a granary. When that road is broken, each other step is wasted. */
function breadRoad(f: Free): GuideStep | undefined {
  const { t } = f;
  const burnt = burntPlace(t);
  if (burnt) return burnt;
  const isBroken =
    kindsOf(t, 'bakery').length > 0 &&
    !kindsOf(t, 'granary').length &&
    !ruinsOf(t).some(({ kind }) => kind === 'granary');
  if (!isBroken || !knowsEnough(f)) return undefined;
  const { again, task } = FREE_STEP_WORDS.granary;
  const shop = t.state.blds.find(sellsFood);
  const near = shop && tileAt(t, shop.x, shop.y);
  return withTool(f, { id: 'rank-granary', say: again, task, done: false }, 'granary', near, near);
}
/** In a story too, a goal can wait and people cannot: a roof, food and the chest go before it. Only with what this story has. */
function needsFirst(f: Free): GuideStep | undefined {
  const { t } = f;
  if (playOf(t)?.book.state !== 'open' || playOf(t)?.book.letter) return undefined;
  const road = burntPlace(t) ?? tentsFirst(t);
  if (road) return road;
  const hunger = hungerOf(f);
  const step = hunger && warns(f, 'hunger', hunger);
  const has = (tool: GuideStep['tool']) =>
    !tool || tool === 'street' || (freePlayTools(t) as string[]).includes(tool);
  if (step && canDo(step) && has(step.tool) && (step.offers ?? []).every(({ tool }) => has(tool)))
    return foodOnCredit(f, step);
  return undefined;
}
/** The story has its own days and its own way out of a debt, so its guide goes before a word about the chest. */
function guideOfStory(f: Free): GuideStep | null {
  const { t } = f;
  const step = needsFirst(f) ?? scenarioGuide(t);
  return step || f.money >= CREDIT / 2 ? step : (wakeAdvice(t) ?? closeAdvice(t) ?? inDebt(f));
}
function nextStep(t: Town): GuideStep | null {
  const { freePlay } = t.state;
  if (!freePlay) return null;
  if (freePlay.scenario) return guideOfStory(freeOf(t, freePlay));
  if (freePlay.ruined) return null;
  // The clock stands. Nobody can be hungry or earn a coin before the next episode begins.
  if (freePlay.saga && waitsForStory(t)) return sagaGuide(t);
  const f = freeOf(t, freePlay);
  // A saga has its own guide, and that one goes before the tents.
  const road = breadRoad(f) ?? (freePlay.saga ? undefined : tentsFirst(t, true));
  if (road) return road;
  // They wait out there for one word, and the sign writer cannot say it.
  if (!freePlay.saga && !isHard(f) && asksAtSea(t))
    return { id: 'boats', say: SEA_GUIDE.say, task: SEA_GUIDE.task, place: roadstead(t), done: false };
  // In a saga hunger goes first, and in a debt what brings coins goes before a task that costs some. Then the story, and then what a free town is told.
  const story = freePlay.saga ? sagaGuide(t) : null;
  if (story && (!isPressing(f, story) || goesFirst(f, story))) return story;
  // The episode is lost. The page of the loss asks what comes now, and nobody gives advice beside it.
  if (freePlay.saga?.book.state === 'lost') return null;
  const step = freeStep(f);
  // Without coins only what brings coins is worth a word before the story, and nothing that costs some.
  if (freePlay.saga && f.food > FOOD_WARNING.last && f.money < 0 && !(step && ABOUT_COINS.includes(step.id)))
    return story && !story.tool ? story : { ...spared(f), id: 'debt' };
  return step?.tool && isToolHidden(t, step.tool) ? null : step;
}
const ABOUT_COINS = ['hunger', 'earn', 'debt'];
/** Fish lies in the boats until there is a granary, so that is the way out of hunger. And a feast does not wait for coins. */
const goesFirst = (f: Free, story: GuideStep) =>
  story.tool === 'granary' || (f.food > FOOD_WARNING.last && isFeastNear(f.t));
/** Hunger, or an empty chest. */
const isHard = (f: Free) => f.people > 0 && (f.food <= FOOD_WARNING.last || f.money < 0);
const isPressing = (f: Free, story: GuideStep) => isHard(f) && (f.food <= FOOD_WARNING.last || !!story.tool);
function freeStep(f: Free): GuideStep | null {
  const { t, book: freePlay } = f;
  if (knowsEnough(f)) return rankStep(f);
  const step = firstOpen(f, freePlay, FREE_STEPS, RULES);
  if (!step) return null;
  const isAfter = (id: FreeStepId) =>
    FREE_STEPS.indexOf(step) >= FREE_STEPS.findIndex((one) => one.id === id);
  const hunger = isAfter('store') && hungerOf(f);
  const again = !hunger && isAfter('conduit') && wakeAdvice(t);
  const close = !hunger && isAfter('conduit') && losesCoins(f) && closeAdvice(t);
  const earns = !hunger && isAfter('conduit') && earnMore(f);
  if (hunger) return foodOnCredit(f, warns(f, 'hunger', hunger));
  const tents = tentsFirst(t);
  if (tents) return tents;
  if (again) return again;
  if (close) return close;
  if (earns) return warns(f, 'earn', earns);
  const look = RULES[step.id].look(f);
  const guide = saysAt(freePlay, step.id, FREE_STEP_WORDS[step.id], look);
  if (step.id === 'trade') guide.good = toSell(t)[0];
  if (GRAIN_TASKS.includes(look.task ?? '')) guide.good = 'grain';
  if (step.id === 'land') {
    guide.task = mapWords(t).choice;
    guide.offers = offersOf(t, OFFERS[t.map.key] ?? ANY_OFFER);
    return guide;
  }
  if (step.id === 'eat' && !look.tool) {
    guide.offers = offersOf(t, FOOD_OFFERS[t.map.key] ?? []);
    // No land is left for it. Then grain comes from a partner, or there is nothing to say.
    if (!guide.offers.length) Object.assign(guide, { task: FREE_HUNGER.buy, good: 'grain' });
    else guide.task = choiceOf(guide.offers, false) ?? guide.task;
    return guide;
  }
  const place = look.place ?? ('place' in step ? placeOf(t, step.place) : undefined);
  const tool = look.tool === null ? undefined : (look.tool ?? ('tool' in step ? step.tool : undefined));
  return withTool(f, guide, tool, look.place, place);
}
/** A field brings nothing before its harvest, and ten people want their wages until then. So while one house waits for its first harvest
 * nobody begins the next, and the chest keeps the wages of some weeks. Hunger of today wants grain from a partner. */
export const mayBegin = (f: Free, offer: LandOffer) =>
  !knowsEnough(f) ||
  (!(offer.tool === 'farmhouse' && waitsForHarvest(f.t)) &&
    f.money - landPrice(f.t, offer) >= chestOf(f.t) / 4);
const choiceOf = (offers: NonNullable<GuideStep['offers']>, isShort: boolean) =>
  foodChoice(
    offers.map(({ tool }) => tool as Kind),
    isShort,
  );
/** Hunger and an empty chest. */
function warns(f: Free, id: 'hunger' | 'earn', look: Look): GuideStep {
  const { say } = id === 'hunger' ? FREE_HUNGER : FREE_EARN;
  const guide: GuideStep = { id: look.id ?? id, say, task: look.task!, done: false };
  if (look.good) guide.good = look.good;
  if (GRAIN_TASKS.includes(guide.task)) guide.good = 'grain';
  if (guide.task === FREE_HUNGER.more) {
    guide.offers = goodOffers(f.t, FOOD_OFFERS[f.t.map.key] ?? []).filter((offer) => mayBegin(f, offer));
    guide.task = choiceOf(guide.offers, true) ?? guide.task;
  }
  return withTool(f, guide, look.tool ?? undefined, look.place, look.place);
}
/** The free land around a farmhouse, sown with wheat. */
export const priceOfTiles = (t: Town, house: Bld) => restOf(t, house.id, 'wheat').length * CROPS.wheat.coins;
function priceOf(t: Town, { tool, offers, coins }: ActLook): number {
  const costs = (offers ?? []).map((offer) => landPrice(t, offer));
  if (costs.length) return Math.min(...costs);
  if (coins) return coins;
  if (tool === 'garden') return GARDEN_PRICE;
  if (!tool || !(tool in BUILDINGS)) return 0;
  return BUILDINGS[tool as Kind].cost * (tool === 'plot' ? PLOTS_AT_ONCE : 1);
}
/** What always speaks comes first. Then the act that this month asks for the next rank. */
function rankStep(f: Free): GuideStep | null {
  const { t, book } = f;
  const hunger = hungerOf(f);
  if (hunger) {
    // The land that rested because he said so costs one click. Another farm costs coins and a year.
    const rested = (book.rank ?? 0) >= 3 && f.food < FOOD_WARNING.first && openAgain(f);
    if (rested) return rested;
    // Every cart comes home empty now and then: then more food goes before one more look at the shop.
    const more = hunger.tool !== 'food' && isTight(t) ? moreFood(f) : undefined;
    if (more && canDo(more))
      return foodOnCredit(f, { ...warns(f, 'hunger', more), good: more.good, offers: more.offers });
    const shop = nextRankDef(t)?.deed === 'table' ? hungryStreet(f, hunger.task) : foodWithinReach(f);
    if (shop) return shop;
    const usual = warns(f, 'hunger', hunger);
    if (
      canDo(usual) &&
      (usual.task !== RIVER_TASK || (book.rank ?? 0) < 3) &&
      (nextRankDef(t)?.deed !== 'comfort' || usual.tool || usual.good || usual.offers?.length)
    )
      return foodOnCredit(f, usual);
    // "Wait" helps nobody for a year, and a choice without anything to choose helps nobody at all.
    const help = hungerHelp(f);
    // In a lean season the usual search can open a new street for deliveries.
    // While saving for the baths, spend a safe surplus only on a site the cart can reach.
    if (
      nextRankDef(t)?.deed === 'comfort' &&
      f.food >= FOOD_WARNING.clear &&
      !kindsOf(t, 'baths').length &&
      !kindsOf(t, 'largeBaths').length &&
      help?.tool === 'granary' &&
      help.place !== undefined
    ) {
      const offer = closerGranary(f, help.place, help.task!);
      if (offer) return offer;
    } else if (help)
      return foodOnCredit(f, { ...warns(f, 'hunger', help), good: help.good, offers: help.offers });
    if (f.food <= FOOD_WARNING.last) return usual;
  }
  const tents = tentsFirst(t);
  if (tents) return tents;
  // Where no street can come the sign on the map and the ledger say so, and he goes on.
  const cut = t.state.blds.find(
    (b) =>
      b.kind !== 'plot' &&
      b.kind !== 'conduit' &&
      !b.site &&
      // Stakes cost nothing and ask for nothing: a street comes when the work begins.
      !isStaked(b) &&
      isCutOff(t, b) &&
      missingStreet(t, b) < Number.POSITIVE_INFINITY,
  );
  if (cut) {
    const { say, task } = CUT_OFF;
    const { place } = streetTo(t, cut);
    return { id: 'cutOff', say, task: task(cut.kind), tool: 'street', place, done: false };
  }
  // What he asked to rest comes back as soon as somebody waits for it, also below zero: it costs wages, and it brings more.
  const again = ((book.rank ?? 0) >= 3 ? openAgain(f) : undefined) ?? wakeAdvice(t);
  if (again) return again;
  const close = losesCoins(f) && closeAdvice(t);
  if (close) return close;
  const earns = earnMore(f);
  const earning = earns && warns(f, 'earn', earns);
  if (
    earning &&
    (f.money >= 0 || isFree(earning)) &&
    (nextRankDef(t)?.deed !== 'comfort' || !earns?.tool || canDo(earning))
  )
    return earning;
  // Below zero nothing is asked that costs coins, and he is never silent.
  if (f.money < 0) return { ...spared(f), id: 'debt' };
  const next = nextRankDef(t);
  if (next?.deed === 'comfort') return payable(f, goodStreet(f));
  if (!next) return ownAim(f);
  if (!book.corner || !isAct(book.corner.act)) return null;
  const look = lookForGuide(f, book.corner.act);
  if (next.deed === 'table') {
    const table = tableGuide(f, look);
    if (table) return table;
  }
  // What has no place is no task. He names the house that makes room for it, or he does something else for one of these doors.
  if (look.noRoom) return roomOrHelp(f, book.corner.act);
  const guide: GuideStep = {
    id: look.id ?? `rank-${book.corner.act}`,
    say: RANK_ACT_SAYS[next.id],
    task: look.done ? RANK_ACT_WORDS.settles : look.task!,
    done: false,
    ...(look.good && { good: look.good }),
    ...(look.offers && { offers: look.offers }),
  };
  if (look.done) return t.month() > book.corner.month ? (localBakery(f) ?? null) : null;
  const price = priceOf(t, look);
  // Where the rank asks for trade, a workshop earns the coins of the reserve back. So it needs only half of it.
  const isTrade = book.corner.act === 'make' && openSteps(t).some(({ what }) => what === 'trade');
  const kind = look.tool && look.tool in BUILDINGS ? (look.tool as Kind) : undefined;
  const year = kind && !earnsItsWages(kind) ? yearShort(t, kind) : 0;
  const kept = Math.max(year, isTrade ? chestOf(t) / 2 : chestOf(t));
  if (price && f.money < price + kept) return spared(f, price + kept, look);
  const said = withTool(f, guide, look.tool ?? undefined, look.place, look.place);
  if (look.isExact && said.tool === look.tool) said.place = look.place;
  return said;
}
/** It stands there already, and only its stages are missing: the next one by its name, or what the builders wait for. */
function nextStage(f: Free, step: GuideStep, b: Bld): GuideStep {
  const look = stageLook(f.t, b);
  const place = tileAt(f.t, b.x, b.y);
  const isIdle = !b.site && !b.work!.running && look?.tool !== 'street';
  const stage = isIdle ? stagesOf(f.t, b)[b.work!.done] : undefined;
  if (stage && f.money < stage.coins) return spared(f, stage.coins);
  const name = stage && STAGES[stage.id]?.name;
  const task = name ? SAGA_WORDS.begin(buildingCalled(b.kind), name.toLowerCase()) : look?.task;
  return {
    ...step,
    tool: look?.tool,
    place: look?.place ?? place,
    task: task ?? step.task,
    ...(look?.good && { good: look.good }),
  };
}
/** An aim has time. A building for it waits until the wages of a year are there. */
function ownAim(f: Free): GuideStep | null {
  const step = aimGuide(f.t);
  const kind = step?.tool && step.tool in BUILDINGS ? (step.tool as Kind) : undefined;
  if (!step || !kind) return step;
  const begun = kindsOf(f.t, kind).find((b) => b.work && b.work.done < stagesOf(f.t, b).length);
  if (begun) return nextStage(f, step, begun);
  if (!canPayYear(f.t, kind)) return spared(f, BUILDINGS[kind].cost + yearShort(f.t, kind));
  // Its place, and first the street to it if there is none.
  const placed = withTool(f, { ...step, tool: undefined }, kind, undefined, undefined);
  if (placed.place !== undefined) return placed;
  // A port stands far from the homes, where the shore is right for it.
  const [site] = buildSites(f.t, kind);
  if (site !== undefined) return { ...step, place: site };
  const family = f.t.state.blds.find((b) => b.kind === 'family');
  const near = family ? tileAt(f.t, family.x, family.y) : f.t.map.gate;
  const [far] = nearPlaces(f.t, near, wantedOf(f.t, kind));
  if (!far) return step;
  return { ...step, tool: 'street', place: far.street.at(-1), task: FREE_STREET(inSentence(kind)) };
}
/** The best street can wait too, until the wages of a year for what it asks are there. */
function payable({ t }: Free, step: GuideStep): GuideStep {
  const kind = [step.tool, ...(step.offers ?? []).map(({ tool }) => tool)].find(
    (one) => one && one in BUILDINGS,
  );
  if (!kind || canPayYear(t, kind as Kind)) return step;
  const wanted = BUILDINGS[kind as Kind].cost + yearShort(t, kind as Kind);
  return { id: 'good-street', say: step.say, task: STREET_WORDS.save(Math.ceil(wanted)), done: false };
}
/** Words only, or goods to sell: nothing to pay for. */
const isFree = ({ tool, offers }: GuideStep) => !tool && !offers?.length;
/** A new farmhouse costs wages for months before it brings anything. With a low chest nobody begins one more until the
 * harvest of this summer is in, and until each new house has had its first. */
const waitsForHarvest = (t: Town) =>
  kindsOf(t, 'farmhouse').some((b) => !b.paused && !fieldsOf(t, b.id).some((tile) => fieldAt(t, tile)!.cut));
/** An urgent offer can come again within days. Count the road and seed before offering land on credit. */
function foodOnCredit(f: Free, step: GuideStep): GuideStep {
  if (f.money >= 0 || !step.offers?.length) return step;
  if (!waitsForHarvest(f.t)) {
    const offers = step.offers.filter((offer) => f.money - landPrice(f.t, offer) >= CREDIT / 2);
    if (offers.length) return { ...step, offers };
  }
  return { ...spared(f), id: 'debt' };
}
/** The chest is too low. He names the goods to buy less of or to sell, and only then he says "wait". */
function spared(f: Free, wanted?: number, look?: ActLook): GuideStep {
  const { say, first } = FREE_POOR;
  for (const act of ['less', 'sell'] as const) {
    const { task, good } = lookOf(f, act);
    // The loom needs this wool. Else the chapter of the street would stop the sale again at once.
    const isForLoom = act === 'sell' && good === 'wool' && nextRankDef(f.t)?.deed === 'comfort';
    if (good && !isForLoom) return { id: `rank-${act}`, say, task: task!, good, done: false };
  }
  // Food from a trader costs its coins each year again. So land comes before the reserve, as long as the chest can pay it.
  const land = lookOf(f, 'land');
  const offers = waitsForHarvest(f.t) ? [] : (land.offers ?? []);
  const canPay = offers.filter((offer) => landPrice(f.t, offer) <= f.money);
  if (canPay.length) return { id: 'rank-land', say, task: land.task!, offers: canPay, done: false };
  const pause = !wanted && f.money < 0 && pauseAdvice(f.t);
  if (wanted && nextRankDef(f.t)?.deed === 'table') {
    const kind = look?.tool && look.tool in BUILDINGS ? (look.tool as Kind) : undefined;
    const task = TABLE_GUIDE.save(wanted, f.money, kind);
    const place = kind && look?.isExact ? look.place : undefined;
    return { id: 'poor', say, task, place, done: false };
  }
  return { id: 'poor', say, task: wanted ? first(wanted) : debtTask(f), done: false, ...(pause || {}) };
}
/** Something is needed that the chest cannot pay, and there is only debt. */
function inDebt(f: Free): GuideStep {
  const { t } = f;
  const { say } = FREE_POOR;
  const good = toSell(t).find((one) => !hasOrder(t, one, 'sell'));
  if (good) return { id: 'poor', say, task: FREE_SELL(GOOD_NAMES[good].toLowerCase()), good, done: false };
  return { id: 'poor', say, task: debtTask(f), done: false, ...(pauseAdvice(t) ?? {}) };
}
/** Nothing to sell and nothing to close: then the debt ends by itself, or he can only name the taxes. */
function debtTask({ t, money }: Free) {
  const months = money < 0 ? endOfDebt(t) : undefined;
  return months ? FREE_POOR.climbs(months) : FREE_POOR.nothing;
}
/** The tool, the price, the hands and the place that go with a task. "asked" is the place that the task itself names. */
function withTool(
  f: Free,
  guide: GuideStep,
  wanted: GuideTool | undefined,
  asked: number | undefined,
  usual: number | undefined,
): GuideStep {
  const { t } = f;
  // One more workshop beside one without hands only stands still too.
  const hands = wanted && handsFirst(f, wanted);
  if (hands) Object.assign(guide, { id: 'hands', task: hands.task });
  const tool = hands ? (hands.tool ?? undefined) : wanted;
  if (tool) guide.tool = tool;
  // He never talks anybody into debt.
  const cost = tool && tool in BUILDINGS ? BUILDINGS[tool as Kind].cost : 0;
  const paysBack = cost <= SMALL_COST && f.money - cost > CREDIT / 2;
  if (cost > f.money && !paysBack && f.homes.length && cost) {
    if (tool === 'bakery' && !knowsEnough(f) && !waitsForHarvest(t)) {
      const order = saveForBread(f);
      if (order) return order;
    }
    if (f.money < 0) return inDebt(f);
    const { say, task } = FREE_POOR;
    return { id: 'poor', say, task: task(cost, inSentence(tool as Kind)), done: false };
  }
  // Its price is there, and the wages of a year are not.
  const kind = tool && tool in BUILDINGS ? (tool as Kind) : undefined;
  if (kind && knowsEnough(f) && !canPayYear(t, kind)) return spared(f, cost + yearShort(t, kind));
  const place = hands ? hands.place : (asked ?? (tool && landOf(t, tool)) ?? usual);
  if (place === undefined && !tool) return guide;
  if (!tool || !(tool in BUILDINGS)) {
    if (place !== undefined) guide.place = place;
    return guide;
  }
  // The marker stands where the building can really stand. More homes may go anywhere.
  if (tool === 'plot' && place === undefined) return guide;
  const spot = spotFor(t, tool as Kind, place ?? t.map.places.family ?? t.map.gate);
  if (!spot) {
    const room = nextRankDef(t)?.deed === 'table' && roomAtTable(f, tool as Kind, place);
    if (room) return room;
    // Without a marker he would build where it helps nobody, and be asked again. The first steps are still about any place.
    const home = place === undefined ? undefined : t.bld(t.buildingAt[place]);
    if (knowsEnough(f) && home?.kind === 'plot') return makeRoom(t, tool as Kind, home);
    if (!knowsEnough(f)) return guide;
    return roomOrHelp(f, tool) ?? { ...guide, task: RANK_ACT_WORDS.settles, tool: undefined };
  }
  guide.place = spot.tile;
  if (spot.street)
    Object.assign(guide, {
      // A street that is drawn to the building itself would lie on its ground.
      place: endOfStreet(t, tool as Kind, spot.tile) ?? spot.tile,
      tool: 'street',
      task: (spot.overRiver ? FREE_STREET_OVER : FREE_STREET)(inSentence(tool as Kind)),
    });
  return guide;
}

// ---------- deeds ----------
function enoughOnRound(t: Town, goal: number, counts: (home: Bld) => boolean) {
  for (const beat of t.state.beats) {
    let count = 0;
    for (const id of homesOfRound(t, beat)) if (counts(t.bld(id)!) && ++count >= goal) return true;
  }
  return false;
}
const isComfortable = (b?: Bld) => !!b?.live && b.q >= BEST_QUALITY;

const DEED_DONE: Record<FreeDeed, (f: Free) => boolean> = {
  barge: ({ t }) => t.state.walkers.some((w) => w.job === 'barge'),
  shearing: ({ t }) => flow(t, 'wool').made > 0,
  oaks: ({ t }) =>
    kindsOf(t, 'pigs').some((b) => !b.site && b.staffed && (b.land?.length ?? 0) >= HERDS.pigs.tiles),
  bridge: ({ t }) => crossingsOf(t).some((c) => c.kind.startsWith('timber') && isOpenCrossing(c)),
  table: ({ homes }) => homes.some((home) => foodsInPantry(home) >= FREE_DEED_COUNTS.foods),
  comfort: ({ t }) => enoughOnRound(t, FREE_DEED_COUNTS.homes, isComfortable),
  handsome: ({ t }) => enoughOnRound(t, FREE_DEED_COUNTS.handsome, (home) => home.q >= HANDSOME),
  years: ({ monthsIn }) => monthsIn >= FREE_DEED_COUNTS.years * 12,
};

// ---------- what he paints ----------
/** The building that a hint is about. */
const poorHerd = ({ t }: Free) =>
  t.state.blds.find(
    (b) =>
      (b.kind === 'pigs' || b.kind === 'sheep') &&
      !b.site &&
      (b.land?.length ?? 0) < HERDS[b.kind].tiles * POOR_HERD,
  );
function poorLanding({ t }: Free) {
  // Only the way over the water counts here. That a landing has no hands, or shares its fish, is said on its panel.
  return kindsOf(t, 'landing').find((b) => {
    const fishery = fisheryAt(t, b);
    return !b.site && !b.paused && (fishery ? fishAt(fishery.steps) : 0) < POOR_FISHING;
  });
}
/** A store that refuses what somebody waits to bring or to fetch. */
function refusal({ t }: Free): { store: Bld; text: string } | undefined {
  for (const good of t.rules.goods) {
    const store = refuserOf(t, good);
    if (!store) continue;
    const text = WAITING.refuses(store.kind, good);
    if (t.state.blds.some((b) => b.kind !== 'plot' && waiting(t, b) === text)) return { store, text };
  }
  return undefined;
}
const firstHandsome = (f: Free) => f.homes.find((b) => b.q >= HANDSOME);
const hadGood = ({ t }: Free, good: 'fish' | 'pork' | 'cloth') => flow(t, good).made > 0;

/** Once a month he looks, and only in a month in which nobody else wants something. */
function mayTeachDitches({ t, book, food }: Free) {
  if (!t.rules.water || t.state.tick % MONTH !== 1 || t.month() < DITCH_HINT.months) return false;
  if (food < DITCH_HINT.food || book.irrigation?.ditches.length) return false;
  const isAsked = book.order?.state === 'asked' || book.council?.state === 'asked';
  const isBusy = [...book.queue, ...book.wall].some(
    ({ kind, tick }) => kind !== 'news' && Math.floor(tick / MONTH) === t.month(),
  );
  return !isAsked && !isBusy && ditchesFor(t).length > 0;
}

/** The word may wait a month for its turn on the wall. */
const isJustOver = (t: Town) => {
  const months = monthsSinceDry(t) - DROUGHT.months;
  return months >= 0 && months < 3;
};
/** So much of it must lie before anybody speaks of it. */
const growsWheat = (t: Town) =>
  Object.values(t.state.freePlay?.fields ?? {}).some(({ crop, farm }) => farm && crop === 'wheat');
const hasGrainFields = (t: Town) =>
  Object.values(t.state.freePlay?.fields ?? {}).some(
    ({ crop, farm }) => farm && CROPS[crop].good === 'grain',
  );
/** He speaks of the hill when the card of a press would not say "Too early": there is bread, and enough stays in the chest. */
const canWaitForWine = (t: Town) => {
  const { press, coins } = PLANTS.vine;
  return !waitOfPress(t, 'winePress', BUILDINGS[press].cost + GROVE.most * coins).worry;
};

const WHEN: Partial<Record<FreeEventId, (f: Free) => boolean>> = {
  foodFirst: (f) => f.people > 0 && f.food <= FOOD_WARNING.first,
  foodLast: (f) => f.people > 0 && f.food < FOOD_WARNING.last,
  credit: (f) => f.money < 0,
  locked: (f) => f.money < CREDIT,
  nearRuin: (f) => f.money < MONEY_WARNING.last && !levelRules(f.t).isSafe,
  winterRoad: ({ t }) => levelRules(t).roadShut.length > 0,
  // A look ahead takes a moment, so it is there once a month. In the first months everybody spends more than he earns.
  coinsLast: (f) =>
    f.t.state.tick % MONTH === 1 &&
    f.people > 0 &&
    f.t.month() >= 6 &&
    (coinsLast(f.t) ?? 99) <= COINS_WARNING,
  secondCrop: ({ t }) => !!idleAfterHarvest(t),
  // Who has no grain in the ground does not have to hear it.
  drySpring: ({ t }) => isDrySpring(t) && hasGrainFields(t),
  rainBack: ({ t }) => isJustOver(t) && hasGrainFields(t),
  mixedLoaf: ({ t }) => loafAsked(t),
  snow: ({ t }) => snowNow(t) >= SNOW_LIES,
  stormOver: ({ t }) => isStormJustOver(t),
  riverRises: ({ t }) => riverNow(t) === 'rises',
  riverGone: ({ t }) => isRiverJustGone(t),
  barleyLeft: ({ t }) => t.rules.barley && isBarleyLeft(t),
  goldSand: ({ t, month, people }) => month === 11 && people >= PEOPLE_FOR_GOLD && couldWash(t),
  brewhouse: ({ t }) => t.rules.beer && !kindsOf(t, 'brewhouse').length,
  firstBeer: ({ t }) => t.rules.beer && kindsOf(t, 'plot').some((b) => !!b.beer),
  brickyard: ({ t }) => greatsOf(t).some((b) => !isStaked(b) && !isFinished(b)) && !hasBricks(t),
  noLand: (f) => !!poorHerd(f),
  farFish: (f) => !!poorLanding(f),
  refuses: (f) => !!refusal(f),
  // It speaks of his cart. Who comes only by boat has none, and on Stern no cart comes in winter: he has said so in September.
  quayWinter: ({ t, month }) =>
    !levelRules(t).roadShut.length &&
    (month >= 11 || month <= 2) &&
    kindsOf(t, 'quay').some((b) => !b.site) &&
    !partnersOf(t.map).some((one) => t.rules.partners[one].onlyBoat),
  limit: ({ t }) => exportsLeft(t) < 1,
  carts: ({ t }) => t.state.tick % MONTH === 1 && missOnlyQuiet(t).length >= CARTS_WARNING,
  ditch: (f) => mayTeachDitches(f),
  hillVines: ({ t }) =>
    hasVines(t) &&
    // The first wheat is in, and nobody has thought of the hill himself.
    kindsOf(t, 'farmhouse').some(({ bits }) => bits) &&
    !t.listOf('presses', PRESSES).length &&
    hillNear(t) !== undefined &&
    canWaitForWine(t),
  // The first block lies in a store, so the street tool can use it.
  stone: ({ t }) => t.rules.stone && t.listOf('store', ['store']).some((b) => has(b, 'stone') >= LOAD),
  stoneFull: ({ t }) => !!yardAtRest(t),
  marketHall: ({ t }) => isNews(t, 'marketHall'),
  aqueduct: ({ t }) => isNews(t, 'aqueduct'),
  largeBaths: ({ t }) => isNews(t, 'largeBaths'),
  // A wish, and no step to a rank: so he only speaks of it, and the corner never asks for it.
  theatre: ({ t, homes, people }) =>
    t.rules.theatre &&
    people >= THEATRE.people[0] &&
    !kindsOf(t, 'theatre').length &&
    homes.filter((home) => theatreWish(t, home) === 'wishes').length >= HOMES_FOR_THEATRE,
  // The first Decent homes stand, and the chest can pay for a little more than bread.
  gardens: (f) =>
    !!f.book.pleasant &&
    f.decentHomes >= HOMES_FOR_GARDENS &&
    f.money >= COINS_TO_SPARE &&
    !f.book.pieces?.length,
  districts: (f) => f.t.rules.blocks && f.people >= PEOPLE_FOR_DISTRICTS,
  oneMore: (f) =>
    f.t.rules.handsome &&
    !!f.book.pleasant &&
    f.money >= COINS_TO_SPARE &&
    f.homes.filter(isComfortable).length >= FREE_DEED_COUNTS.homes,
  name: (f) => !!firstHandsome(f),
  arrival: (f) => f.homes.length > 0,
  vine: (f) => f.homes.some((b) => b.q >= 1 && b.calm >= SETTLE_MONTHS),
  gravel: ({ t }) => t.state.roads.some((road) => road >= 2),
  fish: (f) => hadGood(f, 'fish'),
  pork: (f) => hadGood(f, 'pork'),
  cloth: (f) => hadGood(f, 'cloth'),
  boatsHome: ({ t }) => kindsOf(t, 'landing').some((b) => !b.site),
  woodGone: ({ book }) => Object.keys(book.felled).length >= 6,
  twoHundred: (f) => f.people >= 200,
};
/** The same warning may come again after all was well for a while. */
const AGAIN: Partial<Record<FreeEventId, (f: Free) => boolean>> = {
  drySpring: ({ t }) => !isDrySpring(t),
  rainBack: ({ t }) => !isJustOver(t),
  mixedLoaf: ({ t }) => !t.state.freePlay!.loaf,
  stormOver: ({ t }) => !isStormJustOver(t),
  riverRises: ({ t }) => !isRiverUp(t),
  riverGone: ({ t }) => !isRiverJustGone(t),
  foodFirst: (f) => f.food > FOOD_WARNING.clear,
  foodLast: (f) => f.food > FOOD_WARNING.clear,
  credit: (f) => f.money > MONEY_WARNING.clear,
  locked: (f) => f.money > MONEY_WARNING.clear,
  nearRuin: (f) => f.money > MONEY_WARNING.clear,
  coinsLast: (f) => f.t.state.tick % MONTH === 1 && f.money > 0 && coinsLast(f.t) === undefined,
};
/** Only true as long as the town is like this. */
const OF_THE_MOMENT: FreeEventId[] = [
  ...(['foodFirst', 'foodLast', 'credit', 'locked', 'nearRuin'] as const),
  ...([
    'secondCrop',
    'drySpring',
    'mixedLoaf',
    'snow',
    'riverRises',
    'riverGone',
    'stormOver',
    'barleyLeft',
    'goldSand',
    'brewhouse',
    'brickyard',
    'noLand',
    'farFish',
    'refuses',
    'quayWinter',
  ] as const),
];

function lineOf(f: Free, id: FreeEventId): string {
  if (id === 'riverRises' && f.book.scenario && f.book.flood?.last === HIGH_WATER.second)
    return WATER_LINE.steps(floodBill(f.t));
  if (id === 'quayWinter' || id === 'winterRoad') {
    const untilNovember = BOATMAN.lights - f.month - (f.month <= 2 ? 12 : 0);
    const sails = [0, 1, 2, 3].map((after) => bargeSails(f.t, untilNovember + after));
    const last = sails.includes(false) ? sails.indexOf(false) : sails.length;
    if (last && favourRuns(f.t, 'portunus', f.t.month() + untilNovember + last - 1))
      return WINTER_BY_PORTUNUS(MONTH_NAMES[(BOATMAN.lights + last - 2) % 12], id === 'winterRoad');
    if (sails[0]) return id === 'winterRoad' ? STERN_WINTER_WITH_LAMP : QUAY_WINTER_WITH_LAMP;
  }
  const springGrain = (id === 'foodFirst' || id === 'foodLast') && grainWaits(f.t);
  if (id === 'foodLast' && springGrain) return WINTER_WORDS.keepFood;
  if (
    id === 'foodLast' &&
    grainByBoat(f.t) &&
    isNextVisitShut(f.t, grainSellerOf(f.t.map), !!quayOfBarge(f.t))
  )
    return withPartners(f.t.map, FOOD_BY_CART);
  if (id === 'stoneFull' && isWinterBreak(f.t)) return WINTER_WORDS.stone;
  const line = FREE_LINES[id];
  const partners = partnersOf(f.t.map);
  const idle = id === 'secondCrop' ? idleAfterHarvest(f.t) : undefined;
  const seller =
    id === 'foodFirst' &&
    !springGrain &&
    partners.find(
      (partner) =>
        mostLoads(f.t, partner, 'grain', 'buy') &&
        !(f.t.rules.partners[partner].onlyBoat && isNextVisitShut(f.t, partner, !!quayOfBarge(f.t))),
    );
  const numbers = () => ({
    food: f.food,
    grainSeller: seller ? PARTNER_NAMES[seller] : undefined,
    springGrain,
    refusal: refusal(f)?.text ?? '',
    coins: Math.max(1, coinsLast(f.t) ?? 12),
    exports: mostExports(f.t),
    hasRock: hasRock(f.t),
    sellsStone: hasOrder(f.t, 'stone', 'sell'),
    idle: {
      until: MONTH_NAMES[(idle?.until ?? 3) - 1],
      crop: CROP_NAMES[idle?.crop ?? 'beans'],
      months: idle?.months ?? 0,
    },
    family: familyName(firstHandsome(f)?.family ?? 0),
    dry: {
      crop: CROP_NAMES[growsWheat(f.t) ? 'wheat' : 'millet'],
      barley: !!f.book.barley,
      isAlps: isFirstBelowTheAlps(f.t),
    },
    storm: { trees: f.book.storm?.trees ?? 0, coins: f.book.storm?.paid ?? 0 },
    river:
      id === 'riverRises' || id === 'riverGone'
        ? {
            buildings: id === 'riverRises' ? onLowGround(f.t).length : 0,
            coins: id === 'riverGone' ? (f.book.flood?.paid ?? 0) : floodBill(f.t),
          }
        : undefined,
  });
  return withPartners(f.t.map, typeof line === 'string' ? line : line(numbers()));
}
function placeOfEvent(f: Free, id: FreeEventId): number | undefined {
  if (id === 'hillVines') return hillNear(f.t);
  if (id === 'goldSand') return placeOfGold(f.t.map);
  const b =
    id === 'secondCrop'
      ? f.t.bld(idleAfterHarvest(f.t)?.farm)
      : id === 'noLand'
        ? poorHerd(f)
        : id === 'farFish'
          ? poorLanding(f)
          : id === 'refuses'
            ? refusal(f)?.store
            : id === 'name'
              ? firstHandsome(f)
              : id === 'carts'
                ? missOnlyQuiet(f.t)[0]
                : id === 'ditch'
                  ? ditchesFor(f.t)[0]?.field
                  : id === 'stoneFull'
                    ? yardAtRest(f.t)
                    : undefined;
  return b && tileAt(f.t, b.x, b.y);
}

const isTrue = (f: Free, notice: Notice) => {
  const { key } = notice;
  if (key.startsWith('trust-warn-')) {
    const year = f.book.trust;
    if (!year?.warning || warningKey(year.warning) !== key || year.winter >= MONTH) return false;
    const home = warnedHome(f.t);
    return !!home && home.at.water === undefined;
  }
  if (key.startsWith('waiting-')) {
    const river = f.book.scenario?.river;
    return !!river && key === `waiting-${river.years}` && !!(river.fish || river.pottery);
  }
  if (isCouncilNotice(key)) return stillAsking(f.t, key);
  if (key.startsWith('order-asked-')) return stillOrdering(f.t, key);
  if (key === 'patron-land') return !!landRequest(f.t);
  if (key === 'patron-walk') return !!walkRequest(f.t);
  if (key === 'elite-gift') return !!giver(f.t);
  if (key.startsWith('pedlar-')) return !!pedlarOffer(f.t);
  if (key === 'plate-offer') {
    const gift = f.book.bench;
    return gift?.offered === f.t.month() && !gift.placed && !gift.ending;
  }
  if (isFavourNotice(key) || isKilnReminder(key)) return isFavourOpen(f.t, key);
  if (isNewsNotice(key)) return isNewsTrue(f.t, key);
  if (key.startsWith('tax-')) return isTaxNoticeTrue(f.t, key);
  if (key.startsWith('fire-')) return fireNoticeTrue(f.t, notice);
  if (isDeckNotice(key)) return !!deckOf(f.t, key);
  const id = OF_THE_MOMENT.find((one) => one === key);
  return !id || (WHEN[id]?.(f) ?? true);
};
/** May this notice still be shown, or has the town changed? */
export const isFreeNoticeTrue = (t: Town, notice: Notice) =>
  !t.state.freePlay || isTrue(freeOf(t, t.state.freePlay), notice);
/** The months of food are those of the top bar, also when the notice waited. */
export function freeNoticeNow(t: Town, notice: Notice): string {
  const { key, text } = notice;
  if (key.startsWith('trust-warn-') && !timeForShift(t)) return WORK_WORDS.warnLate;
  const winterPrice = winterPriceNotice(t, key);
  if (winterPrice) return winterPrice;
  const { freePlay } = t.state;
  if (!freePlay) return text;
  if (key === 'quayWinter' && freePlay.visits) return lineOf(freeOf(t, freePlay), key);
  if (key.startsWith('winterRoad-') && freePlay.visits) {
    const f = freeOf(t, freePlay);
    const { month, year } = f;
    const winterYear = month <= 2 ? year - 1 : year;
    if (key === `winterRoad-${winterYear}`) return lineOf(f, 'winterRoad');
  }
  if (key !== 'foodFirst' && (key !== 'foodLast' || !(levelRules(t).roadShut.length || grainByBoat(t))))
    return paintedWords(t, notice);
  const f = freeOf(t, freePlay);
  return f.food <= FOOD_WARNING.first ? lineOf(f, key) : text;
}

/** Free play without a scenario: the order of the year, the council, the first steps and the deeds. */
function stepTasks(f: Free) {
  const { t, book: freePlay } = f;
  stepOrder(t);
  stepFavours(t);
  stepBuckets(t);
  stepCouncil(t);
  askForCoin(t);
  stepBench(t);
  stepPatron(t);
  stepEliteGift(t);
  stepAim(t);
  if (!knowsEnough(f)) markDone(f, freePlay, begunCorner(t) ? BEFORE_DECENT : BEFORE_CORNER, RULES);
  else {
    if (!freePlay.seen.includes(stepKey('decent'))) freePlay.seen.push(stepKey('decent'));
    stepCorner(f, Math.floor((t.state.tick % MONTH) / STORY_EVERY));
  }
  for (const deed of FREE_DEEDS)
    if (!freePlay.deeds.includes(deed) && DEED_DONE[deed](f))
      addDeed(t, freePlay, deed, FREE_DEED_LINES[deed].line);
}

/** Every five seconds he notes what he said. Two sentences cannot take turns for longer than that. */
const NOTES = 5 * STORY_EVERY;
/** What these lines talk the player into. An episode of a saga may not have it yet. */
const ABOUT: Partial<Record<FreeEventId, ToolName>> = {
  theatre: 'theatre',
  hillVines: 'winePress',
  stone: 'quarry',
  stoneFull: 'quarry',
  brickyard: 'camp',
};

/** One look at the town, as often as in the story. */
export function stepFreePlay(t: Town, tickOfMonth: number) {
  const { freePlay } = t.state;
  if (!freePlay || freePlay.ruined) return;
  const book = freePlay.scenario;
  if (book?.poet && book.state === 'open') stepPoet(t, book.poet);
  if (tickOfMonth !== 1 && tickOfMonth % STORY_EVERY) {
    // A kiln can fire even for the short time between two looks of the sign writer.
    const favour = freePlay.favours?.now;
    if (favour?.id === 'kilns' && favour.state === 'taken' && t.month() === favour.due - 1) stepFavours(t);
    return;
  }
  const f = freeOf(t, freePlay);
  if (checkRuin(f, freePlay)) {
    if (freePlay.saga) debtOfSaga(t);
    return;
  }
  // A scenario has its own goals, letters and guide. Only the warnings are the same. A saga has both.
  if (freePlay.scenario) stepScenario(t);
  else stepTasks(f);
  if (freePlay.saga) stepScenario(t);
  fetchFromGate(t);
  stepOtherTowns(t);
  if (freePlay.boats) giveBoats(t);
  dropOld(freePlay, (notice) => isTrue(f, notice));
  runList(f, freePlay, {
    list: freePlay.scenario ? SCENARIO_WARNINGS : [...FREE_EVENTS],
    when: (id) =>
      !(ABOUT[id] && isToolHidden(t, ABOUT[id])) &&
      // It has its own year, and the towns of a saga live a generation later.
      !(FROM_ROME.includes(id) && (freePlay.saga || freePlay.wasSaga)) &&
      (WHEN[id]?.(f) ?? true),
    again: (id) => AGAIN[id]?.(f) ?? false,
    say: (id) => ({ text: lineOf(f, id), place: placeOfEvent(f, id) }),
  });
  stepWolfVisit(t);
  paintNext(t, freePlay);
  if (tickOfMonth % NOTES === 0) noteSaid(t, foundNow(t, freeGuide));
}
