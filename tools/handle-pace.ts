// bun tools/handle-pace.ts [first start] [number of starts]
// Keep a replay of the actual guide, not a calendar inferred from the episode file.
import { strict as assert } from 'node:assert';
import { RETURN } from '../src/data/episodes/four';
import { scenarioOf } from '../src/data/scenarios';
import { MONTH, TICK_MS } from '../src/data/year';
import { bookOf } from '../src/sim/scenario';
import { shortWalks } from '../src/sim/shortWalk';
import { guide } from '../src/sim/story';
import { sceneOf } from '../src/sim/story/facts';
import type { Town } from '../src/sim/town';
import { PLANS, playScenario, type ScenarioPlan } from '../test/players/scenario';
import { starts } from '../test/players/starts';

const def = scenarioOf(RETURN);
const corners = PLANS[RETURN].find((plan) => plan.name === 'corners')!;
const quick: ScenarioPlan = {
  ...corners,
  name: 'quick',
  orders: [],
  answers: { offer: 'wait', terms: 'pass', cups: 'yard' },
  act(t) {
    if (guide(t)?.counts) {
      assert(t.countNow());
      return true;
    }
    return corners.act!(t);
  },
};

function measure(plan: ScenarioPlan, start: number) {
  const follow = plan.byGuide || plan === quick;
  const beats: [number, string][] = [[0, 'cards']];
  const tasks: [number, string][] = [];
  let previous = '';
  let fountains = 0;
  let lastLook = 0;
  function observe(t: Town) {
    const step = guide(t);
    const tick = t.state.tick;
    if (step && previous !== step.task) {
      previous = step.task;
      tasks.push([tick, step.task]);
      if (step.counts || step.place !== undefined)
        beats.push([tick, step.counts ? 'count offered' : 'show door']);
    }
    for (const tap of t.listOf('fountain', ['fountain']).slice(fountains)) {
      // These two players build only at a look, and this is the first look since that action.
      beats.push([lastLook, `fountain ${tap.x},${tap.y}`]);
      fountains++;
    }
    lastLook = tick;
  }
  const { town, report, log } = playScenario(
    def,
    plan,
    start,
    undefined,
    undefined,
    follow ? observe : undefined,
  );
  const book = bookOf(town)!;
  const scene = sceneOf(town);
  const walk = shortWalks(town);
  const walks = scene.homes.filter((home) => walk(home) === 'counted').length;
  // A dated wall line counts only when the game actually painted it. Ignore recurring warnings.
  for (const moment of def.moments) {
    if (moment.from && moment.id in book.told) {
      const answer = book.answers.find((line) => line.startsWith(`${moment.id}/`));
      beats.push([book.told[moment.id] * MONTH, answer ?? moment.id]);
    }
  }
  for (const n of town.state.freePlay!.wall)
    if (def.moments.some((m) => !m.from && m.id === n.key)) beats.push([n.tick, n.key]);
  const end = book.result?.months ?? town.month();
  const finish = report?.isWon && end < book.ends ? lastLook : end * MONTH;
  beats.push([finish, report?.isWon ? 'won' : 'missed']);
  beats.sort((a, b) => a[0] - b[0]);
  const gap = Math.max(...beats.slice(1).map(([tick], i) => tick - beats[i][0]));
  const minutes = (finish * TICK_MS) / 60000;
  const byMonth = ([tick, line]: [number, string]) => [tick / MONTH, line];
  const row = {
    plan: plan.name,
    start,
    won: report?.isWon,
    end,
    minutes,
    gap: gap / MONTH,
    walks,
    decent: scene.decentHomes,
    food: scene.food,
    beats: beats.map(byMonth),
    ...(follow && { tasks: tasks.map(byMonth), log }),
  };
  console.log(JSON.stringify(row));
  assert.equal(row.won, plan.wins);
  assert(minutes >= def.minutes[0] && minutes <= def.minutes[1]);
  if (follow) {
    assert.equal(fountains, 3);
    assert(gap <= 5 * MONTH);
    assert.equal(book.goals.own, plan.byGuide ? 'done' : 'lost');
    assert.equal(end, plan.byGuide ? 35 : 29);
  }
}

const first = Number(Bun.argv[2] ?? 0);
for (const offset of starts(Number(Bun.argv[3] ?? 1)))
  for (const plan of [...PLANS[RETURN], quick]) measure(plan, first + offset);
