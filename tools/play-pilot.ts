// The same player runs in Bun and in the built page. The town always belongs to the caller.
// Stop at decisions so that the page, including its checks on each answer, can handle them.
import { TOWN_SHARE } from '../src/data/patron';
import { WORK_YEAR } from '../src/data/trust';
import { MONTH } from '../src/data/year';
import { recountBeauty } from '../src/sim/beauty';
import { buildDesign } from '../src/sim/beautyBuildings';
import type { Proposal } from '../src/sim/beautyPlans';
import { today } from '../src/sim/calendar';
import { isGroveGone, shareFields } from '../src/sim/fieldLand';
import { placeProblem } from '../src/sim/ground';
import { shareGroves } from '../src/sim/groveLand';
import { countPeople } from '../src/sim/homes';
import { newDoors, walkRequest } from '../src/sim/patron';
import { landRequest } from '../src/sim/patronHouse';
import { letterNow, nextPayment, playOf, whyNotAnswer } from '../src/sim/scenario';
import { guide } from '../src/sim/story';
import type { Town } from '../src/sim/town';
import { orderOfYear } from '../src/sim/townOrder';
import { winterWork } from '../src/sim/trust';
import { isStreetVote } from '../src/sim/twoStreets';
import type { PavingWay, State } from '../src/sim/types';
import { stagesOf } from '../src/sim/works';
import { followGuide as readLetterGuide } from '../test/players/followGuide';
import { type FreeLog, followGuide } from '../test/players/free';
import { LOOP } from '../test/players/plans';
import { Player } from '../test/players/player';
import { PLANS, USUAL_PLANS } from '../test/players/scenario';
import { Steward } from '../test/players/steward';
import type { Plays } from './play-routes';

export type Choice =
  | { kind: 'letter'; letter: string; answer?: string }
  | { kind: 'gift'; way: PavingWay }
  | { kind: 'beam'; id: number }
  | { kind: 'land'; site?: [number, number] }
  | { kind: 'walk'; id: number; pay: boolean }
  | { kind: 'potters' | 'streets' }
  | { kind: 'harvest' | 'pay' | 'count-now' | 'buy-street' | 'pay-loan' | 'order' };

function inStory(t: Town) {
  const player = new Player(t, LOOP, { debt: 'never', harvest: 'help' });
  const book = t.state.story!;
  return (): Choice | undefined => {
    if ((t.state.tick - book.began * MONTH) % player.habits.pause) return;
    const step = guide(t);
    if (step?.gift) return { kind: 'gift', way: step.gift.ways[0] };
    if (book.debt && book.delivered && t.state.money >= book.debt.coins) return { kind: 'pay' };
    if (step?.counts) return { kind: 'count-now' };
    if (step?.id === 'harvest' && today(t).month === 6) return { kind: 'harvest' };
    const temple = t.state.blds.find((b) => b.kind === 'temple');
    if (temple?.work && !temple.work.running) {
      const next = stagesOf(t, temple)[temple.work.done];
      if (next?.id === 'opening' && t.state.money >= next.coins + player.habits.reserve)
        return { kind: 'beam', id: temple.id };
    }
    player.act();
  };
}

function inScenario(t: Town, lose: boolean, plays: Plays) {
  const { def, book } = playOf(t)!;
  const plans = PLANS[def.id] ?? USUAL_PLANS;
  const route = plays[def.id];
  const plan = lose
    ? (plans.find((p) => p.isIdle) ?? USUAL_PLANS.find((p) => p.isIdle)!)
    : route
      ? plans.find((p) => p.name === route.plan)
      : (plans.find((p) => p.wins && !p.byGuide && !p.emptiesStreet) ??
        plans.find((p) => p.wins) ??
        plans[0]);
  if (!plan) throw Error(`No plan ${route.plan} for ${def.id}`);
  const steward = new Steward(t.map, plan.trade, plan.ways);
  steward.takeOver(t);
  if (!t.state.tick)
    for (const order of plan.orders ?? []) {
      const why = t.setTrade(...order);
      if (why) throw Error(why);
    }
  const read = plan.byGuide && readLetterGuide(steward, () => {});
  return (): Choice | undefined => {
    if (book.letter) {
      const letter = letterNow(t)!;
      const free = letter.choices.filter((choice) => !whyNotAnswer(t, choice));
      const wanted = route?.answers?.[letter.id] ?? plan.answers[letter.id];
      const choice = read
        ? free.find(({ does }) => !does.coins && !does.food && !does.families && !does.ends)
        : free.find(({ id }) => id === wanted);
      if (route && wanted && !choice) throw Error(`${def.id}: cannot choose ${letter.id}/${wanted}`);
      return { kind: 'letter', letter: letter.id, answer: (choice ?? free.at(-1))?.id };
    }
    if (plan.isIdle || t.state.tick % steward.ways.pause) return;
    if (route?.count && guide(t)?.counts) return { kind: 'count-now' };
    if (read) {
      read();
      return;
    }
    if (plan.act?.(t)) return;
    const month = t.month();
    const cash = t.state.money;
    if (month >= (plan.savesFrom ?? Infinity))
      Object.assign(steward.ways, { wantsComfort: false, people: 0, reserve: Infinity });
    if (book.loan?.holdsStreet && plan.buysStreet !== undefined) {
      if (month >= plan.buysStreet && cash >= (def.loan?.streetCosts ?? 0) + 100)
        return { kind: 'buy-street' };
    } else if (plan.keeps !== undefined && month >= (plan.paysFrom ?? 0) && nextPayment(t)) {
      const { ready } = plan;
      const keep = ready && month >= ready.from && month <= ready.until ? ready.coins : plan.keeps;
      if (cash >= nextPayment(t) + (book.ends - month <= 1 ? 0 : Math.max(keep, plan.keeps)))
        return { kind: 'pay-loan' };
    }
    steward.act();
  };
}

// The players and the offline game are two bundles. Each keeps its own lists of fields per farm
// and plants per press. Rebuild the player's lists on a copy when the town changes, including
// between placing a farm or press and planting its first crop. All commands still go to the real town.
export function forPlayer(town: Town) {
  let revision = -1;
  let copy: State | undefined;
  const reader: Town = new Proxy(town, {
    get(target, key) {
      if (key === 'state' && copy) return copy;
      if (key === 'state' && revision !== town.revision) {
        revision = town.revision;
        const { freePlay } = town.state;
        if (freePlay?.fields) {
          const fields = structuredClone(freePlay.fields);
          const groves = structuredClone(freePlay.groves);
          copy = { ...town.state, freePlay: { ...freePlay, fields, groves } };
          shareFields(reader);
          shareGroves(reader, (tile) => isGroveGone(reader, tile));
          copy = undefined;
        }
      }
      const value = Reflect.get(target, key);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  return reader;
}

/** Only answer a patron when the guide has made room for the question. */
export function patronChoice(t: Town): Choice | undefined {
  if (landRequest(t)) {
    for (let y = 0; y < t.map.size; y++)
      for (let x = 0; x < t.map.size; x++)
        if (!placeProblem(t, 'patron', x, y)) return { kind: 'land', site: [x, y] };
    return { kind: 'land' };
  }
  const walk = walkRequest(t);
  if (walk)
    return {
      kind: 'walk',
      id: walk.b.id,
      pay: t.state.money >= TOWN_SHARE && newDoors(t, walk.b).length > 0,
    };
}

function inFreePlay(town: Town, build = (plan: Proposal) => !!buildDesign(town, plan)) {
  const t = forPlayer(town);
  // The town that pays the crew must also register the beds. The reader has a separate map of them.
  const plant = (plan: Proposal) => {
    if (!build(plan)) return false;
    recountBeauty(t);
    return true;
  };
  const log: FreeLog = { tasks: [], built: [] };
  return (): Choice | undefined => {
    if (t.state.tick % 100) return;
    if (orderOfYear(t)?.state === 'asked') return { kind: 'order' };
    const { council, trust } = t.state.freePlay!;
    if (council?.state === 'asked' && isStreetVote(t, council)) return { kind: 'streets' };
    // People shows last year's average. A single hour without pay is not a request for a winter shift.
    if (
      trust &&
      !trust.hired &&
      (trust.warning || (trust.last ?? 0) >= WORK_YEAR.shortfall) &&
      winterWork(t) &&
      countPeople(t)
    )
      return { kind: 'potters' };
    followGuide(t, 0, log, plant);
  };
}

export function result(t: Town) {
  const { story, freePlay } = t.state;
  if (story?.ruined || freePlay?.ruined) return 'ruined';
  return story?.ended ? 'won' : (freePlay?.scenario?.state ?? 'open');
}

/** One month at most. A letter can come between two turns. Never step past it or the last goal. */
export function pilot(t: Town, lose = false, plays: Plays = {}, buildGarden?: (plan: Proposal) => boolean) {
  const act = t.state.story
    ? inStory(t)
    : playOf(t)
      ? inScenario(t.rules.fields ? forPlayer(t) : t, lose, plays)
      : inFreePlay(t, buildGarden);
  return (until: number) => {
    let steps = 0;
    let ms = 0;
    let choice: Choice | undefined;
    while (t.state.tick < until && result(t) === 'open') {
      choice = act();
      if (choice || result(t) !== 'open') break;
      const tick = t.state.tick;
      const start = performance.now();
      t.step();
      ms += performance.now() - start;
      if (t.state.tick !== tick + 1) throw Error(`Town stopped at tick ${tick}`);
      steps++;
    }
    // The last tick of the month can deliver a letter. Answer it before a save or a menu visit.
    if (!choice && t.state.freePlay?.scenario?.letter) choice = act();
    return { steps, ms, choice };
  };
}
