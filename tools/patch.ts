// Writes one patch of the ground as 480 x 480 bytes, each a number from 0 to 15, for art/sheet.py.
// Use: bun tools/patch.ts NUMBER, with the numbers of PATCH_NAMES.
import { makePatch } from '../src/view/groundPatches';

await Bun.write(Bun.stdout, makePatch(Number(process.argv[2])));
