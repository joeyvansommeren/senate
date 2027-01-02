// Somebody who plays a story with the words of the sign writer alone: see obedient.ts. He answers each letter with what costs nothing now.
import { mapOf } from '../../src/data/maps';
import { scenarioOf } from '../../src/data/scenarios';
import { MONTH } from '../../src/data/year';
import { bookOf, letterNow, scenarioReport, whyNotAnswer } from '../../src/sim/scenario';
import { buildScenario } from '../../src/sim/scenarioTown';
import { guide } from '../../src/sim/story';
import { Hands, sentenceOf } from './obedient';
import { varied } from './starts';

export function obeyStory(id: string, start = 0) {
  const def = scenarioOf(id);
  const { town, problems } = buildScenario(def);
  if (problems.length) throw new Error(problems.join('\n'));
  if (town.map !== mapOf(def.map)) throw new Error('another map');
  varied(town, start);
  const hands = new Hands(town, 0);
  const told: { month: number; id: string; task: string; say: string; did: string; coins: number }[] = [];
  const lastTry = new Map<string, number>();
  const free = town.state.freePlay!;
  while (free.card >= 0) town.nextCard();
  while (!scenarioReport(town) && !free.ruined && town.month() <= def.months) {
    const letter = letterNow(town);
    if (letter) {
      const can = letter.choices.filter((choice) => !whyNotAnswer(town, choice));
      const choice =
        can.find(({ does }) => !does.coins && !does.food && !does.families && !does.ends) ?? can.at(-1);
      town.answerLetter(choice?.id);
      continue;
    }
    if (town.state.tick % 100 === 0) {
      const now = guide(town);
      const key = now && `${sentenceOf(now.task)} ${now.place ?? now.offers?.[0]?.place}`;
      if (now && key && town.state.tick - (lastTry.get(key) ?? -MONTH) >= MONTH) {
        lastTry.set(key, town.state.tick);
        const did = hands.follow(now);
        told.push({
          month: town.month(),
          id: now.id,
          task: now.task,
          say: now.say,
          did,
          coins: Math.round(town.state.money),
        });
      }
    }
    town.step();
    town.news.length = 0;
  }
  return { town, report: scenarioReport(town), told, book: bookOf(town) };
}
