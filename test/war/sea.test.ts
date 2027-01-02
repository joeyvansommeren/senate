// Who comes over the water: when, what it stops, the five answers to it, and the day on which our ships meet them.

import { describe, expect, test } from 'bun:test';
import { LOAD } from '../../src/data/goods';
import { HULLS } from '../../src/data/hulls';
import { RAIDS } from '../../src/data/war/rules';
import { WAR_SHIPS } from '../../src/data/war/ships';
import { MONTH } from '../../src/data/year';
import { today } from '../../src/sim/calendar';
import { visitOf, waterPost } from '../../src/sim/posts';
import { loadTown, saveTown } from '../../src/sim/save';
import { fightOf, finishFight, tellBands } from '../../src/sim/war/battle';
import { warOf } from '../../src/sim/war/book';
import { findSea, landOf } from '../../src/sim/war/field';
import { fleetCounts, hasSeaWar, setGuard, warShips, whoSails } from '../../src/sim/war/fleet';
import { SHUT } from '../../src/sim/war/land';
import { oddsAtSea } from '../../src/sim/war/odds';
import { answerProblem, answerRaid, raidOf, sendRaid, talkNeeds } from '../../src/sim/war/raids';
import { isSeaShut, mayComeBySea } from '../../src/sim/war/sea';
import { chooseWar } from '../../src/sim/war/setting';
import { giveMarines, giveShip, LAKE, live, MOUTH, type SeaTown, seaTown, untilMonth } from './sea-town';
import { warTown } from './war-town';

/** A town in May with these ships and their spears, and so many men who come in so many months. */
function fleet(kinds: (keyof typeof WAR_SHIPS)[], men = 16, months = 1, map = MOUTH): SeaTown {
  const town = seaTown(kinds.includes('trireme') ? 'wars' : 'raids', map);
  for (const kind of kinds) giveShip(town, kind);
  untilMonth(town.t, 5);
  if (kinds.some((kind) => WAR_SHIPS[kind].marines)) giveMarines(town.t);
  sendRaid(town.t, months, men, map === LAKE ? 'lakemen' : 'crews');
  return town;
}
const untilFight = ({ t }: SeaTown) => {
  live(t, 14, () => fightOf(t));
  return fightOf(t)!;
};

describe('who comes', () => {
  test('by water only from April to October, and only to a town that lives from the sea or the lake', () => {
    const { t, quay, landing } = seaTown();
    const months = Array.from({ length: 12 }, (_, i) => i + 1);
    expect(months.filter((month) => mayComeBySea(t, 'crews', month))).toEqual([4, 5, 6, 7, 8, 9, 10]);
    expect(mayComeBySea(t, 'lakemen', 5)).toBe(false);
    t.state.blds = t.state.blds.filter((b) => b !== quay && b !== landing);
    t.rebuild();
    expect(mayComeBySea(t, 'crews', 5)).toBe(false);
    const lake = seaTown('raids', LAKE).t;
    expect(mayComeBySea(lake, 'lakemen', 5)).toBe(true);
    expect(mayComeBySea(lake, 'crews', 5)).toBe(false);
    expect(mayComeBySea(warTown('wars').t, 'crews', 5)).toBe(false);
  });

  test('a town that chose raids before there were ships hears nothing of them until it builds a shed', () => {
    const { t, shed } = seaTown();
    delete warOf(t)!.sea;
    t.state.blds = t.state.blds.filter((b) => b !== shed);
    t.rebuild();
    expect(hasSeaWar(t)).toBe(false);
    expect(mayComeBySea(t, 'crews', 5)).toBe(false);
    t.state.blds.push(shed);
    t.rebuild();
    expect(mayComeBySea(t, 'crews', 5)).toBe(true);
  });

  test('ships on guard that count for all of them, and they row on', () => {
    // The same towns for some years: one has a fleet in May, and the other has none.
    const count = (kinds: (keyof typeof WAR_SHIPS)[]) => {
      const sum = { passed: 0, came: 0 };
      const town = seaTown();
      const { t } = town;
      for (const kind of kinds) Object.assign(giveShip(town, kind), { guard: true });
      warOf(t)!.since = -RAIDS.notBefore;
      giveMarines(t);
      for (let year = 0; year < 12; year++) {
        for (const ship of warShips(t)) ship.since = t.month();
        live(t, 12, () => raidOf(t));
        const raid = raidOf(t);
        if (raid?.who === 'crews') sum.came++;
        if (raid) delete warOf(t)!.coming;
      }
      sum.passed = warOf(t)!.past.filter(({ who, how }) => who === 'crews' && how === 'passed').length;
      return sum;
    };
    const [none, some] = [count([]), count(['liburna', 'liburna', 'liburna'])];
    expect(none.passed).toBe(0);
    expect(none.came).toBeGreaterThan(0);
    expect(some.came).toBe(0);
    expect(some.passed).toBeGreaterThan(0);
  }, 60_000);
});

describe('before the coast', () => {
  test('no partner comes by water and nobody fishes, until they are answered or ships are on guard', () => {
    const town = seaTown();
    const { t, landing } = town;
    untilMonth(t, 5);
    expect(waterPost(t)).toBeDefined();
    const byWater = (after: number) => visitOf(t, 'pisae', after)?.by === 'water';
    expect(byWater(0)).toBe(true);
    sendRaid(t, 4, 32, 'crews');
    expect([0, 1, 2, 3, 4, 5].map((n) => isSeaShut(t, t.month() + n))).toEqual([
      ...[false, false, true, true, true, false],
    ]);
    expect([0, 1, 2, 3, 4, 5].map(byWater)).toEqual([true, true, false, false, false, true]);
    live(t, 2.2, () => isSeaShut(t));
    const isOut = () => t.state.walkers.some((w) => w.job === 'boat' && w.bld === landing.id && w.left !== 1);
    live(t, 0.5, () => !isOut());
    for (let i = 0; i < MONTH / 2; i++) {
      t.step();
      expect(isOut()).toBe(false);
    }
    // One liburna counts for half of two boats, and the way is open.
    const { id } = giveShip(town, 'liburna');
    giveMarines(t);
    expect(isSeaShut(t)).toBe(true);
    setGuard(t, id, true);
    expect(fleetCounts(t)).toBe(WAR_SHIPS.liburna.counts);
    expect(isSeaShut(t)).toBe(false);
    expect(byWater(0)).toBe(true);
  });
});

describe('the answers', () => {
  test('no gate stops a boat, and no ship stops a road', () => {
    const { t } = fleet(['guardboat', 'guardboat']);
    expect(answerProblem(t, raidOf(t)!, 'shut')).toBe('byWater');
    expect(answerProblem(t, raidOf(t)!, 'sail')).toBeUndefined();
    sendRaid(t, 1, 16, 'road');
    expect(answerProblem(t, raidOf(t)!, 'sail')).toBe('byLand');
    const empty = fleet([]).t;
    expect(answerProblem(empty, raidOf(empty)!, 'sail')).toBe('noShips');
  });

  test('a place to fish is what they want', () => {
    const { t, landing } = fleet([], 32, 3);
    const needs = talkNeeds(t, raidOf(t)!);
    expect(needs).toMatchObject({ plots: { wants: 4 }, landings: { now: 1, wants: 2 } });
    expect(answerProblem(t, raidOf(t)!, 'talk')).toBe('talk');
    t.state.blds.push({ ...structuredClone(landing), id: t.state.next++, x: landing.x, y: landing.y });
    for (const b of t.state.blds.filter(({ kind }) => kind === 'plot').slice(0, 4))
      Object.assign(b, { live: false, floors: 0 });
    t.rebuild();
    expect(answerRaid(t, 'talk')).toBe(true);
    expect(raidOf(t)).toBeUndefined();
    expect(warOf(t)!.past.at(-1)).toMatchObject({ who: 'crews', how: 'talk' });
  });

  test('who says nothing has a captain: he sails, or meets them on the beach, or leaves the door open', () => {
    const sails = fleet(['liburna']);
    expect(untilFight(sails)).toMatchObject({ sea: true });
    expect(raidOf(sails.t)!.answer).toBe('sail');
    const beach = fleet([]);
    giveMarines(beach.t);
    warOf(beach.t)!.bands[0].aboard = undefined;
    delete warOf(beach.t)!.bands[0].aboard;
    expect(untilFight(beach).sea).toBeUndefined();
    const weak = fleet(['guardboat'], 48);
    live(weak.t, 2, () => !raidOf(weak.t));
    expect(warOf(weak.t)!.past.at(-1)).toMatchObject({ how: 'give' });
    const open = fleet([]);
    live(open.t, 2, () => !raidOf(open.t));
    expect(warOf(open.t)!.past.at(-1)).toMatchObject({ how: 'give', loads: 4 });
  });

  test('a day without rowers is a day without ships', () => {
    const { t, shed } = fleet(['liburna']);
    expect(answerRaid(t, 'sail')).toBe(true);
    shed.paused = true;
    shed.staffed = false;
    live(t, 2, () => !raidOf(t));
    expect(warOf(t)!.past.at(-1)).toMatchObject({ how: 'give' });
  });
});

describe('the day', () => {
  test('on wide water, every ship on a tile where she floats, for each map and up to six of them', () => {
    for (const map of [MOUTH, LAKE])
      for (const lines of [1, 3, 6]) {
        const { t } = seaTown('raids', map);
        const sea = findSea(t, lines)!;
        expect(sea).toMatchObject({ sea: true });
        const land = landOf(t, sea);
        const shut = Array.from(land.kind).filter((kind) => kind === SHUT).length;
        expect(shut).toBeLessThanOrEqual(0.2 * land.kind.length);
      }
  });

  test('two boats against a liburna and a guard boat: everybody on board counts, and the same day ends the same', () => {
    const town = fleet(['liburna', 'guardboat'], 32);
    const { t } = town;
    expect(['sure', 'likely']).toContain(oddsAtSea(t, raidOf(t)!)!.odds);
    const f = untilFight(town);
    expect(f.bands.map(({ unit, side, men }) => [unit, side, men])).toEqual([
      ['liburna', 0, 16],
      ['guardboat', 0, HULLS.guardboat.crew],
      ['raidboat', 1, 16],
      ['raidboat', 1, 16],
    ]);
    const { town: twin } = loadTown(saveTown(t));
    for (const one of [t, twin!]) finishFight(one);
    expect(saveTown(twin!)).toBe(saveTown(t));
    const past = warOf(t)!.past.at(-1)!;
    expect(past).toMatchObject({
      who: 'crews',
      how: 'won',
      sea: true,
      ours: { called: 16 + HULLS.guardboat.crew },
    });
    expect(warOf(t)!.fight).toBeUndefined();
    expect(warOf(t)!.bands.every(({ called }) => !called)).toBe(true);
    // Who died has a name, a trade and a home that stands.
    for (const man of warOf(t)!.stone) expect(t.bld(man.home)?.kind).toBe('plot');
  });

  test('a saved fight on the water goes on from the same beat', () => {
    const town = fleet(['guardboat', 'guardboat'], 16);
    const { t } = town;
    untilFight(town);
    tellBands(t, 'go');
    for (let i = 0; i < 200 && fightOf(t); i++) {
      t.step();
      if (i % 40) continue;
      const { town: copy } = loadTown(saveTown(t));
      expect(copy?.state).toEqual(t.state);
    }
  });

  test('who loses gives what they came for, and the beaten ship waits for the yard', () => {
    const town = fleet(['guardboat'], 64);
    const { t } = town;
    // No captain rows out for nothing, so the player has to say it.
    expect(oddsAtSea(t, raidOf(t)!)!.odds).toBe('hopeless');
    expect(answerRaid(t, 'sail')).toBe(true);
    untilFight(town);
    finishFight(t);
    const past = warOf(t)!.past.at(-1)!;
    expect(past).toMatchObject({ how: 'lost', sea: true });
    expect(past.loads).toBe(16);
    const [ship] = warShips(t);
    expect(ship.hit).toBe(true);
    expect(whoSails(t, 'called')).toEqual([]);
    const wood = t.state.blds.reduce((sum, b) => sum + (b.stock.wood ?? 0), 0);
    live(t, 3, () => !ship.hit);
    expect(ship.hit).toBeUndefined();
    expect(wood - t.state.blds.reduce((sum, b) => sum + (b.stock.wood ?? 0), 0)).toBe(
      (HULLS.guardboat.mend.wood! / LOAD) * LOAD,
    );
  });

  test('never more than one of eight on board dies, in many fights', () => {
    for (let seed = 1; seed < 12; seed++) {
      const town = fleet(['liburna', 'guardboat'], 48);
      raidOf(town.t)!.seed = seed * 7919;
      answerRaid(town.t, 'sail');
      untilFight(town);
      finishFight(town.t);
      const { ours } = warOf(town.t)!.past.at(-1)!;
      expect(ours!.died).toBeLessThanOrEqual(Math.floor(ours!.called / 8));
      expect(warOf(town.t)!.stone).toHaveLength(ours!.died);
    }
  }, 60_000);

  test('peace in the middle of their visit: they turn round, and the sea is open', () => {
    const { t } = fleet([], 32, 2);
    live(t, 0.6);
    expect(isSeaShut(t)).toBe(true);
    chooseWar(t, 'peace');
    expect(isSeaShut(t)).toBe(false);
    expect(raidOf(t)).toBeUndefined();
    expect(today(t).month).toBeGreaterThan(4);
  });
});
