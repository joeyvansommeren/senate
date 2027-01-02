// The cards that open with a right click: who or what this is, and what it says now. How they must sound stands in
// docs/voice/tone-of-voice.md. Something without a card has no right click, so a missing text is never an error.

import type { Job, Kind } from '../../sim/types';
import type { PieceKind } from '../beauty';
import { CONTRACT } from '../contracts';
import type { CrossingKind } from '../crossings';
import { KNOT } from '../scenarios/knot';
import { FLOOD, STORM } from '../weather';
import { GOD_CARDS } from './godCards';
import { KNOT_GATE } from './knot';
import type { NorthThing } from './northCards';
import { WAR_CARDS } from './warCards';
import { WATER_CARDS } from './waterCards';

/** When a line fits. "any" fits always. The others follow the states of buildings (view/states.ts), the seasons, and how the
 * town is doing. */
export type CardMoment =
  | 'any'
  | 'site'
  | 'works'
  | 'waits'
  | 'full'
  | 'nobody'
  | 'paused'
  | 'cutOff'
  | 'burns'
  | 'spring'
  | 'summer'
  | 'autumn'
  | 'winter'
  | 'hungry'
  | 'rich';

export interface CardText {
  /** For somebody who sees it for the first time: what it is and what it does here. At most 30 words. */
  about: string;
  /** Who speaks, if it is not the thing itself: "The baker". */
  who?: string;
  /** Lines go round, so that none comes back before the others were heard. */
  says: Partial<Record<CardMoment, string[]>>;
  /** One true thing about Rome, at most 30 words. Its source stands in docs/voice/sources.md. */
  truth?: string;
}

/** A witness on open ground. The land keeps its own figures below the account. */
export const WEATHER_CARDS: Record<'river' | 'snow' | 'storm', CardText & { name: string }> = {
  river: {
    name: 'Low ground',
    about: `In some years the river reaches here in November. Allow ${FLOOD.floor} coins a floor for repairs to a home. A field gives a quarter more at the next harvest.`,
    who: 'A farmer',
    says: {
      any: [
        'I keep my seed in the house up there.',
        'My father cut that mark when the water was high.',
        'Put your foot here. You can feel the soft ground.',
        'We carry the sacks uphill. I chose that.',
        'I like the river better at this end of my field.',
        'The next row is yours. I stopped at the willow.',
      ],
      spring: [
        'I rub a little soil between my fingers before I sow.',
        'My daughter makes the holes. I drop the beans in.',
        'That long stick keeps the rows straight.',
      ],
      summer: [
        'Take the shady end. I shall be there soon.',
        'The bank stays cool under my bare feet.',
        'We eat here. The bread stays in the cloth.',
      ],
      autumn: [
        'I look at the steps by the water every morning.',
        'We carry the tools home at this time of year.',
        'See that line on the post? My son was that tall.',
      ],
      winter: [
        'I mend the baskets up at the house.',
        'The sun leaves this bank early.',
        'We count the seed twice. Once with the children.',
      ],
    },
  },
  snow: {
    name: 'Snow',
    about: 'Snow lies on the roofs and fields. Carts still run and work goes on. The thaw costs nothing.',
    who: 'A child',
    says: {
      any: [
        'Those little tracks go under the gate.',
        'I wrote my name. My brother walked through it.',
        'Wait. I want to be first across.',
        'The snow on my sleeve has gone through.',
        'Our dog has found his ball by smell.',
        'I can see who went out before me.',
      ],
    },
  },
  storm: {
    name: 'Wind in October',
    about: `Fishing boats wait a few days. A tree, a vine or higher ground within ${STORM.shelter} tiles shelters a home. New roof tiles cost the town up to ${STORM.most} coins.`,
    who: 'A fisher',
    says: {
      any: [
        'Hold that end while I tie this one.',
        'I can mend a net indoors.',
        'The gulls came up the street before the rain.',
        'I took the sail down. It still wants to go.',
        'My cup has filled itself again.',
        'We turn the little boats over first.',
      ],
    },
  },
};

/** Only while this merchant has grain aboard for the winter bargain. */
export const WINTER_CARD: CardText = {
  about: `This grain comes with the order for 2 years. The town pays ${CONTRACT.price} coins a load for what the stores can take.`,
  who: 'The grain merchant',
  says: {
    any: [
      'Count the sacks with me. Start at your end.',
      'This knot tells me which sacks are yours.',
      'Where shall I put the first one?',
      'My daughter wrote the price. I held the tablet.',
      'That sack has a patch. I put it there myself.',
      'Keep the cord. I have plenty.',
    ],
  },
};

/** Land, water, plants and animals that a player can point at. */
export type CardThing =
  | 'ditch'
  | 'intake'
  | 'fieldTrough'
  | 'vegetables'
  | 'vineRow'
  | 'oliveTree'
  | 'drainedLand'
  | 'river'
  | 'lake'
  | 'ford'
  | 'falls'
  | 'mountain'
  | 'hill'
  | 'meadow'
  | 'clay'
  | 'rocks'
  /** Stone in the land that a yard can cut, and what is left of it. */
  | 'rockField'
  | 'ironOre'
  | 'pit'
  | 'oak'
  | 'pine'
  | 'cypress'
  | 'olive'
  | 'reeds'
  | 'sea'
  | 'ground'
  | 'gate'
  | 'stone'
  | 'councilStone'
  | 'deer'
  | 'boar'
  | 'goat'
  /** The one that a family or a farm keeps. */
  | 'yardGoat'
  | 'hare'
  | 'heron'
  | 'duck'
  | 'dog'
  | 'sheep'
  | 'pig'
  /** Who came to the granary of Arretium, who saw it, and what was left there. */
  | 'snake'
  | 'snakeKeeper'
  | 'snakeMason'
  | 'snakeMother'
  | 'snakeNeighbour'
  | 'snakeSkin'
  /** Who held the barge at the quay, who saw it, and what is left of him there. */
  | 'harbourMan'
  | 'harbourWoman'
  | 'harbourKnot'
  | 'harbourLamp'
  /** Who came through the gate to the door with the smoke, who saw it, and what somebody put there. */
  | 'poet'
  | 'wolf'
  | 'wolfNeighbour'
  | 'wolfSmith'
  | 'wolfBowl'
  /** Who came over the pass to Comum, and what carries his casks. */
  | 'brewer'
  | 'beerMule'
  | 'donkey'
  | 'ox'
  | 'boat'
  | 'barge'
  | 'cart'
  /** Its card comes with the land of the north. */
  | NorthThing;

export const BUILDING_CARDS: Partial<Record<Kind, CardText>> = {
  ...GOD_CARDS,
  ...WAR_CARDS,
  ...WATER_CARDS,
  plot: {
    about:
      'A family needs a street to the gate, water and a food seller at the door. Pin a named family to follow them in the annals.',
    who: 'The neighbour opposite',
    says: {
      any: [
        "I learn a new family's names by listening on wash day.",
        'My little one wants a friend across the street.',
        "I'll lend a ladder to anyone who brings it back.",
        'A family first measures a room with its beds.',
        'I always introduce myself before I ask about the dog.',
        'A wall belongs to whoever wants to put a nail in it.',
      ],
      works: [
        'A doorstep is a good place to meet.',
        'There is room for a pot by the door.',
        'I keep this bit of street swept.',
        'My daughter looks for our name in the annals each year.',
      ],
      burns: [
        'Come across to us. Leave the bedding.',
        'Count the children again on this side.',
        'Our door is open. Bring them in.',
      ],
      spring: [
        'The swallows inspect our street in pairs.',
        'This is the month for washing blankets.',
        'Two doors open. The winter quarrel is over.',
      ],
      summer: [
        'The shade reaches this side after dinner.',
        'On hot nights I hear the other side turn over in bed.',
        'At night the stones are warmer than the beds.',
      ],
      autumn: [
        'I bring my ladder round before the rains.',
        'One grape vine can settle a quarrel between two windows.',
        'Their smoke tells me when to start supper.',
      ],
      winter: [
        'A winter cough carries right across the street.',
        "I warm the children's shoes by the fire.",
        'Wet footprints tell me which child came home last.',
      ],
      hungry: [
        'We have made one supper of what both houses had.',
        'She sent back the bowl washed and still warm.',
        'I hear them scraping the bottom.',
      ],
      rich: [
        'Our street can afford a knocker now. We used to use a stone.',
        'They want a bigger window. I shall have to dress earlier.',
        "Even the dog's bowl has a painted rim.",
      ],
    },
  },
  well: {
    about:
      'Families walk up to 6 steps for well water. A well usually serves 10 floors. In a dry summer it can serve fewer.',
    who: 'A woman with a jar',
    truth: 'Before its first aqueduct, Rome drew water from wells and springs as well as the Tiber.',
    says: {
      any: [
        'I tie a knot where my daughter can reach.',
        'Lower it gently. My wrists remember every drop.',
        'I learn more waiting here than my husband learns at the market.',
        'Listen for the little slap at the bottom.',
        'I fill mine only as far as the crack.',
        'This shoulder going. The other coming home.',
      ],
      site: [
        'We shall find out how deep tomorrow.',
        'The first earth came up dry.',
        'I brought a jar too soon.',
      ],
      works: [
        'Hear that splash. Now pull.',
        'I let the rope run between two fingers.',
        'There is a trick to lifting it without a bath.',
      ],
      waits: [
        "I'll give the last drops time to settle.",
        'Too many jars ahead of mine.',
        "I'll try the next street for water.",
      ],
      cutOff: [
        'We need a way in with the jars.',
        'I can see the rope from the end of our street.',
        'Put a path where my feet used to go.',
      ],
      paused: [
        "I've tied the bucket up for now.",
        'My daughter took the jar somewhere else.',
        'The rope will have a dry day.',
      ],
      spring: [
        'The handle smells of wet wood.',
        'A bird has stolen fibres from my rope.',
        'Spring mud keeps a very good count of feet.',
      ],
      summer: [
        'I come before the sun reaches the rim.',
        'The first cup goes straight over my head.',
        'My girl puts both arms round the cool jar.',
      ],
      autumn: [
        'A wet leaf fits so neatly over the mouth.',
        'I know whose vines hang over this street by the leaves.',
        'The mud pulls at a full jar.',
      ],
      winter: [
        'I put a scrap of wool round the handle.',
        'Cold rope bites.',
        'The walk back warms one side of me.',
      ],
      hungry: [
        'I take water home for a thin soup.',
        'Our pot still takes the same amount of water.',
        'I let the grain swell as long as it likes.',
      ],
      rich: [
        'New jars all the way down the street.',
        'My sister has a jar just for flowers.',
        'They want a carved stone round the mouth.',
      ],
    },
  },
  fountain: {
    about:
      'Water comes from the Old conduit or an aqueduct. Families can walk 6 steps to it. One fountain can serve many more floors than a well.',
    who: 'The jar mender',
    truth:
      "Frontinus counted water for Rome's public basins separately from water for fountains built for show.",
    says: {
      any: [
        'A jar cracks where you set it down.',
        'Give me the pieces. Even the little one.',
        'I hear a bad handle before I see it.',
        'I mend one side. They chip the other on the way home.',
        'Some people leave a thumb under the lip. Sensible.',
        'My best work holds water.',
      ],
      site: [
        'That stone needs a smooth edge for the pots.',
        'They have left a place for the pipe.',
        'I measured the gap with my tallest jar.',
      ],
      works: [
        'The sound changes just before a jar spills.',
        "See the little jet between my fingers. There's the crack.",
        'Hold the neck a little lower in the stream.',
      ],
      waits: [
        'A basin alone will not fill a cup.',
        'Listen at the pipe. Very little to hear.',
        "I'll try my patch when there's water to spare.",
      ],
      cutOff: [
        'No street for people with heavy jars.',
        "There's a basin here if we can reach it.",
        'Our street ends a few jars short.',
      ],
      paused: [
        'I put the cups away when they stopped it.',
        'For once I can hear the man opposite.',
        'We shall try that patch when the water comes again.',
      ],
      spring: [
        'The first warm day brings out all the cracked pots.',
        'A nest of twigs in the crook of the pipe.',
        'Green grows first in the joins.',
      ],
      summer: [
        'Hot clay cools against your hip.',
        'A wet sleeve lasts half a street today.',
        'One boy comes with a cup and goes home soaked.',
      ],
      autumn: [
        'Rain shows every hollow in the paving.',
        'Two leaves can stop a very small pipe.',
        'A chipped cup catches the first rain.',
      ],
      winter: [
        'I rub the cold from my fingers before I start.',
        'The birds come looking for a drink too.',
        'A wet knee stays wet till supper.',
      ],
      hungry: [
        'I mend cooking pots for a promise now.',
        'She asked me to save even the smallest cup.',
        'I can make a broken bowl sound again. I cannot fill it.',
      ],
      rich: [
        'A silver cup came here today. I had nothing to do.',
        'Paint inside the jar now. Even the water gets a picture.',
        'They pay for a patch that nobody can see.',
      ],
    },
  },
  shrine: {
    about:
      'A small place for prayer. Neighbours walk here from nearby homes. A keeper tends the shrine and helps care for offerings close by.',
    who: 'A keeper of lamps',
    truth: 'A shop shrine at Pompeii honoured the household gods alongside the gods of trade and wine.',
    says: {
      any: [
        'She comes here on her way to see her son.',
        'A wick should stand no higher than my nail.',
        'The smallest lamp is the hardest to clean.',
        'When my brother comes to pray I go and fetch more oil.',
        'The same hand brings the oil each time.',
        'I put the little cups within reach.',
      ],
      site: [
        'Leave the ledge wide enough for a cake.',
        'Someone brought oil before the walls were up.',
        'You can already see where the lamp will sit.',
      ],
      works: [
        'A quiet flame. That will do.',
        'One woman comes every day with the same request.',
        'I turn the black side of the lamp to the wall.',
      ],
      waits: [
        'I keep a little oil back for days like this.',
        'The lamp can wait a while.',
        'I shall come back when they are ready.',
      ],
      nobody: [
        'The wick has curled right over.',
        'The lamps need someone to trim the wicks.',
        'Dust lies even in the little cups.',
      ],
      paused: [
        'For now the lamps stand upside down.',
        'I have wrapped the cups until we start again.',
        'My hands still smell of oil.',
      ],
      cutOff: [
        'Her usual street no longer brings her here.',
        'No way in from the street with the oil.',
        'They stop at the gap and say their prayers there.',
      ],
      spring: [
        'A child offered the first flower. Root and all.',
        'Oil pours easily again.',
        'Birds come to collect the old wicks.',
      ],
      summer: [
        'We move the oil out of the sun.',
        'A fly kept one whole family here through their prayers.',
        'I like the long light after supper.',
      ],
      autumn: [
        'The first nuts make a little hill on the ledge.',
        'I save the dry husks for lighting.',
        'A storm brings people here who usually walk past.',
      ],
      winter: [
        'My hands leave warm patches on the cup.',
        'At dusk a flame shows from the far door.',
        'The oil thickens in the cold.',
      ],
      hungry: [
        'A woman came empty-handed. I made room for her.',
        'He asked for enough to last until the field is cut.',
        'They leave the cakes at home this month.',
      ],
      rich: [
        'Gold round the rim. It holds the usual spoon of oil.',
        'One family offers a lamp for each child.',
        'The new cups came wrapped in wool.',
      ],
    },
  },
  baths: {
    about:
      'People walk here to bathe. The baths need workers and water from the Old conduit or an aqueduct. In towns that use fuel, keep wood close by.',
    who: 'The keeper of clothes',
    truth: 'Vitruvius describes a test below the heated floor. A ball should roll back towards the furnace.',
    says: {
      any: [
        'Show me the other sandal. I can find its friend.',
        'I know the judge by the old darn in his cloak.',
        'Three men claim that belt. Only one can fasten it.',
        'Tie your purse inside your tunic.',
        'People come out singing much better than they went in.',
        'Somebody always forgets a comb.',
      ],
      site: [
        'I asked for pegs. They gave me a wall.',
        'The carpenter has remembered short people this time.',
        'A dry room for clothes. That was my one request.',
      ],
      works: [
        'A little steam follows each man through the door.',
        'The best news comes out with the last bather.',
        "That's yours. I recognised the patch.",
      ],
      waits: [
        'No warmth yet. Keep your cloak on.',
        'I would give it a little longer before undressing.',
        'Plenty of pegs today.',
      ],
      nobody: [
        'No one here to mind your clothes.',
        "The keeper's peg is bare too.",
        'Nobody here to heat the rooms.',
      ],
      paused: [
        'I took down the last wet towel.',
        'The baths are shut for now. I still have a belt.',
        'No clothes to sort until we open again.',
      ],
      cutOff: [
        'A street to the baths would bring my customers back.',
        'I see them looking for the way in.',
        'No dry walk to our door now.',
      ],
      burns: [
        'Leave the clothes where they hang.',
        "I saw him come out. He's across the street.",
        'Keep clear of the roof. Take my cloak.',
      ],
      spring: [
        'Short sleeves again. I can fit two to a peg.',
        'The mud comes in on their heels.',
        'I can air the winter cloaks outside.',
      ],
      summer: [
        'One thin fold of cloth. Easy to lose.',
        'A man once came in just to be cool.',
        'My hands smell of oil by noon.',
      ],
      autumn: ['Shake the rain out first.', 'I hang wet wool well apart.', 'The rain is here again.'],
      winter: [
        'My rule is the heaviest coat gets two pegs.',
        'The trick is getting them to come out.',
        'He had his boots warmed while he washed.',
      ],
      hungry: [
        'A belt needs another hole. I lend him my awl.',
        'They speak of nothing but the price of grain.',
        'Nobody leaves a crust in a pocket now.',
      ],
      rich: [
        'I keep a second shelf for rings.',
        'Purple has to hang up like any other colour.',
        'The newest cloak has a cloak of its own.',
      ],
    },
  },
  food: {
    about:
      'Sellers fetch food and walk a round to nearby doors. Check that the round passes each home and the shop has food to spare.',
    who: 'The basket maker',
    truth: 'In Pompeii some shop counters had large jars set into them.',
    says: {
      any: [
        'Bread wants a wide bottom. Fish wants a lid.',
        'I know the longest round by the worn handles.',
        'Leave that split cane to me.',
        'I weave the strap to fit her shoulder.',
        'A loaf should come out the shape it went in.',
        'The first basket I made would only stand against a wall.',
      ],
      site: [
        'A hook here will keep the baskets off the earth.',
        'They measured the doorway with a loaded basket.',
        'The counter comes up to my elbow.',
      ],
      works: [
        'Hear her turn the corner. Now listen to the doors.',
        'The empty baskets come back one inside another.',
        'She can lift the latch with either elbow.',
        'One more fish for the top floor. I left room in the basket.',
      ],
      waits: [
        'An empty basket came back empty.',
        'She keeps looking from the shelf to the street.',
        'A round needs food at this end and doors at the other.',
      ],
      nobody: [
        'All the straps hang straight down.',
        'No seller has taken a basket.',
        'The neighbours came to see who would come.',
      ],
      paused: [
        'I can mend the handles while the shop is shut.',
        'No round from this door for now.',
        'The baskets are back on their hooks.',
      ],
      cutOff: [
        'A missing bit of street has stopped a whole round.',
        'Her basket goes no further than the break in the street.',
        'That gap is too wide for a loaded basket.',
      ],
      burns: [
        'Get the baskets away from the sparks.',
        'Use the back way out. The front is alight.',
        'The reed caught first. Stand well back.',
      ],
      spring: [
        'New willow bends without a sound.',
        'I let the spring rain soften a stiff handle.',
        'I weave outside again.',
      ],
      summer: [
        'We lay wet leaves over whatever spoils first.',
        'Dust sticks to the bottom of every loaf.',
        'A strap leaves a red line in this heat.',
      ],
      autumn: [
        'I weave tighter for the small dry beans.',
        'Rain makes the baskets heavy.',
        "I cut long rods for next year's handles.",
      ],
      winter: [
        'I wrap wool round the grips.',
        'Steam used to rise from her basket on mornings like this.',
        'Frost makes a thin cane snap.',
      ],
      hungry: [
        'A woman asked me how much a handful weighs.',
        'The small baskets have come out again.',
        'He comes to the door before she calls.',
      ],
      rich: [
        'They want handles dyed to match the doors.',
        'One basket for bread. A second just for the cloth under it.',
        "The baker's wife orders hers by the dozen.",
      ],
    },
  },
  goods: {
    about:
      'A seller brings pottery to homes on a round. Where families need cloth too, this shop can bring both.',
    who: "The shopkeeper's sister",
    truth: 'Pottery from Arretium reached forts in northern Europe.',
    says: {
      any: [
        'I wrap the cups. He takes the credit.',
        'See how the rims fit inside each other.',
        'That little dish is for the stones from olives.',
        'I put a rag between the good ones.',
        'I know when my brother comes home by the rattle.',
        'The high shelf is for things our nephew likes.',
      ],
      site: [
        'My brother wants the counter facing the light.',
        'A shelf that tips forwards is a costly shelf.',
        "I've come to count the hooks.",
      ],
      works: [
        'The plates go out in pairs under his arm.',
        'I can tell a sale from a break by his walk.',
        'He taps twice on each door with his ring.',
      ],
      waits: [
        'He has the wrapping ready. That is all.',
        'I keep going to look down the street for him.',
        'A shelf of samples will not fill a round.',
      ],
      nobody: [
        'Nobody has lifted the latch from inside.',
        'The bell at the door rings for the wind.',
        'A seller is wanted here.',
      ],
      paused: [
        'He asked me to cover everything till he opens.',
        'We put the best things away for now.',
        'A rest for our ears as well.',
      ],
      cutOff: [
        'Without a street he cannot take the plates round.',
        'His customers are on the far side of that gap.',
        "There's no path for the cart to our door.",
      ],
      burns: [
        'Leave the plates. Get clear of the shutters.',
        'Smoke is coming through the shelves.',
        "He's out. I have hold of his sleeve.",
      ],
      spring: [
        'I wipe the winter dust from the bowls.',
        'Every wedding wants a different flower painted inside.',
        'The light shows the scratches again.',
      ],
      summer: [
        'Soft cheese slides about on a warm dish.',
        'We hang a mat against the sun.',
        'He waits in the shade between doors.',
      ],
      autumn: [
        'Rain makes a parcel twice as heavy.',
        'They come to match the bowl they broke at harvest.',
        'A new jug for the first oil.',
      ],
      winter: [
        'A thick cup keeps the fingers warm.',
        'The wool feels better than it did in June.',
        'I can wrap a parcel in the dark.',
      ],
      hungry: [
        'We are lending out our largest pot for soup.',
        'Nobody asks for the little dishes now.',
        'She wanted one bowl big enough to share.',
      ],
      rich: [
        'A man asked for a plate to stand his plate on.',
        'They send a scrap of wall paint to match.',
        'My brother has begun to say our name more slowly.',
      ],
    },
  },
  yard: {
    about:
      'Builders walk up to three rounds from this yard. Homes ask for bread now, and not for builders. Remove gives all its coins back.',
    who: 'A mason',
    says: {
      any: [
        'Give me the straight end of the string.',
        'A door tells you when a wall moves.',
        'I keep chalk behind this ear.',
        'I tap twice. The second time the owner listens.',
        "That plumb line was my mother's wedding gift.",
        'I can tell you which corner your bed stands in.',
      ],
      site: [
        'Put the long ladder flat before you lift that beam.',
        'The first wall at our yard had better be straight.',
        'I have scratched the height on that post.',
      ],
      works: [
        'You can follow us by the little white crosses.',
        'The last house needs a longer ladder.',
        'We start with the doors that stick.',
      ],
      waits: [
        'Give us a round. We can find our own cracks.',
        'Show us the doors you want us to check.',
        'My boots are clean. We need a street to look after.',
      ],
      nobody: [
        'Plenty of ladders. Nobody to put a foot on one.',
        'A yard like this wants six of us.',
        'The line hangs where we left it.',
      ],
      paused: [
        "They've called us off the rounds.",
        'I can set my own door straight for once.',
        'The tools are all back till we start again.',
      ],
      cutOff: [
        'We cannot take a ladder across that gap.',
        'Our yard has lost the way to its houses.',
        'A street first. The repairs come after.',
      ],
      burns: [
        'Leave the ladder. The top has caught.',
        'Move out from under that beam.',
        'Keep that corner clear for the watch.',
      ],
      spring: [
        'Rain finds work for us.',
        'I test the plaster where the winter wet got in.',
        'I like the smell of new lime.',
      ],
      summer: [
        'Wet the brick before you spread the mortar.',
        'The ladder is cool on the wall side.',
        'My chalk runs down my face by dinner.',
      ],
      autumn: [
        'Rain comes sideways through the loose tiles.',
        'Clear the gutters before the first storm.',
        "I find a summer's worth of nests up there.",
      ],
      winter: [
        'I feel for a draught with the back of my hand.',
        'Those cracks are easy to find now.',
        'Short light. Start at the highest roof.',
      ],
      hungry: [
        'A loose roof can wait while they find supper.',
        'I share my bread with the lad on the ladder.',
        'I take bread home for the boy who usually brings mine.',
      ],
      rich: [
        'They pay me to hide a perfectly good repair.',
        'White plaster over white plaster. As you please.',
        "I've been asked to make a new wall look old.",
      ],
    },
  },
  watch: {
    about:
      'A Watch post sends men on up to two rounds. A visit can put out a fire. Keep a way open to the roofs at risk.',
    who: 'The watchman',
    truth: 'From 6 CE, Rome had a force called the vigiles to watch for fires at night.',
    says: {
      any: [
        "I learn the dogs' names first.",
        'Smoke from damp wood stays low in the street.',
        'A loose shutter can sound just like a boot.',
        'I like the hour when the bakers wake.',
        'My wife leaves a lamp for me. I ask her not to.',
        'You see more if you stand still a little.',
      ],
      site: [
        'From this corner I can see two rows of eaves.',
        'Leave room beside the door for the buckets.',
        'They are measuring the beam over my head.',
      ],
      works: [
        'I call softly where the baby sleeps.',
        'I pass the same roof coming back. I always look again.',
        'One lamp upstairs. I walk softly there.',
      ],
      waits: [
        'We need a round past those roofs.',
        'Draw us a round. Start with the crowded street.',
        'No roofs to check until we have our way marked.',
      ],
      nobody: [
        'No boots under the bench. No watch tonight.',
        'Someone must take the first turn.',
        'The lantern hangs cold by the door.',
      ],
      paused: [
        'The rounds from here have stopped for now.',
        'I left word with the people next door.',
        'I still wake at the same hour.',
      ],
      cutOff: [
        'This street ends before my watch can begin.',
        'We need a way from here to the houses.',
        'I can see the roofs. I cannot reach them.',
      ],
      burns: [
        'Our own roof. Clear the doorway.',
        'Stand away from the post. Pass the water along.',
        'Everyone out of the watch room.',
      ],
      spring: [
        "I know the frogs have started when I can't hear my boots.",
        'The mornings come a little sooner now.',
        'Spring wind takes sparks a long way.',
      ],
      summer: [
        'A warm roof at midnight is worth a second look.',
        'I smell burnt straw long before I see it.',
        'Water close to a house matters now.',
      ],
      autumn: [
        'Wind moves the smoke across my round.',
        'One good rain in November eases my mind.',
        'Wet leaves on the steps. Mind your heel.',
      ],
      winter: [
        "You can see the baker's breath before he opens the shutters.",
        'On cold nights I count the chimneys twice.',
        'I warm a hand round the lamp.',
      ],
      hungry: [
        'More lamps go out before the supper hour.',
        'People ask me when the grain cart passed.',
        'I stop where they are sharing broth.',
      ],
      rich: [
        'A second bolt on every door in this street.',
        'They have paid for a bronze handle on our bucket.',
        'Even at night you can see the new paint.',
      ],
    },
  },
  store: {
    about:
      "Carts and porters bring goods here. Workshops fetch what they need. Check the store's orders and spare room if a load will not move.",
    who: 'The tally clerk',
    truth: 'At Ostia a building for grain measurers stood near a riverside granary.',
    says: {
      any: [
        'I can read a load of clay on a clean floor.',
        'The short strokes mean it went out.',
        'I never lend this bit of chalk.',
        'My helper can tell two potters apart by their marks.',
        'You can count pots by sound if you know the driver.',
        'A mouse walked through the wet clay. I counted him once.',
      ],
      site: [
        'I want a door at least a cart wide.',
        'The shelf marks start here.',
        'They let me draw the first line on the wall.',
      ],
      works: [
        'That load was promised before it came in.',
        'I rub out a mark as the wheel crosses the sill.',
        'He signs with his thumb. I know the print.',
      ],
      waits: [
        'Look at the orders before you blame the driver.',
        'I have room on my slate for the next arrival.',
        'The cart has yet to put a mark on this floor.',
      ],
      full: [
        'The last load stands where I used to sit.',
        "You'll have to take something out first.",
        'I could find room for a spoon.',
      ],
      nobody: [
        'Nobody here to sign for a load.',
        'All the chalk is in the box.',
        'A cart cannot unload itself.',
      ],
      paused: [
        'I drew a line under the last entry.',
        'Nothing comes in while the doors are shut.',
        'My sums may stay right till tomorrow.',
      ],
      cutOff: [
        'The orders are clear. The street is missing.',
        'A wheel track ends well short of this door.',
        'No way to the gate with a load.',
      ],
      burns: [
        'My list is outside. Leave the loads.',
        'Smoke above the shelves. Get back.',
        'Keep the doors clear for the watch.',
      ],
      spring: [
        'A little sun shows up every muddy wheel.',
        'Swallows put a shelf of their own under the roof.',
        'Fresh chalk goes soft in spring rain.',
      ],
      summer: [
        'I can write my whole account in the dust.',
        'Nothing dries faster than the clay on a cart wheel.',
        'I count in the shade of the door.',
      ],
      autumn: [
        'A wet cord makes a tighter bundle.',
        'I know the drivers by the mud they bring.',
        'We check the roof before the first downpour.',
      ],
      winter: [
        'I leave a thumb free to hold the chalk.',
        'Short days give me long evenings with the sums.',
        'A cold floor keeps a clerk on his feet.',
      ],
      hungry: [
        'The granary clerk and I compare our lists each evening.',
        'I would give a shelf of bowls for one of grain.',
        'Nobody asks after the cloth today.',
      ],
      rich: [
        'The council sent a man to count my marks.',
        'Two clerks now. We take turns finding the mistake.',
        'They have given me a slate for each shelf.',
      ],
    },
  },
  kiln: {
    about:
      'Workers fire clay with wood to make pottery. Leave space for it in a store. Smoke spoils the air near homes.',
    who: 'The potter',
    truth: "One bowl from Arretium bears its maker's name inside a tiny footprint.",
    says: {
      any: [
        'I make the handle a little bigger than my own hand.',
        'A wet thumb will hide most mistakes until the firing.',
        'My daughter makes one ear on every cup a little higher.',
        "Turn it over. That's where we sign.",
        'The first bowl of the day is usually mine to keep.',
        'A plate should sit still when you chase a pea.',
      ],
      site: [
        'Keep that opening low. I have to see the fire.',
        'I asked them to leave a gap behind the kiln.',
        'They are making the roof before we make the tiles.',
      ],
      works: [
        'Look through here. That colour is nearly right.',
        'I stay till the last patch of black burns away.',
        'I wait for the glow to reach the back row.',
      ],
      waits: [
        'Before we light it I count the wood and the clay.',
        'See which pile is short by the door.',
        'The cart will have to come before we can fire.',
      ],
      full: [
        'A tower of plates is a poor neighbour for an elbow.',
        'The store must make room for this firing.',
        'We cannot stack another cup under that roof.',
      ],
      nobody: [
        'Nobody here to watch a flame.',
        'The wheel is clean right down to the centre.',
        'Ten people make a firing. I cannot do it alone.',
      ],
      paused: [
        'The kiln has leave to cool.',
        'They stopped the work. I put my thumb through a bowl.',
        'A rest at last for my left foot.',
      ],
      cutOff: [
        'Clay on a cart needs a street to get here.',
        'No way through with a load of plates.',
        'We need our street back before the next firing.',
      ],
      burns: [
        'The roof has caught. That smoke is from above the kiln.',
        'Get outside. The rafters are alight.',
        "Leave the pots and go. I'll count people.",
      ],
      spring: [
        'A damp day lets me finish both handles.',
        'I press new leaves into a little spare clay.',
        'Every spring I try a thinner rim.',
      ],
      summer: [
        'A pot dries faster than I can put ears on it.',
        'The wheel leaves a smooth ring on my bare heel.',
        'I go to the fire for a little shade.',
      ],
      autumn: [
        'All the oil jars come back for lids.',
        'A wet log hisses before it burns.',
        'We dry the cups under cover now.',
      ],
      winter: [
        'I keep the clay under an old cloak.',
        "I've warmed one side. Now I turn the other to the heat.",
        'Neighbours find reasons to visit a potter in winter.',
      ],
      hungry: [
        'He asked for a deeper bowl to make broth in.',
        'We make the small cooking pots first now.',
        'I would sooner send the cart for grain.',
      ],
      rich: [
        'A man wants his face inside a bowl. He eats alone.',
        "Even the dog's dish must have a border.",
        'They pay for the same plate twice if I paint a fish.',
      ],
    },
  },
  family: {
    about:
      "Your family's house has its own kiln. It holds grain as well as supplies for pottery. Give the carts a street to the gate.",
    who: "The potter's aunt",
    truth: 'Workshops at Arretium sent their tableware far beyond Italy.',
    says: {
      any: [
        'His first cup is up there. We keep buttons in it.',
        'I knew him when he could sit inside that jar.',
        'The best room has always gone to the clay.',
        "Sit down. I'll find a chair under something.",
        'He signs every bowl and forgets to sign his letters.',
        'I painted the lamp before he had a stamp.',
      ],
      works: [
        'I can tell from his shoulders how the firing went.',
        'The floor shakes when he gets the wheel going.',
        'He hums through the easy part. Listen now.',
      ],
      waits: [
        "He's already worn a little path looking for the cart.",
        "He counted the wood. Now he's gone to check the clay.",
        'We can set out the boards while we wait.',
      ],
      full: [
        'The last firing has moved into my bedroom.',
        'One more plate and we shall eat outside.',
        'Find room in the store. I want my table back.',
      ],
      nobody: [
        'Everyone has work elsewhere. Even the boy who sweeps.',
        "I could turn the wheel. I can't run the kiln alone.",
        'The cups wait on their boards for hands.',
      ],
      paused: [
        'He was told to stop. He is taking it quite well.',
        'I put a cloth over the clay for later.',
        'For once the wheel and I are both still.',
      ],
      cutOff: [
        'That street used to take our pots all the way out.',
        'Our cart has nowhere to go from here.',
        'Make a way for us to reach the gate again.',
      ],
      spring: [
        'His first mark in wet clay this year was a sneeze.',
        'I spread the boards out to dry.',
        'A swallow comes each year to steal our clay.',
      ],
      summer: [
        'I shade the new bowls with an old sheet.',
        'He eats his dinner on the cool side of the house.',
        'You can smell hot tiles from the gate.',
      ],
      autumn: [
        'I put the cracked jars out to catch the rain.',
        'He saves one good dish for the first figs.',
        'Leaves stick to the damp clay.',
      ],
      winter: [
        'I sew by the mouth of the kiln when I can.',
        'His hands need a warm bowl before they make one.',
        'I remember a winter when that door was a blanket.',
      ],
      hungry: [
        'Take the grain before you take a single pot.',
        'I can make the soup go a little further.',
        'We saved some for the families at the gate.',
      ],
      rich: [
        'They want to see where he grew up. I show the floor.',
        "We've enough for a new stool. He wants a second wheel.",
        "I saw our stamp on a dish we couldn't afford.",
      ],
    },
  },
  // Who speaks changes with the house: see HOUSE_VOICES and HOUSE_WHO in elite.ts.
  elite: {
    about:
      'The family brings no hands. It takes food, plates, cloth, wine and oil from our stores and pays tax. Once a year one house gives something back.',
    who: 'Lygdus, who keeps the door',
    truth: 'Somebody who was not free could put coins aside. By law they still belonged to the owner.',
    says: {
      any: [
        'I know everybody who came. Nobody asks who I am.',
        'I save the small coins. He holds the jar, not I.',
        'The dog and I share this doorway. He has the mat.',
        'My room has no window. I ask about it every spring.',
        'Knock twice. She thinks that one knock is the wind.',
        'I was sold with my brother. They took him to another town.',
      ],
      site: [
        'They want the wall straight and the garden round.',
        'I carry the lime. My father carries the plan.',
        'Mind the rope. This will be the dining room.',
      ],
      works: [
        'The first ones came before the sun. I let them sit.',
        'I hold the door open with my foot and the lamp with my hand.',
        'I say who is there. After that I am a wall.',
      ],
      waits: [
        'The pegs are in. I have heard of a family.',
        'I pull the weeds out along the rope.',
        'Somebody rich asked me where the baths are.',
      ],
      nobody: [
        'They took Nebris along. Nobody asked her.',
        'I open the shutters on dry days.',
        'I still set out one cup. It is mine.',
      ],
      paused: [
        'Nobody comes in today.',
        'I have shut one half of the door.',
        'The house sleeps, and I sit up.',
      ],
      cutOff: [
        'The guests came through the mud and asked for a towel.',
        'I can see the street from here. It cannot see us.',
        'The carter shouted from the other side of the field.',
      ],
      spring: [
        'The rain runs into the court. I like the sound.',
        'She wants the winter cloaks out on the roof.',
        'A guest left his hat. It has been here since March.',
      ],
      summer: [
        'The step is warm until midnight. I sit there.',
        'I put water on the floor before the guests come.',
        'They sleep at noon. I know every fly by name.',
      ],
      autumn: [
        'I sweep the leaves. He asks where the leaves went.',
        'The oil is new. The whole house smells of it.',
        'It gets dark before the last guest finds his shoes.',
      ],
      winter: [
        'The fire is in there, and the door is out here.',
        'I stand behind the curtain when the wind turns.',
        'My hands know the bolt without a lamp.',
      ],
      hungry: [
        'They ask at the kitchen door now. The cook gives crusts.',
        'I ate today. I did not say so in the street.',
        'I leave the basket on the step and look away.',
      ],
      rich: [
        'He bought a chair that nobody may sit on.',
        'I open the door for men who owned nothing last year.',
        'There are lamps in rooms where nobody is.',
      ],
    },
  },
  patron: {
    about:
      'The family pays no tax here. Bring wine and oil each year. They may help pay for a covered walk at a public building.',
    who: 'The keeper of the house',
    says: {
      any: [
        'The door has two leaves. We open one.',
        'He wants his name in stone. I want a new broom.',
        'I keep the key to the cellar on a string.',
        'I still have the key to the old house.',
        'There are more cups than chairs. That is wise.',
        'One guest always brings his brother.',
      ],
      site: [
        'The garden wall goes up first. We have a goat.',
        'The mason has left a place for the name.',
        'They measured the door twice. The couch is long.',
      ],
      works: [
        'I count the jars. She counts the guests.',
        'The oil is here. Leave the wine in the shade.',
        'The last man at the table takes the lamp.',
      ],
      waits: [
        'I can hear a cart. It has gone past.',
        'I have washed the cups twice now.',
        'We have room in the cellar.',
      ],
      paused: [
        'I have put the good cups away.',
        'The table is under a cloth.',
        'I shall oil the hinges while it is quiet.',
      ],
      cutOff: [
        'Where do you expect the cart to come in?',
        'A path will do for me. The mule needs a street.',
        'The carter has asked me to draw him a street.',
      ],
      spring: [
        'A swallow came in with the first guest.',
        'The rain has washed the dust off the letters.',
        'We eat in the garden again.',
      ],
      summer: [
        'By noon the whole street wants our shade.',
        'The stone bench is too hot to sit on.',
        'We cool the wine in a wet cloth.',
      ],
      autumn: [
        'There are grape skins all over the step.',
        'I put the new jars behind the old ones.',
        'The leaves blow in faster than I sweep.',
      ],
      winter: [
        'My cloak is still wet from yesterday.',
        'The guests have brought half the mud in town.',
        'Leave the wet cloaks by the door.',
      ],
      hungry: [
        'We cut the bread a little thinner now.',
        'I sent the cook out early for bread.',
        'The bread came late. Nobody left a crumb.',
      ],
      rich: [
        'He has ordered another line of letters.',
        'We have a cup now for the brother too.',
        'Even the dog has a painted bowl.',
      ],
    },
  },
  goldWasher: {
    about:
      'In winter up to eight free people wash gold from the sand. A changer weighs the dust each month. The water below runs brown while they work.',
    who: 'A woman with a wooden bowl',
    truth:
      'Pliny names the Po among the rivers with gold dust. He also tells how washers burned a shrub and washed its ash.',
    says: {
      any: [
        'It is never a lump. It is a line, as thin as a hair.',
        'My knees know this stream better than my eyes.',
        'You throw away everything, and then you look at what is left.',
        'He scrapes, I look. We do not change places.',
        'My grandmother washed here. She found enough for one ring.',
        'The changer blows on it before he weighs. I hold my breath too.',
      ],
      site: [
        'Four posts and some reed. It has to stand until March.',
        'They set the trough by eye. Then the water told them.',
        'We cut the heather before the snow does.',
      ],
      works: [
        'Do not talk now. It is nearly there.',
        'The heather holds what the water would take.',
        'The fire goes out, and then we wash the ash.',
        'Take the sand from the bend. The stream has sorted it for us.',
      ],
      waits: [
        'The trough is dry. A wagtail sits in it.',
        'We come back when the water is low and we are not needed.',
        'The flood has to bring new sand first. It takes its time.',
      ],
      paused: [
        'They told us to let the stream run clear.',
        'My bowl is at home. We eat beans from it.',
        'I still look at the bend when I go past.',
      ],
      cutOff: [
        'The changer will not walk through a field with his scale.',
        'A path would do. We carry very little.',
        'Come round by the bank, and mind the brambles.',
      ],
      spring: [
        'The snow comes down as water. Nobody stands in that.',
        'The river works now. It brings us sand.',
        'I am back in the beans. They are warmer.',
      ],
      summer: [
        'The children look for gold. They find frogs.',
        'The heather flowers. I know what it is for.',
        'I put my feet in the water, for nothing at all.',
      ],
      autumn: [
        'The stream is falling. You can count the stones.',
        'He mends the trough. I look for my thick socks.',
        'One more harvest day, and then the cold work.',
      ],
      winter: [
        'We stand near the fire in turns.',
        'My hands are red until March.',
        'Ice in the bowl this morning. I washed that out first.',
      ],
      hungry: [
        'I looked for a yellow line and thought of an egg.',
        'You cannot bake it. I have thought about it.',
        'We go home earlier. There is no strength in us.',
      ],
      rich: [
        'A lady asked for the dust itself. The changer said no.',
        'They have coins enough. They still ask how much today.',
        'Somebody bought new boots for all eight of us.',
      ],
    },
  },
  mint: {
    about:
      'Six people strike the small bronze of the town here, once. It ends the shortage of small change. In a new town they can strike silver after it.',
    truth:
      'A small bronze coin of Paestum, probably from the time of Augustus, names the two men in charge of the town.',
    who: 'The die cutter',
    says: {
      any: [
        'I cut it the wrong way round. On the coin it is right.',
        'Give me a thing with one line that everybody knows.',
        'My eyes are good for one more town.',
        'I press it into wax first. Then I am sorry in wax.',
        'They all want it larger. The coin has an edge.',
        'I sign none of them. Look at the feet, there you find me.',
      ],
      site: [
        'I sit on the box with the dies until there is a roof.',
        'Put the furnace where the wind does not find my candle.',
        'The anvil came first. Nobody wants to move it twice.',
      ],
      works: [
        'One holds, one strikes. They have to like each other.',
        'The first hundred went back into the pot.',
        'Listen. A good one rings, a bad one says tock.',
      ],
      waits: [
        'The dies are in the chest, wrapped in an oiled rag.',
        'The furnace is cold. A cat has understood it.',
        'I am paid. I stayed to see the first one spent.',
      ],
      nobody: [
        'Two dies, one hammer, and nobody to lift it.',
        'The bronze waits. It is good at that.',
        'I can cut. I cannot also strike.',
      ],
      paused: [
        'We covered the pot. The picture keeps half a face for now.',
        'They told us to stop between two blows.',
        'I sharpen the small tools and count the large ones.',
      ],
      cutOff: [
        'Bronze is heavy. Nobody carries it over a field.',
        'The striker walks round by the gate. He is late, and right.',
        'A mint without a street is a warm shed.',
      ],
      spring: [
        'Good light until supper. I cut the small lines now.',
        'Rain on hot bronze makes it look old. I like that.',
        'A child asked which one is the first. This one is.',
      ],
      summer: [
        'We pour before the sun comes over the wall.',
        'My hand slips. I cut one line too many.',
        'Nobody stands at the furnace who can stand at the scale.',
      ],
      autumn: [
        'The light goes at the moment when I see it best.',
        'Dry leaves start a furnace in no time.',
        'I dreamed of the back side. There is still room on it.',
      ],
      winter: [
        'Everybody visits us now. We have the warm pot.',
        'My fingers wake up at noon.',
        'Two lamps and a bowl of water give me the light of three.',
      ],
      hungry: [
        'They ask what one coin will buy. I cut more quietly.',
        'The striker sat down after ten blows.',
        'We shared my bread by weight. We have a scale.',
      ],
      rich: [
        'A man offered silver to be on it. Petronius sent him home.',
        'They want the other side finer as well.',
        'Somebody wants one with a hole, for his daughter.',
      ],
    },
  },
  clerks: {
    about:
      'Four people keep the tax books of 1,200 neighbours here. Usual taxes come in without them. A heavy tax needs a name, a street and a number for every door.',
    truth: 'Dio writes that in 43 BCE senators had to pay for every roof tile of their houses in Rome.',
    who: 'The clerk',
    says: {
      any: [
        'I count tiles. The dog counts me.',
        'She paid in beans. I wrote it down as beans.',
        'He moved a wall, and now I have two answers.',
        'My cousin is on page nine. He knows it.',
        'They hear my sandals and put the good pot away.',
        'The wax is full. I read it once more, then I smooth it.',
      ],
      site: [
        'I sit on the box of tablets until there is a shelf.',
        'Leave the door wide. People come here in pairs.',
        'We asked for a window. They asked what for.',
      ],
      works: [
        'Third floor, two rooms, one grandmother. She counts as one.',
        'He says six tiles fell. I shall look after lunch.',
        'I write small. The town grows and the shelf does not.',
      ],
      waits: [
        'The list is done. I sharpen the stylus.',
        'Nobody owes me an answer today. It is very quiet.',
        'I count our own tiles. There are 212.',
      ],
      nobody: [
        'Last month is still open on the table.',
        'The stylus lies there. Nobody has a hand for it.',
        'A boy came with his coin, and took it home again.',
      ],
      burns: [
        'Leave the wax. It melts faster than you run.',
        'The boy is out. Throw me the last roll.',
        'Stand back from the shelves. Paper burns loud.',
      ],
      paused: [
        'The tablets are tied up with string.',
        'We go to the tavern as neighbours now.',
        'Nobody counts today. The tiles do not mind.',
      ],
      cutOff: [
        'I know each door on the street. There is no street.',
        'My sandals are full of mud, and my list is empty.',
        'They wave at me across the field.',
      ],
      spring: [
        'New rooms smell of plaster. I find them with my nose.',
        'Storks count as nobody.',
        'I begin a fresh tablet, and spoil it at the first door.',
      ],
      summer: [
        'The wax goes soft at noon. So do the numbers.',
        'I climb the roofs before the sun does.',
        'They sit on the steps and call the sum to me.',
      ],
      autumn: [
        'Wind took nine tiles in one night. I found seven.',
        'I count by lamp now, and squint.',
        'Everybody has bread, and nobody has a coin with him.',
      ],
      winter: [
        'My ink freezes. My wax cracks. I use my fingers.',
        'They let me in to the fire. I write slowly there.',
        'There is snow on the roof. I wrote down one roof.',
      ],
      hungry: [
        'I stood at the door and did not knock.',
        'She showed me the pot. I wrote nothing.',
        'My own children ask what a tax tastes like.',
      ],
      rich: [
        'He paid before I sat down. I had to stand up again.',
        'They have a room for guests now, and I count it.',
        'Two full chests. I asked for a longer table.',
      ],
    },
  },
  theatre: {
    about:
      'People sit here from the first stage on, on grass. Give a show or leave the afternoon free. On show days the fields rest and the neighbours hear every word.',
    truth:
      'In Rome rank decided where people sat. Senators had the first row. Some Romans opposed Pompey’s theatre, the first permanent stone theatre in the city.',
    who: 'Lyde, a mime',
    says: {
      any: [
        'I can play the old man with either shoulder.',
        'I want to write a part for my sister.',
        'We have one door. I make it open three ways.',
        'Our door stands on the grass without a house. Children still knock.',
        'One man bought the cart, the door and me.',
        'I know a baker by the way she lifts an empty bowl.',
        'Watch the hand that has nothing in it.',
      ],
      site: [
        'The rope marks the place where I shall fall.',
        'Five strides from that peg. Can you see my hands?',
        'A boy has drawn a door in the dust for me.',
      ],
      works: [
        'I practise the old man’s walk beside the men at work.',
        'That hammer keeps very good time.',
        'The builders stop to watch. I stop to watch them.',
      ],
      waits: [
        'I have time to mend the hem again.',
        'My sister sends a new line each time she writes.',
        'I try the last scene first.',
      ],
      nobody: [
        'The men have left their square and a coil of rope.',
        'No hammers. I can hear where the echo ends.',
        'I have the whole place for a lesson.',
      ],
      paused: [
        'We have put the door away.',
        'There is a cover over the tools.',
        'I practise in the yard until they call us back.',
      ],
      cutOff: [
        'The cart has to come all the way from the gate.',
        'Our door is on the other side of that gap.',
        'The driver has gone on foot to look for a street.',
      ],
      spring: [
        'I have a part for a swallow. She comes in late.',
        'Rain makes the dust good for drawing.',
        'The grass has come up under our rope.',
      ],
      summer: [
        'My sister sews a second sole under each shoe for the heat.',
        'At noon even the dog walks in the shade.',
        'The old man carries a fan now. I need it.',
      ],
      autumn: [
        'I put a dry leaf under my heel to make a sound.',
        'The wind keeps opening the door before I knock.',
        'I borrowed a vine leaf for the old man’s hat.',
      ],
      winter: [
        'I warm my hands before I play the flute player.',
        'On cold days the old man wears my cloak.',
        'My breath gives me away before I speak.',
      ],
      hungry: [
        'I can hear them asking where the grain went.',
        'My sister kept half her loaf for me.',
        'A woman asked if our cart carried flour.',
      ],
      rich: [
        'They offered me a new door. I like the squeak in this one.',
        'I asked for paper. The clerk brought a whole roll.',
        'There is a lamp for each of us tonight.',
      ],
    },
  },
  quarry: {
    about:
      'Cut blocks from a rock face on a hill. Free people help in winter, when the fields rest. One block fills an ox cart. Nearby homes get the dust.',
    who: 'A stonecutter',
    says: {
      any: [
        'Listen to the wedge. It tells you before it splits.',
        'My father cut the block behind you. It is still too heavy.',
        'I find the grain with my palm.',
        'Dust in the bread again. My wife shakes me out like a rug.',
        'The ox knows the road down better than the driver.',
        'I count my fingers every evening. Ten so far.',
      ],
      site: [
        'We clear the grass first. The rock has waited long enough.',
        'I marked the face with a bit of charcoal.',
        'The sled for the blocks came up in four pieces.',
      ],
      works: [
        'Tap along the line. Then all of us together.',
        'That one came away with a square corner.',
        'Stand uphill of it. Always uphill.',
      ],
      waits: [
        'I sharpen what is sharp already.',
        'The face is ready. The rest of us are looking at it.',
        'A quiet hammer makes the whole hill quiet.',
      ],
      full: [
        'Two blocks in the yard. Where shall I put a third?',
        'The store must make room before I cut again.',
        'I sit on the last one. It is warm at least.',
      ],
      nobody: [
        'A lizard has the whole face to itself.',
        'Four hammers hang in the shed.',
        'Our wedges are still in the crack.',
      ],
      paused: [
        'We covered the tools with a hide.',
        'The town said stop, so that block hangs by a corner.',
        'My ears still ring a little.',
      ],
      cutOff: [
        'The oxen need a street all the way down.',
        'You can carry a basket over a field. Try it with this.',
        'The cart turned round where the stones end.',
      ],
      spring: [
        'The fields want every hand now. We stay with the rock.',
        'Rain washes the cut face, and all the colours come out.',
        'A swallow built in one of our wedge holes.',
      ],
      summer: [
        'The rock gives back at night what it took by day.',
        'We start when we can see the line.',
        'White dust and sweat. My daughter asks who I am.',
      ],
      autumn: [
        'My brother asks if we need him after the sowing.',
        'Wet leaves on a ramp are worse than ice.',
        'I grease the sled before the rains.',
      ],
      winter: [
        'My brother has put down his plough. I ask him to hold the wedge.',
        'Water in the crack freezes and works all night for us.',
        'We share one fire at noon and argue about the next cut.',
      ],
      hungry: [
        'I swing half as hard on half a loaf.',
        'We share what there is before we lift.',
        'My helper gave his bread to his boy.',
      ],
      rich: [
        'They want the edges finer now. I had to buy a smaller chisel.',
        'Somebody asked me to cut his name. I drew it first.',
        'A lady came up to choose her doorstep.',
      ],
    },
    truth:
      'A potsherd from the quarry at Mons Claudianus in Egypt lists water for 917 people. Its stonemasons were paid. Epaphroditos, who leased the quarries, was not free himself.',
  },
  claypit: {
    about:
      'Dig beside the clay bank. Carts take clay to a store for the kilns. The pit makes nearby homes less pleasant.',
    who: 'A clay digger',
    says: {
      any: [
        'This seam runs under my thumbnail all the way home.',
        'Roll it thin. See where it splits.',
        'My boy makes oxen out of the scraps.',
        'The good stuff comes away in one curl.',
        'Nobody ever steals my sandals.',
        'My wife knows which bank I dug by the colour of my sleeves.',
      ],
      site: [
        'The first spade tells us where to start.',
        'Give the cart a little room to turn.',
        'They marked the good bank with a stick.',
      ],
      works: [
        'A clean cut. No grit in that one.',
        'I put a little aside to test between my fingers.',
        "Mind the edge where I've just been digging.",
      ],
      waits: [
        'A digger with a clean spade is waiting for something.',
        'I can feel the clay drying on the blade.',
        "I'll sit here till the carts are ready.",
      ],
      full: [
        'That heap needs a space in a store.',
        'We have reached the top of the boards.',
        'I can dig no faster than they take it away.',
      ],
      nobody: [
        'The spades stand up quite well without us.',
        'Eight places for hands. All empty.',
        'No fresh cuts on the bank today.',
      ],
      paused: [
        'We left a straight face on the bank for later.',
        'My spade can stay in the shed.',
        'No digging by order of the town.',
      ],
      cutOff: [
        'The track of the cart ends here in the mud.',
        'We need a street to move the clay.',
        'That bank is easier to cross than the gap in our road.',
      ],
      spring: [
        'Pull your heel out first in this mud.',
        "Rain loosens a whole winter's worth of earth.",
        'I know spring by the weight of my sandals.',
      ],
      summer: [
        'Dig early. The top sets hard by noon.',
        'Every drop of sweat leaves a pale spot.',
        'I cover the cut with wet reeds.',
      ],
      autumn: [
        'The first rain brings the colour back.',
        'I dig a little ditch to turn the water.',
        'Fallen leaves come out in the clay like seals.',
      ],
      winter: [
        'My hands remember the shape of the handle at night.',
        'I take a hot stone to warm my fingers.',
        'The top is as stiff as an old loaf.',
      ],
      hungry: [
        'Digging on an empty stomach makes a very long morning.',
        'I saved a place by the fire for the soup pot.',
        'We talk about the price of beans down here.',
      ],
      rich: [
        'A potter sent a cart just for the finest red.',
        "New spades. I've worn my own shape in the old one.",
        'A man came to choose the clay for his floor.',
      ],
    },
  },
  forester: {
    about:
      'Cutters bring wood back from the trees. Leave some oaks for pigs. Where trees are cut down, they take six years to grow back.',
    who: "The woodcutter's daughter",
    says: {
      any: [
        'I know his axe from the far side of the wood.',
        'A straight stick is a horse until you need a spear.',
        'I gather the chips for my mother.',
        'The last tree I measured was taller than our street is long.',
        'The handle is smooth as an egg.',
        'Our dog knows which way a tree will fall.',
      ],
      site: [
        'We put the shed here so the long logs can turn.',
        'They let me choose the first peg.',
        'I can stand up under the lowest beam.',
      ],
      works: [
        "Hear the pause. That's when he shifts his feet.",
        'He carries the thick end on his shoulder.',
        'The fresh cut is almost white.',
      ],
      waits: [
        'He needs a tree he can reach and cut.',
        'A young tree needs six years. I shall be taller too.',
        'He leaves the pigs their oaks.',
      ],
      full: [
        'That pile has reached the window.',
        'They need a store with room for wood.',
        'There is nowhere to put another log.',
      ],
      nobody: [
        'The axes are all here. The cutters are away.',
        'I went to meet them. Nobody had set out.',
        'You can hear the beetles in the woodpile.',
      ],
      paused: [
        'The town has left the wood alone for now.',
        'My father has time to mend my stool.',
        "I've rubbed oil into every idle handle.",
      ],
      cutOff: [
        "Logs don't turn corners where there is no street.",
        'No cart can get from here to the gate.',
        "A path through the wood won't do for a loaded cart.",
      ],
      burns: [
        'Sparks in the bark. Keep away from the heap.',
        'The shed is burning. My father is out.',
        'Leave the axes. Come this way.',
      ],
      spring: [
        'The sap sticks to my sleeves.',
        'I can hear young birds inside that hole.',
        'The stumps grow little green ears.',
      ],
      summer: [
        'He takes a second skin of water.',
        "The best shade is under tomorrow's work.",
        'The chips curl up as they dry.',
      ],
      autumn: [
        'We bring in the little sticks before the rain.',
        'Acorns hit the roof like a handful of pebbles.',
        'I hide my best sticks under the dry leaves.',
      ],
      winter: [
        'You can see the bend in every branch now.',
        'I sleep nearest the pile of dry wood.',
        'He splits the logs small for the neighbours.',
      ],
      hungry: [
        'Mother keeps the fire low till there is something to cook.',
        'I carry his half of the bread in my pocket.',
        'We listen for the grain cart from the woods.',
      ],
      rich: [
        'The new axe has his name on it.',
        'They buy straight logs for doors they hardly use.',
        'We have a bench now for cutting more benches.',
      ],
    },
  },
  granary: {
    about:
      'Food waits here for shops and bakers. Leave room for the harvest. Grain can spoil until the temple has a roof.',
    who: 'The grain measurer',
    truth: 'In two granaries at Ostia, brick supports raised the floors to keep grain dry.',
    says: {
      any: [
        'I level the measure with the back of my hand.',
        'Listen when I pour. A damp sack sounds different.',
        'A grain of wheat fits neatly under a nail.',
        'The man who made this scoop had a larger hand.',
        'I weigh an empty sack now and then.',
        "I've found the same red thread in four farms' sacks.",
      ],
      site: [
        'Lift the floor a little. Damp comes up from below.',
        'I asked for a door at each end.',
        'We set a sack down to measure the step.',
      ],
      works: [
        'One for the baker. Leave the tied one for the shop.',
        'I know the sound of a sack settling.',
        'A line on the post shows where we began.',
      ],
      waits: [
        'I lean the measure by the door between carts.',
        'I keep a place for whatever comes off the fields.',
        'We can weigh it as soon as it arrives.',
      ],
      full: [
        'We could store a little more if I stood outside.',
        'The next sack needs a different roof.',
        'We are up to the last mark on the post.',
      ],
      nobody: [
        'The key hangs here waiting for a keeper.',
        'The measuring cup is still on its hook.',
        'Counting takes people too.',
      ],
      paused: [
        'I tied the mouths of all the open sacks.',
        'The lock is on for now.',
        'We left the measure upside down to keep it clean.',
      ],
      cutOff: [
        'There is no way through for the food carts.',
        'The street should bring the harvest to this door.',
        'Even an empty cart cannot reach us.',
      ],
      burns: [
        'Back from the door. The dust is catching.',
        'All hands outside. Let the sacks go.',
        'Tell the watch the fire is above the grain.',
      ],
      spring: [
        'I check the bottom of each sack for green shoots.',
        'Sow a handful and you will see what we keep here.',
        'I put the empty sacks in the sun.',
      ],
      summer: [
        'When the wheat comes I eat standing up.',
        'A straw down the neck means harvest.',
        'I sew the torn sacks before the next load.',
      ],
      autumn: [
        'Check the roof while we can still see the sky.',
        'The beans sound like hail in my measure.',
        'A good autumn keeps my chalk hand sore.',
      ],
      winter: [
        'I count the sacks from the far end this time.',
        'A mouse track is as clear as writing in spilled flour.',
        'Each month I move the winter mark down.',
      ],
      hungry: [
        'I turn every sack inside out before I call it empty.',
        'A little grain caught in the seam. Put it in too.',
        'She held her apron under the scoop.',
      ],
      rich: [
        'They want my figures on a wall in the square.',
        'The scoops have bronze rims now.',
        'We can afford a cat. The cat has other offers.',
      ],
    },
  },
  farm: {
    about:
      'A farm grows wheat on good soil. Extra hands can help in June and July. A granary close to the field saves them a long walk.',
    who: 'A reaper',
    says: {
      any: [
        'I can carry a sack or open a gate. Choose.',
        'A short walk with wheat is worth a long walk to water.',
        'A good sickle sings on the stone.',
        'My father showed me how to tie a sheaf with itself.',
        'I work better facing home.',
        'I know which stones are waiting for my blade.',
      ],
      site: [
        'Leave the richest patch outside the fence.',
        'They are making room for the sheaves.',
        'I pointed out the shortest way to the granary.',
      ],
      works: [
        'A straight first row saves walking all day.',
        'The finest ears go on that cloth by my feet.',
        'See the colour change across the field.',
      ],
      waits: [
        'The wheat can wait a little. Only a little.',
        "I've sharpened the blade down to the handle.",
        'We look towards the granary from here.',
      ],
      full: [
        'We need room under a granary roof.',
        'The last sacks are still out here with us.',
        'The harvest is waiting for a roof.',
      ],
      nobody: [
        'All this ground and no hands to work it.',
        'Our tools lie where we put them.',
        'Only the crows came for work.',
      ],
      paused: [
        'The town has called us off this field.',
        'A day off for us. The weeds work on.',
        'I wrapped the blade before I left.',
      ],
      cutOff: [
        'A sack is a long way from home without a street.',
        'No path for us to carry the wheat out.',
        'We need that street to reach the granary.',
      ],
      spring: [
        'A seed comes up bent and soon stands straight.',
        'I cover my tracks with the rake.',
        'We start when the earth comes loose in the hand.',
      ],
      summer: [
        'June brings people who hold a sickle like a pen.',
        'Leave the sack open. I can fit another armful.',
        'The stubble scratches right through my sandals.',
      ],
      autumn: [
        'I find the lost sickles after the first rain.',
        'A few ears always escape us.',
        'The birds are making a second harvest.',
      ],
      winter: [
        'I sand down the rough spots on the sickle handle.',
        'I mend sacks by the hearth.',
        "I can see the shape of next year's work from here.",
      ],
      hungry: [
        'I turn the last handful over. We need seed too.',
        'They ask me how many days until we cut.',
        'I search the stubble once more before dark.',
      ],
      rich: [
        'The owner paid for a path right to the gate.',
        'Brand new sickles. We keep the old ones sharp too.',
        'I can afford to hire my brother. He costs more now.',
      ],
    },
  },
  bakery: {
    about:
      'The bakery turns grain into bread. When the town has enough bread the bakers stop, so the rest stays grain.',
    who: "The baker's boy",
    truth: 'At Ostia a bakery opposite a great granary ground its own flour and sold bread on the premises.',
    says: {
      any: [
        'My first loaf had to be turned sideways to get it out.',
        'A thumb in the dough tells you when.',
        "We keep a little of yesterday for tomorrow's dough.",
        'I brush my hair before I go home. It comes out white.',
        'The end with the bubble is mine.',
        'He weighs the loaves. I weigh the crumbs.',
      ],
      site: [
        'The oven door is exactly as wide as his shoulders.',
        "They've made a place for the flour above the floor.",
        'My first task is keeping feet off the fresh bricks.',
      ],
      works: [
        'That little crackle means the crust is cooling.',
        'I turn them with a board longer than my bed.',
        'He lets me mark the last loaf.',
      ],
      waits: [
        'A hot oven is a poor place to wait for grain.',
        "I've swept the flour into a very small heap.",
        'We can start as soon as the grain comes.',
      ],
      full: [
        'We need room in the granary for the bread.',
        'The cooling boards run all the way outdoors.',
        'The next loaf would have to sit on my lap.',
      ],
      nobody: [
        'Nobody came to start the dough.',
        'All twelve hooks still have aprons on them.',
        'The long board stands against the wall.',
      ],
      paused: [
        'The dough can have a rest. So can I.',
        'I took my apron home to wash.',
        'The town has asked us to leave the grain alone.',
      ],
      cutOff: [
        'No street for the grain cart to reach our oven.',
        "I can smell the bread from here. I can't get there.",
        'The road breaks off just where we need it.',
      ],
      burns: [
        'That fire is over the oven. Get out.',
        'The roof is burning. Leave the bread.',
        'Give the watch room to get in.',
      ],
      spring: [
        'I leave the dough near the sunny door.',
        'A fly has walked the length of my loaf.',
        'The yeast wakes a little sooner now.',
      ],
      summer: [
        'The dough rises while I look for the cloth.',
        'I stand outside to cool down. At noon.',
        'We take turns at the oven mouth.',
      ],
      autumn: [
        'My master feels the flour before he asks whose wheat.',
        'The first rain makes the flour cling to everything.',
        'I keep a dry cloth over the bowl.',
      ],
      winter: [
        'He puts the dough to bed under my old cloak.',
        'Our wall has a row of cold backs against it.',
        'I warm the board before I knead.',
      ],
      hungry: [
        'We cut the slices where everyone can see.',
        'I carry the sweepings to the hens only after we sift them.',
        'A woman asked if she could buy half a loaf.',
      ],
      rich: [
        'They want little loaves shaped like birds.',
        'We bake a small one just to see how brown it gets.',
        'A man came back to pay for the smell.',
      ],
    },
  },
  farmhouse: {
    about:
      'Up to ten people work the fields within three tiles. Choose crops that need hands in different months.',
    who: 'The farmer at the door',
    truth:
      'Varro wants the farm kitchen in a handy place. In winter people cook and eat there long before it is light.',
    says: {
      any: [
        'That end of the field is mine. My brother says the same.',
        'I count the rows when I cannot sleep.',
        'The dog knows which side is ours.',
        'You may cross the field. Lift your feet.',
        'My boots stand outside. My wife has seen them inside once.',
        'There is a stone in that corner. We work around it.',
      ],
      site: [
        'The door will look at the field. I asked for that.',
        'We sleep under the cart until there is a roof.',
        'Show me which land is ours, and I will walk around it.',
      ],
      works: [
        'We are all out there. I came back for the water.',
        'See how the row bends? That was a wasp.',
        'I start at the far end. Then I walk home as I go.',
      ],
      waits: [
        'The tools are clean. That is a bad sign.',
        'I look at the sky, and the sky looks at me.',
        'Give me another seed, and I will have another month.',
      ],
      full: [
        'We sleep between the sacks.',
        'The granary has no room, so we have none.',
        'Send somebody who can carry.',
      ],
      nobody: [
        'The field is large. I am one man and a dog.',
        'They went to town for work. I look after the hoes.',
        'I water one row and wave at the others.',
      ],
      paused: [
        'They told us to stop. Nobody told the weeds.',
        'I mend the gate. It was not broken.',
        'We sit on the wall and look at good soil.',
      ],
      cutOff: [
        'We grow it, and then it stays here. Build us a street.',
        'A sack on my back finds no road.',
        'The cart is ready. It has nowhere to go.',
      ],
      spring: [
        'I hold the soil in my hand. It falls apart when it is ready.',
        'We sow with the wind behind us.',
        'The birds sit in a row and wait until I turn.',
      ],
      summer: [
        'We begin before the sun and stop when it stands over us.',
        'My back is as bent as my sickle.',
        'The women sing in front, so we keep up.',
      ],
      autumn: [
        'Now the field looks smaller than it did.',
        'I sharpen everything that has an edge.',
        'The first beans go into the ground before the cold.',
      ],
      winter: [
        'We eat before it is light, and we talk about June.',
        'The beans do not mind the cold. I do.',
        'I carve a new handle and burn the old one.',
      ],
      hungry: [
        'It grows as fast as it can. I have asked it.',
        'My children look at the green ears and count days.',
        'Nobody walks past this field without looking.',
      ],
      rich: [
        'They ask for our wheat by the name of the field.',
        'I bought a second lamp. We look at each other now.',
        'My daughter wants to marry a man with a millstone.',
      ],
    },
  },
  brewhouse: {
    about:
      'Two people brew up to 4 loads of beer with barley, wood and water. On Steady a full year costs 15 coins. Clavenna pays 160 for two loads.',
    who: 'His apprentice',
    truth:
      'A writing tablet from the fort of Vindolanda in Britain, between 104 and 120 CE, names Atrectus, a brewer.',
    says: {
      any: [
        'He says one word of our language each day. Yesterday it was “spoon”.',
        'You stir until your arms are gone. Then you stir.',
        'My mother smells it on me at the corner.',
        'He sings to the kettle. I asked what it means. “Hurry,” he says.',
        'I sweep the floor twice. Barley hides.',
        'The foam goes to the neighbour. She bakes with it.',
      ],
      site: [
        'He measures the door with his kettle.',
        'Stone below, wood above. He built one like it at home.',
        'The kettle sleeps under a cloth. He sleeps beside it.',
      ],
      works: [
        'Do not lift the lid. He counts.',
        'The barley lay wet for days. Now it has little tails.',
        'Hot, but not too hot. He tries it with his elbow.',
      ],
      waits: [
        'The kettle is clean. I have cleaned it for three days.',
        'He sits outside and looks at the road for a cart.',
        'We have a fire and nothing to put over it.',
      ],
      full: [
        'The barrels stand in my bed.',
        'Drink, and we can go on.',
        'Every cup in the house is full. I drank from a shoe.',
      ],
      nobody: [
        'He cannot stir and carry. He tried.',
        'They called us to the fields. The kettle is cold.',
        'I am here. I am always here.',
      ],
      paused: [
        'He has gone fishing. He does not like fish.',
        'The council came and shut the door. They smelled the barrels first.',
        'I polish the kettle. It was not dirty.',
      ],
      cutOff: [
        'A barrel rolls downhill. Not to you, I am afraid.',
        'Put a street here and I will bring you a cup.',
        'He carried one barrel over the field. He has sat down since.',
      ],
      burns: [
        'The barley loft. The barley loft.',
        'Pour the kettle on it. Pour all of it.',
        'He went back for the spoon. Pull him out.',
      ],
      spring: [
        'One kettle more, and then it gets too warm.',
        'He looks at the snow on the pass. He counts something.',
        'In May it turns sour in two days. So we stop.',
      ],
      summer: [
        'He buys barley and does nothing else. It is a hard summer.',
        'The empty barrels creak at noon.',
        'He showed me his village. It is behind the third mountain.',
      ],
      autumn: [
        'The first cold night. He was up before me.',
        'We begin again. My arms remember.',
        'The boatmen asked twice this week.',
      ],
      winter: [
        'It is the warmest room at the lake. Everybody has a question for us.',
        'Snow on the roof, and steam through the snow.',
        'He says this is no winter. He says it in his shirt.',
      ],
      hungry: [
        'He put a sack of barley on the counter and said nothing.',
        'We drink our supper this week.',
        'I would give a barrel for a loaf.',
      ],
      rich: [
        'Somebody from the council came for a jug. By the back door.',
        'He bought a second kettle. They stand side by side, like oxen.',
        'He sent coins over the pass. A letter came back, with a drawing.',
      ],
    },
  },
  brickyard: {
    about:
      'Eight people make bricks and roof tiles from clay and a little wood, from March to October. Smoke and dust spoil the air near homes.',
    who: 'The woman with the mould',
    truth:
      'Vitruvius praised an old wall at Arretium, excellently built of brick. He wanted bricks made in spring or autumn, so that they dry evenly.',
    says: {
      any: [
        'One mould, two hands, and the same brick all day. I like it.',
        'A cat walked over that row. Somebody will own a wall with paws.',
        'My brother counts them. I turn them.',
        'Knock on one. A good brick rings.',
        'I know which roof has my tiles. I look up when it rains.',
        'The straw goes in last. My feet do the rest.',
        'We keep the bent ones for our own oven.',
      ],
      site: [
        'First they flatten the ground. A brick lies as the grass lies.',
        'I asked for the kiln at that end. The wind comes from here.',
        'My mould hangs on the fence. It has nothing to do yet.',
      ],
      works: [
        'Step between the rows, please.',
        'Yesterday’s are on edge now. The sun wants the other side.',
        'He looks into the fire so often that his beard is short.',
      ],
      waits: [
        'I have an empty mould and a view of the road.',
        'Clay or wood, one of them is always late.',
        'We swept the drying floor. Then we swept it again.',
      ],
      full: [
        'We stack them where we used to sit.',
        'Send a cart. I cannot see over the pile.',
        'Nobody has asked for a brick since the last market.',
      ],
      nobody: [
        'Eight make a good day here. I am one.',
        'The clay dries in the heap. That is the wrong place for it.',
        'They went where the wages were surer.',
      ],
      paused: [
        'They shut the kiln door. It was still warm.',
        'My hands are clean. It feels strange.',
        'We put a cloth over the wet rows and went home.',
      ],
      cutOff: [
        'A load of bricks does not cross a field. We tried once.',
        'Give us a street, and I give you a roof.',
        'The driver looked at our path and laughed.',
      ],
      burns: [
        'The drying roof has caught. Leave the bricks.',
        'Pull the straw away. The straw.',
        'Out of the yard. Count the children.',
      ],
      spring: [
        'March, and the first row is on the grass.',
        'Rain at night. We ran out in our shirts to cover them.',
        'A brick made now takes its time. That is good.',
      ],
      summer: [
        'In August the outside dries first, and they crack. I wet the cloths.',
        'We work before the sun does.',
        'My mark is in the corner of each. A leaf, because it is quick.',
      ],
      autumn: [
        'The last rows. My brother looks at the clouds and lies to me.',
        'After October I carry stones for the council. The food is better here.',
        'Leaves fall on wet tiles. You can see them for ever.',
      ],
      winter: [
        'The mould hangs by my bed until March.',
        'Frost would break them all. So we leave the clay in the ground.',
        'I walked past the hall today. I know some of that wall.',
      ],
      hungry: [
        'You cannot bake bread from this. I heard a child ask.',
        'We share one loaf on an upturned mould.',
        'He is not at work. He stands in the queue for grain.',
      ],
      rich: [
        'They want a pattern in the wall now. A pattern.',
        'He ordered tiles with his name, on the side that nobody sees.',
        'I bought shoes. I do not wear them here.',
      ],
    },
  },
  camp: {
    about:
      'Six builders work from here at one great work within 24 tiles. Masters from other towns sleep in the tents. Without work nobody is paid.',
    who: 'The cook of the camp',
    truth:
      'A tomb at Rome from the late first century shows a crane with a large wheel. Men walk inside it, and the stones go up.',
    says: {
      any: [
        'The plan lies on the table. The pot stands on the plan.',
        'They ask me when it is ready. The wall or the soup?',
        'I have fed men from six towns. All of them want more salt.',
        'The crane sleeps in pieces. So do we.',
        'Somebody drew a dog on the plan. It stays, says the old one.',
        'I know the weather by how they come to eat.',
      ],
      site: [
        'First the tents, then the table. Then everybody has an opinion.',
        'They put my fire downwind. They learn quickly.',
        'The mule stands in the kitchen until there is a stable.',
      ],
      works: [
        'Listen. When the hammers stop, I ladle.',
        'They left at first light and forgot the bread.',
        'He came back for a rope and took a pear.',
      ],
      waits: [
        'No load, no hammers. They play for beans at the table.',
        'We look at the road. The road looks at us.',
        'I have scrubbed the big pot. It was brown below.',
      ],
      nobody: [
        'The tents are up, and I cook for one.',
        'They have gone to the fields. The rope hangs still.',
        'Six beds and no snoring. I cannot sleep.',
      ],
      paused: [
        'They folded the plan. I kept the stones that held it.',
        'We may stay, they said. So we stay and wait.',
        'The saw is oiled and hung up.',
      ],
      cutOff: [
        'My flour stands at the gate, and I stand here.',
        'A camp without a street is a picnic.',
        'They carry the beams over the field. I hear what they say about it.',
      ],
      spring: [
        'The tent smells of grass again.',
        'We dry the blankets on the crane.',
        'Rain in the soup. Nobody noticed.',
      ],
      summer: [
        'They eat at dusk now. The stones are too hot by noon.',
        'I hang the water skins in the shade of the plan.',
        'Two of them sleep on the wall. It is cooler.',
      ],
      autumn: [
        'The hands from the fields come soon. I need a second pot.',
        'Leaves on the plan. Somebody tried to build one.',
        'We put stones on the tent ropes tonight.',
      ],
      winter: [
        'Full tents. The fields rest, and everybody eats here.',
        'They warm the hammers at my fire.',
        'Ice in the bucket. I cook with it.',
      ],
      hungry: [
        'I counted the beans. Then I counted the men.',
        'Thin soup. They said nothing. That was worse.',
        'The masters ask if there is bread in the next town.',
      ],
      rich: [
        'Somebody sent a ham. For the men, he said, and stayed to eat.',
        'The council came to look at the plan. They held it upside down.',
        'We have a second lamp over the table.',
      ],
    },
  },
  greatBronze: {
    about:
      'A figure of bronze, five times as high as a man. People sit on its steps. When it is finished, homes within 7 tiles find their street more beautiful.',
    who: 'Tertia, who passes each day',
    truth:
      'Pliny wrote of an Etruscan Apollo at Rome, 50 feet high from the toe. He could not say which was finer, the bronze or the work.',
    says: {
      any: [
        'I say good morning to it. One gets used to that.',
        'My aunt sold her old pan. She says it is in the left knee.',
        'We meet at the steps. Nobody needs to say which.',
        'A dog sleeps there from noon on. The same dog.',
        'I pass it with the washing. It never helps.',
        'My son measured the steps with his feet. Then with his sister.',
      ],
      site: [
        'Four sticks and a cord. They say it will be large.',
        'The sheep walk through it. Nobody told the sheep.',
        'I stood where it will stand. A good view of the bakery.',
      ],
      works: [
        'They lift as one man and swear as eight.',
        'I bring my basket this way now. It is longer.',
        'Yesterday that was not there. I am almost sure.',
      ],
      waits: [
        'They sit on the stones that should be a step.',
        'The rope hangs. A bird has found it.',
        'He looks down the road, and up the road, and at his hands.',
      ],
      nobody: [
        'Poles, boards and a hat. Whose hat?',
        'My son asks if it is finished. I say it is resting.',
        'Someone should put that ladder away.',
      ],
      paused: [
        'They covered it with a cloth. Now it is a ghost.',
        'It costs nothing to leave it, says the clerk. He says it often.',
        'We hang nothing on the poles. That was agreed.',
      ],
      cutOff: [
        'Nobody can bring a stone here. Not even a small one.',
        'I came through the field. My shoes did not enjoy it.',
        'It needs a street before it needs anything.',
      ],
      spring: [
        'Grass between the steps already.',
        'A swallow looks at it from all sides.',
        'We ate our bread there in the first sun.',
      ],
      summer: [
        'The stone is warm until midnight. We stay as long.',
        'Its shade reaches my door at the ninth hour.',
        'Do not touch the metal at noon.',
      ],
      autumn: [
        'Leaves lie on the lowest step. Children sort them.',
        'It drips long after the rain.',
        'The evenings are short now. We meet earlier.',
      ],
      winter: [
        'Frost on it this morning. It looked older.',
        'I walk faster here. There is a wind round the corner of it.',
        'Somebody put a scarf on the ladder.',
      ],
      hungry: [
        'You cannot eat bronze. I did not say it loudly.',
        'We sat on the steps and spoke of soup.',
        'Fewer people stop here now. They stand at the food shop.',
      ],
      rich: [
        'A man came from Cortona to look. He counted on his fingers.',
        'They want a second one. Let us first finish looking at this.',
        'She painted it on a jug. It leans a little.',
      ],
    },
  },
  lighthouse: {
    about: 'A tower in the sea with a fire on top. On the last day of the work you say for whom it burns.',
    who: 'Nerio, who carries the wood up',
    truth:
      'Suetonius writes that Claudius sank a ship under the tower at Ostia. It was the ship that had brought an obelisk from Egypt.',
    says: {
      any: [
        'Ninety steps with wood. Down goes quicker, with nothing.',
        'The gulls think that I built it for them.',
        'My wife can see from the shore when I sit down.',
        'One boat always comes last. I know him. I wait.',
        'The salt eats the plaster. I eat here too. We are both slow.',
        'Your wood smells of pine tonight. They will smell it out there.',
      ],
      site: [
        'Poles in the sea. The fish have opinions already.',
        'He says the tower goes there. I see only a wave.',
        'I rowed round the poles twice. It is not small.',
      ],
      works: [
        'The divers come up blue and ask for soup.',
        'Every stone makes the same sound, and then no sound.',
        'The crane stands in the wind and complains for all of us.',
      ],
      waits: [
        'The barge with the stone is late. I know that feeling.',
        'We play knucklebones on the mole. One fell in.',
        'The sea does not wait. It licks the edge all day.',
      ],
      nobody: [
        'No builders today. Two boys fish from the best stone.',
        'The ropes are wet, and nobody pulls them.',
        'I carry one piece of wood up, to keep my place.',
      ],
      paused: [
        'Half a tower, and the gulls have moved in.',
        'They say later. The tide said nothing.',
        'I cover the bricks. The wind uncovers them. We take turns.',
      ],
      cutOff: [
        'I come by boat, since no street comes here.',
        'You can see the door from the shore. That is all.',
        'I shout for bread. The wind brings back half of it.',
      ],
      spring: [
        'The boats smell of fresh pitch. So do I.',
        'First warm night. I let the window open for the smoke.',
        'A swallow looked at the third floor and said no.',
      ],
      summer: [
        'In summer the night is short, and so is my pile.',
        'Children jump from the mole. I count them in and out.',
        'At noon the stone burns without me.',
      ],
      autumn: [
        'Fog. I make the fire so high that my eyebrows suffer.',
        'The late ships come in with their lamps on, like questions.',
        'Wet wood in October. It talks all night.',
      ],
      winter: [
        'Nobody is out there. I light it a little, for company.',
        'Ice on step forty. I greet it each evening.',
        'The storm came up to the door and read the name.',
      ],
      hungry: [
        'They go out further now. I burn longer.',
        'Somebody asked me if gulls can be eaten. I said no.',
        'When a boat comes home full, the whole mole runs.',
      ],
      rich: [
        'They want to gild the basket. It is black in a week.',
        'Somebody sent me cedar. It is too good to burn. I burned it.',
        'Strangers row out to look at me. I wave with a log.',
      ],
    },
  },
  greatSundial: {
    about:
      'One stone from Egypt, and lines in the floor for its shadow. Women bathe before noon now, and men after it.',
    who: 'Philo, who sweeps the noon line',
    truth:
      'Rome took two such stones from Egypt in 10 BCE. Pliny writes that the shadow of the one with lines was wrong for thirty years.',
    says: {
      any: [
        'I sweep the line at noon. There is no better time.',
        'A cloud came. The whole town was late.',
        'It was a stone for a king far away. Nobody here asked him.',
        'She stands on July and eats a pear. I sweep round July.',
        'The signs on it are birds and eyes. They look past me.',
        'My shadow is an hour long. I measured.',
      ],
      site: [
        'Four stakes. At noon one of them was right.',
        'He measures the sun with a stick and talks to himself.',
        'They need flat ground. I said, try my soup.',
      ],
      works: [
        'The ropes creak and nobody makes a joke.',
        'They polish the floor. I may not walk on it. I sweep it.',
        'He draws a line, waits a day, and draws it again.',
      ],
      waits: [
        'No ship yet. We all look at the same empty water.',
        'The sun goes over us anyway, for nothing.',
        'The ropes lie ready. A cat sleeps in the largest one.',
      ],
      nobody: [
        'A floor and no people. The sun does all the work.',
        'I swept it twice. Somebody must be here.',
        'The birds use it as a street.',
      ],
      paused: [
        'A floor without hours. It is always now here.',
        'They say later. Without lines, who can tell?',
        'I keep the sand off it until they know.',
      ],
      cutOff: [
        'No street comes here. I find it by the tip.',
        'It tells the hour to the gulls.',
        'I walked over a field to sweep a floor.',
      ],
      spring: [
        'The shadow gets shorter. I try to do the same.',
        'A lark sings from the top. Nobody can reach her.',
        'The line for April needs a brush. Frogs crossed it.',
      ],
      summer: [
        'At noon the shadow hides under the stone. Clever.',
        'The floor is hot. Children run from line to line.',
        'We sit in the one thin shade and move with it.',
      ],
      autumn: [
        'Leaves lie on October. That is fair.',
        'The shadow reaches the bench now and sits down.',
        'Rain. We ask each other what hour it is, as before.',
      ],
      winter: [
        'In December the shadow goes over the whole floor and out.',
        'Snow. I swept noon free first.',
        'A short day. He was here, he saw two lines, he went.',
      ],
      hungry: [
        'It tells them when to eat. That is no help today.',
        'Somebody asked me which line is the harvest.',
        'They sit by the stone and wait for the cart.',
      ],
      rich: [
        'They want gold on the tip. I say, who will polish it?',
        'A man asked if he could buy the morning.',
        'Strangers set their day by us, and then they have lunch.',
      ],
    },
  },
  roundTomb: {
    about:
      'A green hill in a ring of stone. The family eats here on 21 February, and leaves bread for who passes.',
    who: 'Old Fausta, who looks after the garden',
    truth:
      'The Twelve Tables forbade graves inside Rome, so they stood along the roads. On 21 February people brought bread in wine, salt and violets.',
    says: {
      any: [
        'I knew him. He would complain about the cypresses.',
        'Read the names aloud. They like that, and it costs nothing.',
        'A child rolled down and lay still, and then laughed.',
        'I water the roses first and the family after.',
        'People slow down here. Nobody tells them to.',
        'There is room for me too, they say. I am busy.',
      ],
      site: [
        'A cord in a circle. The dog ran round it until dark.',
        'He asked where the sun comes up. They want the door there.',
        'So much ground for people who will not move.',
      ],
      works: [
        'They carry earth up and sing something slow.',
        'He cuts the letters deep. Rain has time, he says.',
        'Two girls help with the grass, from above, by rolling.',
      ],
      waits: [
        'The stone is not here. The dead are patient.',
        'He has cut half a name. I think of the other half.',
        'We wait, and the grass goes on without us.',
      ],
      nobody: [
        'Nobody works today. I pulled some weeds from the ring.',
        'It is a quiet place already.',
        'The spades stand in the earth like a small family.',
      ],
      paused: [
        'They have put it off. I am glad for them.',
        'The hill is half a hill. The sheep like that half.',
        'No haste, said the mother. She is ninety.',
      ],
      cutOff: [
        'No street. The bread will have to walk over the field.',
        'I come along the ditch with my can.',
        'A grave wants people who pass. Nobody passes.',
      ],
      spring: [
        'The roses have leaves. The names look younger.',
        'Bees in the ivy. They hum on the side of the family.',
        'I planted violets. They come back without being asked.',
      ],
      summer: [
        'It is cool behind the door. I do not stay long.',
        'The grass is yellow on top. I carry water after dark.',
        'Somebody sleeps in the shade of the ring. Alive.',
      ],
      autumn: [
        'I sweep the needles into a heap. The wind reads them.',
        'The first rain finds every letter.',
        'She brings him a fig each October. I eat it later.',
      ],
      winter: [
        'On 21 February they eat here. I get the good bread.',
        'Snow on a round hill. It looks like a loaf.',
        'The lamp in the niche burns low. I lift the wick.',
      ],
      hungry: [
        'They left bread for who passes. It was gone at once.',
        'I do not plant beans here. I did think of it.',
        'In a bad year more people come to talk to them.',
      ],
      rich: [
        'Somebody wants a larger one, and he is thirty.',
        'They wanted gold letters. The mother said, for whom?',
        'New wreaths each week. I make good compost.',
      ],
    },
  },
  library: {
    about:
      'A plain house with books in numbered cupboards. In winter somebody reads aloud, and most who listen cannot read.',
    who: 'Melissa, who reads in the evening',
    truth:
      'Asinius Pollio opened the first library for everybody in Rome, in the thirties BCE. Pliny writes that he gave all people what clever people had thought.',
    says: {
      any: [
        'I stop at the best place. Then they come tomorrow.',
        'Roll it back to the beginning. Please. Nobody does.',
        'He asked for a thin book. I gave him one with a dog.',
        'The potter follows with his finger, one line behind me.',
        'Mice ate the end of a war. We made one up.',
        'I know whose cough that is without looking.',
      ],
      site: [
        'A house for books. My aunt asked if they pay rent.',
        'They measure for forty cupboards. We have six books.',
        'He says the windows look east, for the morning light.',
      ],
      works: [
        'They hammer in the middle of my sentence.',
        'Lime is good against worms, he says. I said, and against cousins?',
        'I practise outside. The mule listens best.',
      ],
      waits: [
        'No tiles yet. I keep the books below my bed.',
        'We have a door for a wall that is not there.',
        'I read to the builders while they wait. They want the war.',
      ],
      nobody: [
        'Nobody builds. I sit on the steps and read to a cat.',
        'The shelves are cut and lie in the grass.',
        'Quiet, as it should be, but too early.',
      ],
      paused: [
        'They stopped at the letter M, so to speak.',
        'A cloth lies over it. I keep my place with a straw.',
        'Later, they say. Books can wait. I am less good at it.',
      ],
      cutOff: [
        'No street comes here. They would lose the thread on the way.',
        'I carry two books over a field, and a lamp.',
        'It is a secret library now. Nobody wanted that.',
      ],
      spring: [
        'I open the shutters. The books smell of winter.',
        'They come less now. The fields read to them, they say.',
        'A swallow sits on the cupboard of the poets.',
      ],
      summer: [
        'It is cool inside, and suddenly everybody likes to read.',
        'A worm in the third cupboard. I took him outside.',
        'Long light. I can read until the frogs begin.',
      ],
      autumn: [
        'New oil for the lamp. We can begin.',
        'He brought his own stool, and chalk to mark its place.',
        'Rain on the roof. They come early and sit close.',
      ],
      winter: [
        'One lamp, one voice, and thirty people who breathe.',
        'Snow. They stamp at the door and say sorry to the books.',
        'He fell asleep at the same page as yesterday.',
      ],
      hungry: [
        'Nobody asks for the book about dinners now.',
        'They still come. It is warm, and a story lasts longer than bread.',
        'I read more softly. Nobody has the strength to laugh.',
      ],
      rich: [
        'A man bought his own library and comes to ours.',
        'He asked for books by the arm’s length.',
        'They want gold on the letters. I want a second lamp.',
      ],
    },
  },
  forum: {
    about:
      'An open square with a long hall beside it. Who builds for the town offers his price here, and the lowest one gets the work.',
    who: 'Proculus, who counts the bids on his fingers',
    truth:
      'Vitruvius wants the hall on the warmest side of the forum, so that people can meet there in winter without harm from the weather.',
    says: {
      any: [
        'I have ten fingers. At eleven bids I borrow yours.',
        'They shout low, and then they ask for more plates.',
        'Somebody sold the same mule here twice. To his brother.',
        'Stand here. In this spot you hear both sides of the hall.',
        'My stool is by the third column. It was there before the column.',
        'Two men shake hands. I look who lets go first.',
      ],
      site: [
        'They measure, and already somebody sells nuts on it.',
        'A rope round nothing. By noon there was a queue.',
        'My fingers are ready. There is nothing to count.',
      ],
      works: [
        'They bid for the roof below the hole for the roof.',
        'Dust on the tablets. I blow, and there goes a number.',
        'The mason bids on his own wall. I had to sit down.',
      ],
      waits: [
        'No bricks. We talk about bricks, at length.',
        'A hall without a roof has very honest bids. It is cold.',
        'The crane waits. It is the only one who says nothing.',
      ],
      nobody: [
        'Nobody works. Still forty people stand here. It is that kind of place.',
        'The stones are warm. A dog has the best one.',
        'I counted pigeons, to stay in practice.',
      ],
      paused: [
        'The bids are over for now. The talk is not.',
        'A half hall. You can hear half of everything.',
        'Later, they say. I have that in writing somewhere.',
      ],
      cutOff: [
        'No street. They would have to shout from over there.',
        'A square that nobody crosses is a field with stones.',
        'I walked through beans to sit on my stool.',
      ],
      spring: [
        'They bid for the bridge that the winter took.',
        'The sun is back on the steps, and so are the old men.',
        'Somebody left a bean plant in a crack. It grows well.',
      ],
      summer: [
        'At noon the talk moves round the square with the shade.',
        'Short bids. Nobody wants to shout in this heat.',
        'A child sleeps on the cool floor of the hall.',
      ],
      autumn: [
        'Everybody wants his roof before the rain. Good prices. For them.',
        'Leaves on the board. One covers my name.',
        'The first rain, and the whole square goes inside.',
      ],
      winter: [
        'In January I read aloud what is left. I like that day.',
        'They come in for the bids and stay for the warm wall.',
        'Cold fingers count slower. That makes the builders nervous.',
      ],
      hungry: [
        'Nobody bids. They ask me where the grain is.',
        'They bid for bread with work. I do not count that.',
        'It is quiet for a full square.',
      ],
      rich: [
        'They want a gilded board. The prices would look the same.',
        'Three men bid for one fountain with a smile. I saw it.',
        'Strangers ask who owns the square. I say, sit down.',
      ],
    },
  },
  amphitheatre: {
    about:
      'Seats all round a floor of sand. On 1 May a whole other town comes as our guest. Athletes run and wrestle there, and nobody is made to fight.',
    who: 'Titus, who rakes the sand',
    truth:
      'At Pompeii two men paid for such a place in about 70 BCE, and gave it to the town for ever. Fighters there were often not free.',
    says: {
      any: [
        'I rake in circles. From above it looks like a shell.',
        'A tooth, two coins and a sandal. That was a quiet week.',
        'If you stand in the middle and whisper, row nine laughs.',
        'The wrestlers shake hands. Then each says that he had a cold.',
        'Everybody sees everybody. That is most of the show.',
        'I keep one corner flat, for the long jump and the cat.',
      ],
      site: [
        'They want a hole here. I have a rake. We will see.',
        'He walked an egg shape with a rope and two boys.',
        'It is a meadow still. I rake the meadow.',
      ],
      works: [
        'More earth out. Where do they put it? I do not ask.',
        'The mason sits in each seat once. He calls it testing.',
        'The echo repeats the crane. It is twice as loud now.',
      ],
      waits: [
        'Half a ring. The wind sits in the other half.',
        'No bricks. We hold our jump with half the seats.',
        'Somebody grew a melon in the sand while we waited.',
      ],
      nobody: [
        'Nobody works. I raked around their tools.',
        'A goat in the first row. She has a good place.',
        'It is a large quiet bowl, and it fills with leaves.',
      ],
      paused: [
        'They left it with a cloth over the wall. I rake on.',
        'The guests will have to bring their own stones.',
        'Later, they say. The sand has time. It was a mountain.',
      ],
      cutOff: [
        'No street. Two towns would have to climb over a hedge.',
        'I go home round the back, through the thistles.',
        'A door with a number, and no road to it.',
      ],
      spring: [
        'On 1 May they come. I have three rakes ready.',
        'Swallows nest below row twelve. I rope off two seats.',
        'The potters stack pots as high as the door for the guests.',
      ],
      summer: [
        'The sand is hot at noon. The lizards have races.',
        'They pull the cloth, the shade comes, and everybody breathes.',
        'I water the sand. It hisses at me.',
      ],
      autumn: [
        'Leaves in all rows. They sit very still.',
        'Rain makes it a pond, for one day. Boys bring boats.',
        'The last guests forgot a grandfather. He rakes with me.',
      ],
      winter: [
        'Snow on every seat. It is a full house.',
        'I rake the snow, from habit.',
        'Nobody comes. I ran one lap. I won.',
      ],
      hungry: [
        'We asked the guests to bring bread. They did.',
        'No wrestling now. Nobody has the weight.',
        'The melon is gone. I hope it was good.',
      ],
      rich: [
        'They want sand from Egypt. Ours has always come back.',
        'A man offered coins to sit alone. In a ring.',
        'Somebody asked for lions. We have a goat.',
      ],
    },
  },
  colosseum: {
    about:
      'Three floors of arches and a wall round the old ring of seats. On 1 May every town we trade with comes. Athletes only, and nobody is made to fight.',
    who: 'Titus, who rakes the sand, with six helpers now',
    truth:
      'The Colosseum opened in Rome in 80 CE. No other town had one. People and animals died in it on the days of its games.',
    says: {
      any: [
        'We rake in shifts. We meet in the middle and say good morning.',
        'Somebody shouted a name. Forty people stood up.',
        'I know door seven. Ask me nothing about door thirty.',
        'A cushion fell from the third floor. It had time to think.',
        'When all are in, one feels it in the sand.',
        'My old rake hangs on the wall now. Nobody asked me.',
      ],
      site: [
        'They want to build round me. I said, mind the sand.',
        'Somebody measured my ring from outside. I felt small.',
        'Stakes as far as the bean field.',
      ],
      works: [
        'They lift stones over my sand with a cloth between. I trust the cloth.',
        'A floor higher, and my shadow comes later each morning.',
        'The games go on. We look at the builders in the breaks.',
      ],
      waits: [
        'No stone. The crane turns with the wind.',
        'One half is high, the other waits. I rake the sunny half.',
        'The mason plays dice with the smith. Under arch nine.',
      ],
      nobody: [
        'So large and so empty. I hum. It hums back.',
        'The ropes swing a little by themselves.',
        'A fox looked at me from the second floor.',
      ],
      paused: [
        'They stopped. Even so, it is the largest thing I know.',
        'Half a Colosseum. I have half of the helpers.',
        'Later, they say. It takes an hour to walk round that word.',
      ],
      cutOff: [
        'Nine doors on each side, and no street to one of them.',
        'Four hundred guests in the thistles. I do not want to see that.',
        'I come over the field with my rake.',
      ],
      spring: [
        'All the towns come on 1 May. We have borrowed rakes.',
        'Poppies on the third floor. Who carried them up?',
        'They tie the ropes of the awning, and sing to count.',
      ],
      summer: [
        'In the arches it is cool. Half the town lives there by day.',
        'The cloth opens. A whole field of shade.',
        'I water the sand before the sun is over the wall.',
      ],
      autumn: [
        'Rain falls into it for a while before it lands.',
        'Leaves go round in the ring all night.',
        'They dry onions in the arches. It smells of supper.',
      ],
      winter: [
        'Snow on three floors. Nobody ever swept that much white.',
        'One lamp, far up. Somebody forgot it, or lives there.',
        'We rake the snow into a man. He has the best seat.',
      ],
      hungry: [
        'They sit in the arches and wait for the cart.',
        'No games with empty stomachs. I keep the sand flat.',
        'It is a large place to be quiet in.',
      ],
      rich: [
        'They asked what it cost. I said, thirteen rakes.',
        'A man wants his name on an arch. There are many arches.',
        'Strangers walk round it twice and then need to sit.',
      ],
    },
  },
  greatCircus: {
    about:
      'The old track, twice as long, with arches and high seats on both sides. On 15 November eight teams race here, two for each colour.',
    who: 'Publius, who rakes the track, and has a donkey for it now',
    truth:
      'The circus of Maxentius outside Rome was about 520 metres long. Its two gate towers stand there to this day.',
    says: {
      any: [
        'The donkey pulls the rake. I walk behind and take the praise.',
        'From gate to curve is a walk. I take bread.',
        'Eight teams. I know all thirty-two horses, and six of the men.',
        'My wife moved to the seats of the blues. We wave.',
        'Somebody left one shoe in the top row. Only the left one.',
        'When nobody is here I shout my name. It comes back older.',
      ],
      site: [
        'They want to make it longer. It was long enough for my knees.',
        'He put one stake here and one at the horizon.',
        'The curve must go, they say. I had just raked it.',
      ],
      works: [
        'They build on both sides, and I rake down the middle.',
        'One more arch. The pigeons have drawn lots for it.',
        'Mortar in the sand, sand in the mortar. We are even.',
      ],
      waits: [
        'Nine arches, and then air. The air does not fall down.',
        'No bricks today. The masons race my donkey.',
        'The crane points at the road. So do we.',
      ],
      nobody: [
        'All these seats, and one sparrow. It chose the front row.',
        'I rake a straight line. Then I look at it for a while.',
        'A dog ran seven laps. Nobody was there but me.',
      ],
      paused: [
        'It stays like this for now. Long, and a bit lower on one side.',
        'They took their hats and left. The donkey looked after them.',
        'Later, the man said. I wrote it in the sand and raked over it.',
      ],
      cutOff: [
        'The longest thing in town, and no street finds it.',
        'Eight teams would have to walk through the beans.',
        'I come over the ditch. The donkey stays on the other side.',
      ],
      spring: [
        'Grass in the straight. The sheep know the way.',
        'A boy practises with a goat cart. He loses to the goat.',
        'They wash the cloths of all four colours. The river is purple.',
      ],
      summer: [
        'Half the town walks in the shade of the arches.',
        'I rake at dawn. At noon the sand is for lizards.',
        'The foals run beside the wall. They turn left by themselves.',
      ],
      autumn: [
        'November is near. The barber talks only of axles.',
        'Country people come and ask where one can sleep. On hay, I say.',
        'Each colour sings in its own arch. I sleep in the fifth one.',
      ],
      winter: [
        'The sand is hard. The donkey and I look at it.',
        'The grooms have a fire below the stand. I know which door.',
        'One can slide from the gates to the first dolphin.',
      ],
      hungry: [
        'There is hay. It makes one think.',
        'Nobody bets. What should they bet?',
        'The horses eat. People stand and look at that.',
      ],
      rich: [
        'A man asked for a seat with a back. I showed him the wall.',
        'They come in a litter, for a race. I like that.',
        'He pays for blue and sits with green. I saw him.',
      ],
    },
  },
  fountainWall: {
    about:
      'A curved wall with six columns and a basin as long as a street. Its water comes from the aqueduct and serves as many homes as three small fountains.',
    who: 'Salvia, who fills jars for the old people',
    truth:
      'Vitruvius gave a town three pipes from its water tower. The middle one went to the basins and fountains, and what was left over in the others joined it.',
    says: {
      any: [
        'Eleven jars before breakfast. I count in jars, not in hours.',
        'Everybody has news here, and wet feet.',
        'To know who is ill, count the jars that do not come.',
        'The donkey drinks at his end. He looks at us the whole time.',
        'My sister washes one spoon here each day. For the talk.',
        'Three small boys, one frog. The frog is winning.',
      ],
      site: [
        'They dug a line for the water, and rain found it first.',
        'He says the water will come from there. He pointed at a hill.',
        'Four stakes. I have put my jar inside, to be the first.',
      ],
      works: [
        'They sing behind the wall and the wall sings back.',
        'Lead pipes, laid out like sleeping snakes.',
        'The basin is full of tools. Nobody has jumped in yet.',
      ],
      waits: [
        'All this wall, and not a drop.',
        'The pipe layers play a game with little lead balls.',
        'We still walk to the old one. It knows, I think.',
      ],
      nobody: [
        'No builders. A cat walks along the edge of the basin.',
        'I shouted at the wall, and it said the same.',
        'Somebody left a level of water here. It is very level.',
      ],
      paused: [
        'They stopped at the third column. It looks like a comb.',
        'My jar has moved in with the bricks.',
        'Later. Water can wait. We cannot.',
      ],
      cutOff: [
        'No street. We hand the jars over the hedge.',
        'I went round by the field. Half of it is on my skirt.',
        'A fountain that nobody reaches is only noise.',
      ],
      spring: [
        'The hill is melting, and we hear it here.',
        'They clean the basin today. Four rings, one shoe, no owner.',
        'The first warm day. The boys found out before I did.',
      ],
      summer: [
        'I hold my arms in to the elbow and say nothing.',
        'The whole street comes at noon, with small reasons.',
        'It is cooler here by one tunic.',
      ],
      autumn: [
        'They wash the grape baskets. The donkey end is purple.',
        'Leaves go round and round and never decide.',
        'Rain on the basin. We came all the same.',
      ],
      winter: [
        'There is ice on the frog’s chin.',
        'I warm my hands on the soup jar, then fill the other one.',
        'The water smokes in the morning. It is warmer than we are.',
      ],
      hungry: [
        'They drink twice before they go home. I know what that means.',
        'Water soup, says my neighbour. With water.',
        'Nobody talks at the basin today.',
      ],
      rich: [
        'A girl came with a silver jar. It leaks.',
        'They want fish in it. I asked who will talk to them.',
        'He threw a coin in for luck. Six boys had luck.',
      ],
    },
  },
  peaceAltar: {
    about:
      'A table for a small fire, with white walls and people carved along them. Carts pass here in the evening, so the homes near it sleep by day.',
    who: 'Quinta, who sweeps the steps',
    truth:
      'When Augustus came home from Spain and Gaul, the senate voted an altar to peace, with a sacrifice each year. That was in 13 BCE.',
    says: {
      any: [
        'I sweep from the top. Peace begins with dry steps.',
        'Two brothers met here by accident. They stayed until noon.',
        'Strangers ask what it is for. I say, for not shouting.',
        'The baker is on that wall. He leans on himself at lunch.',
        'You can hear a cart stop, think, and turn round.',
        'Somebody puts one apple on the step each week. I do not ask.',
      ],
      site: [
        'Four stakes, and we quarrel already about what goes inside.',
        'He held a finger up for the wind. I held the broom.',
        'It is only a cord, and still people lower their voices.',
      ],
      works: [
        'The hammer has no idea what we are building.',
        'White dust. I look like my grandmother.',
        'He carved a leaf all day. By evening it moved, almost.',
      ],
      waits: [
        'The marble is still at sea, they say. So is my cousin.',
        'We sit on the steps and wait together. It half works already.',
        'He sharpens a chisel that was sharp yesterday.',
      ],
      nobody: [
        'No builders. Sparrows, and a woman with her shoes off.',
        'The tools lie in a row, very polite.',
        'I sweep round the stones that nobody carved.',
      ],
      paused: [
        'It is covered, and people still stand here for a moment.',
        'Later, they say. Peace always hears that.',
        'I folded the cord. It lies on the table.',
      ],
      cutOff: [
        'No street comes here. It is quiet, but that was not the idea.',
        'I climb over a hedge with the broom.',
        'Nobody quarrels here, because nobody can come.',
      ],
      spring: [
        'The first bee chose the carved vine. She was not amused.',
        'Two children share one step, for once.',
        'Somebody planted a tree on each side. Nobody admits it.',
      ],
      summer: [
        'The walls are cool behind you until the third hour.',
        'We sit inside at noon, out of the light, with our bread.',
        'The marble is so white that I sweep with one eye.',
      ],
      autumn: [
        'Leaves in the bowl. I turn it over and they come back.',
        'They bring the first new wine and forget to go home.',
        'Rain runs down the faces. They keep walking.',
      ],
      winter: [
        'On 30 January I bring a second broom. For the cake.',
        'Snow on every carved shoulder. It suits the baker.',
        'The smoke stands up like a post on the cold days.',
      ],
      hungry: [
        'An empty stomach has no neighbour.',
        'The apple was gone today. Good.',
        'They came and stood here, longer than other years.',
      ],
      rich: [
        'Somebody offered gold for the edges. We said the edges are fine.',
        'Three wreaths this morning. I need a bigger basket.',
        'A man left a purse on the step. It was still there at night.',
      ],
    },
  },
  greatArch: {
    about:
      'Two piers and a vault over the street, with pictures of what this town did. New families go below it first, with a full cart.',
    who: 'Hilara, who sells nuts beside the pier',
    truth:
      'Pliny wrote that statues stood on columns to raise a man above the others. Arches, he said, were a new idea for the same thing.',
    says: {
      any: [
        'They look up, and then they walk into my table.',
        'Three men fit on the picture of the bridge. On the bridge itself, four.',
        'The left pier is warm until dark. The right one is for August.',
        'A bride went through it backwards. For luck, or for a bet.',
        'The swallow has the best room in the vault.',
        'My voice comes back from the vault. It sells better than I do.',
      ],
      site: [
        'They hung a cord across the sky and called it a plan.',
        'He asked me to move the table. I moved it one hand.',
        'Four stakes, and already the boys jump from one to the next.',
      ],
      works: [
        'Dust on the nuts. I sell them as salted.',
        'The mule goes below it with her ears flat.',
        'They argue about the middle stone. Everybody argues about the middle stone.',
      ],
      waits: [
        'Half an arch is two walls that do not speak.',
        'The masons eat my nuts and look down the road.',
        'He measures the same stone each morning, to have something to do.',
      ],
      nobody: [
        'Nobody up there today. The pigeons have asked no questions.',
        'I could finish it myself, says my husband. He cannot hang a door.',
        'Their ladder is still here. So is one shoe.',
      ],
      paused: [
        'It has straw on its head now, like a hen.',
        'It rests. The street below it does not.',
        'They took the ropes home. That says enough.',
      ],
      cutOff: [
        'An arch, and no street that goes anywhere. We have looked through it twice.',
        'My customers climb over a ditch to come here. Both of them.',
        'A door in a field, my mother calls it.',
      ],
      spring: [
        'Grass grows on the top. Somebody should send up a small goat.',
        'New faces every day now. They all ask for the well.',
        'It drips on the same stone since March.',
      ],
      summer: [
        'The whole street stands in one shadow, and it is mine.',
        'The draught below it is free. I thought about that.',
        'At noon a dog, a priest and I share the shade.',
      ],
      autumn: [
        'New nuts. The old ones are now last year’s nuts.',
        'The first rain, and forty people love this arch.',
        'Leaves come through it faster than carts.',
      ],
      winter: [
        'The wind knows the way through as well.',
        'I sit on a warm brick, and I do not lend it.',
        'Icicles on the bridge in the picture. It looks right.',
      ],
      hungry: [
        'They count the loaves in the picture of the granary.',
        'I sell by the nut now.',
        'A family came through and asked what we eat. We looked at the pictures.',
      ],
      rich: [
        'Somebody bought a whole sack and did not ask the price.',
        'They want a second one, for the other street. For symmetry.',
        'A man had his own name cut below. By night they scratched it out.',
      ],
    },
  },
  circus: {
    about:
      'A long track with a wall in the middle. On 15 November four colours race here, seven laps. The rest of the year it is grass.',
    who: 'Publius, who rakes the track',
    truth:
      'Pliny tells of Caecina of Volaterrae, who owned racing teams. He sent swallows home painted in the colour that won.',
    says: {
      any: [
        'I rake it, and then a goat walks over it.',
        'Left turn, always. My cousin has one shoe that is thinner.',
        'My wife is for blue. We eat at two tables in November.',
        'It takes me four hundred steps along one side. I counted for a bet.',
        'Boys race here every evening. They use a goat, and the goat wins.',
        'You find buttons, nuts and one tooth. Nobody asks for the tooth.',
      ],
      site: [
        'A cord as long as a street. I tripped over both ends.',
        'They say horses will run here. Now it is me and the wind.',
        'He paced it out twice and got two numbers.',
      ],
      works: [
        'They dig, I rake, they dig where I raked.',
        'The carpenter sat on the first bench until noon. To test it, he said.',
        'All day hammers. At night I still hear them.',
      ],
      waits: [
        'Everybody looks down the road and nobody looks at the rake.',
        'They play dice on the planks that did come.',
        'Half a bench is a good place for one person.',
      ],
      nobody: [
        'Only me and the rake.',
        'A hare lives in the far turn. She is faster than all of them.',
        'The poles creak. I say good evening to them.',
      ],
      paused: [
        'They covered the posts. Two old women in white, from afar.',
        'It rests. I rake it all the same.',
        'Next year, they say. The grass has heard that too.',
      ],
      cutOff: [
        'No street. Horses can jump, I told them. Carts cannot.',
        'People wave from the road and go on.',
        'A race that nobody can walk to is only running.',
      ],
      spring: [
        'Daisies in the third lane. I go round them.',
        'The sheep are here for the short grass. I count them for free.',
        'Larks nest beside the turn, of all places.',
      ],
      summer: [
        'The sand is too hot for feet by noon.',
        'We sit below the benches now, where the shade is.',
        'I wet the track in the evening. It smells of rain.',
      ],
      autumn: [
        'In November everybody is my friend.',
        'They ask me which lane is good. The dry one, I say.',
        'Leaves in the gates. They open with a sigh.',
      ],
      winter: [
        'Ice in the turn. A dog found it before I did.',
        'I put straw on the corners and stay at home.',
        'Snow, and one line of small feet, seven times round.',
      ],
      hungry: [
        'Nobody shouts for a colour with an empty stomach.',
        'Somebody asked if one can eat a race horse. Quietly.',
        'I have a rake and no bread. The wrong way round.',
      ],
      rich: [
        'A man wanted to buy the winner. The winner was asleep.',
        'They bring cushions now. My father sat on a stone.',
        'Someone gilded a hoof. The horse did not care for it.',
      ],
    },
  },
  greatTemple: {
    about:
      'A high hill made by hand, with a stair of fourteen steps and one god on top. There his power is whole, whatever the ground was.',
    who: 'Aulus, who sweeps the stairs',
    truth:
      'Pliny wrote that the old Jupiter of the Capitol was of clay, painted red. The four horses on his roof were of clay too.',
    says: {
      any: [
        'I begin at the top. The dust goes down by itself.',
        'Everybody talks on the way up. Nobody talks for the last three steps.',
        'You can see my house from there. The roof needs work.',
        'A boy asked who lives below. I said the cat.',
        'Old Prima goes up sideways. She says it is shorter.',
        'I find one sandal a week. Never two.',
      ],
      site: [
        'They put cords round my best sleeping place.',
        'A hill, they say. We live among hills. They want one more.',
        'I walked round it. It took a whole apple.',
      ],
      works: [
        'Up with a full basket, down with an empty one. All day.',
        'They sing when the rope is tight. It is not a good song.',
        'I swept. They walked over it. We are both paid.',
      ],
      waits: [
        'They sit in a row on the wall, like swallows.',
        'Somebody has drawn a game in the lime.',
        'The foreman counts what is there. It takes him one finger.',
      ],
      nobody: [
        'Only the rope moves today.',
        'I sweep round the shovels.',
        'Two pigeons have moved in. They pay nothing.',
      ],
      paused: [
        'They tied down the cloth and shook hands.',
        'It will wait. It is mostly a hill.',
        'My broom rests against the third stone.',
      ],
      cutOff: [
        'No street, so no visitors. It is very clean.',
        'I came over the grass with my broom. People looked.',
        'Fourteen steps, and none of them leads to a street.',
      ],
      spring: [
        'Swallows go in and out as if they built it.',
        'Something green grows in the joint of the fifth step. I left it.',
        'The girls sit on the wall and count carts.',
      ],
      summer: [
        'Sweep before the sun is up. After that, sit.',
        'Always wind at the top. Good for washing. I said nothing.',
        'The stone keeps the day in it until late.',
      ],
      autumn: [
        'Leaves come up the stairs by themselves. Going down they need me.',
        'It drips from one corner. Always that corner.',
        'In the fog it has no top.',
      ],
      winter: [
        'I put ash on the steps. Then I swept the ash.',
        'Hold the wall. Aulus Rasinius did not hold the wall.',
        'From up there you can count who has a fire.',
      ],
      hungry: [
        'They go up with less in their hands now.',
        'I found a crust on the seventh step. I did not sweep it.',
        'Fourteen steps are more than they were in summer.',
      ],
      rich: [
        'Somebody left a silver cup. Somebody else left a note about it.',
        'They want gold on the roof. The roofers laughed until noon.',
        'I have a boy now, for the lower seven.',
      ],
    },
  },
  winePress: {
    about:
      'Five people tend up to 20 vines around this house. They tread the grapes in September and October. The jars open in April.',
    who: 'The woman at the tub',
    truth:
      'Pliny knew a vine of Arretium with black grapes and white juice. Varro puts the vintage between the end of September and the end of October.',
    says: {
      any: [
        'My father had vines on a hill like this. He never sat down.',
        'The third jar is mine. I marked it below, where nobody looks.',
        'Birds know the day before we do.',
        'A vine wants to go up. We want it to stay here.',
        'My feet are clean. Ask anybody but my sister.',
        'You can hear the jars at night, when it is young.',
      ],
      site: [
        'Dig the holes for the jars first. Then the walls.',
        'The tub came up the hill on two oxen and one uncle.',
        'It will smell of wood this year. Next year it will not.',
      ],
      works: [
        'I tie each one twice. The wind unties half.',
        'Leave three buds. My mother left two, and was right.',
        'Go slowly between the rows. They remember a broken arm.',
      ],
      waits: [
        'The stakes are taller than the vines. That will change.',
        'I came up to look at them. They did nothing.',
        'Not before autumn. You may ask again in autumn.',
      ],
      full: [
        'The jars stand on the stairs now.',
        'Find me a shelf, and I will find you a cup.',
        'We sleep around the jars.',
      ],
      nobody: [
        'Somebody has to tie the vines. I have two hands.',
        'The grapes are ready. The people are not.',
        'I tread alone. It takes longer, and it is lonely.',
      ],
      paused: [
        'They told us to leave the vines. The vines went on.',
        'The tub is dry. A spider lives in it.',
        'I still walk up here in the evening.',
      ],
      cutOff: [
        'The jar cannot walk down the hill by itself.',
        'We have a fine house and no way to it.',
        'I carried one jar over the grass. Never again.',
      ],
      burns: [
        'Leave the jars. My sister is still upstairs.',
        'Water from the well. Make a line.',
        'Keep it off the rows. They took three years.',
      ],
      spring: [
        'The buds look like small ears. They hear everything.',
        'Frost at night, and nobody sleeps on this hill.',
        'We open the jars this month. The neighbours have come early.',
      ],
      summer: [
        'The grapes are green and hard. My son tried one anyway.',
        'I sit in the third row at noon. There is shade.',
        'Too much rain and it tastes of rain.',
      ],
      autumn: [
        'My feet are purple until the winter.',
        'Eat what you like. Nobody eats more than three bunches.',
        'We sing in the tub, so that we all step at once.',
      ],
      winter: [
        'Put your ear on the lid. It talks.',
        'I cut the vines and burn the wood below the soup.',
        'The hill is bare. You see all the stones again.',
      ],
      hungry: [
        'Grapes for supper again. The children stopped laughing.',
        'I would give this jar for a sack of grain.',
        'We tread slowly this year.',
      ],
      rich: [
        'A man from the town tasted it and closed his eyes.',
        'They want the old jar for a wedding.',
        'I bought a second cup. For visitors.',
      ],
    },
  },
  olivePress: {
    about:
      'Five people tend up to 20 olive trees around this house. They pick and press from November to January. Sheep may graze below.',
    who: 'The man with the donkey',
    truth:
      'Cato counts thirteen people for a large olive farm, and among them a man for the donkeys. They were not free.',
    says: {
      any: [
        'The donkey knows the way round. I only keep him company.',
        'These trees will know my grandson. I tell them his name.',
        'Two sheep keep the grass short. The third keeps me busy.',
        'Pick with your fingers. A stick breaks what comes next year.',
        'The lamp in our window burns our own oil.',
        'She salts a bowl of them for us. The bowl is small.',
      ],
      site: [
        'The stone comes first. Nobody lifts that over a wall.',
        'We measured the ring with the donkey in it.',
        'Mind the saplings. They look like sticks, I know.',
      ],
      works: [
        'Careful with that branch. It is older than you.',
        'Cold hands today. The oil helps, later.',
        'Spread the cloth wider. They roll.',
      ],
      waits: [
        'They are thin still. So was I.',
        'The donkey carries water for the neighbours until winter.',
        'I look for flowers. In June you hardly see them.',
      ],
      full: [
        'The jars have no place, so they have mine.',
        'We stopped the stone. There is nothing left to pour into.',
        'Somebody must come down here with a cart.',
      ],
      nobody: [
        'The olives fall, and I hear each one.',
        'I have a donkey and a ladder. I need people.',
        'The upper rows go to the birds this year.',
      ],
      paused: [
        'The donkey still walks to the stone each morning.',
        'We are told to wait. The trees are good at that.',
        'I oiled the beam, so that it does not forget us.',
      ],
      cutOff: [
        'There is no street, and oil does not like grass.',
        'Even the donkey looks for the road.',
        'We can press. We cannot bring.',
      ],
      burns: [
        'The donkey is out. Count the people.',
        'No water on the oil. Bring sand.',
        'Call them down from the trees. We need hands.',
      ],
      spring: [
        'We cut the middle open, so that a swallow can fly through.',
        'The lambs sleep under the oldest one.',
        'New leaves on the side of the sun.',
      ],
      summer: [
        'The flowers fell like dust. Now we wait.',
        'It is grey and green up here, and never quite hot.',
        'The sheep move with the shade. So do I.',
      ],
      autumn: [
        'Some are black already. The rest are thinking.',
        'We mend the ladders. One step is always missing.',
        'I wash the jars three times. Oil remembers.',
      ],
      winter: [
        'Bread, new oil and salt. I ask for nothing else.',
        'The stone turns, and the whole house hums.',
        'We light a fire below the trees for our fingers.',
      ],
      hungry: [
        'Oil fills nobody. It only makes you wish for bread.',
        'She put the last beans in it, and we said nothing.',
        'The donkey is thinner too.',
      ],
      rich: [
        'They burn three lamps in one room down there.',
        'Somebody sent a box to put one jar in.',
        'The donkey has a bell now.',
      ],
    },
  },
  pump: {
    about:
      'Two people tread the wheel from March to November. It lifts water one level, so a ditch can begin on higher ground.',
    who: 'A man on the wheel',
    truth: 'Vitruvius describes a water wheel like a drum. Men turn it by treading on it.',
    says: {
      any: [
        'I walk all day and I know every nail.',
        'My father walked to Pisae once. I have walked further.',
        'It goes down empty and comes up full. Like my brother.',
        'Do not talk to me on the steep part.',
        'The left step sings. I leave it so.',
        'A frog lives in the third bucket. He gets a free ride.',
      ],
      site: [
        'First the wheel. Then my feet.',
        'It must stand in the river, but not too much.',
        'I tried the step. It will do.',
      ],
      works: [
        'Hear that? That is water going uphill.',
        'We change places when the shadow reaches the post.',
        'Up there it is green now. I cannot see it from here.',
      ],
      waits: [
        'The wheel stands still, and I still feel it.',
        'I sit on the step that I like best.',
        'The water is in no hurry without us.',
      ],
      nobody: [
        'It wants two. I am one.',
        'Alone I hang on it like washing.',
        'My friend went to the harvest. The wheel misses him.',
      ],
      paused: [
        'They tied the wheel to the post.',
        'My legs do not know what to do.',
        'The ditch goes dry from the far end.',
      ],
      cutOff: [
        'I came through the reeds. Give me a street.',
        'My bread comes late, because the boy must swim.',
        'Nobody finds us here, and that is not good.',
      ],
      spring: [
        'The river is high. It helps a little.',
        'I put new grease on it, and on my knees.',
        'The first turn of the year is the heavy one.',
      ],
      summer: [
        'I am the only one in town with wet feet.',
        'They envy me at noon. In the evening they do not.',
        'We begin early. The wheel is cool then.',
      ],
      autumn: [
        'Leaves come up with the water.',
        'A few weeks more, and I walk on the ground.',
        'I wear my cloak and tread myself warm.',
      ],
      winter: [
        'We tied the wheel up, and the ducks sit on it.',
        'I walk to the baths and back. It is not the same.',
        'I cut new steps by the fire.',
      ],
      hungry: [
        'I tread faster now. The beans up there want it.',
        'They ask me when it is ripe. I only bring the water.',
        'One of us eats and the other one treads.',
      ],
      rich: [
        'A visitor asked if he could try. He lasted ten steps.',
        'They greased the wheel with good oil. I looked away.',
        'My friend has new sandals. He takes them off for this.',
      ],
    },
  },
  beans: {
    about:
      'Bean fields give two crops a year, in May and October. Get the plants in early for a full picking. Leave space in a granary.',
    who: 'A bean picker',
    says: {
      any: [
        'A full pod has a little waist between each bean.',
        'My youngest can open these faster than I can.',
        'Use your nail along the seam.',
        'I put the fattest ones in my left pocket for seed.',
        'We sing till somebody loses count.',
        'A bean slipped down my neck and came out at my ankle.',
      ],
      site: [
        'They have marked each row with a cord.',
        'We shall need baskets on both sides.',
        'I took the stones out of the first row.',
      ],
      works: [
        'I can do a whole row on my knees.',
        'Look under the low leaves too.',
        'A field this small keeps five of us busy.',
      ],
      waits: [
        'The next picking needs a clear way out.',
        'I listen for a cart coming to take the baskets.',
        'I have time to pick the stones out again.',
      ],
      full: [
        'We have beans enough to sit on.',
        'The granary must take these before we pick more.',
        "I'll hold the basket. Find a place for it.",
      ],
      nobody: [
        'Five empty baskets at the end of the field.',
        'Nobody to bend down among the rows.',
        'The weeds have the field to themselves.',
      ],
      paused: [
        'The town has left this field to rest.',
        'We hung up the baskets for now.',
        'My back has been given a holiday.',
      ],
      cutOff: [
        'A full basket needs a clear path home.',
        'Our street has fallen short of the rows.',
        'Open a way for the bean cart.',
      ],
      spring: [
        'In May we use both hands.',
        'The flowers have dark little eyes.',
        'I taste the first one before I call the others.',
      ],
      summer: [
        'What we sow now goes in an autumn pot.',
        'I pull my hat down over both ears.',
        'The roots hold a little cool earth.',
      ],
      autumn: [
        'October fills the baskets a second time.',
        'Dry pods open at a touch.',
        'I know which children like their beans raw.',
      ],
      winter: [
        'A bean underground has a long wait till May.',
        'I rub the hard earth fine between my palms.',
        'The green shows well against the dark soil.',
      ],
      hungry: [
        "We give out the split ones for tonight's pot.",
        'Keep the seed beans out of the kitchen if you can.',
        'My neighbour wants to know how soon they soften.',
      ],
      rich: [
        'The cook asks for beans all of one size.',
        'We have a pot now just for soaking them.',
        'They pay my girl to take the skins off.',
      ],
    },
  },
  pigs: {
    about:
      'Pigs feed under nearby oaks. More free oaks mean a larger herd. The hut sends pork to the granary from November through January.',
    who: 'A keeper of pigs',
    truth: 'Varro says a sow can defend herself. He advises keeping dogs to guard sheep.',
    says: {
      any: [
        'Scratch one back and eight turn towards you.',
        'I keep my lunch above the height of a pig.',
        'A pig can find a hole I spent all day closing.',
        'The little one knows me by the hand that feeds her.',
        'I walk ahead when I want to be followed.',
        'Never teach a pig how a latch works.',
      ],
      site: [
        'That bottom rail goes lower. Lower still.',
        'We test the fence with a very small pig.',
        "I've asked for a hook on the outside only.",
      ],
      works: [
        'I tap the bucket to bring them back.',
        'They find their own way under the oaks.',
        "See that strip of turned earth. They've been through.",
      ],
      waits: [
        'I need oaks that no other herd has claimed.',
        'No acorns for us on this patch.',
        'We have noses enough. It is the oaks we lack.',
      ],
      full: [
        'No room in the granary for the pork.',
        'Another load stands ready for a place to keep it.',
        'We need empty shelves at the other end.',
      ],
      nobody: [
        'No keeper came for the bucket.',
        'The gate is still tied as I left it.',
        'Four people could look after this place.',
      ],
      paused: [
        'They have stopped the work at our hut.',
        'I took the bell off the gate for now.',
        'The tally can wait till we start again.',
      ],
      cutOff: [
        'The pork cart has no way through.',
        'A pig can cross that gap. Our wheels cannot.',
        'The road gives out before the cart can reach us.',
      ],
      burns: [
        'Stand clear of the burning rails.',
        'Come away from the hut. Leave the bucket.',
        'Smoke in the thatch. Give the watch room.',
      ],
      spring: [
        'New snouts can get through the smallest gaps.',
        'I mark a piglet by its ears.',
        'Every patch of mud has a little tail.',
      ],
      summer: [
        'They wear the pond home on their backs.',
        'I look for the coolest mud first.',
        'A pig takes up more shade lying flat.',
      ],
      autumn: [
        'An acorn hits the ground once, if at all.',
        'I follow the sound of chewing.',
        'In November the first pork goes out.',
      ],
      winter: [
        'I count the small herd by the warm patches in the straw.',
        'We send the last pork in January.',
        'Wet straw freezes at the door.',
      ],
      hungry: [
        'They ask how soon the first pork can leave.',
        'I bring my bowl to the shared fire.',
        'Our street used to buy the whole joint.',
      ],
      rich: [
        'A cook came to choose a pig by its ears.',
        'New rails. The old holes will be missed.',
        'They want the best cut for a visitor from Pisae.',
      ],
    },
  },
  sheep: {
    about:
      'Sheep need meadow close to the fold. A larger share of grass means more wool in April and May. A weaver turns wool into cloth.',
    who: 'A shepherd',
    truth: 'Varro describes sheep travelling from Apulia to the hills of Samnium for summer pasture.',
    says: {
      any: [
        'One comes when I call. The rest come when she does.',
        'I count them through the gate. They count me once.',
        'A bell tells you a great deal in the dark.',
        'My sleeve smells the same as my flock.',
        'I would know the old ewe with my eyes shut.',
        'A lamb thinks any bent knee is a step.',
      ],
      site: [
        'They left the gate wide. I asked for narrow.',
        "I've marked the way out to the grass.",
        'The fence needs a smooth face on the inside.',
      ],
      works: [
        'I take the slow one out first.',
        'Keep to this side while I bring them through.',
        'A little wool stays behind on the gate.',
      ],
      waits: [
        'We need a meadow the other folds can spare.',
        'I cannot feed them on a view of grass.',
        'There is no free grazing close enough.',
      ],
      full: [
        'No room in the store for our wool.',
        'The bales are keeping the walls warm.',
        'Find me a dry place for the next fleece.',
      ],
      nobody: [
        'My crook is still by the door.',
        'There is no one to lead a flock out.',
        'Four empty places at the fold.',
      ],
      paused: [
        'We have been asked to wait here.',
        "I've wrapped the shears in cloth for now.",
        'There is no work at the fold today.',
      ],
      cutOff: [
        'A wool cart needs a street out of here.',
        'There is no way round that gap for the bales.',
        'The path to grass is little use to a cart.',
      ],
      burns: [
        'The straw is alight. Stand back from the rail.',
        "We're out. Keep the gate clear.",
        'Smoke under the eaves of the fold.',
      ],
      spring: [
        "The first fleece comes off in one piece if I'm careful.",
        'In May my hands are soft with wool grease.',
        'She looks half her size. She sounds the same.',
      ],
      summer: [
        'We start for the grass while it is still cool.',
        'A dozen noses find the same patch of shade.',
        'The ewes stand head to tail against the flies.',
      ],
      autumn: [
        'A burr in September is work for the weaver in April.',
        'We bring the flock in before the mist.',
        'The bell sounds close in the fog.',
      ],
      winter: [
        'Feel how warm it is under the wool.',
        'Snow would have to look hard to find that lamb.',
        'I wait for light to count the dark ones.',
      ],
      hungry: [
        'I leave what I can from my noon meal.',
        'They asked if the wool could buy grain.',
        'I carry an empty bag in case the merchant comes.',
      ],
      rich: [
        'The flock has a finer bell than our front door.',
        'They want pale wool for a whole room of curtains.',
        'My crook has a silver tip. The ewes noticed nothing.',
      ],
    },
  },
  landing: {
    about:
      'Fishing boats work from March through October. They share the fish within reach. Leave a way over deep water to the fishing grounds.',
    who: 'A net maker',
    says: {
      any: [
        'The space between two knots decides what comes home.',
        'I mend the holes. My sister makes them.',
        'Hold this end while I count the knots.',
        'A net is mostly holes in the right places.',
        'My thumb has a groove for the cord.',
        'I know the bottom by what tears the net.',
      ],
      site: [
        'They are setting the posts out in deep water.',
        'The plank must reach a boat at low water.',
        "I'll want hooks for the nets along that side.",
      ],
      works: [
        'A cork dips. Then the next one goes.',
        'I can tell by their shoulders if the net is heavy.',
        'They pull together on the last stroke.',
      ],
      waits: [
        'We need fish our boats can reach.',
        'There are only so many fish to go round.',
        'A boat has to get to the nets first.',
      ],
      full: [
        'We need space for the catch in a granary.',
        'Every basket on the bank has a tail hanging out.',
        'Find room for these before the next net comes in.',
      ],
      nobody: [
        'Not a hand here to hold an oar.',
        'The boats are short of people today.',
        'A good net cannot go fishing alone.',
      ],
      paused: [
        'We have drawn the nets in for now.',
        'The town has called the boats off.',
        "I keep the cord dry until we're wanted.",
      ],
      cutOff: [
        'A boat needs water. The fish cart needs a street.',
        'No way to the gate with the catch.',
        'The fish have an easier way home than we do.',
      ],
      spring: [
        'In March I count the nets again.',
        'The water still stings when I put my arm in.',
        'New cord feels stiff on the first trip.',
      ],
      summer: [
        'Fish keep best out of this sun.',
        'I dry a net in the time it takes to mend another.',
        'A wet sleeve is a pleasure today.',
      ],
      autumn: [
        "October comes round quickly when there's a tear to mend.",
        'A leaf can pull a cork under too.',
        'I put the old nets aside for winter work.',
      ],
      winter: [
        'The boats spend the winter on the bank.',
        'I have till March to mend every hole twice.',
        'In winter we fish lost hooks out of the planks.',
      ],
      hungry: [
        'I used to throw the very little ones back.',
        'Two families can stretch a fish with a deep enough pot.',
        'They meet the boats with their bowls now.',
      ],
      rich: [
        'They pay for fish that will fit one special dish.',
        'I have a bone needle for every size of cord.',
        'One cook wants to see the fish while it still swims.',
      ],
    },
  },
  quay: {
    about:
      'Barges need a clear waterway. They carry up to 4 loads each way from March through October. In free play, a lamp can bring a November barge.',
    who: 'A porter',
    truth:
      'At Ostia grain usually arrived in sacks made of plant fibres. Very few traces of the sacks survive.',
    says: {
      any: [
        'Duck before you stand up under a sack.',
        'I keep the knot away from my neck.',
        'A plank gives a little before you hear it.',
        "A man on shore always thinks there's room for one more.",
        "I've learnt to walk straight on a moving floor.",
        'I go home with a little of every load in my hair.',
      ],
      site: [
        'Put the ring where a man can reach it from below.',
        'They leave a gap between the planks for rain.',
        'A loaded cart will test those posts.',
      ],
      works: [
        'I take the end by the water.',
        'The first trip tells me where the plank bends.',
        'I know this part of the bank by heart.',
      ],
      waits: [
        'A clear stretch of water is worth looking for.',
        'I watch the bend before I put my shoes on.',
        'A barge needs an open way in.',
      ],
      full: [
        'Clear a space before the next load comes ashore.',
        'Even the weighing place has goods stacked on it.',
        'We must move something inland.',
      ],
      nobody: [
        'No one came to take the shore end of the rope.',
        'Six of us could work this quay.',
        'The lifting hooks are all on the same nail.',
      ],
      paused: [
        'I tied the rope back on the post.',
        'The quay is closed for trade just now.',
        'No loading here until the order changes.',
      ],
      cutOff: [
        'We must get from the water to the street.',
        'A load will only go as far as that gap.',
        'We need a cart road inland.',
      ],
      spring: [
        'March is when I test the ropes again.',
        'The first warm wind smells of wet rope.',
        'I check the winter knots with a knife.',
      ],
      summer: [
        'Hot tar sticks to a bare heel.',
        'I wet my neck cloth between loads.',
        'A sack throws just enough shade for my head.',
      ],
      autumn: [
        'By October I start to put the ropes away.',
        'The boards are slick with the first rain.',
        'I watch the far bank for the last sail.',
      ],
      winter: [
        'I hang the ropes up for the winter.',
        'The boards grow slippery before the first frost.',
        'The quay makes a fine place to dry a sail.',
      ],
      hungry: [
        'The sacks going inland get an audience now.',
        'Somebody is waiting to ask which load is grain.',
        'I shake my tunic out over the cooking pot.',
      ],
      rich: [
        'Bronze rings on the posts. The rope wears them smooth.',
        'A clerk follows each sack with his finger.',
        'They offer to pay me just to wait for their goods.',
      ],
    },
  },
  weaver: {
    about:
      'Wool comes from a store. We turn it into cloth for homes or for sale to another town. Leave room for the finished rolls.',
    who: 'The weaver',
    says: {
      any: [
        "Red thread round my finger. That's where I stopped.",
        'The pattern looks better from your side.',
        'I count under my breath. Speak at the end of a row.',
        'This bit goes in the hem. Nobody will see it.',
        'My first cloth grew narrower with every row.',
        'I can hear a loose thread before I find it.',
      ],
      site: [
        'I want the light over my left shoulder.',
        'The frame goes where that patch of sun is.',
        'They left a long wall for the cloth.',
      ],
      works: [
        'Take the edge and walk backwards slowly.',
        'The shuttle comes back warmer each time.',
        "Feel that. You can't find the join.",
      ],
      waits: [
        "A loom won't do much on a promise of wool.",
        'The last thread is still tied to the frame.',
        'I need a cart from the store before I can start.',
      ],
      full: [
        'Cloth up to the rafters and no room in the store.',
        'We have wrapped the last roll we can keep.',
        'The doorway is getting narrower by the day.',
      ],
      nobody: [
        'Nobody to set the first thread.',
        'Every stool is pushed under the frame.',
        'That silence is ten people missing.',
      ],
      paused: [
        'I marked my place in the row.',
        "Orders to stop. I've tied off the loose ends.",
        'I can rest my eyes for a while.',
      ],
      cutOff: [
        'Wool at the far end of a broken street again.',
        'A cart cannot bring a fleece through that gap.',
        'Join our street up so we can send the cloth out.',
      ],
      burns: [
        'Get out from between the frames.',
        'The wool is smoking. Leave it.',
        'Fire in the roof. Go through the wide door.',
      ],
      spring: [
        'I like to feel the first wool of April.',
        'The shears are busy up on the meadow.',
        'A green thread finds its way into every border.',
      ],
      summer: [
        'I can see to work until supper.',
        "I dream of making something as thin as a spider's web.",
        'The wool clings to my arms.',
      ],
      autumn: [
        "Everyone remembers the hole in last year's cloak.",
        'I start a thicker edge against the wind.',
        'I work by the window until the rain comes in.',
      ],
      winter: [
        'I sit with the finished end across my knees.',
        "There's a rush for cloth after the first cold night.",
        'I wear my mistakes under my cloak.',
      ],
      hungry: [
        'I trade the little ends for whatever will go in the pot.',
        'A neighbour brought beans for a strip of cloth.',
        'We measure a roll in loaves now.',
      ],
      rich: [
        'They want curtains for a wall without a window.',
        'A broad border takes longer. They want two.',
        "I once wove that pattern for a wedding. Now it's for towels.",
      ],
    },
  },
  conduit: {
    about:
      'Clear the Old conduit, then mend its tower to supply fountains and baths. In free play a second channel brings more water.',
    who: 'A channel digger',
    truth: 'Frontinus records repairs to two old channels in Rome. Both had begun to leak.',
    says: {
      any: [
        'I can find the old line with my heel.',
        'Water has a better eye for level than I have.',
        'A pebble under a tile can cost a morning.',
        'My grandfather left a little cross on the bend he mended.',
        "Leave a gap for my hand. I'll need it later.",
        'A frog will find a leak before I do.',
      ],
      site: [
        'We follow the old stones down.',
        'Let me scrape the roots off first.',
        'There ought to be a joint under this bank.',
      ],
      works: [
        'The sound travels further down the channel than my voice.',
        'I put my ear to the stone to find the hollow.',
        "One finger along the join. That's how I test it.",
      ],
      waits: [
        'The next part takes more than a shovel.',
        'I have the measurements here when the cart comes.',
        'We wait for what the tower still needs.',
      ],
      nobody: [
        'No hands down in the channel today.',
        'A crew could start at this end.',
        'The digging sticks stand all in a row.',
      ],
      paused: [
        "I've covered the open part for now.",
        'My mark will tell us where to start again.',
        "We've put the tools out of the wet.",
      ],
      cutOff: [
        'We need a street for the carts that bring the supplies.',
        'Nothing rolls over a ditch this wide.',
        'We can reach the spring more easily than the gate.',
      ],
      spring: [
        "I dig the new roots out while they're soft.",
        'Small frogs find damp stone before I do.',
        'The bank gives way under a careless heel.',
      ],
      summer: [
        'A damp patch is easy to find in July.',
        'People ask after the tower in this heat.',
        'The earth comes off the spade in dust.',
      ],
      autumn: [
        'I pull leaves out with a bent stick.',
        'The first rain shows which bank is low.',
        'Silt gathers at the inside of a bend.',
      ],
      winter: [
        'Cold stone numbs the ear you put against it.',
        'I take a hot brick down with my tools.',
        'The wind finds both ends of a channel.',
      ],
      hungry: [
        'Water is half a stew. We wait for the other half.',
        'We take our meal in turns so nobody eats alone.',
        'The men ask how the wheat stands.',
      ],
      rich: [
        'They offered to put a stone lion on the tower.',
        'A new iron spade cuts my day in half.',
        'The council came to see where its coins went underground.',
      ],
    },
  },
  temple: {
    about:
      'The altar serves as a shrine. The temple platform helps families settle. Walls help the harvest. A roof keeps stored grain sound. Open the temple for an August feast.',
    who: 'The keeper of the grain offering',
    truth: 'Roman artists sometimes gave Ceres a crown made of ears of wheat.',
    says: {
      any: [
        'At the altar I ask for the seed to take.',
        'I like a platform wide enough for a child to sit beside me.',
        'A wall lets the shy ones say their prayer in peace.',
        'A roof over grain means fewer hands picking out black seeds.',
        'We owe a place to everyone who carried wood.',
        'An open temple means a feast each August.',
      ],
      site: [
        'They marked the place for the altar with string.',
        'I know where the first handful of grain will go.',
        'The ground is bare enough for a beginning.',
      ],
      works: [
        'The workers know which end will face the fields.',
        'A mason measures with his arms. I measure with a loaf.',
        'They keep a clear space for the grain.',
      ],
      waits: [
        "The builders sent a list. We haven't got to the end yet.",
        'My little bowl is ready long before their work is.',
        "I'll keep the grain dry till the cart comes.",
      ],
      nobody: [
        'The tools are here. The builders have yet to come.',
        'There are no hands for the next part.',
        'I can sweep the ground while we wait for a crew.',
      ],
      paused: [
        'The builders have put their ropes away for now.',
        'I keep the place ready until work starts again.',
        'We have left the next part for another day.',
      ],
      cutOff: [
        'I can walk across the grass. The cart needs a street.',
        'The way to the gate breaks off here.',
        'They must bring the street back to this ground.',
      ],
      spring: [
        'I carry a few seeds in my palm till they are warm.',
        'We ask for enough rain to soften the field.',
        'My little girl thinks Ceres can hear a seed open.',
      ],
      summer: [
        'I choose the first whole ear the reapers bring.',
        'We keep a place in August for a feast.',
        'I am always finding straw in my hair in June.',
      ],
      autumn: [
        'I take the last good handful from the threshing floor.',
        'A farmer brought the string from his first full sack.',
        'We ask that the stored grain keep through winter.',
      ],
      winter: [
        'My mother counted the days to sowing on her fingers.',
        'We pray for the grain beneath the cold ground.',
        'I keep seed in a little cloth inside my cloak.',
      ],
      hungry: [
        'We bring a single grain today.',
        'She asked me to pray for the next street too.',
        'I know how much it cost him to bring that handful.',
      ],
      rich: [
        'They offer silver ears of wheat. I keep the real ones beside them.',
        'We have enough to invite the people who laid the first stones.',
        'The finest bowl holds the same seed.',
      ],
    },
  },
  aqueduct: {
    about:
      'Choose a spring. Build arches to carry the channel over low ground. The tower serves nearby streets. Choose who gets the first pipe, then add a second channel.',
    who: 'The surveyor',
    truth: "Almost all of Rome's first aqueduct ran underground. Only a short stretch stood above ground.",
    says: {
      any: [
        "The water can go round a rise. It won't climb one.",
        'Hold that end of the string very still.',
        'A bend costs us more pipe. A hill may cost us more.',
        'I mark the fall with my thumbnail.',
        'I once walked half a day to lose the width of one finger.',
        'A straight line on the hill takes some walking.',
      ],
      site: [
        'I want the first mark on solid ground.',
        'That peg stands where the tower will stand.',
        'We take the height at the spring first.',
      ],
      works: [
        'I check the fall again after every turn.',
        'The rope between us must clear the grass.',
        'The mason waits for my hand to come down.',
      ],
      waits: [
        'The next length needs supplies before we can lay it.',
        'I have time to walk the line once more.',
        'We measured what was missing before we sent for it.',
      ],
      nobody: [
        'Two ends of a line need at least two people.',
        'I can stand at either peg. Never both.',
        'We shall need a crew to take this further.',
      ],
      paused: [
        'I have cut a mark where the work stops.',
        "I've wound the line round its stick for now.",
        'The spring will still be there when we start again.',
      ],
      cutOff: [
        'A channel can cross a gap where a cart cannot.',
        'We need the street to bring our materials.',
        'I can trace the water better than the road home.',
      ],
      spring: [
        'Wet ground lets a peg lean overnight.',
        'The first grass hides my lowest marks.',
        'I check each bank after the spring rain.',
      ],
      summer: [
        'A little water in the level dries before I finish.',
        'I sight along the line before the heat rises.',
        'The tower has many friends in summer.',
      ],
      autumn: [
        'There is a leaf on the far peg. Leave it.',
        'I watch where the rain runs before I measure.',
        'Mud on a sandal makes a man taller.',
      ],
      winter: [
        'Cold hands make a poor knot.',
        'I can see across the valley through the bare trees.',
        'I rub the mist off the measuring rod.',
      ],
      hungry: [
        'They ask if there will be hands enough for the harvest.',
        'Our noon break has grown very short.',
        'I share a loaf with the man who keeps the channel clear.',
      ],
      rich: [
        'A straight channel still needs no gold.',
        'Two men came to argue over the first pipe in fine shoes.',
        'They pay for a second opinion. I measure twice.',
      ],
    },
  },
  marketHall: {
    about:
      'The yard sends out one seller. Stalls add another. A fish house extends their rounds. Upstairs, choose beds for merchants or fair weights for visiting farmers.',
    who: 'A seller in the yard',
    truth: 'A hall in Ostia has a mosaic of men at work measuring grain.',
    says: {
      any: [
        'I like to stand where the buyers first see the yard.',
        'A stall needs just enough room to turn a basket.',
        'I can give you the weight with or without the string.',
        'Give a merchant a bed and he stays for breakfast.',
        'Fish want the shady side of a market.',
        'A farmer remembers a fair measure all winter.',
      ],
      site: [
        'That corner will be mine if I can get there first.',
        'The posts show how far back the stalls will go.',
        'I asked them to leave a way through with baskets.',
      ],
      works: [
        'I know which door takes a little of everything.',
        'We come back through the yard to fill the baskets.',
        'The further I walk the more people know my name.',
      ],
      waits: [
        'A short shelf makes a very long morning.',
        'I check the yard for a cart every time I pass.',
        "We're still waiting for what we need here.",
      ],
      full: [
        "There's barely a space left for the buyer.",
        'We must sell a basket before we fill another.',
        'The last load took my seat.',
      ],
      nobody: [
        'A market needs a voice to start it.',
        'Nobody to mind the yard or take a round.',
        "I've never heard my own steps so clearly here.",
      ],
      paused: [
        'The town has closed the hall for now.',
        'We left our places marked with string.',
        'No calls from the yard today.',
      ],
      cutOff: [
        'The market needs a street in both directions.',
        'Our sellers cannot reach their rounds from here.',
        'A loaded cart stops well short of us.',
      ],
      spring: [
        'An early pea can draw a crowd.',
        'I bring a dry board to stand on.',
        'Spring rain adds weight to a cloak on the scales.',
      ],
      summer: [
        'I keep a damp cloth over the tray.',
        'On hot days you can tell who sells fish from outside.',
        'Buy in the morning. The shade goes by noon.',
      ],
      autumn: [
        'I can count the grain carts by the trail of sparrows.',
        'An autumn buyer wants to know how long things keep.',
        'Every farmer knows a different weight for a sack.',
      ],
      winter: [
        'The hall is warmer when it is full.',
        'Fingers go numb counting small coins.',
        'In winter I walk the sunny side first.',
      ],
      hungry: [
        'I let her weigh it herself.',
        'More people ask for a cupful now.',
        'We keep the price where even a child can see it.',
      ],
      rich: [
        'A customer asked for a cloth to match a fish.',
        'The boy who carried baskets now hires his own boy.',
        'They pay to have it carried the last two doors.',
      ],
    },
  },
  largeBaths: {
    about:
      'These baths serve up to 300 floors within 30 steps. They take twice the water and wood of the smaller baths.',
    who: 'A furnace keeper',
    truth:
      'Vitruvius advised linking three vessels so warm water would replace the hot water as people used it.',
    says: {
      any: [
        'I know the rooms above by the sound of feet.',
        'The finest floor in town looks quite plain from underneath.',
        'I can tell a wet log by its weight.',
        'These arms heat a great deal of water.',
        'My son used to think the sun heated the floor.',
        'I have never met most of the feet I hear.',
      ],
      site: [
        'Leave me room to swing a split log.',
        'That floor will stand well above my head.',
        'They are building the short passage for the heat.',
      ],
      works: [
        'I feed the fire a little at a time.',
        'A bather tapped his heel to thank me. I tapped back.',
        'Hear the wood settle in the fire.',
      ],
      waits: [
        'I need wood before I can warm a single tile.',
        'A cart of logs would change the sound down here.',
        'Tell them upstairs to give me time.',
      ],
      nobody: [
        'An empty furnace room means a cold floor.',
        "It takes twenty of us to run this place. We're short today.",
        'No one came to lift the first log.',
      ],
      paused: [
        'The order came to let the fire die down.',
        "I've stacked the wood for when we're wanted again.",
        'Now I can hear the water drip.',
      ],
      cutOff: [
        'No road in for the wood cart.',
        'A break in the street makes a cold bath.',
        'We need a clear way from the store.',
      ],
      burns: [
        'The roof is burning. Clear the rooms above us.',
        'This smoke comes down the stairs. Get out.',
        'Keep away from the door above the furnace.',
      ],
      spring: [
        'Damp logs tell you at once what they think of spring.',
        'I stand outside for the warm rain.',
        'The first swallows fly low over the woodpile.',
      ],
      summer: [
        'I sleep outside until the stones cool.',
        'My drinking jar spends the day under a wet cloth.',
        'I envy every foot in the cold room.',
      ],
      autumn: [
        'We turn the log pile after the first rain.',
        'The wind draws the flame towards the wall.',
        'I can hear a storm through the flue.',
      ],
      winter: [
        'I have company at my door on cold mornings.',
        'They stay upstairs till their fingers wrinkle.',
        'One warm tile can hold two pairs of feet.',
      ],
      hungry: [
        'I warmed their thin soup on the stones.',
        'The wood cart brings news of grain prices.',
        'We heat a small pot here for the families without a hearth.',
      ],
      rich: [
        'They want warm stone all the way to the door.',
        'Marble overhead. The same soot on my nose.',
        'They have hired someone to ask if the water is warm.',
      ],
    },
  },
};
export function buildingCard(kind: Kind, scenario?: string) {
  if (kind === 'mint' && scenario === KNOT.id) return { ...BUILDING_CARDS.mint!, about: KNOT.mintCard };
  return BUILDING_CARDS[kind];
}

export const PIECE_CARDS: Partial<Record<PieceKind, CardText>> = {
  herbs: {
    about: 'A small bed of herbs makes the street more pleasant while a gardener can tend it.',
    who: 'The cook next door',
    says: {
      any: [
        'Pinch one leaf between your fingers.',
        "That's the smell I wanted for the pot.",
        "Mint gets into other people's business.",
        'My mother could name them all with her eyes shut.',
        'The boy brings me weeds. He gets the right ones sometimes.',
        'I leave the flowers for the bees.',
      ],
      spring: [
        'I move the mint before it takes the whole bed.',
        'We eat the new leaves first.',
        'Look for the little green hooks.',
      ],
      summer: [
        'One hot stone and you can smell the whole bed.',
        'I cut before the sun comes round.',
        'My sleeves smell of supper before noon.',
      ],
      autumn: [
        'I hang the stems upside down above the door.',
        "Rub a dry leaf. There's summer again.",
        'A few seeds stick to every cuff.',
      ],
      winter: [
        'I use the last dry sprig twice.',
        'A hard little stem still smells sweet when it breaks.',
        'I know where to look under the dead leaves.',
      ],
      works: [
        'Someone has pinched out the tips. Good.',
        'A finger of bare earth between the plants.',
        'Even the mint knows its place today.',
      ],
      nobody: [
        'The grass is winning this argument.',
        'There is thyme in there somewhere.',
        'A gardener could find the edge again.',
      ],
    },
  },
  roses: {
    about: 'Gardeners care for these roses. Several beds together make a larger garden for the homes nearby.',
    who: 'A flower seller',
    says: {
      any: [
        "I cut the stem longer if it's an apology.",
        'She buys one. She wears it home herself.',
        'I keep a scrap of leather for the thorns.',
        'A thorn once went through my best sandal.',
        'You want the bud just as the tip opens.',
        'The red ones go first.',
      ],
      spring: [
        "The buds are tight as a baby's fist.",
        'I count flowers before there are flowers.',
        'The first one goes to my mother.',
      ],
      summer: [
        'A warm rose smells stronger on the way home.',
        'I sell them before the petals start to drop.',
        'Even the thorns feel hot.',
      ],
      autumn: [
        'The last petals colour the water in my bowl.',
        'I leave the red hips for the birds.',
        'We cut the long canes back from the path.',
      ],
      winter: [
        'I mend my flower baskets in winter.',
        'A bare cane can still tear a tunic.',
        'The little red points promise me work.',
      ],
      works: [
        'A clean cut above each bud.',
        'I can reach the middle without losing a sleeve.',
        'The canes have room to bow now.',
      ],
      nobody: [
        'A sleeve came away with half the hedge.',
        'These canes want a steady hand.',
        'Nobody has cut a way to the middle.',
      ],
    },
  },
  hedge: {
    about: 'A line of box bushes draws an edge round a garden. The gardener keeps the line in shape.',
    who: "The gardener's son",
    truth: 'Pliny describes box plants cut into the shape of small pointed pillars.',
    says: {
      any: [
        'My end is straight if you shut one eye.',
        'We use a string. Father says he can do without.',
        'A hedge is a wall you have to keep making.',
        'Our hens know the one thin place.',
        'I sweep the bits into my sandals.',
        'The boy next door is nearly tall enough to see me.',
      ],
      spring: [
        'Every pale leaf is a little more work.',
        'I leave the bit with the nest alone.',
        'A new shoot can spoil a straight line overnight.',
      ],
      summer: [
        'I can hear the shears from the other end.',
        'Dust sits on top like flour on a loaf.',
        'A lizard knows the shady side.',
      ],
      autumn: [
        'I comb the fallen leaves out with my fingers.',
        'The little gaps show where the wind gets in.',
        'We find lost things when we trim the sides.',
      ],
      winter: [
        'The frost has drawn a line straighter than mine.',
        'A green edge when the beds are bare.',
        'The blackbird goes in at the bottom.',
      ],
      works: [
        'Father checked the line and said nothing. Good.',
        'You could rest a cup along the top.',
        'We trimmed both sides before breakfast.',
      ],
      nobody: [
        'My end has met the other end across the path.',
        'It needs shears before it needs a name.',
        'The string has disappeared inside it.',
      ],
    },
  },
  clippedBird: {
    about: 'A gardener clips a box bush into a bird. It can stand at the centre of a larger garden.',
    who: 'A child at the hedge',
    truth: 'Pliny says a gardener could put his own name among the shapes cut in box.',
    says: {
      any: [
        'I gave it a worm once. It kept very still.',
        'The beak was longer before my brother helped.',
        'If you stand here it looks straight at you.',
        'A real bird sat on it. That made two.',
        "I think it's sitting on a very big egg.",
        'It flies when I shut my eyes.',
      ],
      spring: [
        'It has grown a green tongue.',
        'I found a nest under its wing.',
        'Little leaves where the feathers should be.',
      ],
      summer: [
        'A bee went in one ear and out of its tail.',
        'I think the shadow is a different bird.',
        'I sit on the side without a beak.',
      ],
      autumn: [
        'A red leaf makes a fine comb.',
        'It stays when all the others fly off.',
        "The tail is full of other trees' leaves.",
      ],
      winter: [
        'The frost has made it a white bird.',
        'I put my old scarf round it yesterday.',
        'The sparrows sleep inside a bigger bird.',
      ],
      works: [
        'He did the beak with the little shears.',
        'You can see both feet again.',
        'One snip and it stopped looking like a fish.',
      ],
      nobody: [
        'I liked it better when it had a head.',
        "It's growing another wing.",
        'We need the man who knows which bits are bird.',
      ],
    },
  },
  fruitPot: {
    about: 'A little tree in a clay pot marks the end of a path. A gardener tends it with the other plants.',
    who: 'A nursery keeper',
    truth: 'Cato describes rooting a branch through a hole in a pot while it was still attached to the tree.',
    says: {
      any: [
        'I turn it so the other side gets some sun.',
        'A pot lets a tree change its mind about a street.',
        'A dry pot makes a little sigh when you water it.',
        'A root has found the little hole underneath.',
        'The handle is for looking at. Lift from below.',
        'A small tree gets a great deal of advice.',
      ],
      spring: [
        'A new leaf still folded down the middle.',
        'We top up the earth after the rain.',
        'One flower on a tree this size is quite enough.',
      ],
      summer: [
        'The clay drinks first on days like this.',
        'I stand it where the roots stay cool.',
        'A small pot dries between two visits.',
      ],
      autumn: [
        'I turn the heavy side towards the wall.',
        'One fruit bends the whole branch.',
        'The fallen leaves fit in one hand.',
      ],
      winter: [
        'I wrap straw round the pot on cold nights.',
        'The wall keeps the worst wind off.',
        'Wait till spring to judge a bare twig.',
      ],
      works: [
        'There is a thumb of space for water above the soil.',
        'Somebody loosened the earth with a stick.',
        'The little trunk stands straight again.',
      ],
      nobody: [
        'A weed has put down roots beside the trunk.',
        'The earth has drawn away from the pot.',
        'One gardener could save this little tree.',
      ],
    },
  },
  flowerRing: {
    about:
      'A round bed of flowers gives a garden a centre. Leave enough gardeners to keep the whole bed in bloom.',
    who: 'The woman with the shears',
    says: {
      any: [
        'Begin with the outside row. The middle can wander.',
        'The dog takes the shortest way across a circle.',
        "One gap. That's where I kneel.",
        'You can walk round twice before you find the same colour.',
        'I plant the little ones where little hands can reach.',
        'My brother draws a better circle with a cart wheel.',
      ],
      spring: [
        'Little fists of green all round the rim.',
        'The first bee visits in a straight line.',
        'New plants leave room for footprints. Unfortunately.',
      ],
      summer: [
        'One side wakes before the other in the sun.',
        'I water round the edge and work my way in.',
        'The bees go round the wrong way.',
      ],
      autumn: [
        'I shake the dry heads into a bag.',
        'Even the bare stalks keep the curve.',
        'A ring of seed for next year.',
      ],
      winter: [
        'A string remembers the circle under the mud.',
        'I mend the rim where the rain washed through.',
        'The sparrows have the middle to themselves.',
      ],
      works: [
        'The little gap has closed at last.',
        'One walk round with the shears before dinner.',
        'You can see the curve from the upper rooms.',
      ],
      nobody: [
        'The circle has begun to wander.',
        'I need a gardener to find the far edge.',
        'Long grass in the middle again.',
      ],
    },
  },
  arbour: {
    about:
      'Vines over a wooden frame make a sheltered centre for a garden. A gardener trains the shoots along the wood.',
    who: 'The younger sister',
    says: {
      any: [
        "She tells me things here she won't say indoors.",
        "We sit back to back when we've quarrelled.",
        'A vine has tied our two seats together.',
        'You can see the street. The street has to look harder.',
        'We agreed to meet here after the washing.',
        "She leaves room for me even when she's cross.",
      ],
      spring: [
        'I help the first shoot round the post.',
        'A little shade just big enough for a nose.',
        'We can see the sky between the new leaves.',
      ],
      summer: [
        'We move along the seat as the sun moves.',
        'She reads to me till the bees drown her out.',
        'A patch of light has reached her knee.',
      ],
      autumn: [
        'One grape fell straight into my cup.',
        'We share the last bunch. She counts.',
        'Half the roof came down in leaves last night.',
      ],
      winter: [
        'I can see her coming through the bare sticks.',
        'We sit on our hands to warm them.',
        'The vine still holds the shape of the roof.',
      ],
      works: [
        'The shoots are tied high enough for both of us.',
        'The gardener left a little window on my side.',
        'You can walk under without bending now.',
      ],
      nobody: [
        'A vine has taken my place.',
        'We could use a hand with this knot of stems.',
        'The way in is growing shut.',
      ],
    },
  },
  orchard: {
    about:
      "Fruit trees fill a broad garden court. They need gardeners. The fruit stays here and does not fill the town's granary.",
    who: 'A fruit grower',
    truth: "In Pliny's garden, fruit trees grew among the clipped bushes.",
    says: {
      any: [
        'You can tell which branch hangs over the street.',
        'A good tree feeds the boy next door first.',
        'I planted that one when my daughter got her first tooth.',
        'We take turns with the ladder.',
        'Every child swears the lowest branch broke by itself.',
        'My wife calls it ripe when it runs down your arm.',
      ],
      spring: [
        'I do my sums in blossom and start again in autumn.',
        'The bees found the first open flower before I did.',
        "A late frost can change a whole year's plans.",
      ],
      summer: [
        'I prop the heavy branches with forked sticks.',
        "It's cooler in the middle of the court.",
        'A green pear teaches patience rather late.',
      ],
      autumn: [
        'Set the bruised ones apart for supper.',
        'I can hear a ripe one land from my bed.',
        'Twist once. If it holds, leave it.',
      ],
      winter: [
        'I choose the branches to cut when I can see them.',
        'A bare tree shows every old mistake.',
        'The ladder spends winter on its side.',
      ],
      works: [
        'A fresh tie on each young trunk.',
        'The gardener knows how wide to leave the path.',
        'You can wheel a basket between the rows.',
      ],
      nobody: [
        'Shoots all the way up the trunks.',
        'The little path between the trunks has gone into hiding.',
        'A little work here would save a broken branch.',
      ],
    },
  },
  trough: {
    about:
      'A trough draws water from a tower and makes the street more pleasant. It gives no household its daily water.',
    who: 'A carter',
    says: {
      any: [
        'He always takes the end furthest from me.',
        'Watch the ears while he drinks.',
        'An ox can finish his drink in his own time.',
        'I lean my load on that corner.',
        'The marks along the rim are from the bits.',
        'He keeps me between his eyes and the flies.',
      ],
      spring: [
        'The swallows take mud from just beneath the lip.',
        'A foal once met its own nose here and ran.',
        'There are little tracks along the damp edge.',
      ],
      summer: [
        'We look for this corner first in the heat.',
        'I shade his eyes with my hand.',
        'The stone is warmer on this side.',
      ],
      autumn: [
        'I pull out the leaves before I bring her up.',
        'The first rain washes a summer off that stone.',
        'Mud on the rim belongs to the pigs.',
      ],
      winter: [
        'He tests the cold with one lip.',
        'My fingers leave marks in the frost.',
        'I rub his nose dry with my sleeve.',
      ],
      works: [
        'That little trickle means we can stop a while.',
        'I can see the bottom between the ripples.',
        'He drinks without once lifting his head.',
      ],
      waits: [
        'A dry trough makes a poor promise to an ox.',
        'Only dust where the water should be.',
        'Find out if the tower can spare us some.',
      ],
    },
  },
  pool: {
    about:
      'Garden pools join to make a larger sheet of water. A tower must supply them. They are for looking at.',
    who: 'A girl on the rim',
    truth: 'At Pompeii a garden fountain was covered with coloured mosaic and shells.',
    says: {
      any: [
        'My brother says the middle is deeper. He fell in.',
        'I come here to practise drawing circles.',
        'I can sit here till somebody counts the children.',
        'This stone fits my feet.',
        'We hold races with fallen leaves.',
        'I keep four white pebbles here to show the corners.',
      ],
      spring: [
        'I launch half a nutshell with an ant in it.',
        'There is green between the stones again.',
        'I check for tadpoles on the way home.',
      ],
      summer: [
        'We sit with our sandals in a row behind us.',
        'The rim is too hot for bare legs.',
        'My friend brings a leaf for a sail.',
      ],
      autumn: [
        'A brown leaf looks like a little shoe.',
        'The wind puts everything in one corner.',
        'We collect the red ones for my sister.',
      ],
      winter: [
        'We draw on the frost before the sun comes.',
        'The low sun gets right in my eyes.',
        'I keep my toes inside my shoes now.',
      ],
      works: [
        'There are two skies. I can touch the bottom one.',
        "My brother's face goes to pieces when I drop a stone.",
        'The clouds go right under my feet.',
      ],
      waits: [
        'I can fetch my pebble without getting wet.',
        'Just a little dust in the deep end.',
        'My boat is waiting for water too.',
      ],
    },
  },
  urn: {
    about:
      "A tall pot made from the town's pottery. It stands among the stonework and can give a square a centre.",
    who: "The potter's niece",
    says: {
      any: [
        'I could hide in it last year.',
        'My uncle turned that lip with a wet leaf.',
        'Tap very gently. Now put your ear to it.',
        'A crack would give a shorter note.',
        'The marks inside are where his fingers went round.',
        'I held my breath when they carried it here.',
      ],
      spring: [
        'A wren has been measuring the mouth for a nest.',
        'It fills a little with each shower.',
        'I drop in a petal to see how far it falls.',
      ],
      summer: [
        'The shady side stays cool past dinner.',
        'Dry clay makes my palm go white.',
        'An echo comes out warm from there.',
      ],
      autumn: [
        'I fish leaves out with a bent twig.',
        'A wet rim is much darker than the rest.',
        'The wind has taught the mouth a low note.',
      ],
      winter: [
        'An empty pot makes a louder sound in winter.',
        'I scrape the frost off the handles first.',
        'The hollow part keeps the wind off a tiny mouse.',
      ],
    },
  },
  wall: {
    about:
      'Build the wall against a clay pit or pig hut. It shields homes on that side beyond the first tile.',
    who: 'The woman next door',
    says: {
      any: [
        'We pass dishes over it and settle arguments round the end.',
        'I asked for it just high enough to lean on.',
        "The other side is my sister's idea of white.",
        'It keeps the hens out better than it keeps the news in.',
        "I know she's at home when the broom comes over.",
        'One stone turns a little. We leave messages under it.',
      ],
      spring: [
        'A green thread has come out between two stones.',
        'I can hear a new brood beyond it.',
        'The joins turn dark before the first drop reaches the ground.',
      ],
      summer: [
        'Our cat follows the strip of shade all afternoon.',
        'The top is hot enough to dry a wet cloth.',
        'I leave the figs on the sunny side.',
      ],
      autumn: [
        'We sweep the leaves each to our own end.',
        "The wind chooses who gets the other's leaves.",
        'I put a tile over the loose stone before it rains.',
      ],
      winter: [
        "The frost starts on my sister's side.",
        'My sister hangs an old mat over the gap to stop the wind.',
        'We meet on the sunny side in winter.',
      ],
    },
  },
  paintedWall: {
    about:
      'A border of fired clay with a picture on it. Like a plain garden wall, it can screen homes from some of the trouble beyond.',
    who: 'The painter',
    truth: 'In a painted garden at Pompeii, birds bend to drink from a fountain.',
    says: {
      any: [
        'A painted door has to look worth opening.',
        'The boy asked me where the path goes. I had to think.',
        'That blue cost me half the wall.',
        "I put my wife's little dog in every garden I paint.",
        'The bird was meant to cover a thumb mark.',
        'A fly landed on my grapes. I went home pleased.',
      ],
      spring: [
        'I learnt that green from a leaf behind my ear.',
        'The first real flowers make mine look rather stiff.',
        'A swallow tried the eaves I painted.',
      ],
      summer: [
        'I paint the shade in the morning while I can see it.',
        'The plaster dries faster than my hand moves.',
        'Stand back. Your shadow finishes the tree.',
      ],
      autumn: [
        'A wet wall gives my colours back for an hour.',
        'My vine keeps its grapes through the picking.',
        'A leaf stuck there. I painted round it.',
      ],
      winter: [
        'I save the sunny end for my cold fingers.',
        'My garden has flowers all winter.',
        'The white on the top is frost. The rest is mine.',
      ],
    },
  },
  bench: {
    about: 'A wooden seat adds a place to rest to a street or square. It takes wood from a store.',
    who: 'A retired porter',
    says: {
      any: [
        'I spent forty years getting things off my back.',
        'Leave a space. Somebody always comes.',
        'I can tell the time by who sits down.',
        "There's a knot in the middle. That's how we divide it.",
        'The end by the street has the better news.',
        'He said he could stay a moment. We saw the lamps lit.',
      ],
      spring: [
        'I wipe the rain off with the back of my cloak.',
        'The first dry seat in spring is worth getting up early for.',
        'We sit a little further apart now.',
      ],
      summer: [
        'Move one hand over. There is shade enough for two.',
        'The sun gets to this end last.',
        'You can sleep sitting up with practice.',
      ],
      autumn: [
        'I bring a folded sack for the damp.',
        'A leaf has taken my place.',
        'We keep a seat for the man who brings the nuts.',
      ],
      winter: [
        'I walk past twice to warm myself before I sit.',
        'One strip of sunlight. We take turns.',
        'I can see who sat here by the gaps in the frost.',
      ],
    },
  },
  paving: {
    about: 'Fired clay underfoot turns open ground into a square. Lay more beside it to widen the square.',
    who: 'A tile layer',
    says: {
      any: [
        'Start with a straight edge and forgive the last row.',
        'That little hollow is the print of a chicken.',
        'My boy picked that tile out of a whole load.',
        'A wheel finds a high corner before your eye does.',
        'Count from the other side. They come out even.',
        'I like the sound a new sandal makes here.',
      ],
      spring: [
        'A little rain is the best test of my work.',
        'Weeds learn the pattern very quickly.',
        'The mud stops in a straight line.',
      ],
      summer: [
        'Bare feet cross this part at a run.',
        "The tiles keep the day's heat long after supper.",
        'I wet each one before I set it.',
      ],
      autumn: [
        "A wet tile shows the maker's thumb.",
        'I sweep along the joints for the little seeds.',
        'A curled leaf is enough to turn a heel.',
      ],
      winter: [
        'Mind the dark ones. They hold the frost longer.',
        'Here is where the first morning sun reaches us.',
        'Cold makes a loose tile sound hollow.',
      ],
    },
  },
  plane: {
    about:
      'A broad plane tree gives a square a shady centre. Nearby homes count it among the trees of their street.',
    who: 'A letter reader',
    truth: 'Pliny describes ivy running from one plane tree to the next in his garden.',
    says: {
      any: [
        "I read other people's letters here. I keep my voice low.",
        'A big leaf makes a fine marker for my place.',
        'I know every patch of colour on this trunk.',
        'Stand with the light behind my shoulder.',
        'One man comes back each week for the same letter.',
        'I read the name at the end twice if they wish.',
      ],
      spring: [
        'A new leaf is the colour of the light under it.',
        'The first little shadows fall across my page.',
        'I brush the flowers off before I fold the letter.',
      ],
      summer: [
        'Half the street can wait under this crown.',
        'The light moves over the words as I read.',
        'I have company under here till dark.',
      ],
      autumn: [
        'The leaves are almost large enough to write home on.',
        'Wind turns the page for me.',
        'I keep a stone on the loose sheets.',
      ],
      winter: [
        'I take the side of the trunk out of the wind.',
        'The pale bark shows in the early dark.',
        'Now the sun can get at the small writing.',
      ],
    },
  },
  cypress: {
    about:
      'A tall narrow tree. A row of cypresses can mark the way along a street and make it more pleasant for nearby homes.',
    who: 'A visitor',
    says: {
      any: [
        'I told them to meet me by the tall one.',
        "Keep that dark tip in sight and you'll find the street.",
        'There is very little room between a cypress and its shadow.',
        'A voice carries a long way down a row like this.',
        'I found this place by looking up.',
        'You can see which way the wind goes before you feel it.',
      ],
      spring: [
        'I brush yellow dust off my sleeve as I pass.',
        'The little cones fit neatly in my palm.',
        'A nest so close to the trunk I nearly missed it.',
      ],
      summer: [
        'One slim strip of shade. Stand sideways.',
        'It smells of warm wood at this corner.',
        'The tip hardly moves in the noon heat.',
      ],
      autumn: [
        'Rain runs straight down the middle.',
        'The wind sings higher up than I can reach.',
        'I pick up a cone to take home.',
      ],
      winter: [
        'One green line above a row of bare roofs.',
        'Mist hides the tip before it hides the street.',
        'A bird shakes the rain off on my collar.',
      ],
    },
  },
  almond: {
    about:
      'A flowering tree beside the street. Its blossom is for the neighbourhood. It adds no food to the granary.',
    who: 'The beekeeper',
    says: {
      any: [
        'I hear the tree before I see the workers.',
        'My bees need no directions.',
        'That low fork is where I caught my first swarm.',
        'My daughter counts the visits to one branch.',
        'I never stand between a bee and home.',
        'We both watch the same twig for different reasons.',
      ],
      spring: [
        'The first pale flower brings half my bees out.',
        'Blossom falls into my hair while I listen.',
        'A cold morning keeps the bees in bed.',
      ],
      summer: [
        'Look for a green shell between those two leaves.',
        'There is a little sticky gold where the bark split.',
        'I count the fruit while I wait for shade.',
      ],
      autumn: [
        'Shake the branch over a cloth. Mind your head.',
        'I hear the shells crack next door after dark.',
        'A nut rolled right through the open door.',
      ],
      winter: [
        'That bare twig will be first. I put a thread on it.',
        'We all wait for the almond to start the year.',
        'I look for the swelling at the tip.',
      ],
    },
  },
  kerb: {
    about:
      'A tree at the edge of the road leaves the middle clear for traffic. Plant a row to mark an avenue.',
    who: 'The street sweeper',
    says: {
      any: [
        'I sweep round the root. The root grows round the stone.',
        'A cart leaves just enough room for me and my broom.',
        'Every dog in town has business here.',
        'There was a paving stone where that root is now.',
        'The children keep their marbles in the hollow.',
        'I leave the clean side for people with long hems.',
      ],
      spring: [
        'A bud will stick to the broom all the way home.',
        'I give the little shoots a wide turn.',
        'Rain carries the petals in a line by the kerb.',
      ],
      summer: [
        'A circle of cool dust round the trunk.',
        'The driver stops with his head just under the leaves.',
        'I lean my broom where the handle stays cool.',
      ],
      autumn: [
        'I start here. By the time I get back I start again.',
        'Leaves lodge between the wheel and the kerb.',
        'My son leaps into every pile as soon as I turn.',
      ],
      winter: [
        'I can put the broom right through the bare twigs.',
        'A thin line of ice follows the kerb.',
        'Mud on the bark shows how high a passing wheel can throw it.',
      ],
    },
  },
  pergola: {
    about:
      'A line of timber frames over the street makes a covered walk. Extend it to carry the shade further.',
    who: 'The carpenter',
    says: {
      any: [
        'Two uprights and a beam. Try getting them to agree.',
        'A tall man has just passed. I can put the rule away.',
        'I leave the pegs a little proud for hanging things.',
        'My daughter steps on every stripe of light.',
        'A long walk like this starts with one good post.',
        'Sight along the top. Tell me if it dips.',
      ],
      spring: [
        'I guide the first shoots up with string.',
        'A fresh cut smells sharp after rain.',
        'The birds are inspecting my joints.',
      ],
      summer: [
        'The shade moves one beam at a time.',
        'People slow down as soon as they get under it.',
        'I keep my lunch on the cool side of a post.',
      ],
      autumn: [
        'Rain finds every knot in a beam.',
        'I take the dead vines off before the wind does.',
        'A row of small birds sits out the shower.',
      ],
      winter: [
        'The bare ribs show just how straight we worked.',
        'I check the feet of the posts for rot.',
        'Low sunlight reaches clear through to the other side.',
      ],
    },
  },
  crossroads: {
    about:
      'A small shrine marks a meeting of streets. It needs a working shrine or temple within 6 tiles to care for it.',
    who: 'A woman on her way home',
    says: {
      any: [
        'I always leave something here on my way back.',
        'My sister comes by the other street. We meet here.',
        'A pinch of flour fits in the fold of a tunic.',
        'My son says good morning here even when he is late.',
        'I stand on this side to let the carts pass.',
        'Two streets hear the same prayer.',
      ],
      spring: [
        "My first flower goes here, even if it's a weed.",
        'A bird has taken the wool I left.',
        'I ask for a dry walk home through the showers.',
      ],
      summer: [
        'I wait for the shade to reach the little ledge.',
        'A single drop of oil runs all the way down.',
        "The warm stone smells of yesterday's flowers.",
      ],
      autumn: [
        'I bring a few nuts from the path.',
        'A leaf will do for a dish today.',
        'The wind took my little bunch of grapes apart.',
      ],
      winter: [
        'A small flame looks large on the dark way home.',
        'My fingers leave a mark in the frost here.',
        'I bring a little wool in the cold months.',
      ],
      works: [
        'I can smell the fresh oil from across the street.',
        'The keeper has swept both ways to the corner.',
        'A clean ledge for what we bring.',
      ],
      nobody: [
        'No keeper has come from a shrine or temple.',
        'It needs a shrine close enough to send someone.',
        'The old offerings lie where we left them.',
      ],
    },
  },
  offering: {
    about:
      'People leave small gifts on this wooden table. A working shrine or temple within 6 tiles sends someone to tend it.',
    who: "A baker's daughter",
    says: {
      any: [
        'Father makes a little loaf especially for this table.',
        'I carry it here on both palms.',
        'I was just tall enough last year to see the top.',
        'We always leave the first one whole.',
        'I turn the mark up so they know whose it is.',
        "There's room beside mine for yours.",
      ],
      spring: [
        'I put a tiny flower in the soft dough.',
        'My mother sends the first green herbs.',
        'There is a row of wet prints along the edge.',
      ],
      summer: [
        'The bees know when I bring a honey cake.',
        'I cover mine with a leaf against the flies.',
        'A little oil goes clear in the heat.',
      ],
      autumn: [
        'I have brought the two figs that grew together.',
        'A walnut rolls until it finds a split in the board.',
        'Father sends a loaf shaped like a bunch of grapes.',
      ],
      winter: [
        'A warm loaf clears the frost beneath it.',
        'I carry the cake inside my cloak.',
        'This is where I come before the light goes.',
      ],
      works: [
        'The keeper leaves the front clear for short arms.',
        'Somebody has washed the board for us.',
        "Yesterday's crumbs are gone.",
      ],
      nobody: [
        'I miss the woman who used to tend this table.',
        'Nobody from a temple has come by.',
        'A shrine nearby could send a keeper.',
      ],
    },
  },
  figure: {
    about: 'A small god in fired clay. It needs the care of a working shrine or temple within 6 tiles.',
    who: 'The modeller',
    says: {
      any: [
        'I smooth the eyelids with the end of a reed.',
        'My hands shake most on the little fingers.',
        'I make a hollow inside so the clay can dry.',
        'You have to turn it round to see the folds.',
        'The woman who asked for it wanted a kind face.',
        'I shaped the feet first. They have to carry the rest.',
      ],
      spring: [
        'A little rain brings out the red in the clay.',
        'Someone laid a single bud across the feet.',
        'A snail has climbed the folds overnight.',
      ],
      summer: [
        'I warm my hand on the shoulder in the evening.',
        'Clay remembers the heat long after the sun has gone.',
        'Dust settles first in the eyes.',
      ],
      autumn: [
        'A wet leaf fits round the shoulders like a cloak.',
        'I wipe out the rain from the little hands.',
        'A grape lies in the hollow at the feet.',
      ],
      winter: [
        'Frost picks out the folds I nearly rubbed away.',
        'A white line round the feet this morning.',
        'Even the little toes have caps of frost.',
      ],
      works: [
        "I can see the keeper's cloth has reached the ears.",
        'A clean place at the feet for a gift.',
        'Fresh flowers against the clay today.',
      ],
      nobody: [
        'Dust has filled the little folds.',
        'A keeper from a nearby shrine could see to this.',
        'No one has come to clear the old gifts away.',
      ],
    },
  },
  trophy: {
    about:
      'A public reminder of a deed or a finished great work. Each one you earn gives you a place to put up a memorial.',
    who: 'The letter cutter',
    says: {
      any: [
        'I leave space between names for the eye to rest.',
        'One wrong letter and the name belongs to someone else.',
        'I start with the longest word.',
        'My mother comes to read it. She knows which cuts are mine.',
        'A small child traces the letters from the wrong end.',
        'The people at the back ask for bigger letters.',
      ],
      spring: [
        'I clean the green out of the deepest cuts.',
        'The first shower leaves every letter dark.',
        'Swallows have made a home above my best work.',
      ],
      summer: [
        'At noon the letters disappear. Come back when the light slopes.',
        "I hang a cloth over the part I'm cutting.",
        'Warm stone leaves white dust on both knees.',
      ],
      autumn: [
        'A wet leaf can change a whole name.',
        'I sweep the foot clear for people to stand on.',
        'The first rain brings the letters out again.',
      ],
      winter: [
        'The frost writes over my work in white.',
        'A short name is a kindness on a cold day.',
        'The low sun fills each cut with shade.',
      ],
    },
  },
};
export const CROSSING_CARDS: Partial<Record<CrossingKind, CardText>> = {
  planks: {
    about:
      'A short wooden crossing for people on foot. Carts need another way. The planks are too low for boats to pass beneath.',
    who: 'A boy on foot',
    says: {
      any: [
        'You can see water in the cracks between your toes.',
        'One board says something when you step on it.',
        'My sister goes across sideways to keep an eye on the fish.',
        'I used to take my shoes off here.',
        'An ant has the whole plank to itself.',
        'I stop in the middle to spit a cherry stone.',
      ],
      site: [
        'I tried to lend them my bit of wood.',
        'One more board would reach the bank.',
        'I promised not to test the first one.',
      ],
      works: [
        'My toes get all the way across dry.',
        "You first. I'll wait on the grass.",
        'The boards move just enough to feel.',
      ],
      waits: [
        'We can share this end until they pass.',
        'It is a long wait for such a short walk.',
        'I can see the other side quite well from here.',
      ],
      cutOff: [
        'We must go round on foot again.',
        'My friend waves from the other end.',
        "I can't get across from here.",
      ],
      paused: [
        "They've stopped us crossing for now.",
        'I sit on the bank till they open it.',
        'We have to call across again.',
      ],
      spring: [
        'The first little frogs sit on the damp ends.',
        'I can see the new reeds under the plank.',
        'Mud prints twice as big as my feet.',
      ],
      summer: [
        'I can put my whole shadow across the water.',
        'The cracks make bright stripes on the stream.',
        'It smells of warm wood and deep mud.',
      ],
      autumn: [
        'A wet leaf took me halfway over on one heel.',
        'The little gaps all fill with seeds.',
        'Leaves go under faster than I can run.',
      ],
      winter: [
        'I test the slippery bit with a stick.',
        'The first footprints in the frost are never mine.',
        'The dog puts all four feet on one plank.',
      ],
    },
  },
  timberLow: {
    about:
      'A low wooden bridge takes carts and people. It can cut off fishing boats or a barge. Check the waterway before you build.',
    who: 'A cart driver',
    says: {
      any: [
        'I know the weight of a cart by the note it plays.',
        'I let the ox look at the water first.',
        'A bridge saves the long way round the bend.',
        "I can hear my brother's loose wheel from either bank.",
        'You cannot drive a cart and wave with both hands.',
        'The little ones call out to make the boards answer.',
      ],
      site: [
        'They drive the posts in time with a song.',
        'My ox is very interested in the first few boards.',
        "We'll want a good firm bank for the wheels.",
      ],
      works: [
        'Listen to all four wheels come back onto earth.',
        'The axles just clear the posts.',
        'I take the middle with a full load.',
      ],
      waits: [
        'The load ahead is hardly moving.',
        'I could count every nail from here.',
        "There's time to check the straps again.",
      ],
      nobody: [
        'The builders have left their hammers by the bank.',
        'No crew here to set the beams.',
        'I count six places for working hands.',
      ],
      cutOff: [
        'No crossing here with a cart now.',
        'My ox has decided to take the long road.',
        'We must turn the load back on this bank.',
      ],
      paused: [
        "They've shut the way across for now.",
        'Both banks have a good view of the closed bridge.',
        "I'll take the road round till it opens.",
      ],
      spring: [
        'Twigs gather against the posts after the rain.',
        'The ox knows where the mud begins.',
        'I scrape the wheels before I get to the boards.',
      ],
      summer: [
        'The planks smell of warm pitch.',
        'On a dry day the axles do all the talking.',
        'I can see the fish taking shade underneath.',
      ],
      autumn: [
        'The wind pushes the leaves up against the wheel guards.',
        'A wet deck makes me lead the ox.',
        'The first cart makes two clear lines through the leaves.',
      ],
      winter: [
        'Ice starts where the wood meets the bank.',
        'My fingers stick to the cold ring on the harness.',
        'That little creak sounds louder in the frost.',
      ],
    },
  },
  timberHigh: {
    about:
      'A taller bridge carries carts and people. Small boats and barges can pass underneath. Allow room for the climb on both banks.',
    who: 'A boatman',
    says: {
      any: [
        'From below you can tell who wears nails in their shoes.',
        'I always duck. A man only forgets once.',
        'The fish have a roof of their own.',
        'Listen for a cart while your head is under there.',
        'They walk uphill. I sit down all the way.',
        'A child dropped a fig. I said thank you from below.',
      ],
      site: [
        'They toss a little line across to pull the big rope after.',
        'I count the blows it takes to seat a beam.',
        'We watch the gap they leave above the water.',
      ],
      works: [
        'First the shadow goes over us. Then the cart.',
        'There is room to keep the oars out.',
        'I get a second voice under these boards.',
      ],
      waits: [
        'The queue goes right down the slope.',
        'I can hear one wheel complaining up there.',
        'Plenty of time to see the view today.',
      ],
      nobody: [
        'No hammers up there. They need a crew.',
        'A timber that long needs more than my two hands.',
        'The rope hangs waiting for someone to pull.',
      ],
      cutOff: [
        'The river is open. The way across is broken.',
        'I can see the gap from the water.',
        'A cart must look for another crossing.',
      ],
      paused: [
        'They have closed the deck for now.',
        'I see the same faces on both banks.',
        'The road above us is taking a rest.',
      ],
      spring: [
        'Water carries whole branches past the posts.',
        'Two swallows are arguing over the same beam.',
        'We get a second shower going underneath.',
      ],
      summer: [
        'A short cool spell halfway down the river.',
        'The posts have dark wet boots under the water.',
        'A whole boat fits in the noon shadow.',
      ],
      autumn: [
        'The leaf that fell behind us has won the race.',
        'A little rain comes through each joint.',
        'The wind is stronger up where the carters sit.',
      ],
      winter: [
        'I look up for icicles before I go under.',
        'Mist leaves the deck hanging in the air.',
        "Frost along every beam draws the carpenter's work again.",
      ],
    },
  },
  stone: {
    about:
      'Two carts can meet on this bridge, and it never needs mending. Boats pass under three tiles or more. Piers go up only from June to September.',
    who: 'A bridge builder',
    says: {
      any: [
        'I used to wait for the other cart. Now I wave.',
        'The keystone went in last. My cousin sat on it.',
        'There is a small fish cut under the second arch. Mine.',
        'Put your ear here when a cart goes over.',
        'The river leans on it. It leans back.',
        'My knees know the depth of every pier.',
      ],
      site: [
        'We set the piers at low water. The arches can wait.',
        'The wooden frame carries the arch until the arch can.',
        'Mind the rope. There is half a pier on it.',
      ],
      works: [
        'Two drivers stopped in the middle to talk. Nobody shouted.',
        'Feel that. Nothing moved.',
        'The wheels have not found a loose block yet.',
      ],
      waits: [
        'A sheep lay down in the middle.',
        'So many carts that even two lanes are short.',
        'I count axles while they sort it out.',
      ],
      nobody: [
        'My crew is somewhere else today. The river goes on without us.',
        'Ten men could have closed that arch today.',
        'A heron stands where I should be standing.',
      ],
      cutOff: [
        'A fine bridge. Now somebody must bring a street to it.',
        'It starts in a field and ends in another.',
        'Only goats have crossed so far.',
      ],
      paused: [
        'There is a rope across it, and a boy to watch the rope.',
        'They closed it. The stones do not mind.',
        'I walked home the long way. I built the short one.',
      ],
      spring: [
        'High water shows me what I did well.',
        'A whole tree went under without a scratch.',
        'Brown water up to my mark, and no further.',
      ],
      summer: [
        'Children jump from the side. I made it smooth for hands.',
        'You can see the feet of the piers now.',
        'The shade below is the best room in town.',
      ],
      autumn: [
        'I clear the branches before they make a dam.',
        'Lime wants dry days. I am asking for three.',
        'Leaves go under one arch and come out of the other.',
      ],
      winter: [
        'Ice rings each pier like a collar.',
        'We throw sand on the hump each morning.',
        'My hands ache before the river rises.',
      ],
    },
  },
  ferry: {
    about:
      'A crew of four takes people and carts across wide water. Loading takes time. Boats can still travel along the river.',
    who: 'The ferryman',
    says: {
      any: [
        'Hold the animal steady till I have the wheels on.',
        'Everybody chooses the side they can see home from.',
        "Step into the middle. That's what the middle is for.",
        'First time across, they keep a hand on the rope.',
        'My house is over there. So is my dinner.',
        'One trip to work and a hundred trips at work.',
      ],
      works: [
        'That is the sound of the bottom leaving the bank.',
        'I put my shoulder against the pole here.',
        'One more pull before the current takes us.',
      ],
      waits: [
        'Stay on the bank till I call you.',
        'Keep my rope clear for the next trip.',
        "Count the wheels ahead. That's how long.",
      ],
      full: [
        "All the room has gone on this trip. We'll be back.",
        'There is room for the rope and very little else.',
        'We will come straight back for the rest.',
      ],
      nobody: [
        'I need three more people to make a crew.',
        'No hands to push us off this bank.',
        'Four of us can keep the ferry moving.',
      ],
      cutOff: [
        'A ferry still needs a street on the bank.',
        'We cannot get the cart down here.',
        'The road gives out as soon as they step ashore.',
      ],
      paused: [
        'The ferry is tied up for now.',
        'No trips till they open the crossing again.',
        "We've pulled the landing board in.",
      ],
      spring: [
        'I push the loose branches aside with the pole.',
        'The spring current tries to choose our landing.',
        'A duck came over with us and swam back.',
      ],
      summer: [
        'The oar handle is hot on top.',
        'A straw hat blew over. We picked it up coming back.',
        'One wet foot is no hardship today.',
      ],
      autumn: [
        'The leaves show me where the current turns.',
        'A wet wheel slides on the loading board.',
        'The mist lifts first at the far bank.',
      ],
      winter: [
        'I rub the seats dry with a sack.',
        'Cold hands need a good thick rope.',
        'The wind always seems to come from the bank we want.',
      ],
    },
  },
};
/** What a person is, for the top of a card. What people say stands in voices.ts. */
export const PEOPLE_CARDS: Partial<Record<Job | 'porter', CardText>> = {
  round: {
    about:
      'A neighbour at work on a round. Sellers bring food or goods to doors. Builders check the walls. Men from the Watch post look for fire.',
    truth: 'In Rome, the night watch also kept order in the streets.',
    says: {},
  },
  cart: {
    about:
      'A driver takes a cart out for supplies or brings a load to a store. The empty trip takes time too.',
    truth: 'Little clay figures from Ostia show porters in round caps with grain sacks on their shoulders.',
    says: {},
  },
  porter: {
    about:
      'A porter carries up to half a load between buildings. He is paid by the trip. A larger load, or one block of stone, still needs a cart.',
    truth:
      'In a novel by Petronius a hired porter says he sold the work of a man, not a horse, and is as free as his masters.',
    says: {},
  },
  resident: {
    about:
      'A neighbour out on an errand. People walk from home to fetch water, visit a shrine or go to the baths.',
    truth: 'At Pompeii a family could live just behind the counter of its shop.',
    says: {},
  },
  mover: {
    about:
      'A family on the move. A street from the gate leads newcomers to a house plot. People can also leave a hungry town.',
    says: {},
  },
  merchant: {
    about: 'A visitor with an ox cart. Check what the other town buys before you set goods aside for sale.',
    truth: 'Rome brought grain across the sea from Egypt and North Africa.',
    says: {},
  },
  hand: {
    about:
      'A hand from the fields carries the harvest to a granary. A long walk leaves less time for the next load.',
    says: {},
  },
  farmer: {
    about: 'Walks from the farmhouse to a tile of its crops, and home again when that is done.',
    truth: 'Cato says that the face of the owner does his land more good than the back of his head.',
    says: {},
  },
  herder: {
    about:
      'A keeper leads sheep to the meadow or pigs to the oaks. The size of the herd depends on the ground it can use.',
    truth: 'Varro thought two dogs enough for a flock grazing close to the farm.',
    says: {},
  },
  woodman: {
    about:
      'A woodcutter walks to a tree and brings the wood back. The longer the walk, the longer the wait for timber.',
    truth: 'Cato advised keeping dry sticks of oak or elm to make wooden pins.',
    says: {},
  },
  ox: {
    about:
      'He leads two oxen from the yard to the rock and back. One great block is a full cart, and in the yard it becomes two loads.',
    says: {},
  },
  boat: {
    about:
      'A fisher out from the landing. The net comes back with a share of the fish on these grounds. Some trips bring nothing.',
    says: {},
  },
  barge: {
    about:
      'A trader from another town. With a clear way to the quay, a barge can take twice as much as an ox cart.',
    truth: 'A painting found at Ostia shows workers loading the grain ship Isis Geminiana.',
    says: {},
  },
  master: {
    about:
      'A company from another town. They work on one stage of a great work, sleep in the camp and eat what we eat. Some of them may not be free.',
    says: {},
  },
  pedlar: {
    about:
      'He comes on foot in May and in October, with half a load of something that the town lacks. Buy it from his notice, or let him go on.',
    says: {},
  },
  stranger: {
    about: 'Nobody here knows this person. The road from the gate leads past some work and on to a temple.',
    says: {},
  },
};
/** While the letter is open the gatekeeper knows the people who use this road. */
export const SCENARIO_GATES: Record<string, CardText> = {
  'the-poet': {
    about:
      'Ruso sets out from this gate in August. Open the house opposite the shrine to see which street he takes. A shorter road will draw him away.',
    who: 'The gatekeeper',
    says: {
      any: [
        'Ruso asked me how far. Then he asked how long my legs were.',
        'Tertia gave me the key. It is the one on the blue string.',
        'I know the sound of the potters going home. Empty carts.',
        'I sent a boy to the back row. He can hear me from here.',
        'I tell strangers where to turn. Ruso likes to work it out.',
        'The other road has a good place for a drink.',
      ],
      spring: [
        'A little clay on the road. I know whose sandals those are.',
        'Maro has washed the stone seats. Now he wants the sun.',
        'The roofers are looking for tiles before the next shower.',
      ],
      summer: [
        'When I open the gate at dawn the iron is still warm.',
        'Tertia borrowed my second cup. I put a mark on the first.',
        'At noon even the lizards sit on my side.',
      ],
      autumn: [
        'The sweepings go out of the gate. The wind has other plans.',
        'There is a little heap of leaves under every bench.',
        'The cart from Pisae smells of apples today.',
      ],
      winter: [
        'My stool lives just inside this door until March.',
        'The potters warm their hands on the cups.',
        'Maro came for a lamp. I lent him the tall one.',
      ],
    },
  },
  'the-wedding-ladder': {
    about:
      'The cart from Cortona takes stone. Buy grain from Pisae while the plants grow. Leave the wedding wine and oil in the stores.',
    who: 'The gatekeeper',
    says: {
      any: [
        'Silanus calls out the rungs as he climbs. I know them now.',
        'Gellia tries the mouth of each lamp with her thumb.',
        'I turn the ladder sideways before I let him through.',
        'The stone cart leaves a white line on the bend.',
        'A lamp on a branch. I could use one over my latch.',
        'My invitation came on the bottom of a lamp.',
      ],
      spring: [
        'The new stakes come through here in bundles of ten.',
        'In April I listen for the sound of stoppers coming out.',
        'A vine can take a year to find a shutter.',
      ],
      summer: [
        'By noon the stone is too hot to sit on.',
        'Gellia dries the lamps on my sill.',
        'Silanus keeps his hat on a rung in the shade.',
      ],
      autumn: [
        'I keep a basket here for the loose grapes.',
        'A grape skin sticks to a wheel all the way down.',
        'The olive pickers ask which side gets the last light.',
      ],
      winter: [
        'The potter holds each lamp up to the low sun.',
        'An olive rolled under the gate. The ox found it.',
        'Silanus wraps the top rung in wool for his hands.',
      ],
      hungry: [
        'Tell the grain cart to come straight in.',
        'I keep the turn clear for the food seller.',
        'The driver from Pisae knows the way to the granary.',
      ],
      rich: [
        'Silanus still mends his own ladder.',
        'Gellia says I may have a lamp with two wicks.',
        'The stone buyer has taken to bringing his own scales.',
      ],
    },
  },
  'the-weight-of-a-knot': KNOT_GATE,
  'the-empty-chair': {
    about:
      'The road from this gate runs between the old street and the farm. Rufina sells wine on the old side. Her brother wants room for a song.',
    who: 'The gatekeeper',
    says: {
      any: [
        'I knew those men by their voices before I saw them.',
        'Crispus measures my seat every time he comes through.',
        'The council asked what sort of wine beer was.',
        'Rufina can hear a cracked jar from this side of the road.',
        'They carried that chair all the way here. I offered to sit.',
        'One man knows the tune. He lives furthest away.',
      ],
      spring: [
        'I saw the baker and the brewer counting the same field.',
        'Crispus has charcoal on his thumb again.',
        'The grain cart has the first turn through my gate.',
      ],
      summer: [
        'There is barley in the fold of my cloak.',
        'The brewer has lent his kettle to the washerwoman.',
        'Rufina keeps a cup of water here for me.',
      ],
      autumn: [
        'The men have begun to practise. I close the gate a little earlier.',
        'Crispus tries each bench with a friend at either end.',
        'I know the smell of a kettle of barley. My father brewed.',
      ],
      winter: [
        'I can hear them singing through the wood.',
        'The brewer showed me where he burnt his thumb.',
        'Rufina asked how late I keep the gate open.',
      ],
      hungry: [
        'I keep the road clear for the grain cart.',
        'The baker came as far as the gate to look.',
        'Tell me when the grain comes. I shall help carry it.',
      ],
      rich: [
        'We could afford a stool here. I mentioned it to Crispus.',
        'The council wants a cup with two handles.',
        'Rufina has ordered a new lock for her shop.',
      ],
    },
  },
  'her-line': {
    about:
      'The road from the gate leads up the slope. A cart takes longer to bring grain up here. The river never reaches the top.',
    who: 'Labeo, the boatman',
    says: {
      any: [
        'I know the way to every door from the water.',
        'My mother could turn a boat in its own length.',
        'Laeta hangs the key where a tall man can reach it.',
        'They laugh when I say how high. I would too.',
        'That cut took three strokes. I still have the knife.',
        'I came up here to see how far I had climbed.',
      ],
      spring: [
        'I mend the rope before I put the boat in.',
        'Laeta found a nest inside the spare basket.',
        'My mother knew the first swallows by their voices.',
      ],
      summer: [
        'On a hot day I row in the shadow of the bank.',
        'Those ears of wheat already brush my sleeve.',
        'A dry sack is a fine place for a nap.',
      ],
      autumn: [
        'Look at the reeds. Yesterday I could see their feet.',
        'I leave the knots loose enough for cold fingers.',
        'The first thing to come down from the hills is a leaf.',
      ],
      winter: [
        'I can tell you which houses have the heaviest beds.',
        'We hang wet ropes from the rafters.',
        'The smell of river mud stays in the wool.',
      ],
      hungry: [
        'Take my place in the boat. I can walk.',
        'I will bring the grain round to your door.',
        'Laeta sent me to meet the cart.',
      ],
      rich: [
        'I could have a seat at both ends.',
        'A good rope lasts longer than a painted boat.',
        'I have a new knife. The old one cuts better.',
      ],
    },
  },
  'two-hems': {
    about:
      'The players come through this gate. Leave a street for their cart all the way to the theatre. They need time to practise.',
    who: 'The gatekeeper',
    says: {
      any: [
        'Maro asked me to count the cushions as well as the people.',
        'One family asks when it starts. The other asks who comes first.',
        'Polla can thread a needle in the shadow of this gate.',
        'The man with the little drum carries the largest bag.',
        'I hear the reading twice. Once here while they wait.',
        'Both families have asked me how far a name can be read.',
      ],
      spring: [
        'First cart of March. I know that patched wheel.',
        'Grass on the seats. Maro wants to borrow a sickle.',
        'Polla airs her cloth here. The sun comes early to this side.',
      ],
      summer: [
        'The players ask for water before they ask the way.',
        'A June show takes hands from the fields for a day.',
        'Maro has brought a second stool. This one stays in the shade.',
      ],
      autumn: [
        'The players like September. They can smell the new bread.',
        'Leaves catch in the folds. Polla shakes them out over my feet.',
        'I keep a dry place for the reader’s bag.',
      ],
      winter: [
        'In December the man with the drum wears it under his cloak.',
        'Maro says a cold seat fills from the sunny end.',
        'Polla warms the needle between her palms.',
      ],
      hungry: [
        'The grain cart has the road today.',
        'Maro took his loaf home to share.',
        'I saved the players a place. They asked for bread.',
      ],
      rich: [
        'We could pay a reader to read the whole account.',
        'The dyers have sent a man to count the carts.',
        'Maro still mends his own stool.',
      ],
    },
  },
  'the-white-oar': {
    about:
      'The cart from Mediolanum brings grain and takes fish. It still comes when the fishing boats lie on the bank.',
    who: 'The gatekeeper',
    says: {
      any: [
        'Bassa paints that oar each spring. I hold the dry end.',
        'Sura can hear a loose weight in a closed box.',
        'I know which cart took fish. So does the cat.',
        'The road to the pass smells of the lake for a while.',
        'Bassa measures a boat in the number of winters it has left.',
        'The man who brings grain goes home with scales on his sleeves.',
      ],
      spring: [
        'In March I see the first nets go down to the shore.',
        'The stream brings a little sand back each spring.',
        'Bassa has a fresh coat of white on one elbow.',
      ],
      summer: [
        'That cart needs shade. Fish do not wait well.',
        'I put the water jar on the side that faces the lake.',
        'Sura sits on the bank with his feet in the water.',
      ],
      autumn: [
        'In October the net makers start asking me for dry twine.',
        'The last catch has a long road up the pass.',
        'Sura has taken his little weights out of the box.',
      ],
      winter: [
        'No fishing now. The grain cart still comes.',
        'Bassa has the boats ashore, each with its nose to the lake.',
        'The men from the stream warm their fingers round my bowl.',
      ],
      hungry: [
        'Ask the grain cart to come round again.',
        'The road down to the granary is very busy today.',
        'Bassa has gone to see what the boats kept back.',
      ],
      rich: [
        'Sura weighs my little bronze piece as carefully as any other.',
        'The roofers have come to measure the shed again.',
        'A good sum in the chest. Bassa still saves every nail.',
      ],
    },
  },
  'the-island-cart': {
    about:
      'Ofella needs a cart road between this gate and the island well. Pisae trades by boat alone. The cart from Cortona uses this gate.',
    who: 'The gatekeeper',
    says: {
      any: [
        'Ofella sent me a stick the width of his axle.',
        'Ofella’s mother knows the way. She drew it for me.',
        'Sabina can tell two carts apart by the sound of the rims.',
        'A path wide enough for me may be too narrow for wheels.',
        'The buyer from Pisae never comes through my gate.',
        'Ofella wants to know how much room he has to turn.',
      ],
      spring: [
        'I listen for the first boat in March.',
        'Sabina has sent for a pot of red paint.',
        'Ofella keeps a wheel here to see how the wood dries.',
      ],
      summer: [
        'I keep a cup here for the driver from Cortona.',
        'On a still day I hear them fitting rims across the water.',
        'The patch of shade under a cart is just long enough.',
      ],
      autumn: [
        'Count the boats now. In November we start counting carts.',
        'Ofella wants the leaves swept off the turn.',
        'The last boatman always asks what came in by road.',
      ],
      winter: [
        'No boats from Pisae until March.',
        'The carter from Cortona brings news of the upper road.',
        'Wet rims leave two dark lines right across the gate.',
      ],
      hungry: [
        'Grain can come by this road in any month.',
        'The carter has gone to ask who needs his load first.',
        'Sabina asked what a sack costs today.',
      ],
      rich: [
        'Sabina counts the coins on a square of cloth.',
        'The wheelwright wants a roof over the yard.',
        'I could use a second leaf on this gate.',
      ],
    },
  },
  'the-doorstones': {
    about:
      'New families enter here. Keep a street open to the plots. A single piece of Quiet stone can serve two homes across from each other.',
    who: 'The gatekeeper',
    says: {
      any: [
        'Neria can pick out my key without looking at the ring.',
        'Rutilus puts a folded cloth under the corner of each step.',
        'People come to ask for a house. They tell me the neighbours’ names.',
        'A child has drawn the whole old street in the dust.',
        'I know which cart has come down from the yard.',
        'Two doors can share a stone. They seldom share a broom.',
      ],
      spring: [
        'Neria has brought a pot of herbs for her step.',
        'The first rain shows where a stone sits low.',
        'A pair of swallows has come to look for the old eaves.',
      ],
      summer: [
        'The stonecutter drinks a whole cup before he takes the hill.',
        'I see bare feet hurry over the sunny stones.',
        'Neria brings a cloth to pick up the keys at noon.',
      ],
      autumn: [
        'Rutilus asks how many hands the fields can spare this winter.',
        'Someone sweeps the leaves from the old steps every morning.',
        'The ox has learnt where I keep the fallen apples.',
      ],
      winter: [
        'In winter the yard can use hands from the fields.',
        'I hear each chisel twice in the cold air.',
        'Neria wraps the keys in wool to keep them quiet.',
      ],
      hungry: [
        'The road from Pisae can bring us grain.',
        'The stone cart can wait. Let the food through.',
        'Neria has lent her basket to the Food shop.',
      ],
      rich: [
        'Coins for a longer street. Have we the stone as well?',
        'Rutilus still turns a broken slab over before he leaves it.',
        'Neria asked what it costs to put a roof over the well.',
      ],
    },
  },
};

export const THING_CARDS: Partial<Record<CardThing, CardText>> = {
  ditch: {
    about:
      'Dig level or downhill from an intake. Water reaches 3 tiles on either side. Grain grows better from April to June. Carts need planks to cross.',
    who: 'A ditch digger',
    truth:
      'In his poem on farming, Virgil describes a farmer leading water from a hill to a field in the heat.',
    says: {
      any: [
        'Stand on the bank I have finished.',
        'I take a little off the bottom with each pass.',
        'We throw the earth to your side today.',
        'I send a leaf ahead to find the slow places.',
        'That bend cost me the handle of a spade.',
        'You can tell how far we got by the heap.',
      ],
      works: [
        'There goes my leaf, past the bend.',
        'Feel the earth a little way back from the edge.',
        'The water found a hollow I missed.',
      ],
      waits: [
        'I can walk along the bottom without wetting my feet.',
        'Go up to the intake and see what comes through.',
        'My leaf is still where I put it.',
      ],
      spring: [
        'I clear the last of the winter mud with a flat blade.',
        'The grain wants its share in April.',
        'New grass hides the edge. Mind your step.',
      ],
      summer: [
        'The earth sticks to the iron in the morning.',
        'We start at the shady end and follow the shade.',
        'Ask the man at the intake how much is left.',
      ],
      autumn: [
        'I can clear a bend with one armful of leaves.',
        'The first rain shows up every low bank.',
        'A wet spade brings half the bank home with it.',
      ],
      winter: [
        'This is the season for fitting a new handle.',
        'I keep the iron under cover at night.',
        'Cold mud comes off the blade in one piece.',
      ],
    },
  },
  intake: {
    about:
      'A river or a lake feeds the ditch all year. An aqueduct feeds it with the water that the town leaves over. Homes need drinking water elsewhere.',
    who: 'The keeper of the intake',
    truth:
      'Frontinus says the estates at Tusculum took turns drawing from the Crabra brook. Each had its day and its share.',
    says: {
      any: [
        'I cut a mark in this post each time the water rises.',
        'Come round this side. You can see the marks better.',
        'My brother farms the far end. He visits often.',
        'The small sticks catch here. I pull them out by hand.',
        'Two farmers came to measure with two different sticks.',
        'I know which field a man owns by where he looks.',
      ],
      works: [
        'See how the straw turns as it comes in?',
        'The bottom mark is under water.',
        'Put your hand here and feel the pull.',
      ],
      waits: [
        'I have a good view of the bottom today.',
        'Nobody down the ditch will get a drop from here.',
        'I can read every mark on the post.',
      ],
      spring: [
        'The growers come to ask for water before they sow.',
        'I cut a fresh mark beside the old one each spring.',
        'In April everyone remembers my name.',
      ],
      summer: [
        'By August my brother brings his own measuring stick.',
        'The river is low, and still it finds our ditch.',
        'I sit with my feet in it when nobody looks.',
      ],
      autumn: [
        'A single branch can catch a whole tree of leaves.',
        'After November the vegetable beds can wait.',
        'I check the posts after the first hard rain.',
      ],
      winter: [
        'I do my counting with my hands inside my cloak.',
        'In winter I see more birds than farmers.',
        'My brother comes for supper now.',
      ],
    },
  },
  fieldTrough: {
    about:
      'Set a field trough beside the ditch. While it is full, a whole flock can live on 8 tiles of meadow. Without it the flock needs 16.',
    who: 'A child with the flock',
    truth: 'Varro describes shepherds taking sheep to water at sunrise and again after sunset in summer.',
    says: {
      any: [
        'The brown one comes round to my end.',
        'I know them from behind as well.',
        'Try counting them while they stand still.',
        'My father can whistle through his teeth. I use two fingers.',
        'There is a tuft of wool on every rough bit.',
        'I can reach the bottom if you hold my belt.',
      ],
      works: [
        'The first nose in sends a wave right along.',
        'My sleeves are wet up to the elbows.',
        'Look at the row of wet chins.',
      ],
      waits: [
        'I put a pebble in. It went straight to the bottom without splashing.',
        'How far is it to the next drink?',
        'The brown one tried the other end too.',
      ],
      spring: [
        'The lambs have to stretch their necks.',
        'I bring a flat stone for the smallest one.',
        'That lamb has learnt my whistle.',
      ],
      summer: [
        'I stand where the sheep make a little shade.',
        'We come early, before the flies get here.',
        'My father waits under the tree until I wave.',
      ],
      autumn: [
        'I brush the fallen seeds out with a handful of grass.',
        'The first cold morning makes them bunch together.',
        'I can follow their feet all the way through the mud.',
      ],
      winter: [
        'My father lets me put my hands in the fleece.',
        'I can see the breath of each sheep.',
        'My whistle sounds thin in this wind.',
      ],
    },
  },
  vineRow: {
    about:
      'A vine gives half a harvest in its second autumn and a full one in its third. It likes a dry, stony hill.',
    who: 'A picker between the rows',
    truth: 'Varro says that hills suit vines, and plains suit grain.',
    says: {
      any: [
        'This one leans. We all lean by October.',
        'Stones keep the warmth. Sit on one tonight and you will see.',
        'My mother tied knots that nobody could open.',
        'The goat got in once. She remembers it fondly.',
        'I know each stake here. I cut them.',
        'Walk along the row, not across it. My knees thank you.',
      ],
      spring: [
        'Look, a leaf. It is as big as a mouse ear.',
        'We tie them before they get ideas.',
        'Three buds on each arm. Then we hope.',
      ],
      summer: [
        'Do not water it. It has to look for its own.',
        'The grapes hide below the leaves at noon. So do we.',
        'Green still. Come back when the swallows go.',
      ],
      autumn: [
        'Take the whole bunch, with a turn of the hand.',
        'A wasp was here before you.',
        'The basket is full and the row is long.',
      ],
      winter: [
        'It looks dead. It says the same about me.',
        'Now you see how it is built.',
        'I mend stakes until the wind stops.',
      ],
    },
  },
  oliveTree: {
    about:
      'An olive tree bears half in its third winter and in full from its fifth. Sheep may graze below it.',
    who: 'A woman with a basket',
    truth: 'Varro wants olives picked by hand. A tree that was beaten gives less in the next year.',
    says: {
      any: [
        'My grandfather planted for me. I plant for somebody I will not meet.',
        'It is never in a hurry. I try to learn that.',
        'The sheep like this one best. Nobody knows why.',
        'Put your hand on the trunk. It is warmer than the wall.',
        'We were married under one. It was smaller then.',
        'Half of it is hollow, and it does not mind.',
      ],
      spring: [
        'We take out the middle, so that the light gets in.',
        'The grass is high. Tell the shepherd.',
        'A blackbird has the third fork. We work around her.',
      ],
      summer: [
        'When the wind turns the leaves, the hill goes white.',
        'Those small green things are olives. Believe me.',
        'I sleep here at noon. The tree does not tell.',
      ],
      autumn: [
        'The first ones are bitter. Everybody tries one all the same.',
        'I count the ladders, not the olives.',
        'Some fall by themselves. Those are for the pig.',
      ],
      winter: [
        'Mind the cloth. You are standing on supper.',
        'My fingers are cold and soft at once.',
        'We sing, or we would hear our teeth.',
      ],
    },
  },
  vegetables: {
    about:
      'Farmhouses grow them on wet land. They make a full dish with fish, bread or beans. They spoil after 2 months. No merchant takes them away.',
    who: 'A cook at the market',
    truth: 'Cato praised cabbage cooked or raw. He suggested dipping the raw leaves in vinegar.',
    says: {
      any: [
        'Give me the bunch with the roots still on.',
        'I can make that fish go round if you bring me leeks.',
        'My son will eat cabbage if he gets to cut it.',
        'Snap the stalk. You can hear how fresh it is.',
        'I save the green tops for the beans.',
        'A little bread will take up the last of the broth.',
      ],
      spring: [
        'I look for the smallest leaves in the first basket.',
        'The first onions hardly need a knife.',
        'I have kept a jar of vinegar for the new cabbage.',
      ],
      summer: [
        'I buy my greens on the way home, out of the sun.',
        'We eat in the yard. Bring the pot out too.',
        'Cut those leaves just before the fish goes in.',
      ],
      autumn: [
        'I ask the grower how many pickings are left.',
        'The last bunch gets a pot of its own.',
        'A cool evening makes me want hot onions.',
      ],
      winter: [
        'I miss the sound of the knife going through a cabbage.',
        'In winter I think of all the tops I threw away.',
        'My son asks how long until the beds are green again.',
      ],
    },
  },
  drainedLand: {
    about:
      'A ditch with a lower end drains marsh within 3 tiles in 12 months. The soil makes good fields. The reeds and ducks go with the pools.',
    who: 'A reed cutter',
    truth:
      'Cato advised draining land in winter and clearing the ditches on slopes. He called for shovels and hoes when the rains began.',
    says: {
      any: [
        'I used to cut enough here for a whole roof.',
        'You can still find the old roots if you dig.',
        'My path used to go round this place.',
        'The farmer likes this soil. I liked the long straight reeds.',
        'I found my old knife when they turned the earth.',
        'My feet remember where the deep part was.',
      ],
      spring: [
        'I used to leave that patch for the nesting ducks.',
        'The first green here used to come up through water.',
        'I take my bundle cord a little further now.',
      ],
      summer: [
        'I miss the cool mud between my toes.',
        'The earth breaks into dark little squares in the heat.',
        'We used to sit here and split stems for mats.',
      ],
      autumn: [
        'The ducks still turn here before they fly on.',
        'I have to look elsewhere for long stems this year.',
        'The rain brings back the old smell.',
      ],
      winter: [
        'I mend the mats with what I have left.',
        'The wind used to make a great noise here.',
        'I sharpen my knife by the door where the light falls.',
      ],
    },
  },
  sea: {
    about:
      'The sea, and the still water behind the sand. A landing needs fish within reach. A quay needs a clear way out for the barge.',
    who: 'A salt raker',
    says: {
      any: [
        'I lick my thumb to know the wind.',
        'A wave comes to my ankles and goes back for something.',
        'The sails go down behind the edge. They come up again.',
        'My feet turn white as they dry.',
        'I put no salt in my soup. My hands do that.',
        'The gulls know the hour at which I open my bag.',
      ],
      spring: [
        'Weed lies in a long line where the winter stopped.',
        'The first warm day brings children to the edge.',
        'I dig my little channels open again.',
      ],
      summer: [
        'A puddle is gone by noon and leaves a crust.',
        'I rake before the sun is up.',
        'The sand burns. I run to the water.',
      ],
      autumn: [
        'The wind carries the foam as far as my door.',
        'I cover the last heap with reeds before the rain.',
        'The water keeps its warmth longer than I do.',
      ],
      winter: [
        'On a loud night we hear it in bed.',
        'Nobody rakes salt in the rain. I mend my baskets.',
        'Big wood washes up. We carry it home in pairs.',
      ],
    },
  },
  ground: {
    about: 'Nothing stands here yet. A building wants level ground, and a street at one of its sides.',
    who: 'A man with a stick',
    says: {
      any: [
        'I push a stick in. That tells me enough.',
        'My aunt sees a kitchen here. I see a beetle.',
        'Stand here at noon and you know where the door goes.',
        'The ants came first. They will not move.',
        'I measured it in nine steps. My son needs fourteen.',
        'It is quiet here. People never say that about a street.',
      ],
      spring: [
        'Something green has come up before anybody could plan.',
        'Half of this place goes home on my shoes.',
        'I found the first warm place of the year. This one.',
      ],
      summer: [
        'The ground is hard. My stick agrees.',
        'This dust has a lizard who owns it.',
        'I look for shade here and find my own.',
      ],
      autumn: [
        'After rain you see where the water wants to go.',
        'The wind crosses it without turning once.',
        'I lay down here and counted to eleven stars.',
      ],
      winter: [
        'White in the morning, and wet by dinner.',
        'My steps stay behind me in the frost.',
        'Cold ground says little. I ask again in March.',
      ],
    },
  },
  councilStone: {
    about: 'The council wanted this work. A small stone carries the name of the member who asked for it.',
    who: 'A boy who can read',
    says: {
      any: [
        'I can read it. I read it to everybody.',
        'My teacher uses it when he forgets his board.',
        'Whoever it is walks past often, and never looks. Almost never.',
        'The letters are deeper than they need to be.',
        'My name is longer. It would cost more.',
        'My little brother thinks that somebody lives in it.',
      ],
      spring: [
        'A snail has reached the second letter.',
        'I wash it when I pass. Nobody asked me to.',
        'Grass grows in front of it. I pull it out.',
      ],
      summer: [
        'My finger fits in the letters. They are warm.',
        'A cat sleeps against the name.',
        'Its shadow is as small as a loaf.',
      ],
      autumn: [
        'A leaf stuck to it. I took the leaf home.',
        'Mud covers the last letter. I know which one it is.',
        'Wet stone is easier to read.',
      ],
      winter: [
        'There is frost in the letters. They look painted.',
        'I read it faster in winter.',
        'My breath makes a cloud over the name.',
      ],
    },
  },
  river: {
    about:
      'Deep water carries boats. A street can cross at a ford or use a crossing. Check which boats can still get through.',
    who: 'A washerwoman',
    truth: 'Grain from seagoing ships went up the Tiber to Rome on smaller craft.',
    says: {
      any: [
        'I tie the sheets to my wrist.',
        'This river owes me a good shirt.',
        'There is always somebody further up washing something worse.',
        'My boy puts a stick in and runs to meet it.',
        'You can tell where the stones are by the little wrinkles.',
        'My hands know where the river turns cold.',
      ],
      spring: [
        "I watch last year's twigs go down backwards.",
        'The bank has moved a foot since I was here.',
        'The first warm day brings every blanket in town.',
      ],
      summer: [
        'I come up to my knees just for the pleasure.',
        'The little fish know the shade of a sheet.',
        'I dry one end while I wash the other.',
      ],
      autumn: [
        'I pull a wet leaf off each clean sleeve.',
        "The river brings me apples from somebody's orchard.",
        'Rain up in the hills shows here later.',
      ],
      winter: [
        'I put one hand in at a time.',
        'The washing smokes when I bring it into the house.',
        'My fingers stay curled round a rope long after I let go.',
      ],
    },
  },
  lake: {
    about:
      'Still water fills a hollow in the hills. Boats need a way out to trade. Water alone is no promise of fish.',
    who: 'A child with a stone',
    says: {
      any: [
        'I can put a hole in a whole mountain with one pebble.',
        'My record is four skips. Five if you count the sinking.',
        'The round stones go straight down. I tested them.',
        'I wave to the other bank just in case.',
        "This side is nearer when you're on it.",
        'My father says sound carries. I have tried my name.',
      ],
      spring: [
        'Little black dots in clear jelly by the edge.',
        'I found a reed taller than my father.',
        'The bank goes soft before your foot knows it.',
      ],
      summer: [
        'The top is warm. My toes disagree.',
        'A dragonfly can stop in the air over one spot.',
        'I know a stone that fits the whole of my back.',
      ],
      autumn: [
        'Our hill has gone yellow twice.',
        'A little wind folds the trees in half.',
        'I try to hit the red leaf before it turns.',
      ],
      winter: [
        'The mist has taken the far bank away.',
        'I can see the stones further down today.',
        'Two ducks have the lake to themselves.',
      ],
    },
  },
  ford: {
    about:
      'The river runs shallow here. Draw a street through the ford for people and carts. Boats need deeper water.',
    who: 'A woman carrying wool',
    says: {
      any: [
        'Lift the wool a little higher than you think.',
        'The stones with a shine are the ones to miss.',
        'I know the crossing by the soles of my feet.',
        'You can keep one sandal dry with luck.',
        'The ox knows where to put all four feet.',
        'I listen for a cart before I start across.',
      ],
      spring: [
        'The old stepping place is under brown water today.',
        'I feel for the firm bit with my stick.',
        'The bank comes away on the bottom of my shoes.',
      ],
      summer: [
        'My feet would be glad of a longer crossing.',
        'A fish hardly as long as my thumb went over my foot.',
        'I sit on the warm stone to tie my sandals.',
      ],
      autumn: [
        'A layer of leaves can hide a hole.',
        'I tuck my hem up before the first step.',
        'A chestnut floated past and stopped against my ankle.',
      ],
      winter: [
        'I run the last few steps to wake my feet.',
        'The wool keeps my head warm at least.',
        'Cross into the sun if you can.',
      ],
    },
  },
  falls: {
    about:
      'The river drops from one height to the next. Look for level banks elsewhere if you want to cross.',
    who: 'A millstone cutter',
    says: {
      any: [
        'I watch the white water to rest my eyes.',
        'To speak to me here, touch my sleeve first.',
        'The loudest part is underneath.',
        'The water has cut a better curve than I could.',
        'My boy tries to drown it out with one long note.',
        'There is a little dry place behind that sheet of water.',
      ],
      spring: [
        'The spray has reached a stone it missed all winter.',
        'There are twigs turning in that hollow.',
        'You can hear the falls from further off after rain.',
      ],
      summer: [
        'I can cool my face without bending down.',
        'A little bow of colour hangs there in the spray.',
        'Moss stays green here when all the hill is brown.',
      ],
      autumn: [
        'A yellow leaf shows the whole drop in a blink.',
        'It takes the rain a moment to find its own level.',
        'The pool has a brown rim of leaves.',
      ],
      winter: [
        'The spray sits like beads on my sleeve.',
        'There is ice where the sun never reaches the bank.',
        'I stand further back when the wind blows this way.',
      ],
    },
  },
  mountain: {
    about: 'This face of rock is too steep for a street or a building. Look for a lower way round.',
    who: 'A shepherd in the pass',
    says: {
      any: [
        'I have walked half a day to get past one shoulder.',
        'The goat and I disagree about what makes a path.',
        'Watch the sun move down the face.',
        'Our town would fit in the shadow of that rock.',
        'I can find home by the notch at the top.',
        'My whistle comes back a little thinner.',
      ],
      spring: [
        'Little streams begin where I never saw a spring.',
        'A stone came loose up there. We heard it all the way down.',
        'The first grass shows at the foot.',
      ],
      summer: [
        'The face goes red long after we lose the sun.',
        'An eagle can sit up there without moving a wing.',
        'I look for the shadow when I need to rest.',
      ],
      autumn: [
        'Clouds catch on the top and tear in two.',
        'The pass darkens before the day is out.',
        'Rain draws a black line down the face.',
      ],
      winter: [
        'A white edge above a very dark wood.',
        'We feel the cold coming down before we see it.',
        'The top has been missing for three days.',
      ],
    },
  },
  hill: {
    about:
      'A street can climb one level at a time. Take a longer way up a steep hill. Buildings need flat ground.',
    who: 'A road builder',
    says: {
      any: [
        'The cart would rather go round. Ask the ox.',
        'A road goes sideways when it wants to go up.',
        'Stand down there and tell me when you lose sight of my feet.',
        'Every hill has a side it keeps for walkers.',
        'I know how much we have climbed by my breath.',
        'The straight way cost us a wheel once.',
      ],
      spring: [
        'I cut a little ditch to spare the road the rain.',
        'The wet ground shows me where the carts slide.',
        'You can see the pale road under the first grass.',
      ],
      summer: [
        'I choose the shady side for the climb home.',
        'At the top the air moves a little.',
        'A warm stone makes a good seat halfway up.',
      ],
      autumn: [
        'The first shower brings half the road down here.',
        'I put the fallen stones back on the high side.',
        'Smoke hangs in the hollow below us.',
      ],
      winter: [
        'Walk on the rough edge when the middle shines.',
        'A long climb warms you before the sun comes up.',
        'I can see every turn of the road through the bare trees.',
      ],
    },
  },
  meadow: {
    about:
      'Sheep graze here. A full fold needs 16 patches, or 8 with a full trough. Building on the grass leaves less for the flock.',
    who: "A shepherd's daughter",
    truth: 'Some Italian flocks travelled from the plains to higher pastures for the summer.',
    says: {
      any: [
        'The grass stands up behind a foot. It stays down behind a sheep.',
        'I can tell where they slept.',
        'Watch that ear moving above the grass.',
        'The little paths all lead to the same patch.',
        'I lie down here when I want to be hard to find.',
        'My father can count a flock without seeing a single leg.',
      ],
      spring: [
        'I know a flower that leaves yellow on your chin.',
        'At dawn my hem is wet before I take ten steps.',
        'New grass pokes through the old like little needles.',
      ],
      summer: [
        'A grasshopper went home in the fold of my dress.',
        'I can make a whistle of a wide blade.',
        'The dry bits tickle the backs of my knees.',
      ],
      autumn: [
        'I bring half a field of seed home in my sandals.',
        'A long shadow shows every bump in the pasture.',
        'The grass smells sweet when it gets wet again.',
      ],
      winter: [
        'The muddy paths seem wider than the grass.',
        'I carry a little dry hay in my hood.',
        'A sheep leaves a warm oval when it gets up.',
      ],
    },
  },
  clay: {
    about: 'A clay pit must touch this ground. Put the pit beside the clay and give its carts a street.',
    who: 'A potter testing the bank',
    says: {
      any: [
        'I roll it round a finger to see if it breaks.',
        'This much will make an ear for a jug.',
        'Red here. Further in it comes out grey.',
        'A grain of sand will travel right round a bowl with you.',
        'I take a pinch home in the corner of my apron.',
        'That print is from a foot much smaller than mine.',
      ],
      spring: [
        "There is a day's supply stuck to each of my sandals.",
        'I like it just after the rain has stopped.',
        'A worm has tried writing in it.',
      ],
      summer: [
        'The top breaks into little plates before I touch it.',
        'I dig down to where the clay is cool.',
        'A little water brings the soft part back.',
      ],
      autumn: [
        'I can read every wheel that came by in the rain.',
        'A curled leaf leaves a perfect vein in the bank.',
        'This colour shows best on a wet day.',
      ],
      winter: [
        'I warm a lump between both hands.',
        'The top comes off in stiff flat pieces.',
        'A cold thumb leaves a shallow mark.',
      ],
    },
  },
  ironOre: {
    about:
      'Dark, heavy and shiny: this is iron ore. Ironworks within 10 tiles dig and melt it. Nobody can build on the black rock.',
    who: 'A shepherd with a stone in his hand',
    says: {
      any: [
        'A child can lift most stones of this size. Not this one.',
        'Lay it in the rain and come back. It bleeds a little.',
        'The dog does not like to sleep on it.',
        'I threw one at a fox. The fox looked at me with pity.',
        'It shines where it broke. Turn it to the sun.',
        'Grass goes round it, not over it.',
      ],
      spring: [
        'The red earth sticks to my shoes until May.',
        'Water comes out of it as brown as old wine.',
        'Broom grows here, and nothing that you can eat.',
      ],
      summer: [
        'You could fry an egg on the black ones.',
        'Lizards know which side is warm.',
        'The red dust gets into the wool. They ask me about it.',
      ],
      autumn: [
        'After rain the whole slope looks rusty.',
        'I found one as round as an apple. It holds my door open.',
        'The sheep come home with red knees.',
      ],
      winter: [
        'Snow goes first from the black stones.',
        'It is so cold that my hand stays on it.',
        'Nobody is up here. The rock hums in the wind.',
      ],
    },
  },
  rockField: {
    about:
      'Stone lies just under the grass here. A quarry beside a street cuts it tile by tile. You can build on it, and then the stone stays.',
    who: 'A goat boy',
    says: {
      any: [
        'Nothing grows taller than my ankle here.',
        'The goats like the flat stones. They stand on them and look about.',
        'Knock on it with your heel. It answers.',
        'I draw on the big one with charcoal. Rain takes it away.',
        'There is a lizard for every stone. I counted to nineteen.',
        'My uncle looked at it for a long time. He cuts stone.',
      ],
      spring: [
        'Small yellow flowers come out of every crack.',
        'Water stands in the hollows. The goats drink there.',
        'I look under the flat ones. Something always runs.',
      ],
      summer: [
        'It burns through my sandals.',
        'We leave at noon. The stones keep the heat until night.',
        'A snake had the best place. I let him.',
      ],
      autumn: [
        'Moss again, on the side of the wind.',
        'I slipped on the flat one. The goats did not.',
        'The thyme is dry now. My hands smell of it.',
      ],
      winter: [
        'Ice in the hollows. I break it with my stick.',
        'The stones stay dark all day.',
        'Nobody comes here now, so I sing.',
      ],
    },
  },
  pit: {
    about:
      'Stone was cut here, floor by floor. No street and no house can stand on it. What is still in the rock waits for a quarry.',
    who: 'An old stonecutter',
    says: {
      any: [
        'I can read whose pick made each line.',
        'We left that ledge on purpose. You need a place to stand.',
        'My first block came out of that corner. It is a doorstep now.',
        'Call down into it. Your voice comes back a little lower.',
        'Sheep stood here when I was young, up where that bird is.',
        'The ladder is older than my son.',
      ],
      spring: [
        'Swallows know every crack of it.',
        'Rain ran down the wall all night. Look at the colours.',
        'A fig has found a place in the wall. Nobody planted it.',
      ],
      summer: [
        'It is cool at the bottom. We eat there.',
        'The wall is too bright to look at.',
        'Dust hangs in it until evening.',
      ],
      autumn: [
        'Leaves blow in and stay.',
        'The bottom is wet now. Mind the last step.',
        'I swept it once. Never again.',
      ],
      winter: [
        'There is ice at the bottom. The children know.',
        'Frost opens the cracks for us.',
        'We light a fire against the wall. It keeps the warmth.',
      ],
    },
  },
  rocks: {
    about: 'A loose rock blocks a street. Remove clears it for 5 coins.',
    who: 'A mason passing by',
    says: {
      any: [
        'I see a doorstep in that flat one.',
        'A little grass can open a very big crack.',
        'I sit on the one without a point.',
        'My hammer would bounce off that face.',
        'Listen how two small ones sound together.',
        'I can match the broken edges if you give me a morning.',
      ],
      spring: [
        'There is water in the hollow where I left my tools.',
        'A stem has lifted a stone the weight of my hand.',
        'I found a whole family of snails underneath.',
      ],
      summer: [
        'A lizard has claimed my favourite seat.',
        'The pale ones are cooler to the touch.',
        'I can feel the heat through the sole of my sandal.',
      ],
      autumn: [
        'The grey goes nearly black after rain.',
        'I find little pools full of brown leaves.',
        'The small stones work loose in a good shower.',
      ],
      winter: [
        'One long crack filled to the top with ice.',
        'I test the loose ones before I put my weight down.',
        "There's a dry spot on the side away from the wind.",
      ],
    },
  },
  oak: {
    about:
      'Pigs feed here. A forester takes unclaimed oaks for wood. Remove costs 5 coins. Neither gets this oak again.',
    who: 'A swineherd',
    says: {
      any: [
        'An oak feeds a pig twice. There are always some left underneath.',
        'I can tell a good tree by the holes round its feet.',
        'The pigs come when they hear me shake a branch.',
        'My boy puts the little cups on his thumbs.',
        'Shade for a man and supper for a pig.',
        'Something keeps dropping acorns on my hat.',
      ],
      spring: [
        'The leaves come out folded like little fans.',
        'One tiny oak has escaped a very thorough search.',
        'The pigs turn the wet ground over for me.',
      ],
      summer: [
        'The coolest mud is on the far side of the trunk.',
        'I hang my bag where no snout can reach it.',
        'Green acorns are hard to see from below.',
      ],
      autumn: [
        'Listen. Every little knock has four feet running after it.',
        'My boy fills a sack before the pigs wake.',
        'An acorn bounced off my shoulder into an open mouth.',
      ],
      winter: [
        'A pig can smell the last acorn under wet leaves.',
        'The bare branches remember which way the wind blows.',
        'I find empty cups long after the feast.',
      ],
    },
  },
  pine: {
    about: 'A forester can take wood from a pine. Remove costs 5 coins. The tree will not grow back.',
    who: 'A woodcutter',
    says: {
      any: [
        'I can smell the cut before I see the stump.',
        'My hands stick together after I touch the bark.',
        'Show a carpenter a straight pine and he remembers your name.',
        'A cone fits my palm better closed.',
        "I sleep on a sack of these needles when I'm out late.",
        'The wind starts at the top and works its way down.',
      ],
      spring: [
        'New tips like little candles above my head.',
        'Yellow dust settles even on the inside of my cap.',
        'Rain brings out the sharp smell.',
      ],
      summer: [
        'A drop of resin hangs there like honey.',
        'I sit on the dry needles to mend my strap.',
        'Hear the cones open in the heat.',
      ],
      autumn: [
        'I fill my bag with cones for the hearth.',
        'A whole brown carpet without a bare branch above it.',
        'The wind throws down the old needles first.',
      ],
      winter: [
        'A pine keeps its colour when the hill goes grey.',
        'The wind goes through those needles like a long breath.',
        'I shelter close to the trunk in a shower.',
      ],
    },
  },
  cypress: {
    about: 'A forester can cut this tree for wood. Clear it for 5 coins and it will not grow back.',
    who: 'A traveller',
    says: {
      any: [
        'We agreed to look for the longest shadow.',
        'I lost the road once and kept the tree.',
        'The little round cones are hard as pebbles.',
        'I saw that tip before I could see a single roof.',
        'A narrow tree makes a clear mark against the sky.',
        'I measure the last part of the walk by how tall it grows.',
      ],
      spring: [
        'The new green is lighter at the tips.',
        'One small bird has the very top to itself.',
        'A shower goes on inside the tree after the rain stops.',
      ],
      summer: [
        'The smell stays on my fingers till the next turn.',
        'I stand close when the shade is thin.',
        'Even the noon sun leaves the middle dark.',
      ],
      autumn: [
        'The other trees change. I can pick this one out from further away.',
        "Little cones in the road tell me I'm close.",
        'Wet branches brush both shoulders as I go by.',
      ],
      winter: [
        'I look for it through the mist as I come up the road.',
        'The top bends first when the north wind gets up.',
        'A pale sky makes this one black as ink.',
      ],
    },
  },
  olive: {
    about:
      'The food shop takes no olives from here. Clear this tree for 5 coins and the forester loses its wood.',
    who: 'An old fruit picker',
    truth: 'Cato advised gathering willow early to mend baskets before the olive harvest.',
    says: {
      any: [
        'The leaves go silver when you turn them over.',
        'I can put a whole hand inside that old twist.',
        'One branch is older than our roof.',
        'My sister still claims the fork where she sat as a girl.',
        'It takes some looking to find the straight bit.',
        'A bitter mouthful taught me to wait for the jar.',
      ],
      spring: [
        'The flowers are smaller than the nail on my little finger.',
        'You can smell the blossom only if you come close.',
        'A new shoot from the oldest wood.',
      ],
      summer: [
        'The fruit hides against the green side of the leaves.',
        'One breath of wind turns the hillside pale.',
        'The stones beneath it keep surprisingly cool.',
      ],
      autumn: [
        'We spread a cloth to save our backs.',
        'My thumbs turn purple before the basket is full.',
        'The last one always hangs over the steep side.',
      ],
      winter: [
        'I sit here mending the basket the branches tore.',
        'Wind rattles the stiff leaves all night.',
        'I keep a jar from the last picking by the fire.',
      ],
    },
  },
  reeds: {
    about: 'Reeds grow on wet ground. A street cannot run through the marsh. Look for dry ground or a ford.',
    who: 'A basket weaver',
    says: {
      any: [
        'Cut low if you want the long straight part.',
        'There is a bird in there with a very large voice.',
        'I split the stem with my thumbnail.',
        'One reed makes a whistle. An armful makes a mat.',
        'You can hear a duck here long before you see it.',
        'The path I took in has closed behind me.',
      ],
      spring: [
        'The first green points come up through their brown coats.',
        'I leave the stems round the little nests.',
        'Every frog in town seems to know this place.',
      ],
      summer: [
        'A breeze sets the whole bank whispering.',
        'I can hide from the sun sitting down here.',
        'A blue fly balances on the very end.',
      ],
      autumn: [
        'I cut a bundle taller than I am.',
        'The dry heads shed all over my cloak.',
        'A little wind makes them bow in turn.',
      ],
      winter: [
        'The broken stems whistle all by themselves.',
        'Dry reeds make a thin wall against a cold wind.',
        'I weave the summer into sleeping mats.',
      ],
    },
  },
  gate: {
    about:
      "The town's streets meet the road out here. New families and merchants use the gate. Keep a way through to the places they need.",
    who: 'The gatekeeper',
    says: {
      any: [
        'I see the same hat on a different head each market day.',
        "I ask where they're going. They tell me where they've been.",
        'The road brings most of our news in pairs of dusty shoes.',
        'A man with a cart can take a long time to say goodbye.',
        'Dogs come to meet people a good while before I see them.',
        'I know who lives here by who looks back.',
      ],
      spring: [
        'A new pair of swallows has taken the room above me.',
        'Winter mud arrives here one valley at a time.',
        'I hear the first travellers before the sun is up.',
      ],
      summer: [
        'The dust arrives well ahead of the wheels.',
        'At noon the shadow of the gate just covers my stool.',
        'I keep a wet cloth for the next hot face.',
      ],
      autumn: [
        'I know the harvest by the colour of the wheel tracks.',
        'Each cart brings a different kind of mud.',
        'The last light goes out of the road early now.',
      ],
      winter: [
        'An ox breathes a cloud right through the gate.',
        'I tell people the shortest way to a warm room.',
        'The dogs recognise a man under three cloaks.',
      ],
      hungry: [
        'The first thing they ask is whether the grain has come.',
        'I look for a loaded cart on the bend.',
        'They meet the merchant further out each day.',
      ],
      rich: [
        'I must learn the names of all these visiting cousins.',
        "They've asked for a wider gate for the same carts.",
        'People arrive with lists of things to buy.',
      ],
    },
  },
  stone: {
    about: "The stone just beyond the gate carries the town's rank. The letters change as the town grows.",
    who: 'The stone cutter',
    says: {
      any: [
        'A town grows faster than a stone. I shorten the words.',
        'I saved a little space at the end.',
        'Try reading it from the back of a moving cart.',
        'My small letters cost just as much as my big ones.',
        'Some walk out of town specially to read their way back in.',
        'The first cut is the one you live with.',
      ],
      spring: [
        'A little moss has learnt the shape of my letters.',
        'Rain darkens the new cuts first.',
        'I use a wet rush to clean the corners.',
      ],
      summer: [
        'I cut on the cool side before the sun turns.',
        'The letters stand out best in the long evening light.',
        'A hand on the top comes away hot.',
      ],
      autumn: [
        'I rub the mud off where the wheels splash it.',
        "One leaf can hide half the town's rank.",
        'The rain washes my chalk line clean away.',
      ],
      winter: [
        'I blow the white dust off and find frost underneath.',
        'The chisel is colder than the stone.',
        'I warm the handle inside my cloak.',
      ],
      rich: [
        'They asked me how much for letters twice as deep.',
        'A councillor wants his name as well. He can buy another stone.',
        'They sent someone to polish the back.',
      ],
    },
  },
  deer: {
    about: 'A wild visitor to the edge of the wood. It leaves no goods for the town.',
    who: 'A berry picker',
    truth: 'Varro includes roe deer among the animals people kept in fenced grounds.',
    says: {
      any: [
        'The ears saw me first.',
        'Stand close to the trunk and let it decide.',
        'One white flash and all you have is trees.',
        'I once held a berry halfway to my mouth till my arm hurt.',
        'It puts each foot down as if the earth might wake.',
        'That little mark in the mud is two toes.',
      ],
      spring: [
        'A fawn can hide in grass no higher than my hand.',
        'Those pale spots look like bits of sun.',
        'I go round the long way when the young are here.',
      ],
      summer: [
        'A fly moves one ear. The other is listening to us.',
        'Look for the thin legs in the shade.',
        'It comes to drink when the heat lets go.',
      ],
      autumn: [
        'You can hear one step among the dry leaves.',
        'That call goes all the way across the valley.',
        'The lowest branches are bare up to the height of its nose.',
      ],
      winter: [
        'There are little pairs of cuts in the soft earth.',
        'One breath shows where the head is.',
        'It takes the tender tips off the bare branches.',
      ],
    },
  },
  boar: {
    about: 'A wild pig of the woods. The keeper at the pig hut has a separate herd.',
    who: 'A man gathering nuts',
    truth: 'Varro lists wild boar among the game kept in enclosures on estates.',
    says: {
      any: [
        'If the nuts start moving uphill I go home.',
        'See how much ground one nose can turn.',
        'I leave the low branches to him.',
        'I have a good view from this fork in the tree.',
        'He came out wearing half the bank.',
        'I leave him the nuts and take the empty basket home.',
      ],
      spring: [
        'Small striped backs. We shall walk the other way.',
        'The soft ground makes easy digging.',
        'A whole family has been through the new shoots.',
      ],
      summer: [
        'Find the mud and you will find the boar.',
        'He has rubbed a dark band round the trunk.',
        'Two ears above a pool of brown water.',
      ],
      autumn: [
        'The acorns have brought us both out early.',
        'He finds the best chestnuts without looking up.',
        'A snout makes a fine rake in dry leaves.',
      ],
      winter: [
        'A furrow through hard ground. I envy that nose.',
        'The bristles hold a thin white line of frost.',
        'I hear him cracking what we missed in the autumn.',
      ],
    },
  },
  // A visit lasts a moment, and its people a month. So they have no lines for the seasons.
  snake: {
    about:
      'A mouse ran out from under the granary, and she goes in where it came from. She harms nobody who lets her pass.',
    who: 'A child at the wall',
    truth:
      'In a poem by Virgil a snake tastes the offerings at a tomb. The son of the dead man cannot tell whose servant it is.',
    says: {
      any: [
        'Her head goes left and the rest still goes right.',
        'She has no feet. How does she know where to stop?',
        'She smells with her tongue. My uncle says so.',
        'The mouse came out so fast that it forgot where to go.',
        'Look, she fits. The hole is just as wide as she is.',
        'Nobody told me to be quiet. I was quiet by myself.',
      ],
    },
  },
  harbourMan: {
    about:
      'The barge came in too fast. He stood at the post, barefoot and wet, and had its rope before anybody called.',
    who: 'A porter on the quay',
    truth:
      'In a boat race of Virgil the god Portunus pushes one ship to the finish with his own large hand. Harbours were his.',
    says: {
      any: [
        'I went for his share. I have it here in my hand.',
        'He is wet up to the hair. It has not rained.',
        'No word from him. He nodded at the post, as to a man.',
        'My hands burn from that rope on a quiet day.',
        'He is not from the barge. He is not from here.',
        'I looked at the barge for a moment. Only for a moment.',
      ],
    },
  },
  harbourWoman: {
    about:
      'She steers the barge, and her son counts the crew. She says that Portunus looks after people at a quay.',
    who: 'The boatwoman',
    says: {
      any: [
        'I counted the crew twice. We are four, as we were.',
        'My son says five. I say, count again.',
        'I thank Portunus. If it was somebody else, he will not mind.',
        'The wind took the bow. Then it stopped, like a mule at a door.',
        'I never saw that knot before. I will not untie it.',
        'I wanted to give him bread for the way.',
      ],
    },
  },
  harbourKnot: {
    about:
      'He tied it when he let the rope go. Nobody at the quay has opened it, and nobody can tie one like it.',
    who: 'An old boatman',
    says: {
      any: [
        'I have tied ropes for forty years. Not like this.',
        'Pull there. It sits tighter. Pull here. The same.',
        'My grandson wants to cut it. He may ask again at sixty.',
        'It dries slowly. The rest of the post is dry.',
        'I drew it on a tile. On the tile it is wrong.',
        'Leave it. It holds.',
      ],
    },
  },
  harbourLamp: {
    about: 'The town lit it for the man with the rope. It can guide a barge to the quay that November.',
    who: 'The girl who fills it',
    says: {
      any: [
        'One jar of oil lasts nine nights. I counted.',
        'From the water it looks like a low star.',
        'I fill it before supper, and look at it after.',
        'The wind turns, and I move the stone.',
        'A moth lives here now. I work round her.',
        'Mother says it is for him. The driver says it is for the barge.',
      ],
    },
  },
  poet: {
    about:
      'A friend sent Ruso from Rome to read at the theatre. He takes the shortest road to his room opposite the shrine. He counts every step.',
    who: 'Ruso',
    says: {
      any: [
        'The last row must hear the last word. Even a small word.',
        'Could you hold my book while I count?',
        'A cart has two wheels. Why does it make three sounds?',
        'I write on both sides. This is the side I keep.',
        'A potter can start again with the same clay. I envy him.',
        'The shortest road, you said. I have it in writing.',
      ],
      spring: [
        'My first line is about a plum tree. Have you one?',
        'I came out in a thick cloak. My arm is wearing it now.',
        'That swallow knows a shorter way.',
      ],
      summer: [
        'I can hear water before I see it.',
        'A bare arm makes a poor shelf for a book.',
        'The wax is soft. I have written my thumb.',
      ],
      autumn: [
        'A dry leaf has followed me for eleven steps.',
        'I have a good September line. It needs a short word for rain.',
        'The smell of warm bread goes quite a way.',
      ],
      winter: [
        'I practise the long lines where I can see my breath.',
        'My fingers are cold. I count in fives.',
        'The back row will be wearing two cloaks apiece.',
      ],
    },
  },
  wolf: {
    about: 'He came in through the gate and looks at nobody. He goes home as he came, and touches nothing.',
    who: 'A boy on a wall',
    truth:
      'Livy writes of a wolf that came into Rome through one gate, ran through the Forum, and left through another nearly unhurt.',
    says: {
      any: [
        'He does not look left. He does not look right.',
        'The goats saw him first. Then nobody spoke.',
        'His feet make no sound. Mine do.',
        'He is thinner than in the stories.',
        'I am high enough here. I think.',
        'He has one white foot. Tell them that I saw it.',
      ],
    },
  },
  wolfNeighbour: {
    about: 'He lives across the street. He stood in his door when the wolf stopped before the other one.',
    who: 'The neighbour',
    says: {
      any: [
        'Twelve doors on this side. He passed eleven.',
        'He put his nose up, like a man who smells soup.',
        'I counted. He stood there for eleven breaths.',
        'I had a stick. I put it down.',
        'We have a dog. Today we have a mat with ears.',
        'He turned round in the street, as if somebody had called.',
      ],
    },
  },
  wolfSmith: {
    about:
      'He knows fire by its smell. He says that a wolf smells it too, and that Vulcan sends whom he likes.',
    who: 'The smith',
    truth:
      'Vitruvius wants the temple of Vulcan outside the walls, so that the town need not fear fire from his sacrifices.',
    says: {
      any: [
        'We smelled the roof before we saw the smoke.',
        'Put your hand on that beam. Now take it away.',
        'I left a bowl for Vulcan. The wolf can have it too.',
        'At work I want it hot. Not above my bed.',
        'Water first. Then a man who comes by each month.',
        'My apron smells like that. A roof should not.',
      ],
    },
  },
  wolfBowl: {
    about:
      'The smith put it here for Vulcan, on the evening of the wolf. The people of the house step round it.',
    who: 'The daughter of the house',
    says: {
      any: [
        'It was empty in the morning. We have cats.',
        'Father says it brings nothing. He fills it.',
        'It stands where he stood.',
        'I look at the beam now when I wake up.',
        'The smith does not ask for his bowl back.',
        'Grandmother heard him go. She hears everything.',
      ],
    },
  },
  brewer: {
    about: 'He came over the pass with this kettle on his back. He looks for barley, clean water and a roof.',
    who: 'The brewer',
    truth:
      'Pliny writes that the peoples of the west get drunk on wet grain, and that Gaul and Spain have several ways to make it.',
    says: {
      any: [
        'It is not heavy. It is only always there.',
        'I smelled your barley from the lake.',
        'Behind the pass the winter begins in October.',
        'My father hit this dent. I keep it.',
        'They drink wine here. I have seen worse things.',
        'I can wait. I waited for the snow too.',
      ],
    },
  },
  beerMule: {
    about: 'It carries two casks, one on each side. It has walked over the pass more often than the brewer.',
    who: 'The boy who holds it',
    says: {
      any: [
        'She stops when one side is lighter. So we drink from both.',
        'She knows the way. I only walk beside her.',
        'She does not like the bridge. She likes the brewer.',
        'Four days over the pass, and three days back.',
        'Do not stand behind her. My brother stood there.',
        'She hears the casks. She says nothing.',
      ],
    },
  },
  snakeKeeper: {
    about:
      'He keeps the grain here. He believes that Ceres sent the snake, to show him where the mice come in.',
    who: 'The keeper',
    says: {
      any: [
        'Ceres showed me where.',
        'My mother put milk down for the one in our barn. I do too.',
        'I have swept past that hole since spring.',
        'She did not look at the milk. She knew the way.',
        'The mason says mice. We both want the same clay.',
        'I counted the sacks again this morning. I count them for her now.',
      ],
    },
  },
  snakeMason: {
    about:
      'He says that a snake goes where the mice go. Damp opened a seam under the wall, and mice made it wider.',
    who: 'The mason',
    truth:
      'Varro advises a coat of marble plaster, or of clay with chaff, on the walls and floor of a granary. It keeps mice out.',
    says: {
      any: [
        'Tooth marks. Here, and here. A snake goes where mice go.',
        'Put your hand to the seam. Feel the air.',
        'One bucket of clay with chaff in it. It takes no more.',
        'He thanks Ceres. I thank the snake. The hole is the same.',
        'The damp opened it. The mice only made it wider.',
        'I looked at the other corner last year. I missed this one.',
      ],
    },
  },
  snakeMother: {
    about: 'She came past the granary with her son, and he saw the snake before she did.',
    who: 'The mother',
    says: {
      any: [
        'I felt my son go quite still.',
        'He wanted to touch her. He held my hand and did not.',
        'We only came for bread.',
        'He asked where she sleeps. I said, not with us.',
        'I put my hand over his eyes. He looked between my fingers.',
        'Nobody says a word. I can hear him breathe.',
      ],
    },
  },
  snakeNeighbour: {
    about: 'He was on his way home when she came round the corner. Now he waits until she is gone.',
    who: 'The neighbour',
    says: {
      any: [
        'She passed my foot. I have not moved it since.',
        'I took her for the strap of my sandal.',
        'Let her go by. She has somewhere to be.',
        'I walk here every day. I never saw her before.',
        'The mouse went between my feet. I let it.',
        'My wife will ask how long she was. I will say longer.',
      ],
    },
  },
  snakeSkin: {
    about: 'The snake left her skin in the granary. The keeper found it and hung it on the peg outside.',
    who: 'The keeper',
    says: {
      any: [
        'It weighs nothing. I looked twice whether I had it.',
        'You can count the scales. Even the eyes are in it.',
        'I found it behind the last sack.',
        'Children ask to hold it. One at a time, I say.',
        'When the wind turns, the tail lifts a little.',
        'I still leave the milk out. Something drinks it.',
      ],
    },
  },
  yardGoat: {
    about:
      'Somebody keeps this goat behind the house. It costs the town nothing, and gives the town nothing.',
    who: 'The boy next door',
    says: {
      any: [
        'She ate my hat and looked for the other one.',
        'We tie her up. She ties up the tree.',
        'She gives milk when my mother asks. Not when I do.',
        'She stands on the woodpile to look over our wall.',
        'My sister named her after an aunt. The aunt knows.',
        'Her eyes lie sideways. I have tried it. I cannot.',
      ],
      spring: [
        'I comb her, and get half a goat.',
        'She pulls up the first green before I can save it.',
        'My mother counts on her fingers, and looks at the goat.',
      ],
      summer: [
        'She has found the only shade. It was mine.',
        'She drinks the bucket and then chews the rope.',
        'The flies follow her. She follows me.',
      ],
      autumn: [
        'She eats dry leaves as if they were bread.',
        'I bring her the vine cuttings. She does not say thank you.',
        'Her coat is thick already. She knows something.',
      ],
      winter: [
        'On cold nights she sleeps by our door. It helps.',
        'Her breath is white. She tries to eat it.',
        'I carry hay to her. She wears it on her horns.',
      ],
    },
  },
  goat: {
    about: 'A wild goat can stand on rock too steep for a street. It belongs to the hills.',
    who: 'A shepherd below',
    truth: 'Varro thought goats better suited to a slope with bushes than to a grassy plain.',
    says: {
      any: [
        "She has put four feet where I wouldn't put one.",
        'I watched her choose the worst possible path and arrive first.',
        'There must be something very fine to eat up there.',
        'One mouthful and she moves to the next cliff.',
        'My dog has decided to watch from here.',
        'I can see the underside of her chin from the road.',
      ],
      spring: [
        'A little one has followed her onto that ledge.',
        'She eats the leaf before it opens.',
        'Every new shoot up there has its top missing.',
      ],
      summer: [
        'She stands where the wind gets under her chin.',
        'All that shade and she chooses the sunny ledge.',
        'That hot stone makes a bed just her size.',
      ],
      autumn: [
        'I hear the stones come down before I see her.',
        'Look at the beard blowing sideways.',
        'She can reach the last leaf on the bush.',
      ],
      winter: [
        'The warm side of the rock is taken.',
        'She found green on a hill I thought bare.',
        'A coat like that would do me very well.',
      ],
    },
  },
  hare: {
    about: 'A wild hare rests low in the grass. It can lie quite still until you come close.',
    who: 'A girl in the field',
    truth: 'Romans used a word for hare pens even for enclosures that held other kinds of game.',
    says: {
      any: [
        'I was looking at a clod of earth. It blinked.',
        'The ears stayed behind for a moment.',
        'I know just where it went. Somewhere else.',
        "If I stay still we can both pretend I'm a tree.",
        'There was a hare here when I started pointing.',
        'My dog is still asking the wrong patch of grass.',
      ],
      spring: [
        'A little one lies quite flat between two rows.',
        'Two dark tips give it away above the new grass.',
        'It runs a circle round the new shoots.',
      ],
      summer: [
        'Look for a twitch in the dry grass.',
        'That hollow in the dust was made to fit a hare.',
        'Even those long ears can find a patch of shade.',
      ],
      autumn: [
        'A bare field gives it a long way to run.',
        'Two jumps and a turn in the stubble.',
        'A dry leaf starts it off at full speed.',
      ],
      winter: [
        'The ears have little black tips against the pale field.',
        'I follow the prints till they turn back under mine.',
        'A patch of frost has melted where it lay.',
      ],
    },
  },
  heron: {
    about: 'A bird with long legs. It hunts in the shallows. Look for fishing grounds in deeper water.',
    who: 'A fisher on the bank',
    says: {
      any: [
        'We both have our eye on the same fish.',
        'I have seen a post move more often.',
        'It folds that whole neck away to fly.',
        'I could learn something about waiting from this one.',
        'The fish sees two reeds. Then it sees a beak.',
        'Every step goes in without a splash.',
      ],
      spring: [
        'A long stick in its beak makes landing rather difficult.',
        'It has been following the frogs all morning.',
        'One grey wing above the new reeds.',
      ],
      summer: [
        'It keeps one foot cool at a time.',
        'I see more of the shadow than the bird at noon.',
        'It hunts where the small pools grow shallow.',
      ],
      autumn: [
        'A grey back walks slowly through the brown rushes.',
        'It clears the mist with two beats of its wings.',
        'The wind has put every feather the wrong way round.',
      ],
      winter: [
        'That thin leg must feel every bit of cold.',
        'I can see it fishing from halfway up the bare bank.',
        'It stands where the water still moves.',
      ],
    },
  },
  duck: {
    about: 'A duck feeds along the bank. Fishing boats leave the ducks alone.',
    who: 'A child at the water',
    truth: 'Varro suggests giving ducks steps down to a pond when there is no marsh.',
    says: {
      any: [
        'Only the wrong end is above water now.',
        'I thought it had gone. It came up behind me.',
        "The feet do all the work where you can't see them.",
        'She shakes the whole river off in one go.',
        "I tried walking like that. It's harder than it looks.",
        'The beak keeps going even when the feet have stopped.',
      ],
      spring: [
        'I count the little ones again when they come out of the reeds.',
        'The last duckling swims twice as fast as the first.',
        'A bit of yellow fluff just sneezed.',
      ],
      summer: [
        'She takes a bath in the middle of her drink.',
        'A whole family asleep on one warm stone.',
        'The little waves reach my toes before she does.',
      ],
      autumn: [
        'A duck went by wearing a leaf on her head.',
        'They put their beaks under their wings when the wind blows.',
        'All the loose feathers go down to the bend.',
      ],
      winter: [
        "I tried standing on one leg too. It didn't help.",
        'The ducks make the only tracks on the cold bank.',
        'She looks twice as round with her feathers up.',
      ],
    },
  },
  dog: {
    about: 'A dog follows the life of the street. It needs no place on a round.',
    who: 'A baker on his way home',
    truth: 'A mosaic dog guards the entrance to the House of the Tragic Poet at Pompeii.',
    says: {
      any: [
        'He knows which hand held the meat yesterday.',
        "That's his third family this morning.",
        'He goes home when I go home. Our houses are different.',
        'He has a serious quarrel with one particular wheel.',
        'I gave him a crust once. He remembers the date.',
        'He hears my key before I put it in the lock.',
      ],
      spring: [
        'He came in with a pale nose full of petals.',
        'Every puddle adds a little dog to my floor.',
        'He has shed enough hair for a smaller dog.',
      ],
      summer: [
        'He lies exactly where the door has to open.',
        'The cool side of the water jar is taken.',
        'He digs down just far enough for his belly.',
      ],
      autumn: [
        'He has found a stick too wide for the street.',
        'He comes home smelling of wet leaves.',
        'The rushing sound in the leaves means he has found me.',
      ],
      winter: [
        "He waits for me on my cloak. I'm still in it.",
        'I have warm feet and nowhere to put them.',
        'He follows the last patch of sun across the room.',
      ],
      hungry: [
        'He puts his nose on my knee when I sit down to eat.',
        'I told him the bowl was empty. He stayed beside me.',
        'He walks home with me even when I carry nothing.',
      ],
      rich: [
        'His new collar is worth more than my belt.',
        'He has learned to wait outside the second kitchen.',
        'He turned down a crust this morning.',
      ],
    },
  },
  sheep: {
    about: 'A sheep needs grass near its fold. Its wool goes to a store before a weaver can use it.',
    who: 'A spinner',
    truth: 'Varro says shepherds reported flocks to tax collectors when they drove them to summer pasture.',
    says: {
      any: [
        'Let me feel the wool just behind her shoulder.',
        "I can twist a thread while she's still wearing it.",
        'That little curl will be part of a sleeve.',
        'Half the meadow seems to be caught in her coat.',
        'A white sheep is several colours if you look closely.',
        'I know this one by the dark knee.',
      ],
      spring: [
        'In April we see how thin a thick sheep is.',
        'I sort the soft bits for the smallest tunics.',
        'The lamb goes looking for a much wider mother.',
      ],
      summer: [
        'I can see the new coat coming through.',
        "She puts her nose under the next one's belly for shade.",
        'A sheep leaves little curls wherever she scratches.',
      ],
      autumn: [
        'Pick the burrs out now or I shall do it in spring.',
        'Rain sits in drops on the outside of the coat.',
        'Her back is getting rounder by the week.',
      ],
      winter: [
        'I bury my fingers in the wool to warm them.',
        'The coat parts down the middle where the rain runs.',
        'I have that very colour round my shoulders.',
      ],
    },
  },
  pig: {
    about: 'A pig from the hut looks for food under oaks. Free oaks nearby make room for more pigs.',
    who: "The keeper's little girl",
    says: {
      any: [
        "I've taught him to come when I have something.",
        'The curly end comes round when the bucket does.',
        'Mother can tell them apart in the dark. I use the spots.',
        'He thinks the handle is part of the meal.',
        "You can wash one side at a time. That's all.",
        'If I sit down he tries to sit down with me.',
      ],
      spring: [
        'The little ones fall asleep in the order they finish eating.',
        'My favourite has two pink ears and one black foot.',
        'I can carry this one for another week.',
      ],
      summer: [
        'He makes a hole in the mud the shape of himself.',
        'Only the nose is quite clean now.',
        'I found him asleep under the water bucket.',
      ],
      autumn: [
        'He heard one acorn fall in a whole wood.',
        'His nose makes a path through all the leaves.',
        'I put a chestnut under my heel. He found it.',
      ],
      winter: [
        'They sleep so close I have to count tails.',
        'A little steam comes up when they turn over.',
        'Warm straw has a smell of its own.',
      ],
    },
  },
  donkey: {
    about: 'A pack animal on the road. Follow the load to see where goods travel.',
    who: 'A pot seller',
    truth:
      'At Pompeii donkeys turned grain mills. People who were not free also had to push the heavy beams.',
    says: {
      any: [
        'The left basket must weigh the same as the right. He checks.',
        'The ears arrive at every corner before the pots.',
        'I can steer him with a pear if we agree on the road.',
        'He stops to consider every new shadow.',
        'I trust him with the cups. I carry the lids.',
        'He steps round the loose stone without being asked.',
      ],
      spring: [
        'He will cross the stream and walk round a puddle.',
        'He tastes the young thistles with the tips of his lips.',
        'I brush half the winter out of him at once.',
      ],
      summer: [
        'I stand close enough for his tail to brush the flies off me.',
        'He chooses the wall with the longest shadow.',
        'I lead him to water before I have a drink myself.',
      ],
      autumn: [
        'One fallen pear can hold up all the pots in town.',
        'He knows the sound of a bag of dry beans.',
        'His ears keep the rain out of his eyes.',
      ],
      winter: [
        'He warms my hand with a single breath.',
        'The coat grows thickest under the strap.',
        'I warm the bit before we go out.',
      ],
    },
  },
  ox: {
    about: "An ox draws a merchant's cart along the road. It can take 2 loads. A barge can take 4.",
    who: "The merchant's son",
    says: {
      any: [
        'He starts with the same foot every time.',
        'I count how often he changes the side he chews on.',
        'A fly on one ear can steer a whole cart.',
        'He knows which houses leave a little hay outside.',
        'I can walk underneath his chin. Only just.',
        'On a slope he leans back against the weight of the cart.',
      ],
      spring: [
        'His first step finds all the mud under the grass.',
        'The harness comes out a hole when the grass is good.',
        'He wants to taste every green thing at the roadside.',
      ],
      summer: [
        'We walk early and let him stand in water at noon.',
        'I fan his eyes with my hat.',
        'One flick of his tail clears my face too.',
      ],
      autumn: [
        'A chestnut under one hoof. Now we wait.',
        'A cart of grain smells interesting at both ends.',
        'His tracks fill up before the wheels have passed.',
      ],
      winter: [
        'He makes two clouds when he breathes out.',
        'I tuck my hands under the warm strap.',
        'His pace stays the same on the coldest day.',
      ],
    },
  },
  boat: {
    about: 'A small fishing boat works from a landing. Low bridges can leave the nets beyond its reach.',
    who: "A fisher's wife",
    says: {
      any: [
        'I know ours by the patch on the left.',
        'The little one looks much bigger when you have to pull it up.',
        'I put the lunch where no fish can land on it.',
        "You can tell who's rowing without seeing his face.",
        'My father could stand up in that. I sit.',
        'She rides higher on the way out if all goes well.',
      ],
      works: [
        'The oars dip together on the turn.',
        'I see the float bob just beside the bow.',
        'He pulls the wet rope across his knee.',
      ],
      waits: [
        'A low bridge can keep us from a good catch.',
        'We look for a clear way to the fish.',
        'A net has to reach the water where the fish are.',
      ],
      spring: [
        'The first trip in March finds all the winter leaks.',
        'I rub the oar handles smooth before the boats go out.',
        'The boat goes back to work before the water gets warm.',
      ],
      summer: [
        'I know the heat by how low he wears his hat.',
        'The dark patch under the boat follows it all day.',
        'I send two jars of water and get one back.',
      ],
      autumn: [
        'October is the last month on the water.',
        'A wet net takes longer to dry each evening.',
        'I mark the places to mend before we put her away.',
      ],
      winter: [
        'She spends the cold months with her belly on the bank.',
        'I know every seam by the time March comes.',
        'A boat on land can fill with rain too.',
      ],
    },
  },
  barge: {
    about:
      'A trading boat needs a clear waterway to a quay. It can carry up to 4 loads. Most come between March and October.',
    who: 'A rope maker',
    says: {
      any: [
        'I twist the rope away from me. My son walks backwards.',
        'A good rope has a little give when a boat pulls.',
        'Four loads pull hard against a post.',
        'See the wet mark on her side. She has been heavier.',
        'You can hear a tight rope before you see it.',
        'A coil like that took the whole length of our street.',
      ],
      works: [
        'Watch the loop fall straight over the post.',
        'The rope goes slack when the current helps.',
        'A loaded hull leaves a wide smooth track.',
      ],
      waits: [
        'I keep a spare coil for a long wait by the bank.',
        'A clear way to the quay would help.',
        'They look ahead before they take the bend.',
      ],
      full: [
        "There's little side left between the deck and the water.",
        "I've brought the thick line down for this load.",
        'Another sack would have to ride on the bank.',
      ],
      spring: [
        'Before March I test each strand under my heel.',
        'I know the first boat by the patched sail.',
        'New rope goes dark on the first wet trip.',
      ],
      summer: [
        'I turn the coils so they dry on both sides.',
        'The deck is warm enough to soften the pitch.',
        'The men tie a cloth across the load for shade.',
      ],
      autumn: [
        'October knots take longer to undo.',
        'We count the coils before the last trip home.',
        'A wet line picks up every leaf on the bank.',
      ],
      winter: [
        'I take my rope home for the winter.',
        'I make the next long line while the ox takes the road.',
        'All winter I splice the frayed ends together.',
      ],
    },
  },
  cart: {
    about:
      'A cart moves loads by street. A timber bridge or a ferry can take it across water. A plank crossing takes only people.',
    who: 'A wheelwright',
    says: {
      any: [
        'I can find a bad wheel with my eyes shut.',
        'The left wheel goes further on a right turn.',
        'That little peg keeps a great many plates off the road.',
        'A squeaking wheel has paid for many of my suppers.',
        'I make the wheels round. The road takes it from there.',
        'One spoke is younger than all the others.',
      ],
      works: [
        'Hear that quiet turn. I did the axle.',
        'The wheels run close together on the bend.',
        'Watch how the load settles after the first bump.',
      ],
      waits: [
        "I look at the wheels first. Sometimes it's the street.",
        'A still cart gives me time to look underneath.',
        'The axle can rest while they find the way through.',
      ],
      full: [
        'The load hides the driver from this side.',
        'Hear the wood complain at every turn.',
        'I check the pins twice with a weight like that.',
      ],
      cutOff: [
        'A wheel can do nothing about a missing street.',
        'There is no way round for a cart here.',
        'The driver has come back on foot.',
      ],
      spring: [
        'I dig spring mud out from between the spokes.',
        'A wet wheel swells tight on its rim.',
        'I can follow this one by the prints through soft earth.',
      ],
      summer: [
        'The dust gets into the grease before I close the pot.',
        'When the wood shrinks I drive the pins in deeper.',
        'Put your hand near the axle. Feel the heat.',
      ],
      autumn: [
        'A wheel rolls up a whole coat of leaves.',
        'I scrape the wet clay off to find the crack.',
        'I know the grain carts by the straw round the hubs.',
      ],
      winter: [
        'The cold makes an old axle sing.',
        'I take the grease pot indoors overnight.',
        "Those thin white lines on the road are yesterday's ruts.",
      ],
    },
  },
};

/** In The second handle, the council asks for a shorter walk than the usual errand. */
const TERTIAS_FOUNTAIN: CardText = {
  about:
    'A fountain serves homes up to 6 street steps away. The council counts settled homes within 3 steps of a running fountain.',
  who: 'Tertia, near the gate',
  says: {
    any: [
      'I change hands at the corner.',
      'Hold the jar against your hip. There.',
      'My neighbour can carry her own. I like the company.',
      'You can tell which side I carry it on by my skirt.',
      'I asked for another handle. He drew me one.',
      'A full jar tells you which way the street slopes.',
    ],
  },
};

const STREET_NEWS: Record<string, string> = {
  'offer/early': 'Caesennius paid for the second pipe.',
  'offer/wait': 'The town sees to the second pipe.',
  'terms/sell': 'Gaius sold the potters’ supper for 160 coins.',
  'terms/pass': 'Gaius sent the road menders on. The potters’ supper is still here.',
  'cups/yard': 'The potters made cups to share.',
  'cups/oven': 'Gaius fed the potters for these cups.',
  'cups/home': 'Each family brings a cup.',
};

export function tertiasFountain(answers: string[]): CardText {
  const news = STREET_NEWS[answers.at(-1) ?? ''];
  return news ? { ...TERTIAS_FOUNTAIN, about: `${TERTIAS_FOUNTAIN.about} ${news}` } : TERTIAS_FOUNTAIN;
}

/** A local voice at the gate. Other places keep the usual gatekeeper. */
export const GATE_CARDS: Record<string, CardText> = {
  faesulae: {
    about:
      'Carts come and go here. Pisae buys wool and wine. Cortona takes sandstone, one block to a cart. The oxen know which town is which.',
    who: 'The gatekeeper',
    says: {
      any: [
        'The shepherd counts them out. I count them back.',
        'You can hear a loose wheel all the way up the hill.',
        'Take the low pass for the river. Follow the wheel marks.',
        'An apple that falls here belongs to somebody further down.',
        'My stool stands level. I cut one leg twice.',
        'Nobody here asks how far it is. They ask how steep.',
      ],
      spring: [
        'The lambs come through in pairs if I hold still.',
        'The vine grower gave me a cutting. Which end goes in?',
        'A wet fleece takes half the gate.',
      ],
      summer: [
        'My shadow reaches the other post before the heat goes.',
        'The road to Pisae is white again.',
        'I take my turn at the well before the oxen.',
      ],
      autumn: [
        'A grape fell off the cart. I kept an eye on it.',
        'The children bring their own baskets for the acorns.',
        'I swept the leaves downhill. They came back.',
      ],
      winter: [
        'I put the stool on the sunny side.',
        'The shepherd lent me his other cloak.',
        'The latch sticks on cold mornings. Lift it a little.',
      ],
      hungry: [
        'I send word to the shop when I see grain.',
        'The grain has to come up the hill. I listen for the wheels.',
        'We take turns watching the road from Pisae.',
      ],
      rich: [
        'I could buy a bronze latch. This one still works.',
        'I have a cloak for each side of the gate.',
        'They offered me a chair. The stool fits better.',
      ],
    },
  },
};
