// One beat of a fight, and nothing else: no town, no picture and no clock. Whole numbers only, so that the browser and the tests give the
// same end. Each beat looks at one and the same moment for all bands, and only then lets all of it happen: nobody gains by being first
// in the list.

import { FIGHT, FINE } from '../../data/war/rules';
import { sizeOf, UNITS, type Unit } from '../../data/war/units';
import { AT_WALL } from '../../data/war/walls';
import type { Man } from '../types';
import { filesFor, heightAt, isOpenAt, isWood, type Land, seenFrom, tileOf, wayTo, widthAt } from './land';

export type Face = 'front' | 'left' | 'right' | 'rear';
/** 0 looks to +y on the map, 1 to -x, 2 to -y and 3 to +x: as SIDES in view/camera.ts. */
export type Look = 0 | 1 | 2 | 3;
/** hold: stay, and rest. go: at them. shields: stay behind the shields, strike less and lose less. back: home, with the face to them. */
export const MANNERS = ['hold', 'go', 'shields', 'back'] as const;
export type Manner = (typeof MANNERS)[number];
/** What a band is told. */
export interface Order {
  manner: Manner;
  /** Go there first, in sixteenths of a tile, and look that way. */
  x?: number;
  y?: number;
  look?: Look;
  /** At this one, by its number. Without it at the nearest. */
  foe?: number;
}
/** Where a band is in the fight. "home": it ran, or it went. */
export type Doing = 'stands' | 'walks' | 'shoots' | 'fights' | 'breaks' | 'home';

export interface FightBand {
  unit: Unit;
  /** 0 = ours. */
  side: 0 | 1;
  /** The id of our band. */
  band?: number;
  /** The id of our ship. */
  ship?: number;
  /** The middle of the band, in sixteenths of a tile, now and one beat ago. */
  x: number;
  y: number;
  wasX: number;
  wasY: number;
  look: Look;
  /** Who began, who still stands, and thousandths of the next one who falls. */
  began: number;
  men: number;
  hurt: number;
  /** Tenths. */
  heart: number;
  /** Thousandths. */
  tired: number;
  skill: number;
  /** Percent. How they slept, and who quarrelled with whom: it stays for the whole day. */
  hands: number;
  doing: Doing;
  /** It ran away. Without it a band at home went in order. */
  ran?: true;
  /** The number of the band that it fights, and from where. */
  foe?: number;
  at?: Face;
  /** The first moment is still to come. */
  fresh?: true;
  /** Who throws: seconds for which they still have something, and the number of the band at which they threw in this beat. */
  casts?: number;
  aim?: number;
  /** The shields are up. */
  shields?: true;
  /** They carry ladders. */
  ladders?: true;
  /** An engine: the tile of the ground at which it works in this beat. */
  hits?: number;
  /** Where it was two beats ago, while it walks. */
  ago?: [x: number, y: number];
  /** Its friends are in the way, so it waits until this beat. For a while after it, it may walk past an engine. */
  held?: number;
  /** What the player told it. Without this the captain leads it. */
  order?: Order;
}
export interface Piece {
  tile: number;
  left: number;
  low?: true;
  gate?: true;
  up?: number;
}
/** Nobody stops anybody here any more: it is broken, or they are over it. */
export const isOut = ({ left, up = 0 }: Piece) => left <= 0 || up >= AT_WALL.climbs;
export interface Fight {
  seed: number;
  beat: number;
  /** Ticks since the last beat. */
  tick: number;
  /** The ground: the first tile, and tiles along x and y. */
  x: number;
  y: number;
  wide: number;
  deep: number;
  /** It is on the water. */
  sea?: true;
  /** Who is on board of each of our ships, by name: chosen when they go out, and the same ones are counted afterwards. */
  crews?: { ship: number; rowers: Man[]; spears: (Man & { band: number })[] }[];
  /** Our men came in looking this way, and theirs the other way. */
  ours: Look;
  bands: FightBand[];
  /** The wall between them: tiles of the ground, by their number in it, and what each still holds. "low": a fence. "up": seconds
   * that somebody climbs there. */
  walls?: Piece[];
  /** Towers with men on them: their middle, and what they still hold against stones. */
  towers?: { x: number; y: number; left: number }[];
  /** 0 = we hold the field, 1 = they do. */
  winner?: 0 | 1;
  /** Beats since then: the men who run are still on the field. */
  after?: number;
}
/** What a captain tells each of his bands, by its number. */
export type Captain = (fight: Fight, side: 0 | 1, land: Land) => Order[];

export const AHEAD: Record<Look, readonly [number, number]> = {
  0: [0, 1],
  1: [-1, 0],
  2: [0, -1],
  3: [1, 0],
};
export const opposite = (look: Look) => ((look + 2) % 4) as Look;
/** From 0 to 200: the same for this fight, beat and band. */
export function luck(seed: number, beat: number, band: number) {
  let v = Math.imul(seed ^ Math.imul(beat, 374761393) ^ Math.imul(band, 668265263), 1274126177);
  v ^= v >>> 13;
  v = Math.imul(v, 1103515245);
  return ((v ^ (v >>> 16)) >>> 0) % 201;
}
export const isThere = (b: FightBand) => b.doing !== 'home';
/** Square roots are the same everywhere. Math.hypot is not. */
const far = (dx: number, dy: number) => Math.sqrt(dx * dx + dy * dy);
export const between = (a: Pick<FightBand, 'x' | 'y'>, b: Pick<FightBand, 'x' | 'y'>) =>
  far(a.x - b.x, a.y - b.y);

/** A place as this band sees it: so far to its right hand, and so far ahead. */
function seenBy(b: FightBand, x: number, y: number): [right: number, ahead: number] {
  const [ax, ay] = AHEAD[b.look];
  const [dx, dy] = [x - b.x, y - b.y];
  return [-ay * dx + ax * dy, ax * dx + ay * dy];
}
/** And back: from what it sees to the ground. */
function groundOf(b: FightBand, right: number, ahead: number): [number, number] {
  const [ax, ay] = AHEAD[b.look];
  return [b.x - ay * right + ax * ahead, b.y + ax * right + ay * ahead];
}
/** The spot from which somebody fights this band on that side. */
function spot(b: FightBand, at: Face): [number, number] {
  const gap = FIGHT.gap[at];
  if (at === 'front') return groundOf(b, 0, gap);
  if (at === 'rear') return groundOf(b, 0, -gap);
  // Behind their first row, so that he does not stand among his own friends before them.
  return groundOf(b, at === 'right' ? gap : -gap, -FIGHT.gap.behind);
}
/** Which way to look from here to there. */
export function lookTo(fromX: number, fromY: number, x: number, y: number, now: Look): Look {
  const [dx, dy] = [x - fromX, y - fromY];
  // On the slant he keeps the way that he has.
  if (Math.abs(dx) === Math.abs(dy)) return now;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 3 : 1;
  return dy > 0 ? 0 : 2;
}

/** The ground as each side sees it. Without a wall it is one and the same. */
export type Lands = readonly [Land, Land];
export function landsOf(f: Fight, land: Land): Lands {
  if (!f.walls) return [land, land];
  const fallen = new Set(f.walls.flatMap((one) => (isOut(one) ? [one.tile] : [])));
  return [seenFrom(land, 0, fallen), seenFrom(land, 1, fallen)];
}
/** The piece of the wall below this place, as long as it holds. */
const pieceUnder = (f: Fight, land: Land, x: number, y: number) => {
  const tile = tileOf(land, x, y);
  return f.walls?.find((one) => one.tile === tile && !isOut(one));
};
/** He stands on the wall and looks down on them. */
export const isOnTop = (f: Fight, land: Land, b: FightBand) =>
  b.side === 0 && !!pieceUnder(f, land, b.x, b.y);

/** He stands behind the stakes of a fence, hardly higher than they do. */
export const isLow = (f: Fight, land: Land, b: FightBand) => !!pieceUnder(f, land, b.x, b.y)?.low;

/** An engine of ours on a tower. Nobody comes to it. */
export const isOnTower = (f: Fight, b: FightBand) =>
  !b.side && !!UNITS[b.unit].engine && !!f.towers?.some(({ x, y }) => x === b.x && y === b.y);

/** Does a friend stand beside this band, on this side of it? */
function isClosed(all: FightBand[], b: FightBand, side: 'left' | 'right') {
  const sign = side === 'right' ? 1 : -1;
  return all.some((o) => {
    if (o === b || o.side !== b.side || !isThere(o)) return false;
    const [right, ahead] = seenBy(b, o.x, o.y);
    return right * sign > FINE && right * sign <= FIGHT.friend && Math.abs(ahead) <= FIGHT.sameLine;
  });
}
/** The sides on which somebody could fight this band now. Who fights nobody turns round, so he is met from the front. */
function openFaces(
  all: FightBand[],
  b: FightBand,
  taken: Set<Face>,
  land: Land,
  isOnlyFront: boolean,
): Face[] {
  if (isOnlyFront) return taken.has('front') ? [] : ['front'];
  if (b.foe === undefined) return taken.has('front') ? sideFaces(all, b, taken, land) : ['front'];
  return [...(taken.has('front') ? [] : (['front'] as const)), ...sideFaces(all, b, taken, land)];
}
const sideFaces = (all: FightBand[], b: FightBand, taken: Set<Face>, land: Land): Face[] =>
  (['left', 'right', 'rear'] as const).filter(
    (at) => !taken.has(at) && (at === 'rear' || !isClosed(all, b, at)) && isOpenAt(land, ...spot(b, at)),
  );

/** Who goes at whom, and from where. Those who are at it already keep their place. */
function aims(f: Fight, orders: Order[], lands: Lands) {
  const { bands } = f;
  const isWhole = !!f.walls?.every((one) => !isOut(one));
  const taken = new Map<number, Set<Face>>(bands.map((_, i) => [i, new Set<Face>()]));
  for (const b of bands) if (isThere(b) && b.foe !== undefined) taken.get(b.foe)!.add(b.at!);
  const wanted = new Map<number, { foe: number; at: Face }>();
  // The nearest ones choose first, and of two that are as near the one who stands in the list first has no gain: it is another place.
  const free = bands
    .map((b, i) => ({ b, i }))
    .filter(
      ({ b, i }) =>
        isThere(b) &&
        b.foe === undefined &&
        orders[i].manner === 'go' &&
        !isOnWay(b, orders[i]) &&
        !UNITS[b.unit].engine &&
        !(isWhole && climbsAside(f, b, bands, lands[1])),
    )
    .flatMap(({ b, i }) => {
      const { foe: told } = orders[i];
      const isTold = told !== undefined && !!bands[told] && isThere(bands[told]);
      return bands.flatMap((o, foe) =>
        o.side !== b.side &&
        isThere(o) &&
        // Behind a whole wall he is out of reach.
        (!isWhole || !b.side || isOnTop(f, lands[0], o)) &&
        !isOnTower(f, o) &&
        (!isTold || foe === told)
          ? [{ i, foe, far: between(b, o) }]
          : [],
      );
    })
    .sort(
      (one, other) => one.far - other.far || luck(f.seed, one.i, one.foe) - luck(f.seed, other.i, other.foe),
    );
  for (const { i, foe } of free) {
    if (wanted.has(i)) continue;
    const [b, t] = [bands[i], bands[foe]];
    const faces = taken.get(foe)!;
    // Two who go at each other meet front to front.
    const isMutual = wanted.get(foe)?.foe === i;
    const list: Face[] = isMutual
      ? ['front']
      : openFaces(bands, t, faces, lands[b.side], isWhole && isOnTop(f, lands[0], t));
    // The shortest way round decides. Nobody has to think of left and right.
    let at: Face | undefined;
    let least = Number.POSITIVE_INFINITY;
    for (const face of list) {
      const [x, y] = spot(t, face);
      const way = far(x - b.x, y - b.y);
      if (way < least) [at, least] = [face, way];
    }
    if (!at) continue;
    faces.add(at);
    wanted.set(i, { foe, at });
  }
  return wanted;
}
/** It was sent to a place and is not there yet. */
export const isOnWay = (b: FightBand, { x, y }: Order) =>
  x !== undefined && y !== undefined && between(b, { x, y }) > FIGHT.near;

/** Tired men strike, and walk, down to half as hard. */
const fit = (b: FightBand, n: number) =>
  Math.floor((n * (2 * FIGHT.tired.most - b.tired)) / (2 * FIGHT.tired.most));
export const fullHeart = ({ unit, skill }: Pick<FightBand, 'unit' | 'skill'>) =>
  UNITS[unit].heart + skill * FIGHT.skill.heart;
/** Men beside each other in the first row of this band, where it stands now. */
export const filesOf = (land: Land, b: FightBand) => filesFor(widthAt(land, b.x, b.y, b.look % 2 === 1));

/** 0 calm, 1 uneasy, 2 shaken, 3 about to run. The panel says it in a word, and the men show it. */
export function moodOf(b: FightBand): 0 | 1 | 2 | 3 {
  const { leaves, heart } = UNITS[b.unit];
  const share = (b.heart - leaves) / (heart - leaves);
  return share > 0.75 ? 0 : share > 0.5 ? 1 : share > 0.25 ? 2 : 3;
}

/** What one band gives another in this beat, in thousandths of a man. */
function blowOf(f: Fight, b: FightBand, i: number, foe: FightBand, lands: Lands, isFresh: boolean) {
  const land = lands[b.side];
  const [isUp, isDown] = [isOnTop(f, land, b), isOnTop(f, land, foe)];
  const { hand, charge, rides, points } = UNITS[b.unit];
  const { engine } = UNITS[foe.unit];
  const at = b.at!;
  /** A horse before a row of points. */
  const isStopped = !!rides && !!UNITS[foe.unit].points && at === 'front';
  // In a street only the first files reach, his and theirs.
  const files = Math.min(filesOf(land, b), at === 'front' ? filesOf(lands[foe.side], foe) : FIGHT.files);
  const reach = Math.floor((FIGHT.reach * files) / FIGHT.files);
  let blow = Math.min(b.men, reach) * hand;
  // The first moment belongs to who runs, and not to who stands. Nobody runs well between trees.
  if (isFresh && !isStopped && !isUp && !isDown && !isWood(land, b.x, b.y) && !isWood(land, foe.x, foe.y))
    blow += Math.min(b.men, 2 * files) * charge;
  blow = Math.floor((fit(b, blow) * b.hands * (100 + b.skill * FIGHT.skill.hand)) / 10000);
  if (b.shields) blow = Math.floor((blow * FIGHT.shields.hand) / 100);
  if (rides && isWood(land, b.x, b.y)) blow = Math.floor((blow * FIGHT.horseWood.hand) / 100);
  if (isStopped) blow = Math.floor((blow * FIGHT.points.hand) / 100);
  if (points && UNITS[foe.unit].rides && at === 'front') blow = Math.floor((blow * FIGHT.points.lets) / 100);
  // Two bands are nearer to each other than a step of the land is long, so the ground behind each of them counts.
  const slope =
    heightAt(land, 2 * b.x - foe.x, 2 * b.y - foe.y) - heightAt(land, 2 * foe.x - b.x, 2 * foe.y - b.y);
  if (slope) blow = Math.floor((blow * (slope > 0 ? FIGHT.slope.down : FIGHT.slope.up)) / 100);
  // From the wall a spear reaches down, and a club does not reach up.
  if (isUp) blow = Math.floor((blow * (isLow(f, land, b) ? AT_WALL.low : AT_WALL).hand) / 100);
  if (isDown)
    blow = Math.floor(
      (blow * (b.ladders ? AT_WALL.ladder : (isLow(f, land, foe) ? AT_WALL.low : AT_WALL).lets)) / 100,
    );
  // A roof keeps off what comes from above, and nothing else.
  if (isUp && engine?.roof) blow = Math.floor((blow * engine.roof) / 100);
  // Trees take blows for who stands among them.
  if (isWood(land, foe.x, foe.y)) blow = Math.floor((blow * FIGHT.wood.lets) / 100);
  const { lets } = UNITS[foe.unit];
  const open = at === 'front' ? lets : Math.min(100, Math.floor((lets * FIGHT.sideLets) / 100));
  blow = Math.floor((blow * FIGHT.from[at] * open) / 10000);
  if (foe.shields && at === 'front') blow = Math.floor((blow * FIGHT.shields.lets) / 100);
  const chance = 100 - FIGHT.chance + Math.floor((luck(f.seed, f.beat, i) * FIGHT.chance) / 100);
  return Math.floor((blow * chance) / 100);
}

// ---------- what flies ----------
/** So many sixteenths of a tile far, and from a wall some more. */
export const reachOf = (f: Fight, land: Land, b: FightBand) =>
  ((UNITS[b.unit].throws?.reach ?? 0) + (isOnTop(f, land, b) && !isLow(f, land, b) ? FIGHT.fromWall : 0)) *
  FINE;
export const mayThrow = (b: FightBand) => (b.casts ?? 0) > 0;
/** The band at which it throws from here: whom it was told, else the nearest who is not in a fight, else the nearest. Or -1. */
function throwsAt(f: Fight, before: FightBand[], b: FightBand, land: Land, told?: number): number {
  const reach = reachOf(f, land, b);
  let best = -1;
  let least = Number.POSITIVE_INFINITY;
  for (const [i, o] of before.entries()) {
    if (o.side === b.side || !isThere(o)) continue;
    const way = between(b, o);
    if (way > reach || way < (UNITS[b.unit].throws?.least ?? 0) * FINE) continue;
    const cost = way + (o.foe === undefined ? 0 : reach) - (i === told ? 4 * reach : 0);
    if (cost < least) [best, least] = [i, cost];
  }
  return best;
}
/** What a band throws at another one in this beat, in thousandths of a man. */
function volleyOf(f: Fight, b: FightBand, i: number, foe: FightBand, lands: Lands) {
  const land = lands[b.side];
  const { far: isFar, wood, busy, wall, low, shields, walks } = FIGHT.missiles;
  const each = b.men * UNITS[b.unit].throws!.each;
  let blow = Math.floor((fit(b, each) * b.hands * (100 + b.skill * FIGHT.skill.hand)) / 10000);
  const cut = (percent: number) => {
    blow = Math.floor((blow * percent) / 100);
  };
  const { pierces } = UNITS[b.unit];
  const { missiles, engine } = UNITS[foe.unit];
  cut(engine?.roof ?? (pierces ? 95 : missiles));
  if (2 * between(b, foe) > reachOf(f, land, b)) cut(isFar);
  if (isWood(land, foe.x, foe.y) || isWood(land, b.x, b.y)) cut(wood);
  if (foe.foe !== undefined) cut(busy);
  if (isOnTop(f, lands[0], foe)) cut(isLow(f, lands[0], foe) ? low : wall);
  if (foe.shields && !pierces) cut(shields);
  if (b.doing === 'walks') cut(walks);
  // Another number than that of his hands.
  cut(100 - FIGHT.chance + Math.floor((luck(f.seed, f.beat, i + 32) * FIGHT.chance) / 100));
  return blow;
}

/** Everything that happens in one second. */
export function stepBeat(f: Fight, captains: readonly [Captain, Captain], land: Land) {
  if (f.winner !== undefined) return;
  const { bands } = f;
  const lands = landsOf(f, land);
  const told = [captains[0](f, 0, lands[0]), captains[1](f, 1, lands[1])];
  const orders = bands.map((b, i): Order => b.order ?? told[b.side][i]);
  const before = bands.map((b) => ({ ...b }));
  const wanted = aims({ ...f, bands: before }, orders, lands);
  const blows = new Array<number>(bands.length).fill(0);
  const fears = new Array<number>(bands.length).fill(0);

  bands.forEach((b, i) => {
    b.wasX = b.x;
    b.wasY = b.y;
    delete b.aim;
    delete b.hits;
    // Who did something else since then begins a new way.
    if (b.doing !== 'walks') delete b.ago;
    if (!isThere(b)) return;
    const { manner } = orders[i];
    if (manner === 'shields') b.shields = true;
    else delete b.shields;
    // Whom he fought is gone, or it is time to go, or he was sent somewhere else.
    const isSent = manner === 'back' || isOnWay(b, orders[i]);
    if (b.foe !== undefined && (!isThere(before[b.foe]) || isSent)) {
      // Who turns away from somebody gets one more push.
      if (isThere(before[b.foe]) && isSent) fears[i] += FIGHT.turnsAway;
      delete b.foe;
      delete b.at;
      delete b.fresh;
    }
    // The other one is gone, with his face to us or with his back.
    if (b.foe !== undefined && between(before[i], before[b.foe]) > FIGHT.letsGo) {
      delete b.foe;
      delete b.at;
      delete b.fresh;
    }
    if (b.foe !== undefined) {
      const foe = before[b.foe];
      b.doing = 'fights';
      blows[b.foe] += blowOf(f, { ...before[i], shields: b.shields }, i, foe, lands, !!b.fresh);
      const fear = FIGHT.fear[b.at!] + (b.fresh ? FIGHT.shock[b.at!] : 0);
      fears[b.foe] += foe.shields ? Math.floor((fear * FIGHT.shields.fear) / 100) : fear;
      delete b.fresh;
      // Some of them work at the wall below him.
      const piece = b.side ? pieceUnder(f, land, foe.x, foe.y) : undefined;
      if (piece) piece.left -= b.men >> 1;
      b.tired = Math.min(FIGHT.tired.most, b.tired + (b.shields ? FIGHT.tired.shields : FIGHT.tired.fight));
      return;
    }
    if (throwsStones(f, b, before, land, blows)) return;
    const { throws, isLight } = UNITS[b.unit];
    const { foe: told } = orders[i];
    const isReady = !!throws && mayThrow(b) && manner !== 'shields';
    const target = isReady ? throwsAt(f, before, b, lands[b.side], told) : -1;
    const isOther = told !== undefined && !!before[told] && isThere(before[told]) && told !== target;
    // Who has somebody in reach stands and throws, unless he was sent to a place or at another one.
    if (target >= 0 && !isSent && !isOther) {
      b.doing = 'shoots';
      b.look = lookTo(b.x, b.y, before[target].x, before[target].y, b.look);
      b.tired = Math.max(0, b.tired - 1);
    } else {
      walk(f, b, i, orders[i], before, wanted, lands);
      waitsBehind(f, b);
    }
    if (target < 0 || !(b.doing === 'shoots' || (isLight && b.doing === 'walks'))) return;
    b.aim = target;
    b.casts!--;
    blows[target] += volleyOf(f, b, i, before[target], lands);
    fears[target] += FIGHT.missiles.fear;
  });
  for (const tower of f.towers ?? []) {
    if (tower.left <= 0) continue;
    const at = targetOf(f, before, tower);
    if (at < 0) continue;
    blows[at] += AT_WALL.tower;
    fears[at]++;
  }

  // Who is met from the front looks there and strikes back.
  bands.forEach((b, i) => {
    if (b.foe === undefined || before[i].foe !== undefined || b.at !== 'front') return;
    const foe = bands[b.foe];
    if (foe.foe !== undefined || !isThere(foe) || isLeaving(orders[b.foe], foe)) return;
    // The crew of an engine goes on with its work until it runs.
    if (UNITS[foe.unit].engine) return;
    foe.foe = i;
    foe.at = 'front';
    // Who stood still has no run.
    if (before[b.foe].doing === 'walks' && !foe.shields) foe.fresh = true;
    foe.doing = 'fights';
    foe.look = opposite(b.look);
  });

  // All of it happens at once.
  bands.forEach((b, i) => {
    if (!isThere(before[i]) || !isThere(b)) return;
    b.hurt += blows[i];
    const fallen = Math.min(b.men, Math.floor(b.hurt / 1000));
    b.hurt -= fallen * 1000;
    b.men -= fallen;
    b.heart -= fears[i] + Math.floor((fallen * FIGHT.falls * sizeOf(b.unit)) / b.began);
    if (!blows[i]) b.heart = Math.min(fullHeart(b), b.heart + FIGHT.calms);
  });
  const runs = bands.map(
    (b, i) =>
      isThere(before[i]) &&
      isThere(b) &&
      (b.heart <= UNITS[b.unit].leaves || b.men <= Math.floor(b.began * FIGHT.least)),
  );
  // Nobody stays at an engine when all who fought before it are gone.
  const isLeft = ([0, 1] as const).map(
    (side) => !bands.some((b, i) => b.side === side && isThere(b) && !runs[i] && !UNITS[b.unit].engine),
  );
  bands.forEach((b, i) => {
    if (isThere(b) && UNITS[b.unit].engine && isLeft[b.side]) runs[i] = true;
  });
  bands.forEach((b, i) => {
    if (runs[i]) return;
    for (const [j, o] of bands.entries())
      if (runs[j] && isThere(b)) {
        if (o.side === b.side && between(b, o) <= FIGHT.friendNear) b.heart -= FIGHT.friendRuns;
        if (o.side !== b.side) b.heart = Math.min(fullHeart(b), b.heart + FIGHT.enemyRuns);
      }
  });
  bands.forEach((b, i) => {
    if (!runs[i]) return;
    b.doing = 'home';
    b.ran = true;
    for (const key of ['foe', 'at', 'fresh', 'shields', 'order', 'aim', 'hits', 'ago', 'held'] as const)
      delete b[key];
  });

  f.beat++;
  const stands = ([0, 1] as const).map((side) => bands.some((b) => b.side === side && isThere(b)));
  if (stands[0] && stands[1] && f.beat < FIGHT.mostBeats) return;
  // Both ran in the same moment, or nobody could win: then who lives here has it.
  f.winner = stands[0] || !stands[1] ? 0 : 1;
}
/** The band that the men of a tower reach best, by its number, or -1. */
export function targetOf({ walls }: Fight, bands: FightBand[], tower: { x: number; y: number }): number {
  if (!walls) return -1;
  let best = -1;
  for (const [i, b] of bands.entries()) {
    if (!b.side || !isThere(b) || between(b, tower) > AT_WALL.reach * FINE) continue;
    if (best < 0 || between(b, tower) < between(bands[best], tower)) best = i;
  }
  return best;
}
const isLeaving = (order: Order, b: FightBand) => order.manner === 'back' || isOnWay(b, order);

/** Does the ground change its height within the next step? */
function nearEdge(land: Land, { x, y }: FightBand, toX: number, toY: number) {
  const way = far(toX - x, toY - y);
  const [dx, dy] = [((toX - x) * FINE) / way, ((toY - y) * FINE) / way].map(Math.round);
  return heightAt(land, x + dx, y + dy) !== heightAt(land, x, y);
}

/** Nobody walks through his own friends: he goes round them. */
function makeRoom(before: FightBand[], b: FightBand, land: Land) {
  for (const o of before) {
    if (o.side !== b.side || (o.x === b.wasX && o.y === b.wasY) || !isThere(o)) continue;
    // The crew of an engine never goes on. Who has waited for them walks past between them.
    if (b.held !== undefined && UNITS[o.unit].engine) continue;
    const [dx, dy] = [b.x - o.x, b.y - o.y];
    const way = far(dx, dy);
    if (!way || way >= FIGHT.apart || way >= far(b.wasX - o.x, b.wasY - o.y)) continue;
    const push = Math.min(FIGHT.apart - way, UNITS[b.unit].pace / 2);
    const [x, y] = [b.x + Math.round((dx * push) / way), b.y + Math.round((dy * push) / way)];
    if (isOpenAt(land, x, y)) [b.x, b.y] = [x, y];
  }
}

/** It steps to and fro behind a friend who stands in its way: then it stands for a moment, and looks again. */
function waitsBehind(f: Fight, b: FightBand) {
  const { ago } = b;
  if (b.doing !== 'walks') {
    delete b.ago;
    return;
  }
  b.ago = [b.wasX, b.wasY];
  if (!ago || Math.abs(b.x - ago[0]) + Math.abs(b.y - ago[1]) > FIGHT.held.near) return;
  Object.assign(b, { x: b.wasX, y: b.wasY, doing: 'stands', held: f.beat + FIGHT.held.beats });
  delete b.ago;
}
/** A band that fights nobody goes where it was told, or stands and rests. */
function walk(
  f: Fight,
  b: FightBand,
  i: number,
  order: Order,
  before: FightBand[],
  wanted: ReturnType<typeof aims>,
  lands: Lands,
) {
  const land = lands[b.side];
  /** Goes there, but no further than "most". Gives the way that was left before, or nothing if no way leads there. */
  const go = (toX: number, toY: number, most = Number.POSITIVE_INFINITY): number | undefined => {
    const [aimX, aimY] = wayTo(land, b.x, b.y, toX, toY) ?? [];
    if (aimX === undefined || aimY === undefined) return undefined;
    const left = far(toX - b.x, toY - b.y);
    const [dx, dy] = [aimX - b.x, aimY - b.y];
    const way = far(dx, dy);
    let pace = fit(b, UNITS[b.unit].pace);
    // Up or down a bank as high as a man they help each other, and that takes time.
    if (heightAt(land, aimX, aimY) !== heightAt(land, b.x, b.y) && nearEdge(land, b, aimX, aimY))
      pace = Math.floor((pace * FIGHT.bank) / 100);
    if (isWood(land, b.x, b.y))
      pace = Math.floor((pace * (UNITS[b.unit].rides ? FIGHT.horseWood : FIGHT.wood).pace) / 100);
    if (order.manner === 'shields') pace = Math.floor((pace * FIGHT.shields.pace) / 100);
    const step = Math.min(pace, way, most);
    if (step < 1) return left;
    b.x += Math.round((dx * step) / way);
    b.y += Math.round((dy * step) / way);
    // Who can strike from here has arrived. A friend beside him would push him out of reach, again and again.
    const aim = wanted.get(i);
    const isAtHim = aim?.at === 'front' && between(b, before[aim.foe]) <= FIGHT.gap.front + FIGHT.near;
    if (!isAtHim) makeRoom(before, b, land);
    b.doing = 'walks';
    b.tired = Math.min(FIGHT.tired.most, b.tired + FIGHT.tired.walk);
    return left;
  };
  const rest = (look?: Look) => {
    b.doing = 'stands';
    b.tired = Math.max(0, b.tired - FIGHT.tired.rest);
    const near = nearestFoe(before, b);
    // He was told where to look, and he turns only to who is really near.
    if (look !== undefined && (!near || between(b, near) > FIGHT.minds)) b.look = look;
    else if (near) b.look = lookTo(b.x, b.y, near.x, near.y, b.look);
  };
  if (b.held !== undefined && order.manner !== 'back') {
    if (f.beat < b.held) return rest(order.look);
    if (f.beat >= b.held + FIGHT.held.passes) delete b.held;
  }
  if (order.manner === 'back') {
    // His back is to his own edge. There he is out of it.
    const [ax, ay] = homeward(f, b.side);
    const edgeX = ax ? (ax > 0 ? (f.x + f.wide) * FINE : f.x * FINE) : b.x;
    const edgeY = ay ? (ay > 0 ? (f.y + f.deep) * FINE : f.y * FINE) : b.y;
    if (Math.abs(edgeX - b.x) + Math.abs(edgeY - b.y) <= FINE || go(edgeX, edgeY) === undefined)
      b.doing = 'home';
    return;
  }
  if (isOnWay(b, order)) {
    if (go(order.x!, order.y!) === undefined) rest(order.look);
    else if (b.doing === 'walks') b.look = lookTo(b.wasX, b.wasY, b.x, b.y, b.look);
    return;
  }
  const aim = wanted.get(i);
  if (!aim) {
    if (order.manner === 'go' && b.side && breaks(f, b, before, land, go)) return;
    rest(order.look);
    return;
  }
  const foe = before[aim.foe];
  if (aim.at === 'front' && foe.foe === undefined) {
    // From the front he goes where the other one is, and who walks towards him walks half of the way. So nobody waits for a spot that
    // turns away, and nobody walks through the other.
    b.look = lookTo(b.x, b.y, foe.x, foe.y, b.look);
    const open = between(before[i], foe) - FIGHT.gap.front;
    if (open > FIGHT.near) {
      go(foe.x, foe.y, wanted.get(aim.foe)?.foe === i ? Math.ceil(open / 2) : open);
      return;
    }
  } else {
    // Round the end of their line, and not through it.
    const [right, ahead] = seenBy(foe, b.x, b.y);
    const isBefore = aim.at !== 'front' && ahead > FINE / 2 && Math.abs(right) < FIGHT.gap.left - 4;
    const hand = aim.at === 'left' || (aim.at === 'rear' && right < 0) ? -1 : 1;
    const [toX, toY] = isBefore ? groundOf(foe, hand * (FIGHT.gap.left + 4), ahead) : spot(foe, aim.at);
    const left = isOpenAt(land, toX, toY) ? go(toX, toY) : go(...spot(foe, aim.at));
    b.look = lookTo(b.x, b.y, foe.x, foe.y, b.look);
    if (left === undefined || left > FIGHT.near || isBefore) return;
  }
  b.foe = aim.foe;
  b.at = aim.at;
  b.fresh = true;
  b.doing = 'fights';
}

/** A stone thrower goes at the wall as long as it is whole: first at the towers that shoot, then at the piece that stands before it. */
function throwsStones(f: Fight, b: FightBand, before: FightBand[], land: Land, blows: number[]): boolean {
  const { engine } = UNITS[b.unit];
  if (!b.side || !engine?.reach || !f.walls || f.walls.some(isOut)) return false;
  const inReach = (to: { x: number; y: number }) =>
    between(b, to) <= engine.reach! * FINE && between(b, to) >= (engine.least ?? 0) * FINE;
  const blow = Math.ceil((engine.breaks * b.men) / b.began);
  const near = <T extends { x: number; y: number }>(list: T[]) =>
    list.filter(inReach).sort((one, other) => between(b, one) - between(b, other))[0];
  const tower = near((f.towers ?? []).filter(({ left }) => left > 0));
  const piece = tower ? undefined : near(f.walls.map((one) => ({ one, ...middleOf(land, one.tile) })));
  const at = tower ?? piece;
  if (!at) return false;
  if (tower) tower.left -= blow;
  if (piece) piece.one.left -= blow;
  b.doing = 'shoots';
  b.hits = tileOf(land, at.x, at.y);
  b.look = lookTo(b.x, b.y, at.x, at.y, b.look);
  for (const [i, o] of before.entries())
    if (!o.side && isThere(o) && between(o, at) <= AT_WALL.stones.near * FINE)
      blows[i] += AT_WALL.stones.hurts;
  return true;
}
const middleOf = (land: Land, tile: number) => ({
  x: (land.x + (tile % land.wide)) * FINE + FINE / 2,
  y: (land.y + Math.floor(tile / land.wide)) * FINE + FINE / 2,
});

/** The pieces that still hold, the cheapest first by "cost", and of those the first one to which a way leads. */
function pieceFor(
  f: Fight,
  b: FightBand,
  land: Land,
  costOf: (at: { x: number; y: number }, piece: Piece) => number,
): { piece: Piece; x: number; y: number } | undefined {
  return (f.walls ?? [])
    .filter((piece) => !isOut(piece))
    .map((piece) => {
      const at = middleOf(land, piece.tile);
      return { ...piece, piece, ...at, cost: costOf(at, piece) };
    })
    .filter(({ cost }) => cost < Number.POSITIVE_INFINITY)
    .sort((one, other) => one.cost - other.cost || one.tile - other.tile)
    .slice(0, LOOKS_AT)
    .find(({ x, y }) => wayTo(land, b.x, b.y, x, y));
}
/** To look for a way takes time, and who stands before a wall reaches nearly all of it or nothing. */
const LOOKS_AT = 6;
/** Who has ladders looks for a piece without men on it, and only if there is none he climbs at those who stand there. */
const climbsAside = (f: Fight, b: FightBand, all: FightBand[], land: Land) =>
  !!b.ladders &&
  !!pieceFor(f, b, land, (at) =>
    isWatched(all, at) || between(b, at) > ASIDE ? Number.POSITIVE_INFINITY : between(b, at),
  );
/** He does not walk round the town for it. */
const ASIDE = 9 * FINE;
const isWatched = (all: FightBand[], at: { x: number; y: number }) =>
  all.some((o) => !o.side && isThere(o) && between(o, at) < 3 * FINE);

/** Who finds nobody to fight before a wall goes at the wall, away from those who stand on it. */
function breaks(
  f: Fight,
  b: FightBand,
  before: FightBand[],
  land: Land,
  go: (x: number, y: number) => number | undefined,
): boolean {
  // Under its roof a ram does not mind who stands above, and it goes where the wood is.
  const isRam = !!UNITS[b.unit].engine;
  const best = pieceFor(
    f,
    b,
    land,
    (at, { gate }) =>
      between(b, at) + (!isRam && isWatched(before, at) ? 20 * FINE : 0) - (isRam && gate ? 8 * FINE : 0),
  );
  if (!best) return false;
  if (between(b, best) > FIGHT.gap.front + FIGHT.near) return go(best.x, best.y) !== undefined;
  const { engine, breaks: part = 100 } = UNITS[b.unit];
  // Up the ladders, if nobody is there to push them off.
  if (b.ladders && !engine) best.piece.up = (best.piece.up ?? 0) + 1;
  else
    best.piece.left -= engine
      ? Math.ceil((engine.breaks * b.men) / b.began)
      : Math.floor((b.men * part) / 100);
  b.hits = best.piece.tile;
  b.doing = 'breaks';
  b.look = lookTo(b.x, b.y, best.x, best.y, b.look);
  b.tired = Math.min(FIGHT.tired.most, b.tired + FIGHT.tired.fight);
  return true;
}

/** The way home for one side. */
export const homeward = ({ ours }: Pick<Fight, 'ours'>, side: 0 | 1) => AHEAD[side ? ours : opposite(ours)];
export function nearestFoe(all: FightBand[], b: FightBand): FightBand | undefined {
  let best: FightBand | undefined;
  for (const o of all)
    if (o.side !== b.side && isThere(o) && (!best || between(b, o) < between(b, best))) best = o;
  return best;
}
/** Men who fell on one side so far. */
export const fallenOf = (f: Fight, side: 0 | 1) =>
  f.bands.reduce((sum, b) => sum + (b.side === side ? b.began - b.men : 0), 0);
export const menOf = (f: Fight, side: 0 | 1) =>
  f.bands.reduce((sum, b) => sum + (b.side === side ? b.began : 0), 0);
