// How many of each band one sees. Only a very large fight has more people than the picture can carry, and then each band is thinner, and
// none of them is missing.
import { LIMITS } from '../../data/war/rules';
import { UNITS, type Unit } from '../../data/war/units';

export function shownOf(bands: readonly { unit: Unit; began: number }[]): number[] {
  const rides = (unit: Unit) => !!UNITS[unit].rides;
  const count = (isRider: boolean) =>
    bands.reduce(
      (sum, { unit, began }) => sum + (rides(unit) === isRider && !UNITS[unit].sails ? began : 0),
      0,
    );
  const horses = Math.min(LIMITS.horses, count(true));
  const part = [
    Math.min(1, (LIMITS.men - horses) / Math.max(1, count(false))),
    Math.min(1, horses / Math.max(1, count(true))),
  ];
  return bands.map(({ unit, began }) => Math.max(1, Math.floor(began * part[Number(rides(unit))])));
}
