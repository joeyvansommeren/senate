// The annals: one line for each year of a town in free play. The words are in text/annals.ts, the conditions in
// src/sim/annals.ts. To add a line, write its name here, its words there and its condition there: the compiler names the
// place that you forgot.

/** The first one that is true gives the line of the year, so what a town is proud of stands before what it is used to. */
export const ANNAL_LINES = [
  // What happens once in the life of a town. The ranks are those of data/rank.ts.
  'municipium',
  'praefectura',
  'forum',
  'vicus',
  'comfort',
  // The names of those who asked a favour.
  'favourTable',
  'favourWinter',
  'favourDoors',
  'favourKilns',
  'contractKept',
  'contractBroken',
  'order',
  'barge',
  'table',
  'ten',
  'thousand',
  // What nobody forgets.
  'winter',
  'hunger',
  'debt',
  'trustLeft',
  'trustStayed',
  'left',
  // A quarrel that ended.
  'quarrelPeace',
  'quarrelWon',
  'quarrelLost',
  'quarrelTired',
  // A raid, and how it ended.
  'seaLost',
  'seaWon',
  'seaTalk',
  'raidLost',
  'raidWon',
  'raidTalk',
  'raidPaid',
  // Who came one time, and was gone.
  'boatman',
  'wolf',
  // What the council asked for, and the town did.
  'coin',
  'theatre',
  'councilTheatre',
  'councilFood',
  'councilTemple',
  'councilLargeBaths',
  'councilAqueduct',
  'councilHall',
  'councilPipe',
  'councilBridge',
  'councilBaths',
  'councilFountain',
  'councilWatch',
  'councilSquare',
  'councilGarden',
  'councilStatue',
  // Good years.
  'oaks',
  'shearing',
  'gold',
  'bridge',
  'first',
  'temple',
  'greatBronze',
  'greatTemple',
  'circus',
  'greatArch',
  'peaceAltar',
  'fountainWall',
  'greatCircus',
  'colosseum',
  'amphitheatre',
  'basilica',
  'library',
  'roundTomb',
  'greatSundial',
  'lighthouse',
  // One temple for each of the eight gods, in the year in which its doors opened.
  'jupiter',
  'minerva',
  'venus',
  'diana',
  'vulcan',
  'hercules',
  'portunus',
  'mercury',
  'fiveHundred',
  'grew',
  'baths',
  'channel',
  'sold',
  'chest',
  'cloth',
  'stone',
  'river',
  'storm',
  'snow',
  // Years in which the news came from somewhere else.
  'rome',
  'quietWell',
  'quietRoof',
  'quietRain',
  'quietNames',
  'quietStreet',
  'quietBread',
] as const;
export type AnnalLine = (typeof ANNAL_LINES)[number];

/** These may come back after some years. All others stand in the book once. */
export const MAY_RETURN: AnnalLine[] = [
  ...(['order', 'winter', 'hunger', 'debt', 'left', 'theatre', 'rome'] as const),
  ...(['quietWell', 'quietRoof', 'quietRain', 'quietNames', 'quietStreet', 'quietBread'] as const),
];
/** After a line about a bad year or an order the same one waits so many years, if there is anything else to say. */
export const RETURNS_AFTER = 3;

/** A town that is larger by this part, and by so many people, grew. One that lost this part of its people shrank. */
export const GREW = { part: 0.4, people: 80 };
export const SHRANK = 0.12;
/** It sold so many times as much as in the year before, and at least so many loads. */
export const SOLD_MORE = { times: 1.5, loads: 6 };
export const FULL_CHEST = 3000;
/** Months before the sign writer goes back to see the family's bench. */
export const BENCH_RETURN = 24;

/** Pictures that the browser keeps for one town. The first year always stays. */
export const PICTURES_KEPT = 50;
/** The picture of a year is taken in June: the trees are green and nobody has cut the wheat. Its land gets ready in May. */
export const PICTURE_MONTH = 6;
/** A town that has no picture of June gets one in the first months of the next year. */
export const LATE_PICTURE = 2;
/** Points of the map in one point of a picture. A picture is never wider than the last one. */
export const PICTURE_SCALES = [1.5, 1.75, 2, 2.5, 3, 3.5, 4];
/** Pixels of land around the homes. A new frame gets more of it, so that it lasts for some years. */
export const PICTURE_EDGE = { least: 70, fresh: 260 };
/** A frame may be so many times as wide to show the stone at the gate after a new rank. */
export const FOR_THE_STONE = 1.4;
