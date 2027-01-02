import { GROUP_NAMES, NEW_TOOL } from '../data/text';
import { FACT, SCREEN } from '../data/text/screen';
import { alarms } from './alarms';
import { $, paint } from './dom';
import { game, type Tool } from './game';
import type { GroupName, ToolName } from './groups';
import { paintedTab } from './paint';

type Tab = { name: GroupName | 'story'; tools: ToolName[]; more: ToolName[] };
export function subjectTabs(
  groups: Tab[],
  subject: GroupName | 'story',
  known: Set<Tool>,
  folded: boolean,
  expanded: boolean,
  added: Set<GroupName>,
) {
  const marks = alarms(game.town, new Set(groups.map((g) => g.name)));
  const tabs = groups.map(({ name, tools, more }, i) => {
    const selected = name === subject;
    const picture =
      name === 'story' ? 'workshops' : name === 'work' ? 'workshops' : name === 'works' ? 'greatWorks' : name;
    const waits = name !== 'story' && marks.has(name);
    const size = innerWidth > 1000 && innerHeight >= 700 ? 32 : 24;
    const label = name === 'story' ? SCREEN.tools : GROUP_NAMES[name];
    const held = name !== 'story' && [...tools, ...more].some((t) => t === game.tool);
    const fresh =
      !selected && ((name !== 'story' && added.has(name)) || (expanded && tools.some((t) => !known.has(t))));
    const status = fresh ? NEW_TOOL : held ? '✓' : '';
    return `<button class="group" role="tab" data-do="group" data-group="${name}" data-key="${name}" id="tab-${name}"
      aria-controls="panel" aria-selected="${selected}" aria-expanded="${selected && !folded}"
      data-waits="${waits}" aria-label="${SCREEN.tab(label, i + 1, groups.length)} ${status} ${waits ? FACT.waiting : ''}" tabindex="${selected ? 0 : -1}">
      ${paintedTab(picture, { isOpen: selected, waits, size })}<span>${label}</span>${status ? `<b>${status}</b>` : ''}</button>`;
  });
  paint($('tabs'), tabs.join(''));
  paint(
    $('extra-tabs'),
    expanded ? '' : `<button class="flat" data-do="all-subjects">${SCREEN.all}</button>`,
  );
}
export function wireTabs() {
  const list = $('tabs');
  list.addEventListener('keydown', (e) => {
    const tabs = [...list.querySelectorAll<HTMLElement>('[role=tab]')];
    const i = tabs.indexOf(e.target as HTMLElement);
    if (i < 0) return;
    const keys: Record<string, number> = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 };
    if (!(e.key in keys)) return;
    e.preventDefault();
    e.stopPropagation();
    tabs[(keys[e.key] + tabs.length) % tabs.length].focus();
  });
}
