// Peace, raids or wars: what the player chooses, and when it begins. Peace begins in the month in which he chooses it, and then nothing of
// war costs, pays, works or hurts here. The other two wait for 1 January.

import { QUARREL_NEWS } from '../../data/text/quarrels';
import { RAID_NEWS } from '../../data/text/war';
import { ENEMIES } from '../../data/war/enemies';
import { ARMS_SHOPS } from '../../data/war/pieces';
import { recallCarts } from '../people';
import { giveUpWarHulls } from '../slip';
import { shareWorkers } from '../staff';
import type { Town } from '../town';
import type { WarBook, WarSetting } from '../types';
import { hasWideWater } from '../waters';
import { dropBand } from './bands';
import { mayChooseWar, newWarBook, settingOf } from './book';
import { forgetQuarrel } from './quarrel';
import { leave, say } from './raids';

const isUntouched = ({ bands, stone, past, steps, hurt, walls = [], pieces, settled = [] }: WarBook) =>
  !steps &&
  ![bands, stone, past, hurt, walls, settled].some((list) => list.length) &&
  Object.values(pieces).every((n) => !n);

/** Where nothing of war ever happened, peace leaves no trace. */
export function chooseWar(t: Town, setting: WarSetting) {
  if (!mayChooseWar(t)) return;
  const free = t.state.freePlay!;
  const isNow = setting === settingOf(t);
  if (!free.war && isNow) return;
  const isFirstDay = !t.state.tick;
  free.war ??= newWarBook(isFirstDay ? setting : 'peace', t.month(), hasWideWater(t.map));
  const book = free.war;
  if (isNow) delete book.next;
  else if (setting !== 'peace' && isFirstDay) book.setting = setting;
  // Nobody can choose peace in the middle of a fight. It begins when the last one goes home.
  else if (setting !== 'peace' || book.fight) book.next = setting;
  else beginPeace(t, book);
  if (setting === 'peace' && isUntouched(book)) delete free.war;
  t.revision++;
}
/** Who is on his way turns round, the bands go home, and the wounded are back at work. The buildings, the arms, the walls and the names on
 * the stone stay. */
export function beginPeace(t: Town, book: WarBook) {
  const raid = book.coming;
  // First, so that this visit counts for nothing.
  forgetQuarrel(book);
  if (raid) {
    say(t, `peace-${t.month()}`, RAID_NEWS[raid.who].turn);
    leave(t, book, raid, 'left');
  }
  for (const { id } of [...book.bands]) dropBand(t, id);
  book.hurt = [];
  // Their carts bring back what they have, and take nothing any more.
  for (const b of t.listOf('arms shops', ARMS_SHOPS)) recallCarts(t, b);
  giveUpWarHulls(t);
  book.setting = 'peace';
  delete book.next;
  shareWorkers(t);
  t.revision++;
}
/** The first of January: what the player chose begins. */
export function turnYear(t: Town, book: WarBook) {
  const { next, coming, quarrel, toll, herds } = book;
  delete book.next;
  if (!next || next === book.setting) return;
  if (next === 'raids') {
    // The soldiers and the people of the valleys come only in Wars.
    forgetQuarrel(book);
    if (coming && ENEMIES[coming.who].setting === 'wars') leave(t, book, coming, 'left');
    if (quarrel || toll || herds !== undefined)
      say(t, `calm-${t.month()}`, QUARREL_NEWS.calm, undefined, 'news');
  }
  book.setting = next;
  // From raids to wars the years of rest go on.
  if (!book.past.length && !book.bands.length) book.since = t.month();
  shareWorkers(t);
  t.revision++;
}
