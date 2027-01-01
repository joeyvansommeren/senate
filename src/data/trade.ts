// Who trades with a town in free play. Prices of the goods are in goods.ts, the merchant of the episodes in episodes/.
import type { Good, GuestPartner, HomePartner, MapDef, Partner, TradeOrder } from '../sim/types';
import { isBlock, LOAD } from './goods';
import type { PostKind, Vessel } from './posts';
import { PARTNER_NAMES } from './text/rules';

export interface PartnerDef {
  /** The most loads a year that he buys from the town, and that he sells to it. */
  buys: Partial<Record<Good, number>>;
  sells: Partial<Record<Good, number>>;
  /** The day of the month on which his cart comes through the gate, in ticks. */
  comes: number;
  /** He sends a barge when there is a quay. */
  hasBarge: boolean;
  /** He comes only to the inn at the gate, or only to a port: see posts.ts. */
  guest?: PostKind;
  /** What he sends over the water. A barge if nothing else stands here. */
  vessel?: Vessel;
  /** No road leads from him to this town: without a quay, and in winter, he does not come at all. */
  onlyBoat?: true;
}
/** Those who come to an inn or a port. What they want is what the people of the map do not buy enough of. */
const GUEST_DEFS: Record<GuestPartner, PartnerDef> = {
  volaterrae: {
    buys: { pottery: 4, cloth: 3, beans: 6, wine: 2, fish: 8 },
    sells: {},
    comes: 143,
    hasBarge: false,
    guest: 'gateInn',
  },
  perusia: {
    buys: { pottery: 3, cloth: 3, fish: 6, oil: 2 },
    sells: { wool: 6 },
    comes: 563,
    hasBarge: false,
    guest: 'gateInn',
  },
  luca: {
    buys: { pottery: 4, wool: 6 },
    sells: { beans: 6 },
    comes: 563,
    hasBarge: false,
    guest: 'gateInn',
  },
  bononia: {
    buys: { pottery: 4, cloth: 3, oil: 2 },
    sells: { pork: 6 },
    comes: 563,
    hasBarge: false,
    guest: 'gateInn',
  },
  ticinum: {
    buys: { pottery: 4, oil: 2 },
    sells: {},
    comes: 143,
    hasBarge: false,
    guest: 'gateInn',
  },
  bergomum: {
    buys: { pottery: 3, cloth: 3, fish: 6 },
    sells: { wool: 6 },
    comes: 563,
    hasBarge: false,
    guest: 'gateInn',
  },
  puteoli: {
    buys: { pottery: 10, cloth: 4, wine: 4 },
    sells: {},
    comes: 203,
    hasBarge: true,
    guest: 'port',
    vessel: 'coaster',
  },
  massilia: {
    buys: { pottery: 8, cloth: 4, wool: 6, oil: 4 },
    sells: { wood: 6 },
    comes: 623,
    hasBarge: true,
    guest: 'port',
    vessel: 'coaster',
  },
  utica: {
    buys: { pottery: 4, oil: 2 },
    sells: { grain: 48 },
    comes: 63,
    hasBarge: true,
    guest: 'port',
    vessel: 'grainship',
  },
  florentia: {
    buys: { pottery: 6, cloth: 4, fish: 4, oil: 2 },
    sells: { beans: 6 },
    comes: 283,
    hasBarge: true,
    guest: 'port',
  },
  // The valleys behind the pass have wool and no potter.
  raetia: {
    buys: { pottery: 8, cloth: 4, grain: 12, oil: 2, wine: 2 },
    sells: { wool: 6 },
    comes: 283,
    hasBarge: true,
    guest: 'port',
  },
};
/** On a map that names nobody else. */
const PARTNERS: Partner[] = ['pisae', 'cortona'];
/** The partners of a map, in the order of the trade page. */
export const partnersOf = ({ partners = PARTNERS }: Pick<MapDef, 'partners'>) => partners;
export const PARTNER_DEFS: Record<Partner, PartnerDef> = {
  pisae: {
    buys: { pottery: 4, cloth: 3, wool: 6, wine: 2 },
    sells: { grain: 36, fish: 12 },
    comes: 3,
    hasBarge: true,
  },
  cortona: {
    buys: { pottery: 4, cloth: 3, pork: 6, fish: 12, grain: 12, oil: 2 },
    sells: { beans: 12, wood: 12 },
    comes: 423,
    hasBarge: false,
  },
  // For a town on the lake below the Alps. The plain has wheat and pigs, the mountain valleys have wood and beans, and
  // never enough bread.
  mediolanum: {
    buys: { pottery: 5, cloth: 3, wool: 6, fish: 12, oil: 2 },
    sells: { grain: 36, pork: 12 },
    comes: 3,
    hasBarge: false,
  },
  clavenna: {
    buys: { pottery: 3, cloth: 3, pork: 6, grain: 12, wine: 2 },
    sells: { beans: 12, wood: 12 },
    comes: 423,
    hasBarge: true,
  },
  ...GUEST_DEFS,
};
/** Who has always traded with this map. Only they write letters, ask for the order of the year and send news. */
export const homePartnersOf = (map: Pick<MapDef, 'partners'>) =>
  partnersOf(map).filter((one): one is HomePartner => !PARTNER_DEFS[one].guest);
/** A farmhouse with three crops can have more beans than its town eats. Then one partner of each map buys some of them, and
 * not the one who sells beans. An older town, a scenario and the story keep the partners that they know. */
const BEANS = { buyers: ['pisae', 'mediolanum'] as Partner[], loads: 6 };
/** The same two bring so many loads of silver a year, to a town whose mint can strike it. */
const SILVER_LOADS = 2;
export const FIELD_PARTNERS = Object.fromEntries(
  (Object.entries(PARTNER_DEFS) as [Partner, PartnerDef][]).map(([partner, def]) => [
    partner,
    BEANS.buyers.includes(partner)
      ? {
          ...def,
          buys: { ...def.buys, beans: BEANS.loads },
          sells: { ...def.sells, silver: SILVER_LOADS },
        }
      : def,
  ]),
) as Record<Partner, PartnerDef>;

/** Where the brewer stays, Clavenna takes his beer on over the pass. */
export const BEER_PARTNERS: Record<Partner, PartnerDef> = {
  ...FIELD_PARTNERS,
  clavenna: { ...FIELD_PARTNERS.clavenna, buys: { ...FIELD_PARTNERS.clavenna.buys, beer: 2 } },
};

/** Who sells grain on this map. */
export const grainSellerOf = (map: Pick<MapDef, 'partners'>) =>
  partnersOf(map).find((one) => PARTNER_DEFS[one].sells.grain) ?? partnersOf(map)[0];
/** Puts the partners of a map into a line: {first}, {second}, {grain} for who sells grain, {barge} for who has one. */
export function withPartners(map: Pick<MapDef, 'partners'>, line: string): string {
  const partners = partnersOf(map);
  const who: Record<string, Partner | undefined> = {
    first: partners[0],
    second: partners[1],
    grain: grainSellerOf(map),
    barge: partners.find((one) => PARTNER_DEFS[one].hasBarge),
  };
  return line.replace(
    /\{(first|second|grain|barge)\}/g,
    (_, name) => PARTNER_NAMES[who[name] ?? partners[0]],
  );
}
/** Loads a year that the town may sell to all partners together. A larger town draws more merchants. */
export const EXPORT_STEPS = [
  { people: 0, loads: 6 },
  { people: 350, loads: 12 },
  { people: 600, loads: 18 },
  { people: 900, loads: 24 },
];

/** Units that come and that go with one visit. */
export const OX_CART = 2 * LOAD;
export const BARGE = 4 * LOAD;
/** The barge takes the place of the ox cart in these months. */
export const BARGE_MONTHS = [3, 10];

/** Food for so many months of all homes stays in the town, whatever the orders say. */
export const FOOD_KEPT_MONTHS = 3;

/** Before the player says anything. */
export const NO_TRADE: TradeOrder = { kind: 'none', loads: 0 };
/** The most loads that the player can write in an order. */
export const MOST_IN_ORDER = 60;

/** Who buys stone: on each map one of its partners. One block fills his whole cart, and a small town gets four visits. */
export const STONE_TRADE = {
  partners: ['cortona', 'mediolanum'] as Partner[],
  people: 600,
  small: 4,
  loads: 8,
};
export const exportRoom = (good: Good, free: number) =>
  isBlock(good) ? (free === OX_CART ? LOAD : 0) : free;
export const exportSpace = (good: Good, units: number) => (isBlock(good) ? OX_CART : units);

/** One small heavy box under the seat: it takes no room from the grain on the same cart. Else a town that buys grain on each visit
 * would wait for its silver for ever. */
export const IN_A_BOX: Good[] = ['silver'];
/** Wine, oil and beer go in places of their own on the barge and the cart, two loads each for a partner. They do not count for the
 * loads that a town of this size may sell: else a town that sells all its pottery could never sell a jar. Fish sauce stands beside them, and
 * bars of iron lie flat under all of it. */
export const JARS: Good[] = ['wine', 'oil', 'beer', 'sauce', 'iron'];
