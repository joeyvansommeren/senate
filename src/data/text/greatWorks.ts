// The words of the great works, of the camp and of the masters. How they must sound stands in docs/voice/tone-of-voice.md.

import type { Kind } from '../../sim/types';
import { BUILDINGS } from '../buildings';
import { RACES } from '../circus';
import { OVERFLOW } from '../fountains';
import {
  type BELOW_RING,
  type BELOW_STANDS,
  type BELOW_TERRACE,
  BRONZE_BEAUTY,
  FORUM,
  GAMES,
  GIANT_GAMES,
  GIANT_RACES,
  GREAT_ARCH,
  GREAT_GODS,
  type Great,
  HOURS,
  LIBRARY,
  LIGHT,
  MASTERS,
  type Master,
  PEACE,
  TOMB,
} from '../greatWorks';
import { ALTAR } from '../works';
import { ELITE_LEVEL_NAMES } from './eliteNames';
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
  divers: 'The divers',
  pilot: 'The pilot',
  mosaic: 'The mosaic layers',
};
const ARE_MANY: Master[] = ['caster', 'roofers', 'carvers', 'painters', 'pipeLayers', 'divers', 'mosaic'];
const COUNTED: Record<number, string> = { 1: 'One is', 2: 'Two are', 4: 'Four are' };
/** In the list of what makes a place beautiful. */
export const BRONZE_BEAUTY_NAME = 'the great bronze';
const share = (stages: number) => Math.round(FORUM.share[stages] * 100);
export const GREAT_WORDS = {
  people: (n: number) => `Begins with ${n} people`,
  noPlace: 'A giant counts for two, and the town has all its great works',
  /** The pipes of the wall would take the water of a bath that is not there yet. */
  bathDry: (left: number) =>
    `Then ${left} water is left. Baths take ${BUILDINGS.baths.water}, or ${BUILDINGS.baths.water! * OVERFLOW.takes} near it`,
  water: (needs: number, left: number) => `Needs ${needs} water. ${Math.max(0, left)} left`,
  family: `Begins when a family lives in a ${ELITE_LEVEL_NAMES[TOMB.from].toLowerCase()}`,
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
    sea: 'Waits for March. In winter no ship sails',
    quay: `Needs a quay within ${HOURS.quay} tiles, with a way to the sea`,
    hands: 'The camp needs 6 builders',
  },
  master: (who: Master) => `${MASTER_NAMES[who]} ${ARE_MANY.includes(who) ? 'are' : 'is'} on the road`,
  waitsFor: (n: number, good: string) =>
    `Waits for ${n} ${n === 1 ? 'load' : 'loads'} of ${good.toLowerCase()}`,
  /** The camp without a site. */
  idle: 'Nothing to build now. Nobody is paid',
  atWork: (n: number) => `${n} people at work`,
};
/** What each work is for, in one line: on its card, in its panel when it stands, and beside the tool. */
export const GREAT_FOR: Record<Great, string> = {
  greatBronze: 'It makes the streets around it the most beautiful of the town.',
  greatTemple: 'One god gives this town all that he can, wherever the temple stands.',
  circus: 'One day a year the whole town has something to remember.',
  greatArch: 'New families come with full carts, and traders pay a toll.',
  peaceAltar: 'Homes on a busy street sleep as well as homes on a quiet one.',
  fountainWall: 'A whole part of the town drinks here, and baths near it need half their water.',
  lighthouse: 'Boats find home in the dark, with more fish or with more trade.',
  library: 'In winter somebody reads aloud, and a home near it lacks one thing less.',
  forum: 'Builders offer their prices here, so a part of what the town pays them comes back.',
  amphitheatre: 'Once a year a whole other town comes, buys in our shops, and pays more for our goods.',
  colosseum: 'Every town that we trade with comes to us once a year.',
  greatCircus: 'People without work get it in the houses of the colours, and the guests pay them.',
  greatSundial: 'Everybody knows the hour, so people come to the baths from further away.',
  roundTomb: 'A rich family stays in this town, and gives to it each year.',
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
  lightMole: {
    name: 'The mole',
    gives: 'Stone goes into the sea for months, and then the first block stays dry. People fish from it.',
  },
  lightFoot: { name: 'The foot', gives: 'A room with a door, and the sea on three sides of it.' },
  lightFloors: {
    name: 'Three floors',
    gives: 'Each is smaller than the one below, so the wind finds less to push.',
  },
  lightFire: {
    name: 'The fire',
    gives: `Boats within ${LIGHT.reach} tiles bring a quarter more fish, or ships come in November and pay more. You choose.`,
  },
  sundialFloor: {
    name: 'The floor',
    gives: 'A pale floor of stone, as large as a small field. Children play on it.',
  },
  sundialShip: {
    name: 'The ship',
    gives: `The needle comes from Egypt, on a ship too long for the quay. Homes within ${HOURS.walk} steps come and look.`,
  },
  sundialNeedle: { name: 'Up it goes', gives: 'Thirty people pull, and one stone stands up from the floor.' },
  sundialLines: {
    name: 'The lines',
    gives: `Everybody knows the hour. People walk ${HOURS.steps} steps more to the baths, and each bath has room for a quarter more.`,
  },
  tombRing: { name: 'The ring', gives: 'A low wall of stone in a circle, and nothing in it yet.' },
  tombHill: {
    name: 'The hill',
    gives: 'Earth and grass. Children roll down it, and nobody from the family minds.',
  },
  tombRoom: { name: 'The room', gives: 'A small room behind a door of bronze, and names above it.' },
  tombGarden: {
    name: 'The garden',
    gives: `On 21 February the family eats here, and gives the town up to 200 coins. It stays longer in hard times.`,
  },
  libraryWalls: { name: 'The walls', gives: 'Plain and thick, against damp and against mice.' },
  libraryRoof: {
    name: 'The roof and the cupboards',
    gives: 'Shelves go in below the roof, in rows, with a number on each.',
  },
  libraryDoor: {
    name: 'The door',
    gives: `In the winter months homes within ${LIBRARY.walk} steps come for an evening, and somebody reads aloud.`,
  },
  libraryInside: {
    name: 'Inside',
    gives: 'A marble floor and white walls, so that one lamp is as good as three.',
  },
  libraryOpening: {
    name: 'The opening',
    gives: `Homes within ${LIBRARY.walk} steps become Handsome without new cloth, or without a third food.`,
  },
  forumSquare: {
    name: 'The square',
    gives: 'Flat stones, and room to stand and talk. Somebody always does.',
  },
  forumWalk: { name: 'The covered walk', gives: 'When it rains, the whole square moves below it.' },
  forumHall: {
    name: 'The walls of the hall',
    gives: `Builders offer their prices here. In January ${share(3)} of each 100 coins paid for building comes back.`,
  },
  forumRoof: { name: 'The roof', gives: 'High windows and a dry floor, so the winter months work too.' },
  forumOpening: {
    name: 'The opening',
    gives: `From now on ${share(5)} of each 100 coins that the town pays for building comes back each year.`,
  },
  bowlHollow: {
    name: 'The hollow',
    gives: `A bowl of earth with sand in it. On 1 May ${GAMES.strangers[1]} guests come, and athletes wrestle.`,
  },
  bowlRing: {
    name: 'The ring of seats',
    gives: `Rows all round, and a wall. ${GAMES.strangers[2]} guests come, and their town pays a tenth more for our goods for a year.`,
  },
  bowlStairs: {
    name: 'Stairs and doors',
    gives: `Four stairs, so nobody waits. ${GAMES.strangers[3]} guests come.`,
  },
  bowlAwning: {
    name: 'The awning',
    gives: `Cloth on masts against the sun. ${GAMES.strangers[4]} guests come, and stay until the evening.`,
  },
  coloGround: {
    name: 'The ground',
    gives: 'Trees and earth go, and a ditch runs round the small ring. Its day goes on.',
  },
  coloFoot: { name: 'The foot', gives: 'A paved ring that one can walk on, all the way round.' },
  coloOne1: {
    name: 'First floor, first quarter',
    gives: 'Nine arches, and room behind them. More guests come on 1 May.',
  },
  coloOne2: {
    name: 'First floor, second quarter',
    gives: 'Nine more arches. The shade goes round with the sun. More guests come on 1 May.',
  },
  coloOne3: {
    name: 'First floor, third quarter',
    gives: 'Arches on three sides. Two old men moved their bench. More guests come on 1 May.',
  },
  coloOne4: {
    name: 'First floor, fourth quarter',
    gives: 'The ring is closed on the ground. More guests come on 1 May.',
  },
  coloTwo1: {
    name: 'Second floor, first quarter',
    gives: 'New rows over the old ones. More guests come on 1 May.',
  },
  coloTwo2: {
    name: 'Second floor, second quarter',
    gives: 'Half of the ring has a second row of arches. More guests come on 1 May.',
  },
  coloTwo3: {
    name: 'Second floor, third quarter',
    gives: 'From up here one sees who bakes too late. More guests come on 1 May.',
  },
  coloTwo4: {
    name: 'Second floor, fourth quarter',
    gives: 'Two floors, all round. More guests come on 1 May.',
  },
  coloThree1: {
    name: 'Third floor, first quarter',
    gives: 'It is seen from every street now. More guests come on 1 May.',
  },
  coloThree2: {
    name: 'Third floor, second quarter',
    gives: 'Lamps in the arches, at night. More guests come on 1 May.',
  },
  coloThree3: {
    name: 'Third floor, third quarter',
    gives: 'One quarter is still open to the sky. More guests come on 1 May.',
  },
  coloThree4: {
    name: 'Third floor, fourth quarter',
    gives: 'Three floors, all round. More guests come on 1 May.',
  },
  coloTop1: {
    name: 'The top wall, one half',
    gives: 'A wall without arches, with stones that will carry the masts.',
  },
  coloTop2: { name: 'The top wall, the other half', gives: 'Now the wind stays outside.' },
  coloSand: { name: 'Wide sand, marble rows', gives: 'The sand grows, and the first rows are of marble.' },
  coloAwning: { name: 'The great awning', gives: 'Forty people pull it open, to the sound of a drum.' },
  coloOpening: {
    name: 'The opening',
    gives:
      'Every town we trade with comes on 1 May, and all of them pay a tenth more for our goods for a year.',
  },
  circLong: {
    name: 'The longer track',
    gives: 'The curve goes, and the track grows to twice its length. The races go on.',
  },
  circSide1: {
    name: 'Arches, first part',
    gives: 'Six arches on the street. More country people come to the races.',
  },
  circSide2: {
    name: 'Arches, second part',
    gives: 'One long side is closed. In summer the whole street walks in its shade.',
  },
  circSide3: { name: 'Arches, third part', gives: 'The other side begins, and the sun gets a turn on each.' },
  circSide4: { name: 'Arches, fourth part', gives: 'Both long sides stand.' },
  circHigh1: {
    name: 'High seats, first part',
    gives: 'Benches of wood over the arches, and a cloth over the wall.',
  },
  circHigh2: { name: 'High seats, second part', gives: 'One side is high from end to end.' },
  circHigh3: { name: 'High seats, third part', gives: 'Somebody up here always has nuts.' },
  circHigh4: { name: 'High seats, fourth part', gives: 'Both long sides are high.' },
  circCurve: {
    name: 'The curve and its gate',
    gives: 'The ring closes at one end, with a way in for the parade.',
  },
  circGates: {
    name: 'Eight gates, two towers',
    gives: 'Two teams for each colour. Nobody can count them in the first turn.',
  },
  circBox: {
    name: 'The box of the town',
    gives: 'A roof, four columns and the best view. The great circus opens.',
  },
  wallBasin: { name: 'The basin', gives: 'A long basin, and a trough at its end for the donkeys.' },
  wallBricks: {
    name: 'The wall',
    gives: 'A curved wall of brick, as high as a house, with a tank behind it.',
  },
  wallColumns: { name: 'Six columns', gives: 'Marble before the brick, and figures between them.' },
  wallWater: {
    name: 'The water',
    gives: `One fountain for ${WALL.maxFloors} floors within ${WALL.reach} steps. What runs over goes to baths near it, and they take half their water.`,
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
  lightMole: 'The stone stays above the water now. For months we threw it in, and the sea said thank you.',
  lightFoot: 'The foot of the tower has a door. The keeper moved in the same day, with two cats.',
  lightFloors: 'Three floors stand in the sea. From the top you can see who still hangs out washing.',
  lightFire: 'They lit the fire at dusk. Six boats went out to look at it, and came home with fish.',
  sundialFloor: 'The floor lies flat. Two boys raced a turtle over it. The turtle is still on the way.',
  sundialShip:
    'She lay off the quay, longer than the quay. The whole town stood on the bank and held its breath.',
  sundialNeedle:
    'It stands. Thirty people let go of the ropes, one after the other, and nobody wanted to be last.',
  sundialLines: 'The shadow has lines now. At noon I stood on mine and was exactly on time for nothing.',
  tombRing: 'The ring is closed. I walked round it twice and met myself at the door.',
  tombHill: 'The hill is green. The old mother climbed it, sat down, and said that it would do.',
  tombRoom: 'The names are cut. They left room for more, and everybody read that part twice.',
  tombGarden:
    'The garden has nine young cypresses. They will be right in thirty years. Nobody is in a hurry.',
  libraryWalls:
    'The walls of the library stand. The builder asked what goes inside. He thought it was for grain.',
  libraryRoof:
    'The roof is closed and the cupboards have numbers. They are empty. A boy has read all of them.',
  libraryDoor: 'It has a door and one lamp. Thirty people came, and one of them could read. That was enough.',
  libraryInside:
    'The walls inside are white now. Nobody dares to lean. We all stood very straight and listened.',
  libraryOpening: 'The library is open. I borrowed a book about bees. I have no bees. I think about it now.',
  forumSquare: 'The square is ready. Two men met on it by chance and are still talking.',
  forumWalk: 'The walk has a roof. We waited for rain all week, and now we all stand under it, pleased.',
  forumHall:
    'The walls of the hall stand. The first bid was for a well. Three men shouted, and the price fell.',
  forumRoof: 'The hall has its roof. An echo lives in it. It agrees with everybody.',
  forumOpening:
    'The doors of the hall opened. A hundred people went in to look up, and nobody looked where he walked.',
  bowlHollow: 'The hollow is dug. All day the boys roll down one side and climb up the other.',
  bowlRing: 'The rows stand all round. You cannot hide there. Somebody always sits opposite.',
  bowlStairs:
    'Four stairs now, and a number over each. My aunt came in by three and left by one. We are still looking.',
  bowlAwning: 'They pulled the cloth over us with forty ropes. The sun went out, and everybody said oh.',
  coloGround: 'They cut the ditch round our amphitheatre. It looks like a cake on a plate that is too large.',
  coloFoot: 'The foot is laid. I walked round it after supper. It was dark when I came back.',
  coloOne1: 'Nine arches stand on the street side. Three people have moved a bench below them already.',
  coloOne2:
    'Half of the ring has its arches now. From inside it looks finished, from behind it looks like a bite.',
  coloOne3:
    'Three quarters of arches. The swallows have chosen theirs. They took the high ones and we get the low ones.',
  coloOne4:
    'The first floor goes all the way round. We sent a ball through it. It came back from the other side.',
  coloTwo1:
    'A second row of arches, over a quarter of the first. The mason waves from up there. We wave at all of them.',
  coloTwo2: 'The second floor is halfway. My neighbour lost the evening sun and got an echo.',
  coloTwo3: 'Three quarters of the second floor. The crane is so high that it has weather of its own.',
  coloTwo4: 'Two floors all round now. A carter asked from the road which town this is.',
  coloThree1: 'A third floor has begun. Who carries water up there is paid by the step, he says.',
  coloThree2: 'Half of the third floor stands. At night the builders’ lamps look like low stars.',
  coloThree3: 'One quarter is missing at the top. From the hill it looks like a broken cup.',
  coloThree4: 'Three floors, all round. We stood in the middle and nobody had anything to say, for once.',
  coloTop1: 'Half of the top wall stands. Up there are small windows. Nobody is tall enough to use them.',
  coloTop2: 'The wall is closed at the top. It was windy all day, and inside a candle burned straight.',
  coloSand:
    'The first rows are of marble now. It is cold in May. People bring a cushion and a second cushion.',
  coloAwning:
    'They opened the cloth in eight parts, with a drum. A pigeon got in. It stayed for the wrestling.',
  coloOpening: 'It is open. I have painted many signs. Today I wrote only: Look up.',
  circLong:
    'The track is twice as long. Who stands at one end waves with the whole arm, and the other end waves back later.',
  circSide1:
    'Arches on one long side, and shade on the street. A man sleeps in the third one and says he is guarding it.',
  circSide2:
    'One long side is ready from end to end. I walked along it with my bread. At the last arch it was gone.',
  circSide3: 'Now the other side begins. The two sides look at each other over the sand, like neighbours.',
  circSide4:
    'Both sides have their arches. Somebody lit a lamp in each of them, and the whole town went to look.',
  circHigh1:
    'High seats over the first arches. From up there one sees the races, and the washing of eleven homes.',
  circHigh2: 'The seats go up along the whole side. Who is late climbs, and who climbs is heard.',
  circHigh3: 'New high seats in the sun. By noon everybody up there is asleep, and nobody fell.',
  circHigh4: 'High seats on both sides. A cheer begins at one end, and we count until it comes back.',
  circCurve:
    'The curve is closed. They tried the gate with a hay cart. It went in, and then the driver did not want to leave.',
  circGates:
    'Eight gates now, and eight teams. I painted eight names, and then they drove off in another order.',
  circBox: 'The box has a roof and four chairs. Nobody knew who should sit there, so four grandmothers do.',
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
  overflow: (units: number) =>
    units ? `Baths near here would give back ${units} water` : 'No baths near enough for what runs over',
  readers: (n: number) =>
    n
      ? `${n} ${n === 1 ? 'home' : 'homes'} could walk to the readings`
      : 'No home is near enough for the readings',
  bathers: (n: number) =>
    n
      ? `${n} ${n === 1 ? 'home' : 'homes'} more could walk to the baths`
      : 'Every home that could walk to baths does so now',
  boats: (n: number) =>
    n
      ? `${n} ${n === 1 ? 'landing sees' : 'landings see'} its light from here`
      : 'No landing is near enough to see it',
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
const BEHIND_ARCHES: Record<(typeof BELOW_RING)[number], { name: string; gives: string }> = {
  stalls: {
    name: 'Stalls',
    gives: `The sellers pay the town ${GIANT_GAMES.stalls} coins each year on 1 May.`,
  },
  stairs: {
    name: 'Stairs',
    gives: `${GIANT_GAMES.stairs} more guests find a seat. They pay ${GIANT_GAMES.seats} coins for it, and buy in our shops.`,
  },
  beds: {
    name: 'Beds',
    gives: `Who lost a home in a fire sleeps here, and stays ${GIANT_GAMES.beds} months longer.`,
  },
};
const BELOW_SEATS: Record<(typeof BELOW_STANDS)[number], { name: string; gives: string }> = {
  stalls: { name: 'Sellers', gives: `They pay the town ${GIANT_RACES.stalls} coins each year on race day.` },
  party: {
    name: 'The house of a colour',
    gives: `Grooms, wheelwrights and a cook. ${GIANT_RACES.party} people have paid work all year, and the guests pay them.`,
  },
  meals: {
    name: 'A long table',
    gives: `${GIANT_RACES.meals} more country people come to the races. They pay ${GIANT_RACES.table} coins for bed and table, and buy in our shops.`,
  },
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
  lightFire: {
    ask: 'For whom does it burn?',
    answers: {
      boats: {
        name: 'The fishing boats',
        gives: `They go out in the dark, and fish swim to the light. A quarter more for each landing within ${LIGHT.reach} tiles.`,
      },
      ships: {
        name: 'The ships from away',
        gives:
          'Partners sail to us in November too, and pay a tenth more for what we sell. No storm takes our cargo.',
      },
    },
  },
  sundialLines: {
    ask: 'What do the lines tell?',
    answers: {
      months: {
        name: 'The months',
        gives: 'One line for each month. In December the shadow is the longest, and so are the faces.',
      },
      feasts: {
        name: 'The feasts',
        gives: 'A bronze leaf for each feast. Children know every one of them by heart.',
      },
      fields: {
        name: 'The work in the fields',
        gives: 'Sow here, prune there. The farmers say that they knew, and come to look.',
      },
    },
  },
  tombRoom: {
    ask: 'Who may lie here?',
    answers: {
      freed: {
        name: 'The family, and those they freed',
        gives: 'Their names stand beside the name of the family, in letters of the same size.',
      },
      house: {
        name: 'Everybody of the house',
        gives: 'Also who is not free. Each of them has a name on this wall, and a place.',
      },
      family: {
        name: 'The family alone',
        gives: 'Three names, and much white wall. Who worked for them will lie somewhere else.',
      },
    },
  },
  libraryInside: {
    ask: 'What is read there?',
    answers: {
      letters: {
        name: 'Letters from other towns',
        gives: 'Who married, who sank, what bread costs there. Everybody knows somebody in them.',
      },
      plays: {
        name: 'Plays',
        gives: 'One voice does all the parts. The old woman by the door does the mother better.',
      },
      fields: {
        name: 'Books on fields and sickness',
        gives: 'When to sow, what to do for a cough. The farmers come to hear where it is wrong.',
      },
    },
  },
  forumOpening: {
    ask: 'What hangs on the board each morning?',
    answers: {
      work: {
        name: 'Who may build what',
        gives: 'The well, the wall, the roof of the baths. Who wants it, says his price aloud.',
      },
      names: {
        name: 'Who was born and who married',
        gives: 'People read it from below and then from above, in case somebody was left out.',
      },
      prices: {
        name: 'What bread and oil cost',
        gives: 'The baker reads it first. He says that it is wrong. It is his own price.',
      },
    },
  },
  coloOne1: { ask: 'What is behind these arches?', answers: BEHIND_ARCHES },
  coloOne2: { ask: 'What is behind these arches?', answers: BEHIND_ARCHES },
  coloOne3: { ask: 'What is behind these arches?', answers: BEHIND_ARCHES },
  coloOne4: { ask: 'What is behind these arches?', answers: BEHIND_ARCHES },
  circSide1: { ask: 'Who lives below these seats?', answers: BELOW_SEATS },
  circSide2: { ask: 'Who lives below these seats?', answers: BELOW_SEATS },
  circSide3: { ask: 'Who lives below these seats?', answers: BELOW_SEATS },
  circSide4: { ask: 'Who lives below these seats?', answers: BELOW_SEATS },
  bowlStairs: {
    ask: 'Who sits in the first row?',
    answers: {
      guests: {
        name: 'The guests',
        gives: 'They see best, and we see them. It costs us nothing and they write home about it.',
      },
      builders: {
        name: 'Who built it',
        gives: 'They point at the stones, and explain all through the wrestling.',
      },
      children: {
        name: 'The children',
        gives: 'In front, where one can see them. The sand gets into every ear.',
      },
    },
  },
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
/** In June, the first evening of the year at the wall of fountains. */
export const FOUNTAIN_EVENINGS = [
  'The first warm evening at the fountains. We went for water and came home three hours later, without water.',
  'Feet in the basin, all of us. The baker’s are white up to the knee.',
  'We sat by the fountains until dark. Somebody brought figs. It was me, and I got two.',
  'One does not hear the neighbours there, only the water. So we sat closer.',
];
/** On the last day of the year, a line for each year. */
export const FORUM_NEWS = [
  (coins: number) =>
    `They read the bids of the year aloud in the basilica. ${coins} coins were left. Somebody clapped.`,
  (coins: number) =>
    `The builders shouted each other down all year. ${coins} coins stay in the chest because of it.`,
  (coins: number) =>
    `I wrote ${coins} on the board of the basilica, and “saved” below it. People came to look at the word.`,
];
/** On 1 May. "town" are the guests, "coins" what they left in the shops. */
export const GAMES_NEWS = {
  days: [
    (town: string, coins: number) =>
      `All of ${town} sat opposite us today. Their wrestler won and ours was older. They left ${coins} coins in the shops.`,
    (town: string, coins: number) =>
      `${town} came with a flute, we had a drum. By noon it was one song. They left ${coins} coins in the shops.`,
    (town: string, coins: number) =>
      `I know now who in ${town} looks like my cousin. Four people. They left ${coins} coins in the shops.`,
  ],
  everybody: [
    (coins: number) =>
      `Every town that we trade with sat in the Colosseum today. They left ${coins} coins in our shops, and eleven children.`,
    (coins: number) =>
      `From here to the gate one walks on feet. All the towns came. They left ${coins} coins in the shops.`,
    (coins: number) =>
      `I counted the towns in the Colosseum and then the pots that were sold. ${coins} coins.`,
  ],
  poor: 'No guests this year. The chest is too low for the day. We sat in the ring and looked at each other.',
  empty: (town: string) =>
    `All of ${town} came on 1 May, and our shops had nothing to sell. They were kind about it.`,
};
/** On 21 February, a line for each year. */
export const TOMB_NEWS = [
  (coins: number) =>
    `They ate at the tomb today, and left bread for who passes. The town got ${coins} coins. I got bread.`,
  (coins: number) =>
    `The whole house sat at the tomb in the wind. They told the old story and gave the town ${coins} coins.`,
  (coins: number) =>
    `Violets and salt at the tomb. The youngest asked if he can hear us. They gave the town ${coins} coins.`,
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
  gives: (units: number) => (units ? `Baths near it take ${units} water less.` : ''),
  evenings: 'In summer they sit here in the evening, and bear trouble a month longer.',
  eveningsAt: 'They talk about the evenings at the fountains, and bear trouble a month longer.',
  idle: (n: number) =>
    n
      ? `${n === 1 ? 'One small fountain has' : `${n} small fountains have`} no homes now, and ${n === 1 ? 'takes' : 'take'} water all the same.`
      : '',
  readers: (n: number) =>
    n
      ? `${n} ${n === 1 ? 'home hears' : 'homes hear'} the readings. Handsome ones may lack new cloth or the third food.`
      : 'No home is near enough to hear a reading.',
  bids: (coins: number, part: number) =>
    `In January ${part} of each 100 coins for building come back. So far that is ${coins}.`,
  games: {
    day: 'Guests on 1 May',
    who: 'Which town do we invite?',
    /** In the Colosseum. */
    whoAll: 'Whom do we invite?',
    allTowns: 'All the towns',
    says: (coins: number, guests: number) =>
      `The day costs ${coins} coins, and ${guests} guests buy in our shops.`,
    none: 'Nobody',
    noneSays: 'No guests this year, and nobody is angry.',
    last: (town: string, guests: number, coins: number) =>
      `${town} came last. ${guests} guests, and ${coins} coins in our shops.`,
    stalls: (coins: number) => `Stalls and seats bring ${coins} coins.`,
    allCame: (guests: number, coins: number) =>
      `${guests} guests came last, and left ${coins} coins in our shops.`,
    allThank: 'All of them pay a tenth more for our goods until May.',
    thanks: (town: string) => `${town} pays a tenth more for our goods until May.`,
  },
  tomb: {
    of: (family: string) => `The family of ${family}.`,
    gives: (coins: number) => `On 21 February they eat here, and give the town ${coins} coins.`,
    poor: 'Their house gives nothing now. They come all the same, on 21 February.',
    gone: 'Nobody of the family lives here now. Another great family may look after it.',
  },
  hours: (n: number) =>
    n
      ? `${n} ${n === 1 ? 'home comes' : 'homes come'} to the baths from further away because of it.`
      : 'It waits for baths with homes further away.',
  light: {
    boats: (n: number) =>
      n
        ? `Boats of ${n} ${n === 1 ? 'landing' : 'landings'} go out at night, and bring a quarter more fish.`
        : 'No landing is near enough to see its light.',
    noShips: 'No ship moors here yet. Build a quay or a port for them.',
    ships:
      'Partners who sail to us pay a tenth more, and still come in November. Storms take nothing from our ships.',
  },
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
