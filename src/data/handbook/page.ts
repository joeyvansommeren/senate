import { GOD_IDS } from '../gods';
import type { ModeRules } from '../modes';
import { MONTH_NAMES } from '../text/rules';

export interface Page {
  id: string;
  chapter: string;
  title: string;
  /** A name on a sprite sheet, never a second copy of the picture. */
  picture?: string;
  scope?: string;
  /** A drawing made from the same ground and sprites as the town. */
  scene?: string;
  caption?: string;
  ladder?: { id: string; picture: string; title: string; capacity: string; rows: string[][] }[];
  intro: string;
  paragraphs?: string[];
  facts?: string[][];
  headings?: number[];
  tip?: string;
  quote?: string;
  speaker?: string;
  more?: string[];
  find?: string;
}

// These keys belong to the parallel additions to free play. An absent switch means off.
type Switch = 'vines' | 'coin' | 'gold' | 'barley' | 'beer' | 'drought' | 'snow' | 'flood' | 'storm';
export type Rules = ModeRules & {
  pleasant?: boolean;
  fuel?: boolean;
  /** The bills of this town ask for bricks. */
  bricks?: boolean;
  twoWinters?: boolean;
  stern?: boolean;
  calm?: boolean;
  /** Raids may come to this town. */
  raids?: boolean;
  /** And over the water too. */
  seaRaids?: boolean;
  upkeep?: number;
} & Partial<Record<Switch, boolean>>;
const required: Record<string, keyof Rules> = {
  ...Object.fromEntries(GOD_IDS.map((god) => [god, 'gods' as const])),
  stranger: 'gods',
  shieldshop: 'raids',
  warsmithy: 'raids',
  armoury: 'raids',
  drillfield: 'raids',
  surgeon: 'raids',
  horseyard: 'raids',
  signaltower: 'raids',
  engineyard: 'raids',
  shipshed: 'seaRaids',
  slip: 'ships',
  port: 'posts',
  gateInn: 'posts',
  pedlar: 'posts',
  iron: 'iron',
  ironworks: 'iron',
  ironOre: 'iron',
  shellfish: 'shore',
  salt: 'shore',
  sauce: 'shore',
  shorehut: 'shore',
  oysterbed: 'shore',
  weir: 'shore',
  pans: 'shore',
  sauceyard: 'shore',
  stone: 'stone',
  vegetables: 'water',
  kitchenGarden: 'water',
  wine: 'vines',
  oil: 'vines',
  barley: 'barley',
  beer: 'beer',
  quarry: 'stone',
  farmhouse: 'fields',
  pump: 'fields',
  marketHall: 'bigTown',
  largeBaths: 'bigTown',
  aqueduct: 'bigTown',
  theatre: 'theatre',
  winePress: 'vines',
  olivePress: 'vines',
  mint: 'coin',
  clerks: 'taxes',
  taxes: 'taxes',
  prices: 'prices',
  silver: 'silver',
  brewhouse: 'beer',
  brickyard: 'brick',
  camp: 'greatWorks',
  greatBronze: 'greatWorks',
  greatTemple: 'greatWorks',
  circus: 'greatWorks',
  greatArch: 'greatWorks',
  peaceAltar: 'greatWorks',
  lighthouse: 'greatWorks',
  greatSundial: 'greatWorks',
  roundTomb: 'greatWorks',
  library: 'greatWorks',
  forum: 'greatWorks',
  amphitheatre: 'greatWorks',
  colosseum: 'greatWorks',
  greatCircus: 'greatWorks',
  fountainWall: 'greatWorks',
  master: 'greatWorks',
  brick: 'brick',
  bronze: 'brick',
  marble: 'brick',
  goldWasher: 'gold',
  patron: 'patron',
  elite: 'elite',
  goldSand: 'gold',
  'gold-sand': 'gold',
  ox: 'pit',
  pit: 'pit',
  rockField: 'pit',
  stoneFull: 'pit',
  vineRow: 'vines',
  oliveTree: 'vines',
  hillVines: 'vines',
  winterRoad: 'levels',
  drySpring: 'drought',
  rainBack: 'drought',
  snow: 'snow',
  storm: 'storm',
  stormOver: 'storm',
  riverRises: 'flood',
  riverGone: 'flood',
  mixedLoaf: 'barley',
  barleyLeft: 'barley',
  brewer: 'beer',
  'dry-spring': 'drought',
  beerMule: 'beer',
  firstBeer: 'beer',
  farmer: 'fields',
  porter: 'porters',
  news: 'news',
  favours: 'favours',
  visits: 'visits',
};
export const burnsWood = (rules: Rules) => rules.bigTown && rules.fuel !== false;
export function enabled(rules: Rules, key: string): boolean {
  const flag = required[key];
  if (flag === 'patron' || flag === 'elite') return !!rules[flag] && enabled(rules, 'wine');
  if (flag === 'pit') return !!rules.pit && rules.stone;
  if (flag === 'vines' || flag === 'barley' || flag === 'drought')
    return !!rules[flag] && rules.water && rules.fields;
  // Any town with barley may read about the brewer before he comes.
  if (flag === 'beer') return !!rules.beer || enabled(rules, 'barley');
  if (flag === 'fields') return rules.water && rules.fields;
  return !flag || !!rules[flag];
}
export const keys = <T extends object>(table: T) => Object.keys(table) as (keyof T & string)[];
export const months = (list: readonly number[]) => list.map((n) => MONTH_NAMES[n - 1]).join(', ');
export const span = (list: readonly number[]) =>
  [MONTH_NAMES[list[0] - 1], MONTH_NAMES[list.at(-1)! - 1]].join(' to ');
export const links = /\[([^\]|]+)(?:\|([^\]]+))?\]/g;
export function references(page: Page) {
  return [
    ...(page.more ?? []),
    ...(page.ladder?.map((step) => step.id) ?? []),
    ...[
      page.intro,
      ...(page.paragraphs ?? []),
      ...(page.facts?.flat() ?? []),
      ...(page.ladder?.flatMap((step) => step.rows.flat()) ?? []),
      page.caption ?? '',
      page.tip ?? '',
    ].flatMap((s) => Array.from(s.matchAll(links), (m) => m[1])),
  ];
}
export const building = (kind: string, stage = 1) => `${kind}_${stage}_0_0`;
export const person = (name: string, side = 0) => `P${name}_0_${side}`;
