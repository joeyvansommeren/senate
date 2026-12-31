/** Bun reads these files when it builds the page. What is in them is checked by src/data/scenarios/read.ts. */
declare module '*.yaml' {
  const file: unknown;
  export default file;
}
