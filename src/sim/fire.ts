// Fire in free play, without dice. Each roof has a heat that follows from the summer, from its neighbours and from who
// comes by. The hottest roof warns for some months before it burns, and a visit of the watch, or water, ends it at every
// step. A watchman looks only at the doors beside his step; everything else waits for the first of the month.

import { BUILDINGS, SITE_TICKS } from '../data/buildings';
import { canBurn, FIRE, shareSide } from '../data/fire';
import { sidesOf } from '../data/footprint';
import { isFountain } from '../data/fountains';
import { PEOPLE_PER_FLOOR } from '../data/homes';
import { LEVELS } from '../data/levels';
import { DRY_MONTHS, WAGE } from '../data/rules';
import { TERRAIN } from '../data/terrain';
import { FIRE_NEWS, FIRE_PANEL, HEAT_WORDS, FIRE_WORDS as words } from '../data/text/fire';
import { MONTH, SCHEDULE } from '../data/year';
import { isCold } from './baths';
import { conditionOf } from './beauty';
import { layout } from './beautyLayout';
import { today } from './calendar';
import { drinks, openWalls } from './fountains';
import { doorsOf, dryPlaces, tileAt, towerReaches, xyOf } from './ground';
import { favourRuns } from './offerings';
import { burnDown, lostInside, rebuildPrice, stepHomeless } from './ruins';
import { spotFor } from './spots';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Bld, FreePlay, Kind, Notice } from './types';
import { waterSupply } from './works';

/** The first two years of a town are safe, and so are two years after an old town learned about fire. */
const safeUntil = (free: FreePlay) => free.fireFrom ?? FIRE.safeMonths;
/** A town from before there was fire: all roofs begin cool, and nothing warns for two years. */
export function fireOldTown(t: Town) {
  const free = t.state.freePlay;
  if (!free || !t.rules.fire || free.fireFrom !== undefined) return;
  free.fireFrom = Math.max(FIRE.safeMonths, t.month() + FIRE.safeMonths);
  for (const b of t.state.blds) delete b.heat;
}

/** Months from the first smell to the flames. After that one month is left. */
export const warningOf = (free: FreePlay) => LEVELS[free.level ?? 'roman'].fireWarning;
/** From December on the rain puts out every fire, so none begins that would last so long. */
const LAST_MONTH = 11;
const isWatched = (t: Town, b: Bld) =>
  b.watched !== undefined && t.month() - b.watched < BUILDINGS.watch.visitMonths!;
export const hasRoof = (b: Bld) => !b.site && canBurn(b.kind) && (b.kind !== 'plot' || b.live);

/** 0 Cool to 3 Very hot. */
export function heatStep(heat = 0) {
  if (heat >= FIRE.limit) return 3;
  if (heat >= FIRE.hot) return 2;
  return heat >= FIRE.warm ? 1 : 0;
}
export const heatWord = (heat: number) => HEAT_WORDS[heatStep(heat)];

/** A jump moves the warning one month forward to give the neighbour a final month.
 * Until that roof also falls, the first warning still dates the loss. */
function warningMonth(free: FreePlay, fire: NonNullable<FreePlay['fire']>) {
  return free.visits && fire.burnt && fire.id !== undefined ? fire.month - 1 : fire.month;
}

/** The month in which the last roof came down, whatever stands there now. */
export function lastBurnt(t: Town): number | undefined {
  const free = t.state.freePlay;
  return free?.fire?.burnt ? warningMonth(free, free.fire) + warningOf(free) + 1 : undefined;
}

export type FireStage = 'smell' | 'smoke' | 'burning';
/** How far the danger of this roof is. Undefined for all roofs but one. */
export function fireStage(t: Town, b: Bld): FireStage | undefined {
  const free = t.state.freePlay;
  if (!t.rules.fire || !free || free.fire?.id !== b.id) return undefined;
  const left = warningOf(free) - (t.month() - free.fire.month);
  return left <= 0 ? 'burning' : left === 1 ? 'smoke' : 'smell';
}
const say = (t: Town, b: Bld, key: string, text: string) =>
  addNotice(t, t.state.freePlay!, 'important', `fire-${key}`, text, tileAt(t, b.x, b.y));

// ---------- what ends the danger ----------
/** "by" is who or what put it out. Without it the danger only stops: nobody lives under this roof any more. */
function cool(t: Town, b: Bld, by?: 'watch' | 'water') {
  b.heat = 0;
  const free = t.state.freePlay!;
  const { fire } = free;
  if (fire?.neighbour === b.id) delete fire.neighbour;
  if (fire?.id !== b.id) return;
  const month = warningMonth(free, fire);
  free.fire = { month, ...(fire.burnt && { burnt: fire.burnt }), ...(by === 'watch' && { saved: true }) };
  if (by) say(t, b, 'out', by === 'watch' ? FIRE_NEWS.out : FIRE_NEWS.outByWater);
}

/** Neighbours came with buckets, see wolf.ts. The smoke is gone, but the beam under the wet tiles is still hot: nobody watches
 * this roof, so it is among the next ones that can smell. */
export function douse(t: Town, b: Bld, text: string) {
  cool(t, b);
  b.heat = FIRE.hot;
  say(t, b, 'out', text);
}

/** Would Vulcan have something to do in the next months: a roof that smells or smokes, or summers in which one could? */
export function offeringCools(t: Town, months: number) {
  const free = t.state.freePlay;
  if (!free || !t.rules.fire) return false;
  const b = t.bld(free.fire?.id);
  return (!!b && fireStage(t, b) !== 'burning') || t.month() + months > safeUntil(free);
}
/** The fish are in the fire, and the roof that smelled of smoke is cool. Flames stay flames. */
export function coolByOffering(t: Town) {
  const b = t.bld(t.state.freePlay!.fire?.id);
  if (b && fireStage(t, b) !== 'burning') cool(t, b);
}

/** A watchman is on this street tile. Only his real walk counts: an empty post or a drawn line protects nobody. */
export function watchAt(t: Town, tile: number) {
  const { size } = t.map;
  const x = tile % size;
  // No list for each step: he takes thousands of them.
  if (x > 0) visit(t, tile, tile - 1);
  if (x + 1 < size) visit(t, tile, tile + 1);
  if (tile >= size) visit(t, tile, tile - size);
  if (tile + size < t.buildingAt.length) visit(t, tile, tile + size);
}
function visit(t: Town, tile: number, beside: number) {
  const b = t.bld(t.buildingAt[beside]);
  if (!b || b.watched === t.month() || !hasRoof(b) || !doorsOf(t, b).includes(tile)) return;
  b.watched = t.month();
  cool(t, b, 'watch');
}

/** Tiles of open ground between a building and a place of so many tiles, corners included. */
const isNear = (b: Bld, x: number, y: number, size = 1) =>
  Math.max(b.x - x - size, x - b.x - sidesOf(b)[0], b.y - y - size, y - b.y - sidesOf(b)[1]) <
  FIRE.waterReach;
/** A pool or a trough in a garden is water too, as long as it is not dry. */
function basinNear(t: Town, b: Bld) {
  for (const p of layout(t).water)
    if (isNear(b, p.tile % t.map.size, Math.floor(p.tile / t.map.size)) && conditionOf(t, p) !== 'dry')
      return true;
  return false;
}
/** By number of the terrain: this is asked for thousands of tiles. */
const IS_WATER: boolean[] = [];
for (const kind of [TERRAIN.water, TERRAIN.sea, TERRAIN.fish, TERRAIN.ford]) IS_WATER[kind] = true;
/** Does water come out of this fountain? */
const runs = (t: Town, f: Bld) =>
  t.rules.bigTown ? !dryPlaces(t).has(f.id) : towerReaches(t, f.x, f.y) && waterSupply(t) > 0;
/** Counted from the nearest side of the building, corners included. */
function waterNear(t: Town, b: Bld): 'water' | 'fountain' | undefined {
  const { size, terrain } = t.map;
  if (basinNear(t, b)) return 'water';
  // Who fetches water at the wall has more jars at home than a fire can empty.
  const at = openWalls(t) ? t.bld(b.at.water) : undefined;
  if (at?.kind === 'fountainWall' && runs(t, at)) return 'fountain';
  // Most are square, and then nobody has to ask how it lies: every roof comes past here in summer.
  const { size: wide, depth } = BUILDINGS[b.kind];
  const sides = depth === undefined ? undefined : sidesOf(b);
  const right = (sides?.[0] ?? wide) - 1 + FIRE.waterReach;
  const down = (sides?.[1] ?? wide) - 1 + FIRE.waterReach;
  const [x0, x1] = [Math.max(0, b.x - FIRE.waterReach), Math.min(size - 1, b.x + right)];
  const [y0, y1] = [Math.max(0, b.y - FIRE.waterReach), Math.min(size - 1, b.y + down)];
  for (let y = y0; y <= y1; y++)
    for (let tile = y * size + x0; tile <= y * size + x1; tile++) {
      if (IS_WATER[terrain[tile]]) return 'water';
      const id = t.buildingAt[tile];
      const f = id ? t.bld(id) : undefined;
      if (f && isFountain(f.kind) && drinks(f) && !f.site && !f.paused && runs(t, f)) return 'fountain';
    }
  return undefined;
}

// ---------- what makes a roof hot ----------
const HEARTHS: Kind[] = ['kiln', 'bakery', 'baths', 'largeBaths'];
/** Is there an open fire in this building now? A kiln burns only while it fires, and cold baths do not. */
const isLit = (t: Town, b: Bld) =>
  HEARTHS.includes(b.kind) &&
  !b.site &&
  !b.paused &&
  b.staffed &&
  (b.kind !== 'kiln' || !!b.fire) &&
  !isCold(t, b);

function risksOf(t: Town, b: Bld) {
  const { size } = t.map;
  const n = BUILDINGS[b.kind].size;
  const at = tileAt(t, b.x, b.y);
  let hearth: Kind | undefined;
  let beside: Kind | undefined;
  const homes: number[] = [];
  const look = (tile: number) => {
    const other = t.bld(t.buildingAt[tile]);
    if (!other) return;
    if (other.kind === 'plot' && other.live && !homes.includes(other.id)) homes.push(other.id);
    // Who works with fire himself looks after it.
    if (HEARTHS.includes(b.kind) || !HEARTHS.includes(other.kind)) return;
    beside = other.kind;
    if (isLit(t, other)) hearth = other.kind;
  };
  for (let k = 0; k < n; k++) {
    if (b.x) look(at + k * size - 1);
    if (b.x + n < size) look(at + k * size + n);
    if (b.y) look(at + k - size);
    if (b.y + n < size) look(at + k + n * size);
  }
  const close = b.kind === 'plot' ? Math.min(FIRE.mostHomes, homes.length) : 0;
  return { hearth, beside, close, rise: FIRE.dry + close * FIRE.home + (hearth ? FIRE.hearth : 0) };
}
/** A street in which a fire would find the next roof: homes with other homes on two sides. */
export const denseHome = (t: Town) =>
  t.state.blds.find((b) => b.kind === 'plot' && b.live && !waterNear(t, b) && risksOf(t, b).close >= 2);

// ---------- the first of the month ----------
/** Makes all roofs hotter or cooler. Gives the first one that is at the limit. */
function heatRoofs(t: Town, month: number, mayWarn: boolean): Bld | undefined {
  const free = t.state.freePlay!;
  const isDry = DRY_MONTHS.includes(month);
  let first: Bld | undefined;
  for (const b of t.state.blds) {
    if (!b.heat && !isDry) continue;
    if (!hasRoof(b)) {
      if (b.heat) cool(t, b);
      continue;
    }
    if (isWatched(t, b) || waterNear(t, b)) {
      if (b.heat) cool(t, b, isWatched(t, b) ? 'watch' : 'water');
      continue;
    }
    if (isDry) b.heat = Math.min(FIRE.limit, (b.heat ?? 0) + risksOf(t, b).rise);
    // A roof that still has to warn keeps its place for the spring.
    const waits = b.heat === FIRE.limit && (mayWarn || free.fire?.id === b.id);
    if (month === LAST_MONTH && !waits) b.heat = Math.max(0, b.heat! - FIRE.autumn);
    if (!first && b.heat === FIRE.limit) first = b;
  }
  return first;
}

export function stepFire(t: Town) {
  const free = t.state.freePlay;
  if (!free || !t.rules.fire || free.saga?.between) return;
  stepHomeless(t);
  const now = t.month();
  const { month, season } = today(t);
  sayBefore(t, free);
  if (now < safeUntil(free) || season === 'winter') return;
  const mayWarn =
    !favourRuns(t, 'vulcan') && (!free.fire || now - free.fire.month >= FIRE.rest * (free.fire.burnt ?? 1));
  const hot = heatRoofs(t, month, mayWarn);
  const { fire } = free;
  const b = t.bld(fire?.id);
  if (fire && b) {
    goOn(t, free, fire, b);
    return;
  }
  // Somebody took the warned roof away.
  if (fire?.id) free.fire = { month: warningMonth(free, fire), ...(fire.burnt && { burnt: fire.burnt }) };
  const warning = warningOf(free);
  if (!hot || !mayWarn || month + warning + 1 > LAST_MONTH) return;
  // The first smell already names the only other roof that can burn. In spring there is none.
  const canSpread = DRY_MONTHS.includes(month) && month + warning + 2 <= LAST_MONTH;
  const next = canSpread && t.state.blds.find((o) => o.heat === FIRE.limit && shareSide(hot, o));
  free.fire = { month: now, id: hot.id, ...(next && { neighbour: next.id }) };
  say(t, hot, 'smell', FIRE_NEWS.smell(warning, !!next));
}

/** A post costs coins and wages, a new roof coins and wood. Who has a watchman on his round needs no second post. */
export function firePrices(t: Town, b: Bld) {
  const { cost, jobs } = BUILDINGS.watch;
  return {
    watch: roundOf(t, b) === undefined ? FIRE_PANEL.watch(cost, jobs * WAGE * 12) : '',
    repair: FIRE_PANEL.repair(rebuildPrice(b), b.floors * PEOPLE_PER_FLOOR),
  };
}
/** A place from which a watchman would really pass this roof. The search looks at many rounds, so ask it only for an open
 * panel or a click. */
export function watchSite(t: Town, b: Bld): number | undefined {
  if (roundOf(t, b) !== undefined) return undefined;
  const spot = spotFor(t, 'watch', tileAt(t, b.x, b.y));
  return spot?.street === 0 ? spot.tile : undefined;
}

/** What the player can still build for the roof that warns. A watchman leaves only in the first days of a month, and his post wants
 * builders and hands first. So in the month of the flames a new post helps the next roof and not this one. A fountain close by
 * stands in a few days, and it saves the walls until the last one. */
export function helpInTime(t: Town, b: Bld): { watch: boolean; fountain?: number } {
  const free = t.state.freePlay;
  if (!free?.fire || !fireStage(t, b)) return { watch: false };
  const flames = (free.fire.month + warningOf(free)) * MONTH;
  const built = (kind: 'watch' | 'fountain') => t.state.tick + SITE_TICKS[BUILDINGS[kind].size];
  const watch = built('watch') + SCHEDULE.shareEvery <= flames + SCHEDULE.leaveAt;
  if (watch || built('fountain') >= flames + MONTH) return { watch };
  const spot = spotFor(t, 'fountain', tileAt(t, b.x, b.y));
  const isClose = spot?.street === 0 && isNear(b, ...xyOf(t, spot.tile));
  return { watch, ...(isClose && { fountain: spot.tile }) };
}

const DECENT = 2;
const decentHomes = (t: Town) =>
  t.state.blds.filter((b) => b.kind === 'plot' && b.live && b.q >= DECENT).length;
/** Once, when the first dense street stands and nobody watches it. No task and no danger yet. He waits for some Decent homes:
 * before that the first bakery needs those hands more. */
function sayBefore(t: Town, free: FreePlay) {
  const isTime = t.month() >= FIRE.saysAfter || decentHomes(t) >= FIRE.saysAtHomes;
  if (!isTime) return;
  if (free.fire || free.seen.includes('fire-before') || t.listOf('watch', ['watch']).length) return;
  const close = denseHome(t);
  // Where homes stand apart a hearth next door can still warm a roof. When it is hot the smoke speaks for itself.
  const isWarm = ({ heat = 0 }: Bld) => heat >= FIRE.warm && heat < FIRE.hot;
  const home = close ?? t.state.blds.find((b) => hasRoof(b) && isWarm(b));
  if (!home) return;
  free.seen.push('fire-before');
  say(t, home, 'before', close ? FIRE_NEWS.before : FIRE_NEWS.warm);
}

/** One month further with the roof that warns. */
function goOn(t: Town, free: FreePlay, fire: NonNullable<FreePlay['fire']>, b: Bld) {
  const warning = warningOf(free);
  const age = t.month() - fire.month;
  if (age === warning - 1) say(t, b, 'smoke', FIRE_NEWS.smoke);
  if (age === warning) say(t, b, 'burning', FIRE_NEWS.burning);
  if (age <= warning) return;
  const next = t.bld(fire.neighbour);
  free.fire = { month: fire.month, burnt: fire.burnt ? 2 : 1 };
  burnDown(t, b);
  if (next?.heat === FIRE.limit) {
    // It burns at once, and has the same last month.
    free.fire = { month: t.month() - warning, id: next.id, burnt: 1 };
    say(t, next, 'jumped', FIRE_NEWS.jumped);
    return;
  }
  for (const o of t.state.blds) if (o.heat) o.heat = Math.min(o.heat, FIRE.hot);
}

// ---------- what panels, the plan and the wall ask ----------
/** The round of a watchman who really walks past this door. */
function roundOf(t: Town, b: Bld) {
  const doors = doorsOf(t, b);
  return watchRounds(t).find((beat) => doors.some((door) => beat.tiles.includes(door)))?.id;
}
/** Everything about the danger of one building. A plan of the whole town needs only heatWord() and fireStage(). */
export function fireDetails(t: Town, b: Bld) {
  const free = t.state.freePlay;
  const fire = free?.fire;
  const round = roundOf(t, b);
  const { hearth, beside, close, rise } = risksOf(t, b);
  const water = waterNear(t, b);
  const isSafe = !free || !t.rules.fire || !canBurn(b.kind);
  let safeBy: string | undefined;
  if (isSafe) safeBy = words.safe;
  else if (b.site) safeBy = words.site;
  else if (!hasRoof(b)) safeBy = words.empty;
  else if (t.month() < safeUntil(free)) safeBy = words.young(safeUntil(free) - t.month());
  else if (water) safeBy = words[water];
  else if (isWatched(t, b)) safeBy = words.visited;
  const hearthBeside = hearth ?? beside;
  const isAlone = !close && !hearthBeside;
  const causes = isAlone
    ? [(b.heat ?? 0) >= FIRE.warm ? words.still : words.alone]
    : [close && words.homes(close), hearthBeside && words.hearth(hearthBeside)];
  const stage = fireStage(t, b);
  return {
    heat: b.heat ?? 0,
    word: heatWord(b.heat ?? 0),
    stage,
    /** The round of a watchman who really walks past this door. */
    round,
    reason: safeBy ?? causes.filter(Boolean).join(' '),
    help:
      isSafe || (isAlone && !b.heat && !water)
        ? ''
        : water
          ? words.wet
          : round
            ? words.keep
            : words.help(FIRE.waterReach),
    rise: !safeBy && DRY_MONTHS.includes(today(t).month) ? rise : 0,
    /** The other roof that would burn, and the roof from which this one would catch fire. */
    neighbour: fire?.id === b.id ? fire.neighbour : undefined,
    threatenedBy: fire?.neighbour === b.id ? fire.id : undefined,
    monthsLeft: stage && fire && free ? warningOf(free) + 1 - (t.month() - fire.month) : undefined,
    goods: lostInside(b),
  };
}

/** The rounds that a watchman really walks. */
export function watchRounds(t: Town) {
  const posts = t.listOf('watch', ['watch']).filter((p) => p.staffed && !p.site && !p.paused);
  return t.state.beats.filter((beat) => !beat.broken && posts.some((p) => p.beats.includes(beat.id)));
}
/** Roofs that can get hot, and that no watchman and no water keeps cool. A roof with open ground on all sides is not among
 * them: the rain of November takes away what the summer gave it. */
export function openRoofs(t: Town): Bld[] {
  if (!t.rules.fire) return [];
  const walked = new Set(watchRounds(t).flatMap((beat) => beat.tiles));
  return t.state.blds.filter((b) => {
    if (!hasRoof(b)) return false;
    const { close, beside } = risksOf(t, b);
    if (!close && !beside && !b.heat) return false;
    return !doorsOf(t, b).some((door) => walked.has(door)) && !waterNear(t, b);
  });
}
/** What the player holds: street tiles that a watchman would walk, or places with water. Gives the roofs that become safe. */
export function roofsSaved(
  t: Town,
  { walk = [], water = [] }: { walk?: number[]; water?: { x: number; y: number }[] },
): number[] {
  const walked = new Set(walk);
  return openRoofs(t)
    .filter(
      (b) => doorsOf(t, b).some((door) => walked.has(door)) || water.some(({ x, y }) => isNear(b, x, y)),
    )
    .map(({ id }) => id);
}

/** So many tiles from the warm roof people smell it too. */
const SMELLS_AT = 4;
export function isSmokeNear(t: Town, home: Bld) {
  const roof = t.bld(t.state.freePlay?.fire?.id);
  return !!roof && !!fireStage(t, roof) && Math.hypot(roof.x - home.x, roof.y - home.y) <= SMELLS_AT;
}
/** Has a watchman put out the last danger, less than a year ago? */
export const watchCameInTime = (t: Town) =>
  t.state.freePlay?.fire?.saved === true && t.month() - t.state.freePlay.fire.month < 12;

const LASTING = ['fire-ruin', 'fire-out', 'fire-housed', 'fire-left'];
/** A warning that waited for its turn must still be true when it is painted. */
export function fireNoticeTrue(t: Town, { key, place }: Notice) {
  if (LASTING.includes(key)) return true;
  if (key === 'fire-before') return !t.listOf('watch', ['watch']).length;
  const b = t.bld(t.state.freePlay?.fire?.id);
  if (!b || place !== tileAt(t, b.x, b.y)) return false;
  return key === `fire-${fireStage(t, b)}` || (key === 'fire-jumped' && fireStage(t, b) === 'burning');
}
