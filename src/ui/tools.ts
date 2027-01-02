// The selected subject stays in place. Find borrows its space until the player takes a tool.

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
import { FACT, SCREEN } from '../data/text/screen';
import { PAVING_TOOL } from '../data/text/stone';
import { LOW_GATE, WALLS } from '../data/war/walls';
import { piecesOf } from '../sim/beautyLayout';
import { needsLand } from '../sim/buildSites';
import { hasCoastTool } from '../sim/coastSites';
import { gardenVisit } from '../sim/gardenVisit';
import { toolsOfSteps } from '../sim/story/tools';
import type { Kind } from '../sim/types';
import { isArmed } from '../sim/war/book';
import { ask } from './ask';
import { clearBlock } from './blockTool';
import { Discovery } from './discovery';
import { clearDistrict } from './districts';
import { $, asText, html, onAction, setHidden } from './dom';
import { cropsHtml, dropBrush, hasFieldTool, takeNextCrop } from './fieldTool';
import { firstCost } from './firstCost';
import { commands, dropDrag, game, type Tool } from './game';
import { formOf, isDesign, isPiece, nextForm, setForm, toolOfPiece } from './gardens';
import { giftSays, godRow, goToTemple, isGodTool } from './gods';
import {
  ALL_OPEN,
  BAR_TOOLS,
  findTools,
  GROUPS,
  type GroupName,
  groupOf,
  groupsWith,
  type ToolName,
} from './groups';
import { helpButton, toolTopic } from './handbook/topics';
import { svg } from './icons';
import { showInfo } from './info';
import { closeLedger, isLedgerOpen } from './ledger';
import { showPlace } from './look';
import { painted } from './paint';
import { hasSurfaces, type Surface, setSurface, surfaceNow } from './paving';
import { findBank } from './pumpPanel';
import { dropQuarry } from './quarryCard';
import { gameIdOf } from './saves';
import { askAllSubjects, showsAllSubjects } from './settings';
import { renderPanel, showTradeTools } from './subjectPanel';
import { subjectTabs, wireTabs } from './subjectTabs';
import { dropTheatre } from './theatreCard';
import { renderBar } from './toolBar';
import { nameOf } from './toolNames';

/** Letters on the keyboard, for what you do all the time. T and a name finds the others. */
export const TOOL_KEYS: Partial<Record<Tool, string>> = { street: 's', round: 'r', plot: 'h', remove: 'x' };

export { nameOf };
export const isBuilding = (tool: Tool): tool is Kind => tool in BUILDINGS;

// ---------- which tools there are now ----------
export const toolsNow = (): ToolName[] =>
  hasFieldTool() ? [...ask.tools(game.town), 'field'] : ask.tools(game.town);
export const hasTool = (tool: Tool) => toolsNow().includes(tool as ToolName);

/** Tools that the player has seen. A tool that comes later has a mark until you look at it. */
let discovery = new Discovery();
let known = new Set<Tool>();
export function knowTools() {
  subject = limitedStory(toolsNow()) ? 'story' : 'today';
  discovery = new Discovery();
  expanded = showsAllSubjects(gameIdOf(game.town));
  guideReady = false;
  searching = false;
  hasMore = false;
  folded = false;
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
  const cost = costOf(tool) || (isBuilding(tool) ? firstCost(tool) : 0);
  const price =
    tool === 'townGate'
      ? `${LOW_GATE.coins} / ${WALLS.gate.coins}`
      : tool === 'townTower'
        ? WALLS.tower.coins
        : tool === 'townWall' || tool === 'townFence' || isDesign(tool) || tool === 'field'
          ? SCREEN.perTile
          : tool === 'theatre' || tool === 'aqueduct'
            ? FACT.from(cost)
            : cost;
  const dear = cost > game.town.state.money - game.town.creditLimit;
  const key = TOOL_KEYS[tool];
  return html(
    `<button class="tool" data-do="tool" data-tool="${tool}" data-key="${tool}" aria-pressed="${game.tool === tool}"`,
    key && ` aria-keyshortcuts="${key}"`,
    `${extra}><i>${painted(tool)}${known.has(tool) ? '' : `<em aria-label="${NEW_TOOL}"></em>`}</i>`,
    `<span>${nameOf(tool)}</span>${key ? `<kbd>${key.toUpperCase()}</kbd>` : ''}`,
    `<small${dear ? ' class="warn"' : ''}>${price}</small>`,
    '</button>',
  );
}
let subject: GroupName | 'story' = 'today';
let expanded = false;
let folded = false;
let guideReady = true;
let searching = false;
let hasMore = false;

export const isFinding = () => searching;
export function closeFind() {
  if (!searching) return;
  searching = false;
  beforeFind = null;
  refreshTools();
}

/** Escape, when nothing else is open. A panel that the player folded stays folded. */
export function backToToday() {
  if (subject === 'today') return;
  const wasFolded = folded;
  selectSubject('today');
  if (wasFolded) foldPanel();
}
export function foldPanel() {
  folded = !folded;
  if (folded) searching = false;
  refreshTools();
  $('tabs').querySelector<HTMLElement>('[aria-selected=true]')?.focus({ preventScroll: true });
}
function selectSubject(name: GroupName | 'story') {
  if (game.drag) dropDrag();
  searching = false;
  folded = false;
  if (name !== subject) hasMore = false;
  subject = name;

  closeLedgerAndInfo();
  refreshTools();
}
function limitedStory(now: ToolName[]) {
  const story = game.town.state.story;
  return (
    !!story &&
    new Set([...now, ...toolsOfSteps(story.episode)].filter((t) => t !== 'remove')).size <= ALL_OPEN
  );
}
function currentGroups(now: ToolName[]) {
  const t = game.town;
  const free = t.state.freePlay;
  if (!free || free.scenario || free.saga) expanded = true;
  const available = groupsWith(now);
  if (!expanded && subject !== 'story') {
    const guide = [...$('guide').querySelectorAll<HTMLElement>('[data-tool],[data-page]')].flatMap(
      ({ dataset }) => {
        const name = dataset.tool
          ? groupOf(dataset.tool)
          : dataset.page === 'goods'
            ? 'trade'
            : dataset.page === 'people'
              ? 'homes'
              : dataset.page;
        return name && GROUPS.some((g) => g.name === name) ? [name as GroupName] : [];
      },
    );
    discovery.update(t, subject, guideReady ? guide : []);
    guideReady = true;
  }
  const groups = GROUPS.flatMap(({ name }) => {
    const group = available.find((g) => g.name === name);
    if (!expanded && !discovery.shown.has(name)) return [];
    if (
      !group &&
      name !== 'today' &&
      !(free && name === 'works' && t.state.blds.some((b) => b.work)) &&
      !(free && name === 'money')
    )
      return [];
    return [group ?? { name, tools: [], more: [] }];
  });
  return groups;
}
export function refreshTools() {
  const now = toolsNow();
  const extra = game.town.rules.blocks && (game.tool === 'copy' || game.tool === 'district');
  if (game.tool !== 'hand' && !extra && !now.includes(game.tool as ToolName)) return setTool('hand');
  const short = limitedStory(now);
  const groups = short
    ? [
        { name: 'today' as const, tools: [], more: [] },
        { name: 'story' as const, tools: now, more: [] },
      ]
    : currentGroups(now);
  if (short) expanded = true;
  const group = groups.find((g) => g.name === subject) ?? groups[0];
  subject = group.name;
  const brief = subject === 'story';
  const panel = $('panel');
  document.body.classList.toggle('panel-folded', folded);
  setHidden(panel, folded);
  subjectTabs(groups, subject, known, folded, expanded || groups.length === GROUPS.length, discovery.fresh);
  renderBar(now, searching, !!kindToCopy());
  if (folded) return;
  const { tool } = game;
  const rows = searching
    ? findHtml(now)
    : brief
      ? groupsWith(now)
          .map((g) => `<h3>${GROUP_NAMES[g.name]}</h3>${groupHtml(g)}`)
          .join('')
      : groupHtml({ ...group, name: group.name === 'story' ? 'today' : group.name });
  const form = !searching && tool === 'field' && (subject === 'food' || brief);
  $('subject-list').classList.toggle('crops', form);
  const options = searching
    ? ''
    : form
      ? `<div id="crop-options">${cropsHtml()}</div>`
      : isDesign(tool) && subject === 'gardens'
        ? formsHtml(tool)
        : tool === 'street' && hasSurfaces()
          ? surfacesHtml()
          : '';
  const help = tool !== 'hand' && !form ? helpButton(toolTopic(tool)) : '';
  renderPanel(subject === 'story' ? 'today' : subject, options + rows, searching, brief, help);
  if ($('subject-list').dataset.options !== (options ? tool : '')) {
    $('subject-list').dataset.options = options ? tool : '';
    if (options) $('subject-list').scrollTop = 0;
  }
  if (!searching) for (const one of group.tools) known.add(one);
}

/** The words in the search, and the row that Enter takes. */
let words = '';
let chosen = 0;
let beforeFind: HTMLElement | null = null;
const moneyFound = () =>
  ['tax', 'taxes', 'tax rate'].includes(words.trim().toLowerCase()) && !game.town.isTest;
const found = (now: ToolName[]) => {
  const inOrder = [
    ...BAR_TOOLS.filter((t) => now.includes(t)),
    ...groupsWith(now).flatMap(({ tools, more }) => [...tools, ...more]),
    ...now.filter((tool) => !groupOf(tool) && !BAR_TOOLS.includes(tool)),
  ];
  return findTools(words, inOrder, nameOf);
};

function gardenLink() {
  const visit = gardenVisit(game.town);
  if (!visit) return '';
  const { piece, reason, kept, total } = visit;
  const label = GARDEN_VISIT.kept(kept, total);
  return `<div class="state" data-key="garden-visit"><small>${label}</small><button class="link" data-do="visit-garden" data-id="${piece.id}" aria-label="${PIECE_NAMES[piece.kind]} · ${GARDEN_VISIT[reason]}">${svg('pin', 14)}${GARDEN_VISIT[reason]}</button></div>`;
}

function groupHtml({ name, tools, more }: ReturnType<typeof groupsWith>[number]) {
  const rows = (some: ToolName[]) => some.map((one) => toolRow(one)).join('');
  if (name === 'safety' && isArmed(game.town)) {
    const fire = (one: ToolName) => one === 'watch' || one === 'yard';
    return html(
      `<h3>${SCREEN.fire}</h3>`,
      rows(tools.filter(fire)),
      `<h3>${SCREEN.war}</h3>`,
      rows(tools.filter((t) => !fire(t))),
    );
  }
  // What you draw with one drag stands apart from what you place piece by piece.
  const drawn = tools.filter(isDesign);
  const single = tools.filter((tool) => !isDesign(tool));
  const related = name === 'gods' ? 'temple' : name === 'works' ? 'aqueduct' : undefined;
  return html(
    name === 'gardens' && gardenLink(),
    drawn.length > 0 && `<div data-key="${name}-drawn">${rows(drawn)}</div>`,
    `<div data-key="${name}">${rows(single)}`,
    more.length > 0 &&
      (hasMore
        ? rows(more)
        : `<button class="tool" data-do="more-tools" data-key="more"><i>${svg('down')}</i><span>${TOOL_ACTIONS.more}</span></button>`),
    '</div>',
    related &&
      hasTool(related) &&
      !limitedStory(toolsNow()) &&
      `<button class="flat item" data-do="group" data-to="${groupOf(related)}"><span>${nameOf(related)}${related === 'temple' ? `<small>${giftSays(related)}</small>` : ''}</span>${svg('next', 16)}</button>`,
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
  const rows = moneyFound()
    ? [
        `<button class="tool" data-do="group" data-to="money" id="found-0" role="option" aria-selected="true">${painted('coin')}<span>${GROUP_NAMES.money}</span></button>`,
      ]
    : tools.map((tool, i) =>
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

export function toggleFind() {
  if (searching) return closeFind();
  if (game.drag) dropDrag();
  beforeFind = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (getComputedStyle($('panel')).visibility === 'hidden') closeLedgerAndInfo();
  folded = false;
  searching = true;
  words = '';
  chosen = 0;
  refreshTools();
  $('subject-list').querySelector('input')!.focus();
}
function visitTemple(tool: ToolName) {
  if (!goToTemple(tool)) return false;
  closeFind();
  return true;
}
/** One panel at a time. */
function closeLedgerAndInfo() {
  closeLedger();
  if (!Object.keys(game.view.chosen).length) return;
  game.view.chosen = {};
  showInfo();
}
/** The keys of the search. The letters go into its field by themselves. */
function findKey(e: KeyboardEvent) {
  if (!searching || e.isComposing) return;
  if (e.repeat && (e.key === 'Enter' || e.key === 'Escape')) {
    e.preventDefault();
    return;
  }
  const steps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
  const tools = found(toolsNow());
  if (e.key in steps && tools.length && !moneyFound()) {
    chosen = (chosen + steps[e.key] + tools.length) % tools.length;
    refreshTools();
    $(`found-${chosen}`).scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter') {
    if (moneyFound()) {
      selectSubject('money');
      e.preventDefault();
      return;
    }
    const one = tools[chosen];
    if (one && !visitTemple(one) && !$(`found-${chosen}`)?.hasAttribute('aria-disabled')) setTool(one);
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
  const owner = groupOf(tool);
  if (owner && limitedStory(toolsNow())) subject = 'story';
  else if (owner) {
    if (owner !== subject) hasMore = false;
    subject = owner;
    if (owner === 'trade') showTradeTools();
    if (GROUPS.find((g) => g.name === owner)?.more?.includes(tool as ToolName)) hasMore = true;
  }
  searching = false;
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
  wireTabs();
  // Share the remaining height between whole rows. Longer names can still wrap.
  new ResizeObserver(([entry]) => {
    const height = entry.contentRect.height;
    const count = Math.floor(height / 44);
    $('subject-list').style.setProperty('--row-height', count > 0 ? `${height / count}px` : '44px');
  }).observe($('subject-list'));
  for (const event of ['pointerover', 'focusin'])
    $('tools').addEventListener(event, (e) => {
      const row = (e.target as Element).closest<HTMLElement>('[data-tool]');
      if (row) known.add(row.dataset.tool as Tool);
    });
  $('subject-list').addEventListener('keydown', findKey);
  window.addEventListener('resize', () => {
    if (searching && isLedgerOpen() && getComputedStyle($('panel')).visibility === 'hidden') {
      closeLedger();
      // Hiding the panel during resize also takes focus out of the word being typed.
      $('subject-list').querySelector('input')?.focus({ preventScroll: true });
    }
  });
}

onAction({
  tool: (button) => toggleTool(button.dataset.tool as Tool),
  /** From another panel: always takes it. */
  'visit-garden': (button) => {
    const visit = gardenVisit(game.town);
    if (!visit || visit.piece.id !== Number(button.dataset.id)) return commands.refresh();
    closeFind();
    setTool('hand');
    game.view.chosen = { piece: visit.piece.id };
    showInfo();
    showPlace(visit.piece.tile);
  },
  take: (button) => commands.setTool(button.dataset.tool as Tool),
  group: (button) => selectSubject((button.dataset.group ?? button.dataset.to) as GroupName | 'story'),
  'fold-panel': foldPanel,
  'all-subjects': () => {
    expanded = true;
    askAllSubjects(gameIdOf(game.town));
    refreshTools();
    // The button is gone, and the keyboard goes on with the subjects.
    $('tabs').querySelector<HTMLElement>('[aria-selected=true]')?.focus({ preventScroll: true });
  },
  god: (button) => {
    const tool = button.dataset.tool as ToolName;
    if (visitTemple(tool) || button.getAttribute('aria-disabled')) return;
    toggleTool(tool);
  },
  'more-tools': (button) => {
    const before = button.previousElementSibling as HTMLElement | null;
    hasMore = true;
    refreshTools();
    (before?.nextElementSibling as HTMLElement | null)?.focus({ preventScroll: true });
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
