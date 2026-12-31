// The patterns of cliffs and walls, as numbers and not as colours: GROUND_COLOURS in look.ts gives them their colour.
// rockPatterns.ts works them out when the page opens. All of them repeat.
import '../boot/pageParts';
import { makeFace } from './rockPatterns';
import { FACE_KINDS, type FaceKind } from './rockSizes';

export type Faces = Record<FaceKind, Uint8Array>;

let faces: Faces | undefined;
/** They were worked out beside the page, while the art was unpacked: see src/boot. A few lines of code take the place of half
 * a megabyte, and every computer finds the same numbers. */
export async function loadFaces() {
  const all = await globalThis.pageParts?.rocks?.catch(() => undefined);
  faces = Object.fromEntries(FACE_KINDS.map(({ kind }, i) => [kind, all?.[i] ?? makeFace(i)])) as Faces;
}
export function facesOf(): Faces {
  if (!faces) throw new Error('The patterns of the cliffs are not there yet');
  return faces;
}
