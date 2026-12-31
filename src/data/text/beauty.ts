// Gardens, squares and all that makes a place beautiful.
import {
  type BeautyWord,
  type DesignForm,
  type DesignTool,
  type Family,
  SACRED_REACH,
  type SinglePiece,
  type Spoil,
} from '../beauty';
import { number, plural } from './format';

export const DESIGN_NAMES: Record<DesignTool, string> = {
  square: 'Square',
  garden: 'Garden',
  avenue: 'Avenue',
  border: 'Hedge or wall',
};
export const FORM_NAMES: Record<DesignForm, string> = {
  open: 'Open',
  shaded: 'With trees',
  sacred: 'With a shrine',
  formal: 'Beds',
  orchard: 'Fruit trees',
  water: 'Water',
  courtyard: 'Courtyard',
  plane: 'Plane trees',
  cypress: 'Cypresses',
  pergola: 'Pergola',
  hedge: 'Box hedge',
  wall: 'Garden wall',
  paintedWall: 'Painted wall',
};

/** Two or three things in one line: "a tree, an urn and a trough". */
const inWords = (things: string[]) =>
  things.length < 2 ? (things[0] ?? '') : `${things.slice(0, -1).join(', ')} and ${things.at(-1)}`;
const sentence = (words: string) => words[0].toUpperCase() + words.slice(1);

/** The note beside the pointer while you draw. */
export const DESIGN_TIPS = {
  line: 'Drag a straight line',
  /** An avenue has trees, and trees do not swim. */
  bank: 'Ends at the water. Only a street goes over',
  gardeners: (n: number) => `${n} gardeners`,
  dry: (n: number) => `${n} ${plural(n, 'piece gets', 'pieces get')} no water`,
  untended: (n: number) => `Nobody cares for ${n} ${plural(n, 'piece', 'pieces')}`,
  becomes: (n: number, word: BeautyWord) =>
    `${number(n)} ${plural(n, 'home becomes', 'homes become')} ${word}`,
  /** Homes that fall back to Plain. */
  loses: (n: number) =>
    `${number(n)} ${plural(n, 'home loses its', 'homes lose their')} pleasant surroundings`,
  /** While you draw: a rectangle, and a line. */
  size: (width: number, length: number) => `${width} × ${length} tiles`,
  long: (n: number) => `${n} ${plural(n, 'tile', 'tiles')}`,
  closer: (n: number) => `${number(n)} ${plural(n, 'home comes', 'homes come')} closer to Pleasant`,
};

/** What is good here, and what spoils it. */
export const FAMILY_NAMES: Record<Family, string> = {
  garden: 'plants',
  water: 'a basin',
  stone: 'stonework',
  street: 'trees or paving',
  sacred: 'an altar',
  memory: 'a memorial',
};
export const LAND_GIFTS = { water: 'open water', trees: 'old trees', high: 'the view' };
export const SPOIL_NAMES: Record<Spoil, string> = {
  smoke: 'smoke',
  pigs: 'pigs',
  pit: 'a clay pit',
  rubble: 'the broken tower',
  carts: 'a busy street',
};
export const PLACE_WORDS = {
  /** In the panel of a home. */
  row: 'Surroundings',
  is: (word: BeautyWord) => `This place is ${word}.`,
  has: (things: string[]) => `${sentence(inWords(things))}.`,
  spoiled: (things: string[]) => `Spoiled by ${inWords(things)}.`,
  add: (things: string[]) => `Add ${inWords(things)}.`,
  /** All families are there already. */
  larger: 'A larger garden or square counts for more.',
};
/** One thing of each family that helps at once, in the order in which it is easy to get. */
export const FAMILY_HELP: { family: Family; tool: SinglePiece; words: string }[] = [
  { family: 'garden', tool: 'herbs', words: 'a herb bed' },
  { family: 'street', tool: 'plane', words: 'a plane tree' },
  { family: 'stone', tool: 'urn', words: 'an urn' },
  { family: 'water', tool: 'trough', words: 'a water trough' },
  { family: 'sacred', tool: 'figure', words: 'a clay god near a shrine' },
];

export const GARDEN_VISIT = {
  kept: (n: number, total: number) => `${number(n)} of ${number(total)} kept`,
  untended: 'No gardener',
  dry: 'No water',
  keeper: 'No keeper',
};

/** The panel about one piece. */
export const PIECE_WORDS = {
  kept: 'Well kept.',
  dry: 'Dry. It counts for nothing now.',
  untended: 'Overgrown. It counts for nothing now.',
  /** The hands are in the fields, and it is still good. */
  waits: 'Its gardener is away. It stays good for some months.',
  keeper: 'Nobody lights the fire. It counts for nothing now.',
  help: {
    far: 'No water reaches this place.',
    tower: 'Mend the Old conduit first.',
    water: 'Fountains and older basins use all the water. The second channel brings more.',
    hands: 'No gardener has time. Gardeners take the hands that nobody else needs.',
    keeper: `It wants a working shrine or temple within ${SACRED_REACH} tiles.`,
  },
  /** On a memorial. */
  honour: (deed: string) => `For: ${deed}`,
};
export const BEAUTY_LEGEND = 'homes';
