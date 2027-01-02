// The words about raids, bands and arms. Who comes has a reason and says it. Who dies has a name, a trade and a door. Nothing is cheered.
// The road band is invented. That armed men worked on the roads of Italy in these years is not: see docs/voice/sources.md.
import type { Good, Kind, PastRaid, RaidAnswer, WallTool, WarSetting } from '../../sim/types';
import { FAMILY_NAMES_ALL } from '../families';
import type { Enemy } from '../war/enemies';
import { LOTS, type Piece } from '../war/pieces';
import { MOURNING, PENSION, RAIDS } from '../war/rules';
import type { OurUnit, TheirUnit } from '../war/units';
import { SHUT, type WallPart } from '../war/walls';
import { number, plural } from './format';
import { BUILDING_NAMES } from './rules';
import { exactLoads } from './ui';

// ---------- the choice ----------
export const WAR_CHOICE = 'Raids';
export const WAR_SETTINGS: Record<WarSetting, string> = { peace: 'Peace', raids: 'Raids', wars: 'Wars' };
/** One line below the three buttons, at the founding. */
export const WAR_LINES: Record<WarSetting, string> = {
  peace: 'Nobody comes with a spear.',
  raids: 'A band now and then. You hear of it a year before.',
  wars: 'Larger bands, engines, and quarrels that last for years.',
};
export const WAR_CHANGE = {
  title: 'Raids',
  now: (setting: WarSetting) => WAR_LINES[setting],
  next: (setting: WarSetting) =>
    setting === 'peace' ? 'Peace, when this fight is over.' : `${WAR_SETTINGS[setting]} from 1 January.`,
};

// ---------- names ----------
/** First names of these years, Roman and Etruscan. */
const FIRST_NAMES = [
  ...['Titus', 'Gaius', 'Lucius', 'Marcus', 'Publius', 'Quintus', 'Aulus', 'Sextus', 'Gnaeus', 'Manius'],
  ...['Decimus', 'Servius', 'Tiberius', 'Numerius', 'Spurius', 'Arruns', 'Vel', 'Larth', 'Aulus', 'Quintus'],
];
/** One man of a family: Perennii, Perennius. */
export const oneOf = (family: number) =>
  FAMILY_NAMES_ALL[family % FAMILY_NAMES_ALL.length].replace(/ii$/, 'ius').replace(/ae$/, 'a');
export const firstName = ({ first }: { first: number }) => FIRST_NAMES[first % FIRST_NAMES.length];
export const manName = (man: { first: number; family: number }) => `${firstName(man)} ${oneOf(man.family)}`;
/** What he does all day. */
const TRADES: Partial<Record<Kind, string>> = {
  kiln: 'potter',
  family: 'potter',
  bakery: 'baker',
  claypit: 'clay digger',
  quarry: 'stone cutter',
  forester: 'woodman',
  farm: 'farm hand',
  farmhouse: 'farm hand',
  beans: 'farm hand',
  pump: 'pump man',
  pigs: 'swineherd',
  sheep: 'shepherd',
  landing: 'fisher',
  quay: 'porter',
  store: 'porter',
  granary: 'porter',
  food: 'food seller',
  goods: 'pot seller',
  marketHall: 'stall keeper',
  weaver: 'weaver',
  winePress: 'wine maker',
  olivePress: 'oil maker',
  brewhouse: 'brewer',
  watch: 'watchman',
  baths: 'stoker',
  largeBaths: 'stoker',
  shrine: 'shrine keeper',
  mint: 'coin striker',
  shieldshop: 'shield maker',
  warsmithy: 'smith',
  armoury: 'quartermaster',
  drillfield: 'drill master',
  surgeon: 'surgeon’s man',
  horseyard: 'horse breaker',
  signaltower: 'watcher',
  engineyard: 'engine builder',
  shipshed: 'oarsman',
};
export const tradeOf = (kind: Kind) => TRADES[kind] ?? 'builder';

// ---------- bands ----------
/** The sign on their shields names a band. */
export const SIGN_NAMES = ['Wheat', 'Wheel', 'Fish', 'Owl', 'Hands', 'Star', 'Boar', 'Bridge'];
export const UNIT_NAMES: Record<OurUnit, string> = {
  levy: 'Neighbours',
  spearman: 'Spears',
  slinger: 'Slingers',
  peltast: 'Javelins',
  archer: 'Archers',
  rider: 'Riders',
  ballista: 'Bolt thrower',
  veteran: 'Old soldiers',
};
/** Theirs, on the bar of a fight and on the page. */
export const THEIR_NAMES: Record<TheirUnit, { name: string; so: (men: number) => string }> = {
  roadman: { name: 'Clubs', so: (men) => `${men} with clubs` },
  roadslinger: { name: 'Slings', so: (men) => `${men} with slings` },
  valleyman: { name: 'Men with axes', so: (men) => `${men} with axes` },
  unpaid: { name: 'Unpaid soldiers', so: (men) => `${men} soldiers without pay` },
  ram: { name: 'Ram', so: () => 'a ram under a roof' },
  onager: { name: 'Stone thrower', so: () => 'a stone thrower' },
  roadrider: { name: 'Farm horses', so: (men) => `${men} on farm horses` },
  raidboat: { name: 'Boat', so: (men) => `${men} in boats` },
};
export const UNIT_LINES: Record<OurUnit, string> = {
  levy: 'They bring their own spears. Each needs a shield. No drill.',
  spearman:
    'The best on a wall, and they stop riders. Who ran from them comes later, and with fewer. Javelins hurt them. Shield, blade, two months of drill.',
  slinger: 'Far and cheap. They run from a line, and riders catch them. One month of drill.',
  peltast:
    'They wear down spears and walk away. Bad among trees and against riders. Shield, javelins, two months.',
  archer:
    'The furthest reach. Good against who comes slowly. Riders reach them first. A bow and four months.',
  veteran:
    'They found land here, and hold a line better than anybody. Slow now, so javelins and arrows hurt them. Shield, blade, no drill.',
  ballista:
    'Four men and one engine. Its bolts go through shields, far over the field or down from a tower. Helpless when somebody reaches it. Three months.',
  rider:
    'Eight men. They catch who throws, and come at open sides. Spears stop them. Shield, blade, horse, four months.',
};
export const PIECE_NAMES: Record<Piece, string> = {
  shields: 'Shields',
  blades: 'Blades',
  throwing: 'Slings and javelins',
  bows: 'Bows',
  horses: 'Horses',
  ballistas: 'Bolt throwers',
};
const LACKS: Record<Piece, string> = {
  shields: 'a shield',
  blades: 'a blade',
  throwing: 'something to throw',
  bows: 'a bow',
  horses: 'a horse',
  ballistas: 'an engine',
};
export const PIECE_LINES: Record<Piece, string> = {
  shields: '1½ loads of wood for 16',
  blades: '1 load of iron and half a load of wood for 16',
  throwing: '1 load of wood for 16',
  bows: '2 loads of wood for 16, two months',
  ballistas: '3 loads of wood and 2 of iron for one, two months',
  horses: `${LOTS.horses.coins} coins for ${LOTS.horses.makes}, six months`,
};

export const WAR_WORDS = {
  noLot: 'No band waits for arms',
  rests: 'The town is at peace, so it rests',
  noArmoury: 'Needs an armoury',
  toPage: 'Defence',
  done: (part: number) => `${part} of 100`,
  ofLoads: (now: string, all: string) => `${now} of ${all}`,
  ofRoom: (now: number, room: number) => `${now} of ${room}`,
  making: (piece: Piece) =>
    piece === 'ballistas' ? 'A bolt thrower' : `${PIECE_NAMES[piece]} for ${LOTS[piece].makes} men`,
  page: {
    quiet: 'Nobody is on his way.',
    peace: 'From here on nobody comes.',
    bands: 'Bands',
    noBands: 'No band yet. Everybody is at work.',
    places: (now: number, most: number) => `${now} of ${most}`,
    form: 'Form a band',
    problems: {
      peace: 'Nobody comes to this town',
      armoury: 'Needs an armoury',
      full: 'One band for 250 people',
      field: 'Needs a drill field',
      veterans: 'All who live here stand in a band',
    },
    ready: 'Ready',
    called: 'Out',
    lacks: (men: number, piece: Piece) => `${men} ${plural(men, 'man lacks', 'men lack')} ${LACKS[piece]}`,
    fewMen: 'Too few neighbours',
    drill: (halves: number) =>
      halves > 1
        ? `Drill ${Math.ceil(halves / 2)} ${plural(Math.ceil(halves / 2), 'month', 'months')}`
        : 'Drill half a month',
    noField: 'Needs a drill field',
    noShop: (name: string) => `Needs a ${name.toLowerCase()}`,
    skill: (n: number) => `${n} ${plural(n, 'fight', 'fights')}`,
    men: (n: number) => `${n} men`,
    who: 'Who they are',
    stops: 'When they go, this stops',
    stopsNothing: 'No work stops when they go.',
    drop: 'Send them home',
    stone: 'The stone',
    arms: 'In the armoury',
  },
  raid: {
    title: 'Before they come',
    inMonths: (n: number) => (n > 0 ? `in ${n} ${plural(n, 'month', 'months')}` : 'this month'),
    unknown: 'Nobody knows yet how many. Smoke in the hills comes first.',
    aim: (men: number, place: string) => `${men} men for the ${place}`,
    theirs: 'Who comes',
    where: 'Where we meet them',
    fields: {
      trees: 'Among trees',
      slope: 'On the slope',
      narrow: 'In a narrow place',
      open: 'On open grass',
    },
    /** They leave it in the camp when we go out. */
    brings: 'Against the wall',
    ladders: 'ladders',
    than: { near: 'near the homes', far: 'further out' },
    choose: 'What do we say?',
    says: 'Say nothing, and the ready bands go out. With no band ready, they take what they want.',
    /** The answer to meet them on land, when they come by boat. The second part is for more than one boat. */
    beach: 'The ready bands leave their work for two months, and wait on the beach.',
    late: 'The boats are too near. Our people need a month to gather.',
    slips: 'One of the boats lands where nobody stands, and takes its loads.',
    saysSea:
      'Say nothing, and our ships go out if they may win. Else the ready bands go, and without them they take what they want.',
    show: 'Show the place',
    sent: (answer: RaidAnswer) => (answer === 'go' ? 'We go out.' : 'We leave the door open.'),
  },
  fight: {
    title: 'They are here',
    ground: (men: number, theirs: number, byBoat = false) =>
      `${men} of ours stand on open ground. ${theirs} men come up ${byBoat ? 'from the water' : 'the road'}.`,
    water: (men: number, theirs: number) =>
      `${men} of ours are on the water. ${theirs} men in boats row towards them.`,
    wall: (men: number, theirs: number) => `${men} of ours hold the wall. ${theirs} men stand before it.`,
    waits: 'The calendar waits.',
    chance: 'To hold the field',
    onWall: 'To hold the wall',
    onWater: 'To turn them back',
    heLeads: (name: string) => (name ? `${name} leads` : 'The captain leads'),
    iLead: 'I lead',
    begin: 'Begin',
    end: 'To the end',
    /** How much is left to throw, from 1 to 0. */
    throws: (part: number) =>
      part > 0.5 ? 'much to throw' : part > 0 ? 'little to throw' : 'nothing to throw',
    manners: { hold: 'Hold', go: 'Advance', shields: 'Shields up', back: 'Draw back' },
    all: 'All bands',
    /** To this one of theirs. */
    goAt: (name: string) => `Advance on ${name}`,
    choose: 'Put your bands in their places.',
    place: (name: string) => `${name}: press where it stands, drag to where it looks.`,
    ours: 'Ours',
    theirs: 'Theirs',
    pause: 'Pause',
    goOn: 'Go on',
    men: (n: number, of: number) => `${n} of ${of}`,
    /** From the whole heart down to the last of it. The word stands beside the bar. */
    heart: ['Calm', 'Uneasy', 'Shaken', 'About to run'],
    ran: 'Ran home',
    went: 'Went home',
    doing: { stands: 'Wait', walks: 'Walk', fights: 'Fight', home: '' },
  },
  report: {
    won: 'They went back up the road',
    wonSea: 'They rowed away',
    lost: 'They took what they came for',
    home: 'We drew back',
    ours: 'Ours',
    theirs: 'Theirs',
    called: 'Men',
    hurt: 'Hurt, at home',
    died: 'Died',
    worth: (coins: number) => `At the gate it would have brought ${number(coins)} coins.`,
    healed: (months: number) => `Who is hurt works again in ${months} months.`,
    lostLoads: (loads: number, coins: number) =>
      `They took ${loadWords(loads)}${coins ? ` and ${number(coins)} coins` : ''}.`,
    close: 'Go on',
  },
  odds: { sure: 'Sure', likely: 'Likely', even: 'Even', unlikely: 'Unlikely', hopeless: 'Hopeless' },
  falls: (n: number) => `About ${n} of 100 fall. Half of those stand up the next day.`,
  theirDead: (n: number) => `${n} of theirs died here too. We do not know the ${plural(n, 'name', 'names')}.`,
  pension: {
    asks: (homes: number) =>
      `The council asks: ${PENSION.coins} coins each January for ${homes > 1 ? 'their homes' : 'his home'}, for ${PENSION.years} years?`,
    yes: (coins: number) => `Yes, ${coins} a year`,
    no: 'No',
    home: `The town gives them ${PENSION.coins} coins each January.`,
    now: (homes: number) =>
      `${homes} ${plural(homes, 'home gets', 'homes get')} ${PENSION.coins} coins each January.`,
  },
  mourns: (name: string) => `They mourn ${name}. One pair of hands less for ${MOURNING} months.`,
};
const loadWords = (loads: number) =>
  loads === 0
    ? 'nothing'
    : `${Number.isInteger(loads) ? loads : loads.toFixed(1)} ${plural(loads, 'load', 'loads')}`;

/** The four answers, on their buttons, and what each one costs. */
export const ANSWER_WORDS: Record<RaidAnswer, { name: string; so: string }> = {
  talk: { name: 'Give them work', so: 'They get tools and a door, and become neighbours.' },
  pay: { name: 'Pay', so: 'They go. The next band asks a fifth more.' },
  go: { name: 'Go out', so: 'The ready bands meet them. They leave their work a month before.' },
  shut: {
    name: 'Shut the gates',
    so: 'The bands go up on the wall. No cart comes in or out until they leave.',
  },
  sail: {
    name: 'Sail out',
    so: 'Our ships meet them on the water. The spears on board leave their work a month before.',
  },
  give: { name: 'Leave the door open', so: 'They take what they can carry. Nobody is hurt.' },
};
export const ANSWER_NEEDS = {
  plots: 'Empty plots on a street',
  food: 'Months of food in the town',
  loads: (loads: number, place: string) => `${loads} ${plural(loads, 'load', 'loads')} from the ${place}`,
  coins: (coins: number) => `${number(coins)} coins`,
  none: 'No band is ready',
};

// ---------- the wall of the town ----------
/** Why no wall can stand here, and what the masons say. */
export const WALL_WORDS = {
  edge: 'Too near the edge',
  taken: 'Something stands here',
  field: 'A crop grows here',
  tree: 'Trees grow here. Clear them first',
  ground: 'No wall stands on this ground',
  level: 'A tower needs level ground',
  bridge: 'No gate on a bridge',
  street: 'A street runs here. Put a gate on it',
  gate: 'A gate needs a straight street and a free tile on each side',
  peace: 'Only a town that knows raids builds a wall',
  stands: 'The wall stands here already',
  money: 'Not enough coins',
  sound: 'Nothing is broken here',
  besieged: 'Not while they stand before the gate',
};
export const WALL_NAMES: Record<WallPart, string> = {
  fence: 'Fence on a bank',
  wall: 'Wall',
  gate: 'Town gate',
  tower: 'Wall tower',
};
export const WALL_TOOLS: Record<WallTool, string> = {
  townFence: 'Fence on a bank',
  townWall: 'Wall',
  townGate: 'Town gate',
  townTower: 'Wall tower',
};
const goodsText = (goods: [good: Good, units: number][]) =>
  goods.map(([good, units]) => `${exactLoads(units)} of ${good}`).join(', ');
export const WALL_PANEL = {
  price: (coins: number, goods: [Good, number][]) => `${number(coins)} coins, ${goodsText(goods)}`,
  waits: (goods: [Good, number][]) => `The masons wait for ${goodsText(goods)}.`,
  next: 'The masons finish another part first.',
  hands: 'The masons need more hands.',
  builds: 'The masons are at work.',
  mends: 'The masons close the hole.',
  besieged: 'Nobody works outside now.',
  ready: {
    wall: 'Two bands can stand up here.',
    fence: 'A band can stand behind the stakes.',
    gate: 'The street goes through.',
    tower: 'Four men see far from here.',
  },
  lowGate: 'Gate of a fence',
  shut: 'Shut. Nobody goes through.',
  broken: 'A piece is out. Anybody can climb in.',
  mend: (coins: number) => `Mend it for ${number(coins)}`,
  remove: 'Remove',
  left: 'Work left',
  weeks: (weeks: number) => `${weeks} ${plural(weeks, 'week', 'weeks')}`,
  crew: 'When the gates are shut',
  crewSays: `${SHUT.crew} hands stay here`,
  // On the page Defence.
  title: 'Wall',
  open: (homes: number) => `Still open. They can walk to ${homes} ${plural(homes, 'home', 'homes')}.`,
  closed: 'The ring is closed.',
  outside: (homes: number) => `${homes} ${plural(homes, 'home stands', 'homes stand')} outside.`,
  brings: 'They build engines. They will come over the wall or through it.',
  passes: (men: number) => `A band of up to ${men} men walks on when it sees this.`,
  way: 'Show their way in',
  none: 'No wall yet. A line of fence or wall, water and high ground shuts them out.',
  tries: (bands: boolean) =>
    bands ? 'They are many. They will try the wall.' : 'They are many, and nobody holds the wall.',
  sits: 'They will sit before the gate and go after three weeks.',
  crews: (hands: number) => `${hands} hands at the gates and on the towers`,
};

// ---------- the wall of notices ----------
interface RaidNews {
  cause: string;
  /** The same people once more, in a quarrel. */
  again: string;
  smoke: string;
  ask: (men: number, aim: Kind, isFeared: boolean, months: number) => string;
  talk: string;
  pay: (coins: number) => string;
  give: (loads: number) => string;
  sit: (men: number) => string;
  shut: (burnt?: Kind) => string;
  shutLoads: (loads: number) => string;
  passed: (men: number) => string;
  turn: string;
  over: (past: PastRaid) => string;
}
const places: Partial<Record<Kind, string>> = { granary: 'granary', store: 'store' };
export const aimName = (kind: Kind) => places[kind] ?? 'store';
/** What is the same for everybody who comes by boat. They never stand before a gate, so for that the words of the road are enough. */
const BY_BOAT: Omit<RaidNews, 'cause' | 'smoke' | 'talk' | 'turn'> = {
  again: 'The boats are back behind the point.',
  ask: (men, aim, isFeared, months) =>
    `${isFeared ? 'Fewer now. ' : ''}${men} men in boats, in ${months === RAIDS.told.number ? 'three' : 'six'} months, for the ${aimName(aim)}. In the last three they close the water. Open Defence and answer them.`,
  pay: (coins) => `We paid ${number(coins)} coins. They counted them in the boat, and rowed off.`,
  give: (loads) =>
    loads > 0
      ? `The door stood open. They carried ${loadWords(loads)} down to the water and pushed off before dark.`
      : 'They walked up from the water and found an empty store. They walked down again.',
  sit: () => '',
  shut: () => '',
  shutLoads: () => '',
  passed: (men) =>
    `${men} men in boats came round the point and saw our ships. They turned, and nobody had to shout.`,
  over: ({ how, sea, ours, theirs, loads = 0 }) => {
    const dead = ours!.died
      ? `${ours!.died} of ours died, and ${theirs!.died} of theirs.`
      : theirs!.died
        ? `All of ours came home. ${theirs!.died} of theirs did not.`
        : 'Everybody lives.';
    if (how === 'won')
      return sea
        ? `They turned and rowed away, slowly, with their wounded between the benches. ${dead} We pull our ships up to dry.`
        : `They pushed off and rowed away. ${dead} ${loads ? `One boat landed where nobody stood, and took ${loadWords(loads)}.` : 'We sweep the street down to the water.'}`;
    return `${sea ? 'Our ships came home first. ' : ''}They took ${loadWords(loads)} from us. ${dead} We sweep the street.`;
  },
};
/** What one sees and what the town loses in the months before the day. */
export const SEA_NEWS = {
  blocks:
    'Strange boats close the water. No ship comes in, and our fishers stay on the bank. Open Defence and answer them.',
  /** The council, once, after the first visit from which they went home with something. */
  council:
    'After the boats, Avillius wants guard boats for the fishers. Petronius has counted the oars, and would rather pay. Herennia asks for a name.',
};
/** The sign writer, while nobody has answered them. */
export const SEA_GUIDE = {
  say: 'I can paint a boat. I cannot talk to one. Somebody has to.',
  task: 'Open Defence and answer the men in the boats.',
};
export const RAID_NEWS: Record<Enemy, RaidNews> = {
  // Invented. That the men of Sextus Pompeius were beaten in 36 BCE is not.
  crews: {
    ...BY_BOAT,
    cause:
      'Two boats lay on the sand. Their men rowed for Sextus Pompeius. They want to fish here. In a year they take what they find.',
    smoke: 'A fire on the far beach last night, and none of our fishers was there.',
    talk: 'They pulled their boats up beside ours and asked which house is free. One of them mends nets better than we do.',
    turn: 'The fire on the far beach is out. Somebody up the coast needed rowers.',
  },
  // Invented too, and no writer speaks of boats like these on the lake in our years.
  lakemen: {
    ...BY_BOAT,
    cause:
      'A boat from the far end of the lake lay off our bank. They want to fish. In a year they take what they find.',
    smoke: 'A fire across the lake last night, where nobody lives.',
    talk: 'They came down the lake with their pots and their grandmothers, and asked which house is free.',
    turn: 'The boats went back up the lake. The snow was less this year.',
  },
  valley: {
    cause:
      'People of the high valleys stood at the ford with their goats. The winter took their hay, and a fence of ours stands on their old path. They looked at our granary for a long time. A year from now they come down.',
    again:
      'They are on the path again, above the trees. They still need grain, and a year from now they come down.',
    smoke: 'Fires on the slope, high up, where nobody of ours ever sleeps.',
    ask: (men, aim, isFeared, months) =>
      `${isFeared ? 'They do not like our spears, so fewer come. ' : ''}${men} men from the valleys, in ${months === RAIDS.told.number ? 'three' : 'six'} months, for the ${aimName(aim)}. Open Defence and tell me what we say to them.`,
    talk: 'They took the grain on their backs and sang on the way up. One of the goats is ours now.',
    pay: (coins) =>
      `We paid ${number(coins)} coins. They bit on each of them, and then they laughed about it.`,
    give: (loads) =>
      loads > 0
        ? `The door stood open. They took ${loadWords(loads)} on their backs, up the whole slope.`
        : 'They found an empty store. An old man of theirs shook his head, and left us a cheese.',
    sit: (men) =>
      `${men} men sit under the trees before the gate and sharpen their axes. It is shut, and we have bread.`,
    shut: (burnt) =>
      burnt
        ? `They went home before the snow. The ${BUILDING_NAMES[burnt].toLowerCase()} outside burned in the night. The gates are open again.`
        : 'They went home before the snow, and took nothing. The gates are open again.',
    shutLoads: (loads) =>
      `They went, with ${loadWords(loads)} from the store outside. The gates are open again.`,
    passed: (men) =>
      `${men} men looked at our wall from the trees. A wall is no mountain, they said, but they went home.`,
    turn: 'The pass is open early this year. They went up again to their own grass.',
    over: ({ how, ours, theirs, loads = 0 }) => {
      const dead = ours!.died
        ? `${ours!.died} of ours died, and ${theirs!.died} of theirs.`
        : theirs!.died
          ? `All of ours came home. ${theirs!.died} of theirs did not.`
          : 'Everybody lives.';
      return how === 'won'
        ? `They went up again, slowly, with their wounded between them. ${dead} We sweep the street.`
        : `They took ${loadWords(loads)} from us. ${dead} We sweep the street.`;
    },
  },
  unpaid: {
    again: 'The soldiers still have no land. They have counted again, and a year from now they come again.',
    cause:
      'Soldiers sit in the fields of a dead man. They served ten years and got a letter. They read it to us, twice. A year from now they come for the rest.',
    smoke: 'Smoke in straight rows. Soldiers light their fires like that.',
    ask: (men, aim, isFeared, months) =>
      `${isFeared ? 'They know what spears cost, so fewer come. ' : ''}${men} men who were never paid, in ${months === RAIDS.told.number ? 'three' : 'six'} months, for the ${aimName(aim)}. Open Defence and tell me what we say to them.`,
    talk: 'They laid their swords in a cart and covered it with hay. One asked what grows best here.',
    pay: (coins) => `We paid ${number(coins)} coins. They signed for it, each of them. It is a habit.`,
    give: (loads) =>
      loads > 0
        ? `The door stood open. They took ${loadWords(loads)} and wrote down how much.`
        : 'They opened an empty store, and shut it again like people who know empty stores.',
    sit: (men) => `${men} men have dug a ditch round their own tents. The gate is shut, and we have bread.`,
    shut: (burnt) =>
      burnt
        ? `They went in good order. The ${BUILDING_NAMES[burnt].toLowerCase()} outside burned in the night. The gates are open again.`
        : 'They filled in their ditch and went. The gates are open again.',
    shutLoads: (loads) =>
      `They went, with ${loadWords(loads)} from the store outside. The gates are open again.`,
    passed: (men) => `${men} soldiers looked at our wall for an hour, and shook their heads. They walked on.`,
    turn: 'Somebody in Rome found their names on a list. They have gone to ask for the rest of it.',
    over: ({ how, ours, theirs, loads = 0 }) => {
      const dead = ours!.died
        ? `${ours!.died} of ours died, and ${theirs!.died} of theirs.`
        : theirs!.died
          ? `All of ours came home. ${theirs!.died} of theirs did not.`
          : 'Everybody lives.';
      return how === 'won'
        ? `They took up their wounded and went. ${dead} Nobody here calls them robbers.`
        : `They took ${loadWords(loads)} from us. ${dead} We sweep the street.`;
    },
  },
  road: {
    again: 'The men on the hill are back.',
    cause:
      'Our carts go out full. Men without work sit on the hill and count them. A year from now they stop counting.',
    smoke: 'Smoke on the hill, more than one fire. A family passed the gate with all its pots.',
    ask: (men, aim, isFeared, months) =>
      `${isFeared ? 'They heard of our spears, so fewer come. ' : ''}${men} men, in ${months === RAIDS.told.number ? 'three' : 'six'} months, for the ${aimName(aim)}. Open Defence and tell me what we say to them.`,
    talk: 'They came down with a cart and no clubs. One of them asked me where the well is.',
    pay: (coins) => `We paid ${number(coins)} coins. They counted twice and left before noon.`,
    give: (loads) =>
      loads > 0
        ? `The door stood open. They took ${loadWords(loads)} and closed it behind them.`
        : 'The door stood open and the shelves were bare. They looked at us and left.',
    sit: (men) => `${men} men sit in the grass before the gate. It is shut, and we have bread.`,
    shut: (burnt) =>
      burnt
        ? `They went. The ${BUILDING_NAMES[burnt].toLowerCase()} outside burned in the night. The gates are open again.`
        : 'They went, and took nothing. The gates are open again.',
    shutLoads: (loads) =>
      `They went, with ${loadWords(loads)} from the store outside. The gates are open again.`,
    passed: (men) =>
      `${men} men looked at our wall from the hill and counted who stands on it. They walked on.`,
    turn: 'The men on the hill put out their fires. Somebody down the valley had work for them.',
    over: ({ how, ours, theirs, spears, loads = 0 }) => {
      const dead = ours!.died
        ? `${ours!.died} of ours died, and ${theirs!.died} of theirs.`
        : theirs!.died
          ? `All of ours came home. ${theirs!.died} of theirs did not.`
          : 'Everybody lives.';
      if (how === 'won')
        return `They went back up the road. ${dead} ${spears ? 'They will tell the others about our spears.' : 'We sweep the street.'}`;
      return `They took ${loadWords(loads)} from us. ${dead} We sweep the street.`;
    },
  },
};

/** On the page of the handbook. */
export const RAID_RULES = {
  first: `No raid comes before ${RAIDS.people} people, in the first two years, or in June and July.`,
};
