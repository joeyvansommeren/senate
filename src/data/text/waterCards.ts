// The cards of the yard, the port, the inn, the shore and the ironworks. A line is true in every state that can choose it: see
// momentsOfCard() in ui/cardSays.ts.

import type { Kind } from '../../sim/types';
import type { ShoreKind } from '../shore';
import type { CardText } from './cards';

export type WaterKind = Extract<Kind, 'slip' | 'port' | 'gateInn' | 'ironworks' | ShoreKind>;
export const WATER_CARDS: Record<WaterKind, CardText> = {
  slip: {
    about:
      'Shipwrights build one hull at a time, beside a river, a lake or the sea. A coaster needs the sea or a wide river. In winter they mend old ships.',
    who: 'Hordonius, the shipwright',
    truth: 'Near Pisa lay a Roman ship whose planks went up before most of her ribs.',
    says: {
      any: [
        'First the skin, then the bones. With people it goes the other way.',
        'My father measured with his arm. Mine is shorter, so I use a stick.',
        'Pitch does not come out of a tunic. My wife has two piles.',
        'I hear a loose peg from the other side of the yard.',
        'This tree stood in the wind. You see it in the grain.',
        'Everybody wants to stand in the bow. Somebody has to hold the stern.',
      ],
      works: [
        'Hold the plank until it stops arguing.',
        'The saw goes down, I go up. We hardly ever meet.',
        'Peg, then wedge, then the next one. Do not talk to me at eleven.',
      ],
      waits: [
        'The stocks are ready. The cart is somewhere behind the hill.',
        'I sharpened the adze twice. Now I sharpen the other one.',
        'A plank more, and we could go on. I have counted them.',
      ],
      site: [
        'The shed first. A shipwright who is wet cuts badly.',
        'We dig the pit for the saw. The tall one goes in.',
        'I put a stake where the bow will be. The children sit on it.',
      ],
      nobody: [
        'The adze hangs on its nail. It wants a hand.',
        'I keep the oven dry. That is all one man can do.',
        'You can hear the water under the stocks now.',
      ],
      paused: [
        'We were told to stop. The wood does not mind waiting.',
        'I covered the pitch. It sulks when it gets cold.',
        'A hull may rest. A shipwright gets restless.',
      ],
      cutOff: [
        'No street comes here. We cannot carry an oak through the reeds.',
        'By water anybody can reach us. The carts cannot swim.',
        'I looked for the street this morning. It ends too soon.',
      ],
      spring: [
        'In March the water calls everybody at once.',
        'The planks smell again. That is how I know the month.',
        'Swallows in the shed. I work round them.',
      ],
      summer: [
        'The pitch runs by itself today. Mind your feet.',
        'We saw before sunrise. Then the wood is still asleep.',
        'My apprentice swims at noon. He says that he checks the keel.',
      ],
      autumn: [
        'They all come back in October with something broken.',
        'I like to see a hull under the roof before the rain.',
        'Leaves in the pitch. Nobody will ever know.',
      ],
      winter: [
        'In winter I hear what the sea did to them.',
        'We warm the pegs, and then our hands.',
        'Wool goes between the planks. My mother gave me the idea.',
      ],
      hungry: [
        'I cut the bread as thin as a wedge.',
        'You cannot lift an oak on soup.',
        'We all look at the fishing boats today.',
      ],
      rich: [
        'Somebody asked for a carved goose on the stern. A goose.',
        'New rope, and I did not even have to shout.',
        'They pay on the day now. My apprentice bought shoes.',
      ],
    },
  },
  port: {
    about:
      'It stands half in the water, and ships moor at its pier. It grows in five parts. Its people fetch goods from the stores before a ship comes.',
    who: 'A porter on the pier',
    truth: 'Seneca saw the people of Puteoli crowd the pier when ships from Alexandria came into sight.',
    says: {
      any: [
        'They paint the weight on the jar. My shoulder reads it first.',
        'He counts jars. I count him.',
        'The gulls know the hour of the fish boats better than we do.',
        'Step on the middle of the plank. The ends have opinions.',
        'I can tell a ship by the way her rope sings.',
        'My mother sold bread here before there was a here.',
      ],
      works: [
        'Two of us lift, one of us talks. It has always been so.',
        'This one goes to the back. No, the other back.',
        'I walk over the water all day and get wet from above.',
      ],
      waits: [
        'The next part waits for its loads. We sit on the last one.',
        'They asked for stone. A cart brought us a goat.',
        'I kept a dry place for the wood. It is still dry, and empty.',
      ],
      site: [
        'They push the first piles in. The water pushes back.',
        'One day a ship ties up here. Today I tied up my shoe.',
        'The clerk has a stool already. He waits for something to count.',
      ],
      nobody: [
        'The ropes hang down, and nobody pulls.',
        'A ship would find only me and the gulls.',
        'I could carry it all, if it were one jar.',
      ],
      paused: [
        'We were told to stop. The sea was not.',
        'I untied the skiff and tied it again. It fills a morning.',
        'The crane has a bird in its wheel now.',
      ],
      cutOff: [
        'The goods come this far, and then there is no street.',
        'I can carry a jar over a field. Not four hundred.',
        'By sea we are near everything. By land we are nowhere.',
      ],
      spring: [
        'In April we look at the water more than at each other.',
        'The first sail of the year. Somebody always cries.',
        'New ropes, old hands.',
      ],
      summer: [
        'The planks burn. I have learnt to dance.',
        'We unload before the sun is over the roof.',
        'Boys jump off the end. I did it from the same pile.',
      ],
      autumn: [
        'In October every captain says that he smells wind.',
        'They leave fast now. We throw the last jar after them.',
        'My sister waits at the end of the pier until dark.',
      ],
      winter: [
        'No sail for weeks. I mend baskets and listen.',
        'Ice on the steps. I put ashes there.',
        'The clerk counts the same jars again. He says it helps.',
      ],
      hungry: [
        'They unload salt and rope, and we look for bread.',
        'Everybody asks me what is in the sacks.',
        'I carry for others today, with nothing in me.',
      ],
      rich: [
        'I saw a box go by that two men carried like a child.',
        'Somebody gave me a coin that I had to turn over twice.',
        'There is a lamp at the end now. We argue who lights it.',
      ],
    },
  },
  gateInn: {
    about:
      'Traders by land stop here and no longer drive through the streets. Its people bring from the stores what they buy, and put away what they bring.',
    who: 'The innkeeper',
    says: {
      any: [
        'Two carters, one bed. They will be cousins by morning.',
        'I ask where they come from. They tell me where they are tired.',
        'The mule gets the dry corner. It has earned it.',
        'Everybody says that the soup is better at the next inn.',
        'I keep what they forget. I have eleven left shoes.',
        'You hear every road in Italy through this wall.',
      ],
      works: [
        'Back a little. A little. That was my gatepost.',
        'He sleeps with one hand on the sacks.',
        'My daughter reads the marks on the bales. She is seven.',
      ],
      waits: [
        'The next roof waits for its loads. They sleep under the old one.',
        'I showed the carpenter where. He showed me an empty cart.',
        'We have the nails in a bowl. It is a very full bowl.',
      ],
      site: [
        'This will be the gate. Mind the string.',
        'The first guest came already. He is a hen.',
        'I sleep here, so that somebody does.',
      ],
      nobody: [
        'The fire is out and the gate is shut. I knock too.',
        'They look in, and drive on.',
        'I found the guest book. The last name is mine.',
      ],
      paused: [
        'Shut, by order. I sweep for nobody.',
        'The trough is dry. The mules look at me.',
        'Two men asked for a bed. I gave them a direction.',
      ],
      cutOff: [
        'An inn without a road is a house with too many beds.',
        'I hear the wheels. They pass on the other side.',
        'Somebody would have to carry the guests here.',
      ],
      spring: [
        'The passes are open. You can tell by the mud.',
        'They all come at once and want to be the first.',
        'Swallows over the stable door. They pay with noise.',
      ],
      summer: [
        'Guests sleep in the yard. The beds are for the shy.',
        'I water the mules, then the street, then me.',
        'They start before light and curse quietly. I like that.',
      ],
      autumn: [
        'He paid for one night and stayed for the rain.',
        'Wet wool by the fire. You will not forget the smell.',
        'The last carts talk about snow as if it were a cousin.',
      ],
      winter: [
        'One guest. We play the same game every evening.',
        'I burn the short logs first. They were free.',
        'In the snow you hear nobody come, until he falls.',
      ],
      hungry: [
        'They bring their own bread now, and hide it.',
        'I water the soup and look the other way.',
        'A carter shared his cheese with the stable boy.',
      ],
      rich: [
        'A guest asked for a pillow. We own two.',
        'I painted the sign. Now it is a lion, or a dog.',
        'They leave more in the bowl. One left a ring.',
      ],
    },
  },
  shorehut: {
    about:
      'Its people walk into low water for mussels, cockles and crabs, from September to June. Shells do not keep, so eat them near here.',
    who: 'A woman with wet skirts',
    says: {
      any: [
        'You feel them with your toes first. Then with your back.',
        'The crab and I met at the same stone.',
        'My daughter counts the full baskets. I count the cold.',
        'I know this mud better than my own floor.',
        'Walk slowly, and the water forgets that you are there.',
        'A gull stood beside me all morning. We both ate.',
      ],
      works: [
        'Rake towards you. The small ones fall through.',
        'The basket floats behind me like a duck.',
        'Up to the knee it is pleasant. Then it is work.',
      ],
      waits: [
        'The water is too brown to see my hands.',
        'We sit on the bank and dry in turns.',
        'I sharpened the rake. It is a very sharp rake.',
      ],
      full: [
        'The baskets are full, and no cart comes.',
        'Smell that. By tomorrow the whole street will.',
        'We put wet sacks on them. It buys one day.',
      ],
      site: [
        'Two posts and a roof of reeds. The wind has seen it already.',
        'I left my basket here, so that the place is ours.',
        'They ask where the door goes. Towards the water.',
      ],
      nobody: [
        'Nobody is in the water today. The mussels do not mind.',
        'One rake, four pegs, and only me.',
        'I shout over the marsh. The herons answer.',
      ],
      paused: [
        'We were called back. My feet are dry, and bored.',
        'The rakes hang up. The tide works alone.',
        'I scrub the pots a second time.',
      ],
      cutOff: [
        'A path to the water, and none to the town.',
        'I could sell to the seals.',
        'Baskets on a head, over a wet field. Never again.',
      ],
      spring: [
        'In March the water bites. In April it only nips.',
        'The first warm stone is mine.',
        'The crabs have new coats, and are shy about it.',
      ],
      summer: [
        'Nobody eats them now. We mend the baskets.',
        'I told them, wait for September. They sniffed and believed me.',
        'The mud smells of itself.',
      ],
      autumn: [
        'The first basket of September goes to those who asked every day.',
        'They are fat now. So is the gull.',
        'Mist on the flats. We call to each other.',
      ],
      winter: [
        'Fire first, then water, then fire.',
        'I cannot feel the shells. I hear them in the basket.',
        'My mother went in at every new moon. In wool.',
      ],
      hungry: [
        'Today they wait for me at the edge with pots.',
        'I look twice under each stone.',
        'A small one is also a mouthful. I put it back.',
      ],
      rich: [
        'A cook came in person and paid for the largest.',
        'I bought a second skirt, for the dry hours.',
        'They want them on a silver dish. They taste the same.',
      ],
    },
  },
  oysterbed: {
    about:
      'Oysters settle on stakes and twigs, and need eighteen months. The hut takes the large ones each winter, or all of them once.',
    who: 'A man with a knife and a stake',
    truth: 'Sergius Orata made the first oyster beds, near the Lucrine lake, and grew rich.',
    says: {
      any: [
        'An oyster does nothing, very slowly.',
        'I tie the twigs. The rest is the patience of others.',
        'You find them by the taste of the water, my father said.',
        'They hold on like tenants.',
        'One stake leans. The fish rub their backs on it.',
        'I open one to look. Then of course I must eat it.',
      ],
      site: [
        'Stakes first, straight as soldiers. Then the sea bends them.',
        'I am up to my belt and look for the hammer.',
        'Nine bundles of twigs. My wife wanted them for the oven.',
      ],
      works: [
        'See the little plates? Each one is somebody.',
        'I turn the bundle, so that all of them get the stream.',
        'They grow on the side that you do not look at.',
      ],
      waits: [
        'Too small. I put it back and say sorry.',
        'We wait. They are better at it.',
        'Next winter, I say. I said so last winter.',
      ],
      nobody: [
        'Nobody comes from the hut. The weeds do.',
        'The stakes stand, and that is all.',
        'Somebody should shake off the mud.',
      ],
      paused: [
        'We let them be for now. They noticed nothing.',
        'I look at them from the bank.',
        'No knife today.',
      ],
      cutOff: [
        'Without the hut they are just wood in the water.',
        'From here I can see them, and not touch them.',
        'A long way with a wet basket.',
      ],
      spring: [
        'The water turns green, and they open a finger wide.',
        'In April the last basket goes up.',
        'New twigs. The old ones have become a house.',
      ],
      summer: [
        'Small as a grain, and already on my twig.',
        'I swim around them on hot days. It counts as looking.',
        'Leave them alone in summer. Everybody knows, and everybody asks.',
      ],
      autumn: [
        'September. I dream of lemon trees and knives.',
        'The first one is mine by an old law, which I made.',
        'The heavy bundles hang low now.',
      ],
      winter: [
        'Cold hands, sweet oysters.',
        'Ice on the stakes. They are warmer than I am.',
        'I break the ice with my elbow and beg their pardon.',
      ],
      hungry: [
        'One is not a supper. Twenty are a beginning.',
        'Children stand in the reeds and look at my basket.',
        'Nobody jokes about oysters this month.',
      ],
      rich: [
        'They sent a man to count them, for a wedding.',
        'He asked which side they come from. I said, the wet one.',
        'I ate mine standing. They pay to lie down for it.',
      ],
    },
  },
  weir: {
    about:
      'Stakes and woven traps from bank to bank. They catch eels from September to November, from the same fish as the boats. No boat passes.',
    who: 'An old man with a basket',
    says: {
      any: [
        'The river brings them. I only hold the door.',
        'An eel goes in forwards and thinks later.',
        'I wove this trap. The second one is a cousin of a hat.',
        'You hear the stakes hum when the water is high.',
        'My knees know the depth to a finger.',
        'Willow bends. That is the whole secret.',
      ],
      works: [
        'Three in one trap, tied in a knot of their own.',
        'Hold him behind the head. Now you hold nothing.',
        'Up at night, when they run.',
      ],
      waits: [
        'They go by later this year, or lower.',
        'Empty. The trap looks at me as if I were the eel.',
        'I put my ear on a stake.',
      ],
      full: [
        'The tub is full and it moves.',
        'No cart yet. I sing to them.',
        'They climb out. I have chased one down the lane.',
      ],
      site: [
        'Stake after stake. The river tests each one.',
        'We start at both banks and hope to meet.',
        'I stand in the middle, so that they know where it is.',
      ],
      nobody: [
        'Leaves in the traps, and nobody to lift them.',
        'The river goes through as if we were not here.',
        'One man cannot pull this up. I tried with my teeth.',
      ],
      paused: [
        'We took the traps out. The fish have a holiday.',
        'The stakes stand and gather straw.',
        'I weave for next year.',
      ],
      cutOff: [
        'The eels arrive. The street does not.',
        'I have a bank and no road.',
        'A wet basket and two hills. No, thank you.',
      ],
      spring: [
        'The boatmen ask when it goes. It does not go.',
        'I put new willow in the ground, for later weirs.',
        'High water took two stakes and gave me a stool.',
      ],
      summer: [
        'You can count the pebbles. In August the river is lazy.',
        'Children cross on it. I pretend not to see.',
        'I smoke the baskets over damp leaves.',
      ],
      autumn: [
        'A dark night, rain, no moon. That is their weather.',
        'They go to the sea. Nobody knows what for.',
        'October is my harvest. I do it lying on my belly.',
      ],
      winter: [
        'The traps hang under the roof like bats.',
        'Ice pulls at the stakes. I pull back.',
        'I tell the same eel longer each winter.',
      ],
      hungry: [
        'I lift them three times a night now.',
        'A woman asked for the heads. I gave her the rest too.',
        'Today nobody asks what it is.',
      ],
      rich: [
        'They want it with leeks and honey. Poor eel.',
        'A house on the hill sends a boy with a covered dish.',
        'I have a coin that smells of river.',
      ],
    },
  },
  pans: {
    about:
      'The sun takes the water and leaves the salt. Ten people rake it from April to September, for a wage. They are missed at the harvest.',
    who: 'A woman with a wooden rake',
    truth: 'Rutilius Namatianus saw salt pans near Vada and described how the summer sun dried them.',
    says: {
      any: [
        'White in the eyes, white in the bread, white in the shoes.',
        'You drink all day, and it is gone before evening.',
        'Lift the little gate. The sea comes in like a guest.',
        'I can taste the weather on my lip.',
        'Never step on a white one. Go round, always round.',
        'It cracks at night. The first time I thought of thieves.',
      ],
      works: [
        'Pull it to the edge, and leave the mud asleep.',
        'Nine squares. The eighth is always the last.',
        'Rake in the morning. At noon even the lizard goes home.',
      ],
      waits: [
        'Rain fell into it. Now we have soup.',
        'It needs three dry days. The sky knows, and laughs.',
        'I look at water and wait for it to be something else.',
      ],
      full: [
        'The heaps stand in the wind, and no cart comes.',
        'We cover them with tiles, like a small street.',
        'Give me a sack. Give me ten.',
      ],
      site: [
        'Clay on the floor, and we stamp it flat with our feet.',
        'The first square leaks. So will the second.',
        'They measure with a string. The sea measures with a wave.',
      ],
      nobody: [
        'The pans dry out alone, and the wind takes the best of it.',
        'Nobody rakes. It becomes stone.',
        'They are all in the wheat.',
      ],
      paused: [
        'The gates are down. The sea stands outside.',
        'I rubbed oil on my hands. They had forgotten it.',
        'We rest. The sun does not.',
      ],
      cutOff: [
        'Salt for a hundred years, and no street.',
        'I carried one sack over the dunes. It got heavier.',
        'You can see the roofs from here. That is all.',
      ],
      spring: [
        'We scrape out the winter and let in the first water.',
        'The clay is soft in April. You leave a foot in it.',
        'Terns lay their eggs on the walls. We rake around them.',
      ],
      summer: [
        'It burns from above and from below.',
        'Cloth around the head, cloth around the shins.',
        'Then one morning there is a skin on it, like on milk.',
      ],
      autumn: [
        'The last heap goes to the store before the rain.',
        'My hands close again in October.',
        'We open the gates and let it be sea.',
      ],
      winter: [
        'Grey water, grey birds. Come back in April.',
        'I dream of shade. In January.',
        'The walls crumble a little each night.',
      ],
      hungry: [
        'Salt makes you thirsty. It does not make you full.',
        'They would eat anything with it, if there were anything.',
        'I lick my hand and think of eggs.',
      ],
      rich: [
        'He bought a sack only for his fish pond.',
        'White salt for them, the grey one for us.',
        'I have shoes for the pans, and shoes for the street.',
      ],
    },
  },
  sauceyard: {
    about:
      'Fish and salt lie in open vats and turn into sauce. It needs 6 loads of fish and 1½ of salt for 6 loads. The air is bad around it.',
    who: 'A man with a long paddle',
    says: {
      any: [
        'You stop smelling it after a year. Others do not.',
        'Stir from below. What lies there has something to say.',
        'My wife knows from which vat I come.',
        'Good sauce is clear, like a judge. I have met neither.',
        'The cats of three streets have moved here.',
        'I put the lid on for visitors, and then we talk outside.',
      ],
      works: [
        'A handful of salt, a layer of fish. So on, up to here.',
        'The top one is ready. The one below argues.',
        'I taste each jar. Somebody has to.',
      ],
      waits: [
        'The vats are empty, and they smell all the same.',
        'No fish came. Or the granary was before us.',
        'I scrape the salt from the floor and look at it.',
      ],
      full: [
        'Jars up to the door. I sleep between them.',
        'No cart will stand beside us for long. That is the trouble.',
        'It gets better if it waits. We do not.',
      ],
      site: [
        'They dig the vats. The neighbours watch the wind.',
        'The mason held his nose already. There is nothing here yet.',
        'I told them, far from the baths. They nodded.',
      ],
      nobody: [
        'Nobody stirs. It becomes something else.',
        'Flies, a paddle, and no hands.',
        'I can stir one vat. There are six.',
      ],
      paused: [
        'Lids on. The street opens its windows.',
        'We rinse the jars for the third time.',
        'A strange week. My coat smells of soap.',
      ],
      cutOff: [
        'Wherever they send the cart, it is not here.',
        'The jars stand ready, and the street ends too early.',
        'People forgot where we are. On purpose, I think.',
      ],
      spring: [
        'New salt comes late. We count the last sacks.',
        'The first warm wind, and somebody shuts a door.',
        'Swallows do not nest here. Draw your own thoughts.',
      ],
      summer: [
        'In July it works by itself. You only stand back.',
        'Hot days are the best days for this, and the worst.',
        'They ask us to stir at night.',
      ],
      autumn: [
        'October fish has fat. The vat thanks you.',
        'We seal the summer jars with pitch.',
        'The ships take it south, and Puteoli thinks it invented it.',
      ],
      winter: [
        'It sleeps in the cold. So would I.',
        'I warm my hands on nothing. We light no fire here.',
        'A small jar for my mother. She keeps it outside.',
      ],
      hungry: [
        'Good fish, and we drown it. I do not like it today either.',
        'A child asked what is in the vat. I said, nothing for you.',
        'I would rather carry it to the tables now.',
      ],
      rich: [
        'He pays more for this than for wine, and uses a drop.',
        'They paint a name on the jar now. It is not my name.',
        'A cook cried when he tasted it. I hope from joy.',
      ],
    },
  },
  ironworks: {
    about:
      'They dig, burn and hammer here. Two loads of wood make one of iron. Two furnaces burn as much as one woodman brings.',
    who: 'A woman at the bellows',
    truth: 'Strabo stood on the hill at Populonia and saw people work iron from Elba.',
    says: {
      any: [
        'Look at the grass first. Then you can see the fire again.',
        'Left, right. My husband says I do it in my sleep.',
        'It comes out like a sponge and goes in as a bar.',
        'You hear by the breath of it when it is hot enough.',
        'The black does not wash off. It wears off, in spring.',
        'My arm is long on this side. Look.',
      ],
      works: [
        'Stand there. When I open the foot, it runs that way.',
        'Hit it while it is yellow. Red is late.',
        'Another basket of coal, and then we talk.',
      ],
      waits: [
        'No wood. The furnace gets cold in a night and warm in two.',
        'We knock the slag from the tools and listen for a cart.',
        'I sweep around the furnace. It has never looked so good.',
      ],
      full: [
        'Bars up to here, laid in a cross. Send a cart.',
        'Take two bars with you. No, really.',
        'They are not in our way yet. Now they are.',
      ],
      site: [
        'Clay, straw, and a woman who knows how thick.',
        'The first furnace always cracks. This is the first one.',
        'We light it when the owl stops, she says.',
      ],
      nobody: [
        'Cold. You can put your hand in and touch the sky.',
        'A furnace asks for eight people and gets me.',
        'Rain falls down the chimney. It hisses at nothing.',
      ],
      paused: [
        'We let it go out. It took a day to stop ticking.',
        'Hands without blisters. They feel like the hands of a stranger.',
        'They told us to rest. My ears still hear the hammer.',
      ],
      cutOff: [
        'The bars lie here, and the street is over there.',
        'One bar on the shoulder is fine. Forty are a street.',
        'We hear carts. They go to somebody else.',
      ],
      spring: [
        'Wet wood, much smoke, little iron.',
        'A robin nests in the woodpile. We burn from the other end.',
        'The brook is loud. You have to shout about the hammer.',
      ],
      summer: [
        'Nobody works here at noon but the fire.',
        'We tap at night in August. It is nearly pretty.',
        'I drink a bucket before the first bell.',
      ],
      autumn: [
        'The woodmen come now, and we count together.',
        'Mist outside, sparks inside.',
        'Good dry oak. I could cry.',
      ],
      winter: [
        'Everybody visits us in January. I wonder why.',
        'Snow melts in a ring around us.',
        'The front of me is hot, and the back is winter.',
      ],
      hungry: [
        'You cannot lift this hammer on turnips. On none at all, less.',
        'They bring bread for the woodmen first. I understand it.',
        'We take turns to sit.',
      ],
      rich: [
        'He wants a gate with leaves on it. Leaves, of iron.',
        'Somebody buys nails by the sack and does not ask the price.',
        'I have a knife now that I did not make.',
      ],
    },
  },
};

/** The port of a town that has only a river. */
export const WHARF_CARD: CardText = {
  about:
    'Barges lie along its stage, because the river is too narrow for ships. It grows in three parts. Its people fetch goods from the stores before a barge comes.',
  who: 'A bargeman',
  truth: 'At Ostia the grain of the sea ships went on in river boats.',
  says: {
    any: [
      'The river does half the work. It never asks for a share.',
      'I know this bend by its frogs.',
      'The sea? I have heard of it. It sounds wet.',
      'A barge has no front. Ask the man who fell off the other end.',
      'Put the jars in the middle. The river likes a flat boat.',
      'My father poled here. The bank still has his heel in it.',
    ],
    works: [
      'Take the rope. No, the other end of it.',
      'One plank, two men, and a jar that wants to see the water.',
      'Left a little. The stage was here before you.',
    ],
    waits: [
      'The store waits for its clay. I sit on the first load.',
      'We have the beams, and a duck has the beams.',
      'The cart is late. The river came on time.',
    ],
    site: [
      'We drive a pile, and the river pushes it back. I can wait.',
      'The string shows where the stage ends. My foot found out.',
      'Long wood first. It came down the river by itself.',
    ],
    nobody: [
      'I tied up and called. The willow answered.',
      'Somebody left a rope here. Nobody left a hand.',
      'The shed is dry and empty. So am I.',
    ],
    paused: [
      'Closed, they say. The river did not hear it.',
      'I turn my boat and take the silence home.',
      'They stacked the planks. That looks like a long pause.',
    ],
    cutOff: [
      'By boat you get here at once. By cart you do not get here.',
      'The jars stand in the grass. No street comes for them.',
      'I asked where the street is. He pointed at the town.',
    ],
    spring: [
      'High water. The stage is lower than last week, or I am taller.',
      'Whole trees come by now. I greet the large ones.',
      'The snow of the hills goes past my boat today.',
    ],
    summer: [
      'The river is thin. I carry my barge over the stones with words.',
      'I sleep under the willow. The boat knows where I am.',
      'Children jump from the stage. The fish moved out.',
    ],
    autumn: [
      'Leaves on the water. You cannot see what is a stone.',
      'One more trip, I said. That was three trips ago.',
      'Mist until noon. I sing, so that nobody rows into me.',
    ],
    winter: [
      'The boat lies on the bank with her belly up.',
      'I mend rope by the fire. It smells of June.',
      'Ice at the edge. The river keeps the middle for itself.',
    ],
    hungry: [
      'They look at my sacks before they look at me.',
      'I bring plates down the river. Nobody brings soup up.',
      'I caught one small fish. We were six at table.',
    ],
    rich: [
      'A cushion came on my boat today. I did not sit on it.',
      'They painted the shed. Now my barge looks old.',
      'Somebody tipped me with a whole cheese. I rowed faster.',
    ],
  },
};
