// Some choices come only once in years. Start the random player at those choices, with no inherited Undo.

import { BREWER } from '../src/data/beer';
import { BUILDINGS } from '../src/data/buildings';
import { TIMBER_LASTS, TIMBER_WARNS } from '../src/data/crossings';
import { NEWS } from '../src/data/events';
import { LOAD, ROOM } from '../src/data/goods';
import { mapOf, VALLEY } from '../src/data/maps';
import { BLOCK_WORK } from '../src/data/rockFields';
import { DEEP } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { pinFamily } from '../src/sim/annals';
import { today } from '../src/sim/calendar';
import { canAnswerCouncil, councilOf, refuseCouncil } from '../src/sim/council';
import { crossingLine, isBank, stride } from '../src/sim/crossingLine';
import { deckOf, stepCrossings } from '../src/sim/crossingSites';
import { buildCrossing } from '../src/sim/crossings';
import { doorsOf, gapTo, tilesIn, xyOf } from '../src/sim/ground';
import { reachOf } from '../src/sim/pit';
import { hasPits, isPit, nextTile, sidesOf } from '../src/sim/pitLand';
import { bestFaces, buildQuarry, proposeQuarry, yardNear } from '../src/sim/quarryPlan';
import { burnDown } from '../src/sim/ruins';
import { loadTown, saveTown } from '../src/sim/save';
import { spotFor } from '../src/sim/spots';
import { guide } from '../src/sim/story';
import { paintNext } from '../src/sim/story/wall';
import { buildTheatre, goodSlopes, proposeTheatre } from '../src/sim/theatrePlan';
import { Town } from '../src/sim/town';
import { orderOfYear } from '../src/sim/townOrder';
import type { Bld, Kind, MapDef } from '../src/sim/types';
import { stagesOf } from '../src/sim/works';
import { playEpisode } from '../test/players/diary';
import { LOOP, STAR } from '../test/players/plans';
import { newPlayer } from '../test/players/player';
import { varied } from '../test/players/starts';
import { Steward, TRADES } from '../test/players/steward';
import { checkTruths } from './random-truths';

export function dice(seed: number) {
  let n = seed >>> 0;
  const roll = (max: number) => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return Math.floor((n / 2 ** 32) * max);
  };
  return Object.assign(roll, { seed: () => n });
}

// A real opening, once per run. Start again from a save, with no inherited Undo history.
export function councilStarts() {
  let order: string | undefined;
  const player = new Steward(VALLEY, TRADES.mixed, { hearsCouncil: false });
  const { t } = player;
  while (!canAnswerCouncil(t)) {
    if (t.month() > 144) throw Error('No council meeting in twelve years');
    if (!order && orderOfYear(t)?.state === 'asked') order = saveTown(t);
    if (t.state.tick % player.ways.pause === 0) player.act();
    t.step();
    t.news.length = 0;
  }
  if (!order) throw Error('No annual order before the first meeting');
  return [saveTown(t), order];
}

export const namedHomes = (t: Town) => t.state.blds.filter((b) => b.live && b.family !== undefined);
// A family gets its name with a Handsome house, and only such a one can stand in the annals.
/** Each game of the random player starts in a copy of it, and it takes years to grow: so it is played only once. */
let family: string | undefined;
export const familyTown = () => {
  family ??= growFamily();
  return family;
};
function growFamily() {
  const player = new Steward(VALLEY, TRADES.mixed, { hearsCouncil: false });
  const { t } = player;
  while (!namedHomes(t).length) {
    if (t.month() > 240) throw Error('No Handsome house in twenty years');
    if (t.state.tick % player.ways.pause === 0) player.act();
    t.step();
    t.news.length = 0;
  }
  pinFamily(t, namedHomes(t)[0].id);
  // Let the same family have two Januaries before the player starts changing pins.
  const until = t.month() + 26;
  while (!t.state.freePlay!.bench && t.month() < until) {
    if (councilOf(t)?.state === 'asked') refuseCouncil(t);
    if (t.state.tick % player.ways.pause === 0) player.act();
    t.step();
    t.news.length = 0;
  }
  return saveTown(t);
}

/** The town of that family with a theatre that has so many stages. The later ones want more people than it has, so many
 * wait at the gate. */
export function theatreStart(families: string, done: number) {
  const t = loadTown(families).town!;
  t.state.money = 8000;
  let hall: Bld | null = null;
  for (const { x, y } of goodSlopes(t)) {
    const plan = proposeTheatre(t, x, y);
    hall ??= plan ? buildTheatre(t, plan) : null;
  }
  if (!hall) throw Error('No slope for a theatre');
  hall.site = 0;
  Object.assign(hall.work!, { done, running: false, ticksLeft: 0, got: {} });
  if (done > 1) hall.theatre!.seats = 'stone';
  if (done > 2) hall.theatre!.statue = 'actor';
  if (done > 3) hall.theatre!.front = 'street';
  const month = t.month();
  t.state.freePlay!.homeless = Array.from({ length: 80 }, (_, i) => ({ id: i + 1, floors: 1, month }));
  t.listOf('store', ['store'])[0].stock = { stone: 9 * LOAD, wood: 5 * LOAD, pottery: 5 * LOAD };
  t.rebuild(true);
  return saveTown(t);
}

export function banks(map: MapDef) {
  const pairs: [number, number][] = [];
  for (let from = 0; from < map.size ** 2; from++) {
    if (!isBank(map, from)) continue;
    for (const by of [1, map.size]) {
      let to = from + by;
      while (DEEP.includes(map.terrain[to])) to += by;
      if (to > from + by && isBank(map, to) && stride(map, from, to)) pairs.push([from, to]);
    }
  }
  return pairs;
}

/** So many floors are cut already. One block lies where the last yard left it, and one waits for the ox. */
function digAhead(t: Town, quarry: Bld, count: number) {
  const pit = t.state.freePlay!.pit!;
  const reach = reachOf(t, quarry);
  const [{ field, open }] = reach.fields;
  for (let i = 0; i < count; i++) {
    const tile = nextTile(t, field, open, (one) => reach.ways.get(one)?.steps, new Set());
    if (tile === undefined) break;
    pit.floors[tile] = (pit.floors[tile] ?? 0) + 1;
    pit.since[tile] = t.month();
    pit.first[field.id] ??= tile;
  }
  t.rebuild(true);
  const { ways } = reachOf(t, quarry);
  const rim = [...ways.keys()].filter(
    (tile) => !t.state.roads[tile] && sidesOf(t.map, tile).some((side) => isPit(t, side)),
  );
  pit.blocks = [rim[0]];
  // The men are nearly through with the next one.
  const next = nextTile(t, field, open, (one) => reach.ways.get(one)?.steps, new Set(rim.slice(0, 2)));
  quarry.dig = { cut: next === undefined ? 0 : Math.floor(0.9 * BLOCK_WORK), loose: rim[1], tile: next };
  if (next === undefined) return;
  pit.floors[next] ??= 0;
  pit.since[next] ??= t.month();
  t.rebuild(true);
}

// A prepared save on real ground. Set the age, households, progress and starting supplies here only.
// The player must pay the usual price for every change after opening it.
export function stoneStart(map: MapDef, start = 0) {
  const t = varied(new Town(map, 'freePlay'), start);
  const { state: s } = t;
  const book = s.freePlay!;
  s.money = 8000;
  s.tick = (TIMBER_LASTS - TIMBER_WARNS) * MONTH;
  book.trade.year = today(t).year;
  const dir = map.start[1] - map.start[0];
  const street = Array.from({ length: 28 }, (_, i) => map.gate + dir * i);
  t.pave(street);
  function put(kind: Kind) {
    const spot = spotFor(t, kind, street[10]);
    if (!spot) throw Error(`${map.key} has no place for ${kind}`);
    const [x, y] = xyOf(t, spot.tile);
    if (spot.street) t.pave(gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS[kind].size))) ?? []);
    const b = t.place(kind, x, y);
    if (!b) throw Error(`Cannot place ${kind} on ${map.key} at ${x},${y}`);
    b.site = 0;
    return b;
  }
  const conduit = t.listOf('conduit', ['conduit'])[0];
  if (conduit) conduit.work!.done = stagesOf(t, conduit).length;
  put('store').stock = { stone: 9 * LOAD, wood: 9 * LOAD, pottery: 3 * LOAD };
  const lost = put('store');
  lost.stock.stone = 2 * LOAD;
  for (let i = 0; i < 10; i++) Object.assign(put('plot'), { live: true, q: 1, floors: 2, hungry: -2 });
  put('food');
  put('well');
  put('aqueduct').work!.done = 2;
  put('forester');
  for (const face of bestFaces(t)) {
    const yard = yardNear(t, face);
    const plan = yard && proposeQuarry(t, yard.x, yard.y);
    const quarry = plan && buildQuarry(t, plan);
    if (!quarry) continue;
    quarry.site = 0;
    // A full yard with two blocks beside it cuts nothing more until somebody makes room. The valley shows that, and there a player
    // can give a store a higher order. On the other maps the pit grows.
    quarry.stock.stone = hasPits(t) && map !== VALLEY ? LOAD : ROOM.quarry!.stone!;
    if (hasPits(t)) digAhead(t, quarry, 14);
    break;
  }
  t.rebuild(true);
  const distance = (tile: number) => {
    const [x, y] = xyOf(t, tile),
      [a, b] = xyOf(t, map.gate);
    return Math.hypot(x - a, y - b);
  };
  for (const [from, to] of banks(map).sort(([a], [b]) => distance(a) - distance(b))) {
    const kind = (to - from) / stride(map, from, to) <= 3 ? 'timberLow' : 'timberHigh';
    const line = crossingLine(map, from, to, kind);
    if (!line) continue;
    const way = gapTo(t, new Set(line.ends.map((e) => e.tile)));
    const bridge = way && buildCrossing(t, from, to, kind, way);
    if (!bridge) continue;
    bridge.since = 0;
    bridge.ticksLeft = 0;
    t.rebuild(true);
    break;
  }
  // Let the game issue its own warning. The page can open this save and mend straight from the notice.
  stepCrossings(t);
  paintNext(t, book);
  const notice = book.wall.find((n) => deckOf(t, n.key));
  if (!notice) throw Error(`No old bridge on ${map.key}`);
  burnDown(t, lost);
  t.rebuild(true);
  return saveTown(t, { town: `stone-${map.key}`, revision: 1, waiting: [`${notice.key}-${notice.tick}`] });
}

// The four commands that only appear in the story. The regular player brings us to each choice.
export function storyChoices(seed: number, beforeChoice?: (name: string, town: Town) => void) {
  const player = newPlayer(seed % 2 ? STAR : LOOP, { debt: 'never' });
  const { t } = player;
  const choices: string[] = [];
  function choose(name: string, play: () => boolean) {
    beforeChoice?.(name, t);
    const before = structuredClone(t.state);
    const accepted = play();
    checkTruths(t, before, name);
    if (!loadTown(saveTown(t)).town) throw Error(`seed ${seed}, cannot reopen after ${name}`);
    if (accepted) choices.push(name);
    return accepted;
  }
  playEpisode(player, 48, () => {
    const ways = guide(t)?.gift?.ways;
    if (ways?.length) choose('gift', () => t.takePaving(ways[Math.abs(seed) % ways.length]));
    if (t.state.story?.debt && t.state.story.delivered) choose('pay', () => !t.payDebt());
  });
  if (!t.state.story?.ended) throw Error(`seed ${seed}, episode one did not end`);
  choose('next-episode', () => {
    t.startEpisode(2);
    return true;
  });
  const story = t.state.story!;
  while (story.card >= 0) t.nextCard();
  while (!story.ended && !story.ruined && t.month() < story.began + 48) {
    if (t.state.tick % player.habits.pause === 0) {
      if (guide(t)?.counts && choose('count-now', () => t.countNow())) break;
      player.act();
    }
    t.step();
    t.news.length = 0;
  }
  return choices;
}

/** The man with the kettle stands at a granary with barley in it. It is September, so a brewhouse has work soon. Or he has a house
 * since last winter, and the shop has beer. */
export function brewerStart(save: string, isSettled: boolean): Town {
  const { state } = loadTown(save).town!;
  const t = new Town(mapOf(state.map), state);
  while (today(t).month !== 9) state.tick += MONTH;
  state.tick += NEWS.at;
  const book = state.freePlay!;
  book.trade.year = today(t).year;
  const [home] = t.listOf('plot', ['plot']);
  const put = (kind: Kind) => {
    const spot = spotFor(t, kind, doorsOf(t, home)[0]);
    if (!spot) throw Error(`No place for ${kind}`);
    const [x, y] = xyOf(t, spot.tile);
    if (spot.street) t.pave(gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS[kind].size))) ?? []);
    return Object.assign(t.place(kind, x, y)!, { site: 0 });
  };
  const granary = put('granary');
  granary.stock = { barley: 10 * LOAD, grain: 6 * LOAD };
  put('store').stock = { wood: 4 * LOAD };
  book.news!.events.brewer = {
    cycle: today(t).year,
    state: 'said',
    at: t.month(),
    until: t.month(),
    partner: BREWER.buyer,
    bld: granary.id,
  };
  if (isSettled) {
    const at = t.month() - 9;
    Object.assign(book.news!.events.brewer, { state: 'over', outcome: 'taken', at, until: at, taken: at });
    const house = put('brewhouse');
    house.stock = { barley: 3 * LOAD, wood: 8 };
    house.fire = { ticksLeft: 60 };
    for (const shop of t.listOf('food', ['food'])) shop.stock.beer = LOAD;
  }
  return new Town(t.map, structuredClone(state));
}
