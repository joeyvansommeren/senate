// The first saga, played by its two plans and by somebody who does nothing: bun tools/rivers.ts [starts] [plans] [month]
// With a word at the end it prints each third month.
import { addSaga } from '../src/data/sagas';
import { MONTH } from '../src/data/year';
import { countPeople } from '../src/sim/homes';
import { scenarioGoals } from '../src/sim/scenario';
import { asPerson, playRivers, RIVER_ROADS } from '../test/players/rivers';
import { checkSaga } from './saga';

const [starts = '1', plans = 'harbour,quiet,idle', each] = process.argv.slice(2);
const { def, problems, notYet } = await checkSaga('src/data/sagas/the-rivers');
if (!def) throw new Error([...problems, ...notYet].join('\n'));
addSaga(def);
for (const plan of RIVER_ROADS.filter(({ name }) => plans.split(',').includes(name)))
  for (let start = 0; start < Number(starts); start++) {
    const years = playRivers(
      {
        ...(process.env.PERSON ? asPerson(plan, Number(process.env.PERSON)) : plan),
        sleeps: Number(process.env.SLEEPS ?? 0),
      },
      start,
      5,
      (t) => {
        if (each && (t.state.tick / MONTH) % 3 === 0)
          console.log(
            `  ${t.month()} ${countPeople(t)} people, ${Math.round(t.state.money)} coins. ${scenarioGoals(t)
              .map(({ id, now, of }) => `${id} ${now}/${of}`)
              .join(', ')}`,
          );
      },
    );
    for (const { episode, isWon, months, goals, town } of years)
      console.log(
        `${plan.name} ${start}: ${episode}: ${isWon ? 'won' : 'LOST'} in month ${months}. ${goals}. ${countPeople(town)} people, ${Math.round(town.state.money)} coins`,
      );
  }
