// The year of a farm as twelve small months: full for work, a sheaf for the harvest, empty when nobody has anything to do.
import { CROPS } from '../data/fields';
import { YEAR_WORDS as words } from '../data/text/fields';
import type { FarmMonth } from '../sim/fields';
import type { FieldCrop } from '../sim/types';
import { html } from './dom';

/** "later" is a harvest that is still years away. */
export type MonthLook = 'idle' | 'work' | 'reap' | 'later';
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

/** The months of one crop, whatever the farm does. */
export function monthsOfCrop(crop: FieldCrop): MonthLook[] {
  const { grows, reaps, isPicked } = CROPS[crop];
  return MONTHS.map((month) =>
    reaps.includes(month) && !isPicked ? 'reap' : grows.includes(month) ? 'work' : 'idle',
  );
}
/** What a farm does in each month. The harvest of a crop that is picked all the time is its usual work. */
export const monthsOfFarm = (year: FarmMonth[]): MonthLook[] =>
  year.map(({ state, reaps }) =>
    reaps.some((crop) => !CROPS[crop].isPicked) ? 'reap' : state === 'idle' ? 'idle' : 'work',
  );

const SHEAF =
  '<svg viewBox="0 0 10 12" aria-hidden="true"><path d="M5 11V3M5 6L2 2M5 6l3-4M3 8.500h4"/></svg>';
/** "before" are the same months without what the player holds: those that fill up now have a frame. */
export function calendarHtml(months: MonthLook[], before?: MonthLook[], hasLetters = true, now?: number) {
  const cells = months.map((look, i) => {
    const isNew = before?.[i] === 'idle' && look !== 'idle';
    return `<i class="${look}${isNew ? ' fills' : ''}">${look === 'reap' || look === 'later' ? SHEAF : ''}</i>`;
  });
  const letters = [...words.letters].map((one, i) => `<b${i + 1 === now ? ' class="now"' : ''}>${one}</b>`);
  const says = (['work', 'reap', 'later', 'idle'] as const)
    .map((look) => ({ look, own: MONTHS.filter((month) => months[month - 1] === look) }))
    .filter(({ own }) => own.length)
    .map(({ look, own }) => words.list(words[look], own))
    .join('. ');
  return html(
    `<div class="year" role="img" aria-label="${says}">${cells.join('')}`,
    hasLetters && letters.join(''),
    '</div>',
  );
}
