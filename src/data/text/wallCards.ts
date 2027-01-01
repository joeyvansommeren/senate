// The cards of the wall, its gate and its towers. In peace a wall is a place where people sit.
import type { WallPart } from '../war/walls';
import type { CardText } from './cards';

export const WALL_CARDS: Record<WallPart, CardText> = {
  fence: {
    about:
      'A ditch, its earth thrown up to a bank, and stakes on top. Cheap and quick. It holds less than a wall, and a wall can take its place later.',
    who: 'A woodman',
    truth: 'Polybius says that a Roman soldier could carry three or four stakes, and his arms too.',
    says: {
      any: [
        'Dig here and throw it there. That is the whole art.',
        'The ditch does half of the work. Nobody thanks a ditch.',
        'I point the stakes at home. My wife sweeps up the rest.',
        'A goat was over it on the first day. We talk about the goat.',
        'Three stakes to a pace. My pace, not yours.',
        'Oak at the bottom. Whatever we have at the top.',
      ],
      spring: [
        'One of my stakes has leaves. I am rather proud.',
        'The bank slides a little after rain. I pat it.',
        'Frogs in the ditch already.',
      ],
      summer: [
        'The ditch is dry, and full of children.',
        'Hot work, and only the hole has shade.',
        'The ropes go slack. I tighten them in the evening.',
      ],
      autumn: [
        'The ditch fills with leaves. I leave them until spring.',
        'Blackberries grow up the bank. I did not plant them.',
        'Mud holds a stake better than I can.',
      ],
      winter: [
        'Frozen ground. The spade comes back at me.',
        'Somebody took two stakes for his fire. I know who.',
        'Snow makes it look like a real wall.',
      ],
      site: [
        'The ditch first. The bank is only the ditch, upside down.',
        'Leave the points for last. I like my hands.',
        'Stand on it. Now you know if it is high enough.',
      ],
      nobody: [
        'One spade and no back to go with it.',
        'The stakes lie ready. They are not getting sharper.',
        'Half a ditch is only a trap for sheep.',
      ],
      paused: [
        'Not today, with those men out there.',
        'I left the spade standing in the bank.',
        'We wait. The hole does not mind.',
      ],
      cutOff: [
        'They carry each stake over the field, one by one.',
        'No cart comes this far.',
        'I live out here now, with a pile of wood.',
      ],
    },
  },
  wall: {
    about:
      'Brick on a foot of stone. With water and high ground it closes the town. When the gates are shut, a band can stand on it.',
    who: 'A mason',
    truth: 'Vitruvius praises the wall of Arretium in his second book: old, and very well built of brick.',
    says: {
      any: [
        'My son scratched his name in brick nine. Do not look.',
        'Two rows long, one row across. Then it holds.',
        'From up here I can see who still has washing out.',
        'The warm side is this one. Ask the cats.',
        'I count bricks to fall asleep. I never reach the gate.',
        'Lean on it. Everybody wants to.',
      ],
      spring: [
        'Something green grows in the joint. I let it.',
        'After the frost I knock on every tenth brick.',
        'The swallows are back. They like my work.',
      ],
      summer: [
        'The brick stays warm until midnight. People sit here.',
        'Lime dries too fast today. I wet it twice.',
        'Shade on this side until noon.',
      ],
      autumn: [
        'You can see the smoke of four farms from here.',
        'Wet leaves on the walk. Hold the edge.',
        'I close the small cracks before the rain does.',
      ],
      winter: [
        'No mortar in frost. We carry stones and complain.',
        'Snow lies on top like a second row.',
        'My hands know this wall better than my eyes.',
      ],
      site: [
        'First the trench. Nobody ever praises the trench.',
        'The lime needs its days. So do I.',
        'Hand me the straight one. No, the other straight one.',
      ],
      nobody: [
        'The stones lie ready. Where are the hands?',
        'I cannot hold the line and the bucket.',
        'Half a trench fills with rain on its own.',
      ],
      paused: [
        'Heads down. Pass the water along.',
        'We eat up here today.',
        'The street is so quiet that I hear the fountain.',
      ],
      cutOff: [
        'You can put your arm through. That is too much.',
        'Mind the loose ones on top.',
        'I kept the good bricks. They go back in.',
      ],
    },
  },
  gate: {
    about:
      'The street goes through it. It stands open until you answer a raid with Shut the gates. Then no cart and nobody on foot goes in or out.',
    who: 'The gate man',
    says: {
      any: [
        'Good morning. Good morning. That is most of the day.',
        'The left wing drags. I lift it with my foot.',
        'Every cart touches this stone. Look how smooth it is.',
        'Somebody left a goat here on Tuesday.',
        'In the rain I have forty friends under this arch.',
        'I know the whole town by its shoes.',
      ],
      spring: [
        'The carts come in with mud up to the axle.',
        'Lambs through the gate all morning. I lost count.',
        'Somebody hung green branches on the left wing.',
      ],
      summer: [
        'It is cool under here. Nobody hurries through.',
        'Dust, then a cart, then more dust.',
        'I water the hinge. It sings otherwise.',
      ],
      autumn: [
        'Grapes in, jars out. All day.',
        'The rain comes sideways through the arch.',
        'Mushrooms? Show me. No, those are not mushrooms.',
      ],
      winter: [
        'I keep a pot of coals behind the right wing.',
        'Ice on the stone. Walk like a duck.',
        'Few people today. I know both of them.',
      ],
      site: [
        'The arch stands on wood until the lime is hard.',
        'Go round, please. The stone is still in the air.',
        'Tomorrow the first cart comes through. Bring flowers.',
      ],
      nobody: [
        'No masons today. I sit here and guard a hole.',
        'It is a gate to nothing so far.',
        'Two piers and a lot of sky.',
      ],
      paused: [
        'Shut is shut. Your aunt can wait.',
        'Put the second bar on. Yes, both.',
        'I told the baker’s boy a story. We have time.',
      ],
      cutOff: [
        'One wing is firewood. Watch the splinters.',
        'I still say good morning.',
        'The hinge held. Only the wood gave.',
      ],
    },
  },
  tower: {
    about:
      'Four men see far from its floor. When the gates are shut they shoot at whoever stands near the wall. In peace it is empty.',
    who: 'A guard',
    says: {
      any: [
        'Sixty steps. I carry my bread up in one go.',
        'You can see the river from here, and my own roof.',
        'There is a swallow above the third beam. She was first.',
        'Up here even the smith is quiet.',
        'I wave to my wife at noon. She says she waves back.',
        'The wind takes one hat a month.',
      ],
      spring: [
        'From here the fields look like a mended cloak.',
        'The storks counted us this morning.',
        'New thatch on three roofs. I can name them.',
      ],
      summer: [
        'Best wind in the town. Bring your own stool.',
        'I see the rain before you feel it.',
        'At noon even the shadow climbs up here.',
      ],
      autumn: [
        'Fog up to the second window. We float.',
        'Fires on the hill. Only leaves. I looked twice.',
        'The geese go south above my head, very loud.',
      ],
      winter: [
        'Two cloaks, and still the wind finds my ears.',
        'The river is white at the edges.',
        'Somebody left hot soup on step thirty. Good person.',
      ],
      site: [
        'The ladder goes in last and comes out first.',
        'We are above the roofs now. Do not throw things.',
        'Hold the rope. No, with both hands.',
      ],
      nobody: [
        'Half a tower is a very high wall.',
        'The crane waits, and so do I.',
        'Pigeons moved in before the guards did.',
      ],
      paused: [
        'Four of us and one bench.',
        'Hand up the arrows. Points down, please.',
        'I count them again. It passes the time.',
      ],
      cutOff: [
        'The roof is gone. The floor is warm.',
        'Do not climb it before the beams are out.',
        'The view is better now. I would rather have a roof.',
      ],
    },
  },
};
