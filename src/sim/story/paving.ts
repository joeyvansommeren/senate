// The free offer of episode 1, in the quiet months between the first sale and the ten loads: a road builder paves one
// street, and the player says which. Who does not answer loses nothing, and nothing in the town is another one.
import { EPISODES } from '../../data/episodes';
import { PAVING } from '../../data/episodes/one';
import { PAVING_WORDS } from '../../data/text/story';
import { distancesFrom, doorsOf, pathBetween } from '../ground';
import type { Town } from '../town';
import type { GuideGift, PavingWay, Story } from '../types';
import { type Facts, kindsOf } from './facts';
import { addNotice } from './wall';

/** In state.roads. */
const STONE = 3;

/** The tiles of this street that have no stone yet, from the gate on. */
function tilesOfWay(t: Town, way: PavingWay): number[] {
  const { gate } = t.map;
  const from = distancesFrom(t, gate);
  const doors = (kind: 'family' | 'plot') =>
    kindsOf(t, kind)
      .filter((b) => kind === 'family' || b.live)
      .flatMap((b) => doorsOf(t, b))
      .filter((door) => from.stepsTo(door) >= 0);
  const tiles =
    way === 'gate'
      ? (pathBetween(t, [gate], doors('family')) ?? [])
      : [...new Set(doors('plot'))].sort((a, b) => from.stepsTo(a) - from.stepsTo(b) || a - b);
  return tiles.filter((tile) => t.state.roads[tile] && t.state.roads[tile] < STONE).slice(0, PAVING.most);
}
const waysOpen = (t: Town) =>
  (['gate', 'homes'] as const).filter((way) => tilesOfWay(t, way).length >= PAVING.least);

const isOffered = ({ story }: Pick<Facts, 'story'>) =>
  EPISODES[story.episode].hasGift && !story.ended && !story.paving && story.delivered > 0;
/** What the sign writer adds to his task. */
export function giftNow(f: Facts, step: string): GuideGift | undefined {
  if (step !== 'grow' || !isOffered(f)) return undefined;
  const ways = waysOpen(f.t);
  return ways.length ? { say: PAVING_WORDS.offer, ways } : undefined;
}

/** The player chose a street. False if there is no such offer now. */
export function takePaving(t: Town, way: PavingWay): boolean {
  const { story } = t.state;
  if (!story || !isOffered({ story }) || !waysOpen(t).includes(way)) return false;
  story.paving = { way, tiles: tilesOfWay(t, way) };
  return true;
}

/** Three years pass between the episodes: the builder keeps his word and finishes the street. */
export function finishPaving(t: Town, story: Story) {
  for (const tile of story.paving?.tiles ?? [])
    if (t.state.roads[tile]) t.state.roads[tile] = Math.max(STONE, t.state.roads[tile]);
}

/** Stone after stone, so that you can watch it. Nothing happens in a town that did not ask for it. */
export function stepPaving(t: Town, story: Story, tickOfMonth: number) {
  const { paving } = story;
  if (!paving?.tiles.length || tickOfMonth % PAVING.every) return;
  const [tile, ...rest] = paving.tiles;
  paving.tiles = rest;
  // The player may have taken the street away.
  if (t.state.roads[tile]) {
    t.state.roads[tile] = Math.max(STONE, t.state.roads[tile]);
    t.revision++;
  }
  if (!rest.length) addNotice(t, story, 'news', 'paved', PAVING_WORDS.done, tile);
}
