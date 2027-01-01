// A grade reaches this far from every tile of the piece, including the corners.
export const FAMILIES = ['garden', 'water', 'stone', 'street', 'sacred', 'memory'] as const;
export type Family = (typeof FAMILIES)[number];
export type Grade = 1 | 2 | 3;
export const REACH = { 1: 3, 2: 5, 3: 7 };
export const JOINED = { group: 4, withCentre: 12 };
export const LAND = { within: 3, trees: 4, aboveRiver: 1 };
/** A garden stays good for so many whole months after its last gardener. The harvest takes all hands for two of them. */
export const GARDENERS = { crew: 3, tiles: 40, within: 12, patience: 3 };
export const SACRED_REACH = 6;
export const SCREENED_REACH = 1;
export const SPOILS = {
  /** As far as BUILDINGS says that the air is bad. */
  smoke: { points: -3, reach: 3 },
  pigs: { points: -2, reach: 3 },
  pit: { points: -2, reach: 3 },
  rubble: { points: -2, reach: 3 },
  carts: { points: -1, reach: 1 },
};
export type Spoil = keyof typeof SPOILS;
export const WORDS = ['Plain', 'Pleasant', 'Fine', 'Splendid'] as const;
export type BeautyWord = (typeof WORDS)[number];
export const BEAUTY = { pleasant: 3, fine: 6, splendid: 10 };
export const AVENUE = { tree: 2, ornament: 6 };

export interface PieceDef {
  family: Family;
  size: Grade;
  coins: number;
  pottery: number;
  wood: number;
  water: number;
  /** Tiles for the gardeners. The crew is shared. */
  hands: number;
  joins: 'line' | 'wall' | 'area' | 'row' | 'none';
  centre: boolean;
  /** One memorial for each deed or finished great work. */
  earned: boolean;
}

function piece(
  family: Family,
  coins: number,
  options: Partial<Omit<PieceDef, 'family' | 'coins' | 'hands' | 'earned'>> = {},
): PieceDef {
  return {
    family,
    coins,
    size: 1,
    pottery: 0,
    wood: 0,
    water: 0,
    joins: 'none',
    centre: false,
    hands: family === 'garden' ? (options.size ?? 1) ** 2 : 0,
    earned: family === 'memory',
    ...options,
  };
}

/** Made of brick and tiles. A new town uses its bricks for these first, and plates only when it has none. */
export const BRICK_PIECES: string[] = ['wall', 'paintedWall', 'paving'];
// Fired tiles and a timber bench let the potters build a square before there is a quarry.
export const PIECES = {
  herbs: piece('garden', 6, { joins: 'area' }),
  roses: piece('garden', 10, { joins: 'area' }),
  hedge: piece('garden', 4, { joins: 'line' }),
  clippedBird: piece('garden', 15, { centre: true }),
  // Pots end the paths of a drawn garden, beside its hedge: they make one garden of it.
  fruitPot: piece('garden', 8, { pottery: 2, centre: true }),
  flowerRing: piece('garden', 40, { size: 2, centre: true }),
  arbour: piece('garden', 30, { size: 2, wood: 10, centre: true }),
  orchard: piece('garden', 90, { size: 3, centre: true }),
  trough: piece('water', 15, { water: 1 }),
  pool: piece('water', 20, { water: 1, joins: 'area' }),
  urn: piece('stone', 0, { pottery: 3, centre: true }),
  wall: piece('stone', 5, { pottery: 2, joins: 'wall' }),
  paintedWall: piece('stone', 12, { pottery: 2, joins: 'wall' }),
  bench: piece('street', 10, { wood: 2 }),
  paving: piece('street', 3, { pottery: 1, joins: 'area' }),
  plane: piece('street', 8, { centre: true }),
  cypress: piece('street', 6, { joins: 'row' }),
  almond: piece('street', 7),
  kerb: piece('street', 8, { joins: 'row' }),
  pergola: piece('street', 8, { wood: 3, joins: 'line' }),
  crossroads: piece('sacred', 35, { pottery: 4, centre: true }),
  offering: piece('sacred', 15, { wood: 3 }),
  figure: piece('sacred', 0, { pottery: 4, centre: true }),
  trophy: piece('memory', 30, { centre: true }),
};
export type PieceKind = keyof typeof PIECES;
/** The pieces that art/ has drawn. Panels offer these and no others. */
export const DRAWN_PIECES = Object.keys(PIECES) as PieceKind[];

/** What you draw with one drag, and the forms that it can have. The first form is the usual one. */
export const DESIGNS = {
  square: ['open', 'shaded', 'sacred'],
  garden: ['formal', 'orchard', 'water', 'courtyard'],
  avenue: ['plane', 'cypress', 'pergola'],
  border: ['hedge', 'wall', 'paintedWall', 'pergola'],
} as const;
export type DesignTool = keyof typeof DESIGNS;
export type FormOf<T extends DesignTool> = (typeof DESIGNS)[T][number];
export type DesignForm = FormOf<DesignTool>;
/** Pieces that you place one by one. Those that stand in lines belong to the tool "border". */
export type SinglePiece = Exclude<PieceKind, FormOf<'border'>>;
export type BeautyTool = DesignTool | SinglePiece;
/** Of each family what a new player understands at once. */
export const FIRST_PIECES: SinglePiece[] = [
  'herbs',
  'roses',
  'trough',
  'pool',
  'urn',
  'paving',
  'plane',
  'bench',
];
/** A memorial is a tool only while a deed waits for one. */
export const MEMORIALS: SinglePiece[] = ['trophy'];
export const MORE_PIECES = DRAWN_PIECES.filter(
  (kind) => ![...FIRST_PIECES, ...MEMORIALS, ...DESIGNS.border].includes(kind),
) as SinglePiece[];
