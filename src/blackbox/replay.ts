// Some orders go straight to the rules, others through Town. Keep their changes, including Undo of a
// building placed last month. No mouse coordinates, keyboard input or dependence on the panel layout.

import { mapOf } from '../data/maps';
import { BEAT, FIGHT } from '../data/war/rules';
import { MONTH } from '../data/year';
import { newBathGrant } from '../sim/bathStone';
import { SAVE_VERSION, saveTown } from '../sim/save';
import { Town } from '../sim/town';
import type { State } from '../sim/types';

type Change = [path: string[], value?: unknown];
// Only these two facts from Undo can change a future tick. An empty list means the player
// could undo, but no family name was held. Never serialize closures from the actual Undo list.
const heldBy = (town: Town) => (town.canUndo ? town.familiesInUndo() : undefined);

export interface Act {
  held?: number[];
  tick: number;
  changes: Change[];
}
export interface Recording {
  held?: number[];
  save: string;
  acts: Act[];
  /** Last completed tick. A failed step began here, even if it already changed the clock. */
  tick: number;
}

/** Ticks that this town lived. In a fight the calendar stands still, and the steps of the fight count on. */
export const clockOf = ({ tick, freePlay }: State) => tick + (freePlay?.war?.steps ?? 0);
/** The longest fight, in ticks. It can come on top of a whole month. */
const FIGHT_TICKS = BEAT * (FIGHT.mostBeats + FIGHT.after + 1);

type Fields = Record<string, unknown>;
function changes(before: Fields, after: Fields, path: string[], out: Change[]) {
  for (const key of Object.keys(before))
    if (!Object.hasOwn(after, key) && !Array.isArray(after)) out.push([[...path, key]]);
  for (const key of Object.keys(after)) {
    const a = before[key];
    const b = after[key];
    if (a === b) continue;
    const here = [...path, key];
    if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b))
      changes(a as Fields, b as Fields, here, out);
    else out.push([here, b]);
  }
  if (Array.isArray(after) && after.length < (before.length as number))
    out.push([[...path, 'length'], after.length]);
}

export class Journal {
  private save: string;
  private held?: number[];
  readonly level: string;
  readonly map: string;
  private acts: Act[] = [];
  private busy = false;
  /** See clockOf(). */
  tick: number;
  private month: number;

  constructor(
    public town: Town,
    private readonly placed?: (kind: string, tile: number) => void,
  ) {
    this.level = town.state.freePlay?.level ?? 'roman';
    this.map = town.map.key;
    this.held = heldBy(town);
    this.save = saveTown(town);
    this.tick = clockOf(town.state);
    this.month = this.monthNow();
  }
  private monthNow = () => Math.floor(this.town.state.tick / MONTH);

  // Nothing is copied in an ordinary tick.
  stepped() {
    const month = this.monthNow();
    if (month !== this.month) {
      this.month = month;
      this.save = saveTown(this.town);
      this.held = heldBy(this.town);
      this.acts = [];
    }
    this.tick = clockOf(this.town.state);
  }

  record<T>(run: () => T): T {
    if (this.busy) return run();
    const before = JSON.stringify(this.town.state);
    const reserved = heldBy(this.town);
    this.busy = true;
    try {
      const result = run();
      const after = JSON.stringify(this.town.state);
      const held = heldBy(this.town);
      if (before !== after || JSON.stringify(reserved) !== JSON.stringify(held)) {
        const edits: Change[] = [];
        const old: State = JSON.parse(before);
        changes(old as unknown as Fields, JSON.parse(after), [], edits);
        if (this.placed && this.town.state.next > old.next) {
          const { blds, freePlay } = this.town.state;
          for (const b of blds) if (b.id >= old.next) this.placed(b.kind, b.y * this.town.map.size + b.x);
          for (const p of freePlay?.pieces ?? []) if (p.id >= old.next) this.placed(p.kind, p.tile);
          for (const c of freePlay?.crossings ?? []) if (c.id >= old.next) this.placed(c.kind, c.from);
        }
        // Streets, fields and water channels have no building number.
        if (this.placed) {
          for (const [path, value] of edits) {
            if (path[0] === 'roads' && value) this.placed('street', Number(path[1]));
          }
          const now = this.town.state.freePlay;
          const before = old.freePlay;
          if (edits.some(([path]) => path[1] === 'fields'))
            for (const [tile, field] of Object.entries(now?.fields ?? {}))
              if (field.crop !== before?.fields?.[Number(tile)]?.crop) this.placed(field.crop, Number(tile));
          if (edits.some(([path]) => path[1] === 'groves'))
            for (const [tile, grove] of Object.entries(now?.groves ?? {}))
              if (grove.plant !== before?.groves?.[Number(tile)]?.plant)
                this.placed(grove.plant, Number(tile));
          if (now?.irrigation) {
            const water = before?.irrigation;
            for (const ditch of now.irrigation.ditches.slice(water?.ditches.length ?? 0))
              for (const tile of ditch.tiles) this.placed('ditch', tile);
            for (const tile of now.irrigation.troughs.slice(water?.troughs.length ?? 0))
              this.placed('fieldTrough', tile);
          }
        }
        this.acts.push({ tick: this.tick, changes: edits, held });
        // "To the end" plays the rest of a fight, and its steps count.
        this.tick = clockOf(this.town.state);
      }
      return result;
    } finally {
      this.busy = false;
    }
  }

  resume(town: Town) {
    this.town = town;
    // The real Undo list disappeared on reopening. Preserve the month before this point too.
    this.acts.push({ tick: this.tick, changes: [] });
  }

  snapshot(): Recording {
    return { save: this.save, held: this.held, acts: this.acts.slice(), tick: this.tick };
  }
}

// A report is data. Never follow inherited properties or dispatch a method named by the file.
function apply(state: State, [path, value]: Change) {
  let at = state as unknown as Fields;
  for (const [i, key] of path.entries()) {
    if (typeof key !== 'string' || ['__proto__', 'constructor', 'prototype'].includes(key))
      throw Error('Bad field in report');
    if (Array.isArray(at) && (key === 'length' ? Number(value) > 1000000 : !(Number(key) < 1000000)))
      throw Error('Bad index in report');
    if (i < path.length - 1) {
      if (!Object.hasOwn(at, key)) throw Error('Missing field in report');
      at = at[key] as Fields;
    } else if (value === undefined) delete at[key];
    else at[key] = structuredClone(value);
  }
}

class ReplayTown extends Town {
  held?: number[];
  override get canUndo() {
    return this.held !== undefined || super.canUndo;
  }
  override familiesInUndo() {
    return this.held ?? super.familiesInUndo();
  }
  override clearUndo() {
    this.held = undefined;
    super.clearUndo();
  }
}

/** Do not use loadTown here. It tries fifty future ticks, possibly including the one that failed. */
export function replay({ save, acts, tick, held }: Recording, reopen = false): Town {
  const { state, version, bathGrant } = JSON.parse(save);
  const map = mapOf(state?.map);
  if (version !== SAVE_VERSION || map.key !== state.map || !Number.isSafeInteger(state.tick))
    throw Error('Unknown town in report');
  if (
    !Number.isSafeInteger(tick) ||
    tick < clockOf(state) ||
    tick - clockOf(state) > MONTH + (state.freePlay?.war ? FIGHT_TICKS : 0)
  )
    throw Error('Bad tick in report');
  const open = (from: State, holds?: number[]) => {
    const town = new ReplayTown(map, from);
    town.held = holds;
    // This stands beside the town in its save, and not in it.
    if (bathGrant === true) newBathGrant(town);
    return town;
  };
  let town = open(state, held);
  const advance = (to: number) => {
    if (!Number.isSafeInteger(to) || to < clockOf(town.state) || to > tick) throw Error('Bad action time');
    while (clockOf(town.state) < to) {
      const before = clockOf(town.state);
      town.step();
      if (clockOf(town.state) !== before + 1) throw Error('Clock stopped before the reported tick');
      town.news.length = 0;
    }
  };
  for (const act of acts) {
    advance(act.tick);
    const calendar = town.state.tick;
    for (const change of act.changes) apply(town.state, change);
    if (town.state.tick !== calendar) throw Error('An action changed the clock');
    town = open(town.state, act.held);
  }
  advance(tick);
  // A reopened town has no Undo history, just like one read from a save.
  if (reopen) town.held = undefined;
  return town;
}
