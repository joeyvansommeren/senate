// What the player decides before a new town of free play begins: how hard it is, and the names of his family and his town.
import { LEVELS, type Level } from '../data/levels';
import { MODES } from '../data/modes';
import { FOUNDING, LEVEL_CHOICE, LEVEL_NAMES, LEVEL_START_LINES, levelPrice, PLACES } from '../data/text';
import { cleanName, FAMILY, LONGEST_NAME, namesFrom } from '../sim/names';
import { asText, html, onAction } from './dom';
import { commands } from './game';
import { forgetWarChoice, warChoiceHtml } from './war/choice';

/** For the next town on each map. */
const levels = new Map<string, Level>();
export const levelFor = (map: string): Level => levels.get(map) ?? 'roman';
export const setLevel = (map: string, level: Level) => levels.set(map, level);

const typed = { family: '', town: '' };
export const namesFor = () => namesFrom(typed.family, typed.town);
/** The family that he would lead if he began now. */
export const familyNow = () => cleanName(typed.family) || FAMILY;
/** Another place, or a new question: nothing is written there yet. */
export const forgetFounding = () => {
  Object.assign(typed, { family: '', town: '' });
  forgetWarChoice();
};

const choices = Object.keys(LEVELS) as Level[];
function levelsHtml(map: string) {
  const now = levelFor(map);
  return html(
    `<div class="levels" role="group" aria-label="${LEVEL_CHOICE}">`,
    ...choices.map(
      (level) =>
        `<button data-do="level" data-map="${map}" data-level="${level}" aria-pressed="${level === now}">${LEVEL_NAMES[level]}</button>`,
    ),
    '</div>',
    `<p class="dim price" aria-live="polite">${levelPrice(now)}${MODES.freePlay.levels && LEVEL_START_LINES[now] ? `<br>${LEVEL_START_LINES[now]}` : ''}</p>`,
  );
}
const field = (which: 'family' | 'town', empty: string) =>
  `<label><span>${FOUNDING[which]}</span><input type="text" data-change="name-${which}" value="${asText(typed[which])}" placeholder="${empty}" maxlength="${LONGEST_NAME}" autocomplete="off" spellcheck="false"></label>`;

/** For the sheet of an empty place, and for the question before a town goes. */
export const foundingHtml = (map: string) =>
  html(
    '<div class="founding" data-key="founding">',
    field('family', FAMILY),
    '<div class="choices">',
    ...FOUNDING.families.map(
      (name) =>
        `<button data-do="take-family" data-name="${name}" aria-pressed="${cleanName(typed.family) === name}">${name}</button>`,
    ),
    '</div>',
    field('town', PLACES.at[map]?.short ?? ''),
    levelsHtml(map),
    warChoiceHtml(),
    '</div>',
  );

const write = (which: 'family' | 'town', words: string) => {
  const next = [...words].slice(0, LONGEST_NAME).join('');
  // The browser tells a change once more when he leaves the field. To paint in that moment takes the keyboard from the next one.
  if (typed[which] === next) return;
  typed[which] = next;
  commands.refresh();
};
onAction({
  level: ({ dataset }) => {
    setLevel(dataset.map!, dataset.level as Level);
    commands.refresh();
  },
  'name-family': (input) => write('family', (input as HTMLInputElement).value),
  'name-town': (input) => write('town', (input as HTMLInputElement).value),
  // A second press takes it out again.
  'take-family': ({ dataset }) => write('family', typed.family === dataset.name ? '' : dataset.name!),
});
/** Enter in a name goes on to the next field, and from the last one to the levels. It never begins or replaces a town. */
document.addEventListener('keydown', (e) => {
  const field = e.target as HTMLElement;
  if (e.key !== 'Enter' || e.isComposing || !field.matches('.founding input')) return;
  e.preventDefault();
  const next =
    field.dataset.change === 'name-family' ? '[data-change=name-town]' : '.levels [aria-pressed=true]';
  field.closest('.founding')!.querySelector<HTMLElement>(next)!.focus();
});
