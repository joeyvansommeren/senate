// A large town can take longer than a frame to filter and compress.
import type { Recording } from './replay';
import { pack } from './report';

type Order = { recording: Recording; dictionary: string };

addEventListener('message', async ({ data }: MessageEvent<Order>) => {
  try {
    postMessage(await pack(data.recording, new Set(data.dictionary.split(' '))));
  } catch (error) {
    postMessage(error instanceof Error ? error : new Error());
  }
});
