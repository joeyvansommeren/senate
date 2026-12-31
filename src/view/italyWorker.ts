// Paints the land of the map beside the game: it takes a second, and no town should stop for that. build.ts packs this file as
// text into the page, see paintLand() in src/ui/italyPage.ts.
import { paintItaly } from './italyPaint';

export interface LandOrder {
  colours: Uint8Array;
  width: number;
  height: number;
}
addEventListener('message', ({ data }: MessageEvent<LandOrder>) => {
  const { pixels } = paintItaly(data.colours, data.width, data.height);
  postMessage(pixels, { transfer: [pixels.buffer] });
});
