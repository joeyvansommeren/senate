// The bargain in The weight of a knot. The letter pays the pledge out of the chest.
export const KNOT = {
  id: 'the-weight-of-a-knot',
  bags: 10,
  receipts: { 'doors/open': 2, 'road/send': 2, 'pledge/full': 8, 'pledge/half': 4 },
  sample: (picture?: string) => (picture ? `your new coin with ${picture}` : 'the coin I bit'),
  mintCard:
    'Six hands strike bronze here for two months. The Mint earns nothing. Vettia takes coins from the sale of gold as a pledge.',
  atMint: 'Sura wants a coin straight from the die. Even the rim wears thin in a purse.',
  handbook: [
    'Open Ledger, then Goals and council, then A coin of our own. Choose Strike our own. Pick a picture and place the Mint for 240 coins. Six hands need two months.',
    'Gold washers work from November to February. Brown water halves the catch below. In April, if you struck bronze, put aside 60 coins from gold for 4 bags or 120 for 8. You need the coins in the chest.',
    'Each full load of wool paid for by Clavenna settles 1 bag. Place two Sheepfolds by the meadow in May. Open Wool under Goods and trade. Choose Sell to Clavenna and set Keep at home to 0.',
    'Open the doors in November for 2 more bags. It takes 2 loads of food. If you cannot back 4 bags in April, you can send both scales north for 80 coins. That settles 2 bags.',
    'Settle all 10 bags. Keep 200 people in town and 4 months of food. After two months without a missed meal you can ask for an early count.',
  ],
  needBronze: 'The Mint has yet to strike our bronze.',
  needGold: (coins: number) => `The winter gold brought less than ${coins} coins.`,
};
