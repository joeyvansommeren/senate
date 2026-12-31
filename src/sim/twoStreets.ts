// At one ordinary sitting, two streets ask for the same square. Nothing about the street is
// assumed to stay true between the notice, the vote and the visit a year later.
import { WORDS } from '../data/beauty';
import { COUNCIL } from '../data/council';
import { BEST_QUALITY, HANDSOME, PEOPLE_PER_FLOOR } from '../data/homes';
import { STREETS } from '../data/text/twoStreets';
import { beautyOf, beautyWord } from './beauty';
import { pieceAt } from './beautyLayout';
import { proposeSquare } from './beautyPlans';
import { freeSquares, isFreeSquare } from './councilWorks';
import { tilesIn, xyOf } from './ground';
import { missingNeeds, nameFamily } from './homes';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Council, CouncilAsk, Need, WaitingStreet } from './types';

export interface Street extends Omit<WaitingStreet, 'family'> {
  family?: number;
  people: number;
  pleasant: number;
  fine: number;
  ready: number;
  oneMore: number;
  lastNeed?: Need;
  otherNeed?: Need;
}

export function streetAt(t: Town, place: number, paid = false): Street | undefined {
  const side = COUNCIL.squareSide;
  if (!isFreeSquare(t, ...xyOf(t, place), side)) return;
  const plan = proposeSquare(t, place, place + (side - 1) * (t.map.size + 1), 'shaded');
  // Once the mayor has built one by hand, the town need not be able to pay for a second.
  if (!paid && (plan.problem || t.state.money - plan.cost.coins < COUNCIL.keeps)) return;
  if (plan.dry || plan.untended || plan.pieces.length !== side * side) return;
  const better = plan.changes.filter((c) => WORDS.indexOf(c.to) > WORDS.indexOf(c.from));
  if (better.length < COUNCIL.homes.beauty) return;
  const homes = better.map((c) => t.bld(c.id)!);
  const pleasant = better.filter((c) => c.from === 'Plain').length;
  const fine = better.filter((c) => c.from === 'Pleasant').length;
  if (!pleasant && !fine) return;
  // Fine to Splendid improves the view but meets no housing need.
  const steps = better.flatMap(({ id, from }) => {
    if (from === 'Fine') return [];
    const home = t.bld(id)!;
    const needs = missingNeeds(t, home, from === 'Plain' ? BEST_QUALITY : HANDSOME);
    return [{ home, other: needs.filter((n) => n !== 'pleasant' && n !== 'fine') }];
  });
  const closest = steps.reduce((a, b) => (a.other.length <= b.other.length ? a : b));
  const witness = steps.find((s) => s.home.family !== undefined) ?? closest;
  const oneMore = steps.filter((s) => s.other.length === 1).map((s) => s.other[0]);
  return {
    place,
    home: witness.home.id,
    quality: witness.home.q,
    family: witness.home.family,
    people: homes.reduce((n, h) => n + h.floors * PEOPLE_PER_FLOOR, 0),
    month: t.month(),
    doors: better.map(({ id, from }) => ({ id, from })),
    otherNeed: witness.other[0],
    pleasant,
    fine,
    ready: steps.filter((s) => !s.other.length).length,
    oneMore: oneMore.length,
    lastNeed: oneMore.every((need) => need === oneMore[0]) ? oneMore[0] : undefined,
  };
}

/** More neighbours on one side, more homes with a particular need on the other. */
function isChoice(large: Street, small: Street) {
  if (large.doors.length <= small.doors.length || large.people <= small.people) return false;
  if (large.doors.some(({ id }) => small.doors.some((d) => d.id === id))) return false;
  return (
    small.pleasant > large.pleasant ||
    small.fine > large.fine ||
    small.ready > large.ready ||
    small.ready + small.oneMore > large.ready + large.oneMore
  );
}

/** Recheck both neighbourhoods together. A new home may now be in view of both squares. */
export function streetsNow(t: Town, council: Council) {
  const [a, b] = council.asks.map((ask) => streetAt(t, ask.place));
  if (a?.family === undefined || b?.family === undefined || a.family === b.family || !isChoice(a, b)) return;
  return [a, b];
}

export function streetPair(t: Town) {
  const sites = freeSquares(t, COUNCIL.squareSide).flatMap((place) => streetAt(t, place) ?? []);
  // Hear the most neighbours across both streets. Four full houses can shelter more than six new ones.
  sites.sort((a, b) => b.people - a.people || b.doors.length - a.doors.length);
  let best: [Street, Street] | undefined;
  for (const large of sites) {
    for (const small of sites) {
      if (!isChoice(large, small)) continue;
      if (!best || large.people + small.people > best[0].people + best[1].people) best = [large, small];
    }
  }
  return best;
}

export function askStreets(t: Town, council: Council): CouncilAsk[] | undefined {
  const note = t.state.freePlay?.twoStreets;
  if (!note || note.offered !== undefined || council.met < 0) return;
  const pair = streetPair(t);
  if (!pair) return;
  for (const street of pair) {
    const home = t.bld(street.home)!;
    nameFamily(t, home);
    if (home.family === undefined) return;
  }
  note.offered = t.month();
  const asks = pair.map(({ place }, i): CouncilAsk => {
    const member = i ? 'avillius' : 'herennia';
    const nth = council.stones.filter((s) => s.member === member && s.work === 'square').length;
    return {
      member,
      work: 'square',
      place,
      to: place + (COUNCIL.squareSide - 1) * (t.map.size + 1),
      form: 'shaded',
      nth,
    };
  });
  return asks;
}

/** One meeting only. The same members can ask for ordinary work again before our visit. */
export function isStreetVote(t: Town, council: Council) {
  const offered = t.state.freePlay?.twoStreets?.offered;
  return (
    offered !== undefined &&
    council.asked?.at(-1)?.month === offered &&
    council.asks.length === 2 &&
    council.asks.every(
      (a) =>
        a.work === 'square' &&
        a.form === 'shaded' &&
        a.to === a.place + (COUNCIL.squareSide - 1) * (t.map.size + 1),
    )
  );
}

export function waitingStreet(street?: Street): WaitingStreet | undefined {
  if (!street || street.family === undefined) return;
  const { month, place, home, family, quality, doors } = street;
  return { month, place, home, family, quality, doors };
}

// In an ordinary meeting a square anywhere can answer. Here the place tells us who got it.
export function builtByHand(t: Town, council: Council) {
  for (const [chosen, ask] of council.asks.entries()) {
    const tiles = tilesIn(t, ...xyOf(t, ask.place), COUNCIL.squareSide);
    const pieces = tiles.map((tile) => pieceAt(t, tile));
    if (!pieces.every((p) => p && p.id >= council.from && (p.kind === 'plane' || p.kind === 'bench')))
      continue;
    if (!pieces.some((p) => p!.kind === 'bench') || !pieces.some((p) => p!.kind === 'plane')) continue;
    const waiting = waitingStreet(streetAt(t, council.asks[1 - chosen].place, true));
    if (!waiting) continue;
    t.state.freePlay!.twoStreets!.waiting = waiting;
    return { chosen, ids: pieces.map((p) => p!.id) };
  }
}

export function visitStreet(t: Town) {
  const free = t.state.freePlay!;
  const note = free.twoStreets;
  const waited = note?.waiting;
  if (!waited || t.month() < waited.month + COUNCIL.returnAfter) return;
  const { home, family, doors, place } = waited;
  let current: number | undefined;
  let occupied = 0,
    better = 0;
  for (const { id, from } of doors) {
    const b = t.bld(id);
    if (b?.kind !== 'plot' || !b.live) continue;
    if (b.id === home && b.family === family) current = b.q;
    occupied++;
    if (WORDS.indexOf(beautyWord(beautyOf(t, b))) > WORDS.indexOf(from)) better++;
  }
  addNotice(
    t,
    free,
    // A neighbour writes. Nothing is wrong, so it does not stand in red.
    'deed',
    'street-return',
    STREETS.visit(family, waited.quality, current, doors.length, occupied, better),
    place,
  );
  delete note.waiting;
}
