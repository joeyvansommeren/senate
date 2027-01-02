// What helps when something is lacking. Before the guide asks for another building, those that are there must work:
// one more kiln beside a kiln without hands only stands still too.

import { BRICKS } from '../../data/bricks';
import { BUILDINGS } from '../../data/buildings';
import { EPISODES } from '../../data/episodes';
import { CLAY_PER_MONTH, FARM, FIRING, WOOD_PER_MONTH } from '../../data/goods';
import { PEOPLE_PER_FLOOR } from '../../data/homes';
import { HAWKER_FLOORS } from '../../data/rules';
import { FOOD_WARNING } from '../../data/story';
import { RIVER_TASK } from '../../data/text/crossings';
import {
  GAP_TASK,
  HUNGER_WORDS,
  STAGE_HELP,
  STAGE_WAITS,
  STEP_WORDS,
  WAIT_WORDS,
} from '../../data/text/story';
import { MONTH } from '../../data/year';
import { today } from '../calendar';
import { bankToward } from '../crossingDrag';
import { farmNeedsWorkers } from '../farms';
import { farmHands } from '../fieldWork';
import { fillShop, moreCarts } from '../fillShop';
import { floorsOfFields, foodLasts, grainRoom, LOOK_AHEAD, monthsFed } from '../food';
import { foodRoad } from '../foodRoad';
import { flow } from '../goods';
import {
  canPave,
  distancesFrom,
  doorsOf,
  gapTo,
  missingStreet,
  neighbours,
  tileAt,
  tilesOf,
} from '../ground';
import { homesOf } from '../hawkers';
import { countFloors } from '../homes';
import { sellsFood } from '../market';
import { FOODS } from '../meals';
import { withinReach } from '../places';
import { spotFor } from '../spots';
import { countJobs, countWorkers, isLent, jobsOf } from '../staff';
import { has } from '../stores';
import type { Town } from '../town';
import type { Bld, Good, GuideTool, Kind, ToolName } from '../types';
import { lackingGoods, runningStage, stagesOf } from '../works';
import { isSpare } from '../yearPay';
import { type Facts, kindsOf, type Scene } from './facts';

/** What a step finds in the town. */
export interface Look {
  done?: boolean;
  /** Another task than the first one. */
  task?: string;
  /** Another tool than that of the step; null = no tool now. */
  tool?: GuideTool | null;
  /** "Show me" points at this tile. */
  place?: number;
  /** What the task is about, and its name if it is one that the page and the players know. */
  good?: Good;
  id?: string;
}
export const DONE: Look = { done: true };

export const reached = (t: Town, tile: number) => distancesFrom(t, t.map.gate).stepsTo(tile) >= 0;
/** No street leads from here to the gate. */
export const isCutOff = (t: Town, b: Bld) => !doorsOf(t, b).some((door) => reached(t, door));

/** A longer hole in a street is no gap: then the street was never drawn. */
const LONGEST_GAP = 8;
/** The player has drawn a street to these tiles, but some tiles between it and the gate are missing. "Show me" points at
 * the first one. Undefined if there is no such gap. */
export function gapBefore(t: Town, tiles: number[], isOnLand = false): Look | undefined {
  const cut = tiles.filter((tile) => t.state.roads[tile] && !reached(t, tile));
  const gap = cut.length ? gapTo(t, new Set(cut)) : null;
  if (cut.length && !gap) return isOnLand ? undefined : overRiver(t, cut);
  if (!gap?.length || gap.length > LONGEST_GAP) return undefined;
  return { task: GAP_TASK(gap.length), tool: 'street', place: gap[0] };
}
/** Where a street could touch this building. */
const besides = (t: Town, b: Bld) =>
  tilesOf(t, b).flatMap((tile) =>
    neighbours(t, tile).filter((next) => t.state.roads[next] || canPave(t, next)),
  );

/** Only water lies between them. The answer stays until the layout changes. */
const rivers = new WeakMap<Town, { key: string; bank: number | undefined }>();
function overRiver(t: Town, goal: number[]): Look | undefined {
  if (!t.rules.crossings) return undefined;
  const key = [t.revision, ...goal].join();
  if (rivers.get(t)?.key !== key) rivers.set(t, { key, bank: bankToward(t, goal) });
  const { bank } = rivers.get(t)!;
  return bank === undefined ? undefined : { task: RIVER_TASK, tool: 'street', place: bank };
}
/** What joins this building to the gate. */
export const streetTo = (t: Town, b: Bld): Look =>
  gapBefore(t, doorsOf(t, b), missingStreet(t, b) < Number.POSITIVE_INFINITY) ??
  (t.rules.crossings && missingStreet(t, b) === Number.POSITIVE_INFINITY
    ? overRiver(t, besides(t, b))
    : undefined) ?? { task: WAIT_WORDS.street(b.kind), tool: 'street', place: tileAt(t, b.x, b.y) };

// ---------- do they work? ----------
/** Are there so many of this building, and do they work? If not, what to wait for. */
export function works({ t }: Scene, kind: Kind, count = 1, needsHands = true): Look {
  const all = kindsOf(t, kind);
  return all.length < count ? {} : doWork(t, all, count, needsHands);
}
export function doWork(t: Town, all: Bld[], count = all.length, needsHands = true): Look {
  const ready = all.filter((b) => !b.site);
  if (ready.length < count) return { task: WAIT_WORDS.site, tool: null };
  // What rests without being missed is no reason to open it again.
  const free = ready.filter((b) => !b.paused || isSpare(t, b));
  const resting = free.length < count && ready.find((b) => b.paused && !free.includes(b));
  if (resting) return { task: WAIT_WORDS.paused, tool: null, place: tileAt(t, resting.x, resting.y) };
  const cutOff = free.find((b) => isCutOff(t, b));
  if (cutOff) return streetTo(t, cutOff);
  // A field in winter and a boat on the bank want nobody.
  const idle = free.filter((b) => !b.staffed && jobsOf(t, b) > 0);
  if (needsHands && idle.length && free.length - idle.length < count)
    return { task: WAIT_WORDS.hands(idle[0].kind), tool: 'plot' };
  return DONE;
}
/** One more of this building, if all that are there work. */
function oneMore({ t }: Scene, kind: Kind, task: string): Look {
  const look = doWork(t, kindsOf(t, kind), undefined, kind !== 'farm');
  return look.done ? { task, tool: kind } : look;
}

/** More homes, if a family lives in each one that is there. */
export function morePeople({ t }: Scene, task: string, lost: Bld[] = []): Look {
  const plots = kindsOf(t, 'plot').filter((b) => !lost.includes(b));
  const empty = plots.filter((b) => !b.live);
  const cutOff = empty.find((b) => isCutOff(t, b));
  if (cutOff) return streetTo(t, cutOff);
  if (empty.length) return { task: WAIT_WORDS.families, tool: null };
  return plots.some((b) => b.at.water === undefined) ? moreWater(t) : { task, tool: 'plot' };
}
/** Some plots have no water. A well that is not finished gives none yet. */
export function moreWater(t: Town): Look {
  if ([...kindsOf(t, 'well'), ...kindsOf(t, 'fountain')].some((b) => b.site))
    return { task: WAIT_WORDS.site, tool: null };
  const dry = kindsOf(t, 'plot').find((b) => b.at.water === undefined);
  return { task: STEP_WORDS.well.more, tool: 'well', ...(dry && { place: tileAt(t, dry.x, dry.y) }) };
}

/** More grain for the count: another field, if the fields are too small and those that are there work. */
export const moreGrain = (f: Scene, task: string): Look =>
  floorsOfFields(f.t) < countFloors(f.t) ? oneMore(f, 'farm', task) : { task, tool: null };

// ---------- more of a good ----------
const MAKERS = { clay: 'claypit', wood: 'forester', pottery: 'kiln', brick: 'brickyard' } as const;
type Made = keyof typeof MAKERS;
/** If the workshops make what is lacking in so many months, the player simply waits. */
const SOON = 2;
/** In free play a second forester costs more than the month that he saves. */
const SOON_IN_FREE_PLAY = 4;
/** With so many pits or foresters a third one is not the answer. */
const ENOUGH_MAKERS = 2;
/** So many kilns burn what one clay pit digs, with the kiln of the family. */
const KILNS_PER_PIT = 3;
const PER_MONTH: Record<Made, number> = {
  clay: CLAY_PER_MONTH,
  wood: WOOD_PER_MONTH,
  pottery: FIRING.pottery / FIRING.months,
  brick: (BRICKS.gives / BRICKS.takes) * (BRICKS.months.length / 12),
};
const makersOf = (t: Town, good: Made) =>
  good === 'pottery' ? [...kindsOf(t, 'family'), ...kindsOf(t, 'kiln')] : kindsOf(t, MAKERS[good]);

/** Hands without work, also when the farms call theirs in March. */
export const freeHands = (t: Town) =>
  countWorkers(t) -
  countJobs(t) -
  (farmNeedsWorkers(today(t).month) ? 0 : kindsOf(t, 'farm').length * BUILDINGS.farm.jobs) -
  kindsOf(t, 'farmhouse').reduce(
    (sum, b) => sum + (b.site || b.paused ? 0 : BUILDINGS.farmhouse.jobs - farmHands(t, b)),
    0,
  );

export interface Help {
  why: keyof typeof STAGE_HELP;
  say: string;
  tool: ToolName | null;
  /** The building that it is about, if it stands there already. */
  place?: number;
}
/** What brings more of this good. */
export function moreOf(f: Scene, good: Made): Help {
  const { t } = f;
  const kind = MAKERS[good];
  const makers = makersOf(t, good);
  const help = (why: Help['why'], about: Kind = kind, tool: Help['tool'] = null): Help => ({
    why,
    say: STAGE_HELP[why](about),
    tool,
  });
  // Nobody makes it yet.
  if (!makers.length) return help('first', kind, kind);
  const site = makers.find((b) => b.site);
  if (site) return help('site', site.kind);
  const paused = makers.find((b) => b.paused);
  if (paused) return { ...help('paused', paused.kind), place: tileAt(t, paused.x, paused.y) };
  const lost = makers.find((b) => isCutOff(t, b));
  if (lost) return help('street', lost.kind, 'street');

  const isComing = kindsOf(t, 'plot').some((plot) => !plot.live);
  // More people than the town can feed would only bring hunger.
  const plot = foodLasts(t, countFloors(t) + 1) ? 'plot' : null;
  const idle = makers.find((b) => !b.staffed);
  if (idle && isLent(t, idle)) return help('fields');
  if (idle) return isComing ? help('families') : help('hands', idle.kind, plot);

  if (good === 'pottery' && makers.length >= KILNS_PER_PIT * kindsOf(t, 'claypit').length)
    return moreOf(f, 'clay');
  if (good !== 'pottery' && makers.length >= ENOUGH_MAKERS) return help('slow');
  // Two pits can hold all the clay that there is. Then no other one helps, and he does not ask for it.
  const isFull = t.state.freePlay && kind === 'claypit' && !spotFor(t, kind, t.map.places.clay ?? t.map.gate);
  if (isFull) return help('slow');
  if (freeHands(t) >= BUILDINGS[kind].jobs) return help('more', kind, kind);
  if (isComing) return help('families');
  return plot ? help('people', kind, plot) : help('slow');
}

// ---------- the great works ----------
/** Units that this work took in the months that the flows still know. A work that waits long got its loads before that. The book knows only
 * the month of the last cart, so no more than the town used until then. */
function lately(t: Town, b: Bld, good: Good) {
  const { got, came } = b.work!;
  const all = got[good] ?? 0;
  const since = t.month() - (came?.[good] ?? t.month());
  const used = t.state.flows[good]?.used ?? [];
  const until = used.slice(0, Math.max(0, used.length - since));
  return Math.min(
    all,
    until.reduce((sum, units) => sum + units, 0),
  );
}
/** Units a month that all others took in the last year: ironworks, baths and kilns do not wait until this work has its loads. */
const othersUse = (t: Town, b: Bld, good: Good) =>
  Math.max(0, flow(t, good).used - lately(t, b, good)) / Math.min(YEAR, t.month() + 1);
/** Why this running stage does not go on, and what helps. Without a reason: how long it still takes. */
function stageTask(f: Scene, b: Bld): Look {
  const { t } = f;
  if (b.paused) return { task: WAIT_WORDS.paused, tool: null };
  const lacking = lackingGoods(b);
  if (!lacking.length) {
    const { hands } = runningStage(b)!;
    if (!b.staffed) {
      if (kindsOf(t, 'plot').some((plot) => !plot.live))
        return { task: STAGE_WAITS.families(hands), tool: null };
      // More people would only bring hunger, so somebody else must lend his hands.
      if (!foodLasts(t, countFloors(t) + 1)) return { task: STAGE_WAITS.lend(hands), tool: null };
      return { task: STAGE_WAITS.hands(hands), tool: 'plot' };
    }
    return { task: STAGE_WAITS.works(Math.ceil(b.work!.ticksLeft / MONTH)), tool: null };
  }
  // The good that takes the longest to come goes first.
  const looks = lacking.map(([lack, units]) => {
    const good = lack as Made;
    const onCarts = t.state.walkers.filter((w) => w.bld === b.id && w.carry === good);
    const near =
      withinReach(t, doorsOf(t, b), good) + onCarts.reduce((sum, cart) => sum + (cart.units ?? 0), 0);
    const working = makersOf(t, good).filter((maker) => maker.staffed).length;
    const perMonth = working * PER_MONTH[good] - (t.state.freePlay ? othersUse(t, b, good) : 0);
    const months = units <= near ? 0 : perMonth > 0 ? (units - near) / perMonth : Number.POSITIVE_INFINITY;
    const say = (help: string) => STAGE_WAITS.goods(good, units, help);
    const look = (): Look => {
      // Carts bring nothing from a store that is closed or that no street reaches.
      const store = works(f, 'store');
      if (!store.done) return store.task ? store : { task: say(STAGE_HELP.store()), tool: 'store' };
      if (months <= (t.state.freePlay ? SOON_IN_FREE_PLAY : SOON))
        return { task: say(STAGE_HELP.carts()), tool: null };
      const { why, say: help, tool, place } = moreOf(f, good);
      // A stage passes, and new homes stay. So it is no reason for more of them.
      return why === 'people'
        ? { task: say(STAGE_HELP.slow()), tool: null }
        : { task: say(help), tool, place };
    };
    // Free play may ask for a pit and a forester at once. In the episodes both are there long before.
    const isUnmade = !!t.state.freePlay && !makersOf(t, good).length;
    return { months, look, isUnmade };
  });
  const isFirst = looks.find(({ isUnmade, months }) => isUnmade && months > 0);
  return (isFirst ?? looks.sort((a, b) => b.months - a.months)[0]).look();
}

/** A great work goes up to this stage. */
export function stage(f: Scene, kind: 'conduit' | 'temple', upTo: number, start: string, next: string): Look {
  const [b] = kindsOf(f.t, kind);
  if (!b?.work) return {};
  const { work } = b;
  if (work.done >= upTo) return DONE;
  if (isCutOff(f.t, b)) return streetTo(f.t, b);
  if (b.site) return { task: WAIT_WORDS.site, tool: null };
  if (work.running) return stageTask(f, b);
  const { coins } = stagesOf(f.t, b)[work.done];
  if (f.money < coins) return coinsTask(f, coins);
  return { task: work.done ? next : start, tool: null };
}

/** What stops the kilns now, and the player can change it. */
const IDLE: Help['why'][] = ['paused', 'street', 'hands'];
/** The coins for the next stage come from plates. */
function coinsTask(f: Scene, coins: number): Look {
  const { why, say, tool, place } = moreOf(f, 'pottery');
  // Nobody buys a workshop on credit to pay for a temple.
  const canBuy = why === 'more' && f.money >= BUILDINGS[tool as Kind].cost;
  if (canBuy || IDLE.includes(why)) return { task: STAGE_WAITS.coins(coins, say), tool, place };
  return { task: STAGE_WAITS.merchant(coins), tool: null };
}

// ---------- hunger ----------
/** The merchant asks no more months than this in the ledger. */
const MOST_BOUGHT = 12;
/** So many people more or less than the fields feed is not worth a word. */
const ROUND_PEOPLE = 10;
const YEAR = 12;
/** So many homes without food are more than one late cart, and so is one home that waits for so many months. */
const HUNGRY = { homes: 3, months: 2 };

/** With so many food shops one more is never the first answer. */
const ENOUGH_SHOPS = 2;
/** What comes before a third food shop for this door: the round of those that are there, their crew, a granary in reach, and food at all.
 * Undefined: then a shop it is. */
export function beforeShop({ t, food }: Scene, missed: Bld): Look | undefined {
  const shops = t.state.blds.filter(sellsFood);
  if (!t.state.freePlay || shops.length < ENOUGH_SHOPS) return undefined;
  const place = tileAt(t, missed.x, missed.y);
  const crew = doWork(t, shops);
  if (!crew.done) return { ...crew, place: crew.place ?? place };
  for (const shop of shops) {
    const fill = FOODS.every((good) => !has(shop, good)) && fillShop(t, shop);
    if (fill) return fill;
  }
  if (food <= FOOD_WARNING.first) return { task: HUNGER_WORDS.empty, tool: null, place };
  // The rounds change when a home comes or goes, so for the first month the seller only has to find the way.
  return missed.hungry < HUNGRY.months ? { task: HUNGER_WORDS.coming, tool: null, place } : undefined;
}
/** There is food, but it does not come to all doors. */
function shopTask(f: Scene, hungry: Bld[]): Look {
  const { t } = f;
  const worstOf = (homes: Bld[]) => [...homes].sort((a, b) => b.hungry - a.hungry)[0];
  const placeOf = (home: Bld) => tileAt(t, home.x, home.y);
  const place = placeOf(worstOf(hungry));
  const shops = t.state.blds
    .filter(sellsFood)
    .map((shop) => ({ shop, homes: homesOf(t, shop) }))
    .filter(({ homes }) => homes.some((home) => hungry.includes(home)));
  const look = doWork(
    t,
    shops.map(({ shop }) => shop),
  );
  // A gap in the street, or a building that stands still, is the place to look at.
  if (!look.done) return { ...look, place: look.place ?? place };
  const floorsOf = (homes: Bld[]) => homes.reduce((sum, home) => sum + home.floors, 0);
  // A shop with less than a month of food for its homes. One more shop would only share the same grain.
  const short = shops.find(
    ({ shop, homes }) => FOODS.reduce((sum, good) => sum + has(shop, good), 0) < floorsOf(homes),
  )?.shop;
  if (short) {
    // A granary near enough, or food in the one that is near: that can be done. Waiting for a cart that never comes helps nobody.
    const fill =
      t.state.freePlay &&
      !kindsOf(t, 'granary').some((b) => b.site) &&
      (fillShop(t, short) ?? (t.state.freePlay.scenario ? undefined : moreCarts(t, short)));
    if (fill) return fill;
    // Measure the same road the player sees in the shop.
    const trip = FOODS.some((good) => has(short, good)) ? undefined : foodRoad(t, short);
    if (trip?.short) return { task: HUNGER_WORDS.tooFar(trip.tiles), tool: null, place: placeOf(short) };
    return { task: HUNGER_WORDS.empty, tool: null, place };
  }
  const missed = hungry.filter((home) => !shops.some(({ homes }) => homes.includes(home)));
  if (missed.length) {
    const worst = worstOf(missed);
    return beforeShop(f, worst) ?? { task: HUNGER_WORDS.shop, tool: 'food', place: placeOf(worst) };
  }
  // One man carries food for so many floors. If he is not tired, he only has to come.
  const isTired = shops.some(({ homes }) => floorsOf(homes) > HAWKER_FLOORS);
  return isTired
    ? { task: HUNGER_WORDS.shop, tool: 'food', place }
    : { task: HUNGER_WORDS.coming, tool: null, place };
}

/** There is food in the stores, and it has not come to some doors for a long time. Null if it does. */
export function doorsWithoutFood(f: Scene): Look | null {
  const hungry = f.homes.filter((home) => home.hungry > 0);
  const isLong = hungry.length >= HUNGRY.homes || hungry.some((home) => home.hungry >= HUNGRY.months);
  return isLong && f.food > FOOD_WARNING.last ? shopTask(f, hungry) : null;
}

/** What the guide says when the town eats more than comes in. Null = the food lasts. "missesCount" = the granary will not
 * be full enough in December. */
export function hungerOf(f: Facts, missesCount: boolean): Look | null {
  const { t } = f;
  if (!f.people) return null;
  const shops = doorsWithoutFood(f);
  if (shops) return shops;
  const floors = countFloors(t);
  const lasts = monthsFed(t, floors);
  if (lasts >= LOOK_AHEAD && !missesCount) return null;
  // Bought grain helps this month, a new field only after the next harvest.
  if (lasts < LOOK_AHEAD / 2 && monthsFed(t, floors, MOST_BOUGHT) > lasts)
    return { task: HUNGER_WORDS.buy, tool: null };
  const fed = floorsOfFields(t);
  // A field that begins in summer gives nothing this year, so in those months the guide goes on with its steps.
  const canPlant = f.month > FARM.cutIn[1] || f.month <= FARM.grows[0] + 1;
  const { hasFields } = EPISODES[f.story.episode];
  if (hasFields && canPlant && fed < floors) {
    const people = Math.floor((fed * PEOPLE_PER_FLOOR) / ROUND_PEOPLE) * ROUND_PEOPLE;
    const look = oneMore(f, 'farm', HUNGER_WORDS.farm(people));
    const { fields } = t.map.places;
    return look.tool === 'farm' && fields !== undefined ? { ...look, place: fields } : look;
  }
  if (hasFields && grainRoom(t) < floors * YEAR) return oneMore(f, 'granary', HUNGER_WORDS.granary);
  // Here the player can only wait, so this is said only when it is serious.
  return f.food < FOOD_WARNING.last + 1 ? { task: HUNGER_WORDS.wait, tool: null } : null;
}
