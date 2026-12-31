import { expect, test } from 'bun:test';
import { COMES_ALONG, HANDSOME } from '../src/data/homes';
import { clothWanted, livesFinely, plateFloors, takesBread } from '../src/sim/hawkers';
import { missingNeeds } from '../src/sim/homes';
import { bigTown } from './big-town';

test('a shop reaches the same decision as the full list of missing needs', () => {
  const t = bigTown(192, 1000)!;
  const home = t.state.blds.find((b) => b.kind === 'plot' && b.live)!;
  const shop = t.state.blds.find((b) => b.kind === 'goods')!;
  const fountain = t.state.blds.find((b) => b.kind === 'fountain')!;
  t.customers.set(shop.id, [home]);
  home.cloth = 0;
  for (let mask = 0; mask < 64; mask++) {
    home.at.water = mask & 1 ? fountain.id : undefined;
    home.at.shrine = mask & 2 ? 1 : undefined;
    home.at.baths = mask & 4 ? 1 : undefined;
    home.got.goods = mask & 8 ? 1 : 0;
    home.got.food = mask & 16 ? 1 : 0;
    home.meals = mask & 32 ? ['bread', 'bread', 'fish'] : [];
    for (let q = 0; q <= HANDSOME; q++) {
      home.q = q;
      const decent = missingNeeds(t, home, 2);
      const comfortable = missingNeeds(t, home, 3);
      const handsome = missingNeeds(t, home, HANDSOME);
      expect(takesBread(t, home)).toBe(q >= 2 || decent.every((need) => need === 'bread'));
      const plates = q >= 2 || decent.every((need) => ['goods', 'bread', 'food'].includes(need));
      expect(plateFloors(t, shop)).toBe(plates ? home.floors : 0);
      const cloth = q >= 3 || (q >= 2 && comfortable.every((need) => COMES_ALONG.includes(need)));
      expect(clothWanted(t, shop)).toBe(cloth ? home.floors : 0);
      const fine = handsome.every((need) => [...COMES_ALONG, 'thirdFood', 'newCloth'].includes(need));
      expect(livesFinely(t, home)).toBe(t.rules.handsome && (q >= HANDSOME || (q >= 3 && fine)));
    }
  }
});
