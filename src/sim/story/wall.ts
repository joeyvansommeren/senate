// The notices: one at a time, with a pause between them. Important ones always get their turn. A deed does not wait:
// the player just did it, and wants to hear it now.
import { isEliteQuestion } from '../../data/elite';
import { isPatronQuestion } from '../../data/patron';
import { NEWS_LIFE, NOTICE_GAP, WALL_LENGTH } from '../../data/story';
import { armyWarning } from '../../data/text/events';
import { FIRE_NEWS } from '../../data/text/fire';
import { SHORT_PURSE, SHORT_PURSE_BY_MONTH, WALL_WORDS } from '../../data/text/notices';
import { markCount } from '../../data/text/scenario';
import { orderNotice } from '../../data/text/townOrder';
import { MONTH } from '../../data/year';
import { startOf } from '../calendar';
import type { Town } from '../town';
import type { Notice, Story } from '../types';

export const noticeWords = (text: string) => (Object.hasOwn(WALL_WORDS, text) ? WALL_WORDS[text] : text);

// Neighbours can lose the same number of people and goods. Keep both receipts and distinguish the second roof.
export function paintedWords(t: Town, notice: Notice) {
  const { key, text, place, tick } = notice;
  if (key.startsWith('news-army-')) return armyWarning(text);
  if (key.startsWith('order-')) return orderNotice(key, text);
  if (key.startsWith('count-') && t.state.freePlay?.scenario?.id === 'the-mark') return markCount(text);
  if (key === 'coinsLast' && text === SHORT_PURSE) {
    const month = (startOf(t).month - 1 + Math.floor(tick / MONTH)) % 12;
    return SHORT_PURSE_BY_MONTH[month];
  }
  if (key === 'fire-ruin' && place !== undefined) {
    const jumped = wall(t).some(
      (n) => n.key === 'fire-jumped' && n.place === place && n.tick <= tick && tick - n.tick <= 2 * MONTH,
    );
    if (jumped) return FIRE_NEWS.afterJump(text);
  }
  return noticeWords(text);
}

/** What the sign writer remembers. The story and free play both have it. */
export type Voice = Pick<Story, 'seen' | 'deeds' | 'queue' | 'wall'>;

/** These do not wait for the pause either: for one month there is still something to do. */
const URGENT = ['fire-smoke', 'fire-burning'];
const ORDER: Notice['kind'][] = ['deed', 'important', 'hint', 'news'];

export function addNotice(
  t: Town,
  voice: Voice,
  kind: Notice['kind'],
  key: string,
  text: string,
  place?: number,
) {
  const notice: Notice = { key, kind, text, tick: t.state.tick };
  if (place !== undefined) notice.place = place;
  voice.queue.push(notice);
}

// A new task can wait. Reports of what already happened and alarms still get through.
const isRequest = ({ key, kind }: Notice) =>
  kind === 'hint' ||
  key === 'wedding' ||
  isPatronQuestion(key) ||
  isEliteQuestion(key) ||
  ['order-asked-', 'council-asked-', 'favour-asked-', 'trust-warn-'].some((asked) => key.startsWith(asked));

const requestedThisMonth = (t: Town, voice: Voice) =>
  voice.wall.some((n) => Math.floor(n.tick / MONTH) === t.month() && isRequest(n));

/** A question that expires this month must have room on the wall as soon as it is asked. */
export function canPaintRequest(t: Town, voice: Voice) {
  const last = voice.wall.at(-1);
  return (
    !voice.queue.length && !requestedThisMonth(t, voice) && (!last || t.state.tick - last.tick >= NOTICE_GAP)
  );
}

/** Paints the next notice if the last one hangs long enough. */
export function paintNext(t: Town, voice: Voice) {
  const now = t.state.tick;
  if (!voice.queue.length) return;
  const requested = requestedThisMonth(t, voice);
  const ready = (n: Notice) => !requested || !isRequest(n);
  const isFresh = (n: Notice) =>
    isRequest(n) || n.kind === 'important' || n.kind === 'deed' || now - n.tick <= NEWS_LIFE;
  if (voice.queue.some((n) => !isFresh(n))) voice.queue = voice.queue.filter(isFresh);
  const last = voice.wall[voice.wall.length - 1];
  const isUrgent = (n: Notice) => URGENT.includes(n.key);
  const isNow = voice.queue.some((n) => n.kind === 'deed' || isUrgent(n));
  if (!voice.queue.length || (!isNow && last && now - last.tick < NOTICE_GAP)) return;
  // The first of the most important kind. Inside one kind the oldest goes first.
  const kind = ORDER.find((k) => voice.queue.some((n) => n.kind === k && ready(n)));
  if (!kind) return;
  const urgent = voice.queue.findIndex(isUrgent);
  // Give the river the next ordinary turn. Fire and the player's own deed still come first.
  const river = kind === 'important' ? voice.queue.findIndex((n) => n.key === 'riverRises') : -1;
  const first =
    urgent >= 0 ? urgent : river >= 0 ? river : voice.queue.findIndex((n) => n.kind === kind && ready(n));
  const [next] = voice.queue.splice(first, 1);
  voice.wall.push({ ...next, tick: now });
  if (voice.wall.length > WALL_LENGTH) voice.wall.shift();
  t.news.push({ what: 'notice', id: 0, key: next.key });
}

/** The words that belong to the news "notice". The key alone is not enough: a line may hold numbers of that day. */
export const noticeText = (t: Town, key: string) =>
  wall(t)
    .filter((n) => n.key === key)
    .pop()?.text ?? '';
/** All notices that were painted, the newest last. */
export const wall = (t: Town): Notice[] => (t.state.story ?? t.state.freePlay)?.wall ?? [];
