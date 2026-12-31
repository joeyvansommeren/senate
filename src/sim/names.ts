// The names that the player gives: his family, and his town. They are only words, so no rule may ask for them.
import type { Names } from './types';

export const LONGEST_NAME = 18;
/** Who leads the story and each free town, if the player says nothing else. */
export const FAMILY = 'Vibius';
/** Letters of any script with their accents, and between them spaces, apostrophes and hyphens. Nothing that a page could take
 * for a part of itself. */
const NAME = /^\p{L}[\p{L}\p{M}]*(?:[ '’-][\p{L}\p{M}]+)*$/u;
const isName = (name: unknown): name is string =>
  typeof name === 'string' && [...name].length <= LONGEST_NAME && NAME.test(name);

/** What the player typed, as a name. Empty if nothing is left of it. */
export function cleanName(typed: string): string {
  const words = typed
    .normalize('NFC')
    .replace(/[^\p{L}\p{M} '’-]/gu, ' ')
    .replace(/([ '’-])[ '’-]+/gu, '$1');
  const short = [...words.replace(/^[^\p{L}]+/u, '')].slice(0, LONGEST_NAME).join('');
  return short.replace(/[ '’-]+$/u, '');
}
/** Names for a new town. Undefined if the player gave none, so such a town is saved as it always was. */
export function namesFrom(family: string, town: string): Names | undefined {
  const names: Names = {};
  const [one, other] = [cleanName(family), cleanName(town)];
  if (one && one !== FAMILY) names.family = one;
  if (other) names.town = other;
  return Object.keys(names).length ? names : undefined;
}
/** For a save: only the two names, and nothing else in their place. */
export const areNames = (names: unknown): names is Names =>
  !!names &&
  typeof names === 'object' &&
  !Array.isArray(names) &&
  Object.entries(names).length > 0 &&
  Object.entries(names).every(([key, name]) => (key === 'family' || key === 'town') && isName(name));
