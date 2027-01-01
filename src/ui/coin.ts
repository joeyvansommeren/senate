// The town's own bronze in the panels: the question of Petronius, the pictures to choose from, and the row on the page of
// the town. The rules are in src/sim/coin.ts.
import { COIN, type CoinPicture } from '../data/coin';
import { KNOT } from '../data/scenarios/knot';
import { COUNCIL_NAMES } from '../data/text';
import { COIN_NAMES, COIN_REASONS, COIN_WORDS } from '../data/text/coin';
import { taxMissed } from '../sim/bronze';
import { canStrike, coinOf, coinQuestion, halveCoins, strikeCoin, wantsMint } from '../sim/coin';
import { coinHtml, partNow } from './coinPictures';
import { html, onAction } from './dom';
import { faceSvg } from './faces';
import { commands, game } from './game';
import { svg } from './icons';
import { closeLedger } from './ledger';
import { closeButton, closeScreen, isOpen, showScreen } from './screens';
import { play } from './sound';

const words = COIN_WORDS.question;

// ---------- the question ----------
let isChoosing = false;
let chosen: CoinPicture | undefined;
const close = () => closeScreen('coin');
function openCoin() {
  if (!canStrike(game.town)) return;
  isChoosing = false;
  chosen = undefined;
  showScreen({
    id: 'coin',
    label: words.title,
    html: coinScreen,
    escape: close,
    light: true,
    stopsClock: true,
  });
}
/** Petronius asks. Empty when he has nothing to ask. */
export function coinScreen(): string {
  const question = coinQuestion(game.town);
  if (!question) return '';
  const { name } = COUNCIL_NAMES.petronius;
  const title = question.isShort ? words.title : words.later;
  return html(
    closeButton('coin'),
    `<header>${faceSvg('petronius', name, 72)}<div><h1>${title}</h1><small>${name}</small></div></header>`,
    isChoosing ? choiceHtml(question) : answersHtml(question),
  );
}
type Question = NonNullable<ReturnType<typeof coinQuestion>>;

function answersHtml({ isShort, left, canHalve, cost, hands, months }: Question) {
  const later = game.town.state.freePlay?.scenario?.id === KNOT.id ? KNOT.atMint : words.laterSays;
  const answer = (does: string, text: string, says = '') =>
    `<button data-do="${does}"><span>${text}</span>${says && `<small>${says}</small>`}</button>`;
  return html(
    `<blockquote><p>${isShort ? words.says : later}</p></blockquote>`,
    isShort &&
      `<p class="dim">${words.now(Math.round((1 - COIN.taxes) * 100), taxMissed(game.town)!)} ${words.ends(left)}</p>`,
    '<div class="answers">',
    answer('choose-coin', words.strike, words.strikeSays(cost, hands, months)),
    canHalve && answer('halve-coins', words.halve, words.halveSays),
    answer('wait-coin', words.wait),
    '</div>',
  );
}

function choiceHtml({ pictures, cost, short }: Question) {
  const now = chosen && pictures.includes(chosen) ? chosen : pictures[0];
  const buttons = pictures.map(
    (one) =>
      `<button data-do="coin-face" data-face="${one}" aria-pressed="${one === now}">${coinHtml(one, 'face', false)}<span>${COIN_NAMES[one].name}</span></button>`,
  );
  return html(
    `<h2>${words.choose}</h2>`,
    `<div class="choice"><div class="faces">${buttons.join('')}</div>`,
    `<figure>${coinHtml(now, 'large', false)}<figcaption><b>${COIN_NAMES[now].name}</b><q>${COIN_REASONS[now]}</q></figcaption></figure></div>`,
    short > 0 && `<p class="warn">${words.poor(short)}</p>`,
    `<footer><button class="main" data-do="strike-coin" data-face="${now}"${short > 0 ? ' disabled' : ''}>${words.place(cost)}</button>`,
    `<button data-do="back-coin">${words.back}</button></footer>`,
  );
}
// ---------- the page of the town ----------
export function coinRow(): string {
  const { town } = game;
  const coin = coinOf(town);
  if (!coin) return '';
  const { title } = COIN_WORDS.row;
  const way = (does: string, text: string, now = '') =>
    `<tr class="leads" data-key="coin" ${does}><th scope="row"><button class="go">${text}</button></th><td>${now}</td><td class="end">${svg('next', 16)}</td></tr>`;
  const mint = town.state.blds.find((b) => b.kind === 'mint');
  const row = canStrike(town)
    ? way('data-do="coin"', coin.state === 'short' ? words.title : words.later)
    : wantsMint(town)
      ? mint
        ? way(`data-do="show-building" data-id="${mint.id}"`, COIN_WORDS.panel.strikes, partNow())
        : way('data-do="take" data-tool="mint"', COIN_WORDS.place(coin.picture!))
      : `<tr data-key="coin"><th scope="row" colspan="3" class="out">${coinHtml(coin.picture!, 'money', false)}<span>${COIN_WORDS.row.out(coin.picture!)}</span></th></tr>`;
  return `<table class="own-coin"><thead><tr><th colspan="3">${title}</th></tr></thead><tbody>${row}</tbody></table>`;
}

onAction({
  coin: () => {
    if (!isOpen('coin')) openCoin();
  },
  'choose-coin': () => {
    isChoosing = true;
    commands.refresh();
  },
  'back-coin': () => {
    isChoosing = false;
    commands.refresh();
  },
  'coin-face': (button) => {
    chosen = button.dataset.face as CoinPicture;
    commands.refresh();
  },
  'wait-coin': close,
  'halve-coins': () => {
    if (!halveCoins(game.town)) return;
    close();
    play('place');
    commands.refresh();
  },
  // The picture is chosen now, and the mint is in his hand. Until it begins to work he can choose again.
  'strike-coin': (button) => {
    if (strikeCoin(game.town, button.dataset.face as CoinPicture)) return;
    close();
    closeLedger();
    commands.setTool('mint');
    commands.refresh();
  },
});
