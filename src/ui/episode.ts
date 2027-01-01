// What an episode begins and ends with: the cards, the plate, and the closed kiln.
import { box as boxLog } from '../blackbox/box';
import { DEEDS } from '../data/deeds';
import { episodeAfter } from '../data/episodes';
import {
  backTo,
  CARD_BUTTONS,
  coins,
  DEBT_END,
  END,
  FREE_TITLE,
  GUIDE_WORDS,
  MONTH_NAMES,
  NOT_SAVED,
  PLAY_HERE,
  SCENARIO_END,
  TITLE,
  WALL,
} from '../data/text';
import { SAGA_WORDS } from '../data/text/sagas';
import { today } from '../sim/calendar';
import { mapWords } from '../sim/freePlay';
import { scarSays } from '../sim/saga';
import { isTooLate, monthsToCount } from '../sim/stillTime';
import type { EpisodeReport } from '../sim/story';
import { ask, episodeWords } from './ask';
import { asText, html, onAction } from './dom';
import { commands, game } from './game';
import { mark } from './icons';
import { plateSvg } from './plate';
import { episodeAhead, freeButton } from './sagas';
import { isGone, isOvertaken, ownsSave, readBest, writeBest, writePlate } from './saves';
import { lightScenarioLamps, nameOfScenario } from './scenarios';
import { closeScreen, isOpen, showScreen } from './screens';
import { dateOf } from './title';
import type { Way } from './waysBack';

// ---------- the opening cards ----------
/** Opens the cards when the story has one, and closes them when all are read. */
export function refreshCards() {
  const { story, freePlay } = game.town.state;
  const book = story ?? freePlay;
  if (!book) return;
  const card = ask.openingCard(game.town);
  // A card without words has nothing to wait for.
  if (!card) {
    if (book.card >= 0) boxLog.change(() => game.town.nextCard());
    closeScreen('cards');
  } else if (!isOpen('cards')) {
    const label = cardWords().name;
    showScreen({ id: 'cards', label, html: cardHtml, escape: next, hidesPanels: true });
  }
}
/** What stands above the cards: the episode or the place, and when it begins. */
function cardWords() {
  const { town } = game;
  const { story } = town.state;
  return story
    ? episodeWords(story.episode)
    : { name: nameOfScenario(town) ?? mapWords(town).name, when: dateOf(town) };
}
function cardHtml() {
  const card = ask.openingCard(game.town);
  if (!card) return '';
  const { name, when } = cardWords();
  const dots = Array.from(
    { length: card.of },
    (_, i) => `<i${i + 1 === card.number ? ' class="now"' : ''}></i>`,
  );
  return html(
    `<header><h1>${asText(name)}</h1><small>${when}</small></header>`,
    `<p data-key="${card.number}">${asText(card.text)}</p>`,
    `<footer><span class="dots" role="img" aria-label="${card.number} / ${card.of}">${card.of > 1 ? dots.join('') : ''}</span>`,
    `<button class="main" data-do="next-card">${card.number === card.of ? CARD_BUTTONS.begin : CARD_BUTTONS.next}</button></footer>`,
  );
}
function next() {
  boxLog.change(() => game.town.nextCard());
  refreshCards();
  if (!ask.openingCard(game.town)) commands.goToStart();
  commands.refresh();
}

// ---------- the end ----------
let photos: { before: string | null; after: string } = { before: null, after: '' };
let ended: EpisodeReport | null = null;
/** The best numbers before this town. */
let best: Record<string, number> = {};

/** The small goals stay open after "Keep building", so a lamp may come later than the report. */
export function lightLamps() {
  lightScenarioLamps();
  const report = ask.report(game.town);
  if (!report) return;
  writePlate(
    report.episode,
    report.lamps.map((lamp) => lamp.lit),
  );
}

export function showEnd(taken: typeof photos) {
  const report = ask.report(game.town);
  if (!report) return;
  ended = report;
  photos = taken;
  best = readBest(report.episode);
  writeBest(report.episode, report.numbers);
  lightLamps();
  showScreen({ id: 'end', label: report.title, html: endHtml, stopsClock: true, hidesPanels: true });
}

function endHtml() {
  if (!ended) return '';
  const { episode, title, say, you, thanks, lamps, deeds, numbers } = ended;
  const { before, after } = photos;
  const photo = (src: string, date: string) =>
    `<figure><img src="${src}" alt=""><figcaption>${date}</figcaption></figure>`;
  const hasBest = Object.keys(best).length > 0;
  const row = ({ id, name, value }: (typeof numbers)[number]) =>
    `<tr><th scope="row">${name}</th><td>${coins(value)}</td>${hasBest ? `<td class="none">${best[id] === undefined ? '–' : coins(best[id])}</td>` : ''}</tr>`;
  const state = (lit: boolean) => (lit ? 'done' : 'open');
  return html(
    '<aside>',
    plateSvg(
      lamps.map((lamp) => lamp.lit),
      208,
    ),
    `<ul class="marks">${lamps.map(({ text, lit }) => `<li class="${state(lit)}">${mark(state(lit))}<span>${text}</span></li>`).join('')}</ul>`,
    `<blockquote>${thanks.line}<small>${thanks.who}</small></blockquote></aside>`,
    `<div class="report"><header><h1>${title}</h1><p>${say} ${you}</p></header>`,
    `<div class="photos">${before ? photo(before, episodeWords(episode).when) : ''}${photo(after, dateOf(game.town))}</div>`,
    `<div class="columns"><table>${hasBest ? `<thead><tr><th></th><th scope="col">${END.now}</th><th scope="col">${END.best}</th></tr></thead>` : ''}<tbody>`,
    ...numbers.map(row),
    '</tbody></table>',
    `<section><h2>${WALL.deeds} <small>${GUIDE_WORDS.countOf(deeds.length, DEEDS.length)}</small></h2>`,
    deeds.length > 0 && `<p>${asText(deeds.map(ask.deedName).join('. '))}.</p>`,
    '</section></div>',
    episode === 1 &&
      `<p class="settlement">${game.town.state.story?.debt ? DEBT_END.open : DEBT_END.paid}</p>`,
    `<footer><p>${ended.next}</p><button data-do="stay">${END.stay}</button>`,
    episodeAfter(episode)
      ? `<button class="main" data-do="next-episode">${END.goOn}</button>`
      : `<button class="main" data-do="to-title">${END.toTitle}</button>`,
    '</footer></div>',
  );
}

// ---------- the kiln is closed ----------
/** Each of them was read, and is what its button says: see waysBack.ts. */
let january: Way | null = null;
let start: Way | null = null;

export function showRuin(back: Way | null, first: Way | null) {
  january = back;
  start = first;
  showScreen({
    id: 'ruin',
    label: ask.ruin(game.town)?.title ?? '',
    html: ruinHtml,
    escape: leaveLoss,
    stopsClock: true,
  });
}
/** The way out. This is the only page that closes the game and has no "Keep building", so nobody may be stuck on it: as soon as this
 * window cannot save the town, whatever the reason, there is nothing to lose here and the title is open. */
const mayLeave = () => !ownsSave(game.town);
const leaveLoss = () => mayLeave() && commands.toTitle();
const leaveButton = (isOnly = false) =>
  mayLeave() && `<button${isOnly ? ' class="main"' : ''} data-do="leave-loss">${END.toTitle}</button>`;
/** Every main goal with its number. A cross stands only at what fell short, so that the reason is plain. */
const lostGoalsHtml = () =>
  nameOfScenario(game.town) &&
  `<ul class="marks">${ask
    .goals(game.town)
    .filter(({ main }) => main)
    .map(({ text, now, of, atMost }) => {
      const state = (atMost ? now <= of : now >= of) ? 'done' : 'lost';
      const count = atMost ? GUIDE_WORDS.most(now, of) : GUIDE_WORDS.countOf(now, of);
      return `<li class="${state}">${mark(state)}<span>${asText(text)}</span><small>${count}</small></li>`;
    })
    .join('')}</ul>`;
function ruinHtml() {
  const words = ask.ruin(game.town);
  if (!words) return '';
  if (isGone(game.town))
    return html(
      `<h1>${asText(words.title)}</h1><p class="warn">${NOT_SAVED.removed}</p>`,
      `<div class="buttons">${leaveButton(true) || ''}</div>`,
    );
  // Another window went on with this town. Nothing leads back from here, and this page covers the notice that says so.
  if (isOvertaken(game.town))
    return html(
      `<h1>${asText(words.title)}</h1><p class="warn">${NOT_SAVED.older}</p>`,
      `<div class="buttons"><button class="main" data-do="play-here">${PLAY_HERE}</button>${leaveButton() || ''}</div>`,
    );
  const date = january && today(january.town);
  // The red button is the way from which he can still win.
  const isLate = !!january && !!start && isTooLate(january.town);
  const againButton =
    start &&
    `<button${january && !isLate ? '' : ' class="main"'} data-do="restart-episode">${SAGA_WORDS.again(asText(start.name))}</button>`;
  const ahead = episodeAhead(game.town);
  const scar = scarSays(game.town);
  return html(
    `<h1>${asText(words.title)}</h1><p>${asText(words.say)}</p>`,
    lostGoalsHtml(),
    scar && ahead && `<p>${asText(scar)}</p>`,
    '<div class="buttons">',
    isLate && againButton,
    january &&
      `<button${isLate ? '' : ' class="main"'} data-do="to-january">${date?.month === 1 ? words.button : backTo(MONTH_NAMES[(date?.month ?? 1) - 1])}${isLate ? `<small>${SAGA_WORDS.leaves(Math.floor(monthsToCount(january.town)))}</small>` : ''}</button>`,
    ahead && `<button data-do="next-episode">${END.next(asText(ahead.name))}</button>`,
    freeButton(game.town),
    start
      ? !isLate && againButton
      : `<button${january ? '' : ' class="main"'} data-do="fresh-after-ruin">${game.town.state.freePlay?.saga ? SAGA_WORDS.fromStart : nameOfScenario(game.town) ? SCENARIO_END.restart : game.town.state.freePlay ? FREE_TITLE.fresh : TITLE.fresh}</button>`,
    leaveButton(),
    '</div>',
  );
}

onAction({
  'next-card': next,
  stay: () => closeScreen('end'),
  'leave-loss': leaveLoss,
});
