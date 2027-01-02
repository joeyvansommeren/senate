// The taxes on the page "Money": a rate for each kind of home, what a heavy one brings and from when it is felt, and what the homes
// could pay if they had what they miss.

import { RATES, TAX_CLASSES, TAXES } from '../data/taxes';
import { ACTIONS } from '../data/text';
import { TAX_CLASS_NAMES, TAX_WORDS as words } from '../data/text/money';
import { monthlyTax } from '../sim/money';
import {
  clerksNeeded,
  hasBooks,
  heavyDates,
  homesOfClass,
  peopleOfClass,
  possibleTax,
  ratesNow,
  setRate,
  showsTaxes,
  taxesOf,
  usualTax,
} from '../sim/taxes';
import type { Rate, TaxClass } from '../sim/types';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { svg } from './icons';
import { closeLedger } from './ledger';
import { monthIn } from './loan';
import { hasTool, nameOf } from './tools';
import { goToTrouble } from './troubles';

/** What this rate does now, or what a heavy one would do. */
function linesOf(of: TaxClass): string {
  const { town } = game;
  const taxes = taxesOf(town)!;
  const strain = taxes.strain[of];
  const { rooms, leave } = heavyDates(town, of);
  const [roomsIn, leaveIn] = [monthIn(rooms), leave === undefined ? undefined : monthIn(leave)];
  const dim = (text: string) => `<p class="dim">${text}</p>`;
  const alarm = (text: string) => `<p class="warn">${text}</p>`;
  const past = strain < 0 ? words.spare : strain > 0 ? words.remember : '';
  if (taxes.rate[of] === 'heavy') {
    if (ratesNow(town)![of] !== 'heavy') return alarm(words.lost);
    if (strain > TAXES.leave && leave !== undefined) return alarm(words.leaving(of));
    if (strain >= TAXES.noBetter) return alarm(words.better(of, leaveIn));
    if (strain >= TAXES.noRooms) return alarm(words.rooms(of, leaveIn));
    return dim(words.still(of, roomsIn, leaveIn));
  }
  if (!hasBooks(town, [of])) return past && dim(past);
  const more = Math.round(
    usualTax(town, homesOfClass(town, of)) * (TAXES.part.heavy - TAXES.part[taxes.rate[of]]),
  );
  return html(past && dim(past), dim(words.before(of, more, roomsIn, leaveIn)));
}

function classHtml(of: TaxClass, compact = false): string {
  const { town } = game;
  const taxes = taxesOf(town)!;
  const homes = homesOfClass(town, of);
  if (!homes.length) return '';
  const coins = Math.round(homes.reduce((sum, b) => sum + monthlyTax(town, b), 0) * 12);
  const mayBeHeavy = hasBooks(town, [of]);
  const choice = (rate: Rate) =>
    `<label><input type="radio" name="${compact ? 'subject-' : ''}tax-${of}" data-change="tax-rate" data-class="${of}" value="${rate}"${taxes.rate[of] === rate ? ' checked' : ''}${rate === 'heavy' && !mayBeHeavy && taxes.rate[of] !== 'heavy' ? ' disabled' : ''}>${words.rates[rate]}</label>`;
  return html(
    `<div class="tax" role="radiogroup" aria-label="${TAX_CLASS_NAMES[of].name}" data-key="tax-${of}">`,
    `<p class="sum"><b>${TAX_CLASS_NAMES[of].name}</b><span class="dim">${words.people(peopleOfClass(town, of))}</span><b>${words.year(coins)}</b></p>`,
    `<div class="rates">${RATES.map(choice).join('')}</div>`,
    !compact && linesOf(of),
    '</div>',
  );
}

/** Who has no books yet hears once what a heavy tax needs. */
function clerksWanted(): string {
  const { town } = game;
  const { rate } = taxesOf(town)!;
  const lacks = TAX_CLASSES.filter((one) => homesOfClass(town, one).length && !hasBooks(town, [one]));
  if (!lacks.length || !hasTool('clerks')) return '';
  const heavy = TAX_CLASSES.filter((one) => rate[one] === 'heavy' || one === lacks[0]);
  return `<div class="possible"><p>${words.clerk(clerksNeeded(town, heavy))}</p><button data-do="take" data-tool="clerks">${svg('clerks')}${ACTIONS.take(nameOf('clerks'))}</button></div>`;
}

/** Empty in a town whose taxes stand still. */
export function taxesHtml(): string {
  const { town } = game;
  if (!showsTaxes(town)) return '';
  const classes = TAX_CLASSES.map((of) => classHtml(of)).join('');
  if (!classes) return '';
  const possible = possibleTax(town);
  return html(
    `<section class="taxes"><h2>${words.title}</h2>${classes}`,
    possible &&
      `<div class="possible"><p>${words.possible(possible.homes, Math.round(possible.coins))} ${words.lack(possible.need)}</p><button data-do="show-lacking">${svg('pin')}${words.show}</button></div>`,
    clerksWanted(),
    '</section>',
  );
}

onAction({
  'tax-rate': (input) => {
    const { value } = input as HTMLInputElement;
    setRate(game.town, input.dataset.class as TaxClass, value as Rate);
    commands.refresh();
  },
  'show-lacking': () => {
    const possible = possibleTax(game.town);
    if (!possible) return;
    closeLedger();
    const text = words.lacks(possible.need);
    goToTrouble({ key: 'tax', about: 'home', text, ids: possible.lack, why: text });
  },
});

export function taxControls() {
  return showsTaxes(game.town) ? TAX_CLASSES.map((of) => classHtml(of, true)).join('') : '';
}
