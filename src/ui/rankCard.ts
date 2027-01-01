// The card of a new rank: the end card of an episode, for a town that goes on. The town remembers which rank the player has
// seen, and as long as it is higher, a card is owed. The town of the last card stands in a save of its own: that is only the
// picture "before" on the next one.
import { box as boxLog } from '../blackbox/box';
import { RANKS } from '../data/rank';
import { NO_RANK, RANK_CARDS, RANK_PAGE, type RankWords, RULED_BY, RULED_BY_ANOTHER } from '../data/text';
import { rankOf, sawRank } from '../sim/rank';
import { Town } from '../sim/town';
import { asText, html } from './dom';
import { helpButton } from './handbook/topics';
import { mark } from './icons';
import { rankStoneSvg } from './rankStone';
import { isOfGame, isSameGame, rankSaveOf, readSave, writeSave } from './saves';
import { closeScreen, showScreen } from './screens';
import { dateOf } from './title';

export const wordsOfRank = (rank: number): RankWords => (rank ? RANK_CARDS[RANKS[rank - 1].id] : NO_RANK);

/** The town as it is now becomes the picture "before" of the next card. */
export function rememberRank(town: Town) {
  // A scenario has goals of its own, and no rank. So has a saga, until its town goes free.
  if (!town.state.freePlay || town.state.freePlay.scenario || town.state.freePlay.saga) return;
  boxLog.change(() => sawRank(town));
  writeSave(rankSaveOf(town), town, []);
}
/** A saved town opens. One from before the save remembered what the player saw asks the picture. If there is none either,
 * the town has its rank already, and there is nothing to celebrate. */
export function openRank(town: Town) {
  if (town.state.freePlay?.scenario || town.state.freePlay?.saga) return;
  if (town.state.freePlay?.rankSeen === undefined) {
    const last = readSave(rankSaveOf(town));
    if (last && isOfGame(last, town)) boxLog.change(() => sawRank(town, rankOf(last)));
    else rememberRank(town);
  }
}
const seenRank = (town: Town) => town.state.freePlay?.rankSeen ?? rankOf(town);
/** In a saga the card waits until the story is over. */
export const isCardOwed = (town: Town) => !town.state.freePlay?.saga && rankOf(town) > seenRank(town);
/** The town at its last rank, or the land on its first day. */
export function townAtLastRank(town: Town): Town {
  const last = readSave(rankSaveOf(town));
  return last && isSameGame(last, town) ? last : new Town(town.map, 'freePlay');
}
/** The card of the next rank that the player has not seen is on the screen. A town that rose twice shows two cards, and both
 * compare it with the same town of before. */
export function sawCard(town: Town) {
  const next = seenRank(town) + 1;
  if (next < rankOf(town)) sawRank(town, next);
  else rememberRank(town);
}

// ---------- the card ----------
interface Card {
  town: Town;
  rank: number;
  before: { src: string; date: string };
  after: { src: string; date: string };
}
let card: Card | undefined;
export function showRank(town: Town, before: Town, photos: { before: string | null; after: string }) {
  card = {
    town,
    rank: seenRank(town) + 1,
    before: { src: photos.before ?? '', date: dateOf(before) },
    after: { src: photos.after, date: dateOf(town) },
  };
  const { roman, plain } = wordsOfRank(card.rank);
  showScreen({
    id: 'end',
    label: `${roman}, ${plain}`,
    html: cardHtml,
    escape: () => closeScreen('end'),
    stopsClock: true,
    hidesPanels: true,
  });
}

function cardHtml() {
  if (!card) return '';
  const { town, rank, before, after } = card;
  const def = RANKS[rank - 1];
  const { roman, plain, say, thanks } = RANK_CARDS[def.id];
  const next = RANKS[rank];
  const photo = ({ src, date }: Card['before']) =>
    `<figure><img src="${src}" alt=""><figcaption>${date}</figcaption></figure>`;
  const ranks = RANKS.map(({ id }, i) => {
    const state = i < rank ? 'done' : 'open';
    return `<li class="${state}">${mark(state)}<span>${RANK_CARDS[id].roman}</span></li>`;
  });
  return html(
    `<aside>${rankStoneSvg(rank)}<ul class="marks">${ranks.join('')}</ul>`,
    `<blockquote>${thanks.line}<small>${thanks.who}</small></blockquote></aside>`,
    `<div class="report"><header>${helpButton(`rank-${def.id}`)}<h1>${roman} <small>${plain}</small></h1>`,
    `<p>${asText(say(RULED_BY[town.map.key] ?? RULED_BY_ANOTHER, town.state.freePlay?.names?.town))}</p></header>`,
    `<div class="photos">${before.src && photo(before)}${photo(after)}</div>`,
    `<footer><p>${next ? `<b>${RANK_PAGE.next(RANK_CARDS[next.id])}.</b> ${RANK_PAGE.asks(next)}` : RANK_PAGE.top}</p>`,
    `<button class="main" data-do="stay">${RANK_PAGE.stay}</button></footer></div>`,
  );
}
