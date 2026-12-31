/** Keep the live preference. Asking the browser for a new query for every fountain is expensive. */
let query: MediaQueryList | undefined;
export function reducedMotion() {
  if (typeof matchMedia !== 'function') return false;
  query ??= matchMedia('(prefers-reduced-motion: reduce)');
  return query.matches;
}
