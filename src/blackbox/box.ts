import { MONTH } from '../data/year';
import type { Town } from '../sim/town';
import { pictureFrom } from '../ui/pictureWorker';
import { clockOf, Journal, type Recording, replay } from './replay';
import {
  bounded,
  browserOf,
  dictionary,
  type Entry,
  failure,
  pack,
  previousFile,
  REPORT_KEY,
  type Report,
  type Task,
  words,
} from './report';

declare const REPORT_WORKER: string;
declare const BUILD_COMMIT: string;
const CAPACITY = 200;
interface Incident {
  report: Report;
  recording?: Recording;
  stopped?: boolean;
}

export class BlackBox {
  private journal?: Journal;
  private events: Entry[] = [];
  private incident?: Incident;
  private broken = new WeakSet<Town>();
  private recovered = new WeakSet<Town>();
  private rolledBack = new WeakMap<Town, number>();
  private times = new Map<string, number[]>();
  private timer?: ReturnType<typeof setTimeout>;
  private generation = 0;
  private localOnly = false;
  private packed?: { recording: Recording; result: Promise<string> };
  private full = false;
  private playing = false;
  stopped = false;
  /** Installed once by the page. A stopped clock must never try the same frame on its own. */
  onStop?: (town: Town, show: boolean, task: Task) => void;

  constructor(private readonly known = words) {}

  open(town: Town, playing = true) {
    this.journal = new Journal(town, (kind, tile) => this.note('place', kind, tile));
    this.playing = playing;
    this.stopped = false;
    if (playing) this.incident = undefined;
    this.note('open', town.map.key);
  }

  private get tick() {
    return this.journal?.tick ?? 0;
  }

  private add(entry: Entry) {
    if (this.events.length === CAPACITY) this.events.shift();
    this.events.push(entry);
    if (!this.playing || this.timer || this.full || typeof window === 'undefined') return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void this.flush();
    }, 1000);
  }

  note(action: string, detail?: string, tile?: number) {
    this.add({ tick: this.tick, action, detail, tile });
  }

  slow(task: Task, began: number) {
    const ms = performance.now() - began;
    if (ms > 200) this.add({ tick: this.tick, action: 'slow', task, ms: Math.round(ms) });
  }

  problem(task: Task, error: unknown) {
    const entry = failure(task, error, this.tick);
    this.add(entry);
    // Keep the moment of an isolated failure too. A fault that stops the town takes precedence.
    if (!this.stopped && this.playing && !this.incident?.stopped) {
      this.incident = this.capture();
      this.incident.report.fault = entry;
    }
    return entry;
  }

  /** No diagnostic work on an ordinary tick apart from remembering where it finished. */
  stepped() {
    this.journal?.stepped();
  }

  change<T>(run: () => T): T {
    return this.journal && !this.stopped && this.playing ? this.journal.record(run) : run();
  }

  guard(task: Task, run: () => void) {
    if (this.stopped) return false;
    const began = performance.now();
    try {
      run();
      return !this.stopped;
    } catch (error) {
      this.stop(task, error);
      return false;
    } finally {
      this.slow(task, began);
    }
  }

  maySave(town: Town) {
    return !this.broken.has(town) && !(this.stopped && town === this.journal?.town);
  }

  needsTrial(town: Town) {
    return this.recovered.has(town);
  }
  rolledBackTo(town: Town) {
    return this.rolledBack.get(town);
  }
  saved(town: Town) {
    this.recovered.delete(town);
    this.rolledBack.delete(town);
  }

  /** Only the successful part of a month is ever replayed into the open window. */
  stop(task: Task, error: unknown, now = Date.now()) {
    if (this.stopped || !this.journal) return;
    this.stopped = true;
    this.broken.add(this.journal.town);
    const fault = this.problem(task, error);
    const incident = this.capture();
    incident.report.fault = fault;
    incident.stopped = true;
    this.incident = incident;
    const key = task + fault.error;
    const times = (this.times.get(key) ?? []).filter((t) => t > now - 60_000);
    this.times.set(key, [...times.slice(-2), now]);
    void this.flush();
    const recording = this.journal.snapshot();
    let rollback = this.rolledBackTo(this.journal.town);
    let town: Town;
    try {
      town = replay(recording, true);
    } catch (problem) {
      this.problem('load', problem);
      // Even if replay itself fails, use the intact start. Never reuse the throwing town.
      town = replay({ save: recording.save, acts: [], tick: clockOf(JSON.parse(recording.save).state) });
      rollback = rollback ?? town.state.tick;
    }
    if (rollback !== undefined) this.rolledBack.set(town, rollback);
    if (clockOf(town.state) === recording.tick) this.journal.resume(town);
    else this.journal = new Journal(town, (kind, tile) => this.note('place', kind, tile));
    this.recovered.add(town);
    this.onStop?.(town, times.length < 2, task);
  }

  private capture(): Incident {
    const report: Report = {
      version: '1.0',
      commit: typeof BUILD_COMMIT === 'string' ? BUILD_COMMIT : 'unknown',
      browser: browserOf(globalThis.navigator?.userAgent ?? ''),
      window: typeof window === 'undefined' ? [] : [window.innerWidth, window.innerHeight],
      map: this.journal?.map,
      level: this.journal?.level,
      tick: this.tick,
      month: Math.floor((this.journal?.town.state.tick ?? 0) / MONTH),
      events: [],
    };
    return { report, recording: this.journal?.snapshot() };
  }

  private async compress(recording: Recording) {
    if (!this.localOnly && typeof REPORT_WORKER === 'string') {
      try {
        return await pictureFrom<string>(REPORT_WORKER, { recording, dictionary });
      } catch {
        // A browser that refuses workers still gets a file. Never keep starting a failing worker.
        this.localOnly = true;
      }
    }
    return pack(recording, this.known);
  }

  private bundle(recording: Recording) {
    const previous = this.packed?.recording;
    if (
      previous &&
      previous.save === recording.save &&
      previous.tick === recording.tick &&
      previous.held === recording.held &&
      previous.acts.at(-1) === recording.acts.at(-1)
    )
      return this.packed!.result;
    const result = this.compress(recording);
    this.packed = { recording, result };
    return result;
  }

  async report() {
    const { report, recording } = this.incident ?? this.capture();
    const result = { ...report, events: this.events.slice() };
    if (recording) {
      try {
        result.replay = await this.bundle(recording);
      } catch {
        result.omitted = 'unavailable';
      }
    }
    return result;
  }

  async file() {
    // At the title after a restart the stored report still belongs to the last open town.
    if (!this.playing && !this.incident) {
      try {
        const last = localStorage.getItem(REPORT_KEY);
        if (last && last.length < 250000) {
          const file = await previousFile(last, this.known);
          if (file) return file;
        }
      } catch (error) {
        this.problem('storage', error);
      }
    }
    return bounded(await this.report());
  }

  /** A delayed write must not bring a report back after a town needed its place. */
  async flush(store?: Pick<Storage, 'setItem'>) {
    if (this.full || (!this.playing && !this.incident) || (!store && typeof window === 'undefined')) return;
    const mine = ++this.generation;
    try {
      const report = await this.report();
      if (mine === this.generation) (store ?? localStorage).setItem(REPORT_KEY, bounded(report, true));
    } catch (error) {
      this.full = true;
      this.problem('storage', error);
    }
  }

  /** Give this slot up for the rest of the session, even when another window wrote it. */
  yieldSpace() {
    this.full = true;
    this.generation++;
  }

  makeRoom() {
    this.yieldSpace();
    try {
      if (localStorage.getItem(REPORT_KEY) === null) return false;
      localStorage.removeItem(REPORT_KEY);
      return true;
    } catch {
      return false;
    }
  }
}

export const box = new BlackBox();
