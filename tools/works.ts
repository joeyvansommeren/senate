// What the great works do to a town, one line of JSON each time.
// bun tools/works.ts bronze <map 0-3> <trade 0-4> <start>: how long a town of 600 needs for the great bronze, and what it waits for. With
// "saves" at the end he buys nothing that can wait while he saves for a quarry.
// bun tools/works.ts temple <map 0-3> <trade 0-4> <start>: the same for the great temple of Jupiter, from the month in which the town is
// a Municipium.
// bun tools/works.ts bills <map 0-3> <trade 0-4> <start>: what bricks do to a town.
// bun tools/works.ts races <map 0-3> <trade 0-4> <start>: what a theatre and a circus do for homes near and far.
// bun tools/works.ts row <map 0-3> <trade 0-4> <start>: a town that builds all its great works, one after the other.
// bun tools/works.ts large <map 0-3> <trade 0-4> <start> [none]: a town that grows to 1,500 and more, one
// closed street after the other, and builds every great work of its map beside that. "none": the same town without works.
// bun tools/works.ts gift <arch|altar|fountains|boats|ships|sundial|library|basilica|games> <map 0-3> <trade 0-4> <start>: a town with one finished work and the same town
// without it, four years. Nobody pays for it: only what it does is compared.
// The steward plays the same start twice: with the old bills, which take plates and clay, and with the new ones, which take bricks.

import { FIRE } from '../src/data/fire';
import { sizeOf } from '../src/data/footprint';
import { LOAD } from '../src/data/goods';
import { GREAT, GREAT_WORKS, type Great, LIBRARY, STAKES_FROM } from '../src/data/greatWorks';
import { FREE_MAPS } from '../src/data/maps';
import { MODES } from '../src/data/modes';
import { partnersOf } from '../src/data/trade';
import { MONTH, SCHEDULE } from '../src/data/year';
import { archTurn } from '../src/sim/arch';
import { publicWater } from '../src/sim/beautyCare';
import { loadOf } from '../src/sim/errands';
import { idleFountains, waterForWall } from '../src/sim/fountains';
import { greatsOf, isFinished, restOf, whyNotBegin } from '../src/sim/greatWorks';
import {
  distancesFromAll,
  doorsAt,
  doorsOf,
  placeProblem,
  stepsAround,
  tileAt,
  tilesIn,
  waterUsed,
  xyOf,
} from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { landingsInLight } from '../src/sim/lighthouse';
import { quietPlots } from '../src/sim/peace';
import { homesOn } from '../src/sim/rounds';
import { saveTown } from '../src/sim/save';
import { remembersShow } from '../src/sim/shows';
import { homesByHour } from '../src/sim/sundial';
import { Town } from '../src/sim/town';
import { mostExports } from '../src/sim/trade';
import type { Bld } from '../src/sim/types';
import { stagesOf, waterSupply } from '../src/sim/works';
import { actForWork, isTimeFor, middle, placeNear, stake } from '../test/players/bronze';
import { Mayor } from '../test/players/mayor';
import { varied } from '../test/players/starts';
import { Steward, TRADES } from '../test/players/steward';

const [what, ...numbers] = process.argv.slice(2);
const [mapAt = 0, tradeAt = 0, start = 0] = numbers.map(Number);
const YEARS = 10;
const INCOME = ['taxes', 'sold', 'gold', 'rewards', 'wages', 'upkeep', 'bought'] as const;

function play(brick: boolean) {
  MODES.freePlay.brickBills = brick;
  const player = new Steward(FREE_MAPS[mapAt], Object.values(TRADES)[tradeAt]);
  const { t } = player;
  varied(t, start);
  const people: number[] = [];
  let [coins, plates, floors] = [0, 0, 0];
  const done: Record<string, number> = {};
  for (let i = 0; i < YEARS * 12 * MONTH; i++) {
    if (t.state.tick % player.ways.pause === 0) player.act();
    t.step();
    t.news = [];
    if (t.state.tick % MONTH !== SCHEDULE.taxes) continue;
    coins += INCOME.reduce((sum, kind) => sum + (t.state.coins?.[kind]?.at(-2) ?? 0), 0);
    for (const b of t.state.blds) {
      if (b.kind === 'plot' && b.live && t.month() > (YEARS - 3) * 12) {
        floors += b.floors;
        if (b.got.goods > 0) plates += b.floors;
      }
      if (b.work && b.kind !== 'conduit' && b.work.done === stagesOf(t, b).length) done[b.kind] ??= t.month();
    }
    if (t.month() % 24 === 0) people.push(countPeople(t));
  }
  const stages = t.state.blds.reduce((sum, b) => sum + (b.work && b.kind !== 'conduit' ? b.work.done : 0), 0);
  return {
    people,
    coins: Math.round(coins / YEARS),
    chest: Math.round(t.state.money),
    plates: Math.round((100 * plates) / Math.max(1, floors)),
    stages,
    done,
    yard: t.state.blds.some((b) => b.kind === 'brickyard'),
  };
}
/** A town of about 600 decides to have the bronze, or a Municipium the temple: years until it stands, and what it waited for, in
 * months. */
function one(kind: Great) {
  const isTemple = kind === 'greatTemple';
  const SIZE = isTemple ? 900 : 600;
  const player = new Steward(FREE_MAPS[mapAt], Object.values(TRADES)[tradeAt], { people: SIZE + 60 });
  const { t } = player;
  varied(t, start);
  let from: number | undefined;
  let chest = 0;
  const saves = process.argv.includes('saves');
  const waits: Record<string, number> = {};
  const stages: number[] = [];
  while (t.month() < 40 * 12) {
    if (isTemple && t.state.tick % MONTH === 0 && isTimeFor(t, STAKES_FROM)) stake(player, kind);
    if (from === undefined && t.state.tick % MONTH === 0 && isTimeFor(t, isTemple ? 750 : SIZE)) {
      if (isTemple && (t.state.freePlay!.rank ?? 0) < GREAT.greatTemple.rank!) {
        player.act();
        t.step();
        t.news = [];
        continue;
      }
      from = t.state.tick;
      chest = Math.round(t.state.money);
    }
    if (t.state.tick % player.ways.pause === 0 && !(from !== undefined && actForWork(player, kind, saves)))
      player.act();
    t.step();
    t.news = [];
    const b = greatsOf(t)[0];
    if (from === undefined || !b) continue;
    const why = b.work!.running ? (restOf(t, b)?.why ?? 'works') : 'begins';
    const key = why === 'goods' ? `goods ${restOf(t, b)!.good}` : why;
    waits[key] = (waits[key] ?? 0) + 1 / MONTH;
    if (b.work!.done > stages.length) stages.push(Number(((t.state.tick - from) / MONTH / 12).toFixed(2)));
    if (isFinished(b)) break;
  }
  const rounded = Object.fromEntries(Object.entries(waits).map(([why, n]) => [why, Math.round(n)]));
  return {
    map: mapAt,
    trade: tradeAt,
    start,
    at: from === undefined ? null : Number((from / MONTH / 12).toFixed(1)),
    chest,
    stages,
    waits: rounded,
    people: countPeople(t),
    money: Math.round(t.state.money),
    quarry: t.listOf('quarry', ['quarry']).length,
  };
}
/** The same town of about 1,000 six times, from the same day: with nothing, with a circus, with half a theatre (benches on a slope),
 * with a finished one, and each of these beside a circus. Six years later: in how many months of a hundred did a home have something to remember, near the theatre and far from it, how
 * often did a home lose a step, and what did the days cost? Nobody pays for the buildings: only their hooks are compared. */
function races() {
  const player = new Steward(FREE_MAPS[mapAt], Object.values(TRADES)[tradeAt], { people: 1040 });
  varied(player.t, start);
  while (player.t.month() < 20 * 12 && countPeople(player.t) < 1000) {
    if (player.t.state.tick % player.ways.pause === 0) player.act();
    player.t.step();
    player.t.news = [];
  }
  const { t: grown } = player;
  const at = middle(grown);
  grown.state.money = 20000;
  const theatre = placeNear(player, 'theatre', at);
  const circus = placeNear(player, 'circus', at);
  if (!theatre || !circus) return { map: mapAt, trade: tradeAt, start, no: theatre ? 'circus' : 'theatre' };
  const far = distancesFromAll(grown, doorsOf(grown, theatre));
  const steps = (b: Bld) => Math.min(...doorsOf(grown, b).map((door) => far.stepsTo(door)));
  const isFar = new Map(
    grown.state.blds.filter((b) => b.live && b.kind === 'plot').map((b) => [b.id, steps(b) > 44]),
  );
  const live = (stages: number, hasCircus: boolean) => {
    const t = new Town(grown.map, structuredClone(grown.state));
    const [play, race] = [t.bld(theatre.id)!, t.bld(circus.id)!];
    Object.assign(play, { site: 0 });
    Object.assign(play.work!, { done: stages, running: false, ticksLeft: 0, got: {} });
    if (stages > 1) play.theatre!.seats = 'wood';
    if (stages > 3) Object.assign(play.theatre!, { statue: 'actor', front: 'street' });
    race.work!.done = hasCircus ? 5 : 0;
    t.rebuild(true);
    const glad = { near: 0, far: 0 };
    const all = { near: 0, far: 0 };
    let lost = 0;
    let days = 0;
    let step = new Map(t.state.blds.map((b) => [b.id, b.q]));
    for (let i = 0; i < 6 * 12 * MONTH; i++) {
      t.step();
      t.news = [];
      if (t.state.tick % MONTH !== SCHEDULE.taxes) continue;
      days -= t.state.coins?.works?.at(-2) ?? 0;
      for (const b of t.state.blds) {
        if (b.kind !== 'plot' || !b.live || !isFar.has(b.id)) continue;
        const where = isFar.get(b.id) ? 'far' : 'near';
        all[where]++;
        if (remembersShow(t, b)) glad[where]++;
        if (b.q < (step.get(b.id) ?? 0)) lost++;
      }
      step = new Map(t.state.blds.map((b) => [b.id, b.q]));
    }
    const part = (where: 'near' | 'far') => Math.round((100 * glad[where]) / Math.max(1, all[where]));
    return { near: part('near'), far: part('far'), lost, days, people: countPeople(t) };
  };
  const count = [...isFar.values()].filter(Boolean).length;
  return {
    map: mapAt,
    trade: tradeAt,
    start,
    homes: isFar.size,
    farHomes: count,
    nothing: live(0, false),
    circus: live(0, true),
    small: live(2, false),
    smallAndCircus: live(2, true),
    theatre: live(4, false),
    both: live(4, true),
  };
}
/** One town that wants all three, one after the other: the bronze from 600 people on, then the temple, then the circus. */
function row() {
  const kinds = (['greatBronze', 'greatTemple', 'circus'] as const).filter((kind) =>
    GREAT[kind].maps.includes(FREE_MAPS[mapAt].key),
  );
  const player = new Steward(FREE_MAPS[mapAt], Object.values(TRADES)[tradeAt], { people: 1240 });
  const { t } = player;
  varied(t, start);
  const done: Record<string, number> = {};
  const began: Record<string, number> = {};
  const year = () => Number((t.month() / 12).toFixed(1));
  while (t.month() < 40 * 12 && Object.keys(done).length < kinds.length) {
    if (t.state.tick % MONTH === 0 && isTimeFor(t, STAKES_FROM))
      for (const kind of kinds) stake(player, kind);
    const next = kinds.find((kind) => !done[kind])!;
    const b = greatsOf(t).find((one) => one.kind === next);
    const isTime = isTimeFor(t, next === 'greatBronze' ? 600 : GREAT[next].people);
    if (t.state.tick % player.ways.pause === 0 && !(isTime && b && actForWork(player, next, true)))
      player.act();
    t.step();
    t.news = [];
    if (b?.work?.running) began[next] ??= year();
    if (b && isFinished(b)) done[next] = year();
  }
  const staked = greatsOf(t).map(({ kind }) => kind);
  return {
    map: mapAt,
    trade: tradeAt,
    start,
    began,
    done,
    staked,
    // Why the last one does not go on.
    waits: greatsOf(t)
      .filter((one) => !isFinished(one))
      .map(
        (one) =>
          `${one.kind} ${one.work!.done}: ${JSON.stringify(restOf(t, one)) ?? whyNotBegin(t, one, GREAT[one.kind as Great].stages[one.work!.done].asks?.[0])}`,
      ),
    people: countPeople(t),
    money: Math.round(t.state.money),
  };
}
/** The works in the order in which a sensible player takes them: the small ones first. */
const ORDER: Great[] = [...GREAT_WORKS];
async function large() {
  const map = FREE_MAPS[mapAt];
  const isBare = process.argv.includes('none');
  // For two maps there is a mayor with a plan for 2,500 people. He takes over after three years, as in test/big-growth.test.ts. When
  // his list is done the steward goes on beside him. On the others the steward looks for land himself.
  const hasMayor = mapAt < 2;
  // The list of the mayor has no eye for a warm roof.
  if (hasMayor) MODES.freePlay.fire = false;
  const steward = new Steward(
    map,
    Object.values(TRADES)[tradeAt],
    hasMayor ? { people: 500, wantsComfort: false, hearsCouncil: false } : { people: 2400, spreads: true },
  );
  const { t } = steward;
  varied(t, start);
  let mayor: Mayor | undefined;
  const skipped: string[] = [];
  let waiting = { goal: '', since: 0 };
  /** Two plans in one town: where another one has built, or where nothing has moved for a year with coins in the chest, he leaves that
   * thing out. */
  const goOn = () => {
    try {
      mayor!.act();
    } catch {
      skipped.push(`${t.month()} ${mayor!.next} x ${mayor!.skip()}`);
    }
    if (mayor!.next !== waiting.goal || t.state.money < 900)
      waiting = { goal: mayor!.next, since: t.month() };
    else if (t.month() - waiting.since > 12 && mayor!.next !== 'done') skipped.push(mayor!.skip());
  };
  let turn = 0;
  const kinds = isBare ? [] : ORDER.filter((kind) => GREAT[kind].maps.includes(map.key));
  const began: Record<string, number> = {};
  const done: Record<string, number> = {};
  const people: number[] = [];
  const chest: number[] = [];
  const waits: Record<string, number> = {};
  const year = () => Number((t.month() / 12).toFixed(1));
  let rank4 = 0;
  while (t.month() < 35 * 12 && !t.state.freePlay!.ruined) {
    if (hasMayor && t.month() === 36 && !mayor) {
      mayor = new Mayor(t);
      steward.ways.keeps = mayor.ground;
    }
    if (t.state.tick % MONTH === 0) {
      if (isTimeFor(t, STAKES_FROM) && !hasMayor === !mayor)
        for (const kind of kinds) stakeFor(steward, kind);
      // The steward's own towns are a Municipium after six to nine years, with a Comfortable street. The list of the mayor has none, so
      // his town gets that rank for nothing after ten. Only the temple asks for it.
      if (mayor && t.month() === 120) t.state.freePlay!.rank = 4;
      if (!rank4 && (t.state.freePlay!.rank ?? 0) >= 4) rank4 = year();
      if (t.month() % 24 === 0) {
        people.push(countPeople(t));
        chest.push(Math.round(t.state.money));
      }
    }
    const works = greatsOf(t);
    const running = works.find((b) => b.work!.running);
    const next =
      running?.kind ??
      kinds.find((kind) => {
        const b = works.find((one) => one.kind === kind);
        const { asks } = GREAT[kind].stages[b?.work?.done ?? 0] ?? {};
        return b && !isFinished(b) && !whyNotBegin(t, b, asks?.[0]);
      });
    if (t.state.tick % steward.ways.pause === 0) {
      if (mayor) steward.ways.wantsComfort = true;
      const wants = next ?? (isTimeFor(t, 450) ? kinds.find((kind) => !done[kind]) : undefined);
      const isBusy =
        !!wants &&
        // The town goes first: he begins and buys only when there is something in the chest.
        (!!running || (t.state.money >= 600 && isTimeFor(t, hasMayor ? 1200 : 600))) &&
        works.some(({ kind }) => kind === wants) &&
        actForWork(steward, wants as Great, true);
      if (!isBusy) {
        if (!mayor) steward.act();
        else if (mayor.next !== 'done') goOn();
        else turn++ % 2 ? steward.act() : goOn();
      }
    }
    t.step();
    t.news = [];
    for (const b of greatsOf(t)) {
      if (b.work!.running) began[b.kind] ??= year();
      if (isFinished(b)) done[b.kind] ??= year();
    }
    if (running) {
      const why = restOf(t, running);
      const key = why ? (why.good ?? why.why) : 'works';
      waits[key] = (waits[key] ?? 0) + 1 / MONTH;
    }
    if (kinds.length && kinds.every((kind) => done[kind]) && t.month() > 25 * 12) break;
  }
  if (process.env.SAVE) await Bun.write(process.env.SAVE, saveTown(t));
  return {
    map: map.key,
    trade: tradeAt,
    start,
    bare: isBare,
    rank4,
    people: [...people, countPeople(t)],
    chest: [...chest, Math.round(t.state.money)],
    began,
    done,
    waits: Object.fromEntries(Object.entries(waits).map(([why, n]) => [why, Math.round(n)])),
    left: greatsOf(t)
      .filter((b) => !isFinished(b))
      .map(
        (b) =>
          `${b.kind} ${b.work!.done} ${JSON.stringify(restOf(t, b)) ?? whyNotBegin(t, b, GREAT[b.kind as Great].stages[b.work!.done].asks?.[0])}`,
      ),
    water: [Math.round(waterUsed(t)), waterSupply(t)],
    streets: steward.layout.loops.length,
    did: mayor?.next ?? steward.did,
    skipped,
    year: year(),
  };
}
/** The arch wants a straight street from the gate, and any other work a free place. */
function stakeFor(hand: Steward, kind: Great): boolean {
  const { t } = hand;
  if (greatsOf(t).some((b) => b.kind === kind)) return true;
  return kind === 'greatArch' ? !!placeArch(t, hand.isKept) : stake(hand, kind);
}
function placeArch(t: Town, isKept: (tile: number) => boolean): Bld | undefined {
  let best: { x: number; y: number; front: number; far: number } | undefined;
  const [gx, gy] = xyOf(t, t.map.gate);
  for (let tile = 0; tile < t.map.size ** 2; tile++) {
    const front = archTurn(t, tile);
    if (front === undefined) continue;
    const [i, j] = xyOf(t, tile);
    const far = Math.hypot(i - gx, j - gy);
    if (best && far >= best.far) continue;
    for (const side of [1, 2]) {
      const [x, y] = front ? [i, j - side] : [i - side, j];
      if (placeProblem(t, 'greatArch', x, y, undefined, undefined, front)) continue;
      const piers = tilesIn(t, x, y, sizeOf({ kind: 'greatArch', front })).filter(
        (one) => !t.state.roads[one],
      );
      if (!piers.some(isKept)) best = { x, y, front, far };
    }
  }
  return best && (t.place('greatArch', best.x, best.y, undefined, best.front) ?? undefined);
}
const GIFTS: Record<string, Great> = {
  arch: 'greatArch',
  altar: 'peaceAltar',
  fountains: 'fountainWall',
  boats: 'lighthouse',
  ships: 'lighthouse',
  sundial: 'greatSundial',
  library: 'library',
  basilica: 'forum',
  games: 'amphitheatre',
};
/** The best place that the tool shows a player: the most homes beside it or in reach of it. The arch stands as near to the gate as it can. */
function placeBest(t: Town, kind: Great, isKept: (tile: number) => boolean): Bld | undefined {
  if (kind === 'greatArch') return placeArch(t, isKept);
  let best: { x: number; y: number; worth: number } | undefined;
  for (let y = 0; y < t.map.size; y++)
    for (let x = 0; x < t.map.size; x++) {
      if (placeProblem(t, kind, x, y)) continue;
      const tiles = tilesIn(t, x, y, sizeOf({ kind }));
      if (tiles.some(isKept)) continue;
      const reach = ({ fountainWall: 16, library: LIBRARY.walk } as Partial<Record<Great, number>>)[kind];
      const near = reach && stepsAround(t, doorsAt(t, x, y, sizeOf({ kind })), reach);
      const worth = near
        ? homesOn(t, [...near.keys()]).size
        : kind === 'lighthouse'
          ? 1 + landingsInLight(t, x, y).length
          : ['greatSundial', 'forum', 'amphitheatre'].includes(kind)
            ? 1
            : quietPlots(t, { kind, x, y }).filter((b) => b.kind === 'plot').length;
      if (!best || worth > best.worth) best = { x, y, worth };
    }
  return best?.worth ? (t.place(kind, best.x, best.y) ?? undefined) : undefined;
}
function gift() {
  const kind = GIFTS[numbers[0]];
  const [map, trade, from] = numbers.slice(1).map(Number);
  // The arch is for a town that still grows. The others stand among homes that are there.
  const grows = kind === 'greatArch';
  const player = new Steward(FREE_MAPS[map], Object.values(TRADES)[trade], { people: 1040 });
  varied(player.t, from);
  const isReady = () => countPeople(player.t) >= (grows ? 600 : 900);
  while (player.t.month() < 20 * 12 && !isReady()) {
    if (player.t.state.tick % player.ways.pause === 0) player.act();
    player.t.step();
    player.t.news = [];
  }
  // Its needle needs a quay. Both towns have it.
  if (kind === 'greatSundial' && !player.t.listOf('quay', ['quay']).length) {
    const quay = placeNear(player, 'quay', middle(player.t));
    if (quay) quay.site = 0;
    player.t.rebuild(true);
  }
  // This one wants a street and no homes near it.
  const b =
    kind === 'amphitheatre'
      ? placeNear(player, kind, middle(player.t))
      : placeBest(player.t, kind, player.isKept);
  const at = { kind, map, trade, from, month: player.t.month(), ready: isReady() };
  if (!b) return { ...at, no: 'place' };
  if (kind === 'fountainWall' && waterSupply(player.t) - publicWater(player.t) < waterForWall(player.t, b))
    return { ...at, no: 'water' };
  const saved = structuredClone(player.t.state);
  const live = (isThere: boolean) => {
    const t = new Town(FREE_MAPS[map], structuredClone(saved));
    const work = t.bld(b.id)!.work!;
    if (isThere) {
      Object.assign(work, { done: GREAT[kind].stages.length, inUse: true });
      work.answer = GREAT[kind].stages.find(({ asks, sets }) => asks && !sets)?.asks?.[0];
      if (numbers[0] === 'ships') work.answer = 'ships';
    }
    t.rebuild(true);
    // The same player goes on in both towns.
    const own = Object.assign(Object.create(Object.getPrototypeOf(player)), player) as Steward;
    // Each with a memory of his own.
    for (const [key, value] of Object.entries(own))
      if (value instanceof Map || value instanceof Set || Array.isArray(value))
        Object.assign(own, { [key]: structuredClone(value) });
    own.t = t;
    const people: number[] = [];
    let walkers = 0;
    let [coins, lost, best, homes, came, sold, full, fine, hot, fish] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    let step = new Map(t.state.blds.map((one) => [one.id, one.q]));
    for (let i = 0; i < 4 * 12 * MONTH; i++) {
      // The panel of the wall says which small ones are idle, and he takes them away.
      if (isThere && kind === 'greatSundial' && t.state.tick % MONTH === 400)
        walkers = Math.max(walkers, homesByHour(t).filter(({ at }) => at.baths !== undefined).length);
      if (isThere && kind === 'fountainWall' && t.state.tick % MONTH === 400)
        for (const one of idleFountains(t)) t.remove(tileAt(t, one.x, one.y));
      if (t.state.tick % own.ways.pause === 0) own.act();
      t.step();
      came += t.news.filter(({ what }) => what === 'move').length;
      t.news = [];
      if (t.state.tick % MONTH !== SCHEDULE.taxes) continue;
      coins += INCOME.reduce((sum, one) => sum + (t.state.coins?.[one]?.at(-2) ?? 0), 0);
      fish += t.state.flows.fish?.made.at(-2) ?? 0;
      for (const one of t.state.blds) {
        if (one.kind !== 'plot' || !one.live) continue;
        homes++;
        if (one.q >= 3) best++;
        if (one.q >= 4) fine++;
        if ((one.heat ?? 0) >= FIRE.hot) hot++;
        if (one.q < (step.get(one.id) ?? 0)) lost++;
      }
      step = new Map(t.state.blds.map((one) => [one.id, one.q]));
      if (t.month() % 12 === 0) people.push(countPeople(t));
      if (t.month() % 12 !== 9) continue;
      // December: what the year has sold, and was the limit in the way?
      const out = partnersOf(t.map).reduce(
        (sum, one) =>
          sum + Object.values(t.state.freePlay!.trade.done[one]?.sold ?? {}).reduce((a, n) => a + n, 0),
        0,
      );
      sold += out / LOAD / 4;
      if (out / LOAD > mostExports(t) - 1) full++;
    }
    const idle = t.state.blds.filter((one) => one.kind === 'fountain' && !loadOf(t, one.id)).length;
    return {
      people,
      coins: Math.round(coins / 4),
      lost,
      comfortable: Math.round((100 * best) / Math.max(1, homes)),
      handsome: Math.round((1000 * fine) / Math.max(1, homes)) / 10,
      hot,
      burnt: t.state.freePlay!.ruins?.length ?? 0,
      came,
      sold: Math.round(sold),
      full,
      idle,
      ...(kind === 'fountainWall' && { load: loadOf(t, b.id) }),
      water: waterSupply(t) - publicWater(t),
      fish: Math.round(fish / 4),
      baths: t.state.blds.filter((one) => one.kind === 'baths' || one.kind === 'largeBaths').length,
      ...(kind === 'greatSundial' && { further: walkers }),
      ...(kind === 'peaceAltar' && { quiet: t.peace.size }),
    };
  };
  return { ...at, without: live(false), with: live(true) };
}
const WAYS: Record<string, () => object> = {
  bronze: () => one('greatBronze'),
  temple: () => one('greatTemple'),
  bills: () => ({ map: mapAt, trade: tradeAt, start, old: play(false), new: play(true) }),
  races,
  row,
  large,
  gift,
};
console.log(JSON.stringify(await WAYS[what]()));
