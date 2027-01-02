// A saga: several episodes, and most of them in one town that stays the player's own. The town is a free town with all its rules
// and books. This file begins a saga, looks at a town before the next episode begins in it, and leads it there. What happens in an
// episode is the work of scenario.ts, and what it keeps out of sight that of hidden.ts.

import type { PieceKind } from '../data/beauty';
import { BUILDINGS } from '../data/buildings';
import { LOAD } from '../data/goods';
import { textHash } from '../data/hash';
import { FREE_MAPS } from '../data/maps';
import { RANKS } from '../data/rank';
import { RUIN } from '../data/rules';
import { episodesAfter, hasSaga, sagaCalled } from '../data/sagas';
import { type Episode, isEpisode, PARTS, type Part } from '../data/sagas/form';
import { scenarioOf } from '../data/scenarios';
import { GOOD_NAMES } from '../data/text';
import { buildingCalled, SAGA_WORDS } from '../data/text/sagas';
import { MONTH } from '../data/year';
import { bringGoods, roomInStores, waitAtGate } from './aside';
import { checkDesign, updatePieces } from './beautyBuildings';
import { dateAt, startOf, today } from './calendar';
import { note } from './coins';
import { beginCounts, countNow } from './counts';
import { foodMonths, waiting } from './goods';
import { beginWith } from './greatWorks';
import { doorsOf, gapTo, isJoined, neighbours, placeProblem, tileAt, tilesIn, tilesOf, xyOf } from './ground';
import { countFloors, countPeople } from './homes';
import { isHomeOf, isOtherTown, unloadAtHome } from './otherTown';
import { giveBack } from './places';
import { wantsQuay } from './sagaAdvice';
import { closeForDebt, isBookWhole, isTrueNow, newBook, playOf, scarText, scenarioGuide } from './scenario';
import { buildLine, ON_SHELVES, TO_BUILD } from './scenarioTown';
import { addNotice } from './story/wall';
import { newBuilding, Town } from './town';
import type { Good, GuideStep, Kind, SagaBook, ScenarioBook, State } from './types';

const YEAR = 12;
/** The month in which every episode begins. */
const FIRST = 3;
export const sagaOf = (t: Town) => t.state.freePlay?.saga;
export const episodeOf = (t: Town): Episode | undefined => {
  const def = playOf(t)?.def;
  return def && isEpisode(def) ? def : undefined;
};

// ---------- the first day ----------
/** What waits after these episodes of one town: each hides some parts more and opens others. */
const hiddenAfter = (before: readonly Part[], { opens, hides }: Episode['episode']): Part[] =>
  PARTS.filter((part) => (before.includes(part) || hides.includes(part)) && !opens.includes(part));

/** The same for a ready town, from all episodes at home before this one. */
function hiddenAtHome({ episode }: Episode): Part[] {
  const before = sagaCalled(episode.saga).episodes.filter(
    (one) =>
      one.episode.number <= episode.number && (one.episode.town === 'home' || one.episode.number === 1),
  );
  return before.reduce<Part[]>((hidden, one) => hiddenAfter(hidden, one.episode), []);
}

/** The town of an episode that begins on new ground, or the ready one for who has no town of his own. "from" is the book of the episode
 * before, with what its boat carried, and "spring" the year in which it can begin. */
export function buildEpisode(
  def: Episode,
  from?: SagaBook,
  spring = def.start.year,
): { town: Town; problems: string[] } {
  const problems: string[] = [];
  const { episode } = def;
  const isNew = episode.town === 'new';
  const first = isNew
    ? { map: def.map, coins: def.start.coins, stock: def.stock, town: def.town }
    : episode.ready;
  const map = FREE_MAPS.find(({ key }) => key === first?.map);
  if (!first || !map) throw new Error(`${def.id} needs the town that the player has.`);
  const t = new Town(map, 'freePlay');
  const { state } = t;
  const book = state.freePlay!;
  state.money = TO_BUILD;
  for (const b of state.blds) b.stock = {};
  first.town.forEach((line, i) => {
    const problem = buildLine(t, line.trim(), def);
    if (problem) problems.push(`town, line ${i + 1} "${line.slice(0, 60)}": ${problem}`);
  });
  for (const b of state.blds) {
    Object.assign(b, { site: 0, stock: { ...ON_SHELVES[b.kind] } });
    if (b.theatre) Object.assign(b.work!, { done: 1, running: false, ticksLeft: 0 });
  }
  t.rebuild();
  const stock = episode.stockAside
    ? (from?.left ?? {})
    : Object.fromEntries(Object.entries(first.stock).map(([good, loads]) => [good, loads * LOAD]));
  for (const [good, units] of Object.entries(stock) as [Good, number][]) {
    const left = giveBack(t, good, units);
    // The player chose these himself. What finds no roof waits at the gate until there is one.
    if (left && episode.stockAside) waitAtGate(t, { [good]: left });
    else if (left)
      problems.push(
        `stock, ${good}: No room for ${left / LOAD} loads of ${GOOD_NAMES[good].toLowerCase()}. Add a store or a granary.`,
      );
  }
  state.money = first.coins;
  delete state.coins;
  book.card = 0;
  book.start = textHash(def.id);
  book.saga = {
    id: episode.saga,
    began: 0,
    book: newBook(def),
    hidden: isNew ? hiddenAfter([], episode) : hiddenAtHome(def),
    answers: from ? remembered(from) : [],
    done: from ? [...from.done, endOf(from)] : [],
  };
  // The families who left with the boat look for a plot here.
  if (isNew && from) book.saga.book.coming = from.went ?? familiesIn(from);
  const late = Math.max(0, spring - def.start.year);
  if (late) book.saga.late = late;
  book.years = [{ from: 0, add: def.start.year + late - startOf(t).year }];
  t.setAuto(true);
  // From the state alone, so that nobody can undo the town that was there.
  const town = new Town(map, state);
  beginCounts(town);
  return { town, problems };
}
/** A town from before they were counted still has the answer that let them go. */
function familiesIn({ book }: SagaBook): number {
  const away = scenarioOf(book.id).moments.flatMap(({ id, choices }) =>
    choices.filter((one) => book.answers.includes(`${id}/${one.id}`)).map(({ does }) => does.families ?? 0),
  );
  return away.reduce((sum, families) => sum + Math.max(0, -families), 0);
}
export const beginSaga = (id: string) => buildEpisode(sagaCalled(id).episodes[0]).town;

const endOf = ({ book, began, late }: SagaBook) => ({
  ...(late && { late }),
  episode: book.id,
  state: book.state === 'won' ? ('won' as const) : ('lost' as const),
  month: began + (book.result?.months ?? 0),
});
/** Earlier answers, and those of this episode that the saga wants to keep. */
function remembered({ id, answers, book }: SagaBook): string[] {
  const { remembers } = sagaCalled(id);
  return [...new Set([...answers, ...book.answers.filter((one) => remembers.includes(one.split('/')[0]))])];
}

/** The same people as in the bar: in homes, in great houses, and in tents after a fire. */
export const isPeopled = (t: Town) => countPeople(t) > 0;

// ---------- the door to the next episode ----------
/** The episode that comes next, by what was answered. Undefined after the last one, or while this one goes on. */
export function nextEpisode(t: Town): Episode | undefined {
  const saga = sagaOf(t);
  const now = episodeOf(t);
  if (!saga || !now || saga.book.state === 'open') return undefined;
  const answers = remembered(saga);
  const ways = episodesAfter(sagaCalled(saga.id), now);
  // Who lost by debt may never have read the letter that parts the roads. Then the first one is open.
  return (
    ways.find(({ episode }) => (episode.when?.chosen ?? []).every((one) => answers.includes(one))) ??
    ways.find(
      ({ episode }) => !answers.some((one) => one.split('/')[0] === episode.when?.chosen?.[0]?.split('/')[0]),
    )
  );
}
export interface Gate {
  isOpen: boolean;
  /** What is missing, in words: for the door, and then for the wall. */
  says: string[];
  coins: number;
  /** The count comes a year later. */
  year: boolean;
}
/** Can this town play that episode? It may be poor and narrow. Only what the episode really needs keeps the door shut: somebody who lives
 * here, and ground for its great work. Nothing in the town changes. */
export function lookAtGate(t: Town, { episode, start }: Episode): Gate {
  const { debt } = sagaCalled(episode.saga);
  const closed = (why: string): Gate => ({ isOpen: false, says: [why], coins: 0, year: false });
  const homes = t.state.blds.filter((b) => b.kind === 'plot' && b.live);
  if (t.state.freePlay?.ruined || !isPeopled(t)) return closed(SAGA_WORDS.ruined);
  for (const tool of episode.roomFor) {
    const kind = tool as Kind;
    if (!t.state.blds.some((b) => b.kind === kind) && !hasRoomFor(t, kind))
      return closed(SAGA_WORDS.noPlace(buildingCalled(kind)));
  }
  const waits = episode.town === 'new' ? standsLater(episode) : undefined;
  if (waits && !t.state.blds.some((b) => b.kind === waits) && standPlace(t, waits) === undefined)
    return closed(SAGA_WORDS.noMole);
  const coins = Math.max(0, start.coins - Math.floor(t.state.money));
  const year = countPeople(t) < (episode.atLeast.people ?? 0);
  const isJoinedToGate = homes.some((home) => isJoined(t, [t.map.gate], doorsOf(t, home)));
  return {
    isOpen: true,
    coins,
    year,
    says: [
      ...(coins
        ? [
            debt && t.state.money < 0
              ? debt.replace('{coins}', `${start.coins}`)
              : SAGA_WORDS.coins(start.coins),
          ]
        : []),
      ...(year ? [SAGA_WORDS.year] : []),
      ...(isJoinedToGate ? [] : [SAGA_WORDS.noRoad]),
      ...lacks(t, episode).map(({ name, stands }) =>
        (stands ? SAGA_WORDS.unfinished : SAGA_WORDS.lost)(name),
      ),
    ],
  };
}
/** Is there ground for it? People, coins, water, a street and the favour of a god can all come later, so a copy of the town has plenty
 * of them. */
const hasRoomFor = (t: Town, kind: Kind) => roomFor(t, kind).next().value !== undefined;
/** The same places, one after the other. */
function* roomFor(t: Town, kind: Kind): Generator<number> {
  const copy = new Town(t.map, structuredClone(t.state));
  const { state } = copy;
  state.money = TO_BUILD;
  // A tool that the next episode opens is no reason to say no.
  delete state.freePlay!.saga;
  state.freePlay!.rank = RANKS.length;
  const home = state.blds.find((b) => b.kind === 'plot' && b.live);
  if (home) home.floors = MANY_FLOORS;
  const canCome: (string | undefined)[] = [undefined, 'street', 'dry', 'tower', 'water', 'godWants'];
  for (let y = 0; y < t.map.size; y++)
    for (let x = 0; x < t.map.size; x++)
      if (canCome.includes(placeProblem(copy, kind, x, y))) yield tileAt(t, x, y);
}
const MANY_FLOORS = 1000;
/** Buildings that the episode counts on and that do not stand there, or not as far. */
const lacks = (t: Town, { atLeast }: Episode['episode']) =>
  Object.entries(atLeast).flatMap(([measure, wanted]) => {
    const [what, kind] = measure.split(':') as [string, Kind];
    if ((what !== 'stages' && what !== 'built') || countNow(t, `${what}:${kind}`) >= wanted!) return [];
    const stands = t.state.blds.find((b) => b.kind === kind);
    return [{ kind, name: buildingCalled(kind), ...(stands && { stands }) }];
  });

/** Ticks until the first of March in which the next episode may begin. 0 if that is this morning. */
function ticksToSpring(t: Town) {
  const { month } = today(t);
  const isMorning = t.state.tick % MONTH === 0;
  const months = (FIRST - month + YEAR) % YEAR;
  return isMorning ? months * MONTH : (months || YEAR) * MONTH - (t.state.tick % MONTH);
}
/** Is it a first of March on which the next episode may begin? Then the town waits for the player. Else he could play past it, and the
 * years on the wall would have to run back. */
export function waitsForStory(t: Town): boolean {
  const saga = sagaOf(t);
  if (!saga || saga.book.state === 'open' || saga.between || t.state.tick % MONTH) return false;
  const next = nextEpisode(t);
  if (!next) return false;
  const { month, shown } = today(t);
  return month === FIRST && shown >= next.start.year;
}
/** The rest of the winter passes without the player. Nothing burns, nobody asks, and nobody goes hungry or into debt. */
function passWinter(t: Town) {
  const saga = sagaOf(t)!;
  const coins = Math.max(0, t.state.money);
  saga.between = true;
  for (let left = ticksToSpring(t); left > 0; left--) {
    if (t.state.tick % MONTH === 0 || foodMonths(t) < 1) {
      const short = Math.ceil(((2 - foodMonths(t)) * countFloors(t)) / LOAD);
      // What finds no room is no help, and nobody leaves it at the gate.
      if (short > 0) bringGoods(t, 'grain', Math.min(short, roomInStores(t, 'grain')));
    }
    t.state.freePlay!.card = -1;
    t.step();
  }
  delete saga.between;
  helpTo(t, coins);
}
/** Coins that nobody earned: no goal counts them as left over. */
function helpTo(t: Town, coins: number) {
  const more = coins - t.state.money;
  if (more <= 0) return;
  t.state.money += more;
  note(t, 'rewards', more);
}

/** The first March after this day, as the wall counts the years. */
function springAfter(t: Town) {
  const { month, shown } = today(t);
  return month > FIRST || (month === FIRST && t.state.tick % MONTH) ? shown + 1 : shown;
}
/** Goes on into the next episode. In the same town it gives that town back, and on new ground another one. Undefined if it cannot.
 * After a loss the player must say that he goes on with what happened. "parted" is a new word for two towns that part: see SagaBook. */
export function goOn(t: Town, { withScar = false, parted = '' } = {}): Town | undefined {
  const saga = sagaOf(t);
  const next = nextEpisode(t);
  if (!saga || !next || (saga.book.state === 'lost' && !withScar)) return undefined;
  if (next.episode.town === 'new') {
    if (!lookAtGate(t, next).isOpen) return undefined;
    const { town } = buildEpisode(next, saga, springAfter(t));
    // Nobody may have answered which road it is. Then the game took one, and from now on that is the answer.
    const { answers } = town.state.freePlay!.saga!;
    for (const one of next.episode.when?.chosen ?? []) if (!answers.includes(one)) answers.push(one);
    town.state.freePlay!.saga!.scar = scarAfter(saga);
    if (!town.state.freePlay!.saga!.scar) delete town.state.freePlay!.saga!.scar;
    // Both towns carry the same word from this day on.
    saga.parted = parted || `${saga.book.id}-${t.state.tick}`;
    town.state.freePlay!.saga!.parted = saga.parted;
    return town;
  }
  // From another town one comes home: see comeHome() and readyTown().
  const home = isInOtherTown(t) ? undefined : enterHome(t, next, saga, springAfter(t));
  if (home) tellReturns(home, next);
  return home;
}
/** Is this a town that the player leaves again? */
export function isInOtherTown({ state }: Pick<Town, 'state'>): boolean {
  const { book } = state.freePlay?.saga ?? {};
  const def = book && scenarioOf(book.id);
  return !!def && isEpisode(def) && def.episode.town === 'new' && def.episode.number > 1;
}
/** The way home. The home town goes on where it stood, and the book of the other town lies in it now. Undefined if the two do not belong
 * together, or if its gate says no. */
export function comeHome(home: Town, away: Town): Town | undefined {
  const next = nextEpisode(away);
  if (next?.episode.town !== 'home' || !isHomeOf(home, away)) return undefined;
  const t = enterHome(home, next, sagaOf(away)!, springAfter(away));
  if (!t) return undefined;
  bringHome(t, away, next);
  tellReturns(t, next);
  return t;
}
/** The town as the sign writer tells it: for who lost his own, or whose own has no room for this story. */
export function readyTown(t: Town): Town | undefined {
  const next = nextEpisode(t);
  if (!next?.episode.ready) return undefined;
  const saga = sagaOf(t)!;
  const { town } = buildEpisode(next, saga, springAfter(t));
  const scar = scarAfter(saga);
  if (scar) town.state.freePlay!.saga!.scar = scar;
  if (isInOtherTown(t)) bringHome(town, t, next);
  else if (t.state.freePlay!.others) town.state.freePlay!.others = structuredClone(t.state.freePlay!.others);
  tellReturns(town, next);
  return town;
}
const scarAfter = ({ book, scar }: SagaBook) => (book.state === 'lost' ? book.id : scar);
/** What they send from this town becomes the first stage of this work at home. */
const standsLater = ({ saga, number }: Episode['episode']) =>
  sagaCalled(saga).episodes.find(({ episode }) => episode.number === number + 1)?.episode.stands;
/** The place of a great work that is begun with what comes by river: the one nearest to the port, or else to the boats or the homes, to which a street
 * can lead. */
function standPlace(t: Town, kind: Kind): number | undefined {
  const find = (...kinds: Kind[]) => t.state.blds.find((b) => kinds.includes(b.kind));
  const beside = find('port') ?? find('landing', 'quay') ?? find('family')!;
  const far = (tile: number) => {
    const [x, y] = xyOf(t, tile);
    return Math.hypot(x - beside.x, y - beside.y);
  };
  const { size } = BUILDINGS[kind];
  return [...roomFor(t, kind)]
    .sort((a, b) => far(a) - far(b) || a - b)
    .find((tile) => gapTo(t, new Set(tilesIn(t, ...xyOf(t, tile), size))));
}
/** False if there is no place. Then nothing of it may be taken away. */
function standFor(t: Town, kind: Kind, share: number): boolean {
  const spot = standPlace(t, kind);
  if (spot === undefined) return false;
  const b = Object.assign(newBuilding(t.state.next++, kind, ...xyOf(t, spot)), { site: 0 });
  t.state.blds.push(b);
  beginWith(t, b, share);
  t.rebuild();
  return true;
}
/** What was sent lies in the stores, or in the work that waited for it. The other town is one line in the book. */
function bringHome(t: Town, away: Town, { episode }: Episode) {
  const { book } = sagaOf(away)!;
  const sent = { ...book.sentHome };
  if (episode.stands) {
    const wanted = scenarioOf(book.id).goals.flatMap(({ measure, of }) =>
      measure.startsWith('home:') ? [{ good: measure.slice('home:'.length) as Good, of }] : [],
    );
    const share = Math.min(...wanted.map(({ good, of }) => (sent[good] ?? 0) / LOAD / of));
    if (standFor(t, episode.stands, share)) for (const { good } of wanted) delete sent[good];
  }
  unloadAtHome(t, sent);
  const then = episodeOf(away)!.episode.afterwards;
  if (!then) return;
  const line = then.sends.find(({ when }) => (when.chosen ?? []).every((one) => book.answers.includes(one)));
  const sends = Object.fromEntries(
    Object.entries(line?.goods ?? {}).map(([good, loads]) => [good, loads * LOAD]),
  );
  const { freePlay } = t.state;
  // It came today with the player. The next boat is there in a year.
  freePlay!.others = [
    ...(freePlay!.others ?? []),
    { name: then.name, map: away.map.key, sends, came: t.month() },
  ];
}
function enterHome(t: Town, next: Episode, from: SagaBook, spring: number): Town | undefined {
  const promised = lookAtGate(t, next);
  if (!promised.isOpen) return undefined;
  // What was promised at the gate comes first, so that the winter begins with it. Then he looks again.
  if (promised.coins) helpTo(t, next.start.coins);
  passWinter(t);
  const now = lookAtGate(t, next);
  if (!now.isOpen) return undefined;
  const gate = {
    ...now,
    year: now.year || promised.year,
    says: [...new Set([...promised.says, ...now.says])],
  };
  const { state } = t;
  const book = state.freePlay!;
  if (now.coins) helpTo(t, next.start.coins);
  const began = t.month();
  // After a year that was needed twice the next episode begins late. The years never run back, in neither of the two towns.
  const here = dateAt(t, began).year;
  const year = Math.max(next.start.year, spring, here);
  const late = year - next.start.year;
  const before = book.years?.at(-1)?.add ?? 0;
  if (year > here) book.years = [...(book.years ?? []), { from: began, add: before + year - here }];
  const scar = scarAfter(from);
  book.saga = {
    id: from.id,
    began,
    book: newBook(next),
    hidden: hiddenAfter(sagaOf(t)!.hidden, next.episode),
    answers: remembered(from),
    done: [...from.done, endOf(from)],
    ...(scar && { scar }),
    ...(late && { late }),
  };
  if (gate.year) book.saga.book.ends += YEAR;
  book.card = 0;
  beginCounts(t);
  for (const [i, say] of gate.says.entries()) addNotice(t, book, 'important', `gate-${next.id}-${i}`, say);
  t.clearUndo();
  t.rebuild();
  return t;
}
/** Three changes, each with its place. What was answered decides which, and a bench really stands there. */
function tellReturns(t: Town, next: Episode) {
  const book = t.state.freePlay!;
  const lines = next.episode.returns.filter(({ when }) => !when || isTrueNow(t, when));
  for (const [i, { at, say, puts }] of lines.entries()) {
    const spot = puts && putBeside(t, at, puts);
    // Where nothing fits nobody speaks of it.
    if (puts && spot === undefined) continue;
    addNotice(t, book, 'important', `return-${next.id}-${i}`, say, spot ?? placeCalled(t, at));
  }
}
/** A bench beside this building, where one can stand. It is a gift, so it takes no coins and no wood. */
function putBeside(t: Town, at: string, kind: PieceKind): number | undefined {
  const b = t.state.blds.find((one) => one.kind === at);
  if (!b) return undefined;
  const around = new Set(tilesOf(t, b).flatMap((tile) => neighbours(t, tile)));
  const spot = [...around].find(
    (tile) => typeof checkDesign(t, { pieces: [{ kind, tile }], roads: [] }) !== 'string',
  );
  if (spot === undefined) return undefined;
  const piece = { id: t.state.next++, kind, tile: spot };
  const book = t.state.freePlay!;
  book.pieces = [...(book.pieces ?? []), piece];
  updatePieces(t, [piece], [], false);
  return spot;
}
/** Where "Show me" leads: the oldest building of this kind, or a place of the map. */
function placeCalled(t: Town, at: string): number | undefined {
  const b = t.state.blds.find(({ kind }) => kind === at);
  return b ? tileAt(t, b.x, b.y) : t.map.places[at as keyof typeof t.map.places];
}
/** While its first cards are open: the work that was begun for him. He sees it before anybody speaks of it. */
export function firstSight(t: Town): number | undefined {
  const kind = (t.state.freePlay?.card ?? -1) >= 0 ? episodeOf(t)?.episode.stands : undefined;
  return kind && placeCalled(t, kind);
}
/** After the last page the town may go on as a free town. It keeps its years. */
export function keepTown(t: Town): boolean {
  const saga = sagaOf(t);
  if (!saga || saga.book.state === 'open') return false;
  const book = t.state.freePlay!;
  // The debt belongs to the story. Else this town would close on its first day.
  helpTo(t, 0);
  delete book.saga;
  // "I give us a year more" is no promise to a free town.
  book.queue = book.queue.filter(({ key }) => !/^(gate|return|count)-/.test(key));
  t.revision++;
  return true;
}

/** One sentence for who goes on after a loss. */
export const scarSays = (t: Town) => (sagaOf(t)?.book.state === 'lost' ? scarText(t) : '');

/** Too deep in debt, but people live here. That ends the episode and not the town: the next one begins with the promised coins. Until then it
 * only owes. Behind the last episode it is a town as every other one. */
export function debtOfSaga(t: Town) {
  const saga = sagaOf(t)!;
  if (!isPeopled(t)) return;
  // Tents and no coins for a plot are no debt. The town only waits.
  if (saga.book.state === 'open') {
    if (t.state.money < RUIN) closeForDebt(t);
  } else if (!nextEpisode(t)) return;
  t.state.freePlay!.ruined = false;
  t.news = t.news.filter(({ key }) => key !== 'ruin');
}

// ---------- the guide ----------
/** First what this town lacks for the episode, and then the lines of the file. */
export function sagaGuide(t: Town): GuideStep | null {
  const now = episodeOf(t);
  if (!now) return null;
  if (waitsForStory(t))
    return { id: 'saga-waits', say: SAGA_WORDS.waits, task: SAGA_WORDS.waitsFor, done: false };
  if (sagaOf(t)!.book.state !== 'open') return null;
  const [lack] = now.episode.town === 'home' ? lacks(t, now.episode) : [];
  if (!lack) return scenarioGuide(t);
  const { kind, name, stands } = lack;
  const id = `lack-${kind}`;
  // There is room for one port only, so who has a pier goes on with it.
  if (stands)
    return {
      ...{ id, say: SAGA_WORDS.unfinished(name), done: false },
      task: stands.work?.running ? SAGA_WORDS.grows(name, waiting(t, stands)) : SAGA_WORDS.goOn(name),
      place: tileAt(t, stands.x, stands.y),
    };
  // A temple that waits for a quay is the better reason.
  const task = wantsQuay(t) ? `${SAGA_WORDS.quayFirst} ${SAGA_WORDS.place(name)}` : SAGA_WORDS.build(name);
  return { id, say: SAGA_WORDS.lost(name), task, tool: kind, done: false };
}

// ---------- from a save ----------
const isStock = (goods: unknown) =>
  !!goods &&
  typeof goods === 'object' &&
  !Array.isArray(goods) &&
  Object.entries(goods).every(
    ([good, units]) => Object.hasOwn(GOOD_NAMES, good) && Number.isFinite(units) && units >= 0,
  );
/** What is broken costs itself, and never the town. Without a book that can be read the town goes on as a free town. */
export function settleSaga(state: State) {
  const { freePlay } = state ?? {};
  if (!freePlay || typeof freePlay !== 'object') return;
  const last = Math.floor(state.tick / MONTH);
  const isMonth = (n: unknown): n is number => Number.isInteger(n) && Number(n) >= 0 && Number(n) <= last;
  const { years, saga } = freePlay;
  if (freePlay.wasSaga !== undefined && freePlay.wasSaga !== true) delete freePlay.wasSaga;
  if (freePlay.atGate !== undefined && !isStock(freePlay.atGate)) delete freePlay.atGate;
  if (freePlay.others !== undefined) {
    const towns = Array.isArray(freePlay.others)
      ? freePlay.others.filter((one) => isOtherTown(one, last))
      : [];
    if (!towns.length) delete freePlay.others;
    else if (towns.length < freePlay.others.length) freePlay.others = towns;
  }
  if (
    freePlay.boats !== undefined &&
    !(Number.isInteger(freePlay.boats) && freePlay.boats > 0 && freePlay.boats < 10)
  )
    delete freePlay.boats;
  if (years !== undefined) {
    const isYear = (one: { from: number; add: number }) =>
      isMonth(one?.from) && Number.isInteger(one.add) && Math.abs(one.add) < 1000;
    if (!Array.isArray(years) || !years.every(isYear)) {
      const good = Array.isArray(years) ? years.filter(isYear) : [];
      if (good.length) freePlay.years = good;
      else delete freePlay.years;
    }
  }
  if (saga === undefined) return;
  const def = hasSaga(saga?.id) ? sagaCalled(saga.id) : undefined;
  const now = def?.episodes.find(({ id }) => id === saga.book?.id);
  // A town of the lake cannot play a story of the coast.
  const land = now?.episode.town === 'new' ? now.map : def?.home.map;
  if (
    !def ||
    !now ||
    state.map !== land ||
    freePlay.scenario ||
    state.mode !== 'freePlay' ||
    !isMonth(saga.began)
  ) {
    delete freePlay.saga;
    freePlay.wasSaga = true;
    // The cards were those of the episode. A free town goes on without one.
    freePlay.card = -1;
    return;
  }
  // No episode has a war yet: see mayChooseWar().
  delete freePlay.war;
  // Before this version a debt closed the town for ever, also with people in it. Without that word the next look ends only the episode:
  // see debtOfSaga().
  const number = now.episode.number;
  const leadsOn =
    saga.book.state === 'open' || def.episodes.some(({ episode }) => episode.number === number + 1);
  if (
    freePlay.ruined &&
    leadsOn &&
    Array.isArray(state.blds) &&
    state.blds.some((b) => b?.kind === 'plot' && b.live)
  )
    freePlay.ruined = false;
  const isText = (one: unknown) => typeof one === 'string';
  const isDone = (one: SagaBook['done'][number]) =>
    def.episodes.some(({ id }) => id === one?.episode) &&
    ['won', 'lost'].includes(one.state) &&
    // It may have been in another town, which lived longer than this one.
    Number.isInteger(one.month) &&
    one.month >= 0 &&
    (one.late === undefined || (Number.isInteger(one.late) && one.late > 0 && one.late < 100));
  const keep = <T>(list: T[], isGood: (one: T) => boolean) =>
    Array.isArray(list) && list.every(isGood) ? list : (Array.isArray(list) ? list : []).filter(isGood);
  if (!isWhole(saga.book)) saga.book = mended(newBook(now), saga.book);
  saga.hidden = keep(saga.hidden, (one) => PARTS.includes(one));
  saga.answers = keep(saga.answers, isText);
  saga.done = keep(saga.done, isDone);
  if (saga.between !== undefined) delete saga.between;
  if (saga.mark !== undefined && !(isText(saga.mark) && saga.mark.length < 40)) delete saga.mark;
  if (saga.parted !== undefined && !(isText(saga.parted) && saga.parted.length < 40)) delete saga.parted;
  if (saga.asked !== undefined && !isMonth(saga.asked)) delete saga.asked;
  if (saga.late !== undefined && !(Number.isInteger(saga.late) && saga.late > 0 && saga.late < 100))
    delete saga.late;
  if (saga.scar !== undefined && !def.episodes.some(({ id }) => id === saga.scar)) delete saga.scar;
  if (saga.left !== undefined && !isStock(saga.left)) delete saga.left;
  if (saga.went !== undefined && !(Number.isInteger(saga.went) && saga.went > 0 && saga.went < 1000))
    delete saga.went;
  const cards = scenarioOf(now.id).cards.length;
  if (!Number.isInteger(freePlay.card) || freePlay.card >= cards) freePlay.card = -1;
}
/** The question itself can fail where a list stands in the place of a block. */
function isWhole(book: ScenarioBook) {
  try {
    return isBookWhole(book);
  } catch {
    return false;
  }
}
/** Each line of the book that is right goes into a new one. */
function mended(book: ScenarioBook, old: ScenarioBook): ScenarioBook {
  let now = book;
  const tries: Partial<ScenarioBook>[] = [
    { state: old.state, result: old.result },
    ...Object.keys(old).map((key) => ({ [key]: old[key as keyof ScenarioBook] })),
  ];
  for (const change of tries) {
    const other = { ...now, ...change };
    if (isWhole(other)) now = other;
  }
  return now;
}
