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
  { name: 'today', tools: [] },
  { name: 'homes', tools: ['plot', 'elite', 'patron'] },
  { name: 'water', tools: ['well', 'fountain', 'aqueduct', 'baths', 'largeBaths'] },
  { name: 'safety', tools: ['watch', 'yard', ...WALL_TOOL_LIST, ...WAR_KINDS] },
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
      'winePress',
      'olivePress',
      'ditch',
      'pump',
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
  { name: 'money', tools: ['mint', 'clerks'] },
  { name: 'gods', tools: ['shrine', ...GOD_IDS] },
  {
    name: 'gardens',
    tools: [...(Object.keys(DESIGNS) as DesignTool[]), ...MEMORIALS, ...FIRST_PIECES],
    more: MORE_PIECES,
  },
  { name: 'shows', tools: ['theatre'] },
  {
    name: 'works',
    tools: [
      'temple',
      'greatTemple',
      'greatBronze',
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
    ],
  },
];
export const BAR_TOOLS: ToolName[] = ['street', 'round', 'remove'];
/** With more tools than this in the whole episode only one group is open at a time. Remove is no tool of a group. */
export const ALL_OPEN = 12;

/** The groups that have a tool now. */
export const groupsWith = (tools: ToolName[]) =>
  GROUPS.map(({ name, tools: all, more = [] }) => ({
    name,
    tools: all.filter((tool) => tools.includes(tool)),
    more: more.filter((tool) => tools.includes(tool)),
  })).filter((group) => group.tools.length > 0);
const owners = new Map<string, GroupName>();
for (const { name, tools, more = [] } of GROUPS)
  for (const tool of [...tools, ...more]) owners.set(tool, name);
export const groupOf = (tool: string) => owners.get(tool);

/** Whoever looks for a god finds all of them. */
const GOD_WORDS = ['god', 'gods', 'temples'];
/** The tools with these words in their name, best first: a name that begins so, then a word that begins so, then the
 * rest. The name of a group finds all its tools. */
export function findTools(words: string, tools: ToolName[], nameOf: (tool: ToolName) => string): ToolName[] {
  const wanted = words.trim().toLowerCase();
  // One letter stands in nearly every name.
  const isWord = wanted.length > 1;
  const rank = (tool: ToolName) => {
    if (tool === 'street' && ['bridge', 'ferry'].some((alias) => alias.startsWith(wanted))) return 0;
    if (tool === 'sheep' && 'wool'.startsWith(wanted) && wanted.length > 1) return 0;
    const name = nameOf(tool).toLowerCase();
    if (name.startsWith(wanted)) return 0;
    if (name.includes(` ${wanted}`)) return 1;
    if (isWord && name.includes(wanted)) return 2;
    if (isWord && isTemple(tool as Kind) && GOD_WORDS.some((word) => word.startsWith(wanted))) return 2;
    const group = groupOf(tool);
    return isWord &&
      group &&
      GROUP_NAMES[group]
        .toLowerCase()
        .split(' ')
        .some((word) => word.startsWith(wanted))
      ? 3
      : -1;
  };
  // sort() keeps the order of equal ones.
  return tools.filter((tool) => rank(tool) >= 0).sort((a, b) => rank(a) - rank(b));
}
