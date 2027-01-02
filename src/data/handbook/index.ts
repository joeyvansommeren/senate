import { FREE_PLAY_TOOLS } from '../../sim/story/tools';
import { GOD_IDS } from '../gods';
import { MODES } from '../modes';
import { WAR_KINDS } from '../war/pieces';
import { buildings } from './buildings';
import { events, scenarios } from './events';
import { gods } from './gods';
import { growth } from './growth';
import { guides } from './guides';
import type { Page, Rules } from './page';
import { people } from './people';
import { quarry } from './quarry';
import { start } from './start';
import { town } from './town';
import { war } from './war';
import { water } from './water';

const scopes: [string, string[]][] = [
  [
    'New towns at Comum',
    ['brewer', 'b-brewhouse', 'g-beer', 't-brewer', 't-beerMule', 'b-goldWasher', 'gold-sand'],
  ],
  [
    'New free towns and some scenarios',
    [
      'fields',
      'vines',
      'b-winePress',
      'b-olivePress',
      'g-wine',
      'g-oil',
      't-vineRow',
      't-oliveTree',
      'ditches',
      'b-farmhouse',
      'b-pump',
      't-fieldTrough',
      't-ditch',
      't-intake',
      't-drainedLand',
      'g-vegetables',
      'g-barley',
      't-vegetables',
      'p-farmer',
    ],
  ],
  [
    'New free towns',
    [
      'taxes',
      'prices',
      'silver',
      'g-silver',
      'b-clerks',
      'p-ox',
      't-pit',
      'b-elite',
      'b-brickyard',
      'g-brick',
      'g-bronze',
      'g-marble',
      'great-works',
      'b-camp',
      'b-greatBronze',
      'b-greatTemple',
      'b-circus',
      'b-greatArch',
      'b-peaceAltar',
      'b-fountainWall',
      'b-greatCircus',
      'b-colosseum',
      'b-amphitheatre',
      'b-forum',
      'b-library',
      'b-roundTomb',
      'b-greatSundial',
      'b-lighthouse',
      'p-master',
      'coin',
      't-rockField',
      'dry-spring',
      'river',
      'storm',
      'snow',
      'news',
    ],
  ],
  ['Some older free towns', ['b-patron']],
  ['Story, scenarios and older free towns', ['b-farm', 'p-hand']],
  ['Scenarios and older free towns', ['b-beans']],
  [
    'Free play',
    [
      'Town ranks',
      'gods',
      'p-stranger',
      'raids',
      'walls',
      'siege',
      'quarrels',
      'warships',
      ...WAR_KINDS.map((kind) => `b-${kind}`),
      'ships',
      'posts',
      'p-pedlar',
      'b-slip',
      'b-port',
      'b-gateInn',
      'shore',
      'b-weir',
      'b-shorehut',
      'b-oysterbed',
      'b-pans',
      'b-sauceyard',
      'iron',
      'b-ironworks',
      't-ironOre',
      'g-iron',
      ...GOD_IDS.map((god) => `b-${god}`),
      'council',
      'favours',
      'shows',
      'levels',
      'b-theatre',
      'g-stone',
      'x-stone',
      'p-porter',
      't-councilStone',
      't-stone',
    ],
  ],
  ['Free play and some scenarios', ['fire', 'b-mint']],
  [
    'Free play and scenarios',
    [
      'Ornaments',
      'Crossings',
      'beauty',
      'trade',
      'carts',
      'families',
      'b-yard',
      'p-yard',
      'districts',
      'home-4',
      't-oak',
      't-meadow',
      't-sea',
      'b-pigs',
      'b-sheep',
      'b-weaver',
      'b-landing',
      'b-quay',
      'b-marketHall',
      'b-largeBaths',
      'b-aqueduct',
      'p-marketHall',
      'p-boat',
      'p-barge',
      'p-herder',
      't-barge',
      't-boat',
      't-sheep',
      't-pig',
      'g-beans',
      'g-fish',
      'g-pork',
      'g-cloth',
      'g-wool',
    ],
  ],
];
// Old saves can contain a yard even after the town stops offering the tool.
export const retiredYard = (id: string) =>
  (id === 'b-yard' || id === 'p-yard') && !FREE_PLAY_TOOLS.includes('yard');

export function handbook(r: Rules = MODES.freePlay): Page[] {
  const pages = [
    ...start(r),
    ...growth(r),
    ...guides(r),
    ...quarry(r),
    ...gods(r),
    ...war(r),
    ...water(r),
    ...buildings(r),
    ...people(r),
    ...town(r),
    ...events(r),
    ...scenarios(),
  ].filter((p) => !retiredYard(p.id));
  for (const p of pages) {
    if (p.id === 'b-quarry') p.scope = r.pit ? 'New free towns' : 'Older free towns';
    if (p.id === 'p-woodman') p.scope = r.pit ? 'New free towns' : 'Scenarios and older free towns';
    if (p.id === 'home-2' || p.id === 'home-3') p.scope = r.meals ? 'Free play and scenarios' : 'Story';
    p.scope ??= scopes.find(([, keys]) => keys.includes(p.id) || keys.includes(p.chapter))?.[0];
  }
  return pages;
}
