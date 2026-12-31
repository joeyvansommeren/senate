// The news under the laws of the town, in towns that somebody plays for some years, on each map.
import { expect, test } from 'bun:test';
import { FREE_MAPS } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { beginFreePlay } from '../src/sim/freePlay';
import { compareFuture, TownLaw } from './law';
import { LAWS } from './laws';
import { Steward, TRADES } from './players/steward';

const YEARS = 4;
for (const map of FREE_MAPS)
  test(`${map.key}: one thing at a time, one price, and a receipt that is true`, () => {
    const player = new Steward(map, TRADES.mixed);
    const { t } = player;
    beginFreePlay(t, `law of ${map.key}`);
    t.state.freePlay!.card = -1;
    const law = new TownLaw(t, LAWS);
    while (t.month() < YEARS * 12) {
      if (t.state.tick % player.ways.pause === 0) player.act();
      // The laws look after the player and after the tick, so that they know which of the two did what.
      const wrong = law.check();
      t.step();
      t.news.length = 0;
      const isStep = t.state.tick % (5 * MONTH) === 21;
      wrong.push(...law.check(isStep));
      if (wrong.length) throw Error(`${t.state.tick}: ${wrong.join('\n')}`);
    }
    expect(compareFuture(t, 2 * MONTH)?.wrong).toBeUndefined();
  }, 60_000);
