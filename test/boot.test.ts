import { beforeAll, expect, test } from 'bun:test';
import { runInNewContext } from 'node:vm';
import { toText } from '../src/boot/bytes';
import type { PageParts, Patterns } from '../src/boot/pageParts';

let patternsCode: string;
let bootCode: string;
beforeAll(async () => {
  const bundle = async (file: string) => {
    const result = await Bun.build({
      entrypoints: [file],
      target: 'browser',
      format: 'iife',
      define: { ROCK_WORKER: '""', PATTERNS: '{"faces":8,"patches":16}' },
    });
    return result.outputs[0].text();
  };
  [patternsCode, bootCode] = await Promise.all([bundle('src/boot/patterns.ts'), bundle('src/boot/boot.ts')]);
});

for (const missing of [false, true]) {
  test(`all pattern promises settle when helpers cannot load (core count ${missing ? 'unknown' : 'known'})`, async () => {
    const workers: FailedWorker[] = [];
    const revoked: string[] = [];
    class FailedWorker {
      onerror?: (problem: { preventDefault(): void }) => void;
      stopped = false;
      constructor() {
        workers.push(this);
      }
      postMessage() {}
      terminate() {
        this.stopped = true;
      }
    }
    const page = {
      Blob,
      navigator: missing ? {} : { hardwareConcurrency: 4 },
      Worker: FailedWorker,
      URL: { createObjectURL: () => 'blob:patterns', revokeObjectURL: (url: string) => revoked.push(url) },
      patterns: undefined as Patterns | undefined,
    };
    runInNewContext(patternsCode, page);
    for (const worker of workers) worker.onerror?.({ preventDefault() {} });
    const { rocks, ground, patches } = page.patterns!;
    const results = Promise.allSettled([rocks, ground, patches]);
    expect(
      await Promise.race([results.then((all) => all.map(({ status }) => status)), Bun.sleep(20)]),
    ).toEqual(['rejected', 'rejected', 'rejected']);
    expect(workers.every(({ stopped }) => stopped)).toBe(true);
    expect(revoked).toEqual(['blob:patterns']);
  });
}

test('one damaged picture sheet is rejected and reported before its pixels reach the game', async () => {
  const packed = Bun.deflateSync('window.started = true;', { library: 'libdeflate' });
  const bytes = Uint8Array.of(10, 20, 30, 40);
  const part = (data: Uint8Array, sum: number) => ({
    textContent: toText(data),
    dataset: { size: String(data.length), sum: String(sum) },
    remove() {},
  });
  const missingPicture = { hidden: true };
  let codeLoaded!: (text: string) => void;
  const codeReady = new Promise<string>((resolve) => {
    codeLoaded = resolve;
  });
  const stage = { textContent: '' };
  const page = {
    Blob,
    Response,
    DecompressionStream,
    navigator: { userAgentData: {} },
    createImageBitmap: async () => ({}),
    document: {
      querySelector: (selector: string) => {
        if (selector.includes('"code"')) return part(packed, Bun.hash.crc32(packed));
        if (selector.includes('"sheet1"')) return part(bytes, Bun.hash.crc32(bytes));
        return part(Uint8Array.of(10, 20, 31, 40), Bun.hash.crc32(bytes));
      },
      getElementById: (id: string) => (id === 'stage' ? stage : missingPicture),
      createElement: () => ({ textContent: '' }),
      body: { append: ({ textContent }: { textContent: string }) => codeLoaded(textContent) },
    },
    pageParts: undefined as PageParts | undefined,
  };
  runInNewContext(bootCode, page);
  expect(await codeReady).toBe('window.started = true;');
  await expect(page.pageParts!.takeSheet(0)).rejects.toThrow('sheet0');
  expect(missingPicture.hidden).toBe(false);
  expect((await page.pageParts!.takeSheet(1)).file.size).toBe(4);
});
