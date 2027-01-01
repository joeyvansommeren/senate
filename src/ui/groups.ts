// The groups of the tools, their order, and the search by name. Only lists and words: no page and no town.

import { DESIGNS, type DesignTool, FIRST_PIECES, MEMORIALS, MORE_PIECES } from '../data/beauty';
import { GOD_IDS, isTemple } from '../data/gods';
import { GROUP_NAMES } from '../data/text/ui';
import { WAR_KINDS } from '../data/war/pieces';
import type { Kind, ToolName as TownTool, WallTool } from '../sim/types';

/** The brush for the fields is no building and no street, but it has a row as they have. */
export type ToolName = TownTool | 'field';

const WALL_TOOL_LIST: WallTool[] = ['townFence', 'townWall', 'townGate', 'townTower'];
export type GroupName = keyof typeof GROUP_NAMES;

/** The order on the screen never changes, so that the hand learns the place. */
interface Group {
  name: GroupName;
  tools: ToolName[];
  /** These lie under "More". */
  more?: ToolName[];
}
export const GROUPS: Group[] = [
  { name: 'streets', tools: ['street', 'round'] },
  { name: 'homes', tools: ['plot', 'elite', 'patron'] },
  { name: 'water', tools: ['well', 'fountain', 'aqueduct', 'baths', 'largeBaths'] },
  {
    name: 'food',
    tools: [
      'farmhouse',
      'field',
      'farm',
      'beans',
      'pigs',
      'landing',
      'weir',
      'shorehut',
      'oysterbed',
      'bakery',
      'ditch',
      'pump',
      'winePress',
      'olivePress',
      'fieldTrough',
    ],
  },
  {
    name: 'work',
    tools: [
      'claypit',
      'quarry',
      'goldWasher',
      'forester',
      'kiln',
      'brickyard',
      'sheep',
      'weaver',
      'brewhouse',
      'pans',
      'sauceyard',
      'ironworks',
    ],
  },
  {
    name: 'trade',
    tools: ['food', 'goods', 'marketHall', 'store', 'granary', 'quay', 'gateInn', 'port', 'slip'],
  },
  // The eight gods have a page of their own behind the row "Temples": see gods.ts.
  {
    name: 'town',
    tools: [
      'shrine',
      'temple',
      'theatre',
      'greatBronze',
      'greatTemple',
      'circus',
      'greatArch',
      'peaceAltar',
      'fountainWall',
      'greatCircus',
      'amphitheatre',
      'colosseum',
      'forum',
      'library',
      'roundTomb',
      'greatSundial',
      'lighthouse',
      'camp',
      'mint',
      'clerks',
      'yard',
      'watch',
    ],
    more: [...GOD_IDS],
  },
  // Only in a town that knows raids.
  { name: 'defence', tools: [...WAR_KINDS, ...WALL_TOOL_LIST] },
  {
    name: 'gardens',
    tools: [...(Object.keys(DESIGNS) as DesignTool[]), ...MEMORIALS, ...FIRST_PIECES],
    more: MORE_PIECES,
  },
];
/** With more tools than this in the whole episode only one group is open at a time. Remove is no tool of a group. */
export const ALL_OPEN = 12;

/** The groups that have a tool now. */
export const groupsWith = (tools: ToolName[]) =>
  GROUPS.map(({ name, tools: all, more = [] }) => ({
    name,
    tools: all.filter((tool) => tools.includes(tool)),
    more: more.filter((tool) => tools.includes(tool)),
  })).filter((group) => group.tools.length > 0);
export const groupOf = (tool: string) =>
  GROUPS.find(({ tools, more = [] }) => ([...tools, ...more] as string[]).includes(tool))?.name;

/** Whoever looks for a god finds all of them. */
const GOD_WORDS = ['god', 'gods', 'temples'];
/** The tools with these words in their name, best first: a name that begins so, then a word that begins so, then the
 * rest. The name of a group finds all its tools. */
export function findTools(words: string, tools: ToolName[], nameOf: (tool: ToolName) => string): ToolName[] {
  const wanted = words.trim().toLowerCase();
  // One letter stands in nearly every name.
  const isWord = wanted.length > 1;
  const rank = (tool: ToolName) => {
    const name = nameOf(tool).toLowerCase();
    if (name.startsWith(wanted)) return 0;
    if (name.includes(` ${wanted}`)) return 1;
    if (isWord && name.includes(wanted)) return 2;
    if (isWord && isTemple(tool as Kind) && GOD_WORDS.some((word) => word.startsWith(wanted))) return 2;
    const group = groupOf(tool);
    return isWord && group && GROUP_NAMES[group].toLowerCase().startsWith(wanted) ? 3 : -1;
  };
  // sort() keeps the order of equal ones.
  return tools.filter((tool) => rank(tool) >= 0).sort((a, b) => rank(a) - rank(b));
}
