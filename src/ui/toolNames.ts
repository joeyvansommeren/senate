// The name of each tool. Only words, so that a panel can use it without the list of the tools.
import { BUILDING_NAMES, DESIGN_NAMES, PIECE_NAMES, TOOL_ACTIONS, TOOL_NAMES } from '../data/text';
import { QUARTER } from '../data/text/blocks';
import { FIELD_TOOL } from '../data/text/fields';
import { FIELD_NAMES } from '../data/text/fieldWater';
import type { Tool } from './game';

export const nameOf = (tool: Tool) =>
  ({
    ...PIECE_NAMES,
    ...DESIGN_NAMES,
    ...BUILDING_NAMES,
    ...TOOL_NAMES,
    ditch: FIELD_NAMES.ditch,
    fieldTrough: FIELD_NAMES.fieldTrough,
    hand: '',
    copy: TOOL_ACTIONS.copy,
    district: QUARTER.draw,
    field: FIELD_TOOL.name,
  })[tool];
