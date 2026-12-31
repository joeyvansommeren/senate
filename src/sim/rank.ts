// The rank of the town in free play. It only rises, one step at a time, on the first of a month. Nothing here needs luck
// or the order of the year, and every number is one that the player finds in the ledger.
import { BEST_QUALITY, PEOPLE_PER_FLOOR } from '../data/homes';
import { COMFORTABLE_HOMES, RANKS, type RankDeed, type RankDef, RESTORE_MONTHS } from '../data/rank';
import { RANK_PAGE } from '../data/text/rank';
import { coinsOf } from './coins';
import { countPeople } from './homes';
import { eatsBread, eatsVaried } from './meals';
import { foodOfLand } from './outlook';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Bld } from './types';

const homesOf = (t: Town) => t.state.blds.filter((b) => b.kind === 'plot' && b.live);
const peopleIn = (homes: Bld[]) => homes.reduce((sum, b) => sum + b.floors, 0) * PEOPLE_PER_FLOOR;
export const isComfortable = (home: Bld) => home.q >= BEST_QUALITY;
export const comfortableHomes = (t: Town) => homesOf(t).filter(isComfortable);
export const hasGoodTable = (home: Bld) => home.got.food > 0 && eatsBread(home) && eatsVaried(home);

const DEED_NOW: Record<RankDeed, (t: Town) => number> = {
  food: (t) => Math.floor(foodOfLand(t) / 12) * PEOPLE_PER_FLOOR,
  trade: (t) => Math.floor(coinsOf(t).find(([kind]) => kind === 'sold')?.[1] ?? 0),
  // The last meals of a home say nothing when this month had none.
  table: (t) => peopleIn(homesOf(t).filter(hasGoodTable)),
  comfort: (t) => t.state.freePlay?.goodMonths ?? 0,
};

export const rankOf = (t: Town) => t.state.freePlay?.rank ?? 0;
/** One thing that the next rank asks. */
export interface RankStep {
  what: 'people' | 'homes' | RankDeed;
  now: number;
  wants: number;
  isDone: boolean;
}
const step = (what: RankStep['what'], now: number, wants: number): RankStep => ({
  what,
  now,
  wants,
  isDone: now >= wants,
});
function stepsTo(t: Town, { people, deed, wants }: RankDef): RankStep[] {
  const steps = [step('people', countPeople(t), people)];
  // First the homes, and then the months in which they were there.
  if (deed === 'comfort') steps.push(step('homes', comfortableHomes(t).length, COMFORTABLE_HOMES));
  return [...steps, step(deed, DEED_NOW[deed](t), wants)];
}
// The guide often needs just its name, without counting fields, households and meals.
export const nextRankDef = (t: Town) => (t.state.freePlay ? RANKS[rankOf(t)] : undefined);
/** The next rank and how far it is. Undefined at the top. */
export function nextRank(t: Town): { def: RankDef; steps: RankStep[] } | undefined {
  const def = nextRankDef(t);
  return def && { def, steps: stepsTo(t, def) };
}
const isReady = (t: Town) => !!nextRank(t)?.steps.every(({ isDone }) => isDone);

/** On the first of a month, before the accounts of the last twelve months lose the oldest one. A bad month takes one good
 * month away, and not the whole year. */
export function stepRank(t: Town) {
  const { freePlay } = t.state;
  // A scenario has goals of its own, and no rank.
  if (!freePlay || freePlay.ruined || freePlay.scenario) return;
  const isGood = comfortableHomes(t).length >= COMFORTABLE_HOMES;
  const most = RANKS.find(({ deed }) => deed === 'comfort')!.wants;
  freePlay.goodMonths = Math.max(0, Math.min(most, (freePlay.goodMonths ?? 0) + (isGood ? 1 : -1)));
  if (rankOf(t) === RANKS.length) {
    const { asked = false, months = 0 } = freePlay.restore ?? {};
    // Count bad months until the request, good months afterwards. A break starts the count again.
    const count = isGood === asked ? months + 1 : 0;
    if (count < RESTORE_MONTHS) {
      if (asked || count) freePlay.restore = { asked, months: count };
      else delete freePlay.restore;
      return;
    }
    if (asked) delete freePlay.restore;
    else freePlay.restore = { asked: true, months: 0 };
    addNotice(
      t,
      freePlay,
      'important',
      asked ? 'homes-restored' : 'homes-restore',
      asked ? RANK_PAGE.restored : RANK_PAGE.fewer,
    );
  } else if (isReady(t)) freePlay.rank = rankOf(t) + 1;
}

/** A town from before there were ranks gets the one that it deserves, without a word. Nobody counted its good months, so
 * only those are given that its homes remember. */
export function rankOldTown(t: Town) {
  const { freePlay } = t.state;
  if (!freePlay || freePlay.rank !== undefined) return;
  const homes = comfortableHomes(t);
  const calm = homes.map((home) => home.calm).sort((a, b) => b - a);
  freePlay.goodMonths = Math.max(0, calm[COMFORTABLE_HOMES - 1] ?? 0);
  freePlay.rank = 0;
  while (isReady(t)) freePlay.rank++;
}

/** The card of this rank is on the screen. */
export function sawRank(t: Town, rank = rankOf(t)) {
  if (t.state.freePlay) t.state.freePlay.rankSeen = rank;
}
