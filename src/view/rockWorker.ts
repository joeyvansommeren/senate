// Runs beside the page and makes one pattern after the other, of the rocks and of the ground: see src/boot/boot.ts.
import { makeGroundNoise } from './groundNoise';
import { makePatch } from './groundPatches';
import { makeFace } from './rockPatterns';

/** One pattern of the rocks, one patch of the ground, or the noise of the ground. */
export type PatternWish = { face: number } | { patch: number } | 'noise';
type Give = (message: unknown, give: Transferable[]) => void;

addEventListener('message', ({ data: wish }: MessageEvent<PatternWish>) => {
  const give = postMessage as Give;
  if (wish === 'noise') {
    const ground = makeGroundNoise();
    give(ground, [ground.noise.buffer, ground.chances.buffer]);
    return;
  }
  const pattern = 'face' in wish ? makeFace(wish.face) : makePatch(wish.patch);
  give(pattern, [pattern.buffer]);
});
