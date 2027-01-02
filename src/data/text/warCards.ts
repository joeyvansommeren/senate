// The cards of the four buildings that make a band. A shop speaks of its work and never of a fight. "waits" is a shop that has nothing on
// its bench, or whose loads are on the way: its lines are true for both.
import type { Kind } from '../../sim/types';
import type { CardText } from './cards';

export const WAR_CARDS: Partial<Record<Kind, CardText>> = {
  shieldshop: {
    about:
      'Thin boards glued crosswise, with felt over them. It makes sixteen shields at a time, and only when a band waits for them.',
    who: 'The shield maker',
    truth: 'Livy says that Arretium promised Scipio 3,000 shields in 205 BCE, and as many helmets.',
    says: {
      any: [
        'I glue three boards. My wife says it is a table.',
        'Felt goes over the front. Rain is worse than spears.',
        'The rim comes last. Everybody wants to do the rim.',
        'This plank wanted to be a door. I can tell.',
        'I paint the sign twice. The first one is for the wood.',
        'Hold it by the middle. No, the middle.',
      ],
      works: [
        'Mind the pot. That glue remembers everything it touches.',
        'The steam is for the boards. My hair does it by itself.',
        'Eight are dry, eight are not. Lean on nothing.',
      ],
      waits: [
        'My bench is clean. I do not like it clean.',
        'I sharpen the plane and look down the street.',
        'The glue has a skin on it. So have I.',
      ],
      nobody: [
        'The clamps hold each other. Nobody else is here.',
        'I shut the glue pot. It will be a stone tomorrow.',
        'There is work on the bench and dust on the work.',
      ],
      paused: [
        'You told us to stop. The boards stay under a cloth.',
        'I took the good brush home.',
        'The wood will not mind. Wood is patient.',
      ],
      cutOff: [
        'No cart finds us. I carried one plank across the grass.',
        'A street would help. So would a longer arm.',
        'They can hear me hammer. They cannot reach me.',
      ],
      site: [
        'My bench goes there, where the light comes in.',
        'I brought my own clamps. They sleep at my house.',
        'Leave the door wide. A shield is wider than you think.',
      ],
      spring: [
        'Glue behaves in spring. It is the only month I trust it.',
        'The felt was somebody’s blanket. Now it stops a stone.',
        'I work with the shutters open again.',
      ],
      summer: [
        'The boards crack if the sun sees them.',
        'I start before light and stop when the glue runs.',
        'Drink first. Then lift that end.',
      ],
      autumn: [
        'Leaves blow into the glue. One is in a shield now.',
        'Everybody is at the grapes. I hum.',
        'Damp air. The felt takes two days.',
      ],
      winter: [
        'I keep the pot on the fire and my feet beside it.',
        'Two men came in only to stand near the steam.',
        'In winter a coat of paint dries in its own time.',
      ],
      burns: [
        'Felt burns with a smell. Pull the boards out.',
        'The glue is on fire. Water, not cloaks.',
        'Leave the shields. Take the boy.',
      ],
      hungry: [
        'Glue is made of hide. Do not ask me how I know the taste.',
        'I work slowly today. We all do.',
        'My boy asked if felt is food. I said no.',
      ],
      rich: [
        'Somebody wanted gold on the rim. I said yellow.',
        'They pay on the day now. I had to find a box.',
        'New brushes. I keep using the old one.',
      ],
    },
  },
  warsmithy: {
    about:
      'Two men and one fire. It beats blades out of iron that a partner brings, sixteen at a time, when a band of spears waits.',
    who: 'The smith',
    truth: 'Livy says that Populonia gave iron to the fleet of Scipio in 205 BCE.',
    says: {
      any: [
        'Listen to it, then hit it.',
        'My brother swings. I only point, with a small hammer.',
        'It is grey, then red, then yellow. White is too late.',
        'I have made more hinges than blades. I like hinges.',
        'The water hisses once. Twice means I was wrong.',
        'My apron has more holes than my roof.',
      ],
      works: [
        'Stand there. No, further. Sparks have no manners.',
        'Six blows, turn, six blows. Talk to me at the turn.',
        'The bellows boy is asleep with his eyes open.',
      ],
      waits: [
        'The fire is low. I keep it alive like a guest.',
        'No bar on the anvil. It rings when a cart goes by.',
        'I mended the tongs with the tongs.',
      ],
      nobody: [
        'Nobody at the bellows. A fire like that goes out in an hour.',
        'I cannot hold and hit. I tried.',
        'They called my brother away. The big hammer sulks.',
      ],
      paused: [
        'You had us put the fire out. It takes a day to forgive that.',
        'The coal is covered. So is the anvil.',
        'I hear birds here now. I did not know.',
      ],
      cutOff: [
        'Iron is heavy. Nobody brings it over a field.',
        'There is no street to my door, only my own path.',
        'The cart stopped at the bank and the driver shrugged.',
      ],
      site: [
        'The chimney first. Then you may talk about walls.',
        'I set the anvil down once. It stays there.',
        'Build it away from my wife’s washing.',
      ],
      spring: [
        'I open both doors and let the winter out.',
        'Everybody finds a broken hoe in spring.',
        'Rain on a hot roof. It sounds like applause for nobody.',
      ],
      summer: [
        'You came in from the sun to stand here. Why.',
        'We start at night. The fire is easier to see.',
        'I drink a jar before noon, of water.',
      ],
      autumn: [
        'The first cold morning brings visitors.',
        'They want knives for the grapes. I say next year.',
        'Leaves come in at the door and leave as smoke.',
      ],
      winter: [
        'My house is the warmest. It is also the loudest.',
        'Snow lies on every roof but this one.',
        'The children stand in the door and hold out their hands.',
      ],
      burns: [
        'It got out of the hearth. It never asked before.',
        'I know fire. This one does not know me.',
        'Pass the bucket. The large one, by the anvil.',
      ],
      hungry: [
        'I need two arms and a breakfast.',
        'We light the fire later now, when there is bread.',
        'My brother swung and sat down. He says it is the heat.',
      ],
      rich: [
        'They asked for a blade with a pattern. I made a crooked one.',
        'New bellows. They sound like my aunt.',
        'I could buy a second anvil. Where would I stand?',
      ],
    },
  },
  armoury: {
    about:
      'Shields and blades hang here between two raids. When a band is called its men stand in a row before this door.',
    who: 'The quartermaster',
    says: {
      any: [
        'Your name. I will write it.',
        'I know each shield by its dent.',
        'He brought it back dry and oiled. Somebody raised him well.',
        'I count in the morning and again at night. Same number.',
        'Moths like felt. I like moths less.',
        'You want to hold one. Everybody does. Then they give it back.',
      ],
      works: [
        'The oil is for the blades. Not for your sandals.',
        'Left row shields, right row what is left.',
        'I turn them round once a month, so they do not bend.',
      ],
      waits: [
        'Empty hooks. I dust them.',
        'I have a list with nothing on it.',
        'The rack is ready. I tried it with my cloak.',
      ],
      nobody: [
        'I took the key home. It was the only one of us here.',
        'Who counts, if nobody is here to count.',
        'The door sticks when nobody opens it.',
      ],
      paused: [
        'You closed the door. The spiders went in before you did.',
        'I hung the key on a nail. Do not say which nail.',
        'Quiet in there. As it should be.',
      ],
      cutOff: [
        'A row of men wants a street to stand in.',
        'I would have to throw them over the hedge.',
        'Nobody passes here. I talk to the hooks.',
      ],
      site: [
        'High windows. Children climb.',
        'I asked for eleven hooks more. They laughed.',
        'It needs a dry floor before it needs a door.',
      ],
      spring: [
        'I carry them all out into the sun, once.',
        'A wren went in behind the third shield. She stays.',
        'The paint smells again when it gets warm.',
      ],
      summer: [
        'It is cool in here. You may stand by the door.',
        'Everybody is in the fields. I guard the shade.',
        'The boards creak at noon. It is only the heat.',
      ],
      autumn: [
        'Damp. I put ash on the floor.',
        'I check the straps now, before my hands get cold.',
        'Two straps cracked. I know a man with a needle.',
      ],
      winter: [
        'They drill in winter. I hear my shields from here.',
        'I breathe on the lock before it turns.',
        'Wet wool on every hook. It smells of sheep and rain.',
      ],
      burns: [
        'Carry out what you can lift. Not twice.',
        'The straps are gone. The rest is only wood.',
        'I have the list. Somebody count the people.',
      ],
      hungry: [
        'They come in to ask if I keep grain here. I do not.',
        'I gave the boy my bread and told him to count hooks.',
        'Thin men hold a shield lower.',
      ],
      rich: [
        'They want to paint the door. It is a door.',
        'More visitors than shields these days.',
        'I got a chair. I do not trust it yet.',
      ],
    },
  },
  drillfield: {
    about:
      'Sand, some posts and a low wall. Two bands of spears drill here at once. In winter it takes nobody from his work.',
    who: 'The drill master',
    truth:
      'Vegetius tells that recruits struck at a post as tall as a man, with a shield of wicker twice as heavy as a real one.',
    says: {
      any: [
        'The post never hits back. Learn from the post.',
        'Closer. You should smell the onions of your neighbour.',
        'Left foot. Your other left foot.',
        'If you can hold the line you may go home early. Nobody has.',
        'My knee says rain. The sand will tell us.',
        'Do not look at your feet. They are still there.',
      ],
      works: [
        'A baker, a potter and a fisher. They almost turned together.',
        'Slowly. We are not in a hurry, and neither is the wall.',
        'Good. Now do it as if you meant to stay.',
      ],
      waits: [
        'Children have the wall. I am a horse, they tell me.',
        'I rake the sand. It looks like a very dull garden.',
        'The posts and I are getting old together.',
      ],
      nobody: [
        'Sand, posts, and nobody to shout at.',
        'A dog drills here now. He is quite good.',
        'I left my stick in the middle, so that they know.',
      ],
      paused: [
        'You gave us a rest. The grass took it as an invitation.',
        'I sit on the wall. It is lower than it looks.',
        'No drill, you said. My voice is grateful.',
      ],
      cutOff: [
        'They come over the field and arrive tired. That is no drill.',
        'A street, please. They blame the mud for everything.',
        'I can see the town from the wall. The town cannot see me.',
      ],
      site: [
        'Six posts. I want them upright, not almost.',
        'We carry sand. Call it the first drill.',
        'The wall is low for a reason. Wait until winter.',
      ],
      spring: [
        'Grass comes up between the footprints.',
        'They all have fields to go to now. I have posts.',
        'A lark nests by the wall. We drill at the other end.',
      ],
      summer: [
        'Too hot to stand in wool. Go home.',
        'The sand burns through a thin sole.',
        'Everybody cuts wheat. I lend a hand, badly.',
      ],
      autumn: [
        'They come back with brown arms and no wind.',
        'Leaves on the sand. I leave them. They hide the holes.',
        'After the grapes, I told them. After the grapes.',
      ],
      winter: [
        'You will be warm in a moment. Run to the wall.',
        'Their breath goes up in one cloud. That is a line.',
        'Ice in the footprints. Lift your feet.',
      ],
      hungry: [
        'I send them home at noon. A hungry man learns nothing.',
        'Today we only stand. Standing is hard enough.',
        'Somebody fell. It was not the shield.',
      ],
      rich: [
        'They bring cushions for the wall. I said nothing, loudly.',
        'New sandals everywhere. They slip in them.',
        'People come to watch. I make the watchers run.',
      ],
    },
  },
  surgeon: {
    about:
      'Clean linen, sharp tools and a bed by the window. When he is there on the day of a fight, half as many die.',
    who: 'The surgeon',
    truth:
      'Celsus wants a surgeon who is young, with a hand that never shakes, and as good with the left as with the right.',
    says: {
      any: [
        'Sit down. No, on the other one.',
        'I put wine on the wound. I do not know why it helps.',
        'Broken arms come from roofs. Most of all in dry weather.',
        'Tell me about your mother. I will be done when you finish.',
        'The bandage stays on. Do not show it to people.',
        'My hand is steady. My supper is another matter.',
      ],
      works: [
        'He asked me whose side I am on. The left side, I said.',
        'Two beds, three men. The third says he is fine.',
        'Quietly, please. That one sleeps at last.',
      ],
      waits: [
        'Nobody is ill. I sort the needles by size again.',
        'I roll linen. I have rolled a great deal of linen.',
        'A quiet month. I would like some more of them.',
      ],
      nobody: [
        'The beds are made and nobody lies in them, or near them.',
        'I need two pairs of hands. One of them may be clumsy.',
        'The boy who holds the lamp went to work somewhere else.',
      ],
      paused: [
        'You sent me home. I took the small knives with me.',
        'The door is shut. People knock and show me a thumb.',
        'I am resting. My patients did it first.',
      ],
      cutOff: [
        'They carry him over the grass, and he feels each stone.',
        'A street would be kinder than anything in my bag.',
        'I hear them call. I cannot see where they are.',
      ],
      site: [
        'The window goes to the south. I must see what I do.',
        'A door wide enough for a board with a man on it.',
        'Leave the wall plain. They will look at it for weeks.',
      ],
      spring: [
        'Everybody climbs on a roof in spring. I wait below.',
        'I hang the linen out. It dries while I look at it.',
        'Bees. I take out nine stings before noon.',
      ],
      summer: [
        'Wounds do not like the heat. Come in the morning.',
        'I keep the water jar in the shade, and the patient too.',
        'A scythe and a bare foot. It is that month.',
      ],
      autumn: [
        'Ladders, olives and old men. I know what comes.',
        'The light goes early. I start with the difficult one.',
        'He fell in the wine. He says he was pushed.',
      ],
      winter: [
        'Old breaks speak up when it freezes. I only listen.',
        'I warm the tools first. People think it is kindness.',
        'Ice on the steps. I will not sleep much today.',
      ],
      burns: [
        'Take them out by the window. The bed goes too.',
        'Leave the knives. Bring the linen.',
        'I count four men. There should be five. Ah, five.',
      ],
      hungry: [
        'I cannot sew up an empty stomach.',
        'They heal slowly now. Bread is half of my work.',
        'I told him to eat well. We both laughed a little.',
      ],
      rich: [
        'A man came about his chin. There is nothing wrong with it.',
        'They pay me in silver and complain of the wine.',
        'I have a new lamp. Now I see all that I missed.',
      ],
    },
  },
  horseyard: {
    about:
      'A fence, a trough and some patience. Eight young horses learn here in six months what a crowd is, when a band of riders waits for them.',
    who: 'The horse breaker',
    truth: 'Varro names two known breeds of Italy, the horses of Apulia and of the fields of Rosea.',
    says: {
      any: [
        'Do not run. She thinks you know something.',
        'He bit two people. I liked neither of them.',
        'Talk to them all day. It does not matter what about.',
        'That one is afraid of buckets. Only of the brown ones.',
        'I fell off again. The ground has not become softer.',
        'She decides when we are done. I say it aloud.',
      ],
      works: [
        'Today they saw a cloak that moved. We need another day.',
        'Eight horses in one line. For a moment. Did you see it.',
        'I bang two pots together. My wife knows the reason.',
      ],
      waits: [
        'The yard is empty. I still close the gate.',
        'I mend straps. It is quieter than I want it.',
        'A sparrow lives in the trough now.',
      ],
      nobody: [
        'Eight horses and only me. They have noticed.',
        'Somebody has to fetch water. They drink like a mill.',
        'I cannot hold the rope and open the gate.',
      ],
      paused: [
        'You told us to stop. They stand and look at the fence.',
        'Nothing to do, so they do nothing. They are better at it.',
        'I sweep. Then they walk through it.',
      ],
      cutOff: [
        'They would jump the bank. The cart will not.',
        'No street comes here. I ride out, and I walk back.',
        'I shout for hay. Only the horses answer.',
      ],
      site: [
        'High posts, round corners. A corner frightens them.',
        'The gate opens to the inside. I learned that once.',
        'I already have a name for the first one.',
      ],
      spring: [
        'They smell the grass and forget all that I said.',
        'Their winter coat comes out in handfuls. Birds take it.',
        'Mud up to the knee, theirs and mine.',
      ],
      summer: [
        'We work before the sun and stand in the shade after it.',
        'Flies. They swing their tails and I swing my hat.',
        'She lies down in the trough. I let her.',
      ],
      autumn: [
        'Every leaf that falls is a wolf. We begin again.',
        'The mornings are cold and they want to run. So we run.',
        'They get fat now. It is only the coat, I say.',
      ],
      winter: [
        'Their breath fills the yard. I stand in the middle of it.',
        'I break the ice for them before I wash.',
        'I sleep above them. It is the warmest room in town.',
      ],
      burns: [
        'Open the gate and let them go. They come back.',
        'Cover her eyes, then lead her. Do not pull.',
        'Leave the straps. Take the grey one.',
      ],
      hungry: [
        'I give them grass and look away from the granary.',
        'The boy eats from their bucket. I saw nothing.',
        'They get thin, and so do my hands on the rope.',
      ],
      rich: [
        'A lady wants a white one. She has no field.',
        'They ask how fast. Nobody asks how kind.',
        'I got a new saddle cloth. He ate it.',
      ],
    },
  },
  signaltower: {
    about:
      'A floor on four legs, and two people who look along the road. You hear three months sooner how many come, and choose where to meet them.',
    who: 'The one who watches',
    truth: 'Polybius describes how torches can spell out a message, letter by letter.',
    says: {
      any: [
        'That is dust. No, that is a cloud. No, dust.',
        'I know everybody’s washing by now.',
        'He watches the road and I watch him. It works.',
        'Up here you hear the market but not the prices.',
        'One smoke means look. Two means run and tell.',
        'The bucket brings up bread and takes down my complaints.',
      ],
      works: [
        'Nothing on the road. I say it aloud each hour.',
        'A cart, a dog, a man who argues with the dog.',
        'Put green twigs on it. We want smoke, not heat.',
      ],
      waits: [
        'Quiet. The wind does most of the talking.',
        'I count the poplars. Eleven again.',
        'My brother waves from the field. I wave back.',
      ],
      nobody: [
        'The floor is empty. A stork has asked about it.',
        'One pair of eyes sleeps. We need two.',
        'They called us down for the harvest.',
      ],
      paused: [
        'You told us to come down. My legs are glad.',
        'I look at the road from my own door now.',
        'The wood is up there still. It will be dry.',
      ],
      cutOff: [
        'I climb over two ditches to get to my ladder.',
        'If I see something, whom do I tell. No street.',
        'I can see the town. I shout, and they wave.',
      ],
      site: [
        'Four legs, and none of them equal. Give me a wedge.',
        'Higher. I want to see over that oak.',
        'The ladder first, or we stay up there.',
      ],
      spring: [
        'The hills turn green from the bottom up. I see it go.',
        'Shepherds move. I had them down as something else.',
        'The swallows pass below me.',
      ],
      summer: [
        'The air shakes over the road. Everything looks like men.',
        'I wet my hat and put it back on.',
        'We change places at noon. The boards are hot.',
      ],
      autumn: [
        'Mist. I watched a grey nothing all morning.',
        'They burn the stubble. Not a good week for smoke.',
        'The leaves are down, and I see much further.',
      ],
      winter: [
        'Two cloaks and one brazier. We take turns with the brazier.',
        'Snow, and every track is a sentence.',
        'The ladder is all ice. We stay up for lunch.',
      ],
      burns: [
        'This is not the smoke that we practised.',
        'The ladder is gone. Hold the corner of that cloak.',
        'Leave the wood up there. It wanted this all along.',
      ],
      hungry: [
        'The bucket comes up empty. I looked twice.',
        'I see farms with bread from here. It does not help.',
        'He is too light now. The wind moves him.',
      ],
      rich: [
        'Somebody asked to see his own roof from here.',
        'They want to dine up here. I said four can stand.',
        'A cushion came up in the bucket. From whom.',
      ],
    },
  },
  engineyard: {
    about:
      'Ten people and one machine. It throws a bolt through a door at the other end of the field. They build one only when a crew waits for it.',
    who: 'The engine builder',
    truth: 'Vitruvius looked after the war engines of Augustus before he wrote about building.',
    says: {
      any: [
        'Everything here is a sum. Then it is a noise.',
        'Pluck it. Both sides must sing the same note.',
        'That is ox sinew. It sulks in the rain.',
        'I built a door once. It was very well balanced.',
        'The bolt costs more than my shoes. Look where it lands.',
        'Nobody stands there. Nobody ever stands there.',
      ],
      works: [
        'Turn. Stop. Half a turn back. Now nobody breathe.',
        'Three sizes of nail, and he brings me the fourth.',
        'The frame is dry and the rope is not. We wait for the rope.',
      ],
      waits: [
        'Nothing ordered. I made a small one for my son. It is a mistake.',
        'I oil the winch. It goes round and round for nobody.',
        'The drawings are done. The drawings were always the best part.',
      ],
      nobody: [
        'It takes ten. I am one, and I am the one who talks.',
        'The wood lies there and bends the way it likes.',
        'They took my people. The saw hangs still.',
      ],
      paused: [
        'You told us to stop. I left the strings loose.',
        'I covered it. It looks like a very large chicken.',
        'A quiet yard. My ears have started to hear again.',
      ],
      cutOff: [
        'Two loads of iron and no road. You carry it.',
        'If nothing comes in, nothing goes out. That is also a sum.',
        'I can throw a bolt to the street. No cart comes back.',
      ],
      site: [
        'Level ground. Not nearly level. Level.',
        'The long wall stays open. They do not fit through doors.',
        'Leave room behind it. Most of the danger is behind it.',
      ],
      spring: [
        'The sinew is soft today. I tighten it and it forgets.',
        'We try them over the meadow. The sheep have moved.',
        'Rain again. I put my cloak on the machine.',
      ],
      summer: [
        'Dry wood, dry rope. This is when they throw furthest.',
        'Everything creaks at noon, and so do I.',
        'We measure in the evening. The sun makes liars of us.',
      ],
      autumn: [
        'Fog. I know where it went up.',
        'I sweep the leaves off the slide. One leaf costs a hand.',
        'The days get short and the sums do not.',
      ],
      winter: [
        'It stays under the roof. Frost breaks the rope.',
        'I warm the grease in my hands.',
        'We mend in winter. In summer we find out.',
      ],
      burns: [
        'The ropes first. Without them it is only furniture.',
        'Cut it loose and push. All of you, push.',
        'Leave the drawings. I know them.',
      ],
      hungry: [
        'A hungry man measures short.',
        'Somebody looked at the sinew and asked how one cooks it.',
        'We turn the winch with fewer breaks for talk.',
      ],
      rich: [
        'They asked if I can make one that throws flowers.',
        'A man wants a clock. It is the same work, and quieter.',
        'New iron from Pisae. It rings like a better year.',
      ],
    },
  },
  shipshed: {
    about:
      'Three bays under one roof, open to the water. A ship that dries here stays sound for twelve years. Rowers work here while she is on guard.',
    who: 'Somebody who rows',
    truth: 'Suetonius says that Augustus kept one fleet at Misenum and one at Ravenna, to guard both seas.',
    says: {
      any: [
        'She is lighter than she looks. I am the other way round.',
        'Weed grows on her like a beard. We shave her.',
        'I sit behind Titus. I know his back better than his face.',
        'The one with the pipe keeps the time. He never rows.',
        'A dry ship is a fast ship. A dry rower is a rare one.',
        'Leather goes round the oar, or the sea comes in by the hole.',
      ],
      works: [
        'In, and lean, and out. Somebody is always late. Not me.',
        'We rowed to the point and back. Nobody was there. Good.',
        'They pay me for the summer. My shoulders keep it until winter.',
      ],
      waits: [
        'It is a very large roof for some sparrows.',
        'I swept the bays. Then the wind brought all of it back.',
        'I rub the beams with fat, so that a keel would slide.',
      ],
      nobody: [
        'The oars hang on their pegs, all in a row.',
        'One man at twelve oars goes round in a circle.',
        'They went to the harvest. I still know the beat.',
      ],
      paused: [
        'We were told to stop. She lies dry, and so do we.',
        'I hung my cushion on a nail. It has a hole in it.',
        'The water comes up to look, and goes away again.',
      ],
      cutOff: [
        'You can leave by water. To come to work you swim.',
        'No street ends here. I walk in through the reeds.',
        'We could row to the baker. We cannot walk there.',
      ],
      site: [
        'It slopes down to the water. That is on purpose.',
        'Count the pillars. He set one too many and looks the other way.',
        'The roof first, then the ship. I have seen it done wrong.',
      ],
      spring: [
        'In April my hands are soft and everybody laughs.',
        'We push her down. The water is colder than last year.',
        'New leather, new fat, old bench.',
      ],
      summer: [
        'The bench burns. I sit on my tunic.',
        'We row before the sun is up. The fish jump beside us.',
        'I drink, I row, it comes out again at the neck.',
      ],
      autumn: [
        'The wind has turned. One more month on the water.',
        'My shoulders say October before the calendar does.',
        'Leaves on the water, and we go through them.',
      ],
      winter: [
        'She sleeps, and we scrape her. It sounds like a barber.',
        'I am a potter again until April. Ask me about jars.',
        'Ice in the ropes. We hang them by the fire.',
      ],
      burns: [
        'Push her out. She floats, and the roof does not.',
        'So much water before the door, and two buckets.',
        'The fat on the beams burns first. I put it there.',
      ],
      hungry: [
        'Nobody rows far on thin soup.',
        'We look at the nets as we go past them.',
        'The one with the pipe has no breath today.',
      ],
      rich: [
        'Somebody asked if she also goes out for pleasure.',
        'A lady sent cushions. We all sit higher now.',
        'They want to paint her. I said, paint the top.',
      ],
    },
  },
};
