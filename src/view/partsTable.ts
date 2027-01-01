// The table that says how a great work grows in the picture, as the artist writes it: docs/plan/32-monuments.md, "The file that the art
// writes". Here are its shape and its check. What the game does with it is in greatParts.ts.

import type { Track } from './raceRun';

export type SideName = 'f' | 'r' | 'b' | 'l';
/** Where a man stands, in tiles from the middle of the work, how high, and which way he looks. */
export type Man = [x: number, y: number, up: number, looks: number];
export interface PartState {
  /** The number of its patch. Without one only things beside the work change. */
  patch?: number;
  /** The patch is another one for each answer to the question of the work: the name of its picture ends with that answer. The first
   * answer has the plain name. */
  byAnswer?: true;
  comes?: string[];
  goes?: string[];
}
/** One piece of the kit that all works share: its picture, its place in tiles from the middle of the work, and how high. */
export type KitPiece = [picture: string, x: number, y: number, up: number];
export interface GreatPart {
  id: string;
  stage: number;
  who: string;
  load: string;
  at: [x: number, y: number, up: number];
  days: number;
  men: Man[];
  states: PartState[];
  piece?: string;
}
export interface PartsTable {
  name: string;
  size: [number, number];
  /** 2 for a work that looks the same after half a turn. */
  sides: number;
  parts: GreatPart[];
  /** Poles, boards, cords, heaps and the crane: things that come and go, so they are never a part of a patch. */
  beside: Record<string, { side: SideName; below: string; kit: KitPiece[] }>;
  /** What lies there when nobody works. Straw lies on the walls that are open: "since" so many states and before "until". */
  rest: { over: { since: number; until: number; kit: KitPiece[] }[]; beside: KitPiece[] };
  /** A patch that is laid from pictures used more than once, for each turn of the map: each with its place in pixels from the point on
   * the ground. A turn that is not named has its own plain patch. */
  pieces?: Record<number, Partial<Record<number, [picture: string, x: number, y: number][]>>>;
  /** Patches that first make pixels empty, and from which sides: clay is broken out of the mould, and the sky is behind it. An answer
   * may have no such picture. */
  clears?: Record<number, number[]>;
  /** Another answer of the player: its name, and the state that brings it. Two pictures say which pixels of the finished work go for it,
   * and which come. The first answer of each question is the plain picture. */
  others?: Record<string, number>;
  /** Where something burns, in tiles from the middle: from this state on, and before that one. */
  points?: {
    kind: 'smoke' | 'glow' | 'fire';
    x: number;
    y: number;
    up: number;
    since: number;
    until?: number;
  }[];
  /** The circus: where its teams drive, see raceRun.ts, and which of its pixels lie on layers of their own. */
  race?: Track;
  layers?: string[];
  /** The shade on the ground is a picture of its own. Each one holds from this state on. */
  shades?: number[];
  /** What stays to the end is not in the patches. It comes from the picture of the finished work, and a map says for each of its
   * pixels from which state on it is there: 1 is the first state. A patch holds only what is covered later. */
  finished?: true;
}

const SIDE_KEYS = ['f', 'r', 'b', 'l'];
const isNumbers = (list: unknown, count: number) =>
  Array.isArray(list) && list.length === count && list.every(Number.isFinite);
/** The map of the finished work has one byte for each pixel, and 0 means nothing. */
const MOST_STATES = 255;
/** What is wrong with a table, in words for whoever drew it. Empty if the game can use it. */
export function tableProblems(table: PartsTable): string[] {
  const wrong: string[] = [];
  const must = (isRight: boolean, what: string) => {
    if (!isRight) wrong.push(what);
  };
  if (!table || typeof table !== 'object' || !Array.isArray(table.parts)) return ['it has no parts'];
  must(
    /^[a-z]+(_[a-z]+)*$/.test(table.name ?? ''),
    `the name "${table.name}" is not in small letters with _`,
  );
  must(isNumbers(table.size, 2), 'size needs two numbers');
  must([1, 2, 4].includes(table.sides), 'sides is 1, 2 or 4');
  if (!table.beside || !table.rest?.over || !table.rest.beside)
    return [...wrong, 'beside or rest is missing'];
  const names = new Set<string>();
  const there = new Set<string>();
  const patches = new Set<number>();
  let stage = 1;
  let states = 0;
  for (const part of table.parts) {
    const at = `part "${part.id}"`;
    must(!names.has(part.id), `${at} is there twice`);
    names.add(part.id);
    must(
      part.stage === stage || part.stage === stage + 1,
      `${at} jumps from stage ${stage} to ${part.stage}`,
    );
    stage = part.stage;
    must(part.days > 0, `${at} needs days`);
    must(isNumbers(part.at, 3), `${at} needs a place of three numbers`);
    must(
      Array.isArray(part.men) && part.men.every((man) => isNumbers(man, 4)),
      `${at} has a man without four numbers`,
    );
    must(Array.isArray(part.states) && part.states.length > 0, `${at} has no state`);
    for (const state of part.states ?? []) {
      states++;
      if (state.patch !== undefined) {
        must(!patches.has(state.patch), `${at} lays patch ${state.patch} again`);
        patches.add(state.patch);
      }
      for (const key of state.goes ?? [])
        must(there.delete(key), `${at} takes away "${key}", which is not there`);
      for (const key of state.comes ?? []) {
        must(!!table.beside[key], `${at} brings "${key}", which is not in beside`);
        must(!there.has(key), `${at} brings "${key}" twice`);
        there.add(key);
      }
    }
  }
  must(!there.size, `these are still beside the finished work: ${[...there].join(', ')}`);
  must(!table.finished || states <= MOST_STATES, `${states} states are more than ${MOST_STATES}`);
  const isKit = (kit: unknown) =>
    Array.isArray(kit) && kit.every((one) => /^gwp_/.test(one?.[0]) && isNumbers(one.slice(1), 3));
  for (const [key, { side, below, kit }] of Object.entries(table.beside)) {
    must(isKit(kit), `"${key}" has a piece without a place`);
    must(SIDE_KEYS.includes(side), `"${key}" has no side`);
    must(names.has(below), `"${key}" lies on "${below}", which is no part`);
  }
  must(isKit(table.rest.beside), 'what lies beside a resting work has a piece without a place');
  for (const { since, until, kit } of table.rest.over)
    must(since < until && isKit(kit), `what lies over the work from state ${since} to ${until} is wrong`);
  return wrong;
}
/** Every picture that a table names, from one side. "answers" are those of the question of the work. */
export function picturesIn(table: PartsTable, turn: number, answers: readonly string[] = []): string[] {
  const names = new Set<string>();
  const others = ['', ...answers.slice(1).map((one) => `-${one}`)];
  for (const { states } of table.parts)
    for (const { patch, byAnswer } of states) {
      if (patch === undefined) continue;
      const pieces = table.pieces?.[patch]?.[turn];
      if (pieces) for (const [picture] of pieces) names.add(`${picture}_0_${turn}`);
      else for (const own of byAnswer ? others : ['']) names.add(`gw_${table.name}_${patch}${own}_0_${turn}`);
    }
  const kits = [
    ...Object.values(table.beside).map(({ kit }) => kit),
    ...table.rest.over.map(({ kit }) => kit),
    table.rest.beside,
  ];
  for (const [picture] of kits.flat()) names.add(`${picture}_0_${turn}`);
  for (const own of Object.keys(table.others ?? {}))
    for (const what of ['gwx', 'gwa']) names.add(`${what}_${table.name}_${own}_0_${turn}`);
  for (const own of others) {
    for (const state of table.shades ?? []) names.add(`gws_${table.name}_${state}${own}_0_${turn}`);
    if (table.finished)
      for (const what of ['gwf', 'gwm']) names.add(`${what}_${table.name}${own}_0_0_${turn}`);
  }
  return [...names];
}
