/** A list that has to hold every word of a type. A plain list of them compiles with one missing, and then a town with the new word
 * is refused when somebody opens it. Here the compiler asks for each word. */
export const allOf = <T extends string>(words: Record<T, true>) => Object.keys(words) as T[];
