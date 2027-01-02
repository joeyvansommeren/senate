// What people in the street say in a town that knows raids. {name} is the first name of somebody from this door who died. The same rules
// as in voices.ts: at most 12 words, six lines, and true in every town where they can be heard. Nobody here is proud of a fight.
export const WAR_VOICES = {
  /** At the door of a home that lost somebody in the last twelve months. */
  mourns: [
    '{name} is not here. You can sit where he sat.',
    'I still set a bowl too many.',
    'His sandals are by the door. Leave them there.',
    'The street is kind. I would like it to be louder.',
    'They cut his name well. The letters are very straight.',
    'Ask me about {name}. Nobody asks any more.',
  ],
  /** The first word of a raid is out. */
  raidTold: [
    'There are men on the hill. They only sit there.',
    'I counted four fires last night. Then it rained.',
    'My cousin knows one of them. He was a good roofer.',
    'We ate well this year. They can smell it.',
    'I moved the jars to the back of the house.',
    'My son wants to know what they eat up there.',
  ],
  /** A band is out, in the month of the day. */
  bandOut: [
    'He took my best cloak. He said it was his.',
    'Nobody opens the shop next door. He is with the others.',
    'I do his work and mine. Both badly.',
    'They stand in the field and learn to be cold.',
    'He asked if a shield floats. I did not sleep.',
    'I put figs in his bag. He hates figs.',
  ],
  /** For some months after a fight. */
  afterRaid: [
    'We swept the street twice. It was not dirty.',
    'One of theirs lay beside mine at the surgeon. They talked.',
    'He is back. He has not said much.',
    'I found a sandal by the road. I do not know whose.',
    'The potter opened again. We all went in to look.',
    'He sleeps with the lamp on. I let him.',
  ],
  /** The same three when they come by boat. */
  seaTold: [
    'There is a fire across the water at night.',
    'I saw two boats, or one boat twice.',
    'My uncle rowed with men like that. He never says where.',
    'The fishers talk less when they come in now.',
    'I moved the nets to the back of the house.',
    'My son wants to know if they can swim.',
  ],
  shipsOut: [
    'He says a ship is safer than a wall. He cannot swim.',
    'His hands are sore, and he shows them to everybody.',
    'I hung his blanket outside, so that he sees which door.',
    'They practise all day. In, and lean, and out. I hear it.',
    'Somebody has to feed his hens until he is back.',
    'The wind comes off the water. I listen anyway.',
  ],
  afterSea: [
    'An oar came ashore. It is not one of ours.',
    'He is back. He smells of wet rope and says little.',
    'One of theirs had the name of my father. I asked twice.',
    'They scrubbed the deck with sand, and then again.',
    'The ships are dry. I still hear the oars.',
    'He sleeps with the door open. He wants to hear the water.',
  ],
} as const;

/** The line of the annals for the year of a raid. */
export const RAID_YEARS = {
  raidWon:
    'Men came down the road with clubs. They went up again with fewer. I cut the names of ours and left room for theirs.',
  raidLost:
    'Men came down the road and took what they wanted. We have the names of ours on a stone, and less in the store.',
  raidTalk: 'Some men on the hill had no work. Now they have a door, a well and a quarrel about the well.',
  seaWon:
    'Boats came for what we have, and rowed away without it. I cut the names of ours and left room for theirs.',
  seaLost:
    'Boats came and took what they wanted. I counted what was left in the store. It did not take long.',
  seaTalk:
    'Some men with boats had nowhere to land. Now they have a bench, a door and a quarrel about the nets.',
  raidPaid: 'We paid some men to go away. It was a good price, said everybody who had not paid it.',
};
