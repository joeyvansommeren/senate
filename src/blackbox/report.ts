import { cleanName } from '../sim/names';
import type { Recording } from './replay';

declare const REPORT_WORDS: string;
export const dictionary = typeof REPORT_WORDS === 'string' ? REPORT_WORDS : '';
export const words = new Set(dictionary.split(' '));
export const REPORT_KEY = 'senate-blackbox';
export const MAX_FILE = 300_000;
// localStorage may charge two bytes per character, including the key.
const MAX_CHARS = 250_000 - REPORT_KEY.length;

export type Task =
  | 'step'
  | 'draw'
  | 'refresh'
  | 'save'
  | 'load'
  | 'worker'
  | 'storage'
  | 'window'
  | 'unhandledrejection'
  | 'webgl'
  | 'action'
  | 'frame'
  | 'picture';
export type Entry = {
  tick: number;
  action: string;
  detail?: string;
  tile?: number;
  task?: Task;
  ms?: number;
  error?: string;
  stack?: string[];
};
export interface Report {
  version: string;
  commit: string;
  browser: string;
  window: number[];
  map?: string;
  level?: string;
  tick: number;
  month?: number;
  events: Entry[];
  fault?: Entry;
  /** A gzip file in base64. Only the replay is packed, so a report also reads in a text editor. */
  replay?: string;
  omitted?: 'size' | 'unavailable';
}

export function browserOf(agent: string) {
  const found = /(?:Edg|Firefox|FxiOS|CriOS|Chrome|Version)\/(\d+)/g;
  const browsers = [...agent.matchAll(found)].map(([name]) => name.replace('Version/', 'Safari/'));
  return browsers.find((one) => one.startsWith('Edg/')) ?? browsers[0] ?? 'other';
}

const errors = new Set([
  'TypeError',
  'SyntaxError',
  'ReferenceError',
  'RangeError',
  'SecurityError',
  'QuotaExceededError',
  'InvalidStateError',
  'DataCloneError',
  'AbortError',
  'NetworkError',
  'DOMException',
]);

/** Paths, URLs, thrown messages and even function names can contain words from outside the game.
 * Keep the line and column of each frame in the single built script, in order. */
export function failure(task: Task, problem: unknown, tick: number): Entry {
  const e = problem instanceof Error ? problem : new Error();
  const trace = typeof e.stack === 'string' ? e.stack : new Error().stack;
  const stack = (trace ?? '')
    .split('\n')
    .flatMap((line) => {
      const location = /:(\d{1,9}:\d{1,9})\)?\s*$/.exec(line)?.[1];
      return location ? [location] : [];
    })
    .slice(0, 16);
  return { tick, action: 'error', task, error: errors.has(e.name) ? e.name : 'Error', stack };
}

export function isId(value: string, known = words) {
  return (
    value.length <= 96 &&
    /^[\w:/.-]*$/.test(value) &&
    value.split(/[-.:/]/).every((part) => !part || /^\d+$/.test(part) || known.has(part))
  );
}

/** The local recovery copy stays intact. A report has no notice prose, save stamps, file names
 * or typed names, including the old district names in theatre records and the annals. */
export function forReport(recording: Recording, known = words): Recording {
  const districts = new Map<string, string>();
  function clean(key: string, value: unknown): unknown {
    if (typeof value === 'string') {
      if (key === 'name' || key === 'district') {
        if (!value) return '';
        if (!districts.has(value)) districts.set(value, `District ${districts.size + 1}`);
        return districts.get(value);
      }
      if (key === 'town' || key === 'family') return cleanName(value);
      return key !== 'text' && isId(value, known) ? value : '';
    }
    if (Array.isArray(value)) return value.map((one) => clean('', one));
    if (value && typeof value === 'object')
      return Object.fromEntries(
        Object.entries(value)
          .filter(([field]) => !(key === 'freePlay' && field === 'names') && isId(field, known))
          .map(([field, one]) => [field, clean(field, one)]),
      );
    return value;
  }
  const { version, state, bathGrant } = JSON.parse(recording.save);
  const save = {
    version: Number(version),
    town: '',
    revision: 0,
    waiting: [],
    ...(bathGrant === true && { bathGrant }),
    state: clean('state', state),
  };
  const names = (held?: number[]) => held?.filter(Number.isSafeInteger);
  const acts = recording.acts.map(({ tick, changes, held }) => ({
    tick: Number(tick),
    held: names(held),
    changes: changes
      .filter(([path]) => !(path[0] === 'freePlay' && path[1] === 'names'))
      .filter(([path]) => path.every((field) => typeof field === 'string' && isId(field, known)))
      .map(([path, value]) =>
        value === undefined ? [path] : [path, clean(path.at(-1)!, value)],
      ) as typeof changes,
  }));
  return { save: JSON.stringify(save), held: names(recording.held), acts, tick: Number(recording.tick) };
}

export async function pack(recording: Recording, known = words) {
  const clean = JSON.stringify(forReport(recording, known));
  const stream = new Blob([clean]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}

/** Keep the incident and the trail even if an exceptionally large town cannot travel with them. */
export function bounded(report: Report, storage = false) {
  const limit = storage ? MAX_CHARS : MAX_FILE;
  const fits = (s: string) => s.length <= limit && new TextEncoder().encode(s).length <= MAX_FILE;
  const copy = { ...report };
  let text = JSON.stringify(copy);
  if (fits(text)) return text;
  if (copy.replay) {
    delete copy.replay;
    copy.omitted = 'size';
    text = JSON.stringify(copy);
  }
  while (!fits(text) && copy.events.length) {
    copy.events = copy.events.slice(1);
    text = JSON.stringify(copy);
  }
  if (!fits(text)) throw Error('Oversized report header');
  return text;
}

// A browser slot can have been edited or damaged since the game closed. Rebuild the public
// fields and filter the town again before giving any of it to the player as a download.
export async function previousFile(text: string, known = words) {
  const saved: Report = JSON.parse(text);
  if (!saved.fault || !Array.isArray(saved.events) || saved.version !== '1.0') return;
  const id = (value?: string) => (typeof value === 'string' && isId(value, known) ? value : undefined);
  const number = (n?: number) => (typeof n === 'number' && Number.isSafeInteger(n) ? n : undefined);
  const entry = (e: Entry): Entry => ({
    tick: number(e.tick) ?? 0,
    action: id(e.action) ?? 'action',
    detail: id(e.detail),
    tile: number(e.tile),
    task: id(e.task) as Task | undefined,
    error: e.error && (errors.has(e.error) ? e.error : 'Error'),
    stack: e.stack?.filter((line) => typeof line === 'string' && /^\d{1,9}:\d{1,9}$/.test(line)).slice(0, 16),
    ms: number(e.ms),
  });
  const result: Report = {
    version: '1.0',
    commit:
      typeof saved.commit === 'string' && /^[a-f0-9]{12}$/.test(saved.commit) ? saved.commit : 'unknown',
    browser: browserOf(String(saved.browser).replace('Safari/', 'Version/')),
    window: saved.window.filter(Number.isSafeInteger).slice(0, 2),
    map: id(saved.map),
    level: id(saved.level),
    month: number(saved.month),
    tick: number(saved.tick) ?? 0,
    events: saved.events.slice(-200).map(entry),
    fault: entry(saved.fault),
  };
  if (saved.replay) {
    try {
      const bytes = Uint8Array.from(atob(saved.replay), (c) => c.charCodeAt(0));
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const json = await new Response(stream).text();
      result.replay = await pack(JSON.parse(json), known);
    } catch {
      result.omitted = 'unavailable';
    }
  } else result.omitted = saved.omitted === 'size' ? 'size' : 'unavailable';
  return bounded(result);
}
