// The sign writer: the goals (see goals.ts), one thought and one task. What he says comes from the story.
import { episodeAfter } from '../data/episodes';
import {
  DEBT_END,
  END,
  FARMHOUSE_TASKS,
  FREE_CHOSEN,
  FREE_STREET,
  GROUP_NAMES,
  GUIDE_WORDS,
  PAVING_WORDS,
  type PageName,
  RANK_PAGE,
  WALL,
} from '../data/text';
import { PAVING_TOOL } from '../data/text/stone';
import { doorFirst, stillHungry } from '../sim/doorShop';
import { hasFields } from '../sim/fieldLand';
import { growthFolded, growthStep, urgentStep, visibleStep } from '../sim/guideFold';
import { playOf } from '../sim/scenario';
import { paintedWords } from '../sim/story/wall';
import type { GuideGift, PavingWay } from '../sim/types';
import { ask } from './ask';
import { $, asText, html, onAction, paint, setHidden } from './dom';
import { eliteGiftPanel } from './elite';
import { favourLine, favourPanel } from './favours';
import { forecastNow } from './forecast';
import { commands, game } from './game';
import { closeList, goalsHtml, rankHtml, showsAct } from './goals';
import { groupOf, type ToolName } from './groups';
import { mark, svg } from './icons';
import { openPage, pageFor, pageOfGuide } from './ledger';
import { hideMark, showPlace } from './look';
import { openRow } from './pageTrade';
import { patronPanel } from './patron';
import { gardenWaits, roofWarning } from './roofWarning';
import { closeButton, closeScreen, isOpen, showScreen } from './screens';
import { nameOf } from './tools';
import { orderAsked, orderLine } from './townOrder';
import { withdrawnPrice } from './withdrawnPrice';

/** The step that is on the screen. */
let lastTown: typeof game.town | undefined;
let step = '';
/** What the player chose from the offers of the land, until it stands there. */
let chosen: ToolName | undefined;

/** The name of a tool, and under which name it lies in the list on the right. Who builds for the next rank knows the list. */
const toolWords = (tool: ToolName, isKnown: boolean) => {
  const group = !isKnown && groupOf(tool);
  return `${svg(tool)}${nameOf(tool)}${group ? ` <small>${GROUP_NAMES[group]}</small>` : ''}`;
};

export function refreshGuide() {
  const { town } = game;
  const box = $('guide');
  const { story } = town.state;
  const said = doorFirst(town, ask.guide(town));
  const rank = rankHtml(growthStep(town, said));
  const hasRank = !!town.state.freePlay?.corner && !!rank;
  const thought = visibleStep(town, said, hasRank && !showsAct());
  const warnings =
    growthFolded(town) &&
    [
      town.state.freePlay?.fire?.id !== undefined && RANK_PAGE.fire,
      (said?.id === 'hunger' || town.state.blds.some(stillHungry)) && RANK_PAGE.hunger,
      town.state.money < 0 && RANK_PAGE.debt,
    ]
      .filter(Boolean)
      .join(' · ');
  const goals = ask.goals(town);
  // One voice at a time wants an answer. Somebody from another town goes before a thought of the sign writer, and after hunger or debt:
  // then his question is one line, and the trade page has the rest.
  const isUrgent = urgentStep(thought) && (growthFolded(town) || !!pageFor('goods'));
  const asked = isUrgent ? undefined : (orderAsked() ?? favourPanel() ?? patronPanel() ?? eliteGiftPanel());
  const now = asked ? null : thought;
  const order = asked ? asked.says : orderLine() + favourLine();
  if (lastTown !== town || step !== (now?.id ?? '')) {
    lastTown = town;
    step = now?.id ?? '';
    chosen = undefined;
    hideMark();
  }
  setHidden(box, !goals.length && !now && !order && !rank);
  if (box.hidden) return;
  // Such a goal wants to know December.
  if (goals.some(({ expected }) => expected !== undefined)) forecastNow();
  const tool = now?.done ? undefined : now?.tool;
  const place = now?.done ? undefined : now?.place;
  const page = now && pageOfGuide();
  const choice = now?.offers?.find((offer) => offer.tool === chosen);
  const task = choice
    ? (choice.needsStreet ? FREE_STREET : FREE_CHOSEN)(nameOf(choice.tool).toLowerCase())
    : now && ((hasFields(town) && FARMHOUSE_TASKS[now.task]) || now.task);
  const expanded = box.classList.contains('expanded');
  const first = task?.split('. ')[0] ?? '';
  const cue = warnings || (asked ? asked.title : first.length <= 24 ? first : tool ? nameOf(tool) : '');
  const play = playOf(town);
  const journey = play?.book.state === 'won' && play.def.after;
  const following = story?.ended ? episodeAfter(story.episode) : journey && episodeAfter(journey + 1);
  const buttons = [
    ...(now?.offers ?? []).map(
      (offer) =>
        `<button data-do="offer" data-tool="${offer.tool}" data-place="${offer.place}" aria-pressed="${offer.tool === chosen}">${toolWords(offer.tool, hasRank)}</button>`,
    ),
    page &&
      `<button class="main" data-do="guide-page" data-page="${page}">${svg('ledger')}${GUIDE_WORDS.open}</button>`,
    now?.id === 'street-stone'
      ? `<button class="main" data-do="lay-stone">${svg('street')}${PAVING_TOOL.take}</button>`
      : tool &&
        `<button class="main" data-do="take" data-tool="${tool}">${story ? svg(tool) + GUIDE_WORDS.take : toolWords(tool, hasRank)}</button>`,
    place !== undefined &&
      `<button data-do="show-place" data-place="${place}">${svg('pin')}${GUIDE_WORDS.show}</button>`,
    now?.counts && `<button class="main" data-do="count-now">${GUIDE_WORDS.count}</button>`,
    story?.ended &&
      story.debt &&
      `<button data-do="page" data-page="money">${svg('ledger')}${DEBT_END.aim}</button>`,
    // After "Keep building" the way to the next episode stays open.
    following && `<button class="main" data-do="next-episode">${END.next(following.name)}</button>`,
  ].filter(Boolean);
  const foot = html(
    (asked || buttons.length > 0) && `<div class="buttons">${asked ? asked.buttons : buttons.join('')}</div>`,
    now?.gift && giftButtons(now.gift),
  );
  const draw = () =>
    paint(
      box,
      html(
        `<button class="flat guide-fold" data-do="fold-guide" aria-expanded="${expanded}">${GUIDE_WORDS.guide}`,
        !expanded &&
          cue &&
          `<span${warnings || urgentStep(now) ? ' class="warn"' : ''}>${asText(cue)}</span>`,
        `${svg(expanded ? 'down' : 'up', 16)}</button>`,
        // The text scrolls if it must. The answers stay in sight below it.
        '<div class="told" data-key="told">',
        warnings && `<strong class="warn warnings">${warnings}</strong>`,
        goals.length > 0 && goalsHtml(goals),
        rank,
        order,
        now && `<section class="writer" data-key="${now.id}"><p>${now.say}</p>`,
        now && task && `<p class="task">${now.done && !story?.ended ? mark('done') : ''}${task}</p>`,
        now?.gift && `<p class="gift">${now.gift.say}</p>`,
        now && '</section>',
        '</div>',
        foot && `<footer>${foot}</footer>`,
      ),
    );
  draw();
  // A list that opened by itself gives its room to what he says.
  const told = box.querySelector('.told')!;
  if (told.scrollHeight > told.clientHeight + 1 && closeList()) draw();
}

/** Something free, under the task: who leaves it, loses nothing. */
const giftButtons = ({ ways }: GuideGift) =>
  `<div class="buttons gift">${ways.map((way) => `<button data-do="gift" data-way="${way}">${PAVING_WORDS.ways[way]}</button>`).join('')}</div>`;

// ---------- the wall: all deeds, and what was painted before ----------
const closeWall = () => closeScreen('wall');
export function toggleWall() {
  if (isOpen('wall')) closeWall();
  else if (!game.town.isTest)
    showScreen({ id: 'wall', label: WALL.title, html: wallHtml, escape: closeWall, light: true });
}

function wallHtml() {
  const { town } = game;
  const deeds = ask.deedsOf(town);
  const rows = deeds.map(({ name, isDone }) => {
    const state = isDone ? 'done' : 'open';
    return `<li class="${state}">${mark(state)}<span>${name}</span></li>`;
  });
  // Deeds stand on the left already.
  const price = withdrawnPrice(town);
  const notices = ask
    .wall(town)
    .filter((notice) => notice.kind !== 'deed' && notice !== price?.end && !gardenWaits(town, notice))
    .reverse();
  return html(
    `<header><h1>${WALL.title}</h1>${closeButton('wall')}</header>`,
    deeds.length > 0 &&
      `<section><h2>${WALL.deeds} <small>${GUIDE_WORDS.countOf(deeds.filter(({ isDone }) => isDone).length, deeds.length)}</small></h2><ul class="marks">${rows.join('')}</ul></section>`,
    notices.length > 0 &&
      `<section><h2>${WALL.notices}</h2><ul class="painted" tabindex="0">${notices
        .map((notice) => {
          if (notice === price?.original) return `<li>${asText(price.words)}</li>`;
          const winter = notice.key === 'quayWinter' || notice.key.startsWith('winterRoad-');
          const words =
            roofWarning(town, notice) ?? (winter ? ask.noticeNow(town, notice) : paintedWords(town, notice));
          return `<li>${asText(words)}</li>`;
        })
        .join('')}</ul></section>`,
  );
}

onAction({
  'fold-guide': () => {
    $('guide').classList.toggle('expanded');
    commands.refresh();
  },
  'count-now': () => {
    game.town.countNow();
    commands.refresh();
  },
  wall: toggleWall,
  /** One of the things that the land offers: its place on the screen, and in the hand its tool, or first a street. */
  offer: (button) => {
    chosen = button.dataset.tool as ToolName;
    const offer = ask.guide(game.town)?.offers?.find(({ tool }) => tool === chosen);
    if (!offer) return;
    commands.setTool(offer.needsStreet ? 'street' : offer.tool);
    showPlace(offer.end ?? offer.place);
    commands.refresh();
  },
  gift: (button) => {
    const { town } = game;
    if (!town.takePaving(button.dataset.way as PavingWay)) return;
    // He begins at the gate end, and there is something to see.
    const [first] = town.state.story!.paving!.tiles;
    showPlace(first);
    commands.refresh();
  },
  'guide-page': (button) => {
    const good = ask.guide(game.town)?.good;
    if (good) openRow(good);
    openPage(button.dataset.page as PageName);
  },
  'show-place': (button) => showPlace(Number(button.dataset.place)),
  'close-screen': (button) => closeScreen(button.dataset.screen!),
});
