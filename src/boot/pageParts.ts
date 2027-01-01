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
  /** Takes a sheet of the art out of the page, or fetches its file. Each one only once. After a failure one may ask again. */
  takeSheet(number: number): Promise<PackedSheet>;
  /** The same for a picture that is no sheet, by its name in build.ts. */
  takePicture(name: string): Promise<Blob>;
  /** Unpacks it again. */
  unpack(file: Blob): Promise<SheetPicture>;
  /** The complete game: nothing has to be fetched. */
  isWhole: boolean;
  /** Without a fetch. */
  isHere(number: number): boolean;
  /** How much of these sheets is here, from 0 to 1. Without numbers: of what the page needs to begin. */
  shareOf(numbers?: number[]): number;
}
declare global {
  var pageParts: PageParts | undefined;
  var patterns: Patterns | undefined;
}
