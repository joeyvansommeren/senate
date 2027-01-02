// He said that our ships go out, and they cannot. Today and Safety say so at once, with the reason and the way to the place.
import { SAIL_STOPS, SAIL_WORDS } from '../../data/text/ships';
import type { Town } from '../../sim/town';
import { whyNoSail } from '../../sim/war/raids';
import type { Trouble } from '../troubles';

export function sailTrouble(t: Town): Trouble | undefined {
  const stop = whyNoSail(t);
  if (!stop) return undefined;
  const { why, spears, id, ruin, tile } = stop;
  return {
    key: `sail ${why}`,
    about: 'fleet',
    text: `${SAIL_WORDS.fails} ${SAIL_STOPS[why].long(spears)}.`,
    ids: id === undefined ? [] : [id],
    ...(ruin !== undefined && { ruin }),
    ...(tile !== undefined && { tile }),
    why: '',
  };
}
