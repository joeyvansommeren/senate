// Where a mistake stands in the file of a story.
/** Bun gives us the values without line numbers. Follow the lists in the writer's file, including short lines in braces. */
export function withLine(source: string, problem: string) {
  const match = /^(map|goals|moments)(?:, number (\d+))?/.exec(problem);
  if (!match) return problem;
  const [, section, item] = match;
  const answer = /, answer (\d+)/.exec(problem)?.[1];
  const lines = source.split('\n');
  let at = lines.findIndex((line) => line.startsWith(`${section}:`));
  if (at < 0) return problem;
  // Look only at the dashes of this list. The answers are another list inside it.
  function entry(start: number, wanted: number) {
    let indent: number | undefined;
    let found = 0;
    for (let i = start + 1; i < lines.length; i++) {
      const line = lines[i];
      if (/^\s*(#|$)/.test(line)) continue;
      const spaces = line.search(/\S/);
      if (spaces <= lines[start].search(/\S/)) break;
      if (!line.trimStart().startsWith('- ')) continue;
      indent ??= spaces;
      if (spaces === indent && ++found === wanted) return i;
    }
    return start;
  }
  if (item) at = entry(at, Number(item));
  if (answer || problem.includes(', answers:')) {
    for (let i = at + 1; i < lines.length && !/^\s*- /.test(lines[i]); i++)
      if (/^\s*answers:/.test(lines[i])) {
        at = answer ? entry(i, Number(answer)) : i;
        break;
      }
  }
  return `Line ${at + 1}, ${problem}`;
}
