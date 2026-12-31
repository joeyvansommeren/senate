// A separate count of what can reach each yard. In particular, do not ask the forecast (or
// its cached list of fields) how much rock it can reach.
import { LOAD } from '../src/data/goods';
import { BLOCK_WORK, PIT } from '../src/data/rockFields';
import { today } from '../src/sim/calendar';
import { crossingsOf, stride } from '../src/sim/crossingLine';
import { neighbours } from '../src/sim/ground';
import { yearAhead } from '../src/sim/outlook';
import { floorOf, hasPits, isCovered, isPit, landAt, plannedPit, rockFieldsOf } from '../src/sim/pitLand';
import { isQuarrySeason, stoneAhead } from '../src/sim/quarry';
import { planStaff, winterHelpers } from '../src/sim/staff';
import type { Town } from '../src/sim/town';
import { isWithin, longestWay } from '../src/sim/trees';
import type { Bld } from '../src/sim/types';
import { waysOnFoot } from '../src/sim/ways';
import type { Law } from './law';
import { inTown } from './small-valley';

/** The ox can cross planks or a bridge. He never takes the ferry. */
function cartWays(t: Town, b: Bld) {
  const closed = new Set<number>();
  for (const { kind, from, to } of crossingsOf(t)) {
    if (kind !== 'ferry') continue;
    const by = stride(t.map, from, to);
    if (by) for (let tile = from + by; tile !== to; tile += by) closed.add(tile);
  }
  return waysOnFoot(t, b, longestWay(PIT.reach), closed);
}

const yardsOf = (t: Town) => t.state.blds.filter((b) => b.kind === 'quarry');

/** A visible block can wait for a replacement yard. No yard can ever claim a buried one. */
export const PIT_ACCESS: Law = {
  name: 'access',
  when: 'step',
  isFor: hasPits,
  *wrong(t) {
    const yards = yardsOf(t);
    for (const tile of t.state.freePlay!.pit!.blocks ?? []) {
      if (isCovered(t, tile)) yield `abandoned block buried at ${tile}`;
      else if (
        yards.some((b) => isWithin(t, b, tile, PIT.reach)) &&
        !yards.some((b) => cartWays(t, b).has(tile))
      )
        yield `no ox can reach the abandoned block at ${tile}`;
    }
    for (const b of yards) {
      const tile = b.dig?.loose;
      if (tile === undefined) continue;
      const ways = cartWays(t, b);
      if (ways.has(tile) && !isCovered(t, tile)) continue;
      // The crew can move its own block to another free place along the rim.
      if (
        ![...ways.keys()].some((at) => !isCovered(t, at) && neighbours(t, at).some((side) => isPit(t, side)))
      )
        yield `yard ${b.id} cannot collect its block at ${tile}`;
    }
  },
};

/** Each connected patch needs both an entry for the cutters and somewhere to lift a block.
 * They can dig onwards through open rock, but never through a road, crop or building. */
function supply(t: Town, b: Bld) {
  const ways = cartWays(t, b);
  const beside = (at: number) => ways.has(at) && isWithin(t, b, at, PIT.reach);
  const pickup = (at: number) => ways.has(at) && !isCovered(t, at);
  const loads: string[] = [];
  function add(name: string, count: number) {
    for (let i = 0; i < count; i++) loads.push(`${name}/${i}`);
  }
  for (const field of rockFieldsOf(t.map)) {
    if (!field.tiles.some((tile) => beside(tile) || (isPit(t, tile) && neighbours(t, tile).some(beside))))
      continue;
    const open = new Set(field.tiles.filter((tile) => landAt(t, tile) !== 'held'));
    const { deep } = plannedPit(t, field, open);
    const seen = new Set<number>();
    for (const first of open) {
      if (seen.has(first)) continue;
      const patch = new Set([first]);
      let entry = false;
      let rim = false;
      for (const tile of patch) {
        seen.add(tile);
        const sides = neighbours(t, tile);
        if (ways.has(tile) || (isPit(t, tile) && sides.some(pickup))) entry = true;
        if (sides.some(pickup)) rim = true;
        for (const side of sides) if (open.has(side)) patch.add(side);
      }
      if (!entry || !rim) continue;
      for (const tile of patch) {
        const floors = (deep.has(tile) ? PIT.floors : 1) - (floorOf(t, tile) ?? 0);
        add(`rock ${tile}`, floors * PIT.loads);
      }
    }
  }
  for (const tile of t.state.freePlay!.pit!.blocks ?? []) if (pickup(tile)) add(`block ${tile}`, PIT.loads);
  const { loose, cart, block } = b.dig ?? {};
  if (loose !== undefined && pickup(loose)) add(`loose ${b.id}`, PIT.loads);
  if (cart) add(`cart ${b.id}`, PIT.loads);
  if (block !== undefined) add(`chisel ${b.id}`, PIT.loads - Math.floor((block * PIT.loads) / BLOCK_WORK));
  return loads;
}

interface Claim {
  yard: number;
  promised: number;
  loads: string[];
}
/** Match every promised load to a different source. Give an earlier yard another source if
 * needed. A town-wide sum can hide a shortage shared by just two of three yards. */
export function shortage(claims: Claim[]) {
  const owner = new Map<string, Claim>();
  function assign(claim: Claim, tried: Set<Claim>): boolean {
    if (tried.has(claim)) return false;
    tried.add(claim);
    for (const load of claim.loads) {
      const other = owner.get(load);
      if (!other || assign(other, tried)) {
        owner.set(load, claim);
        return true;
      }
    }
    return false;
  }
  for (const claim of claims) {
    for (let i = 0; i < claim.promised; i++) {
      const tried = new Set<Claim>();
      if (assign(claim, tried)) continue;
      const yards = [...tried];
      const asked = yards.reduce((sum, c) => sum + c.promised, 0);
      const available = new Set(yards.flatMap((c) => c.loads)).size;
      return `yards ${yards.map((c) => c.yard).join(',')} promise ${asked} loads but can cut and carry only ${available}`;
    }
  }
}

export const PIT_PROMISE: Law = {
  name: 'forecast',
  when: 'step',
  isFor: hasPits,
  *wrong(t) {
    const claims = yardsOf(t)
      .filter((b) => !b.site && !b.paused && b.staffed)
      .map((b) => ({
        yard: b.id,
        promised: stoneAhead(t, b, 480).reduce((sum, n) => sum + n, 0) / LOAD,
        loads: supply(t, b),
      }));
    const wrong = shortage(claims);
    if (wrong) yield wrong;
    const orders = t.state.freePlay!.trade.orders;
    if (!Object.values(orders).some((order) => order.stone?.kind === 'sell')) return;
    const trips = yearAhead(t).trips.filter((trip) => trip.good === 'stone');
    const sales = trips.reduce((sum, trip) => sum + trip.units, 0) / LOAD;
    const available = inTown(t, 'stone') / LOAD + new Set(claims.flatMap((c) => c.loads)).size;
    if (sales > available) yield `${sales} loads sold in the outlook, only ${available} available`;
  },
};

export const PIT_HELPERS: Law = {
  name: 'helpers',
  when: 'step',
  isFor: hasPits,
  *wrong(t) {
    if (!isQuarrySeason(today(t).month)) return;
    const yards = yardsOf(t);
    if (!yards.length) return;
    const plan = planStaff(t);
    const promised = winterHelpers(t);
    for (const b of yards) {
      if (!plan.staffed.has(b.id)) continue;
      const available = plan.hands.get(b.id) ?? 0;
      if (promised > available)
        yield `yard ${b.id} expects ${promised} winter helpers, only ${available} assigned`;
    }
  },
};
