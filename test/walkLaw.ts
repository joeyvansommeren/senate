// The save law already has a freshly opened copy. Compare one service on each move and rotate through
// the rounds during a longer random play. Keep the original town and its accumulated routes.
import { BUILDINGS } from '../src/data/buildings';
import { walkSteps } from '../src/data/patron';
import { isCutOff, WORKSHOPS } from '../src/sim/effort';
import { homesWithin } from '../src/sim/errands';
import { homesOfRound, homesOn, proposeRound } from '../src/sim/rounds';
import type { Town } from '../src/sim/town';

export function checkWalks(t: Town, fresh: Town, turn: number) {
  for (const b of t.listOf('workshops', WORKSHOPS)) {
    if (isCutOff(t, b) !== isCutOff(fresh, fresh.bld(b.id)!))
      return `changed gate access at ${b.kind} ${b.id}`;
  }
  const places = t.state.blds.filter((b) => BUILDINGS[b.kind].reach);
  if (places.length) {
    const { id, kind } = places[turn % places.length];
    const near = (town: Town) => {
      const place = town.bld(id)!;
      return Array.from(
        homesWithin(town, place, BUILDINGS[kind].reach! + walkSteps(place)),
        ([home, steps]) => [home.id, steps],
      );
    };
    if (!Bun.deepEquals(near(t), near(fresh))) return `changed walking distances at ${kind} ${id}`;
  }
  if (turn % 32) return;
  const { beats } = t.state;
  const beat = beats.length ? beats[(turn / 32) % beats.length] : undefined;
  if (beat && !Bun.deepEquals([...homesOfRound(t, beat)], [...homesOn(fresh, beat.tiles)]))
    return `changed doors along round ${beat.id}`;
  const start = beat?.tiles[0] ?? t.map.gate;
  if (!Bun.deepEquals(proposeRound(t, start), proposeRound(fresh, start)))
    return `changed round from tile ${start}`;
}
