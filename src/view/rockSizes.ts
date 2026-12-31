// How large the patterns of cliffs and walls are, and what their numbers mean.

/** Pixels until a pattern repeats: along the cliff, and up. */
export const FACE_WIDE = 960;
export const FACE_HIGH = 256;

/** Each pixel of a pattern is a number: (number - from) / times. Of the first five less than 0 is darker. */
export const FACE_KINDS = [
  /** Natural rock. */
  { kind: 'rock', times: 16, from: 128 },
  /** High mountains: soft folds, but no blocks. */
  { kind: 'crags', times: 16, from: 128 },
  /** A wall of field stones, one of small fitted stones, and one of cut blocks. */
  { kind: 'rubble', times: 16, from: 128 },
  { kind: 'fitted', times: 16, from: 128 },
  { kind: 'cut', times: 16, from: 128 },
  /** Large folds of a high cliff that lie in the light or in the shade, 0 to 1. */
  { kind: 'masses', times: 255, from: 0 },
  /** Where grass finds a hold in the rock, 0 to 1. */
  { kind: 'tufts', times: 255, from: 0 },
  /** Where rock comes through the earth, and other slow changes, 0 to 1. */
  { kind: 'patches', times: 255, from: 0 },
] as const;
export type FaceKind = (typeof FACE_KINDS)[number]['kind'];
