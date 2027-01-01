// What an answer costs or brings, in a few words, so that nobody is surprised.
import type { Does } from '../data/scenarios/form';
import { LETTER } from '../data/text';
import { SAGA_WORDS } from '../data/text/sagas';
import { countPeople } from '../sim/homes';
import { peopleWhoGo } from '../sim/scenario';
import type { Town } from '../sim/town';
import type { Good } from '../sim/types';

export function changes(t: Town, { coins, debt, food, families = 0, goods = {} }: Does) {
  const signed = (n: number, words: string) => `${n < 0 ? '−' : '+'}${words}`;
  const go = families < 0 ? peopleWhoGo(t, -families) : 0;
  return [
    coins && signed(coins, LETTER.coins(coins)),
    debt && LETTER.loan(debt),
    food && signed(food, LETTER.food(food)),
    families > 0 && signed(families, LETTER.families(families)),
    go && SAGA_WORDS.go(go, countPeople(t) - go),
    ...(Object.entries(goods) as [Good, number][]).map(([good, loads]) =>
      signed(loads, LETTER.goods(Math.abs(loads), good)),
    ),
  ]
    .filter(Boolean)
    .join(', ');
}
