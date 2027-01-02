import { aqueductStages, MARKET_HALL } from '../data/bigTown';
import { godStages, isGod } from '../data/gods';
import { GREAT, isGreat } from '../data/greatWorks';
import { isPostKind, POST_STAGES } from '../data/posts';
import { theatreStages } from '../data/theatre';
import { WORKS } from '../data/works';
import type { Kind } from '../sim/types';

/** Before a site is chosen the length of the channel and the theatre's slope are unknown. */
export function firstCost(kind: Kind) {
  if (isGod(kind)) return godStages(kind)[0].coins;
  if (isGreat(kind)) return GREAT[kind].stages[0].coins;
  if (isPostKind(kind)) return POST_STAGES[kind][0].coins;
  switch (kind) {
    case 'temple':
    case 'conduit':
      return WORKS[kind][0].coins;
    case 'marketHall':
      return MARKET_HALL[0].coins;
    case 'aqueduct':
      return aqueductStages(0)[0].coins;
    case 'theatre':
      return theatreStages('north')[0].coins;
    default:
      return 0;
  }
}
