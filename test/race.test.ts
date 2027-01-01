import { expect, test } from 'bun:test';
import { COLOURS, RACES, TALES, taleOf } from '../src/data/circus';
import { tableOf } from '../src/view/greatParts';
import { eighthOf, LAPS, orderOf, raceAt, roundsOf } from '../src/view/raceRun';

const { race: track } = tableOf('circus');
const RUN = RACES.lasts - RACES.honour;
const moments = Array.from({ length: 200 }, (_, i) => (RUN * (i + 1)) / 200);

test('the winner of the rules is the first at the end, whatever happened before', () => {
  for (const tale of TALES)
    for (const won of COLOURS.keys())
      for (const seed of [1, 17206, 999]) {
        const { racers, over } = raceAt(track!, won, tale, seed, RUN);
        const order = [...racers.keys()].sort((a, b) => racers[b].laps - racers[a].laps);
        expect(order).toEqual(orderOf(won, seed));
        expect(over).toBe(LAPS);
        // One can see it: they do not come in at the same moment.
        expect(racers[order[0]].laps - racers[order[1]].laps).toBeGreaterThan(0.05);
      }
});

test('nobody drives back, nobody jumps, and nobody drives through the wall', () => {
  const [cx] = track!.middle;
  for (const tale of TALES) {
    let before = raceAt(track!, 1, tale, 5, 0).racers;
    for (let ticks = 1; ticks <= RACES.lasts; ticks++) {
      const { racers } = raceAt(track!, 1, tale, 5, ticks);
      for (const [i, one] of racers.entries()) {
        expect(one.laps).toBeGreaterThanOrEqual(before[i].laps - 1e-9);
        expect(Math.hypot(one.x - before[i].x, one.y - before[i].y)).toBeLessThan(0.45);
        if (one.y > track!.wall[0] && one.y < track!.wall[1])
          expect(Math.abs(one.x - cx)).toBeGreaterThan(0.3);
        expect(Math.abs(one.x)).toBeLessThan(3);
        expect(Math.abs(one.y)).toBeLessThan(6);
      }
      before = racers;
    }
  }
});

test('they pass each other in every race, and the tale of the sign writer is what one sees', () => {
  const places = (tale: (typeof TALES)[number], seed: number) =>
    moments.map((ticks) => {
      const { racers } = raceAt(track!, 2, tale, seed, ticks);
      return racers.filter(({ laps }) => laps > racers[2].laps).length;
    });
  for (const seed of [3, 40, 77]) {
    for (const tale of TALES) {
      const order = moments.map((ticks) => {
        const { racers } = raceAt(track!, 2, tale, seed, ticks);
        return [...racers.keys()].sort((a, b) => racers[b].laps - racers[a].laps).join('');
      });
      expect(order.filter((now, i) => i && now !== order[i - 1]).length).toBeGreaterThan(4);
    }
    const usual = (some: number[]) => some.slice(40, 160).reduce((sum, n) => sum + n, 0) / 120;
    expect(usual(places('leads', seed))).toBeLessThan(1);
    expect(usual(places('comeback', seed))).toBeGreaterThan(2.3);
    expect(usual(places('outside', seed))).toBeGreaterThan(1);
  }
  expect(new Set([-27, -26, -25].map(taleOf)).size).toBe(3);
});

test('eight ways to look, in the order of the clock seen from below', () => {
  expect([eighthOf(0, -1), eighthOf(1, -1), eighthOf(1, 0), eighthOf(0, 1), eighthOf(-1, 0)]).toEqual([
    0, 1, 2, 4, 6,
  ]);
});

test('runners on foot go on evenly in a new town and in one of ten years, and never back', () => {
  for (const years of [0, 10, 60])
    for (let runner = 0; runner < 6; runner++) {
      const from = years * 500_000 + 123;
      for (let clock = from; clock < from + 60_000; clock += 16) {
        const step = roundsOf(clock + 16, runner) - roundsOf(clock, runner);
        // A round in nine seconds, and four of a hundred more or less.
        expect(step).toBeGreaterThan((16 / 9000) * 0.95);
        expect(step).toBeLessThan((16 / 9000) * 1.05);
      }
    }
});

test('eight teams in the great circus: each colour has two, one of the colour that won comes in first, and nobody jumps', () => {
  const track = tableOf('greatCircus').race!;
  for (const seed of [4, 5])
    for (const tale of TALES) {
      const last = RACES.lasts - RACES.honour;
      const end = raceAt(track, 2, tale, seed, last).racers;
      expect(end).toHaveLength(8);
      const first = end.indexOf([...end].sort((a, b) => b.laps - a.laps)[0]);
      expect(first % COLOURS.length).toBe(2);
      let before = raceAt(track, 2, tale, seed, 1).racers;
      for (let ticks = 2; ticks < last; ticks++) {
        const now = raceAt(track, 2, tale, seed, ticks).racers;
        for (const [i, one] of now.entries()) {
          expect(one.laps).toBeGreaterThanOrEqual(before[i].laps);
          expect(Math.hypot(one.x - before[i].x, one.y - before[i].y)).toBeLessThan(1.2);
        }
        before = now;
      }
    }
});
