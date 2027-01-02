// The town council: three people who want different things. The rules for the voice are those of annals.ts: dry, warm,
// short, true. At most 30 words. Nobody jokes about hunger, and the poor street is never the joke.
import type { CouncilAsk, CouncilMember, CouncilWork } from '../../sim/types';
import { number, plural } from './format';

export interface MemberWords {
  name: string;
  /** On the card, below the name. */
  who: string;
  /** For a button and a row. */
  short: string;
  /** On the stone of a work: small, as he or she asked. */
  stone: string;
  /** The same on the map, where a letter has three dots. */
  mark: string;
  hear: string;
}
export const COUNCIL_NAMES: Record<CouncilMember, MemberWords> = {
  petronius: {
    name: 'Marcus Petronius',
    who: 'counts the coins.',
    short: 'Petronius',
    stone: 'M · PETRONIVS',
    mark: 'PETRO',
    hear: 'Hear him',
  },
  herennia: {
    name: 'Herennia',
    who: 'is priestess of Ceres. Women have no seat, so she brings a chair.',
    short: 'Herennia',
    stone: 'HERENNIA',
    mark: 'HEREN',
    hear: 'Hear her',
  },
  avillius: {
    name: 'Publius Avillius',
    who: 'speaks for the lower street. His father was not free.',
    short: 'Avillius',
    stone: 'P · AVILLIVS',
    mark: 'AVILL',
    hear: 'Hear him',
  },
};

/** The stages of the great works have words of their own. */
const STAGES_OF = {
  temple: ['altar', 'platform', 'walls', 'roof', 'opening'],
  marketHall: ['yard', 'stalls', 'fishHouse', 'beds'],
  // The fourth stage asks who drinks first: that is the "pipe" of Avillius.
  aqueduct: ['spring', 'channel', 'arches', 'pipe', 'twin'],
} as const;
type Staged = keyof typeof STAGES_OF;
type Thing = Exclude<CouncilWork, Staged> | (typeof STAGES_OF)[Staged][number];
export const thingOf = ({ work, stage = 0 }: Pick<CouncilAsk, 'work' | 'stage'>): Thing =>
  work === 'temple' || work === 'marketHall' || work === 'aqueduct' ? STAGES_OF[work][stage] : work;

/** "Herennia asks for ..." */
export const COUNCIL_THINGS: Record<Thing, string> = {
  theatre: 'a Theatre',
  altar: 'an Altar for Ceres',
  platform: 'a Temple platform',
  walls: 'walls for the temple',
  roof: 'a roof for the temple',
  opening: 'paint for the temple',
  food: 'a Food shop',
  baths: 'baths',
  fountain: 'a fountain',
  watch: 'a Watch post',
  garden: 'a garden',
  square: 'a square',
  statue: 'a Memorial',
  bridge: 'a bridge',
  yard: 'a market hall',
  stalls: 'stalls for the market hall',
  fishHouse: 'a fish house for the market hall',
  beds: 'beds above the market hall',
  spring: 'an aqueduct',
  channel: 'a channel for the aqueduct',
  arches: 'arches for the aqueduct',
  twin: 'a second channel on the aqueduct',
  pipe: 'the first water for the streets',
  largeBaths: 'large baths',
};

/** The first time, the second time and so on. After the last line the first one comes back. */
type Lines = Partial<Record<Thing, string[]>>;
const lineOf = (lines: Lines, ask: CouncilAsk) => {
  const all = lines[thingOf(ask)] ?? [''];
  return all[ask.nth % all.length];
};
/** Why he or she asks. */
const ASKS: Record<CouncilMember, Lines> = {
  petronius: {
    bridge: [
      'Our carts go around the river each day. The river costs nothing. The drivers do.',
      'I walked beside a cart to the other bank. I had time to add up the wages on the way.',
    ],
    yard: [
      'Each small shop fetches its own goods and has its own excuse. Put them in one yard. Then I count once, and hear one excuse.',
      'The first hall saves me a walk each morning. The other end of the town still costs me one. I am not young.',
    ],
    stalls: [
      'There is a yard now, and one seller in it. He waves at me. Give him stalls, and somebody to talk to.',
    ],
    fishHouse: [
      'The hall sells beans and pork, and has no cool room. Fish does not wait. I would like to sell it before it changes its mind.',
    ],
    beds: [
      'Merchants look at our shelves and leave before dark, because their bed is in another town. Give them one upstairs. They will look again.',
    ],
    fountain: [
      'Decent homes pay more tax than Plain ones, and they want a fountain. That is all I know about water.',
      'Homes without a fountain still pay little. I can point at them from here.',
    ],
    watch: [
      'A Watch post costs little. A night without one can cost a street.',
      'The Watch post misses some streets. I know what is in those houses. I have the list.',
    ],
    garden: [
      'I went to price a garden. The gardener charged me for the bench. I had only sat down to count.',
      'The last garden did not ruin us. I checked twice. I could bear one more.',
      'I pass the gardens on my way to the chest. It takes longer now. Do another one, before I enjoy it.',
    ],
  },
  herennia: {
    theatre: ['The children on my street act out the market. Give them seats.'],
    altar: [
      'Ceres feeds us, and we thank her standing in a field. Give her an altar. She does not need much, at first.',
    ],
    platform: ['The altar stands in the grass, like a table after a feast. It needs a temple platform.'],
    walls: ['The goddess has a floor now. Give her walls, so that the wind stops reading the prayers.'],
    roof: ['It rained on the goddess. She said nothing. I heard it.'],
    opening: ['The temple is ready, and grey. Give me paint, and I ask for nothing more. Until next time.'],
    spring: [
      'There is a spring up there that nobody has led anywhere. In Rome they put a name on the aqueduct. I have a name.',
      'The second spring still runs into the grass. People here look up at one aqueduct. Let them turn their heads.',
    ],
    channel: [
      'The spring has a basin of stone now. It is beautiful, and nobody walks that far to see it. Dig the channel towards the town.',
    ],
    arches: [
      'Nobody stops to look at a channel in the grass. A child in the last street could see the aqueduct.',
    ],
    twin: [
      'There is room for a second channel on top of the first. They told me that women should not climb. I looked anyway.',
    ],
    statue: [
      'We did something good, and in ten years nobody will know. Put up a memorial. I have the words already.',
      'I found another good deed that nobody wrote down. I also found a corner for it.',
    ],
    square: [
      'A town needs one place where people stand still. How else will they read a name?',
      'One square is an accident. Two are a town.',
    ],
  },
  avillius: {
    food: [
      'The Food shop’s round ends before it reaches us. I can show you the door where the hawker turns back.',
      'Another street waits for its hawker. I have no better words than the last time.',
    ],
    fountain: [
      'In {street} they carry water before they carry anything else. I did it for twelve years.',
      'There is one more street where the jars go out at dawn. I know it by the sound.',
    ],
    pipe: [
      'The tower comes next, and then somebody drinks first. The good houses have asked already. Let it be the streets.',
      'A new tower, and the old question. The gardens of good houses can wait a year. A thirsty street does not wait well.',
      'My mother still keeps two full jars by the door, in case. Lead the first pipe to the fountains. Perhaps she will use one for flowers.',
    ],
    largeBaths: [
      'Each evening the whole town wants to wash, and the last ones go home dusty. Build one house that is large enough for all of them.',
      'There is water now, and there are people who smell of clay and smoke. In my head I have brought them together. Do it in stone.',
      'The new streets wash in a bowl. I have seen it. It is a good bowl, and it belongs to six families.',
    ],
    baths: [
      'After work the whole street smells of its work. In the water a potter and a judge look the same.',
      'From some streets the baths are too far. People come out clean, and come home dusty.',
    ],
    watch: [
      '{street} has the most lamps and the least sleep. Send us somebody who walks past at night.',
      'I walked home with the watchman. Halfway down our street he turned back. I went on alone.',
    ],
    garden: [
      'The children of {street} know one flower. It is on a plate, and the plate is broken.',
      'The next street looks at the garden of the first. It is a short walk, but not after a long day.',
      'I keep a list of streets with nothing green. It is shorter now. It is still a list.',
    ],
    square: [
      'The benches before good houses are for guests. Make a place where anybody may sit.',
      'The old man has company now, and the bench is full. One more, in another street.',
    ],
  },
};
/** What the same person says when it stands there. */
const THANKS: Record<CouncilMember, Lines> = {
  petronius: {
    bridge: [
      'The carts are home early now. I asked the drivers what they do with the time. I should not have asked.',
      'I stood on the bridge and counted carts. It was the best morning of the year.',
    ],
    yard: [
      'One gate, and one list. I stood there the whole morning. Somebody sold me a loaf, and I forgot to ask the price.',
      'I count one hall in the morning and the other one in the evening. My wife says that I look rested.',
    ],
    stalls: [
      'Two sellers now. They left together and came back from different streets. I have both lists, and both are right.',
    ],
    fishHouse: ['There is a cool room now. The cat found it before any fish did. I count her too.'],
    beds: ['A merchant slept above the beans last night. He came down, and bought what he had not come for.'],
    fountain: [
      'It is paid. I drank one cup, and wrote it down.',
      'A second fountain, a second cup. I wrote that down too.',
    ],
    watch: [
      'Somebody passes my door each night. I sleep badly, but I feel that it is worth it.',
      'I heard the watchman cough outside my door. A little later I heard him at the far end of the street.',
    ],
    garden: [
      'It is green, it is paid, and nobody thanked me. So all is well.',
      'I took the long way to the chest this morning. The rosemary is in flower.',
      'A gardener greeted me. I greeted him back. This is how it begins.',
    ],
  },
  herennia: {
    theatre: ['We sat down before the builders had taken the ropes away. My chair stayed at home.'],
    altar: [
      'The altar stands. Somebody left an egg on it the first day. I think that it was for the goddess.',
    ],
    platform: ['From up there you see the whole town. The goddess sees it too now. Behave.'],
    walls: ['The prayers echo now. Some people have begun to whisper.'],
    roof: ['It rained, and we stood inside and listened. Nobody wanted to go home.'],
    opening: ['It is open. My name is on the stone, but small. People with good eyes will remember me.'],
    spring: [
      'I put my hand in it first. It is colder than you think. I will say so at every feast.',
      'We have two springs now. I can no longer say which one is mine. I say both.',
    ],
    channel: [
      'They laid the last pipe, and somebody put his ear to it. Then we all did. It sounds like a crowd, very far away.',
    ],
    arches: ['Travellers see them before they see the town. They ask whose they are. I let them read.'],
    twin: [
      'The water walks above the street twice now. I stood below it and felt small. It was pleasant, for once.',
    ],
    statue: [
      'I kept the words short. My name is only the last one.',
      'Some people read every stone in this town. There are two of them, and I am one.',
    ],
    square: [
      'People stand there and talk until dark. Nobody has said my name yet. I can wait.',
      'They say now: we meet at the stone. They mean mine.',
    ],
  },
  avillius: {
    food: [
      'The street is quiet in the evening now. That is how it sounds when people have eaten.',
      'A hawker walks there now. The children heard him first.',
    ],
    fountain: [
      'My mother went to look at it. She carried nothing. She only stood there.',
      'It was quiet at dawn. I woke up from it.',
    ],
    pipe: [
      'The women at the corner tried the new water, said nothing, and filled their jars again. That is praise.',
      'The fountain runs at night too. I went to listen. Two neighbours had the same idea.',
      "There are flowers in one of my mother's jars now. The other one is still full. She says that you never know.",
    ],
    largeBaths: [
      'The potter came out, and nobody knew him. He had to say his name twice.',
      'A boy asked me why the ceiling is round. So that your voice comes back, I said. He tried it all afternoon.',
      'A room full of people, and nobody asked whose son I am. It was warm, and loud.',
    ],
    baths: [
      'The judge sat beside a potter. They talked about feet.',
      'Now two baths argue about whose water is warmer. I try both, to be fair.',
    ],
    watch: [
      'The children know the watchman by name. He pretends that he does not like it.',
      'He knows all the doors now, and which dogs mean it.',
    ],
    garden: [
      'Somebody picked the first flower on the first day. I will not say who. She is six.',
      'The neighbours planted something of their own beside it. It is an onion. We let it stand.',
      'Somebody sleeps there at noon. I thought about it. That is what it is for.',
    ],
    square: [
      'An old man sits there each morning, and nobody has told him to go. He came to tell me. Twice.',
      'They play a game with stones there. I lost. I will go again.',
    ],
  },
};
/** "district" is the name that the player gave to the ground of this work. Without one it is the lower street. */
export function councilAsk(ask: CouncilAsk, district?: string) {
  const says = lineOf(ASKS[ask.member], ask).replace('{street}', district ?? 'the lower street');
  if (ask.work === 'theatre')
    return `${says} Avillius says, “Our bakers sleep by day. Who will ask the children to clap softly?”`;
  return says && says[0].toUpperCase() + says.slice(1);
}

/** What the member remembers of the last time. "other" is the one who got it instead. */
export const COUNCIL_MEMORY: Record<
  CouncilMember,
  { done: string; refused: string; passed: (other: string) => string }
> = {
  petronius: {
    done: 'Last time you did what I asked. I looked for a mistake, and found none.',
    refused: 'Last time you kept the coins. I was against it, and a little proud of you.',
    passed: (other) => `Last time you chose ${other}. I have the bill here. I only mention it.`,
  },
  herennia: {
    done: 'People still talk about last time. I began it.',
    refused: 'Last time you said no. The goddess has forgotten it. I am not a goddess.',
    passed: (other) => `Last time you chose ${other}. It is very useful, I am told.`,
  },
  avillius: {
    done: 'Last time you listened. They sent me back with a longer list.',
    refused: 'Last time you said no. They asked me what you are like. I said you were busy.',
    passed: (other) =>
      `Last time you chose ${other}. I told the street that we are next. They have heard that before.`,
  },
};

const things = (ask: CouncilAsk) =>
  `${COUNCIL_NAMES[ask.member].short} asks for ${COUNCIL_THINGS[thingOf(ask)]}`;
/** What the sign writer paints. */
export const COUNCIL_NOTICES = {
  /** One rank too early. */
  early:
    'Three people sit under the portico and call themselves a council. Nobody asked them to. They have opinions.',
  first: (ask: CouncilAsk) => `The council meets for the first time. ${things(ask)}.`,
  one: (ask: CouncilAsk) => `The council met. ${things(ask)}.`,
  /** In the same year once more. */
  sooner: (ask: CouncilAsk) => `The chest is full, and the council met again. ${things(ask)}.`,
  two: (one: CouncilAsk, other: CouncilAsk) =>
    `The council met, and does not agree. ${things(one)}. ${things(other)}.`,
  done: (ask: CouncilAsk) => `${COUNCIL_NAMES[ask.member].name}: “${lineOf(THANKS[ask.member], ask)}”`,
};

/** The card, the row on the page Goals and council and the stone. */
export const COUNCIL_WORDS = {
  title: 'The council',
  hearBoth: 'Hear them',
  /** The work of this year is done, and there are coins left. */
  call: 'Ask for another wish',
  noWish: 'No wish today. They asked each other twice.',
  yes: 'We do it',
  /** A great work: the place is the choice of the player. */
  place: 'Choose the place',
  byHand: 'Choose the place on the map.',
  no: 'Not this year',
  show: 'Show me',
  gone: 'Something else stands there now, or nobody needs it any more.',
  /** The temple: who lived near it is gone, or the street is. */
  noHomes: 'No home can walk there now. Homes or a street near it change that.',
  /** What the town gets, in numbers. */
  gives: {
    theatre: (n: number) =>
      `Room for 40 floors. ${number(n)} ${plural(n, 'home hears', 'homes hear')} the crowd.`,
    food: (n: number) => `No Food shop’s round reaches ${number(n)} ${plural(n, 'home', 'homes')}`,
    baths: (n: number) => `${number(n)} ${plural(n, 'home has', 'homes have')} no baths near`,
    fountain: (n: number) => `${number(n)} ${plural(n, 'home has', 'homes have')} no fountain near`,
    watch: (n: number) => `No watchman passes ${number(n)} ${plural(n, 'home', 'homes')}`,
    beauty: (n: number, word: string) => `${number(n)} ${plural(n, 'home becomes', 'homes become')} ${word}`,
    /** The first stage of a hall. The price beside it is for this stage alone. */
    hall: (homes: number, all: number) =>
      `One house sells to ${number(homes)} ${plural(homes, 'home', 'homes')}. Four stages, ${number(all)} coins in all`,
    water: (n: number, all?: number) =>
      `${number(n)} water more${all ? `. Five stages, about ${number(all)} coins in all` : ''}`,
    pipe: (water: number, saved: number) =>
      `${number(water)} water more, and fountains near the tower take ${number(saved)} less`,
    largeBaths: (n: number) =>
      `${number(n)} ${plural(n, 'home wants', 'homes want')} baths and ${plural(n, 'has', 'have')} none`,
    bridge: (n: number) => `A shorter way for ${number(n)} ${plural(n, 'trip', 'trips')}`,
  },
  noHands: (n: number) => `Free ${n} ${plural(n, 'worker', 'workers')} for this work.`,
  hands: (n: number) => `${n} ${plural(n, 'worker', 'workers')}`,
  gardeners: (n: number) => `${n} ${plural(n, 'gardener', 'gardeners')}`,
  /** The row: what is asked, or how far it is. */
  asks: things,
  refused: 'You said: not this year',
  work: ({ member, ...ask }: CouncilAsk) => {
    const thing = COUNCIL_THINGS[thingOf(ask)].replace(/^an? /, '');
    return `${thing[0].toUpperCase()}${thing.slice(1)}, as ${COUNCIL_NAMES[member].short} asked`;
  },
  building: 'at work',
  done: 'done',
  /** On the panel of a work. The council decided it, so the stone says so. */
  byOrder: (name: string) => `${name}, by decision of the council`,
};
