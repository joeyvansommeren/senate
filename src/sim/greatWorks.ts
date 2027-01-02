// The great works that a builders' camp puts up: docs/plan/32-monuments.md. One load is one piece of work, and the work goes on as far
// as its loads came. So a site stops for one reason at a time, and restOf() is the only place that knows which one.
// The parts that one sees rise are pictures only: see view/greatParts.ts. No rule asks for them.

import { sidesOf } from '../data/footprint';
import type { God } from '../data/gods';
import { LOAD } from '../data/goods';
import {
  BRONZE_BEAUTY,
  CAMP,
  FOUNTAIN_OPENS,
  GREAT,
  GREAT_WORKS,
  type Great,
  type GreatStage,
  isGiant,
  isGreat,
  MASTER_COMES,
  MASTER_EATS,
  STAKES_FROM,
  TAKEN_IN_USE,
  WINTER_WORK,
  WORKS_FOR,
} from '../data/greatWorks';
import { RANKS } from '../data/rank';
import { scenarioOf } from '../data/scenarios';
import { GREAT_NEWS, GREAT_WORDS } from '../data/text/greatWorks';
import { RANK_CARDS } from '../data/text/rank';
import { GOOD_NAMES, PLACE_PROBLEMS, STAGE_PROBLEMS } from '../data/text/rules';
import { partnersOf } from '../data/trade';
import { SNOW_LIES } from '../data/weather';
import { MONTH, SCHEDULE } from '../data/year';
import { publicWater } from './beautyCare';
import { today } from './calendar';
import { note } from './coins';
import { layCartWays, shareErrands } from './errands';
import { returnBids, stepForum } from './forum';
import { stepEvenings, waterForWall } from './fountains';
import { stepGames } from './games';
import {
  becomeGiant,
  becomeSmall,
  forgetSmall,
  giantOf,
  giantSpot,
  mayGrow,
  placesOf,
  smallOf,
  whyNotGrow,
} from './giants';
import { greatGodRefusal, greatTempleStageDone } from './gods';
import { add, countUsed, foodMonths, type Wait } from './goods';
import { fellTrees, storeLogs, treesReturn, treesStay, treesUnder } from './greatTrees';
import { doorsOf, isJoined, pathBetween, tileAt } from './ground';
import { countPeople } from './homes';
import { markReaders, stepReadings } from './library';
import { markPeace, stepPeace } from './peace';
import { recallBuilders, send } from './people';
import { placesFor } from './places';
import { stepRaces } from './races';
import { shareWorkers } from './staff';
import { has } from './stores';
import { addNotice } from './story/wall';
import { hasQuayNear, isSailing, shipComes } from './sundial';
import { areHomesNear, familyForTomb, stepTomb } from './tomb';
import type { Town } from './town';
import { mostLoads } from './trade';
import type { Bld, Good, Kind, Walker, Work } from './types';
import { snowNow } from './weather';
import { backOfStage, waterSupply } from './works';

/** The notices of finished stages begin so. */
export const GREAT_NOTICE = 'great-';
export const greatsOf = (t: Town) => t.listOf('great works of the camp', GREAT_WORKS);
export const campsOf = (t: Town) => t.listOf('camp', ['camp']);
/** Only stakes and a cord: sheep and people cross it, it costs nothing, and nobody has begun. */
export const isStaked = (b: Pick<Bld, 'kind' | 'work'>) =>
  isGreat(b.kind) && !b.work?.done && !b.work?.running;
/** This land knows the work, and the town is large enough to think of it. */
export const mayStake = (t: Town, kind: Great) =>
  t.rules.greatWorks &&
  !isGiant(kind) &&
  GREAT[kind].maps.includes(t.map.key) &&
  (countPeople(t) >= STAKES_FROM || greatsOf(t).some((b) => b.kind === kind));

// ---------- a stage and its pieces ----------
export const greatStages = (b: Pick<Bld, 'kind'>): GreatStage[] =>
  isGreat(b.kind) ? GREAT[b.kind].stages : [];
/** The stage that goes on. */
export const stageNow = (b: Bld): GreatStage | undefined =>
  b.work?.running ? greatStages(b)[b.work.done] : undefined;
export const isFinished = (b: Bld) => b.work?.done === greatStages(b).length;
/** All of a stage, in ticks of one hand. */
export const workIn = ({ hands, months }: GreatStage) => hands * months * MONTH;
export const piecesIn = ({ loads }: GreatStage) => Math.max(1, loads.length);
/** What the save keeps of a stage that runs: see greatBills.ts. */
export const billOf = (stage: GreatStage) => ({
  stage: stage.id,
  ticks: workIn(stage),
  pieces: piecesIn(stage),
  loads: [...stage.loads],
});
/** The part of the running stage that is done, from 0 to 1. */
export function partDone(b: Bld): number {
  const stage = stageNow(b);
  return stage ? 1 - b.work!.ticksLeft / workIn(stage) : 0;
}
/** The piece that they work on, counted from 0. */
export function pieceNow(b: Bld): number {
  const stage = stageNow(b)!;
  const pieces = piecesIn(stage);
  // A tiny step less, because three thirds are not one for a computer.
  return Math.min(pieces - 1, Math.floor(partDone(b) * pieces + 1e-9));
}
/** Coins of the pieces before this one. */
const coinsUntil = (stage: GreatStage, piece: number) => Math.round((stage.coins * piece) / piecesIn(stage));
/** Coins for this piece, and for those before it that nobody has paid: Hercules can carry the work over the end of some pieces. */
const dueFor = (stage: GreatStage, piece: number, paid = 0) =>
  Math.max(0, coinsUntil(stage, piece + 1) - coinsUntil(stage, paid));

/** The load of this piece is still on its way. */
function lackedNow(b: Bld): Good | undefined {
  const stage = stageNow(b)!;
  const piece = pieceNow(b);
  const good = stage.loads[piece];
  if (!good) return undefined;
  const wanted = stage.loads.slice(0, piece + 1).filter((one) => one === good).length * LOAD;
  return (b.work!.got[good] ?? 0) < wanted ? good : undefined;
}

// ---------- the camp ----------
type Place = Pick<Bld, 'kind' | 'x' | 'y' | 'front'>;
const far = (a: Place, b: Place) => {
  const [one, other] = [sidesOf(a), sidesOf(b)];
  return Math.max(a.x - b.x - other[0], b.x - a.x - one[0], a.y - b.y - other[1], b.y - a.y - one[1]) + 1;
};
/** The camp that serves this ground: the nearest one, ready or not. */
export const campNear = (t: Town, b: Place): Bld | undefined =>
  campsOf(t)
    .filter((camp) => far(camp, b) <= CAMP.reach)
    .sort((a, c) => Number(!!a.site) - Number(!!c.site) || far(a, b) - far(c, b) || a.id - c.id)[0];

/** A camp here would reach each work that is not finished. */
export const servesStakes = (t: Town, x: number, y: number) =>
  greatsOf(t).every((b) => isFinished(b) || far({ kind: 'camp', x, y }, b) <= CAMP.reach);

// ---------- why nothing happens ----------
export type RestWhy =
  | 'paused'
  | 'noCamp'
  | 'campSite'
  | 'street'
  | 'campStreet'
  | 'master'
  | 'hunger'
  | 'season'
  | 'goods'
  | 'coins'
  | 'frost'
  | 'sea'
  | 'quay'
  | 'hands';
export interface Rest {
  why: RestWhy;
  good?: Good;
  /** Loads of it that this stage still waits for. */
  loads?: number;
}
/** The first thing that stands in the way, or undefined while they work. */
export function restOf(t: Town, b: Bld): Rest | undefined {
  if (!stageNow(b)) return undefined;
  const cause = restButHands(t, b);
  if (cause) return cause;
  return campNear(t, b)!.staffed ? undefined : { why: 'hands' };
}
/** The same, without the people: the plan of the workers asks this, and must not ask who works now. */
function restButHands(t: Town, b: Bld): Rest | undefined {
  const { work } = b;
  const stage = stageNow(b);
  if (!stage || !work) return undefined;
  if (b.paused) return { why: 'paused' };
  const camp = campNear(t, b);
  if (!camp) return { why: 'noCamp' };
  if (camp.site) return { why: 'campSite' };
  if (camp.paused) return { why: 'paused' };
  if (!isJoined(t, doorsOf(t, camp), doorsOf(t, b)) || !isJoined(t, [t.map.gate], doorsOf(t, b)))
    return { why: 'street' };
  // A work can have a street on two sides that do not meet. The masters go from the gate to the camp, and not to the work.
  if (work.master && !work.master.here && !isJoined(t, [t.map.gate], doorsOf(t, camp)))
    return { why: 'campStreet' };
  if (work.master && !work.master.here) return { why: work.master.away ? 'hunger' : 'master' };
  if (stage.sails && !hasQuayNear(t, b.x, b.y, sidesOf(b))) return { why: 'quay' };
  if (stage.sails && !isSailing(t)) return { why: 'sea' };
  // No ship sails in the months of "in winter", so that answer waits for the next stage.
  if (!stage.sails && work.when === 'winter' && !WINTER_WORK.includes(today(t).month))
    return { why: 'season' };
  const good = lackedNow(b);
  if (good) return { why: 'goods', good, loads: (stage.goods[good]! - (work.got[good] ?? 0)) / LOAD };
  const piece = pieceNow(b);
  if ((work.paid ?? 0) <= piece && t.state.money - dueFor(stage, piece, work.paid) < t.creditLimit)
    return { why: 'coins' };
  if (stage.frost && snowNow(t) >= SNOW_LIES) return { why: 'frost' };
  return undefined;
}
const wantsBuilders = (t: Town, b: Bld) => !!stageNow(b) && !restButHands(t, b);

/** In words, for its panel and its sign. */
export function restSays(b: Bld, { why, good, loads = 0 }: Rest): string {
  if (why === 'goods') return GREAT_WORDS.waitsFor(loads, GOOD_NAMES[good!]);
  if (why === 'master') return GREAT_WORDS.master(stageNow(b)!.master!);
  return GREAT_WORDS.rest[why];
}
/** What the sign over the site shows. */
const SIGNS: Partial<Record<RestWhy, Wait['why']>> = {
  goods: 'goods',
  street: 'gate',
  campStreet: 'gate',
  season: 'rest',
  sea: 'rest',
  frost: 'rest',
};
export function greatWait(t: Town, b: Bld): Wait | undefined {
  const rest = restOf(t, b);
  return rest && { why: SIGNS[rest.why] ?? 'trouble', text: restSays(b, rest) };
}

/** What a great work stands still for now. */
export const goodAtRest = (t: Town): Good | undefined =>
  t.rules.greatWorks ? greatsOf(t).flatMap((b) => restOf(t, b)?.good ?? [])[0] : undefined;
/** Goods that a later stage asks for, that no partner sells, and that nobody makes here. A vine takes years, so he hears it early. */
export function notHereYet(t: Town, b: Bld): Good[] {
  const later = greatStages(b).slice(b.work!.done);
  return (['wine', 'oil'] as const).filter(
    (good) =>
      later.some(({ goods }) => goods[good]) &&
      !t.state.blds.some(({ kind }) => kind === (good === 'wine' ? 'winePress' : 'olivePress')) &&
      !partnersOf(t.map).some((one) => mostLoads(t, one, good, 'buy')),
  );
}

// ---------- hands ----------
/** Beside the builders of the camp. */
const moreHands = (b: Bld) => Math.max(0, stageNow(b)!.hands - CAMP.builders);
/** The builders are paid while there is something to do. */
export const campJobs = (t: Town, camp: Bld) =>
  greatsOf(t).some((b) => wantsBuilders(t, b) && campNear(t, b) === camp) ? CAMP.builders : 0;
/** "First": the work takes its hands in the order of the player, as a workshop does. Else it takes who is over. */
export const greatJobs = (t: Town, b: Bld) =>
  b.work!.when === 'first' && wantsBuilders(t, b) ? moreHands(b) : 0;
/** Who has no other work, after everybody else has his people. "free" are those. Gives how many are left. */
export function sendGreatHands(t: Town, free: number): number {
  let left = Math.max(0, free);
  for (const b of greatsOf(t)) {
    const work = b.work!;
    delete work.hands;
    if (!wantsBuilders(t, b) || !campNear(t, b)!.staffed || b.staffed) continue;
    const some = Math.min(left, moreHands(b));
    if (some) work.hands = some;
    left -= some;
  }
  return left;
}
/** Those people. They are paid as everybody. */
export const greatHands = (t: Town) => greatsOf(t).reduce((sum, b) => sum + (b.work!.hands ?? 0), 0);
/** All who are at this site now: builders and hands. */
export function peopleAt(t: Town, b: Bld): number {
  const stage = stageNow(b);
  if (!stage || restOf(t, b)) return 0;
  return Math.min(CAMP.builders, stage.hands) + (b.staffed ? moreHands(b) : (b.work!.hands ?? 0));
}

/** Months until the running stage is ready, for all who work there now. The time of a great work is counted for one hand. */
export function monthsLeft(t: Town, b: Bld): number {
  const { ticksLeft, second } = b.work!;
  const stage = isGreat(b.kind) && stageNow(b);
  const people = stage ? peopleAt(t, b) || Math.min(CAMP.builders, stage.hands) : second ? 2 : 1;
  return Math.ceil(ticksLeft / people / MONTH);
}

// ---------- what others brought ----------
/** The first stage of a work that somebody else began, as far as they came: "share" is from 0 to 1. What they brought lies in it and is
 * paid. All of it is a whole stage, and without any of it the stakes stand there. */
export function beginWith(t: Town, b: Bld, share: number) {
  const [stage] = greatStages(b);
  const pieces = piecesIn(stage);
  const laid = Math.min(pieces, Math.floor(share * pieces + 1e-9));
  const work = b.work!;
  if (laid === pieces) work.done = 1;
  else if (laid) {
    const got: Partial<Record<Good, number>> = {};
    for (const good of stage.loads.slice(0, laid)) got[good] = (got[good] ?? 0) + LOAD;
    Object.assign(work, {
      running: true,
      ticksLeft: Math.floor((workIn(stage) * (pieces - laid)) / pieces),
      got,
      paid: laid,
      bill: billOf(stage),
      ...(stage.master && { master: { due: t.month() + MASTER_COMES } }),
    });
  }
}
/** What the men wait for now, and then the other goods of this stage that are not at the site. */
export function lacksNow(b: Bld, good: Good, loads: number): [Good, units: number][] {
  const { goods } = greatStages(b)[b.work!.done];
  const others = (Object.entries(goods) as [Good, number][])
    .filter(([one]) => one !== good)
    .map(([one, units]): [Good, number] => [one, units - (b.work!.got[one] ?? 0)]);
  return [[good, loads * LOAD], ...others.filter(([, units]) => units > 0)];
}
// ---------- to begin ----------
const begun = (t: Town) => greatsOf(t).reduce((sum, b) => sum + (isStaked(b) ? 0 : placesOf(b)), 0);
/** The next place for a great work: which one it is, and how many people open it. Undefined when this land has no other work, or when
 * the town has all its places. */
export function nextPlace(t: Town): { nth: number; people: number } | undefined {
  const nth = begun(t);
  const people = WORKS_FOR[nth];
  const others = GREAT_WORKS.filter((kind) => !isGiant(kind) && GREAT[kind].maps.includes(t.map.key)).length;
  return people === undefined || nth >= others ? undefined : { nth: nth + 1, people };
}
/** An episode of a saga can ask for another number: its town did not grow as a free one. */
const peopleInStory = (t: Town, kind: Great) => {
  const id = t.state.freePlay?.saga?.book.id;
  return id === undefined ? undefined : scenarioOf(id).episode?.asks[kind];
};
/** People that the town needs before the next stage. A work that has begun is never too large for its town. */
export const peopleFor = (t: Town, b: Pick<Bld, 'kind' | 'work'>) =>
  isStaked(b) && isGreat(b.kind)
    ? (peopleInStory(t, b.kind) ??
      Math.max(GREAT[b.kind].people, WORKS_FOR[begun(t)] ?? Number.POSITIVE_INFINITY))
    : 0;
/** Why the next stage cannot begin now. An empty text if it can. */
export function whyNotBegin(t: Town, b: Bld, answer?: string): string {
  const stage = greatStages(b)[b.work!.done];
  if (!stage) return STAGE_PROBLEMS.finished;
  if (b.work!.running) return STAGE_PROBLEMS.running;
  const other = greatsOf(t).find((one) => one !== b && one.work!.running);
  if (other) return GREAT_WORDS.other(other.kind);
  const { rank = 0 } = GREAT[b.kind as Great];
  if (isStaked(b) && (t.state.freePlay?.rank ?? 0) < rank)
    return GREAT_WORDS.rank(RANK_CARDS[RANKS[rank - 1].id].roman);
  if (isStaked(b) && (t.state.freePlay?.deeds.length ?? 0) < (GREAT[b.kind as Great].deeds ?? 0))
    return GREAT_WORDS.deeds;
  if (b.kind === 'roundTomb' && isStaked(b) && areHomesNear(t, b.x, b.y, sidesOf(b)))
    return PLACE_PROBLEMS.homesNear;
  if (b.kind === 'roundTomb' && isStaked(b) && !familyForTomb(t)) return GREAT_WORDS.family;
  const people = peopleFor(t, b);
  if (countPeople(t) < people) return GREAT_WORDS.people(people);
  const stays = !b.work!.done && treesStay(t, treesUnder(t, b));
  if (stays) return PLACE_PROBLEMS[stays];
  if (countPeople(t) < (stage.people ?? 0)) return GREAT_WORDS.people(stage.people!);
  if (!campNear(t, b)) return GREAT_WORDS.rest.noCamp;
  if (!doorsOf(t, b).length) return GREAT_WORDS.rest.street;
  if (stage.sails && !hasQuayNear(t, b.x, b.y, sidesOf(b))) return GREAT_WORDS.rest.quay;
  const water = b.kind === 'fountainWall' ? waterForWall(t, b) : 0;
  const left = waterSupply(t) - publicWater(t);
  if (water && (!b.work!.done || b.work!.done === FOUNTAIN_OPENS) && water > left)
    return GREAT_WORDS.water(water, left);
  if (stage.asks && !(answer && stage.asks.includes(answer))) return STAGE_PROBLEMS.answer;
  const refusal = stage.sets && greatGodRefusal(t, b, answer as God);
  if (refusal) return refusal;
  const first = dueFor(stage, 0);
  return t.state.money - first < t.creditLimit ? STAGE_PROBLEMS.money(first, Math.floor(t.state.money)) : '';
}
/** Why a giant cannot grow round this work now, or an empty text. */
export function whyNotGiant(t: Town, b: Bld): string {
  const kind = giantOf(b.kind);
  if (!kind || !mayGrow(t, b)) return STAGE_PROBLEMS.finished;
  const other = greatsOf(t).find((one) => one.work!.running);
  if (other) return GREAT_WORDS.other(other.kind);
  const people = Math.max(GREAT[kind].people, WORKS_FOR[begun(t)] ?? Number.POSITIVE_INFINITY);
  if (!Number.isFinite(people)) return GREAT_WORDS.noPlace;
  if (countPeople(t) < people) return GREAT_WORDS.people(people);
  const why = whyNotGrow(t, b);
  if (why) return why;
  // The camp serves the new ground, which is nearer to it than the small work.
  if (!campNear(t, giantSpot(b))) return GREAT_WORDS.rest.noCamp;
  const first = dueFor(GREAT[kind].stages[0], 0);
  return t.state.money - first < t.creditLimit ? STAGE_PROBLEMS.money(first, Math.floor(t.state.money)) : '';
}
/** The small work becomes the giant, and its first stage begins. Gives the reason if that is not possible, else an empty text. */
export function startGiant(t: Town, b: Bld): string {
  const why = whyNotGiant(t, b);
  if (why) return why;
  becomeGiant(t, b);
  // It was possible a moment ago, and the giant stands on the same middle. If not, nothing has happened.
  const late = startGreat(t, b);
  if (late) becomeSmall(t, b, GREAT[smallOf(b.kind)!].stages.length);
  return late;
}
/** Begins the next stage. Gives the reason if that is not possible, else an empty text. */
export function startGreat(t: Town, b: Bld, answer?: string): string {
  const why = whyNotBegin(t, b, answer);
  if (why) return why;
  const work = b.work!;
  const stage = greatStages(b)[work.done];
  const since = t.state.tick;
  const gives = () => {
    const now = t.bld(b.id);
    return backOfStage(t, coinsUntil(stage, now?.work?.paid ?? 0), since, now);
  };
  const undo = () => takeBack(t, b.id, stage.id, since);
  t.remember(
    Object.assign(undo, { gives, grows: work.small && b.id }),
    () => stageOf(t, b.id)?.id !== stage.id,
  );
  Object.assign(work, { running: true, ticksLeft: workIn(stage), got: {}, bill: billOf(stage) });
  if (stage.sets) {
    work.god = answer as God;
    b.god = { whole: false };
  } else if (stage.many) work.quarters = [...(work.quarters ?? []), answer!];
  else if (stage.asks) work.answer = answer;
  if (b.kind === 'roundTomb' && !work.done) b.family = familyForTomb(t)?.family;
  if (stage.master) work.master = { due: t.month() + MASTER_COMES };
  layCartWays(t);
  shareWorkers(t);
  t.revision++;
  return '';
}
const stageOf = (t: Town, id: number) => {
  const b = t.bld(id);
  return b && stageNow(b);
};
/** The player takes back that he began: coins and goods come back. What is finished stays, and then false tells that. */
function takeBack(t: Town, id: number, stageId: string, since: number): boolean {
  const b = t.bld(id);
  const stage = b && stageNow(b);
  if (!b || stage?.id !== stageId) return false;
  const work = b.work!;
  const got = { ...work.got };
  if (work.trees && !work.done) {
    // The trees stand again, so their wood is no wood.
    got.wood = Math.max(0, (got.wood ?? 0) - work.trees.into);
    treesReturn(t, b, true);
    delete work.trees;
  }
  const { coins } = backOfStage(t, coinsUntil(stage, work.paid ?? 0), since);
  if (stage.sets) {
    delete work.god;
    delete b.god;
  } else if (stage.many) {
    work.quarters!.pop();
    if (!work.quarters!.length) delete work.quarters;
  } else if (stage.asks) delete work.answer;
  if (b.kind === 'roundTomb' && !work.done) delete b.family;
  endStage(t, b);
  // Nobody is called any more. Who is on the road turns round before he is seen.
  t.state.walkers = t.state.walkers.filter((w) => w.job !== 'master' || w.bld !== id || w.left);
  recallBuilders(t, b, got, since);
  returnBids(t, 'works', coins);
  // A giant that has nothing yet is the small one again.
  if (work.small && !work.done) becomeSmall(t, b, GREAT[smallOf(b.kind)!].stages.length);
  t.state.money += coins;
  note(t, 'works', coins);
  t.rebuild();
  return true;
}
/** Nobody is at the site any more. */
function endStage(t: Town, b: Bld) {
  const work = b.work!;
  if (work.master?.here) sendHome(t, b);
  Object.assign(work, { running: false, ticksLeft: 0, got: {} });
  for (const key of ['paid', 'hands', 'master', 'came', 'bill'] as const) delete work[key];
  b.staffed = false;
}
/** In winter, when hands are free, or first. */
export function setWhen(t: Town, b: Bld, when: Work['when']) {
  if (!isGreat(b.kind) || isFinished(b)) return;
  if (when) b.work!.when = when;
  else delete b.work!.when;
  shareWorkers(t);
  t.revision++;
}

// ---------- time ----------
/** The trees go first, so a site that only waits for wood begins with them. */
const mayFell = (t: Town, b: Bld) => {
  const why = restOf(t, b)?.why;
  return !why || why === 'goods' || why === 'hands';
};
export function stepGreatWorks(t: Town, tickOfMonth: number) {
  if (!t.rules.greatWorks) return;
  stepRaces(t, tickOfMonth);
  stepPeace(t, tickOfMonth);
  stepTomb(t, tickOfMonth);
  stepEvenings(t, tickOfMonth);
  stepReadings(t, tickOfMonth);
  stepForum(t, tickOfMonth);
  stepGames(t, tickOfMonth);
  for (const b of greatsOf(t)) {
    if (b.work!.master) stepMaster(t, b, tickOfMonth);
    if (!tickOfMonth && b.work!.ready === t.month() - TAKEN_IN_USE * 12) {
      delete b.work!.ready;
      b.work!.inUse = true;
      t.revision++;
    }
    const stage = stageNow(b);
    if (stage && !b.work!.done && !b.work!.trees && mayFell(t, b)) fellTrees(t, b, stage.goods.wood ?? 0);
    const people = stage ? peopleAt(t, b) : 0;
    if (!stage || !people) continue;
    const work = b.work!;
    const piece = pieceNow(b);
    if ((work.paid ?? 0) <= piece) {
      const coins = dueFor(stage, piece, work.paid);
      t.state.money -= coins;
      note(t, 'works', -coins);
      work.paid = piece + 1;
    }
    // Never into the next piece: that one may still wait for its load. Rounded down, or a piece of 11 or 13 never ends.
    const end = Math.floor((workIn(stage) * (piecesIn(stage) - piece - 1)) / piecesIn(stage));
    work.ticksLeft = Math.max(end, work.ticksLeft - people);
    if (work.ticksLeft > 0) continue;
    work.done++;
    endStage(t, b);
    if (work.done === 1) {
      storeLogs(t, b);
      // What stood on its new ground before belongs to the past.
      if (work.small) t.settleGrowth(b);
      forgetSmall(b);
    }
    if (isFinished(b)) {
      delete work.when;
      work.ready = t.month();
    }
    t.revision++;
    t.news.push({ what: 'stage', id: b.id });
    tell(t, b, stage.id);
    if (b.kind === 'greatTemple') greatTempleStageDone(t, b);
    if (b.kind === 'peaceAltar') markPeace(t);
    if (b.kind === 'library') markReaders(t);
    if (stage.sails) shipComes(t, b);
    if ((b.kind === 'fountainWall' || b.kind === 'greatSundial') && isFinished(b)) shareErrands(t);
    shareWorkers(t);
    // People come to the new altar at once.
    if (b.kind === 'greatTemple') shareErrands(t);
  }
}

/** The sign writer has seen it. */
function tell(t: Town, b: Bld, stageId: string) {
  const isLast = isFinished(b);
  addNotice(
    t,
    t.state.freePlay!,
    isLast ? 'deed' : 'news',
    `${GREAT_NOTICE}${stageId}`,
    GREAT_NEWS[stageId],
    tileAt(t, b.x + 1, b.y + 1),
  );
}

// ---------- the masters ----------
const isWalking = (t: Town, b: Bld) => t.state.walkers.some((w) => w.job === 'master' && w.bld === b.id);
/** They come by road with a mule and a box, eat what the town eats, and go home when there is nothing. */
function stepMaster(t: Town, b: Bld, tickOfMonth: number) {
  const master = b.work!.master!;
  const camp = campNear(t, b);
  if (master.here) {
    if (tickOfMonth === SCHEDULE.taxes) eat(t, b);
    return;
  }
  if (master.away) {
    if (tickOfMonth === SCHEDULE.taxes && foodMonths(t) >= 1) {
      delete master.away;
      master.due = t.month() + 1;
    }
    return;
  }
  if (tickOfMonth % SCHEDULE.halfMonth !== SCHEDULE.leaveAt || t.month() < master.due! || isWalking(t, b))
    return;
  const way = camp && !camp.site && pathBetween(t, [t.map.gate], doorsOf(t, camp));
  if (way) send(t, 'master', b.id, way, { place: camp.id });
}
function eat(t: Town, b: Bld) {
  const { master } = b.work!;
  const { floors, patience } = MASTER_EATS;
  for (const good of ['bread', 'grain'] as const) {
    const place = placesFor(t, good).find((one) => has(one, good) >= floors);
    if (!place) continue;
    add(place, good, -floors);
    countUsed(t, good, floors);
    delete master!.hungry;
    return;
  }
  master!.hungry = (master!.hungry ?? 0) + 1;
  if (master!.hungry < patience) return;
  sendHome(t, b);
  b.work!.master = { away: true };
}
function sendHome(t: Town, b: Bld) {
  const camp = campNear(t, b);
  const way = pathBetween(t, camp ? doorsOf(t, camp) : doorsOf(t, b), [t.map.gate]);
  if (way) send(t, 'master', b.id, way, { left: 1 });
}
/** They are at the end of their way, and nobody walks there any more. */
export function masterArrives(t: Town, w: Walker) {
  const b = t.bld(w.bld);
  const { due = Number.POSITIVE_INFINITY } = b?.work?.master ?? {};
  // Only who was called for this month has come for this stage.
  if (w.left || !b?.work || t.month() < due) return;
  b.work.master = { here: true };
  shareWorkers(t);
  t.revision++;
}

// ---------- what it gives ----------
/** The finished bronze is seen from far. The nearer, the more. */
export function greatBeauty(t: Town, tile: number): number {
  let points = 0;
  for (const b of greatsOf(t)) {
    if (b.kind !== 'greatBronze' || !isFinished(b)) continue;
    const [x, y] = [tile % t.map.size, Math.floor(tile / t.map.size)];
    const [wide, deep] = sidesOf(b);
    const gap = Math.max(b.x - x, x - b.x - wide + 1, b.y - y, y - b.y - deep + 1, 0);
    if (gap <= BRONZE_BEAUTY.reach) points += BRONZE_BEAUTY.points - gap;
  }
  return points;
}
/** Camps and works that a town may place now. */
export const greatTools = (t: Town): Kind[] => [
  ...GREAT_WORKS.filter((kind) => mayStake(t, kind)),
  ...(greatsOf(t).length || campsOf(t).length ? (['camp'] as const) : []),
];
