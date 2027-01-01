// The list of tools on the right. With few tools all groups lie open. With more, each group is one row, and one group
// at a time opens to the left of its row. The search opens in the same place.

import { box as boxLog } from '../blackbox/box';
import { DESIGNS, type DesignTool, PIECES, type PieceKind } from '../data/beauty';
import { BUILDINGS } from '../data/buildings';
import { WATER } from '../data/irrigation';
import { STREET_COST } from '../data/rules';
import {
  DESIGN_NAMES,
  FIND,
  FORM_NAMES,
  GROUP_NAMES,
  NEW_TOOL,
  PIECE_NAMES,
  TOOL_ACTIONS,
} from '../data/text';
import { GARDEN_VISIT } from '../data/text/beauty';
import { PAVING_TOOL } from '../data/text/stone';
import { piecesOf } from '../sim/beautyLayout';
import { needsLand } from '../sim/buildSites';
import { hasCoastTool } from '../sim/coastSites';
import { gardenVisit } from '../sim/gardenVisit';
import { toolsOfSteps } from '../sim/story/tools';
import type { Kind } from '../sim/types';
import { ask } from './ask';
import { clearBlock } from './blockTool';
import { clearDistrict } from './districts';
import { $, asText, html, onAction, paint, setHidden } from './dom';
import { cropsHtml, dropBrush, hasFieldTool, takeNextCrop } from './fieldTool';
import { commands, dropDrag, game, type Tool } from './game';
import { formOf, isDesign, isPiece, nextForm, setForm, toolOfPiece } from './gardens';
import { godRow, godsPageHtml, goToTemple, hasGodsPage, isGodTool, templesRow } from './gods';
import { ALL_OPEN, findTools, type GroupName, groupOf, groupsWith, type ToolName } from './groups';
import { helpButton, toolTopic } from './handbook/topics';
import { svg } from './icons';
import { showInfo } from './info';
import { closeLedger, isLedgerOpen } from './ledger';
import { showPlace } from './look';
import { painted } from './paint';
import { hasSurfaces, type Surface, setSurface, surfaceNow } from './paving';
import { findBank } from './pumpPanel';
import { dropQuarry } from './quarryCard';
import { dropTheatre } from './theatreCard';
import { nameOf } from './toolNames';

/** Letters on the keyboard, for what you do all the time. T and a name finds the others. */
export const TOOL_KEYS: Partial<Record<Tool, string>> = { street: 's', round: 'r', plot: 'h', remove: 'x' };
const ACTION_KEYS = { find: 't', copy: 'c' };

export { nameOf };
export const isBuilding = (tool: Tool): tool is Kind => tool in BUILDINGS;

// ---------- which tools there are now ----------
export const toolsNow = (): ToolName[] =>
  hasFieldTool() ? [...ask.tools(game.town), 'field'] : ask.tools(game.town);
export const hasTool = (tool: Tool) => toolsNow().includes(tool as ToolName);

/** Tools that the player has seen. A tool that comes later has a mark until you look at it. */
let known = new Set<Tool>();
export function knowTools() {
  closeDrawer();
  known = new Set(toolsNow());
}

// ---------- one row ----------
/** For one tile. */
const SMALL_COSTS: Partial<Record<Tool, number>> = {
  street: STREET_COST,
  ditch: WATER.dig,
  fieldTrough: WATER.trough,
};
const costOf = (tool: ToolName) =>
  tool in SMALL_COSTS
    ? SMALL_COSTS[tool]!
    : isBuilding(tool)
      ? BUILDINGS[tool].cost
      : isPiece(tool)
        ? PIECES[tool].coins
        : 0;
/** "extra" stands on the button too. */
function toolRow(tool: ToolName, extra = '') {
  if (isGodTool(tool)) return godRow(tool, extra);
  const cost = costOf(tool);
  const key = TOOL_KEYS[tool];
  return html(
    `<button class="tool" data-do="tool" data-tool="${tool}" data-key="${tool}" aria-pressed="${game.tool === tool}"`,
    key && ` aria-keyshortcuts="${key}"`,
    `${extra}><i>${painted(tool)}${known.has(tool) ? '' : `<em aria-label="${NEW_TOOL}"></em>`}</i>`,
    `<span>${nameOf(tool)}</span>${key ? `<kbd>${key.toUpperCase()}</kbd>` : ''}`,
    cost > 0 && `<small>${cost}</small>`,
    '</button>',
  );
}
function actionRow(what: keyof typeof ACTION_KEYS, isOn: boolean, extra = '') {
  const key = ACTION_KEYS[what];
  return html(
    `<button class="tool" data-do="${what}" data-key="${what}" aria-pressed="${isOn}" aria-keyshortcuts="${key}"`,
    `><i>${svg(what)}</i><span>${TOOL_ACTIONS[what]}</span><kbd>${key.toUpperCase()}</kbd>${extra}</button>`,
  );
}

// ---------- the list ----------
/** What stands open beside the list: a group, or the search. */
let drawer: GroupName | 'find' | null = null;
export const hasDrawer = () => drawer !== null;
/** The rest of a long group is open too. */
let hasMore = false;
/** The page with all gods lies over the group Town. */
let hasGods = false;

/** Every tool that this town will have. An episode opens them one by one. */
function toolsLater(now: ToolName[]): ToolName[] {
  const { story } = game.town.state;
  if (!story) return now;
  return [...new Set([...now, ...toolsOfSteps(story.episode)])];
}
/** The list keeps its form for a whole episode: open, or in groups. It has groups when there will be many tools, or when
 * the window is too low for all of them. */
let form = { key: '', hasGroups: false };
function hasGroups(now: ToolName[]) {
  const all = toolsLater(now);
  const key = [all.length, innerWidth, innerHeight].join();
  if (form.key !== key) {
    const box = $('tools');
    paint(box, openList(all));
    const isMany = all.filter((tool) => tool !== 'remove').length > ALL_OPEN;
    form = { key, hasGroups: isMany || box.scrollHeight > box.clientHeight + 1 };
  }
  return form.hasGroups;
}

export function refreshTools() {
  const now = toolsNow();
  // The story took a tool back, or another town opened.
  const extra = game.town.rules.blocks && (game.tool === 'copy' || game.tool === 'district');
  if (game.tool !== 'hand' && !extra && !now.includes(game.tool as ToolName)) setTool('hand');
  const box = $('tools');
  const isOpen = !hasGroups(now);
  if (isOpen && drawer !== 'find') closeDrawer();
  const list = isOpen ? openList(now) : closedList(now);
  paint(box, game.tool === 'district' ? helpButton('districts') + list : list);
  refreshDrawer(now);
}

/** Give the held tool its own button beside the row. The row itself still opens the drawer. */
function held(row: string, tool: Tool | undefined) {
  if (!tool || game.tool !== tool) return row;
  return `<span class="held-tool">${row}${helpButton(toolTopic(tool))}</span>`;
}

/** Copy with a drag takes a block, so it needs no last building. In the story it does. */
function copyRow() {
  if (game.town.rules.blocks) return held(actionRow('copy', game.tool === 'copy'), 'copy');
  const copied = kindToCopy();
  return copied ? actionRow('copy', false, `<small>${svg(copied)}</small>`) : '';
}
const removeRow = (now: ToolName[]) => (now.includes('remove') ? held(toolRow('remove'), 'remove') : '');
const openList = (now: ToolName[]) =>
  html(
    ...groupsWith(now).map(
      ({ name, tools }) =>
        `<div role="group" aria-label="${GROUP_NAMES[name]}"><h3>${GROUP_NAMES[name]}</h3>${tools.map((tool) => held(toolRow(tool), tool)).join('')}</div>`,
    ),
    `<div>${game.town.rules.blocks ? copyRow() : ''}${removeRow(now)}</div>`,
  );

function closedList(now: ToolName[]) {
  return html(
    `<div>${groupsWith(now).map(groupRow).join('')}</div>`,
    `<div>${actionRow('find', drawer === 'find')}`,
    copyRow(),
    `${removeRow(now)}</div>`,
  );
}
function groupRow({ name, tools, more }: ReturnType<typeof groupsWith>[number]) {
  const isOpen = drawer === name;
  const inHand = [...tools, ...more].find((tool) => tool === game.tool);
  const isNew = !isOpen && tools.some((tool) => !known.has(tool));
  return held(
    html(
      `<button class="tool group" data-do="group" data-group="${name}" data-key="${name}"`,
      ` aria-expanded="${isOpen}" aria-pressed="${!!inHand}">`,
      `${painted(inHand ?? (name === 'food' ? 'sheaf' : name))}<span>${GROUP_NAMES[name]}</span>`,
      isNew
        ? `<strong class="new">${NEW_TOOL}</strong>`
        : inHand
          ? `<small title="${nameOf(inHand)}">${svg('check', 16)}</small>`
          : '<i class="pull" aria-hidden="true"></i>',
      '</button>',
    ),
    inHand,
  );
}

// ---------- the drawer ----------
/** The words in the search, and the row that Enter takes. */
let words = '';
let chosen = 0;
let beforeFind: HTMLElement | null = null;
const found = (now: ToolName[]) => {
  const inOrder = [
    ...groupsWith(now).flatMap(({ tools, more }) => [...tools, ...more]),
    ...now.filter((tool) => !groupOf(tool)),
  ];
  return findTools(words, inOrder, nameOf);
};

function refreshDrawer(now: ToolName[]) {
  const box = $('drawer');
  const group = groupsWith(now).find(({ name }) => name === drawer);
  // Its last tool is gone.
  if (drawer !== 'find' && !group) drawer = null;
  const { tool } = game;
  const isForm = !drawer && (isDesign(tool) || tool === 'field' || (tool === 'street' && hasSurfaces()));
  setHidden(box, !drawer && !isForm);
  box.classList.toggle('forms', isForm);
  box.classList.toggle('crops', isForm && tool === 'field');
  if (box.hidden) return;
  if (isForm) paint(box, isDesign(tool) ? formsHtml(tool) : tool === 'field' ? cropsHtml() : surfacesHtml());
  else if (group) paint(box, groupHtml(group));
  else paint(box, findHtml(now));
  // Beside its row, and always whole in the window.
  const list = $('tools').getBoundingClientRect();
  const name = drawer ?? groupOf(tool);
  const row = $('tools').querySelector(`[data-group="${name}"]`)?.getBoundingClientRect() ?? list;
  const bar = $('bar').getBoundingClientRect();
  const highest = box.offsetLeft < bar.right + 12 ? bar.bottom + 12 : list.top;
  // In a narrow window the plans lie below it.
  const plans = $('plans').getBoundingClientRect();
  const end =
    box.offsetLeft < plans.right && box.offsetLeft + box.offsetWidth > plans.left ? plans.top : innerHeight;
  const lowest = end - 12 - box.offsetHeight;
  box.style.top = `${Math.round(Math.max(highest, Math.min(row.top - 4, lowest)))}px`;
}

function gardenLink() {
  const visit = gardenVisit(game.town);
  if (!visit) return '';
  const { piece, reason, kept, total } = visit;
  const label = GARDEN_VISIT.kept(kept, total);
  return `<div class="state" data-key="garden-visit"><small>${label}</small><button class="link" data-do="visit-garden" data-id="${piece.id}" aria-label="${PIECE_NAMES[piece.kind]} · ${GARDEN_VISIT[reason]}">${svg('pin', 14)}${GARDEN_VISIT[reason]}</button></div>`;
}

function groupHtml({ name, tools, more }: ReturnType<typeof groupsWith>[number]) {
  const isTown = name === 'town' && hasGodsPage();
  if (isTown && hasGods) return godsPageHtml();
  const rows = (some: ToolName[]) =>
    some.map((tool) => (isTown && tool === 'temple' ? templesRow() : toolRow(tool))).join('');
  // What you draw with one drag stands apart from what you place piece by piece.
  const drawn = tools.filter(isDesign);
  const single = tools.filter((tool) => !isDesign(tool));
  return html(
    name === 'gardens' && gardenLink(),
    drawn.length > 0 && `<div data-key="${name}-drawn">${rows(drawn)}</div>`,
    `<div data-key="${name}">${rows(single)}`,
    more.length > 0 &&
      !isTown &&
      (hasMore
        ? rows(more)
        : `<button class="tool" data-do="more-tools" data-key="more"><i>${svg('down')}</i><span>${TOOL_ACTIONS.more}</span></button>`),
    '</div>',
  );
}

/** The forms of the tool in the hand: a square with trees, a hedge or a wall. */
function formsHtml(tool: DesignTool) {
  const now = formOf(tool);
  const rows = DESIGNS[tool].map(
    (form) =>
      `<button class="tool" data-do="form" data-form="${form}" data-key="${form}" aria-pressed="${form === now}">${painted(form)}<span>${FORM_NAMES[form]}</span></button>`,
  );
  return `<div data-key="form-${tool}" role="group" aria-label="${DESIGN_NAMES[tool]}"><h3>${DESIGN_NAMES[tool]}<kbd>${FORM_KEY.toUpperCase()}</kbd></h3>${rows.join('')}</div>`;
}
/** The street tool has two surfaces as soon as the town has stone. */
function surfacesHtml() {
  const rows = (['earth', 'stone'] as const).map(
    (one) =>
      `<button class="tool" data-do="surface" data-surface="${one}" data-key="${one}" aria-pressed="${one === surfaceNow()}"><span>${PAVING_TOOL[one]}</span></button>`,
  );
  return `<div data-key="surfaces" role="group" aria-label="${PAVING_TOOL.title}"><h3>${PAVING_TOOL.title}<kbd>${FORM_KEY.toUpperCase()}</kbd></h3>${rows.join('')}</div>`;
}
/** The key that takes the next form. */
export const FORM_KEY = 'v';
export function takeNextForm() {
  if (game.tool === 'street' && hasSurfaces()) {
    setSurface(surfaceNow() === 'earth' ? 'stone' : 'earth');
    formChanged();
  }
  if (game.tool === 'field') {
    takeNextCrop();
    formChanged();
  }
  if (!isDesign(game.tool)) return;
  nextForm(game.tool);
  formChanged();
}
function formChanged() {
  commands.lookNow();
  refreshTools();
}

function findHtml(now: ToolName[]) {
  const tools = found(now);
  chosen = Math.max(0, Math.min(chosen, tools.length - 1));
  const rows = tools.map((tool, i) =>
    toolRow(tool, ` id="found-${i}" role="option" tabindex="-1" aria-selected="${i === chosen}"`),
  );
  return html(
    `<div data-key="find" class="find"><label>${svg('find')}`,
    `<input type="text" data-change="find-words" value="${asText(words)}" aria-label="${FIND.label}" role="combobox"`,
    ' aria-expanded="true" aria-controls="found"',
    rows.length > 0 && ` aria-activedescendant="found-${chosen}"`,
    ' autocomplete="off" spellcheck="false"></label>',
    `<div id="found" role="listbox">${rows.join('')}</div>`,
    `<p role="status"${rows.length ? ' hidden' : ''}>${rows.length ? '' : FIND.none}</p></div>`,
  );
}

/** The ledger covers the drawer on a narrow screen, even if the player was already typing. */
function makeRoomForFind() {
  if (!isLedgerOpen() || getComputedStyle($('drawer')).visibility !== 'hidden') return;
  closeLedger();
  if (drawer === 'find' && document.activeElement === document.body)
    $('drawer').querySelector('input')?.focus();
}

function openDrawer(next: typeof drawer) {
  if (game.drag) dropDrag();
  closeDrawer();
  if (next === 'find') makeRoomForFind();
  if (next === 'find' && document.activeElement instanceof HTMLElement) beforeFind = document.activeElement;
  drawer = next;
  hasMore = false;
  hasGods = false;
  words = '';
  chosen = 0;
  if (next !== 'find') closeLedgerAndInfo();
  refreshTools();
  if (next === 'find') $('drawer').querySelector('input')!.focus();
}
/** A temple that stands gets a visit, and the drawer makes room for its panel. */
function visitTemple(tool: ToolName) {
  if (!goToTemple(tool)) return false;
  closeDrawer();
  refreshTools();
  return true;
}
/** To the page of the gods and back. The keyboard goes along. */
function showGods(on: boolean) {
  const hadFocus = $('drawer').contains(document.activeElement);
  hasGods = on;
  refreshTools();
  const row = on ? '[data-do=gods-back]' : '[data-do=gods-page]';
  if (hadFocus) $('drawer').querySelector<HTMLElement>(row)?.focus();
}
/** One panel at a time. */
function closeLedgerAndInfo() {
  closeLedger();
  if (!Object.keys(game.view.chosen).length) return;
  game.view.chosen = {};
  showInfo();
}
/** Who had a group open has seen what is in it. */
export function closeDrawer() {
  if (!drawer) return;
  const name = drawer;
  drawer = null;
  setHidden($('drawer'), true);
  if (name === 'find') beforeFind = null;
  else for (const tool of toolsNow()) if (groupOf(tool) === name) known.add(tool);
}
export const toggleFind = () => {
  if (drawer === 'find') closeDrawer();
  else openDrawer('find');
  refreshTools();
};
export function closeFind() {
  if (drawer === 'find') toggleFind();
}

/** The keys of the search. The letters go into its field by themselves. */
function findKey(e: KeyboardEvent) {
  if (drawer !== 'find' || e.isComposing) return;
  if (e.repeat && (e.key === 'Enter' || e.key === 'Escape')) {
    e.preventDefault();
    return;
  }
  const steps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
  const tools = found(toolsNow());
  if (e.key in steps && tools.length) {
    chosen = (chosen + steps[e.key] + tools.length) % tools.length;
    refreshTools();
    $(`found-${chosen}`).scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter') {
    if (tools[chosen] && !visitTemple(tools[chosen])) setTool(tools[chosen]);
  } else if (e.key === 'Escape') {
    const back = beforeFind;
    toggleFind();
    if (back && !back.closest('[hidden]')) back.focus();
  } else return;
  e.preventDefault();
}

// ---------- the tool in the hand ----------
/** The same tool again puts it away. */
export const toggleTool = (tool: Tool) => setTool(game.tool === tool ? 'hand' : tool);

export function setTool(tool: Tool) {
  const { view } = game;
  if (game.tool === 'copy') clearBlock();
  if (game.tool === 'district') clearDistrict();
  dropQuarry();
  dropBrush();
  dropTheatre();
  setSurface('earth');
  view.wayIn = undefined;
  boxLog.note('tool', tool);
  game.tool = tool;
  view.siteTool = needsLand(tool) ? tool : undefined;
  view.coastTool = hasCoastTool(game.town, tool) ? tool : undefined;
  game.redraw = null;
  known.add(tool);
  view.drawing = tool === 'round';
  dropDrag();
  if (tool !== 'hand' || drawer === 'find') closeDrawer();
  if (tool !== 'hand') {
    closeLedger();
    view.chosen = {};
    showInfo();
  }
  if (tool === 'aqueduct') commands.markSprings();
  if (tool === 'pump') findBank();
  view.app.canvas.style.cursor = tool === 'hand' ? 'grab' : 'crosshair';
  refreshTools();
}

/** Copy: takes the tool of this piece, in the same form. */
export function takePiece(kind: PieceKind) {
  const tool = toolOfPiece(kind);
  if (!hasTool(tool)) return;
  if (tool === 'border') setForm(tool, kind);
  setTool(tool);
}
const chosenPiece = () => piecesOf(game.town).find(({ id }) => id === game.view.chosen.piece);
/** What Copy takes when the pointer is on no building: the one on the panel, else the last one that you built. */
export function kindToCopy(): ToolName | undefined {
  const { town, view } = game;
  const piece = chosenPiece();
  if (piece) return toolOfPiece(piece.kind);
  if (view.chosen.crossing !== undefined) return 'street';
  // After a save opens, the newest building in the town.
  const kinds = [town.bld(view.chosen.bld)?.kind, game.lastBuilt, town.state.blds.at(-1)?.kind];
  return kinds.find((kind) => kind && hasTool(kind)) as ToolName | undefined;
}

/** Who looks at a new tool knows it. */
export function wireTools() {
  for (const box of [$('tools'), $('drawer')])
    for (const event of ['pointerover', 'focusin'])
      box.addEventListener(event, (e) => {
        const row = (e.target as Element).closest<HTMLElement>('[data-tool]');
        if (row) known.add(row.dataset.tool as Tool);
      });
  $('drawer').addEventListener('keydown', findKey);
  window.addEventListener('resize', () => {
    if (drawer === 'find') makeRoomForFind();
  });
}

onAction({
  tool: (button) => toggleTool(button.dataset.tool as Tool),
  /** From another panel: always takes it. */
  'visit-garden': (button) => {
    const visit = gardenVisit(game.town);
    if (!visit || visit.piece.id !== Number(button.dataset.id)) return commands.refresh();
    closeDrawer();
    setTool('hand');
    game.view.chosen = { piece: visit.piece.id };
    showInfo();
    showPlace(visit.piece.tile);
  },
  take: (button) => commands.setTool(button.dataset.tool as Tool),
  group: (button) => {
    const name = button.dataset.group as GroupName;
    if (drawer === name) closeDrawer();
    else openDrawer(name);
    refreshTools();
  },
  god: (button) => {
    const tool = button.dataset.tool as ToolName;
    if (visitTemple(tool) || button.getAttribute('aria-disabled')) return;
    toggleTool(tool);
  },
  'gods-page': () => showGods(true),
  'gods-back': () => showGods(false),
  'more-tools': () => {
    hasMore = true;
    refreshTools();
  },
  form: (button) => {
    if (isDesign(game.tool)) setForm(game.tool, button.dataset.form!);
    formChanged();
  },
  surface: (button) => {
    setSurface(button.dataset.surface as Surface);
    formChanged();
  },
  /** From a panel about loud carts: the street tool with stone in it. */
  'lay-stone': () => {
    setTool('street');
    setSurface('stone');
    formChanged();
  },
  find: toggleFind,
  copy: () => {
    if (game.town.rules.blocks && game.view.chosen.bld === undefined && game.view.chosen.piece === undefined)
      return toggleTool('copy');
    const piece = chosenPiece();
    const kind = kindToCopy();
    if (piece) takePiece(piece.kind);
    else if (kind) setTool(kind);
  },
  'find-words': (input) => {
    const now = (input as HTMLInputElement).value;
    if (now === words) return;
    words = now;
    chosen = 0;
    refreshTools();
  },
});
