import { WAR_KINDS } from '../../data/war/pieces';
import { isArmed } from '../war/book';
// The tools appear one after the other, so that a new icon is news.

import { DESIGNS, type DesignTool, FIRST_PIECES, MEMORIALS, MORE_PIECES } from '../../data/beauty';
import { EPISODES } from '../../data/episodes';
import { GOD_IDS } from '../../data/gods';
import { POST_KINDS } from '../../data/posts';
import { SHORE_KINDS } from '../../data/shore';
import { TOOL_GAP } from '../../data/story';
import { THEATRE } from '../../data/theatre';
import { honours } from '../beautySites';
import { canOffer, LARGE_KINDS } from '../bigPlans';
import { wantsMint } from '../coin';
import { offersElite } from '../elite';
import { hasFields } from '../fieldLand';
import { hasGold } from '../gold';
import { greatTools } from '../greatWorks';
import { isToolHidden } from '../hidden';
import { countPeople } from '../homes';
import { hasOre } from '../ironworks';
import { MEASURES } from '../measures';
import { landRequest } from '../patronHouse';
import { hasHighBank } from '../pumpSpots';
import { hasRock } from '../quarryPlan';
import { hasSea } from '../shore';
import { mayStrike } from '../silver';
import { canHaveClerks } from '../taxes';
import { theatreOf } from '../theatre';
import type { Town } from '../town';
import type { Story, ToolName } from '../types';
import { hasWideWater } from '../waters';
import type { Facts } from './facts';
import { openStep, toolOf } from './steps';

/** Free play has no story: everything is open. */
export const FREE_PLAY_TOOLS: readonly ToolName[] = [
  ...(['street', 'round', 'plot', 'well', 'fountain', 'shrine', 'baths'] as const),
  ...(['food', 'farm', 'beans', 'pigs', 'landing', 'granary', 'bakery'] as const),
  ...(['goods', 'watch', 'claypit', 'forester', 'kiln', 'sheep', 'weaver'] as const),
  ...(['store', 'quay', 'temple', 'remove'] as const),
];
const BEAUTY_TOOLS: ToolName[] = [...(Object.keys(DESIGNS) as DesignTool[]), ...FIRST_PIECES, ...MORE_PIECES];
export function freePlayTools(t: Town): ToolName[] {
  const all = allFreeTools(t);
  return t.state.freePlay?.saga ? all.filter((tool) => !isToolHidden(t, tool)) : all;
}
function allFreeTools(t: Town): ToolName[] {
  const extra: ToolName[] = LARGE_KINDS.filter((kind) => canOffer(t, kind));
  if (t.rules.gods) extra.push(...GOD_IDS);
  if (isArmed(t))
    extra.push(
      ...WAR_KINDS.filter((kind) => kind !== 'shipshed' || hasWideWater(t.map)),
      'townFence',
      'townWall',
      'townGate',
      'townTower',
    );
  extra.push(...greatTools(t));
  if (t.rules.ships) extra.push('slip');
  if (t.rules.posts) extra.push(...POST_KINDS);
  if (hasOre(t)) extra.push('ironworks');
  if (t.rules.shore) extra.push(...SHORE_KINDS.filter((kind) => kind === 'weir' || hasSea(t)));
  if (hasRock(t)) extra.push('quarry');
  if (offersTheatre(t)) extra.push('theatre');
  if (wantsMint(t) || (mayStrike(t) && !t.listOf('mint', ['mint']).length)) extra.push('mint');
  if (hasGold(t)) extra.push('goldWasher');
  if (canHaveClerks(t)) extra.push('clerks');
  if (landRequest(t)) extra.push('patron');
  if (offersElite(t)) extra.push('elite');
  if (hasFields(t)) {
    extra.push('farmhouse');
    // Where the river reaches all land by itself, a wheel would be work for nothing.
    if (t.rules.water && hasHighBank(t)) extra.push('pump');
    if (t.rules.vines) extra.push('winePress', 'olivePress');
    if (t.rules.beer) extra.push('brewhouse');
    if (t.rules.brick) extra.push('brickyard');
  }
  if (t.rules.water) extra.push('ditch');
  if (t.rules.water && t.state.freePlay?.irrigation?.ditches.length) extra.push('fieldTrough');
  const always = FREE_PLAY_TOOLS.filter((tool) => !hasFields(t) || (tool !== 'farm' && tool !== 'beans'));
  if (!t.rules.beauty) return [...always, ...extra];
  return [...always, ...extra, ...BEAUTY_TOOLS, ...(honours(t).length ? MEMORIALS : [])];
}
/** From the size on at which the council asks for one, and as long as it stands. */
const offersTheatre = (t: Town) => t.rules.theatre && (!!theatreOf(t) || countPeople(t) >= THEATRE.people[0]);
/** The test maps have no goods. */
export const TEST_TOOLS: ToolName[] = [
  'street',
  'round',
  'plot',
  'well',
  'fountain',
  'shrine',
  'baths',
  'store',
  'food',
  'goods',
  'yard',
  'watch',
  'kiln',
  'remove',
];

/** The tools that the first steps bring. */
export const toolsOfSteps = (episode: number, upTo = Number.POSITIVE_INFINITY) =>
  EPISODES[episode].steps
    .slice(0, upTo)
    .flatMap(({ tool, extras = [] }) => (tool ? [tool, ...extras] : extras));

/** With those of the episodes before. */
const allToolsOf = (episode: number): ToolName[] => {
  const { after, firstTools } = EPISODES[episode];
  return [...new Set([...(after ? allToolsOf(after) : firstTools), ...toolsOfSteps(episode)])];
};

/** At the start of an episode. It keeps every tool of the one before. */
export const startTools = (episode: number): ToolName[] => {
  const { after, firstTools } = EPISODES[episode];
  return [...(after ? allToolsOf(after) : []), ...firstTools];
};

export function toolsOf(f: Facts): ToolName[] {
  const { story } = f;
  if (story.allTools) return allToolsOf(story.episode);
  // The guide never asks for a tool that is not there, also while the clock stands still.
  const now = toolOf(f, openStep(f));
  return now && !story.tools.includes(now) ? [...story.tools, now] : story.tools;
}

/** Opens the tool of the present step at once, and the others with a pause between them. */
export function openTools(f: Facts) {
  const { story, t } = f;
  const open = (tool: ToolName) => {
    story.tools.push(tool);
    story.toolTick = t.state.tick;
  };
  const step = openStep(f);
  const now = toolOf(f, step);
  if (now && !story.tools.includes(now)) {
    open(now);
    return;
  }
  if (t.state.tick - story.toolTick < TOOL_GAP) return;
  const { steps, soon } = EPISODES[story.episode];
  const waiting = toolsOfSteps(story.episode, steps.indexOf(step));
  waiting.push(...(step.extras ?? []));
  if (soon && MEASURES[soon.measure](f)) waiting.push(soon.tool);
  const next = waiting.find((tool) => !story.tools.includes(tool));
  if (next) open(next);
}

export function openAll(story: Story, on: boolean) {
  story.allTools = on;
}
