// One sheet for goods and groups, one for the tools, and one for the great works, the hill, the mint, visitors and letters.
// The first and the last also have a copy of twice the size. The tabs of the screen have sheets of their own, for 24 and for 32 pixels.

import small from '../../art/icons/icons-24.json';
import smallUrl from '../../art/icons/icons-24.png';
import large from '../../art/icons/icons-48.json';
import largeUrl from '../../art/icons/icons-48.png';
import more from '../../art/icons/more-24.json';
import moreUrl from '../../art/icons/more-24.png';
import moreLarge from '../../art/icons/more-48.json';
import moreLargeUrl from '../../art/icons/more-48.png';
import tabs24 from '../../art/icons/tabs-24.json';
import tabs24Url from '../../art/icons/tabs-24.png';
import tabs32 from '../../art/icons/tabs-32.json';
import tabs32Url from '../../art/icons/tabs-32.png';
import tabs48Url from '../../art/icons/tabs-48.png';
import tabs64Url from '../../art/icons/tabs-64.png';
import tools from '../../art/icons/tools.json';
import toolsUrl from '../../art/icons/tools.png';
import { GOD_IDS } from '../data/gods';

const sheets = {
  small: { url: smallUrl, cells: small },
  large: { url: largeUrl, cells: large },
  tools: { url: toolsUrl, cells: tools },
  more: { url: moreUrl, cells: more },
  moreLarge: { url: moreLargeUrl, cells: moreLarge },
  tabs24: { url: tabs24Url, cells: tabs24 },
  tabs32: { url: tabs32Url, cells: tabs32 },
  // The same two for a sharp screen. Only the page reads them, at half their size: see .paint.tabs24 in index.html.
  tabs48: { url: tabs48Url, cells: tabs24 },
  tabs64: { url: tabs64Url, cells: tabs32 },
};
type Sheet = keyof typeof sheets;
type Picture = keyof typeof small | keyof typeof tools | keyof typeof more;

// A workshop shows what it makes. The group Food carries a sheaf, the food shop a bowl.
const symbols: Record<string, Picture> = {
  today: 'month',
  safety: 'watch',
  money: 'coin',
  shows: 'theatre',
  works: 'crane',
  gods: 'shrine',
  sheaf: 'food',
  street: 'streets',
  plot: 'homes',
  patron: 'townHouse',
  elite: 'townHouse',
  fountain: 'water',
  trade: 'stores',
  food: 'bowl',
  goods: 'pottery',
  yard: 'hammer',
  kiln: 'work',
  family: 'homes',
  claypit: 'clay',
  fieldTrough: 'trough',
  quarry: 'stone',
  brewhouse: 'kettle',
  brickyard: 'bricks',
  camp: 'crane',
  greatBronze: 'trophy',
  greatTemple: 'town',
  circus: 'trophy',
  greatArch: 'gateBoard',
  peaceAltar: 'shrine',
  lighthouse: 'lamp',
  greatSundial: 'month',
  roundTomb: 'cypress',
  library: 'reading',
  forum: 'ledger',
  amphitheatre: 'trophy',
  colosseum: 'trophy',
  greatCircus: 'trophy',
  fountainWall: 'water',
  goldWasher: 'goldPan',
  forester: 'wood',
  farm: 'wheat',
  bakery: 'bread',
  conduit: 'aqueduct',
  temple: 'town',
  ...Object.fromEntries(GOD_IDS.map((god) => [god, 'town'])),
  repair: 'hammer',
  pigs: 'pork',
  sheep: 'wool',
  landing: 'fish',
  weaver: 'cloth',
  square: 'streets',
  garden: 'gardens',
  border: 'hedge',
  urn: 'pottery',
  crossroads: 'shrine',
  hands: 'hand',
  free: 'herbs',
  pin: 'flag',
  pleasant: 'plane',
  fine: 'gardens',
  thirdFood: 'bowl',
  newCloth: 'cloth',
  pergola: 'arbour',
  open: 'streets',
  shaded: 'plane',
  sacred: 'shrine',
  formal: 'gardens',
  courtyard: 'paving',
};
export const paintedNames = [small, tools, more, symbols].flatMap((names) => Object.keys(names));
const images = new Map<Sheet, HTMLImageElement>();

/** Decoded before the first frame, so the very same pixels can go on a roof and in the legend. */
export async function loadPaint() {
  await Promise.all(
    Object.entries(sheets).map(async ([name, { url }]) => {
      document.documentElement.style.setProperty(`--${name}-art`, `url("${url}")`);
      const image = new Image();
      image.src = url;
      await image.decode();
      images.set(name as Sheet, image);
    }),
  );
}

function cell(name: string, big = false) {
  const key = symbols[name] ?? name;
  const isTool = Object.hasOwn(tools, key);
  const own: [Sheet, Sheet] = Object.hasOwn(more, key)
    ? ['more', 'moreLarge']
    : [isTool ? 'tools' : 'small', 'large'];
  const sheet = own[big ? 1 : 0];
  const cells: Record<string, number[]> = sheets[sheet].cells;
  const point = cells[key];
  return point && { sheet, x: point[0], y: point[1] };
}

/** A missing picture leaves the word in place. */
export function painted(name: string, big = false) {
  const at = cell(name, big);
  if (!at) return '';
  return `<i class="paint ${at.sheet}" aria-hidden="true" style="background-position:-${at.x}px -${at.y}px"></i>`;
}

/** The twelve subjects of the screen. They have their own names: "water" is also a tool. */
export const TAB_NAMES = [
  ...['today', 'homes', 'water', 'safety', 'food', 'workshops'],
  ...['trade', 'money', 'gods', 'gardens', 'shows', 'greatWorks'],
] as TabName[];
export type TabName = Exclude<keyof typeof tabs24, `${string}-${string}`>;
/** isOpen: it lies on the red. waits: a seal at its upper left. */
export function paintedTab(name: TabName, { isOpen = false, waits = false, size = 24 as 24 | 32 } = {}) {
  const key = [name, isOpen && 'open', waits && 'waits'].filter(Boolean).join('-');
  const cells: Record<string, number[]> = size === 32 ? tabs32 : tabs24;
  const [x, y] = cells[key];
  return `<i class="paint tabs${size}" aria-hidden="true" style="background-position:-${x}px -${y}px"></i>`;
}

export function paintSign(pen: CanvasRenderingContext2D, name: string) {
  const at = cell(name);
  if (!at) return false;
  const side = pen.canvas.width;
  pen.imageSmoothingEnabled = false;
  pen.drawImage(images.get(at.sheet)!, at.x, at.y, 24, 24, 0, 0, side, side);
  return true;
}
