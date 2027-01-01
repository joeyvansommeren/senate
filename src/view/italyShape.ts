// Italy in small, as a few lines: where the coast runs, how high the mountains are, and which way the rivers and roads go. All
// places are pixels of the picture at 1440 x 900, seen from the same side as our maps: a step up the picture is a step away.
// italyPaint.ts makes the land of it. It is a landscape and no school map, so the distances are drawn as a traveller
// remembers them: the places we can settle are large, and what lies between them is short.
export type Point = [x: number, y: number];

/** So far the land is drawn, in pixels of the picture. Behind that there is only morning mist. */
export const EDGES = { left: -620, right: 2060, top: -320, bottom: 1220 };
/** A window smaller than 1440 x 900 looks here, so that all four places, the sea and the lake stay in view. */
export const MIDDLE: Point = [642, 480];
/** The place of the picture that lies in the upper left corner of a window. A larger window sees more land on all sides. */
export function cornerOf(width: number, height: number): Point {
  const from = (size: number, whole: number, middle: number) =>
    size >= whole ? (whole - size) / 2 : Math.min(whole - size, Math.max(0, middle - size / 2));
  return [Math.round(from(width, 1440, MIDDLE[0])), Math.round(from(height, 900, MIDDLE[1]))];
}

/** The land. Outside of it lies the sea: the Tyrrhenian Sea on the left, the Adriatic on the right. */
export const COAST: Point[] = [
  [-900, 700],
  [-560, 650],
  [-250, 612],
  [-120, 596],
  [-20, 560],
  [70, 520],
  [150, 484],
  [206, 476],
  [252, 500],
  [288, 540],
  [300, 566],
  [312, 590],
  [318, 612],
  [328, 626],
  [356, 637],
  [380, 645],
  [372, 659],
  [346, 671],
  [312, 680],
  [288, 690],
  [292, 703],
  [314, 704],
  [332, 696],
  [342, 708],
  [356, 730],
  [392, 768],
  [420, 806],
  [448, 812],
  [470, 800],
  [505, 822],
  [560, 846],
  [596, 878],
  [650, 896],
  [742, 930],
  [830, 974],
  [905, 1012],
  [990, 1060],
  [1080, 1130],
  [1200, 1300],
  [1250, 1700],
  [2100, 1700],
  [2000, 1300],
  [1890, 1120],
  [1790, 1000],
  [1700, 900],
  [1640, 800],
  [1585, 716],
  [1520, 640],
  [1436, 590],
  [1340, 540],
  [1262, 486],
  [1214, 430],
  [1206, 390],
  [1240, 372],
  [1216, 346],
  [1228, 306],
  [1290, 270],
  [1370, 262],
  [1430, 286],
  [1470, 330],
  [1520, 330],
  [1570, 270],
  [1680, 250],
  [1900, 330],
  [2300, 420],
  [2300, -900],
  [-900, -900],
];
/** An island: its middle and how far it reaches. */
export const ISLANDS: [x: number, y: number, wide: number, deep: number, high: number][] = [
  [372, 850, 34, 9, 34],
  [300, 812, 9, 4, 10],
  [452, 902, 11, 4, 16],
];

/** The soft mass of the mountains, with woods on it: along each line how high it is, and how far its foot reaches. */
export type Ridge = [x: number, y: number, high: number, wide: number][];
export const RIDGES: Ridge[] = [
  // Under the Alps, from the sea in the west round the plain to the east.
  [
    [-60, 520, 40, 78],
    [-90, 440, 66, 120],
    [-60, 350, 78, 130],
    [-10, 268, 84, 140],
    [70, 190, 86, 130],
    [170, 155, 80, 120],
  ],
  [
    [170, 155, 80, 120],
    [330, 130, 84, 124],
    [500, 90, 80, 110],
  ],
  [
    [640, 104, 80, 110],
    [780, 126, 84, 124],
    [1010, 122, 82, 124],
    [1260, 112, 80, 124],
    [1500, 100, 76, 124],
    [1760, 110, 78, 130],
    [2160, 150, 74, 130],
  ],
  // The land behind them is high too.
  [
    [-900, 40, 70, 190],
    [300, 10, 74, 180],
    [2260, 0, 70, 190],
  ],
  [
    [-900, -120, 70, 190],
    [2260, -120, 70, 190],
  ],
  [
    [-900, -270, 70, 190],
    [2260, -270, 70, 190],
  ],
  // And in the west they go down to the sea.
  [
    [-330, 60, 80, 190],
    [-300, 280, 84, 190],
    [-260, 460, 70, 150],
    [-220, 560, 44, 80],
  ],
  [
    [-560, 60, 74, 190],
    [-520, 330, 76, 200],
    [-500, 520, 60, 150],
  ],
  // Low mountains on both sides of the lake, and a hill between its two arms.
  [
    [380, 196, 74, 66],
    [352, 240, 54, 48],
  ],
  [
    [672, 190, 78, 66],
    [704, 236, 56, 46],
  ],
  [
    [528, 262, 30, 28],
    [532, 246, 28, 28],
  ],
  // The Apennines, from the western sea down the middle of the land.
  [
    [20, 500, 58, 60],
    [130, 448, 66, 60],
    [236, 446, 70, 60],
    [340, 482, 78, 62],
    [450, 500, 84, 66],
    [570, 486, 80, 66],
  ],
  [
    [570, 486, 80, 66],
    [700, 458, 82, 66],
    [820, 442, 88, 66],
    [930, 452, 92, 68],
    [1030, 500, 90, 70],
    [1110, 560, 88, 74],
  ],
  [
    [1110, 560, 88, 74],
    [1180, 630, 92, 80],
    [1250, 720, 92, 90],
    [1330, 800, 94, 100],
    [1390, 880, 94, 110],
    [1450, 1000, 92, 110],
    [1540, 1120, 90, 120],
    [1640, 1260, 90, 120],
  ],
  // Above the sea, north of Pisae.
  [
    [326, 548, 52, 36],
    [366, 562, 46, 34],
  ],
  // Hills of the middle: between the Arno and the sea, and south of Arretium.
  [
    [520, 690, 30, 50],
    [580, 740, 34, 56],
    [640, 700, 30, 50],
  ],
  [
    [760, 700, 32, 52],
    [800, 760, 40, 58],
    [770, 820, 44, 60],
  ],
  [
    [1010, 640, 40, 46],
    [1000, 710, 36, 50],
    [1050, 780, 34, 50],
  ],
  // South of Rome.
  [
    [1190, 940, 40, 50],
    [1230, 970, 46, 54],
  ],
  [
    [1180, 1080, 50, 60],
    [1290, 1150, 56, 70],
    [1360, 1230, 56, 70],
  ],
];

/** How a mountain is cut: a thin tooth, a heavy block with a sloping roof, or an old, broad back. */
export type Form = 'horn' | 'block' | 'back';
export interface Peak {
  x: number;
  y: number;
  high: number;
  /** How far its foot reaches. */
  wide: number;
  form: Form;
  isMarble?: boolean;
  /** How far its range goes down the picture for each step to the right. */
  run?: number;
}
const peak = (x: number, y: number, high: number, wide: number, form: Form): Peak => ({
  x,
  y,
  high,
  wide,
  form,
});
const south = (x: number, y: number, high: number, wide: number, form: Form): Peak => ({
  ...peak(x, y, high, wide, form),
  run: 1,
});
/** The mountains that one knows again. Between them the woods go up, so that the Alps are no wall. */
export const PEAKS: Peak[] = [
  // The Alps west of the lake at Comum.
  peak(-130, 372, 112, 120, 'back'),
  peak(-58, 262, 140, 150, 'block'),
  peak(74, 172, 150, 150, 'horn'),
  peak(186, 146, 104, 104, 'back'),
  peak(350, 122, 128, 140, 'block'),
  peak(374, 214, 98, 84, 'horn'),
  // East of it.
  peak(706, 122, 142, 134, 'horn'),
  peak(786, 100, 104, 110, 'back'),
  peak(694, 216, 98, 80, 'block'),
  peak(964, 134, 134, 152, 'block'),
  peak(1100, 104, 98, 110, 'back'),
  peak(1210, 134, 138, 140, 'horn'),
  peak(1360, 96, 104, 130, 'back'),
  peak(1476, 126, 126, 140, 'block'),
  peak(1620, 100, 116, 130, 'horn'),
  peak(1756, 130, 108, 140, 'back'),
  peak(1890, 130, 128, 140, 'horn'),
  peak(2030, 170, 110, 140, 'block'),
  // The high Apennines, behind Rome.
  south(1206, 650, 92, 96, 'back'),
  south(1268, 722, 108, 116, 'back'),
  south(1338, 800, 136, 136, 'horn'),
  south(1392, 872, 118, 128, 'back'),
  south(1450, 950, 130, 140, 'block'),
  south(1516, 1040, 114, 130, 'back'),
  south(1584, 1124, 128, 136, 'horn'),
  south(1650, 1210, 112, 130, 'back'),
  // White marble above the sea, north of Pisae.
  { ...peak(330, 552, 56, 60, 'back'), isMarble: true },
  { ...peak(366, 562, 50, 54, 'horn'), isMarble: true },
];
/** Range behind range: from where to where, how high about, and how far from one peak to the next. */
export const RANGES: { from: Point; to: Point; high: number; step: number }[] = [
  { from: [-700, -270], to: [2140, -280], high: 142, step: 176 },
  { from: [-640, -180], to: [2140, -176], high: 150, step: 196 },
  { from: [-700, -76], to: [2140, -84], high: 148, step: 188 },
  { from: [-600, 24], to: [2140, 16], high: 146, step: 204 },
  // The mountains between Italy and the west.
  { from: [-560, 100], to: [-520, 470], high: 126, step: 108 },
  { from: [-380, 120], to: [-300, 470], high: 122, step: 116 },
  { from: [-220, 140], to: [-210, 420], high: 118, step: 124 },
];

/** Rivers from the spring to the mouth, with their width there. */
export const RIVERS: { wide: number; line: Point[] }[] = [
  {
    wide: 6,
    line: [
      [964, 484],
      [972, 520],
      [952, 560],
      [918, 588],
      [868, 584],
      [812, 556],
      [742, 540],
      [676, 552],
      [612, 586],
      [560, 606],
      [500, 620],
      [440, 634],
      [396, 646],
    ],
  },
  // Before the sea it grows broad and slow.
  {
    wide: 24,
    line: [
      [470, 628],
      [430, 637],
      [396, 646],
      [366, 652],
      [340, 658],
    ],
  },
  {
    wide: 7,
    line: [
      [-560, 300],
      [-300, 330],
      [-30, 330],
      [40, 352],
      [120, 392],
      [210, 404],
      [300, 392],
      [400, 400],
      [500, 394],
      [600, 404],
      [700, 392],
      [800, 398],
      [900, 390],
      [1000, 396],
      [1100, 384],
      [1216, 368],
    ],
  },
  {
    wide: 4,
    line: [
      [604, 296],
      [590, 330],
      [588, 362],
      [606, 402],
    ],
  },
  {
    wide: 3,
    line: [
      [246, 240],
      [240, 290],
      [262, 346],
      [270, 398],
    ],
  },
  {
    wide: 3,
    line: [
      [866, 262],
      [872, 310],
      [846, 350],
      [836, 396],
    ],
  },
  {
    wide: 3,
    line: [
      [1020, 200],
      [1040, 260],
      [1080, 300],
      [1140, 330],
      [1216, 340],
    ],
  },
  {
    wide: 5,
    line: [
      [1010, 560],
      [1020, 620],
      [1040, 680],
      [1016, 740],
      [1040, 800],
      [1090, 850],
      [1070, 910],
      [1010, 960],
      [960, 1040],
    ],
  },
  {
    wide: 2,
    line: [
      [900, 600],
      [890, 650],
      [900, 700],
      [930, 760],
      [1016, 800],
    ],
  },
];
/** So much of the bend of the land the shore of a lake takes. */
export const LAKE_BEND = 0.35;
/** Lakes: a line with the half width of the water at each point. Three arms meet at Comum's lake. */
export const LAKES: [x: number, y: number, wide: number][][] = [
  // The lake at Comum comes down from the mountains and parts. At the broad foot of each arm there is room for a town.
  [
    [556, 96, 7],
    [566, 128, 14],
    [548, 160, 21],
    [528, 192, 27],
    [520, 216, 28],
  ],
  [
    [520, 216, 28],
    [490, 236, 27],
    [462, 256, 30],
    [444, 276, 34],
    [440, 290, 28],
  ],
  [
    [520, 216, 24],
    [562, 236, 19],
    [592, 256, 23],
    [614, 276, 30],
    [624, 288, 25],
  ],
  [
    [266, 150, 5],
    [256, 196, 11],
    [248, 232, 8],
  ],
  [
    [856, 170, 5],
    [862, 208, 12],
    [868, 248, 18],
    [866, 260, 14],
  ],
  [
    [902, 716, 12],
    [914, 726, 15],
    [926, 730, 10],
  ],
];
/** Streets of the state: straight in the plain, and over the mountains where it goes. */
export const ROADS: Point[][] = [
  [
    [1330, 536],
    [1200, 484],
    [1060, 448],
    [900, 420],
    [740, 418],
    [600, 424],
    [430, 416],
    [320, 404],
  ],
  [
    [498, 344],
    [500, 376],
    [520, 420],
  ],
  [
    [1140, 900],
    [1080, 820],
    [1000, 800],
    [962, 740],
    [930, 680],
    [908, 628],
    [850, 600],
    [770, 574],
    [690, 572],
    [600, 610],
    [500, 640],
    [390, 660],
  ],
  [
    [1140, 900],
    [1010, 890],
    [880, 880],
    [730, 860],
    [590, 800],
    [480, 750],
    [400, 690],
    [360, 640],
    [312, 552],
    [240, 480],
  ],
  [
    [612, 170],
    [604, 140],
    [586, 116],
    [600, 92],
    [584, 74],
    [604, 54],
    [590, 24],
    [604, -10],
  ],
];

/** Where a town can stand. */
export interface Site {
  key: string;
  /** The middle of the ground that is kept free, and how far it reaches. */
  x: number;
  y: number;
  wide: number;
  deep: number;
  /** The middle of the first town, of the second, and of the next ones, which stand smaller behind them. */
  spots: Point[];
  /** A town here moves up to the water, see italyTies.ts. */
  isAtLake?: boolean;
}
export const SITES: Site[] = [
  {
    key: 'comum',
    isAtLake: true,
    x: 552,
    y: 328,
    wide: 160,
    deep: 38,
    spots: [
      [514, 312],
      [702, 314],
      [870, 300],
    ],
  },
  {
    key: 'faesulae',
    x: 485,
    y: 485,
    wide: 84,
    deep: 32,
    spots: [
      [485, 485],
      [448, 545],
      [555, 545],
    ],
  },
  {
    key: 'river-mouth',
    x: 487,
    y: 692,
    wide: 88,
    deep: 38,
    spots: [
      [487, 690],
      [634, 656],
      [634, 708],
    ],
  },
  {
    key: 'arretium-open',
    x: 815,
    y: 684,
    wide: 125,
    deep: 45,
    spots: [
      [815, 684],
      [688, 552],
      [870, 578],
    ],
  },
];

/** One pixel of the map of Italy holds so many of a town. */
const SMALLER = 6;
/** The second town of a place and the next ones stand behind the first one, so they are smaller. */
const BEHIND = 0.6;
/** Even a long street running straight down the picture must end before the letters. */
export function townScale(site: Site, spot: number, wide: number, high: number) {
  // At Comum the jetty can pull each town towards a different arm of the lake.
  const across = site.isAtLake ? 110 : 2 * site.wide;
  return Math.min(1 / SMALLER, across / wide, (2 * site.deep) / high) * (spot ? BEHIND : 1);
}

// ---------- where things lie ----------
/** The right end of the board with the name of a place, in pixels of the land: it grows to the left and down, away from the
 * tablets beside it and from the town. In a low window it grows upward. All of them are in view in a window of 900 x 640. */
export const BOARDS: Record<string, Point> = {
  comum: [590, 410],
  faesulae: [569, 605],
  'river-mouth': [374, 772],
  'arretium-open': [754, 772],
};
/** One name at a time, in the clear sky above the towns. */
export const CAPTION: Point = [670, 200];
/** Four abreast. At Pisae the fifth fits between the open sheet and the board, beside the town, and the sixth on its other side. */
export function letterPlace(board: Point, i: number): Point {
  const [x, y] = board;
  if (board === BOARDS['river-mouth'] && i >= 4) return [x - 8 - (i - 4) * 48, y - 62];
  return [x + 30 + i * 48, y];
}
export const STORY: { board: Point; plates: Point[] } = {
  board: [752, 488],
  plates: [
    [784, 488],
    [830, 473],
    [876, 468],
    [922, 468],
    [922, 514],
  ],
};

/** The sheet stands on the right, where nothing lies below it. In a window without room for that it stands on the left, over the
 * boards in the lowest row, and the land moves aside until the board of Comum is free, whatever the name on it. */
export const SHEET = { wide: 380, narrow: 340 };
const LAND_ENDS = { left: 396, right: 952 };
export function italyFrame(innerWidth: number, innerHeight: number) {
  const [left, top] = cornerOf(innerWidth, innerHeight);
  const fits = innerWidth - SHEET.wide >= LAND_ENDS.right - left;
  const aside = fits ? 0 : Math.max(0, SHEET.narrow + 3 - (LAND_ENDS.left - left));
  // The land is painted wider than the window by what it moves, on both sides.
  // Keep the bottom row and its expanded boards clear of the sheet on short screens.
  const room = BOARDS['river-mouth'][1] - top - 88;
  return { fits, aside, room, corner: [left - aside, top] as Point, width: innerWidth + 2 * aside };
}

/** The way of the one boat, from the mouth of the Arno to the harbour. */
export const SAILS: Point[] = [
  [296, 652],
  [262, 630],
  [238, 590],
  [226, 540],
  [212, 506],
];
/** Places that come later. Only a hint of each: a harbour under the mountains, the pass above Comum's lake, a hill with vines,
 * and Rome behind the last mist. */
export const LATER = {
  harbour: [196, 478] as Point,
  pass: [592, 78] as Point,
  vines: [640, 742] as Point,
  rome: [1118, 868] as Point,
};
/** A valley that water and people cut through the mountains: a line, and how wide it is. */
export const VALLEYS: { wide: number; line: Point[] }[] = [
  {
    wide: 40,
    line: [
      [560, 170],
      [578, 128],
      [592, 86],
      [588, 40],
      [604, -10],
    ],
  },
  {
    wide: 26,
    line: [
      [266, 160],
      [262, 120],
      [246, 80],
    ],
  },
  {
    wide: 30,
    line: [
      [856, 180],
      [866, 130],
      [852, 80],
    ],
  },
];
