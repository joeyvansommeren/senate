// The wedding ladder. Each family can reach one branch through a window, however many plants touch its walls.
import { LOAD } from '../data/goods';
import type { ScenarioDef } from '../data/scenarios/form';
import { WEDDING_PLANTING, WEDDING_TRADE } from '../data/text/vines';
import { PLANTS } from '../data/vines';
import { onTheWay } from './goods';
import { neighbours, tilesOf } from './ground';
import { groveAt, plantsOf } from './groveLand';
import { pressAhead } from './pressWork';
import { loadsInStores, unitsInStores } from './stores';
import { type Scene, settledHome } from './story/facts';
import type { Town } from './town';
import { tradeOrder } from './trade';
import type { Bld, GuideStep, ScenarioBook, ToolName } from './types';

/** When the granary is full, only grain promised in letters already answered may wait at the gate. */
export function weddingGifts(def: ScenarioDef, book: ScenarioBook) {
  let loads = 0;
  for (const moment of def.moments) {
    if (!Object.hasOwn(book.told, moment.id)) continue;
    const choice = moment.choices.find(({ id }) => book.answers.includes(`${moment.id}/${id}`));
    loads += Math.max(0, moment.does.food ?? 0) + Math.max(0, choice?.does.food ?? 0);
  }
  return loads;
}

export function lampWindow(t: Town, home: Bld) {
  const branch = tilesOf(t, home).some((tile) => neighbours(t, tile).some((next) => groveAt(t, next)?.press));
  if (!branch) return 'bare';
  return settledHome(home) ? 'counted' : 'waiting';
}

const plants = (t: Town, kind: 'winePress' | 'olivePress') =>
  t.listOf(kind, [kind]).reduce((sum, b) => sum + plantsOf(t, b.id).length, 0);

// Closed jars, loads on carts and goods already promised to a buyer cannot go on Gellia's table.
const stores = (t: Town) => t.listOf('store', ['store']);

export const WEDDING_MEASURES = {
  vines: ({ t }: Scene) => plants(t, 'winePress'),
  oliveTrees: ({ t }: Scene) => plants(t, 'olivePress'),
  lampHomes: ({ t, homes }: Scene) => homes.filter((home) => lampWindow(t, home) === 'counted').length,
  wineStored: ({ t }: Scene) => loadsInStores(t, stores(t), 'wine'),
  oilStored: ({ t }: Scene) => loadsInStores(t, stores(t), 'oil'),
};

export const missedFirstSpring = (month: number, tool?: ToolName) =>
  (tool === 'winePress' || tool === 'olivePress') && month > WEDDING_PLANTING[tool].firstSpring;

/** Keep both orders in reach after a late planting. Leave other food plans alone. */
export function weddingTrade(t: Town, tool?: ToolName): GuideStep | undefined {
  for (const [partner, good] of [
    ['cortona', 'oil'],
    ['pisae', 'wine'],
  ] as const) {
    const order = tradeOrder(t, partner, good);
    if (order.kind === 'sell' && order.loads < 2)
      return { id: `keep-${good}`, good, done: false, ...WEDDING_TRADE.reserve(good) };
  }
  if (tool !== 'plot' || t.listOf('farmhouses', ['farmhouse']).length) return;
  if (tradeOrder(t, 'pisae', 'fish').kind === 'buy' || tradeOrder(t, 'cortona', 'beans').kind === 'buy')
    return;
  if (tradeOrder(t, 'cortona', 'grain').kind === 'sell') return;
  const stone = tradeOrder(t, 'cortona', 'stone');
  if (t.listOf('quarry', ['quarry']).length && (stone.kind !== 'sell' || stone.loads))
    return { id: 'sell-stone', good: 'stone', done: false, ...WEDDING_TRADE.stone };
  const grain = tradeOrder(t, 'pisae', 'grain');
  if (grain.kind !== 'buy' || grain.loads < 9)
    return { id: 'buy-grain', good: 'grain', done: false, ...WEDDING_TRADE.grain };
}

/** Once the first planting date passes, use the press panel's forecast. A late hillside
 * planting can still give two loads. Only jars opened before March count. */
export function weddingPlanting(t: Town, def: ScenarioDef): GuideStep | undefined {
  const month = t.month();
  for (const tool of ['winePress', 'olivePress'] as const) {
    if (!missedFirstSpring(month, tool)) continue;
    const words = WEDDING_PLANTING[tool];
    const { good } = words;
    let units = unitsInStores(t, stores(t), good) + onTheWay(t, good);
    for (const b of t.listOf(tool, [tool])) {
      if (units >= 2 * LOAD) break;
      for (const amount of pressAhead(t, b, def.months - month).goes) units += amount;
    }
    if (units >= 2 * LOAD) continue;
    if (month > words.firstSpring + 12) {
      const old = Object.values(t.state.freePlay!.groves ?? {}).some(
        (g) => !g.press && PLANTS[g.plant].press === tool && g.since <= words.firstSpring + 12,
      );
      const task = old ? WEDDING_PLANTING.restore : WEDDING_PLANTING.recover;
      return { id: `missed-${good}`, say: words.missed, task, done: false };
    }
    const say = plants(t, tool) ? words.short : words.late;
    return { id: `plant-${good}`, say, task: words.task, tool, done: false };
  }
}
