import { expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { gapTo, tilesIn } from '../src/sim/ground';
import { send } from '../src/sim/people';
import { loadTown, saveTown } from '../src/sim/save';
import { bankAt } from '../src/sim/stoneLand';
import { Town } from '../src/sim/town';
import { during } from './switches';

test('old towns have no new fields and keep their books when stone opens', () => {
  // As the game was before the quarries.
  during({ stone: false }, () => {
    const town = new Town(VALLEY);
    const old = saveTown(town);
    expect(town.rules.goods).not.toContain('stone');
    expect(town.state.flows.stone).toBeUndefined();
    expect(town.place('quarry', 1, 14)).toBeNull();
    during({ stone: true, pit: false }, () => {
      expect(saveTown(loadTown(old).town!)).toBe(old);
      const bank = bankAt(VALLEY, 1, 14)!;
      town.state.freePlay!.cut = { [bank.tile]: bank.loads };
      expect(loadTown(saveTown(town)).town?.state.freePlay?.cut).toEqual(town.state.freePlay!.cut);
      // The month in which it became bare may be missing, but never be wrong.
      const free = town.state.freePlay!;
      free.bare = { [bank.tile]: 0 };
      expect(loadTown(saveTown(town)).town?.state.freePlay?.bare).toEqual(free.bare);
      for (const bad of [
        { [bank.tile]: 1 },
        { [bank.tile]: -1 },
        { [bank.tile]: 0.5 },
        { [VALLEY.gate]: 0 },
      ]) {
        free.bare = bad;
        expect(loadTown(saveTown(town)).town).toBeNull();
      }
      free.bare = { [bank.tile]: 0 };
      free.cut = { [bank.tile]: bank.loads - 1 };
      expect(loadTown(saveTown(town)).town).toBeNull();
      delete free.bare;
      for (const bad of [
        { [bank.tile]: -1 },
        { [bank.tile]: bank.loads + 1 },
        { [bank.tile]: 0.5 },
        { [VALLEY.gate]: 1 },
        { '-1': 1 },
      ]) {
        town.state.freePlay!.cut = bad;
        expect(loadTown(saveTown(town)).town).toBeNull();
      }
    });
    town.state.freePlay!.cut = { [bankAt(VALLEY, 1, 14)!.tile]: 1 };
    expect(loadTown(saveTown(town)).town).toBeNull();
  });
});

test('a saved quarry cannot share nine tiles with a road or another quarry', () => {
  during({ stone: true, pit: false }, () => {
    const t = new Town(VALLEY);
    t.pave(gapTo(t, new Set(tilesIn(t, 1, 14, 3)))!);
    const quarry = t.place('quarry', 1, 14)!;
    expect(quarry).toBeTruthy();
    expect(loadTown(saveTown(t)).town).toBeTruthy();
    const tile = 14 * VALLEY.size + 1;
    t.state.roads[tile] = 1;
    expect(loadTown(saveTown(t)).town).toBeNull();
    t.state.roads[tile] = 0;
    t.state.blds.push({ ...quarry, id: t.state.next++ });
    expect(loadTown(saveTown(t)).town).toBeNull();
    t.state.blds.pop();
    for (const units of [-1, 0.5, 41]) {
      quarry.stock.stone = units;
      expect(loadTown(saveTown(t)).town).toBeNull();
    }
  });
});

test('the previous year does not let a merchant carry an impossible stone shipment', () => {
  during({ stone: true, pit: false }, () => {
    const t = new Town(VALLEY);
    const w = send(t, 'merchant', 0, [t.map.gate]);
    w.trip = { partner: 'cortona', year: t.state.freePlay!.trade.year - 1, stops: [], load: { stone: 20 } };
    expect(loadTown(saveTown(t)).town).toBeTruthy();
    for (const load of [{ stone: 20000 }, { stone: 20, grain: 1 }]) {
      w.trip.load = load;
      expect(loadTown(saveTown(t)).town).toBeNull();
    }
    w.trip.load = { stone: 20 };
    w.trip.partner = 'pisae';
    expect(loadTown(saveTown(t)).town).toBeNull();
  });
});
