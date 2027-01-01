import { beforeAll, expect, test } from 'bun:test';
import { runInNewContext } from 'node:vm';
import { toText } from '../src/boot/bytes';
import type { PageParts, Patterns } from '../src/boot/pageParts';
import { PAGE_OPEN } from '../src/data/text/page-open';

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
      // Every part stands in the page itself.
      querySelectorAll: () => [],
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
  expect(page.pageParts!.isWhole).toBe(true);
});

/** The small page of the website, which has a file for its code and for each of these sheets. "answers" are those of the server
 * for one file, one after the other, and the last one for ever. */
function smallPage(
  files: Record<string, { bytes: Uint8Array; answers: (() => Response)[] }>,
  createImageBitmap = async () => ({}),
) {
  const all = Object.entries(files).map(([name, { bytes }]) => {
    const element = {
      textContent: '',
      dataset: {
        part: name,
        file: `files/${name}`,
        size: String(bytes.length),
        sum: String(Bun.hash.crc32(bytes)),
      },
      isGone: false,
      remove() {
        element.isGone = true;
      },
    };
    return element;
  });
  const asked: { name: string; cache: string }[] = [];
  const problem = { hidden: true };
  const box = () => ({
    children: [] as unknown[],
    textContent: '',
    append(...more: unknown[]) {
      this.children.push(...more);
    },
    replaceChildren(...more: unknown[]) {
      this.children = more;
    },
    setAttribute() {},
    addEventListener() {},
  });
  const stage = box();
  const page = {
    Blob,
    Response,
    DecompressionStream,
    AbortController,
    clearTimeout,
    // Nobody waits for the next try here.
    setTimeout: (run: () => void, ms: number) => setTimeout(run, Math.min(ms, ms > 10_000 ? ms : 1)),
    navigator: { userAgentData: {} },
    createImageBitmap,
    fetch: async (file: string, { cache }: { cache: string }) => {
      const name = file.replace('files/', '');
      asked.push({ name, cache });
      const { answers } = files[name];
      return (answers.length > 1 ? answers.shift()! : answers[0])();
    },
    document: {
      querySelectorAll: (selector: string) => (selector.includes('data-file') ? all : []),
      querySelector: (selector: string) =>
        all.find(({ dataset, isGone }) => !isGone && selector.includes(`"${dataset.part}"`)) ?? null,
      getElementById: (id: string) => (id === 'stage' ? stage : problem),
      createElement: box,
      body: box(),
    },
    pageParts: undefined as PageParts | undefined,
  };
  runInNewContext(bootCode, page);
  return { parts: page.pageParts!, asked, problem, stage, body: page.document.body };
}
const CODE = Bun.deflateSync('window.started = true;', { library: 'libdeflate' });
const code = { bytes: CODE, answers: [() => new Response(CODE)] };
const sheet = Uint8Array.of(10, 20, 30, 40);
const good = () => new Response(sheet);
const faults: Record<string, () => Response> = {
  'breaks off': () => new Response(sheet.slice(0, 2)),
  'is spoilt': () => new Response(Uint8Array.of(10, 20, 31, 40)),
  'is too long': () => new Response(Uint8Array.of(10, 20, 30, 40, 50)),
  'is not there': () => new Response('', { status: 404 }),
  'does not come': () => {
    throw new TypeError('Failed to fetch');
  },
};
for (const [what, fault] of Object.entries(faults))
  test(`a file that ${what} is fetched three times, round what the browser keeps, and may be asked for again`, async () => {
    const answers = [fault, fault, fault, good];
    const { parts, asked, problem } = smallPage({ code, sheet7: { bytes: sheet, answers } });
    expect(parts.isWhole).toBe(false);
    expect(parts.isHere(7)).toBe(false);
    await expect(parts.takeSheet(7)).rejects.toThrow('sheet7');
    expect(asked.filter(({ name }) => name === 'sheet7').map(({ cache }) => cache)).toEqual([
      'default',
      'reload',
      'reload',
    ]);
    expect(parts.isHere(7)).toBe(false);
    expect(parts.shareOf([7])).toBe(0);
    // Nobody is told that his file is damaged: he has none.
    expect(problem.hidden).toBe(true);
    expect((await parts.takeSheet(7)).file.size).toBe(4);
    expect(parts.isHere(7)).toBe(true);
    expect(parts.shareOf([7])).toBe(1);
  });

test('a sheet that the browser cannot unpack stays here, and the next one who asks gets it without a second fetch', async () => {
  let refusals = 2;
  const { parts, asked, problem } = smallPage(
    { code, sheet7: { bytes: sheet, answers: [good] } },
    async () => {
      if (refusals-- > 0) throw new Error('No memory');
      return {};
    },
  );
  await expect(parts.takeSheet(7)).rejects.toThrow('sheet7');
  expect(problem.hidden).toBe(true);
  expect((await parts.takeSheet(7)).file.size).toBe(4);
  expect(asked.filter(({ name }) => name === 'sheet7').length).toBe(1);
});

test('a small page without its code says so and gives a button', async () => {
  const { stage } = smallPage({ code: { bytes: CODE, answers: [faults['does not come']] } });
  for (let i = 0; i < 100 && !stage.children.length; i++) await Bun.sleep(5);
  const [box] = stage.children as { children: { textContent: string }[] }[];
  expect(box.children.map(({ textContent }) => textContent)).toEqual([PAGE_OPEN.notHere, PAGE_OPEN.again]);
});
