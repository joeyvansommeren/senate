// Pictures of the town's own bronze, and the places that ask for nothing else: beside Money, as a seal, and on the panel of the
// mint. The ledger
// needs them, so nothing of the ledger may stand here. The question of Petronius is in coin.ts.
import back from '../../art/coins/back.webp';
import faces from '../../art/coins/faces.webp';
import money from '../../art/coins/money.webp';
import print from '../../art/coins/print.webp';
import { COIN_PICTURES, type CoinPicture } from '../data/coin';
import { COUNCIL_MEMBERS } from '../data/council';
import { COUNCIL_NAMES } from '../data/text';
import { COIN_NAMES, COIN_WORDS } from '../data/text/coin';
import { annalDate } from '../sim/annals';
import { canStrike, coinFace, coinOf, partStruck, wantsMint } from '../sim/coin';
import { mayStrike, runOf } from '../sim/silver';
import type { Bld } from '../sim/types';
import { html } from './dom';
import { game } from './game';

/** On each sheet they stand in this order, four in a row: see art/coins. */
const ORDER: readonly CoinPicture[] = [...COIN_PICTURES, ...COUNCIL_MEMBERS];
let isReady = false;
/** The addresses are long, so the page holds each of them once. */
function prepare() {
  if (isReady) return;
  isReady = true;
  for (const [name, address] of Object.entries({ faces, money, print, back }))
    document.documentElement.style.setProperty(`--coin-${name}`, `url("${address}")`);
}
/** "face" is the bronze itself, "money" the small mark in the top bar, and "print" the seal in one ink. */
export function coinHtml(picture: CoinPicture, size: 'face' | 'large' | 'money' | 'print', label = true) {
  prepare();
  const n = ORDER.indexOf(picture);
  const name = label ? ` role="img" aria-label="${COIN_NAMES[picture].name}"` : ' aria-hidden="true"';
  return `<i class="coin ${size}" style="--x:${n % 4};--y:${Math.floor(n / 4)}"${name}></i>`;
}
/** Beside Money, from the day on which it is out. */
export function moneyMark(): string {
  const face = coinFace(game.town);
  return face ? coinHtml(face.picture, 'money') : '';
}
/** The seal under our answers. "month" leaves it away before the coin was there. */
export function sealHtml(year?: number): string {
  const face = coinFace(game.town);
  if (!face || (year !== undefined && annalDate(face.since).year > year)) return '';
  return coinHtml(face.picture, 'print');
}

// ---------- the panel of the mint ----------
export const partNow = () => COIN_WORDS.panel.part(partStruck(game.town));
/** Both sides of the coin. How far the crew is stands in the list below: see workplace.ts. */
export function mintHtml(b: Bld): string {
  const coin = coinOf(game.town);
  if (b.kind !== 'mint' || b.site || !coin?.picture) return '';
  const { panel } = COIN_WORDS;
  const names = coin.names?.map((member) => COUNCIL_NAMES[member].short).join(', ');
  return html(
    `<div class="struck">${coinHtml(coin.picture, 'face', false)}<div><small>${panel.coin}</small><b>${COIN_NAMES[coin.picture].name}</b>`,
    names && `<small>${panel.other}</small><b>${names}</b>`,
    '</div></div>',
    !wantsMint(game.town) && !mayStrike(game.town) && `<p>${panel.rests}.</p>`,
  );
}

/** The coin is out, and nobody works here any more. */
export const isMintCold = (b: Bld) =>
  b.kind === 'mint' && !b.site && !!coinFace(game.town) && !runOf(game.town);

/** On the notice that brings the news. */
export const coinButton = (key: string): string =>
  key === 'coin-short' && canStrike(game.town)
    ? `<button class="main" data-do="coin">${COUNCIL_NAMES.petronius.hear}</button>`
    : '';
