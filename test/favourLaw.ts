// What must always be true of the favours, in the form of the laws of the town.
import { favourAnswerUntil } from '../src/data/favours';
import { MONTH } from '../src/data/year';
import { isNewsAsked } from '../src/sim/events';
import type { FreePlay } from '../src/sim/types';
import type { Law } from './law';

interface Kept {
  past: number;
  asked?: number;
}
const look = ({ favours }: FreePlay): Kept => ({
  past: favours!.past.length,
  asked: favours!.now?.asked,
});
/** One question at a time, and each favour that was asked ends once. */
export const FAVOUR_BOOK: Law<Kept> = {
  name: 'favours',
  when: 'tick',
  isFor: (t) => !!t.state.freePlay?.favours,
  begin: (t) => look(t.state.freePlay!),
  *wrong(t, kept) {
    const { favours, order, council } = t.state.freePlay!;
    const { now, past } = favours!;
    const fresh = look(t.state.freePlay!);
    if (now?.state === 'asked') {
      if (order?.state === 'asked') yield 'a partner and a neighbour ask at the same time';
      if (council?.state === 'asked') yield 'the council and a neighbour ask at the same time';
      if (isNewsAsked(t)) yield 'a letter and a neighbour ask at the same time';
      if (t.month() > favourAnswerUntil(now)) yield `${now.id} waits too long for an answer`;
    }
    if (now && t.state.tick > now.due * MONTH + 20) yield `${now.id} goes on after its last day`;
    const ended = past.length - kept.past;
    const isOver = kept.asked !== undefined && kept.asked !== now?.asked;
    if (ended !== Number(isOver)) yield `${ended} favours ended, and ${Number(isOver)} is gone`;
    Object.assign(kept, fresh);
  },
};
