// Bricks and roof tiles, and bronze in bars: docs/plan/32-monuments.md, part 4. Clay and a little wood of the town make bricks from
// March to October, because they dry in the sun. Bronze comes only by trade.
import type { Good, Kind, Partner, Stock } from '../sim/types';
import { GOD_IDS } from './gods';
import { LOAD } from './goods';
import type { PartnerDef } from './trade';
import type { StageDef } from './works';

export const BRICKS = {
  /** The months in which he lays a new lot on the grass. The last one still dries in November. */
  months: [3, 4, 5, 6, 7, 8, 9, 10],
  /** One lot: what goes in, how many months it dries and burns, and what comes out. */
  needs: { clay: LOAD, wood: LOAD / 4 } as Partial<Record<Good, number>>,
  takes: 2 / 3,
  gives: LOAD,
  /** With so many in the town, and no work that waits for them, he leaves the clay to the potters. */
  most: 6 * LOAD,
};
/** The most of a full year, in loads. */
export const BRICKS_A_YEAR = Math.round((BRICKS.months.length / BRICKS.takes) * (BRICKS.gives / LOAD));

/** A town that built over the last way to its rock could never finish a great work. So each map has a partner with some blocks: too few
 * and too dear to live from, and not the one who buys ours. */
const STONE_LOADS = 2;
/** Marble comes from Luna, by way of Pisae. On the lake Clavenna has some from Musso, for a town that does not cut its own, and
 * Mediolanum buys what we cut. Loads a year. Bronze goes one way only, so nobody can trade it in circles. */
const BRICK_TRADE: Partial<Record<Partner, Pick<PartnerDef, 'buys' | 'sells'>>> = {
  pisae: { buys: {}, sells: { brick: 6, bronze: 4, stone: STONE_LOADS, marble: 6 } },
  cortona: { buys: { brick: 4 }, sells: {} },
  mediolanum: { buys: { brick: 4, marble: 2 }, sells: { bronze: 4 } },
  clavenna: { buys: {}, sells: { brick: 6, stone: STONE_LOADS, marble: 2 } },
};
const known = new WeakMap<Record<Partner, PartnerDef>, Record<Partner, PartnerDef>>();
/** The same partners, who know bricks and bronze too. The same table each time. */
export function withBrickTrade(partners: Record<Partner, PartnerDef>): Record<Partner, PartnerDef> {
  let all = known.get(partners);
  if (!all) {
    all = Object.fromEntries(
      (Object.entries(partners) as [Partner, PartnerDef][]).map(([partner, def]) => {
        const more = BRICK_TRADE[partner];
        return [
          partner,
          { ...def, buys: { ...def.buys, ...more?.buys }, sells: { ...def.sells, ...more?.sells } },
        ];
      }),
    ) as Record<Partner, PartnerDef>;
    known.set(partners, all);
  }
  return all;
}

/** What a new town builds with bricks, where an older one takes plates or clay: the pipes of the aqueduct, the market hall and the
 * roofs of the temples. The answer stays with the building: see "brick" of Work in types.ts. */
const TAKES_THE_PLACE: Partial<Record<Kind, { good: Good; stages?: string[] }>> = {
  aqueduct: { good: 'pottery' },
  marketHall: { good: 'pottery' },
  temple: { good: 'clay', stages: ['roof'] },
  ...Object.fromEntries(GOD_IDS.map((god) => [god, { good: 'clay', stages: ['godRoof'] }])),
};
export const isBrickWork = (kind: Kind) => kind in TAKES_THE_PLACE;
/** The same stages with bricks in the bill. */
export function inBrick(kind: Kind, stages: StageDef[]): StageDef[] {
  const old = TAKES_THE_PLACE[kind];
  if (!old) return stages;
  return stages.map((stage) => {
    const units = stage.goods[old.good];
    if (!units || (old.stages && !old.stages.includes(stage.id))) return stage;
    const { [old.good]: _gone, ...others } = stage.goods;
    return { ...stage, goods: { brick: units, ...others } as Stock };
  });
}
