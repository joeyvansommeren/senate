import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { MONTH } from '../src/data/year';
import { crossingTraffic, isOnRaft } from '../src/sim/crossingTraffic';
import { doorsOf } from '../src/sim/ground';
import { saveTown } from '../src/sim/save';
import { isWhole } from '../src/sim/whole';
import { ready, run } from './crossing-town';

for (const collects of [false, true])
  test(`remove a granary during boarding: the trader lands before going to the ${collects ? 'next store' : 'gate'}`, () => {
    const { t, c, at, store, to } = ready('ferry');
    const barn = t.place('granary', 16, 17)!;
    barn.site = 0;
    if (collects) store.stock.pottery = LOAD;
    t.rebuild();
    t.setTrade('pisae', 'grain', { kind: 'buy', loads: 3 });
    t.setTrade('pisae', 'pottery', { kind: 'sell', loads: 0 });
    // The small test river has no entry in mapOf, so use the save reader's own check against this map.
    const whole = () => isWhole(JSON.parse(saveTown(t)).state, t.map);
    for (let n = 0; n < MONTH && !t.state.walkers.some((w) => w.trip && isOnRaft(t, w)); n++) t.step();
    const trader = t.state.walkers.find((w) => w.trip)!;
    expect(trader.place).toBe(barn.id);
    expect(isOnRaft(t, trader)).toBe(true);
    expect(whole()).toBe(true);
    expect(t.remove(at(16, 17))).toBe(true);
    expect(whole()).toBe(true);
    expect(trader.place).toBe(collects ? store.id : undefined);
    expect(trader.units).toBe(0);
    expect(isOnRaft(t, trader)).toBe(true);
    for (let n = 0; n < MONTH && isOnRaft(t, trader); n++) t.step();
    expect(trader.path[trader.i]).toBe(to);
    expect(collects ? doorsOf(t, store) : [t.map.gate]).toContain(trader.path.at(-1)!);
    expect(store.stock.pottery ?? 0).toBe(collects ? LOAD : 0);
    run(t, 450);
    expect(crossingTraffic(t, c).carts).toBe(2);
    expect(t.state.walkers).not.toContain(trader);
    expect(store.stock.pottery ?? 0).toBe(0);
  });
