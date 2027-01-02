// What does not work in the town now. The same trouble in several places is one line, with a way to go past them.

import { isFountain } from '../data/fountains';
import { isTemple } from '../data/gods';
import { MAX_FLOORS } from '../data/homes';
import { CROSSING_NAMES, DECK_TROUBLE, FIRE_TROUBLE, NEED_NAMES, TROUBLE, TROUBLES } from '../data/text';
import { ELITE_WORDS } from '../data/text/elite';
import { MONTH } from '../data/year';
import { crossingsOf } from '../sim/crossingLine';
import { crossingJobs, monthsOfDeck } from '../sim/crossingSites';
import { stillHungry } from '../sim/doorShop';
import { houseGoal } from '../sim/elite';
import { firstCause } from '../sim/eliteCause';
import { fullPlace } from '../sim/errands';
import { fireStage } from '../sim/fire';
import { tileAt } from '../sim/ground';
import { countPeople, missingNeeds } from '../sim/homes';
import { inTents, ruinsOf } from '../sim/ruins';
import { jobsOf } from '../sim/staff';
import type { Bld, Crossing, Need } from '../sim/types';
import { bestQuality, wantedBy } from '../view/plans';
import { nameOfBuilding } from './buildingName';
import { countOf, joinedTrouble, lower } from './conclusions';
import { html, onAction } from './dom';
import { game } from './game';
import { svg } from './icons';
import { showInfo } from './info';
import { showBuilding, showPlace } from './look';
import { standsStill } from './standsStill';
import { sailTrouble } from './war/sailTrouble';

export interface Trouble {
  key: string;
  /** What it is about. A round has no building: then "beat" says which one. */
  about: 'building' | 'home' | 'wish' | 'round' | 'crossing' | 'fire' | 'fleet';
  text: string;
  /** The buildings. */
  ids: number[];
  beat?: number;
  /** A ferry or a bridge has no building either. */
  crossing?: number;
  ruin?: number;
  /** A place without anything on it. */
  tile?: number;
  /** The words of the rules, without the name of the building. */
  why: string;
}

const KINDS: Need[] = ['variety', 'thirdFood'];
const LAST_MONTHS = 3;
function findTroubles(): Trouble[] {
  const { town } = game;
  // An empty town has no hands, and nobody is surprised.
  const isEmpty = !countPeople(town);
  const best = bestQuality(town);
  const groups = new Map<string, { name: string; why: string; about: Trouble['about']; ids: number[] }>();
  const add = (about: 'building' | 'home' | 'wish', name: string, why: string, id: number) => {
    const key = `${about} ${name}: ${why}`;
    const group = groups.get(key);
    if (group) group.ids.push(id);
    else groups.set(key, { name, why, about, ids: [id] });
  };
  for (const b of town.state.blds) {
    const home = b.kind === 'plot' && b.live;
    const falls = b.kind === 'elite' && !b.site ? houseGoal(town, b) : undefined;
    if (falls?.falls && b.house!.bad) {
      add(
        'building',
        ELITE_WORDS.one,
        firstCause(town, b, falls)!.text || ELITE_WORDS.short[falls.missing[0]],
        b.id,
      );
      continue;
    }
    if (home) {
      if (stillHungry(b)) add('home', TROUBLES.home, HUNGRY, b.id);
      if (b.at.water === undefined) add('home', TROUBLES.home, 'water', b.id);
      const lost = missingNeeds(town, b, b.q).find((need) => need !== 'food' && need !== 'water');
      // More kinds on the table are a wish, also for who had them once.
      if (lost) add(KINDS.includes(lost) ? 'wish' : 'home', TROUBLES.home, lost, b.id);
      else if (!stillHungry(b) && b.at.water !== undefined && !b.change) {
        const wish = homeWishes(b, best);
        if (wish && wish !== 'food') add('wish', TROUBLES.home, wish, b.id);
      }
      continue;
    }
    if (isEmpty && b.kind === 'family') continue;
    const why = standsStill(town, b);
    if (isEmpty && why === TROUBLE.workers(jobsOf(town, b))) continue;
    if (why) add('building', nameOfBuilding(town, b), why, b.id);
  }
  const lines = [...groups].map(([key, { name, why, about, ids }]): Trouble => {
    const text =
      about === 'home' || about === 'wish'
        ? homesText(why, ids.length)
        : joinedTrouble(name, ids.length, why);
    return { key, about, text, ids, why };
  });
  const cut = town.state.beats
    .filter((beat) => beat.broken)
    .map((beat): Trouble => {
      const text = TROUBLES.round(town.state.beats.indexOf(beat) + 1);
      return { key: `round ${beat.id}`, about: 'round', text, ids: [], beat: beat.id, why: '' };
    });
  const still = crossingsOf(town)
    .filter((c) => crossingJobs(c, town) && !c.staffed && !isEmpty)
    .map((c): Trouble => {
      const text = joinedTrouble(CROSSING_NAMES[c.kind], 1, TROUBLE.workers(crossingJobs(c, town)));
      return { key: `crossing ${c.id}`, about: 'crossing', text, ids: [], crossing: c.id, why: '' };
    });
  // A worn deck is no trouble for most of its last year: it has a calm sign, and the sign writer spoke of it.
  const isUrgent = (c: Crossing) => (monthsOfDeck(town, c) ?? Infinity) <= LAST_MONTHS;
  const decks = crossingsOf(town)
    .filter((c) => !c.closed && !c.ticksLeft && (c.damagedBay !== undefined || isUrgent(c)))
    .map((c): Trouble => {
      const why = c.damagedBay === undefined ? DECK_TROUBLE.worn : DECK_TROUBLE.broken;
      const text = joinedTrouble(CROSSING_NAMES[c.kind], 1, why);
      return { key: `deck ${c.id}`, about: 'crossing', text, ids: [], crossing: c.id, why: '' };
    });
  const free = town.state.freePlay;
  const roof = town.bld(free?.fire?.id);
  const stage = roof && fireStage(town, roof);
  const fires: Trouble[] = stage
    ? [{ key: `fire ${stage}`, about: 'fire', text: FIRE_TROUBLE[stage], ids: [roof.id], why: '' }]
    : [];
  const tents = ruinsOf(town)
    .filter(({ floors }) => floors)
    .map((r): Trouble => {
      const text = FIRE_TROUBLE.tents(inTents(r));
      return { key: `ruin ${r.id}`, about: 'fire', text, ids: [], ruin: r.id, why: '' };
    });
  // Homes first: people go before plates. Then what stands still in most places.
  const isHome = ({ about, why }: Trouble) => (why === HUNGRY ? 2 : Number(about === 'home'));
  // A warm roof waits for nobody, and a tent is no home.
  const rest = [...cut, ...decks, ...still, ...lines].sort(
    (a, b) => isHome(b) - isHome(a) || b.ids.length - a.ids.length,
  );
  const ships = sailTrouble(town);
  return [...fires, ...(ships ? [ships] : []), ...tents, ...rest];
}

const HUNGRY = 'hungry';
// Start with losses, then the same next need as the Missing plan.
function homeWishes(home: Bld, best: number): string {
  const { town } = game;
  const next = wantedBy(town, home, best);
  if (next) return next;
  if (home.floors >= MAX_FLOORS[home.q]) return '';
  const full = fullPlace(town, home);
  if (!full) return '';
  if (full.kind === 'well') return 'water';
  if (isFountain(full.kind)) return 'fountain';
  if (isTemple(full.kind) || full.kind === 'shrine') return 'shrine';
  return 'baths';
}
function homesText(why: string, n: number) {
  const isOne = n === 1;
  const who = isOne ? TROUBLES.home : countOf(TROUBLES.home, n);
  if (why === HUNGRY) return `${who} ${TROUBLES.hungry(isOne)}`;
  return `${who} ${TROUBLES.misses(lower(NEED_NAMES[why as keyof typeof NEED_NAMES]), isOne)}`;
}

/** The way from each building to the gate takes time, so the list lives for a moment. */
let known = { town: undefined as unknown, revision: -1, part: -1, hunger: '', list: [] as Trouble[] };
/** So many looks in one month. */
const LOOKS = 40;
function allLines(): Trouble[] {
  const { town } = game;
  const { revision } = town;
  const part = Math.floor((town.state.tick * LOOKS) / MONTH);
  // A delivery can end hunger between two street checks, even on a paused map.
  const hunger = town.state.blds
    .filter(stillHungry)
    .map((b) => b.id)
    .join();
  if (known.town !== town || known.revision !== revision || known.part !== part || known.hunger !== hunger)
    known = { town, revision, part, hunger, list: findTroubles() };
  return known.list;
}
export const troublesNow = () => allLines().filter((t) => t.about !== 'wish');
/** One need stands in one list: what some homes lost already is a trouble. */
export function homeWishesNow() {
  const lost = new Set(allLines().flatMap((t) => (t.about === 'home' ? t.why : [])));
  return allLines().filter((t) => t.about === 'wish' && !lost.has(t.why));
}

// ---------- the way past them ----------
/** The trouble that the player looks at, and which of its places. */
let tour: { key: string; ids: number[]; at: number; text: string } | null = null;

export function goToTrouble(trouble: Trouble, at = 0) {
  const { town, view } = game;
  if (trouble.beat !== undefined) {
    const beat = town.state.beats.find(({ id }) => id === trouble.beat);
    if (!beat) return;
    view.chosen = { beat: beat.id };
    showInfo();
    showPlace(beat.tiles.find((tile) => !town.state.roads[tile]) ?? beat.tiles[0]);
    return;
  }
  if (trouble.crossing !== undefined) {
    const crossing = crossingsOf(town).find(({ id }) => id === trouble.crossing);
    if (!crossing) return;
    view.chosen = { crossing: crossing.id };
    showInfo();
    showPlace(crossing.from);
    return;
  }
  const ruin = ruinsOf(town).find(({ id }) => id === trouble.ruin);
  if (trouble.ruin !== undefined) {
    if (!ruin) return;
    view.chosen = { ruin: ruin.id };
    showInfo();
    showPlace(tileAt(town, ruin.x, ruin.y));
    return;
  }
  if (trouble.tile !== undefined) {
    beginTour({ key: trouble.key, ids: [], at: 0, text: trouble.text });
    showPlace(trouble.tile);
    return;
  }
  goToPlace({ key: trouble.key, ids: trouble.ids, at, text: trouble.text });
}
function goToPlace(next: NonNullable<typeof tour>) {
  const b = game.town.bld(next.ids[next.at]);
  if (!b) return;
  game.view.chosen = { bld: b.id };
  showInfo('', next);
  showBuilding(b);
}
/** showInfo() calls this for everything that opens, so another choice ends the way. */
export const beginTour = (next: typeof tour) => {
  tour = next;
};

/** N: the next place, and after the last place of one trouble the next trouble. False if all is well. */
export function nextTrouble(): boolean {
  const list = troublesNow();
  const all = list.flatMap((trouble) =>
    trouble.ids.length ? trouble.ids.map((_, at) => ({ trouble, at })) : [{ trouble, at: 0 }],
  );
  if (!all.length) return false;
  const { bld, beat, crossing, ruin } = game.view.chosen;
  const now = all.findIndex(({ trouble, at }) => {
    if (trouble.beat !== undefined) return trouble.beat === beat;
    if (trouble.crossing !== undefined) return trouble.crossing === crossing;
    if (trouble.ruin !== undefined) return trouble.ruin === ruin;
    if (trouble.tile !== undefined) return tour?.key === trouble.key;
    return trouble.ids[at] === bld && (!tour || tour.key === trouble.key);
  });
  const { trouble, at } = all[(now + 1) % all.length];
  goToTrouble(trouble, at);
  return true;
}

/** Below the panel about a building: which one of them this is, and the way to the others. */
export function tourHtml(id: number | undefined) {
  if (!tour || tour.ids.length < 2 || tour.ids[tour.at] !== id) return '';
  const button = (by: number, name: string, icon: string) =>
    `<button class="flat icon" data-do="tour" data-by="${by}" aria-label="${name}" title="${name}${by > 0 ? ' (N)' : ''}">${svg(icon)}</button>`;
  return html(
    `<section class="tour"><span>${tour.text}</span><div>`,
    button(-1, TROUBLES.before, 'back'),
    `<b>${tour.at + 1} of ${tour.ids.length}</b>`,
    button(1, TROUBLES.after, 'next'),
    '</div></section>',
  );
}

onAction({
  tour: (button) => {
    if (!tour) return;
    // A building that is gone is left out.
    const ids = tour.ids.filter((id) => game.town.bld(id));
    const here = Math.max(0, ids.indexOf(tour.ids[tour.at]));
    goToPlace({ ...tour, ids, at: (here + Number(button.dataset.by) + ids.length) % ids.length });
  },
  trouble: (row) => {
    const trouble = allLines().find(({ key }) => key === row.dataset.trouble);
    if (trouble) goToTrouble(trouble);
  },
});
