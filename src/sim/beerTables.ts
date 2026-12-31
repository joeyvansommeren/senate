// A bench belongs to the street beside it. A family can hear several benches but brings only one jar.
import { BENCH_STEPS } from '../data/supper';
import { piecesOf } from './beautyLayout';
import { doorsAt, doorsOf, stepsAround, xyOf } from './ground';
import { sellsFood } from './market';
import { eatsBread } from './meals';
import { homesOn } from './rounds';
import { type Scene, settledHome } from './story/facts';
import type { Town } from './town';
import type { Bld } from './types';

const gateRow = (t: Town) => Math.floor(t.map.gate / t.map.size);

export function onSupperStreet(t: Town) {
  const edge = t.state.freePlay?.scenario?.answers.includes('street/edge');
  const row = gateRow(t);
  return (home: Bld) => !edge || home.y > row;
}

export function placeAtSupper(t: Town) {
  const onStreet = onSupperStreet(t);
  const seats = piecesOf(t).filter((p) => p.kind === 'bench');
  const street = seats.flatMap(({ tile }) => doorsAt(t, ...xyOf(t, tile), 1));
  const near = stepsAround(t, street, BENCH_STEPS);
  return (home: Bld) => {
    if (!onStreet(home)) return 'outside';
    if (!doorsOf(t, home).some((door) => near.has(door))) return 'far';
    if (!settledHome(home)) return 'settling';
    if (!home.got.food) return 'hungry';
    return home.beer ? 'ready' : 'waiting';
  };
}

export const SUPPER_MEASURES = {
  barleyTiles: ({ t }: Scene) =>
    Object.values(t.state.freePlay?.fields ?? {}).filter((field) => field.farm && field.crop === 'barley')
      .length,
  brewhouses: ({ t }: Scene) => t.listOf('brewhouse', ['brewhouse']).length,
  supperPlots: ({ t }: Scene) => t.listOf('plot', ['plot']).filter(onSupperStreet(t)).length,
  servedPlots: ({ t }: Scene) => {
    const rounds = new Set(t.state.blds.filter(sellsFood).flatMap((b) => b.beats));
    const served = homesOn(
      t,
      t.state.beats.filter((beat) => rounds.has(beat.id)).flatMap((beat) => beat.tiles),
    );
    return t
      .listOf('plot', ['plot'])
      .filter(onSupperStreet(t))
      .filter((b) => served.has(b.id)).length;
  },
  benchPlots: ({ t }: Scene) =>
    t
      .listOf('plot', ['plot'])
      .map(placeAtSupper(t))
      .filter((place) => place !== 'outside' && place !== 'far').length,
  benchHomes: ({ t, homes }: Scene) =>
    homes.map(placeAtSupper(t)).filter((place) => place === 'waiting' || place === 'ready').length,
  beerTables: ({ t, homes }: Scene) =>
    homes.map(placeAtSupper(t)).filter((place) => place === 'ready').length,
  oldHomes: ({ t, homes }: Scene) => homes.filter((home) => home.y < gateRow(t)).length,
  breadHomes: ({ homes }: Scene) => homes.filter((home) => home.got.food && eatsBread(home)).length,
};
