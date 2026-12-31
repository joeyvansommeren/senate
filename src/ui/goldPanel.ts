// The panel of the gold washers: what the sand still holds, what a winter brings, what it costs the fishers, and who gets the free
// hands of the winter first. The quarry has the same choice.
import { GOLD } from '../data/gold';
import { WORKPLACE } from '../data/text';
import { GOLD_WORDS as WORDS } from '../data/text/gold';
import { today } from '../sim/calendar';
import { banksOfGold, goldOf, goldYear, isGoldSeason, landingsBelow, stretchOf, washerOf } from '../sim/gold';
import type { Bld } from '../sim/types';
import { html, onAction } from './dom';
import { commands, game } from './game';

const row = (name: string, value: string) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;

export function goldRows(b: Bld) {
  const { town } = game;
  const year = b.kind === 'goldWasher' && !b.site && goldYear(town, b);
  if (!year) return [];
  return [
    isGoldSeason(today(town).month) && row(WORDS.hands, WORKPLACE.handsNow(b.helpers ?? 0, GOLD.hands)),
    row(WORDS.sand, WORDS.left(Math.round(year.sand), year.full)),
    row(
      WORDS.brings,
      year.brings ? WORDS.winter(Math.round(year.brings / 10) * 10, year.wages) : WORDS.nothing,
    ),
    landingsBelow(town).length > 0 && row(WORDS.fish, WORDS.half),
  ];
}
/** Only a town with both has something to choose. */
export function goldChoice(b: Bld) {
  const { town } = game;
  const hasBoth = washerOf(town) && town.listOf('quarry', ['quarry']).length > 0;
  if (b.site || !hasBoth || (b.kind !== 'goldWasher' && b.kind !== 'quarry')) return '';
  const isStone = !!goldOf(town)?.stoneFirst;
  const one = (what: 'gold' | 'stone') =>
    `<button data-do="winter-hands" data-what="${what}" aria-pressed="${(what === 'stone') === isStone}">${WORDS[what]}</button>`;
  return html(
    `<div class="winterhands" role="group" aria-label="${WORDS.first}"><span>${WORDS.first}</span>`,
    `<div class="buttons">${one('gold')}${one('stone')}</div></div>`,
  );
}
/** At the mouse, before he places the hut. */
export function goldNotes(at: Pick<Bld, 'x' | 'y'>): string[] {
  const { town } = game;
  const stretch = stretchOf(town, at);
  if (stretch === undefined) return [];
  const { spoils } = banksOfGold(town.map)[stretch];
  const brings = goldYear(town, at)?.brings ?? 0;
  const note = brings ? WORDS.offer(Math.round(brings / 10) * 10, landingsBelow(town).length) : WORDS.poor;
  // The notes are joined with full stops.
  return [note.replace(/\.$/, ''), ...(spoils ? [WORDS.spoils] : [])];
}

onAction({
  'winter-hands': (button) => {
    game.town.setStoneFirst(button.dataset.what === 'stone');
    commands.refresh();
  },
});
