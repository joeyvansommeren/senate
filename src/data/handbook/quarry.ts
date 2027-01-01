import { PIT, ROCK_FIELDS } from '../rockFields';
import { BANKS, QUARRY, type Rock, rockNumber } from '../stone';
import { loadsOf, MAP_WORDS } from '../text';
import { QUARRY_PANEL, ROCK_NAMES } from '../text/stone';
import { building, enabled, keys, type Page, type Rules, span } from './page';
import { captions } from './scenes';

const chapter = 'The quarry';
const scope = 'New free towns';
const advice = (r: Rules): Record<Rock, string> => ({
  tufa: 'A street across the field leaves the stone beneath it in the ground. Run the street along the edge.',
  sandstone:
    'The cart can cross open land to reach the rock. Keep the yard on the same bank. The oxen cannot take a ferry.',
  limestone: 'Two yards can cut the same field. They share the stone that is left and finish the pit sooner.',
  marble: `Marble takes longer to cut than [rock-limestone|limestone]. ${r.goods.includes('marble') ? 'In a new town its blocks are [g-marble|marble], and a buyer pays more for them.' : 'The buyer pays the same for either.'}`,
});

export function quarry(r: Rules): Page[] {
  if (!enabled(r, 'pit')) return [];
  const stones = keys(BANKS).map((rock) => {
    const places = keys(ROCK_FIELDS).flatMap((key) => {
      const count = ROCK_FIELDS[key].filter((field) => field.rock === rock).length;
      return count ? [{ name: MAP_WORDS[key].name, count }] : [];
    });
    return { rock, id: `rock-${rock}`, places, perYear: BANKS[rock].perYear };
  });
  return [
    {
      id: 'quarry',
      title: 'The stone yard',
      chapter: 'How it works',
      scope,
      scene: 'quarry',
      caption: captions.quarry,
      intro: `Choose [b-quarry|Quarry]. The rings on the small map mark [t-rockField|fields of rock]. Put the yard within ${PIT.reach} tiles of a field.`,
      paragraphs: [
        'The outline shows what the crew can reach. The price includes the new street. Check which homes would get dust or cart noise.',
        `The figures below allow for ${QUARRY.helpers} extra hands from ${span(QUARRY.winter)}. Check the yard for the hands your town can spare.`,
      ],
      headings: [0],
      facts: [
        ['Stone', 'Where', 'Loads a year'],
        ...stones.map(({ id, places, perYear }) => [
          `[${id}]`,
          places.map(({ name }) => name).join(', '),
          String(perYear),
        ]),
      ],
      tip: 'If the yard can reach two fields, the crew looks for work in an open [t-pit|pit] first.',
      more: ['great-block', 'p-ox', 'g-stone', 'old-pit'],
      find: 'quarry stone yard four stones no rock no way',
    },
    {
      id: 'great-block',
      title: QUARRY_PANEL.block,
      chapter,
      scope,
      picture: building('loose'),
      intro:
        'The cutters drive wedges into the rock and lift a block with levers. The [p-ox|ox driver] brings it to the [b-quarry|yard].',
      paragraphs: [
        `Open the yard to follow the block. The cutters dress it in ${PIT.steps} steps. After ${PIT.steps / PIT.loads} steps the first load is ready. One block gives ${loadsOf(PIT.loads)} of [g-stone|stone].`,
        'A full yard stops the chisels. The crew at the rock can still work on the next block.',
      ],
      tip: 'Check the [b-store|store]. If it has all the stone you ordered, raise the order or lay some past a [quiet|busy door].',
      more: ['quarry', 't-pit', 'old-pit'],
    },
    {
      id: 'old-pit',
      title: 'An old pit',
      chapter,
      scope,
      intro:
        'The pit stays when the yard goes. No house, crop or street can go on ground the crew has opened. Plan a way round it.',
      paragraphs: [
        `Right click the pit to see the last cut. When the whole field rests, grass returns. After ${PIT.ladderQuarters / 4} years the ladders go. After ${PIT.waterQuarters / 4} years rain gathers on the lower floor of a deep pit.`,
        'When you remove the yard, a block beside the pit stays there. The driver puts down any block on his cart. A nearby yard can fetch either if the way is open.',
      ],
      tip: 'Wait for the last load to reach a store before you remove the yard. You lose any stone still under the chisel.',
      more: ['t-pit', 'great-block', 'quarry', 'remove'],
      find: 'spent exhausted empty quarry grass rain water fill in abandoned pit',
    },
    ...stones.map(({ rock, id, places, perYear }) => ({
      id,
      title: ROCK_NAMES[rock],
      chapter,
      scope,
      picture: `loose_1_${rockNumber(rock)}_0`,
      intro: advice(r)[rock],
      facts: [
        ...places.map(({ name, count }) => [name, `${count} ${count === 1 ? 'field' : 'fields'}`]),
        ['With full winter help', `${loadsOf(perYear)} a year`],
      ],
      more: ['quarry', 't-rockField', 'g-stone'],
    })),
  ];
}
