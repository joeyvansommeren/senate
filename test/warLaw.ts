// What must always be true in a town that knows raids, in the form of the laws of the town.
import { FAMILY_NAMES_ALL } from '../src/data/families';
import { PIECES_OF_ARMS, type Piece } from '../src/data/war/pieces';
import { BANDS, FALLEN, FIGHT, QUARREL } from '../src/data/war/rules';
import { BAND, UNITS } from '../src/data/war/units';
import { countFloors } from '../src/sim/homes';
import { countWorkers } from '../src/sim/staff';
import type { Town } from '../src/sim/town';
import { piecesThere } from '../src/sim/war/armoury';
import { handsAway } from '../src/sim/war/book';
import { landOf } from '../src/sim/war/field';
import { landsOf } from '../src/sim/war/fight';
import { isOpenAt } from '../src/sim/war/land';
import { wallsOf } from '../src/sim/war/wallLine';
import type { Law } from './law';

interface Kept {
  tick: number;
  steps: number;
  pieces: Record<Piece, number>;
  stone: number;
}
const pieces = (t: Town) =>
  Object.fromEntries(PIECES_OF_ARMS.map((piece) => [piece, piecesThere(t, piece)])) as Kept['pieces'];
/** Nobody stands in two bands or is counted twice, arms come only out of a shop, nobody dies outside of a fight, and the calendar and a
 * fight never move together. */
export const WAR: Law<{ last?: Kept }> = {
  name: 'raids and bands',
  when: 'tick',
  isFor: (t) => t.rules.war && !!t.state.freePlay && !t.state.freePlay.scenario,
  begin: () => ({}),
  *wrong(t, kept) {
    const book = t.state.freePlay!.war;
    if (!book) return;
    const { bands, coming, fight, stone, hurt, steps, past } = book;
    if (book.setting === 'peace' && (coming || bands.length || fight))
      yield 'somebody is on his way to a town at peace';
    if (bands.length > BANDS.most) yield `${bands.length} bands`;
    if (new Set(bands.map(({ sign }) => sign)).size < bands.length) yield 'two bands with one sign';
    for (const { id, unit, men, arms, called } of bands) {
      if (men.length > BAND) yield `band ${id} has ${men.length} men`;
      if (called && !coming) yield `band ${id} is out, and nobody comes`;
      if (men.some(({ family }) => !(family >= 0 && family < 100 * FAMILY_NAMES_ALL.length)))
        yield `band ${id} has a man without a name`;
      for (const [piece, n] of Object.entries(arms) as [Piece, number][])
        if (!(n >= 0 && n <= BAND) || !UNITS[unit].pieces.includes(piece))
          yield `band ${id} holds ${n} ${piece}`;
    }
    for (const piece of PIECES_OF_ARMS)
      if (!Number.isInteger(book.pieces[piece]) || book.pieces[piece] < 0)
        yield `${book.pieces[piece]} ${piece} in the armoury`;
    if (countWorkers(t) < 0) yield `${countWorkers(t)} hands in the town`;
    if (handsAway(t) > 3 * countFloors(t)) yield 'more hands are away than live here';
    if (fight && fight.bands.filter(({ side }) => side === 0).length > FIGHT.mostBands)
      yield 'too many bands fight';
    const seen = new Set<number>();
    for (const w of wallsOf(t)) {
      for (const [i, tile] of w.tiles.entries()) {
        if (seen.has(tile)) yield `two parts of the wall stand on tile ${tile}`;
        seen.add(tile);
        if (t.bld(t.buildingAt[tile])) yield `a building stands in the wall, on tile ${tile}`;
        if (!!t.state.roads[tile] !== (w.kind === 'gate' && i === 1))
          yield `the ${w.kind} on tile ${tile} has a wrong street`;
      }
      if (w.ticksLeft < 0 || (w.staffed && !w.ticksLeft))
        yield `the ${w.kind} ${w.id} is ready, and somebody works`;
    }
    if (book.shut && coming?.answer !== 'shut') yield 'the gates are shut, and nobody comes';
    if (fight) {
      const [land] = landsOf(fight, landOf(t, fight));
      for (const [i, b] of fight.bands.entries()) {
        if (b.doing === 'home') continue;
        if (!Number.isInteger(b.x) || !Number.isInteger(b.y))
          yield `band ${i} of the fight stands between two places`;
        if (!b.side && !isOpenAt(land, b.x, b.y))
          yield `band ${i} of the fight stands in a wall, at ${b.x}, ${b.y}`;
        if (b.order && b.side) yield 'somebody gave an order to the others';
      }
    }
    for (const one of past)
      if (one.ours && one.ours.died > one.ours.called / FALLEN.mostDead)
        yield `${one.ours.died} died of one call`;
    const { quarrel, toll } = book;
    if ((quarrel || toll) && book.setting === 'peace') yield 'somebody quarrels with a town at peace';
    if (
      quarrel &&
      (quarrel.won >= QUARREL.ends || quarrel.lost >= QUARREL.ends || quarrel.visits >= QUARREL.visits)
    )
      yield 'a quarrel goes on after its end';
    if (toll && toll.until < t.month() - 1) yield 'they sit at the bridge for longer than they said';
    if (hurt.some(({ until }) => until < t.month())) yield 'somebody lies at home for longer than he must';
    const old = kept.last;
    const now: Kept = { tick: t.state.tick, steps, pieces: pieces(t), stone: stone.length };
    kept.last = now;
    if (!old || t.state.tick < old.tick) return;
    if (now.tick !== old.tick && now.steps !== old.steps) yield 'the calendar went on during a fight';
    if (now.stone > old.stone && now.steps === old.steps) yield 'somebody died, and nobody fought';
    if (now.stone < old.stone) yield 'a name is gone from the stone';
  },
};
