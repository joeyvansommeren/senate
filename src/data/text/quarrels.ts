// The words of a quarrel: what a people wants, how it ends, and who sits at the bridge. Both sides have a reason, and nobody cheers.
import type { QuarrelEnd } from '../../sim/types';
import type { Enemy } from '../war/enemies';
import { QUARREL } from '../war/rules';
import { plural } from './format';

interface Words extends Record<QuarrelEnd, string> {
  /** The road is free again. */
  free: string;
}
const ROAD: Words = {
  peace: 'They have a door now.',
  won: 'They do not come back.',
  lost: 'They take what they want at the bridge.',
  tired: 'They found something better to do.',
  free: 'The bridge is free. The carts do not stop any more.',
};
export const QUARREL_NEWS: Record<Enemy, Words> & { herds: (coins: number) => string; calm: string } = {
  road: ROAD,
  // They want a place at the water, and they never begin a quarrel for it.
  crews: ROAD,
  lakemen: ROAD,
  unpaid: {
    peace:
      'The soldiers have land. Yesterday they measured it, in steps, and nobody argued. If we ever need them, they know how one stands in a row.',
    won: 'Their oldest came to the gate alone. He asks for peace, and for a cart for the wounded. He has both. The road is quiet for years now.',
    lost: 'They have put a table on the bridge. Each cart stops, they count, they take one coin in eight and write it down. It is the pay that they never got.',
    tired: 'The soldiers took down their tents. Nobody won. They had simply had enough, and so had we.',
    free: 'The table on the bridge is gone. They left the list. It adds up.',
  },
  valley: {
    peace:
      'We gave them grain, and they may drive their herds over our grass each autumn. They shook hands with everybody, twice, and with the baker three times.',
    won: 'An old woman came down from the valley and asked for peace. She had walked for two days. The road is quiet for years now.',
    lost: 'They sit at the bridge with their goats and take one coin in eight. They say it is for the grass. It is a good deal of grass.',
    tired: 'There is snow on the pass, and they stayed behind it this time. Nobody won.',
    free: 'They went home over the pass. One goat stayed, and nobody has asked for it.',
  },
  calm: 'The old quarrels are over, and nobody asks who was right.',
  herds: (coins) =>
    `The herds came over the pass and ate our grass. They left ${coins} coins, a cheese, and a smell.`,
};

export const QUARREL_PANEL = {
  title: {
    road: 'The quarrel with the men of the road',
    unpaid: 'The quarrel with the unpaid soldiers',
    valley: 'The quarrel with the people of the valleys',
    crews: 'The quarrel with the men in boats',
    lakemen: 'The quarrel with the men in boats',
  } satisfies Record<Enemy, string>,
  wants: {
    road: 'They want work.',
    unpaid: 'They want the land that they were promised.',
    valley: 'They want grain for the winter, and a way for their herds over our grass.',
    crews: 'They want a place to fish.',
    lakemen: 'They want a place to fish.',
  } satisfies Record<Enemy, string>,
  held: 'Fields that we held',
  lost: 'Visits that we lost',
  visits: 'Visits in all',
  ends: `${QUARREL.ends} held, and they ask for peace. ${QUARREL.ends} lost, and they take a part of our trade for ${QUARREL.toll.months / 12} years. After ${QUARREL.visits} visits they give up.`,
  offer: 'Make peace',
  cheaper: 'We held a field, so they ask for half.',
  dearer: 'They held a field, so they ask for more.',
  tollTitle: 'They sit at the bridge',
  toll: (coins: number, until: string) =>
    `They take about ${coins} ${plural(coins, 'coin', 'coins')} a month, until ${until}.`,
  buy: (coins: number) => `Buy the road free for ${coins}`,
  farms: 'Farms that they can work on',
  grain: 'Loads of grain that they take with them',
};
/** The line of the annals for the year in which it ended. */
export const QUARREL_YEARS = {
  quarrelPeace:
    'We had a quarrel, and we ended it with what was asked for in the first place. Nobody remembers who was against it.',
  quarrelWon: 'They asked for peace, and had it on the same day. I cut no word about who was right.',
  quarrelLost:
    'There is a table on the bridge, and somebody else sits at it. I write it down here so that we know when it ends.',
  quarrelTired: 'The quarrel is over. I asked three people how it ended, and wrote down none of the answers.',
};
