// A saga as a letter on the land, until the page of the sagas is there: plan 40, step 3. On that page and in the saves it is called
// "saga-the-rivers", so that it is never taken for a scenario.
import { SAGAS, sagaCalled } from '../data/sagas';
import { SCENARIOS, scenarioOf } from '../data/scenarios';
import { DISK, END, TITLE } from '../data/text';
import { SAGA_WORDS } from '../data/text/sagas';
import { SCENARIO_INVITATIONS } from '../data/text/scenario';
import { countPeople } from '../sim/homes';
import { isHomeOf } from '../sim/otherTown';
import {
  buildEpisode,
  episodeOf,
  isInOtherTown,
  isPeopled,
  lookAtGate,
  nextEpisode,
  sagaOf,
} from '../sim/saga';
import type { Town } from '../sim/town';
import { asText, html, onAction } from './dom';
import { commands } from './game';
import { closeScreen, showScreen } from './screens';
import { dateOf } from './title';

const NAME = 'saga-';
export const nameOfSaga = (id: string) => `${NAME}${id}`;
const called = (id: string) => SAGAS.find((saga) => nameOfSaga(saga.id) === id);
export const isSagaLetter = (id: string) => !!called(id);

export interface LetterWords {
  id: string;
  map: string;
  name: string;
  line: string;
  paragraph: string;
  minutes: [number, number];
  /** The plates of which one says that it was won: a saga can end on two roads. */
  plates: (string | number)[];
  /** Some of its episodes are still to come. */
  here?: string;
  /** The end of this old episode comes first. */
  after?: number;
}
export function letterWords(id: string): LetterWords {
  const saga = called(id);
  if (saga) {
    const { name, line, page, minutes, home, episodes } = saga;
    const { number } = episodes.at(-1)!.episode;
    return {
      ...{ id, map: home.map, name, line, paragraph: page, minutes },
      plates: episodes.filter(({ episode }) => episode.number === number).map((one) => one.id),
      ...(number < saga.all && { here: SAGA_WORDS.here(number, saga.all) }),
    };
  }
  const { map, name, line, cards, minutes, after } = scenarioOf(id);
  const invitation = SCENARIO_INVITATIONS[id];
  return {
    ...{ id, map, name, minutes, after },
    line: invitation?.line ?? line,
    paragraph: invitation?.paragraph ?? cards[0],
    plates: [after ? after + 1 : id],
  };
}
/** All letters that lie on the land. */
export const LETTERS = [...SCENARIOS.map(({ id }) => id), ...SAGAS.map(({ id }) => nameOfSaga(id))].map(
  letterWords,
);

/** The first day of a saga. */
export const firstDayOf = (id: string): Town => buildEpisode(called(id)!.episodes[0]).town;
/** The letter that this town plays. */
export const letterOfTown = ({ state: { freePlay } }: Town) =>
  freePlay?.saga ? nameOfSaga(freePlay.saga.id) : freePlay?.scenario?.id;
/** The episode behind the door of this town, once the present one is over. */
export const episodeAhead = (t: Town) => (sagaOf(t) && isPeopled(t) ? nextEpisode(t) : undefined);
/** Behind the last episode that is here: what the sign writer says about the others. */
export function stillToCome(t: Town): string {
  const now = episodeOf(t);
  const more = now && !nextEpisode(t) ? sagaCalled(now.episode.saga).all - now.episode.number : 0;
  return more ? SAGA_WORDS.wet(more) : '';
}
/** Where no door leads on, a copy of the town can go on as a free town. The town of the saga stays as it is. */
export const mayGoFree = (t: Town) =>
  !!sagaOf(t) &&
  sagaOf(t)!.book.state !== 'open' &&
  !t.state.freePlay!.ruined &&
  isPeopled(t) &&
  !nextEpisode(t);

/** He opens his own town, and the other one lives. Who goes on here puts that one aside, so nobody does it by accident. */
let waiting: { there: () => void; here: () => boolean } | undefined;
export function askTwoTowns(
  other: Town,
  now: { there: () => void; here: () => boolean; neither?: () => void },
) {
  waiting = now;
  let isFull = false;
  const close = () => {
    waiting = undefined;
    closeScreen('two');
  };
  twoTowns = (isThere) => {
    const mine = waiting;
    if (!mine) return;
    if (isThere) {
      close();
      mine.there();
    } else if (mine.here()) close();
    else {
      isFull = true;
      commands.refresh();
    }
  };
  const name = episodeOf(other)?.name ?? '';
  const words = SAGA_WORDS.two;
  showScreen({
    id: 'two',
    label: words.title,
    html: () =>
      html(
        `<h1>${words.title}</h1><p>${words.says}</p>`,
        isFull && `<p class="warn">${DISK.noRoom}</p>`,
        `<div class="buttons"><button class="main" data-do="two-there"><span>${words.there(asText(name))}</span><small>${TITLE.town(dateOf(other), countPeople(other))}</small></button>`,
        `<button data-do="two-here"><span>${words.here}</span><small>${words.aside}</small></button></div>`,
      ),
    escape: () => {
      close();
      now.neither?.();
    },
    stopsClock: true,
  });
}
let twoTowns: (isThere: boolean) => void = () => {};
onAction({ 'two-there': () => twoTowns(true), 'two-here': () => twoTowns(false) });
/** The gate says no, or his own town is gone. He hears why, and can go on in a ready town. The one on the screen stays as it is until then. */
export function showShutDoor(t: Town, home: Town | null, because = '') {
  const next = episodeAhead(t);
  if (!next) return;
  const own = isInOtherTown(t) ? home : t;
  const isOurs = !!own && (own === t || isHomeOf(own, t));
  const why = because || (isOurs && lookAtGate(own, next).says[0]) || SAGA_WORDS.noHome;
  const hasReady = !!next.episode.ready;
  const close = () => closeScreen('door');
  showScreen({
    id: 'door',
    label: next.name,
    html: () =>
      html(
        `<h1>${asText(next.name)}</h1><p>${why}${hasReady ? ` ${SAGA_WORDS.readySays}` : ''}</p><div class="buttons">`,
        hasReady && `<button class="main" data-do="ready-town">${SAGA_WORDS.ready}</button>`,
        `<button${hasReady ? '' : ' class="main"'} data-do="shut-door">${END.stay}</button></div>`,
      ),
    escape: close,
    stopsClock: true,
  });
}
onAction({ 'shut-door': () => closeScreen('door') });
/** Who goes free leaves the debt behind, and hears it before he goes. */
export const freeButton = (t: Town) =>
  mayGoFree(t) &&
  `<button data-do="play-free"><span>${SAGA_WORDS.free}</span>${t.state.money < 0 ? `<small>${SAGA_WORDS.noDebt}</small>` : ''}</button>`;
