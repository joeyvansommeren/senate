// Goods that a town meets later: its rules know them from that day on, and no rule before it changes. See data/wares.ts.
import { MODES, type ModeRules } from '../data/modes';
import type { PartnerDef } from '../data/trade';
import { OPENS, WARE_TRADE, WARES, type Ware } from '../data/wares';
import { countsFish } from './shore';
import type { Town } from './town';
import type { FreePlay, Good, Kind, Partner, State } from './types';

type Partners = ModeRules['partners'];
const tables = new WeakMap<Partners, Partners>();
/** What each partner brings and takes, with the new goods. A good that the town does not know is in no list all the same. */
function withTrade(partners: Partners): Partners {
  let table = tables.get(partners);
  if (!table) {
    table = Object.fromEntries(
      (Object.entries(partners) as [Partner, PartnerDef][]).map(([partner, def]) => {
        const more = WARE_TRADE[partner];
        return [
          partner,
          more
            ? { ...def, buys: { ...def.buys, ...more.buys }, sells: { ...def.sells, ...more.sells } }
            : def,
        ];
      }),
    ) as Partners;
    tables.set(partners, table);
  }
  return table;
}

const known = new WeakMap<ModeRules, Map<string, ModeRules>>();
/** The last answer for the list of a town. Every rule asks for the rules, thousands of times in a second, so this must be quick. */
const last = new WeakMap<Ware[], { rules: ModeRules; count: number; more: ModeRules }>();
/** The rules of a town that knows these goods too. The same object each time, so that nobody makes a list in each month. */
export function rulesWithWares(rules: ModeRules, wares: FreePlay['wares']): ModeRules {
  if (!wares?.length) return rules;
  const now = last.get(wares);
  if (now?.rules === rules && now.count === wares.length) return now.more;
  const mine = known.get(rules) ?? new Map<string, ModeRules>();
  known.set(rules, mine);
  const key = wares.join();
  const more = mine.get(key) ?? addWares(rules, [...wares]);
  mine.set(key, more);
  last.set(wares, { rules, count: wares.length, more });
  return more;
}
function addWares(rules: ModeRules, wares: Ware[]): ModeRules {
  // The switches of a test may change the list below it.
  let first: Good[] | undefined;
  let goods: Good[] = [];
  const list = () => {
    const now = rules.goods;
    if (now !== first) goods = [...now, ...WARES.filter((good) => wares.includes(good))];
    first = now;
    return goods;
  };
  return Object.create(rules, { goods: { get: list }, partners: { get: () => withTrade(rules.partners) } });
}

export const knowsWare = (t: Town, ware: Ware) => !!t.state.freePlay?.wares?.includes(ware);
/** From now on this town knows these goods. Nobody forgets one: some may lie in a store. */
export function openWares(t: Town, wares: readonly Ware[]) {
  const book = t.state.freePlay;
  if (!book || wares.every((ware) => book.wares?.includes(ware))) return;
  book.wares = WARES.filter((ware) => wares.includes(ware) || book.wares?.includes(ware));
  t.revision++;
}
export const openWaresOf = (t: Town, kind: Kind) => {
  const wares = OPENS[kind];
  // In a town from before the summer heat fish keeps without salt.
  const isForFish = kind === 'landing' || kind === 'weir';
  if (wares && (!isForFish || countsFish(t))) openWares(t, wares);
};
/** For a save that is no town yet. The first ports could not buy the iron of their crane, and who fished could not buy salt. A town that
 * has one learns of it here, before somebody looks at its orders. */
export function learnWares(state: Pick<State, 'mode' | 'freePlay' | 'blds'>) {
  const t = { state, rules: MODES[state.mode], revision: 0 } as Town;
  for (const kind of ['port', 'landing', 'weir'] as const)
    if (state.blds.some((b) => b.kind === kind)) openWaresOf(t, kind);
}
/** Who comes for the first time brings the names of his goods with him. */
export const openWaresOfPartner = (t: Town, partner: Partner) =>
  openWares(t, Object.keys(WARE_TRADE[partner]?.sells ?? {}) as Ware[]);
