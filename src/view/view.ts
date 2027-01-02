// The picture. It reads the town and never changes it. Each file of this folder draws one group of things;
// this class only holds what they share: the layers, the camera, and what is on the screen now.
import 'pixi.js/unsafe-eval';
import { Application, Container, Graphics, type Sprite, Texture, type WebGLRenderer } from 'pixi.js';
import { COLOURS } from '../data/look';
import { BEAT } from '../data/war/rules';
import type { Design } from '../sim/beautyBuildings';
import type { NearPlace } from '../sim/nearPlaces';
import type { Town } from '../sim/town';
import type { Bld, District, FieldCrop, Kind, Need, Plant, Walker } from '../sim/types';
import { fightOf } from '../sim/war/battle';
import { isSnowNear, snowNow } from '../sim/weather';
import { ICONS, iconCanvas } from '../ui/icons';
import { loadPaint } from '../ui/paint';
import { type AqueductPictures, aqueductUnder, drawAqueducts, forgetAqueducts } from './aqueducts';
import { drawIn, giveArtTo, IN_HAND, loadArt } from './art';
import { type BuildingPicture, buildingUnder, drawBuildings, forgetAllBuildings, pop } from './buildings';
import {
  centre,
  type Follow,
  followScreen,
  type Glide,
  glideTo,
  keepOnMap,
  type Middle,
  middleOf,
  type Point,
  pointUnder,
  project,
  type Rect,
  resetZoom,
  resize,
  rotate,
  screenResolution,
  showAll,
  stepFollow,
  stepGlide,
  tileUnder,
  zoom,
} from './camera';
import { newCarts } from './carts';
import { type CrossingPicture, crossingUnder, drawCrossings, forgetCrossings } from './crossings';
import type { CrossingPlan } from './decks';
import type { Line } from './ditchLook';
import { drawDrinkingWater } from './drinkingWater';
import { type Dust, drawDust, forgetDust, type Haze } from './effects';
import { fadeHills, findHidingBuildings } from './fade';
import { drawFeast, forgetFeast, newFeastPicture } from './feast';
import { drawFerries, type Raft } from './ferry';
import { drawFields, forgetFields, newFieldsPicture } from './fieldPlants';
import { drawFlood, forgetFlood, newFloodPicture } from './floodLand';
import { setSeason, showGreats } from './greatPicture';
import { drawGlints, drawGround, drawMoving, forgetGround, newGroundPicture } from './ground';
import { drawGroves, forgetGroves, newGrovesPicture } from './grovePlants';
import { newGuests } from './guests';
import { surfaceAt } from './height';
import { drawLandThings, forgetLandThings, newLandThings } from './landThings';
import { drawMarker, newMarker } from './marker';
import { drawMarks, newMarksPicture } from './marks';
import { reducedMotion } from './motion';
import { drawPeople, type Figure, forgetAllPeople, hidePeople, placeOnWay, walkerUnder } from './people';
import { drawPieces, forgetPieces, newPiecesPicture, pieceUnder } from './pieces';
import { drawRuins, forgetRuins, type RuinPicture } from './ruins';
import { hasNoLeaves } from './scenery';
import { useSheetBatcher } from './sheetBatcher';
import { drawSky, newSky } from './sky';
import { setSnow } from './snow';
import { drawTownLife, forgetTownLife, newLife, newTownLife, stepLife } from './townLife';
import { drawShots } from './war/engines';
import { drawFight, drawWaiting, newWarPicture } from './war/fighters';
import { drawMissiles } from './war/missiles';
import { drawOrders, newOrderMarks, type OrderHint } from './war/orderMarks';
import { forgetShields, shieldSheets } from './war/shields';
import { drawStandards, newStandards } from './war/standards';
import { drawArrows, drawWalls, forgetWalls, newWallPicture, wallUnder } from './war/walls';
import { forgetCranes } from './yard';

/** The plans of the town, and none. */
export type Lens =
  | 'none'
  | 'rounds'
  | 'errands'
  | 'missing'
  | 'busy'
  | 'beauty'
  | 'safety'
  | 'drinking'
  | import('./servicePlans').Service;

/** A building that you hold and that is not there yet. */
export interface Ghost {
  kind: Kind;
  x: number;
  y: number;
  /** To which side it looks, if it is longer than wide. */
  front?: number;
  bad: boolean;
  /** An aqueduct: the spring that the player chose. Without it the nearest one. */
  spring?: number;
}

/** A stroke of the brush, or the first field of a farmhouse in the hand. */
export interface Sowing {
  sown: ReadonlyMap<number, FieldCrop>;
  /** Vines or olive trees in the hand, and the tiles where they would stand. For them the hill is the good ground. */
  plant?: Plant;
  planted?: number[];
  /** Tiles that would be cleared. */
  clears: number[];
  /** Tiles that the player means and that cannot be sown. */
  refused: number[];
  /** What the people of this farmhouse reach, and those of all others. */
  reach: number[];
  others: number[];
  /** Tiles where this crop could still go. */
  free: number[];
}

/** What the tool in the hand shows on the map. Tiles are numbers, homes are building ids. */
export interface Hints {
  /** Tiles without a picture, including places that a tool had to leave out. */
  ready?: number[];
  refused?: number[];
  /** A fortification or a refused ditch, and the tiles in its way. */
  footprint?: { tiles: number[]; bad: number[] };
  ghost?: Ghost;
  /** A finished work round which a giant would grow. */
  grows?: Bld;
  ghosts?: Ghost[];
  walks?: number[][];
  /** Homes of a copied block that would miss water, food or a way to the gate. */
  lacks?: { kind: Kind; x: number; y: number }[];
  /** Tiles of a new street. */
  streets?: number[];
  /** A ditch that is not dug yet: its way from the water, the streets with planks, and the land that changes. */
  ditch?: { line: Line; planks: number[]; wet: number[]; marsh: number[]; bad: boolean };
  /** Words above fields: what each of them would gain. */
  gains?: { id: number; words: string }[];
  /** Land that ditches water now. */
  wet?: number[];
  /** Rocks at which a quarry can stand. */
  faces?: number[];
  /** Fields of rock in the land. The ones that this yard would cut glow, the others are only pale. */
  rock?: { near: number[]; far: number[] };
  /** Streets that would get stone, and the ones on which carts pass homes. */
  paving?: number[];
  loud?: number[];
  /** A garden, a line or a piece that is not there yet. */
  design?: Design & { bad: boolean };
  /** The garden wall that would be cleared. */
  wall?: number;
  /** Tiles of a new round. */
  round?: number[];
  roundBad?: boolean;
  /** Tiles that people can reach, with the steps to them. */
  near?: Map<number, number>;
  /** Homes that get a green tick. */
  marks?: number[];
  /** Buildings that get a red cross: they would lose something. */
  loses?: number[];
  /** A street under the pointer, where a new one can begin. It must stay in sight. */
  under?: number;
  /** The building under the pointer. */
  over?: number;
  /** The tile that would be cleared. */
  remove?: number;
  /** A bridge or a ferry before anybody pays: the whole of it. */
  crossing?: CrossingPlan & { bad?: boolean };
  /** Streets that a ramp would close. */
  closes?: number[];
  /** A better place for what the player draws. */
  better?: number[];
  /** The ways round what stands before a street, tile after tile. */
  ways?: number[][];
  /** Shows how far the water tower reaches. */
  reach?: boolean;
  /** An aqueduct: its line from the spring, the land around its tower up to this level, and all springs. */
  line?: number[];
  tower?: { x: number; y: number; level: number };
  springs?: { tile: number; name: string; isChosen: boolean }[];
  /** More rounds than one, for a hall. */
  rounds?: number[][];
  /** Fields that nobody would work any more. */
  alone?: number[];
  /** Fields before anybody pays, and the land around the farmhouses. */
  sowing?: Sowing;
  /** Homes that hear a crowd now and then: only a small pale dot. */
  hears?: number[];
  /** Shops that nobody needs any more. */
  spares?: number[];
}

export class View {
  app = new Application();
  /** Everything that moves with the camera. */
  world = new Container();
  /** From back to front. */
  layers = {
    ground: new Container(),
    shades: new Container(),
    /** The paper over the edge of the map. */
    edge: new Container(),
    lines: new Graphics(),
    things: new Container(),
    top: new Graphics(),
    /** The building in your hand. */
    /** What the player has in his hand. Its name tells art.ts that the town does not wait for it. */
    ghost: new Container({ label: IN_HAND }),
    signs: new Container(),
    drinking: new Graphics(),
    labels: new Container(),
  };

  // What the panels set.
  /** The way of those who still walk in past the wall, until the hand is empty again. */
  wayIn?: number[];
  lens: Lens = 'none';
  siteTool?: Kind;
  /** A large building of the water is in the hand: its good water glows. */
  coastTool?: Kind;
  /** Good places for this tool that lack only a street, as they are drawn. */
  nearPlaces: NearPlace[] = [];
  hints: Hints = {};
  /** A ditch is known by its first tile, a trough by its own. */
  chosen: {
    ditch?: number;
    walker?: number;
    bld?: number;
    beat?: number;
    crossing?: number;
    wall?: number;
    piece?: number;
    ruin?: number;
  } = {};
  /** Only these homes have a sign now, and it shows this need: the answer to a question of the player. */
  asked?: { ids: number[]; need: Need };
  /** Streets that the panel of this building proposes. The player has not built them. They show while it is chosen. */
  proposed?: { bld: number; tiles: number[] };
  /** The pointer is on what the panel of this work says of its giant. */
  growing?: number;
  /** Districts with their names, while the player looks at a row of the page or draws another one. */
  quarters: District[] = [];
  /** The player draws a round. */
  drawing = false;

  // The camera, see camera.ts.
  /** Quarter turns of the map, 0 to 3. */
  turn = 0;
  /** What stays in the middle while the map turns. */
  middle?: Middle;
  /** The zoom that the fingers asked for and that is not yet a whole step. */
  pull = 1;
  /** The camera is on its way to a place. */
  glide?: Glide;
  /** The camera walks along with somebody. */
  follow?: Follow;
  /** While a photo is taken: the part of the picture that it shows. */
  frame?: Rect;
  /** This view only takes pictures: see snapshot.ts. It has no screen, no signs and no pointer. */
  isPhoto = false;
  /** Another view gets its ground ready now, and this one waits with what nobody needs yet. */
  waits = false;

  // What is on the screen now. Each part belongs to the file that draws it.
  icons = new Map<string, Texture>();
  ground = newGroundPicture();
  /** Beautiful things. */
  pieces = newPiecesPicture();
  fields = newFieldsPicture();
  groves = newGrovesPicture();
  flood = newFloodPicture();
  sky = newSky();
  buildings = new Map<number, BuildingPicture>();
  ruins = new Map<number, RuinPicture>();
  /** Planks, bridges and ferries, and the raft of each ferry. */
  crossings = new Map<number, CrossingPicture>();
  aqueducts: AqueductPictures = new Map();
  /** Springs from which no water is led yet. */
  springs: { key: string; all: Sprite[] } = { key: '', all: [] };
  rafts = new Map<number, Raft>();
  /** Changes when the buildings must look at the rules again. */
  buildingNews = '';
  /** Buildings in front of the place under the pointer. */
  hiding = new Set<number>();
  /** The same for parts of hills. */
  hidingHills = new Set<Container>();
  /** The side to which each front door looks. */
  fronts = new Map<number, number>();
  /** Who stands still at this moment, although the clock runs: somebody has come to see. */
  stopped: ((w: Walker) => boolean) | undefined;
  smoke = new Map<number, Sprite>();
  dust: Dust[] = [];
  haze: Haze[] = [];
  figures = new Map<number, Figure>();
  /** What lies on the land for a while: a felled tree, a great block. */
  landThings = newLandThings();
  /** Snow lies on the town now. */
  hasSnow = false;
  /** The next picture is the first one of its town. */
  isFresh = true;
  /** How fast the town lives: 1, 2, 4 or 10. */
  speed = 1;
  /** Lower ids were already on their way when this picture opened. */
  nextWalker = Infinity;
  guests = newGuests();
  carts = newCarts();
  /** All who are only a picture: people at work beside a building, herds, dogs, wild animals, birds. */
  life = newLife();
  townLife = newTownLife();
  feast = newFeastPicture();
  /** The men of a fight. */
  war = newWarPicture();
  /** For a check: sheets of painted shields on the card. */
  shieldSheets = shieldSheets;
  /** What the player tells them, and the mark for it. */
  orders: OrderHint = {};
  orderMarks = newOrderMarks();
  /** The same for a band on a wall: this lies over the wall. */
  wallMarks = newOrderMarks();
  /** The standards of the bands, above all heads. */
  standards = newStandards();
  walls = newWallPicture();
  marks = newMarksPicture();
  marker = newMarker();
  markedTile?: number;
  /** When the work for this picture began, with the ticks of the town before it. */
  begun = 0;
  /** The time of the last picture. */
  lastDraw = 0;

  async start(host: HTMLElement) {
    useSheetBatcher();
    // While the browser unpacks the sheets, each one that is there goes to the card.
    const art = Promise.all([loadArt(), loadPaint()]);
    await this.app.init({
      background: COLOURS.background,
      antialias: true,
      resizeTo: host,
      resolution: screenResolution(),
      autoDensity: true,
      preference: 'webgl',
      preserveDrawingBuffer: true,
    });
    giveArtTo(this.app.renderer as WebGLRenderer, this.app.stage);
    await art;
    host.appendChild(this.app.canvas);
    this.app.canvas.addEventListener('webglcontextrestored', () => forgetGround(this));
    // A question about one screen has an answer only once, so the next screen is asked again.
    const watchScreen = () =>
      matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener(
        'change',
        () => {
          followScreen(this);
          watchScreen();
        },
        { once: true },
      );
    watchScreen();
    this.assemble();
    this.app.stage.addChild(this.world, this.sky);
    for (const name of Object.keys(ICONS)) this.icons.set(name, Texture.from(iconCanvas(name, 48)));
  }
  /** Puts the layers in their order. */
  assemble() {
    const { ground, shades, edge, lines, things, top, ghost, signs, labels } = this.layers;
    things.sortableChildren = true;
    edge.sortableChildren = true;
    this.world.addChild(
      ground,
      shades,
      edge,
      this.fields.soil,
      this.groves.soil,
      this.groves.shades,
      this.flood.box,
      lines,
      this.marker.ring,
      this.orderMarks,
      things,
      // What flies is above everybody.
      this.walls.arrows,
      this.wallMarks,
      this.standards,
      this.marker.arrow,
      top,
      ghost,
      signs,
      this.layers.drinking,
      labels,
    );
    ground.isRenderGroup = true;
  }

  /** Another town comes: forget everything that belongs to the old one. */
  reset() {
    this.isFresh = true;
    forgetAllBuildings(this);
    forgetRuins(this);
    forgetAllPeople(this);
    forgetLandThings(this);
    forgetCrossings(this);
    forgetWalls(this);
    forgetAqueducts(this);
    this.guests = newGuests();
    this.carts = newCarts();
    forgetTownLife(this);
    this.war = newWarPicture();
    this.orders = {};
    // The men are gone by now, so nobody holds one of these any more.
    if (!this.isPhoto) forgetShields();
    forgetFeast(this);
    forgetGround(this);
    forgetPieces(this);
    forgetFields(this);
    forgetGroves(this);
    forgetFlood(this);
    forgetDust(this);
    // The view that takes the pictures of the years looks at the same town.
    if (!this.isPhoto) forgetCranes();
    this.marks.key = '';
    this.glide = undefined;
    this.follow = undefined;
    this.middle = undefined;
    this.unmark();
  }

  /** "part" is the part of a tick that has passed, so that people move smoothly. */
  draw(t: Town, now: number, part: number, stamp: string) {
    drawIn(t, () => this.drawTown(t, now, part, stamp));
  }
  private drawTown(t: Town, now: number, part: number, stamp: string) {
    stepLife(this, t, now, part);
    // Whole pixels of the screen, also when the drawing is finer than that.
    const pixels = screenResolution();
    const whole = (n: number) => Math.round(n * pixels) / pixels;
    this.world.position.set(whole(this.world.x), whole(this.world.y));
    if (this.follow) stepFollow(this, t, now, placeOnWay(this, t, this.follow.walker, part));
    stepGlide(this, now);
    if (!this.glide) keepOnMap(this, t);
    const snow = snowNow(t);
    this.hasSnow = snow > 0;
    setSnow(snow);
    drawGround(this, t, now);
    setSeason(snow, snow > 0 || hasNoLeaves(this.ground.place), isSnowNear(t));
    drawBuildings(this, t, now);
    drawRuins(this, t);
    drawCrossings(this, t, now);
    drawWalls(this, t, now);
    drawArrows(this, t, (fightOf(t)?.tick ?? 0) / BEAT);
    drawFerries(this, t, part);
    drawAqueducts(this, t, now);
    drawPieces(this, t, now);
    drawFields(this, t);
    drawGroves(this, t);
    drawFlood(this, t);
    const scenery = reducedMotion() ? 0 : now;
    drawGlints(this, scenery);
    drawMoving(this, scenery);
    // Before a fight everybody goes indoors, and the shutters close.
    const isFight = drawFight(this, t, part);
    drawMissiles(this, t);
    drawShots(this, t);
    drawOrders(this, t);
    drawStandards(this, t);
    if (isFight) hidePeople(this);
    else drawPeople(this, t, part);
    drawLandThings(this, t, now);
    if (!isFight) {
      drawWaiting(this, t);
      drawTownLife(this, t, part);
    }
    drawFeast(this, t, now);
    if (!this.isPhoto) {
      const changed = drawMarks(this, t, stamp);
      if (changed) findHidingBuildings(this, t);
      drawDrinkingWater(this, t, changed);
      fadeHills(this, now);
      drawMarker(this, t);
    }
    drawDust(this, now);
    drawSky(this, t);
    showGreats(this.isPhoto || this.isFresh);
    this.isFresh = false;
    this.lastDraw = now;
  }

  /** Walks along with this person, who stays at this place of the screen. */
  walkAlong(walker: number, at: Point) {
    this.glide = undefined;
    this.follow = { walker, at, seen: 0 };
  }

  /** Puts the calm marker on this tile, or round the building that stands there. The camera stays where it is; see goTo. */
  mark(tile: number) {
    this.markedTile = tile;
  }
  unmark() {
    this.markedTile = undefined;
  }

  // Short ways for the panels and for scripts.
  centre = (t: Town, x: number, y: number) => centre(this, t, x, y);
  /** Moves the camera slowly to a tile. Only when the player asks for it. "at" is the place on the screen where
   * the tile must come, else the middle. */
  /** Goes to these places of the map, and far enough away to see all of them in this part of the screen. */
  showAll = (t: Town, places: Point[], part: Rect, atOnce = false) =>
    showAll(
      this,
      t,
      places.map(([x, y]) => project(this, t, x, y, surfaceAt(t, x, y))),
      part,
      atOnce,
    );
  resize = (scale: number) => resize(this, scale);
  goTo = (t: Town, tile: number, at?: Point) => glideTo(this, t, middleOf(this, t, tile), at);
  rotate = (t: Town, quarter: number) => rotate(this, t, quarter);
  resetZoom = () => resetZoom(this);
  zoom = (factor: number, screenX?: number, screenY?: number) => zoom(this, factor, screenX, screenY);
  pointUnder = (t: Town, screenX: number, screenY: number) => pointUnder(this, t, screenX, screenY);
  tileUnder = (t: Town, screenX: number, screenY: number) => tileUnder(this, t, screenX, screenY);
  wallUnder = (t: Town, screenX: number, screenY: number) => wallUnder(this, t, screenX, screenY);
  crossingUnder = (t: Town, screenX: number, screenY: number) => crossingUnder(this, t, screenX, screenY);
  aqueductUnder = (t: Town, screenX: number, screenY: number) => aqueductUnder(this, t, screenX, screenY);
  buildingUnder = (t: Town, screenX: number, screenY: number) => buildingUnder(this, t, screenX, screenY);
  pieceUnder = (t: Town, screenX: number, screenY: number) => pieceUnder(this, t, screenX, screenY);
  walkerUnder = (t: Town, screenX: number, screenY: number) => walkerUnder(this, t, screenX, screenY);
  pop = (t: Town, id: number, now: number) => pop(this, t, id, now);
}
