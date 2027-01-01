// The great works that need a builders' camp: what each stage takes, who comes for it, and what it leaves. The numbers are those
// of docs/plan/32-monuments.md. The rules are in sim/greatWorks.ts and sim/camp.ts, the words in text/greatWorks.ts, and the
// pictures of the parts in view/greatParts.ts. Nothing here knows how many parts the artist drew.

import type { Good, Kind, MapDef, Stock } from '../sim/types';
import type { God } from './gods';
import { LOAD } from './goods';
import { DAY } from './theatre';
import type { StageDef } from './works';

export type Great =
  | 'greatBronze'
  | 'greatTemple'
  | 'circus'
  | 'greatArch'
  | 'peaceAltar'
  | 'fountainWall'
  | 'lighthouse'
  | 'greatSundial'
  | 'roundTomb'
  | 'library'
  | 'forum'
  | 'amphitheatre'
  | 'colosseum'
  | 'greatCircus';
export const GREAT_WORKS: Great[] = [
  'greatBronze',
  'greatTemple',
  'circus',
  'greatArch',
  'peaceAltar',
  'fountainWall',
  'lighthouse',
  'greatSundial',
  'roundTomb',
  'library',
  'forum',
  'amphitheatre',
  'colosseum',
  'greatCircus',
];
export const isGreat = (kind: Kind): kind is Great => (GREAT_WORKS as Kind[]).includes(kind);

/** The small companies that come by road for one stage, and go on when it is done. */
export type Master =
  | 'surveyor'
  | 'sculptor'
  | 'caster'
  | 'crane'
  | 'roofers'
  | 'carvers'
  | 'painters'
  | 'pipeLayers'
  | 'divers'
  | 'pilot'
  | 'mosaic';
export const MASTERS: Record<Master, { people: number; notFree: number }> = {
  surveyor: { people: 2, notFree: 0 },
  sculptor: { people: 3, notFree: 1 },
  caster: { people: 4, notFree: 2 },
  crane: { people: 8, notFree: 4 },
  roofers: { people: 5, notFree: 2 },
  carvers: { people: 4, notFree: 1 },
  painters: { people: 3, notFree: 1 },
  pipeLayers: { people: 3, notFree: 2 },
  divers: { people: 3, notFree: 0 },
  pilot: { people: 2, notFree: 0 },
  mosaic: { people: 4, notFree: 2 },
};
/** Months between the letter and the day on which they set out at the gate. */
export const MASTER_COMES = 2;
/** They sleep in the camp and eat like the floors of a home. After so many months without food in the town they go home. */
export const MASTER_EATS = { floors: 2, patience: 2 };

/** The builders' camp. Its people are paid only while there is something to do. */
export const CAMP = { reach: 24, builders: 6 };

export interface GreatStage extends StageDef {
  /** One load is one piece of work, in this order. A stage without loads is one piece. Coins go out piece by piece too. */
  loads: Good[];
  /** The town must be so large before this stage begins. */
  people?: number;
  master?: Master;
  /** The answer to its question says whose house this is. */
  sets?: 'god';
  /** It asks the same for each quarter, and each answer stays: see Work.quarters. */
  many?: true;
  /** Lime does not set in snow. Digging, wood and bronze go on. */
  frost?: true;
  /** What this stage builds with comes on a ship of its own: a quay lies near, and she sails from March to October. */
  sails?: true;
}
const stage = (
  id: string,
  coins: number,
  loads: Good[],
  hands: number,
  months: number,
  more: Partial<GreatStage> = {},
): GreatStage => {
  const goods: Stock = {};
  for (const good of loads) goods[good] = (goods[good] ?? 0) + LOAD;
  return { id, coins, loads, goods, hands, months, ...more };
};

/** These loads in one row, each kind spread over the whole stage: so a stage never waits at its end for one good alone. */
const mixed = (...all: [good: Good, loads: number][]): Good[] =>
  all
    .flatMap(([good, loads]) => Array.from({ length: loads }, (_, i) => ({ good, at: (i + 0.5) / loads })))
    .sort((a, b) => a.at - b.at)
    .map(({ good }) => good);

export interface GreatDef {
  /** Who may have it at all. */
  maps: MapDef['key'][];
  /** People in the town when its first stage begins. */
  people: number;
  /** Deeds of the town that it can show. */
  deeds?: number;
  /** The rank of the town: see RANKS. */
  rank?: number;
  /** It may stand on a slope of one step, with its front on the low ground. */
  onSlope?: true;
  stages: GreatStage[];
}
export const WHO_STANDS = ['wheat', 'potter', 'god'] as const;
/** Who may have a great temple. Jupiter has the widest house of the eight, and Hercules stood on such a terrace at Tibur. */
export const GREAT_GODS = ['jupiter', 'minerva', 'hercules'] as const satisfies readonly God[];
export const ARCH_WORDS = ['builders', 'welcome', 'year'] as const;
export const ON_THE_WALLS = ['families', 'trades', 'fields'] as const;
export const POURS = ['river', 'jar', 'frogs'] as const;
export const BELOW_TERRACE = ['shops', 'stores', 'green'] as const;
export const LIGHTS_FOR = ['boats', 'ships'] as const;
export const HOUR_LINES = ['months', 'feasts', 'fields'] as const;
export const WHO_LIES = ['freed', 'house', 'family'] as const;
export const WHAT_IS_READ = ['letters', 'plays', 'fields'] as const;
export const ON_THE_BOARD = ['work', 'names', 'prices'] as const;
export const FIRST_ROW = ['guests', 'builders', 'children'] as const;
export const BELOW_RING = ['stalls', 'stairs', 'beds'] as const;
export const BELOW_STANDS = ['stalls', 'party', 'meals'] as const;
export const GREAT: Record<Great, GreatDef> = {
  greatBronze: {
    maps: ['arretium-open', 'river-mouth', 'faesulae'],
    people: 450,
    stages: [
      stage('bronzeGround', 60, [], 6, 1, { master: 'surveyor' }),
      stage('bronzeBase', 120, ['stone', 'brick', 'brick', 'brick', 'brick', 'stone'], 10, 2, {
        frost: true,
      }),
      stage('bronzeClay', 160, ['wood', 'clay', 'clay', 'wood', 'clay'], 6, 3, {
        master: 'sculptor',
        asks: WHO_STANDS,
      }),
      stage('bronzeCast', 260, ['wood', 'bronze', 'bronze', 'wood', 'bronze', 'bronze'], 10, 4, {
        master: 'caster',
      }),
      stage('bronzeOpening', 80, ['pottery'], 4, 1),
    ],
  },
  greatTemple: {
    maps: ['arretium-open', 'river-mouth', 'faesulae', 'comum'],
    people: 750,
    rank: 4,
    onSlope: true,
    stages: [
      stage('templeEarth', 150, ['wood', 'wood', 'wood'], 30, 4, {
        master: 'surveyor',
        asks: GREAT_GODS,
        sets: 'god',
      }),
      stage('templeWalls', 250, mixed(['stone', 8], ['brick', 4]), 16, 4, {
        frost: true,
        asks: BELOW_TERRACE,
      }),
      stage('templeColumns', 400, mixed(['brick', 8], ['stone', 6]), 16, 5, { frost: true, master: 'crane' }),
      stage('templeTiles', 350, mixed(['wood', 8], ['brick', 6]), 14, 4, { master: 'roofers' }),
      stage('templeFigures', 300, ['clay', 'bronze', 'clay', 'bronze'], 8, 3, { master: 'sculptor' }),
      stage('templeFeast', 250, ['pottery', 'wine', 'oil', 'pottery'], 6, 1),
    ],
  },
  circus: {
    maps: ['arretium-open', 'comum'],
    people: 700,
    stages: [
      stage('circusTrack', 200, ['wood', 'wood'], 24, 2, { master: 'surveyor' }),
      stage('circusWall', 250, mixed(['brick', 4], ['stone', 3]), 12, 3, { frost: true }),
      stage('circusGates', 350, mixed(['brick', 5], ['wood', 4], ['stone', 2]), 14, 4, {
        people: 1000,
        frost: true,
        master: 'crane',
      }),
      stage('circusTimber', 180, mixed(['wood', 4], ['brick', 1]), 12, 2),
      stage('circusStone', 260, mixed(['brick', 4], ['stone', 3]), 14, 3, { frost: true }),
    ],
  },
  greatArch: {
    maps: ['arretium-open', 'river-mouth', 'faesulae', 'comum'],
    people: 600,
    deeds: 1,
    stages: [
      stage('archPiers', 150, mixed(['stone', 4], ['brick', 2]), 10, 2, { frost: true, master: 'surveyor' }),
      stage('archVault', 200, ['wood', 'stone', 'brick', 'stone', 'brick', 'wood'], 10, 2, { frost: true }),
      stage('archReliefs', 250, ['marble', 'marble', 'marble', 'marble'], 6, 4, {
        master: 'carvers',
        asks: ARCH_WORDS,
      }),
    ],
  },
  peaceAltar: {
    maps: ['river-mouth', 'faesulae', 'comum'],
    people: 600,
    stages: [
      stage('altarSteps', 120, ['stone', 'stone', 'stone'], 10, 2, { frost: true }),
      stage('altarTable', 150, ['marble'], 6, 2),
      stage('altarWalls', 250, ['marble', 'marble', 'marble'], 8, 3, { frost: true }),
      stage('altarCarving', 300, ['marble'], 6, 5, { master: 'carvers', asks: ON_THE_WALLS }),
      stage('altarColours', 60, ['wine'], 4, 1, { master: 'painters' }),
    ],
  },
  fountainWall: {
    maps: ['arretium-open', 'faesulae', 'comum'],
    people: 750,
    stages: [
      stage('wallBasin', 200, mixed(['stone', 4], ['brick', 3]), 12, 3, {
        frost: true,
        master: 'pipeLayers',
      }),
      stage('wallBricks', 350, mixed(['brick', 10]), 12, 4, { frost: true }),
      stage('wallColumns', 350, ['marble', 'marble', 'marble', 'marble'], 8, 4, {
        master: 'carvers',
        asks: POURS,
      }),
      stage('wallWater', 150, ['bronze'], 6, 1, { master: 'pipeLayers' }),
    ],
  },
  lighthouse: {
    maps: ['river-mouth'],
    people: 1200,
    stages: [
      stage('lightMole', 500, mixed(['stone', 10], ['wood', 4]), 24, 5, { master: 'divers' }),
      stage('lightFoot', 200, mixed(['stone', 4], ['brick', 4]), 12, 3, { frost: true }),
      stage('lightFloors', 450, mixed(['brick', 14], ['wood', 3]), 12, 6, { frost: true, master: 'crane' }),
      stage('lightFire', 150, ['bronze', 'wood'], 6, 1, { asks: LIGHTS_FOR }),
    ],
  },
  greatSundial: {
    maps: ['river-mouth'],
    people: 900,
    stages: [
      stage('sundialFloor', 200, mixed(['stone', 5]), 16, 3, { frost: true, master: 'surveyor' }),
      stage('sundialShip', 400, mixed(['wood', 4]), 20, 3, { master: 'pilot', sails: true }),
      stage('sundialNeedle', 350, mixed(['wood', 4]), 30, 2, { master: 'crane' }),
      stage('sundialLines', 200, ['bronze', 'marble', 'bronze'], 6, 3, {
        master: 'surveyor',
        asks: HOUR_LINES,
      }),
    ],
  },
  roundTomb: {
    maps: ['arretium-open', 'faesulae', 'comum'],
    people: 600,
    stages: [
      stage('tombRing', 250, mixed(['stone', 6], ['brick', 4]), 14, 3, { frost: true, master: 'surveyor' }),
      stage('tombHill', 100, [], 20, 3),
      stage('tombRoom', 200, ['marble', 'marble', 'marble'], 6, 3, { master: 'carvers', asks: WHO_LIES }),
      stage('tombGarden', 100, ['pottery'], 6, 2),
    ],
  },
  library: {
    maps: ['river-mouth', 'faesulae', 'comum'],
    people: 900,
    stages: [
      stage('libraryWalls', 300, mixed(['brick', 8], ['stone', 3]), 12, 4, {
        frost: true,
        master: 'surveyor',
      }),
      stage('libraryRoof', 250, mixed(['wood', 5], ['brick', 4]), 10, 3, { master: 'roofers' }),
      stage('libraryDoor', 200, mixed(['wood', 3], ['stone', 1]), 6, 2, { frost: true }),
      stage('libraryInside', 300, ['marble', 'marble', 'marble'], 6, 4, {
        master: 'painters',
        asks: WHAT_IS_READ,
      }),
      stage('libraryOpening', 50, ['pottery'], 4, 1),
    ],
  },
  forum: {
    maps: ['arretium-open', 'river-mouth', 'comum'],
    people: 1000,
    stages: [
      stage('forumSquare', 200, mixed(['stone', 4], ['brick', 4]), 20, 3, {
        frost: true,
        master: 'surveyor',
      }),
      stage('forumWalk', 300, mixed(['brick', 6], ['wood', 4]), 14, 3, { frost: true }),
      stage('forumHall', 450, mixed(['brick', 12], ['stone', 4]), 16, 5, { frost: true, master: 'crane' }),
      stage('forumRoof', 350, mixed(['wood', 8], ['brick', 6]), 14, 4, { master: 'roofers' }),
      stage('forumOpening', 100, ['pottery', 'bronze'], 6, 2, { master: 'mosaic', asks: ON_THE_BOARD }),
    ],
  },
  amphitheatre: {
    maps: ['arretium-open', 'river-mouth', 'faesulae', 'comum'],
    people: 1500,
    onSlope: true,
    stages: [
      stage('bowlHollow', 200, ['wood', 'wood'], 30, 4, { master: 'surveyor' }),
      stage('bowlRing', 500, mixed(['brick', 16], ['stone', 8]), 18, 6, { frost: true, master: 'crane' }),
      stage('bowlStairs', 700, mixed(['brick', 14], ['stone', 8], ['wood', 6]), 18, 7, {
        frost: true,
        asks: FIRST_ROW,
      }),
      stage('bowlAwning', 300, mixed(['cloth', 4], ['wood', 4]), 10, 2, { master: 'roofers' }),
    ],
  },
  colosseum: {
    onSlope: true,
    maps: ['arretium-open', 'river-mouth', 'faesulae', 'comum'],
    people: 2000,
    stages: [
      stage('coloGround', 200, mixed(['wood', 4]), 30, 4, { master: 'surveyor' }),
      stage('coloFoot', 300, mixed(['stone', 10], ['brick', 6]), 30, 4, { frost: true }),
      stage('coloOne1', 200, mixed(['brick', 6], ['stone', 5], ['wood', 1]), 24, 3, {
        frost: true,
        asks: BELOW_RING,
        many: true,
      }),
      stage('coloOne2', 200, mixed(['brick', 6], ['stone', 5], ['wood', 1]), 24, 3, {
        frost: true,
        asks: BELOW_RING,
        many: true,
      }),
      stage('coloOne3', 200, mixed(['brick', 6], ['stone', 5], ['wood', 1]), 24, 3, {
        frost: true,
        asks: BELOW_RING,
        many: true,
      }),
      stage('coloOne4', 200, mixed(['brick', 6], ['stone', 5], ['wood', 1]), 24, 3, {
        frost: true,
        asks: BELOW_RING,
        many: true,
      }),
      stage('coloTwo1', 180, mixed(['brick', 5], ['stone', 4], ['wood', 1]), 22, 3, { frost: true }),
      stage('coloTwo2', 180, mixed(['brick', 5], ['stone', 4], ['wood', 1]), 22, 3, { frost: true }),
      stage('coloTwo3', 180, mixed(['brick', 5], ['stone', 4], ['wood', 1]), 22, 3, { frost: true }),
      stage('coloTwo4', 180, mixed(['brick', 5], ['stone', 4], ['wood', 1]), 22, 3, { frost: true }),
      stage('coloThree1', 180, mixed(['brick', 5], ['stone', 3], ['wood', 1]), 20, 3, { frost: true }),
      stage('coloThree2', 180, mixed(['brick', 5], ['stone', 3], ['wood', 1]), 20, 3, { frost: true }),
      stage('coloThree3', 180, mixed(['brick', 5], ['stone', 3], ['wood', 1]), 20, 3, { frost: true }),
      stage('coloThree4', 180, mixed(['brick', 5], ['stone', 3], ['wood', 1]), 20, 3, { frost: true }),
      stage('coloTop1', 250, mixed(['stone', 5], ['brick', 5], ['wood', 3], ['bronze', 1]), 20, 3, {
        frost: true,
        master: 'crane',
      }),
      stage('coloTop2', 250, mixed(['stone', 5], ['brick', 5], ['wood', 3], ['bronze', 1]), 20, 3, {
        frost: true,
        master: 'crane',
      }),
      stage('coloSand', 400, mixed(['marble', 6]), 14, 4, { frost: true, master: 'carvers' }),
      stage('coloAwning', 300, mixed(['cloth', 8], ['wood', 5]), 20, 3, { master: 'roofers' }),
      stage('coloOpening', 150, ['pottery', 'wine', 'pottery', 'wine', 'oil'], 10, 1),
    ],
  },
  greatCircus: {
    onSlope: true,
    maps: ['arretium-open', 'comum'],
    people: 2000,
    stages: [
      stage('circLong', 300, mixed(['wood', 4]), 30, 3, { master: 'surveyor' }),
      stage('circSide1', 780, mixed(['brick', 15], ['stone', 12], ['wood', 3]), 18, 6, {
        frost: true,
        asks: BELOW_STANDS,
        many: true,
      }),
      stage('circSide2', 780, mixed(['brick', 15], ['stone', 12], ['wood', 3]), 18, 6, {
        frost: true,
        asks: BELOW_STANDS,
        many: true,
      }),
      stage('circSide3', 780, mixed(['brick', 15], ['stone', 12], ['wood', 3]), 18, 6, {
        frost: true,
        asks: BELOW_STANDS,
        many: true,
      }),
      stage('circSide4', 780, mixed(['brick', 15], ['stone', 12], ['wood', 3]), 18, 6, {
        frost: true,
        asks: BELOW_STANDS,
        many: true,
      }),
      stage('circHigh1', 360, mixed(['wood', 12]), 12, 3),
      stage('circHigh2', 360, mixed(['wood', 12]), 12, 3),
      stage('circHigh3', 360, mixed(['wood', 12]), 12, 3),
      stage('circHigh4', 360, mixed(['wood', 12]), 12, 3),
      stage('circCurve', 900, mixed(['brick', 14], ['stone', 10], ['marble', 4]), 20, 6, {
        frost: true,
        master: 'crane',
      }),
      stage('circGates', 500, mixed(['brick', 8], ['stone', 4], ['wood', 4], ['bronze', 2]), 16, 4, {
        frost: true,
        master: 'crane',
      }),
      stage('circBox', 300, mixed(['marble', 4], ['bronze', 1]), 8, 3, { frost: true, master: 'carvers' }),
    ],
  },
};
/** From so many people on a player may put stakes and a cord round the ground. It costs nothing, and nothing else is built there. */
export const STAKES_FROM = 300;
/** So many great works may a town of this size begin. One that is only staked does not count. */
// Scripted towns that stop near 1,000 people had over 20,000 coins and no third place, so that one comes at 1,000.
export const WORKS_FOR = [450, 750, 1000, 1800, 2400];

/** Trees on the ground of a work: what it does not need itself goes to the stores, at most so many loads. The rest is firewood. */
export const TREE_WOOD = { stores: 4 };
/** The months in which the town builds when the player says "in winter". The fields rest. */
export const WINTER_WORK = [11, 12, 1, 2];
/** Years after the last stage: the town has taken it into use, and the picture of some works shows that. */
export const TAKEN_IN_USE = 3;
/** Once its vault is closed a family that moves here has seen a rich town, and comes with a full cart. It begins as a Plain
 * home with two floors, with plates for so many months and more food in its bags. When it has its pictures, a
 * trader pays so many coins for each load that he brings or takes by road. Where it stands makes no difference: families go to see it
 * first, and the toll is for all streets. */
export const GREAT_ARCH = { from: 2, quality: 1, floors: 2, plates: 6, bags: 4, toll: 5 };
/** The altar of peace. From the table on people come on 30 January, from so many steps. From the walls on it is quiet for the nearest
 * homes: more than twelve, and nobody would have to think about the ways of his carts any more. */
export const PEACE = { table: 2, from: 3, reach: 6, homes: 12, month: 1, start: 29 * DAY, walk: 24 };
/** The pipes of the wall of fountains open after so many stages: then it takes its water. */
export const FOUNTAIN_OPENS = 3;
/** What the finished bronze gives: points of beauty for all within so many tiles. No other thing reaches so far. */
export const BRONZE_BEAUTY = { reach: 7, points: 10 };
/** From this many finished stages on, people sit on the steps of the bronze. */
export const BRONZE_SEATS = { from: 2 };
/** The same for the stairs of the great temple. */
export const TEMPLE_SEATS = { from: 2 };
/** The fire of the lighthouse burns for the fishing
 * boats of every landing so near, or for the ships: then partners still sail in one month more and pay more for what we
 * sell, and a storm takes nothing from our own ships. */
export const LIGHT = { reach: 16, fish: 0.25, month: 11, price: 0.1 };
/** The great sundial. Its needle comes over the water, so a quay lies so near. Homes within so many steps come to the bank when it
 * lands. Everybody knows the hour after that. Who knows when it is his turn walks so many steps more to the baths, and women before
 * noon and men after it leave room for so many more floors. */
export const HOURS = { quay: 12, walk: 40, floors: 0.25, steps: 6 };
/** The round tomb belongs to a family in a house of this level or better. It lies so many tiles outside the homes. On 21 February they eat
 * there, and give the town what their house gives in any year. A family with a grave here stays so many months longer when
 * something fails. */
export const TOMB = { from: 3, away: 4, month: 2, start: 20 * DAY, stays: 3 };
/** The library. From the door on people come on an evening in each of these months, from so many steps. When it is open, a home so near
 * may lack one of the two wishes of a Handsome home that are for the table and the chest: it talks about the book. For a rich house a
 * reading here is as good as an afternoon at the theatre. */
export const LIBRARY = { door: 3, walk: 24, months: [11, 12, 1, 2], start: 19 * DAY };
/** The forum. Who builds for the town offers his price there, and everybody hears it. In January, when the books of the year close, this part of all
 * that the town paid for building comes back, by finished stages. From the square on people stand there on the first morning of a
 * month. */
export const FORUM = {
  share: [0, 0, 0, 0.05, 0.05, 0.1],
  walk: 24,
  morning: 10,
  guests: 12,
};
/** The amphitheatre. On the first of May one town of a partner is the guest. By finished stages: what the day costs, and how many
 * strangers buy in our shops. From the ring on that partner then pays so much more for our goods, for a year. */
export const GAMES = {
  month: 5,
  start: DAY / 2,
  price: [0, 20, 60, 100, 120],
  strangers: [0, 15, 40, 80, 120],
  walk: 36,
  thanks: { from: 2, part: 0.1, months: 12 },
  /** The day is over in a second and a half, so the picture shows it for longer, as that of the races. */
  lasts: 36 * DAY,
};
/** A giant grows round a finished work, and the day of that work goes on in all the years. It takes two of the places of a town. */
export const GIANTS = { amphitheatre: 'colosseum', circus: 'greatCircus' } as const satisfies Partial<
  Record<Great, Great>
>;
export const isGiant = (kind: Kind): boolean => (Object.values(GIANTS) as Kind[]).includes(kind);
export const GIANT = { people: 2000, places: 2, chest: 3000 };
/** The day of the Colosseum: what it costs, the guests of the small ring and so many more for each finished stage, and what each quarter
 * of the lowest arches gives. "stalls": coins that the sellers pay each year. "stairs": more guests, who pay "seats" for
 * their places, all together. "beds": months that people without a
 * home stay longer. */
export const GIANT_GAMES = { price: 200, each: 10, all: 400, stalls: 40, stairs: 40, seats: 25, beds: 6 };
/** The races of the great circus: what the day costs, the country people who come and buy in the shops, and what each part of the long sides
 * gives. "stalls": coins that the sellers pay each year. "party": people who have paid work in the house of a colour all year, paid by the
 * guests. "meals": more country people, who eat and sleep there and pay "table"
 * for it, all together. */
export const GIANT_RACES = { price: 200, guests: 160, stalls: 40, party: 25, meals: 60, table: 25 };
