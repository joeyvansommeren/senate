// The town council: a row on the page Goals and council, the card on which one or two of them ask for a work, and the name on its stone.

import { LOAD } from '../data/goods';
import {
  COUNCIL_MEMORY,
  COUNCIL_NAMES,
  COUNCIL_WORDS,
  councilAsk,
  exactLoads,
  GOOD_NAMES,
  number,
  TIPS,
} from '../data/text';
import {
  callCouncil,
  canAnswerCouncil,
  canCall,
  councilOf,
  councilPlace,
  doCouncilWork,
  offerOf,
  refuseCouncil,
} from '../sim/council';
import type { CouncilOffer } from '../sim/councilWorks';
import { districtAt } from '../sim/districts';
import { isHidden } from '../sim/hidden';
import { isStreetVote } from '../sim/twoStreets';
import type { CouncilAsk, Good, Kind } from '../sim/types';
import { asText, html, onAction } from './dom';
import { faceSvg } from './faces';
import { commands, game } from './game';
import { svg } from './icons';
import { closeLedger } from './ledger';
import { showPlace } from './look';
import { closeButton, closeScreen, isOpen, showScreen } from './screens';
import { play } from './sound';
import { streetCard } from './twoStreets';

/** They were asked for another wish in this month, and had none. */
let noWishIn = -1;

// ---------- the row ----------
export function councilRow(): string {
  if (isHidden(game.town, 'council')) return '';
  const { town } = game;
  const council = councilOf(town);
  if (!council || council.met < 0) return '';
  const { state, asks, chosen } = council;
  const row = (does: string, text: string, now: string, isWay = true) =>
    html(
      isWay ? `<tr class="leads" data-key="${text}" ${does}>` : '<tr data-key="council">',
      `<th scope="row">${isWay ? `<button class="go">${text}</button>` : `<span>${text}</span>`}</th>`,
      `<td>${now}</td><td class="end">${isWay ? svg('next', 16) : ''}</td></tr>`,
    );
  const workRow = (ask: CouncilAsk, made: number[], done = false) => {
    const place = councilPlace(town, made);
    return place === undefined
      ? []
      : [
          row(
            `data-do="show-place" data-place="${place}"`,
            COUNCIL_WORDS.work(ask),
            done ? COUNCIL_WORDS.done : COUNCIL_WORDS.building,
          ),
        ];
  };
  const rows = () => {
    if (state === 'asked') return asks.map((ask) => row('data-do="council"', COUNCIL_WORDS.asks(ask), ''));
    if (state === 'refused') return [row('data-do="council"', COUNCIL_WORDS.refused, '')];
    const ask = asks[chosen];
    const work = ask ? workRow(ask, council.made, state === 'done') : [];
    if (!canCall(town)) return work;
    return noWishIn === town.month()
      ? [...work, row('', COUNCIL_WORDS.noWish, '', false)]
      : [...work, row('data-do="call-council"', COUNCIL_WORDS.call, '')];
  };
  const list = [...rows(), ...(council.building ?? []).flatMap(({ ask, made }) => workRow(ask, made))];
  if (!list.length) return '';
  return `<table class="council"><thead><tr><th colspan="3">${COUNCIL_WORDS.title}</th></tr></thead><tbody>${list.join('')}</tbody></table>`;
}

// ---------- the card ----------
const close = () => closeScreen('council');
function openCouncil() {
  if (!canAnswerCouncil(game.town)) return;
  showScreen({
    id: 'council',
    label: COUNCIL_WORDS.title,
    html: cardHtml,
    escape: close,
    light: true,
    stopsClock: true,
  });
}

function cardHtml(): string {
  const council = councilOf(game.town);
  if (!council) return '';
  const { asks, state } = council;
  const paired = isStreetVote(game.town, council);
  return html(
    closeButton('council'),
    paired
      ? streetCard(game.town, council)
      : html(
          `<div class="asks${asks.length > 1 ? ' two' : ''}">`,
          ...asks.map((ask, i) => askHtml(ask, i, state === 'asked' && asks.length === 1)),
          '</div>',
        ),
    // Two who ask get one "no".
    state === 'asked' && asks.length > 1 && `<footer>${noButton()}</footer>`,
  );
}

const noButton = () => `<button data-do="refuse-council">${COUNCIL_WORDS.no}</button>`;

function askHtml(ask: CouncilAsk, i: number, hasNo: boolean) {
  const { town } = game;
  const { name, who } = COUNCIL_NAMES[ask.member];
  const offer = offerOf(town, ask);
  // The name goes to the page, and the player wrote it.
  const district = districtAt(town, ask.place)?.name;
  const why = offer ? offer.why : COUNCIL_WORDS.gone;
  return html(
    `<section data-key="${ask.member}"><header>${faceSvg(ask.member, name, 72)}<div><h1>${name}</h1><small>${who}</small></div></header>`,
    `<blockquote>${memoryOf(ask)}<p>${councilAsk(ask, district && asText(district))}</p></blockquote>`,
    offer && `<p class="gives"><b>${offer.gives}</b><span>${priceOf(offer)}</span></p>`,
    why && `<p class="warn">${asText(why)}</p>`,
    `<div class="buttons"><button class="main" data-do="do-council" data-ask="${i}"${why ? ' disabled' : ''}>${offer?.isByHand ? COUNCIL_WORDS.place : COUNCIL_WORDS.yes}</button>`,
    hasNo && noButton(),
    `<button class="show" data-do="show-council" data-place="${ask.place}">${svg('pin')}${COUNCIL_WORDS.show}</button></div></section>`,
  );
}

function memoryOf({ member }: CouncilAsk) {
  const last = councilOf(game.town)?.memory[member];
  if (!last) return '';
  const { done, refused, passed } = COUNCIL_MEMORY[member];
  const says =
    last.got === 'passed' && last.other
      ? passed(COUNCIL_NAMES[last.other].short)
      : last.got === 'done'
        ? done
        : refused;
  return `<p class="dim">${says}</p>`;
}

const priceOf = ({ coins, goods, hands, isGarden }: CouncilOffer) =>
  [
    coins > 0 && TIPS.coins(coins),
    // A few pots for a garden are not worth a word.
    ...(Object.entries(goods) as [Good, number][])
      .filter(([, units]) => units >= LOAD / 2)
      .map(([good, units]) => `${exactLoads(units)} of ${GOOD_NAMES[good].toLowerCase()}`),
    hands > 0 && (isGarden ? COUNCIL_WORDS.gardeners : COUNCIL_WORDS.hands)(Number(number(hands))),
  ]
    .filter(Boolean)
    .join(', ');

// ---------- the stone ----------
/** On the panel of a work that the council asked for. */
export function councilStone(id: number): string {
  const stones = councilOf(game.town)?.stones.filter(({ ids }) => ids.includes(id)) ?? [];
  return stones
    .map(({ member }) => {
      const { stone: letters, name } = COUNCIL_NAMES[member];
      return `<p class="council-stone" role="img" aria-label="${COUNCIL_WORDS.byOrder(name)}" title="${COUNCIL_WORDS.byOrder(name)}">${letters}<small>D · D</small></p>`;
    })
    .join('');
}

onAction({
  council: () => {
    if (!isOpen('council')) openCouncil();
  },
  'call-council': () => {
    if (callCouncil(game.town)) openCouncil();
    else noWishIn = game.town.month();
    commands.refresh();
  },
  'do-council': (button) => {
    const { town } = game;
    const council = councilOf(town);
    const ask = council?.asks[Number(button.dataset.ask)];
    // The place of a great work is his own choice. The tool is in his hand, near the place that they thought of.
    if (ask && offerOf(town, ask)?.isByHand) {
      close();
      closeLedger();
      commands.setTool(ask.work as Kind);
      showPlace(ask.place);
      return;
    }
    if (!ask || doCouncilWork(town, Number(button.dataset.ask))) {
      commands.refresh();
      return;
    }
    close();
    closeLedger();
    play('place');
    showPlace(ask.place);
    commands.refresh();
  },
  'refuse-council': () => {
    refuseCouncil(game.town);
    close();
    commands.refresh();
  },
  'show-council': (button) => {
    close();
    closeLedger();
    showPlace(Number(button.dataset.place));
  },
});
