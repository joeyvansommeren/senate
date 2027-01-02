// The cards of what a player can point at only in the north. They come with that land: see src/lands/north.ts. What the sources say stands
// in docs/research/45-houses-of-the-north.md, and a card without a fact has none there.
import type { CardText } from './cards';

export type NorthThing = 'beech' | 'northernOak' | 'alder' | 'willow' | 'hazel' | 'cow' | 'goose' | 'beaver';

export const NORTH_NAMES: Record<NorthThing, string> = {
  beech: 'Beech',
  northernOak: 'Oak of the forest',
  alder: 'Alder',
  willow: 'Willow',
  hazel: 'Hazel',
  cow: 'A family cow',
  goose: 'Geese',
  beaver: 'Beaver',
};

export const NORTH_CARDS: Record<NorthThing, CardText> = {
  beech: {
    about:
      'A forester can take wood from a beech. To clear the tree yourself costs 5 coins, and it stays gone.',
    who: 'A woman with a basket',
    says: {
      any: [
        'The bark is so smooth that my hand keeps going.',
        'Somebody cut a name here. It has grown wider than the boy.',
        'Under this one I need no hood in light rain.',
        'Nothing much grows where a beech has spread its arms.',
        'I lost a spoon here last year. It may still turn up.',
        'My father measured this trunk with both arms. I still can.',
      ],
      spring: [
        'The new leaves are so thin that I see the light through them.',
        'Yesterday it was brown. Somebody opened it in the night.',
        'Each leaf comes out with a soft edge of hair.',
      ],
      summer: [
        'I bring my sewing here when the house is too warm.',
        'At noon it is evening under these branches.',
        'The pigeons are talking up there. I see only leaves.',
      ],
      autumn: [
        'The whole street turns red at that end.',
        'I shake my basket twice. The little nuts hide among the husks.',
        'My feet are louder than my talk today.',
      ],
      winter: [
        'You can see every nest it kept from us.',
        'A grey trunk, a grey sky and my red nose.',
        'Snow slides off the smooth side first.',
      ],
    },
  },
  northernOak: {
    about:
      'A forester can fell this oak for its wood. Remove takes it away for 5 coins, and nothing grows back.',
    who: 'A carpenter',
    says: {
      any: [
        'That low arm would make half of a door frame.',
        'I walk round it once before I say anything about beams.',
        'In a wood they go up. Alone they go wide.',
        'My best wedge is somewhere inside an oak like this.',
        'Green oak is kind to the saw. Old oak is not.',
        'My uncle points at a tree and says which house it is.',
      ],
      spring: [
        'The oak is late again. Everybody else has leaves.',
        'I stop work when the bark comes off in long strips.',
        'Those first leaves are nearly yellow.',
      ],
      summer: [
        'A beetle with horns walked over my lunch.',
        'I mark the trunks now and come back in the cold.',
        'The jays shout each time I lift the measuring cord.',
      ],
      autumn: [
        'An acorn went down my collar. I found it at supper.',
        'I sweep the shavings and the leaves into one heap.',
        'The brown ones hang on long after the beech is bare.',
      ],
      winter: [
        'Now I see how the branches really run.',
        'Frost makes a split go straight. My fingers pay for it.',
        'We drag them home while the ground is hard.',
      ],
    },
  },
  alder: {
    about:
      'Alders stand with their feet near water. A forester can cut this one, or Remove clears it for good at 5 coins.',
    who: 'A man who mends the log road',
    says: {
      any: [
        'The cut turns red while I look at it.',
        'Where alders stand I test the ground with a pole.',
        'I have pulled three boots out of the mud near these.',
        'One foot and five trunks. I never know where to start.',
        'It looks black from the street and green from below.',
        'My log lies in the wet and does not seem to mind.',
      ],
      spring: [
        'The leaves feel a little sticky when they are new.',
        'The long tassels have dropped all over my planks.',
        'The water is high. Only the top of the roots is dry.',
      ],
      summer: [
        'I eat my bread here. The flies eat with me.',
        'Each round leaf has a small bite out of its tip.',
        'It is cool by the water, and my shirt never dries.',
      ],
      autumn: [
        'These do not turn gold. They fall green and that is that.',
        'I sweep leaves off the logs before somebody slips.',
        'The little cones float away in a row.',
      ],
      winter: [
        'The branches look purple when the light is low.',
        'Small birds hang upside down and empty the cones.',
        'There is ice round each trunk like a collar.',
      ],
    },
  },
  willow: {
    about:
      'People cut this willow back for its rods. A forester can take the whole tree, and Remove clears it at 5 coins.',
    who: 'A basket maker',
    says: {
      any: [
        'I want rods as thick as my finger and as long as me.',
        'Cut it to the head and it grows a new beard.',
        'This one has made more baskets than I have.',
        'There is a hole in the trunk. I keep my knife there.',
        'A rod that snaps goes under the pot.',
        'My daughter bends them faster than I do. Hers leak less too.',
      ],
      spring: [
        'The soft grey buds came home on my sleeve.',
        'The rods peel well now. My thumbs are green.',
        'Bees were here before the leaves were.',
      ],
      summer: [
        'The leaves show their pale side before rain.',
        'I leave it alone now. It is busy growing handles.',
        'A cow has trimmed it as high as she can reach.',
      ],
      autumn: [
        'The narrow leaves get into every weave.',
        'I count rods on the tree and sell baskets in my head.',
        'The yellow ones come down over the whole ditch.',
      ],
      winter: [
        'This is my harvest. Bring string and warm hands.',
        'The bare rods glow orange when the sun is low.',
        'It looks like a fist with too many fingers.',
      ],
    },
  },
  hazel: {
    about:
      'A hazel grows as a bush of many stems. A forester can take its wood. Remove costs 5 coins and leaves nothing.',
    who: 'A girl with full pockets',
    says: {
      any: [
        'I know which bush is ours. So does my cousin.',
        'You can hide in the middle if you breathe in.',
        'My father takes the straight ones for the fence.',
        'I cracked one with my teeth. Do not tell my mother.',
        'The wall of our house began as a bush like this.',
        'I put a nut in the ground to see what it does.',
      ],
      spring: [
        'The leaves are soft as the ear of a calf.',
        'We play house between the stems. The roof has started.',
        'I looked for nuts already. My brother laughed.',
      ],
      summer: [
        'They are still white inside. I had to check.',
        'Each nut wears a green collar that is too big.',
        'It is the best shade for somebody of my size.',
      ],
      autumn: [
        'One for the basket. One for me. I have lost count.',
        'The jay got up earlier than we did.',
        'The good ones fall by themselves. I wait below.',
      ],
      winter: [
        'The yellow tails shake dust on my cap.',
        'Look, a mouse left the shells in a neat heap.',
        'I can see right through my hiding place now.',
      ],
    },
  },
  cow: {
    about:
      'A family keeps this cow beside the house. She asks the town for nothing and brings no load to the granary.',
    who: 'The woman who milks her',
    truth:
      'In the Dutch river land cattle stood about 106 cm high in the Iron Age. Early in Roman times the mean was 114 cm.',
    says: {
      any: [
        'She lets me know when I am late.',
        'She is small, and so is our door.',
        'I lean my forehead on her side and we both think.',
        'Stand where she can see you. Now she will eat again.',
        'My son calls her. She comes when I do.',
        'She has licked the whitewash off as high as her tongue goes.',
      ],
      spring: [
        'The first day outside she jumped like a calf.',
        'The milk smells of new grass this week.',
        'I brush the winter off her in handfuls.',
      ],
      summer: [
        'Her tail got me in the eye again.',
        'In this heat she stands in the ditch and will not discuss it.',
        'I milk her before the flies are up.',
      ],
      autumn: [
        'She found the apples before I did.',
        'I look at the hay and then I look at her.',
        'She waits at the door as soon as it rains.',
      ],
      winter: [
        'She sleeps at the other end of our house. It is warmer there.',
        'My feet are cold till I stand where she lay.',
        'Her breath hangs over the half door.',
      ],
    },
  },
  goose: {
    about: 'The geese belong to a home or a farm nearby. They walk loose, and no round or store counts them.',
    who: 'A boy with a stick',
    says: {
      any: [
        'I drive them out. They drive me home.',
        'That one bites. The others only say they will.',
        'Walk slowly and look at somebody else.',
        'They all stop when the first one stops.',
        'My grandmother needs the feathers. Nobody asked the goose.',
        'I gave them names. Now they will not answer to any.',
      ],
      spring: [
        'She sits on her eggs and hisses at the rain.',
        'The little ones think that I am their mother.',
        'They cut the new grass shorter than my father can.',
      ],
      summer: [
        'They have turned our pond into soup.',
        'One feather on my sleeve, and my sister sneezed.',
        'They lie down in the road at noon. Go round.',
      ],
      autumn: [
        'The wild ones call from above, and ours all look up.',
        'They follow the cart for what falls off it.',
        'They are getting heavy. I have stopped saying so near them.',
      ],
      winter: [
        'They walk over the ice as if it were my fault.',
        'They tuck one foot away and look like half a goose.',
        'White birds on white ground. I count the beaks.',
      ],
    },
  },
  beaver: {
    about: 'A beaver lives on a quiet bank with trees. It leaves when a street or a house comes too near.',
    who: 'A fisher in a small boat',
    says: {
      any: [
        'He slaps the water when he has seen enough of me.',
        'I tied my boat to a tree. He took the tree.',
        'Look for chips on the bank. Then look for him.',
        'You see a nose, a wave and nothing else.',
        'He works at night. I hear it when I cannot sleep.',
        'He leaves the trunk pointed like a pen.',
      ],
      spring: [
        'There are small ones. They swim behind him in a line.',
        'The flood took his pile. He has begun again.',
        'He peels a fresh twig as I peel an egg.',
      ],
      summer: [
        'He sat there and combed his belly with both hands.',
        'The reeds move against the wind. That is him.',
        'I came round the bend too quietly for both of us.',
      ],
      autumn: [
        'He carries branches all day. I ought to mend my roof too.',
        'There is an alder across my channel again.',
        'His front door is under the water. I have looked.',
      ],
      winter: [
        'A line of bubbles goes along under the ice.',
        'There is steam over his heap of sticks on a cold morning.',
        'He has his wood in store. I am still buying mine.',
      ],
    },
  },
};
