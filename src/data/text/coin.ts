import type { CoinPicture } from '../coin';
import { number, plural } from './format';

/** The name on the card, and how people say it: "They put a hare on it". */
export const COIN_NAMES: Record<CoinPicture, { name: string; the: string }> = {
  temple: { name: 'The temple', the: 'the temple' },
  bridge: { name: 'Our bridge', the: 'our bridge' },
  mask: { name: 'A mask', the: 'a mask' },
  boat: { name: 'A barge', the: 'a barge' },
  fish: { name: 'A fish', the: 'a fish' },
  kiln: { name: 'A kiln', the: 'a kiln' },
  pick: { name: 'A stone pick', the: 'a stone pick' },
  sheep: { name: 'A sheep', the: 'a sheep' },
  ear: { name: 'An ear of wheat', the: 'an ear of wheat' },
  ox: { name: 'An ox', the: 'an ox' },
  hare: { name: 'A hare', the: 'a hare' },
  gate: { name: 'The gate', the: 'the gate' },
  oak: { name: 'An oak leaf', the: 'an oak leaf' },
  petronius: { name: 'Petronius', the: 'Petronius' },
  herennia: { name: 'Herennia', the: 'Herennia' },
  avillius: { name: 'Avillius', the: 'Avillius' },
};
/** What Petronius says to each choice, before anybody pays. At most 16 words. */
export const COIN_REASONS: Record<CoinPicture, string> = {
  temple: 'The steps will wear away first. They do on the real one.',
  bridge: 'Everybody has crossed it. Nobody will ask what it is.',
  mask: 'One side laughs. The die cutter wants to know which half.',
  boat: 'It should lie low in the water. An empty one is a bad sign.',
  fish: 'The fishers want to count the fins before I pay.',
  kiln: 'Without smoke, please. Smoke looks like a scratch.',
  pick: 'The stonecutters lent us theirs. It is heavier than the die.',
  sheep: 'It is round already. The die cutter is pleased.',
  ear: 'Half of Italy has one. Ours should bend a little.',
  ox: 'He stands well on a small round thing.',
  hare: 'It eats our beans, and everybody knows it.',
  gate: 'Whoever holds the coin has walked through it.',
  oak: 'Small, plain and easy to cut. I like it for the price.',
  petronius: 'I did not suggest this. Make the nose smaller.',
  herennia: 'She says that she does not care. She asked for the left side.',
  avillius: 'He wants to look like the man next door.',
};
export const COIN_WORDS = {
  /** On the wall. The question opens from it. */
  short:
    'Nobody can change a silver coin. The baker writes debts on his wall, and has reached the door. Petronius asks what we do.',
  passed: 'Merchants brought sacks of old bronze. The baker washed his wall, and we count again.',
  halved: 'We cut the old coins in half with a chisel. Half a coin buys half a loaf.',
  struck: (picture: CoinPicture, names: string[]) =>
    `Our own coin is out. It has ${COIN_NAMES[picture].the} on one side, and ${names.join(' and ')} on the other.`,
  question: {
    title: 'Small coins run short',
    /** Nobody lacks them any more, and he thinks of a coin all the same. */
    later: 'A coin of our own',
    says: 'The food shop gives change in onions. I keep the books, and I have no column for onions.',
    laterSays: 'We can count again. But I know where the die cutter lives, if you want our own.',
    /** What it costs while nobody answers. */
    now: (part: number, lost: number) =>
      `Tax lost so far · ${number(lost)} ${plural(lost, 'coin', 'coins')} (${number(part)}%).`,
    ends: (months: number) =>
      `Merchants bring bronze in ${number(months)} ${plural(months, 'month', 'months')}.`,
    halve: 'Cut them in half',
    halveSays: 'Free, and it helps at once. People grumble for a year.',
    strike: 'Strike our own',
    strikeSays: (coins: number, hands: number, months: number) =>
      `A mint for ${number(coins)} coins, ${number(hands)} hands, ${number(months)} months. It earns nothing. It is ours.`,
    wait: 'Wait',
    choose: 'What shall stand on it?',
    /** The mint goes into his hand. */
    place: (coins: number) => `Place the mint, ${number(coins)} coins`,
    back: 'Back',
    poor: (coins: number) => `${number(coins)} coins short`,
  },
  /** Beside the tool, while the picture waits for its mint. */
  place: (picture: CoinPicture) => `Place the mint for ${COIN_NAMES[picture].the}`,
  panel: {
    coin: 'On the coin',
    strikes: 'Striking',
    /** In place of what a workshop waits for. */
    done: 'Its work is done',
    rests: 'The dies lie in the chest of the town',
    part: (part: number) => `${number(Math.floor(part * 100))} of 100`,
    other: 'On the other side',
  },
  /** On the page of the town. */
  row: { title: 'Our coin', out: (picture: CoinPicture) => COIN_NAMES[picture].name },
  closed: 'The town has no coin to strike',
  noPicture: 'Choose a picture first',
};
