// Words for the cards of the tests only. The real ones stand in src/data/text/cards.ts and are written by the copywriter.
import type { CardText } from '../src/data/text/cards';

const card = (about: string, says: CardText['says'], more: Partial<CardText> = {}): CardText => ({
  about,
  says,
  ...more,
});

/** Three for each kind of card. All others get one that is made of their name, see "standIn". */
export const STANDINS = {
  buildings: {
    bakery: card(
      'Grain goes in at the back, bread comes out at the front. It feeds the streets around it.',
      {
        works: [
          'Bread in the oven. Do not stand there with that face, wait like everybody.',
          'I sleep when you eat.',
        ],
        waits: ['No grain, no bread. I swept the oven twice.'],
        nobody: ['The oven is cold, and nobody comes to light it.'],
        any: ['My father baked here, when here was somewhere else.'],
      },
      { who: 'The baker', truth: 'Bakers in Rome also turned the mill, or let a donkey do it.' },
    ),
    well: card('A hole with cold water, and the best place for news.', {
      summer: ['Lower the rope a little more. It is there.'],
      any: ['Everybody bends over me. Nobody asks how deep I am.', 'One bucket each. The news is free.'],
    }),
    kiln: card(
      'Clay and wood go in. Plates come out, or pieces.',
      {
        works: ['Do not open it. Three days, and nobody opens it.'],
        waits: ['The kiln is ready. The clay is not.'],
        full: ['Plates to the roof. Tell a cart.'],
        any: ['You can see whose thumb it was.'],
      },
      { who: 'The potter', truth: 'Red plates from Arretium were sold from Spain to the Black Sea.' },
    ),
  },
  people: {
    round: card('Somebody from your streets, on the same round each month.', { any: ['Good day.'] }),
    cart: card('Takes goods from where they are made to where they are kept.', { any: ['Mind the wheel.'] }),
    resident: card('Lives here, and wants water, bread and a word.', { any: ['Good day.'] }),
  },
  pieces: {
    plane: card('A tree for the shade under it.', {
      summer: ['Sit. I have been working on this shade for years.'],
      winter: ['Come back in May.'],
      any: ['Nobody planted me for today.'],
    }),
    pool: card('Water that has nothing to do.', { any: ['A leaf fell in. That was the day.'] }),
    urn: card('It holds one plant and stands very straight.', {
      any: ['I am mostly here for the end of the hedge.'],
    }),
  },
  crossings: {
    ferry: card('A raft on a rope, and two men who pull.', {
      works: ['Sit in the middle. The donkey too.'],
      nobody: ['The rope is here. Who pulls it?'],
      any: ['It is a short trip, and people still wave.'],
    }),
  },
  things: {
    river: card(
      'Water for boats, reeds and fish. A street needs a bridge here.',
      {
        spring: ['I am a little higher than usual.'],
        any: ['I was going this way already.', 'Ask me upstream.'],
      },
      { truth: 'The Tiber brought grain to Rome, and now and then took a street.' },
    ),
    oak: card('Old wood. Pigs like what falls from it.', {
      autumn: ['Acorns. Ask the pigs what they think.'],
      any: ['I was here before the street.'],
    }),
    goat: card('Lives where nobody can build.', { any: ['She looked at you, and went on eating.'] }),
  },
} satisfies Record<string, Record<string, CardText>>;

export const standIn = (name: string): CardText =>
  card(`Words for "${name}" come later. This only stands here so that a test can click on it.`, {
    winter: [`${name}, in winter.`],
    any: [`First line of ${name}.`, `Second line of ${name}.`],
  });
