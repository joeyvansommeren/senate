// Small helpers for sentences.
// Count only complete months on hand, before any crop or purchase arrives.
export const storedMonths = (food: number) => Math.floor(food);
/** 1234 -> 1,234 */
/** There is no year 0. Inside, the years are one row of numbers, and the one after -1 has the number 0: so it is the year 1 of our era. */
export const yearName = (year: number) => (year < 0 ? `${-year} BCE` : `${year + 1} CE`);
export const number = (n: number) => Math.floor(n).toLocaleString('en');
export const plural = (n: number, one: string, more: string) => (n === 1 ? one : more);
const SPELLED = [
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
];
/** A small number inside a sentence. */
export const spelled = (n: number) => SPELLED[n - 1] ?? number(n);
const TEENS = ['thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** How old somebody is: 21 -> twenty-one */
export function ageName(n: number): string {
  if (n < 13) return spelled(n);
  if (n < 20) return TEENS[n - 13];
  const ten = TENS[Math.floor(n / 10) - 2];
  return ten ? `${ten}${n % 10 ? `-${spelled(n % 10)}` : ''}` : number(n);
}
/** 12 -> a year, 24 -> two years */
export const yearsOf = (months: number) =>
  months === 12 ? 'a year' : months % 12 ? `${spelled(months)} months` : `${spelled(months / 12)} years`;
/** 1/4 -> a quarter */
export const share = (part: number) => {
  const words: Record<number, string> = { 2: 'half', 3: 'a third', 4: 'a quarter', 5: 'a fifth' };
  return words[1 / part] ?? `${Math.round(part * 100)}%`;
};
