// Real towns of each released version since 1.0, built by the players of that version and saved by its own code.
import type { State } from '../src/sim/types';

export interface Packed {
  from: string;
  name: string;
  save: { version: number; state: State };
  /** So it stood in its own version after the months of monthsOf(), without a player. */
  people: number;
  money: number;
}
/** So many months it lives in the test: a story is half a year, a free town a whole one. */
export const monthsOf = ({ freePlay }: State) => (freePlay?.scenario || freePlay?.saga ? 6 : 12);
export const RELEASED = new URL('./fixtures/released-saves.json.gz', import.meta.url).pathname;
export async function packedTowns(): Promise<Packed[]> {
  const bytes = new Uint8Array(await Bun.file(RELEASED).arrayBuffer());
  return JSON.parse(new TextDecoder().decode(Bun.gunzipSync(bytes)));
}
