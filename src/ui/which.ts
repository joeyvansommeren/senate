// Two windows went on with the same town, and each has something that the other one has not. The player chooses which one goes on,
// and the other one is put aside: see places.ts.
import { DISK, MONTH_NAMES, NOT_SAVED, TITLE, WHICH } from '../data/text';
import { today } from '../sim/calendar';
import { countPeople } from '../sim/homes';
import type { Town } from '../sim/town';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { takeOver } from './oneWindow';
import { closeScreen, showScreen } from './screens';
import { dateOf } from './title';

/** "here" and "other" are false if there is no room to put the other one aside. */
interface Choice {
  here: () => boolean;
  other: () => boolean;
  neither: () => void;
}
let choice: Choice | undefined;
/** Why the last choice did not work. */
let problem = '';

export function askWhich(other: Town, since: string, now: Choice) {
  choice = now;
  problem = '';
  const button = (does: string, words: string, town: Town) =>
    `<button data-do="${does}"><span>${words}</span><small>${TITLE.town(dateOf(town), countPeople(town))}</small></button>`;
  showScreen({
    id: 'which',
    label: WHICH.question,
    escape: () => {
      choice = undefined;
      closeScreen('which');
      now.neither();
    },
    stopsClock: true,
    html: () =>
      html(
        `<h1>${WHICH.question}</h1><p>${WHICH.says(since, MONTH_NAMES[today(other).month - 1])}</p>`,
        `<nav>${button('which-here', WHICH.here, game.town)}${button('which-other', WHICH.other, other)}</nav>`,
        `<p class="dim">${WHICH.aside}</p>`,
        problem && `<p class="warn">${problem}</p>`,
      ),
  });
}
async function choose(which: 'here' | 'other') {
  const now = choice;
  // The other window may have the lock again. What it has now is saved first.
  const isOurs = await takeOver();
  if (!now || now !== choice) return;
  if (isOurs && now[which]()) {
    choice = undefined;
    return closeScreen('which');
  }
  problem = isOurs ? DISK.noRoom : NOT_SAVED.stays;
  commands.refresh();
}
onAction({ 'which-here': () => choose('here'), 'which-other': () => choose('other') });
