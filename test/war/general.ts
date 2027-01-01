// Players with a plan, for measuring orders. Each plan uses only what a player can do: send a band to a place, tell it to hold, to go at
// somebody or to raise its shields, and look at the field once in three seconds. A player learns which plan fits which ground, so the
// tool asks for the best of them.
import { FINE } from '../../src/data/war/rules';
import { UNITS } from '../../src/data/war/units';
import { AHEAD, between, type Fight, type FightBand, isThere, nearestFoe } from '../../src/sim/war/fight';
import { heightAt, isOpenAt, isWood, type Land, wayTo, widthAt } from '../../src/sim/war/land';

export const PLANS = ['captain', 'place', 'anvil', 'gang', 'post', 'late', 'mouth'] as const;
export type Plan = (typeof PLANS)[number];
const EVERY = 3;

/** What a place is worth to who waits there for somebody from ahead. */
function worth(f: Fight, land: Land, x: number, y: number) {
  const [ax, ay] = AHEAD[f.ours];
  const own = heightAt(land, x, y);
  let points = 0;
  for (const tiles of [1, 2]) {
    const [px, py] = [x + ax * tiles * FINE, y + ay * tiles * FINE];
    if (!isOpenAt(land, px, py)) return Number.NEGATIVE_INFINITY;
    points += 3 * (own - heightAt(land, px, py));
  }
  if (isWood(land, x, y)) points += 3;
  return points + (5 - widthAt(land, x, y, f.ours % 2 === 1));
}
/** The best ground that this band can reach before they do. */
function bestPost(f: Fight, land: Land, b: FightBand): [number, number] {
  let best: [number, number] = [b.x, b.y];
  let most = worth(f, land, b.x, b.y);
  const near = nearestFoe(f.bands, b);
  for (let i = 0; i < land.wide * land.deep; i++) {
    const x = (land.x + (i % land.wide)) * FINE + FINE / 2;
    const y = (land.y + Math.floor(i / land.wide)) * FINE + FINE / 2;
    const far = between(b, { x, y });
    if (near && far + 2 * FINE > between(near, { x, y })) continue;
    if (!isOpenAt(land, x, y) || !wayTo(land, b.x, b.y, x, y)) continue;
    const points = worth(f, land, x, y) - far / FINE / 4;
    if (points > most) [best, most] = [[x, y], points];
  }
  return best;
}
const near = (f: Fight, b: FightBand) => between(b, nearestFoe(f.bands, b)!) / FINE;
/** One of them who is busy with somebody else: his side is open. */
const busyFor = (f: Fight, theirs: FightBand[], b: FightBand) =>
  theirs
    .filter((o) => o.foe !== undefined && f.bands[o.foe] !== b)
    .sort((one, other) => between(b, one) - between(b, other))[0];

/** Call it before each beat. */
export function lead(f: Fight, land: Land, plan: Plan) {
  // Nobody has to give an order.
  if (plan === 'captain' || f.beat % EVERY) return;
  const ours = f.bands.filter((b) => b.side === 0 && isThere(b));
  const theirs = f.bands.filter((b) => b.side === 1 && isThere(b));
  if (!ours.length || !theirs.length) return;
  const [first] = [...ours].sort((a, b) => UNITS[a.unit].lets - UNITS[b.unit].lets);
  const holder = ours.find((b) => b.order?.manner === 'shields') ?? first;
  const [ax, ay] = AHEAD[f.ours];
  /** To this place, with the others beside it. */
  const gather = (x: number, y: number) =>
    ours.forEach((b) => {
      const i = [holder, ...ours.filter((o) => o !== holder)].indexOf(b);
      const aside = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 5 * FINE;
      const [toX, toY] = [x + ay * aside - (i ? ax * FINE : 0), y + ax * aside - (i ? ay * FINE : 0)];
      const isFree = isOpenAt(land, toX, toY) && !!wayTo(land, b.x, b.y, toX, toY);
      b.order = isFree ? { manner: 'hold', x: toX, y: toY, look: f.ours } : { manner: 'hold' };
    });
  if (!f.beat) {
    if (plan === 'anvil' || plan === 'post' || plan === 'place') gather(...bestPost(f, land, holder));
    else for (const b of ours) b.order = { manner: 'hold' };
    return;
  }
  const isMet = ours.some((b) => b.foe !== undefined);
  if (plan === 'place') {
    // He chooses the ground, and the captain does the rest.
    if (isMet || ours.some((b) => near(f, b) <= 3)) for (const b of ours) delete b.order;
    return;
  }
  if (plan === 'late' || plan === 'mouth') {
    // All together, but only when they are nearly here, or only at who has come through.
    const reach = plan === 'late' ? 2.5 : 4;
    for (const b of ours) if (isMet || near(f, b) <= reach) b.order = { manner: 'go' };
    return;
  }
  if (plan === 'gang') {
    // Everybody at the same one: first the one at the end of their line.
    const target = busyFor(f, theirs, ours[0]) ?? theirs.reduce((a, b) => (near(f, b) < near(f, a) ? b : a));
    for (const b of ours)
      if (b.foe === undefined && (isMet || near(f, b) <= 5))
        b.order = { manner: 'go', foe: f.bands.indexOf(target) };
    return;
  }
  // The best shields hold, and the others come round.
  const helps = ours.length > 1;
  if (holder.foe !== undefined) holder.order = helps ? { manner: 'shields' } : { manner: 'go' };
  else if (near(f, holder) <= 2 && plan === 'anvil' && helps) holder.order = { manner: 'shields' };
  for (const b of ours) {
    if (b === holder || b.foe !== undefined) continue;
    const busy = busyFor(f, theirs, b);
    if (busy && between(b, busy) < 12 * FINE) b.order = { manner: 'go', foe: f.bands.indexOf(busy) };
    else if (near(f, b) <= 2.5) b.order = { manner: 'go' };
  }
}
