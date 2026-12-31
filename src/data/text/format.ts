// Small helpers for sentences.
// Count only complete months on hand, before any crop or purchase arrives.
export const storedMonths = (food: number) => Math.floor(food);
/** 1234 -> 1,234 */
export const number = (n: number) => Math.floor(n).toLocaleString('en');
export const plural = (n: number, one: string, more: string) => (n === 1 ? one : more);
