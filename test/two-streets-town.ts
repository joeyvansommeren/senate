// A row of homes by the store. Urns and roses put the two ends of the street
// on opposite sides of Pleasant. The council has already met once.
import { COUNCIL } from '../src/data/council';
import { VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { buildDesign } from '../src/sim/beautyBuildings';
import { stepCouncil } from '../src/sim/council';
import { tileAt } from '../src/sim/ground';
import { Town } from '../src/sim/town';

export function streetTown(meet = true) {
  const town = new Town(VALLEY, 'freePlay');
  const at = (x: number, y: number) => tileAt(town, x, y);
  town.pave(Array.from({ length: 28 }, (_, i) => at(i + 3, 24)));
  Object.assign(town.place('store', 10, 21)!, { site: 0, stock: { wood: 100, pottery: 100 } });
  for (let x = 9; x <= 29; x += 2)
    Object.assign(town.place('plot', x, 25)!, { site: 0, live: true, floors: 2, q: 1 });
  town.rebuild();
  const pieces = [12, 13, 14, 15].flatMap((x) => [
    { kind: 'urn' as const, tile: at(x, 27) },
    { kind: 'roses' as const, tile: at(x, 28) },
  ]);
  pieces.push({ kind: 'urn', tile: at(25, 27) });
  if (!buildDesign(town, { pieces, roads: [] })) throw Error('There is no room for the roses');
  town.clearUndo();
  Object.assign(town.state.freePlay!, { rank: COUNCIL.rank, rankSeen: COUNCIL.rank });
  stepCouncil(town);
  const c = town.state.freePlay!.council!;
  Object.assign(c, {
    state: 'done',
    met: 0,
    asks: [{ member: 'petronius', work: 'watch', place: at(10, 21), nth: 0 }],
  });
  town.state.tick = COUNCIL.rich.after * MONTH + COUNCIL.sitsAt;
  if (meet) stepCouncil(town);
  return town;
}
