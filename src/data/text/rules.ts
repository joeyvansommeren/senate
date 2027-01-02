// Names, and the words for why something does not work. The rules use these.

import type { Good, Kind, Partner, StaffGroup } from '../../sim/types';
import type { PieceKind } from '../beauty';
import { LOAD } from '../goods';
import { HOURS, STAKES_FROM, TOMB } from '../greatWorks';
import { IRON } from '../iron';
import { FISHING, HERDS } from '../land';
import { INN_REACH } from '../posts';
import { OYSTERS, PANS, WADERS, WEIR } from '../shore';
import { TERRAIN } from '../terrain';
import { FIELD_NAMES } from './fieldWater';
import { plural } from './format';
import { GOD_PLACE, TEMPLE_NAMES } from './gods';
import { loadCount, loadsOf } from './ui';

// ---------- names ----------
export const BUILDING_NAMES: Record<Kind, string> = {
  plot: 'House plot',
  patron: 'Town house',
  elite: 'Domus plot',
  well: 'Well',
  fountain: 'Fountain',
  shrine: 'Shrine',
  baths: 'Baths',
  store: 'Store',
  food: 'Food shop',
  goods: 'Pottery shop',
  yard: "Builders' yard",
  watch: 'Watch post',
  kiln: 'Kiln',
  family: 'Your house',
  claypit: 'Clay pit',
  quarry: 'Quarry',
  forester: 'Forester',
  granary: 'Granary',
  farm: 'Farm',
  bakery: 'Bakery',
  beans: 'Bean field',
  farmhouse: 'Farmhouse',
  pump: 'Water wheel',
  winePress: 'Wine press',
  olivePress: 'Olive press',
  pigs: 'Pig hut',
  sheep: 'Sheepfold',
  landing: 'Landing',
  quay: 'Quay',
  weaver: 'Weaver',
  brewhouse: 'Brewhouse',
  shieldshop: 'Shield maker',
  warsmithy: 'Smithy',
  armoury: 'Armoury',
  drillfield: 'Drill field',
  surgeon: 'Surgeon',
  horseyard: 'Horse yard',
  signaltower: 'Signal tower',
  engineyard: 'Engine yard',
  shipshed: 'Ship shed',
  brickyard: 'Brickyard',
  camp: "Builders' camp",
  greatBronze: 'The great bronze',
  greatTemple: 'The great temple',
  circus: 'The circus',
  greatArch: 'The great arch',
  peaceAltar: 'The altar of peace',
  lighthouse: 'The lighthouse',
  greatSundial: 'The great sundial',
  roundTomb: 'The round tomb',
  library: 'The library',
  forum: 'The basilica',
  amphitheatre: 'The amphitheatre',
  colosseum: 'The Colosseum',
  greatCircus: 'The great circus',
  fountainWall: 'The wall of fountains',
  slip: 'Shipyard',
  port: 'Port',
  gateInn: 'Gate inn',
  shorehut: 'Gatherers’ hut',
  oysterbed: 'Oyster bed',
  weir: 'Weir',
  pans: 'Salt pans',
  sauceyard: 'Fish sauce yard',
  ironworks: 'Ironworks',
  conduit: 'Old conduit',
  temple: 'Temple of Ceres',
  ...TEMPLE_NAMES,
  aqueduct: 'Aqueduct',
  marketHall: 'Market hall',
  theatre: 'Theatre',
  goldWasher: 'Gold washers',
  mint: 'Mint',
  clerks: 'Clerks’ house',
  largeBaths: 'Large baths',
};
/** The name inside a sentence. A god keeps the capital, and "The great arch" keeps its "the" for the sentence. */
export const inSentence = (kind: Kind) => {
  const name = BUILDING_NAMES[kind].replace(/^The /, '');
  return name[0].toLowerCase() + name.slice(1);
};
/** The names that speak of more than one thing: the baths have, the salt pans have. */
const MANY: Kind[] = ['baths', 'largeBaths', 'pans', 'goldWasher'];
/** "has" with a building, or another word that changes with more than one. */
export const verbOf = (kind: Kind, one: string, many: string) => (MANY.includes(kind) ? many : one);
/** "a well", "an aqueduct", "baths". */
export const aBuilding = (kind: Kind) => {
  const name = inSentence(kind);
  return MANY.includes(kind) ? name : `${/^[aeio]/.test(name) ? 'an' : 'a'} ${name}`;
};
/** Why a home has no clean air. */
export const SMOKE_FROM = (kind: Kind) =>
  `${kind === 'quarry' ? 'The dust' : 'The smoke'} of the ${inSentence(kind)} comes in.`;
export const QUALITY_NAMES = ['Bare', 'Plain', 'Decent', 'Comfortable', 'Handsome'];
export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const GOOD_NAMES: Record<Good, string> = {
  grain: 'Grain',
  bread: 'Bread',
  beans: 'Beans',
  vegetables: FIELD_NAMES.vegetables,
  barley: 'Barley',
  pork: 'Pork',
  fish: 'Fish',
  clay: 'Clay',
  stone: 'Stone',
  wood: 'Wood',
  pottery: 'Pottery',
  wool: 'Wool',
  cloth: 'Cloth',
  wine: 'Wine',
  oil: 'Oil',
  beer: 'Beer',
  brick: 'Bricks',
  bronze: 'Bronze',
  marble: 'Marble',
  iron: 'Iron',
  shellfish: 'Shellfish',
  salt: 'Salt',
  sauce: 'Fish sauce',
  silver: 'Silver',
};
export const PARTNER_NAMES: Record<Partner, string> = {
  pisae: 'Pisae',
  cortona: 'Cortona',
  mediolanum: 'Mediolanum',
  clavenna: 'Clavenna',
  volaterrae: 'Volaterrae',
  perusia: 'Perusia',
  luca: 'Luca',
  bononia: 'Bononia',
  ticinum: 'Ticinum',
  bergomum: 'Bergomum',
  puteoli: 'Puteoli',
  massilia: 'Massilia',
  utica: 'Utica',
  florentia: 'Florentia',
  raetia: 'Raetia',
};
export const STAFF_GROUP_NAMES: Record<StaffGroup, string> = {
  food: 'Food',
  stores: 'Stores',
  works: 'Great works',
  workshops: 'Workshops',
  services: 'Services',
};

// ---------- why something is not possible ----------
export const GROUND_REASON: Record<number, string> = {
  [TERRAIN.wood]: 'A tree stands here',
  [TERRAIN.rock]: 'A rock stands here',
  [TERRAIN.mountain]: 'Mountain rock',
  [TERRAIN.tower]: 'The tower stands here',
  [TERRAIN.clay]: 'This is clay',
  [TERRAIN.farmland]: 'This is farmland',
  [TERRAIN.water]: 'Deep water',
  [TERRAIN.fish]: 'Deep water',
  [TERRAIN.sea]: 'Sea water',
  [TERRAIN.ford]: 'A ford takes only streets',
  [TERRAIN.marsh]: 'Marsh ground',
};

export const PLACE_PROBLEMS = {
  unlinked: 'These streets do not meet',
  field: 'Needs farmland under every corner',
  sand: 'Needs sand under every corner',
  sandAndStreet: 'Needs sand under every corner, and a street beside it',
  rockFace: 'Quarry rock must stay here',
  fixed: 'This must stay here',
  nothing: 'Nothing here to remove',
  occupied: 'A building stands here',
  crop: 'A crop grows here',
  road: 'A street runs through here',
  district: 'Already in another district',

  outside: 'Outside the map',
  closed: 'This building is not available here',
  limit: 'No plot for one more rich family',
  noChannel: 'No channel from a free spring',
  well: 'Needs a well or the lake near',
  oldTower: 'Mend the Old conduit first',
  spring: 'A spring rises here',
  arches: 'An aqueduct stands here',
  taken: 'This place is taken',
  terrain: 'You cannot build here',
  onClay: 'Beside clay, not on it',
  slope: 'The ground is not flat',
  street: 'Put it next to a street',
  tower: 'No water reaches this place',
  water: (needs: number, left: number) => `Needs ${needs} water. ${left} left`,
  money: (cost: number, coins: number) => `Costs ${cost}. You have ${coins}`,
  clay: 'It must touch the clay',
  noRock: 'No rock field within reach',
  pit: 'The rock is cut away here',
  rock: 'Needs level ground with exposed rock',
  spent: 'This rock face is empty',
  trees: (needs: number, within: number) => `Needs ${needs} trees within ${within} tiles`,
  oneMint: 'The town has a mint already',
  oneWasher: 'The town has a hut for gold washers',
  noSand: 'Needs a slow stretch of the stream',
  drinksBelow: 'An aqueduct drinks this water below',
  oneTheatre: 'The town has a theatre already',
  bankForSeats: 'Needs level ground or one rise',
  one: 'One temple is enough',
  notThisLand: 'Not in this land',
  overStreet: 'Stands over a straight street',
  atGate: 'Too close to the gate',
  inSmoke: 'Too much smoke here',
  quayFar: `Needs a quay within ${HOURS.quay} tiles, with a way to the sea`,
  graveNear: `A grave lies here. Homes stand at least ${TOMB.away} tiles from it`,
  homesNear: `A grave lies at least ${TOMB.away} tiles from the homes`,
  openWater: 'Stands in the open sea or a lake, with one side at the shore',
  oneWork: 'The town has one already',
  pigOaks: 'Our pigs live under these oaks',
  lastTrees: 'A woodman needs these trees',
  dianaTrees: 'Diana looks at these trees',
  stakes: `The town needs ${STAKES_FROM} people for this`,
  sameGod: GOD_PLACE.same,
  dry: 'No water. Mend the Old conduit',
  bank: 'Needs a bank beside deep water',
  shore: 'Needs open deep water before it',
  portRiver: 'Ships from the sea cannot come here. Build at the coast',
  portNarrow: 'Too narrow. Build at the lake',
  portWide: 'Too narrow. Build at the wide river',
  portBoth: 'Ships from the sea cannot come here. Build at the coast or at the wide river',
  frontDry: 'The front must stand in the water',
  backWet: 'The back must stand on dry ground',
  highBank: 'The bank is too high',
  pool: 'No boat can leave this pool',
  stream: 'This stream is too small',
  noShipWay: 'No way out for ships',
  launch: 'Hulls of the yard go down here',
  notSalt: 'Oysters need salt water',
  cutsWater: 'The pier would close the way of other boats',
  river: `Needs a river at most ${WEIR.widest} tiles wide, from bank to bank`,
  flats: `Needs ${WADERS.tiles} tiles of low water at a bank within ${WADERS.within} tiles`,
  seaNear: `Needs sand within ${PANS.sea} tiles of the sea`,
  hut: `Needs a gatherers’ hut within ${OYSTERS.within} tiles`,
  beds: `The people of this hut look after ${OYSTERS.most} beds at the most`,
  oreRock: 'Black rock stands here. Nobody builds on it',
  ore: `Needs ore within ${IRON.within} tiles that nobody else works`,
  onePort: 'The town has a port already',
  oneInn: 'The town has an inn at the gate already',
  farFromGate: `Needs a street within ${INN_REACH} steps of the gate`,
  noExit: 'No barge route out to sea',
  fish: `No fish within ${FISHING.farSteps} steps`,
  oaks: `No free oak within ${HERDS.pigs.within} tiles`,
  meadow: `No free meadow within ${HERDS.sheep.within} tiles`,
};
export const TROUBLE = {
  gate: 'No street leads to the gate',
  street: 'No street touches it',
  round: 'Touches no round',
  workers: (jobs: number) => `Needs ${jobs} ${plural(jobs, 'worker', 'workers')}`,
  store: (reach: number) => `No store within ${reach} tiles`,
  granary: (reach: number) => `No Granary within ${reach} steps`,
  site: 'The builders are at work',
  dry: 'No water comes here',
  paused: 'You stopped the work here',
  fields: 'The workers are in the fields. The work waits',
};

/** 60 units -> 3 loads. */
export const loads = (units: number) => {
  const n = Math.ceil((units / LOAD) * 10) / 10;
  return `${n} ${n === 1 ? 'load' : 'loads'}`;
};
/** What a building waits for when it has its workers. */
export const WAITING = {
  /** The pottery shop, when its homes still miss what has to be built. */
  noHome: 'No home on its round is ready for pottery',
  goods: (good: Good) => `Waits for ${GOOD_NAMES[good].toLowerCase()}`,
  stage: (lacking: [good: Good, units: number][]) =>
    `Waits for ${lacking.map(([good, units]) => `${loads(units)} of ${GOOD_NAMES[good].toLowerCase()}`).join(' and ')}`,
  food: 'Waits for bread or grain',
  /** In free play it sells more than these two. */
  anyFood: 'Waits for food',
  bread: 'The town has bread enough',
  beer: 'The town has beer enough',
  /** An order of the player stands in the way, so the sentence names the place. */
  refuses: (keeper: Kind, good: Good) =>
    `The ${inSentence(keeper)} refuses ${GOOD_NAMES[good].toLowerCase()}`,
  full: (good: Good) => `No store has room for the ${GOOD_NAMES[good].toLowerCase()}`,
  field: 'The field rests until March',
};
/** A home that is ready to grow, in a town where the food would not last. */
export const HOME_WAITS_FOOD = 'Ready for one more floor. But the food would not last for more people.';
/** Why the next stage of a great work cannot begin. */
export const STAGE_PROBLEMS = {
  none: 'There is nothing to begin here',
  running: 'This stage has begun already',
  finished: 'It is finished',
  site: 'The place is not ready yet',
  answer: 'This stage waits for your answer',
  money: (cost: number, coins: number) => `Costs ${cost}. You have ${coins}`,
};

export const PIECE_NAMES: Record<PieceKind, string> = {
  herbs: 'Herb bed',
  roses: 'Rose bed',
  hedge: 'Box hedge',
  clippedBird: 'Box bird',
  fruitPot: 'Fruit tree in a pot',
  flowerRing: 'Flower ring',
  arbour: 'Vine arbour',
  orchard: 'Orchard court',
  trough: 'Water trough',
  pool: 'Garden pool',
  urn: 'Urn',
  wall: 'Garden wall',
  paintedWall: 'Painted wall',
  bench: 'Wooden bench',
  paving: 'Clay paving',
  plane: 'Plane tree',
  cypress: 'Cypress',
  almond: 'Flowering almond',
  kerb: 'Tree by the kerb',
  pergola: 'Pergola walk',
  crossroads: 'Crossroad shrine',
  offering: 'Offering table',
  figure: 'Clay figure of a god',
  trophy: 'Memorial',
};

export const BEAUTY_PROBLEMS = {
  honour: 'Needs a deed or finished work.',
  border: 'Draw the wall between two tiles.',
  empty: 'There is no room here.',
  straight: 'Draw a straight line.',
  free: 'Build this in free play.',
  goods: (units: number, good: 'pottery' | 'wood' | 'brick') =>
    `Short of ${loadsOf(Number(loadCount(units)))} of ${GOOD_NAMES[good].toLowerCase()}.`,
};

export const PLEASANT_REPORT = (n: number) =>
  n === 1 ? '1 home becomes Pleasant.' : `${n} homes become Pleasant.`;
