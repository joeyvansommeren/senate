// The masks of the great works for the snow, as art/great_snow_sheets.py makes them: one file for each work.
import amphitheatreMasks from '../../art/out/snow/amphitheatre.json';
import amphitheatreSheet from '../../art/out/snow/amphitheatre.webp';
import amphitheatreWinter from '../../art/out/snow/amphitheatre-winter.webp';
import circusMasks from '../../art/out/snow/circus.json';
import circusSheet from '../../art/out/snow/circus.webp';
import colosseumMasks from '../../art/out/snow/colosseum.json';
import colosseumSheet from '../../art/out/snow/colosseum.webp';
import colosseumWinter from '../../art/out/snow/colosseum-winter.webp';
import forumMasks from '../../art/out/snow/forum.json';
import forumSheet from '../../art/out/snow/forum.webp';
import forumWinter from '../../art/out/snow/forum-winter.webp';
import fountainWallMasks from '../../art/out/snow/fountain_wall.json';
import fountainWallSheet from '../../art/out/snow/fountain_wall.webp';
import greatArchMasks from '../../art/out/snow/great_arch.json';
import greatArchSheet from '../../art/out/snow/great_arch.webp';
import greatBronzeMasks from '../../art/out/snow/great_bronze.json';
import greatBronzeSheet from '../../art/out/snow/great_bronze.webp';
import greatCircusMasks from '../../art/out/snow/great_circus.json';
import greatCircusSheet from '../../art/out/snow/great_circus.webp';
import greatCircusWinter from '../../art/out/snow/great_circus-winter.webp';
import greatSundialMasks from '../../art/out/snow/great_sundial.json';
import greatSundialSheet from '../../art/out/snow/great_sundial.webp';
import greatTempleMasks from '../../art/out/snow/great_temple.json';
import greatTempleSheet from '../../art/out/snow/great_temple.webp';
import greatTempleWinter from '../../art/out/snow/great_temple-winter.webp';
import libraryMasks from '../../art/out/snow/library.json';
import librarySheet from '../../art/out/snow/library.webp';
import libraryWinter from '../../art/out/snow/library-winter.webp';
import lighthouseMasks from '../../art/out/snow/lighthouse.json';
import lighthouseSheet from '../../art/out/snow/lighthouse.webp';
import peaceAltarMasks from '../../art/out/snow/peace_altar.json';
import peaceAltarSheet from '../../art/out/snow/peace_altar.webp';
import roundTombMasks from '../../art/out/snow/round_tomb.json';
import roundTombSheet from '../../art/out/snow/round_tomb.webp';

/** The place on the sheet of masks, its size there, and where its first pixel lies on the picture. */
type Mask = number[];
export interface SnowFile {
  sheet: string;
  masks: Record<string, Mask>;
  /** The finished work in winter, for each side: its sail is rolled up, and its trees are bare. Its place, its size, and where its
   * first pixel lies from the foot of the work. Then the first pixel of its mask. */
  winter?: Record<string, number[]>;
  winterSheet?: string;
}
export const FILES: Record<string, SnowFile | undefined> = {
  amphitheatre: { ...amphitheatreMasks, sheet: amphitheatreSheet, winterSheet: amphitheatreWinter },
  circus: { ...circusMasks, sheet: circusSheet },
  colosseum: { ...colosseumMasks, sheet: colosseumSheet, winterSheet: colosseumWinter },
  forum: { ...forumMasks, sheet: forumSheet, winterSheet: forumWinter },
  fountain_wall: { ...fountainWallMasks, sheet: fountainWallSheet },
  great_arch: { ...greatArchMasks, sheet: greatArchSheet },
  great_bronze: { ...greatBronzeMasks, sheet: greatBronzeSheet },
  great_circus: { ...greatCircusMasks, sheet: greatCircusSheet, winterSheet: greatCircusWinter },
  great_sundial: { ...greatSundialMasks, sheet: greatSundialSheet },
  great_temple: { ...greatTempleMasks, sheet: greatTempleSheet, winterSheet: greatTempleWinter },
  library: { ...libraryMasks, sheet: librarySheet, winterSheet: libraryWinter },
  lighthouse: { ...lighthouseMasks, sheet: lighthouseSheet },
  peace_altar: { ...peaceAltarMasks, sheet: peaceAltarSheet },
  round_tomb: { ...roundTombMasks, sheet: roundTombSheet },
};
/** A giant begins as the small work, and its first state is the picture of that one. */
export const SMALL_FIRST: Record<string, string | undefined> = {
  colosseum: 'amphitheatre',
  great_circus: 'circus',
};
