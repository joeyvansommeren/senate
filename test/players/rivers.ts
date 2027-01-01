// Two ways through the first saga, and somebody who does nothing. The harbour town lives from its boats and its port. The quiet town lives
// from sheep and its own fields, and builds the port slowly. Each is the steward of free play with a wish of his own before each look.
import { partnersOf } from '../../src/data/trade';
import { MONTH } from '../../src/data/year';
import { beginSaga, goOn, nextEpisode, sagaOf } from '../../src/sim/saga';
import { letterNow, playOf, scenarioGoals, scenarioReport, whyNotAnswer } from '../../src/sim/scenario';
import { Town } from '../../src/sim/town';
import { mostLoads, tradeOrder } from '../../src/sim/trade';
import { stagesOf } from '../../src/sim/works';
import { finish, honour } from './aims';
import { middle, placeNear } from './bronze';
import { fillBoat } from './saga';
import { varied } from './starts';
import { Steward, TRADES, type Trade } from './steward';

export interface RiverPlan {
  name: 'harbour' | 'quiet' | 'idle';
  trade: Trade;
  landings: number;
  /** He rakes salt as soon as he may. */
  pans?: true;
  /** Months of the second episode before he thinks of the port. */
  waits: number;
  answers: string[];
}
const answersOf = (...list: string[]) => list;
export const RIVER_ROADS: RiverPlan[] = [
  {
    name: 'harbour',
    trade: { ...TRADES.fish, food: ['landing', 'landing', 'farm', 'landing', 'farm'] },
    landings: 2,
    pans: true,
    waits: 0,
    answers: answersOf(
      'boat/kept',
      'altar/titus',
      'sea/goes',
      'stone/luna',
      'fee/hand',
      'channel/ours',
      'basket/fire',
      'ladder/ladder',
      'fever/house',
      'where/hill',
      'families/two',
    ),
  },
  {
    name: 'quiet',
    trade: { ...TRADES.sheep, food: ['landing', 'farm', 'farm', 'pigs', 'farm'] },
    landings: 1,
    waits: 3,
    answers: answersOf(
      'boat/kept',
      'altar/neither',
      'sea/stays',
      'stone/luna',
      'fee/house',
      'channel/his',
      'basket/luna',
      'ladder/later',
      'fever/warehouse',
      'where/valley',
      'families/two',
    ),
  },
  { name: 'idle', trade: TRADES.wheat, landings: 0, waits: 0, answers: [] },
];

const count = (t: Town, kind: 'landing') => t.listOf(kind, [kind]).length;
/** One thing for the story. True if he did something, or saves for it. */
function wish(player: Steward, plan: RiverPlan): boolean {
  const { t } = player;
  const def = playOf(t)!.def;
  const now = t.month() - sagaOf(t)!.began;
  // Not much larger than the count asks, until its work is done.
  player.ways.people = [0, 260, 640, 440][def.episode!.number];
  // In the third count the coins are for the temple, until it stands.
  const [temple] = t.listOf('portunus', ['portunus']);
  player.ways.reserve = def.episode!.number === 3 && (temple?.work?.done ?? 0) < 4 ? 350 : 150;
  if (def.episode!.number === 1) {
    if (
      t.state.blds.filter((b) => b.live).length > 2 &&
      count(t, 'landing') < plan.landings &&
      t.state.money > 250
    )
      if (player.buildForGuide('landing')) return true;
    return sellFish(t);
  }
  if (def.episode!.number === 2) {
    if (plan.pans && rakeSalt(player)) return true;
    return now >= plan.waits && finish(player, 'port', 2);
  }
  // August is near, so he begins with the coins that he has, and keeps few of them.
  const stage = temple && !temple.site && !temple.work!.running && stagesOf(t, temple)[temple.work!.done];
  if (stage && t.state.money >= stage.coins + 20 && !t.startStage(temple.id)) return true;
  if (honour(player, 'portunus')) return true;
  fillBoat(t);
  return false;
}
/** The steward sells every block that no great work wants. These two loads are for the pier, so the order keeps them at home. */
function keepStone(t: Town) {
  for (const partner of partnersOf(t.map))
    if (mostLoads(t, partner, 'stone', 'sell') && tradeOrder(t, partner, 'stone').kind === 'none')
      t.setTrade(partner, 'stone', { kind: 'sell', loads: 2 });
}
/** Salt costs no field and no clay, and everybody buys it. */
function rakeSalt(player: Steward) {
  const { t } = player;
  if (!t.listOf('pans', ['pans']).length)
    return t.state.money > 300 && placeNear(player, 'pans', middle(t), 60);
  const buyer = partnersOf(t.map).find(
    (one) => mostLoads(t, one, 'salt', 'sell') && tradeOrder(t, one, 'salt').kind === 'none',
  );
  return !!buyer && !t.setTrade(buyer, 'salt', { kind: 'sell', loads: 0 });
}
function sellFish(t: Town) {
  const buyer = partnersOf(t.map).find((one) => mostLoads(t, one, 'fish', 'sell'));
  return (
    !!buyer &&
    tradeOrder(t, buyer, 'fish').kind === 'none' &&
    !t.setTrade(buyer, 'fish', { kind: 'sell', loads: 2 })
  );
}

export interface RiverYear {
  episode: string;
  isWon: boolean;
  months: number;
  goals: string;
  town: Town;
}
export function playRivers(plan: RiverPlan, start = 0, most = 3, each?: (t: Town) => void): RiverYear[] {
  const plays: RiverYear[] = [];
  let t = varied(beginSaga('the-rivers'), start);
  const player = new Steward(t.map, plan.trade, { people: 700 });
  player.takeOver(t);
  // The game drew good rounds here. His own one along the whole street is a step too long, and he would lose both.
  Object.assign(player, { drawn: new Set([0, 1]) });
  for (;;) {
    while (t.state.freePlay!.card >= 0) t.nextCard();
    const end = t.month() + playOf(t)!.def.months + 14;
    while (!scenarioReport(t) && !t.state.freePlay!.ruined && t.month() < end) {
      const letter = letterNow(t);
      if (letter) {
        const free = letter.choices.filter((choice) => !whyNotAnswer(t, choice));
        t.answerLetter(
          (free.find(({ id }) => plan.answers.includes(`${letter.id}/${id}`)) ?? free.at(-1))?.id,
        );
        continue;
      }
      if (plan.name !== 'idle' && t.state.tick % player.ways.pause === (start * 37) % player.ways.pause) {
        keepStone(t);
        if (!wish(player, plan)) player.act();
      }
      t.step();
      t.news.length = 0;
      if (t.state.tick % MONTH === 0) each?.(t);
    }
    const report = scenarioReport(t);
    plays.push({
      episode: playOf(t)!.def.name,
      isWon: !!report?.isWon,
      months: t.month() - sagaOf(t)!.began,
      goals: scenarioGoals(t)
        .map(({ id, now, of, state }) => `${id} ${now}/${of}${state === 'done' ? '' : '!'}`)
        .join(', '),
      // The same town goes on, so the ending keeps a copy.
      town: new Town(t.map, structuredClone(t.state)),
    });
    if (!report?.isWon || plays.length >= most || !nextEpisode(t)) return plays;
    t = goOn(t)!;
  }
}
