// Twelve deeds in two episodes. The words are in text/notices.ts, the conditions in sim/story/deeds.ts.
export const DEEDS = [
  'plain',
  'sale',
  'crack',
  'hundred',
  'debt',
  'stone',
  'harvest',
  'settled',
  'water',
  'decent',
  'altar',
  'temple',
] as const;
export type Deed = (typeof DEEDS)[number];
