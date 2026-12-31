// A reader of the current instructions. He knows how to use the tools and accepts the initial
// trade limits unless the sign writer gives another number. He cannot see the goals or future letters.
import { BUILDING_NAMES } from '../../src/data/text/rules';
import { stockOf } from '../../src/sim/goods';
import { guide } from '../../src/sim/story';
import { tradeOrder } from '../../src/sim/trade';
import type { Good, Kind, Partner, TradeOrder } from '../../src/sim/types';
import { conduitRuns } from '../../src/sim/works';
import { bestQuality, wantedBy } from '../../src/view/plans';
import { kinds } from './spots';
import type { Steward } from './steward';

const BUILDS: string[] = ['plot', 'kiln', 'landing', 'quay', 'claypit', 'forester', 'fountain'];
export function followGuide(player: Steward, say: (what: string) => void) {
  const { t } = player;
  const built = new Set<string>();
  const has = (kind: Kind) => kinds(t, kind).length > 0;
  function build(kind: Kind, count = 1) {
    if (!player.buildForGuide(kind, count)) return false;
    if (player.did) say(player.did);
    return true;
  }
  function order(partner: Partner, good: Good, kind: TradeOrder['kind'], loads: number) {
    const current = tradeOrder(t, partner, good);
    if (current.kind === kind && current.loads === loads) return false;
    const problem = t.setTrade(partner, good, { kind, loads });
    if (problem) throw new Error(problem);
    say(`${kind} ${good} (${loads})`);
    return true;
  }

  return () => {
    const step = guide(t);
    if (!step) return;
    const { task, tool, id } = step;
    const best = bestQuality(t);
    const missing = new Set(kinds(t, 'plot').map((home) => wantedBy(t, home, best)));
    if (missing.has('water') && build('well')) return;
    if (missing.has('food') && build('food')) return;

    if (task.includes('Sell pottery to Pisae') && order('pisae', 'pottery', 'sell', 2)) return;
    if (task.includes('Buy grain from Pisae') && order('pisae', 'grain', 'buy', 6)) return;
    // Do the building task once. The guide can stay on that line for months while homes settle.
    if (!built.has(id) && tool && BUILDS.includes(tool)) {
      const plots = task.match(/(\d+) House plots/);
      if (build(tool as Kind, plots ? Number(plots[1]) : 1)) built.add(id);
      return;
    }
    if (task.includes('Fish') && task.includes('Sell to Pisae')) {
      const keep = step.say.includes('Keep at home for fish to 0') && stockOf(t, 'grain') > 0 ? 0 : 2;
      if (order('pisae', 'fish', 'sell', keep)) return;
    }
    if (task.includes('Stop food sales') && order('pisae', 'fish', 'none', 0)) return;
    if (task.includes('buy grain from Cortona') && order('cortona', 'grain', 'buy', 6)) return;

    if (!task.includes('Missing')) return;
    for (const kind of ['claypit', 'forester'] as const)
      if (task.includes(BUILDING_NAMES[kind]) && !has(kind) && build(kind)) return;
    if (task.includes('Mend the conduit') && !conduitRuns(t)) return build('conduit');
    for (const need of ['fountain', 'shrine'] as const) if (missing.has(need) && build(need)) return;
    if (missing.has('goods') && !has('goods') && build('goods')) return;
    if (missing.has('bread') && !has('bakery')) build('bakery');
  };
}
