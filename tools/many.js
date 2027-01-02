// A state of the page with 45 tools and 18 goods, to see if the panels hold. The names are examples, not a plan.
// Use: bun tools/shot.ts <out.png> tools/many.js --size=900x640. Also a check in tools/check-page.ts uses it.
// It takes the town that is open, or begins the story. In free play the store shows an order for each good.
// It runs inside a function in the page. "game" is the object at the end of src/ui/main.ts.
const { BUILDINGS, BUILDING_NAMES, GOODS, GOOD_DEFS, GOOD_NAMES, GOOD_ICONS, ROOM, GROUPS } = game.lists;
const press = (name) => document.querySelector(`[data-do="${name}"]`).click();
if (document.querySelector('#screen-title')) {
  press('new-game');
  while (document.querySelector('#screen-cards')) press('next-card');
}
game.setSpeed(0);

const more = {
  works: ['Market gate', 'Arena', 'Milestone'],
  homes: ['Great house', 'Garden', 'Statue'],
  water: ['Water tower', 'Aqueduct', 'Physician'],
  food: ['Garden farm', 'Olive grove', 'Vineyard'],
  work: ["Master's kiln", 'Brickyard', 'Olive press', 'Quarry'],
  trade: ['Trade yard', 'Harbour'],
  money: ['Courthouse', 'Tax office', 'School', 'Bank'],
};
for (const [name, names] of Object.entries(more))
  for (const building of names) {
    const kind = building.toLowerCase().replace(/\W/g, '');
    BUILDINGS[kind] = { size: 2, cost: 1250, jobs: 4 };
    BUILDING_NAMES[kind] = building;
    GROUPS.find((group) => group.name === name).tools.push(kind);
  }
const all = GROUPS.flatMap(({ tools }) => tools);
game.ask.tools = () => ['street', 'round', ...all, 'remove'];

const goods = 'Olives Oil Grapes Wine Bricks Marble Iron Tools'.split(' ');
const { town } = game;
const known = [...GOODS];
for (const name of goods) {
  const good = name.toLowerCase();
  GOODS.push(good);
  GOOD_DEFS[good] = { keepers: ['store'], share: 4 };
  GOOD_NAMES[good] = name;
  GOOD_ICONS[good] = 'goods';
  town.state.flows[good] = { made: new Array(12).fill(25), used: new Array(12).fill(20) };
}
// The story knows five goods. Now it knows them all.
for (const good of GOODS) if (!town.rules.goods.includes(good)) town.rules.goods.push(good);
const row = (x, y, count) => Array.from({ length: count }, (_, i) => y * town.map.size + x + i);
town.state.money = 123456;
town.pave(row(3, 24, 30));
const store = town.place('store', 9, 21);
Object.assign(store, { site: 0, staffed: true });
ROOM.store = Object.fromEntries(GOODS.map((good) => [good, 160]));
for (const good of known) store.stock[good] = 95;
// The picture has no heaps for goods that do not exist, so only the panels hear about them.
const { stockOf } = game.ask;
game.ask.stockOf = (t, good) => (known.includes(good) ? stockOf(t, good) : 95);
for (const x of [5, 8, 11, 14, 17, 20])
  Object.assign(town.place('plot', x, 25), { live: true, floors: 3, q: 2, at: {} });
game.refresh();
