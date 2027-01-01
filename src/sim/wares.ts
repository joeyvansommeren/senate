// Goods that a town meets later: its rules know them from that day on, and no rule before it changes. See data/wares.ts.
import type { ModeRules } from '../data/modes';
import type { PartnerDef } from '../data/trade';
import { OPENS, WARE_TRADE, WARES, type Ware } from '../data/wares';
import type { Town } from './town';
import type { FreePlay, Kind, Partner } from './types';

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
/** The rules of a town that knows these goods too. The same object each time, so that nobody makes a list in each month. */
export function rulesWithWares(rules: ModeRules, wares: FreePlay['wares']): ModeRules {
  if (!wares?.length) return rules;
  const mine = known.get(rules) ?? new Map<string, ModeRules>();
  known.set(rules, mine);
  // The switches of a test may change the list below it.
  const { goods } = rules;
  const key = [...wares, '|', ...goods].join();
  let more = mine.get(key);
  if (!more) {
    more = Object.create(rules, {
      goods: { value: [...goods, ...WARES.filter((good) => wares.includes(good))] },
      partners: { get: () => withTrade(rules.partners) },
    }) as ModeRules;
    mine.set(key, more);
  }
  return more;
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
  if (wares) openWares(t, wares);
};
/** Who comes for the first time brings the names of his goods with him. */
export const openWaresOfPartner = (t: Town, partner: Partner) =>
  openWares(t, Object.keys(WARE_TRADE[partner]?.sells ?? {}) as Ware[]);
