// The numbers of a fight and of the months around it. See docs/plan/35-war.md: the nine rules of §5, and what was measured.

/** Ticks of one beat. A fight is worked out once a beat, which is a second at the usual speed. */
export const BEAT = 20;
/** Places in a fight are whole sixteenths of a tile. */
export const FINE = 16;

export const FIGHT = {
  /** After so many beats they go home: nobody fights for seven minutes. */
  mostBeats: 420,
  /** So many beats the picture goes on after the end. */
  after: 3,
  /** Units on one side. The picture never has more than 2 x 12 x 16 men to draw. */
  mostBands: 12,
  /** Of a band so many reach the row before them, with so many beside each other. In a street or on a bridge there are fewer. */
  reach: 12,
  files: 8,
  /** Bands that fight stand so far from each other, front to front, from the side and from behind. */
  gap: { front: 20, left: 44, right: 44, rear: 22, behind: 20 },
  /** Two bands of one side do not come nearer to each other than this while one of them walks. */
  apart: 38,
  /** Who is back within this of where he was two beats ago waits for so many, and after that he may pass an engine for so many. */
  held: { near: 4, beats: 4, passes: 12 },
  /** From here on they are at each other. */
  near: 6,
  /** Farther than this nobody reaches anybody: more than from the side, where two bands stand the farthest from each other. */
  letsGo: 56,
  /** Percent: from the side and from behind, and what a shield does there. */
  from: { front: 100, left: 150, right: 150, rear: 190 },
  sideLets: 125,
  /** Tenths of heart in each beat of that. */
  fear: { front: 0, left: 10, right: 10, rear: 18 },
  /** And once, when somebody comes at them from there. */
  shock: { front: 0, left: 50, right: 50, rear: 100 },
  /** A friend so near on the same line closes the side. */
  friend: 7 * FINE,
  sameLine: 3 * FINE,
  /** Shields up: percent of the own blows, of what comes through from the front, of the pace, and of the fear
   * from the side. */
  shields: { hand: 45, lets: 45, pace: 60, fear: 50 },
  /** Among trees: percent of the pace, and of the blows that come in. */
  wood: { pace: 65, lets: 78 },
  /** Percent of the pace over a bank. */
  bank: 35,
  /** Tenths of heart for a band that is sent away out of a fight. */
  turnsAway: 60,
  /** A band that was told where to look turns to somebody who is nearer than this. */
  minds: 4 * FINE,
  /** What flies. Percent of it: from more than half of the way, at men in trees or from them, at men in a fight (each thrower minds his
   * friends), at men on a wall and behind a fence, behind raised shields, and out of the hand of who walks. Fear is tenths of heart in each beat. */
  missiles: { far: 70, wood: 50, busy: 50, wall: 25, low: 55, shields: 40, walks: 40, fear: 3 },
  /** Tiles that a wall gives to who throws from it. */
  fromWall: 3,
  /** Who throws lets nobody come nearer than this, as long as he has ground behind him. */
  keeps: 3 * FINE,
  /** A row of long points: percent of the blows of a rider who comes at its front, and of theirs at him. */
  points: { hand: 55, lets: 170 },
  /** Percent of the pace and of the blows of a horse among trees. */
  horseWood: { pace: 40, hand: 50 },
  /** Percent for who strikes down, and up. */
  slope: { down: 120, up: 83 },
  /** Each blow is up to so many percent weaker or stronger. */
  chance: 20,
  /** How different two days are, in percent of heart and hand, up and down. Without it the same two bands always end the same, and no
   * answer could say "likely". */
  day: { heart: 25, hand: 18 },
  /** Thousandths. Tired men strike down to half as hard. */
  tired: { most: 1000, fight: 4, shields: 2, walk: 2, rest: 3 },
  /** Tenths of heart for each man that falls beside sixteen, for a friend who runs near by, and for an enemy who runs. */
  falls: 110,
  friendRuns: 60,
  friendNear: 8 * FINE,
  enemyRuns: 50,
  /** A beat without a loss gives so much back. */
  calms: 3,
  /** Below this part of its men a band goes, whatever its heart says. */
  least: 0.4,
  /** One step that a band learned: percent of hand, and tenths of heart. */
  skill: { hand: 8, heart: 60, most: 3 },
  /** A hungry town: tenths of heart, and how tired they begin. */
  hungry: { heart: 100, tired: 250 },
  /** Our captain waits so long as nobody is nearer than this. Who stands rests. */
  waits: 5 * FINE,
  /** On higher ground he lets them come up first. */
  waitsAbove: FINE,
};

/** What the picture moves at one time, on both sides together. In a fight the streets are empty: people, carts, crews, animals and birds
 * are the first to go, all of them, so a large town draws fewer figures in a fight than on a market day. The men come next, from the end of
 * the last band. The other numbers wait for the arms that need them. */
export const LIMITS = { men: 384, horses: 48, arrows: 60, engines: 6 };

/** After a fight. Of a hundred who fell so many stand up the next morning, and so many lie at home for some months. The others die. */
export const FALLEN = {
  stand: 50,
  hurt: 35,
  months: 3,
  /** The same when a surgeon was at work on that day. */
  care: { hurt: 43, months: 2 },
  /** Never more than one of so many who were called. */ mostDead: 8,
};
/** Months in which the home of somebody who died has one hand less. */
export const MOURNING = 12;

/** What the town may give the home of somebody who died: coins, each January, for so many years. */
export const PENSION = { coins: 30, years: 10 };

/** The bands of a town. */
export const BANDS = {
  /** One band for so many people. */
  people: 250,
  /** One for each sign, so that no two bands look alike. */
  most: 8,
  /** They leave their work so many months before the day. */
  called: 1,
  /** In these months a drill takes nobody from his work. In the others it goes half as fast, and half of the band is there. */
  drillsIn: [11, 12, 1, 2],
  /** Bands that one field drills at once. */
  onField: 2,
};

/** When a raid may come. */
export const RAIDS = {
  people: 300,
  /** Months from the first day of the setting. */
  notBefore: 24,
  /** Nobody fights in the harvest. */
  never: [6, 7],
  /** The day of the month, in ticks. */
  day: 420,
  /** The town looks at it on this tick of the month, after the council and the favours. */
  looksAt: 260,
  /** Months before the day: the cause is known, smoke in the hills, the number and the question. */
  told: { cause: 12, smoke: 6, number: 3 },
  /** In a month in which somebody may come, he does with this chance. */
  chance: 0.2,
  /** Months from one raid to the next word of another one, and people for each band more. */
  setting: {
    raids: { rest: 24, step: 300, most: 3 },
    wars: { rest: 12, step: 250, most: 4 },
  },
};

/** The answers. */
export const ANSWER = {
  /** Coins for each man, and how much dearer the next time is. */
  pay: { coins: 9, dearer: 1.2 },
  /** Work and a door: one empty plot for so many men, food for so many months in the town, and coins for the tools of each man. */
  talk: { plot: 4, food: 4, coins: 9 },
  /** One load for so many men, from the place they came for, if nobody stops them. If they win they take the same and some coins. */
  give: { men: 4 },
  lost: { coins: 100 },
  /** Months without the next word of a raid, on top of the usual ones. Who found work here tells it, and so does who ran. */
  rest: { talk: 24, won: 12 } as Partial<Record<string, number>>,
  /** They tell each other about a town whose spears held, or whose ships turned them back: so many months more, and so many bands fewer, as long as it keeps them. */
  spears: { rest: 12, fewer: 1 },
};
/** Who comes over the water. */
export const SEA = {
  /** In the last months before the day no ship and no fisher goes past them. One sees and counts them long before: see RAIDS.told.smoke. */
  shuts: 3,
  /** Ships of ours keep the way open for trade and for the fishers when they count for so much of those who lie there. */
  keepsOpen: 0.5,
  /** Who meets them on the beach waits there from so many months before the day on. */
  waits: 2,
  /** Landings that they want to use, one for each group, and never more. */
  landings: 2,
  /** Men who get one plot: a boat is half of a home. */
  plot: 8,
};
/** Two visits of boats, and no more, fall into the time of one promise. */
export const MOST_MONTHS_BACK = 4 * SEA.shuts;
/** A quarrel, in the setting Wars. */
export const QUARREL = {
  /** Months after one visit before the word of the next one, so that a year and a half lies between two days. */
  rest: 6,
  /** So many fields held, or visits lost, and it is over. After so many visits in all it is over too. */
  ends: 2,
  visits: 4,
  /** Groups more with each visit, and never more than this. */
  grows: 1,
  most: 6,
  /** The same people do not come with the same quarrel for so many months after its end. After a peace they never do. */
  again: 120,
  /** Months in which nobody at all comes, by the end of it. */
  rests: { peace: 36, won: 60, lost: 36, tired: 36 },
  /** Of the price of a peace: after a field that we held, and after one that they held. */
  price: { won: 0.5, lost: 1.5 },
  /** Coins for the tools of each man who gets land. Men for each load of grain that goes to the valleys. */
  tools: 5,
  grain: 4,
  /** They sit at the bridge: a part of all that the town sells. And what it costs to end it at once. */
  toll: { part: 0.125, months: 24, atOnce: 0.8 },
  /** What the herds leave each September. */
  herds: { coins: 40, years: 5, month: 9 },
  /** Bands of old soldiers that a town may have from them. */
  veterans: 2,
};
/** Food for fewer months than this in the town: its bands begin hungry. */
export const HUNGRY = 1;
