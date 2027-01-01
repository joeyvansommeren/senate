import { BUILDINGS } from '../buildings';
import { MAX_FLOORS } from '../homes';
import { REFUND } from '../rules';
import { building, type Page, person } from './page';

// Coordinates are the centres of street tiles. The painter uses the same slant and feet as the map.
export type Point = [x: number, y: number];
export interface Scene {
  ground: [x: number, y: number, width: number, height: number, patch: number][];
  pieces: [name: string, x: number, y: number][];
  marks: { points: Point[]; dashed?: boolean }[];
  ditch?: Point[];
}
export const captions: Record<string, string> = {
  remove: `For this well, Undo returns ${BUILDINGS.well.cost} coins. Remove returns ${Math.floor(BUILDINGS.well.cost * REFUND)}. The street stays.`,
  quarry: 'Keep the yard and its street off the rock. The ox cart crosses open ground along the dotted line.',
  streets: 'Keep the street against the side of the house. A corner alone gives it no door.',
  rounds: 'Left, the seller passes both doors. Right, the short round turns back before the last house.',
  carts: 'The store stands between the kilns. The cart on the right spends longer on the street each trip.',
  water: 'Count along the red line from the door to the well. The walk goes round the corner.',
  food: 'The shop fetches from the granary. The seller takes the last part of the journey on foot.',
  fields: 'Millet on the left, beans on the right. A sheaf marks the harvest. Green months need hands too.',
  vines:
    'Vines stand in rows on the left, olive trees apart on the right. The street brings the cart to the door.',
  ditches: 'Planks carry the street across the ditch. The wheel lifts water to the next bank.',
  'great-works':
    'The camp and the site stand on one street, and the store is near. The masters come from the gate.',
  'dry-spring':
    'Barley stands on dry ground at the left. The wheat at the right keeps growing beside its ditch.',
  river: 'The field lies low beside the river, and the homes stand further back.',
  storm: 'The trees stand beside the left home. The right one is alone with the wind.',
  snow: 'The baker is up before the children. That is his only chance.',
  brewer: 'The well is close to his door. The boatmen come to the shop in the evening.',
  'gold-sand':
    'The hut stands where the stream is slow. The dotted line is the way of the brown water, down to the boats.',
  work: 'The same hands cannot work the kiln and the loom. Pause one until more families arrive.',
  trade: 'The ox cart needs a street to the gate. The barge needs clear water beyond the quay.',
  news: 'The road is closed and the load stays in the store. Another partner still comes to the gate.',
  fire: 'The watchman must walk the line past the doors. The post alone protects no roof.',
  beauty: 'A strip of garden can reach two homes. Keep the land between them free.',
  favours:
    'The woman at the shop asks for a third food. It comes from the granary, or from a cart at the gate.',
  council: 'Check the street the council names. A new fountain needs room at the tower too.',
  shows: 'Leave space between the seats and the nearest home. The audience makes a poor neighbour.',
  districts: 'Take the street with the block. The new homes need a way to the old street.',
};
export function scene(id: string, ladder?: Page['ladder']): Scene {
  const plan: Scene = { ground: [], pieces: [], marks: [] };
  const ground = (x: number, y: number, w: number, h: number, patch = 0) =>
    plan.ground.push([x, y, w, h, patch]);
  const road = (x: number, y: number, w: number, h = 1) => ground(x, y, w, h, 9);
  const put = (name: string, x: number, y: number) => plan.pieces.push([name, x, y]);
  const house = (x: number, y: number, level = 1) =>
    put(building(`home${level}`, MAX_FLOORS[level]), x + 0.5, y + 0.5);
  const mark = (...points: Point[]) => plan.marks.push({ points });
  const dash = (...points: Point[]) => plan.marks.push({ points, dashed: true });
  const tree = (x: number, y: number) => put(building('cypress'), x, y);
  const gate = (x: number, y: number) => put(building('gate'), x, y);
  const neighbour = (x: number, y: number) => put(person('womanA'), x, y);
  const cart = (x: number, y: number) => put(person('cart_clay', 3), x, y);
  // A second view of a street sits to the right of the first, at the same height on the page.
  function round(x: number, y: number, short: boolean, watch = false) {
    ground(x, y, 6, 5);
    road(x, y + 2, 6);
    road(x, y + 4, 6);
    road(x, y + 3, 1);
    road(x + 5, y + 3, 1);
    if (short) road(x + 2, y + 3, 1);
    house(x + 1, y);
    house(x + 4, y, 2);
    if (watch) put(building('watch'), x - 1.5, y + 2.5);
    else put(building('food'), x, y + 1);
    const end = x + (short ? 2 : 5);
    mark([x, y + 2], [end, y + 2], [end, y + 4], [x, y + 4], [x, y + 2]);
    put(person(watch ? 'watchman' : 'foodwoman'), x + 1, y + 2);
    if (short) dash([x + 4, y + 2], [x + 5, y + 2]);
    else neighbour(x + 4.5, y + 2);
  }
  switch (id) {
    case 'remove':
      for (const right of [false, true]) {
        const x = right ? 4.5 : 0;
        ground(x, -x, 4, 3);
        road(x, 2 - x, 4);
        house(x, -x);
        if (!right) put(building('well'), x + 3, 1 - x);
        (right ? dash : mark)(
          [x + 2.5, 0.5 - x],
          [x + 3.5, 0.5 - x],
          [x + 3.5, 1.5 - x],
          [x + 2.5, 1.5 - x],
          [x + 2.5, 0.5 - x],
        );
      }
      break;
    case 'growth':
      for (const [i, step] of (ladder ?? []).entries()) {
        const x = i * 2.35;
        ground(x - 0.5, -x - 0.5, 2, 2);
        put(step.picture, x, -x);
        if (i) mark([x - 1.5, 1.5 - x], [x - 0.85, 0.85 - x]);
      }
      break;
    case 'rounds':
      round(0, 0, false);
      round(6, -6, true);
      break;
    case 'fire':
      ground(-2, 2, 2, 2);
      round(0, 0, false, true);
      break;
    case 'first':
      ground(0, 0, 7, 9);
      road(0, 8, 7);
      road(3, 0, 1, 8);
      gate(0, 8);
      for (const x of [1, 4]) for (const y of [0, 3, 5]) put(building('plot'), x + 0.5, y + 0.5);
      put(building('well'), 2, 2);
      mark([0.6, 8], [3, 8], [3, 0.2]);
      break;
    case 'quarry':
      ground(0, 0, 9, 6);
      road(0, 5, 4);
      put(building('hewyard'), 1, 3);
      ground(5, 0, 4, 3, 10);
      ground(6, 3, 3, 1, 10);
      for (const [x, y, face] of [
        [5, 0, 1],
        [6, 0, 3],
        [7, 0, 2],
        [8, 1, 1],
        [8, 2, 2],
        [7, 3, 3],
      ])
        put(building('stonebank0', face), x, y);
      put(building('loose'), 5, 2);
      put(person('pitpick'), 6, 2);
      put(person('oxcart', 3), 3.7, 3);
      mark([0.1, 5], [2, 5]);
      dash([3, 3.5], [4.5, 3.5], [5, 3]);
      break;
    case 'quiet':
      ground(0, 0, 9, 9);
      road(0, 8, 9);
      road(3, 2, 1, 7);
      road(3, 2, 6);
      put(building('store'), 1, 6);
      put(building('family', 2), 7, 6);
      house(4, 0);
      house(6, 0, 2);
      put(building('well'), 8, 1);
      put(building('food'), 2, 2);
      gate(0, 8);
      cart(4, 8);
      put(person('foodwoman'), 6, 2);
      tree(1, 1);
      tree(2, 1);
      tree(5, 4);
      tree(6, 4);
      mark([0.5, 8], [8, 8]);
      dash([3, 7.5], [3, 2], [8, 2]);
      break;
    case 'carts':
      ground(0, 0, 12, 4);
      road(0, 3, 12);
      put(building('kiln'), 0.5, 1.5);
      put(building('store'), 3, 1);
      put(building('kiln'), 10.5, 1.5);
      cart(1.7, 3);
      cart(8, 3);
      tree(6, 1);
      tree(7, 1);
      mark([0.5, 3], [2.5, 3]);
      mark([3.5, 3], [10.5, 3]);
      break;
    case 'fields':
      ground(0, 0, 8, 7);
      ground(0, 3, 3, 4, 12);
      ground(4, 0, 4, 3, 12);
      for (let x = 0; x < 3; x++)
        for (let y = 3; y < 7; y++) {
          put(building('plotmillet', 6), x, y);
          put(building('plotbeans', 6), y + 1, x);
        }
      road(3, 3, 5);
      put(building('farmhouse'), 2, 1);
      put(person('farmer'), 3, 4);
      mark([0.2, 6.6], [2.6, 6.6], [2.6, 4]);
      mark([5, 2.6], [7.6, 2.6], [7.6, 0.1]);
      break;
    case 'vines':
      ground(0, 0, 11, 5);
      for (let x = 0; x < 3; x++)
        for (const y of [0, 1, 2]) {
          put(building('winehill'), x, y);
          put(building('winerow', 5), x, y);
        }
      put(building('winepress'), 4, 1);
      put(building('oilpress'), 7, 1);
      for (const [x, y] of [
        [9, 0],
        [10, 1.6],
        [9, 3],
      ])
        put(building('oiltree', 6), x, y);
      road(0, 4, 11);
      put(person('cart_wine', 3), 5.6, 4);
      put(person('vintager'), 3, 3);
      mark([4, 3], [4, 4], [10.5, 4]);
      break;
    case 'ditches':
      ground(0, 0, 8, 6);
      road(3, 0, 1, 6);
      plan.ditch = [
        [0, 3],
        [6, 3],
        [6, 1],
      ];
      put(building('fieldplanks'), 3, 3);
      put(building('treadpump', 2), 6.5, 1.5);
      put(building('reeds'), 0, 2);
      put(building('fieldtrough'), 1, 4);
      cart(3, 4);
      mark([2.4, 3.8], [3.6, 3.8], [3.6, 2.6]);
      mark([5, 1], [5, 2.5]);
      break;
    case 'dry-spring':
      ground(0, 0, 8, 7);
      ground(0, 3, 3, 4, 12);
      ground(4, 0, 4, 3, 12);
      for (let x = 0; x < 3; x++)
        for (let y = 3; y < 7; y++) {
          put(building('plotbarley', 6), x, y);
          put(building('plotwheat', 5), y + 1, x);
        }
      road(0, 2, 4);
      plan.ditch = [
        [4, 3],
        [7, 3],
      ];
      put(person('farmer'), 3, 4);
      mark([0.2, 6.6], [2.6, 6.6], [2.6, 4]);
      mark([4, 3.6], [7.6, 3.6]);
      break;
    case 'river':
      ground(0, 0, 8, 7);
      ground(0, 5, 8, 2, 14);
      ground(1, 3, 6, 2, 12);
      for (let x = 1; x < 7; x++) for (let y = 3; y < 5; y++) put(building('plotwheat', 5), x, y);
      road(0, 2, 8);
      house(1, 0);
      house(5, 0);
      put(person('farmer'), 3, 2);
      dash([0, 2.6], [7.5, 2.6]);
      break;
    case 'storm':
      ground(0, 0, 8, 5);
      road(0, 3, 8);
      house(1, 1);
      house(5, 1);
      tree(0, 1);
      tree(0, 2);
      tree(2, 0);
      neighbour(4, 3);
      dash([3.5, 0], [3.5, 2.5]);
      break;
    case 'snow':
      ground(0, 0, 8, 5);
      road(0, 3, 8);
      house(1, 1);
      put(building('bakery'), 5, 1.5);
      put(person('boy'), 3, 3);
      put(person('girl'), 4, 3);
      mark([2, 3.2], [5.5, 3.2]);
      break;
    case 'great-works':
      ground(0, 0, 9, 6);
      road(0, 3, 9);
      put(building('yard'), 1.5, 1.5);
      put(building('godfigure'), 6, 1.5);
      put(person('builder', 2), 5, 2.4);
      put(person('oxled'), 4, 3);
      put(building('store'), 6.5, 4.8);
      mark([1.5, 3.5], [6, 3.5]);
      tree(8, 0);
      break;
    case 'gold-sand':
      ground(0, 0, 9, 6);
      ground(3, 0, 2, 6, 14);
      ground(3, 4, 6, 2, 14);
      road(0, 3, 3);
      put(building('goldyard'), 1.5, 1.5);
      put(person('goldscrape', 2), 2.6, 0.6);
      put(person('goldpan'), 0.6, 2.4);
      put(building('landing'), 7, 2.5);
      dash([4, 1], [4, 4.6], [8, 4.6]);
      tree(6, 0);
      break;
    case 'brewer':
      ground(0, 0, 8, 6);
      road(0, 3, 8);
      put(building('brewhouse'), 1.5, 1.5);
      put(building('well'), 4, 2);
      put(building('food'), 6, 2);
      put(person('beermule'), 3, 3);
      put(person('boatmanA'), 5, 3);
      put(person('brewer'), 1, 4);
      tree(0, 5);
      mark([2, 3.5], [4, 3.5]);
      break;
    case 'water':
      ground(0, 0, 6, 5);
      house(0, 2, 2);
      road(0, 4, 4);
      road(3, 0, 1, 5);
      put(building('well'), 4, 0);
      tree(1, 0);
      put(person('womanA_jar'), 3, 2);
      mark([1, 4], [3, 4], [3, 0]);
      break;
    case 'food':
      ground(0, 0, 8, 4);
      road(0, 3, 8);
      put(building('granary'), 1, 1);
      put(building('food'), 4, 2);
      house(6, 1);
      put(person('cart_grain', 3), 2.4, 3);
      put(person('foodwoman'), 5, 3);
      mark([1, 3], [4, 3]);
      dash([4, 3], [7, 3]);
      break;
    case 'favours':
      ground(0, 0, 9, 4);
      road(0, 3, 9);
      gate(0, 3);
      put(building('granary'), 3, 1);
      put(building('food'), 6, 2);
      house(8, 1);
      put(person('merchant', 3), 1.6, 3);
      neighbour(6.6, 3);
      mark([0.6, 3], [6, 3]);
      break;
    case 'work':
      ground(0, 0, 7, 3);
      road(0, 2, 7);
      put(building('kiln'), 0.5, 0.5);
      put(building('weaver'), 5.5, 0.5);
      neighbour(3, 2);
      put(person('manA'), 3.5, 2);
      mark([0.5, 2], [2.6, 2]);
      dash([3.8, 2], [5.5, 2]);
      break;
    case 'trade':
      ground(0, 0, 7, 4);
      road(0, 3, 7);
      gate(0, 3);
      put(building('store'), 5, 1);
      put(person('merchant', 3), 2, 3);
      mark([0.6, 3], [5, 3]);
      ground(7, 0, 4, 4);
      ground(9, 0, 2, 4, 14);
      put(building('quay', 3), 7.5, 1.5);
      put(person('barge'), 9.5, 1);
      dash([9, 2.7], [10, 1.7]);
      break;
    case 'news':
      ground(0, 0, 9, 4);
      road(0, 3, 9);
      gate(0, 3);
      put(building('store'), 6, 1);
      put(person('merchant', 1), 2, 3);
      put(person('manA'), 7.5, 3);
      tree(3, 1);
      mark([0.6, 3], [6, 3]);
      break;
    case 'beauty':
    case 'council':
    case 'districts':
    case 'streets':
      ground(0, 0, 7, 4);
      road(0, 3, 7);
      house(0, 1, 2);
      house(5, 1);
      if (id === 'beauty') {
        for (let i = 0; i < 3; i++) put(building('garden'), 2 + i, 2);
        tree(3, 1);
        mark([1.7, 2.6], [4.3, 2.6]);
      }
      if (id === 'council') {
        put(building('fountain'), 3, 2);
        neighbour(4, 3);
        mark([1, 3], [5, 3]);
      }
      if (id === 'streets') {
        gate(0, 3);
        mark([0.5, 3], [6, 3]);
        neighbour(5, 3);
      }
      if (id === 'districts') {
        put(building('food'), 2, 2);
        put(building('well'), 4, 2);
        dash([-0.4, 0.6], [6.4, 0.6], [6.4, 3.5], [-0.4, 3.5], [-0.4, 0.6]);
      }
      break;
    case 'shows':
      ground(0, 0, 11, 6);
      road(0, 5, 11);
      put(building('theatre', 4), 2, 2);
      house(9, 3, 2);
      put(person('mime'), 5, 5);
      tree(6, 2);
      tree(7, 2);
      mark([5, 5], [8.5, 5]);
      break;
    default:
      throw Error(`No handbook scene for ${id}`);
  }
  return plan;
}
