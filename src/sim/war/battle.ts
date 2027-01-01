// A fight in the life of a town: how it begins, one tick of it, and what is left of it. While it lasts the calendar stands still. Whether
// somebody watches or not, these are the same steps, so the end is the same. The whole fight lies in the save, and goes on from there.
import { textHash } from '../../data/hash';
import { RAID_NEWS } from '../../data/text/war';
import { ANSWER, BEAT, FALLEN, FIGHT, FINE } from '../../data/war/rules';
import { note } from '../coins';
import { tileAt } from '../ground';
import type { Town } from '../town';
import type { Band, PastRaid, Raid, WarBook } from '../types';
import { callBands, handIn, learn } from './bands';
import { hasCare } from './book';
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
import { isOpenAt, wayTo } from './land';
import { lineUp, lineUpAtWall } from './line';
import { isHungryTown, ourBands, theirBands } from './odds';
import { countVisit } from './quarrel';
import { heldGoal, loadsFor, openGates, say, takeLoads } from './raids';
import { breakWall } from './walls';

export const fightOf = (t: Town): Fight | undefined => t.state.freePlay?.war?.fight;

export function beginFight(t: Town, book: WarBook, raid: Raid, goes: Band[]) {
  // What stands now is used, and nobody gets its coins back.
  t.clearUndo();
  forgetFields(t);
  const ours = ourBands(goes.slice(0, FIGHT.mostBands));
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

/** Who of a band fell: always the same ones for the same fight. */
function whoFell(f: Fight, band: Band, n: number) {
  return band.men
    .map((man, i) => ({ man, draw: textHash(f.seed, band.id, i) }))
    .sort((a, b) => a.draw - b.draw)
    .slice(0, n);
}
/** Half of those who fell lost what they carried. An engine is not carried home by who runs: then they have it. */
const lostOf = (piece: string, fell: number, f: Fight, band: number) =>
  piece !== 'ballistas'
    ? Math.floor(fell / 2)
    : Number(f.winner === 1 && f.bands.some((b) => b.band === band && !!b.ran));
function endFight(t: Town, book: WarBook, f: Fight) {
  const raid = book.coming!;
  const month = t.month();
  const goes = book.bands.filter((b) => f.bands.some((o) => o.band === b.id));
  const called = goes.reduce((sum, b) => sum + b.men.length, 0);
  const ours = { called, hurt: 0, died: 0 };
  /** With a surgeon beside the field half as many die, and they are home sooner. */
  const { hurt: heals, months } = hasCare(t) ? FALLEN.care : FALLEN;
  const mostDead = Math.floor(called / FALLEN.mostDead);
  for (const band of goes) {
    const { began, men } = f.bands.find((o) => o.band === band.id)!;
    const fell = began - men;
    for (const { man, draw } of whoFell(f, band, fell)) {
      const fate = textHash(draw, 'fate') % 100;
      if (fate < FALLEN.stand) continue;
      if (fate < FALLEN.stand + heals || ours.died >= mostDead) {
        ours.hurt++;
        book.hurt.push({ home: man.home, until: month + months });
        continue;
      }
      ours.died++;
      book.stone.push({ ...man, month });
      band.men = band.men.filter((one) => one !== man);
    }
    for (const piece of Object.keys(band.arms) as (keyof Band['arms'])[])
      band.arms[piece] = Math.max(0, band.arms[piece]! - lostOf(piece, fell, f, band.id));
    handIn(book, band);
    learn(band);
  }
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
    isNew: true,
  };
  if (f.winner === 1) {
    Object.assign(past, takeLoads(t, raid.aim, loadsFor(raid)));
    past.coins = Math.max(0, Math.min(ANSWER.lost.coins, Math.floor(t.state.money / 4)));
    t.state.money -= past.coins;
    note(t, 'raids', -past.coins);
  }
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
