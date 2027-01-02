// bun tools/random-player.ts <seed> <steps> [--map=arretium-open|river-mouth|comum|faesulae] [--game=N].
// To replay a single town, use its opening seed and move count with the reported map and game number.
// Replay the same prefix even if the run is longer.
// A new game every few hundred moves keeps the player out of permanent bankruptcy.

import { PIECES, type PieceKind } from '../src/data/beauty';
import { BREWER } from '../src/data/beer';
import { BUILDINGS } from '../src/data/buildings';
import { RETURN } from '../src/data/episodes/four';
import { EVENTS, type EventId } from '../src/data/events';
import { FIELD_CROPS } from '../src/data/fields';
import { isGod } from '../src/data/gods';
import { isGreat } from '../src/data/greatWorks';
import { HULL_KINDS, type HullKind, isWarHull, WAR_HULLS } from '../src/data/hulls';
import { IRON } from '../src/data/iron';
import { LENDS, LOANS } from '../src/data/lenders';
import { COMUM, FREE_MAPS } from '../src/data/maps';
import { MODES } from '../src/data/modes';
import { TOWN_SHARE } from '../src/data/patron';
import { PORTER_UNITS } from '../src/data/porters';
import { DUES, POST_KINDS } from '../src/data/posts';
import { REFUND, UNDO_STEPS } from '../src/data/rules';
import { BOOKS, hasLocalGoals, scenarioOf } from '../src/data/scenarios';
import { OYSTERS, SHORE_KINDS } from '../src/data/shore';
import { MIXES } from '../src/data/silver';
import { PAVING } from '../src/data/stone';
import { RATES, TAX_CLASSES } from '../src/data/taxes';
import { DEEP, TERRAIN } from '../src/data/terrain';
import { BEAM_NAMES } from '../src/data/text/notices';
import { STONE } from '../src/data/text/stone';
import { FIRST_PROGRAMME, type Programme, SHOW_MONTHS } from '../src/data/theatre';
import { partnersOf } from '../src/data/trade';
import { WOLF } from '../src/data/visits';
import { WAR_KINDS } from '../src/data/war/pieces';
import { OUR_UNITS, UNITS } from '../src/data/war/units';
import { MONTH } from '../src/data/year';
import { pinFamily } from '../src/sim/annals';
import { freeSprings, pierOffers } from '../src/sim/aqueduct';
import { buildDesign, placePiece, removePieceAt } from '../src/sim/beautyBuildings';
import { piecesOf } from '../src/sim/beautyLayout';
import { proposeAvenue, proposeGarden, proposeLine, proposeSquare } from '../src/sim/beautyPlans';
import { answerBench, benchSites, siteKey } from '../src/sim/bench';
import { frameBlock } from '../src/sim/blockFrame';
import { buildBlock, proposeBlock } from '../src/sim/blocks';
import { hasBrewed } from '../src/sim/brewer';
import { canStrike, coinFace, coinOf, coinPictures, halveCoins, strikeCoin } from '../src/sim/coin';
import { canSign, signContract } from '../src/sim/contracts';
import {
  callCouncil,
  canAnswerCouncil,
  canCall,
  councilOf,
  doCouncilWork,
  refuseCouncil,
} from '../src/sim/council';
import { crossingAt, crossingsOf } from '../src/sim/crossingLine';
import { deckOf, isWorn } from '../src/sim/crossingSites';
import {
  buildCrossing,
  closeCrossing,
  crossingOffers,
  mendCrossing,
  removeCrossing,
} from '../src/sim/crossings';
import { buildBeds, buildFountains, proposeBeds, proposeFountains } from '../src/sim/districtPlans';
import { districtsOf, nameDistrict, removeDistrict, suggestDistrict } from '../src/sim/districts';
import { buildTrough, digDitch, layPlanks } from '../src/sim/ditches';
import { elitesOf, familyArrives, liveLevel, offersElite } from '../src/sim/elite';
import { answerGift, giver, newBook } from '../src/sim/eliteGift';
import { answerNews, canRestoreNewsAnswer, eventOf, isNewsAsked, mayAnswer } from '../src/sim/events';
import { answerFavour, askNow, favourAsked } from '../src/sim/favours';
import { fieldsOf, hasFields, layFarm, restOf, sowFields } from '../src/sim/fields';
import { riverNow } from '../src/sim/flood';
import { beginFreePlay } from '../src/sim/freePlay';
import { giantOf } from '../src/sim/giants';
import { godTemples, isOpenTemple } from '../src/sim/gods';
import { banksOfGold, hasGold, washerOf } from '../src/sim/gold';
import { waiting } from '../src/sim/goods';
import {
  gapTo,
  inside,
  neighbours,
  path,
  placeProblem,
  priceAt,
  tileAt,
  tilesIn,
  xyOf,
} from '../src/sim/ground';
import { layPress } from '../src/sim/groves';
import { isLampOffered, lightLamp } from '../src/sim/harbour';
import { doIronAct, ironAsks, oreLeft, oreOf, workAt } from '../src/sim/ironworks';
import { borrow, lend, payAll } from '../src/sim/lenders';
import { answerLoaf, loafAsked } from '../src/sim/loaf';
import { callMasons } from '../src/sim/masons';
import { nearPlaces, wantedOf } from '../src/sim/nearPlaces';
import { giveOffering } from '../src/sim/offerings';
import { answerWalk, walkRequest } from '../src/sim/patron';
import { landRequest, patronOf, refuseLand } from '../src/sim/patronHouse';
import { paveWithStone, pavingOffer } from '../src/sim/paving';
import { buyFromPedlar, pedlarOffer } from '../src/sim/pedlar';
import { hasLostGround, hasPieceLostGround, hasPits, landAt, rockFieldsOf } from '../src/sim/pitLand';
import { isPorter } from '../src/sim/porters';
import { asksDues, duesNow, POSTS, setDues } from '../src/sim/posts';
import { marketOf } from '../src/sim/prices';
import { moreStone } from '../src/sim/quarry';
import { buildQuarry, facesNow, knowsStone, proposeQuarry, yardNear } from '../src/sim/quarryPlan';
import { buildQuietStreet, remedyFor, sendersPast } from '../src/sim/quiet';
import { sawRank } from '../src/sim/rank';
import { proposeRound } from '../src/sim/rounds';
import { buildAgain, ruinsOf } from '../src/sim/ruins';
import { loadTown, saveTown } from '../src/sim/save';
import { letterNow, whyNotAnswer } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { shipsOf } from '../src/sim/ships';
import { isFullBed, mayChoose, setTakes, takeAllOysters } from '../src/sim/shore';
import { needsShore, shoreSpots } from '../src/sim/shoreSide';
import { setShow, showToday } from '../src/sim/shows';
import { startRun, stopRun, takeBack } from '../src/sim/silver';
import { orderHull, stepsOf } from '../src/sim/slip';
import { hasOrders, storeRows } from '../src/sim/stores';
import { isStormJustOver, windNow } from '../src/sim/storm';
import { tools } from '../src/sim/story';
import { setRate } from '../src/sim/taxes';
import { theatreFamilies, theatreOf, theatreProgress } from '../src/sim/theatre';
import { buildTheatre, goodSlopes, proposeTheatre, theatreNear } from '../src/sim/theatrePlan';
import { Town } from '../src/sim/town';
import { answerOrder, canAnswer, orderOfYear, smallerPledge } from '../src/sim/townOrder';
import { tradeRows } from '../src/sim/trade';
import { hirePotters, winterWork } from '../src/sim/trust';
import type { BeautyBuilding, Bld, Good, Kind, MapDef, State, TownEvent } from '../src/sim/types';
import { closeHole, isHoleOpen } from '../src/sim/visits';
import { setOctober } from '../src/sim/voyages';
import { dealPieces, dropBand, formBand } from '../src/sim/war/bands';
import { finishFight, tellBands } from '../src/sim/war/battle';
import { isArmed, newWarBook } from '../src/sim/war/book';
import { setAboard, setGuard } from '../src/sim/war/fleet';
import { answerPensions, pensionAsks } from '../src/sim/war/pension';
import { buyRoad, offerPeace } from '../src/sim/war/quarrel';
import { answerRaid, chooseField, fieldsFor, sendRaid } from '../src/sim/war/raids';
import { chooseWar } from '../src/sim/war/setting';
import { snowNow } from '../src/sim/weather';
import { areBucketsOffered, callNeighbours, wolfOf } from '../src/sim/wolf';
import { runningStage, stagesOf } from '../src/sim/works';
import { compareFuture, TownLaw } from '../test/law';
import { LAWS } from '../test/laws';
import { streetTown } from '../test/two-streets-town';
import { anyOrder, anyWall } from '../test/war/war-town';
import {
  banks,
  brewerStart,
  councilStarts,
  dice,
  familyTown,
  namedHomes,
  stoneStart,
  storyChoices,
  theatreStart,
} from './random-openings';
import { playTicks } from './random-time';
import { checkRefund, checkTruths } from './random-truths';

// Each round has the free maps, one scenario, two councils, a family, its theatre
// and the free maps again with stone. Each round advances the theatre one stage.
export const RANDOM_GAMES = {
  council: FREE_MAPS.length + 1,
  family: FREE_MAPS.length + 3,
  theatre: FREE_MAPS.length + 4,
  cycle: FREE_MAPS.length * 2 + 5,
};

export function takeBench(t: Town, roll: (max: number) => number) {
  const sites = benchSites(t);
  if (!sites.length) return;
  const site = sites[roll(sites.length)];
  if (!answerBench(t, siteKey(site))) throw Error('Bench refused');
  return `bench ${site.by} ${site.tile}`;
}

// Undo reverses the player's decision. Time, income, deliveries, street improvements and fires stand.
// Compare the layout even across a month. A building and its burnt ruin have the same id and site.
function layout(s: State, map: MapDef, sameRounds: boolean) {
  const f = s.freePlay!;
  const roads = [];
  for (let i = 0; i < s.roads.length; i++) if (s.roads[i] && !DEEP.includes(map.terrain[i])) roads.push(i);
  return {
    roads,
    stone: roads.filter((tile) => s.roads[tile] === PAVING.level),
    buildings: [...s.blds, ...(f.ruins ?? [])]
      .sort((a, b) => a.id - b.id)
      .map(({ id, kind, x, y }) => [id, kind, x, y]),
    orders: s.blds.filter((b) => b.paused || b.orders).map((b) => [b.id, b.paused, b.orders]),
    rounds: s.beats.map((b) => [b.id, sameRounds && b.tiles]),
    // When a gardener last came is news of the day, like the workers of a building. Undo does not turn that back.
    pieces: (f.pieces ?? []).map(({ tended: _, ...piece }) => piece),
    fields: Object.entries(f.fields ?? {}).map(([tile, { crop, farm }]) => [Number(tile), crop, farm]),
    ditches: f.irrigation?.ditches ?? [],
    troughs: f.irrigation?.troughs ?? [],
    // The last tick of masonry changes the timber deck to stone without another decision.
    crossings:
      f.crossings?.map((c) => [c.id, c.masons ? 'stone' : c.kind, c.from, c.to, c.closed, c.laid]) ?? [],
    districts: f.districts ?? [],
    policy: s.policy,
    trade: f.trade.orders,
    staff: f.staffOrder,
  };
}
interface Back {
  index: number;
  before: State;
  after: State;
  cost: number;
  move: string;
  auto: number;
  stage?: { id: number; name: string };
  /** The answer to somebody who asked, as it stood after this step. */
  said?: { id: EventId; month: number; event: TownEvent };
  /** The days of the theatre that this step changed, as they were. */
  days?: { month: number; old: Programme }[];
}
/** What a step took from the land and what it gave to it, by itself and not by time. */
function changedBy({ before, after }: Back) {
  const less = <T extends { id: number }>(a: T[], b: T[]) =>
    a.filter((one) => !b.some(({ id }) => id === one.id));
  const pieces = (s: State) => s.freePlay!.pieces ?? [];
  return {
    took: less(before.blds, after.blds),
    gave: less(after.blds, before.blds),
    tookPieces: less(pieces(before), pieces(after)),
    gavePieces: less(pieces(after), pieces(before)),
    tookRoads: before.roads.flatMap((level, tile) => (level && !after.roads[tile] ? [tile] : [])),
    gaveRoads: after.roads.flatMap((level, tile) => (level && !before.roads[tile] ? [tile] : [])),
  };
}
function isOverRock(t: Town, step: Back) {
  if (!hasPits(t)) return false;
  const { took, gave, tookPieces, gavePieces, tookRoads, gaveRoads } = changedBy(step);
  if (gave.length || gavePieces.length || gaveRoads.length) return false;
  return (
    took.length + tookPieces.length + tookRoads.length > 0 &&
    took.every((b) => hasLostGround(t, b)) &&
    tookPieces.every((piece) => hasPieceLostGround(t, piece)) &&
    tookRoads.every((tile) => landAt(t, tile) === 'opened')
  );
}
/** Coins that he got for something that never comes back. He keeps them once. */
function keptRefund(t: Town, step: Back) {
  if (!hasPits(t)) return 0;
  const { took, gave, tookPieces, gavePieces } = changedBy(step);
  const houses = (all: Bld[]) =>
    all
      .filter((b) => hasLostGround(t, b))
      .reduce((sum, b) => sum + Math.floor(priceAt(t, b.kind, b.x, b.y) * REFUND), 0);
  const gardens = (all: BeautyBuilding[]) =>
    all
      .filter((piece) => hasPieceLostGround(t, piece))
      .reduce((sum, { kind }) => sum + Math.floor(PIECES[kind].coins * REFUND), 0);
  return houses(took) + gardens(tookPieces) - houses(gave) - gardens(gavePieces);
}
/** Time can make these final. Of any other step the town must be able to say how it was before. */
const CAN_BE_FINAL = new Set([
  'potters',
  // It has given something, or its month is over.
  'offering',
  ...['stage', 'council', 'theatre', 'show', 'near', 'coin', 'halve', 'bench', 'answer', 'contract'],
  // A rate and a loan are open for one month, and silver until the first blow.
  ...['rate', 'borrow', 'lend', 'silver'],
  // What he took from the rock, when the men have cut there since then.
  ...['raze', 'remove', 'pluck', 'drag', 'clear', 'rock', 'piece', 'design'],
]);
function checkBack(t: Town, stack: Back[], auto: number, index: number) {
  const money = t.state.money;
  const programme = structuredClone(programmeOf(t));
  const last = stack.at(-1);
  const isOver = !!last && (isFinal(t, last) || isOverRock(t, last));
  const says = t.undoGives;
  t.undo();
  // The town says how many steps it skipped. This list only follows, and asks if that was right.
  const { skipped, took } = t.lastUndo;
  for (let i = 0; i < skipped; i++) {
    const past = stack.pop();
    if (!past || !CAN_BE_FINAL.has(past.move.split(' ')[0]))
      throw Error(`Undo skipped ${past?.move ?? 'a step that nobody made'}`);
  }
  const step = took ? stack.pop() : undefined;
  if (!took && stack.length) throw Error(`Undo stopped before ${stack.at(-1)!.move}`);
  if (isOver && !skipped) throw Error(`Undo took back ${last.move}, which is final`);
  const { days = [] } = step ?? {};
  for (const { month, old } of days) if (isFree(t, month)) programme![SHOW_MONTHS.indexOf(month)] = old;
  const cost = (step?.cost ?? 0) + (step ? keptRefund(t, step) : 0);
  const gives = t.state.money - money;
  // Long after the step it gives less, and then the button says how much.
  const isLate = !!step && cost > 0 && t.isLate(step.before.tick);
  if (says !== undefined && Math.abs(gives - says) > 1e-6)
    throw Error(`Undo ${step?.move}: the button says ${says}, and it gives ${gives}`);
  if (isLate ? says === undefined || gives > cost + 1e-6 : Math.abs(gives - cost) > 1e-6)
    throw Error(`Undo ${step?.move}: expected ${money} + ${cost}, got ${t.state.money}`);
  if (!step) return;
  const after = programmeOf(t);
  if (programme && after && !Bun.deepEquals(programme, after))
    throw Error(`Undo ${step.move}: the year of the theatre expected ${programme}, got ${after}`);
  const { before, stage } = step;
  if (step.move.startsWith('potters ') && t.state.freePlay!.trust?.hired !== before.freePlay!.trust?.hired)
    throw Error('Undo did not restore the winter shift');
  if (
    step.move === 'contract' &&
    (!Bun.deepEquals(t.state.freePlay!.contracts, before.freePlay!.contracts) ||
      !Bun.deepEquals(t.state.freePlay!.order, before.freePlay!.order))
  )
    throw Error('Undo did not restore the offer');
  const exact = before.tick === t.state.tick && step.auto === auto;
  const expected = layout(before, t.map, exact);
  // The land opened there, and nothing comes back.
  const lost = new Set(before.blds.filter((b) => hasLostGround(t, b)).map((b) => b.id));
  const isHere = (tile: number) => landAt(t, tile) !== 'opened';
  Object.assign(expected, {
    roads: expected.roads.filter(isHere),
    stone: expected.stone.filter(isHere),
    buildings: expected.buildings.filter(([id]) => !lost.has(Number(id))),
    orders: expected.orders.filter(([id]) => !lost.has(Number(id))),
    pieces: expected.pieces.filter((piece) => !hasPieceLostGround(t, piece)),
  });
  const actual = layout(t.state, t.map, exact);
  for (const tile of expected.roads)
    if (t.state.roads[tile] < before.roads[tile])
      throw Error(`Undo ${step.move}: street ${tile} lost a level`);
  const [what, id] = step.move.split(' ');
  for (const c of before.freePlay!.crossings ?? []) {
    const now = crossingsOf(t).find((one) => one.id === c.id);
    if (!now) continue; // The layout check names the missing crossing.
    if (
      before.tick === t.state.tick &&
      (now.since !== c.since ||
        now.masons !== c.masons ||
        now.damagedBay !== c.damagedBay ||
        now.ticksLeft !== c.ticksLeft)
    )
      throw Error(`Undo ${step.move}: changed the condition of bridge ${c.id}`);
    if (
      Number(id) === c.id &&
      ['masons', 'mend', 'notice'].includes(what) &&
      (now.kind !== c.kind ||
        now.since !== c.since ||
        now.masons !== c.masons ||
        now.damagedBay !== c.damagedBay)
    )
      throw Error(
        `Undo ${step.move}: bridge ${c.id} expected ${JSON.stringify(c)}, got ${JSON.stringify(now)}`,
      );
  }
  // Emptying a store automatically changes Clear to Refuse. Undo of an unrelated
  // building does not refill the store or start the carts again.
  if (before.tick !== t.state.tick) {
    for (const b of before.blds) {
      const current = t.bld(b.id);
      for (const [good, order] of Object.entries(b.orders ?? {})) {
        const now = current?.orders?.[good as Good];
        if (order.kind === 'clears' && now?.kind === 'refuses' && !now.loads) Object.assign(order, now);
      }
    }
  }
  const burnt = new Set(ruinsOf(t).map((r) => r.id));
  expected.orders = expected.orders.filter(([id]) => !burnt.has(Number(id)));
  // Who came to the inn or the port since then stays, and so does his page.
  const book = expected.trade as Record<string, unknown> | undefined;
  for (const partner of t.state.freePlay?.posts?.partners ?? [])
    if (book && !before.freePlay!.posts?.partners.includes(partner))
      book[partner] = t.state.freePlay!.trade.orders[partner];
  for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
    if (Bun.deepEquals(expected[key], actual[key])) continue;
    const a = expected[key],
      b = actual[key];
    const i = Array.isArray(a) && Array.isArray(b) ? a.findIndex((v, i) => !Bun.deepEquals(v, b[i])) : -1;
    const show = (v: unknown) =>
      JSON.stringify(Array.isArray(v) ? v[i < 0 ? Math.min((a as unknown[]).length, v.length) : i] : v);
    throw Error(`Undo ${step.move}: ${key} expected ${show(a)}, got ${show(b)}`);
  }
  if (stage) {
    const b = t.bld(stage.id)!;
    const was = before.blds.find((o) => o.id === stage.id)!.work!;
    if (
      b.work!.running ||
      b.work!.done !== was.done ||
      b.work!.answer !== was.answer ||
      b.work!.stone !== was.stone ||
      !Bun.deepEquals(hallOf(b), hallOf(before.blds.find((o) => o.id === stage.id)!))
    )
      throw Error(`Undo changed the answer or stage at ${stage.id}`);
  }
  if (step.index + 1 === index) checkRefund(before, t.state, step.move);
}
const programmeOf = (t: Town) => theatreOf(t)?.theatre?.programme.slice();
const isFree = (t: Town, month: number) => !!showToday(t)?.days.some((d) => d.month === month && !d.booked);
/** He has gone home by now, or there is beer already. */
function isAnswerFinal(t: Town, { id, month, event }: NonNullable<Back['said']>) {
  const now = eventOf(t, id);
  if (id === 'wolf' && event.tick !== undefined)
    return now?.tick !== event.tick || t.state.tick >= event.tick + WOLF.arrives;
  return (
    t.month() !== month ||
    !Bun.deepEquals(now, event) ||
    !canRestoreNewsAnswer(t) ||
    (event.taken !== undefined && EVENTS[id].brings === 'beer' && hasBrewed(t))
  );
}
const isFinal = (t: Town, { stage, days, said }: Back) =>
  said
    ? isAnswerFinal(t, said)
    : stage
      ? runningStageOf(t, stage.id) !== stage.name
      : !!days && !days.some(({ month }) => isFree(t, month));
/** What the stages of a theatre decide. */
const hallOf = ({ theatre }: Bld) => theatre && [theatre.seats, theatre.statue, theatre.front];
/** All that a player can answer when he begins this stage. */
function theatreAnswers(t: Town, done: number): (string | undefined)[] {
  const families = theatreFamilies(t).map((one) => one.answer);
  return [[undefined], ['wood', 'stone'], ['actor', ...families], ['street', ...families]][done] ?? [];
}
function runningStageOf(t: Town, id: number) {
  const b = t.bld(id);
  return b && runningStage(b)?.id;
}

/** What happened at the rock and in the wood in this step, so that a test can ask for it. */
function* landDeeds(before: State, { freePlay, walkers }: State) {
  const floors = (s: State['freePlay']) => Object.values(s?.pit?.floors ?? {});
  const sum = (all: number[]) => all.reduce((a, b) => a + b, 0);
  if (sum(floors(freePlay)) > sum(floors(before.freePlay))) yield 'floor';
  if (walkers.some((w) => w.job === 'ox')) yield 'ox';
  if (freePlay?.pit?.blocks?.length) yield 'left-block';
  if (freePlay?.pit && walkers.some((w) => w.job === 'woodman' && w.left === 3)) yield 'trunk';
}

/** The usual one-year answers stay available when the buyer offers a second winter. */
export function answerBuyer(t: Town, roll: (max: number) => number) {
  const answer = roll(4);
  if (answer === 3 && canSign(t)) {
    signContract(t);
    return 'contract';
  }
  answerOrder(t, !!answer, answer === 1 && !!smallerPledge(t, orderOfYear(t)!));
  return 'order';
}

const stories = [scenarioOf('creditor'), ...BOOKS.filter((s) => s.after || hasLocalGoals(s))];

export function randomPlayer(
  seed: number,
  steps: number,
  only?: MapDef,
  firstGame = 0,
  // A series with the same rules can load the same opening. Each game still gets its own town.
  prepared = new Map<MapDef, string>(),
) {
  const roll = dice(seed);
  const pick = <T>(a: readonly T[]): T => a[roll(a.length)];
  const counts: Record<string, number> = {};
  function count(name: string) {
    counts[name] = (counts[name] ?? 0) + 1;
  }
  let failures = 0;
  let starts: string[] | undefined;
  let families: string | undefined;
  const halls: string[] = [];
  let total = 0;
  for (let game = firstGame; total < steps; game++) {
    const openingSeed = roll.seed();
    const world = game % RANDOM_GAMES.cycle;
    const round = Math.floor(game / RANDOM_GAMES.cycle);
    const stone = only ? game % 2 === 0 : world >= FREE_MAPS.length + 5;
    const map = only ?? FREE_MAPS[stone ? world - FREE_MAPS.length - 5 : world];
    // One family for the annals and its bench, and one town where the players come already.
    const isFamily = !map && world === RANDOM_GAMES.family;
    const hasHall = !map && world === RANDOM_GAMES.theatre;
    if (isFamily || hasHall) families ??= familyTown();
    // Each time the hall is one stage further.
    const halfway = round % 4;
    const streetsVote = !map && MODES.freePlay.twoStreets && world === RANDOM_GAMES.council && halfway % 2;
    if (hasHall) halls[halfway] ??= theatreStart(families!, halfway + 1);
    else if (!map && !isFamily && !streetsVote && world > FREE_MAPS.length) starts ??= councilStarts();
    if (stone && !prepared.has(map)) prepared.set(map, stoneStart(map));
    const isAsked = stone && map === COMUM && MODES.freePlay.barley && MODES.freePlay.news;
    const t = isAsked
      ? brewerStart(prepared.get(map)!, openingSeed % 2 === 0)
      : stone
        ? loadTown(prepared.get(map)!).town!
        : map
          ? new Town(map, 'freePlay', pick(['calm', 'roman', 'stern'] as const))
          : world === FREE_MAPS.length
            ? buildScenario(stories[round % stories.length]).town
            : loadTown(
                streetsVote
                  ? saveTown(streetTown())
                  : isFamily
                    ? families!
                    : hasHall
                      ? halls[halfway]
                      : starts![world - RANDOM_GAMES.council],
              ).town!;
    if (map && !stone) beginFreePlay(t);
    const { state: s } = t;
    const free = s.freePlay!;
    // After the first round every third open town knows raids. So the towns that the tests know by their number play on as they did.
    // test/war/random.test.ts plays raids and fights much closer.
    if (round && !free.scenario && MODES.freePlay.war && game % 3 === 1)
      free.war = newWarBook(game % 2 ? 'raids' : 'wars', t.month());
    const pairs = banks(t.map);
    const waters = [...t.map.terrain.keys()].filter((i) => t.map.terrain[i] === TERRAIN.water);
    // A trip is a man or a cart from its first step to its last one, empty or full.
    const isMan = new Map<number, boolean>();
    function checkPorters() {
      for (const w of s.walkers) {
        if (w.job !== 'cart') continue;
        const now = isPorter(t, w);
        if (now && (w.units ?? 0) > PORTER_UNITS) throw Error(`A man carries ${w.units}`);
        if (now && !t.rules.porters) throw Error('A porter in a scenario');
        // Who was on his way home when the town was opened is not known.
        if ((isMan.get(w.id) ?? now) !== now) throw Error(`Cart ${w.id} changed on its way`);
        isMan.set(w.id, now);
      }
    }
    // The law of the town, after every tick and every step.
    const law = new TownLaw(t, LAWS);
    const lawful = (all: boolean) => {
      const [wrong] = law.check(all);
      if (wrong) throw Error(`Law of the town, tick ${s.tick}: ${wrong}`);
    };
    const stack: Back[] = [];
    let last: State = JSON.parse(saveTown(t)).state;
    let undo = 0,
      auto = 0;
    const trace: string[] = [];
    const size = t.map.size;
    const tile = () => roll(size ** 2);
    let streets: number[] = [];
    function street() {
      if (!streets.length) for (let i = 0; i < s.roads.length; i++) if (s.roads[i]) streets.push(i);
      return pick(streets);
    }
    const square = (width: number) => tileAt(t, roll(size - width + 1), roll(size - width + 1));
    const at = (b: { x: number; y: number }) => tileAt(t, b.x, b.y);
    // Pick a side of a street, so even a five-tile building gets a fair chance.
    function build(kind: Kind) {
      if (kind === 'quarry') {
        const face = pick(facesNow(t));
        if (face === undefined) return;
        const yard = yardNear(t, face);
        const plan = yard && proposeQuarry(t, yard.x, yard.y);
        if (plan && buildQuarry(t, plan)) return `quarry ${face} ${plan.street.length}`;
        return;
      }
      const width = BUILDINGS[kind].size;
      if (kind === 'goldWasher') {
        // Beside one of its few stretches of the stream, with the street that is lacking.
        const { rows, column } = pick(banksOfGold(t.map)) ?? {};
        if (!rows) return;
        for (let i = 0; i < 40; i++) {
          const [x, y] = [column! - 5 + roll(10), rows[0] - 2 + roll(rows[1] - rows[0] + 3)];
          const why = placeProblem(t, kind, x, y);
          if (why && why !== 'street') continue;
          const gap = why ? gapTo(t, new Set(tilesIn(t, x, y, width))) : [];
          if (!gap) continue;
          // The street is a step of its own. The hut follows when the turn comes round again.
          if (gap.length ? t.pave(gap) : t.place(kind, x, y)) return `goldWasher ${x},${y} ${gap.length}`;
        }
        return;
      }
      if (needsShore(kind)) {
        // Few places on a bank are wide enough, so it chooses one of them. The street is a step of its own here too.
        const spot = pick(shoreSpots(t, kind));
        const why = spot && placeProblem(t, kind, ...spot);
        if (!spot || (why && why !== 'street')) return;
        const gap = why ? gapTo(t, new Set(tilesIn(t, ...spot, width))) : [];
        if (gap && (gap.length ? t.pave(gap) : t.place(kind, ...spot)))
          return `${kind} ${spot} ${gap.length}`;
        return;
      }
      const spring = kind === 'aqueduct' ? pick(freeSprings(t))?.tile : undefined;
      for (let i = 0; i < 32; i++) {
        const [x, y] = xyOf(t, street());
        const a = roll(2) ? -width : 1,
          b = -roll(width);
        const placed = roll(2) ? t.place(kind, x + a, y + b, spring) : t.place(kind, x + b, y + a, spring);
        if (placed) return `build ${kind} ${at(placed)}`;
      }
    }
    /** What the pointer or a panel says it costs is what he pays. */
    function pays(name: string, coins: number, act: () => unknown) {
      const before = s.money;
      if (!act()) return;
      if (Math.abs(before - s.money - coins) > 1e-6)
        throw Error(`${name} cost ${before - s.money}, and the tool said ${coins}`);
      return name;
    }
    /** A farmhouse, a stroke of some crop, a ditch from any water, planks, a trough: only in a town with fields. */
    function workLand(): string | undefined {
      const kind = roll(9);
      const houses = s.blds.filter((b) => b.kind === 'farmhouse');
      const steps = [1, -1, size, -size];
      if (kind < 2 || !houses.length) {
        for (let i = 0; i < 20; i++) {
          const [x, y] = xyOf(t, street());
          const b = layFarm(t, x + pick([-3, 1, -1]), y + pick([-3, 1, -1]));
          if (b) return `farm ${at(b)}`;
        }
        return undefined;
      }
      const b = pick(houses);
      const crop = pick(FIELD_CROPS);
      if (kind === 2) {
        const rest = restOf(t, b.id, crop);
        return sowFields(t, crop, rest) ? `fill ${crop} ${b.id}` : undefined;
      }
      if (kind < 5) {
        // A brush that wanders, as one stroke of some moves.
        let now = tileAt(t, b.x - 3 + roll(9), b.y - 3 + roll(9));
        t.beginStroke();
        const sown = Array.from({ length: 1 + roll(12) }, () => {
          const done = sowFields(t, crop, [now, now + 1]);
          now += pick(steps);
          return done;
        }).some(Boolean);
        t.endStroke();
        return sown ? `sow ${crop} ${now}` : undefined;
      }
      if (kind === 5) {
        const own = fieldsOf(t, b.id);
        return own.length && t.remove(pick(own)) ? 'weed' : undefined;
      }
      const ditches = free.irrigation?.ditches ?? [];
      if (kind === 6 && ditches.length) {
        const cut = pick(pick(ditches).tiles);
        if (!roll(3) && t.remove(cut)) return `fill ditch ${cut}`;
        if (buildTrough(t, cut + pick(steps))) return 'trough ditch';
        const by = pick([1, size]);
        return layPlanks(t, [cut - by, cut, cut + by]) ? `planks ${cut}` : undefined;
      }
      if (!waters.length) return undefined;
      const pump = pick(s.blds.filter((one) => one.kind === 'pump'));
      if (!pump && !roll(3)) {
        // Somewhere on a bank, with a street of its own.
        const [x, y] = xyOf(t, pick(waters) + 2 * pick(steps));
        for (let i = 0; i < 6; i++) if (t.place('pump', x - roll(3), y - roll(3))) return 'pump';
      }
      const by = pick(steps);
      if (pump && roll(2)) {
        const head = pick(tilesIn(t, pump.x, pump.y, 2)) + by;
        const lifted = Array.from({ length: 2 + roll(6) }, (_, i) => head + i * by);
        return digDitch(t, lifted, true) ? `lift ${head} ${by} ${lifted.length}` : undefined;
      }
      const from = roll(3) || !ditches.length ? pick(waters) : pick(ditches).tiles.at(-1)!;
      const drag = Array.from({ length: 2 + roll(9) }, (_, i) => from + i * by);
      return digDitch(t, drag, true) ? `dig ${drag[0]} ${by} ${drag.length}` : undefined;
    }
    /** Bands, shops, somebody on his way, an answer, and what one can do while they fight. */
    function warStep(): string | undefined {
      const { bands, coming, fight } = free.war!;
      if (fight) {
        // A look at the field for some beats, and then the way home, or the end.
        const does = roll(4);
        for (let i = roll(400); i > 0 && free.war!.fight; i--) {
          if (!roll(40)) anyOrder(t, roll);
          t.step();
        }
        if (!does) tellBands(t, 'back');
        else if (does < 3) finishFight(t);
        return `war fight ${['leave', 'end', 'end', 'look'][does]}`;
      }
      const what = roll(9);
      if (what < 3) {
        const kind = t.listOf('armouries', ['armoury']).length ? pick(WAR_KINDS) : 'armoury';
        for (let i = 0; i < 60; i++) {
          const [x, y] = xyOf(t, street());
          const [a, b] = [x - roll(5), y - roll(5)];
          if (t.place(kind, a, b)) return `${kind} ${a},${b}`;
        }
        return;
      }
      if (what < 5) {
        const unit = pick(OUR_UNITS);
        const band = formBand(t, unit);
        // The shops of a random town seldom have what they want.
        if (band && !roll(2)) {
          for (const piece of UNITS[unit].pieces) free.war!.pieces[piece] += 16;
          band.drill = 2 * UNITS[unit].drill;
          dealPieces(t);
        }
        return band && `war band ${unit}`;
      }
      if (what === 5 && bands.length && !roll(3)) {
        const { id } = pick(bands);
        dropBand(t, id);
        return `war band ${id} goes home`;
      }
      if (pensionAsks(t).length) {
        answerPensions(t, roll(2) === 1);
        return 'war pension';
      }
      if (!roll(8) && (offerPeace(t) || buyRoad(t))) return 'war peace';
      const fields = coming && !free.war!.fight ? fieldsFor(t, coming) : [];
      if (fields.length && !roll(4)) return chooseField(t, pick(fields).middle) ? 'war field' : undefined;
      if (what === 6 && !coming) return sendRaid(t, 1 + roll(5)) && 'war raid';
      if (what === 7 && !roll(6)) {
        const setting = pick(['peace', 'raids', 'wars'] as const);
        chooseWar(t, setting);
        return `war from January ${setting}`;
      }
      if (!roll(3)) return anyWall(t, roll) ? 'wall' : undefined;
      const answer = pick(['talk', 'pay', 'go', 'go', 'shut', 'shut', 'give'] as const);
      return coming && answerRaid(t, answer) ? `war answer ${answer}` : undefined;
    }
    function hallStep() {
      const hall = theatreOf(t);
      if (!hall) {
        const { x, y } = (roll(3) && pick(goodSlopes(t))) || theatreNear(t, street());
        const plan = proposeTheatre(t, x, y);
        return plan && pays(`theatre ${tileAt(t, x, y)}`, plan.coins, () => buildTheatre(t, plan));
      }
      const { done, running } = hall.work!;
      if (!running && !hall.site && !roll(3)) {
        const answer = pick(theatreAnswers(t, done));
        const stage = theatreProgress(t, answer === 'stone' ? 'stone' : 'wood')?.[done];
        if (stage)
          return pays(
            `stage ${hall.id} ${stage.id} ${answer}`,
            stage.coins,
            () => !t.startStage(hall.id, undefined, answer),
          );
        return;
      }
      const old = programmeOf(t)!;
      if (!roll(4)) {
        t.beginStroke();
        for (const [i, month] of SHOW_MONTHS.entries()) setShow(t, month, FIRST_PROGRAMME[i]);
        t.endStroke();
      } else setShow(t, pick(SHOW_MONTHS), pick(['play', 'mime', 'reading', 'nothing', 'street'] as const));
      const now = programmeOf(t)!;
      if (!Bun.deepEquals(old, now)) return `show ${old} to ${now}`;
    }
    /** What the pages about money and trade offer: rates, loans, silver, and the price at which an order trades. */
    function moneyStep(): string | undefined {
      const partner = pick(partnersOf(t.map));
      switch (roll(8)) {
        case 0:
        case 1: {
          const [of, rate] = [pick(TAX_CLASSES), pick(RATES)];
          return setRate(t, of, rate) ? `rate ${of} ${rate}` : undefined;
        }
        case 2: {
          const coins = LOANS.step * (1 + roll(5));
          return borrow(t, coins) ? `borrow ${coins}` : undefined;
        }
        case 3:
          return !roll(3) && payAll(t) ? 'pay all' : undefined;
        case 4: {
          const coins = pick(LENDS.sums);
          return lend(t, partner, coins) ? `lend ${partner} ${coins}` : undefined;
        }
        case 5: {
          const mix = pick(MIXES);
          return startRun(t, mix) ? `silver ${mix}` : undefined;
        }
        case 6:
          return roll(2) ? (stopRun(t) ? 'no silver' : undefined) : takeBack(t) ? 'take back' : undefined;
        default: {
          const row = pick(tradeRows(t).filter(({ order, way }) => order.kind === way));
          const when = pick([undefined, 'usual', 'best'] as const);
          // Where prices stand still nobody can wait for a better one, and the town forgets the wish.
          if (!row || row.order.when === when || !marketOf(t)) return;
          t.setTrade(row.partner, row.good, { ...row.order, when });
          return `price ${row.partner} ${row.good} ${when}`;
        }
      }
    }
    function move(): string | undefined {
      if (free.card >= 0) {
        t.nextCard();
        return 'card';
      }
      if (free.scenario?.letter) {
        const letter = letterNow(t)!;
        const choices = letter.choices.filter((c) => !whyNotAnswer(t, c));
        const answer = choices.length ? pick(choices).id : undefined;
        if (!t.answerLetter(answer)) throw Error('Letter refused');
        return `letter ${letter.id} ${answer}`;
      }
      if (undo || (stack.length && !roll(7))) {
        if (!undo) undo = 1 + roll(Math.min(5, stack.length));
        undo--;
        checkBack(t, stack, auto, total);
        return 'undo';
      }
      if (free.bench && !free.bench.placed && !free.bench.ending) {
        const answer = takeBench(t, roll);
        if (answer) return answer;
      }
      if (orderOfYear(t)?.state === 'asked' && canAnswer(t)) return answerBuyer(t, roll);
      // Years go by between two of them, and this player has only months. Nobody asks beside another question.
      const { bench, favours } = free;
      const isAsked =
        orderOfYear(t)?.state === 'asked' ||
        councilOf(t)?.state === 'asked' ||
        isNewsAsked(t) ||
        bench?.offered === t.month();
      if (favours && !favours.now && !isAsked && !roll(40)) {
        askNow(t, favours);
        if (favours.now) return 'wish';
      }
      if (favourAsked(t) && !roll(3)) {
        const yes = !!roll(4);
        answerFavour(t, yes);
        if (!favourAsked(t)) return `favour ${yes ? 'yes' : 'no'}`;
      }
      if (landRequest(t) && !roll(3)) {
        if (!roll(4) && refuseLand(t)) return 'patron land';
        const house = build('patron');
        if (house) return house;
      }
      const proposal = walkRequest(t);
      if (proposal && !roll(3)) {
        const yes = !!roll(3);
        const result = pays(yes ? 'patron walk' : 'patron decline', yes ? TOWN_SHARE : 0, () =>
          answerWalk(t, proposal.b.id, yes),
        );
        if (result) return result;
      }
      if (giver(t) && !roll(3)) {
        const answer = pick(['supper', 'coins', 'walk'] as const);
        if (answer !== 'walk') return answerGift(t, answer) ? `rich ${answer}` : undefined;
        const result = pays('rich walk', TOWN_SHARE, () => answerGift(t, 'walk'));
        if (result) return result;
      }
      // One tool of forty is chosen too seldom to meet a family in a short game.
      if (offersElite(t) && !elitesOf(t).length && !roll(20)) {
        const plot = build('elite');
        if (plot) return plot;
      }
      // No roll without a house: so a town that has none plays the same moves as before.
      const houses = elitesOf(t).filter((b) => !b.site);
      if (houses.length && !roll(12)) {
        const rich = pick(houses);
        // A house rises for years, and this player has only months. So a family comes at once, and higher than it would.
        if (!liveLevel(rich)) {
          // Who comes back to shut rooms begins with a small house, as the rules say.
          const isNew = !rich.house!.level;
          familyArrives(t, rich);
          if (isNew) rich.house!.level = pick([1, 2, 3, 4] as const);
          t.rebuild();
          return 'rich comes';
        }
        if (rich.house!.level > 1 && !giver(t)) {
          free.elite ??= newBook();
          free.elite.ask = { house: rich.id, month: t.month() };
          return 'rich asks';
        }
      }
      if (canAnswerCouncil(t) && !roll(2)) {
        if (councilOf(t)?.state === 'asked' && !roll(4)) {
          refuseCouncil(t);
          return 'refuse';
        }
        const i = roll(councilOf(t)!.asks.length);
        if (!doCouncilWork(t, i)) return `council ${i}`;
      }
      if (canStrike(t) && !roll(8)) {
        if (!roll(3) && halveCoins(t)) return 'halve';
        const picture = pick(coinPictures(t));
        if (!strikeCoin(t, picture)) return `coin ${picture}`;
      }
      if (canCall(t) && !roll(25) && callCouncil(t)) return 'call';
      if (loafAsked(t) && !roll(6) && answerLoaf(t, !roll(2))) return 'loaf';
      const offer = (['brewer', 'brewerAgain'] as const).find((id) => mayAnswer(t, id));
      if (offer && !roll(4)) {
        const yes = !!roll(5);
        answerNews(t, offer, yes);
        return `answer ${offer} ${yes ? 'yes' : 'no'}`;
      }
      const smells = wolfOf(t)?.b;
      if (isLampOffered(t) && !roll(4) && !lightLamp(t)) return 'answer boatman yes';
      if (smells && areBucketsOffered(t, smells) && !roll(4) && !callNeighbours(t)) return 'answer wolf yes';
      if (free.scenario && t.rules.beer && !roll(12)) {
        const seat = pick(neighbours(t, street()));
        if (placePiece(t, 'bench', seat)) return `piece bench ${seat}`;
      }
      // Short games look for weather and stone, and need each of their moves for time.
      if (steps > 200 && !roll(12)) {
        const done = moneyStep();
        if (done) return done;
      }
      if (t.rules.beer && !roll(10)) {
        // The good that came with the yes, in the orders for his buyer and for a store.
        const kind = pick(['sell', 'none'] as const);
        const store = pick(t.listOf('store', ['store']));
        if (!roll(3)) {
          t.setTrade(BREWER.buyer, 'beer', { kind, loads: 0 });
          return `trade ${BREWER.buyer} beer ${kind} 0`;
        }
        if (store && !roll(4)) {
          t.setOrder(store.id, 'beer', {
            kind: pick(['takes', 'refuses', 'fetches'] as const),
            loads: 1 + roll(3),
          });
          return `store ${store.id} beer`;
        }
        const house = t.listOf('brewhouse', ['brewhouse'])[0];
        if (!house) return build('brewhouse');
        if (!roll(6) && t.remove(at(house))) return `remove brewhouse ${at(house)}`;
      }
      if (hasGold(t) && !roll(12)) {
        const hut = washerOf(t);
        if (!hut) return build('goldWasher');
        if (!roll(6) && t.remove(at(hut))) return `remove goldWasher ${at(hut)}`;
        const isStone = !!roll(2);
        if (!!free.gold?.stoneFirst === isStone) return;
        t.setStoneFirst(isStone);
        return `winter hands ${isStone ? 'stone' : 'gold'}`;
      }
      if (isArmed(t) && !roll(3)) return warStep();
      const open = godTemples(t).filter(isOpenTemple);
      if (open.length && !roll(10)) {
        const temple = pick(open);
        if (!giveOffering(t, temple.id)) return `offering ${temple.id}`;
      }
      const pedlar = pedlarOffer(t);
      if (pedlar && !roll(3) && buyFromPedlar(t)) return 'pedlar';
      if (isHoleOpen(t) && !roll(3) && !closeHole(t)) return 'hole';
      // An inn fits only near the gate, and a port only on some banks. Without this most towns would never see one.
      const post = pick([...POST_KINDS]);
      if (!t.listOf(post, [post]).length && !roll(25)) {
        const [x, y] = xyOf(t, t.map.gate);
        const near = Array.from(
          { length: 40 },
          () => [x - 12 + roll(24), y - 12 + roll(24)] as [number, number],
        );
        const spot = pick(
          (post === 'port' ? shoreSpots(t, post) : near).filter((at) => {
            const why = placeProblem(t, post, ...at);
            return !why || why === 'street';
          }),
        );
        const gap = spot && (placeProblem(t, post, ...spot) ? gapTo(t, new Set(tilesIn(t, ...spot, 4))) : []);
        if (gap?.length && t.pave(gap)) return `pave post ${gap.length}`;
        if (gap && !gap.length && t.place(post, ...spot!)) return `build ${post}`;
      }
      const atWater = pick(t.listOf('takers', ['landing', 'weir', 'shorehut']));
      if (atWater && !roll(20) && mayChoose(t, atWater)) {
        setTakes(t, atWater.id, !atWater.takes);
        return `takes ${atWater.id}`;
      }
      const bed = pick(t.listOf('oysterbed', ['oysterbed']));
      if (bed && !bed.site && !roll(10)) {
        // Eighteen months are longer than most of these games.
        if (!isFullBed(bed)) {
          bed.grown = OYSTERS.months;
          return 'grow';
        }
        if (!takeAllOysters(t, bed.id)) return 'oysters';
      }
      const mine = pick(t.listOf('ironworks', ['ironworks']));
      const asks = !!mine && ironAsks(t, mine).length > 0;
      if (mine && !mine.site && !roll(asks ? 3 : 8)) {
        const [act] = ironAsks(t, mine);
        if (act && doIronAct(t, mine.id, act)) return `mine ${act}`;
        // A mine grows old in years.
        const ore = oreOf(t, mine)!;
        const work = workAt(t, ore) ?? { taken: 0, last: t.month() };
        t.state.freePlay!.iron!.places[ore.id] = work;
        if (ore.kind !== 'beach' && oreLeft(t, ore) > 100) {
          // To the water in the tunnel, or to the last basket.
          const isDry = ore.kind === 'tunnel' && work.taken < IRON.water.at && !roll(2);
          work.taken = isDry ? IRON.water.at : work.taken + oreLeft(t, ore);
          work.last = t.month();
          return 'years';
        }
      }
      const wet = pick([...SHORE_KINDS, 'ironworks' as const]);
      if (!roll(12)) {
        // Sand at the sea and a narrow river are rare, so it looks at the whole map, from another tile each time.
        const { size } = t.map;
        const first = roll(size * size);
        const isRare = wet === 'pans' || wet === 'weir' || wet === 'ironworks';
        const spots = Array.from({ length: isRare ? size * size : 60 }, (_, i) =>
          isRare ? xyOf(t, (first + i) % (size * size)) : ([roll(size), roll(size)] as [number, number]),
        );
        const near = pick(t.listOf('shorehut', ['shorehut']));
        const tries =
          wet === 'oysterbed' && near
            ? spots.map(([x, y]) => [near.x - 9 + (x % 19), near.y - 9 + (y % 19)] as [number, number])
            : spots;
        const spot = tries.find((at) => [undefined, 'street'].includes(placeProblem(t, wet, ...at)));
        const width = BUILDINGS[wet].size;
        const gap =
          spot && (placeProblem(t, wet, ...spot) ? gapTo(t, new Set(tilesIn(t, ...spot, width))) : []);
        if (gap?.length && t.pave(gap)) return `pave shore ${gap.length}`;
        if (gap && !gap.length && t.place(wet, ...spot!)) return `${wet} built`;
      }
      const posts = t.listOf('posts', POSTS).filter((b) => b.work && !b.site);
      if (posts.length && !roll(12)) {
        const b = pick(posts);
        // A stage takes months, and this player has weeks.
        if (b.work!.running && b.work!.ticksLeft > 200) {
          b.work!.got = { ...runningStage(b)!.goods };
          b.work!.ticksLeft = 1 + roll(200);
          return 'post soon';
        }
        const dues = pick([...DUES]);
        if (asksDues(t, b) && dues !== duesNow(t)) {
          setDues(t, dues);
          return `dues ${dues}`;
        }
      }
      // No roll without a yard, for the same reason.
      const yards = t.listOf('slip', ['slip']).filter((b) => !b.site);
      if (yards.length && !roll(10)) {
        const ship = pick(shipsOf(t));
        if (ship && isWarHull(ship.kind) && !roll(3)) {
          setGuard(t, ship.id, !ship.guard);
          const band = pick(t.state.freePlay?.war?.bands ?? []);
          if (band) setAboard(t, band.id, !band.aboard);
          return `guard ${ship.id}`;
        }
        if (ship && !roll(3)) {
          setOctober(t, ship.id, !ship.october);
          return `october ${ship.id}`;
        }
        const yard = pick(yards);
        const kind = pick<HullKind>([...HULL_KINDS, ...(isArmed(t) ? WAR_HULLS : [])]);
        if (!orderHull(t, yard.id, kind)) {
          // A hull takes months, and this player has only weeks: its goods lie there already.
          if (!roll(2)) return `hull ${kind}`;
          Object.assign(yard.work!, { running: true, ticksLeft: 1 + roll(200) });
          yard.work!.done = stepsOf(yard).length - 1;
          return `hull ${kind} soon`;
        }
      }
      if (hasFields(t) && !roll(8)) return workLand();
      const what = roll(t.rules.theatre ? 50 : t.rules.stone ? 46 : 40);
      if (what >= 46) return hallStep();
      if (what < 6) {
        const ticks = pick([1, MONTH, 1 + roll(MONTH), 1 + roll(80)]);
        if (free.trust && winterWork(t) && what < 3) {
          hirePotters(t, !free.trust.hired);
          return free.trust.hired ? 'potters hire' : 'potters release';
        }
        playTicks(t, ticks, stack, () => {
          // A single move can let a whole month pass, including the first and last day of a storm.
          if (windNow(t)) count('wind');
          if (snowNow(t)) count('snow');
          const river = riverNow(t);
          if (river) count(`river-${river}`);
          checkPorters();
          lawful(false);
        });
        t.news.length = 0;
        return `time ${ticks}`;
      }
      if (what < 12) {
        if (what === 7 && free.scenario?.id === RETURN) return build('fountain');
        if (what === 7 && free.scenario?.id === 'the-wedding-ladder') {
          const [kind, x, y, hx, hy] = pick([
            ['winePress', 29, 18, 25, 20],
            ['olivePress', 34, 11, 29, 11],
          ] as const);
          if (layPress(t, kind, x, y)) return `press ${kind} ${x},${y}`;
          if (t.place('plot', hx, hy)) return `build plot ${tileAt(t, hx, hy)}`;
        }
        // What came later takes the turn of an older kind now and then, so that no roll of the older games changes.
        const later: Partial<Record<Kind, Kind>> = {
          kiln: 'brickyard',
          temple: 'greatBronze',
          store: 'camp',
          theatre: 'greatTemple',
          bakery: 'circus',
          fountain: 'greatArch',
          shrine: 'peaceAltar',
          well: 'fountainWall',
          pigs: 'amphitheatre',
          marketHall: 'forum',
          weaver: 'library',
          granary: 'roundTomb',
          baths: 'greatSundial',
          quay: 'lighthouse',
        };
        const mayBuild = tools(t).filter((k): k is Kind => Object.hasOwn(BUILDINGS, k));
        const kinds = mayBuild.filter((k) => !Object.values(later).includes(k));
        const newer = (k: Kind) => {
          const other = later[k];
          return other && mayBuild.includes(other) && t.state.tick % 3 === 1 ? other : k;
        };
        const big = kinds.filter((k) => ['aqueduct', 'marketHall', 'temple'].includes(k));
        return build(
          newer(pick(what === 6 && big.length ? big : ([...kinds, 'plot', 'food', 'store'] as Kind[]))),
        );
      }
      if (what === 14 && !roll(2)) {
        // A white place that lacks only a street, with the price of that street.
        const kind = pick(
          (['claypit', 'forester', 'pigs', 'sheep', 'landing', 'quay'] as Kind[]).filter((k) =>
            tools(t).includes(k),
          ),
        );
        const place = kind && pick(nearPlaces(t, street(), wantedOf(t, kind)));
        if (!place) return;
        const name = pays(`near ${kind} ${place.tile}`, place.coins, () => t.pave(place.street));
        const why = placeProblem(t, kind, ...xyOf(t, place.tile));
        if (name && why && why !== 'money') throw Error(`${name} is paid, and it still says ${why}`);
        return name;
      }
      if (what === 13 && !roll(3)) {
        const id = pick(sendersPast(t))?.id ?? 0;
        const help = remedyFor(t, id);
        if (help?.what === 'street')
          return pays(`quiet ${id}`, help.coins, () => buildQuietStreet(t, id, help.tiles));
        return;
      }
      if (what < 15) {
        const [x, y] = xyOf(t, roll(4) ? street() : tile());
        const [dx, dy] = pick([
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
        ]);
        const tiles = [];
        for (let i = 0, n = 2 + roll(12); i < n && inside(t, x + i * dx, y + i * dy); i++)
          tiles.push(tileAt(t, x + i * dx, y + i * dy));
        if (t.pave(tiles)) return `pave ${tiles}`;
      } else if (what < 18) {
        if (what === 17) {
          const first = street();
          const drag = [first, ...(path(t, first, street()) ?? [])].slice(0, 2 + roll(4));
          t.beginStroke();
          const removed = drag.filter((tile) => t.remove(tile));
          t.endStroke();
          if (removed.length) return `drag ${removed}`;
          return;
        }
        const b = pick(s.blds.filter((b) => !t.isFixed(b)));
        const target = b && roll(3) ? at(b) : street();
        if (t.remove(target)) return `remove ${target}`;
      } else if (what === 18) {
        const c = pick(crossingsOf(t));
        if (c && roll(2)) {
          const broken = c.damagedBay !== undefined;
          if (!c.closed && (broken || isWorn(t, c)) && !mendCrossing(t, c))
            return `mend ${c.id} ${broken ? 'broken' : 'worn'}`;
          if (roll(2)) {
            closeCrossing(t, c, !c.closed);
            return 'close';
          }
          // By its own button, or with the tool on the map. Both do the same.
          if (c.id % 2 ? removeCrossing(t, c) : t.remove(c.from)) return 'demolish';
        }
        if (pairs.length)
          for (let i = 0; i < 10; i++) {
            const [a, b] = pick(pairs);
            const offer = pick(crossingOffers(t, a, b).filter((o) => !o.why));
            if (offer && buildCrossing(t, a, b, offer.kind)) return `cross ${offer.kind} ${a} ${b}`;
          }
      } else if (what === 19) {
        const b = pick(
          s.blds.filter((b) => b.work && !b.site && !b.work.running && stagesOf(t, b)[b.work.done]),
        );
        if (b) {
          const stage = stagesOf(t, b)[b.work!.done];
          const answer = b.theatre
            ? pick(theatreAnswers(t, b.work!.done))
            : stage.id === 'waterBridge'
              ? pick(pierOffers(t, b))?.material
              : stage.asks && pick(stage.asks);
          const beam = stage.id === 'opening' ? pick(Object.keys(BEAM_NAMES)) : undefined;
          if (!t.startStage(b.id, beam, answer)) return `stage ${b.id} ${stage.id} ${answer}`;
        }
      } else if (what < 23) {
        const p = pick(piecesOf(t));
        if (p && what === 20 && removePieceAt(t, p.tile, p.across)) return `pluck ${p.tile}`;
        const kind = pick(Object.keys(PIECES) as PieceKind[]);
        const pos = tile();
        if (placePiece(t, kind, pos, PIECES[kind].joins === 'wall' ? pick(neighbours(t, pos)) : undefined))
          return `piece ${kind} ${pos}`;
      } else if (what === 23) {
        const a = square(6),
          b = a + 2 + roll(4);
        const plan = pick([
          () => proposeLine(t, a, b, pick(['hedge', 'wall', 'pergola'] as const)),
          () => proposeAvenue(t, a, b),
          () => proposeGarden(t, a, a + 2 * (size + 1)),
          () => proposeSquare(t, a, a + 2 * (size + 1)),
        ])();
        if (!plan.problem && buildDesign(t, plan)) return `design ${a}`;
      } else if (what === 24) {
        const from = street(),
          [x, y] = xyOf(t, from);
        const to = tileAt(t, Math.min(size - 1, x + roll(8)), Math.min(size - 1, y + roll(8)));
        const frame = frameBlock(t, from, to);
        const plan = frame && proposeBlock(t, frame, tile(), roll(4));
        if (plan && buildBlock(t, plan)) return `copy ${from} ${to} ${plan.at} ${plan.turns}`;
      } else if (what < 28) {
        const old = what === 25 ? undefined : pick(districtsOf(t));
        if (old && !roll(4)) {
          if (buildFountains(t, proposeFountains(t, old)!)) return 'fountains';
          if (buildBeds(t, proposeBeds(t, old)!)) return 'beds';
        }
        if (what === 27 && old) {
          removeDistrict(t, old);
          return 'erase';
        }
        const width = 1 + roll(6);
        const ground = !roll(4) ? suggestDistrict(t) : tilesIn(t, ...xyOf(t, square(width)), width);
        if (!nameDistrict(t, `Rome ${total}`, ground, old)) return old ? 'change' : 'district';
      } else if (what < 30) {
        const beat = pick(s.beats);
        if (beat && !roll(3)) {
          t.dropBeat(beat.id);
          return 'drop';
        }
        const round = proposeRound(t, street());
        if (round.length >= 2) {
          if (beat && roll(2) && t.changeBeat(beat.id, round)) return 'redraw';
          if (t.addBeat(round)) return 'round';
        }
      } else if (what < 32) {
        const rows = tradeRows(t).filter((row) => row.good !== 'stone' || knowsStone(t));
        const stoneRow = knowsStone(t) && !roll(3) && pick(rows.filter((row) => row.good === 'stone'));
        const { partner, good, way } = stoneRow || pick(rows);
        const loads = roll(13);
        const kind = roll(5) ? way : 'none';
        // Choosing the opposite direction clears other partners in the same click.
        t.order(() => {
          if (kind !== 'none')
            for (const row of rows)
              if (row.good === good && row.way !== way)
                t.setTrade(row.partner, good, { kind: 'none', loads: 0 });
          const why = t.setTrade(partner, good, { kind, loads });
          if (why) throw Error(why);
        });
        return `trade ${partner} ${good} ${kind} ${loads}`;
      } else if (what === 32) {
        const b = pick(s.blds.filter((b) => hasOrders(t, b)));
        if (b) {
          const rows = storeRows(t, b).filter((row) => row.good !== 'stone' || knowsStone(t));
          const { good } = (!roll(2) && rows.find((row) => row.good === 'stone')) || pick(rows);
          t.setOrder(b.id, good, {
            kind: pick(['takes', 'refuses', 'fetches', 'clears'] as const),
            loads: roll(10),
          });
          return `store ${b.id} ${good}`;
        }
      } else if (what === 33) {
        const order = [...free.staffOrder];
        order.unshift(...order.splice(1 + roll(order.length - 1), 1));
        t.setStaffOrder(order);
        return 'crews';
      } else if (what === 34) {
        t.setPolicy({ harvest: s.policy.harvest === 'work' ? 'help' : 'work' });
        return 'harvest';
      } else if (what === 35) {
        t.setAuto(!s.auto);
        auto++;
        return 'auto';
      } else if (what === 36) {
        const r = pick(ruinsOf(t));
        if (r) {
          if (roll(2) && buildAgain(t, r.id)) return 'rebuild';
          if (t.remove(at(r))) return 'clear';
        }
        const home = pick(namedHomes(t));
        if (home && roll(2)) {
          pinFamily(t, home.id);
          return `pin ${home.family}`;
        }
        if (free.scenario && !(roll(2) ? t.payLoan() : t.buyStreet())) return 'loan';
        if (free.rank && free.rank !== free.rankSeen) {
          sawRank(t);
          return 'rank';
        }
      } else if (what < 40) {
        const b = pick(s.blds.filter((b) => b.work || BUILDINGS[b.kind].jobs));
        if (b?.work && t.rules.manyHands && roll(2)) {
          if ((b.kind === 'circus' || b.kind === 'greatCircus') && t.state.tick % 3 === 1) {
            t.holdRaces(b.id, !!b.races?.off);
            return `races ${b.id} ${!b.races?.off}`;
          }
          if (giantOf(b.kind) && t.state.tick % 3 === 2 && !t.grow(b.id)) return `grow ${b.id}`;
          if ((b.kind === 'amphitheatre' || b.kind === 'colosseum') && t.state.tick % 3 === 1) {
            const next = pick([...partnersOf(t.map), 'nobody' as const]);
            t.inviteGuests(b.id, next);
            return `guests ${b.id} ${next}`;
          }
          if (isGreat(b.kind)) {
            const before = b.work.when;
            t.buildWhen(b.id, (['winter', 'first', undefined] as const)[t.state.tick % 3]);
            return before !== b.work.when ? `when ${b.id}` : undefined;
          }
          const { double } = b.work;
          t.doubleHands(b.id, !double);
          // Not every work takes a second crew.
          return double !== b.work.double ? `hands ${b.id}` : undefined;
        }
        if (b) {
          t.pause(b.id, !b.paused);
          return `pause ${b.id}`;
        }
      } else if (what === 40) {
        const turn = roll(4);
        const yards = t.listOf('quarry', ['quarry']);
        // Best in the middle of a way: the ox is out, or on his way home with the block.
        const busy = yards.filter((b) => s.walkers.some((w) => w.job === 'ox' && w.bld === b.id));
        const yard = pick(busy.length ? busy : yards);
        // A yard that goes leaves its blocks for the next one.
        if (!turn && yard && t.remove(at(yard))) return `raze ${at(yard)}`;
        // Something stands or lies on the rock: the men go round it.
        if (turn === 1 && hasPits(t))
          for (let i = 0; i < 8; i++) {
            const on = pick(pick(rockFieldsOf(t.map)).tiles);
            const done = [
              () => t.pave([on]),
              () => t.place('plot', ...xyOf(t, on)),
              () => t.place('well', ...xyOf(t, on)),
              () => placePiece(t, 'wall', on, pick(neighbours(t, on))),
              () => placePiece(t, 'cypress', on),
            ][roll(5)]();
            if (done) return `rock ${on}`;
          }
        return build('quarry');
      } else if (what === 41 && knowsStone(t)) {
        const from = street();
        const route = [from, ...(path(t, from, street()) ?? [])].slice(0, 1 + roll(9));
        const end = route.findIndex((tile) => crossingAt(t, tile) || t.map.terrain[tile] === TERRAIN.ford);
        const road = end < 0 ? route : route.slice(0, end);
        const offer = pavingOffer(t, road);
        if (offer?.short)
          road.splice(road.indexOf(offer.tiles[Math.floor((offer.units - offer.short) / PAVING.units)]));
        if (paveWithStone(t, road)) return `stone ${road}`;
      } else if (what === 42) {
        const quarry = pick(t.listOf('quarry', ['quarry']).filter((b) => waiting(t, b) === STONE.store));
        const more = quarry && moreStone(t, quarry);
        if (more) {
          t.setOrder(more.store.id, 'stone', more.order);
          return `keep ${more.order.loads} ${more.store.id}`;
        }
      } else if (what === 43) {
        const c = pick(crossingsOf(t).filter((c) => !c.closed && !c.masons));
        if (c && !callMasons(t, c)) return `masons ${c.id}`;
      } else if (what === 44) {
        const c = pick(free.wall.map((n) => deckOf(t, n.key)).filter((c) => !!c));
        if (c && !mendCrossing(t, c)) return `notice ${c.id}`;
      } else if (what === 45) {
        const tiles = pick(pairs);
        if (!tiles) return;
        const [from, to] = tiles;
        const offer = crossingOffers(t, from, to).find((o) => o.kind === 'stone' && o.line);
        if (!offer?.line) return;
        const way = gapTo(t, new Set(offer.line.ends.map((e) => e.tile)));
        if (way && buildCrossing(t, from, to, 'stone', way)) return `cross stone ${from} ${to}`;
      }
    }
    // Retry an unavailable tool without counting a failed click as a successful move.
    const length = game < RANDOM_GAMES.family ? 180 : 420;
    for (let n = 0; n < length && total < steps && !free.ruined; n++, total++) {
      try {
        if (import.meta.main && total && total % 10000 === 0) console.log(`${total} steps checked`);
        streets = [];
        let action: string | undefined;
        while (!action) {
          action = move();
          // A click that fails can still share out the hands again.
          if (!action) lawful(false);
        }
        trace.push(action);
        if (trace.length > 16) trace.shift();
        const [key, target, value, answer] = action.split(' ');
        count(key);
        if (key === 'council' && free.twoStreets?.waiting && !last.freePlay?.twoStreets?.waiting)
          count(`street-${target}`);
        for (const deed of landDeeds(last, s)) count(deed);
        if (key === 'stage' && ['benches', 'tiers', 'stageWall', 'firstNight'].includes(value)) count(value);
        if (key === 'stage' && value === 'waterBridge') count(`piers-${answer}`);
        if (key === 'cross' && target === 'stone') count('stone-bridge');
        if ((key === 'store' || key === 'trade') && value === 'stone') count(`${key}-stone`);
        if (key === 'keep' && target === '8') count('keep-eight');
        if (key === 'mend') count(`mend-${value}`);
        if (key === 'answer') count(`answer-${value}`);
        if (s.blds.some((b) => b.kind === 'brewhouse' && b.fire)) count('kettle');
        if (s.blds.some((b) => b.kind === 'goldWasher' && b.helpers)) count('gold');
        if (s.blds.some((b) => b.beer)) count('drinks');
        if (windNow(t) || isStormJustOver(t)) count('storm');
        const text = saveTown(t);
        const now: State = JSON.parse(text).state;
        lawful(true);
        checkTruths(t, last, action);
        // Only the player chooses the family of the annals, and the end of a year looks after it.
        if (!['pin', 'time'].includes(key) && !Bun.deepEquals(last.freePlay!.pin, now.freePlay!.pin))
          throw Error('The family of the annals changed');
        const started =
          (key === 'stage' || key === 'council') &&
          now.blds.find((b) => b.work?.running && !last.blds.find((o) => o.id === b.id)?.work?.running);
        const orders = ['trade', 'store', 'keep', 'crews', 'harvest', 'pause'].includes(key);
        const changed =
          !orders ||
          !Bun.deepEquals(last.freePlay!.trade.orders, free.trade.orders) ||
          !Bun.deepEquals(last.freePlay!.staffOrder, free.staffOrder) ||
          !Bun.deepEquals(last.policy, s.policy) ||
          s.blds.some(
            (b, i) => b.paused !== last.blds[i].paused || !Bun.deepEquals(b.orders, last.blds[i].orders),
          );
        const permanent = [
          'time',
          'card',
          'auto',
          'undo',
          'letter',
          'order',
          'pin',
          'loan',
          // Coins that went back to a lender or to the mint, and a run that was called off, are over.
          ...['pay', 'take', 'no'],
          'rank',
          'call',
          'refuse',
          'loaf',
          'pedlar',
          'post',
          'grow',
          'mine',
          'years',
          'oysters',
          'wish',
          'favour',
          'patron',
          'rich',
          'war',
        ].includes(key);
        if (
          !permanent &&
          // The player can agree to an altar while the temple site he placed is
          // still open. That records a vote only. The site already has its own Undo.
          !(key === 'council' && now.next === last.next && !started) &&
          changed &&
          (!started ||
            isGod(started.kind) ||
            ['aqueduct', 'marketHall', 'theatre', ...POST_KINDS].includes(started.kind))
        ) {
          stack.push({
            index: total,
            before: last,
            after: now,
            move: action,
            auto,
            cost: last.money - now.money,
            ...(key === 'answer' && {
              said: {
                id: target as EventId,
                month: t.month(),
                event: structuredClone(eventOf(t, target as EventId)!),
              },
            }),
            ...(key === 'show' && {
              days: SHOW_MONTHS.map((month, i) => ({
                month,
                old: last.blds.find((b) => b.theatre)!.theatre!.programme[i],
              })).filter(({ old }, i) => old !== programmeOf(t)![i]),
            }),
            // Undo takes a new theatre away, also when its first stage is ready.
            stage:
              started && last.blds.some((b) => b.id === started.id)
                ? { id: started.id, name: runningStage(started)!.id }
                : undefined,
          });
          if (stack.length > UNDO_STEPS) stack.shift();
        }
        // With the first blow of the mint nobody goes back behind the day on which it was placed.
        const isStruck = coinOf(t)?.worked || coinFace(t);
        const mint = isStruck ? stack.map(({ move }) => move.startsWith('build mint')).lastIndexOf(true) : -1;
        // Once the first pair of loads is gone, removing the house cannot bring the invitation back.
        const house = patronOf(t)?.suppliedUntil
          ? stack.map(({ move }) => move.startsWith('build patron')).lastIndexOf(true)
          : -1;
        // A family has come: nobody takes back the plot that it lives on.
        const lived = stack
          .map(({ before, after }) =>
            after.blds.some((b) => t.bld(b.id)?.house?.level && !before.blds.some(({ id }) => id === b.id)),
          )
          .lastIndexOf(true);
        stack.splice(0, Math.max(house, mint, lived) + 1);
        if (t.canUndo !== !!stack.length) throw Error('Undo history differs');
        last = now;
        if (free.ruined || n === length - 1 || total === steps - 1) {
          const failure = compareFuture(t);
          if (failure) throw Error(failure.wrong);
        }
      } catch (error) {
        const failure = Error(
          `seed ${seed}${only ? ` --map=${only.key}` : ''}, step ${total + 1}, game ${game} (seed ${openingSeed}, move ${n + 1}), ${free.scenario?.id ?? t.map.key}, tick ${s.tick}\n${trace.join(' / ')}\n${error instanceof Error ? error.stack : error}`,
          { cause: error },
        );
        if (!import.meta.main) throw failure;
        // A bad town must not hide a different problem in the next game.
        console.error(failure.message);
        failures++;
        total++;
        break;
      }
    }
  }
  if (failures) throw Error(`${failures} games failed`);
  return counts;
}
if (import.meta.main) {
  const seed = Number(Bun.argv[2] ?? 944805),
    steps = Number(Bun.argv[3] ?? 10000);
  if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(steps) || steps < 1)
    throw Error('Use an integer seed and a positive number of steps');
  const option = Bun.argv[4];
  const map = FREE_MAPS.find((m) => option === `--map=${m.key}`);
  if ((option && !map) || Bun.argv.length > 6)
    throw Error(`Choose --map= followed by one of ${FREE_MAPS.map((m) => m.key).join(', ')}`);
  const game = Bun.argv[5] ?? '--game=0';
  const firstGame = Number(game.slice(7));
  if (!/^--game=\d+$/.test(game) || !Number.isSafeInteger(firstGame))
    throw Error('Use --game= followed by the game number');
  const counts = randomPlayer(seed, steps, map, firstGame);
  const story = map ? undefined : storyChoices(seed);
  console.log({ seed, steps, map: map?.key, counts, story });
}
