import { conditionOf } from './beauty';
import type { Neglect } from './beautyCare';
import { piecesOf } from './beautyLayout';
import type { Town } from './town';
import type { BeautyBuilding } from './types';

/** Use the same order as the gardeners and the same condition as the piece's panel. */
export function gardenVisit(t: Town) {
  const pieces = piecesOf(t);
  let first: { piece: BeautyBuilding; reason: Neglect } | undefined;
  let kept = 0;
  for (const piece of pieces) {
    const reason = conditionOf(t, piece);
    if (reason === 'kept') kept++;
    else first ??= { piece, reason };
  }
  if (first) return { ...first, kept, total: pieces.length };
}
