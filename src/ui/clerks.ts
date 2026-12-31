// The panel of a clerks' house. It stands apart from the page of the taxes, because the ledger needs the panels of all workplaces.
import { CLERKS } from '../data/taxes';
import { TAX_WORDS } from '../data/text/money';
import type { Bld } from '../sim/types';
import { svg } from './icons';

/** What it is for, and the way to the rates. */
export function clerksHtml(b: Bld): string {
  if (b.kind !== 'clerks' || b.site) return '';
  return `<p>${TAX_WORDS.books(CLERKS.floors)}</p><button data-do="page" data-page="money">${svg('ledger')}${TAX_WORDS.open}</button>`;
}
