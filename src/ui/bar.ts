// The top bar: the date, the speed, and the four numbers that matter all the time.
import { box as boxLog } from '../blackbox/box';
import { BAR, coins, dateName, MONTH_NAMES, months, number, type PageName, SHOW_BAR } from '../data/text';
import { SAGA_WORDS } from '../data/text/sagas';
import { ITALY } from '../data/text/screen';
import { DAY } from '../data/theatre';
import { type Season, today } from '../sim/calendar';
import { countPeople } from '../sim/homes';
import { monthlyBalance } from '../sim/money';
import { waitsForStory } from '../sim/saga';
import { showPhase } from '../sim/shows';
import { theatreOf } from '../sim/theatre';
import { moneyMark } from './coinPictures';
import { LITTLE_FOOD } from './conclusions';
import { $, html, onAction, paint } from './dom';
import { commands, game, lookAgain } from './game';
import { svg } from './icons';
import { showInfo } from './info';
import { isLedgerOpen, pageFor } from './ledger';
import { foodNow, handsFree, handsShort } from './numbers';
import { painted } from './paint';

const SPEEDS = [0, 1, 2, 4];
/** Free play has quiet years. In the episodes something happens each month, and nobody could read it. */
const FREE_SPEEDS = [...SPEEDS, 10];
const speedsNow = () => (game.town.state.freePlay ? FREE_SPEEDS : SPEEDS);

export function refreshBar() {
  const { town } = game;
  const { month, shown, season, part } = today(town);
  const people = countPeople(town);
  const short = handsShort(town);
  const money = Math.floor(town.state.money);
  const food = foodNow(town);
  paint(
    $('bar'),
    html(
      `<div class="date">${yearRing(month - 1 + part, season)}<span><strong>${dateName(MONTH_NAMES[month - 1], shown)}</strong>${waitLine() || showLine()}</span></div>`,
      `<div class="speeds" role="group" aria-label="${BAR.speed}">${speedsNow().map(speedButton).join('')}</div>`,
      '<div class="stats">',
      stat(
        'coin',
        'money',
        BAR.money,
        coins(money),
        money < 0,
        BAR.perMonth(monthlyBalance(town)),
        moneyMark(),
      ),
      stat('person', 'people', BAR.people, number(people)),
      stat('hand', 'people', BAR.hands, short ? BAR.handsShort(short) : number(handsFree(town)), short > 0),
      stat(
        'bowl',
        'food',
        BAR.food,
        food === undefined ? BAR.noFood : months(food),
        food !== undefined && food <= LITTLE_FOOD,
      ),
      '</div><div class="more">',
      `<button class="flat" data-do="ledger" aria-pressed="${isLedgerOpen()}" aria-keyshortcuts="l" title="${BAR.ledger} (L)">${svg('ledger')}${BAR.ledger}</button>`,
      `<button class="flat" data-do="italy" aria-keyshortcuts="j" title="${ITALY.title} (J)">${ITALY.title}</button>`,
      `<button class="flat icon" data-do="settings" aria-label="${BAR.settings}" title="${BAR.settings} (,)">${svg('settings')}</button>`,
      '</div>',
    ),
  );
}

/** Beside a clock that stands until the next episode of a saga begins. */
const waitLine = () =>
  waitsForStory(game.town)
    ? `<button class="link today" data-do="next-episode">${SAGA_WORDS.beside}</button>`
    : '';
/** While the players are in town. No window and no change of speed: a click goes there, for who wants to see it. */
function showLine() {
  const { town } = game;
  const b = theatreOf(town);
  const phase = b && showPhase(town, b);
  if (!b || (phase !== 'rehearsing' && phase !== 'playing')) return '';
  const { called, last } = b.theatre!;
  const isToday = phase === 'playing';
  const show = isToday ? last?.show : called?.show;
  if (!show) return '';
  const what = SHOW_BAR.names[show];
  const days = Math.ceil((called ? called.tick - town.state.tick : 0) / DAY);
  return `<button class="link today" data-do="show-building" data-id="${b.id}">${isToday ? SHOW_BAR.today(what) : SHOW_BAR.soon(what, days)}</button>`;
}

/** A number, and the door to the page about it. It is no button as long as that page has nothing to say. */
function stat(
  picture: string,
  about: PageName,
  name: string,
  value: string,
  warn = false,
  title = '',
  mark = '',
) {
  const page = pageFor(about);
  const inside = `${mark || painted(picture)}<small>${name}</small><b${warn ? ' class="warn"' : ''}>${value}</b>`;
  const extra = title && ` title="${title}"`;
  return page
    ? `<button class="stat" data-do="page" data-page="${page}"${extra}>${inside}</button>`
    : `<div class="stat"${extra}>${inside}</div>`;
}

function speedButton(speed: number) {
  const face = speed ? `${speed}×` : svg('pause', 18);
  const label = speed ? '' : ` aria-label="${BAR.pause}" title="${BAR.pause}"`;
  return `<button class="flat" data-do="speed" data-speed="${speed}" aria-pressed="${game.speed === speed}"${label}>${face}</button>`;
}

// ---------- the year ring ----------
const SEASONS: { season: Season; from: number }[] = [
  { season: 'winter', from: 11 },
  { season: 'spring', from: 2 },
  { season: 'summer', from: 5 },
  { season: 'autumn', from: 8 },
];
const RING = 13;
/** 1 January is at the top, and the year goes round like a clock. */
function onRing(month: number, radius = RING) {
  const angle = (month / 12) * Math.PI * 2;
  return `${(18 + Math.sin(angle) * radius).toFixed(2)} ${(18 - Math.cos(angle) * radius).toFixed(2)}`;
}
function yearRing(now: number, season: Season) {
  /** Part of a month that stays open between two seasons. */
  const gap = 0.22;
  const arcs = SEASONS.map(
    ({ season: name, from }) =>
      `<path class="${name}${name === season ? ' now' : ''}" d="M${onRing(from + gap)}A${RING} ${RING} 0 0 1 ${onRing(from + 3 - gap)}"/>`,
  );
  const [x, y] = onRing(now).split(' ');
  return `<svg class="ring" viewBox="0 0 36 36" width="36" height="36" role="img" aria-label="${season}"><title>${season}</title>${arcs.join('')}<circle cx="${x}" cy="${y}" r="4"/></svg>`;
}

// ---------- speed, turning and undo ----------
/** The speed to which the space bar goes back after a pause. */
let speedBefore = 1;
/** A speed that this town does not have becomes the usual one. */
export function setSpeed(speed: number) {
  game.speed = speedsNow().includes(speed) ? speed : 1;
  boxLog.note('speed', String(game.speed));
  if (game.speed && boxLog.stopped) boxLog.stopped = false;
  if (game.speed) speedBefore = game.speed;
  refreshBar();
}
export const togglePause = () => setSpeed(game.speed ? 0 : speedBefore);
export function turnMap(quarter: number) {
  game.view.rotate(game.town, quarter);
  lookAgain();
}
export function undo() {
  if (!game.town.canUndo) return;
  // After an order the panel stays open, so that you see it change.
  if (game.town.undo()) game.view.chosen = {};
  showInfo();
  lookAgain();
  commands.refresh();
}

onAction({
  speed: (button) => setSpeed(Number(button.dataset.speed)),
  left: () => turnMap(-1),
  right: () => turnMap(1),
  undo,
});
