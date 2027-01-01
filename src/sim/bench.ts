// The extra plate. The family supplies the wood. Their offer stays in the annals, even if the player follows someone else.

import { BENCH_RETURN } from '../data/annals';
import { REACH } from '../data/beauty';
import { COUNCIL } from '../data/council';
import { FOOD_WARNING } from '../data/story';
import { PLATE } from '../data/text/plate';
import { ORDERS } from '../data/townOrder';
import { MONTH } from '../data/year';
import { familyInBoth } from './annals';
import { updatePieces } from './beautyBuildings';
import { pieceAt } from './beautyLayout';
import { previewBeauty } from './beautyPlans';
import { foodMonths } from './goods';
import { inside, neighbours, tileAt, tilesOf, xyOf } from './ground';
import { hasPieceLostGround } from './pitLand';
import { addNotice } from './story/wall';
import { theatreOf } from './theatre';
import type { Town } from './town';
import type { Bld, FamilyBench } from './types';

type Place = NonNullable<FamilyBench['placed']>['by'];
export interface BenchSite {
  tile: number;
  by: Place;
  homes: number;
  points: number;
  pleasant: number;
  fine: number;
  splendid: number;
}
const homeOf = (t: Town, family: number) =>
  t.state.blds.find((b) => b.kind === 'plot' && b.family === family && b.live && !b.site);
/** Not in a tent, and not waiting for a new roof. */
export const hasDoor = (t: Town, family: number) => !!homeOf(t, family);
function stillHere(t: Town, family: number) {
  const { ruins, homeless } = t.state.freePlay!;
  return (
    t.state.blds.some((b) => b.kind === 'plot' && b.family === family && b.live) ||
    ruins?.some((r) => r.family === family && r.floors) ||
    homeless?.some((h) => h.family === family)
  );
}

function distance(t: Town, b: Bld, tile: number) {
  const [x, y] = xyOf(t, tile);
  return Math.max(Math.abs(x - b.x), Math.abs(y - b.y));
}

// Start beside the family's door. Try the nearest wells, then a street beside another home.
function sites(t: Town, home: Bld) {
  const seen = new Set<number>();
  const choices: BenchSite[] = [];
  function tryPlace(tile: number, by: Place) {
    if (seen.has(tile)) return;
    seen.add(tile);
    const pieces = [{ kind: 'bench' as const, tile }];
    const { improved: homes, pointsGained: points, changes } = previewBeauty(t, { pieces, roads: [] });
    if (!homes) return;
    const pleasant = changes.filter((c) => c.to === 'Pleasant').length;
    const fine = changes.filter((c) => c.to === 'Fine').length;
    const splendid = changes.filter((c) => c.to === 'Splendid').length;
    choices.push({ tile, by, homes, points, pleasant, fine, splendid });
  }
  const near = new Set<number>();
  for (const tile of tilesOf(t, home)) {
    const [x, y] = xyOf(t, tile);
    for (let i = x - REACH[1]; i <= x + REACH[1]; i++)
      for (let j = y - REACH[1]; j <= y + REACH[1]; j++) if (inside(t, i, j)) near.add(tileAt(t, i, j));
  }
  for (const tile of [...near].sort((a, b) => distance(t, home, a) - distance(t, home, b))) {
    tryPlace(tile, 'door');
    if (choices.length >= 6) break;
  }
  const best = (a: BenchSite, b: BenchSite) =>
    b.fine - a.fine || b.pleasant - a.pleasant || b.splendid - a.splendid || b.homes - a.homes;
  const door = choices.sort(best)[0];
  const others = t.state.blds.filter(
    (b) => !b.site && (b.kind === 'well' || (b.live && b.kind === 'plot' && b !== home)),
  );
  others.sort(
    (a, b) =>
      Number(b.kind === 'well') - Number(a.kind === 'well') ||
      distance(t, home, tileAt(t, a.x, a.y)) - distance(t, home, tileAt(t, b.x, b.y)),
  );
  // A Handsome street can already have all the Beauty another bench would give it.
  // In that case carry both proposals farther afield, starting at the nearest well.
  choices.length = 0;
  seen.clear();
  if (door) seen.add(door.tile);
  const gains = ['homes', 'points', 'pleasant', 'fine', 'splendid'] as const;
  const different = (a: BenchSite, b: BenchSite) => gains.some((gain) => a[gain] !== b[gain]);
  /** One of them is better in every way, so there is nothing to choose. */
  const isPlain = (a: BenchSite, b: BenchSite) =>
    gains.every((gain) => a[gain] >= b[gain]) || gains.every((gain) => a[gain] <= b[gain]);
  for (const b of others) {
    for (const tile of tilesOf(t, b))
      for (const next of neighbours(t, tile)) {
        if (b.kind === 'well') tryPlace(next, 'well');
        else if (neighbours(t, next).some((i) => t.state.roads[i])) tryPlace(next, 'street');
      }
    if (choices.length >= 8 && choices.some((c) => different(door ?? choices[0], c))) break;
  }
  const first = door ?? choices[0];
  if (!first) return [];
  const second = choices
    .filter((c) => different(first, c))
    .sort(
      (a, b) =>
        Number(isPlain(first, a)) - Number(isPlain(first, b)) ||
        Number(a.by === first.by) - Number(b.by === first.by) ||
        b.pleasant - a.pleasant ||
        best(a, b),
    )[0];
  return second ? [first, second] : [];
}

export function benchSites(t: Town): BenchSite[] {
  const gift = t.state.freePlay?.bench;
  if (!gift || gift.ending || gift.placed) return [];
  const home = homeOf(t, gift.family);
  return home ? sites(t, home) : [];
}

/** A street, a new well or just one meal may have changed what the player saw. */
export const siteKey = (s: BenchSite) =>
  [s.tile, s.by, s.homes, s.points, s.pleasant, s.fine, s.splendid].join('/');
export function answerBench(t: Town, key: string) {
  const chosen = benchSites(t).find((site) => siteKey(site) === key);
  if (!chosen) return false;
  const book = t.state.freePlay!;
  const gift = book.bench!;
  const { tile, by } = chosen;
  const piece = { id: t.state.next++, kind: 'bench' as const, tile };
  book.pieces ??= [];
  book.pieces.push(piece);
  gift.placed = { id: piece.id, tile, by, month: t.month() };
  updatePieces(t, [piece], [], false);
  t.revision++;
  t.remember(
    () => {
      book.pieces!.splice(book.pieces!.indexOf(piece), 1);
      // Undo can move the gift until the sign writer has recorded its fate.
      if (!gift.ending) delete gift.placed;
      updatePieces(t, [], [piece], false);
      t.revision++;
      return true;
    },
    // He took it away, and then the men cut the rock there.
    () => hasPieceLostGround(t, piece),
  );
  return true;
}

/** In the month of a show everybody talks about the players. The family asks another month. */
function hasShowThisMonth(t: Town) {
  const { called, last } = theatreOf(t)?.theatre ?? {};
  return [called, last].some((show) => show && Math.floor(show.tick / MONTH) === t.month());
}
/** The council speaks first. Even a request already answered this month keeps the family waiting. */
export function stepBench(t: Town) {
  const book = t.state.freePlay;
  if (!book || book.scenario || t.state.tick % MONTH !== COUNCIL.sitsAt) return;
  const { bench, annals, council, order, favours } = book;
  if (bench) {
    const { placed, family } = bench;
    if (bench.ending || (placed && t.month() < placed.month + BENCH_RETURN)) return;
    if (!stillHere(t, family)) bench.ending = 'left';
    else if (!placed) return;
    else if (pieceAt(t, placed.tile)?.id !== placed.id) bench.ending = 'gone';
    else bench.ending = hasDoor(t, family) ? 'kept' : 'tents';
    addNotice(t, book, 'news', 'plate-return', PLATE.returned(bench));
    t.revision++;
    return;
  }
  if (!annals?.at(-1)?.household) return;
  const family = familyInBoth(annals, t.month());
  if (family === undefined) return;
  if (
    order?.state === 'asked' ||
    order?.due === t.month() + ORDERS.dueIn - ORDERS.asksIn ||
    council?.state === 'asked' ||
    favours?.now?.state === 'asked' ||
    council?.asked?.at(-1)?.month === t.month() ||
    book.fire?.id ||
    hasShowThisMonth(t) ||
    foodMonths(t) <= FOOD_WARNING.first
  )
    return;
  const home = homeOf(t, family);
  if (!home || !sites(t, home).length) return;
  book.bench = { family, offered: t.month() };
  addNotice(t, book, 'news', 'plate-offer', PLATE.news(family));
  t.revision++;
}
