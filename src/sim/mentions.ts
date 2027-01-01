// Does a part of a save speak of one of these goods, or of a building that the town cannot have? A town that does not know beer has none
// on a shelf, on a cart or in an order.

/** Here lie the words of a player and the sentences of a notice. Somebody may call his town "barley". */
const WORDS_OF_PEOPLE = ['names', 'name', 'text'];

/** Looks at the names of all fields and at what stands in them, except at words that somebody wrote. */
export function mentions(part: unknown, words: readonly string[]): boolean {
  if (typeof part === 'string') return words.includes(part);
  if (!part || typeof part !== 'object') return false;
  if (Array.isArray(part)) return part.some((one) => mentions(one, words));
  return Object.entries(part).some(
    ([field, inside]) =>
      words.includes(field) || (!WORDS_OF_PEOPLE.includes(field) && mentions(inside, words)),
  );
}
