import { expect, test } from 'bun:test';
import { developPicture } from '../src/ui/darkroom';

for (const fails of ['start', 'send', 'receive', 'never']) {
  test(`a picture releases its worker and address (failure: ${fails})`, async () => {
    const worker = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
    const { createObjectURL, revokeObjectURL } = URL;
    const freed: string[] = [];
    let stopped = 0;
    class Painter {
      onmessage?: (event: { data: unknown }) => void;
      onmessageerror?: () => void;
      constructor() {
        if (fails === 'start') throw new Error('No workers on disk');
      }
      postMessage() {
        if (fails === 'send') throw new Error('Cannot send');
        if (fails === 'receive') this.onmessageerror!();
        else this.onmessage!({ data: { picture: new Blob(), small: new Blob() } });
      }
      terminate() {
        stopped++;
      }
    }
    try {
      Object.defineProperty(globalThis, 'Worker', { configurable: true, value: Painter });
      URL.createObjectURL = () => 'blob:picture';
      URL.revokeObjectURL = (url) => freed.push(url);
      const made = await developPicture({
        points: new Uint8ClampedArray(4),
        width: 1,
        height: 1,
        stamp: 1,
        shows: 1,
        quality: 1,
      });
      // Bun has no canvas for the second attempt.
      expect(!!made).toBe(fails === 'never');
      expect(freed).toEqual(['blob:picture']);
      expect(stopped).toBe(fails === 'start' ? 0 : 1);
    } finally {
      URL.createObjectURL = createObjectURL;
      URL.revokeObjectURL = revokeObjectURL;
      if (worker) Object.defineProperty(globalThis, 'Worker', worker);
      else Reflect.deleteProperty(globalThis, 'Worker');
    }
  });
}
