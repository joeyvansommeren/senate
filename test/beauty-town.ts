import { tileAt } from '../src/sim/ground';
import { put, settlers, valley } from './small-valley';

/** A potter with spare hands, goods and a mended tower. */
export function potter() {
  const t = valley('freePlay');
  const homes = settlers(t, 14);
  const store = put(t, 'store', 26, 21);
  store.stock = { pottery: 160, wood: 120 };
  store.site = 0;
  const conduit = t.state.blds.find((b) => b.kind === 'conduit')!;
  conduit.work!.done = 2;
  t.rebuild();
  const at = (x: number, y = 10) => tileAt(t, x, y);
  return { t, at, store, homes, conduit };
}
