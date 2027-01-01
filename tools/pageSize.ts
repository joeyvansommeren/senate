// What the two forms of the game may weigh, in decimal bytes. Gameplay goes above file size (the owner, 31 December 2026), so these
// numbers stop an accident and no plan. Whoever needs more changes them here, with the date and the reason.
export interface Budget {
  name: string;
  most: number;
  /** From here on the build says so. */
  warns: number;
}
/** 1 January 2027: one file to keep, with the pictures as text. With the war it is 28 MB, and room is left for more works and lands. */
export const COMPLETE: Budget = { name: 'The complete game', most: 64_000_000, warns: 56_000_000 };
/** 1 January 2027: all that a browser fetches until the title stands there. Each later theme waits until a town needs it, so only
 * the code and the theme "town" grow this number. */
export const FIRST_VISIT: Budget = { name: 'The first visit', most: 8_000_000, warns: 7_000_000 };

export function weigh({ name, most, warns }: Budget, bytes: number): string | undefined {
  const mb = (n: number) => `${(n / 1e6).toFixed(2)} MB`;
  if (bytes >= most) throw Error(`${name} must stay below ${mb(most)}. It is ${mb(bytes)}.`);
  if (bytes >= warns)
    return `${name} is ${mb(bytes)} of at most ${mb(most)}. Look at tools/pageSize.ts before more goes in.`;
}
