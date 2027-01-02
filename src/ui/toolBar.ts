import { BAR, BUILDING_NAMES, TOOL_ACTIONS, TOOL_NAMES } from '../data/text';
import { $, paint } from './dom';
import { game } from './game';
import type { ToolName } from './groups';
import { painted } from './paint';

export function renderBar(now: ToolName[], search: boolean, copy: boolean) {
  const { town, tool } = game;
  const button = (
    name: string,
    label: string,
    key: string,
    disabled = false,
    pressed?: boolean,
    action = name,
    why = '',
  ) =>
    `<button class="flat" data-do="${action}" data-key="${name}" ${action === 'tool' ? `data-tool="${name}"` : ''}
    ${disabled ? 'disabled' : ''} ${pressed === undefined ? '' : `aria-pressed="${pressed}"`} title="${why || `${label} (${key})`}">${painted(name)}<span>${label}</span><kbd>${key}</kbd></button>`;
  const brush = (name: keyof typeof TOOL_NAMES, key: string) =>
    button(name, TOOL_NAMES[name], key, !now.includes(name), tool === name, 'tool');
  const gives = town.undoGives;
  // Nothing is left to take back, because a giant stands where something else stood.
  const noUndo = !town.canUndo && town.undoEnds ? BAR.undoEnds(BUILDING_NAMES[town.undoEnds]) : '';
  paint(
    $('plans'),
    [
      brush('street', 'S'),
      brush('round', 'R'),
      brush('remove', 'X'),
      button('copy', TOOL_ACTIONS.copy, 'C', !town.rules.blocks && !copy, tool === 'copy'),
      button(
        'undo',
        gives === undefined ? BAR.undo : BAR.undoGives(gives, town.undoLoses),
        /Mac|iP(?:hone|ad)/.test(navigator.platform) ? '⌘Z' : 'Ctrl Z',
        !town.canUndo,
        undefined,
        'undo',
        noUndo,
      ),
      button('left', BAR.turnLeft, 'Q'),
      button('right', BAR.turnRight, 'E'),
      button('find', TOOL_ACTIONS.find, 'T', false, search),
    ].join(''),
  );
}
