// The files of a saga out of a plan in docs/plan: the first yaml block is the page, and each one with a number is an episode.
// bun tools/planSaga.ts docs/plan/41-the-first-saga.md <folder>
const [plan, folder] = process.argv.slice(2);
/** Name without the end, and the text. */
export function filesInPlan(text: string): [name: string, source: string][] {
  const blocks = [...text.matchAll(/^```yaml\n([\s\S]*?)^```/gm)].map(([, source]) => source);
  return blocks.flatMap((source): [string, string][] => {
    const [, number] = /^number: (\d+)$/m.exec(source) ?? [];
    const [, road] = /^when: \{ chosen: \w+\/(\w+) \}$/m.exec(source) ?? [];
    if (number) return [[road ? `${number}-${road}` : number, source]];
    if (/^remembers:/m.test(source)) return [['saga', source]];
    return /^endings:/m.test(source) ? [['endings', source]] : [];
  });
}
if (import.meta.main) {
  if (!plan || !folder) throw new Error('Use: bun tools/planSaga.ts <plan.md> <folder>');
  for (const [name, source] of filesInPlan(await Bun.file(plan).text()))
    await Bun.write(`${folder}/${name}.yaml`, source);
}
