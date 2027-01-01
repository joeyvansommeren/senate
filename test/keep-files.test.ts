// A new release on the website keeps the files of the last ones, for pages that are still open.
import { afterAll, beforeEach, expect, test } from 'bun:test';
import { type FileList, keepFiles, siteToKeep } from '../tools/keepFiles';

const nameOf = (bytes: string | Uint8Array) =>
  `sheet-${new Bun.CryptoHasher('sha256').update(bytes).digest('hex').slice(0, 16)}.webp`;
const [one, two, old] = ['one', 'two', 'old'].map(nameOf);
/** What the website has now. */
let files: Record<string, string | Uint8Array<ArrayBuffer>> = {};
let list: unknown;
let status = 200;
let isStalled = false;
const server = Bun.serve({
  port: 0,
  hostname: '127.0.0.1',
  async fetch({ url }) {
    const name = new URL(url).pathname.split('/').at(-1)!;
    if (isStalled) await Bun.sleep(1500);
    if (name === 'files.json')
      return list ? Response.json(list, { status }) : new Response('', { status: 404 });
    return new Response(files[name], { status: name in files ? 200 : 404 });
  },
});
afterAll(() => void server.stop(true));
beforeEach(() => {
  files = { [one]: 'one', [two]: 'two', [old]: 'old' };
  list = { now: [two], gone: {} };
  status = 200;
  isStalled = false;
});
const site = `http://127.0.0.1:${server.port}/senate/`;
/** A release on this day. After it the website has what it made. */
async function release(now: string[], day: string) {
  const kept = await keepFiles(site, now, day, false);
  list = kept.list;
  return kept;
}

test('a file stays for 30 days after the first release that did without it, however old it was', async () => {
  // Nobody made a release for a long time, and a player opened the page yesterday.
  list = { now: [one], gone: {} };
  expect([...(await release([two], '2027-02-05')).old.keys()]).toEqual([one]);
  expect((list as FileList).gone).toEqual({ [one]: '2027-02-05' });
  // More releases do not make it younger or older.
  expect([...(await release([two], '2027-02-06')).old.keys()]).toEqual([one]);
  expect([...(await release([two], '2027-03-07')).old.keys()]).toEqual([one]);
  expect((await release([two], '2027-03-08')).old.size).toBe(0);
  expect(list).toEqual({ now: [two], gone: {} } as never);
});

test('a file that comes back into the game is no old one any more', async () => {
  list = { now: [two], gone: { [one]: '2027-01-01' } };
  const kept = await release([one], '2027-01-10');
  expect(kept.list).toEqual({ now: [one], gone: { [two]: '2027-01-10' } });
});

test('only a new website may have no list, and it says so in one setting', async () => {
  list = undefined;
  await expect(keepFiles(site, [one], '2027-01-12', false)).rejects.toThrow('--release=first');
  expect((await keepFiles(site, [one], '2027-01-12', true)).list).toEqual({ now: [one], gone: {} });
  list = { now: [one], gone: {} };
  await expect(keepFiles(site, [one], '2027-01-12', true)).rejects.toThrow('--release=next');
});

test('a build knows if it is for players: a preview and a computer at home take no older files', () => {
  const live = { VERCEL_ENV: 'production', VERCEL_PROJECT_PRODUCTION_URL: 'senate.example' };
  expect(siteToKeep('next', live)).toBe('https://senate.example');
  expect(siteToKeep('first', live)).toBe('https://senate.example');
  expect(siteToKeep('next', { ...live, VERCEL_ENV: 'preview' })).toBeUndefined();
  expect(siteToKeep(undefined, live)).toBeUndefined();
  expect(() => siteToKeep('next', {})).toThrow('System Environment Variables');
  expect(() => siteToKeep('next', { VERCEL_ENV: 'production' })).toThrow('PRODUCTION_URL');
  expect(() => siteToKeep('', live)).not.toThrow();
  expect(() => siteToKeep('last', live)).toThrow('"first" or "next"');
});

const today = '2027-01-12';
for (const [what, bad, says] of [
  ['a day that is none', { now: [one], gone: { [two]: 'soon' } }, 'the day "soon"'],
  ['a day in 2099', { now: [one], gone: { [two]: '2099-01-01' } }, '2099'],
  ['a strange name', { now: [one], gone: { '../secret': today } }, '../secret'],
  ['nothing that the release uses', { now: [], gone: {} }, 'no list'],
  ['the form of another program', [one], 'no list'],
] as const)
  test(`a list with ${what} stops the build`, async () => {
    list = bad;
    await expect(release([one], today)).rejects.toThrow(says);
  });

test('an error, a file that is lost or changed, one that is too large and one that never ends stop the build', async () => {
  status = 500;
  await expect(release([one], today)).rejects.toThrow('500');
  status = 200;
  files[two] = 'something else';
  await expect(release([one], today)).rejects.toThrow('something else');
  files[two] = new Uint8Array(9_000_000);
  await expect(release([one], today)).rejects.toThrow('too large');
  delete files[two];
  await expect(release([one], today)).rejects.toThrow('has lost');
  isStalled = true;
  await expect(keepFiles(site, [one], today, false, 100)).rejects.toThrow('files.json');
});

test('older releases take at most 60 MB and 600 files, and the newest of them go along first', async () => {
  const large = Array.from({ length: 10 }, (_, i) => new Uint8Array(7_000_000).fill(i));
  for (const bytes of large) files[nameOf(bytes)] = bytes;
  list = {
    now: [one],
    gone: Object.fromEntries(
      large.map((bytes, i) => [nameOf(bytes), `2027-01-0${i % 9}`.replace('00', '09')]),
    ),
  };
  const kept = await release([one], today);
  expect(kept.old.size).toBe(8);
  expect(kept.left).toBe(2);
  expect(Object.values(kept.list.gone)).not.toContain('2027-01-01');
  const many = Array.from({ length: 620 }, (_, i) => `small ${i}`);
  files = Object.fromEntries(many.map((text) => [nameOf(text), text]));
  list = { now: [one], gone: Object.fromEntries(many.map((text) => [nameOf(text), '2027-01-02'])) };
  expect((await release([one], today)).old.size).toBe(600);
});
