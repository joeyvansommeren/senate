// Workers, what stops a building from working, and the money of each month.

import { BUILDINGS, STAFF_GROUPS, STAFF_ORDER } from '../data/buildings';
import { PUMP } from '../data/fields';
import { GOLD } from '../data/gold';
import { FARM } from '../data/goods';
import { isGreat } from '../data/greatWorks';
import { WORKERS_PER_FLOOR } from '../data/homes';
import { isPostKind } from '../data/posts';
import { OYSTERS } from '../data/shore';
import { QUARRY } from '../data/stone';
import { TROUBLE } from '../data/text';
import { PRESSES } from '../data/vines';
import { careChanged } from './beauty';
import { checkGardens, gardenJobs, shareGardens, workingGardeners } from './beautyCare';
import { isBrewing } from './brewer';
import { isBrickSeason } from './bricks';
import { today } from './calendar';
import { wantsMint } from './coin';
import { crossingsOf } from './crossingLine';
import { crossingHands, crossingJobs } from './crossingSites';
import { WORKSHOPS } from './effort';
import { farmNeedsWorkers, isHarvest, wantsHands } from './farms';
import { hasCartRoad, hasGateRoad, hasNeighbours } from './ferryRoads';
import { hasFields } from './fieldLand';
import { farmHands, helpersWanted, livesFromPumps } from './fieldWork';
import { handsWithHercules } from './gods';
import { goldHands, goldOf, goldYear, isGoldSeason, washerOf } from './gold';
import { isKiln, waiting } from './goods';
import { campJobs, greatJobs } from './greatWorks';
import { doorsOf, dryPlaces, isJoined } from './ground';
import { isPress, pressHands } from './groves';
import { countFloors } from './homes';
import { ironHands } from './ironworks';
import { isFishingTime } from './land';
import { sendSecondCrews } from './manyHands';
import { hallOf } from './market';
import { handsAtPost } from './posts';
import { isQuarrySeason, quarryJobs } from './quarry';
import { crewsAt } from './ships';
import { bedsOf, isShoreTime } from './shore';
import { mintStrikes } from './silver';
import { handsAtSlip } from './slip';
import type { Town } from './town';
import type { Bld, Kind, StaffGroup, StaffRow } from './types';
import { bandHands, drillPlaces, handsAway, isResting, wantsDrillMaster, wantsSurgeon } from './war/book';
import {
  type Crew,
  handsAtShed,
  handsOnShips,
  keepersAt,
  type Sailing,
  seatCrews,
  warShips,
} from './war/fleet';
import { wallsOf } from './war/wallLine';
import { wallHands, wallJobs } from './war/walls';
import { buildersOf, GROWS_AT_WORK, growsAtWork } from './works';

/** Without those who stand in a band now: see war/book.ts. */
export const countWorkers = (t: Town) => countFloors(t) * WORKERS_PER_FLOOR - handsAway(t);

/** Workers that this building wants now. A stopped building and a building site want nobody. */
export function jobsOf(t: Town, b: Bld): number {
  if (b.site || b.paused || isResting(t, b)) return 0;
  if (b.kind === 'quarry') return quarryJobs(t, b);
  if (b.kind === 'mint') return wantsMint(t) || mintStrikes(t, b) ? BUILDINGS.mint.jobs : 0;
  if (b.kind === 'farm' && !farmNeedsWorkers(today(t).month)) return 0;
  if (b.kind === 'landing' && !isFishingTime(today(t).month)) return 0;
  if (!isShoreTime(t, b.kind)) return 0;
  if (b.kind === 'shorehut')
    return BUILDINGS.shorehut.jobs + Math.ceil(bedsOf(t, b).length / OYSTERS.bedsForOne);
  if (b.kind === 'ironworks') return ironHands(t, b);
  if (b.kind === 'farmhouse') return farmHands(t, b);
  if (b.kind === 'brewhouse' && !isBrewing(t) && !b.fire) return 0;
  if (b.kind === 'camp') return campJobs(t, b);
  if (isGreat(b.kind)) return greatJobs(t, b);
  if (b.kind === 'brickyard' && !isBrickSeason(t) && !b.fire) return 0;
  if (isPress(b)) return pressHands(t, b);
  if (b.kind === 'pump' && !PUMP.months.includes(today(t).month)) return 0;
  if (b.kind === 'drillfield') return wantsDrillMaster(t, b) ? BUILDINGS.drillfield.jobs : 0;
  if (b.kind === 'surgeon') return wantsSurgeon(t) ? BUILDINGS.surgeon.jobs : 0;
  if (b.kind === 'slip') return handsAtSlip(b);
  if (b.kind === 'shipshed') return handsAtShed(t, b);
  // The hands come to a great work when its goods are there.
  if (isPostKind(b.kind)) return handsAtPost(t, b);
  if (b.work) return b.kind === 'marketHall' ? hallOf(b).hands : buildersOf(b);
  return handsWithHercules(t, b) + (b.kind === 'quay' ? crewsAt(t, b) : 0);
}
/** A hall sells while its next stage is built. So its builders are counted apart, with the great works, and too few hands
 * for the building never close the shop. */
const hallBuilders = (t: Town, filled = false) =>
  t
    .listOf('grows at work', GROWS_AT_WORK)
    .reduce((sum, b) => sum + (b.paused || (filled && !b.work!.crew) ? 0 : buildersOf(b)), 0);
/** Without the extra hands at the harvest. */
export const countJobs = (t: Town) =>
  gardenJobs(t) +
  t.state.blds.reduce((sum, b) => sum + jobsOf(t, b), crossingHands(t) + wallHands(t) + hallBuilders(t));
export const filledJobs = (t: Town) => workingGardeners(t) + otherJobs(t);
/** All but the gardeners, who take only what is left. */
const otherJobs = (t: Town) =>
  t.state.blds.reduce(
    (sum, b) => sum + (b.staffed ? jobsOf(t, b) : 0) + (b.crop?.hands ?? 0) + (b.helpers ?? 0),
    crossingHands(t, true) + wallHands(t, true) + hallBuilders(t, true),
  );
/** Free play: this workshop waits for goods or for room, and pays nobody. But it keeps its people: only a pause sends them
 * to other work. */
export const isUnpaid = (t: Town, b: Bld) =>
  !!t.state.freePlay && b.staffed && WORKSHOPS.includes(b.kind) && !b.site && !!waiting(t, b);
/** Free play: the workers who are paid now. */
export const paidHands = (t: Town) =>
  t.state.blds.reduce(
    (sum, b) => (isUnpaid(t, b) ? sum - jobsOf(t, b) - (b.helpers ?? 0) : sum),
    // Who stands in a band is paid as at work.
    filledJobs(t) + bandHands(t),
  );
/** Workers who serve the homes, so not those in stores and kilns. */
export const serviceWorkers = (t: Town) =>
  workingGardeners(t) +
  t.state.blds.reduce(
    (sum, b) => sum + (b.staffed && b.kind !== 'kiln' && b.kind !== 'store' ? jobsOf(t, b) : 0),
    0,
  );

// ---------- who goes first ----------
/** All kinds with workers, the most important one first. */
const staffOrder = (t: Town): Kind[] =>
  t.state.freePlay?.staffOrder.flatMap((group) => STAFF_GROUPS[group]) ?? STAFF_ORDER;

/** The groups in the order of the player. Each group must be there once, else nothing changes. */
export function setStaffOrder(t: Town, groups: StaffGroup[]) {
  const { freePlay } = t.state;
  const isWhole = groups.length === freePlay?.staffOrder.length && new Set(groups).size === groups.length;
  if (!freePlay || !isWhole) return;
  freePlay.staffOrder = [...groups];
  shareWorkers(t);
}
/** Each group with its workers, in the order of the player. Empty in the story. */
export const staffRows = (t: Town): StaffRow[] =>
  (t.state.freePlay?.staffOrder ?? []).map((group) => {
    const crew = t.state.blds.filter((b) => STAFF_GROUPS[group].includes(b.kind));
    return {
      group,
      jobs: crew.reduce((sum, b) => sum + jobsOf(t, b), extraJobs(t, group, false)),
      filled: crew.reduce((sum, b) => sum + (b.staffed ? jobsOf(t, b) : 0), extraJobs(t, group, true)),
    };
  });

/** Months without a gardener after which the gardens go first. */
const GARDEN_WAITS = 2;
/** Hands that belong to no building: bridges and ferries, and the gardeners. */
function extraJobs(t: Town, group: StaffGroup, filled: boolean) {
  if (group === 'works') return crossingHands(t, filled) + wallHands(t, filled) + hallBuilders(t, filled);
  if (group === 'services') return filled ? workingGardeners(t) : gardenJobs(t);
  return 0;
}

export interface StaffPlan {
  staffed: Set<number>;
  /** Halls whose builders are there. */
  crews: Set<number>;
  /** Ships of war whose people are on board. */
  ships: Crew[];
  /** Workshops whose workers are in the fields. */
  lent: Bld[];
  /** Extra hands for each field, and in winter for each quarry, by its id. */
  hands: Map<number, number>;
  /** How many of these hands had no other work. */
  freeHands: number;
}

/** Who works where. A building gets all its workers or none.
 *
 * Nothing here may ask who works now, or two places can wait for each other for ever:
 * - a yard or a press behind a ferry wants its people as if each ferry ran. If the ferry gets none, it gives its people up;
 * - a field, a plant and the rock of a yard never lie behind a ferry: see withoutFerries();
 * - a house whose beds need a pump comes after all pumps: see turnsOf().
 * So the same town always has the same plan. */
export function planStaff(t: Town, when: Sailing = 'now'): StaffPlan {
  // The yards that gave up. Each turn adds one, so there are never more turns than yards.
  const waiting = new Set<number>();
  let plan = assignWorkers(t, waiting, when);
  // The last one first. That may be enough to run the ferry for the others.
  for (let last = strandedIn(t, plan).at(-1); last; last = strandedIn(t, plan).at(-1)) {
    waiting.add(last.id);
    plan = assignWorkers(t, waiting, when);
  }
  // A small one may have given up for a large one that then gave up too. Now each asks once more, the oldest first.
  if (waiting.size > 1)
    for (const id of [...waiting].sort((a, b) => a - b)) {
      const others = new Set([...waiting].filter((one) => one !== id));
      const again = assignWorkers(t, others, when);
      if (!again.staffed.has(id) || strandedIn(t, again).length) continue;
      waiting.delete(id);
      plan = again;
    }
  return plan;
}
/** Yards and presses with people that no cart can reach under this plan. */
const strandedIn = (t: Town, plan: StaffPlan) =>
  t
    .listOf('behind ferries', ['quarry', ...PRESSES])
    .filter((b) => plan.staffed.has(b.id) && jobsWithFerries(t, b) && !hasCartRoad(t, b, plan.staffed));
/** What this building wants if each ferry runs that can. */
const jobsWithFerries = (t: Town, b: Bld) =>
  b.kind === 'quarry' && !b.site && !b.paused
    ? quarryJobs(t, b, (yard) => hasCartRoad(t, yard))
    : jobsOf(t, b);

/** The buildings of all kinds, the first one first. Houses that live from pumps stand behind the last pump. A house takes more
 * hands than a pump, and the free hands only become fewer: so when such a house has its people, every pump has them too. */
function* turnsOf(t: Town): Generator<{ kind: Kind; crew: Bld[] }> {
  const of = (kind: Kind) => t.state.blds.filter((b) => b.kind === kind);
  for (const kind of staffOrder(t)) {
    if (kind === 'farmhouse') yield { kind, crew: of(kind).filter((b) => !livesFromPumps(t, b)) };
    else yield { kind, crew: of(kind) };
    if (kind === 'pump')
      yield { kind: 'farmhouse', crew: of('farmhouse').filter((b) => livesFromPumps(t, b)) };
  }
}

function assignWorkers(t: Town, waiting: ReadonlySet<number>, when: Sailing): StaffPlan {
  const plan: StaffPlan = {
    staffed: new Set(),
    crews: new Set(),
    ships: [],
    lent: [],
    hands: new Map(),
    freeHands: 0,
  };
  let free = countFloors(t) * WORKERS_PER_FLOOR - handsAway(t, [], when);
  // First who leads a drill, and then the men who leave their work for it. Without him they stay at work.
  for (const { field, hands } of drillPlaces(t)) {
    const all = jobsOf(t, field) + hands;
    if (!jobsOf(t, field) || free < all) continue;
    plan.staffed.add(field.id);
    free -= all;
  }
  for (const { kind, crew } of turnsOf(t)) {
    for (const b of crew) {
      if (b.site || b.paused || waiting.has(b.id) || b.kind === 'drillfield') continue;
      // The ships of a shed come after all sheds have somebody who looks after them.
      const isShed = b.kind === 'shipshed';
      const jobs = isShed && !isResting(t, b) ? keepersAt(t, b) : jobsWithFerries(t, b);
      const isIdle =
        b.crop || b.work || ['quarry', 'farmhouse', 'mint', 'camp'].includes(b.kind) || isPress(b);
      if (free < jobs || (!jobs && isIdle)) continue;
      plan.staffed.add(b.id);
      free -= jobs;
    }
    if (kind === 'shipshed') {
      plan.ships = seatCrews(t, free, when, ({ id }) => plan.staffed.has(id));
      free -= handsOnShips(plan.ships);
    }
    // Crossings follow the great works in the player's order of work.
    if (kind === STAFF_GROUPS.works.at(-1)) {
      for (const b of t.listOf('grows at work', GROWS_AT_WORK)) {
        const jobs = b.paused ? 0 : buildersOf(b);
        if (!jobs || free < jobs) continue;
        plan.crews.add(b.id);
        free -= jobs;
      }
      for (const c of crossingsOf(t)) {
        const jobs = crossingJobs(c, t);
        if (!jobs || free < jobs) continue;
        plan.staffed.add(c.id);
        free -= jobs;
      }
      for (const w of wallsOf(t)) {
        const jobs = wallJobs(t, w);
        if (!jobs || free < jobs) continue;
        plan.staffed.add(w.id);
        free -= jobs;
      }
    }
  }
  const { month } = today(t);
  if (!t.isTest && (isHarvest(month) || hasFields(t))) planHarvest(t, plan, free);
  const gold = t.state.freePlay?.gold && isGoldSeason(month) ? goldOf(t) : undefined;
  const hut = gold && washerOf(t);
  const washers =
    hut && goldHands(t) && hasGateRoad(t, hut, plan.staffed) && hasNeighbours(t, hut, plan.staffed)
      ? GOLD.hands
      : 0;
  const quarry = t.rules.stone && isQuarrySeason(month);
  if (!quarry && !washers) return plan;

  let spare = free - gardenJobs(t);
  // Both winter crews share what is left after the fields. Preserve staffing in towns without gold.
  if (washers) spare -= plan.freeHands;
  if (hut && washers && !gold?.stoneFirst) spare -= planGold(plan, hut, spare, washers);
  if (quarry) spare = planHelpers(t, plan, spare);
  if (hut && washers && gold?.stoneFirst) planGold(plan, hut, spare, washers);
  return plan;
}

/** They come after the harvest and the fields too. Gives how many of these hands go there. */
function planGold(plan: StaffPlan, hut: Bld, spare: number, washers: number): number {
  const some = Math.max(0, Math.min(washers, spare));
  if (some) plan.hands.set(hut.id, some);
  return some;
}
/** Who has no other work in winter helps in the quarries. Nobody leaves a store, a shop or a garden for it. */
function planHelpers(t: Town, plan: StaffPlan, freeWorkers: number): number {
  let free = freeWorkers;
  const yards = t.listOf('quarry', ['quarry']).filter((b) => plan.staffed.has(b.id));
  // Older towns give the first yard all that it can use. New ones share, so that each yard gets what it told the player.
  const isShared = !!t.state.freePlay?.pit;
  for (const [i, b] of yards.entries()) {
    if (free <= 0) return free;
    const some = Math.min(isShared ? Math.ceil(free / (yards.length - i)) : free, QUARRY.helpers);
    plan.hands.set(b.id, some);
    free -= some;
  }
  return free;
}

/** The helpers that one quarry more or less may count on in winter, if the town stays as it is. */
export function winterHelpers(t: Town, quarries = t.listOf('quarry', ['quarry']).length) {
  // The old farms and the boats rest then. A farmhouse with beans keeps its people for the light work: in its fullest month.
  const jobs = t.state.blds.reduce(
    (sum, b) => {
      if (b.kind === 'farm' || b.kind === 'landing') return sum;
      if (b.kind !== 'farmhouse') return sum + jobsOf(t, b);
      return (
        sum + (b.site || b.paused ? 0 : Math.max(...QUARRY.winter.map((month) => farmHands(t, b, month))))
      );
    },
    gardenJobs(t) + crossingHands(t) + wallHands(t),
  );
  // Who washes gold cuts no stone.
  const gold = goldOf(t);
  const hut = gold && !gold.stoneFirst && washerOf(t);
  const washers =
    hut &&
    !hut.site &&
    !hut.paused &&
    goldYear(t, hut)?.brings &&
    hasGateRoad(t, hut) &&
    hasNeighbours(t, hut)
      ? GOLD.hands
      : 0;
  const free = Math.floor((countWorkers(t) - jobs - washers) / Math.max(1, quarries));
  return Math.max(0, Math.min(QUARRY.helpers, free));
}

/** If potters help: free hands go to the fields first, then the kilns, the newest first, then the foresters.
 * If the workshops go on, everybody stays, and the kilns are quicker: see isBusySeason(). */
function planHarvest(t: Town, plan: StaffPlan, freeWorkers: number) {
  if (t.state.policy.harvest === 'work') return;
  const waits = t.state.freePlay?.gardensWait ?? 0;
  // A garden that waited so long gets its gardeners before a field gets helpers.
  let free = Math.max(0, freeWorkers - (waits >= GARDEN_WAITS ? gardenJobs(t) : 0));
  let borrowed = 0;
  const newestFirst = t.state.blds.filter((b) => plan.staffed.has(b.id)).reverse();
  /** Nobody helps at a house that no street joins with the homes. Which ferries run is settled by now. */
  const couldCome = (farm: Bld) => {
    const wanted = helpersWanted(t, farm);
    return wanted && hasNeighbours(t, farm, plan.staffed) ? wanted : 0;
  };
  const lenders = [...newestFirst.filter(isKiln), ...newestFirst.filter((b) => b.kind === 'forester')];
  for (const farm of t.state.blds) {
    if (!plan.staffed.has(farm.id)) continue;
    const most = farm.kind === 'farmhouse' ? couldCome(farm) : wantsHands(farm) ? FARM.extraHands : 0;
    let hands = 0;
    while (hands < most) {
      const wanted = most - hands;
      if (free) {
        const some = Math.min(free, wanted);
        free -= some;
        plan.freeHands += some;
        hands += some;
      } else if (borrowed) {
        const some = Math.min(borrowed, wanted);
        borrowed -= some;
        hands += some;
      } else {
        const lender = lenders.shift();
        if (!lender) break;
        plan.staffed.delete(lender.id);
        plan.lent.push(lender);
        borrowed += BUILDINGS[lender.kind].jobs;
      }
    }
    if (most) plan.hands.set(farm.id, hands);
  }
}

/** All but homes, wells and fountains. */
const WITH_STAFF = new Set(Object.values(STAFF_GROUPS).flat());
const hasStaff = (b: Bld) => WITH_STAFF.has(b.kind);

/** The plan that put a ferry to work, or stopped one, while the streets follow it. */
const settled = new WeakMap<Town, StaffPlan>();

export function shareWorkers(t: Town) {
  const plan = settled.get(t) ?? planStaff(t);
  for (const b of t.state.blds) {
    if (hasStaff(b)) b.staffed = plan.staffed.has(b.id);
    if (b.crop) b.crop.hands = plan.hands.get(b.id) ?? 0;
    else if (b.kind === 'quarry' || b.kind === 'farmhouse' || b.kind === 'goldWasher') {
      const helpers = plan.hands.get(b.id);
      if (helpers) b.helpers = helpers;
      else delete b.helpers;
    }
    if (plan.crews.has(b.id)) b.work!.crew = true;
    else if (b.work?.crew) delete b.work.crew;
  }
  const { freePlay } = t.state;
  if (!freePlay) return;
  for (const ship of warShips(t))
    if (plan.ships.some((one) => one.ship === ship)) ship.crewed = true;
    else delete ship.crewed;
  let ferryChanged = false;
  for (const c of crossingsOf(t)) {
    const staffed = plan.staffed.has(c.id);
    if (c.kind === 'ferry' && c.staffed !== staffed) ferryChanged = true;
    c.staffed = staffed;
  }
  for (const w of wallsOf(t)) w.staffed = plan.staffed.has(w.id);
  if (freePlay.gardeners) freePlay.gardeners = 0;
  freePlay.pay.hands = paidHands(t);
  staffGardens(t);
  checkGardens(t);
  careChanged(t);
  if (!ferryChanged) return;
  // The rebuild comes back here once, with the same plan, and then no ferry changes.
  settled.set(t, plan);
  try {
    t.rebuild(true);
  } finally {
    settled.delete(t);
  }
}

/** Gardens take spare hands after the fields. Adding one cannot stop a shop or a harvest. A workshop that waits is not paid,
 * but its people are not spare. */
export function staffGardens(t: Town) {
  const free = t.state.freePlay!;
  if (free.gardeners || gardenJobs(t)) {
    const before = workingGardeners(t);
    shareGardens(t, countWorkers(t) - otherJobs(t));
    free.pay.hands += workingGardeners(t) - before;
  }
  // Now it is known who has nothing to do.
  sendSecondCrews(t);
}

/** Why this building does nothing now, in words. Empty text if all is well. */
/** Homes ask for no builders since they ask for bread, so a yard does nothing. Nobody can build one any more, and a town that
 * has one keeps it, until Remove gives all its coins back. */
export const isUnneeded = (t: Town, kind: Kind) => !t.isTest && kind === 'yard';

export function trouble(t: Town, b: Bld): string {
  const { rounds, fetch } = BUILDINGS[b.kind];
  if (b.kind === 'plot') return b.live || isJoined(t, [t.map.gate], doorsOf(t, b)) ? '' : TROUBLE.gate;
  if (b.site) return TROUBLE.site;
  // Nothing is wrong there as long as nobody needs it.
  if (isResting(t, b)) return '';
  if (isGreat(b.kind)) return '';
  if (t.rules.bigTown && BUILDINGS[b.kind].water && dryPlaces(t).has(b.id)) return TROUBLE.dry;
  if (b.kind === 'oysterbed') return '';
  if (!doorsOf(t, b).length) return TROUBLE.street;
  if (b.paused) return TROUBLE.paused;
  const jobs = jobsOf(t, b);
  if (!b.staffed && jobs) return isLent(t, b) ? TROUBLE.fields : TROUBLE.workers(jobs);
  if (growsAtWork(b) && !b.work!.done) return '';
  if (rounds && !b.beats.length) return TROUBLE.round;
  if (fetch && b.kind !== 'marketHall' && b.src === undefined)
    return b.kind === 'food' && !t.isTest ? TROUBLE.granary(fetch) : TROUBLE.store(fetch);
  if (t.isTest && b.kind === 'kiln' && !t.carts.has(b.id)) return TROUBLE.gate;
  return '';
}
/** Do the workers of this workshop cut the wheat now? */
export const isLent = (t: Town, b: Bld) =>
  !t.isTest && (isKiln(b) || b.kind === 'forester') && planStaff(t).lent.includes(b);
