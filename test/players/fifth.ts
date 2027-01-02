// The fifth episode without the four before it: on its own land, with a light that has so many stages, at any month.
import { SAGAS } from '../../src/data/sagas';
import { MONTH } from '../../src/data/year';
import { gapTo, tilesIn, xyOf } from '../../src/sim/ground';
import { isLightPlace } from '../../src/sim/lighthouse';
import { buildEpisode, sagaOf } from '../../src/sim/saga';
import { beganIn, letterNow } from '../../src/sim/scenario';
import { newBuilding, type Town } from '../../src/sim/town';

export const episode = (file: string) => SAGAS[0].episodes.find((one) => one.episode.file === file)!;
/** The fifth episode on its own land, with a light that has so many stages. */
export function five(stages: number, answers = ['where/hill', 'marcus/stays']): Town {
  const def = episode('5');
  const { town: t } = buildEpisode({
    ...def,
    map: SAGAS[0].episodes[0].map,
    episode: { ...def.episode, town: 'new' },
  });
  while (t.state.freePlay!.card >= 0) t.nextCard();
  sagaOf(t)!.answers = answers;
  let b = t.listOf('lighthouse', ['lighthouse'])[0];
  if (!b) {
    const at = Array.from(t.map.terrain, (_, tile) => tile).find(
      (tile) => isLightPlace(t, ...xyOf(t, tile)) && gapTo(t, new Set(tilesIn(t, ...xyOf(t, tile), 4))),
    )!;
    const [x, y] = xyOf(t, at);
    b = Object.assign(newBuilding(t.state.next++, 'lighthouse', x, y), { site: 0 });
    t.state.blds.push(b);
  }
  Object.assign(b.work!, {
    done: stages,
    running: false,
    ticksLeft: 0,
    got: {},
    ...(stages === 4 && { inUse: true, answer: 'boats' }),
  });
  t.rebuild();
  return t;
}
/** So many months after its first day, and the sign writer looks. */
export function at(t: Town, month: number, answer = true) {
  t.state.tick = (beganIn(t) + month) * MONTH + 1;
  t.revision++;
  for (let i = 0; i < 130; i++) {
    const letter = answer && letterNow(t);
    if (letter) t.answerLetter(letter.choices.at(-1)?.id);
    else t.step();
  }
}
/** Every day until that month, for a town that has to be saved: a clock that jumps leaves a town that no player could have. */
export function live(t: Town, month: number) {
  const until = (beganIn(t) + month) * MONTH + 130;
  while (t.state.tick < until) {
    const letter = letterNow(t);
    if (letter) t.answerLetter(letter.choices.at(-1)?.id);
    else t.step();
  }
}
