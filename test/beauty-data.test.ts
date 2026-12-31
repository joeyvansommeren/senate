import { expect, test } from 'bun:test';
import { FAMILIES, PIECES, type PieceKind, REACH } from '../src/data/beauty';
import { PIECE_NAMES } from '../src/data/text/rules';

test('the first 24 pieces cover all six families and use goods that the town has', () => {
  const kinds = Object.keys(PIECES) as PieceKind[];
  expect(kinds).toHaveLength(24);
  expect(new Set(kinds.map((kind) => PIECES[kind].family))).toEqual(new Set(FAMILIES));
  expect(new Set(Object.values(PIECE_NAMES)).size).toBe(24);
  for (const kind of kinds) {
    const piece = PIECES[kind];
    expect(PIECE_NAMES[kind].length).toBeGreaterThan(0);
    expect(REACH[piece.size]).toBe(1 + 2 * piece.size);
    for (const cost of [piece.coins, piece.wood, piece.pottery, piece.water])
      expect(cost).toBeGreaterThanOrEqual(0);
    expect(piece.earned).toBe(piece.family === 'memory');
    expect(piece.hands).toBe(piece.family === 'garden' ? piece.size ** 2 : 0);
  }
});
