// The panel of a rich house, the gift of the year beside the sign writer, and what the other panels say about these houses.
import { SITE_TICKS } from '../data/buildings';
import {
  BEST_HOUSE,
  ELITE,
  ELITE_LEVELS,
  type EliteNeed,
  type EliteWare,
  LIKED,
  LIKED_WARES,
  WARES,
} from '../data/elite';
import { TOWN_SHARE } from '../data/patron';
import { ACTIONS, MONTH_NAMES, WORKPLACE } from '../data/text';
import { ELITE_WORDS as words } from '../data/text/elite';
import { TAX_WORDS } from '../data/text/money';
import { beautyWord } from '../sim/beauty';
import { startOf } from '../sim/calendar';
import {
  asksOf,
  eliteSite,
  elitesOf,
  enjoys,
  hasHouseNeed,
  houseGoal,
  isShut,
  liveLevel,
  monthsToFall,
} from '../sim/elite';
import { firstCause } from '../sim/eliteCause';
import { answerGift, type EliteAnswer, giftOf, giver } from '../sim/eliteGift';
import { mayMoveIn, moveIn } from '../sim/eliteMove';
import { monthlyTax } from '../sim/money';
import { has } from '../sim/stores';
import { savesOnRooms } from '../sim/taxes';
import type { Bld } from '../sim/types';
import { ask } from './ask';
import { html, onAction } from './dom';
import { commands, game } from './game';
import type { ToolName } from './groups';
import { mark, svg } from './icons';
import { isOtherAsking } from './patron';
import { homeWants } from './surroundings';
import { nameOf } from './toolNames';

/** The tool has the name of the plot, and a house that of its family. */
export const houseTitle = ({ family }: Bld) => (family === undefined ? words.levels[0] : words.title(family));

/** The one reason that matters now, as a sentence, with the tool or the place that helps. */
export function houseWants(b: Bld) {
  const { town } = game;
  const cause = firstCause(town, b, houseGoal(town, b));
  if (!cause) return undefined;
  if (cause.lens === 'beauty') {
    const { text, tool } = homeWants(town, b);
    return { ...cause, text, tool: tool as ToolName };
  }
  const tool = cause.tools?.find((one) => ask.tools(town).includes(one));
  // One button: the tool, or else the place.
  return { ...cause, text: `${cause.text}.`, tool, show: tool ? undefined : cause.show };
}

// ---------- the panel ----------
export function houseHtml(b: Bld) {
  const { town } = game;
  const title = `<h1>${houseTitle(b)}</h1>`;
  if (b.site)
    return html(
      title,
      `<p class="state">${WORKPLACE.building}</p>`,
      `<div class="progress"><i style="transform:scaleX(${(1 - b.site / SITE_TICKS[4]).toFixed(3)})"></i></div>`,
    );
  const level = liveLevel(b);
  const { people, notFree } = ELITE_LEVELS[level];
  const goal = houseGoal(town, b);
  const count = countLine(b, goal);
  return html(
    title,
    level > 0 &&
      `<p class="dim">${words.people(words.levels[level], people)} ${words.tax(Math.round(monthlyTax(town, b)))}</p>`,
    ...LIKED_WARES.map(
      (good) => enjoys(b, good) && `<p class="dim">${words.likes[good](LIKED[good].coins)}</p>`,
    ),
    isShut(b) && `<p class="dim">${shutLine(b)}</p>`,
    giver(town) === b && `<p>${words.gift.waits}</p>`,
    wishHtml(b),
    count && `<p>${count}</p>`,
    goal.level > level || goal.falls ? needList(b, goal) : '',
    level > 0 && `<p class="dim">${words.notFree(notFree, people)}</p>`,
  );
}
function shutLine({ family, house }: Bld) {
  if (family === undefined) return words.empty;
  const month = (startOf(game.town).month - 1 + house!.shut!) % 12;
  return words.shut(family, MONTH_NAMES[month]);
}
function wishHtml(b: Bld) {
  const want = houseWants(b);
  if (!want) return '';
  const { text, tool, show, lens, page } = want;
  return html(
    `<p class="cause">${text}</p>`,
    tool &&
      `<button class="main" data-do="take" data-tool="${tool}">${svg(tool)}${ACTIONS.take(nameOf(tool))}</button>`,
    page &&
      `<button class="main" data-do="page" data-page="${page}">${svg('ledger')}${TAX_WORDS.open}</button>`,
    show !== undefined &&
      `<button class="main" data-do="show-building" data-id="${show}">${svg('pin')}${ACTIONS.show}</button>`,
    lens &&
      `<button${tool ? '' : ' class="main"'} data-do="lens" data-lens="${lens}">${svg('pin')}${ACTIONS.show}</button>`,
  );
}
/** How long until something changes, if nobody does anything. */
function countLine(b: Bld, { level, missing, falls }: ReturnType<typeof houseGoal>) {
  const { town } = game;
  const { good } = b.house!;
  if (town.state.walkers.some((w) => w.job === 'mover' && w.bld === b.id)) return words.comes;
  if (isShut(b)) return words.returns(ELITE.back - good);
  if (!liveLevel(b)) return missing.length ? '' : words.plot;
  if (falls) return words.falls(monthsToFall(town, b), level === 1);
  if (b.change) return words.rises;
  if (level === BEST_HOUSE && !missing.length) return words.content;
  if (!missing.length && savesOnRooms(town, b)) return TAX_WORDS.homeRooms;
  // What is missing stands above this line already.
  return missing.length ? '' : words.grows(ELITE.up - good);
}

/** What stands on a line of the list. */
function needWords(need: EliteNeed, level: number) {
  const { food, kinds, pack } = ELITE_LEVELS[level];
  if (need === 'food') return words.food(food);
  if (need === 'kinds') return words.kinds(kinds);
  const units = pack[need as EliteWare];
  return units ? words.pack(units, need as EliteWare) : words.needs[need as keyof typeof words.needs];
}
function needList(b: Bld, { level, falls, missing }: ReturnType<typeof houseGoal>) {
  const { town } = game;
  const now = liveLevel(b);
  const before = asksOf(level - 1);
  const isOld = (need: EliteNeed) => before.includes(need) && !['food', 'kinds', ...WARES].includes(need);
  const needs = [...missing.filter((need) => need === 'tax'), ...asksOf(level)].map((need) => ({
    need,
    isDone: hasHouseNeed(town, b, need, level),
  }));
  // What the place has given since the level before is one row, or the list would not end.
  const isKnown = level > 1 && needs.every(({ need, isDone }) => isDone || !isOld(need));
  const rows = needs
    .filter(({ need }) => !isKnown || !isOld(need))
    .map(({ need, isDone }) => {
      const units = ELITE_LEVELS[level].pack[need as EliteWare];
      const there = Math.floor(has(b, need as EliteWare));
      const count = units && !isDone && now && level > now ? `<small>${there} of ${units}</small>` : '';
      const state = isDone ? 'done' : 'lost';
      const period = need === 'pottery' ? `<li class="also">${words.packs}</li>` : '';
      return `${period}<li class="${state}">${mark(state)}<span>${needWords(need, level)}</span>${count}</li>`;
    });
  const first =
    isKnown && `<li class="done">${mark('done')}<span>${words.allOf(words.levels[level - 1])}</span></li>`;
  const head = !now ? words.toCome : (falls ? words.toStay : words.toBecome)(words.levels[level]);
  return `<section><h2>${head}</h2><ul class="marks">${html(first, ...rows)}</ul></section>`;
}
/** One line for the note beside the pointer. */
export const houseNote = (b: Bld) => `${houseTitle(b)}. ${houseWants(b)?.text ?? words.content}`;

// ---------- before it is built ----------
/** The words at the pointer, and the homes whose people would come to the door. */
export function plotNotes(x: number, y: number) {
  const { beauty, homes, people, isBusy, smoke } = eliteSite(game.town, x, y);
  return {
    homes,
    notes: [
      words.tool,
      words.site.place(beautyWord(beauty), people),
      ...(isBusy ? [words.site.quiet] : []),
      ...(smoke ? [words.site.air(smoke)] : []),
    ],
  };
}

// ---------- all houses together ----------
/** What the houses miss, and how many of them miss it. */
export function housesWant(): Map<EliteNeed, Bld[]> {
  const { town } = game;
  const wants = new Map<EliteNeed, Bld[]>();
  for (const b of elitesOf(town)) {
    const need = b.site ? undefined : firstCause(town, b, houseGoal(town, b))?.need;
    if (need) wants.set(need, [...(wants.get(need) ?? []), b]);
  }
  return wants;
}

// ---------- the gift of the year ----------
export function eliteGiftPanel(): { title: string; says: string; buttons: string } | undefined {
  const { town } = game;
  const b = giver(town);
  if (!b || isOtherAsking(town)) return;
  const { supper, coins, walk } = giftOf(town, b);
  const title = words.gift.title(b.family!);
  const short = Math.ceil(TOWN_SHARE - town.state.money);
  const button = (gift: EliteAnswer, name: string, says: string, off = false) =>
    `<button class="choice" data-do="take-gift" data-gift="${gift}"${off ? ' disabled' : ''}><span>${name}</span><small>${says}</small></button>`;
  return {
    title,
    says: `<section class="writer" data-key="elite-gift"><h2>${title}</h2><p>${words.gift.once}</p></section>`,
    buttons: html(
      button('supper', words.gift.supper, words.gift.supperSays(supper)),
      button('coins', words.gift.coins(coins), words.gift.coinsSays(Math.floor(town.state.money))),
      walk &&
        button(
          'walk',
          words.gift.walk,
          short > 0 ? words.gift.short(short) : words.gift.walkSays(walk.homes, walk.place.kind),
          short > 0,
        ),
    ),
  };
}

// ---------- the house of an old patron ----------
export const moveButton = (b: Bld) =>
  mayMoveIn(game.town, b) &&
  `<p>${words.moveSays}</p><button data-do="move-in" data-id="${b.id}">${svg('elite')}${words.move}</button>`;

onAction({
  'take-gift': ({ dataset }) => {
    answerGift(game.town, dataset.gift as EliteAnswer);
    commands.refresh();
  },
  'move-in': ({ dataset }) => {
    const b = game.town.bld(Number(dataset.id));
    if (b) moveIn(game.town, b);
    commands.refresh();
  },
});
