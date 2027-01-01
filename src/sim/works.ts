// The great works. They go up in stages.

import { aqueductStages, MARKET_HALL } from '../data/bigTown';
import { inBrick } from '../data/bricks';
import { EPISODES } from '../data/episodes';
import { RETURN } from '../data/episodes/four';
import { GOD_IDS, godStages, isGod, isTemple, templeHas } from '../data/gods';
import { ALL_GOODS } from '../data/goods';
import { GREAT, GREAT_WORKS, isGreat } from '../data/greatWorks';
import type { ModeRules } from '../data/modes';
import { isPostKind, POST_KINDS, POST_STAGES, RIVER_PORT_STAGES, WHARF_STAGES } from '../data/posts';
import { STAGE_PROBLEMS, WORK } from '../data/text';
import { THEATRE_WORDS } from '../data/text/theatre';
import { THEATRE, theatreStages } from '../data/theatre';
import { ARMS_SHOPS, LOTS } from '../data/war/pieces';
import { CONDUIT_WATER, SECOND_CHANNEL, SECOND_WATER, type StageDef, WORKS } from '../data/works';
import { MONTH } from '../data/year';
import { recordOpening } from './annals';
import { aqueductWater } from './aqueduct';
import { note } from './coins';
import { layCartWays, shareErrands } from './errands';
import { returnBids } from './forum';
import { godStageDone } from './gods';
import { startGreat, stepGreatWorks } from './greatWorks';
import { doorsOf } from './ground';
import { holdFeast, recallBuilders } from './people';
import { postStageDone } from './posts';
import { hasWaves, isFromBefore, isWharf } from './shoreSide';
import { stepShows } from './shows';
import { hullStepDone, stepsOf } from './slip';
import { shareWorkers } from './staff';
import { oldChannel } from './streetWater';
import { lacksPeople, markTheatreStage, theatreChoice } from './theatre';
import type { Back, Town } from './town';
import type { Bld, Good, Kind } from './types';
import { lotDone } from './war/armoury';
import { isResting } from './war/book';

const CONDUIT = [...WORKS.conduit, SECOND_CHANNEL];
/** The stages of a great work in this town. */
export function stagesOf(t: { rules: ModeRules } | Town, b: Bld): StageDef[] {
  if (b.kind === 'conduit') return t.rules.secondChannel ? CONDUIT : WORKS.conduit;
  if (b.kind === 'port' && 'map' in t && !hasWaves(t, b))
    // An older port at a river has its scales in the office, so that one is still offered.
    return upTo(b, isWharf(t, b) && !isFromBefore(t, b) ? WHARF_STAGES : RIVER_PORT_STAGES);
  return stagesOfKind(b);
}
/** What an older town has paid for stays, and so does the part that its people build now. Nothing more is offered. */
const upTo = ({ work }: Bld, stages: number) =>
  POST_STAGES.port.slice(0, Math.max(stages, (work?.done ?? 0) + (work?.running ? 1 : 0)));
const stagesOfKind = (b: Bld) => (b.work?.brick ? inBrick(b.kind, usualStages(b)) : usualStages(b));
function usualStages(b: Bld): StageDef[] {
  if (b.kind === 'conduit') return CONDUIT;
  if (b.kind === 'aqueduct') return aqueductStages(b.line!.length, b.work?.stone);
  if (b.kind === 'marketHall') return MARKET_HALL;
  if (b.kind === 'slip') return stepsOf(b);
  if (isPostKind(b.kind)) return POST_STAGES[b.kind];
  if (b.theatre) return theatreStages(b.theatre.back, b.theatre.seats);
  if (isGod(b.kind)) return godStages(b.kind);
  if (b.lot) return [LOTS[b.lot]];
  if (isGreat(b.kind)) return GREAT[b.kind].stages;
  return b.kind === 'temple' ? WORKS.temple : [];
}
const conduitStage = (t: Town) => t.state.blds.find((b) => b.kind === 'conduit')?.work?.done ?? 0;
/** Water runs from the mended tower on, also while the second channel is dug. */
export const conduitRuns = (t: Town) => conduitStage(t) >= WORKS.conduit.length;
/** Finished stages of the temple, 0 if there is none. */
export const templeStage = (t: Town) => t.state.blds.find((b) => b.kind === 'temple')?.work?.done ?? 0;
/** The number of a stage of the temple, counted from 1. */
export const templeStageCalled = (id: string) => WORKS.temple.findIndex((stage) => stage.id === id) + 1;
/** Has this temple its roof, for Ceres or for one of the eight? */
export const hasTempleRoof = ({ kind, work }: Bld) =>
  kind === 'temple'
    ? (work?.done ?? 0) >= templeStageCalled('roof')
    : isTemple(kind) && templeHas({ kind, work }, 'roof');
export const waterSupply = (t: Town) => {
  if (t.isTest) return t.map.waterSupply;
  const book = t.state.freePlay?.scenario;
  const tower = book?.id === RETURN && book.state === 'open' ? oldChannel(book) : CONDUIT_WATER;
  const old = conduitStage(t) > CONDUIT.indexOf(SECOND_CHANNEL) ? SECOND_WATER : conduitRuns(t) ? tower : 0;
  return t.rules.bigTown ? old + aqueductWater(t) : old;
};

/** The stage that is going on now. */
export const runningStage = (b: Bld): StageDef | undefined =>
  b.work?.running ? stagesOfKind(b)[b.work.done] : undefined;

/** Goods that the running stage still waits for. */
export function lackingGoods(b: Bld): [good: Good, units: number][] {
  const stage = runningStage(b);
  if (!stage) return [];
  return ALL_GOODS.map((good): [Good, number] => [
    good,
    (stage.goods[good] ?? 0) - (b.work!.got[good] ?? 0),
  ]).filter(([, units]) => units > 0);
}

/** Hands that the running stage wants now. They come when all its goods are there. */
export const buildersOf = (b: Bld) => (lackingGoods(b).length ? 0 : (runningStage(b)?.hands ?? 0));
/** These serve the town while their next part goes up. So their builders are counted apart from the people who work there. */
export const GROWS_AT_WORK: Kind[] = ['marketHall', ...POST_KINDS];
export const growsAtWork = ({ kind }: Pick<Bld, 'kind'>) => GROWS_AT_WORK.includes(kind);
export const hasBuilders = (b: Bld) => (growsAtWork(b) ? !!b.work!.crew : b.staffed);

/** Somebody works on its next part now. It has a street, its goods and its hands, and nobody stopped it. */
export const isAtWork = (t: Town, b: Bld) =>
  !!b.work?.running &&
  !b.paused &&
  !isResting(t, b) &&
  hasBuilders(b) &&
  !lackingGoods(b).length &&
  doorsOf(t, b).length > 0;
/** The same for any building that is not ready. A new site needs nothing more: see sites.ts. Great works have hands of their own,
 * see restOf() in greatWorks.ts. */
export const isBeingBuilt = (t: Town, b: Bld) => !!b.site || isAtWork(t, b);

const worksOf = (t: Town) =>
  t.listOf('great works', [
    'conduit',
    'temple',
    'aqueduct',
    'marketHall',
    'theatre',
    ...ARMS_SHOPS,
    ...GOD_IDS,
    ...GREAT_WORKS,
    'slip',
    ...POST_KINDS,
  ]);
/** Units of this good that all running stages still wait for. */
export const lackedByWorks = (t: Town, good: Good) =>
  worksOf(t).reduce(
    (sum, b) =>
      sum +
      (b.paused || isResting(t, b) ? 0 : (lackingGoods(b).find(([lacking]) => lacking === good)?.[1] ?? 0)),
    0,
  );

/** Goods of the stages that run now, as far as they will still run in this month since the start. */
export function runningGoods(t: Town, month = t.month()): Set<Good> {
  const goods = new Set<Good>();
  for (const b of worksOf(t)) {
    const stage = runningStage(b);
    if (!stage || isResting(t, b) || month > t.month() + Math.floor(b.work!.ticksLeft / MONTH)) continue;
    for (const good of Object.keys(stage.goods) as Good[]) goods.add(good);
  }
  return goods;
}

/** Is it time for this work? The old conduit waits for episode 2. */
export const isWorkOpen = ({ state: { story } }: Town, b: Bld) =>
  !story || !EPISODES[story.episode].closed.includes(b.kind);

const LARGE_WORKS: Kind[] = ['aqueduct', 'marketHall', 'theatre', ...GOD_IDS, ...POST_KINDS];
function isRunning(t: Town, id: number, stage: StageDef) {
  const b = t.bld(id);
  return !!b?.work?.running && runningStage(b)?.id === stage.id;
}
/** Who takes a work down gets nothing for its stages, and neither does a late Undo. */
export const backOfStage = (t: Town, coins: number, since: number, b?: Bld): Back => ({
  ...t.backFor(since, coins, () => 0),
  line: 'works',
  goods: Object.values(b?.work?.got ?? {}).some((units) => units > 0),
});
/** The player takes back that he began a stage: coins and goods come back, and a hall goes on selling. What is finished
 * stays. Then there is nothing to take back, and false tells that. */
function takeBackStage(t: Town, id: number, stage: StageDef, since: number): boolean {
  const b = t.bld(id);
  if (!b?.work || !isRunning(t, id, stage)) return false;
  const { got } = b.work;
  Object.assign(b.work, { running: false, ticksLeft: 0, got: {} });
  // The answer to an earlier stage stays.
  if (stage.asks) delete b.work.answer;
  if (stage.id === 'waterBridge') delete b.work.stone;
  if (b.theatre) {
    if (b.work.done === 1) delete b.theatre.seats;
    if (b.work.done === 2) delete b.theatre.statue;
    if (b.work.done === 3) delete b.theatre.front;
  }
  delete b.work.crew;
  delete b.work.second;
  delete b.work.came;
  recallBuilders(t, b, got, since);
  const { coins } = backOfStage(t, stage.coins, since);
  returnBids(t, 'works', coins);
  t.state.money += coins;
  note(t, 'works', coins);
  t.rebuild();
  return true;
}

/** Begins the next stage. Gives the reason if that is not possible, else an empty text. */
export function startStage(t: Town, id: number, name?: string, answer?: string): string {
  const b = t.bld(id);
  if (!b?.work) return STAGE_PROBLEMS.none;
  if (!isWorkOpen(t, b)) return WORK.closed;
  if (isGreat(b.kind)) return startGreat(t, b, answer);
  const choice = b.theatre ? theatreChoice(t, b, answer) : undefined;
  const stage = b.theatre
    ? theatreStages(b.theatre.back, choice?.seats ?? b.theatre.seats)[b.work.done]
    : stagesOf(t, b)[b.work.done];
  if (!stage) return STAGE_PROBLEMS.finished;
  if (b.work.running) return STAGE_PROBLEMS.running;
  if (b.site) return STAGE_PROBLEMS.site;
  if (b.theatre) {
    if (!t.rules.theatre || (stage.goods.stone && !t.rules.stone)) return WORK.closed;
    if (!choice || name) return STAGE_PROBLEMS.answer;
    if (lacksPeople(t, b.work.done)) return THEATRE_WORDS.needsPeople(THEATRE.people[b.work.done]);
  }
  if (stage.id === 'waterBridge' && answer !== undefined && answer !== 'timber' && answer !== 'stone')
    return STAGE_PROBLEMS.answer;
  const piers = stage.id === 'waterBridge' && answer === 'stone';
  if (piers && !t.rules.stone) return WORK.closed;
  if (stage.asks && !(answer && stage.asks.includes(answer))) return STAGE_PROBLEMS.answer;
  if (t.state.money - stage.coins < t.creditLimit)
    return STAGE_PROBLEMS.money(stage.coins, Math.floor(t.state.money));
  if (LARGE_WORKS.includes(b.kind)) {
    const since = t.state.tick;
    const undo = () => takeBackStage(t, id, stage, since);
    t.remember(
      Object.assign(undo, { gives: () => backOfStage(t, stage.coins, since, t.bld(id)) }),
      () => !isRunning(t, id, stage),
    );
  }
  t.state.money -= stage.coins;
  note(t, 'works', -stage.coins);
  Object.assign(b.work, { running: true, ticksLeft: stage.months * MONTH, got: {} });
  if (b.theatre) Object.assign(b.theatre, choice);
  if (piers) b.work.stone = true;
  if (stage.asks) b.work.answer = answer;
  if (name) b.work.name = name;
  layCartWays(t);
  shareWorkers(t);
  t.revision++;
  return '';
}

/** The hands work when all goods of the stage are there. */
export function stepWorks(t: Town, tickOfMonth: number) {
  if (t.rules.theatre) stepShows(t, tickOfMonth);
  stepGreatWorks(t, tickOfMonth);
  for (const b of worksOf(t)) {
    const { work } = b;
    if (!work || isGreat(b.kind) || !isAtWork(t, b)) continue;
    // Two crews do in one day what one does in two.
    work.ticksLeft -= work.second ? 2 : 1;
    if (work.ticksLeft > 0) continue;
    const ready = runningStage(b)!;
    work.done++;
    work.running = false;
    work.ticksLeft = 0;
    delete work.crew;
    delete work.second;
    delete work.came;
    if (work.done === stagesOf(t, b).length) delete work.double;
    if (!growsAtWork(b)) b.staffed = false;
    t.revision++;
    // Before the hands are shared: its next step wants others.
    if (b.kind === 'slip') hullStepDone(t, b, ready);
    t.news.push({ what: 'stage', id: b.id });
    // The hands go home, and people come to the new altar or fountain, at once.
    if (isPostKind(b.kind)) postStageDone(t, b);
    if (growsAtWork(b)) t.rebuild();
    else {
      shareWorkers(t);
      shareErrands(t);
    }
    if (b.theatre) markTheatreStage(t, b);
    if (b.kind === 'conduit' && work.done === WORKS.conduit.length) recordOpening(t, 'channel');
    if (b.kind === 'temple' && work.done === WORKS.temple.length) {
      recordOpening(t, 'temple');
      holdFeast(t, b);
    }
    if (isGod(b.kind)) godStageDone(t, b);
    if (b.lot) lotDone(t, b);
  }
}
