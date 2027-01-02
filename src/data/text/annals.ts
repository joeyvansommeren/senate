// The book of the years, and what the sign writer says when somebody comes back.
// The same rules as in notices.ts: dry, warm, short. At most 25 words. He never jokes about hunger.
// What he says about Rome is true: see the year beside it.

import type { AnnalYear } from '../../sim/types';
import type { AnnalLine } from '../annals';
import { number, plural } from './format';
import { GOD_YEARS } from './godVoices';
import { QUARREL_YEARS } from './quarrels';
import { RAID_YEARS } from './warVoices';

/** The words of a line. Those about Rome belong to a year: see ROME_LINES. */
export const ANNAL_WORDS: Record<Exclude<AnnalLine, 'rome'>, string> = {
  coin: 'We have a coin of our own. I bought an onion with the first one, and was sorry at once.',
  gold: 'We washed gold out of the stream. All of it lay in one hand, and the hand shook.',
  theatre: 'We went to the theatre. On the way home each street told the ending a little differently.',
  councilTheatre: 'Herennia asked for a theatre. The builders put down their tools and took the first seats.',
  vicus: 'We are a village now. The stone at the gate says so, and people walk out to read it.',
  forum: 'Strangers come to our market now. They pay with coins that we never saw, and we take them.',
  praefectura:
    'A judge came from Rome. Some had saved a quarrel for him for years, and others made a quick one.',
  municipium: 'We have a council of our own. I painted the names. All three asked for larger letters.',

  comfort: 'Five Comfortable homes on one round. People walked past twice, to look at the doors.',
  favourTable: 'Caesia counted twelve months with three foods. She kept the tally on her door.',
  favourWinter:
    'We kept the food Ancharius asked for. The keys hang on a nail now, and no longer round his neck.',
  favourDoors: 'We made room for the sisters of Salvia. She has not been alone at the well since.',
  favourKilns:
    'For the daughter of Manius the kilns stayed cold in August. For one month nobody washed a tunic twice.',
  contractKept:
    'For two years we sent what we promised to {grain}. I tied the two orders together with a piece of string.',
  contractBroken:
    'We fell short on the order for {grain}. The buyer broke the long tablet. He sent us our half.',
  order: 'We filled the order on time. The man who counted it counted it again, for the pleasure.',
  barge: 'The first barge lay at our own quay. For a week the whole town smelled of tar and of other places.',
  table: 'Four foods on one table. Grandmothers told the children about porridge, and were not believed.',
  ten: 'Ten years. The first sign I painted here had to be painted again. I kept the old board.',
  thousand: 'A thousand people. Somebody asked me the way to my own house, and I had to think.',

  winter:
    'A hard winter. We counted the sacks twice, in case we had missed one. People shared, and remember who did.',
  hunger:
    'For a while there was food for less than a month. Everybody still remembers which month. We watch the sacks now.',
  debt: 'The chest was empty, and we lived on credit. The lenders in {first} learned to spell our names.',
  trustLeft: 'A family left in March to look for work. They had waited a year for it here.',
  trustStayed: 'The family who meant to leave stayed on. This week they mended the roof.',
  left: 'Some families left. Their doors are shut, and I did not paint over the names.',

  boatman: 'A stranger held the barge for us. We looked at his knot longer than we had looked at him.',
  wolf: 'A wolf came in, stopped at one door, and went home. That family tells it best.',

  councilFood: 'A food shop, by decision of the council. One street knows the seller by his voice already.',
  councilTemple: 'The council asked for work on the temple. Now there is more to see and less to say.',
  councilHall:
    'The council had work done at the market hall. The sellers gave their opinion while the mortar was still wet.',
  councilAqueduct:
    'The council asked for work on the aqueduct. I saw the plans. There was a great deal of blue.',
  councilPipe: 'The council chose where to lay the pipes. Each street thought of a better place.',
  councilLargeBaths: 'Large baths, by decision of the council. Even here two men want the same seat.',
  councilBridge: 'The council asked for a bridge. Both banks say that they asked first.',
  councilBaths: 'The council gave us baths. Since then its meetings are shorter, and warmer.',
  councilFountain:
    'A fountain, by decision of the council. The people who meet at it decide more than the council.',
  councilWatch: 'A Watch post, by decision of the council. The dogs inspected it first.',
  councilSquare: 'The council gave us a place to stand still. We use it for exactly that.',
  councilGarden: 'The council agreed on a garden. Nobody remembers that it ever agreed on anything before.',
  councilStatue: 'There is a new stone, with a name on it. The name is small. We were told where to look.',

  oaks: 'The pigs moved in under the oaks. In autumn the wood was louder than the market.',
  shearing: 'We sheared our first sheep. It took a day, eleven men and most of their dignity.',
  bridge: 'We built a bridge. On the first evening all of us stood on it and looked at the water from above.',
  first: 'A street and a first winter. If you look at it kindly, it is a town.',
  greatBronze: 'The bronze stands. In summer its shade goes over nine doors, one after the other.',
  greatTemple: 'We made a hill and put a god on it. From the top one sees the whole town, and some washing.',
  lighthouse: 'There is a light in the sea now. On dark evenings we count who comes home, and then we eat.',
  greatSundial: 'We know the hour now. Everybody comes too late all the same, but we can say by how much.',
  roundTomb: 'One of our families has built its grave beside the road. So they mean to stay, all of them.',
  library:
    'We have a library. In winter one of us reads and thirty of us listen, and the lamp does the rest.',
  basilica:
    'We have a basilica. Builders shout their prices there, and the last one who shouts is the cheapest.',
  amphitheatre:
    'We can seat two towns in a ring now. On the first of May each of them looks at the other for a whole day.',
  colosseum:
    'The Colosseum is open. Every town that we trade with sat in it on one day, and all of us fitted.',
  greatCircus:
    'The great circus is open. Eight teams ran on one day, and for a moment nobody in town was anywhere else.',
  fountainWall:
    'The water runs down the wall. Nobody carries a jar more than sixteen steps for it, and all of us are wet.',
  peaceAltar: 'We have an altar to peace. The two who quarrelled over its place both say that they won.',
  greatArch:
    'The arch stands over the street. Who comes for the first time looks up, and walks into somebody.',
  circus: 'Everybody has a seat at the circus now. In November the whole town sits down at once.',
  temple: 'The temple is open. People go in, look up, and come out a little quieter.',
  ...GOD_YEARS,
  ...RAID_YEARS,
  ...QUARREL_YEARS,
  fiveHundred: 'Five hundred people. I can still name the first ten. Give me a moment.',
  grew: 'So many new neighbours this year that I ran out of red paint, and then of white.',
  baths: 'We have baths now. Half of the business of this town is done without clothes.',
  channel: 'Water runs in the Old conduit again. The oldest people say that it tastes as before.',
  sold: 'We sold more than last year. I had to start another column.',
  chest: 'There are more coins than plans in the chest. That is a pleasant problem, but still one.',
  cloth: 'We wove cloth here. The weaver brought me a length for the table. I washed my hands first.',
  stone: 'We have stone underfoot now. In the evening people walk up and down on it, for no reason.',

  river:
    'For two weeks the river lay over the low ground. I marked its height on the steps. The farmers came to feel the mud.',
  storm: 'The wind blew for days in October. I held the ladder while my neighbour counted his roof tiles.',
  snow: 'It snowed. We followed a set of small bare feet from the door to the gate and back.',

  quietWell: 'I took my brush to the gate. By the time the talk was over, the paint had dried.',
  quietRoof: 'A roofer lent me his ladder. I painted his name on it so that I would remember.',
  quietRain: 'Two farmers agreed about the rain. I wrote the day down.',
  quietNames: 'Three girls were called Vibia this year. It is a small town, and we do what we can.',
  quietStreet: 'I swept the doorstep each morning. That is all. It looks well in a book.',
  quietBread: 'I painted a loaf on a board. A small boy asked whether I could do the same with a cake.',
};

/** The girls carry the name of the family that leads the town. A name that has no form for them goes to all children. */
export const quietNames = (family: string) =>
  // A short name like Gus is whole as it is.
  /[a-z]{2}us$/i.test(family)
    ? ANNAL_WORDS.quietNames.replace('Vibia', family.replace(/us$/, 'a'))
    : `Three children were called ${family} this year. It is a small town, and we do what we can.`;

/** The year of a show, with what the book remembers of it. */
export function theatreYear({ kind, people, district }: NonNullable<AnnalYear['show']>) {
  const what = { play: 'a play', mime: 'music and mime', reading: 'a reading' }[kind];
  return `We went to ${what}. ${number(people)} came${district ? `, among them people from ${district}.` : '. On the way home each street told it a little differently.'}`;
}

/** What the town heard from Rome. The number is the year. */
export const ROME_LINES: Record<number, string> = {
  [-25]:
    'Rome has shut the gates of Janus. The messenger says the wars are over. We left our gate open for his cart.',
  [-23]: 'In Rome a doctor cured Augustus with cold baths. Here nobody asked to try it.',
  [-22]: 'Rome was short of bread, and the people shouted. We counted our sacks and said nothing.',
  [-20]:
    'The eagles that Crassus lost came back to Rome, without a battle. Everybody here had known it all along.',
  [-19]:
    'Virgil is dead. The man from {first} read us his lines about bees. The beekeepers listened right to the end.',
  [-18]: 'Rome has put a price on staying single. My aunt wants to see the figures.',
  [-17]: 'Rome held games that nobody sees twice in his life. I have yet to see them once.',
  [-15]:
    'Rome says the mountain roads are ours now. A man from the north says his family still lives beside one.',
  [-13]: 'Rome will build an altar to peace. Two men at the gate fell out over where it should stand.',
  [-12]: 'Agrippa died, who gave Rome its water. I poured a little out for him.',
  [-8]: 'Maecenas died, the friend of poets. His family came from Arretium. Everybody there says they knew him.',
  [-2]: 'Rome calls Augustus the father of the country. He has many children now, and they all want bread.',
};

export const ANNALS = {
  empty: 'The first page comes in January.',
  people: 'people',
  coins: 'coins',
  sold: 'loads sold',
  soldOne: 'load sold',
  /** An empty frame: the browser has lost the picture, or never had it. */
  noPicture: 'No picture of this year',
  picture: (year: string) => `The town in ${year}`,
  years: 'Years',
  save: 'Save as a picture',
  /** Once, in the first January. */
  begun: 'I wrote our first year into a book, with a picture. It is in the ledger, under Annals.',
  open: 'Open the annals',
};

// ---------- welcome back ----------
/** Somebody opens his town again. He hears what goes on in it, and then what comes next: one short sentence each. */
export const BACK_NOW = {
  hungry: 'The food is nearly gone. That goes before the rest.',
  debt: 'The chest is empty, and we live on credit.',
  cutting: (part: string) => `You left in the middle of the harvest. ${part} of the wheat is in.`,
  waits: (stage: string, goods: string) => `The work on ${stage} stands still. It waits for ${goods}.`,
  /** Another reason, in the words of the panels. */
  stopped: (stage: string, why: string) => `The work on ${stage} stands still. ${why}.`,
  stage: (stage: string, months: number) =>
    `The hands still work on ${stage}. ${months} more ${plural(months, 'month', 'months')}.`,
  sites: (what: string) => `They are still building ${what}.`,
  fire: 'The kiln burns, and nobody may open it yet.',
  trouble: (what: string) => `${what}.`,
  /** A quiet town. They come one after the other, so that nobody hears the same one twice in a row. */
  calm: [
    'All is well. Nobody touched your streets.',
    'You missed nothing. A dog came, and left again.',
    'Everything stands where you left it. I counted.',
    'It was quiet here. We did not even talk about you.',
    'Nothing fell down while you were away. We are a little proud.',
    'Good, there you are. The town only watered its plants.',
    'No news. I sharpened my brush twice.',
  ],
};
export const BACK_NEXT = {
  order: (loads: string, good: string, month: string) => `${loads} of ${good} must leave before 1 ${month}.`,
  harvest: 'The harvest begins in June.',
  wool: 'In April we shear the sheep.',
  beans: (month: string) => `The next beans come in ${month}.`,
  boats: 'The boats go out again in March.',
  goal: (name: string, count: string) => `${name}: ${count}.`,
  january: 'In January I write the next page of the annals.',
};
/** The part of the wheat that is cut. */
export const WHEAT_IN = { little: 'A little', half: 'Half', most: 'Most' };
/** The stages of the great works in the middle of a sentence, by the ids in src/data/works.ts. */
export const STAGE_PLACES: Record<string, string> = {
  keel: 'the keel of a ship',
  planks: 'the planks of a ship',
  ribs: 'the ribs of a ship',
  pitch: 'the pitch of a ship',
  launch: 'the launch of a ship',
  mast: 'the mast of a ship',
  ram: 'the ram of a ship',
  oars: 'the oars of a ship',
  channel: 'the Old conduit',
  tower: 'the Old conduit',
  second: 'the second channel',
  altar: 'the altar of Ceres',
  platform: 'the temple platform',
  walls: 'the walls of the temple',
  roof: 'the roof of the temple',
  opening: 'the paint of the temple',
  godAltar: 'the altar of a new temple',
  godWalls: 'the walls of a new temple',
  godRoof: 'the roof of a new temple',
  bronzeGround: 'the ground for the great bronze',
  bronzeBase: 'the steps of the great bronze',
  bronzeClay: 'the great bronze, still in clay',
  bronzeCast: 'the casting of the great bronze',
  bronzeOpening: 'the great bronze',
  templeEarth: 'the hill for the great temple',
  templeWalls: 'the walls of the great temple',
  templeColumns: 'the columns of the great temple',
  templeTiles: 'the roof of the great temple',
  templeFigures: 'the gable of the great temple',
  templeFeast: 'the great temple',
  circusTrack: 'the track of the circus',
  circusWall: 'the wall in the middle of the circus',
  circusGates: 'the gates of the circus',
  circusTimber: 'the benches of the circus',
  circusStone: 'the rows of stone at the circus',
  lightMole: 'the mole of the lighthouse',
  lightFoot: 'the foot of the lighthouse',
  lightFloors: 'the floors of the lighthouse',
  lightFire: 'the fire of the lighthouse',
  sundialFloor: 'the floor of the sundial',
  sundialShip: 'the ship with the needle',
  sundialNeedle: 'the needle of the sundial',
  sundialLines: 'the lines of the sundial',
  tombRing: 'the ring of the tomb',
  tombHill: 'the hill of the tomb',
  tombRoom: 'the room in the tomb',
  tombGarden: 'the garden of the tomb',
  libraryWalls: 'the walls of the library',
  libraryRoof: 'the roof of the library',
  libraryDoor: 'the door of the library',
  libraryInside: 'the room of the library',
  libraryOpening: 'the opening of the library',
  forumSquare: 'the square of the basilica',
  forumWalk: 'the walk of the basilica',
  forumHall: 'the walls of the basilica',
  forumRoof: 'the roof of the basilica',
  forumOpening: 'the opening of the basilica',
  bowlHollow: 'the hollow of the amphitheatre',
  bowlRing: 'the ring of the amphitheatre',
  bowlStairs: 'the stairs of the amphitheatre',
  bowlAwning: 'the awning of the amphitheatre',
  coloGround: 'the ditch of the Colosseum',
  coloFoot: 'the foot of the Colosseum',
  coloOne1: 'the first floor of the Colosseum',
  coloOne2: 'the first floor of the Colosseum',
  coloOne3: 'the first floor of the Colosseum',
  coloOne4: 'the first floor of the Colosseum',
  coloTwo1: 'the second floor of the Colosseum',
  coloTwo2: 'the second floor of the Colosseum',
  coloTwo3: 'the second floor of the Colosseum',
  coloTwo4: 'the second floor of the Colosseum',
  coloThree1: 'the third floor of the Colosseum',
  coloThree2: 'the third floor of the Colosseum',
  coloThree3: 'the third floor of the Colosseum',
  coloThree4: 'the third floor of the Colosseum',
  coloTop1: 'the top wall of the Colosseum',
  coloTop2: 'the top wall of the Colosseum',
  coloSand: 'the sand of the Colosseum',
  coloAwning: 'the awning of the Colosseum',
  coloOpening: 'the opening of the Colosseum',
  circLong: 'the longer track of the great circus',
  circSide1: 'the arches of the great circus',
  circSide2: 'the arches of the great circus',
  circSide3: 'the arches of the great circus',
  circSide4: 'the arches of the great circus',
  circHigh1: 'the high seats of the great circus',
  circHigh2: 'the high seats of the great circus',
  circHigh3: 'the high seats of the great circus',
  circHigh4: 'the high seats of the great circus',
  circCurve: 'the curve of the great circus',
  circGates: 'the gates of the great circus',
  circBox: 'the opening of the great circus',
  wallBasin: 'the basin of the fountains',
  wallBricks: 'the wall of the fountains',
  wallColumns: 'the columns of the fountains',
  wallWater: 'the water of the fountains',
  altarSteps: 'the steps of the altar',
  altarTable: 'the table of the altar',
  altarWalls: 'the walls of the altar',
  altarCarving: 'the carving on the altar',
  altarColours: 'the colours of the altar',
  archPiers: 'the piers of the arch',
  archVault: 'the vault of the arch',
  archReliefs: 'the pictures on the arch',
  godOpening: 'the last work on a new temple',
  spring: 'the basin at the spring',
  highChannel: 'the new channel',
  waterBridge: 'the arches of the aqueduct',
  waterTower: 'the new water tower',
  twinChannel: 'the second channel',
  portPier: 'the pier of the port',
  portStore: 'the warehouse of the port',
  portCrane: 'the crane of the port',
  portOffice: 'the harbour office',
  portWall: 'the breakwater',
  innYard: 'the inn at the gate',
  innStable: 'the stable of the inn',
  innScales: 'the weigh house of the inn',
  marketYard: 'the yard of the market hall',
  stalls: 'the stalls of the market hall',
  fishHouse: 'the fish house',
  upperFloor: 'the upper floor of the market hall',
  slope: 'the slope of the theatre',
  bank: 'the bank of the theatre',
  benches: 'the seats of the theatre',
  archBenches: 'the seats of the theatre',
  archTiers: 'the seats of the theatre',
  tiers: 'the seats of the theatre',
  stageWall: 'the stage wall',
  firstNight: 'the first night at the theatre',
};
