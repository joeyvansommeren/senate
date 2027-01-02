// The words for the temples of the eight gods: menu, card in the hand, panel, news. The game never says whether the gods exist.
// Only a believer says that a god acted, and somebody else has another reason for the same thing. Both may be right.
import { FAVOUR_LASTS, GODS, type God, LIKES, OFFERING, POWER, WANTS } from '../gods';
import { TEMPLE_HARVEST } from '../works';
import { number, plural } from './format';

export const GOD_NAMES: Record<God, string> = {
  jupiter: 'Jupiter',
  minerva: 'Minerva',
  venus: 'Venus',
  diana: 'Diana',
  vulcan: 'Vulcan',
  hercules: 'Hercules',
  portunus: 'Portunus',
  mercury: 'Mercury',
};
export const TEMPLE_NAMES: Record<God, string> = {
  jupiter: 'Temple of Jupiter',
  minerva: 'Temple of Minerva',
  venus: 'Temple of Venus',
  diana: 'Temple of Diana',
  vulcan: 'Temple of Vulcan',
  hercules: 'Temple of Hercules',
  portunus: 'Temple of Portunus',
  mercury: 'Temple of Mercury',
};
/** By the ids of the stages in data/gods.ts. */
export const GOD_STAGES = {
  godAltar: { name: 'Altar for a god', gives: 'It serves as a shrine for 120 floors within 16 steps.' },
  godWalls: { name: 'Walls for a god', gives: 'Places within 6 tiles count 1 more beauty.' },
  godRoof: { name: 'Roof for a god', gives: 'The power of the temple begins.' },
  godOpening: {
    name: 'Doors for a god',
    gives: 'A yearly feast, offerings, and somebody whom nobody knows.',
  },
};

// ---------- the power ----------
/** One line for the panel. */
export const POWER_LINES: Record<God, (share: number) => string> = {
  jupiter: (share) => `People keep their word here. Homes pay ${POWER.jupiter * share}% more tax.`,
  minerva: (share) => `Weavers and presses give ${POWER.minerva * share}% more from the same wool and fruit.`,
  venus: (share) => `People see beauty sooner. Every place counts ${POWER.venus * share} more.`,
  diana: (share) => `Her hunters bring ${POWER.diana * share} pork a month from October to March.`,
  vulcan: (share) => `A kiln gives ${POWER.vulcan * share}% more pots from the same clay.`,
  hercules: (share) =>
    share === 1
      ? 'Stores, granaries and quays need half the hands.'
      : 'Stores, granaries and quays need 1 hand fewer each.',
  portunus: (share) => `Each load over the quay pays ${POWER.portunus * share} coins.`,
  mercury: (share) => `Partners pay ${POWER.mercury * share}% more and ask ${POWER.mercury * share}% less.`,
};
/** The same in a few words, for the menu and the ledger. */
export const POWER_SHORT: Record<God, (share: number) => string> = {
  jupiter: (share) => `Homes pay ${POWER.jupiter * share}% more tax`,
  minerva: (share) => `${POWER.minerva * share}% more cloth, wine and oil`,
  venus: (share) => `${POWER.venus * share} more beauty everywhere`,
  diana: (share) => `${POWER.diana * share} pork a month in winter`,
  vulcan: (share) => `${POWER.vulcan * share}% more pots`,
  hercules: (share) =>
    share === 1
      ? 'Stores, granaries and quays need half the hands'
      : 'Stores, granaries and quays need 1 hand fewer',
  portunus: (share) => `${POWER.portunus * share} coins for each load over the quay`,
  mercury: (share) => `Partners pay ${POWER.mercury * share}% more and ask ${POWER.mercury * share}% less`,
};
/** Ceres gives something with each of these stages of her temple. */
export const CERES_SHORT = {
  platform: 'Homes near her settle sooner.',
  walls: `Harvest hands carry ${Math.round((TEMPLE_HARVEST - 1) * 100)}% more.`,
  roof: 'Grain, fish and shells keep in the stores.',
};

// ---------- before you build ----------
/** In the menu, under the name of a god who cannot come yet. */
export const WANTS_SHORT: Record<God, string> = {
  jupiter: 'Wants a Municipium',
  minerva: 'Wants a weaver or press',
  venus: `Wants ${WANTS.venus} Pleasant homes`,
  diana: `Wants ${WANTS.diana} trees`,
  vulcan: `Wants ${WANTS.kilns} kilns`,
  hercules: `Wants ${WANTS.stores} stores, granaries or quays`,
  portunus: 'Wants a working quay',
  mercury: `Wants ${WANTS.sales} coins from sales`,
};
/** Under the pointer, and in the note of a copied block: what the town has now. */
export const WANTS_WORDS: Record<God, (now: number) => string> = {
  jupiter: () => 'Jupiter comes when the town is a Municipium',
  minerva: () => 'Minerva wants a weaver, a wine press or an olive press',
  venus: (now) => `Venus wants ${WANTS.venus} homes in Pleasant places. You have ${now}`,
  diana: (now) => `Diana wants ${WANTS.diana} trees within 8 tiles. Here are ${now}`,
  vulcan: (now) => `Vulcan wants ${WANTS.kilns} kilns. You have ${now}`,
  hercules: (now) => `Hercules wants ${WANTS.stores} stores, granaries or quays. You have ${now}`,
  portunus: () => 'Portunus wants a quay that works',
  mercury: (now) => `Mercury wants ${WANTS.sales} coins from sales in a year. You have ${number(now)}`,
};
export const GOD_PLACE = {
  title: 'Temples',
  back: 'All tools',
  /** "1 of 2 places" */
  used: (now: number, all: number) =>
    all ? `${now} of ${all} ${plural(all, 'place', 'places')}` : 'No place yet',
  same: 'This god has a temple here',
  stands: 'Stands here',
  /** "next" is the rank that brings one more place. */
  full: (all: number, next?: string) =>
    [
      all ? `Our ${all === 1 ? 'place for a god is' : `${all} places for gods are`} taken` : '',
      next ? `${next} brings ${all ? 'one more' : 'our first place for a god'}` : '',
    ]
      .filter(Boolean)
      .join('. '),
  taken: 'No place free',
  removes: 'Its power ends. Nothing is paid back.',
};

/** Why the power is whole here, and why it is only half. */
export const LIKES_WORDS: Record<God, { whole: string; half: string }> = {
  jupiter: { whole: 'No home stands higher', half: 'A home stands on higher ground' },
  minerva: { whole: 'No carts pass her doors', half: 'Carts pass her doors' },
  venus: { whole: 'The ground round her is Pleasant', half: 'The ground round her is Plain' },
  diana: {
    whole: 'Grown trees stand close by',
    half: `She wants ${LIKES.trees.count} grown trees within ${LIKES.trees.within} tiles`,
  },
  vulcan: { whole: 'No home is near his fire', half: `A home stands within ${LIKES.homes} tiles` },
  hercules: { whole: 'Carts pass his doors', half: 'No street with carts passes his doors' },
  portunus: { whole: 'The quay is close', half: `No quay within ${LIKES.quay} tiles` },
  mercury: { whole: 'A shop is close', half: `No shop within ${LIKES.shop} steps` },
};
const tenth = (n: number) => String(Math.round(n * 10) / 10);
/** What the last 12 months say about this power. */
export const WORTH_WORDS = {
  loads: (n: number, what: string) =>
    `About ${tenth(n)} ${n >= 0.95 && n < 1.05 ? 'load' : 'loads'} of ${what} a year`,
  coins: (n: number) => `About ${number(Math.round(n))} coins a year`,
  homes: (n: number) => `${n} ${plural(n, 'home becomes', 'homes become')} Pleasant`,
  hands: (n: number) => `${n} ${plural(n, 'hand is', 'hands are')} free for other work`,
  nothing: 'Nothing yet in this town',
};
export const WORTH_GOODS: Partial<Record<God, string>> = {
  minerva: 'cloth, wine and oil',
  diana: 'pork',
  vulcan: 'pots',
};
/** The two lines in the hand. */
export const IN_HAND = {
  likes: (god: God) => `${GOD_NAMES[god]} likes it here`,
  half: (why: string) => `Half power here. ${why}`,
};

// ---------- the panel ----------
export const GOD_PANEL = {
  whole: 'Whole power',
  half: 'Half power',
  /** Before the roof is on. */
  later: 'From the roof on',
  terrace: 'On a terrace every ground is good',
  feast: 'Feast',
  offering: 'Offering',
  /** The second good of two: one of them is enough. */
  or: (good: string) => `or ${good}`,
  give: 'Give',
  /** While a favour lasts, and when the town can give again. */
  until: (month: string) => `Until ${month}.`,
  again: (month: string) => `You can give again from ${month}.`,
  priest: 'The priest',
  doubter: 'A neighbour',
  works: (work: string) => `Now it would be the ${work}.`,
};
const months = (god: God) => FAVOUR_LASTS[god]!;
/** What an offering brings. */
export const FAVOUR_LINES_OF_GODS: Record<God, string> = {
  jupiter: `For ${months('jupiter')} months each home waits a month longer before it declines.`,
  minerva: `For ${months('minerva')} months ten loaves become eleven.`,
  venus: `For ${months('venus')} months cloth in homes lasts twice as long.`,
  diana: `The ${OFFERING.stumps.most} oldest stumps within ${OFFERING.stumps.within} tiles are trees again.`,
  vulcan: `A roof that smells of smoke cools now. No new warning for ${months('vulcan')} months.`,
  hercules: 'One great work at which people are busy needs half of its remaining time.',
  portunus: `Barges sail for ${months('portunus')} months, in winter too.`,
  mercury: `For ${months('mercury')} months each partner buys ${OFFERING.sales.each} load more of each good. The town may sell ${OFFERING.sales.all} more.`,
};
/** The same favour in two mouths. */
export const TWO_VOICES: Record<God, { priest: string; doubter: string }> = {
  jupiter: {
    priest: 'He heard us swear. We had better mean it.',
    doubter: 'My neighbour heard me swear. That works too.',
  },
  minerva: {
    priest: 'She showed us where the dough was waiting.',
    doubter: 'My aunt showed me. Her name is Minia.',
  },
  venus: {
    priest: 'She asks us to look after what we wear.',
    doubter: 'I hung mine out of the sun this time.',
  },
  diana: { priest: 'She gives the wood back.', doubter: 'We left the stumps alone. They did the rest.' },
  vulcan: {
    priest: 'He has eaten. He leaves our roofs alone.',
    doubter: 'We ate too. Then we moved the wood pile.',
  },
  hercules: {
    priest: 'He put his shoulder under it.',
    doubter: 'Eleven of us had breakfast first.',
  },
  portunus: {
    priest: 'He keeps the way open for the boats.',
    doubter: 'The wind was kind. I also know this river.',
  },
  mercury: { priest: 'He walks ahead of the carts.', doubter: 'We wrote to them first. It helps.' },
};
/** Why the button is off. */
export const OFFER_WORDS = {
  shut: 'The doors are not open yet.',
  rests: 'The town gave not long ago.',
  goods: 'The stores have too little for it.',
  coins: 'The chest has too few coins for it.',
  /** Hercules, while people build a great work of the camp: why he cannot help there yet. */
  heWaits: 'He lifts when all loads and all hands of the stage are at the site.',
  heFirst: 'He helps at a great work that is set to "First".',
  nothing: {
    jupiter: 'No home could lose a step now.',
    minerva: 'No bakery is at work.',
    venus: 'No home has cloth yet.',
    diana: 'No stumps are near.',
    vulcan: 'No roof can catch fire in these months.',
    hercules: 'Nobody is at work on a great building.',
    portunus: 'No barge comes to a quay of ours.',
    mercury: 'Nothing here is for sale to a partner.',
  } satisfies Record<God, string>,
};

// ---------- the news ----------
export const GOD_NEWS: Record<'open' | 'feast', Record<God, string>> & {
  /** Only the favours that last. */
  over: Partial<Record<God, string>>;
} = {
  open: {
    jupiter: 'The doors of Jupiter are open. We carried the rain stone up. Halfway we had to set it down.',
    minerva: 'The hall of Minerva is open. The guild brought pots for the shelves. I brought a brush.',
    venus: 'The garden of Venus is open. People went in with a lot to say, and sat down.',
    diana:
      'The shrine of Diana is open. The women lit torches round the lake. The hunters stood behind them.',
    vulcan:
      'The yard of Vulcan is open. The potters hung their worst pots on the wall. It was a cheerful evening.',
    hercules: 'The round temple of Hercules is open. The oxen went past as usual. We ate until dark.',
    portunus: 'The temple of Portunus is ready. We shut the doors, and everybody was pleased.',
    mercury: 'The shrine of Mercury is open. By noon there was no room left on the walls. I had help.',
  },
  feast: {
    jupiter: 'The feast of Jupiter. The whole town went up the steps, and sat on them.',
    minerva: 'The feast of Minerva. The workshops are shut, and the pupils pay their teachers.',
    venus: 'The feast of Venus. Myrtle and mint at the garden gate. Bring a cup.',
    diana: 'The feast of Diana. We walk out to the lake with torches. The dogs stay at home, in garlands.',
    vulcan: 'The feast of Vulcan. The fishers bring the small ones. The potters bring the wood.',
    hercules: 'The feast of Hercules. One long table, and room for whoever carried something this year.',
    portunus: 'The feast of Portunus. We oil every lock in town, and eat beside the water.',
    mercury: 'The feast of Mercury. The merchants wait at the basin with branches. All the goods get wet.',
  },
  over: {
    jupiter: 'What we asked of Jupiter is over. Homes count their months as before.',
    minerva: 'What we asked of Minerva is over. Ten loaves are ten again.',
    venus: 'What we asked of Venus is over. The cloth wears out as it did before.',
    vulcan: 'What we asked of Vulcan is over. Look at your own hearth again.',
    portunus: 'What we asked of Portunus is over. The barges keep to their season again.',
    mercury: 'What we asked of Mercury is over. The partners count their loads as they used to.',
  },
};

/** The right click on somebody whom nobody knows. The hint stays with whoever he spoke to. */
export const STRANGER_CARD: Record<God, string> = {
  jupiter:
    'Nobody here knows this person. The keeper of the granary was asked one question and is still thinking about it.',
  minerva:
    'Nobody here knows this person. The weaver was asked one question and has not touched the loom since.',
  venus: 'Nobody here knows this person. A family was asked about its door and has gone out to look at it.',
  diana: 'Nobody here knows this person. The dogs at the wood lay down. The woodman noticed that later.',
  vulcan: 'Nobody here knows this person. The potter was asked about his fire and forgot to ask for a name.',
  hercules: 'Nobody here knows this person. A sack that three men wanted to move is standing somewhere else.',
  portunus: 'Nobody here knows this person. The people at the quay found every rope coiled.',
  mercury: 'Nobody here knows this person. The shopkeeper gave a very good price and cannot say why.',
};
export const CERES = 'Ceres';
/** For the panel "Beauty". */
export const GOD_BEAUTY = 'a temple';
export const feastDay = (god: God, monthNames: string[]) =>
  `${GODS[god].feast.day} ${monthNames[GODS[god].feast.month - 1]}`;
