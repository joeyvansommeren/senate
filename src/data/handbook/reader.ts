import type { Page } from './page';

export const BOOK = {
  name: 'Handbook',
  game: 'Senate',
  cover: 'family_3_0_0',
  contents: 'Contents',
  search: 'Search the handbook',
  none: 'No page found. Try a shorter word.',
  print: 'Print',
  back: 'Back',
  next: 'Forward',
  more: 'See also',
  tip: 'Good to know',
  show: 'Show me',
  close: 'Close handbook',
  index: 'Choose [first|the story] or compare [modes|the kinds of town]. Open a chapter for its pages.',
};

const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
/** Titles before other names, then the words in the page itself. */
export function indexOfPages(pages: Page[]) {
  const entries = pages.map((p) => ({
    p,
    title: plain(p.title),
    names: plain(p.find ?? ''),
    text: plain(
      [
        p.chapter,
        p.scope,
        p.caption,
        ...(p.ladder?.flatMap((step) => [step.title, step.capacity, ...step.rows.flat()]) ?? []),
        p.intro,
        ...(p.paragraphs ?? []),
        ...(p.facts?.flat() ?? []),
        p.tip,
        p.quote,
        p.speaker,
      ].join(' '),
    ),
  }));
  return (query: string) => {
    const q = plain(query);
    const words = q.split(' ');
    return entries
      .map(({ p, title, names, text }) => ({
        p,
        score:
          title === q
            ? 5
            : title.startsWith(q)
              ? 4
              : title.includes(q)
                ? 3
                : names.includes(q)
                  ? 2
                  : words.every((w) => `${title} ${names} ${text}`.includes(w))
                    ? 1
                    : 0,
      }))
      .filter((e) => e.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((e) => e.p);
  };
}
