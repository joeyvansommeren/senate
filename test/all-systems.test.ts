// Everything at once, in the towns of the scenarios and in a free one: bridges, ferries, rounds, avenues, fire, letters,
// Undo and saves, in any order. After each step the town must be whole, every unit of goods must be accounted for, and the
// town that goes on must be the same as the one from its save.
import { expect, test } from 'bun:test';
import { PIECES, type PieceKind } from '../src/data/beauty';
import { CROSSINGS, type CrossingKind } from '../src/data/crossings';
import { canBurn, FIRE } from '../src/data/fire';
import { GOODS } from '../src/data/goods';
import { SCENARIOS } from '../src/data/scenarios';
import { DEEP } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { buildDesign, placePiece } from '../src/sim/beautyBuildings';
import { proposeAvenue } from '../src/sim/beautyPlans';
import { crossingAt, crossingLine, crossingsOf, stride } from '../src/sim/crossingLine';
import { buildCrossing, closeCrossing, damageCrossing, mendCrossing } from '../src/sim/crossings';
import { isOnRaft, streetStillOpen } from '../src/sim/crossingTraffic';
import { pathBetween, tileAt, xyOf } from '../src/sim/ground';
import { leavesStreet } from '../src/sim/land';
import { send } from '../src/sim/people';
import { proposeRound } from '../src/sim/rounds';
import { buildAgain, ruinsOf } from '../src/sim/ruins';
import { answerLetter, letterNow, whyNotAnswer } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { openingCard } from '../src/sim/story';
import { Town } from '../src/sim/town';
import type { State } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { ready } from './crossing-town';
import { Books } from './small-valley';

const KINDS = Object.keys(CROSSINGS) as CrossingKind[];
const PIECE_KINDS = Object.keys(PIECES) as PieceKind[];
const copyOf = (t: Town): State => JSON.parse(JSON.stringify(t.state));
/** Always the same numbers for the same seed. */
function dice(seed: number) {
  let now = seed;
  return (n: number) => {
    now = (now * 48271) % 2147483647;
    return now % n;
  };
}

/** Every pair of banks near a street, over which something could go. */
function banksOf(t: Town) {
  const { size, terrain } = t.map;
  const streets = t.state.roads.flatMap((road, tile) => (road ? [xyOf(t, tile)] : []));
  const isNear = (tile: number) => {
    const [x, y] = xyOf(t, tile);
    return streets.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 9);
  };
  const pairs: [number, number][] = [];
  for (let from = 0; from < terrain.length; from++)
    for (const step of [1, size]) {
      let to = from + step;
      while (DEEP.includes(terrain[to]) && stride(t.map, from, to) === step) to += step;
      const kinds = KINDS.filter((kind) => crossingLine(t.map, from, to, kind));
      if (kinds.length && (isNear(from) || isNear(to))) pairs.push([from, to]);
    }
  return pairs;
}

function sendSomebody(t: Town, roll: (n: number) => number) {
  const streets = t.state.roads.flatMap((road, tile) => (road && !crossingAt(t, tile)?.water ? [tile] : []));
  // Half of them want to go over the water.
  const c = roll(2) ? crossingsOf(t)[roll(crossingsOf(t).length || 1)] : undefined;
  const ends = c ? [c.from, c.to] : [streets[roll(streets.length)], streets[roll(streets.length)]];
  if (roll(2)) ends.reverse();
  const store = t.state.blds.find((b) => b.kind === 'store' && (b.stock.wood ?? 0) >= 10);
  const isCart = !!store && roll(2) === 0;
  const way = pathBetween(t, [ends[0]], [ends[1]], isCart);
  const owner = isCart ? store : t.state.blds.find((b) => b.kind === 'plot');
  if (!way || !owner) return;
  if (isCart) {
    store.stock.wood! -= 10;
    // Some of them are on the way to a place that may go.
    const place = roll(2) ? t.state.blds[roll(t.state.blds.length)].id : undefined;
    send(t, 'cart', store.id, way, { carry: 'wood', units: 10, place });
  } else send(t, roll(2) ? 'resident' : 'hand', owner.id, way);
}

function act(t: Town, roll: (n: number) => number, banks: [number, number][]) {
  const pick = <T>(list: T[]): T | undefined => list[roll(list.length || 1)];
  const b = pick(t.state.blds.filter((one) => !t.isFixed(one)));
  const c = pick(crossingsOf(t));
  const streets = t.state.roads.flatMap((road, tile) => (road ? [tile] : []));
  const near = () => {
    const [x, y] = xyOf(t, pick(streets)!);
    const inside = (n: number) => Math.max(0, Math.min(t.map.size - 1, n));
    return tileAt(t, inside(x + roll(7) - 3), inside(y + roll(7) - 3));
  };
  const deeds: (() => unknown)[] = [
    () => {
      const line = pick(banks);
      if (line) buildCrossing(t, ...(roll(2) ? line : ([line[1], line[0]] as const)), KINDS[roll(4)]);
    },
    () => c && Object.assign(c, { ticksLeft: Math.min(c.ticksLeft, 1 + roll(40)) }),
    () => c && closeCrossing(t, c, !c.closed),
    () => c && damageCrossing(t, c, roll(3)),
    () => c && mendCrossing(t, c),
    () => c && roll(3) === 0 && t.remove(c.from),
    () => t.undo(),
    () => t.undo(),
    () => t.pave([near(), near()]),
    () => t.remove(near()),
    () => t.place((['plot', 'store', 'yard', 'watch', 'well', 'food'] as const)[roll(6)], ...xyOf(t, near())),
    () => placePiece(t, PIECE_KINDS[roll(PIECE_KINDS.length)], near()),
    () => {
      const [from, to] = [pick(streets)!, near()];
      const { problem, ...design } = proposeAvenue(t, from, to);
      if (!problem) buildDesign(t, design);
    },
    () => t.addBeat(proposeRound(t, c && roll(2) ? c.from : pick(streets)!)),
    () => {
      const step = c && stride(t.map, c.from, c.to);
      const beat = pick(t.state.beats);
      if (c && step && beat) t.changeBeat(beat.id, [c.from, c.from + step, c.from + 2 * step, c.from + step]);
    },
    () => t.setAuto(!t.state.auto),
    () =>
      b &&
      canBurn(b.kind) &&
      !b.site &&
      (b.kind !== 'plot' || b.live) &&
      Object.assign(b, { heat: FIRE.limit }),
    () => ruinsOf(t).length && buildAgain(t, pick(ruinsOf(t))!.id),
    () => ruinsOf(t).length && t.remove(tileAt(t, pick(ruinsOf(t))!.x, pick(ruinsOf(t))!.y)),
    () => t.setStaffOrder(['services', 'workshops', 'stores', 'food', 'works']),
    () => t.setStaffOrder(['works', 'food', 'stores', 'workshops', 'services']),
  ];
  const what = roll(deeds.length);
  deeds[what]();
  return what;
}

function letters(t: Town, roll: (n: number) => number) {
  for (let letter = letterNow(t); letter; letter = letterNow(t)) {
    const open = letter.choices.filter((choice) => !whyNotAnswer(t, choice));
    answerLetter(t, open[roll(open.length || 1)]?.id);
  }
}

/** Turns in which somebody was on a raft while the player did something. */
let afloat = 0;
const TOWNS: [name: string, make: () => Town][] = [
  ...SCENARIOS.map((def): [string, () => Town] => [def.id, () => buildScenario(def).town]),
  ['a ferry in free play', () => ready('ferry', 5).t],
];
for (const [name, make] of TOWNS)
  for (const seed of [5, 71, 733, 4021])
    test(`${name}, with everything at once (${seed})`, () => {
      const t = make();
      while (openingCard(t)) t.nextCard();
      t.state.money = 1e6;
      for (const b of t.state.blds) if (b.kind === 'store') b.stock.wood = 200;
      const roll = dice(seed);
      const banks = banksOf(t);
      expect(banks.length).toBeGreaterThan(0);
      const books = new Books(t);
      // The town stands still while a letter waits, and the books must not close that month twice.
      const pass = (ticks: number) => {
        for (let i = 0; i < ticks; i++) {
          letters(t, roll);
          books.run(1);
        }
        letters(t, roll);
      };
      for (let turn = 0; turn < 90; turn++) {
        for (let i = 0; i < 4; i++) sendSomebody(t, roll);
        pass(roll(120));
        const onBoard = t.state.walkers.filter((w) => isOnRaft(t, w) && !!t.bld(w.bld));
        const what = act(t, roll, banks);
        const when = `${name} ${seed}, turn ${turn}, after ${what}`;
        // Whatever the player does, a raft that still stands loses nobody whose home or shop still stands.
        for (const w of onBoard)
          if (crossingAt(t, w.path[w.i]) && t.bld(w.bld) && w.beat === undefined)
            expect(t.state.walkers.includes(w), `${when}: a ${w.job} on the raft`).toBe(true);
        if (onBoard.length) afloat++;
        for (const w of t.state.walkers) {
          if (w.job === 'boat' || w.job === 'barge' || leavesStreet(w)) continue;
          expect(streetStillOpen(t, w), `${when}: the way of a ${w.job}`).toBe(true);
        }
        expect(isWhole(copyOf(t), t.map), when).toBe(true);
        pass(roll(3) * 50);
        if (turn % 9 === 0) {
          const loaded = new Town(t.map, copyOf(t));
          for (let i = 0; i < 150 && !letterNow(t); i++) {
            books.run(1);
            loaded.step();
          }
          // A field that was empty for a while may stand at another spot in the file. What it says must be the same.
          if (JSON.stringify(loaded.state) !== JSON.stringify(t.state))
            expect(JSON.parse(JSON.stringify(loaded.state)), when).toEqual(
              JSON.parse(JSON.stringify(t.state)),
            );
        }
        // Nobody wins or loses here, and nobody starves: this is about the rules between the systems.
        for (const b of t.state.blds) if (b.kind === 'plot') b.hungry = Math.min(b.hungry, 0);
      }
      expect(t.state.tick).toBeGreaterThan(3 * MONTH);
      for (const good of GOODS) {
        const { there, should } = books.check(good);
        expect(`${there} ${good}`).toBe(`${should} ${good}`);
      }
    }, 60000);

test('and in many of these turns somebody was on a raft', () => {
  expect(afloat).toBeGreaterThan(40);
});
