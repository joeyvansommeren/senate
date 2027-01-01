// What must always be true of vines, olive trees and their presses.
import { ROOM } from '../src/data/goods';
import { GROVE, PLANTS, PRESSES } from '../src/data/vines';
import { MONTH, SCHEDULE } from '../src/data/year';
import { pieceAt } from '../src/sim/beautyLayout';
import { today } from '../src/sim/calendar';
import { dug } from '../src/sim/ditchLine';
import { fieldAt } from '../src/sim/fieldLand';
import { mostGift } from '../src/sim/gods';
import { doorsOf, isJoined } from '../src/sim/ground';
import { isNearPress } from '../src/sim/groveLand';
import { ageOf, bearing, isPress, plantGround, plantOf, plantsOf } from '../src/sim/groves';
import { monthsFrom } from '../src/sim/seasons';
import type { Town } from '../src/sim/town';
import type { Grove, Plant } from '../src/sim/types';
import { type Law, Line, Watch } from './law';

const grovesOf = (t: Town) =>
  Object.entries(t.state.freePlay?.groves ?? {}).map(([tile, one]) => [Number(tile), one] as const);
const isFor = (t: Town) => !!t.rules.vines;

/** Each plant belongs to one press of its kind that is near enough, and the press knows it. */
export const GROVE_LAND: Law = {
  name: 'plants',
  when: 'tick',
  isFor,
  *wrong(t) {
    const count = new Map<number, number>();
    const groves = t.state.freePlay?.groves ?? {};
    for (const key in groves) {
      const tile = Number(key);
      const { plant, press } = groves[tile];
      if (!press) continue;
      const b = t.bld(press);
      if (!b || !isPress(b) || plantOf(b) !== plant) yield `the ${plant} on ${tile} belongs to no press`;
      else if (!isNearPress(t, b, tile)) yield `the ${plant} on ${tile} is too far from its press`;
      else if (!plantsOf(t, press).includes(tile)) yield `press ${press} has forgotten the plant on ${tile}`;
      count.set(press, (count.get(press) ?? 0) + 1);
    }
    for (const b of t.listOf('presses', PRESSES)) {
      const [own, known] = [count.get(b.id) ?? 0, plantsOf(t, b.id).length];
      if (own !== known) yield `press ${b.id} has ${own} plants and knows ${known}`;
      if (own > GROVE.most) yield `press ${b.id} has ${own} plants`;
    }
  },
};

type Life = Pick<Grove, 'plant' | 'since' | 'picked'>;
interface Lives {
  watch: Watch;
  month: number;
  plants: Map<number, Life>;
  /** Tile and plant -> the most months that such a plant has stood there. */
  lived: Map<string, number>;
  /** Tile, plant and season of everything that was picked. */
  picked: Set<string>;
}
const livesOf = (t: Town) =>
  new Map(grovesOf(t).map(([tile, { plant, since, picked }]) => [tile, { plant, since, picked } as Life]));
/** Do all plants stand as they did at the last look? Most ticks change nothing, and then nothing has to be asked. */
function isStill(t: Town, before: ReadonlyMap<number, Life>) {
  const groves = t.state.freePlay?.groves ?? {};
  let count = 0;
  for (const tile in groves) {
    const [one, old] = [groves[tile], before.get(Number(tile))];
    if (!old || old.since !== one.since || old.picked !== one.picked || old.plant !== one.plant) return false;
    count++;
  }
  return count === before.size;
}
/** The first month of the season that goes on now, or undefined outside of it. */
function seasonNow(t: Town, plant: Plant) {
  const { picks } = PLANTS[plant];
  const { month } = today(t);
  return picks.includes(month) ? t.month() - monthsFrom(picks[0], month) : undefined;
}
const hasSomething = (t: Town, tile: number) =>
  !!t.buildingAt[tile] || !!t.state.roads[tile] || dug(t, tile) || !!pieceAt(t, tile) || !!fieldAt(t, tile);

/** A plant stands until the player takes it away, and grows older by the months that pass. Nothing else may make it younger or
 * older, take its harvest away, or give it a second one. */
export const GROVE_LIFE: Law<Lives> = {
  name: 'life',
  when: 'tick',
  isFor,
  begin: (t) => ({
    watch: new Watch(t),
    month: t.month(),
    plants: livesOf(t),
    lived: new Map(grovesOf(t).map(([tile, { plant }]) => [`${tile} ${plant}`, ageOf(t, tile)])),
    picked: new Set(
      grovesOf(t).flatMap(([tile, { plant, picked }]) =>
        picked === undefined ? [] : [`${tile} ${plant} ${picked}`],
      ),
    ),
  }),
  *wrong(t, kept) {
    const happened = kept.watch.look(t);
    if (t.month() === kept.month && isStill(t, kept.plants)) return;
    const now = livesOf(t);
    const passed = t.month() - kept.month;
    const isPlayer = happened === 'act' || happened === 'undo';
    for (const [tile, { plant }] of kept.plants)
      if (!now.has(tile) && !isPlayer && !hasSomething(t, tile))
        yield `the ${plant} on ${tile} is gone, and nobody took it`;
    for (const [tile, { plant, since, picked }] of now) {
      const what = `the ${plant} on ${tile}`;
      const key = `${tile} ${plant}`;
      const old = kept.plants.get(tile);
      const isSame = old?.plant === plant && old.since === since;
      const age = t.month() - since;
      const lived = (kept.lived.get(key) ?? 0) + (old?.plant === plant ? passed : 0);
      const season = seasonNow(t, plant);
      if (!isSame && !isPlayer)
        yield old
          ? `${what} was planted in month ${old.since}, and now in ${since}`
          : `${what} came from nowhere`;
      else if (!isSame && happened === 'act' && (age || picked !== undefined))
        yield `${what} is new and ${age} months old`;
      else if (age > lived) yield `${what} is ${age} months old and stood there for ${lived}`;
      if (isSame && picked !== old.picked) {
        const pick = `${key} ${picked}`;
        if (happened !== 'time' || picked !== season)
          yield `${what} was picked in ${old.picked}, and now in ${picked}`;
        else if (kept.picked.has(pick)) yield `${what} was picked twice in one season`;
        kept.picked.add(pick);
      }
      // Undo brings it back. What was picked of it this season does not hang there again.
      if (
        !isSame &&
        happened === 'undo' &&
        season !== undefined &&
        picked !== season &&
        kept.picked.has(`${key} ${season}`) &&
        bearing(plant, season - since)
      )
        yield `${what} was picked this season, and Undo hung the fruit on it again`;
      // Who is planted anew begins at nothing. Undo may still bring the old one back, so the most of both counts.
      kept.lived.set(key, Math.max(age, lived));
    }
    kept.plants = now;
    kept.month = t.month();
  },
};

interface Jars {
  watch: Watch;
  plants: Map<number, Grove>;
  /** Press -> its closed jars at the last look, also of one that is gone. */
  jars: Map<number, number>;
  there: Set<number>;
  made: Record<Plant, Line>;
  before: Record<Plant, number>;
}
const closedOf = (t: Town) =>
  new Map(t.listOf('presses', PRESSES).map((b) => [b.id, b.press?.jars ?? 0] as const));
const PLANT_KINDS = ['vine', 'olive'] as const;
/** Wine and oil come from the fruit that was just picked and from nothing else, all of it, and wine stays in its jars until
 * they are opened. A jar goes only with its house. */
export const GROVE_JARS: Law<Jars> = {
  name: 'jars',
  when: 'tick',
  isFor,
  begin: (t) => ({
    watch: new Watch(t),
    plants: new Map(grovesOf(t).map(([tile, one]) => [tile, { ...one }])),
    jars: closedOf(t),
    there: new Set(closedOf(t).keys()),
    made: {
      vine: new Line(t.state.tick, (s) => s.flows.wine?.made, t.state),
      olive: new Line(t.state.tick, (s) => s.flows.oil?.made, t.state),
    },
    before: { vine: 0, olive: 0 },
  }),
  *wrong(t, kept) {
    const happened = kept.watch.look(t);
    // What each press picked since the last look, in units of a year with full care.
    const fruit = new Map<number, number>();
    const isSame = isStill(t, kept.plants);
    for (const [tile, { plant, press, since, picked }] of isSame ? [] : grovesOf(t)) {
      const old = kept.plants.get(tile);
      if (happened !== 'time' || picked === undefined || old?.since !== since || picked === old.picked)
        continue;
      const units = PLANTS[plant].units * plantGround(t, tile) * bearing(plant, picked - since);
      fruit.set(press, (fruit.get(press) ?? 0) + units);
    }
    const come = { vine: 0, olive: 0 };
    for (const plant of PLANT_KINDS) {
      const total = kept.made[plant].follow(t);
      come[plant] = total - kept.before[plant];
      kept.before[plant] = total;
    }
    const isOpening = today(t).month === GROVE.opens;
    const closed = closedOf(t);
    let opened = 0;
    let oil = 0;
    for (const [id, jars] of closed) {
      const old = kept.jars.get(id) ?? 0;
      const got = fruit.get(id) ?? 0;
      const isWine = plantOf(t.bld(id)!) === 'vine';
      if (!Number.isInteger(jars) || jars < 0 || (jars && !isWine)) yield `press ${id} has ${jars} jars`;
      if (!isWine) oil += got;
      else if (jars < old) {
        opened += old - jars;
        // A press that Undo brings back slept through the months, and the opening may be among them.
        const isBack = happened === 'undo' && !kept.there.has(id);
        if (!isBack && !(happened === 'time' && isOpening))
          yield `${old - jars} jars of press ${id} are gone or open too early`;
      } else if (jars - old > got + 1) yield `press ${id} has ${jars - old} new jars from grapes for ${got}`;
      else if (jars - old < got * GROVE.wild - 1)
        yield `press ${id} has ${jars - old} new jars, and its people picked grapes for ${got}`;
      if (jars && isOpening && t.state.tick % MONTH > SCHEDULE.fieldAt)
        yield `press ${id} still has ${jars} closed jars`;
      kept.jars.set(id, jars);
      const { kind, stock } = t.bld(id)!;
      const { good } = PLANTS[plantOf({ kind })];
      if ((stock[good] ?? 0) > ROOM[kind]![good]!) yield `press ${id} holds ${stock[good]} ${good}`;
    }
    kept.there = new Set(closed.keys());
    if (!isSame) kept.plants = new Map(grovesOf(t).map(([tile, one]) => [tile, { ...one }]));
    // Minerva adds her part when the jars are opened and when the mill turns, as far as the yard has room.
    if (come.vine < opened || come.vine > opened + mostGift(t, 'wine', opened))
      yield `${come.vine} wine came from ${opened} open jars`;
    // The bits of a unit wait in each press for the next tree.
    const presses = t.listOf('presses', PRESSES).length;
    const most = oil + presses;
    if (come.olive > most + mostGift(t, 'oil', most) || come.olive < oil * GROVE.wild - presses)
      yield `${come.olive} oil came from olives for ${oil}`;
  },
};

/** Nobody works, and nobody is paid, where no cart can come. A ferry without its crew is no road. */
export const GROVE_ROAD: Law<{ watch: Watch; done: Map<number, string> }> = {
  name: 'road',
  when: 'tick',
  isFor,
  begin: (t) => ({ watch: new Watch(t), done: new Map() }),
  *wrong(t, kept) {
    const happened = kept.watch.look(t);
    for (const b of t.listOf('presses', PRESSES)) {
      const { tended = 0, work = 0, jars = 0, bits = 0 } = b.press ?? {};
      const done = [tended, work, jars, bits].join();
      const isNew = happened === 'time' && kept.done.has(b.id) && kept.done.get(b.id) !== done;
      kept.done.set(b.id, done);
      // On the first of a month the books are cleared and the jars opened, and that is no work.
      const isWork = isNew && (tended > 0 || work > 0) && t.state.tick % MONTH > SCHEDULE.fieldAt;
      if (isWork && !isJoined(t, [t.map.gate], doorsOf(t, b), true))
        yield `people work in press ${b.id}, and no cart can come`;
    }
  },
};
