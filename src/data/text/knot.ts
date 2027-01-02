// The guide follows the work the player has chosen at Comum.
export const KNOT_STEPS = {
  mint: {
    say: 'The picture is ready. Six hands need two months to strike the bronze.',
    task: 'Place the Mint beside a Street.',
    tool: 'mint',
  },
  restartMint: {
    say: 'The Mint has stopped. Vettia needs our bronze by April.',
    task: 'Open the Mint and choose Go on.',
  },
  restartHut: {
    say: 'The gold washers have stopped. The last month to wash is February.',
    task: 'Open Gold washers and choose Go on.',
  },
  sand: {
    say: 'Follow the Street past the Store. Turn towards the stream. Gold washers work from November to February. A late start brings less gold.',
    task: 'Place Gold washers by a slow stretch of the stream.',
    tool: 'goldWasher',
  },
  picture: {
    say: 'The changer pays for gold. Vettia also needs a bronze coin from our Mint. Open Ledger, then Goals and council.',
    task: 'Choose A coin of our own, then Strike our own.',
  },
  sale: {
    say: 'Open Wool under Goods and trade. Each full load paid for settles 1 bag. A cart takes at most 2 loads a month.',
    task: 'Choose Sell to Clavenna. Set Keep at home to 0.',
    good: 'wool',
  },
  grain: {
    say: 'Open Grain under Goods and trade. Keep 4 months of food for the count.',
    task: 'Choose Buy from Mediolanum. Set Buy when under to 5.',
    good: 'grain',
  },
  doors: {
    say: 'Open the doors in November to settle 2 bags. We need 2 loads of food for our guests. Bread stays here.',
    task: 'Check the Granary before November.',
  },
  private: {
    say: 'With the doors shut, even 120 coins from gold settle only 8 bags. Start a flock now for the rest.',
    task: 'Place a Sheepfold by the meadow beyond the Store.',
    tool: 'sheep',
  },
  second: {
    say: 'One full flock gives 6 loads a year. With the doors shut, even sending both scales leaves 8 bags for wool.',
    task: 'Place a second Sheepfold by the meadow now.',
    tool: 'sheep',
  },
  flock: {
    say: 'We need wool for the bags that the scales cannot settle. Shearing ends in May. Late flocks give little wool.',
    task: 'Place Sheepfolds by the meadow beyond the Store.',
    tool: 'sheep',
  },
  meadow: {
    say: 'Shearing comes in April and May. Each Sheepfold needs 4 hands and 16 tiles of meadow for a full year’s wool.',
    task: 'Check the Sheepfolds and the Street to the Store.',
  },
  short: {
    say: 'Shearing is over. There is not enough wool left to settle all 10 bags.',
    task: 'Next time, place two Sheepfolds in the first May.',
  },
  late: {
    say: 'Clavenna has too few trips left to take the wool we need to sell before the count.',
    task: 'Next time, choose Sell to Clavenna before shearing.',
  },
} as const;

// The gate at Comum in The weight of a knot.
export const KNOT_GATE = {
  about:
    'The cart from Clavenna takes wool from a Store. Each full load Vettia pays for settles one bag. The grain cart comes from Mediolanum.',
  who: 'The gatekeeper',
  says: {
    any: [
      'I counted ten bags out. I counted ten bags in.',
      'Sura can tell which pan is his with his eyes shut.',
      'The driver has a weight of his own. He sits on it.',
      'I keep a length of cord here for Vettia.',
      'Nobody asks me what a gate weighs.',
      'Sura brings the pans here to see them in the light.',
    ],
    spring: [
      'One fleece through the gate and I start to sneeze.',
      'Vettia likes the wool from the neck kept apart.',
      'The shearers have left a little wool on every post.',
    ],
    summer: [
      'The bronze gets hot on the sill. I turn it over.',
      'Sura rests the beam across his knees in the shade.',
      'I know the sound of that box on a dry road.',
    ],
    autumn: [
      'Sura keeps a dry leaf to try the pans.',
      'A nut fell into the box. It went all the way north.',
      'The driver stops here to put another sole on his shoe.',
    ],
    winter: [
      'The wool keeps the frost off the driver’s knees.',
      'Sura warms the weights under his cloak.',
      'Vettia ties a red thread round the white cord in snow.',
    ],
    hungry: [
      'I look down the road to Mediolanum for grain.',
      'The driver took a sack straight to the granary.',
      'I asked them to leave the gate open for the grain cart.',
    ],
    rich: [
      'Sura still keeps his weights in a wooden box.',
      'Vettia paid for a new hook. The old one holds my cloak.',
      'Even the smallest weight has a case of its own.',
    ],
  },
};
