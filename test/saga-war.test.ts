// War came into the game beside the sagas. The town of a saga lives in peace until an episode says something else, and its free copy may
// choose as every free town.
import { expect, test } from 'bun:test';
import { SAGAS } from '../src/data/sagas';
import { MONTH } from '../src/data/year';
import { beginSaga, goOn, keepTown, sagaOf } from '../src/sim/saga';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, letterNow } from '../src/sim/scenario';
import { tools } from '../src/sim/story';
import type { Town } from '../src/sim/town';
import { mayChooseWar, newWarBook, settingOf } from '../src/sim/war/book';
import { chooseWar } from '../src/sim/war/setting';

const again = (t: Town) => loadTown(saveTown(t)).town!;
function saga() {
  const t = beginSaga(SAGAS[0].id);
  while (t.state.freePlay!.card >= 0) t.nextCard();
  return t;
}
const over = (t: Town) =>
  Object.assign(bookOf(t)!, {
    state: 'lost',
    letter: null,
    result: { months: t.month() - sagaOf(t)!.began },
  });

test('a town of a saga has no choice of war, on its first day and behind each door', () => {
  const t = saga();
  const isCalm = (town: Town) => {
    expect(mayChooseWar(town)).toBe(false);
    for (const setting of ['raids', 'wars'] as const) chooseWar(town, setting);
    expect(town.state.freePlay!.war).toBeUndefined();
    expect(settingOf(town)).toBe('peace');
    expect(tools(town).join()).not.toMatch(/armoury|drill|signal|wall/i);
  };
  isCalm(t);
  for (let i = 0; i < 12 * MONTH; i++) {
    if (letterNow(t)) t.answerLetter(letterNow(t)!.choices.at(-1)?.id);
    t.step();
  }
  over(t);
  const next = goOn(t, { withScar: true })!;
  isCalm(next);
  isCalm(again(next));
});
test('a file that puts a war into a saga opens in peace, and a free copy may choose', () => {
  const t = saga();
  t.state.freePlay!.war = newWarBook('raids', 0);
  const opened = again(t);
  expect(sagaOf(opened)).toBeDefined();
  expect(opened.state.freePlay!.war).toBeUndefined();
  over(opened);
  expect(keepTown(opened)).toBe(true);
  expect(mayChooseWar(opened)).toBe(true);
  chooseWar(opened, 'raids');
  const free = again(opened);
  expect(free.state.freePlay!.war).toBeDefined();
});
