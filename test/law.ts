// The law of the town. It is asked after every tick and every step, and it says in words what is wrong. Each part of the game
// adds what must always be true in it, and the short random towns and the random player ask all of it.
//
// To add a law: write a Law beside your own tests, and put it into the list in laws.ts. A law that compares with the past gets what it
// kept from its own begin(). "tick" laws must be quick. "step" laws run after each step and every now and then.

import { PIECES } from '../src/data/beauty';
import { BUILDINGS } from '../src/data/buildings';
import { ALL_GOODS, GOOD_DEFS } from '../src/data/goods';
import { THEATRE } from '../src/data/theatre';
import { MONTH, SCHEDULE } from '../src/data/year';
import { springsOf } from '../src/sim/aqueduct';
import { overStreet } from '../src/sim/beautyLayout';
import { COIN_KINDS } from '../src/sim/coins';
import { crossingsOf, stride } from '../src/sim/crossingLine';
import { tilesOf } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import { coinsForLoad } from '../src/sim/traders';
import type { CoinKind, Good, State, Stock } from '../src/sim/types';
import { mostDues } from './godLaw';
import { inTown } from './small-valley';
import { checkWalks } from './walkLaw';

export interface Law<Kept = unknown> {
  name: string;
  /** Ask it after every tick, or only after a step. */
  when: 'tick' | 'step';
  /** Is there anything of this in the town? */
  isFor?(t: Town): boolean;
  /** What the law must remember from the first day on. It may change it. */
  begin?(t: Town): Kept;
  /** What is wrong now, in words, the worst first. */
  wrong(t: Town, kept: Kept): Iterable<string>;
}

// ---------- the land ----------
export type Thing =
  | 'building'
  | 'ruin'
  | 'arches'
  | 'spring'
  | 'piece'
  | 'field'
  | 'plant'
  | 'ditch'
  | 'trough'
  | 'crossing'
  | 'street'
  | 'pit'
  | 'block';
export interface OnLand {
  tile: number;
  is: Thing;
  /** For the message: "well 12". */
  what: string;
}
/** Everything that has a place on the map. A new thing that lies on the land must be named here. */
export function* thingsOn(t: Town): Generator<OnLand> {
  const { size } = t.map;
  const { blds, roads, freePlay: book } = t.state;
  const cover = function* (tile: number, side: number, is: Thing, what: string): Generator<OnLand> {
    for (let j = 0; j < side; j++)
      for (let i = 0; i < side; i++) yield { tile: tile + j * size + i, is, what };
  };
  for (const b of blds) {
    // Some of the great works are longer than wide.
    for (const tile of tilesOf(t, b)) yield { tile, is: 'building', what: `${b.kind} ${b.id}` };
    for (const tile of b.line ?? []) yield { tile, is: 'arches', what: `the arches of ${b.id}` };
    if (b.dig?.loose !== undefined)
      yield { tile: b.dig.loose, is: 'block', what: `the block of yard ${b.id}` };
  }
  for (const [tile, level] of roads.entries()) if (level) yield { tile, is: 'street', what: 'a street' };
  if (!book) return;
  for (const r of book.ruins ?? [])
    yield* cover(r.y * size + r.x, BUILDINGS[r.kind].size, 'ruin', `ruin ${r.id}`);
  for (const p of book.pieces ?? [])
    if (p.across === undefined && !overStreet(p.kind))
      yield* cover(p.tile, PIECES[p.kind].size, 'piece', p.kind);
  for (const tile of Object.keys(book.fields ?? {}))
    yield { tile: Number(tile), is: 'field', what: 'a field' };
  for (const [tile, { plant }] of Object.entries(book.groves ?? {}))
    yield { tile: Number(tile), is: 'plant', what: `${plant === 'vine' ? 'a vine' : 'an olive tree'}` };
  for (const { tiles } of book.irrigation?.ditches ?? [])
    for (const tile of tiles) yield { tile, is: 'ditch', what: 'a ditch' };
  for (const tile of book.irrigation?.troughs ?? []) yield { tile, is: 'trough', what: 'a trough' };
  // A spring can feed an arch, and a pergola can span a road. Neither can span a hole.
  for (const { tile } of springsOf(t.map))
    if (book.pit?.floors[tile] !== undefined) yield { tile, is: 'spring', what: 'a spring' };
  for (const p of book.pieces ?? [])
    if (p.across === undefined && overStreet(p.kind))
      for (const part of cover(p.tile, PIECES[p.kind].size, 'piece', p.kind))
        if (book.pit?.floors[part.tile] !== undefined) yield part;
  for (const tile of Object.keys(book.pit?.floors ?? {}))
    yield { tile: Number(tile), is: 'pit', what: 'the pit' };
  for (const tile of book.pit?.blocks ?? []) yield { tile, is: 'block', what: 'a block' };
  for (const { id, from, to } of crossingsOf(t)) {
    const by = stride(t.map, from, to);
    for (let tile = from + by; tile !== to; tile += by)
      yield { tile, is: 'crossing', what: `crossing ${id}` };
  }
}
/** These may lie on one tile. All others may not. */
const TOGETHER = new Set(
  [
    ['street', 'arches'],
    ['street', 'ditch'], // on planks
    ['street', 'crossing'],
    ['arches', 'ditch'],
    ['street', 'block'],
    // Codex's law of access says that no block is buried. This one only looks at what may share a tile.
    ...(['building', 'ruin', 'piece', 'field', 'ditch', 'trough', 'arches'] as const).map((is) => [
      is,
      'block',
    ]),
  ].map((pair) => pair.sort().join()),
);
export const LAND: Law = {
  name: 'land',
  when: 'step',
  *wrong(t) {
    const at = new Map<number, OnLand[]>();
    for (const one of thingsOn(t)) {
      const others = at.get(one.tile);
      if (!others) {
        at.set(one.tile, [one]);
        continue;
      }
      for (const other of others)
        if (!TOGETHER.has([one.is, other.is].sort().join()))
          yield `${one.what} and ${other.what} on tile ${one.tile}`;
      others.push(one);
    }
  },
};

// ---------- what happened since the last look ----------
/** Time went on, the player did something, he took something back, or nobody did anything. In the last case nothing may have
 * changed: whatever did, came from nowhere. */
export type Happened = 'time' | 'act' | 'undo' | 'nothing';
/** Undo keeps one entry for each act, so its list tells what the player did. A stroke becomes one entry when it ends. */
const historyOf = (t: Town) => t as unknown as { undoList: unknown[]; stroke: unknown[] | null };
const actsOf = (t: Town) => {
  const { undoList, stroke } = historyOf(t);
  return [...undoList, ...(stroke ?? [])].flat();
};
// The same list can lose an old act and gain a new one, or a drag can grow in place.
function sameActs(t: Town, before: unknown[]) {
  const { undoList, stroke } = historyOf(t);
  let i = 0;
  for (const entry of undoList) {
    if (Array.isArray(entry)) {
      for (const act of entry) if (act !== before[i++]) return false;
    } else if (entry !== before[i++]) return false;
  }
  if (stroke) for (const act of stroke) if (act !== before[i++]) return false;
  return i === before.length;
}
export class Watch {
  /** What the player did since the last look, and what he took back, the oldest first. */
  fresh: unknown[] = [];
  popped: unknown[] = [];
  private tick: number;
  private acts: unknown[];
  constructor(t: Town) {
    this.tick = t.state.tick;
    this.acts = actsOf(t);
  }
  look(t: Town): Happened {
    const tick = this.tick;
    const before = this.acts;
    this.tick = t.state.tick;
    if (sameActs(t, before)) {
      if (this.fresh.length) this.fresh = [];
      if (this.popped.length) this.popped = [];
      return tick === this.tick ? 'nothing' : 'time';
    }
    const acts = actsOf(t);
    this.acts = acts;
    this.fresh = acts.filter((one) => !before.includes(one));
    // Undo forgets its oldest acts by itself, and those were not taken back.
    const first = before.findIndex((one) => acts.includes(one));
    this.popped = before.slice(Math.max(0, first)).filter((one) => !acts.includes(one));
    // The first blow of the mint makes the older acts final, and the town forgets them. Nobody took them back: time went on.
    if (tick !== this.tick && !this.fresh.length) {
      this.popped = [];
      return 'time';
    }
    const last = acts.at(-1);
    if (last === before.at(-1) && acts.length === before.length)
      return tick === this.tick ? 'nothing' : 'time';
    return acts.length < before.length && (!acts.length || before.includes(last)) ? 'undo' : 'act';
  }
}

// ---------- the books ----------
const pageOf = (tick: number) => Math.floor((tick - SCHEDULE.taxes) / MONTH);
/** Follows one line of a yearly book without missing what was written on the day on which its page turned. */
export class Line {
  private page: number;
  private now: number;
  total = 0;
  constructor(
    tick: number,
    private read: (state: State) => number[] | undefined,
    state: State,
  ) {
    this.page = pageOf(tick);
    this.now = read(state)?.at(-1) ?? 0;
  }
  follow({ state }: Town) {
    const list = this.read(state);
    const now = list?.at(-1) ?? 0;
    const page = pageOf(state.tick);
    this.total += page > this.page ? (list?.at(-2) ?? 0) - this.now + now : now - this.now;
    this.page = page;
    this.now = now;
    return this.total;
  }
}
interface GoodsKept {
  first: Partial<Record<Good, number>>;
  made: Partial<Record<Good, Line>>;
  used: Partial<Record<Good, Line>>;
}
// Stock can change without a new tick or an act. Count it afresh, visiting each building and
// walker once. Keep the two sums separate, just as stockOf and onTheWay do.
function addStock(total: Stock, stock: Stock) {
  for (const key in stock) {
    const good = key as Good;
    total[good] = (total[good] ?? 0) + (stock[good] ?? 0);
  }
}
function inventory({ state }: Town) {
  const stored: Stock = {};
  const carried: Stock = {};
  for (const b of state.blds) addStock(stored, b.stock);
  for (const w of state.walkers) {
    if (w.trip) addStock(carried, w.trip.load);
    else if (w.carry && !(w.job === 'merchant' && GOOD_DEFS[w.carry].family))
      carried[w.carry] = (carried[w.carry] ?? 0) + (w.units ?? 0);
  }
  return { stored, carried };
}
/** What is in the town is what was there, and what was made since then, less what was used. */
export const GOODS_BOOK: Law<GoodsKept> = {
  name: 'goods',
  when: 'tick',
  begin(t) {
    const kept: GoodsKept = { first: {}, made: {}, used: {} };
    for (const good of ALL_GOODS) {
      kept.first[good] = inTown(t, good);
      kept.made[good] = new Line(t.state.tick, (s) => s.flows[good]?.made, t.state);
      kept.used[good] = new Line(t.state.tick, (s) => s.flows[good]?.used, t.state);
    }
    return kept;
  },
  *wrong(t, { first, made, used }) {
    const { stored, carried } = inventory(t);
    for (const good of ALL_GOODS) {
      const should = first[good]! + made[good]!.follow(t) - used[good]!.follow(t);
      const there = (stored[good] ?? 0) + (carried[good] ?? 0);
      if (Math.abs(there - should) > 1e-6) yield `${there} ${good} in the town, and the book says ${should}`;
    }
  },
};

/** Each coin that comes or goes has its line in the book. */
export const COINS_BOOK: Law<{ first: number; lines: Line[] }> = {
  name: 'coins',
  when: 'tick',
  isFor: (t) => !!t.state.freePlay,
  begin: (t) => ({
    first: t.state.money,
    lines: COIN_KINDS.map((kind) => new Line(t.state.tick, (s) => s.coins?.[kind], t.state)),
  }),
  *wrong(t, { first, lines }) {
    const should = lines.reduce((sum, line) => sum + line.follow(t), first);
    if (Math.abs(t.state.money - should) > 0.01)
      yield `${t.state.money} coins in the chest, and the book says ${should}`;
  },
};

interface Income {
  watch: Watch;
  lines: Record<CoinKind, Line>;
  before: Record<CoinKind, number>;
  /** What each trader on the road would be paid for his load. */
  loads: Map<number, number>;
  used: Partial<Record<Good, Line>>;
  usedBefore: Partial<Record<Good, number>>;
  /** Drains and deeper tunnels. The player pays them as upkeep, and they have no Undo. */
  mines: number;
}
const minesOf = (t: Town) =>
  Object.values(t.state.freePlay?.iron?.places ?? {}).filter(({ drained }) => drained).length +
  Object.values(t.state.freePlay?.iron?.places ?? {}).filter(({ deeper }) => deeper).length;
function valueOfLoads(t: Town) {
  const values = new Map<number, number>();
  for (const { id, trip } of t.state.walkers) {
    if (!trip) continue;
    const value = coinsForLoad(t, trip);
    if (value) values.set(id, value);
  }
  return values;
}
const BY_TIME: CoinKind[] = ['taxes', 'sold', 'gold', 'wages', 'upkeep'];
const STALL = Object.entries(THEATRE.stall) as [Good, number][];
/** No coin from nowhere, also not one with a line in the book. A sale needs a trader who leaves with that load, or a stall at
 * the theatre, and the chest does not change while nobody does anything. */
export const COINS_FROM: Law<Income> = {
  name: 'income',
  when: 'tick',
  isFor: (t) => !!t.state.freePlay && !t.state.freePlay.scenario,
  begin: (t) => ({
    watch: new Watch(t),
    lines: Object.fromEntries(
      COIN_KINDS.map((kind) => [kind, new Line(t.state.tick, (s) => s.coins?.[kind], t.state)]),
    ) as Record<CoinKind, Line>,
    before: Object.fromEntries(COIN_KINDS.map((kind) => [kind, 0])) as Record<CoinKind, number>,
    loads: valueOfLoads(t),
    used: Object.fromEntries(
      STALL.map(([good]) => [good, new Line(t.state.tick, (s) => s.flows[good]?.used, t.state)]),
    ),
    usedBefore: {},
    mines: minesOf(t),
  }),
  *wrong(t, kept) {
    const mines = minesOf(t);
    const isMineAct = mines > kept.mines;
    kept.mines = mines;
    const happened = kept.watch.look(t);
    const loads = valueOfLoads(t);
    let mayCome = 0.01 + mostDues(t);
    for (const [id, value] of kept.loads) if (!loads.has(id)) mayCome += value;
    for (const [good, coins] of STALL) {
      const used = kept.used[good]!.follow(t);
      mayCome += Math.max(0, used - (kept.usedBefore[good] ?? 0)) * coins;
      kept.usedBefore[good] = used;
    }
    kept.loads = loads;
    for (const kind of COIN_KINDS) {
      const now = kept.lines[kind].follow(t);
      const more = now - kept.before[kind];
      kept.before[kind] = now;
      if (Math.abs(more) < 0.001) continue;
      // Undo has no entry for the stage of a great work, a council or a letter. But these four only come with time.
      if (happened === 'nothing' && BY_TIME.includes(kind) && !(kind === 'upkeep' && isMineAct))
        yield `${more} coins of ${kind}, and nobody did anything`;
      // A bridge in his way sends a trader home without his load, and then his dues go back.
      else if (kind === 'sold' && happened !== 'time' && more > 0)
        yield `${more} coins of sales by an act of the player`;
      else if (kind === 'sold' && more > mayCome) yield `${more} coins of sales for loads of ${mayCome}`;
    }
  },
};

// ---------- the save ----------
export const SAVE: Law<{ turn: number }> = {
  name: 'save',
  when: 'step',
  begin: () => ({ turn: 0 }),
  *wrong(t, kept) {
    const read = loadTown(saveTown(t));
    if (!read.town) yield `the loader reports ${read.problem}`;
    else {
      const changed = difference(t.state, read.town.state) ?? checkWalks(t, read.town, kept.turn++);
      if (changed) yield changed;
    }
  },
};

// Compare the saved state, including walkers and goods in transit. Missing optional properties and
// properties set to undefined have the same meaning on disk. Object key order does not matter.
function difference(a: unknown, b: unknown, path = 'state'): string | undefined {
  if (Bun.deepEquals(a, b)) return;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const found = difference(Reflect.get(a, key), Reflect.get(b, key), `${path}.${key}`);
      if (found) return found;
    }
  }
  return `${path}: ${JSON.stringify(a)?.slice(0, 80)} becomes ${JSON.stringify(b)?.slice(0, 80)}`;
}

/** Run at the end of a game, or during a wait. Advance the ORIGINAL town: copying both sides would
 * rebuild both sets of routes and hide stale ones. Never wait for an opening card or a letter. */
export function compareFuture(
  t: Town,
  ticks = 4 * MONTH,
  afterTick?: (elapsed: number) => void,
  interval = ticks <= 40 ? 1 : 8,
) {
  const start = t.state.tick;
  const { town } = loadTown(saveTown(t));
  if (!town) return { wrong: 'save: the save does not open', elapsed: 0 };
  let first: { wrong: string; elapsed: number } | undefined;
  for (let i = 0; i <= ticks; i++) {
    if (i) {
      t.step();
      town.step();
      afterTick?.(i);
    }
    if (!first && (i <= 2 || i >= ticks - 1 || i % interval === 0 || t.state.tick % MONTH === 0)) {
      const at = difference(t.state, town.state);
      if (at) first = { wrong: `reload: saved at ${start}, tick ${t.state.tick}, ${at}`, elapsed: i };
    }
    if (i && t.state.tick === start + i - 1) break;
  }
  return first;
}

// ---------- all of it ----------
/** Any law, whatever it remembers. */
type AnyLaw = Omit<Law, 'begin' | 'wrong'> & {
  begin?(t: Town): unknown;
  wrong(t: Town, kept: never): Iterable<string>;
};
/** Watches one town. */
export class TownLaw {
  private readonly kept = new Map<AnyLaw, unknown>();
  constructor(
    private t: Town,
    laws: readonly AnyLaw[],
  ) {
    for (const law of laws) if (law.isFor?.(t) ?? true) this.kept.set(law, law.begin?.(t));
  }
  /** The same town, after it was saved and opened. */
  goesOn(t: Town) {
    this.t = t;
  }
  /** After each tick, and with "all" after each step. Only the names of what is wrong, the worst first. */
  check(all = false): string[] {
    const wrong: string[] = [];
    for (const [law, kept] of this.kept)
      if (all || law.when === 'tick')
        for (const one of law.wrong(this.t, kept as never)) wrong.push(`${law.name}: ${one}`);
    return wrong;
  }
}
