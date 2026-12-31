import { expect, test } from 'bun:test';
import sprites from '../art/out/sprites.json';
import { buildingTicks, CROSSINGS, type CrossingKind } from '../src/data/crossings';
import { bays, streetHeight } from '../src/sim/crossingLine';
import { buildCrossing, closeCrossing, damageCrossing } from '../src/sim/crossings';
import { pathBetween } from '../src/sim/ground';
import { send } from '../src/sim/people';
import type { Town } from '../src/sim/town';
import type { Crossing, Walker } from '../src/sim/types';
import { placeOfBoat } from '../src/view/boats';
import { depthOf, headingTo, LEVEL, project, tileUnder } from '../src/view/camera';
import { cellsOf, crossingUnder, type Part, partsOf } from '../src/view/crossings';
import { deckAt, spanOf } from '../src/view/decks';
import { raftPlace } from '../src/view/ferry';
import { surfaceAt, upOnWay, wayUp } from '../src/view/height';
import { bridgeNear, laneOnDeck, placesOnDeck } from '../src/view/onDeck';
import { type Figure, putOnRamp } from '../src/view/people';
import { hitsPier, hullUnderDeck, isUnderDeck, keepInBay } from '../src/view/underDeck';
import type { View } from '../src/view/view';
import { river } from './crossing-town';

// The stone bridge has rules only. Its pictures are a separate commission.
const kinds = (Object.keys(CROSSINGS) as CrossingKind[]).filter((kind) => kind !== 'stone');
const TURNS = [0, 1, 2, 3];
/** The parts of a view that these questions need. */
const looking = (turn: number) => ({ turn, world: { x: 0, y: 0, scale: { x: 1, y: 1 } } }) as unknown as View;
/** Banks of different height, and the crossing without price and time. */
function built(
  kind: CrossingKind,
  width: number,
  vertical = false,
  heights = [0, 0],
  change?: (c: Crossing) => void,
) {
  const town = river(width, vertical);
  const { t, from, to, at } = town;
  for (let y = 0; y < t.map.size; y++)
    for (let x = 0; x < t.map.size; x++)
      if (x < 11 || x > 10 + width) t.map.height[at(x, y)] = heights[x < 11 ? 0 : 1];
  t.rebuild(true);
  const c = buildCrossing(t, from, to, kind)!;
  c.ticksLeft = 0;
  change?.(c);
  t.rebuild(true);
  return { ...town, c };
}
const partsFor = (t: Town, c: Crossing, turn: number) => partsOf(looking(turn), t, c, spanOf(t, c));
const isDrawn = ({ name }: Part) => name in sprites;

test('every width, state and side of every crossing has all its pictures', () => {
  const missing = new Set<string>();
  for (const kind of kinds) {
    const { min, max } = CROSSINGS[kind];
    for (let width = min; width <= max; width++)
      for (const vertical of [false, true])
        for (const heights of [
          [0, 0],
          [1, 0],
          [0, 2],
        ]) {
          const { t, c } = built(kind, width, vertical, heights);
          const all = buildingTicks(kind, width);
          const states: Partial<Crossing>[] = [
            {},
            { closed: true },
            ...[0.95, 0.7, 0.4, 0.1].map((part) => ({ ticksLeft: Math.ceil(all * part) })),
            ...bays(width).flatMap((_, damagedBay) => [{ damagedBay }, { damagedBay, ticksLeft: 9 }]),
          ];
          for (const state of kind === 'ferry' ? [{}] : states)
            for (const turn of TURNS)
              for (const part of partsFor(t, { ...c, ...state }, turn))
                if (!isDrawn(part)) missing.add(part.name);
        }
  }
  expect([...missing]).toEqual([]);
});

test('a ready bridge has one deck over each tile of water, and each length has its own row of parts', () => {
  const looks = new Set<string>();
  for (let width = 1; width <= 8; width++) {
    const { t, c } = built('timberLow', width);
    for (const turn of TURNS) {
      const parts = partsFor(t, c, turn);
      const decks = parts.filter(({ name }) => name.startsWith('decklow_'));
      expect(decks.map(({ x }) => x)).toEqual(Array.from({ length: width }, (_, i) => 11.5 + i));
      // The two halves of a bay look at each other, so the whole is the same from both banks.
      const cells = cellsOf(width);
      expect(cells.map(({ stage }) => stage)).toEqual(cells.map(({ stage }) => stage).reverse());
    }
    looks.add(
      cellsOf(width)
        .map(({ stage }) => stage)
        .join(),
    );
  }
  expect(looks.size).toBe(8);
});

test('only the street that leads onto a bridge passes between its rails', () => {
  for (const vertical of [false, true]) {
    const { t, c, at } = built('timberHigh', 5, vertical, [1, 0]);
    const near = (tile: number) => bridgeNear(t, (tile % 40) + 0.5, Math.floor(tile / 40) + 0.5);
    for (const x of [9, 10, 13, 16, 17]) expect(near(at(x, 16))).toBe(c);
    for (const bank of [10, 16]) for (const y of [14, 15, 17, 18]) expect(near(at(bank, y))).toBeUndefined();
  }
});

test('from every side the near rail comes after who walks there, and the deck before', () => {
  for (const vertical of [false, true])
    for (const turn of TURNS) {
      const { t, c, at } = built('timberHigh', 5, vertical, [1, 0]);
      const v = looking(turn);
      const parts = partsFor(t, c, turn);
      for (let x = 11; x < 16; x++) {
        const tile = at(x, 16);
        const [px, py] = [(tile % 40) + 0.5, Math.floor(tile / 40) + 0.5];
        const own = parts.filter((part) => part.x === px && part.y === py);
        const depth = depthOf(v, t, px, py);
        // The near rail of a tile fills the column on the near side of its middle.
        const [middle] = project(v, t, px, py);
        const place = placesOnDeck(v, t, c, depth);
        const rails = own
          .filter(({ name }) => name.startsWith('railhigh_'))
          .sort((a, b) => a.depth - b.depth);
        const deck = own.find(({ name }) => name.startsWith('deckhigh_'))!;
        expect(rails).toHaveLength(2);
        const columns = [Math.floor(middle / 40) - 1, Math.floor(middle / 40)].map(place);
        expect(columns.some((one) => one > deck.depth && one < rails[1].depth)).toBe(true);
        expect(rails[0].depth).toBeLessThan(Math.min(...columns.filter((one) => one > deck.depth)));
      }
      // A cart covers several columns: further to the front is always later.
      const isAlongA = (turn % 2 === 0) !== vertical;
      const place = placesOnDeck(v, t, c, depthOf(v, t, 13.5, 16.5));
      const [middle] = project(v, t, ...((vertical ? [16.5, 13.5] : [13.5, 16.5]) as [number, number]));
      const line = [-2, -1, 0, 1].map((far) => place(Math.floor(middle / 40) + far));
      expect(line).toEqual([...line].sort((a, b) => (isAlongA ? a - b : b - a)));
    }
});

test('people climb without a jump, from street to street, over banks of different height', () => {
  for (const kind of ['planks', 'timberLow', 'timberHigh'] as const)
    for (const heights of [
      [0, 0],
      [1, 0],
      [2, 0],
      [0, 1],
    ]) {
      const { t, c, at } = built(kind, kind === 'planks' ? 2 : 4, false, heights);
      const width = spanOf(t, c).high - 11;
      for (let x = 6; x < 18 + width; x++) t.state.roads[at(x, 16)] ||= 1;
      t.rebuild(true);
      let last = Number.NaN;
      for (let x = 7; x < 16 + width; x++)
        for (let part = 0; part < 1; part += 1 / 16) {
          const up = wayUp(t, at(x, 16), at(x + 1, 16), part);
          if (!Number.isNaN(last))
            expect(Math.abs(up - last), `${kind} ${heights} ${x + part}`).toBeLessThan(5);
          last = up;
        }
      // Over the water everybody is as high as the rules say.
      for (const tile of spanOf(t, c).line.water)
        expect(deckAt(t, (tile % 40) + 0.3, 16.5)).toBe(streetHeight(t, tile) * LEVEL);
    }
});

test('a click on the deck picks the bridge, a click beside it does not', () => {
  for (const vertical of [false, true])
    for (const turn of TURNS) {
      const { t, c, at } = built('timberHigh', 5, vertical);
      const v = looking(turn);
      const place = (x: number, y: number): [number, number] => (vertical ? [y, x] : [x, y]);
      for (const x of [11.5, 13.5, 15.5]) {
        const [px, py] = project(v, t, ...place(x, 16.5), 2 * LEVEL);
        expect(crossingUnder(v, t, px, py)).toBe(c);
        expect(tileUnder(v, t, px, py)).toBe(at(Math.floor(x), 16));
      }
      const [px, py] = project(v, t, ...place(13.5, 22.5));
      expect(crossingUnder(v, t, px, py)).toBeUndefined();
    }
});

test('a boat stays between the far pier and the near one, and in the middle of a narrow bay', () => {
  for (const turn of TURNS) {
    const { t, c, at } = built('timberHigh', 5);
    const v = looking(turn);
    const parts = partsFor(t, c, turn);
    for (const x of [11.5, 13.5, 15.5]) {
      const deck = parts.find(({ name, x: own }) => name.startsWith('deckhigh_') && own === x)!;
      // This pier stands behind the boat, and that one before it.
      const depths = parts.filter(({ name }) => name.startsWith('pierhigh_1')).map((pier) => pier);
      const [behind, before] = depths
        .filter((pier) => Math.abs(pier.x - x) === 0.5)
        .sort((a, b) => depthOf(v, t, a.x, a.y) - depthOf(v, t, b.x, b.y));
      for (let far = -1.5; far <= 1.5; far += 0.25) {
        const depth = hullUnderDeck(v, t, x, 16.5 + far);
        expect(depth).toBeLessThan(deck.depth);
        if (behind) expect(depth).toBeGreaterThan(behind.depth);
        if (before) expect(depth).toBeLessThan(before.depth);
      }
    }
    expect(isUnderDeck(t, 13.5, 17.9)).toBe(true);
    expect(isUnderDeck(t, 13.5, 18.6)).toBe(false);
    // A bay of one tile, at the bank: 1 + 3 + 1.
    expect(keepInBay(t, at(11, 16), [11.9, 16.5])[0]).toBeCloseTo(11.55, 5);
    expect(keepInBay(t, at(13, 16), [13.9, 16.5])[0]).toBe(13.9);
  }
});

test('over a broken bay everybody goes in the middle, and a closed bridge has a beam at both ends', () => {
  const { t, c, at } = built('timberLow', 7);
  damageCrossing(t, c, 1);
  expect([11, 12, 13, 14, 15, 16, 17].map((x) => laneOnDeck(t, at(x, 16), 'hand', 0.24) < 0.24)).toEqual([
    false,
    false,
    true,
    true,
    true,
    false,
    false,
  ]);
  expect(partsFor(t, c, 0).filter(({ name }) => /^decklow_\d_2/.test(name))).toHaveLength(3);
  delete c.damagedBay;
  closeCrossing(t, c, true);
  expect(partsFor(t, c, 0).filter(({ name }) => name.startsWith('bar_'))).toHaveLength(2);
});

test('the raft is where its passengers are, in both directions, for every width', () => {
  for (let width = 3; width <= 20; width++)
    for (const back of [false, true]) {
      const { t, c, home, from, to } = built('ferry', width);
      c.staffed = true;
      t.rebuild(true);
      c.staffed = true;
      const [a, b] = back ? [to, from] : [from, to];
      if (back) c.sailing = { to, until: t.state.tick };
      const w = send(t, 'hand', home.id, pathBetween(t, [a], [b])!);
      const trip = 30 + 32 * width;
      c.sailing = { to: b, until: t.state.tick + trip };
      for (let tick = 0; tick < trip; tick += 7) {
        const { at } = raftPlace(t, { ...c, sailing: { to: b, until: t.state.tick + trip - tick } });
        expect(at).toBeGreaterThanOrEqual(0);
        expect(at).toBeLessThanOrEqual(width - 1);
        // By the rules he stands on his first tile of water when loading is over, and needs 32 ticks for each next one.
        const steps = Math.min(width - 1, Math.max(0, (tick - 30) / 32));
        expect(at).toBeCloseTo(back ? width - 1 - steps : steps, 5);
      }
      expect(w.path).toHaveLength(width + 2);
    }
});

test('a barge that turns below or beside a bridge never stands in a pier', () => {
  const v = { ...looking(0), fronts: new Map() } as unknown as View;
  let routes = 0;
  for (const width of [3, 4, 5, 8])
    for (const vertical of [false, true]) {
      const { t, at } = built('timberHigh', width, vertical);
      // Down one column, across at some distance from the deck, and on or back in another column.
      for (let from = 0; from < width; from++)
        for (let to = 0; to < width; to++)
          for (let turns = -3; turns <= 3; turns++)
            for (const end of [6, -6]) {
              if (from === to) continue;
              const path: number[] = [];
              for (let y = -6; y <= turns; y++) path.push(at(11 + from, 16 + y));
              const way = Math.sign(to - from);
              for (let x = from + way; x !== to + way; x += way) path.push(at(11 + x, 16 + turns));
              const on = Math.sign(end - turns);
              for (let y = turns + on; y !== end + on; y += on) path.push(at(11 + to, 16 + y));
              routes++;
              for (let i = 0; i < path.length - 1; i++)
                for (let ticks = 0; ticks < 24; ticks += 4) {
                  const w = { id: 1, job: 'barge', bld: 0, path, i, t: ticks, wait: 0, units: 0 };
                  const { x, y, heading } = placeOfBoat(v, t, w as Walker, 0);
                  const isAlongX = heading === headingTo(v, 1, 0) || heading === headingTo(v, -1, 0);
                  if (hitsPier(t, x, y, isAlongX, 1.05, 0.3))
                    throw new Error(`width ${width}, ${from} to ${to}, turns at ${turns}, ends at ${end}`);
                }
            }
    }
  expect(routes).toBeGreaterThan(1000);
});

test('on the ramp of a bridge the wheels, the donkey and the driver stand on the planks', () => {
  for (const kind of ['timberLow', 'timberHigh'] as const) {
    const { t, at } = built(kind, 4);
    const path = Array.from({ length: 11 }, (_, i) => at(5 + i, 16));
    const w = { id: 1, job: 'cart', bld: 0, path, i: 0, t: 0, wait: 0 } as unknown as Walker;
    let leans = 0;
    for (let far = 1; far < 8; far += 0.125) {
      w.i = Math.floor(far);
      const up = upOnWay(t, path, far);
      const bodies = [0, 1, 2].map(() => ({ y: 0, skew: { y: 0 } }));
      const f = { parts: ['cart', 'donkey', 'driver'], bodies } as unknown as Figure;
      // Heading 3 shows the cart, the donkey and the driver, from back to front.
      putOnRamp(t, w, f, 3, far, up);
      const [cart, , driver] = bodies;
      expect(Math.abs(up - cart.y - surfaceAt(t, 5.5 + far - 0.42, 16.5))).toBeLessThan(3);
      expect(Math.abs(up - driver.y - surfaceAt(t, 5.5 + far + 0.52, 16.5))).toBeLessThan(3);
      if (bodies[1].skew.y) leans++;
    }
    expect(leans).toBeGreaterThan(kind === 'timberHigh' ? 12 : 5);
  }
});
