// The name of each tool. Only words, so that a panel can use it without the list of the tools.
import { BUILDING_NAMES, DESIGN_NAMES, PIECE_NAMES, TOOL_ACTIONS, TOOL_NAMES } from '../data/text';
import { QUARTER } from '../data/text/blocks';
import { FIELD_TOOL } from '../data/text/fields';
import { FIELD_NAMES } from '../data/text/fieldWater';
import { WHARF_WORDS } from '../data/text/posts';
import { WALL_TOOLS } from '../data/text/war';
import { hasWideWater } from '../sim/waters';
import { game, type Tool } from './game';

export function nameOf(tool: Tool) {
  if (tool === 'port' && game.town && !hasWideWater(game.town.map)) return WHARF_WORDS.name;
  return {
    ...PIECE_NAMES,
    ...DESIGN_NAMES,
    ...BUILDING_NAMES,
    ...TOOL_NAMES,
    ...WALL_TOOLS,
    ditch: FIELD_NAMES.ditch,
    fieldTrough: FIELD_NAMES.fieldTrough,
    hand: '',
    copy: TOOL_ACTIONS.copy,
    district: QUARTER.draw,
    field: FIELD_TOOL.name,
  }[tool];
}
