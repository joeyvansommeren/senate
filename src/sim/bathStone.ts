// Rome sends stone for the approach to a town's first baths. It belongs to the town.
// The mayor can still sell it, or use it for another work.
import { BUILDINGS } from '../data/buildings';
import { LOAD } from '../data/goods';
import { BATH_STONE } from '../data/stone';
import { STREET_WORDS } from '../data/text/goodStreet';
import { noteBought } from './counts';
import { add, countMade, stockOf } from './goods';
import { openPlaces } from './places';
import { roomFor } from './stores';
import { addNotice } from './story/wall';
import type { Town } from './town';

const eligible = new WeakSet<Town>();

/** This is a property of the edition in which the game began. Keep it beside the saved town.
 * No older town qualifies on reload, and the town itself stays identical until the gift. */
export function newBathGrant(t: Town) {
  if (t.rules.bathGrant && t.rules.stone && t.state.freePlay && !t.state.freePlay.scenario) eligible.add(t);
}
export function bathGrantDue(t: Town) {
  const book = t.state.freePlay;
  return !!(
    book &&
    !book.scenario &&
    book.opened?.baths === undefined &&
    eligible.has(t) &&
    t.rules.bathGrant &&
    t.rules.stone
  );
}

export function bringBathStone(t: Town) {
  const book = t.state.freePlay;
  if (book?.rank !== 3 || !bathGrantDue(t) || book.seen.includes(BATH_STONE.receipt)) return;
  if (t.state.money >= BUILDINGS.quarry.cost || stockOf(t, 'stone') || t.listOf('quarry', ['quarry']).length)
    return;
  const stores = openPlaces(t, [t.map.gate], 'stone').map((b) => ({
    b,
    loads: Math.floor(roomFor(t, b, 'stone') / LOAD),
  }));
  if (stores.reduce((n, s) => n + s.loads, 0) < BATH_STONE.loads) return;
  let left = BATH_STONE.loads;
  for (const { b, loads } of stores) {
    const give = Math.min(left, loads);
    if (give) add(b, 'stone', give * LOAD);
    left -= give;
  }
  countMade(t, 'stone', BATH_STONE.loads * LOAD);
  // Rome cut it, and not this town.
  noteBought(t, 'stone', BATH_STONE.loads * LOAD);
  book.seen.push(BATH_STONE.receipt);
  addNotice(t, book, 'news', BATH_STONE.receipt, STREET_WORDS.gift);
}
