// What people in the street say about the open temple of a god, and what somebody says whom nobody knows. The same rules as in
// voices.ts: at most 12 words, six or more lines, and true in every town where they can be heard.
import type { God } from '../gods';

export const GOD_VOICES = {
  jupiter: [
    'I paid on the first day. Somebody was looking.',
    'We swore about the wall. Now it is only a wall.',
    'My knees count the steps up to Jupiter.',
    'He promised me at the altar. I will wait right here.',
    'They poured water on the stone, and it rained. On Tuesday.',
    'I read the bronze tablets. My uncle is on none of them.',
  ],
  minerva: [
    'I undid the whole edge. Now it lies flat.',
    'My daughter learns the loom in the hall. She corrects me.',
    'I hung my first bad pot there. People are kind.',
    'The shoemaker and the potter share a bench now.',
    'She showed me one knot. I use it for everything.',
    'I sat under the olive tree until I knew what was wrong.',
  ],
  venus: [
    'I painted the door. Nobody asked me to.',
    'We met at the basin. My mother thinks at the baths.',
    'He combs his hair before he passes the garden.',
    'I took a cutting from the myrtle. The gardener nodded.',
    'Have you seen the street from here? I had not.',
    'I sweep further than my own door these days.',
  ],
  diana: [
    'They came home quiet, with one boar and wet boots.',
    'I tied a ribbon for my sister. Her time is near.',
    'We walked out with torches. Coming back we talked.',
    'My husband hunts now. He says the trees hunt him.',
    'There is a pool where I can hear myself think.',
    'Leave that oak alone. It has a ribbon.',
  ],
  vulcan: [
    'I opened the kiln and counted twice.',
    'My worst pot hangs on his wall. It has company.',
    'I smell his fire from here. It smells of work.',
    'We looked into the buckets. All full. I slept well.',
    'The potters go there before dawn, with clay on their feet.',
    'He gives good heat, says my brother, and no advice.',
  ],
  hercules: [
    'I used to carry the other end.',
    'There is beef at the round temple. Follow the porters.',
    'Two of us lifted what four could not. We told everybody.',
    'An ox stood in the door and would not hear about it.',
    'I gave him a tenth of my eggs. That was one egg.',
    'My back has been polite to me since they opened it.',
  ],
  portunus: [
    'He pays at the post and asks for the lamp.',
    'I touched the bronze bar. My son is on the river.',
    'The doors are shut. That is how you know it is his.',
    'We tarred the old barge again. It sails nowhere, very well.',
    'Somebody locked my store better than I had.',
    'The bargemen greet the house first, and then us.',
  ],
  mercury: [
    'He took the first price. I was not ready.',
    'I read the walls on my way home. It takes all evening.',
    'A drop from the basin on each cheese. It cannot hurt.',
    'My notice hangs beside a better one. I sold nothing.',
    'I went up to pray and came down with a lamp.',
    'He looked at my coins as if he knew their mothers.',
  ],
  /** Somebody comes to a new temple, or after an offering. */
  godStranger: [
    'I only wanted to see how you do that here.',
    'Which way is it? No, do not tell me.',
    'You hold that well. Somebody showed you.',
    'I was here before the street. It was a good field.',
    'I cannot stay. Thank whoever swept the steps.',
    'I am from everywhere on this road, a little.',
  ],
} as const;

/** The line of the annals for the year in which the doors opened. */
export const GOD_YEARS: Record<God, string> = {
  jupiter:
    'Jupiter has a house above the street. Since then people think for a moment before they promise something.',
  minerva: 'We built a hall for Minerva. The guild argued for a month about the height of the shelves.',
  venus: 'We gave Venus a garden with a wall. The wall was my idea. Nobody has mentioned it.',
  diana:
    'There is a shrine for Diana among the trees now. I went to letter the beam and was asked to whisper.',
  vulcan:
    'Vulcan has his yard. The potters say that the fire knows them. The rest of us know where the buckets are.',
  hercules:
    'We built a round temple for Hercules. My straight letters look strange on it. I tried bent ones.',
  portunus:
    'Portunus has two tall doors, and they are shut. I painted them. No bargeman has leaned on them yet.',
  mercury:
    'Mercury got a shrine over the shops, with four white walls. It was the best year of my working life.',
};
