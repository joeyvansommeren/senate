import { BUILDINGS } from '../data/buildings';
import { CUPS, FIRST_AUGUST, POET, type PoetVisit, ROOM } from '../data/episodes/five';
import { QUIET_MONTHS, RETURN, RIVER_GATES, SPRING_VISIT } from '../data/episodes/four';
import { mapOf } from '../data/maps';
import { scenarioOf } from '../data/scenarios';
import { STORY_EVERY } from '../data/story';
import { THEATRE } from '../data/theatre';
import { MONTH } from '../data/year';
import { neighbours, tilesIn } from './ground';
import type { Town } from './town';
import type { ScenarioBook, State } from './types';

/** The street book already carries the river's answer. Do not fetch a different play of The mark. */
export function poetBook(previous?: Town): PoetVisit {
  const visit: PoetVisit = { sold: 0 };
  const book = previous?.state.freePlay?.scenario;
  if (!previous || book?.id !== RETURN || book.state !== 'won' || !book.result) return visit;
  const { result, told, answers, river } = book;
  const def = scenarioOf(RETURN);
  if (
    !Number.isSafeInteger(result.months) ||
    result.months < SPRING_VISIT + QUIET_MONTHS ||
    result.months > previous.month() ||
    result.months > book.ends ||
    !def.goals.every((g) => !g.main || result[g.measure] >= g.of)
  )
    return visit;
  if (river && RIVER_GATES.includes(river.gate)) visit.gate = river.gate;
  const date = def.moments.find((m) => m.id === 'cups')!.when.from!;
  if (!Number.isSafeInteger(told.cups) || told.cups < date || told.cups > result.months) return visit;
  const replies = answers.filter((a) => a.startsWith('cups/'));
  const cup = CUPS.find((id) => replies[0] === `cups/${id}`);
  if (cup && replies.length === 1) visit.cups = cup;
  return visit;
}

// A finished walk is history. The house or the road may have gone since then.
function validWalk(w: NonNullable<PoetVisit['walk']>, { tick, roads, map }: State) {
  if (
    !w ||
    !Number.isSafeInteger(w.began) ||
    w.began < FIRST_AUGUST * MONTH ||
    w.began > tick ||
    w.began % MONTH
  )
    return false;
  const { way, carts } = w;
  if (!Array.isArray(way) || way.length < 2 || way.length > roads.length) return false;
  if (!Number.isSafeInteger(carts) || carts < 0 || carts >= way.length) return false;
  if (![w.empty, w.smoke, w.water, w.loud].every((v) => typeof v === 'boolean')) return false;
  const town = { map: mapOf(map) };
  if (way[0] !== town.map.gate || new Set(way).size !== way.length) return false;
  const room = tilesIn(town, ROOM.x, ROOM.y, BUILDINGS.plot.size);
  for (const [i, tile] of way.entries()) {
    if (!Number.isSafeInteger(tile) || tile < 0 || tile >= roads.length || room.includes(tile)) return false;
    if (i && !neighbours(town, tile).includes(way[i - 1])) return false;
  }
  return neighbours(town, way.at(-1)!).some((tile) => room.includes(tile));
}

/** Never reject the rest of a town for an old visitor. A broken walk can be tried again. */
export function checkPoetBook(book: ScenarioBook, state: State) {
  if (book.id !== POET) {
    delete book.poet;
    return;
  }
  const { tick } = state;
  // These letters occur once. An answer survives even if its date was lost in the copy.
  for (const { id, from, when, choices } of scenarioOf(POET).moments) {
    if (!from || when.from === undefined) continue;
    if (choices.some((choice) => book.answers.includes(`${id}/${choice.id}`))) book.told[id] ??= when.from;
    if (book.letter === id && (book.state !== 'open' || id in book.told || tick < when.from * MONTH))
      book.letter = null;
  }
  if (!book.poet || typeof book.poet !== 'object' || Array.isArray(book.poet)) book.poet = poetBook();
  const p = book.poet;
  if (!Number.isFinite(p.sold) || p.sold < 0) p.sold = 0;
  if (p.gate !== undefined && !RIVER_GATES.includes(p.gate)) delete p.gate;
  if (p.cups !== undefined && !CUPS.includes(p.cups)) delete p.cups;
  if (p.walk !== undefined && !validWalk(p.walk, state)) delete p.walk;
  if (
    p.arrived !== undefined &&
    (!p.walk ||
      p.walk.smoke ||
      p.walk.empty ||
      p.walk.loud ||
      !p.walk.water ||
      p.arrived !== p.walk.began + (p.walk.way.length - 1) * STORY_EVERY ||
      p.arrived > tick)
  )
    delete p.arrived;
  const r = p.reading;
  if (
    r !== undefined &&
    (!r ||
      p.arrived === undefined ||
      !Number.isSafeInteger(r.theatre) ||
      !Number.isSafeInteger(r.listeners) ||
      r.listeners < 0 ||
      r.listeners > Math.max(...THEATRE.floors))
  )
    delete p.reading;
}
