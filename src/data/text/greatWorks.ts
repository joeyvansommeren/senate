// The words of the great works, of the camp and of the masters. How they must sound stands in docs/voice/tone-of-voice.md.

import type { Kind } from '../../sim/types';
import { BUILDINGS } from '../buildings';
import { RACES } from '../circus';
import {
  type BELOW_TERRACE,
  BRONZE_BEAUTY,
  GREAT_ARCH,
  GREAT_GODS,
  MASTERS,
  type Master,
  PEACE,
} from '../greatWorks';
import { ALTAR } from '../works';
import { number } from './format';
import { GOD_NAMES, POWER_LINES } from './gods';
import { GREAT_NAMES } from './greatNames';

const WALL = BUILDINGS.fountainWall as { reach: number; maxFloors: number };
export const MASTER_NAMES: Record<Master, string> = {
  surveyor: 'The surveyor',
  sculptor: 'The sculptor',
  caster: 'The bronze casters',
  crane: 'The crane company',
  roofers: 'The roofers',
  carvers: 'The stone carvers',
  painters: 'The painters',
  pipeLayers: 'The pipe layers',
};
const ARE_MANY: Master[] = ['caster', 'roofers', 'carvers', 'painters', 'pipeLayers'];
const COUNTED: Record<number, string> = { 1: 'One is', 2: 'Two are', 4: 'Four are' };
/** In the list of what makes a place beautiful. */
export const BRONZE_BEAUTY_NAME = 'the great bronze';
export const GREAT_WORDS = {
  people: (n: number) => `Begins with ${n} people`,
  water: (needs: number, left: number) => `Needs ${needs} water. ${Math.max(0, left)} left`,
  deeds: 'Begins when the town has a deed to show',
  rank: (roman: string) => `Begins when the town is a ${roman}`,
  other: (kind: Kind) => `The camp is busy with ${GREAT_NAMES[kind]?.toLowerCase() ?? 'another work'}`,
  rest: {
    paused: 'You stopped the work here',
    noCamp: 'Needs a camp within 24 tiles',
    campSite: 'The camp is not ready yet',
    street: 'Needs a street to it',
    campStreet: 'Needs a street from the gate to the camp',
    hunger: 'They went home hungry',
    season: 'Waits for November, when the fields rest',
    coins: 'Waits for coins',
    frost: 'Frost. Lime does not set in it',
    hands: 'The camp needs 6 builders',
  },
  master: (who: Master) => `${MASTER_NAMES[who]} ${ARE_MANY.includes(who) ? 'are' : 'is'} on the road`,
  waitsFor: (n: number, good: string) =>
    `Waits for ${n} ${n === 1 ? 'load' : 'loads'} of ${good.toLowerCase()}`,
  /** The camp without a site. */
  idle: 'Nothing to build now. Nobody is paid',
  atWork: (n: number) => `${n} people at work`,
};
/** Its stages. "gives" is what the town has when the stage is done. */
export const GREAT_STAGES: Record<string, { name: string; gives: string }> = {
  bronzeGround: { name: 'The ground', gives: 'A flat square of earth for the steps.' },
  bronzeBase: { name: 'Three steps', gives: 'People sit on the steps.' },
  bronzeClay: {
    name: 'The figure in clay',
    gives: 'She stands in clay behind poles. Children come and look.',
  },
  bronzeCast: { name: 'The casting', gives: 'The clay goes piece by piece, and the bronze goes up.' },
  bronzeOpening: {
    name: 'The opening',
    gives: `The poles go. Homes within ${BRONZE_BEAUTY.reach} tiles gain beauty, the near ones most.`,
  },
  templeEarth: { name: 'The hill', gives: 'A high meadow with an altar. Somebody will fly a kite there.' },
  templeWalls: {
    name: 'Walls and stairs',
    gives: 'The wall looks finished from the street. Places near count 1 more beauty.',
  },
  templeColumns: {
    name: 'The columns',
    gives: `People come up to the altar. A shrine for ${ALTAR.maxFloors} floors within ${ALTAR.reach} steps.`,
  },
  templeTiles: { name: 'The roof', gives: 'The whole power of the god, on any ground.' },
  templeFigures: {
    name: 'The painted gable',
    gives: 'Colour on the gable, bronze on the doors, and the god in his room.',
  },
  templeFeast: {
    name: 'The god moves in',
    gives: 'A yearly feast and offerings. The old house of this god becomes an altar.',
  },
  circusTrack: {
    name: 'The track',
    gives: `Races on foot each 15 November. Homes within ${RACES.walk} steps come and stand.`,
  },
  circusWall: {
    name: 'The wall in the middle',
    gives: 'They run round it, and seven dolphins count the laps.',
  },
  circusGates: { name: 'Four gates', gives: 'Four doors open at once, for four colours with horses.' },
  circusTimber: {
    name: 'Benches of timber',
    gives: `Two sides of the town get seats, however far, and remember it ${RACES.joy.seat} months.`,
  },
  circusStone: { name: 'Rows of stone', gives: 'All four sides of the town have seats.' },
  wallBasin: { name: 'The basin', gives: 'A long basin, and a trough at its end for the donkeys.' },
  wallBricks: {
    name: 'The wall',
    gives: 'A curved wall of brick, as high as a house, with a tank behind it.',
  },
  wallColumns: { name: 'Six columns', gives: 'Marble before the brick, and figures between them.' },
  wallWater: {
    name: 'The water',
    gives: `One fountain for ${WALL.maxFloors} floors within ${WALL.reach} steps. It keeps their roofs cool, and gives fine houses their second room.`,
  },
  altarSteps: { name: 'Three steps', gives: 'A place to sit, with the sun on it until evening.' },
  altarTable: {
    name: 'The altar',
    gives: `On 30 January homes within ${PEACE.walk} steps come and stand here for a while.`,
  },
  altarWalls: {
    name: 'White walls',
    gives: `Carts pass in the evening. ${PEACE.homes} homes within ${PEACE.reach} tiles have a quiet street.`,
  },
  altarCarving: { name: 'The carving', gives: 'A long row of people, and vines below them.' },
  altarColours: { name: 'Colours', gives: 'Blue behind the people, red in the vines, and grass round it.' },
  archPiers: { name: 'Two piers', gives: 'The street stays open. Carts go between them from the first day.' },
  archVault: {
    name: 'The vault',
    gives: `New families go below it first. They bring plates for ${GREAT_ARCH.plates} months and fill two floors.`,
  },
  archReliefs: {
    name: 'Pictures in marble',
    gives: `A bridge, a kiln and a full granary. Traders pay ${GREAT_ARCH.toll} coins for each load by road.`,
  },
};
/** The sign writer, when a stage is done. The last one is a deed. */
export const GREAT_NEWS: Record<string, string> = {
  bronzeGround:
    'The ground for the bronze is flat. Two men walked over it with a cup of water and spilled nothing.',
  bronzeBase: 'Three steps stand. By noon somebody sat on them. By evening nobody could say who was first.',
  bronzeClay: 'The figure stands, in clay. My neighbour says it has her cousin’s ears. Her cousin says no.',
  bronzeCast: 'The last piece is cast. The casters took off their aprons and slept where they stood.',
  bronzeOpening: 'The poles are gone. We all looked up, and then at each other, to see if we looked right.',
  templeEarth: 'The hill is ready. Last year it was a field. An old man asked us where the field went.',
  templeWalls:
    'The walls stand. We counted fourteen steps. My aunt counted fifteen and will not go back to look.',
  templeColumns: 'The last column stands. The crane is empty, and still everybody walks round it.',
  templeTiles: 'The roof is closed. It rained the same night. We stood below and listened to it stay out.',
  templeFigures: 'The gable is painted. The painters washed in the basin, and now the basin is red.',
  templeFeast:
    'He went through the town on eight shoulders. The street was swept twice. At the stairs we changed shoulders.',
  circusTrack:
    'The track is flat. The first race was between two diggers and a dog. The dog did not know the way.',
  circusWall: 'The wall in the middle stands. Seven dolphins look over it. Children already swim on them.',
  circusGates: 'The four gates open at one pull of the rope. We pulled it eleven times, to be sure.',
  circusTimber: 'The benches are up. We all sat down together, and they held. Then we cheered the carpenter.',
  wallBasin: 'The basin is ready and dry. Eleven children have been told that it is not for them.',
  wallBricks:
    'The wall stands, curved like a hand. If you whisper at one end, your aunt hears it at the other.',
  wallColumns: 'Six columns stand before the bricks. One is a finger shorter. We have agreed to say nothing.',
  wallWater: 'At noon they opened the pipes. First came air, then a frog, and then all of the water at once.',
  altarSteps: 'Three steps, and nothing on them yet. My mother says it is finished. She sits there.',
  altarTable:
    'The table of the altar is one stone. Six people carried it, and one of them carried only advice.',
  altarWalls:
    'The walls are white. The carters came to look, took off their hats, and now they come after supper.',
  altarCarving:
    'They have carved us along the wall, walking. My husband is there without his stomach. He is pleased.',
  altarColours:
    'The altar has its colours. The painters asked for wine for the last stage. We watched where it went.',
  archPiers: 'Two piers stand beside the street. A mule stopped between them and would not say why.',
  archVault: 'The vault is closed. They took the wood away and nobody walked below it. Then a goat did.',
  archReliefs:
    'The arch is ready. The potter found himself on the left side. He has been to look four times.',
  circusStone:
    'There is a seat for every side of the town. My neighbour has scratched his name in two of them.',
};
export const GREAT_TIPS = {
  free: 'Stakes cost nothing',
  quiet: (n: number) =>
    n
      ? `Quiet streets for ${n} ${n === 1 ? 'home' : 'homes'} that ${n === 1 ? 'hears' : 'hear'} carts now`
      : 'No home near here hears a cart',
  from: (people: number) => `The work begins with ${people} people`,
  camp: (tiles: number) => `Serves works within ${tiles} tiles`,
  far: 'Too far from the stakes',
  lastRock: 'This closes the last ground for a quarry',
  trees: (n: number) => `${n} ${n === 1 ? 'tree goes' : 'trees go'} when the work begins`,
};
const BELOW: Record<(typeof BELOW_TERRACE)[number], { name: string; gives: string }> = {
  shops: { name: 'Shops', gives: 'Open arches along the street, with awnings and somebody in each.' },
  stores: {
    name: 'Store rooms',
    gives: 'Broad doors with bars, and a porter who knows what is behind them.',
  },
  green: { name: 'A planted slope', gives: 'Earth against the wall, with box, laurel and ivy.' },
};
export const GREAT_QUESTIONS: Record<
  string,
  { ask: string; answers: Record<string, { name: string; gives: string }> }
> = {
  bronzeClay: {
    ask: 'Who stands there?',
    answers: {
      wheat: {
        name: 'A woman with wheat',
        gives: 'She sold the first grain here. Everybody says it was their grandmother.',
      },
      potter: { name: 'A potter', gives: 'With clay on his arms, as he came from the wheel.' },
      god: { name: 'A god of this town', gives: 'A figure, and no temple. It takes no place for a god.' },
    },
  },
  templeEarth: {
    ask: 'Whose house is it?',
    answers: Object.fromEntries(
      GREAT_GODS.map((god) => [god, { name: GOD_NAMES[god], gives: POWER_LINES[god](1) }]),
    ),
  },
  templeWalls: { ask: 'What is below the terrace?', answers: BELOW },
  wallColumns: {
    ask: 'Where does the water come from?',
    answers: {
      river: {
        name: 'An old river',
        gives: 'He leans on one arm and pours. He looks like nobody’s uncle in particular.',
      },
      jar: {
        name: 'A woman with a jar',
        gives: 'Her jar never gets empty. The women at the basin have opinions about that.',
      },
      frogs: { name: 'Seven frogs', gives: 'Each spits in turn. The smallest one reaches the street.' },
    },
  },
  altarCarving: {
    ask: 'Who walks along the walls?',
    answers: {
      families: { name: 'The families', gives: 'A child pulls at a sleeve. Everybody knows whose child.' },
      trades: { name: 'The trades', gives: 'The baker, the potter, the woman who washes wool. In no order.' },
      fields: {
        name: 'The people of the fields',
        gives: 'With baskets, and one goose that would not stand still.',
      },
    },
  },
  archReliefs: {
    ask: 'What do we write on it?',
    answers: {
      builders: {
        name: 'Who built it',
        gives: 'All the names, down to the boy with the water. The letters are small.',
      },
      welcome: { name: 'Come in', gives: '“Come in. There is bread.” Who cannot read it smells it.' },
      year: { name: 'What we did', gives: '“We built a bridge, and it holds.” The year stands below it.' },
    },
  },
};
/** On 30 January, a line for each year. */
export const PEACE_NEWS = [
  'Today is the day of the altar. We stood there together, and nobody knew who should speak first.',
  'We brought one cake to the altar and cut it in sixty pieces. Two neighbours shared a piece. They had not spoken since June.',
  'A cold morning at the altar. The smoke went straight up, and then we all went for soup.',
  'The priest forgot a line today. A child said it for him. Nobody at the altar laughed until later.',
];
const NTH: Record<number, string> = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth' };
export const GREAT_PANEL = {
  begin: 'Begin this stage',
  staked: 'Stakes and a cord keep this ground free. They cost nothing.',
  /** What the last stage wants and no partner has. */
  later: (goods: string[]) =>
    `The opening asks for ${goods.join(' and ')}. No partner sells ${goods.length > 1 ? 'them' : 'it'}.`,
  trees: (n: number) =>
    `${n === 1 ? 'One tree stands' : `${n} trees stand`} here. The builders fell ${n === 1 ? 'it' : 'them'}, and the wood goes into the work first.`,
  finished: 'Finished',
  next: (nth: number, people: number, now: number) =>
    now >= people
      ? `There is room for a ${NTH[nth]} great work.`
      : `A ${NTH[nth]} great work can begin with ${number(people)} people.`,
  serves: (now: number, most: number) => `People from ${now} of ${most} floors fill their jars here.`,
  idle: (n: number) =>
    n
      ? `${n === 1 ? 'One small fountain has' : `${n} small fountains have`} no homes now, and ${n === 1 ? 'takes' : 'take'} water all the same.`
      : '',
  dry: 'The pipes are dry. The aqueduct brings too little water.',
  toll: `New families go below it first, with a full cart. Traders pay ${GREAT_ARCH.toll} coins for each load by road.`,
  below: 'New families go below it first, and bring a full cart.',
  quietFor: (n: number) =>
    n
      ? `${n} ${n === 1 ? 'home has' : 'homes have'} a quiet street because of it.`
      : 'No cart passes near it.',
  houseOf: (work: string, god: string) => `${work} of ${god}`,
  when: 'When we build',
  whens: { winter: 'In winter', free: 'When hands are free', first: 'First' },
  whenSays: {
    winter: 'From November to February, while the fields rest.',
    free: 'Only people without other work help the six builders.',
    first: 'It takes its hands before the workshops. The harvest still goes first.',
  },
  paid: 'Paid so far',
  price: 'Price',
  ofAll: (now: string, all: string) => `${now} of ${all}`,
  lasts: 'Time with all hands',
  left: 'Still to do',
  hands: 'Hands',
  company: (who: Master) => {
    const { people, notFree } = MASTERS[who];
    const others =
      notFree === 0
        ? 'All are free.'
        : `${COUNTED[notFree]} not free. Their pay goes to the owner of the company.`;
    return `${MASTER_NAMES[who]}: ${people} people. ${others}`;
  },
};
