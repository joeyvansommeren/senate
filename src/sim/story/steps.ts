// The guide: when each step is done, and what it asks while it is not.
import { EPISODES } from '../../data/episodes';
import { GOALS_ONE, STEP_COUNTS_ONE } from '../../data/episodes/one';
import type { StepDef } from '../../data/episodes/script';
import { GOALS_TWO, HARVEST_MONTH, STEP_COUNTS_TWO } from '../../data/episodes/two';
import { TERRAIN } from '../../data/terrain';
import { HUNGER_WORDS, READY_WORDS, STEP_WORDS, type StepId, type StepWords } from '../../data/text/story';
import { WORKS } from '../../data/works';
import { foodOn } from '../food';
import { stockOf } from '../goods';
import { doorsOf, tileAt } from '../ground';
import type { Town } from '../town';
import type { GuideStep, Kind, ToolName } from '../types';
import {
  DONE,
  gapBefore,
  hungerOf,
  type Look,
  moreGrain,
  moreOf,
  morePeople,
  moreWater,
  reached,
  stage,
  works,
} from './advice';
import { canCount } from './end';
import { type Facts, kindsOf, type Scene } from './facts';
import { giftNow } from './paving';
import type { Voice } from './wall';

export interface StepRule<F extends Scene = Facts> {
  look(f: F): Look;
  /** False = it was done once, but what it asked for is gone. Without this, done stays done. */
  holds?(f: F): boolean;
  /** True = nothing in the town makes this step possible yet. The guide goes on without it, and comes back. */
  waits?(f: F): boolean;
}

const has = (f: Scene, kind: Kind, count = 1) => kindsOf(f.t, kind).length >= count;

/** The street from the gate passes the family house. */
const houseReached = ({ t }: Scene) =>
  kindsOf(t, 'family').every((house) => doorsOf(t, house).some((door) => reached(t, door)));
const streetTiles = ({ t }: Scene) =>
  t.state.roads.reduce((sum, road, tile) => sum + (road && reached(t, tile) ? 1 : 0), 0);
const fieldsReached = ({ t }: Facts) =>
  t.state.roads.some((road, tile) => road && t.map.terrain[tile] === TERRAIN.farmland && reached(t, tile));

/** Streets on the ford and on the farmland. */
const streetsSouth = (t: Town) =>
  t.state.roads.flatMap((road, tile) =>
    road && ([TERRAIN.farmland, TERRAIN.ford] as number[]).includes(t.map.terrain[tile]) ? [tile] : [],
  );

const firstHarvestCame = (f: Facts) => f.year > 1 || f.month >= HARVEST_MONTH;

/** The loads that Pisae still wants, and what helps. */
function platesTask(f: Facts): Look {
  const { say, tool, place } = moreOf(f, 'pottery');
  return { task: EPISODES[f.story.episode].words.plates(say), tool, place };
}

/** The first steps of every town, also in free play. */
export const FIRST_RULES = {
  street: {
    look: (f) => {
      if (houseReached(f)) return { done: streetTiles(f) >= STEP_COUNTS_ONE.streets };
      return (
        gapBefore(
          f.t,
          kindsOf(f.t, 'family').flatMap((house) => doorsOf(f.t, house)),
        ) ?? {}
      );
    },
    holds: houseReached,
  },
  plots: {
    look: (f) => ({ done: has(f, 'plot', STEP_COUNTS_ONE.plots) }),
    holds: (f) => has(f, 'plot', STEP_COUNTS_ONE.plots),
  },
  well: {
    look: (f) => {
      if (!has(f, 'well') && !has(f, 'fountain')) return {};
      const plots = kindsOf(f.t, 'plot');
      if (plots.some((b) => b.at.water === undefined)) return moreWater(f.t);
      return { done: plots.length >= STEP_COUNTS_ONE.plots };
    },
    holds: (f) => has(f, 'well') || has(f, 'fountain'),
  },
  food: {
    look: (f) => {
      const look = works(f, 'food');
      if (!look.done) return look;
      const sells = kindsOf(f.t, 'food').some(
        (b) => b.beats.length && (b.stock.grain ?? 0) + (b.stock.bread ?? 0) > 0,
      );
      if (sells) return DONE;
      const [shop] = kindsOf(f.t, 'food');
      // Waiting helps only if the grain can come and the man knows his way.
      if (!shop.beats.length) return { task: STEP_WORDS.food.round, tool: 'round' };
      if (shop.src === undefined) return { task: STEP_WORDS.food.far, tool: 'food' };
      return { task: STEP_WORDS.food.fetch, tool: null };
    },
    holds: (f) => has(f, 'food'),
  },
  decent: {
    look: (f) => {
      if (f.decentHomes) return DONE;
      const words = STEP_WORDS.decent;
      if (!has(f, 'fountain')) return {};
      if (!has(f, 'shrine') && !f.temple) return { task: words.shrine, tool: 'shrine' };
      if (!has(f, 'goods')) return { task: words.goods, tool: 'goods' };
      if (!has(f, 'bakery')) return { task: words.bakery, tool: 'bakery' };
      for (const kind of ['shrine', 'goods', 'bakery'] as const) {
        const look = works(f, kind, Math.min(1, kindsOf(f.t, kind).length));
        if (!look.done) return look;
      }
      const isEmpty = kindsOf(f.t, 'goods').every((shop) => !shop.stock.pottery);
      return { task: isEmpty ? words.plates : words.wait, tool: null };
    },
  },
} satisfies Record<string, StepRule<Scene>>;

export const STEP_RULES: Record<StepId, StepRule> = {
  ...FIRST_RULES,
  // ---------- episode 1 ----------
  plain: { look: (f) => ({ done: f.plainPeople > 0 }) },
  clay: { look: (f) => works(f, 'claypit'), holds: (f) => has(f, 'claypit') },
  wood: { look: (f) => works(f, 'forester'), holds: (f) => has(f, 'forester') },
  store: {
    look: (f) => {
      const look = works(f, 'store');
      if (!look.done) return look;
      const isFull = kindsOf(f.t, 'store').some((b) => b.stock.clay && b.stock.wood);
      return isFull ? DONE : { task: STEP_WORDS.store.fill, tool: null };
    },
    holds: (f) => has(f, 'store'),
  },
  firing: {
    look: (f) => {
      if (f.story.cracked || f.story.delivered > 0 || stockOf(f.t, 'pottery') > 0) return DONE;
      // Any kiln will do. If none works, the guide says what the one in the family house needs.
      const isReady = works(f, 'kiln').done || works(f, 'family').done;
      return isReady ? {} : works(f, 'family');
    },
  },
  sale: {
    look: (f) => {
      if (f.story.delivered > 0) return DONE;
      // The merchant buys from a store with people in it.
      const store = works(f, 'store');
      return store.done ? {} : store;
    },
  },
  grow: {
    look: (f) => {
      if (f.plainPeople < GOALS_ONE.plainPeople) return morePeople(f, STEP_WORDS.grow.people);
      return platesTask(f);
    },
  },

  // ---------- episode 2 ----------
  families: {
    // Wheat that is not in the ground before May gives a hungry winter, so in April the fields go first.
    look: (f) => ({
      done:
        has(f, 'plot', STEP_COUNTS_TWO.plots) ||
        f.people >= STEP_COUNTS_TWO.people ||
        f.monthsIn >= STEP_COUNTS_TWO.months,
    }),
  },
  ford: {
    look: (f) => (fieldsReached(f) ? DONE : (gapBefore(f.t, streetsSouth(f.t)) ?? {})),
    holds: fieldsReached,
  },
  farms: {
    // The hands come and go with the season, so only the buildings count.
    look: (f) => works(f, 'farm', STEP_COUNTS_TWO.farms, false),
    holds: (f) => has(f, 'farm', STEP_COUNTS_TWO.farms),
  },
  granary: { look: (f) => works(f, 'granary'), holds: (f) => has(f, 'granary') },
  plates: {
    look: (f) => (firstHarvestCame(f) || f.story.goals.order === 'done' ? DONE : platesTask(f)),
  },
  harvest: {
    look: (f) => {
      if (!firstHarvestCame(f)) return { task: STEP_WORDS.harvest.grow };
      return { done: f.year > 1 || f.month > HARVEST_MONTH || f.story.seen.includes('forecast') };
    },
  },
  bread: {
    look: (f) => {
      const look = works(f, 'bakery');
      if (!look.done) return look;
      return stockOf(f.t, 'bread') > 0 ? DONE : { task: STEP_WORDS.bread.bake, tool: null };
    },
    holds: (f) => has(f, 'bakery'),
  },
  conduit: {
    look: (f) => {
      const { task, next } = STEP_WORDS.conduit;
      return stage(f, 'conduit', WORKS.conduit.length, task, next);
    },
  },
  temple: {
    look: (f) => {
      const { start } = STEP_WORDS.temple;
      return stage(f, 'temple', 1, start, start);
    },
    holds: (f) => f.temple >= 1,
  },
  roof: {
    look: (f) => {
      const { next } = STEP_WORDS.roof;
      return stage(f, 'temple', GOALS_TWO.templeStage, next, next);
    },
    holds: (f) => f.temple >= GOALS_TWO.templeStage,
  },
  count: {
    look: (f) => {
      if (f.people < GOALS_TWO.people) return morePeople(f, STEP_WORDS.count.people);
      if (f.food < GOALS_TWO.foodMonths) return moreGrain(f, STEP_WORDS.count.food);
      return {};
    },
  },
};

// ---------- the steps of an episode ----------
type Step = StepDef<StepId>;
export const stepKey = (id: string) => `step-${id}`;
const wasDone = (voice: Voice, id: string) => voice.seen.includes(stepKey(id));

type Rules<F extends Scene, Id extends string> = Record<Id, StepRule<F>>;
/** The first step that asks for something. Undefined when all are done. */
export const firstOpen = <F extends Scene, Id extends string, S extends { id: Id }>(
  f: F,
  voice: Voice,
  steps: readonly S[],
  rules: Rules<F, Id>,
): S | undefined =>
  steps.find(({ id }) => {
    const { look, holds, waits } = rules[id];
    return !waits?.(f) && !(wasDone(voice, id) ? (holds?.(f) ?? true) : look(f).done);
  });
/** Remembers every step that is done, also those that come later in the list. */
export function markDone<F extends Scene, Id extends string>(
  f: F,
  voice: Voice,
  steps: readonly { id: Id }[],
  rules: Rules<F, Id>,
) {
  for (const { id } of steps)
    if (!wasDone(voice, id) && !rules[id].waits?.(f) && rules[id].look(f).done) voice.seen.push(stepKey(id));
}
/** What he says at a step. "look" may have another task than the first one. */
export function saysAt(voice: Voice, id: string, words: StepWords, { task }: Look): GuideStep {
  // It was there, and now there is nothing that the step could wait for.
  const isGone = wasDone(voice, id) && !task;
  return { id, say: (isGone && words.again) || words.say, task: task ?? words.task, done: false };
}

/** The last step stays open until the episode ends. */
export function openStep(f: Facts): Step {
  const { steps } = EPISODES[f.story.episode];
  return firstOpen(f, f.story, steps, STEP_RULES) ?? steps[steps.length - 1];
}
export function markSteps(f: Facts) {
  markDone(f, f.story, EPISODES[f.story.episode].steps, STEP_RULES);
  f.story.step = openStep(f).id;
}

export function placeOf(t: Town, place: Step['place']): number | undefined {
  if (!place) return undefined;
  const known = t.map.places[place as keyof typeof t.map.places];
  if (known !== undefined) return known;
  const b = t.state.blds.find((b) => b.kind === place);
  return b && tileAt(t, b.x, b.y);
}

/** The tool that this step wants in the hand now. */
export function toolOf(f: Facts, step: Step): ToolName | undefined {
  const { tool } = STEP_RULES[step.id].look(f);
  // The episodes have no farmhouses, and so no brush.
  return tool === null || tool === 'field' ? undefined : (tool ?? step.tool);
}

/** Steps that wait while the food would run out. The first steps bring the food, and in June the ledger speaks. */
const AFTER_FOOD: StepId[] = ['grow', 'plates', 'bread', 'conduit', 'decent', 'temple', 'roof', 'count'];
export function guideOf(f: Facts): GuideStep {
  const { counts, words } = EPISODES[f.story.episode];
  if (f.story.ended) return { id: 'after', ...words.after, done: true };
  if (canCount(f)) return { id: 'ready', ...READY_WORDS, done: false, counts: true };
  const step = openStep(f);
  // With bought grain nobody starves, but the granary never fills for the count.
  const missesCount =
    !!counts && (f.year > 1 || f.month >= counts.harvest) && foodOn(f.t, counts.month) < counts.foodMonths;
  const hunger = AFTER_FOOD.includes(step.id) && hungerOf(f, missesCount);
  if (hunger) {
    const { task, tool, place } = hunger;
    const guide: GuideStep = { id: 'hunger', say: HUNGER_WORDS.say, task: task!, done: false };
    if (tool) guide.tool = tool;
    if (place !== undefined) guide.place = place;
    return guide;
  }
  const look = STEP_RULES[step.id].look(f);
  const guide = saysAt(f.story, step.id, STEP_WORDS[step.id], look);
  const tool = toolOf(f, step);
  if (tool) guide.tool = tool;
  const place = look.place ?? placeOf(f.t, step.place);
  if (place !== undefined) guide.place = place;
  const gift = giftNow(f, step.id);
  if (gift) guide.gift = gift;
  return guide;
}
