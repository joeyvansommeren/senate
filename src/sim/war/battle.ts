// A fight in the life of a town: how it begins, one tick of it, and what is left of it. While it lasts the calendar stands still. Whether
// somebody watches or not, these are the same steps, so the end is the same. The whole fight lies in the save, and goes on from there.
import { textHash } from '../../data/hash';
import { HULLS } from '../../data/hulls';
import { RAID_NEWS } from '../../data/text/war';
import { ANSWER, BEAT, FALLEN, FIGHT, FINE } from '../../data/war/rules';
import { WAR_SHIPS } from '../../data/war/ships';
import { note } from '../coins';
import { tileAt } from '../ground';
import type { Town } from '../town';
import type { Band, Man, PastRaid, Raid, WarBook } from '../types';
import { callBands, handIn, learn, someMen } from './bands';
import { hasCare, warOf } from './book';
import { ourCaptain, THEIR_CAPTAINS } from './captain';
import { fieldFor, findWall, forgetFields, landOf } from './field';
import {
  AHEAD,
  between,
  type Fight,
  type FightBand,
  fallenOf,
  isThere,
  type Look,
  landsOf,
  type Manner,
  stepBeat,
} from './fight';
import { warShips, whoSails } from './fleet';
import { isOpenAt, wayTo } from './land';
import { lineUp, lineUpAtWall } from './line';
import { isHungryTown, ourBands, slipsBy, theirBands } from './odds';
import { countVisit } from './quarrel';
import { councilOfBoats, heldGoal, loadsFor, openGates, say, takeLoads } from './raids';
import { ourShips, sailsOut } from './sea';
import { breakWall } from './walls';

export const fightOf = (t: Town): Fight | undefined => t.state.freePlay?.war?.fight;

/** "some": only so many men of each band are there, the first ones. */
export function beginFight(
  t: Town,
  book: WarBook,
  raid: Raid,
  goes: Band[],
  some?: ReadonlyMap<number, number>,
) {
  // What stands now is used, and nobody gets its coins back.
  t.clearUndo();
  forgetFields(t);
  const crews = sailsOut(raid) ? crewsNow(t, raid.seed) : undefined;
  const ours = crews
    ? ourShips(t, crews)
    : ourBands(
        goes
          .slice(0, FIGHT.mostBands)
          .map((b) => ({ ...b, men: b.men.slice(0, some?.get(b.id) ?? b.men.length) })),
      );
  let theirs = theirBands(raid, true);
  const wall = book.shut && findWall(t, heldGoal(t), ours.length, theirs.length);
  // They found a way in, or there is no room before the wall: then we meet them outside, and the gates are open.
  if (!wall) {
    openGates(t);
    theirs = theirBands(raid);
  }
  book.fight = wall
    ? lineUpAtWall(wall, raid.seed, ours, theirs, isHungryTown(t))
    : lineUp(
        fieldFor(t, raid, Math.max(ours.length, theirs.length)),
        raid.seed,
        ours,
        theirs,
        isHungryTown(t),
      );
  if (crews) book.fight.crews = crews;
  t.revision++;
}

/** One tick. Most of them only move the picture. */
export function stepFight(t: Town) {
  const book = t.state.freePlay!.war!;
  const f = book.fight!;
  book.steps++;
  if (++f.tick < BEAT) return;
  f.tick = 0;
  if (f.winner === undefined) {
    const who = book.coming?.who ?? 'road';
    stepBeat(f, [ourCaptain, THEIR_CAPTAINS[who]], landOf(t, f));
    return;
  }
  // Where the last men stand now they stay.
  for (const b of f.bands) Object.assign(b, { wasX: b.x, wasY: b.y });
  f.after = (f.after ?? 0) + 1;
  if (f.after >= FIGHT.after) endFight(t, book, f);
}
/** "To the end": the same steps, without the picture. */
export function finishFight(t: Town) {
  while (fightOf(t)) stepFight(t);
}
// ---------- orders ----------
/** Before the first step one may put his bands anywhere in the first part of the ground, so many tiles deep. */
export const OWN_GROUND = 5;
export const hasBegun = (f: Fight) => f.beat > 0;
/** Tiles from our own edge to this place, straight ahead. */
export function aheadOf({ x, y, wide, deep, ours }: Fight, px: number, py: number) {
  const [ax, ay] = AHEAD[ours];
  const along = ax ? px / FINE - x : py / FINE - y;
  return ax + ay > 0 ? along : (ax ? wide : deep) - along;
}
/** Can this band go there? In sixteenths of a tile. */
export function mayStand(t: Town, band: FightBand, x: number, y: number): boolean {
  const f = fightOf(t);
  if (!f) return false;
  const [land] = landsOf(f, landOf(t, f));
  // Two bands do not stand on one place.
  const isTaken = f.bands.some(
    (o) => o !== band && o.side === 0 && isThere(o) && between(o, { x, y }) < FIGHT.apart,
  );
  return !isTaken && isOpenAt(land, x, y) && !!wayTo(land, band.x, band.y, x, y);
}
const mine = (f: Fight, at?: number) =>
  f.bands.filter((b, i) => b.side === 0 && isThere(b) && (at === undefined || i === at));
/** Sends one of our bands to a place, to look that way. Before the fight begins it stands there at once, and the captain may still lead
 * it. False if no way leads there. */
export function sendBand(t: Town, at: number, x: number, y: number, look: Look): boolean {
  const f = fightOf(t);
  const [b] = f ? mine(f, at) : [];
  if (!f || !b || f.winner !== undefined || !mayStand(t, b, x, y)) return false;
  if (!hasBegun(f) && aheadOf(f, x, y) <= OWN_GROUND) {
    Object.assign(b, { x, y, wasX: x, wasY: y, look });
    delete b.order;
  } else b.order = { manner: b.order?.manner === 'shields' ? 'shields' : 'hold', x, y, look };
  t.revision++;
  return true;
}
/** At this one of theirs, from whichever side is open and near. */
export function sendAt(t: Town, at: number, foe: number): boolean {
  const f = fightOf(t);
  const [b] = f ? mine(f, at) : [];
  const other = f?.bands[foe];
  if (!f || !b || !other || other.side === 0 || !isThere(other)) return false;
  b.order = { manner: 'go', foe };
  t.revision++;
  return true;
}
/** One word for one band, or for all of them. */
export function tellBands(t: Town, manner: Manner, at?: number) {
  const f = fightOf(t);
  if (!f || f.winner !== undefined) return;
  for (const b of mine(f, at)) {
    // Who holds or raises his shields does it where he was sent.
    const { x, y, look } = b.order ?? {};
    const isPlace = (manner === 'hold' || manner === 'shields') && x !== undefined;
    b.order = isPlace ? { manner, x, y, look } : { manner };
  }
  t.revision++;
}
/** The captain leads them again. */
export function giveBack(t: Town, at?: number) {
  const f = fightOf(t);
  if (!f) return;
  for (const b of mine(f, at)) delete b.order;
  t.revision++;
}

/** Who of these men fell: always the same ones for the same fight. "id" is the number of their band or their ship. */
function whoFell(f: Fight, men: Man[], id: number, n: number) {
  return men
    .map((man, i) => ({ man, draw: textHash(f.seed, id, i) }))
    .sort((a, b) => a.draw - b.draw)
    .slice(0, n);
}
/** Half of those who fell lost what they carried. An engine is not carried home by who runs: then they have it. */
const lostOf = (piece: string, fell: number, f: Fight, band: number) =>
  piece !== 'ballistas'
    ? Math.floor(fell / 2)
    : Number(f.winner === 1 && f.bands.some((b) => b.band === band && !!b.ran));
/** Everybody on board of each ship that goes out: who rows her, and her spears. */
function crewsNow(t: Town, seed: number): NonNullable<Fight['crews']> {
  const out = whoSails(t, 'now');
  const all = out.reduce((sum, { ship }) => sum + HULLS[ship.kind].crew, 0);
  const rowers = someMen(t, all, seed);
  return out.map(({ ship, marines }) => ({
    ship: ship.id,
    rowers: rowers.splice(0, HULLS[ship.kind].crew),
    spears: marines.map(({ band, man }) => ({ ...man, band: band.id })),
  }));
}
/** Who is on board. A fight of an older version did not keep their names: then they are found again, always the same ones. */
export function crewsOf(t: Town, f: Fight): NonNullable<Fight['crews']> {
  if (!f.sea) return [];
  if (f.crews) return f.crews;
  const spears = warOf(t)!
    .bands.filter(({ aboard }) => aboard)
    .flatMap((band) => band.men.map((man) => ({ ...man, band: band.id })));
  const ships = f.bands.flatMap(({ ship, began }) => {
    const one = warShips(t).find(({ id }) => id === ship);
    return one ? [{ ship: one.id, began, spears: spears.splice(0, WAR_SHIPS[one.kind].marines) }] : [];
  });
  const rows = (one: (typeof ships)[number]) => Math.max(0, one.began - one.spears.length);
  const rowers = someMen(
    t,
    ships.reduce((sum, one) => sum + rows(one), 0),
    f.seed,
  );
  return ships.map((one) => ({ ship: one.ship, rowers: rowers.splice(0, rows(one)), spears: one.spears }));
}
/** The first man of the first band, or on the water the first one on board of the first ship: of her spears, if she has some. */
export function captainOf(t: Town): Man | undefined {
  const f = fightOf(t);
  if (!f) return undefined;
  if (f.sea) {
    const [first] = crewsOf(t, f);
    return first?.spears[0] ?? first?.rowers[0];
  }
  return warOf(t)?.bands.find((b) => f.bands.some((o) => o.band === b.id))?.men[0];
}
const isSame = (a: Man, b: Man) =>
  a.home === b.home && a.first === b.first && a.family === b.family && a.trade === b.trade;
function endFight(t: Town, book: WarBook, f: Fight) {
  const raid = book.coming!;
  const month = t.month();
  const goes = book.bands.filter((b) => f.bands.some((o) => o.band === b.id));
  const crews = crewsOf(t, f);
  const called =
    f.bands.reduce((sum, b) => sum + (b.band === undefined ? 0 : b.began), 0) +
    crews.reduce((sum, { rowers, spears }) => sum + rowers.length + spears.length, 0);
  const ours = { called, hurt: 0, died: 0 };
  /** With a surgeon beside the field half as many die, and they are home sooner. */
  const { hurt: heals, months } = hasCare(t) ? FALLEN.care : FALLEN;
  const mostDead = Math.floor(called / FALLEN.mostDead);
  /** Gives those who died. */
  const count = (men: Man[], id: number, fell: number) => {
    const dead: Man[] = [];
    for (const { man, draw } of whoFell(f, men, id, fell)) {
      const fate = textHash(draw, 'fate') % 100;
      if (fate < FALLEN.stand) continue;
      if (fate < FALLEN.stand + heals || ours.died >= mostDead) {
        ours.hurt++;
        book.hurt.push({ home: man.home, until: month + months });
        continue;
      }
      ours.died++;
      book.stone.push({ ...man, month });
      dead.push(man);
    }
    return dead;
  };
  for (const band of goes) {
    const { began, men } = f.bands.find((o) => o.band === band.id)!;
    const fell = began - men;
    const dead = count(band.men.slice(0, began), band.id, fell);
    band.men = band.men.filter((one) => !dead.includes(one));
    for (const piece of Object.keys(band.arms) as (keyof Band['arms'])[])
      band.arms[piece] = Math.max(0, band.arms[piece]! - lostOf(piece, fell, f, band.id));
    handIn(book, band);
    learn(band);
  }
  const served = new Set<Band>();
  for (const { ship: id, rowers, spears } of crews) {
    const at = f.bands.find(({ ship }) => ship === id)!;
    const dead = count([...spears.map(({ band: _, ...man }) => man), ...rowers], id, at.began - at.men);
    // A beaten ship comes home with holes, and the yard mends her first.
    const ship = warShips(t).find((one) => one.id === id);
    if (ship && at.ran) ship.hit = true;
    for (const band of book.bands.filter((one) => spears.some((man) => man.band === one.id))) {
      served.add(band);
      for (const man of dead) {
        const i = band.men.findIndex((one) => isSame(one, man));
        if (i >= 0) band.men.splice(i, 1);
      }
      handIn(book, band);
    }
  }
  for (const band of served) learn(band);
  const fell = fallenOf(f, 1);
  const past: PastRaid = {
    who: raid.who,
    month,
    men: raid.men,
    // Some of them were told to go home, and went.
    how: f.winner === 0 ? 'won' : f.bands.some((b) => b.side === 0 && !b.ran) ? 'home' : 'lost',
    ours,
    theirs: {
      came: f.bands.reduce((sum, b) => sum + (b.side ? b.began : 0), 0),
      fell,
      died: Math.round((fell * (100 - FALLEN.stand - FALLEN.hurt)) / 100),
    },
    ...(f.winner === 0 &&
      f.bands.some((b) => b.side === 0 && b.unit === 'spearman' && !b.ran) && { spears: true as const }),
    ...(f.sea && { sea: true as const }),
    isNew: true,
  };
  if (f.winner === 1) {
    Object.assign(past, takeLoads(t, raid.aim, loadsFor(raid)));
    past.coins = Math.max(0, Math.min(ANSWER.lost.coins, Math.floor(t.state.money / 4)));
    t.state.money -= past.coins;
    note(t, 'raids', -past.coins);
  }
  // One boat was somewhere else all the time.
  const slipped = f.sea ? 0 : slipsBy(raid);
  if (f.winner === 0 && slipped)
    Object.assign(past, takeLoads(t, raid.aim, loadsFor({ ...raid, men: slipped })));
  const aim = t.bld(raid.aim);
  // What they broke out stays open until somebody mends it.
  for (const { tile, left } of f.walls ?? [])
    if (left <= 0) breakWall(t, (f.y + Math.floor(tile / f.wide)) * t.map.size + f.x + (tile % f.wide));
  for (const { x, y, left } of f.towers ?? [])
    if (left <= 0) breakWall(t, tileAt(t, x / FINE - 1, y / FINE - 1));
  delete book.fight;
  delete book.coming;
  book.past.push(past);
  // Also who was called and did not fight.
  callBands(
    t,
    book.bands.filter((b) => b.called),
    false,
  );
  t.revision++;
  openGates(t);
  countVisit(t, book, past);
  if (past.how !== 'won') councilOfBoats(t, past);
  const news = RAID_NEWS[raid.who];
  say(t, `over-${month}`, news.over(past), aim && tileAt(t, aim.x, aim.y));
}
/** The player has read how it ended. */
export function readRaid(t: Town) {
  const last = t.state.freePlay?.war?.past.at(-1);
  if (last) delete last.isNew;
}
export const newRaidReport = (t: Town): PastRaid | undefined => {
  const last = t.state.freePlay?.war?.past.at(-1);
  return last?.isNew ? last : undefined;
};
