// The brewer on his way to the granary, where he waits for an answer, his mule before the brewhouse, and who drinks at a shop. The
// way and the hour follow from the event in the rules and from the clock of the town, so nothing of it is remembered.
import { NEWS } from '../data/events';
import { MONTH, TILE_TICKS } from '../data/year';
import { eventOf, mayAnswer } from '../sim/events';
import { doorsOf, pathBetween, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { headingTo } from './camera';
import { stand } from './crews';
import type { Post } from './day';
import { surfaceAt } from './height';
import { place } from './life';
import type { View } from './view';

const VISITS = ['brewer', 'brewerAgain'] as const;
const [LEFT, BACK, RIGHT] = [1, 2, 3];

/** He is at the gate or at that granary: as long as he may still hear yes or no, and after a yes until he has a house. */
function whereHeWaits(t: Town): { b: Bld; since: number } | undefined {
  for (const id of VISITS) {
    const event = eventOf(t, id);
    if (!event || event.state === 'waits' || event.state === 'skipped') continue;
    const isWaiting =
      mayAnswer(t, id) || (event.taken !== undefined && !t.listOf('brewhouse', ['brewhouse']).length);
    const b = t.bld(event.bld);
    if (isWaiting && b && !b.site) return { b, since: event.at * MONTH + NEWS.at };
  }
}
/** The way through the town changes only with its streets. */
const ways = new WeakMap<Town, { key: string; way: number[] | null }>();
function wayTo(t: Town, b: Bld): number[] | null {
  const key = `${b.id} ${t.revision}`;
  const old = ways.get(t);
  if (old?.key === key) return old.way;
  const way = pathBetween(t, [t.map.gate], doorsOf(t, b));
  ways.set(t, { key, way });
  return way;
}

/** Who walks keeps to the right side of the street: so much beside its middle. */
const ASIDE = 0.24;
function drawArrival(v: View, t: Town, part: number) {
  const waits = whereHeWaits(t);
  if (!waits) return;
  const { b, since } = waits;
  const way = wayTo(t, b);
  if (!way?.length) return;
  const walked = Math.max(0, (t.state.tick + part - since) / TILE_TICKS);
  // One tile before the corner of the granary: there the roof does not hide him, and nobody has to walk around him.
  const last = Math.max(0, way.length - 2);
  const i = Math.min(Math.floor(walked), last);
  const isThere = i === last;
  const [x, y] = xyOf(t, way[i]);
  // Who has arrived looks at the door of the granary.
  const middle: Post = [b.x + 1, b.y + 1];
  const [nextX, nextY] = isThere ? middle : xyOf(t, way[i + 1]);
  const [dx, dy] = [nextX - x, nextY - y];
  const share = isThere ? 0 : walked - i;
  const at: Post = [x + 0.5 + dx * share, y + 0.5 + dy * share];
  if (!isThere) {
    at[0] -= dy * ASIDE;
    at[1] += dx * ASIDE;
  }
  place(
    v,
    t,
    `crew ${b.id} brewer`,
    `Pbrewer_${isThere ? 0 : Math.floor(walked * 8) % 8}_${headingTo(v, dx, dy)}`,
    {
      x: at[0],
      y: at[1],
      up: surfaceAt(t, at[0], at[1]),
    },
  );
}

const DRINKERS: { who: string; at: Post; looks: number }[] = [
  { who: 'boatmanA', at: [-0.62, -0.72], looks: RIGHT },
  { who: 'boatmanB', at: [-0.2, -0.86], looks: BACK },
  { who: 'boatmanC', at: [0.3, -0.8], looks: LEFT },
];
/** Petronius does not come every day, and never to a shop with wine. */
const PETRONIUS = { who: 'petronius', at: [0.62, -0.72] as Post, looks: LEFT, one: 3 };
const MULE = { at: [0.6, -1.08] as Post, looks: LEFT };

export function drawBrewer(v: View, t: Town, part: number) {
  drawArrival(v, t, part);
  if (!t.rules.beer) return;
  const month = t.month();
  for (const b of t.state.blds) {
    if ((b.kind !== 'food' && b.kind !== 'brewhouse') || b.site || !b.stock.beer) continue;
    const picture = v.buildings.get(b.id);
    if (!picture?.sprite || !picture.box.visible || picture.state !== 'works') continue;
    const side = Number(picture.name.slice(-1));
    const show = (key: string, pose: string, post: Post, looks: number) =>
      stand(v, t, b, picture, side, key, `P${pose}_0`, { post, looks });
    if (b.kind === 'brewhouse') {
      show('beerMule', 'beermule', MULE.at, MULE.looks);
      continue;
    }
    if (b.stock.wine) continue;
    const [first, second] = [(b.id + month) % DRINKERS.length, (b.id + month + 1) % DRINKERS.length];
    for (const i of new Set([first, second])) {
      const { who, at, looks } = DRINKERS[i];
      show(who, who, at, looks);
    }
    if ((b.id + month) % PETRONIUS.one === 0)
      show(PETRONIUS.who, PETRONIUS.who, PETRONIUS.at, PETRONIUS.looks);
  }
}
