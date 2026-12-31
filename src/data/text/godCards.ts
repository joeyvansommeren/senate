// The cards of the eight temples. A temple with doors speaks of its plan, its rite and the gifts of its people, and not of
// signs on its roof: see docs/review/24-temples-without-cliches.md. "site" and "works" are for every stage before the opening,
// so they claim no wall and no roof. See momentsOfCard() in ui/cardSays.ts.
import type { God } from '../gods';
import type { CardText } from './cards';

export const GOD_CARDS: Record<God, CardText> = {
  jupiter: {
    about:
      'People swear here, and then pay. Under his roof homes pay more tax. The power is whole where no home stands on higher ground.',
    who: 'The keeper of the rain stone',
    truth:
      'Vitruvius wanted the temples of Jupiter, Juno and Minerva on the highest ground, from where most of the walls can be seen.',
    says: {
      any: [
        'In a dry month I pour a jar over the dark stone.',
        'Two men swore here about a wall. Both walked home slowly.',
        'The small bronze tablets keep our promises. I polish the oldest.',
        'You climb these steps with your cap in your hand.',
        'Three doors, and people always choose the middle one.',
        'He put his palm on the altar and forgot his speech.',
      ],
      works: [
        'They count the steps aloud. It comes out different each time.',
        'The mason will not swear while he lifts. I asked him.',
        'My stone lies in the grass until they are done.',
      ],
      site: [
        'I sleep beside the stone until the rest is built.',
        'It is a long way up for people with a small promise.',
        'One day there will be three doors. Now there is wind.',
      ],
      waits: [
        'A cart is late. Its driver swore by noon.',
        'We have the ropes and the men. The load is elsewhere.',
        'I told the builders to sit on anything but the stone.',
      ],
      nobody: [
        'Somebody has to carry this uphill. I looked round, and saw me.',
        'The hammers lie in a row. I count them at night.',
        'Everybody promised to help. That is a lot of promises.',
      ],
      paused: [
        'You sent the masons home. The stone does not mind.',
        'We stopped in the middle. I pull the weeds here.',
        'The ropes hang down. Children have found a use for them.',
      ],
      cutOff: [
        'No street comes up to us. An oath gets tired on grass.',
        'They would have to climb the bank to reach me.',
        'I hear the town from here. I cannot walk to it.',
      ],
      spring: [
        'The stone is wet by itself today. I put the jar away.',
        'Farmers come up to look at the sky from closer.',
        'Spring water in the jar. It hurts the fingers.',
      ],
      summer: [
        'We carry the stone round the altar when no rain comes.',
        'At noon the bronze burns. I read it from the shade.',
        'He asked for rain on his field only. I heard him.',
      ],
      autumn: [
        'In September we eat together here. The bench is too short.',
        'The first storm came. Everybody looked at me.',
        'Leaves lie on the steps. I sweep from the top down.',
      ],
      winter: [
        'Ice on the third step. I put ashes there.',
        'Few come up now. Those who do mean it.',
        'I warm my hands at the altar and greet the smoke.',
      ],
      hungry: [
        'They asked him for bread. I had half a loaf.',
        'A woman swore to pay later. I wrote nothing down.',
        'We pour no wine this month. Water will do.',
      ],
      rich: [
        'Somebody wants his tablet larger than the others. It is not.',
        'New bronze on the wall. Read the small letters first.',
        'The chest is full, and still they come up to swear.',
      ],
    },
  },
  minerva: {
    about:
      'The guild hall of all who make things. Weavers and presses bring out more from the same wool and fruit. She wants no carts at her doors.',
    who: 'The weaver who keeps the shelves',
    truth: 'The craftsmen of Rome kept 19 March as a day of Minerva. Pupils brought their teachers a fee.',
    says: {
      any: [
        'Three shelves of small pots. Each potter gave his first good one.',
        'That cloth on the wall has one mistake. We show it to pupils.',
        'The loom in the porch is for whoever comes to learn.',
        'I sat under her olive tree and undid the whole edge.',
        'The shoemaker left a very small shoe. Nobody asked for whom.',
        'Bring your crooked work. We hang it beside mine.',
      ],
      works: [
        'Every craft has a man on the scaffold, and an opinion.',
        'The carpenter measured twice. The potter asked why.',
        'I showed the mason a better knot. He showed me his.',
      ],
      site: [
        'The shelves come last. The pots wait in my kitchen.',
        'We planted the olive tree first. It needs the most time.',
        'I set up the loom in the open, and it rained.',
      ],
      waits: [
        'They have hands and no material. I know that feeling.',
        'The load is on its way, says everybody who sits down.',
        'We sharpen the tools again. They are very sharp.',
      ],
      nobody: [
        'All the good hands are in the workshops. I see why.',
        'A hall for craftsmen, and no craftsman has time.',
        'I moved one beam myself. I moved it back too.',
      ],
      paused: [
        'You laid the work down. So do I, when I am unsure.',
        'The thread is still on the loom. We can go on.',
        'I put a cloth over the lime and went home.',
      ],
      cutOff: [
        'There is no street to us. I carry my wool over the field.',
        'The pupils come late, with mud up to the knee.',
        'She likes a quiet door. This is more than quiet.',
      ],
      spring: [
        'On her day in March the pupils pay me. In eggs.',
        'We wash the new wool in the yard. Mind your feet.',
        'The tree has small leaves. I count the olives already.',
      ],
      summer: [
        'The open side is cool. Four of us weave there.',
        'A child asked what the spindle is for. She stayed all day.',
        'I work before noon. After that the thread sticks.',
      ],
      autumn: [
        'The fuller hung a cloak here to dry, and called it a gift.',
        'New oil on the beam. Now it stops talking.',
        'We mend what summer tore. There is a queue.',
      ],
      winter: [
        'The lamp stands between two looms. We take turns with the light.',
        'My fingers are cold, so I only teach today.',
        'Wet wool on every rope. The whole hall smells of sheep.',
      ],
      hungry: [
        'She gave her best cloth for flour. It hangs at his door.',
        'We work slower this month. Nobody says why.',
        'I keep dried figs behind the third shelf. Take two.',
      ],
      rich: [
        'He offered a silver spindle. It does not turn well.',
        'New dye for the hall. My hands are blue until May.',
        'They want a larger loom. I want a larger window.',
      ],
    },
  },
  venus: {
    about:
      'A small temple in a walled garden. People look round more kindly, so every place counts more beauty. She wants a Pleasant place around her.',
    who: 'The gardener at the myrtles',
    truth:
      'Vitruvius sets the temple of Venus at the harbour, and other old rules put it outside the walls of a town.',
    says: {
      any: [
        'Eight myrtles in pots. I turn each one a little every morning.',
        'They sit on the wall, one at each end, and say nothing.',
        'The basin is for looking. The birds have not been told.',
        'He asked for one rose. I asked for whom, and gave two.',
        'My wife comes at noon to see how the vine does.',
        'Come in. The gate only looks shut.',
      ],
      works: [
        'They build round my roses. I stand in front of them.',
        'The mason took off his cap to a myrtle. I saw it.',
        'I water the garden before the lime dust falls.',
      ],
      site: [
        'The garden is still a line in the soil. I know its smell.',
        'My pots stand in the sun and wait for a wall.',
        'A couple came to look. They found me with a spade.',
      ],
      waits: [
        'Nothing came today. I planted something in the ruts.',
        'The builders wait. One of them has learned to prune.',
        'I hope the next cart is not too wide for the path.',
      ],
      nobody: [
        'There is no builder here, and the roses climb his ladder.',
        'I can plant a wall of myrtle. It takes nine years.',
        'Lovers carve their names. Nobody carves the steps.',
      ],
      paused: [
        'It is quiet since you stopped them. The wrens came back.',
        'I put flowers in the mortar tub. It looked sad.',
        'We wait. A garden is good at that.',
      ],
      cutOff: [
        'You must walk through the nettles to bring her a rose.',
        'There is no path from the street. They find me anyway.',
        'The cart with the soil turned round at the ditch.',
      ],
      spring: [
        'In April they bring myrtle and mint. I bring the wine.',
        'Everything opened in one night. I missed it.',
        'A boy left a snail in a cup. It is a gift.',
      ],
      summer: [
        'Sit under the vine. It gives shade as far as that stone.',
        'I water at dawn and at dusk. In between I hope.',
        'The white wall hurts the eyes. Look at the basin.',
      ],
      autumn: [
        'The grapes on the walk are sour. People eat them with pride.',
        'I cut the roses back. She cried a little. It grows again.',
        'Leaves in the water. I leave the red ones.',
      ],
      winter: [
        'I carried the pots inside. They stand where people pray.',
        'Two sat here in the cold for an hour. I lent them my cloak.',
        'Under the straw the roots are fine. I looked.',
      ],
      hungry: [
        'I planted beans between the roses. She will forgive it.',
        'He came without a gift. He sat down, and that was enough.',
        'Nobody buys flowers now. I put them at the doors.',
      ],
      rich: [
        'Somebody wants a gold rose here. I said, bring a watering can.',
        'So many pots arrived that I lost the bench.',
        'They paid for a wider basin. The birds approve.',
      ],
    },
  },
  diana: {
    about:
      'A low shrine among trees, beside a small lake. Her hunters bring pork from October to March. She wants 8 grown trees close by.',
    who: 'The woman with the torch',
    truth: 'On 13 August women from Rome walked with torches to the sanctuary of Diana at the lake of Nemi.',
    says: {
      any: [
        'We tie a ribbon to the branch and say one name.',
        'The torch goes into the holder at the edge of the water.',
        'I walked out here with my mother. Now she waits at home.',
        'Look into the pool, and do not talk for a while.',
        'She left the first shirt of her son in the old chest.',
        'You hear the leaves before you see the roof.',
      ],
      works: [
        'I showed them which trees must stay. All of them.',
        'They build low. A tall man will have to bow.',
        'The axe is for beams. I watch where it goes.',
      ],
      site: [
        'The oaks were here before us. We only bring the posts.',
        'I light my torch in the open. The wind helps me choose.',
        'There is moss on the first beam already. I like that.',
      ],
      waits: [
        'The builders sit under my trees until something comes.',
        'A cart has trouble on a path made by deer.',
        'They threw stones in the pool. I counted the rings.',
      ],
      full: [
        'A boar hangs in the yard, and no cart came for it.',
        'The hunters stay by the fire until this meat is gone.',
        'All the hooks are taken. I sleep with my door shut.',
      ],
      nobody: [
        'No builders today. A fox walked over the floor.',
        'We women could lift that beam. Six of us, and a song.',
        'I wait with the tools. The leaves do the talking.',
      ],
      paused: [
        'You called them back to town. The birds did not notice.',
        'I tied a ribbon to the scaffold too.',
        'Let it rest. Trees do that every year.',
      ],
      cutOff: [
        'Tonight we came by the roots and the stars.',
        'There is no street here. The torches make one.',
        'The hunters find us. Their boar did as well.',
      ],
      spring: [
        'A woman came with a round belly and a honey cake.',
        'The ribbons are pale now. We hang new ones.',
        'Frogs in the lake. They sing over my prayer.',
      ],
      summer: [
        'In August we walk out with fire, and no dog hunts.',
        'It is cool here. I say that only to friends.',
        'We wash our hair before the feast. Look away.',
      ],
      autumn: [
        'The hunters asked for luck. I asked them to wipe their boots.',
        'Acorns on the roof all night. You get used to it.',
        'He laid his net on the altar, still wet.',
      ],
      winter: [
        'They came home at dusk with a boar on a pole.',
        'I broke the ice so that she can see herself.',
        'My torch hisses in the rain. I walk faster.',
      ],
      hungry: [
        'The hunters go out twice. They do not joke now.',
        'She asked for milk for her child. We all heard it.',
        'I found mushrooms and gave them away at the gate.',
      ],
      rich: [
        'A silver ribbon. It is too heavy for the branch.',
        'They would like marble here. The moss would not.',
        'Somebody paid for a hundred torches. We could see our feet.',
      ],
    },
  },
  vulcan: {
    about:
      'A walled yard under the open sky, with one fire. Kilns give more pots from the same clay. He wants no home within 8 tiles.',
    who: 'The potter who minds the fire',
    truth: 'On 23 August people in Rome threw small living fish into the fire for Vulcan.',
    says: {
      any: [
        'Warped pots go on this wall. That tall one is mine.',
        'Six buckets hang here, full. I look into each one.',
        'The tree burnt on one side. The other side has leaves.',
        'I give him my worst bowl and ask about the next.',
        'There is one fire, and it stays inside the wall.',
        'Stand where the soil is black. It is warmer there.',
      ],
      works: [
        'They build the wall first. I would have done the same.',
        'The mason asked me for a light. I said, wait.',
        'Rough stone, thick joints. It has to stand some heat.',
      ],
      site: [
        'I drew a circle and told the grass to keep out.',
        'The buckets came before the fire. That was my wish.',
        'There is only a black patch as yet. It is a start.',
      ],
      waits: [
        'A builder without a load looks like a cold kiln.',
        'I know this waiting. You must not open the door.',
        'Something is missing, and everybody looks at the road.',
      ],
      nobody: [
        'Potters are at their wheels. I cannot call them for this.',
        'The heap of stone has settled. Birds nest in it.',
        'I laid three stones today. Come and see them.',
      ],
      paused: [
        'You stopped it. Better than a fire half fed.',
        'I raked the ashes and shut the gate.',
        'The wall ends at my hip. A goat looked over it.',
      ],
      cutOff: [
        'Far from the homes is good. This is too far for wheels.',
        'We bring the wood on our backs across the field.',
        'No road, no cart, and one very proud goat.',
      ],
      spring: [
        'I limed the shrine. By summer you will not see it.',
        'Rain on the hot altar. It talks for a while.',
        'The half tree is in flower. Only the one half.',
      ],
      summer: [
        'In August we throw in small fish, so that he leaves our roofs.',
        'I fill the buckets twice a day. The sun drinks too.',
        'Nobody burns straw near this wall. The boys know why.',
      ],
      autumn: [
        'He brought a pot like a pear. We hung it at the front.',
        'The wind turns the smoke to the fields. I breathe again.',
        'The first cold night, and I have many friends.',
      ],
      winter: [
        'People come to warm their hands and call it prayer.',
        'The frost stops in a ring round the altar.',
        'I dry my shoes here. He has not complained.',
      ],
      hungry: [
        'Nobody throws fish into a fire this month.',
        'I baked one flat cake on the altar stone. Six of us ate.',
        'He looked at the coals and asked if they were chestnuts.',
      ],
      rich: [
        'They offered him gold bars. I need a new rake.',
        'So many pots this year that the ugly ones look good.',
        'Somebody wants a roof over the yard. Think about it.',
      ],
    },
  },
  hercules: {
    about:
      'A round temple beside the cattle market. Stores, granaries and quays need fewer hands. He wants a street with carts at a door.',
    who: 'The cook at the cauldron',
    truth: 'Merchants in Rome gave Hercules a tenth of what they gained, and a feast was made of it.',
    says: {
      any: [
        'One pot of beef, and everybody who carried something eats.',
        'The oxen walk right past his altar. They know the way.',
        'He gave a tenth of his calves. I counted the legs.',
        'There is no corner here where a man can stay out of work.',
        'Sit down. The table is long, and so is the story.',
        'The seller spits in his hand. Then it is a deal.',
      ],
      works: [
        'A round wall. The mason goes home dizzy.',
        'Eleven men push, and one says when.',
        'I cook for the builders. They lift better after lentils.',
      ],
      site: [
        'The cattle still sleep on his floor.',
        'I set the cauldron down first. Now they must build round it.',
        'The old track runs across it. We built beside the ruts.',
      ],
      waits: [
        'Strong men with empty hands eat twice as much.',
        'The cart is stuck behind a cow. I can see it.',
        'We could lift the load. First it has to be here.',
      ],
      nobody: [
        'Everybody has a bad back today. All at once.',
        'I banged the pot. Two dogs came.',
        'He did twelve labours alone, they say. We need eight people.',
      ],
      paused: [
        'You gave them a rest. The oxen took one too.',
        'I keep the embers low until you call us.',
        'A half circle of stone. The calves scratch their necks on it.',
      ],
      cutOff: [
        'The herd made its own road. The builders want a better one.',
        'I carry the soup to the street. There is no other way.',
        'A cart cannot follow a cow across that ditch.',
      ],
      spring: [
        'The first calves stand at the market on thin legs.',
        'We scrub the cauldron with sand. It takes two men.',
        'Mud up to the axle, and all of them want a hand.',
      ],
      summer: [
        'On 12 August we eat outside. Bring your own knife.',
        'The herd comes in before the heat. So do I.',
        'Flies, oxen, and a man who sings. That is my noon.',
      ],
      autumn: [
        'They sell before winter. I hear prices in my sleep.',
        'Porters bring me the turnips that fell off.',
        'He wrestled an ox for a bet. The ox has the bet.',
      ],
      winter: [
        'The lid dances on the pot, and they stand close to it.',
        'I put salt on the track. The cows lick it off.',
        'Fewer beasts, longer stories, the same soup.',
      ],
      hungry: [
        'I put in more water, and nobody says a word.',
        'The strong ones let the children go first.',
        'He gave a tenth of nothing. We wrote it down as a gift.',
      ],
      rich: [
        'Nine oxen at the feast. We used a door as a table.',
        'A merchant paid his tenth early. We checked the coins.',
        'They want to gild my cauldron. It would burn the beans.',
      ],
    },
  },
  portunus: {
    about:
      'A closed house for the god of harbours and doors. Each load over the quay pays the town some coins. He wants a quay within 6 tiles.',
    who: 'The keeper of the shut doors',
    truth: 'Portunus had his feast on 17 August. His temple beside the Tiber in Rome is still standing.',
    says: {
      any: [
        'The doors stay shut. You knock, you ask, and you go to your boat.',
        'That barge lies upside down on purpose. It is a gift.',
        'I sit on a mooring stone. Three of them, and one is mine.',
        'She put her hand on the bronze bar before he sailed.',
        'What is inside? A shelf, a lamp and a coil of rope.',
        'The bargemen tar their old boat every year for him.',
      ],
      works: [
        'They tied the scaffold with sailor knots. It will hold.',
        'The doors must be heavy. I tried them with my shoulder.',
        'A boatman gives orders to a mason. Neither of them listens.',
      ],
      site: [
        'Before the house came the barge. We propped it on trestles.',
        'I keep a door that is not there yet. It is light work.',
        'A rope marks the walls. I step over it like a threshold.',
      ],
      waits: [
        'Waiting for a load is what we do at a quay.',
        'The wind is good and the cart is late.',
        'I listen for wheels as I listen for oars.',
      ],
      nobody: [
        'All hands are down at the water. I hear them.',
        'I opened and shut the gate all day. For nobody.',
        'A house for the quay, and the quay has no time.',
      ],
      paused: [
        'You barred the work. I understand a good bar.',
        'The tar has gone hard in the pot. We can warm it.',
        'I coiled the ropes. They will be needed in the same order.',
      ],
      cutOff: [
        'By water you could nearly reach me. Not by street.',
        'A door without a road is only a wall with hinges.',
        'They shouted from the other side of the ditch. I waved.',
      ],
      spring: [
        'The first barge has touched the kerb. I oiled the bar.',
        'He leaves a pinch of salt at the step, and sails.',
        'High water, and a duck in the porch.',
      ],
      summer: [
        'In August we eat beside the water, and I lock up late.',
        'The tar runs in the heat. Do not lean on the barge.',
        'I sleep across the doorway. It is cool there.',
      ],
      autumn: [
        'The last boats ask when he shuts the river. I only do doors.',
        'Fog. I hang the lamp on the third stone.',
        'She waited here two evenings. On the third he came.',
      ],
      winter: [
        'We knock ice from the hinges and wish the river well.',
        'I repair the lock. It is a good month for small things.',
        'Three men sit under the old hull and talk of fish.',
      ],
      hungry: [
        'They ask me what every boat has on it. I ask too.',
        'I share my lamp oil and my dry fish. It is not much.',
        'A sack fell in the river, and six men jumped after it.',
      ],
      rich: [
        'The warehouse men want a second lock. For the same door.',
        'He tied a silver ring to the mooring stone. It was gone by noon.',
        'So many boats that they moor to each other.',
      ],
    },
  },
  mercury: {
    about:
      'A shrine over a row of shops, with notices painted on every side. Partners pay more and ask less. He wants a shop within 12 steps.',
    who: "The sign writer's pupil",
    truth:
      'On 15 May the merchants of Rome sprinkled themselves and their goods with water from a spring of Mercury.',
    says: {
      any: [
        'I paint the red letters. The black ones need a steadier hand.',
        'He sprinkles his onions at the basin. Then he doubles the price.',
        'Lost mule, answers to nothing. That one is still on the wall.',
        'Up the stairs to the god, and down the stairs to the cheese.',
        'I left room between two notices, and somebody sold it.',
        'Read the fourth wall. My master wrote it when he was angry.',
      ],
      works: [
        'I may not paint until the wall is dry. I touch it hourly.',
        'The mason bargains over each stone. He is learning.',
        'My ladder is on loan to them. I have asked twice.',
      ],
      site: [
        'My brushes are clean and there is no wall.',
        'Two men argue about a shop that is not built.',
        'I wrote "soon" on a board, with my own hand.',
      ],
      waits: [
        'The seller said today. He did not say which today.',
        'I drew the cart that we wait for. It looks quick.',
        'Everybody here can sell, and nobody can deliver.',
      ],
      nobody: [
        'I painted "Hands wanted". It is my best H.',
        'The hammer lies there with a price on it now.',
        'All of them know a man who will come tomorrow.',
      ],
      paused: [
        'You stopped it. The notices have grown over the scaffold.',
        'My master says that a half wall takes half a word.',
        'I practise on the planks. They will be a floor one day.',
      ],
      cutOff: [
        'We have a corner shop with no street, and so no corner.',
        'A customer shouted his price from the road.',
        'I write large, so that they can read it over there.',
      ],
      spring: [
        'In May they queue with branches of laurel, all dripping.',
        'I wash off the old year. Under it is another one.',
        'A pedlar came over the pass with one shoe and ten ideas.',
      ],
      summer: [
        'The paint dries before I finish the word.',
        'They let the awnings down at noon and whisper prices.',
        'Three boys drink from the basin. It is for goods.',
      ],
      autumn: [
        'Everybody writes that they buy wool. I use up my black.',
        'Rain has taken the end of a sentence. He wants it back.',
        'I drew a cloak with a hole. The tailor paid me.',
      ],
      winter: [
        'My red is frozen. I hold the pot under my arm.',
        'The merchants play for nuts in the porch.',
        'The notices are short now. Nobody stands still to read.',
      ],
      hungry: [
        'I had to paint a new price for bread. My hand shook.',
        'Somebody wrote below it, who can pay this?',
        'The cheese seller cuts his slices thinner, and looks away.',
      ],
      rich: [
        'He wants his name in gold leaf. I have yellow.',
        'They rent me the wall by the word now.',
        'Two shops sell the same lamp. Each has it cheaper.',
      ],
    },
  },
};
