// Loans. The town borrows from a lender and pays him on the first of each month, or it lends an idle chest to a partner. All in whole
// coins, and each of them has its line in the book.
import { LENDS, LOANS } from '../data/lenders';
import { LOAN_NOTICES } from '../data/text/money';
import { partnersOf } from '../data/trade';
import { today } from './calendar';
import { coinTotal, note } from './coins';
import { eventOf } from './events';
import { countPeople } from './homes';
import { chestOf, monthlyTax } from './money';
import { rankOf } from './rank';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { FreePlay, Partner } from './types';

type Loans = NonNullable<FreePlay['loans']>;
type Owed = NonNullable<Loans['owe']>;
/** Only a town that began with lenders has them. */
export const loansOf = (t: Town): Loans | undefined =>
  t.rules.lenders ? t.state.freePlay?.loans : undefined;

// ---------- to borrow ----------
/** The same coins each month. What is left over goes with the last payment. */
const partOf = (coins: number) => Math.floor((coins * LOANS.rate) / (1 - (1 + LOANS.rate) ** -LOANS.parts));
/** One month of a loan that is paid in time: the interest, and all that is paid. */
function payment({ left, part, months }: Owed) {
  const interest = Math.round(left * LOANS.rate);
  return { interest, coins: months <= 1 ? left + interest : Math.min(part, left + interest) };
}
/** What a loan of so many coins costs, before somebody takes it. */
export function loanPlan(coins: number) {
  const owe: Owed = { left: coins, part: partOf(coins), months: LOANS.parts, missed: 0 };
  let all = 0;
  while (owe.left > 0) {
    const { interest, coins: paid } = payment(owe);
    all += paid;
    owe.left += interest - paid;
    owe.months--;
  }
  return { part: owe.part, all };
}
/** The most that a lender gives this town now, in his steps. */
export const mostToBorrow = (t: Town) =>
  Math.min(LOANS.most, Math.floor((coinTotal(t, 'taxes') * LOANS.ofTaxes) / LOANS.step) * LOANS.step);
/** He is there, and nothing is open. */
export function canBorrow(t: Town): boolean {
  const loans = loansOf(t);
  return (
    !!loans &&
    !loans.owe &&
    t.month() >= (loans.again ?? 0) &&
    countPeople(t) >= LOANS.people &&
    mostToBorrow(t) >= LOANS.step
  );
}
export function borrow(t: Town, coins: number): boolean {
  if (!canBorrow(t) || coins % LOANS.step || coins <= 0 || coins > mostToBorrow(t)) return false;
  const loans = loansOf(t)!;
  const month = t.month();
  const owe: Owed = { left: coins, part: partOf(coins), months: LOANS.parts, missed: 0 };
  loans.owe = owe;
  t.state.money += coins;
  note(t, 'debt', coins);
  t.revision++;
  t.remember(
    () => {
      delete loans.owe;
      t.state.money -= coins;
      note(t, 'debt', -coins);
      t.revision++;
      return true;
    },
    () => t.month() !== month || loans.owe !== owe,
  );
  return true;
}
/** All at once, on any day. False if the chest does not hold it. */
export function payAll(t: Town): boolean {
  const loans = loansOf(t);
  if (!loans?.owe || t.state.money < loans.owe.left) return false;
  t.state.money -= loans.owe.left;
  note(t, 'debt', -loans.owe.left);
  // Undo cannot bring a lender back.
  delete loans.owe;
  t.revision++;
  return true;
}

// ---------- to lend ----------
/** Coins that the town can give away and still pay its people. */
export const mayLend = (t: Town, coins: number) => t.state.money >= chestOf(t) + coins;
export const canLend = (t: Town) => {
  const loans = loansOf(t);
  return !!loans && !loans.lent && rankOf(t) >= LENDS.rank;
};
export const yearlyInterest = (coins: number) => Math.round(coins * LENDS.rate);
export function lend(t: Town, partner: Partner, coins: number): boolean {
  if (
    !canLend(t) ||
    !LENDS.sums.includes(coins) ||
    !mayLend(t, coins) ||
    !partnersOf(t.map).includes(partner)
  )
    return false;
  const loans = loansOf(t)!;
  const month = t.month();
  const lent = { partner, coins, due: month + LENDS.months };
  loans.lent = lent;
  t.state.money -= coins;
  note(t, 'debt', -coins);
  t.revision++;
  t.remember(
    () => {
      delete loans.lent;
      t.state.money += coins;
      note(t, 'debt', coins);
      t.revision++;
      return true;
    },
    () => t.month() !== month || loans.lent !== lent,
  );
  return true;
}
/** He works with our coins, so he needs more of our goods. */
export const needsMore = (t: Town, partner: Partner) =>
  loansOf(t)?.lent?.partner === partner ? LENDS.needs : 1;

// ---------- the first of the month ----------
export function stepLoans(t: Town) {
  const loans = loansOf(t);
  if (!loans) return;
  if (loans.owe) payPart(t, loans);
  if (loans.lent) getPaid(t, loans);
}
function payPart(t: Town, loans: Loans) {
  const owe = loans.owe!;
  const { interest, coins } = payment(owe);
  const taxes = t.state.blds.reduce((sum, b) => sum + monthlyTax(t, b), 0);
  // Who holds our taxes takes his quarter at the source, whatever lies in the chest.
  const paid = owe.holds ? Math.min(owe.left + interest, Math.round(taxes * LOANS.takes)) : coins;
  const tells = (key: string, text: string) =>
    addNotice(t, t.state.freePlay!, 'important', `loan-${key}-${t.month()}`, text);
  if (!owe.holds && t.state.money - paid < t.creditLimit) {
    owe.left += interest;
    owe.missed++;
    if (owe.missed < LOANS.fails) return tells('missed', LOAN_NOTICES.missed);
    owe.holds = true;
    loans.again = t.month() + LOANS.again;
    return tells('holds', LOAN_NOTICES.holds);
  }
  owe.left += interest - paid;
  owe.months = Math.max(1, owe.months - 1);
  t.state.money -= paid;
  note(t, 'interest', -Math.min(interest, paid));
  note(t, 'debt', -(paid - Math.min(interest, paid)));
  if (owe.left > 0) return;
  delete loans.owe;
  tells('paid', LOAN_NOTICES.paid);
}
function getPaid(t: Town, loans: Loans) {
  const lent = loans.lent!;
  const interest = yearlyInterest(lent.coins);
  if (today(t).month === 1) {
    t.state.money += interest;
    note(t, 'interest', interest);
  }
  if (t.month() < lent.due) return;
  const tells = (key: string, text: string) =>
    addNotice(t, t.state.freePlay!, 'news', `loan-${key}-${t.month()}`, text);
  const rain = eventOf(t, 'wetHarvest');
  const hadRain =
    rain && (rain.state === 'said' || rain.state === 'over') && t.month() - rain.at <= LENDS.late;
  if (hadRain && rain.partner === lent.partner && !lent.late) {
    lent.late = true;
    lent.due += LENDS.late;
    return tells('late', LOAN_NOTICES.late(lent.partner));
  }
  t.state.money += lent.coins;
  note(t, 'debt', lent.coins);
  delete loans.lent;
  tells('back', LOAN_NOTICES.back(lent.partner, lent.coins));
}

// ---------- for the look ahead ----------
/** Coins that come and go for loans on the first of each of the next months, if every part is paid. */
export function loansAhead(t: Town, count: number): number[] {
  const loans = loansOf(t);
  const list = new Array<number>(count).fill(0);
  if (loans?.owe) {
    const owe = { ...loans.owe };
    const taken = owe.holds
      ? Math.round(t.state.blds.reduce((sum, b) => sum + monthlyTax(t, b), 0) * LOANS.takes)
      : undefined;
    for (let i = 0; i < count && owe.left > 0; i++) {
      const { interest, coins } = payment(owe);
      const paid = taken === undefined ? coins : Math.min(taken, owe.left + interest);
      list[i] -= paid;
      owe.left += interest - paid;
      owe.months--;
    }
  }
  if (loans?.lent) {
    const { coins, due } = loans.lent;
    const { month } = today(t);
    for (let i = 0; i < count; i++) {
      const at = t.month() + i + 1;
      if (at > due) break;
      if (((month + i) % 12) + 1 === 1) list[i] += yearlyInterest(coins);
      if (at === due) list[i] += coins;
    }
  }
  return list;
}
