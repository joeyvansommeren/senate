// The visits in towns that somebody plays: under the law, with answers, with Undo at any moment, and through a save.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { EVENTS } from '../src/data/events';
import { FREE_MAPS } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { eventOf, isNewsTrue } from '../src/sim/events';
import { tileAt } from '../src/sim/ground';
import { bargeSails, boatmanAt, boatmanOf, isLampOffered, lampMonth, lightLamp } from '../src/sim/harbour';
import { loadTown, saveTown } from '../src/sim/save';
import { areBucketsOffered, callNeighbours, wolfOf } from '../src/sim/wolf';
import { TownLaw } from './law';
import { LAWS } from './laws';
import { varied } from './players/starts';
import { Steward, TRADES } from './players/steward';

/** He pauses each Watch post, so roofs can smell even on its round. */
class Careless extends Steward {
  override act() {
    super.act();
    for (const b of this.t.listOf('watch', ['watch'])) if (!b.paused) this.t.pause(b.id, true);
  }
}
const came = new Set<string>();
// They come to each town here, and not to one in two.
const boatChance = EVENTS.boatman.chance;
const wolfChance = EVENTS.wolf.chance;
beforeAll(() => {
  EVENTS.boatman.chance = EVENTS.wolf.chance = 1;
});
afterAll(() => {
  EVENTS.boatman.chance = boatChance;
  EVENTS.wolf.chance = wolfChance;
});
for (const [i, map] of FREE_MAPS.entries())
  test(`${map.key}: the visits keep the laws, with and without an answer`, () => {
    const player = new Careless(map, TRADES.fish, { pause: 131 + 7 * i });
    const t = varied(player.t, i);
    t.state.freePlay!.card = -1;
    const law = new TownLaw(t, LAWS);
    let asked = 0;
    while (t.month() < 48) {
      if (t.state.tick >= 5 && (t.state.tick - 5) % player.ways.pause === 0) player.act();
      const wrong = law.check();
      t.step();
      t.news.length = 0;
      wrong.push(...law.check(t.state.tick % (6 * MONTH) === 33));
      const roof = wolfOf(t)?.b;
      const isLamp = isLampOffered(t);
      if ((isLamp || (roof && areBucketsOffered(t, roof))) && t.state.tick % 40 === 0) {
        came.add(isLamp ? 'boatman' : 'wolf');
        const { money } = t.state;
        const say = isLamp ? lightLamp : callNeighbours;
        expect(say(t)).toBe('');
        expect(loadTown(saveTown(t)).town).not.toBeNull();
        // The first time it is taken back, and the second time it stays.
        if (asked++ % 2 === 0) {
          t.undo();
          expect(Math.abs(t.state.money - money)).toBeLessThan(1e-6);
        }
      }
      if (wrong.length) throw Error(`${t.state.tick}: ${wrong.join('\n')}`);
    }
    for (const id of ['boatman', 'wolf'] as const)
      expect(['said', 'waits']).not.toContain(eventOf(t, id)?.state ?? 'none');
  }, 60_000);
test('both of them came to one of these towns', () => {
  expect([...came].sort()).toEqual(['boatman', 'wolf']);
});

test('a real docking survives a save, and removing its quay clears the scene and cancels its winter barge', () => {
  const player = new Steward(FREE_MAPS[1], TRADES.fish, { pause: 138 });
  const t = varied(player.t, 1);
  t.state.freePlay!.card = -1;
  while (t.month() < 72 && boatmanAt(t) === undefined) {
    if (t.state.tick >= 5 && (t.state.tick - 5) % player.ways.pause === 0) player.act();
    t.step();
    t.news.length = 0;
  }
  const guest = boatmanOf(t)!;
  expect(boatmanAt(t)).toBe(0);
  expect(t.state.walkers.some((w) => w.job === 'barge' && w.bld === guest.b.id)).toBe(true);
  const file = saveTown(t);
  const removeQuay = () => {
    const opened = loadTown(file).town!;
    expect(boatmanAt(opened)).toBe(0);
    expect(boatmanOf(opened)?.b.id).toBe(guest.b.id);
    return opened;
  };
  const without = removeQuay();
  const key = `news-boatman-${guest.event.cycle}`;
  expect(isNewsTrue(without, key)).toBe(true);
  const tile = tileAt(t, guest.b.x, guest.b.y);
  expect(without.remove(tile)).toBe(true);
  expect(boatmanAt(without)).toBeUndefined();
  expect(isNewsTrue(without, key)).toBe(false);
  const withLamp = removeQuay();
  expect(lightLamp(withLamp)).toBe('');
  const november = lampMonth(withLamp)!;
  const lit = loadTown(saveTown(withLamp)).town!;
  expect(bargeSails(lit, november - lit.month())).toBe(true);
  while (lit.month() < november) {
    lit.step();
    lit.news.length = 0;
  }
  expect(boatmanAt(lit)).toBeUndefined();
  expect(bargeSails(lit)).toBe(true);
  expect(lit.remove(tile)).toBe(true);
  expect(bargeSails(lit)).toBe(false);
  const after = loadTown(saveTown(lit)).town!;
  expect(eventOf(after, 'boatman')?.tick).toBe(guest.event.tick);
  expect(bargeSails(after, november - after.month())).toBe(false);
}, 60_000);
