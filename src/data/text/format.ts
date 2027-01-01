// Small helpers for sentences.
// Count only complete months on hand, before any crop or purchase arrives.
export const storedMonths = (food: number) => Math.floor(food);
/** 1234 -> 1,234 */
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
/** 12 -> a year, 24 -> two years */
export const yearsOf = (months: number) =>
  months === 12 ? 'a year' : months % 12 ? `${spelled(months)} months` : `${spelled(months / 12)} years`;
/** 1/4 -> a quarter */
export const share = (part: number) => {
  const words: Record<number, string> = { 2: 'half', 3: 'a third', 4: 'a quarter', 5: 'a fifth' };
  return words[1 / part] ?? `${Math.round(part * 100)}%`;
};
