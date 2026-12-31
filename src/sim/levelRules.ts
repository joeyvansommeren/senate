// What the level of a free town changes beside its coins, its repairs and its fires: see data/levels.ts.
import { LEVEL_RULES, type LevelRules, NEW_START, STEADY_RULES } from '../data/levels';
import { CREDIT } from '../data/rules';
import { CALM_WORDS } from '../data/text/levels';
import { today } from './calendar';
import { coinTotal, note } from './coins';
import { addNotice } from './story/wall';
import type { Town } from './town';

/** A town from before these rules, an episode and a scenario play as they always did. */
export function levelRules({ state: { freePlay } }: Pick<Town, 'state'>): LevelRules {
  return freePlay?.levelRules ? LEVEL_RULES[freePlay.level ?? 'roman'] : STEADY_RULES;
}
/** No cart comes in this month of the year, 1 to 12. */
export const isWinterRoad = (t: Town, month: number) => levelRules(t).roadShut.includes(month);
export const isWinterBreak = (t: Town) => isWinterRoad(t, today(t).month);

function relief(t: Town, balance: number, kind: 'forgiven' | 'rewards') {
  const coins = balance - t.state.money;
  if (coins <= 0) return;
  t.state.money = balance;
  note(t, kind, coins);
  t.clearUndo();
}

function holdCredit(t: Town) {
  if (t.state.money >= CREDIT) return;
  const book = t.state.freePlay!;
  const key = `undo-credit-${today(t).year}`;
  if (t.canUndo && !book.seen.includes(key)) {
    book.seen.push(key);
    addNotice(t, book, 'important', key, CALM_WORDS.undoCredit);
  }
  relief(t, CREDIT, 'forgiven');
}

/** Read the old year's book before the January page opens. Building and purchases do not count as running costs. */
export function forgiveMonth(t: Town) {
  const { freePlay, money } = t.state;
  if (!freePlay || !levelRules(t).isSafe) return;
  const { month, year } = today(t);
  if (month === 1 && money < 0) {
    // Costs already waived at the credit limit have left no debt to forgive a second time.
    const net =
      coinTotal(t, 'taxes') +
      coinTotal(t, 'sold') +
      coinTotal(t, 'gold') +
      coinTotal(t, 'forgiven') +
      coinTotal(t, 'wages') +
      coinTotal(t, 'upkeep');
    if (net < -1e-6) {
      relief(t, Math.min(0, money - net), 'forgiven');
      addNotice(t, freePlay, 'news', `forgiven-${year}`, CALM_WORDS.forgiven);
    }
  }
  holdCredit(t);
}
/** The clock would stop now. On Calm it goes on, and an empty town without credit gets the coins for a new beginning. True if
 * the town stays open. */
export function staysOpen(t: Town, isEmpty: boolean): boolean {
  const { freePlay, next } = t.state;
  if (!freePlay || !levelRules(t).isSafe) return false;
  const { month, year, part } = today(t);
  // Settle the old year's running costs before deciding whether the town needs a gift.
  if (month === 1 && part === 0) return true;
  if (isEmpty && freePlay.restartGift?.year !== year) {
    holdCredit(t);
    relief(t, CREDIT + NEW_START, 'rewards');
    freePlay.restartGift = { year, next };
    addNotice(t, freePlay, 'news', `restart-gift-${year}`, CALM_WORDS.restart);
  } else holdCredit(t);
  return true;
}
