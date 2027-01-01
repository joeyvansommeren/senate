// The words that the files of a saga use for what can be counted, beside those of a scenario, and the names of what belongs to a
// later step. A writer who asks for one of those hears that the game cannot do it yet, and not that he wrote it wrong.

import type { Good, Kind } from '../../sim/types';
import { BUILDINGS } from '../buildings';
import { GOD_IDS, type God } from '../gods';
import { ALL_GOODS } from '../goods';
import { isGreat } from '../greatWorks';
import { POST_KINDS } from '../posts';
import type { ScenarioMeasure } from '../scenarios/form';
import { BUILDING_NAMES } from '../text/rules';

const SIMPLE: Record<string, ScenarioMeasure> = {
  'people in Decent homes': 'people:2',
  'people in Comfortable homes': 'people:3',
  'partners this year': 'partners',
  'left over in a year': 'leftOver',
  'great domus': 'greatHouses',
  'great works finished': 'greatWorks',
  'ships of our own': 'ownShips',
  'homes in Fine places': 'quietFine',
  'homes with three foods': 'threeFoods',
  'goods aside': 'aside:all',
  'streets to water': 'waterStreet',
};
const KINDS = (Object.keys(BUILDINGS) as Kind[]).filter((kind) => kind !== 'plot');
const many = (name: string) =>
  name.endsWith('s') ? name : name.endsWith('y') ? `${name.slice(0, -1)}ies` : `${name}s`;
/** "food shops", "quarries", "salt pans". */
const BUILT = new Map(KINDS.map((kind) => [many(BUILDING_NAMES[kind].toLowerCase()), kind]));
export const isKind = (name: string): name is Kind => (KINDS as string[]).includes(name);
export const isGood = (name: string): name is Good => (ALL_GOODS as string[]).includes(name);
export const isGodName = (name: unknown): name is God => (GOD_IDS as readonly unknown[]).includes(name);

/** Built in parts that the player starts one by one. A bakery stands at once. */
const IN_STAGES: Kind[] = ['conduit', 'aqueduct', 'marketHall', 'slip', 'theatre', 'temple', ...POST_KINDS];
const hasStages = (kind: Kind) => IN_STAGES.includes(kind) || isGodName(kind) || isGreat(kind);

/** What this name counts, or nothing if nobody knows it. */
export function sagaMeasure(name: string): ScenarioMeasure | undefined {
  if (Object.hasOwn(SIMPLE, name)) return SIMPLE[name];
  const [, work] = /^(.+) stages$/.exec(name) ?? [];
  if (work && isKind(work) && hasStages(work)) return `stages:${work}`;
  const kind = BUILT.get(name);
  return kind && `built:${kind}`;
}
export const SAGA_NAMES = [...Object.keys(SIMPLE), 'port stages', ...BUILT.keys()];

/** The same in the braces of a text: "{fishMade}", "{portStages}", "{aside}". */
const IN_TEXT: Record<string, ScenarioMeasure> = {
  aside: 'aside:all',
  decentPeople: 'people:2',
  comfortablePeople: 'people:3',
  partnersThisYear: 'partners',
  leftOver: 'leftOver',
};
export function measureInText(name: string): ScenarioMeasure | undefined {
  if (Object.hasOwn(IN_TEXT, name)) return IN_TEXT[name];
  const [, good] = /^(\w+)Made$/.exec(name) ?? [];
  if (good && isGood(good)) return `made:${good}`;
  const [, kind] = /^(\w+)Stages$/.exec(name) ?? [];
  return kind && isKind(kind) ? `stages:${kind}` : undefined;
}

/** What plan 40 promises for a later step. */
export const NOT_YET: Record<string, string> = {
  channel: 'The channel of the river comes with step 9.',
  toll: 'A toll comes with step 9.',
  'partner takes first': 'A toll comes with step 9.',
  'away stock': 'The cost of a scar is not decided yet.',
  'away debt': 'The cost of a scar is not decided yet.',
  mole: 'The cost of a scar is not decided yet.',
  'light burns': 'Counts of the light come with step 10.',
  'dark nights': 'Counts of the light come with step 10.',
  'wood at the light': 'Counts of the light come with step 10.',
  'sent home': 'Goods for the town at home come with step 8.',
  'stone sent home': 'Goods for the town at home come with step 8.',
  'wood sent home': 'Goods for the town at home come with step 8.',
  'away families': 'Families in the other town come with step 8.',
  helpers: 'Help from the other town comes with step 8.',
  'low homes safe': 'Raised homes come with step 9.',
  'forester reach': 'A longer way for carts comes with step 8.',
  flood: 'A flood on a day of the story comes with step 9.',
  'dry grain': 'The great water comes with step 9.',
  'dry granaries': 'The great water comes with step 9.',
  'low doors': 'The great water comes with step 9.',
  war: 'The war comes later.',
};
export const TEXTS_NOT_YET = ['sentHome', 'stoneSentHome', 'woodSentHome', 'darkNights'];
