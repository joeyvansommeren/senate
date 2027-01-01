// A page that is open during a new release still asks for the files of its own release, hours or days later. Each release therefore
// takes the files of the ones before it along, for some weeks. The list on the website says which files the release uses, and for
// each older one the day on which a release first did without it.

export interface FileList {
  now: string[];
  /** File and day. */
  gone: Record<string, string>;
}
/** So many days somebody may leave the game open after a new release. */
const KEPT = 30;
const DAY = 86_400_000;
/** Older files never take more room than this. The ones that are gone the longest make room first. */
const MOST_BYTES = 60_000_000;
const MOST_FILES = 600;
/** No list and no file is larger, and none takes longer. */
const LARGEST = 8_000_000;
const PATIENCE = 30_000;

/** The website whose files go along, or nothing for a build that no player opens. "release" is the setting in vercel.json: "first"
 * for a website that has no list of files yet, "next" for every release after that. */
export function siteToKeep(
  release: string | undefined,
  env: Record<string, string | undefined>,
): string | undefined {
  // On somebody's own computer.
  if (!release) return undefined;
  if (release !== 'first' && release !== 'next')
    throw new Error(`--release in vercel.json is "first" or "next", and not "${release}".`);
  const { VERCEL_ENV: kind, VERCEL_PROJECT_PRODUCTION_URL: address } = env;
  if (!kind)
    throw new Error(
      'This release does not know what it is for. Turn on "Automatically expose System Environment Variables" in the settings of the project on Vercel.',
    );
  if (kind !== 'production') return undefined;
  if (!address)
    throw new Error(
      'This release does not know the address of the website, so open pages would lose their pictures. VERCEL_PROJECT_PRODUCTION_URL is missing.',
    );
  return `https://${address}`;
}

/** At most so many bytes, and within the time limit. Undefined if nothing is there. */
async function read(address: string, patience: number): Promise<Uint8Array<ArrayBuffer> | undefined> {
  try {
    const answer = await fetch(address, { cache: 'no-store', signal: AbortSignal.timeout(patience) });
    if (answer.status === 404) return undefined;
    if (!answer.ok || !answer.body) throw new Error(`the answer is ${answer.status}`);
    const parts: Uint8Array[] = [];
    let size = 0;
    for await (const part of answer.body as unknown as AsyncIterable<Uint8Array>) {
      size += part.length;
      if (size > LARGEST) throw new Error('it is too large');
      parts.push(part);
    }
    return new Uint8Array(Buffer.concat(parts));
  } catch (problem) {
    throw new Error(`The website does not give ${address}: ${(problem as Error).message}`);
  }
}

const isDay = (day: unknown): day is string =>
  typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day));
const hashIn = (file: unknown) =>
  typeof file === 'string'
    ? /^(?:code|sheet|picture)-([0-9a-f]{16})\.(?:bin|webp)$/.exec(file)?.[1]
    : undefined;
function readList(bytes: Uint8Array, today: string): FileList {
  const wrong = (what: string) => new Error(`files.json of the website is damaged: ${what}`);
  let list: FileList;
  try {
    list = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw wrong('it is no list');
  }
  if (!Array.isArray(list?.now) || !list.now.length || typeof list.gone !== 'object' || !list.gone)
    throw wrong('it is no list');
  for (const file of [...list.now, ...Object.keys(list.gone)])
    if (!hashIn(file)) throw wrong(`the name "${file}"`);
  // Two computers may be on two sides of midnight.
  for (const day of Object.values(list.gone))
    if (!isDay(day) || Date.parse(day) > Date.parse(today) + DAY) throw wrong(`the day "${day}"`);
  return list;
}

/** Reads the list of the release that is on the website now, and gives the new list and the old files that go along. "site" ends
 * with a slash. Whenever something is unclear there is no new release, or open pages lose their pictures. */
export async function keepFiles(
  site: string,
  files: string[],
  today: string,
  isFirst: boolean,
  patience = PATIENCE,
): Promise<{ list: FileList; old: Map<string, Uint8Array>; left: number }> {
  const list: FileList = { now: [...files].sort(), gone: {} };
  const old = new Map<string, Uint8Array>();
  const bytes = await read(`${site}files.json`, patience);
  if (isFirst && bytes)
    throw new Error(
      'This website has a list of its files already. Change --release=first to --release=next in vercel.json.',
    );
  if (isFirst) return { list, old, left: 0 };
  if (!bytes)
    throw new Error(
      `${site}files.json is missing, so nobody knows which files open pages still need. Only a new website has none: then --release=first stands in vercel.json.`,
    );
  const before = readList(bytes, today);
  const gone = Object.entries({
    ...before.gone,
    ...Object.fromEntries(before.now.map((file) => [file, today])),
  })
    .filter(([file, day]) => !files.includes(file) && Date.parse(today) - Date.parse(day) <= KEPT * DAY)
    .sort(([, a], [, b]) => b.localeCompare(a));
  let size = 0;
  for (const [file, day] of gone) {
    if (old.size === MOST_FILES) break;
    const own = await read(`${site}files/${file}`, patience);
    if (!own) throw new Error(`The website has lost ${file}, which is in its list`);
    // The name says what must be in it. A page would refuse anything else.
    if (!new Bun.CryptoHasher('sha256').update(own).digest('hex').startsWith(hashIn(file)!))
      throw new Error(`The website gives something else for ${file}`);
    if (size + own.length > MOST_BYTES) break;
    size += own.length;
    list.gone[file] = day;
    old.set(file, own);
  }
  return { list, old, left: gone.length - old.size };
}
