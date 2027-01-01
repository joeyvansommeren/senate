// The parts of the panels of a landing, a weir, a gatherers' hut and an oyster bed: what is left in the water, and how much they take.
import { OYSTERS, STOCK } from '../data/shore';
import { SHORE_WORDS as words } from '../data/text/shore';
import {
  bedsOf,
  countsFish,
  hutOf,
  isFullBed,
  isThin,
  mayChoose,
  setTakes,
  stockAt,
  stockOfWork,
  takeAllOysters,
  whyNotAll,
} from '../sim/shore';
import type { Bld } from '../sim/types';
import { html, onAction } from './dom';
import { commands, game } from './game';

let refused = '';

/** Four words are enough: nobody counts fish. The bar beside them says the same. */
function waterRow(b: Bld): string {
  const { town } = game;
  const stock = stockOfWork(town, b);
  if (!stock) return '';
  const full = b.kind === 'shorehut' ? STOCK.shells : STOCK.fish;
  const part = stockAt(town, stock.tile) / full;
  const word = isThin(town, stock.tile) ? (part < 0.15 ? 0 : 1) : part < 0.8 ? 2 : 3;
  const beds = b.kind === 'shorehut' ? bedsOf(town, b).length : 0;
  return html(
    `<dl><div class="long"><dt>${words.here(b.kind === 'shorehut' ? 'shells' : 'fish')}</dt><dd>${words.much[word]}</dd>`,
    `<div class="progress"><i style="transform:scaleX(${part.toFixed(3)})"></i></div></div>`,
    beds > 0 && `<div><dt>${words.beds}</dt><dd>${beds}</dd></div>`,
    '</dl>',
  );
}

export function shoreHtml(b: Bld): string {
  if (b.site) return '';
  if (b.kind === 'oysterbed') return bedHtml(b);
  if (b.kind !== 'shorehut' && !countsFish(game.town)) return '';
  if (!mayChoose(game.town, b)) return '';
  const { ask, leave, all } = words.takes;
  const choice = (value: string, { name, gives }: typeof leave, isOn: boolean) =>
    `<label><input type="radio" name="takes" value="${value}" data-change="set-takes" data-id="${b.id}"${isOn ? ' checked' : ''}><span><b>${name}</b><small>${gives}</small></span></label>`;
  return html(
    waterRow(b),
    `<fieldset class="ask"><legend>${ask}</legend>${choice('leave', leave, !b.takes)}${choice('all', all, !!b.takes)}</fieldset>`,
  );
}

function bedHtml(b: Bld): string {
  const { town } = game;
  const months = OYSTERS.months - (b.grown ?? 0);
  if (!hutOf(town, b)) return `<p class="warn">${words.noHut}</p>`;
  if (!isFullBed(b))
    return `<dl><div class="long"><dt>${words.bed.grows(months)}</dt><dd></dd><div class="progress"><i style="transform:scaleX(${((b.grown ?? 0) / OYSTERS.months).toFixed(3)})"></i></div></div></dl>`;
  const why = whyNotAll(town, b);
  return html(
    `<p>${words.bed.full}.</p>`,
    `<button data-do="take-oysters" data-id="${b.id}"${why ? ' disabled' : ''}>${words.bed.all(OYSTERS.all)}</button>`,
    `<p class="dim">${why || words.bed.after}</p>`,
    refused && refused !== why && `<p class="warn">${refused}</p>`,
  );
}

onAction({
  'set-takes': (input) => {
    const { value, dataset } = input as HTMLInputElement;
    setTakes(game.town, Number(dataset.id), value === 'all');
    commands.refresh();
  },
  'take-oysters': ({ dataset }) => {
    refused = takeAllOysters(game.town, Number(dataset.id));
    commands.refresh();
  },
});
