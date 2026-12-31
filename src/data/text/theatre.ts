import type { Performance } from '../../sim/types';
import { number, plural } from './format';

/** How people came home, in turn. */
const ENDINGS: Record<Performance['show'], string[]> = {
  play: [
    'At the well they still argue who was right, father or son.',
    'Somebody cried in the second row. She says it was dust.',
    'The baker left early, for his oven. People told him the rest.',
    'It was long. Nobody has said so yet.',
  ],
  mime: [
    'The children walked home backwards.',
    'By evening six people could do the man with the goose.',
    'One joke was about our tax. We laughed carefully.',
    'Two dogs joined in, and did it rather well.',
  ],
  reading: [
    'They read our names aloud. People stood up for theirs.',
    'The new families heard who dug the first well.',
    'The clerk read the accounts. He never had such a crowd.',
    'An old man put one date right. He was there.',
  ],
};

/** The district from which most of them came. Without one, nothing is said about it. */
export function districtOf(districts: Performance['districts']): string {
  const [most] = [...districts].sort((a, b) => b.people - a.people);
  return most?.name ?? '';
}
const cameFrom = (people: number, districts: Performance['districts']) => {
  const name = districtOf(districts);
  return `${number(people)} came${name && `, most from ${name}`}`;
};

export const THEATRE_WORDS = {
  panel: 'Choose up to four afternoons each year. Leave a day empty to keep the fields working.',
  hillside: 'The hill carries the seats. People can sit on the grass at once.',
  flat: 'Level ground. First a bank of earth with grass, and later arches with a cool walk below.',
  /** Beside a place on a slope. */
  saves: ({ coins, loads, months }: { coins: number; loads: number; months: number }) =>
    `The hill saves ${number(coins)} coins, ${number(loads)} loads of stone and ${number(months)} months.`,
  needsPeople: (people: number) => `Begin this when the town has ${number(people)} people.`,
  question: [
    'Near the houses or somewhere quiet?',
    'What shall we sit on?',
    'Whose statue?',
    'Who sits in front?',
  ],
  wood: 'Wood in one month',
  stone: 'Stone in three months',
  actor: 'Lyde the mime',
  street: 'The lower street',
  play: 'A play',
  mime: 'Music and mime',
  reading: 'A town reading',
  nothing: 'No show',
  again: 'Repeat a show within a year and fewer people come.',
  /** Before he pays for more seats than people who can walk here. */
  far: (people: number) =>
    people
      ? `From the streets near it ${number(people)} come to a play. The other seats stay empty.`
      : 'Nobody lives near enough for a play.',
  /** Before he pays: for the first, second, third and fourth show of one kind within a year. */
  fills: [
    'Nobody has seen one this year. Everybody who can walk there comes.',
    'They saw one this year. Seven in ten come again.',
    'It is the third in a year. More than half stay at home.',
    'It is the fourth in a year. One in four comes.',
  ],
  /** What the street hopes for, and why. */
  hopes: {
    trouble: 'Bad months lie behind us. People want to laugh.',
    newDoors: 'Many doors are new. People want to hear whose town this is.',
    calm: {
      play: 'The evenings are quiet. People have time for a long story.',
      mime: 'It has been very quiet. People would like some noise.',
      reading: 'Nothing happened lately. People would like to hear about themselves.',
    },
  },
  glad: 'We still talk about the afternoon we went.',
  wishes: 'We would like an afternoon at the theatre.',
  closed: 'Choose a show day at the theatre.',
  booked: 'The cart has its orders. Choose another day.',
  poor: 'The chest cannot pay the players. We left the afternoon free.',
  missed: 'The cart did not arrive in time. Check the street from the gate.',
  /** One for each visit. Lyde's story goes on whatever the player chooses, and it is her own. */
  arrives: [
    'The players came through the gate. Lyde tried her first line from the cart.',
    'Lyde asked after the old man who laughed too early. She has six lines of a part for her sister.',
    'Lyde read her sister’s part to our carter. He says that no sister talks like that. She crossed out two lines.',
    'The man who owns the troupe found Lyde’s pages. He counted them and gave them back.',
    'Lyde carries the part in the lining of her cloak. It opens with a knock now.',
    'Lyde’s sister plays with another troupe, two days south. Our merchants took a letter for her.',
    'An answer waited here for Lyde. She read it beside the cart, and then to everybody.',
    'Her sister wants a better ending. Lyde tried three on us while they unloaded.',
    'People throw coins to the players. By law Lyde’s belong to her owner. He lets her hold the small ones. She counts.',
    'Lyde has put aside half of what her owner asks to let her go. She told only the baker, so we all know.',
    'Two sisters climbed down from the cart. They had argued about the ending all the way from the gate.',
    'Lyde came on foot this time, behind the cart. She has paid him, and is free. She asked for her old part.',
    'Lyde walked ahead of the cart and knocked at the bakery first.',
    'Both sisters came. One of them tries the echo before she says good day.',
    'The players have a new door. Lyde kept the old hinge, for the squeak.',
    'A boy from the lower street carried their drum from the gate. He did not want a coin for it.',
  ],
  report: ({ show, locals, strangers, sales, feeling, districts }: Performance, shown: number) =>
    `${cameFrom(locals, districts)}${strangers ? `, and ${number(strangers)} from outside` : ''}. ${sales ? `The shops took ${number(sales)} ${plural(sales, 'coin', 'coins')}. ` : ''}${feeling === 'hungry' ? 'Some went home hungry.' : feeling === 'unpaid' ? 'Some still wait for wages.' : ENDINGS[show][shown % ENDINGS[show].length]}`,
  lyde: 'Lyde came to see her statue. She asked to have the hands changed.',
  neighbours: 'The children from the lower street sat in front. Their mothers stood behind them.',
  bill: 'A show costs a day in the fields. Homes within five tiles hear it. The shaded walk reaches five tiles too.',
  proposal: {
    play: 'The story stays with us for eight months.',
    mime: 'Music brings the most strangers to the shops.',
    reading: 'The town sends word to the furthest streets.',
    nothing: 'The fields keep working and the street stays quiet.',
  },
  honour: (name: string) => `The statue of the ${name} looks straight at the back row.`,
  first: (name: string) => `The ${name} have the first row. Their youngest has turned round to watch us.`,
  actorCard: {
    name: 'Lyde',
    /** After her eleventh visit she is free: see "arrives". */
    about: (shown: number) =>
      shown > 11
        ? 'Lyde plays both sides of an argument. She paid the man who owned her, and stayed with the troupe. Her sister plays with her now.'
        : 'Lyde plays both sides of an argument. She wants to write a part for her sister. She is not free, and the troupe has an owner.',
    truth:
      'Many Roman mime actors were not free. Even Roman citizens who acted for a living had low standing in law.',
  },
};

export const SHOW_SPEECH = {
  before: [
    'I heard the same knock six times. They are practising.',
    'My daughter has gone to see them put up the door.',
    'We shall sit where the old man can hear.',
    'That cart brought a whole house. It folds.',
    'Keep me a place at the end of the row.',
    'My brother knows the way. I have the bread.',
  ],
  glad: [
    'She plays both sisters. Look at her hands.',
    'The woman beside me knows every word.',
    'Come closer. There is room on my cloak.',
    'Even up here I can hear her breathe.',
    'The little boy is watching his father laugh.',
    'I have never seen my neighbours all facing one way.',
  ],
  hungry: [
    'We came straight from the empty shop.',
    'I hope there is bread when we get back.',
    'The woman beside us gave my son half her pear.',
    'I heard the grain cart. Keep my place.',
    'We should have eaten first. There was nothing left.',
    'He asked me twice when we shall eat.',
  ],
  unpaid: [
    'I came because the workshop is waiting too.',
    'They paid the players. I am still waiting.',
    'My hands are clean today. I would rather have wages.',
    'The shopkeeper has put my name on the board again.',
    'I left my tools by the gate of the yard.',
    'I have time to sit here. I need paid work.',
  ],
  after: [
    'My son has walked like that all the way home.',
    'She used my shoulder for a pillow through the last part.',
    'The street seems very wide again.',
    'I found a child’s shoe. Who came back with one?',
    'We took the long way home to finish the story.',
    'The baker was still humming when I passed.',
  ],
};

const coins = (n: number) => `${number(n)} ${plural(n, 'coin', 'coins')}`;
/** The card beside a theatre in the hand. */
export const THEATRE_CARD = {
  label: 'A theatre here',
  coins,
  first: 'for the first stage',
  withStreet: (tiles: number) => `with ${number(tiles)} ${plural(tiles, 'tile', 'tiles')} of street`,
  soon: (n: number) => `In ${n === 1 ? 'one month' : `${n} months`} people sit on the grass`,
  room: (n: number) => `Room for ${number(n)}.`,
  /** He did not choose these shows yet, so he hears of their price before he pays for the ground. */
  year: (upTo: number) => `Shows cost up to ${coins(upTo)} a year.`,
  level: 'Level ground: a bank of earth first, and arches later.',
  come: (n: number) => `${number(n)} ${plural(n, 'home wishes', 'homes wish')} for it`,
  hear: (n: number) => `${number(n)} ${plural(n, 'home hears', 'homes hear')} it on a show day`,
  short: (n: number) => `${coins(n)} short`,
};
const list = (words: string[]) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
/** The panel of the theatre. */
export const PROGRAMME = {
  title: 'Theatre',
  short: { play: 'A play', mime: 'Music', reading: 'A reading', nothing: 'Free', street: 'As hoped' },
  names: {
    play: 'A play',
    mime: 'Music and mime',
    reading: 'A reading',
    nothing: 'Free',
    street: 'What the street hopes for',
  },
  hopes: (show: 'play' | 'mime' | 'reading') =>
    `The street hopes for ${{ play: 'a play', mime: 'music', reading: 'a reading' }[show]}.`,
  hoped: 'hoped for',
  /** What each of them gives, and no other one. */
  play: (joy: number) => `Homes remember it for ${number(joy)} months.`,
  mime: (guests: number) =>
    `${number(guests)} ${plural(guests, 'stranger comes and buys', 'strangers come and buy')}.`,
  reading: 'People come from the furthest streets.',
  street: 'It chooses when the day is near, if we can pay.',
  nothing: 'The fields keep working.',
  effect: 'A home that remembers a show bears trouble a month longer.',
  /** For the first, second, third and fourth show of one kind within a year. */
  fills: ['', '7 in 10 come', 'Under half come', '1 in 4 comes'],
  booked: 'The players are booked for this day.',
  letStreet: 'Let the street choose',
  cost: 'A year',
  coins,
  upTo: (n: number) => `up to ${coins(n)}`,
  waits: {
    coins: 'The chest is low, so the street asks for nothing.',
    wages: 'Too many workshops stand still, so the street asks for nothing.',
    hungry: 'Some homes are hungry, so the street asks for nothing.',
    road: 'No street leads from the gate to the seats.',
  },
  last: 'Last afternoon',
  was: ({ show, locals, strangers, districts }: Performance, month: string) => {
    const name = districtOf(districts);
    const what = { play: 'A play', mime: 'Music and mime', reading: 'A reading' }[show];
    return `${what} in ${month}. ${number(locals + strangers)} came${name && `, most from ${name}`}.`;
  },
  // ---- the stages ----
  answers: {
    actor: 'She comes to look at it',
    street: 'Their children sit in front',
  },
  family: 'Their name faces the back row',
  choose: 'Choose first',
  back: 'Back to the year',
  statue: (whose: string) => `The statue shows ${whose === 'actor' ? 'Lyde' : `the ${whose}`}.`,
  front: (whose: string) => `${whose === 'street' ? 'The lower street sits' : `The ${whose} sit`} in front.`,
  missing: 'Missing',
  people: 'People',
  of: (now: string, all: string) => `${now} of ${all}`,
  seats: (room: number) => ({ name: 'Seats', gives: `Room for ${number(room)}.` }),
  load: (loads: string, good: string) => `${loads} of ${good.toLowerCase()}`,
  bill: (n: number, loads: string[]) => [coins(n), ...loads].join(', '),
  pay: (n: number) => `Pay ${coins(n)}`,
  ready: (names: string[]) => {
    const words = list(names.map((name, i) => (i ? name.toLowerCase() : name)));
    return `${words} ${names.length === 1 && names[0] !== 'Coins' && names[0] !== 'Hands' ? 'is' : 'are'} ready`;
  },
};
/** While the players are in town, under the date. */
export const SHOW_BAR = {
  names: { play: 'A play', mime: 'Music', reading: 'A reading' },
  soon: (what: string, days: number) => (days > 1 ? `${what} in ${days} days` : `${what} tomorrow`),
  today: (what: string) => `${what} today`,
};
/** In the panel of a home that was there. */
export const REMEMBERS = 'They still talk about the theatre, and bear trouble a month longer.';
