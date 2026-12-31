// What the first programs of the page (patterns.ts and boot.ts) have ready for the game.
import type { GroundNoise } from '../view/groundNoise';

/** The boot and the game are separate bundles, so they share the name rather than a class. */
export const PACKED_PICTURE_ERROR = 'PackedPictureError';
export type SheetPicture = HTMLImageElement | ImageBitmap;
export interface PackedSheet {
  /** All its pixels. Nobody keeps them longer than the graphics card needs: they take 16 MB. */
  picture: SheetPicture;
  /** The same, still packed. */
  file: Blob;
}
/** What patterns.ts has made. Each of them fails if a program beside the page does, and then the game makes them itself. */
export interface Patterns {
  /** The patterns of cliffs and walls, in the order of FACE_KINDS in src/view/rockSizes.ts. */
  rocks: Promise<Uint8Array[]>;
  /** The noise of the ground, see src/view/groundNoise.ts. */
  ground: Promise<GroundNoise>;
  /** Grass, streets and bare ground, in the order of src/view/groundPatches.ts. */
  patches: Promise<Uint8Array[]>;
}
export interface PageParts extends Partial<Patterns> {
  /** Takes a sheet of the art out of the page. Each one only once. */
  takeSheet(number: number): Promise<PackedSheet>;
  /** Unpacks it again. */
  unpack(file: Blob): Promise<SheetPicture>;
}
declare global {
  var pageParts: PageParts | undefined;
  var patterns: Patterns | undefined;
}
