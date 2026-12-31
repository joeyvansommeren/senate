// Every number of the sound. Levels are in dB below the loudest the computer can play, at full volume.

export type SoundName =
  | 'place'
  | 'street'
  | 'remove'
  | 'built'
  | 'up'
  | 'floor'
  | 'deed'
  | 'goal'
  | 'end'
  | 'click'
  | 'coin'
  | 'crack';
export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

export const MIX = {
  /** The volume before the player moves the slider. */
  volume: 0.8,
  fadeInSeconds: 2,
  fadeOutSeconds: 0.4,
  /** How slowly a layer follows the town, in seconds. */
  followSeconds: 1.5,
  effectsAtOnce: 4,
  sameSoundGap: 0.15,
  bellGap: 4,
};

/** Average loudness of each layer when it is at its fullest. */
export const BED_DB = { wind: -33, river: -35, murmur: -38, fire: -37 };

export const WIND = {
  /** How much wind each season has, 1 is normal. */
  season: { winter: 1.25, spring: 0.9, summer: 0.7, autumn: 1 } as Record<Season, number>,
  /** A new breath starts after this many seconds. */
  breathSeconds: [3, 8],
  breathLevel: [0.45, 1.2],
  /** The wind is duller when it is weak. */
  toneHz: [260, 800],
};

export const RIVER = {
  /** So many tiles of river on the screen are a full river. */
  full: 40,
  /** How far to one side the river can sound, 1 is all the way. */
  side: 0.5,
  grainsPerSecond: 110,
  grainHz: [320, 1900],
  grainSeconds: [0.014, 0.06],
  /** Small rising drops: they make it water and not rain. */
  bubblesPerSecond: 14,
  dullHz: 2200,
};

export const MURMUR = {
  speakers: 7,
  syllableSeconds: [0.09, 0.26],
  pauseSeconds: [0.25, 1.6],
  toneHz: [240, 700],
  /** A second, weaker band per syllable, as a mouth that opens. */
  openHz: [850, 1600],
  /** Distance takes the sharp part away. */
  farHz: 1300,
  /** So many people on the screen are a full murmur, under `fewest` there is none. */
  full: 70,
  fewest: 3,
};

export const FIRE = {
  /** So many burning kilns on the screen are a full fire. */
  full: 2,
  crackleSeconds: [0.7, 3.5],
  crackleDb: -29,
};

export const BIRDS = {
  season: 'spring' as Season,
  gapSeconds: [5, 14],
  peakDb: -33,
  farHz: 4200,
};

/** The highest point of each effect. */
export const PEAK_DB: Record<SoundName, number> = {
  place: -18,
  street: -19,
  remove: -20,
  click: -28,
  coin: -24,
  crack: -17,
  built: -19,
  up: -19,
  floor: -20,
  deed: -17,
  goal: -16,
  end: -15,
};

export const VARIANTS = 5;

/** The notes of the small bronze bell, in Hz, and the seconds between them. */
export const BELLS = {
  built: { notes: [293.7, 440], step: 0.28, ring: 0.7 },
  up: { notes: [329.6, 440], step: 0.26, ring: 0.65 },
  floor: { notes: [293.7, 392], step: 0.3, ring: 0.65 },
  deed: { notes: [293.7, 370], step: 0.34, ring: 0.9 },
  goal: { notes: [293.7, 370, 440], step: 0.3, ring: 1 },
  end: { notes: [220, 293.7, 370, 440], step: 0.42, ring: 1.3 },
};

/** A waiting bell gives way only to one of the same or a higher rank. */
export const BELL_RANK = { built: 0, up: 0, floor: 0, deed: 1, goal: 2, end: 3 };
