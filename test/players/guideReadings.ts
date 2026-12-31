// Fixed starts under the ordinary rules only. Keep the readings, never a live town or its Undo list.
// Each test also runs alone, in either order. The other starts still play independently.
import { Town } from '../../src/sim/town';
import { orderOfYear } from '../../src/sim/townOrder';
import type { MapDef } from '../../src/sim/types';
import { watchFires } from './fire';
import { playFree } from './free';
import { followForTenYears } from './levels';
import { varied } from './starts';

function oncePerOpening<T>(play: (map: MapDef, offer: number) => T) {
  const readings = new Map<MapDef, Map<number, T>>();
  return (map: MapDef, offer: number) => {
    let offers = readings.get(map);
    if (!offers) {
      offers = new Map();
      readings.set(map, offers);
    }
    if (!offers.has(offer)) offers.set(offer, play(map, offer));
    return structuredClone(offers.get(offer)!);
  };
}

// balance-start and town-order both read the same 48 month ends for each guide opening.
export const firstFourYears = oncePerOpening((map, offer) => {
  const t = varied(new Town(map, 'freePlay'), 0);
  let asked = 0;
  let decent = 0;
  let owes = 0;
  let late = 0;
  playFree(t, 48, offer, () => {
    if (!asked && orderOfYear(t)) asked = t.month();
    if (!decent && t.state.blds.some((b) => b.q >= 2)) decent = t.month();
    if (t.month() >= 30) owes = Math.max(owes, -t.state.money);
    if (orderOfYear(t)?.state === 'late') late++;
  });
  return { asked, decent, owes, late };
});

// fire-players and levels-guide both follow the guide every 100 ticks and read each tick on Stern.
export const sternOpening = oncePerOpening((map, offer) => {
  const t = varied(new Town(map, 'freePlay', 'stern'), 0);
  const fire = watchFires(t);
  const level = followForTenYears(t, offer, fire.read);
  return { level, fire: fire.report() };
});
