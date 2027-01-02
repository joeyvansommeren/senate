// Two ways through the first saga, and somebody who does nothing. The harbour town lives from its boats and its port. The quiet town lives
// from sheep and its own fields, and builds the port slowly. Each is the steward of free play with a wish of his own before each look.
import { LOAD } from '../../src/data/goods';
import { partnersOf } from '../../src/data/trade';
import { MONTH } from '../../src/data/year';
import { xyOf } from '../../src/sim/ground';
import { countPeople } from '../../src/sim/homes';
import { beginSaga, comeHome, goOn, isInOtherTown, nextEpisode, sagaOf } from '../../src/sim/saga';
import { letterNow, playOf, scenarioGoals, scenarioReport, whyNotAnswer } from '../../src/sim/scenario';
import { Town } from '../../src/sim/town';
import { mostLoads, tradeOrder } from '../../src/sim/trade';
import { stagesOf } from '../../src/sim/works';
import { finish, honour, sellToAll } from './aims';
import { actForWork, middle, placeNear } from './bronze';
import { fillBoat } from './saga';
import { varied } from './starts';
import { Steward, TRADES, type Trade } from './steward';
import { openBank } from './stone';

export interface RiverPlan {
  name: 'harbour' | 'quiet' | 'idle';
  trade: Trade;
  landings: number;
  /** He rakes salt as soon as he may. */
  pans?: true;
  /** Months of the second episode before he thinks of the port. */
  waits: number;
  /** The month of the fourth episode in which he thinks of the quay, if it is not the second spring. */
  quayAt?: number;
  /** Months of the fifth episode in which he does nothing. */
  sleeps?: number;
  /** So many loads came home from the other town, as if he had won no more. */
  sent?: number;
  /** A person, and no machine: each field and hut gives him so much less, and after a letter he does nothing for a month. He looks at his
   * town half as often. */
  clumsy?: number;
  /** Only from this episode on. */
  clumsyFrom?: number;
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
      'crooked/all',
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
      'rubble/carts',
      'families/two',
    ),
  },
  { name: 'idle', trade: TRADES.wheat, landings: 0, waits: 0, answers: [] },
];

const count = (t: Town, kind: 'landing') => t.listOf(kind, [kind]).length;
/** As clumsy as a person who reads the letters and the guide, and nothing else. */
export const asPerson = (plan: RiverPlan, clumsyFrom = 1): RiverPlan => ({
  ...plan,
  clumsy: 0.2,
  clumsyFrom,
});
const LESS_NEEDED = ['sheep', 'weaver', 'forester', 'claypit', 'family'];
/** The other town, as the letter of the first day says it: homes and one workplace in the first year, and the quay in the second spring.
 * What they wait for at home then goes by itself. */
function sendUpTheRiver(player: Steward, quayAt = 12): boolean {
  const { t } = player;
  const stands = (kind: 'quarry' | 'forester' | 'quay') => t.listOf(kind, [kind]).length > 0;
  const now = t.month() - sagaOf(t)!.began;
  player.ways.people = 340;
  // A quarry is the last workshop that gets hands. Who wants stone stops another workshop, with the button in its panel.
  const [quarry] = t.listOf('quarry', ['quarry']);
  const other = t.state.blds.find((b) => LESS_NEEDED.includes(b.kind) && b.staffed && !b.paused);
  if (quarry && !quarry.site && !quarry.staffed && other) {
    t.pause(other.id, true);
    return true;
  }
  // First people, or nobody cuts the stone.
  if (t.state.money < 260 || countPeople(t) < 120) return false;
  if (t.map.key === 'faesulae' && !stands('quarry'))
    try {
      openBank(t, 'quiet');
      return true;
    } catch {
      return false;
    }
  if (t.map.key !== 'faesulae' && !stands('forester')) return player.buildForGuide('forester');
  if (now < quayAt || countPeople(t) < 170 || stands('quay')) return false;
  return player.buildForGuide('quay') || !!placeNear(player, 'quay', middle(t), 50);
}
/** At home again: the light on the mole that stands there, three partners in one year, and wood for the captain. */
function buildTheLight(player: Steward): boolean {
  const { t } = player;
  player.ways.people = 600;
  fillBoat(t);
  const [light] = t.listOf('lighthouse', ['lighthouse']);
  if (light && !light.work!.double) t.doubleHands(light.id, true);
  if (actForWork(player, 'lighthouse')) return true;
  if (!t.listOf('port', ['port']).length && finish(player, 'gateInn', 1, xyOf(t, t.map.gate), 14))
    return true;
  return sellToAll(t);
}
/** One thing for the story. True if he did something, or saves for it. */
function wish(player: Steward, plan: RiverPlan): boolean {
  const { t } = player;
  const def = playOf(t)!.def;
  if (isInOtherTown(t)) return sendUpTheRiver(player, plan.quayAt);
  // Who loses two months does nothing at all in them.
  if (def.episode!.number === 5)
    return t.month() - sagaOf(t)!.began < (plan.sleeps ?? 0) || buildTheLight(player);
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
      // On the hill they wait for it at home, and at home the light takes all of it. So nobody else gets a block.
      t.setTrade(partner, 'stone', { kind: 'sell', loads: playOf(t)!.def.episode!.number > 3 ? 20 : 2 });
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
export function playRivers(plan: RiverPlan, start = 0, most = 4, each?: (t: Town) => void): RiverYear[] {
  const plays: RiverYear[] = [];
  let home: { t: Town; player: Steward } | undefined;
  let t = varied(beginSaga('the-rivers'), start);
  const isClumsy = () => !!plan.clumsy && playOf(t)!.def.episode!.number >= (plan.clumsyFrom ?? 1);
  const person = () => (isClumsy() ? { clumsy: plan.clumsy, pause: 400 } : {});
  let player = new Steward(t.map, plan.trade, { people: 700, ...person() });
  let rests = 0;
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
        if (isClumsy()) rests = t.month() + 1;
        continue;
      }
      if (
        plan.name !== 'idle' &&
        t.month() >= rests &&
        t.state.tick % player.ways.pause === (start * 37) % player.ways.pause
      ) {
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
    if (isInOtherTown(t)) {
      // Home again, to the town and to the steward who stayed there.
      const { sentHome } = sagaOf(t)!.book;
      if (plan.sent !== undefined && sentHome)
        for (const good of ['stone', 'wood'] as const) if (sentHome[good]) sentHome[good] = plan.sent * LOAD;
      t = comeHome(home!.t, t)!;
      player = home!.player;
      player.takeOver(t);
      continue;
    }
    home = { t, player };
    t = goOn(t)!;
    Object.assign(player.ways, person());
    // On other land he is another steward: cloth on the hill, pottery in the valley.
    if (isInOtherTown(t)) {
      player = new Steward(t.map, t.map.key === 'faesulae' ? TRADES.sheep : TRADES.wheat, {
        people: 300,
        ...person(),
      });
      player.takeOver(t);
    }
  }
}
