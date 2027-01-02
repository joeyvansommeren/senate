// Somebody who does what the sign writer says, and nothing else. He is no good mayor: he plans nothing, keeps no reserve and never
// says no. But he is careful with his hands. A shop comes only where its cart finds food, and nothing stands on a crop.
// So what goes wrong in his town is the fault of the words. This is the measure for the guide: who obeys may be slow, but he is
// never ruined, and never stands before one sentence for longer than a year.
import { BUILDINGS } from '../../src/data/buildings';
import { BUILDING_NAMES } from '../../src/data/text/rules';
import { WAIT_WORDS } from '../../src/data/text/story';
import { MONTH } from '../../src/data/year';
import { doorFirst } from '../../src/sim/doorShop';
import { answerFavour, favourAsked } from '../../src/sim/favours';
import { isField } from '../../src/sim/fieldLand';
import {
  doorsAt,
  doorsOf,
  placeProblem,
  tileAt,
  tilesBetween,
  tilesIn,
  tilesOf,
  xyOf,
} from '../../src/sim/ground';
import { homesOf } from '../../src/sim/hawkers';
import { countPeople } from '../../src/sim/homes';
import { newStreetFor } from '../../src/sim/nearPlaces';
import { placesFor } from '../../src/sim/places';
import { rankOf } from '../../src/sim/rank';
import { PLOTS_AT_ONCE } from '../../src/sim/rankActs';
import { homesOn, planRounds } from '../../src/sim/rounds';
import { newStreetTo, streetWays } from '../../src/sim/spots';
import { isOpenStore } from '../../src/sim/stores';
import { guide } from '../../src/sim/story';
import type { Town } from '../../src/sim/town';
import { answerOrder, orderOfYear } from '../../src/sim/townOrder';
import { tradeRows } from '../../src/sim/trade';
import type { Bld, GuideStep, Kind } from '../../src/sim/types';
import {
  click,
  connect,
  doTask,
  type FreeLog,
  placeNear,
  placeWatch,
  plantGarden,
  reachAndPlace,
} from './free';
import { inArea } from './spots';

/** He looks at the sign so often: every five seconds at normal speed. */
const LOOKS = 100;
/** A sentence that stands there again after less than a month never really went away. */
const SOON = MONTH;
/** As far as he looks for a place for a shop or a side street. */
const NEAR = 16;
const STREET = { least: 4, most: 8 };

/** The words without their numbers: "320 more coins" and "310 more coins" are one sentence. */
export const sentenceOf = (task: string) => task.replace(/\d[\d,]*/g, '#');
type Did = 'done' | 'cannot' | 'nothing to do';

interface Stands {
  from: number;
  last: number;
}
export interface ObedientLog {
  /** The month of each rank above the first. */
  ranks: number[];
  lowest: number;
  monthsInDebt: number;
  ruined?: number;
  /** What the sign said, each time that it changed. "did" is what he made of it. */
  told: { month: number; id: string; task: string; did?: Did }[];
  longest: { sentence: string; ticks: number; from: number };
  /** Sentences of more than a year. */
  long: { sentence: string; months: number; from: number }[];
  /** How often a sentence came back within a month, for each pair. */
  turns: Map<string, number>;
  /** The tasks for which he found no way: how often, and the first month. */
  cannot: Map<string, { times: number; month: number }>;
}

export function obey(t: Town, months: number, offer = 0): ObedientLog {
  const free = t.state.freePlay!;
  const log: ObedientLog = {
    ranks: [],
    lowest: t.state.money,
    monthsInDebt: 0,
    told: [],
    longest: { sentence: '', ticks: 0, from: 0 },
    long: [],
    turns: new Map(),
    cannot: new Map(),
  };
  const hands = new Hands(t, offer);
  const stands = new Map<string, Stands>();
  const lastTry = new Map<string, number>();
  let before = '';
  const close = (sentence: string, { from, last }: Stands) => {
    const ticks = last - from;
    const month = Math.floor(from / MONTH);
    if (ticks > log.longest.ticks) log.longest = { sentence, ticks, from: month };
    if (ticks > 12 * MONTH) log.long.push({ sentence, months: Math.round(ticks / MONTH), from: month });
    stands.delete(sentence);
  };

  const look = () => {
    const { tick } = t.state;
    for (const [sentence, one] of stands) if (tick - one.last >= SOON) close(sentence, one);
    hands.answer();
    const now = doorFirst(t, guide(t));
    // Two homes that burn are two sentences, and the words are the same.
    const isRoof = now?.id === 'build-again';
    const sentence = now ? `${sentenceOf(now.task)}${isRoof ? ` (${now.place})` : ''}` : '';
    if (sentence !== before) {
      if (now) log.told.push({ month: t.month(), id: now.id, task: now.task });
      // "A, B, A" within a month: the two take turns.
      if (stands.has(sentence) && before) {
        const pair = [sentence, before].sort().join(' <> ');
        log.turns.set(pair, (log.turns.get(pair) ?? 0) + 1);
      }
      before = sentence;
    }
    if (!now) return;
    const standing = stands.get(sentence);
    if (standing) standing.last = tick;
    else stands.set(sentence, { from: tick, last: tick });
    // What he did needs its time. Only when the sign still says the same a month later he does it once more.
    const key = `${sentence} ${now.place ?? now.offers?.[0]?.place}`;
    if (tick - (lastTry.get(key) ?? -SOON) < SOON) return;
    lastTry.set(key, tick);
    const did = hands.follow(now);
    log.told.at(-1)!.did = did;
    // The roof is there. When the same home burns again that is no return.
    const roof = isRoof && did === 'done' && stands.get(sentence);
    if (roof) close(sentence, roof);
    if (did !== 'cannot') return;
    const known = log.cannot.get(sentence);
    if (known) known.times++;
    else log.cannot.set(sentence, { times: 1, month: t.month() });
  };

  const end = t.state.tick + months * MONTH;
  while (t.state.tick < end && !free.ruined) {
    if (t.state.tick % LOOKS === 0) look();
    t.step();
    t.news.length = 0;
    log.lowest = Math.min(log.lowest, t.state.money);
    if (t.state.tick % MONTH) continue;
    if (t.state.money < 0) log.monthsInDebt++;
    for (let rank = log.ranks.length + 1; rank <= rankOf(t); rank++) log.ranks.push(t.month());
  }
  if (free.ruined) log.ruined = t.month();
  for (const [sentence, one] of stands) close(sentence, one);
  return log;
}

/** What he can do with the words, the button and the marker. */
export class Hands {
  private posts = new Set<string>();
  constructor(
    private t: Town,
    private offer: number,
  ) {}

  /** He says yes to everybody, and when it smokes he builds a watch post, as the notice says. */
  answer() {
    const { t } = this;
    if (orderOfYear(t)?.state === 'asked') answerOrder(t, true);
    if (favourAsked(t)) answerFavour(t, true);
    const { fire } = t.state.freePlay!;
    const roof = t.bld(fire?.id);
    if (!fire || !roof || this.posts.has(`${roof.id} ${fire.month}`)) return;
    if (t.state.money < BUILDINGS.watch.cost) return;
    this.posts.add(`${roof.id} ${fire.month}`);
    const doors = doorsOf(t, roof);
    const isWatched = t.state.blds.some(
      (b) =>
        b.kind === 'watch' &&
        t.state.beats.some((beat) => b.beats.includes(beat.id) && doors.some((d) => beat.tiles.includes(d))),
    );
    if (!isWatched) placeWatch(t, roof, this.crops());
  }

  follow(now: GuideStep): Did {
    const { t } = this;
    const { task, tool, place } = now;
    const before = this.print();
    const log: FreeLog = { tasks: [], built: [] };
    if (now.offers?.length) return this.offered(now) ? 'done' : 'cannot';
    if (tool && tool in BUILDINGS && !this.isSpecial(now)) {
      const kind = tool as Kind;
      if (kind === 'plot') return this.plots(Number(task.match(/\d+/)?.[0] ?? PLOTS_AT_ONCE), place);
      // A marker on free ground is the place. Only without one, or beside a home, he looks for himself.
      if (place !== undefined && !t.buildingAt[place]) return this.marked(kind, place) ? 'done' : 'cannot';
      return this.build(kind, place ?? this.middle()) ? 'done' : 'cannot';
    }
    if (tool === 'garden') return plantGarden(t, place!) ? 'done' : 'cannot';
    if (tool === 'street' && now.id === 'decent' && /side street/.test(task))
      return this.sideStreet(place ?? this.middle()) ? 'done' : 'cannot';
    // "Draw a street to it", with the marker on the building.
    const lonely = place === undefined ? undefined : t.bld(t.buildingAt[place]);
    if (tool === 'street' && lonely && task === WAIT_WORDS.street(lonely.kind)) {
      connect(t, lonely);
      return this.print() !== before ? 'done' : 'cannot';
    }
    if (!tool && /^Open Money\. Pay /.test(task)) return t.payLoan() ? 'cannot' : 'done';
    // "Sell your fish. Keep 2 loads at home."
    const sale = /Keep (\d+) loads? at home/.exec(task);
    if (sale && now.good) {
      // As the page does: who chooses to sell it buys it no longer.
      for (const row of tradeRows(t))
        if (row.good === now.good && row.way === 'buy' && row.order.kind === 'buy')
          t.setTrade(row.partner, row.good, { kind: 'none', loads: 0 });
      for (const row of tradeRows(t))
        if (row.good === now.good && row.way === 'sell' && !row.isShut)
          t.setTrade(row.partner, row.good, { kind: 'sell', loads: Number(sale[1]) });
      return this.print() !== before ? 'done' : 'cannot';
    }
    // "Click the port. Begin this stage." He opens its panel and presses the button.
    if (!tool && lonely?.work && !lonely.work.running && task.startsWith('Click the ') && / stage/.test(task))
      return t.startStage(lonely.id) ? 'cannot' : 'done';
    if (!tool) {
      const b = place === undefined ? undefined : t.bld(t.buildingAt[place]);
      if (/\bPause /.test(task) && b) {
        t.pause(b.id, true);
        return 'done';
      }
      // "The clay pit is paused." Somebody who reads that lets it work again.
      if (/ paused|^Open |Open (the|your|this) [a-z ]+ again/.test(task) && /paused|again/.test(task)) {
        const names = (one: Bld) => task.toLowerCase().includes(BUILDING_NAMES[one.kind].toLowerCase());
        const resting = t.state.blds.filter((one) => one.paused);
        // The marker names one of them. Only a sentence without a marker is about all of that kind.
        const named = b?.paused ? [b] : resting.filter(names);
        for (const one of named.length ? named : resting) t.pause(one.id, false);
        return resting.length ? 'done' : 'nothing to do';
      }
      if (/^Remove /.test(task) && place !== undefined) return t.remove(place) ? 'done' : 'cannot';
      if (/^Extend /.test(task)) return this.extend(place) ? 'done' : 'cannot';
      if (/^No room|^There is no free/.test(task)) return 'cannot';
    }
    doTask(t, now, this.offer, log);
    if (log.failed) return 'cannot';
    if (this.print() !== before) return 'done';
    return tool || now.good ? 'cannot' : 'nothing to do';
  }

  /** Tasks with a building as their tool that are about something else: see doTask. */
  private isSpecial = ({ id, tool }: GuideStep) =>
    id === 'build-again' || id === 'street-water' || (id === 'good-street' && tool === 'quarry');

  private crops = () => new Set([...this.t.map.terrain.keys()].filter((tile) => isField(this.t, tile)));
  /** Nothing of his stands on a field or a vine. */
  private offCrops(kind: Kind) {
    const crops = this.crops();
    return (x: number, y: number) => !tilesIn(this.t, x, y, BUILDINGS[kind].size).some((i) => crops.has(i));
  }
  /** The middle of the homes, or the house of the family. */
  private middle() {
    const { t } = this;
    const homes = t.state.blds.filter((b) => b.kind === 'plot' || b.kind === 'family');
    const half = (list: number[]) => list.sort((a, b) => a - b)[list.length >> 1];
    return homes.length
      ? tileAt(t, half(homes.map((b) => b.x)), half(homes.map((b) => b.y)))
      : (t.map.places.family ?? t.map.gate);
  }
  /** What a click can change. */
  private print() {
    const { state } = this.t;
    return JSON.stringify([
      state.next,
      state.blds.map((b) => [b.id, b.paused, b.work?.running, b.orders]),
      state.roads.filter(Boolean).length,
      Math.round(state.money),
      tradeRows(this.t).map(({ order }) => order),
      state.freePlay!.staffOrder,
      Object.keys(state.freePlay!.fields ?? {}).length,
    ]);
  }

  /** Exactly there, or not at all: a marker where nothing can stand is a fault of the guide. */
  private marked(kind: Kind, place: number): Bld | null {
    const [x, y] = xyOf(this.t, place);
    return placeProblem(this.t, kind, x, y) ? null : click(this.t, kind, x, y);
  }
  /** Of some kinds of work he takes one. Where the guide says that it needs a street he draws that first. */
  private offered(now: GuideStep) {
    const { t } = this;
    const offers = now.offers!;
    const { tool, place, needsStreet } = offers[now.id === 'land' ? this.offer % offers.length : 0];
    const kind = tool as Kind;
    if (needsStreet && !t.pave(newStreetFor(t, kind, place) ?? [])) return false;
    return !!this.marked(kind, place);
  }
  private build(kind: Kind, near: number): Bld | null {
    const { t } = this;
    if (kind === 'food' || kind === 'goods') return this.shop(kind, near);
    const isFree = this.offCrops(kind);
    return placeNear(t, kind, near, isFree) ?? reachAndPlace(t, kind, near, isFree);
  }
  /** Beside a street, where the cart finds a granary or a store, and where the round passes the home that waits. */
  private shop(kind: 'food' | 'goods', near: number): Bld | null {
    const { t } = this;
    const { size, fetch = 0 } = BUILDINGS[kind];
    const isFree = this.offCrops(kind);
    const sources = placesFor(t, kind === 'food' ? 'grain' : 'pottery').filter(isOpenStore);
    const wanted = t.buildingAt[near];
    const isHome = t.bld(wanted)?.kind === 'plot';
    const fed = new Set(
      t.state.blds.filter((b) => b.kind === kind).flatMap((b) => homesOf(t, b).map(({ id }) => id)),
    );
    const [nx, ny] = xyOf(t, near);
    let best: { x: number; y: number; value: number } | undefined;
    for (let y = Math.max(0, ny - NEAR); y <= Math.min(t.map.size - size, ny + NEAR); y++)
      for (let x = Math.max(0, nx - NEAR); x <= Math.min(t.map.size - size, nx + NEAR); x++) {
        if (placeProblem(t, kind, x, y) || !isFree(x, y)) continue;
        const doors = doorsAt(t, x, y, size);
        if (!sources.some((b) => tilesBetween(t, doors, doorsOf(t, b), true) <= fetch)) continue;
        const { beats, fresh } = planRounds(t, kind, x, y);
        const homes = homesOn(t, fresh ?? beats.flatMap((beat) => beat.tiles));
        if (isHome && !homes.has(wanted)) continue;
        const value = [...homes].filter((id) => !fed.has(id)).length - Math.hypot(x - nx, y - ny) / 10;
        if (!best || value > best.value) best = { x, y, value };
      }
    return best ? t.place(kind, best.x, best.y) : null;
  }

  /** So many plots beside the streets, near the other homes. Where there is no room he draws a side street first. */
  private plots(many: number, near = this.middle()): Did {
    const { t } = this;
    const isFree = this.offCrops('plot');
    const [nx, ny] = xyOf(t, near);
    let built = 0;
    for (let go = 0; go < 3 && built < many; go++) {
      const spots: [far: number, x: number, y: number][] = [];
      for (let y = 0; y < t.map.size - 1; y++)
        for (let x = 0; x < t.map.size - 1; x++) spots.push([Math.hypot(x - nx, y - ny), x, y]);
      spots.sort((a, b) => a[0] - b[0]);
      for (const [, x, y] of spots)
        if (built < many && !placeProblem(t, 'plot', x, y) && isFree(x, y) && t.place('plot', x, y)) built++;
      if (built < many && !this.sideStreet(near)) break;
    }
    return built ? 'done' : 'cannot';
  }

  private extend(place?: number) {
    const { t } = this;
    if (place === undefined) return this.sideStreet(this.middle());
    const ways = streetWays(t);
    return ways.tiles.has(place) && t.pave(newStreetTo(t, ways, place));
  }
  /** A short straight street over level free ground, as near to this place as there is room for a house beside it. */
  private sideStreet(near: number) {
    const { t } = this;
    const { size, height } = t.map;
    const crops = this.crops();
    const isOpen = (x: number, y: number, level: number) => {
      const tile = tileAt(t, x, y);
      return (
        inArea([0, 0, size - 1, size - 1], x, y) &&
        [0, 8, 9].includes(t.map.terrain[tile]) &&
        height[tile] === level &&
        !t.state.roads[tile] &&
        !t.buildingAt[tile] &&
        !crops.has(tile)
      );
    };
    const [nx, ny] = xyOf(t, near);
    let best: { line: number[]; value: number } | undefined;
    for (const start of streetWays(t).tiles.keys()) {
      if (!t.state.roads[start]) continue;
      const [x, y] = xyOf(t, start);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const line: number[] = [];
        let room = 0;
        while (line.length < STREET.most) {
          const [a, b] = [x + dx * (line.length + 1), y + dy * (line.length + 1)];
          if (!isOpen(a, b, height[start])) break;
          line.push(tileAt(t, a, b));
          for (const side of [-2, -1, 1, 2]) if (isOpen(a + dy * side, b + dx * side, height[start])) room++;
        }
        if (line.length < STREET.least || room < 8) continue;
        const value = room - Math.hypot(x - nx, y - ny);
        if (!best || value > best.value) best = { line, value };
      }
    }
    return !!best && t.pave(best.line);
  }
}

/** How his town stands at the end, in a few words. */
export const standsNow = (t: Town) => ({
  people: countPeople(t),
  coins: Math.round(t.state.money),
  buildings: t.state.blds.filter((b) => tilesOf(t, b).length).length,
});
