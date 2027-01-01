// The words of the events in data/events.ts. Each event has a line for the wall, and an entry in "Goods and trade".
// The Salassi were beaten in 25 BCE and sold: see docs/voice/sources.md. The bridge, the prices and the people are invented.
import type { Good, Partner, TownOrder } from '../../sim/types';
import type { EventId } from '../events';
import { BUYERS } from '../townOrder';
import { GOOD_NAMES, MONTH_NAMES, PARTNER_NAMES } from './rules';
import { HARBOUR_WORDS, SNAKE_WORDS, WOLF_WORDS } from './visits';

/** What the words may use. */
export interface EventFacts {
  partner: Partner;
  /** The good that it is about. */
  good: Good;
  /** The good that we sent him before. */
  about: Good;
  /** The first month, and the first one in which it is over, from 1 to 12. */
  from: number;
  to: number;
  /** Coins for a load while it lasts, and at other times. */
  price: number;
  usual: number;
  /** The season and his shelf move the price too, so it is about so much. */
  isAbout?: true;
  /** The months in which an older offer can be used, if its road shuts during part of it. */
  openMonths?: number[];
}
interface EventWords {
  title: (f: EventFacts) => string;
  /** What he says, or what the sign writer knows. */
  says: (f: EventFacts) => string;
  /** What it means for the town, and what helps. */
  so: (f: EventFacts) => string;
  /** On the wall, when the town hears of it and when it is over. Without the second it ends without a word. */
  wall?: (f: EventFacts) => string;
  ends?: (f: EventFacts) => string;
  /** Under the notice of an offer. Without them it is answered somewhere else. */
  answers?: { yes: string; no: string };
  /** Instead of that, if it ends early because it would ruin the town. */
  spared?: (f: EventFacts) => string;
}

const town = ({ partner }: EventFacts) => PARTNER_NAMES[partner];
const who = ({ partner }: EventFacts) => BUYERS[partner];
const small = (good: Good) => GOOD_NAMES[good].toLowerCase();
const month = (n: number) => MONTH_NAMES[(n + 11) % 12];
/** "August and September" */
const months = ({ from, to, openMonths }: EventFacts) =>
  openMonths?.length === 1 ? month(openMonths[0]) : `${month(from)} and ${month(to - 1)}`;
const about = ({ isAbout, price }: EventFacts) => `${isAbout ? 'about ' : ''}${price} coins`;
const cost = (f: EventFacts) => `${about(f)} a load in ${months(f)}. The usual price is ${f.usual}`;
/** "from August to March" */
const span = ({ from, to }: EventFacts) => `from ${month(from)} to ${month(to - 1)}`;

/** What became of our load. */
const OUR_LOAD: Partial<Record<Good, (town: string) => string>> = {
  pottery: (town) => `Every mason in ${town} eats from a bowl of ours. They scratched their names in them.`,
  cloth: (town) => `The driver from ${town} wears our cloth. He turned round to show the back.`,
  wool: (town) => `The driver from ${town} wears a cap of our wool. His daughter wants one as well.`,
  grain: (town) => `${town} baked our grain until its own was in. The last loaf went to the miller.`,
  fish: (town) => `${town} ate our fish down to the tail. A cat has followed the driver here.`,
  pork: (town) => `One ham is left in ${town}. They hang it where everybody can see it.`,
  beans: (town) => `${town} cooked our beans in one pot for the whole street. The pot came back clean.`,
};
const ourLoad = (f: EventFacts) => OUR_LOAD[f.about]?.(town(f)) ?? '';

export const EVENT_WORDS: Record<Exclude<EventId, 'order'>, EventWords> = {
  // The rest of it stands on the panel of the granary, see visits.ts.
  snake: {
    title: () => SNAKE_WORDS.title,
    says: () => SNAKE_WORDS.says,
    so: () => SNAKE_WORDS.button,
    wall: () => 'The street at the granary has gone quiet. There is a snake by the wall.',
  },
  // On the panel of the quay, and on that of the house that smells of smoke.
  boatman: {
    title: () => HARBOUR_WORDS.title,
    says: () => HARBOUR_WORDS.says,
    so: () => HARBOUR_WORDS.button,
    wall: () => 'A man at the quay caught the rope of the barge. Nobody there knows him.',
  },
  wolf: {
    title: () => WOLF_WORDS.title,
    says: () => WOLF_WORDS.says,
    so: () => WOLF_WORDS.button,
    wall: () => 'A wolf came in through the gate. He walks down the middle of the street.',
  },
  road: {
    title: (f) => `${town(f)} mends its bridge`,
    says: (f) =>
      `${who(f)}: “We lift the planks in ${month(f.from)}. Our carts come again in ${month(f.to)}.”`,
    so: (f) => `No cart from ${town(f)} in ${months(f)}. Carts already here can leave.`,
    wall: (f) => `${town(f)} mends its bridge. No cart comes from there in ${months(f)}.`,
    ends: (f) => `The road to ${town(f)} is open again. They kept the old planks for firewood.`,
    spared: (f) => `The road to ${town(f)} stays open. The new planks can wait until another year.`,
  },
  army: {
    title: () => 'Soldiers want grain',
    says: (f) =>
      `${who(f)}: “Rome’s army sold thousands of the Salassi into slavery. Its soldiers want our grain.”`,
    so: (f) => `Grain may cost ${cost(f)}.`,
    wall: (f) =>
      `Rome’s army sold thousands of the Salassi into slavery. Its soldiers buy grain in ${town(f)}. In ${month(f.from)} a load costs ${about(f)}.`,
    ends: (f) => `Grain costs ${f.usual} coins a load again. The soldiers have left.`,
    spared: (f) => `Grain costs ${f.usual} coins a load here. The soldiers buy theirs in another town.`,
  },
  brewer: {
    title: () => 'A man with a kettle',
    says: () => '“You have barley, I have a kettle. Give me a roof,” says the man.',
    so: () => 'The council drinks wine. With a yes we can build him a brewhouse.',
    wall: () =>
      'A man came down from the pass with a kettle on his back. He asks for a roof and for barley. The council prefers wine.',
    answers: { yes: 'He may stay', no: 'Send him on' },
  },
  brewerAgain: {
    title: () => 'The man with the kettle',
    says: () => '“The kettle has a new handle,” he says. “The question is the old one.”',
    so: () => 'He will not come a third time. With a yes we can build him a brewhouse.',
    wall: () =>
      'The man with the kettle is here again. His beard has turned grey, and he remembers where the granary is.',
    answers: { yes: 'He may stay', no: 'Send him on' },
  },
  thanks: {
    title: (f) => `A word from ${town(f)}`,
    says: ourLoad,
    so: (f) =>
      f.openMonths?.length === 0
        ? 'The winter road closes for this whole offer.'
        : `${GOOD_NAMES[f.good]} from ${town(f)}: ${cost(f)}.`,
    wall: (f) =>
      f.openMonths?.length === 0
        ? `${ourLoad(f)} Their carts cannot bring the cheaper load in winter.`
        : `${ourLoad(f)} In ${month(f.openMonths?.[0] ?? f.from)} they ask less for ${small(f.good)}.`,
  },
  wetHarvest: {
    title: (f) => `Rain on the wheat of ${town(f)}`,
    says: (f) => `${who(f)}: “We cut the wheat in the rain. Some of it is sprouting in the sheaf.”`,
    so: (f) => `Grain costs ${about(f)} a load ${span(f)}. Usually ${f.usual}.`,
    wall: (f) =>
      `${town(f)} cut its wheat in the rain. From ${month(f.from)} a load of grain costs ${about(f)}. The usual price is ${f.usual}.`,
    ends: (f) => `The wet wheat of ${town(f)} is gone. Grain costs what it used to.`,
    spared: (f) => `The wheat of ${town(f)} dried on the roofs after all. Grain keeps its price.`,
  },
  fullBarns: {
    title: (f) => `Full barns in ${town(f)}`,
    says: (f) =>
      `${who(f)}: “The barn is full. My brother sleeps outside, and the wheat sleeps in his room.”`,
    so: (f) => `Grain costs ${about(f)} a load ${span(f)}. Usually ${f.usual}.`,
    wall: (f) =>
      `The barns of ${town(f)} are full. From ${month(f.from)} a load of grain costs ${about(f)}. The usual price is ${f.usual}.`,
    ends: (f) => `The brother in ${town(f)} has his room back. Grain costs what it used to.`,
  },
  soldiers: {
    title: (f) => `Soldiers near ${town(f)}`,
    says: (f) => `${who(f)}: “A legion camps at our gate. It eats, and it is cold at night.”`,
    so: (f) => `Grain, wool and cloth cost a quarter more ${span(f)}, bought or sold.`,
    wall: (f) =>
      `Soldiers camp near ${town(f)}. ${span(f).replace('f', 'F')} grain, wool and cloth cost a quarter more there.`,
    ends: (f) => `The soldiers have left ${town(f)}. A field full of cold ovens is still there.`,
    spared: (f) => `The soldiers marched past ${town(f)} without a stop. Prices stay as they were.`,
  },
  theirTheatre: {
    title: (f) => `${town(f)} builds a theatre`,
    says: (f) => `${who(f)}: “We build a theatre. The masons have borrowed every cart in town, and mine.”`,
    so: (f) => `Wood and stone cost a quarter more ${span(f)}, bought or sold.`,
    wall: (f) =>
      `${town(f)} builds a theatre. ${span(f).replace('f', 'F')} wood and stone cost a quarter more there.`,
    ends: (f) => `The theatre of ${town(f)} is open. Wood and stone cost what they used to.`,
    spared: (f) => `${town(f)} still argues about its theatre. Wood and stone keep their price.`,
  },
  games: {
    title: (f) => `Games in ${town(f)}`,
    says: (f) => `${who(f)}: “We have guests for the games. I own nine cups and expect forty people.”`,
    so: (f) => `They pay ${about(f)} for a load of pottery in ${months(f)}. Usually ${f.usual}.`,
    wall: (f) =>
      `${town(f)} holds games. In ${months(f)} it pays ${about(f)} for a load of pottery. The usual price is ${f.usual}.`,
    ends: (f) => `The guests have left ${town(f)}. They took a few cups home.`,
  },
  otherPlates: {
    title: (f) => `Other plates in ${town(f)}`,
    says: (f) => `${who(f)}: “A man sells red plates at my door. My wife has bought six.”`,
    so: (f) => `They pay ${about(f)} for a load of pottery ${span(f)}. Usually ${f.usual}.`,
    wall: (f) =>
      `Another town sends plates to ${town(f)}. From ${month(f.from)} a load of ours brings ${about(f)}. The usual price is ${f.usual}.`,
    ends: (f) => `The red plates in ${town(f)} have chips. They ask for ours again.`,
    spared: (f) => `The man with the red plates never came back to ${town(f)}. Our price stays.`,
  },
  elsewhere: {
    title: (f) => `${town(f)} buys elsewhere`,
    says: (f) => `Less than half of our ${small(f.good)} came. ${who(f)} found another town for it.`,
    so: (f) => `${town(f)} buys no ${small(f.good)} from us for one year, from January.`,
    ends: (f) => `${town(f)} asks again what a load of our ${small(f.good)} costs.`,
    spared: (f) => `${town(f)} buys our ${small(f.good)} after all. The other town had too little.`,
  },
};

export const armyWarning = (text: string) =>
  text.replace(
    /Its soldiers buy grain in (\w+)\. In (\w+) a load costs ((?:about )?\d+) coins\.$/,
    'Its soldiers want grain in $1. A load may cost $3 coins in $2.',
  );

/** Around the entries. */
export const GRAIN_WITHDRAWN = {
  title: 'Grain price withdrawn',
  wall: (reason: string) => `Rome’s army sold thousands of the Salassi into slavery. ${reason}`,
};

export const NEWS_WORDS = {
  title: 'From other towns',
  open: 'Goods and trade',
  /** Before he says yes. */
  halfOnly: 'Under half, and next year they may buy elsewhere.',
  shut: (partner: Partner, from: number) =>
    `The road to ${PARTNER_NAMES[partner]} is closed. Carts come again in ${month(from)}`,
  elsewhere: (partner: Partner) => `${PARTNER_NAMES[partner]} buys it elsewhere this year`,
  /** The end of an order, in its entry. */
  settled: (sent: string, of: string, coins: string) => `${sent} of ${of} sent. Paid: ${coins} coins.`,
  onRoad: (loads: string) => `${loads} on the way. We get paid as each load leaves town.`,
  refused: 'They asked another town.',
};

/** A cart still in town counts towards the deadline. The buyer has yet to receive it. */
export function buyerReply(
  { state, letDown, partner, good, sent }: Pick<TownOrder, 'state' | 'letDown' | 'partner' | 'good' | 'sent'>,
  onRoad: number,
) {
  const name = BUYERS[partner];
  const goods = small(good);
  if (state === 'done')
    return `${name}: “All of the ${goods} is here. We opened the first load at the gate.”`;
  if (letDown) return `${name}: “I counted on your ${goods}. Next year I shall ask somebody else.”`;
  if (sent) return `${name}: “We shared the ${goods} that came. I took the smallest measure.”`;
  if (onRoad) return `${name}: “I am still waiting for the ${goods}.”`;
  return `${name}: “No ${goods} came. We borrowed some from the next town.”`;
}
