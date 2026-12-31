// What grows on the land of a ditch, and what its water is worth there in a year.
import { CROPS, FIELD_CROPS } from '../data/fields';
import { PLANTS, PRESSES } from '../data/vines';
import { fieldAt, fieldsOf, isField, isInReach, roomOfHouse, unitsOf, waysToFields } from './fieldLand';
import { timesAYear } from './fieldWork';
import { groveAt, isNearPress, plantsOf, roomOfPress, waysToPlants } from './groveLand';
import { waterLayout } from './irrigation';
import type { Town } from './town';
import type { Bld, Ditch, FieldCrop } from './types';

export interface WetCrop {
  crop: FieldCrop;
  tiles: number;
  /** Units that this water adds in a year. Vegetables grow nowhere else, so there it is all of them. */
  units: number;
}
/** Units that water adds to this tile in a year. A dry bed of vegetables gives nothing, so there it is all of them. */
export const waterGives = (t: Town, crop: FieldCrop, tile: number) =>
  (unitsOf(t, crop, tile, true) - (CROPS[crop].isPicked ? 0 : unitsOf(t, crop, tile, false))) *
  timesAYear(crop);
export interface CropLoss {
  /** Crops, vines and olive trees that stand on these tiles themselves. */
  under: number[];
  /** Fields that no farmhouse can reach any more, and plants that no press can. */
  alone: number[];
  /** Units a year, by the farmhouse that works them now. */
  units: Map<number, number>;
}
/** What the fields lose if a ditch comes on these tiles. People still cross it where a street does. */
export function cropsLost(t: Town, tiles: number[]): CropLoss {
  const cut = new Set(tiles.filter((tile) => !t.state.roads[tile]));
  const under = tiles.filter((tile) => isField(t, tile));
  const farms = t.listOf('farmhouses', ['farmhouse']);
  const known = new Map<number, ReturnType<typeof waysToFields>>();
  const reaches = (b: Bld, tile: number) => {
    if (!known.has(b.id)) known.set(b.id, waysToFields(t, b, cut));
    return known.get(b.id)!.has(tile);
  };
  const alone = farms
    .filter((b) => tiles.some((tile) => isInReach(t, b, tile)))
    .flatMap((b) => fieldsOf(t, b.id).filter((tile) => !cut.has(tile) && !reaches(b, tile)))
    .filter(
      (tile) => !farms.some((b) => isInReach(t, b, tile) && roomOfHouse(t, b.id) > 0 && reaches(b, tile)),
    );
  alone.push(...plantsAlone(t, cut));
  const units = new Map<number, number>();
  for (const tile of [...under, ...alone]) {
    // A vine or an olive tree goes too, but it belongs to no farmhouse.
    const { farm, crop } = fieldAt(t, tile) ?? {};
    if (farm && crop) units.set(farm, (units.get(farm) ?? 0) + unitsOf(t, crop, tile) * timesAYear(crop));
  }
  return { under, alone, units };
}
/** Vines and olive trees that lose their press to such a cut, and find no other one. */
export function plantsAlone(t: Town, cut: ReadonlySet<number>): number[] {
  if (!t.state.freePlay?.groves) return [];
  const presses = t.listOf('presses', PRESSES);
  const known = new Map<number, ReturnType<typeof waysToPlants>>();
  const reaches = (b: Bld, tile: number) => {
    if (!known.has(b.id)) known.set(b.id, waysToPlants(t, b, cut));
    return isNearPress(t, b, tile) && known.get(b.id)!.has(tile);
  };
  return presses
    .filter((b) => [...cut].some((tile) => isNearPress(t, b, tile)))
    .flatMap((b) => plantsOf(t, b.id).filter((tile) => !cut.has(tile) && !reaches(b, tile)))
    .filter((tile) => {
      const { press } = PLANTS[groveAt(t, tile)!.plant];
      return !presses.some((b) => b.kind === press && roomOfPress(t, b.id) > 0 && reaches(b, tile));
    });
}
/** As if the water runs, also when the wheel stands still now. */
export function cropsOn(t: Town, line: Ditch): WetCrop[] {
  const ground = waterLayout(t).lines.find((one) => one.line === line)?.ground ?? new Set<number>();
  return FIELD_CROPS.flatMap((crop) => {
    const tiles = [...ground].filter((tile) => {
      const field = fieldAt(t, tile);
      return field?.crop === crop && field.farm > 0;
    });
    const units = tiles.reduce((sum, tile) => sum + waterGives(t, crop, tile), 0);
    return tiles.length ? [{ crop, tiles: tiles.length, units }] : [];
  });
}
/** The ditch that begins at this wheel. */
export const ditchOf = (t: Town, pump: Bld): Ditch | undefined =>
  waterLayout(t).lines.find(({ line }) => line.pump !== undefined && t.buildingAt[line.source] === pump.id)
    ?.line;
